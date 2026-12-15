import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
const types = { mp3: 'audio/mpeg', webp: 'image/webp', woff2: 'font/woff2', svg: 'image/svg+xml' }
const files = {}
for (const folder of ['terrain', 'foley'])
  for (const file of readdirSync('game/' + folder)) {
    const mime = types[file.split('.').pop()]
    if (!mime) continue
    const name = folder + '/' + file
    files[name] = 'data:' + mime + ';base64,' + readFileSync('game/' + name).toString('base64')
  }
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
async function bundle(page, entry, style, assets) {
  const js = await script(entry)
  let worker = ''
  if (entry === 'main') {
    worker += 'globalThis.faultWorker=' + JSON.stringify(await script('flow-worker')) + ';'
    worker += 'globalThis.audioWorker=' + JSON.stringify(await script('audio-worker')) + ';'
  }
  const css = readFileSync('game/' + style + '.css', 'utf8').replace(
    /url\(['"]([^'"]+)['"]\)/g,
    (_, path) => {
      const src =
        path === 'icons/loader.jpg'
          ? 'data:image/jpeg;base64,' + readFileSync('game/' + path).toString('base64')
          : files[path]
      return 'url("' + src + '")'
    },
  )
  const html = readFileSync('game/' + page + '.html', 'utf8')
    .replace('terrain/icon.svg', files['terrain/icon.svg'])
    .replace('<link rel="stylesheet" href="' + style + '.css" />', () => '<style>' + css + '</style>')
    .replace(
      '<script type="module" src="' + entry + '.mjs"></script>',
      () => '<script>globalThis.faultAssets=' + JSON.stringify(assets) + ';' + worker + js + '</script>',
    )
    .replace(
      '</body>',
      () =>
        '<!-- ' +
        readFileSync('game/terrain/font-license.txt', 'utf8').replaceAll('--', '–') +
        ' -->\n</body>',
    )
  if (
    !html.includes('<style>') ||
    !html.includes('globalThis.faultAssets=') ||
    !html.includes('data:font/woff2')
  )
    throw Error('Missing inline asset')
  writeFileSync('dist/' + page + '.html', html)
  console.log(page + '.html · ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB single-file build')
}
await bundle('index', 'main', 'game', files)
const recordings = Object.fromEntries(Object.entries(files).filter(([name]) => name.startsWith('foley/')))
await bundle('soundboard', 'soundboard', 'soundboard', recordings)

const assets = ['manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png']
mkdirSync('dist/icons', { recursive: true })
const worker = readFileSync('game/sw.js', 'utf8')
const hash = createHash('sha256').update(worker).update(readFileSync('dist/index.html'))
for (const path of assets) {
  const file = readFileSync('game/' + path)
  hash.update(file)
  writeFileSync('dist/' + path, file)
}
writeFileSync(
  'dist/sw.js',
  worker
    .replace('__VERSION__', hash.digest('hex').slice(0, 16))
    .replace('__ASSETS__', JSON.stringify(assets)),
)
