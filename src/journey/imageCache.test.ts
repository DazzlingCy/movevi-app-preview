import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const workerCode = readFileSync('public/image-cache-sw.js', 'utf8');
const scope = 'https://example.test/movevi-app-preview/';
const stores = new Map<string, Map<string, Response>>();

function boot(version: string, responseType = 'image/webp') {
  const listeners = new Map<string, (event: any) => void>();
  let requests = 0;
  const cacheStorage = {
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const data = stores.get(name)!;
      return {
        match: async (request: Request) => data.get(request.url)?.clone(),
        put: async (request: Request, response: Response) => { data.set(request.url, response); },
        keys: async () => [...data.keys()].map(url => ({ url })),
        delete: async (request: Request) => data.delete(request.url),
      };
    },
  };
  vm.runInNewContext(workerCode, {
    URL, caches: cacheStorage,
    fetch: async () => {
      requests++;
      return new Response('network-' + version, { headers: { 'content-type': responseType } });
    },
    self: {
      registration: { scope },
      location: { href: scope + 'image-cache-sw.js?v=' + version },
      addEventListener: (name: string, handler: (event: any) => void) => listeners.set(name, handler),
      clients: { claim: async () => {} },
      skipWaiting: async () => {},
    },
  });
  const activate = async () => {
    let pending: Promise<unknown> | undefined;
    listeners.get('activate')!({ waitUntil: (promise: Promise<unknown>) => { pending = promise; } });
    await pending;
  };
  const request = async (url: string, destination = 'image', method = 'GET', range = false) => {
    let response: Promise<Response> | undefined;
    let pending: Promise<unknown> | undefined;
    listeners.get('fetch')!({
      request: { url: new URL(url, scope).href, destination, method, headers: new Headers(range ? { range: 'bytes=0-' } : {}) },
      respondWith: (promise: Promise<Response>) => { response = promise; },
      waitUntil: (promise: Promise<unknown>) => { pending = promise; },
    });
    const result = response ? await (await response).text() : undefined;
    await pending;
    return result;
  };
  return { activate, request, count: () => requests };
}

test('bundled image cache reuses images during a deployment and refreshes them for a new one', async () => {
  stores.clear();
  const first = boot('a');
  await first.activate();
  const hashed = 'images/recommendations/feature/0123456789abcdef0123.webp';
  const named = 'images/community/runners.webp';
  assert.equal(await first.request(hashed), 'network-a');
  assert.equal(await first.request(hashed), 'network-a');
  assert.equal(await first.request(named), 'network-a');
  assert.equal(await first.request(named), 'network-a');
  assert.equal(first.count(), 2);
  const next = boot('b');
  await next.activate();
  assert.equal(await next.request(hashed), 'network-b');
  assert.equal(await next.request(named), 'network-b');
  assert.equal(next.count(), 2);
  assert.ok(![...stores.keys()].some(name => name.endsWith('-a')));
});

test('the worker never intercepts videos, HTML, APIs, external images or ranges', async () => {
  stores.clear();
  const worker = boot('c');
  for (const [url, destination] of [
    ['video/run-scenes/desk-break.mp4', 'video'], ['index.html', 'document'],
    ['version.json', ''], ['api/avatar.webp', 'image'],
    ['https://other.test/photo.webp', 'image'], ['/unrelated/image.webp', 'image'],
  ]) assert.equal(await worker.request(url, destination), undefined);
  assert.equal(await worker.request('images/welfare/car.webp', 'image', 'POST'), undefined);
  assert.equal(await worker.request('images/welfare/car.webp', 'image', 'GET', true), undefined);
  assert.equal(worker.count(), 0);
});

test('a server fallback document is not cached as an image', async () => {
  stores.clear();
  const worker = boot('d', 'text/html');
  await worker.request('images/unknown.webp');
  await worker.request('images/unknown.webp');
  assert.equal(worker.count(), 2);
});
