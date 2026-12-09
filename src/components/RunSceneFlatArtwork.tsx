import { useEffect, useRef, useState } from 'react';
import styles from './DailyRouteRecommendationsView.module.css';

export type RunSceneArtwork = 'desk-break' | 'weekend-at-home' | 'incline-training';
type Point = readonly [number, number];

const sceneCrop = {
  'desk-break': .09,
  'weekend-at-home': .30,
  'incline-training': .50,
} satisfies Record<RunSceneArtwork, number>;

interface DetailPatch {
  bounds: readonly [left: number, top: number, width: number, height: number];
  travel: Point;
  pace: number;
}

// Bounds are in pixels in the original scene illustrations.
const detailPatches: Record<RunSceneArtwork, readonly DetailPatch[]> = {
  'desk-break': [
    { bounds: [205, 25, 30, 56], travel: [2.4, 1.8], pace: 1.05 },
    { bounds: [248, 90, 27, 58], travel: [2.2, 1.5], pace: .91 },
  ],
  'weekend-at-home': [
    { bounds: [510, 48, 43, 223], travel: [3.6, 0], pace: .72 },
    { bounds: [280, 91, 44, 49], travel: [2.3, 2], pace: 1.12 },
  ],
  'incline-training': [
    { bounds: [207, 21, 199, 72], travel: [11, 1], pace: .36 },
    { bounds: [552, 10, 168, 80], travel: [7, 1], pace: .31 },
  ],
};

