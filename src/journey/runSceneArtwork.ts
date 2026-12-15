export type RunSceneArtwork = 'desk-break' | 'weekend-at-home' | 'incline-training';

const artworkBase = `${import.meta.env?.BASE_URL ?? './'}images/run-scenes/`;
const requested = new Set<string>();

export function runSceneAthleteImage(mode: RunSceneArtwork, still = false) {
  return `${artworkBase}athlete-${mode}${still ? '-still' : ''}.webp`;
}

export function prefetchRunSceneAthlete(mode: RunSceneArtwork, priority = false) {
  const url = runSceneAthleteImage(mode, true);
  if (requested.has(url)) return;
  requested.add(url);
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = url;
  link.setAttribute('fetchpriority', priority ? 'high' : 'low');
  link.addEventListener('error', () => {
    requested.delete(url);
    link.remove();
  }, { once: true });
  document.head.append(link);
}
