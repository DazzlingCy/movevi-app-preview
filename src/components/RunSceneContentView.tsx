import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { getNextRunScenePreviewEntries } from '../journey/runSceneTags';
import { getSceneContentRoute, runSceneImage, type RunSceneMode, type SceneContent } from '../journey/runScenes';
import type { JourneyRoute } from '../journey/types';
import styles from './DailyRouteRecommendationsView.module.css';

interface Props {
  scene: RunSceneMode;
  homeControls: ReactNode;
  scrollTop: number;
  onScrollTopChange: (scrollTop: number) => void;
  onRefreshRoutes: (scene: RunSceneMode, entries: RunSceneMode['entries']) => void;
  onRouteClick: (entry: SceneContent, route: JourneyRoute) => void;
}

interface SceneRouteCard {
  entry: SceneContent;
  route: JourneyRoute;
}

interface RefreshResult {
  previousCards: readonly SceneRouteCard[];
  newCovers: ReadonlySet<string>;
}

const refreshDistance = 64;
const refreshOffset = 74;
const maxPullOffset = 88;
const refreshIllustrations: Partial<Record<RunSceneMode['id'], string>> = {
  'tag:purpose:改善久坐状态': 'refresh-desk-break.webp',
  'tag:lifestyle:周末居家': 'refresh-weekend-at-home.webp',
  'tag:training:坡度训练': 'refresh-incline-training.webp',
};
const sparkAngles = [-170, -145, -20, 12, 155];

function SceneRouteCover({ entry, route, priority = false, previous = false }: SceneRouteCard & { priority?: boolean; previous?: boolean }) {
  return (
    <span className={styles.sceneCover} data-previous={previous || undefined} aria-hidden={previous || undefined}>
      <img className={styles.image} src={runSceneImage(entry)} alt="" decoding="async" draggable={false}
        loading={priority || previous ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} />
      <strong className={styles.sceneRouteName}>{route.name.replace(/\s*·\s*/g, ' ')}</strong>
    </span>
  );
}

