import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
const port = Number(process.env.PORT || 4173)
const lan = process.argv.includes('--lan')
const wireless = Object.entries(networkInterfaces())
  .filter(([name]) => /^(en|wl)/.test(name))
  .flatMap(([, links]) => links)
  .find(
    (link) =>
      !link.internal &&
      link.family === 'IPv4' &&
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(link.address),
  )
if (lan && !wireless) throw Error('No local Wi-Fi address available')
const host = lan ? wireless.address : '127.0.0.1'
const types = {
  html: 'text/html; charset=utf-8',
  webmanifest: 'application/manifest+json',
  js: 'text/javascript',
  png: 'image/png',
}
const pages = new Map([
  ...['manifest.webmanifest', 'sw.js', 'icons/180.png', 'icons/192.png', 'icons/512.png'].map((name) => [
    '/' + name,
    name,
  ]),
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/soundboard', 'soundboard.html'],
  ['/soundboard.html', 'soundboard.html'],
])
const server = createServer((req, res) => {
  const page = pages.get(req.url.split('?')[0])
  if (!page) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': types[page.split('.').pop()], 'Cache-Control': 'no-store' })
  res.end(readFileSync(new URL('../dist/' + page, import.meta.url)))
})
server.listen(port, host, async () => {
  const address = 'http://' + host + ':' + server.address().port + '/'
  console.log(address)
  console.log('Soundboard · ' + address + 'soundboard')
  if (lan) {
    const { default: qr } = await import('qrcode')
    const { mkdirSync } = await import('node:fs')
    mkdirSync('.cache', { recursive: true })
    await qr.toFile('.cache/phone.png', address, { width: 260, margin: 3 })
  }
})
