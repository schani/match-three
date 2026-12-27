import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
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
  jpg: 'image/jpeg',
  avif: 'image/avif',
  mp3: 'audio/mpeg',
}
const dist = new URL('../dist/', import.meta.url)
const server = createServer((req, res) => {
  const page = req.url.split('?')[0].slice(1) || 'index.html'
  if (!readdirSync(dist, { recursive: true }).includes(page) || !types[page.split('.').pop()]) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': types[page.split('.').pop()], 'Cache-Control': 'no-store' })
  res.end(readFileSync(new URL(page, dist)))
})
server.listen(port, host, async () => {
  const address = 'http://' + host + ':' + server.address().port + '/'
  console.log(address)
  if (lan) {
    const { default: qr } = await import('qrcode')
    const { mkdirSync } = await import('node:fs')
    mkdirSync('.cache', { recursive: true })
    await qr.toFile('.cache/phone.png', address, { width: 260, margin: 3 })
  }
})
