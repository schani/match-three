import { Game, HOUR, N, options } from './game.mjs'
import { FIRST, kinds } from './families.mjs'
import { BAG, BUST, guests, isBag, isBust, isGuest, isTenant, isWall } from './guests.mjs'
import { Show } from './show.mjs'
import { Hall } from './hall.mjs'
import { Mind, Face, cast, names, pick } from './rig.mjs'
import { drawFace, drawTenant, faceDirty, ink, clamp, mix, print, white, xray } from './draw.mjs'
import { guestBody, guestPose } from './costumes.mjs'
import { Boom, spring as back } from './boom.mjs'
import { compiled, createStage } from './pen.mjs'
import { createBlobs } from './blobs.mjs'
import { Landlord } from './landlord.mjs'
import { Street } from './street.mjs'
import { bustOf, drawBust, glance } from './bust.mjs'
import { bagOf, drawBag, drawFlies } from './bag.mjs'
import { createMenu } from './menu.mjs'
import { Light, shade } from './light.mjs'
import { Rooms } from './rooms.mjs'
import { Limbs, gloves } from './limbs.mjs'
import { Weather } from './weather.mjs'
import { createSound, packs, casts, events } from './sound.mjs'
import { file, pictures } from './files.mjs'
import { tune } from './soft.mjs'
import { row } from '../engine.mjs'
import { animate, gameCanvas, waterScale } from '../timing.mjs'

const $ = (id) => document.getElementById(id)
const store = (k, v) => {
  try {
    if (v === undefined) return JSON.parse(localStorage.getItem('tenants.' + k))
    localStorage.setItem('tenants.' + k, JSON.stringify(v))
  } catch {}
}
Object.assign(tune, { melt: 0.95, softness: 0.55, bounce: 0.55 })
let speed = 1, auto = false
const sound = createSound(), limbs = new Limbs(), weather = new Weather(sound)
let landlord, street, rooms, show, hall, menu
const opt = Object.assign({ gentle: matchMedia('(prefers-reduced-motion: reduce)').matches, buzz: true, below: true, air: true, sky: 'auto' }, store('opt'))
const buzz = (p) => opt.buzz && navigator.vibrate?.(p)

const board = new Game((name, x, d, b) => {
  if (name === 'pop') burst(x, d)
  if (name === 'melt') {
    sound.play('melt', x, { n: d.list.length, chain: board.chain })
    sound.say(d.kind, 'joy', x, 0.45)
    d.big = new Face('bliss')
    d.seed = d.list[0].seed
  }
  if (name === 'squeeze') sound.play('squeeze', x)
  if (name === 'nope') {
    const b = board.swaps.at(-1)?.a
    sound.play('nope', x)
    buzz([16, 40, 16])
    for (const s of board.swaps) if (s.state === 'nope') for (const q of [s.a, s.b]) q.mind?.stir('nope', 1.5, 4)
    if (b) sound.say(b.kind, 'nope', x, 0.5)
    d = b
  }
  if (name === 'land') {
    if (isBust(b)) {
      sound.one('bust-land', x, clamp(d / 14, 0.15, 1), 0.92 + 0.16 * b.seed)
      if (d > 7) board.world.shove(x, b.cy + 0.5, 2.4, 1.6), rooms.rattle(x, b.cy, 1.2), buzz(40), opt.gentle || (boom.speed[1] += 14 * d)
      return
    }
    if (isBag(b)) return sound.one('bag-land', x, clamp(d / 24, 0.1, 0.5), 1.2)
    sound.play('land', x, { speed: d })
    b.mind?.stir('land', 0.55, 3)
  }
  if (name === 'win' || name === 'lose') {
    sound.one(name, 3.5, 0.6)
    buzz(name === 'win' ? [30, 50, 30, 50, 90] : 220)
    if (name === 'win') hall.ready(board.bench.slice(0, 2)), sound.one('cheer', 3.5, 0.9), hop(3.5, 7, 4, 1), (party = 2.4), opt.below && kinds.forEach((k) => sound.band.hire(k, 6))
    for (const b of board.world.bodies) b.mind?.feel(name === 'win' ? pick(['starry', 'laugh', 'whee', 'love']) : pick(['scream', 'cry', 'shock', 'scared']), 3, 9)
  }
  if (name === 'reach') sound.say(d.b.kind, 'fear', x, 0.6)
  if (name === 'ouch') {
    sound.one('cheer', x, 0.7, 1.06)
    buzz([20, 30, 60])
    hop(d.cx, d.cy, 2.2, 1)
    d.mind?.feel('starry', 2, 8)
  }
  if (name === 'snatch') {
    buzz(140)
    for (const b of board.world.bodies) if (Math.hypot(b.cx - x, b.cy - d.b.cy) < 2.4) b.mind?.feel(pick(['cry', 'shock', 'sad', 'scared']), 1.6, 6)
  }
  if (name === 'nudge') for (const b of d) b.mind?.feel(pick(['kiss', 'plead', 'smitten']), 1.2, 3)
  if (name === 'guest') show?.enter(d, x)
  if (name === 'throw') sound.one('bag-throw', x, 0.8)
  if (name === 'bury' || name === 'spill') {
    const b = name === 'bury' ? d : d.o
    sound.one(name === 'bury' ? 'bag-land' : 'bag-spill', x, 0.9)
    sound.say(b.was, 'fear', x, 0.4)
    show.slime(x, b.cy, 7)
    rooms.rattle(x, b.cy, 1)
    board.world.shove(x, b.cy, name === 'bury' ? 5 : 2, 1.8)
    buzz(name === 'bury' ? 90 : 40)
    for (const o of board.world.bodies) if (o !== b && Math.hypot(o.cx - x, o.cy - b.cy) < 1.6) o.mind?.feel(pick(['yuck', 'shock', 'scream']), 1.4, 6)
  }
  if (name === 'clean') show.rubbish(x, d.cy), (d.mind = new Mind(d.kind)), d.mind.feel(pick(['dizzy', 'yuck', 'starry']), 1.6, 8), board.push(d, 0, -3)
  if (name === 'act') show.begin(d)
  if (name === 'cue') {
    show.cue(d)
    if (/^(choo|burp|land|boo|open|floor)$/.test(d.name)) buzz(d.name === 'land' ? 160 : 40)
  }
  if (name === 'bye') show.leave(d)
  if (name === 'burp') {
    buzz(180)
    if (!opt.gentle) (boom.speed[1] -= 200), (boom.speed[2] += 0.7)
    for (const b of board.world.bodies) for (let i = 1; i < b.v.length; i += 2) b.v[i] -= 5 + 9 * Math.exp((b.cy - 7) * 0.5)
    for (const b of board.world.bodies) b.mind?.stir('hit', 1.6, 5)
  }
  if (name === 'offer') letGo(), (wish = picked = null), hall.call(d)
  if (name === 'restart') {
    hall.off()
    street.pictures.filter((k) => !street.needs.includes(k)).forEach(kit.forget)
    street = Object.assign(new Street(kit), { shown: 1 })
    boom.couriers.length = hops.length = party = 0
    hand = picked = wish = null
    rooms.move()
    lease = board.level
  }
  landlord?.on(name, d, x)
  street?.on(name, d, x)
  if (name === 'end') buzz(180), menu.end()
})
const boom = new Boom(board.world)

