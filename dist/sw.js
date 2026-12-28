const scope = self.registration.scope
const prefix = 'match-three:' + scope + ':'
const version = prefix + 'd8674c4c812a62cd'
const home = new URL('index.html', scope).href
const assets = ["spillway.html","first-crystal.html","manifest.webmanifest","icons/180.png","icons/192.png","icons/512.png","sounds/air-dusk.mp3","sounds/air-rain.mp3","sounds/house.mp3","sounds/balloon.mp3","sounds/cartoon.mp3","sounds/choir.mp3","sounds/crisp.mp3","sounds/foe.mp3","sounds/gremlins.mp3","sounds/grownups.mp3","sounds/guest.mp3","sounds/jelly.mp3","sounds/kitchen.mp3","sounds/mouth.mp3","sounds/orchestra.mp3","sounds/swamp.mp3","sounds/toybox.mp3"]
// Small screens get smaller pictures. Whichever size is here has to do while offline.
const size = new URL(self.location).search === '?s' ? '-s.avif' : '.avif'
const here = (href) => href.replace(/(-s)?\.avif$/, size)
const files = [
  scope,
  ...assets.map((path) => new URL(path, scope).href),
  ...["rooms","props","raccoon","rats","pigeon","vulture","bull","gorilla","weasel","dog","goose","rhino","mime","penguin","toad","guests","arm","finds","flats","hand","landlord","dusk","alley","hall","park","page","mother","roof","street","shop"].map((name) => new URL('art/' + name + size, scope).href),
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      // Revalidate the page the browser just downloaded and reuse its body on a 304.
      await cache.addAll(files.map((url) => new Request(url, { cache: 'no-cache' })))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if ((key.startsWith(prefix) && key !== version) || key.startsWith('fault-line:' + scope)) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.search = ''
  const path = url.href === home ? scope : url.href
  if (!files.includes(here(path))) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(version)
      return (await cache.match(path)) || fetch(event.request).catch(async (e) => (await cache.match(here(path))) || Promise.reject(e))
    })(),
  )
})
