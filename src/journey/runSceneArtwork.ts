export type RunSceneArtwork = 'desk-break' | 'weekend-at-home' | 'incline-training';

const artworkBase = `${import.meta.env?.BASE_URL ?? './'}images/run-scenes/`;

export function runSceneCover(mode: RunSceneArtwork) {
  return `${artworkBase}mode-covers/${mode}.webp`;
}

export function runSceneAthleteImage(mode: RunSceneArtwork, still = false) {
  return `${artworkBase}athlete-${mode}${still ? '-still' : ''}.webp`;
}