function burst(x, { n, chain, y, group }) {
  if (group.kind === BAG) return show.rubbish(x, y), rooms.rattle(x, y, 1), buzz(40)
  if (group.kind === BUST) return show.crumble(x, y), rooms.rattle(x, y, 1), buzz(60)
  const solo = group.list.length === 1, power = Math.sqrt(n / 3)
  rooms.rattle(x, y, power)
  weather.blow((x < 3.5 ? -1 : 1) * 0.5 * power)
  buzz(solo ? 8 : Math.min(70, 12 * n))
  sound.dip(solo ? 0.2 : n > 4 || chain > 2 ? 0.75 : 0.45)
  if (!solo) sound.chime(x, n, chain)
  if (opt.below) sound.band.hire(group.kind, 4 + n)
  boom.pop(group)
  sound.play(n > 4 || chain > 3 ? 'big' : 'pop', x, { n, chain })
  if (n > 4 || chain > 3) sound.play('pop', x, { n, chain })
  for (const b of board.world.bodies) {
    const d = Math.hypot(b.cx - x, b.cy - y)
    if (d < 1.7 + 0.2 * n) b.mind?.stir('hit', 1.1, 4)
    else if (d < 3.2 + 0.2 * n) b.mind?.feel(pick(['shock', 'scream', 'brace', 'uhoh', 'starry']), 0.5 + Math.random() * 0.4, 3)
  }
  // The house warms up: a wave of arms for the second burst in a row, dancing from the third.
  if (solo) return
  const heat = Math.min(5, chain + (n > 5))
  if (heat > 1) hop(x, y, 1.5 + 0.3 * heat, 1)
  if (heat > 2) party = 0.7 * heat
}
// Arms up and a jump, from x, y outward, or up the house from the ground floor.
let hops = [], party = 0, foot = 0
function hop(x, y, power, times) {
  for (const b of board.world.bodies) for (let i = 0; i < times; i++) hops.push({ b, power, wait: 0.3 + 0.1 * Math.hypot(b.cx - x, times > 1 ? (y - b.cy) * 1.6 : b.cy - y) + i * 0.5 })
}
const HOP_MOODS = ['whee', 'laugh', 'starry'], DANCE_MOODS = ['hum', 'laugh', 'whee', 'giggle']
function dance(dt) {
  if (hops.length) {
    let w = 0
    for (let i = 0; i < hops.length; i++) {
      const h = hops[i]
      if ((h.wait -= dt) > 0) {
        hops[w++] = h
        continue
      }
      if (h.b.group || h.b.partner) continue
      board.push(h.b, 0, -h.power)
      h.b.mind?.feel(pick(HOP_MOODS), 0.55, 4)
    }
    hops.length = w
  }
  if ((party = board.paid() && !board.over ? 0 : Math.max(0, party - dt)) && (foot += dt / sound.band.beat) >= 1) {
    foot %= 1
    dance.left = !dance.left
    for (const b of board.world.bodies) {
      if (b.group || b.partner) continue
      const side = (Math.floor(b.hx) + Math.floor(b.hy)) % 2 === +dance.left ? 1 : -1
      board.push(b, side * 1.1, -1.5)
      b.mind?.feel(pick(DANCE_MOODS), 0.7, 3)
    }
  }
}

// Phones of one make show an offscreen canvas more often than they refresh the page.
const offscreen = () => {
  try {
    return !!new OffscreenCanvas(1, 1).getContext('webgl2')
  } catch {}
}
const element = $('stage'), canvas = offscreen() ? gameCanvas(element) : element
let stage, page, blobs, lamps
try {
  stage = createStage(canvas)
  page = stage.pen()
  blobs = createBlobs(stage.gl)
} catch (e) {
  document.body.textContent = e.message
  throw e
}
// A frame around the page may not have its size yet.
while (!innerWidth || !innerHeight) await new Promise((ok) => setTimeout(ok, 8))
const small = Math.min(innerWidth, innerHeight * 0.62) * Math.min(devicePixelRatio || 1, 2) <= 900
const art = pictures(ART, small)
// Drawn at about their own size: no smaller copies.
for (const k of ['dusk', 'street', 'alley', 'park', 'hall', 'landlord']) art[k].plain = true
await Promise.all(["20px 'Shrikhand'", "20px 'Bangers'"].map((f) => document.fonts.load(f, 'A1')))
stage.warm('Bangers', "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?$,'abcdefghiklmnoprstuvwyz.♪♫✓")
stage.warm('Shrikhand', '0123456789')
lamps = new Light(stage)
rooms = new Rooms(art, stage)
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
canvas.addEventListener('webglcontextrestored', () => {
  stage.start()
  blobs = createBlobs(stage.gl)
  lamps = new Light(stage)
  rooms.scale = 0
  layout()
})
const v = { x: 0, w: 390, left: 6, top: 200, cell: 54, dpr: 1, t: 0, dt: 0, hand: null, dusk: 0, wind: 0, wet: 0 }
let scale = 1, area = {}, inked = 0, lease = board.level
function layout() {
  const w = innerWidth, h = innerHeight
  if (!w || !h) return
  v.w = Math.min(w, h * 0.62)
  v.x = (w - v.w) / 2
  v.cell = Math.min((v.w - 14) / N, (h * 0.555) / N)
  const size = v.cell * N
  v.left = (w - size) / 2
  v.top = Math.round((h - size) * 0.545)
  v.dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.6e6 / (w * h))) * scale
  canvas.width = Math.round(w * v.dpr)
  canvas.height = Math.round(h * v.dpr)
  board.top = -v.top / v.cell
  blobs.resize(v.dpr * v.cell, board.top)
  area = {
    top: { y: 0, h: v.top - 5 },
    bottom: { y: v.top + size + 5, h: h - v.top - size - 5 },
  }
  for (const a of Object.values(area)) a.u = Math.min(1.25, v.w / 390, (a.h - (a === area.bottom ? 50 : 0)) / (a === area.bottom ? 150 : 215))
  area.bottom.safe = h - 56
  const css = document.documentElement.style
  css.setProperty('--left', v.x + 'px')
  css.setProperty('--wide', v.w + 'px')
  css.setProperty('--top', v.top + 'px')
  const px = (v.dpr / scale) * v.cell, fine = Math.min(256, Math.ceil((px * 1.45) / 32) * 32)
  if (inked !== fine) stage.pack([...kinds.map((k) => print(k, (inked = fine))), ...gloves()])
  rooms.paint(px)
}
addEventListener('resize', layout)
layout()

