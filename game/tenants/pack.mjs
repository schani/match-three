// Pack pictures and sounds into the few files the page fetches: dist/art, dist/sounds and their index, files.json.
import sharp from 'sharp'
import { wares } from './surprises.mjs'
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
const here = (p) => new URL(p, import.meta.url).pathname
const dist = '../../dist/'
const PHONE = 0.75 // of full size, for screens up to 880 pixels wide

const foes = ['raccoon', 'rats', 'pigeon', 'vulture', 'bull', 'gorilla', 'weasel', 'dog', 'goose', 'rhino', 'mime', 'penguin', 'toad']
const sheets = {
  rooms: ['bed', 'bath', 'chair', 'piano', 'fridge', 'plant', 'clock', 'horn', 'cake', 'loo', 'washer', 'bird', 'tv', 'lamp', 'tank', 'stove', 'fire', 'desk', 'cuckoo', 'trout', 'mirror', 'window', 'volcano', 'phone'],
  props: ['barrel', 'sack', 'watch', 'notes'],
  ...Object.fromEntries(foes.map((n) => [n, [n + 0, n + 1, n + 2]])),
  guests: ['baloney', 'donna', 'babushka', 'achoo', 'octavia', 'bruno', 'watt', 'gulp', 'leon', 'pym', 'disco', 'lou', 'gramps', 'bust0', 'bust1', 'bust2', 'bag0', 'bag1', 'bag2'],
  arm: ['sleeve', 'claw', 'pinch', 'sore'],
  finds: ['cat0', 'cat1', 'cat2', 'parcel', 'dial', 'medal', 'tag', 'slat', 'pull', 'lift', 'plate', 'lens', ...Object.keys(wares).map((n) => 'ware-' + n)],
}
sheets.flats = ['office', 'school', 'parlour', 'kitchen', 'suite', 'dressing', 'mail', 'cellar', 'works', 'attic', 'velvet', 'teal'].map((n) => 'flat-' + n)
const scales = { hand: 0.55, rooms: 0.62, guests: 0.55 }
const backs = new Set(['dusk', 'street', 'alley', 'park', 'hall', 'shop', 'flats', 'roof', 'page'])
for (const d of [dist + 'art', dist + 'sounds']) rmSync(here(d), { recursive: true, force: true }), mkdirSync(here(d), { recursive: true })

const art = {}, jobs = []
async function save(name, image, width, height) {
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
  const raw = { raw: { width: info.width, height: info.height, channels: info.channels } }
  const q = backs.has(name) ? [60, 50] : [62, 54], k = scales[name] || PHONE
  const out = (quality, file, w) => () => sharp(data, raw).resize({ width: w, kernel: 'lanczos3' }).avif({ quality, effort: 4 }).toFile(here(`${dist}art/${file}.avif`))
  art[name] = [width, height]
  jobs.push(out(q[0], name, width), out(q[1], name + '-s', Math.round(width * k)))
}
// Small pictures in rows on one sheet.
for (const [sheet, names] of Object.entries(sheets)) {
  const list = await Promise.all(names.map(async (n) => ({ n, ...(await sharp(here(`art/${n}.webp`)).metadata()) })))
  list.sort((a, b) => b.height - a.height)
  const gap = 8, W = Math.max(sheet === 'rooms' ? 800 : 0, ...list.map((q) => q.width + gap * 2), Math.ceil(Math.sqrt(list.reduce((s, q) => s + (q.width + gap) * (q.height + gap), 0)) * 1.15))
  let x = gap, y = gap, row = 0
  const at = list.map(({ n, width, height }) => {
    if (x + width + gap > W) (x = gap), (y += row + gap), (row = 0)
    art[n] = [width, height, sheet, x, y]
    const spot = { input: here(`art/${n}.webp`), left: x, top: y }
    x += width + gap
    row = Math.max(row, height)
    return spot
  })
  const w = Math.ceil(W / 4) * 4, h = Math.ceil((y + row + gap) / 4) * 4
  await save(sheet, sharp({ create: { width: w, height: h, channels: 4, background: '#0000' } }).composite(at), w, h)
}
const packed = new Set([...Object.values(sheets).flat(), 'coin'])
await Promise.all(readdirSync(here('art')).map(async (f) => {
  const n = f.replace(/\.\w+$/, '')
  if (packed.has(n)) return
  const { width, height } = await sharp(here('art/' + f)).metadata()
  await save(n, sharp(here('art/' + f)), width, height)
}))
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()() }))

// Clips that play together travel together, end to end.
const sounds = {}, groups = {}
for (const f of readdirSync(here('sounds')).sort()) {
  const n = f.replace(/\.\w+$/, '')
  if (n === 'yuck') continue
  const head = n.split('-')[0], bytes = readFileSync(here('sounds/' + f))
  const group = head === 'air' ? n : /^(jelly|mouth|balloon|toybox|cartoon|kitchen|orchestra|swamp|crisp|guest|foe|gremlins|grownups|choir)$/.test(head) ? head : 'house', list = (groups[group] ??= [])
  sounds[n] = [group, list.reduce((s, b) => s + b.length, 0), bytes.length]
  list.push(bytes)
}
for (const [g, list] of Object.entries(groups)) writeFileSync(here(`${dist}sounds/${g}.mp3`), Buffer.concat(list))
writeFileSync(here('files.json'), JSON.stringify({ art, sounds }))
const size = (d, ok = () => true) => (readdirSync(here(d)).filter(ok).reduce((s, f) => s + statSync(here(d + f)).size, 0) / 1024).toFixed(0) + ' KiB'
console.log('art', size(dist + 'art/', (f) => !f.endsWith('-s.avif')), '· for phones', size(dist + 'art/', (f) => f.endsWith('-s.avif')), '· sounds', size(dist + 'sounds/'))
