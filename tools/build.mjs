import { build } from 'esbuild'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
const types = { mp3: 'audio/mpeg', webp: 'image/webp', woff2: 'font/woff2', svg: 'image/svg+xml' }
const files = {}
for (const folder of ['assets', 'audio'])
  for (const file of readdirSync('game/' + folder)) {
    const mime = types[file.split('.').pop()]
    if (!mime) continue
    const name = folder + '/' + file
    files[name] = 'data:' + mime + ';base64,' + readFileSync('game/' + name).toString('base64')
  }
const js = await build({
  entryPoints: ['game/main.mjs'],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  target: 'es2020',
})
const css = readFileSync('game/game.css', 'utf8').replace(
  /url\(['"]([^'"]+)['"]\)/g,
  (_, path) => 'url("' + files[path] + '")',
)
const html = readFileSync('game/index.html', 'utf8')
  .replace('assets/icon.svg', files['assets/icon.svg'])
  .replace(/<link rel="stylesheet" href="game\.css"\s*\/?\>/, () => '<style>' + css + '</style>')
  .replace(
    '<script type="module" src="main.mjs"></script>',
    () =>
      '<script>globalThis.afterHoursAssets=' +
      JSON.stringify(files) +
      ';' +
      js.outputFiles[0].text +
      '</script>',
  )
  .replace(
    '</body>',
    () =>
      '<!-- ' + readFileSync('game/assets/font-license.txt', 'utf8').replaceAll('--', '–') + ' -->\n</body>',
  )
if (
  !html.includes('<style>') ||
  !html.includes('globalThis.afterHoursAssets=') ||
  !html.includes('data:font/woff2')
)
  throw Error('Missing inline asset')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
console.log('After Hours · ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB single-file build')