// ---- scenery
const targets = {
  watch: () => landlord.clock,
  bill: () => [v.left + landlord.slots[1][0] * v.cell, v.top + landlord.slots[1][1] * v.cell],
}
const kit = { art, game: board, sound, boom, has: (name) => !!stage.find(art[name]), forget: (name) => stage.forget(art[name]), target: (name) => targets[name]() }
show = new Show({ ...kit, rooms })
hall = new Hall({ ...kit, show, body: (c, b, dark) => visitor(c, b, dark) })
landlord = new Landlord(kit)
board.source = landlord.source
street = new Street(kit)

// ---- drawer
const chip = (box, label, on) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.setAttribute('role', 'radio')
  b.textContent = label
  b.onclick = () => (sound.start(), on())
  box.append(b)
  return b
}
Object.assign(sound.mix, store('mix') || {})
sound.cast = store('cast') ?? 'gremlins'
const samples = { n: 3, chain: 1, speed: 9 }
// Loading a pack takes a moment the first time.
const demo = (fn) => sound.load().then(() => setTimeout(fn, 90))
const packChips = packs.map(([id, label]) => chip($('packs'), label, () => {
  for (const k in sound.mix) sound.mix[k] = id
  showMix()
  demo(() => ['melt', 'pop', 'land', 'eye'].forEach((n, i) => setTimeout(() => sound.play(n, 3.5, samples), [0, 520, 950, 1150][i])))
}))
const castChips = casts.map(([id, label]) => chip($('casts'), label, () => {
  sound.cast = id
  showMix()
  demo(() => ['joy', 'fear', 'poke', 'strain'].forEach((a, i) => setTimeout(() => sound.say([0, 1, 3, 2][i], a, 3.5, 0.6), i * 620)))
}))
$('packs').setAttribute('role', 'radiogroup')
$('casts').setAttribute('role', 'radiogroup')
const mixRows = Object.entries(events).map(([id, [label]]) => {
  const r = document.createElement('div')
  r.className = 'row'
  r.innerHTML = `<b>${label}</b><button aria-label="Previous ${label}">‹</button><span></span><button aria-label="Next ${label}">›</button><button class="hear" aria-label="Play ${label}"></button>`
  const [prev, next, hear] = r.querySelectorAll('button')
  const listen = () => demo(() => sound.play(id, 3.5, samples))
  const turn = (d) => {
    sound.start()
    const i = packs.findIndex((p) => p[0] === sound.mix[id])
    sound.mix[id] = packs[(i + d + packs.length) % packs.length][0]
    showMix()
    listen()
  }
  prev.onclick = () => turn(-1)
  next.onclick = () => turn(1)
  hear.onclick = () => (sound.start(), listen())
  $('mix').append(r)
  return [id, r.querySelector('span')]
})
function showMix() {
  const used = new Set(Object.values(sound.mix))
  packs.forEach(([id], i) => packChips[i].setAttribute('aria-checked', used.size === 1 && used.has(id)))
  casts.forEach(([id], i) => castChips[i].setAttribute('aria-checked', sound.cast === id))
  for (const [id, span] of mixRows) span.textContent = packs.find((p) => p[0] === sound.mix[id])[1]
  store('mix', sound.mix)
  store('cast', sound.cast)
}
showMix()

let tab = 'guests'
function openTab(id) {
  tab = id
  for (const b of $('tabs').children) {
    b.setAttribute('aria-selected', b.dataset.tab === id)
    $(b.dataset.tab).hidden = b.dataset.tab !== id
  }
}
for (const b of $('tabs').children) b.onclick = () => openTab(b.dataset.tab)
openTab(tab)
const drawer = (open) => {
  $('drawer').hidden = !open
  if (!open) for (const c of $('drawer').querySelectorAll('canvas')) c.width = 0
}
$('close').onclick = () => (drawer(false), menu.open())

const field = (label, props, set, show) => {
  const r = document.createElement('label'), input = document.createElement('input'), out = document.createElement('output')
  Object.assign(input, props)
  const read = () => (props.type === 'range' ? +input.value : input.checked)
  const put = () => (out.textContent = show ? show(read()) : '')
  input.oninput = () => (set(read()), put())
  put()
  r.append(label, input, out)
  $('feel').append(r)
}
const two = (n) => n.toFixed(2)
for (const [label, key, min, max] of [['Softness', 'softness', 0, 1], ['Bounce', 'bounce', 0, 1], ['Blast', 'blast', 0, 2], ['Fuse time', 'melt', 0.3, 1.8]])
  field(label, { type: 'range', min, max, step: 0.01, value: tune[key] }, (n) => (tune[key] = n), two)
field('Speed', { type: 'range', min: 0.1, max: 1, step: 0.01, value: 1 }, (n) => (speed = n), two)
field('Free swaps', { type: 'checkbox' }, (on) => (board.free = on))
field('Autoplay', { type: 'checkbox' }, (on) => (auto = on))
const keep = (key, set = () => {}) => (on) => ((opt[key] = on), set(on), store('opt', opt))
const applied = {
  gentle: (on) => (boom.gentle = on),
  below: (on) => on || sound.band.until.fill(0),
  air: (on) => (sound.ambience = on),
}
for (const k in applied) applied[k](opt[k])
for (const [label, key] of [['Band', 'below'], ['Ambience', 'air'], ...(navigator.vibrate ? [['Vibration', 'buzz']] : [])]) field(label, { type: 'checkbox', checked: opt[key] }, keep(key, applied[key]))
const skies = [['auto', 'Showers'], ['clear', 'Dry'], ['rain', 'Rain']]
const skyChips = skies.map(([id, label]) => chip($('sky'), label, () => (keep('sky')(id), showSky())))
function showSky() {
  weather.mode = opt.sky
  skies.forEach(([id], i) => skyChips[i].setAttribute('aria-checked', id === opt.sky))
}
showSky()
if (opt.mute) sound.toggle()
function saveGame() {
  // While the rent is being settled, what was saved before it stays.
  if (!board.paid() || board.offer) store('game', board.save())
}
setInterval(() => document.hidden || board.paused || saveGame(), 2000)
document.addEventListener('visibilitychange', () => {
  sound.rest(document.hidden)
  if (!document.hidden) return
  saveGame()
  if ($('drawer').hidden) menu.open()
})
menu = createMenu({
  board, sound, store,
  flags: { sound: () => !opt.mute, effects: () => !opt.gentle },
  flip: { sound: () => keep('mute', () => sound.toggle())(!opt.mute), effects: () => keep('gentle', applied.gentle)(!opt.gentle) },
  more: () => drawer(true),
  keep: saveGame,
})

