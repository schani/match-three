// Bundle the prototype and its fonts into one offline file.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const here = (p) => new URL(p, import.meta.url)
const read = (p) => readFileSync(here(p), 'utf8')
const js = await build({
  entryPoints: [here('main.mjs').pathname],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: 'es2021',
})
const fonts = [
  ['Modak', 'modak'],
  ['Share Tech Mono', 'share-tech-mono'],
  ['Michroma', 'michroma'],
  ['Shrikhand', 'shrikhand'],
  ['IM Fell Double Pica', 'im-fell'],
  ['IM Fell Double Pica', 'im-fell-italic', 'italic'],
].map(([name, file, style = 'normal']) =>
  `@font-face{font-family:'${name}';font-style:${style};src:url(data:font/woff2;base64,${readFileSync(here('fonts/' + file + '.woff2')).toString('base64')}) format('woff2')}`,
)
const html = read('index.html')
  .replace('<link rel="stylesheet" href="squish.css" />', () => '<style>' + fonts.join('') + read('squish.css') + '</style>')
  .replace('<script type="module" src="main.mjs"></script>', () => '<script>' + js.outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script>')
writeFileSync(here('play.html'), html)
console.log('play.html · ' + Math.ceil(html.length / 1024) + ' KiB')