export default function RunSceneContentView({ scene, homeControls, scrollTop, onScrollTopChange, onRefreshRoutes, onRouteClick }: Props) {
  const scrollRegion = useRef<HTMLDivElement>(null);
  const initialScrollTop = useRef(scrollTop);
  const pull = useRef<{ id: number; x: number; y: number; active: boolean } | null>(null);
  const blockClick = useRef(false);
  const focusAfterRefresh = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [pendingEntries, setPendingEntries] = useState<RunSceneMode['entries'] | null>(null);
  const [refreshResult, setRefreshResult] = useState<RefreshResult | null>(null);
  const refreshing = pendingEntries !== null;
  const newCovers = refreshResult?.newCovers;
  const successMessage = newCovers?.size ? `发现 ${newCovers.size} 条新路线` : '路线已更新';
  const illustration = `${import.meta.env.BASE_URL}images/run-scenes/${refreshIllustrations[scene.id] ?? 'refresh-runner.webp'}`;
  const backdropStyle = { '--scene-background-hue': scene.backdropHue } as CSSProperties;
  const pullOffset = maxPullOffset * (1 - Math.exp(-pullDistance / maxPullOffset));
  const pullStyle = {
    '--scene-pull-offset': `${refreshing ? refreshOffset : pullOffset}px`,
    '--scene-pull-progress': Math.min(1, pullDistance / refreshDistance),
  } as CSSProperties;
  const routes = useMemo(() => scene.entries.flatMap(entry => {
    const route = getSceneContentRoute(entry);
    return route ? [{ entry, route }] : [];
  }), [scene.entries]);

  useLayoutEffect(() => {
    if (scrollRegion.current) scrollRegion.current.scrollTop = initialScrollTop.current;
  }, []);

  useLayoutEffect(() => {
    const index = focusAfterRefresh.current;
    if (index === null) return;
    scrollRegion.current?.querySelectorAll('li button')[index]?.focus({ preventScroll: true });
    focusAfterRefresh.current = null;
  }, [scene.entries]);

  useEffect(() => {
    if (!pendingEntries) return;
    const started = performance.now();
    const currentCovers = new Set(scene.entries.map(entry => entry.image));
    const newEntries = pendingEntries.filter(entry => !currentCovers.has(entry.image));
    let active = true;
    const finish = () => {
      active = false;
      onRefreshRoutes(scene, pendingEntries);
      setPendingEntries(null);
      setRefreshResult({ previousCards: routes, newCovers: new Set(newEntries.map(entry => entry.image)) });
    };
    let timer = window.setTimeout(finish, 1200);
    void Promise.allSettled(newEntries.map(entry => {
      const image = new Image();
      image.src = runSceneImage(entry);
      return image.decode();
    })).then(() => {
      if (!active) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(finish, Math.max(0, 560 - (performance.now() - started)));
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [onRefreshRoutes, pendingEntries, routes, scene]);

  useEffect(() => {
    if (!refreshResult) return;
    const timer = window.setTimeout(() => setRefreshResult(null), 1700);
    return () => window.clearTimeout(timer);
  }, [refreshResult]);

  const refreshRoutes = () => {
    if (refreshing) return;
    pull.current = null;
    setPullDistance(0);
    setRefreshResult(null);
    setPendingEntries(getNextRunScenePreviewEntries(scene.entries));
  };

  const movePull = (event: PointerEvent<HTMLDivElement>) => {
    const start = pull.current;
    if (!start || start.id !== event.pointerId) return;
    const distance = event.clientY - start.y;
    if (!start.active) {
      const sideways = Math.abs(event.clientX - start.x);
      if (Math.max(Math.abs(distance), sideways) < 8) return;
      blockClick.current = true;
      if (distance <= sideways) {
        pull.current = null;
        return;
      }
      start.active = true;
      setRefreshResult(null);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setPullDistance(Math.max(0, distance));
  };

  const finishPull = (event: PointerEvent<HTMLDivElement>) => {
    const start = pull.current;
    if (!start || start.id !== event.pointerId) return;
    pull.current = null;
    setPullDistance(0);
    if (event.type === 'pointerup' && start.active && event.clientY - start.y >= refreshDistance) refreshRoutes();
  };

  return (
    <main className={styles.page + ' ' + styles.sceneHome} style={backdropStyle} id="main-content">
      <header className={styles.homeBar}>{homeControls}</header>
      <div ref={scrollRegion} className={styles.content} style={pullStyle}
        data-pulling={pullDistance > 0 || undefined} data-refreshing={refreshing || undefined}
        onScroll={event => {
          const { scrollTop } = event.currentTarget;
          event.currentTarget.toggleAttribute('data-scrolled', scrollTop > 1);
          onScrollTopChange(scrollTop);
        }}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || refreshing) return;
          blockClick.current = false;
          pull.current = event.currentTarget.scrollTop <= 1
            ? { id: event.pointerId, x: event.clientX, y: event.clientY, active: false }
            : null;
        }}
        onPointerMove={movePull} onPointerUp={finishPull} onPointerCancel={finishPull}
        onLostPointerCapture={event => { if (event.target === event.currentTarget) finishPull(event); }}
        onClickCapture={event => { if (refreshing || (event.detail > 0 && blockClick.current)) event.stopPropagation(); }}>
        <h1 className="sr-only">{scene.label}</h1>
        <span className="sr-only" role="status">{refreshing ? '正在更新路线' : newCovers && successMessage}</span>
        <div className={styles.scenePullStatus} aria-hidden="true">
          <img src={illustration} width="82" height="56" alt="" draggable={false} />
          {(pullDistance > 0 || refreshing) && <span className={styles.scenePullCopy}>
            {refreshing ? '正在更新路线' : pullDistance >= refreshDistance ? '松开刷新' : '下拉刷新'}
            <span className={styles.scenePullMeter} />
          </span>}
        </div>
        {newCovers && pullDistance === 0 && <div className={styles.sceneSuccess} aria-hidden="true">
          <div className={styles.sceneSuccessBadge}>
            <Sparkles size={16} />{successMessage}
            {sparkAngles.map(angle => <i key={angle} style={{ '--spark-angle': `${angle}deg` } as CSSProperties} />)}
          </div>
        </div>}
        {routes.length > 0 ? (
          <ul className={styles.sceneGrid} role="list" aria-label="路线" aria-busy={refreshing} aria-keyshortcuts="R" aria-description="按 R 键刷新路线"
            onKeyDown={event => {
              if (event.key.toLowerCase() !== 'r' || event.altKey || event.ctrlKey || event.metaKey || event.repeat || refreshing) return;
              event.preventDefault();
              const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
              focusAfterRefresh.current = buttons.findIndex(button => button === event.target);
              refreshRoutes();
            }}>
            {routes.map(({ entry, route }, index) => {
              const before = refreshResult?.previousCards[index];
              const flipping = !!before && before.entry.image !== entry.image;
              const revealDelay = Math.floor(index / 3) * 96 + (index % 3) * 38;
              return (
                <li key={entry.image} data-flipping={flipping || undefined} data-new-route={newCovers?.has(entry.image) || undefined}
                  style={flipping ? { '--reveal-delay': `${revealDelay}ms` } as CSSProperties : undefined}>
                  <button className={styles.sceneCard} type="button" onClick={() => {
                    onScrollTopChange(scrollRegion.current?.scrollTop ?? 0);
                    onRouteClick(entry, route);
                  }}>
                    <span className={styles.sceneCardFaces}>
                      {flipping && <SceneRouteCover entry={before.entry} route={before.route} previous />}
                      <SceneRouteCover entry={entry} route={route} priority={index < 3} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className={styles.empty}>暂无可用路线</p>}
      </div>
    </main>
  );
}
