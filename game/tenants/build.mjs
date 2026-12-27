// The page: code, styles and fonts in one file. It fetches pictures and sounds when needed.
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { app } from '../app.mjs'
const here = (p) => new URL(p, import.meta.url)
const text = (p) => readFileSync(here(p), 'utf8'), b64 = (p) => readFileSync(here(p)).toString('base64')
const index = JSON.parse(text('files.json'))

const byG = {}
for (const [n, [g, , l]] of Object.entries(index.sounds)) (byG[g] ??= []).push(`${n.startsWith(g + '-') ? '~' + n.slice(g.length + 1) : n}:${l}`)
const sounds = `const SOUNDS=(()=>{let o={},d=${JSON.stringify(Object.fromEntries(Object.entries(byG).map(([g, l]) => [g, l.join(',')])))};for(let g in d){let p=0;for(let q of d[g].split(',')){let[n,l]=q.split(':');o[n[0]=='~'?g+'-'+n.slice(1):n]=[g,p,l=+l];p+=l}}return o})();`
const glsl = {
  name: 'glsl',
  setup(b) {
    b.onLoad({ filter: /(pen|blobs)\.mjs$/ }, (a) => ({
      contents: readFileSync(a.path, 'utf8').replace(/`(#version 300 es[\s\S]*?)`/g, (_, s) => '`' + s.replace(/\/\/[^\n]*/g, '').replace(/\n\s*/g, '\n').trim() + '`'),
      loader: 'js',
    }))
  },
}
const js = await build({
  entryPoints: [here('main.mjs').pathname], bundle: true, format: 'esm', minify: true, write: false, target: 'es2022',
  define: { ART: JSON.stringify(index.art) }, banner: { js: sounds }, plugins: [glsl],
})
const css = await build({ entryPoints: [here('tenants.css').pathname], minify: true, write: false })
const fonts = [['Shrikhand', 'shrikhand'], ['Bangers', 'bangers']].map(([n, f]) => `@font-face{font-family:'${n}';src:url(data:font/woff2;base64,${b64(`fonts/${f}.woff2`)}) format('woff2')}`)
const prefetch = `<script>{let w=innerWidth,h=innerHeight;if(w&&h){let s=Math.min(w,h*.62)*Math.min(devicePixelRatio||1,2)<=900?'-s':'',l=['dusk','landlord','hand','street','props','rooms'];globalThis._F=Object.fromEntries(l.map(n=>{let p='art/'+n+s+'.avif';return[p,fetch(p,{priority:'high'}).then(r=>r.ok?r.blob():Promise.reject())]}))}}</script>`
export const page = text('index.html')
  .replaceAll('%APP%', app)
  .replace('<link rel="stylesheet" href="tenants.css" />', () => `<style>${fonts.join('')}${css.outputFiles[0].text}</style>`)
  .replace(/src="(levels\/[^"]+)"/g, (_, p) => `src="data:image/webp;base64,${b64(p)}"`)
  // Async: the game starts before the files below it have been read.
  .replace('<script type="module" src="main.mjs"></script>', () => `<script type="module" async>${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>${prefetch}`)
// Everything the page may fetch. Pictures come in two sizes; -s is for phones.
export const pictures = Object.keys(index.art).filter((n) => !index.art[n][2]), clips = [...new Set(Object.values(index.sounds).map(([g]) => g))]
