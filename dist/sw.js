const scope = self.registration.scope
const prefix = 'fault-line:' + scope + ':'
const version = prefix + '845f5835937559da'
const home = new URL('index.html', scope).href
const assets = ["manifest.webmanifest","icons/180.png","icons/192.png","icons/512.png"]
const files = [home, ...assets.map((path) => new URL(path, scope).href)]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll(files.map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.search = ''
  const path = url.href === scope ? home : url.href
  if (!files.includes(path)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(version)
      return (await cache.match(path)) || fetch(event.request)
    })(),
  )
})
