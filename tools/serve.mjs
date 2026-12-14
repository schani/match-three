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
const pages = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/soundboard', 'soundboard.html'],
  ['/soundboard.html', 'soundboard.html'],
])
const server = createServer((req, res) => {
  const page = pages.get(req.url)
  if (!page) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(readFileSync(new URL('../dist/' + page, import.meta.url)))
})
server.listen(port, host, async () => {
  const address = 'http://' + host + ':' + port + '/'
  console.log(address)
  console.log('Soundboard · ' + address + 'soundboard')
  if (lan) {
    const { default: qr } = await import('qrcode')
    const { mkdirSync } = await import('node:fs')
    mkdirSync('.cache', { recursive: true })
    await qr.toFile('.cache/phone.png', address, { width: 260, margin: 3 })
  }
})