// Who drops in, and a way to have them over now.
const album = guests.map((g, i) => {
  const r = document.createElement('div')
  r.className = 'guest'
  r.innerHTML = `<canvas width="0" height="152"></canvas><div><b>${g.name}</b><p>${g.line}</p></div><button aria-label="Invite ${g.name}">Invite</button>`
  r.lastChild.onclick = () => {
    sound.start()
    if (board.invite(FIRST + i)) drawer(false), menu.close()
    else sound.play('nope', 3.5)
  }
  $('guests').append(r)
  return { r, c: null, mind: new Mind(FIRST + i) }
})
async function photos() {
  const { sheet } = art[guests[0].id], all = await createImageBitmap(await file(sheet.path)), k = all.width / sheet.width
  for (const [i, a] of album.entries()) {
    const { x, y, width, height } = art[guests[i].id]
    a.photo = await createImageBitmap(all, x * k, y * k, width * k, height * k)
  }
}
function drawAlbum(dt) {
  photos.done ??= photos()
  const from = $('guests').scrollTop, to = from + $('guests').clientHeight
  for (const [i, a] of album.entries()) {
    const { r, mind, photo } = a
    const y = r.offsetTop - $('guests').offsetTop
    if (!photo || y > to || y + r.offsetHeight < from) continue
    const c = (a.c ??= r.firstChild.getContext('2d'))
    if (!c.canvas.width) c.canvas.width = 144
    mind.step(dt, Math.sin(v.t * 0.7 + i) * 0.8, Math.sin(v.t * 0.5 + i) * 0.5, 'idle')
    c.setTransform(2, 0, 0, 2, 0, 0)
    c.clearRect(0, 0, 72, 76)
    c.save()
    c.translate(36, 45)
    c.scale(48, 48)
    guestPose(c, FIRST + i, v.t)
    guestBody(c, FIRST + i, photo)
    drawFace(c, FIRST + i, mind.face)
    c.restore()
  }
}

// Every expression on every family.
const gallery = names.map((n) => cast.slice(0, FIRST).map(() => Object.assign(new Face(n), { x: 0, y: 0 })))
function drawGallery(dt) {
  const c = $('faces').firstChild, w = $('faces').clientWidth - 32, s = w / (FIRST + 1.1), line = s * 1.12, k = Math.min(2, devicePixelRatio)
  const H = names.length * line + 8, from = $('faces').scrollTop - line, to = from + $('faces').clientHeight + line * 2
  if (c.width !== Math.round(w * k)) (c.width = Math.round(w * k)), (c.height = Math.round(H * k)), (c.style.height = H + 'px')
  const g = c.getContext('2d')
  g.setTransform(k, 0, 0, k, 0, 0)
  g.clearRect(0, 0, w, H)
  names.forEach((n, r) => {
    const y = (r + 0.55) * line
    if (y < from || y > to) return
    g.fillStyle = ink
    g.font = "400 12px 'Bangers'"
    g.textAlign = 'left'
    g.fillText(n, 0, y + 5)
    gallery[r].forEach((f, kind) => {
      f.step(dt, Math.sin(v.t * 0.7 + kind) * 0.8, Math.sin(v.t * 0.5) * 0.5)
      drawTenant(g, kind, s * (1.6 + kind), y, s * 0.94, f, { seed: 0 })
    })
  })
}

// ---- pointer
let hand = null, picked = null, wish = null
const point = (e) => [(e.clientX - v.left) / v.cell, (e.clientY - v.top) / v.cell]
const letGo = () => {
  if (hand?.body) hand.body.pull = null
  hand = null
}
const zone = (e) => (e.clientY < area.top.h ? 'top' : e.clientY > area.bottom.y ? 'bottom' : '')
element.addEventListener('pointerdown', (e) => {
  sound.start()
  if (!$('drawer').hidden) return drawer(false), menu.open()
  if (menu.shown) return menu.close()
  if (e.clientX < v.x || e.clientX > v.x + v.w) return
  // The newest finger counts, whatever the others rest on.
  if (hand) lift()
  element.setPointerCapture(e.pointerId)
  const z = zone(e)
  if (z) {
    hand = { id: e.pointerId, zone: z, x: e.clientX, y: e.clientY }
    ;(z === 'top' ? landlord : street).tap(e.clientX, e.clientY, { ...v, ...area[z] })
    return
  }
  if (hall.on) return (hand = { id: e.pointerId, zone: 'stage' }), hall.press(...point(e))
  if (board.over) return
  wish = null
  touch(e.pointerId, ...point(e))
})
// Under the finger: somebody, even in mid-air, or an empty room. Both are held until they are ready to move.
function touch(id, x, y) {
  const far = (b) => Math.hypot(b.cx - x, b.cy - y), i = board.hit(x, y)
  const body = board.idle().filter((b) => far(b) < 0.62).sort((a, b) => far(a) - far(b))[0]
  if (body && isWall(body)) return knock(body), (hand = picked = null)
  hand = body || i >= 0 ? { id, i, body, x, y, px: x, py: y, early: true } : null
  settle()
}
function settle() {
  const { id, body, x, y, px, py } = hand || {}
  if (!hand?.early || board.over) return
  if (body && !board.idle().includes(body)) return touch(id, px, py)
  const i = body ? board.cells.indexOf(body) : hand.i
  if (board.ready(i)) take(id, i, x, y), Object.assign(hand, { px, py })
}
function take(id, i, x, y) {
  const body = board.cells[i]
  hand = { id, i, body, x, y, ox: clamp(x - body.cx, -0.4, 0.4), oy: clamp(y - body.cy, -0.4, 0.4), px: x, py: y, swap: null, plans: board.plans(i) }
  board.world.shove(x, y, 1.6, 0.5)
  sound.play('poke', x)
  body.mind?.stir('poke', 1, 6)
  if (Math.random() < 0.6) sound.say(body.kind, 'poke', x, 0.45)
  // Whoever could go along raises a hand.
  if (!isGuest(body)) for (const b of board.friends(i)) board.push(b, 0, -1.6), b.mind?.feel(pick(['grin', 'whee', 'starry']), 1.1, 5)
}
// Marble does not care; rubbish wobbles.
function knock(b) {
  if (isBag(b)) return board.push(b, 0, -2.5), sound.one('bag-land', b.cx, 0.3, 1.5), buzz(12)
  sound.one('bust-tap', b.cx, 0.6, 0.92 + 0.16 * b.seed)
  buzz(12)
}
// Which neighbor a drag means, and the side to pass on.
function aim(h) {
  const dx = h.px - h.x, dy = h.py - h.y
  if (Math.hypot(dx, dy) < 0.14) return null
  const wide = Math.abs(dx) > Math.abs(dy), way = Math.sign(wide ? dx : dy), j = h.i + way * (wide ? 1 : N)
  return { j: !wide || Math.floor(j / N) === row(h.i) ? j : -1, wide, way, d: Math.abs(wide ? dx : dy), side: wide ? (dy > 0.02 ? -way : way) : dx > 0 ? way : -way }
}
function pull() {
  if (!hand.swap) {
    hand.i = board.cells.indexOf(hand.body)
    const a = aim(hand)
    if (!a) return
    const wall = board.cells[a.j]
    if (wall && isWall(wall)) {
      if (a.d < 0.3) return
      const { body } = hand
      letGo()
      if (board.call(body)) return
      board.push(body, (body.hx - wall.hx) * 5, (body.hy - wall.hy) * 5)
      body.mind?.stir('nope', 1.5, 4)
      return knock(wall)
    }
    hand.swap = board.begin(hand.i, a.j, a.side)
    hand.wide = a.wide
    hand.way = a.way
    picked = null
  }
  if (!hand.swap) return
  board.drag(hand.swap, (hand.wide ? hand.px - hand.x : hand.py - hand.y) * hand.way)
  if (hand.swap.state !== 'drag') letGo()
}
element.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || hand?.id === e.pointerId) v.hand = [e.clientX, e.clientY]
  if (hand?.id !== e.pointerId) return
  if (hand.zone === 'stage') hall.press(...point(e))
  if (hand.zone) return
  ;[hand.px, hand.py] = point(e)
  if (!hand.early) pull()
})
element.addEventListener('pointerup', (e) => {
  if (hand?.id !== e.pointerId) return
  if (hand.zone) {
    if (hand.zone === 'stage') hall.release()
    hand = null
    if (e.pointerType !== 'mouse') v.hand = null
    return
  }
  if (e.pointerType !== 'mouse') v.hand = null
  lift()
})
function lift() {
  hall.held = null
  const { swap, i, body, zone } = hand, a = aim(hand), d = swap ? (hand.wide ? hand.px - hand.x : hand.py - hand.y) * hand.way : 0
  letGo()
  if (zone) return
  // Too early to move: remember it for a moment.
  if (!swap && a?.d > 0.25) wish = { i, body, by: a.j - i, side: a.side, left: 1.5 }
  if (!swap && !wish && board.cells[i] && board.call(board.cells[i])) return (picked = null)
  if (wish) return
  if (swap) return board.release(swap, d > 0.25)
  const from = picked && board.cells.indexOf(picked)
  picked = null
  const next = from != null && from >= 0 ? board.begin(from, i) : null
  if (next) board.release(next, true)
  else if (from !== i) picked = board.cells[i]
}
element.addEventListener('pointercancel', () => {
  if (hand?.swap) board.release(hand.swap, false)
  hall.held = null
  letGo()
  v.hand = null
})
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  if (!$('drawer').hidden) drawer(false), menu.open()
  else menu.shown ? menu.close() : menu.open()
})