function stroke(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  points.slice(1).forEach(point => ctx.lineTo(...point));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function oval(ctx: CanvasRenderingContext2D, center: Point, width: number, height: number, color: string) {
  ctx.beginPath();
  ctx.ellipse(...center, width, height, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawTreadmill(ctx: CanvasRenderingContext2D, time: number) {
  ctx.beginPath();
  ctx.roundRect(-47, -.6, 94, 9.2, 3.2);
  ctx.fillStyle = '#364744';
  ctx.fill();
  stroke(ctx, [[-43, 5], [43, 5]], '#596d64', 1.1);
  stroke(ctx, [[-41, 0], [41, 0]], '#202f2e', 2.7);
  const spacing = 12;
  const step = time * 43 % spacing;
  for (let index = 0; index < 7; index++) {
    const x = -36 + index * spacing - step;
    if (x >= -41) stroke(ctx, [[x, 0], [x + 4, 0]], '#677a70', 1);
  }
  stroke(ctx, [[42, 3], [38, -23], [32, -43]], '#465b53', 3.6);
  stroke(ctx, [[20, -41], [36, -42]], '#354943', 3.3);
  stroke(ctx, [[33, -44], [42, -48]], '#31423e', 3.7);
  stroke(ctx, [[36, -45], [40, -47]], '#acc9b8', 1.1);
}

function softLight(ctx: CanvasRenderingContext2D, center: Point, width: number, height: number, color: string) {
  ctx.save();
  ctx.translate(...center);
  ctx.scale(width, height);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

interface MovingDetail extends DetailPatch {
  texture: HTMLCanvasElement;
}

function prepareMovingDetails(image: HTMLImageElement, mode: RunSceneArtwork): MovingDetail[] {
  return detailPatches[mode].flatMap(spec => {
    const [x, y, width, height] = spec.bounds;
    const texture = document.createElement('canvas');
    texture.width = width;
    texture.height = height;
    const ctx = texture.getContext('2d');
    if (!ctx) return [];

    ctx.filter = 'saturate(.84) contrast(1.03)';
    ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'destination-in';
    for (const [dx, dy] of [[width, 0], [0, height]]) {
      const feather = ctx.createLinearGradient(0, 0, dx, dy);
      feather.addColorStop(0, 'transparent');
      feather.addColorStop(.20, '#fff');
      feather.addColorStop(.80, '#fff');
      feather.addColorStop(1, 'transparent');
      ctx.fillStyle = feather;
      ctx.fillRect(0, 0, width, height);
    }
    return [{ ...spec, texture }];
  });
}

function drawBackdropDetails(ctx: CanvasRenderingContext2D, mode: RunSceneArtwork, time: number, details: readonly MovingDetail[]) {
  ctx.save();
  ctx.globalAlpha = .78;
  for (const { bounds: [x, y], travel: [dx, dy], pace, texture } of details) {
    const offset = Math.sin(time * pace + x / 80);
    ctx.drawImage(texture, x + dx * offset, y + dy * offset);
  }
  ctx.restore();

  const breeze = Math.sin(time * .72);
  if (mode === 'desk-break') {
    // Confine the shifting leaf-filtered light to the window panes.
    ctx.save();
    ctx.beginPath();
    for (const [top, bottom] of [[0, 16], [22, 84], [89, 151], [157, 220], [226, 277]]) {
      ctx.rect(203, top, 35, bottom - top);
      ctx.rect(246, top, 31, bottom - top);
    }
    ctx.clip();
    softLight(ctx, [220 + breeze * 14, 111 + breeze * 22], 38, 49, '#fff6c575');
    softLight(ctx, [253 - breeze * 10, 200 - breeze * 15], 42, 45, '#c1dfa369');
    ctx.restore();
    return;
  }

  if (mode === 'weekend-at-home') {
    // Follow the painted sunlight across the curtain and along the floorboards.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(223, 319);
    ctx.lineTo(291, 289);
    ctx.lineTo(533, 289);
    ctx.lineTo(449, 333);
    ctx.closePath();
    ctx.clip();
    softLight(ctx, [348 + breeze * 45, 304], 153, 26, '#ffe0a57a');
    ctx.restore();
    softLight(ctx, [515 + breeze * 5, 148 + breeze * 27], 40, 120, '#fff4ce49');
    return;
  }

  softLight(ctx, [354 + breeze * 45, 150], 157, 14, '#fff3d33e');
  softLight(ctx, [612 + breeze * 36, 136], 121, 11, '#fbf1d246');
  ctx.strokeStyle = '#d9cc80a8';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  for (const [x, y, length] of [[369, 213, 12], [490, 197, 13], [571, 185, 11], [630, 169, 10]]) {
    const bend = Math.sin(time * 1.45 + x) * 4;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + bend * .28, y - length * .48, x + bend, y - length);
    ctx.moveTo(x + 4, y - 2);
    ctx.quadraticCurveTo(x + 5, y - length * .6, x + 6 + bend, y - length * .8);
  }
  ctx.stroke();
}

interface FlatArtworkProps {
  mode: RunSceneArtwork;
  image: string;
}

export default function RunSceneFlatArtwork({ mode, image }: FlatArtworkProps) {
  const crop = sceneCrop[mode];
  const art = useRef<HTMLImageElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ink.current;
    const background = art.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !background || !ctx) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const started = performance.now();
    let frame = 0;
    let lastPaint = -Infinity;
    let details: readonly MovingDetail[] = [];
    let layout: { width: number; height: number; pixelRatio: number; artLeft: number; artTop: number; scale: number } | undefined;

    const draw = (now: number) => {
      if (!layout) return;
      const { width, height, pixelRatio, artLeft, artTop, scale } = layout;
      const time = motion.matches ? 0 : (now - started) / 1000;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(artLeft, artTop);
      ctx.scale(scale, scale);
      drawBackdropDetails(ctx, mode, time, details);
      ctx.restore();
    };

    const tick = (now: number) => {
      // The slow ambient changes can redraw at half the display rate.
      if (now - lastPaint >= 30) {
        draw(now);
        lastPaint = now;
      }
      frame = window.requestAnimationFrame(tick);
    };
    const syncMotion = () => {
      window.cancelAnimationFrame(frame);
      draw(performance.now());
      if (!motion.matches) frame = window.requestAnimationFrame(tick);
    };
    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height || !background.naturalWidth) return;
      const pixelRatio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      const photoHeight = background.clientHeight;
      const scale = Math.max(width / background.naturalWidth, photoHeight / background.naturalHeight);
      const artLeft = (width - background.naturalWidth * scale) * crop;
      const artTop = (photoHeight - background.naturalHeight * scale) / 2;
      layout = { width, height, pixelRatio, artLeft, artTop, scale };
      draw(performance.now());
    };
    const observer = new ResizeObserver(resize);
    const loadDetails = () => {
      details = prepareMovingDetails(background, mode);
      resize();
    };
    observer.observe(canvas);
    background.addEventListener('load', loadDetails);
    motion.addEventListener('change', syncMotion);
    if (background.complete && background.naturalWidth) loadDetails();
    syncMotion();

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      background.removeEventListener('load', loadDetails);
      motion.removeEventListener('change', syncMotion);
    };
  }, [crop, image, mode]);

  return (
    <div className={styles.sceneFlatArtwork} data-mode={mode}>
      <img
        ref={art}
        className={styles.sceneFlatBackground}
        src={image}
        alt=""
        style={{ objectPosition: `${crop * 100}% center` }}
        decoding="async"
        fetchPriority="high"
        draggable={false}
      />
      <canvas ref={ink} />
    </div>
  );
}

