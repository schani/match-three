import { build } from 'esbuild'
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
async function bundle(page, entry, style, assets) {
  const js = await build({
    entryPoints: ['game/' + entry + '.mjs'],
    bundle: true,
    format: 'iife',
    write: false,
    minify: true,
    target: 'es2020',
  })
  const css = readFileSync('game/' + style + '.css', 'utf8').replace(
    /url\(['"]([^'"]+)['"]\)/g,
    (_, path) => 'url("' + files[path] + '")',
  )
  const html = readFileSync('game/' + page + '.html', 'utf8')
    .replace('terrain/icon.svg', files['terrain/icon.svg'])
    .replace('<link rel="stylesheet" href="' + style + '.css" />', () => '<style>' + css + '</style>')
    .replace(
      '<script type="module" src="' + entry + '.mjs"></script>',
      () =>
        '<script>globalThis.faultAssets=' + JSON.stringify(assets) + ';' + js.outputFiles[0].text + '</script>',
    )
    .replace(
      '</body>',
      () =>
        '<!-- ' + readFileSync('game/terrain/font-license.txt', 'utf8').replaceAll('--', '–') + ' -->\n</body>',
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
