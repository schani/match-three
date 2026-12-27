import { build, transform } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'
import { app, look } from '../game/app.mjs'
import { faces, gains, grain } from '../game/media.mjs'
import { clips, page, pictures } from '../game/tenants/build.mjs'

const data = (type, bytes) => 'data:' + type + ';base64,' + bytes.toString('base64')
const read = (path) => readFileSync('game/' + path)
const files = {}
for (const name of Object.keys(gains)) {
  const path = 'foley/' + name + '.mp3'
  files[path] = data('audio/mpeg', read(path))
}

// Keep a pixel of padding around each 118px face for filtered edges.
const size = 120
const sheet = sharp(read('terrain/spillway.webp'))
const tiles = []
files.faces = faces.map((row, j) =>
  row.map(([x, y], i) => {
    const left = i * size,
      top = j * size
    const tile = sheet.clone().extract({ left: x - 60, top: y - 61, width: size, height: size })
    tiles.push(
      tile
        .png()
        .toBuffer()
        .then((input) => ({ input, left, top })),
    )
    return [left + 60, top + 61]
  }),
)
const atlas = sharp({
  create: { width: size * faces[0].length, height: size * faces.length, channels: 3, background: 'black' },
})
files['terrain/spillway.webp'] = data(
  'image/webp',
  await atlas
    .composite(await Promise.all(tiles))
    .webp({ quality: 92 })
    .toBuffer(),
)
const [left, top, width, height] = grain
files.grain = [0, 0, width, height]
files['terrain/overburden.webp'] = data(
  'image/webp',
  await sharp(read('terrain/overburden.webp'))
    .extract({ left, top, width, height })
    .webp({ quality: 90 })
    .toBuffer(),
)
files['terrain/dam.webp'] = data('image/webp', read('terrain/dam.webp'))
files['terrain/charges.webp'] = data(
  'image/webp',
  await sharp(read('terrain/charges.webp')).resize(480).webp({ quality: 90 }).toBuffer(),
)
// Only the green channel is sampled by the water shaders.
files['terrain/whitewater.webp'] = data(
  'image/webp',
  await sharp(read('terrain/whitewater.webp')).extractChannel('green').webp({ quality: 60 }).toBuffer(),
)

mkdirSync('dist', { recursive: true })
async function script(entry) {
  const js = await build({
    entryPoints: ['game/' + entry + '.mjs'],
    bundle: true,
    format: 'iife',
    write: false,
    minify: true,
    target: 'es2020',
  })
  return js.outputFiles[0].text
}
const [main, flow, audio] = await Promise.all(['main', 'flow-worker', 'audio-worker'].map(script))
const code =
  'globalThis.faultAssets=' +
  JSON.stringify(files) +
  ';globalThis.faultWorker=' +
  JSON.stringify(flow) +
  ';globalThis.audioWorker=' +
  JSON.stringify(audio) +
  ';' +
  main
const css = read('game.css')
  .toString()
  .replace(/url\('([^']+)'\)/g, (_, path) => {
    const mime = path.endsWith('.jpg') ? 'image/jpeg' : 'font/woff2'
    return 'url("' + data(mime, read(path)) + '")'
  })
const html = read('spillway.html')
  .toString()
  .replaceAll('%APP%', app)
  .replace('<link rel="stylesheet" href="game.css" />', () => '<style>' + css + '</style>')
  .replace('<script type="module" src="main.mjs"></script>', () => '<script>' + code + '</script>')
  .replace(
    '</body>',
    () => '<!-- ' + read('terrain/font-license.txt').toString().replaceAll('--', '–') + ' -->\n</body>',
  )
if (!html.includes('globalThis.faultAssets=') || !html.includes('data:font/woff2'))
  throw Error('Missing inline asset')
writeFileSync('dist/spillway.html', html)
console.log('spillway.html · ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB single-file build')
writeFileSync('dist/index.html', page)
console.log('index.html · ' + Math.ceil(Buffer.byteLength(page) / 1024) + ' KiB')

// The level's scripts share one scope, and its workers are built from the source of its functions.
const crystal = 'first-crystal/'
const scripts = /(?:<script src="[^"]+"><\/script>\s*)+/
const level = read(crystal + 'index.html').toString()
const sources = [...level.match(scripts)[0].matchAll(/src="([^"]+)"/g)].map(([, src]) => read(crystal + src))
const { code: levelCode } = await transform(sources.join('\n'), { minify: true })
const levelHtml = level
  .replace('marcellus.woff2', () => data('font/woff2', read(crystal + 'marcellus.woff2')))
  .replace(scripts, () => '<script>' + levelCode + '</script>\n')
writeFileSync('dist/first-crystal.html', levelHtml)
console.log('first-crystal.html · ' + Math.ceil(Buffer.byteLength(levelHtml) / 1024) + ' KiB')

await sharp(`concept/threesies/${look}-card.webp`).resize(1200, 600).jpeg({ quality: 88 }).toFile('dist/card.jpg')

mkdirSync('dist/icons', { recursive: true })
const icons = [180, 192, 512].map((size) => `icons/${size}.png`)
for (const path of icons)
  await sharp(`concept/threesies/${look}-icon.webp`).resize(parseInt(path.slice(6))).png({ palette: true }).toFile('dist/' + path)
writeFileSync('dist/manifest.webmanifest', read('manifest.webmanifest').toString().replaceAll('%APP%', app))

const assets = [
  'spillway.html',
  'first-crystal.html',
  'manifest.webmanifest',
  ...icons,
  ...clips.map((name) => `sounds/${name}.mp3`),
]
const worker = readFileSync('game/sw.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const path of ['index.html', ...assets, ...pictures.flatMap((name) => [`art/${name}.avif`, `art/${name}-s.avif`])])
  hash.update(readFileSync('dist/' + path))
writeFileSync(
  'dist/sw.js',
  worker
    .replace('__VERSION__', hash.digest('hex').slice(0, 16))
    .replace('__ASSETS__', JSON.stringify(assets))
    .replace('__PICTURES__', JSON.stringify(pictures)),
)
