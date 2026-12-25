// The build prepends VERSION and FILES. Each Pages project owns only its scope.
const base = self.registration.scope;
const prefix = 'spiele:' + base + ':';
const name = prefix + VERSION;
const assets = new Set(FILES);
const overview = FILES.filter(f => !f.includes('/') || f.startsWith('images/') ||
  f === 'shared/style.css' || /\/(nunito|baloo-2)\.woff2$/.test(f));

async function save(files) {
  const cache = await caches.open(name);
  for (const file of files) {
    if (!await cache.match(base+file))
      await cache.add(new Request(base+file, {cache:'reload'}));
  }
}

self.addEventListener('install', event => event.waitUntil((async () => {
  // Preserve previously downloaded games on an update, including offline models.
  const keep = new Set(overview);
  for (const old of await caches.keys()) {
    if (!old.startsWith(prefix) || old === name) continue;
    for (const request of await (await caches.open(old)).keys()) {
      const file = request.url.slice(base.length);
      if (assets.has(file)) keep.add(file);
    }
  }
  await save(keep);
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const old of await caches.keys())
    if (old.startsWith(prefix) && old !== name) await caches.delete(old);
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(base)) return;
  let file = url.pathname.slice(new URL(base).pathname.length);
  if (!file || file.endsWith('/')) file += 'index.html';
  if (!assets.has(file)) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const hit = await cache.match(base+file);
    if (hit) return hit;
    const response = await fetch(base+file);
    if (response.ok) {
      try { await cache.put(base+file, response.clone()); } catch {}
    }
    return response;
  })());
});

self.addEventListener('message', event => event.waitUntil((async () => {
  const port = event.ports[0];
  try {
    if (event.data === 'download') await save(FILES);
    if (event.data === 'visit') {
      const dir = new URL(event.source.url).pathname.slice(new URL(base).pathname.length).split('/')[0];
      if (dir) await save(FILES.filter(f => !f.endsWith('.glb') &&
        (f.startsWith(dir+'/') || (f.startsWith("shared/") && (dir !== "silbenwege" || !f.includes("vendor/"))))));
      return;
    }
    const cached = new Set((await (await caches.open(name)).keys()).map(r=>r.url));
    port?.postMessage(FILES.every(f=>cached.has(base+f)));
  } catch { port?.postMessage(false); }
})()));