// What the move in hand would burst, from the first touch until it does.
let eased = 0
const EMPTY = []
function offer(dt) {
  let s = null, g = null
  const swaps = board.swaps, groups = board.groups
  for (let i = 0; i < swaps.length; i++) {
    const q = swaps[i]
    if (q.plan.length && (q.state === 'drag' || q.state === 'go')) { s = q; break }
  }
  if (!s) {
    for (let i = 0; i < groups.length; i++) {
      const q = groups[i]
      if (q.move && !q.move.pick) { g = q; break }
    }
  }
  const list = s ? s.plan : g ? g.move.groups.map((q) => ({ kind: q.kind, n: q.list.length })) : hand?.plans || EMPTY
  if (list.length || (eased += dt) > 0.2) (street.offer = list), (street.sure = s?.state === 'go' || !!g), (eased = 0)
}

// ---- minds
const focus = [3.5, -2], LOW_MOODS = ['worry', 'gulp', 'plead', 'scared'], groupRad = []
function feel(dt) {
  const bodies = board.world.bodies, groups = board.groups, blen = bodies.length, glen = groups.length
  const g0 = groups[0]
  let air = null
  if (!(hand && !hand.zone) && !g0) {
    for (let i = 0; i < blen; i++) if (bodies[i].air) { air = bodies[i]; break }
  }
  let hasGoal = false, goalX = 0, goalY = 0
  if (hand && !hand.zone) (hasGoal = true), (goalX = hand.px), (goalY = hand.py)
  else if (g0) (hasGoal = true), (goalX = g0.x), (goalY = g0.y)
  else if (air) (hasGoal = true), (goalX = air.cx), (goalY = air.cy)
  if (hasGoal) {
    const f = 1 - Math.exp(-dt * 12)
    focus[0] += (goalX - focus[0]) * f
    focus[1] += (goalY - focus[1]) * f
  }
  for (let i = 0; i < glen; i++) groupRad[i] = 0.35 * Math.sqrt(groups[i].list.length)
  const prey = board.reach?.b, lowTime = board.time < 12 && !board.nap && !board.over, dt25 = dt * 0.25
  const wind = v.wind, gust05 = weather.gust * 0.5, fx = focus[0], fy = focus[1]
  for (let i = 0; i < blen; i++) {
    const b = bodies[i]
    if (isWall(b)) continue
    const m = (b.mind ??= new Mind(b.kind))
    if (b.group) continue
    const bcx = b.cx, bcy = b.cy, bk = b.kind
    let mate = null
    if (!b.air) {
      for (let j = blen - 1; j >= 0; j--) {
        const o = bodies[j]
        if (o === b || o.kind !== bk || o.group) continue
        const dx = o.cx - bcx, dy = o.cy - bcy
        if (dx * dx + dy * dy < 1.69) { mate = o; break }
      }
    }
    let near = 9
    for (let j = 0; j < glen; j++) {
      const q = groups[j], dx = bcx - q.x, dy = bcy - q.y
      const d = Math.sqrt(dx * dx + dy * dy) - groupRad[j]
      if (d < near) near = d
    }
    if (b.air) m.stir('fall', 0.5, 2)
    else if (near < 1.75) {
      m.stir('dread', 0.7, 3)
      if (!b.scared && Math.random() < 0.16) sound.say(bk, 'fear', bcx, 0.3)
      b.scared = true
    } else b.scared = false
    if (b === prey) (b.scared = true), m.feel(board.reach.t > 0.55 ? 'scream' : 'scared', 0.3, 7)
    else if (prey) {
      const dx = bcx - prey.cx, dy = bcy - prey.cy
      if (dx * dx + dy * dy < 2.25) m.feel(b.seed < 0.5 ? 'worry' : 'uhoh', 0.3, 2)
      else if (lowTime && Math.random() < dt25) m.feel(pick(LOW_MOODS), 1.4, 1)
    } else if (lowTime && Math.random() < dt25) m.feel(pick(LOW_MOODS), 1.4, 1)
    if (b.partner) m.feel(b.partner.partner === b && hand?.body === b ? 'stretch' : 'squash', 0.25, 4)
    else if (b.stress > 0.95 && !b.air) m.feel('squash', 0.3, 3)
    // Attention: danger and fingers first, then a sweetheart, then whatever crosses the mind.
    let gx = 0, gy = 0
    if (hasGoal) {
      const dx = fx - bcx, dy = fy - bcy, l = Math.sqrt(dx * dx + dy * dy) + 0.4
      gx = dx / l
      gy = dy / l
    } else if (!mate) {
      if ((b.glance = (b.glance || 0) - dt) < 0 || !b.gaze) {
        b.glance = 1 + Math.random() * 3
        const rx = Math.random() * 2 - 1, ry = Math.random() * 1.4 - 0.7
        if (b.gaze) (b.gaze[0] = rx), (b.gaze[1] = ry)
        else b.gaze = [rx, ry]
      }
      gx = b.gaze[0]
      gy = b.gaze[1]
    } else {
      gx = Math.sign(Math.round(mate.cx - bcx)) * 0.9
      gy = Math.sign(Math.round(mate.cy - bcy)) * 0.9
    }
    m.face.wind = wind * clamp(1.2 - bcy / 3) + gust05
    m.step(dt, gx, gy, mate && Math.random() < 0.75 ? 'near' : 'idle')
    // Yawns are contagious.
    if (m.face.name === 'yawn') {
      if (!m.caught) {
        for (let j = 0; j < blen; j++) {
          const o = bodies[j]
          if (o === b || !o.mind || o.mind.rank) continue
          const dx = o.cx - bcx, dy = o.cy - bcy
          if (dx * dx + dy * dy < 2.25 && Math.random() < 0.3) (o.mind.left = 0.5 + Math.random() * 0.5), (o.mind.next = 'yawn')
        }
      }
      m.caught = true
    } else m.caught = false
    if (m.next && m.left <= dt * 2) (m.feel(m.next, 1.6, 0), (m.next = null))
  }
  for (let i = 0; i < glen; i++) {
    const q = groups[i]
    if (!q.big) continue
    const t = q.t
    q.big.set(t < 0.46 ? 'bliss' : t < 0.6 ? 'uhoh' : t < 0.84 ? 'swell' : 'burst')
    if (t > 0.6 && !q.said) {
      q.said = true
      sound.say(q.kind, 'strain', q.x, 0.5)
    }
    q.big.step(dt, 0, t < 0.6 ? 0.2 : 0)
  }
}
const marble = (c, b) => drawBust(c, b, art[bustOf(b)], glance(b, focus[0], focus[1], v.t), b.group && !b.group.still ? clamp(b.group.t) : 0, b.shock ? shade(art[bustOf(b)], white) : null)
const thing = (c, b) => {
  if (isBust(b)) return marble(c, b)
  c.save()
  place(c, b.frame, b.cx, b.cy, 1)
  drawBag(c, b, b.shock ? shade(art[bagOf(b)], white) : art[bagOf(b)], v.t)
  c.restore()
  drawFlies(c, b, v.t)
}
const place = (c, f, x, y, k) => c.transform(f[0] * k, f[2] * k, f[1] * k, f[3] * k, x, y)
// Someone at work, or caught up in it.
function character(c, b) {
  if (isWall(b)) return thing(c, b)
  if (isGuest(b)) return visitor(c, b)
  c.save()
  place(c, b.frame, b.cx, b.cy, 1)
  b.shock ? xray(c, b.kind, b.seed) : drawFace(c, b.kind, b.mind.face, b.seed)
  c.restore()
}
// Guests are cut from cardboard: a shadow on the wall, the picture, the face.
function visitor(c, b, dark = 0) {
  const img = art[guests[b.kind - FIRST].id], [k, color, much] = [b.group, ...show.tint(b)]
  c.save()
  place(c, b.frame, b.cx, b.cy, 1)
  if (k?.way !== undefined) c.rotate(k.way + Math.PI / 2)
  if (b.turn) c.rotate(b.turn)
  if (!k) guestPose(c, b.kind, v.t + b.seed * 9)
  c.save()
  c.translate(0.06, 0.07)
  c.globalAlpha = 0.45
  guestBody(c, b.kind, shade(img))
  c.restore()
  guestBody(c, b.kind, img)
  if (much > 0) (c.globalAlpha = much), guestBody(c, b.kind, shade(img, color)), (c.globalAlpha = 1)
  drawFace(c, b.kind, b.mind.face, b.seed)
  if (dark > 0.02) (c.globalAlpha = dark), guestBody(c, b.kind, shade(img)), (c.globalAlpha = 1)
  c.restore()
}
show.again = character
let beat = 0, holdC = null, holdB = null
const drawHeldFace = () => drawFace(holdC, holdB.kind, holdB.mind.face, holdB.seed)
function drawFaces(c) {
  beat++
  const bodies = board.world.bodies, blen = bodies.length
  let hasGuests = false
  holdC = c
  for (let i = 0; i < blen; i++) if (isWall(bodies[i])) thing(c, bodies[i])
  for (let i = 0; i < blen; i++) {
    const b = bodies[i], g = b.group
    if (isWall(b)) continue
    if (isGuest(b)) {
      hasGuests = true
      continue
    }
    if (g?.still) {
      b.mind.face.set(show.face(b))
      b.mind.face.step(v.dt)
      character(c, b)
      continue
    }
    if (!g) {
      // On fast screens every face moves each frame, but changes its expression every other.
      const fresh = (v.dt > 0.0105 || (beat + i) % 2 === 0) && faceDirty(b.mind.face, b.kind, b.seed)
      holdB = b
      c.save()
      place(c, b.frame, b.cx, b.cy, 1)
      if (fresh || !c.show(b)) c.hold(b, drawHeldFace)
      c.restore()
      continue
    }
    // Features slide together and become one.
    if (g.list.length === 1) {
      b.mind.face.set(g.t > 0.7 ? 'burst' : 'swell')
      b.mind.face.step(v.dt)
      c.save()
      place(c, b.frame, b.cx, b.cy, 1)
      drawFace(c, b.kind, b.mind.face, b.seed)
      c.restore()
      continue
    }
    const k = clamp((g.t - 0.06) / 0.24)
    if (k >= 1) continue
    b.mind.face.set('bliss')
    b.mind.face.step(v.dt)
    c.save()
    place(c, b.frame, mix(b.cx, g.x, k * k * 0.8), mix(b.cy, g.y, k * k * 0.8), 1 - k * k * 0.9)
    drawFace(c, b.kind, b.mind.face, b.seed)
    c.restore()
  }
  // Guests stand in front of everybody.
  if (hasGuests) {
    for (let i = 0; i < blen; i++) {
      const b = bodies[i]
      if (!isGuest(b) || b.group?.id === 'debut') continue
      if (b.group) b.mind.face.set(b.group.still ? show.face(b) : 'swell'), b.mind.face.step(v.dt)
      visitor(c, b)
    }
  }
  const groups = board.groups
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    if (!g.big || g.list.length === 1 || g.t < 0.2) continue
    const list = g.list, n = list.length
    let x = 0, y = 0
    for (let j = 0; j < n; j++) (x += list[j].cx), (y += list[j].cy)
    x /= n; y /= n
    const s = back(clamp((g.t - 0.2) / 0.2)) * Math.min(2, 0.95 + 0.17 * n) * (1 + 0.2 * clamp((g.t - 0.55) / 0.45))
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    drawFace(c, g.kind, g.big, g.seed)
    c.restore()
  }
}

