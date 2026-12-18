// Runtime cache for bundled images only; pages, scripts, API calls and videos
// always keep their usual network/update behaviour.
const prefix = 'movevi-image-cache-v1-';
const version = new URL(self.location.href).searchParams.get('v') || 'local';
const versionCache = prefix + version;
const imagePath = /\.(?:avif|webp|png|jpe?g|gif|svg|ico)$/i;

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      const names = await caches.keys();
      await Promise.all(names.filter(name => name.startsWith(prefix) && name !== versionCache)
        .map(name => caches.delete(name)));
    } catch {
      // Cache storage can be disabled or full; normal network loading is enough.
    }
    await self.clients.claim();
  })());
});

async function cacheImage(request) {
  let cache;
  try {
    cache = await caches.open(versionCache);
    const hit = await cache.match(request);
    if (hit) return { response: hit };
  } catch {
    cache = undefined;
  }
  const response = await fetch(request);
  if (!cache || !response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
    return { response };
  }
  const copy = response.clone();
  const save = (async () => {
    try {
      await cache.put(request, copy);
      const keys = await cache.keys();
      const limit = 180;
      await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map(key => cache.delete(key)));
    } catch {
      // Storage limits must never prevent rendering a downloaded image.
    }
  })();
  return { response, save };
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.destination !== 'image' || request.headers.has('range')) return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (!imagePath.test(path)) return;
  const scenePoster = path.startsWith('video/run-scenes/') && path.endsWith('.webp');
  if (!scenePoster && !path.startsWith('images/') && !path.startsWith('globe/') && path.includes('/')) return;
  const job = cacheImage(request);
  event.respondWith(job.then(result => result.response));
  // Do not wait for the full body to be stored before displaying the image.
  event.waitUntil(job.then(result => result.save).catch(() => {}));
});