function AthleteMotion({ mode }: { mode: RunSceneArtwork }) {
  const surface = useRef<HTMLCanvasElement>(null);
  const [playback, setPlayback] = useState<'poster' | 'canvas' | 'image'>('poster');
  const motionSource = `${import.meta.env.BASE_URL}images/run-scenes/athlete-${mode}`;
  const atlasSource = `${import.meta.env.BASE_URL}images/run-scenes/atlases/${mode}`;

  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const touchScreen = window.matchMedia('(pointer: coarse)');
    let pending: AbortController | undefined;
    let stopPlayback: (() => void) | undefined;
    const stop = () => {
      pending?.abort();
      stopPlayback?.();
      stopPlayback = undefined;
    };
    const sync = () => {
      stop();
      setPlayback('poster');
      // Touch screens request the original full-resolution loop directly.
      // Skip importing Three.js and downloading the desktop atlas.
      if (motion.matches || touchScreen.matches) return;
      const attempt = new AbortController();
      pending = attempt;
      void import('./runSceneAthleteRenderer')
        .then(({ playRunSceneAthlete }) => {
          attempt.signal.throwIfAborted();
          return playRunSceneAthlete(canvas, atlasSource, attempt.signal);
        })
        .then(dispose => {
          if (attempt.signal.aborted) {
            dispose();
            return;
          }
          stopPlayback = dispose;
          setPlayback('canvas');
        })
        .catch(() => {
          if (!attempt.signal.aborted) {
            attempt.abort();
            setPlayback('image');
          }
        });
    };
    const loseContext = (event: Event) => {
      event.preventDefault();
      stop();
      setPlayback(motion.matches ? 'poster' : 'image');
    };
    motion.addEventListener('change', sync);
    touchScreen.addEventListener('change', sync);
    canvas.addEventListener('webglcontextlost', loseContext);
    canvas.addEventListener('webglcontextrestored', sync);
    sync();
    return () => {
      stop();
      motion.removeEventListener('change', sync);
      touchScreen.removeEventListener('change', sync);
      canvas.removeEventListener('webglcontextlost', loseContext);
      canvas.removeEventListener('webglcontextrestored', sync);
    };
  }, [atlasSource]);

  return <>
    <canvas ref={surface} className={styles.sceneAthletePlayback} data-active={playback === 'canvas' || undefined} />
    {playback !== 'canvas' && (
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={`${motionSource}-still.webp`} />
        <source media="(pointer: coarse)" srcSet={`${motionSource}.webp`} />
        <img
          src={`${motionSource}${playback === 'poster' ? '-still' : ''}.webp`}
          width={318}
          height={354}
          alt=""
          decoding="async"
          draggable={false}
        />
      </picture>
    )}
  </>;
}

export function RunSceneAthlete({ mode }: { mode: RunSceneArtwork }) {
  const equipment = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = equipment.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const home = mode === 'weekend-at-home';
    const started = performance.now();
    let frame = 0;

    const paint = (time: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(2, 0, 0, 2, 106, 218);
      if (home) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        oval(ctx, [0, 8], 49, 5, '#18292242');
        drawTreadmill(ctx, time);
      } else if (mode === 'incline-training') {
        oval(ctx, [1, 0], 16, 3, '#22382755');
      } else {
        softLight(ctx, [-11, 0], 11, 2.3, '#30231d83');
        softLight(ctx, [13, 0], 11, 2.3, '#30231d83');
      }
    };
    const tick = (now: number) => {
      paint((now - started) / 1000);
      frame = window.requestAnimationFrame(tick);
    };
    const syncMotion = () => {
      window.cancelAnimationFrame(frame);
      paint(0);
      if (home && !motion.matches) frame = window.requestAnimationFrame(tick);
    };
    motion.addEventListener('change', syncMotion);
    syncMotion();
    return () => {
      window.cancelAnimationFrame(frame);
      motion.removeEventListener('change', syncMotion);
    };
  }, [mode]);

  return (
    <div className={styles.sceneAthlete} data-mode={mode} aria-hidden="true">
      <div className={styles.sceneAthleteFrame}>
        <canvas ref={equipment} width={212} height={236} />
        <AthleteMotion mode={mode} />
      </div>
    </div>
  );
}
