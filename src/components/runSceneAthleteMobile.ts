type SpriteTimeline = { width: number; height: number; columns: number; durations: number[] };

function loadSprite(url: string, signal: AbortSignal) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const done = () => {
      image.onload = image.onerror = null;
      signal.removeEventListener('abort', abort);
    };
    const abort = () => {
      done();
      image.removeAttribute('src');
      reject(new DOMException('Animation cancelled', 'AbortError'));
    };
    if (signal.aborted) return abort();
    image.onload = () => { done(); resolve(image); };
    image.onerror = () => { done(); reject(new Error('Could not load the athlete sprite')); };
    signal.addEventListener('abort', abort, { once: true });
    image.decoding = 'async';
    image.src = url;
  });
}

export async function playRunSceneAthleteMobile(canvas: HTMLCanvasElement, atlasUrl: string, signal: AbortSignal) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable');
  const [timeline, sprite] = await Promise.all([
    fetch(`${atlasUrl}/mobile.json`, { signal }).then(response => {
      if (!response.ok) throw new Error('Could not load the athlete timeline');
      return response.json() as Promise<SpriteTimeline>;
    }),
    loadSprite(`${atlasUrl}/mobile.webp`, signal),
  ]);
  if (signal.aborted) throw new DOMException('Animation cancelled', 'AbortError');
  const { width, height, columns, durations } = timeline;
  if (![width, height, columns].every(value => Number.isSafeInteger(value) && value > 0)
    || !durations.length || durations.some(time => !Number.isFinite(time) || time <= 0)
    || sprite.width < columns * width || sprite.height < Math.ceil(durations.length / columns) * height) {
    throw new Error('Invalid athlete sprite');
  }
  const boundaries: number[] = [];
  const length = durations.reduce((elapsed, duration) => {
    boundaries.push(elapsed + duration);
    return elapsed + duration;
  }, 0);

  canvas.width = width;
  canvas.height = height;
  let displayed = -1;
  let time = 0;
  let lastTick: number | undefined;
  let frame = 0;
  const render = (index: number) => {
    if (index === displayed) return;
    displayed = index;
    context.clearRect(0, 0, width, height);
    context.drawImage(sprite, (index % columns) * width, Math.floor(index / columns) * height,
      width, height, 0, 0, width, height);
  };
  const tick = (now: number) => {
    if (lastTick !== undefined) time = (time + now - lastTick) % length;
    lastTick = now;
    render(boundaries.findIndex(end => time < end));
    frame = window.requestAnimationFrame(tick);
  };
  const syncVisibility = () => {
    window.cancelAnimationFrame(frame);
    lastTick = undefined;
    if (!document.hidden) frame = window.requestAnimationFrame(tick);
  };
  render(0);
  document.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();
  return () => {
    window.cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', syncVisibility);
  };
}