// ---- loop
let DT = 1 / 240
let last = performance.now(), owed = 0, rest = 0
const pullBuf = { x: 0, y: 0, dx: 0, dy: 0 }
const limbsStepArg = { bodies: null, groups: null, hand: null, t: 0, idle: true }
const limbsDrawArg = { bodies: null, groups: null, t: 0, wind: 0 }
function step(dt) {
  settle()
  if (hand?.body && !hand.early && !hand.swap) {
    if (!board.idle().includes(hand.body)) touch(hand.id, hand.px, hand.py)
    else if (!hand.body.air) pull()
  }
  if (wish) {
    const i = wish.body ? board.cells.indexOf(wish.body) : wish.i, swap = board.begin(i, i + wish.by, wish.side)
    if (swap) board.release(swap, true)
    if (swap || (wish.left -= dt) < 0) wish = null
  }
  if (hand?.body && !hand.early) {
    const b = hand.body, x = b.cx + hand.ox, y = b.cy + hand.oy
    const dx = hand.px - x, dy = hand.py - y, k = Math.min(1, 0.42 / (Math.sqrt(dx * dx + dy * dy) + 1e-6))
    pullBuf.x = x; pullBuf.y = y; pullBuf.dx = dx * k; pullBuf.dy = dy * k
    b.pull = pullBuf
  }
  board.update(dt)
  const bodies = board.world.bodies, pulse = picked ? 1.07 + 0.03 * Math.sin(v.t * 9) : 0
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i]
    if (!b.group) b.size += ((b === picked ? pulse : b.build) - b.size) * 0.05
  }
  board.world.step(dt)
}
function tick(dt) {
  if (boom.hold > 0) boom.hold -= dt
  else {
    // Whole steps in every frame: a remainder would show as a stutter. Much shorter ones would kick.
    owed += dt * speed
    if (owed > 0.6 * DT) {
      const n = Math.max(1, Math.round(owed / DT))
      for (let i = 0; i < n && boom.hold <= 0; i++) step(owed / n)
      owed = 0
    }
    dance(dt * speed)
  }
  boom.step(dt * speed)
  v.t += dt
  v.dt = dt
  weather.step(dt, board.world.bodies, true)
  v.wind = weather.wind
  v.wet = weather.wet
  // Night falls with the hour. Paid up, every light is on; put out, none. Somebody new gets the spotlight.
  const debut = board.offer || board.acts.some((a) => a.id === 'debut'), night = debut ? 0.95 : board.paid() ? 0 : board.over ? 1 : 0.85 * clamp(1 - board.time / HOUR) + 0.15 * weather.wet
  v.dusk += (night - v.dusk) * (1 - Math.exp(-dt * (debut ? 7 : board.over || board.paid() ? 3 : 1.6)))
  hall.step(dt, v.look(v.left + 3.5 * v.cell, v.top + 3 * v.cell))
  feel(dt * speed)
  offer(dt)
  if (boom.hold <= 0) show.step(dt * speed)
  rooms.step(dt, board.paid() || board.over > 0)
  if (board.level !== lease) {
    lease = board.level
    rooms.move()
  }
  limbsStepArg.bodies = board.world.bodies
  limbsStepArg.groups = board.groups
  limbsStepArg.hand = hand
  limbsStepArg.t = v.t
  limbsStepArg.idle = DT < 1 / 200
  limbs.step(dt * speed, limbsStepArg)
  sound.band.hurry(board.time < 15 && !board.nap && !board.over)
  sound.band.update()
  sound.air(landlord.air, weather.wet)
}
function play(dt) {
  rest += dt
  if (auto && hall.on) return hall.take(Math.random() < 0.5 ? 0 : 1)
  if (!auto || rest < 0.5 || board.over || board.groups.length || board.swaps.length || board.acts.length) return
  const guest = pick(board.guests())
  if (guest && Math.random() < 0.4 && board.call(guest)) return (rest = 0)
  const list = options(board.kinds(true))
  if (!list.length) return
  const { a, b } = pick(list), swap = board.begin(a, b, Math.random() < 0.5 ? 1 : -1)
  if (swap) board.release(swap, true)
  rest = 0
}
const lookOut = [0, 0]
v.look = (x, y) => {
  const px = v.hand ? v.hand[0] : v.left + focus[0] * v.cell, py = v.hand ? v.hand[1] : v.top + focus[1] * v.cell
  const dx = px - x, dy = py - y, l = Math.sqrt(dx * dx + dy * dy) + 30
  lookOut[0] = dx / l
  lookOut[1] = dy / l
  return lookOut
}
const T = {}, B = {}, X = [0, 0, 0], Y = [0, 0, 0], blobOrg = [0, 0], blobOpts = { cell: 0, org: blobOrg, w: 0, h: 0, light: null, dusk: 0 }, printed = [], scRect = [0, 0, 0, 0]
let rZoom = 1, rW = 0, rH = 0, rKx = 0, rKy = 0
const drawBlobs = () => blobs.draw(X, Y, blobOpts)
const cutBox = (q, m) => Math.round(clamp(q, 0, m))
const clipBox = ([x0, y0, x1, y1]) => {
  const l = rZoom * (x0 - rW / 2) + rW / 2 + rKx, r = rZoom * (x1 - rW / 2) + rW / 2 + rKx
  const t = rZoom * (y0 - rH / 2) + rH / 2 + rKy, b = rZoom * (y1 - rH / 2) + rH / 2 + rKy
  const cl = cutBox(l, rW), cr = cutBox(r, rW), ct = cutBox(t, rH), cb = cutBox(b, rH)
  scRect[0] = cl; scRect[1] = rH - cb; scRect[2] = cr - cl; scRect[3] = cb - ct
  return scRect
}
// A scene fades in once all its pictures are here.
function curtain(c, s, a) {
  if (!s.shown) {
    let ok = true
    for (let i = 0; i < s.needs.length; i++) if (!stage.find(art[s.needs[i]])) { ok = false; break }
    s.shown = ok ? Math.min(1, v.dt * 5) : 0
  } else if (s.shown < 1) s.shown = Math.min(1, s.shown + v.dt * 5)
  if (s.shown === 1) return
  c.fillStyle = '#2b1b45'
  c.globalAlpha = 1 - s.shown
  c.fillRect(v.x - 40, a.y, v.w + 80, a.h)
  c.globalAlpha = 1
}
function render() {
  const { dpr, cell, left, top } = v, w = innerWidth, h = innerHeight, c = page
  Object.assign(T, v, area.top)
  Object.assign(B, v, area.bottom)
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.save()
  landlord.back(c, T)
  c.restore()
  curtain(c, landlord, T)
  weather.rain(c, T)
  c.save()
  street.back(c, B)
  c.restore()
  curtain(c, street, B)
  weather.rain(c, B)
  c.setTransform(dpr * cell, 0, 0, dpr * cell, left * dpr, top * dpr)
  rooms.back(c, Math.min(v.dt, 1 / 30))
  boom.back(c)
  show.back(c)
  lamps.begin(w, h)
  rooms.light(lamps, v)
  landlord.light(lamps, T)
  street.light(lamps, B)
  boom.light(lamps, v, board.groups)
  show.light(lamps, v)
  if (!opt.gentle) lamps.glow(v.x + v.w / 2, 0, h * 0.7, '#cfd8ff', weather.flash * 0.8)
  c.between(drawBlobs)
  c.setTransform(dpr * cell, 0, 0, dpr * cell, left * dpr, top * dpr)
  boom.smear(c)
  drawFaces(c)
  limbsDrawArg.bodies = board.world.bodies
  limbsDrawArg.groups = board.groups
  limbsDrawArg.t = v.t
  limbsDrawArg.wind = weather.gust
  limbs.draw(c, limbsDrawArg)
  show.front(c)
  landlord.over(c, T)
  hall.draw(c)
  for (const { id, b } of board.acts) if (id === 'debut') (b.mind ??= new Mind(b.kind)).face.set(show.face(b)), b.mind.face.step(v.dt), visitor(c, b)
  weather.front(c)
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (landlord.shown >= 1) {
    c.save()
    landlord.front(c, T)
    c.restore()
  }
  if (street.shown >= 1) {
    c.save()
    street.front(c, B)
    c.restore()
  }
  c.setTransform(dpr * cell, 0, 0, dpr * cell, left * dpr, top * dpr)
  boom.front(c)
  // Small pictures first, then the page in one go. The camera shakes the whole page.
  const { gl } = stage, W = canvas.width, H = canvas.height, [kx, ky, kz] = boom.kick
  const zoom = 1 + Math.min(0.05, Math.abs(kz) * 0.9) + (Math.abs(kx) + Math.abs(ky)) * 0.0022, co = zoom * Math.cos(kx * 0.0006), si = zoom * Math.sin(kx * 0.0006)
  X[0] = (2 * co) / W; X[1] = (-2 * si) / W; X[2] = (2 * kx * dpr) / W - co + (si * H) / W
  Y[0] = (-2 * si) / H; Y[1] = (-2 * co) / H; Y[2] = (-2 * ky * dpr) / H + co + (si * W) / H
  blobOrg[0] = left * dpr; blobOrg[1] = top * dpr
  blobOpts.cell = cell * dpr; blobOpts.w = W; blobOpts.h = H; blobOpts.light = lamps.map.t; blobOpts.dusk = v.dusk
  rZoom = zoom; rW = W; rH = H; rKx = kx * dpr; rKy = ky * dpr
  rooms.prepare()
  lamps.finish()
  const bodies = board.world.bodies
  printed.length = 0
  for (let i = 0; i < bodies.length; i++) if (isTenant(bodies[i])) printed.push(bodies[i])
  blobs.prepare(printed)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, W, H)
  gl.clearColor(0.169, 0.106, 0.271, 1)
  gl.clear(gl.COLOR_BUFFER_BIT)
  c.flush(X, Y, clipBox)
  if (!$('drawer').hidden && tab === 'guests') drawAlbum(v.dt)
  if (!$('drawer').hidden && tab === 'faces') drawGallery(v.dt)
  if (!$('drawer').hidden && tab === 'feel') $('speed').textContent = `${Math.round(1000 / lag)} frames a second at ${Math.round(scale * 100)}% detail`
}
// Too slow: when the processor is late, take fewer steps; when the graphics are, draw fewer pixels.
const resolution = waterScale()
let lag = 8, work = 2, quick = 0, drops = 0, again = 0
function govern(ms, spent) {
  lag += (ms - lag) * 0.04
  work += (spent - work) * 0.04
  quick += ((ms < 10) - quick) * 0.01
  if (v.t < 4 || (/guests|faces/.test(tab) && !$('drawer').hidden)) return
  if (work > (quick > 0.2 ? 5 : 10)) DT = 1 / 160
  const next = spent < ms * 0.6 ? resolution(ms) : scale
  if (next === scale || (next > scale && v.t < again)) return
  if (next < scale) again = v.t + 8 * 2 ** drops++
  scale = next
  layout()
}
// Clocks jitter, screens do not: move by the usual frame and pay back the difference slowly.
let due = 0, usual = 8
function frame(now) {
  if (globalThis.squish.manual || stage.gl.isContextLost()) return
  const ms = Math.min(50, Math.max(0, now - last)), start = performance.now()
  last = now
  due += ms
  usual += (ms - usual) * 0.1
  const move = Math.abs(due - usual) > usual * 0.6 ? due : usual + (due - usual) * 0.15
  due -= move
  tick(move / 1000)
  play(move / 1000)
  render()
  stage.step()
  govern(ms, performance.now() - start)
}
const kept = store('game')
if (kept && board.restore(kept)) (lease = board.level), menu.open()
await compiled(stage.gl)
last = performance.now()
globalThis.squish = {
  board, show, tune, boom, sound, v, area, menu, rooms, weather, limbs, opt, page,
  get hand() { return hand },
  landlord, get hall() { return hall },
  get street() { return street },
  set auto(on) { auto = on },
  advance(s, hz = 60) {
    this.manual = true
    for (let i = 0; i < Math.round(s * hz); i++) (tick(1 / hz), play(1 / hz), render())
  },
}
animate(frame, () => canvas !== element && !document.hidden)
// What the first screen needs is on its way. Then the sounds, then the other scenes.
// By then the browser has nearly everything the offline copy needs.
const offline = () => isSecureContext && navigator.serviceWorker?.register('./sw.js' + (small ? '?s' : '')).catch((e) => console.warn('Offline setup failed', e))
const early = () => (landlord.shown === 1 && street.shown === 1 && stage.find(art.bed) ? sound.load().then(() => Object.values(art).reduce((p, q) => p.then(() => q.fetch?.()), Promise.resolve())).then(offline) : setTimeout(early, 100))
early()
