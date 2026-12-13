// version and files are generated from the production output.
const optional=f=>f.startsWith('ocr/')||f.includes('/stores-')||f.includes('/Nearby-')
const core=files.filter(f=>!optional(f))
async function precache() {
  const cache = await caches.open(version)
  if (!(await Promise.all(core.map(f=>cache.match(new URL(f,self.registration.scope).href)))).every(Boolean)) {
    await cache.addAll(core.map(f => new Request(new URL(f, self.registration.scope), { cache: 'reload' })))
  }
}
self.addEventListener('install', event => event.waitUntil(precache()))
// Storage may be evicted independently of the service worker registration.
self.addEventListener('message', event => {
  if (event.data === 'check-cache') event.waitUntil(precache().catch(() => {}))
})
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open('lucky-resources-v23')
    const urls=new Set(files.filter(optional).map(f=>new URL(f,self.registration.scope).href))
    for(const request of await cache.keys()){
      if(!urls.has(request.url)){await cache.delete(request);continue}
      if(!request.url.includes('/ocr/'))continue
      const relative=request.url.slice(self.registration.scope.length)
      const hit=await cache.match(request)
      if(!hit)continue
      const bytes=await crypto.subtle.digest('SHA-256',await hit.arrayBuffer())
      const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
      if(hash!==assetHashes[relative])await cache.delete(request)
    }
  })())
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('lucky-') && k !== version && k!=='lucky-resources-v23').map(k => caches.delete(k)))))
})
self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req, { cache: 'no-cache' }).catch(async () => (await caches.open(version)).match('index.html', { ignoreVary: true })))
  } else if (files.includes(req.url.slice(self.registration.scope.length))) {
    const name=optional(req.url.slice(self.registration.scope.length))?'lucky-resources-v23':version
    event.respondWith(caches.open(name).then(async cache => {
      const hit=await cache.match(req,{ignoreVary:true})
      if(hit)return hit
      const res=await fetch(req)
      if(res.ok)await cache.put(req,res.clone()).catch(()=>{})
      return res
    }))
  }
})
