export type RunSceneArtwork = 'desk-break' | 'weekend-at-home' | 'incline-training';

const artworkBase = `${import.meta.env?.BASE_URL ?? './'}images/run-scenes/`;
const requested = new Set<string>();

export function runSceneAthleteImage(mode: RunSceneArtwork, still = false) {
  return `${artworkBase}athlete-${mode}${still ? '-still' : ''}.webp`;
}

export function prefetchRunSceneAthlete(mode: RunSceneArtwork, includeMotion = false) {
  const preload = (url: string, priority: 'low' | 'high') => {
    if (requested.has(url)) return;
    requested.add(url);
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = url;
    link.setAttribute('fetchpriority', priority);
    link.addEventListener('error', () => {
      requested.delete(url);
      link.remove();
    }, { once: true });
    document.head.append(link);
  };
  preload(runSceneAthleteImage(mode, true), includeMotion ? 'high' : 'low');
  if (includeMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    preload(runSceneAthleteImage(mode), 'high');
  }
}
