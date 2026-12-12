// version and files are generated from the production output.
async function precache() {
  const cache = await caches.open(version)
  if ((await cache.keys()).length !== files.length) {
    await cache.addAll(files.map(f => new Request(new URL(f, self.registration.scope), { cache: 'reload' })))
  }
}
self.addEventListener('install', event => event.waitUntil(precache()))
// Storage may be evicted independently of the service worker registration.
self.addEventListener('message', event => {
  if (event.data === 'check-cache') event.waitUntil(precache().catch(() => {}))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('lucky-') && k !== version).map(k => caches.delete(k)))))
})
self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req, { cache: 'no-cache' }).catch(async () => (await caches.open(version)).match('index.html', { ignoreVary: true })))
  } else if (files.includes(req.url.slice(self.registration.scope.length))) {
    event.respondWith(caches.open(version).then(async cache => (await cache.match(req, { ignoreVary: true })) || fetch(req)))
  }
})
