import { Board, N } from '../../game/tenants/board.mjs'
import { tune } from '../../game/tenants/soft.mjs'
import { createRenderer } from './render.mjs'
import { skins } from './skins.mjs'
import { createAudio } from '../../game/tenants/audio.mjs'
import { choices, col, row } from '../../game/engine.mjs'

const $ = (id) => document.getElementById(id)
const canvas = $('stage')
const audio = createAudio()
let skin = skins[0], speed = 1, auto = false
let cell = 50, left = 0, top = 0, dpr = 1, scale = 1

const board = new Board((name, x, extra) => {
  audio.play(name, skin.voice, x, extra)
  if (name !== 'pop') return
  $('score').textContent = board.score.toLocaleString('en')
  if (extra.chain < 2) return
  $('chain').textContent = '×' + extra.chain
  $('chain').classList.remove('live')
  void $('chain').offsetWidth
  $('chain').classList.add('live')
})

let renderer
try {
  renderer = createRenderer(canvas)
} catch (e) {
  $('name').textContent = e.message
  throw e
}

function layout() {
  const w = innerWidth, h = innerHeight
  cell = Math.min((w - 12) / N, (h * 0.58) / N, 92)
  left = (w - cell * N) / 2
  top = Math.max(h * 0.2, Math.min(h * 0.3, h - cell * N - 190))
  board.top = -top / cell
  dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (w * h)))
  renderer.resize(Math.round(w * dpr * scale), Math.round(h * dpr * scale))
  const css = document.documentElement.style
  css.setProperty('--left', left + 'px')
  css.setProperty('--top', top + 'px')
  css.setProperty('--wide', cell * N + 'px')
}
addEventListener('resize', layout)
layout()

const dots = {
  culture: 'radial-gradient(circle, #6dffb0 18%, #063b2c 30%, #04211c 58%, #3dff8f 70%)',
  quicksilver: 'linear-gradient(#fff, #f3c7b8 42%, #2a2140 50%, #b9b3e6 72%, #fff)',
  tenants: 'radial-gradient(circle at 50% 45%, #21173a 0 17%, #fff 18% 36%, #ffc629 38%)',
  isobar: 'repeating-radial-gradient(circle at 45% 45%, #f6efdf 0 2.4px, #1d4e9e 3px 3.8px)',
}
function dress(next) {
  skin = next
  document.body.className = skin.id
  $('name').textContent = skin.name
  board.spray = skin.spray
  for (const b of $('skins').children) b.setAttribute('aria-checked', b.dataset.id === skin.id)
  try {
    localStorage.setItem('squish.skin', skin.id)
  } catch {}
}
for (const s of skins) {
  const b = document.createElement('button')
  b.setAttribute('role', 'radio')
  b.setAttribute('aria-label', s.name)
  b.dataset.id = s.id
  const i = document.createElement('i')
  if (dots[s.id]) i.style.setProperty('--dot', dots[s.id])
  b.append(i)
  b.onclick = () => dress(s)
  $('skins').append(b)
}
let saved = location.hash.slice(1)
try {
  saved ||= localStorage.getItem('squish.skin')
} catch {}
dress(skins.find((s) => s.id === saved) || skins[0])

function meltAt(n) {
  board.pairs = n === 2
  for (const b of $('melt').querySelectorAll('button')) b.setAttribute('aria-checked', +b.dataset.n === n)
}
for (const b of $('melt').querySelectorAll('button')) b.onclick = () => meltAt(+b.dataset.n)
meltAt(2)
$('sound').onclick = () => $('sound').setAttribute('aria-pressed', !audio.toggle())
$('tune').onclick = () => {
  $('panel').hidden = !$('panel').hidden
  $('tune').setAttribute('aria-expanded', !$('panel').hidden)
}
const slider = (label, min, max, get, set) => {
  const row = document.createElement('label'), input = document.createElement('input'), out = document.createElement('output')
  Object.assign(input, { type: 'range', min, max, step: 0.01, value: get() })
  const show = () => (out.textContent = (+input.value).toFixed(2))
  input.oninput = () => {
    set(+input.value)
    show()
  }
  show()
  row.append(label, input, out)
  $('panel').append(row)
}
const toggle = (label, set) => {
  const row = document.createElement('label'), input = document.createElement('input')
  input.type = 'checkbox'
  input.onchange = () => set(input.checked)
  row.append(label, input)
  $('panel').append(row)
}
for (const [label, key, min, max] of [
  ['Softness', 'softness', 0, 1],
  ['Bounce', 'bounce', 0, 1],
  ['Blast', 'blast', 0, 2],
  ['Melt time', 'melt', 0.2, 1.6],
]) slider(label, min, max, () => tune[key], (v) => (tune[key] = v))
slider('Speed', 0.1, 1, () => speed, (v) => (speed = v))
toggle('Free swaps', (on) => (board.free = on))
toggle('Autoplay', (on) => (auto = on))

// A grabbed piece stretches toward the finger, then squeezes past its neighbor.
let hand = null, picked = null
const point = (e) => [(e.clientX - left) / cell, (e.clientY - top) / cell]
const letGo = () => {
  if (hand?.body) hand.body.pull = null
  hand = null
}
canvas.addEventListener('pointerdown', (e) => {
  audio.start()
  if (hand) return
  const [x, y] = point(e), i = board.hit(x, y)
  if (i < 0 || !board.ready(i)) return
  const body = board.cells[i]
  canvas.setPointerCapture(e.pointerId)
  hand = { id: e.pointerId, i, body, x, y, ox: x - body.cx, oy: y - body.cy, px: x, py: y, swap: null }
  board.world.shove(x, y, 1.6, 0.5)
  audio.play('poke', skin.voice, x)
})
canvas.addEventListener('pointermove', (e) => {
  if (hand?.id !== e.pointerId) return
  const [x, y] = point(e), dx = x - hand.x, dy = y - hand.y
  hand.px = x
  hand.py = y
  if (!hand.swap && Math.hypot(dx, dy) > 0.14) {
    const wide = Math.abs(dx) > Math.abs(dy), way = Math.sign(wide ? dx : dy)
    const j = hand.i + way * (wide ? 1 : N)
    // Pass on the side the finger leans toward.
    const side = wide ? (dy > 0.02 ? -way : way) : dx > 0 ? way : -way
    const inRow = !wide || Math.floor(j / N) === row(hand.i)
    hand.swap = inRow ? board.begin(hand.i, j, side) : null
    hand.wide = wide
    hand.way = way
    picked = null
  }
  if (!hand.swap) return
  board.drag(hand.swap, (hand.wide ? dx : dy) * hand.way)
  if (hand.swap.state !== 'drag') letGo()
})
canvas.addEventListener('pointerup', (e) => {
  if (hand?.id !== e.pointerId) return
  const { swap, i } = hand, d = swap ? ((hand.wide ? hand.px - hand.x : hand.py - hand.y) * hand.way) : 0
  letGo()
  if (swap) {
    board.release(swap, d > 0.25)
    return
  }
  const from = picked && board.cells.indexOf(picked)
  picked = null
  const next = from != null && from >= 0 ? board.begin(from, i) : null
  if (next) board.release(next, true)
  else if (from !== i) picked = board.cells[i]
})
canvas.addEventListener('pointercancel', () => {
  if (hand?.swap) board.release(hand.swap, false)
  letGo()
})
addEventListener('keydown', (e) => {
  if (skins[e.key - 1]) dress(skins[e.key - 1])
})

// The Tenants watch the finger, whatever is falling, or the fuse next door.
let focus = [3.5, -2]
function moods(b) {
  const flee = board.groups.reduce((s, g) => Math.max(s, g === b.group ? 0 : 1.9 - Math.hypot(b.cx - g.x, b.cy - g.y)), 0)
  const shock = board.blasts.reduce((s, g) => Math.max(s, (1 - g.age * 0.9) * (2.4 - Math.hypot(b.cx - g.x, b.cy - g.y))), 0)
  const fright = Math.min(1, Math.max(0, flee, shock, b.air ? 0.9 : 0, (b.stress - 0.75) * 2))
  b.fright = (b.fright || 0) + (fright - (b.fright || 0)) * 0.2
  const dx = focus[0] - b.cx, dy = focus[1] - b.cy, l = Math.hypot(dx, dy) + 0.4
  b.lx = (b.lx || 0) + (dx / l - (b.lx || 0)) * 0.14
  b.ly = (b.ly || 0) + (dy / l - (b.ly || 0)) * 0.14
  const beat = (clock * 0.23 + b.seed * 7) % 1
  return { x: b.lx, y: b.ly, blink: beat < 0.035 ? Math.sin((beat / 0.035) * Math.PI) : 0, fright: b.fright, bliss: b.group ? 1 : 0 }
}
function stare() {
  const g = board.groups[0], air = board.world.bodies.find((b) => b.air)
  const goal = hand ? [hand.px, hand.py] : g ? [g.x, g.y] : air ? [air.cx, air.cy] : [3.5 + 3 * Math.sin(clock * 0.31), 3 + 4 * Math.sin(clock * 0.23)]
  focus = focus.map((v, i) => v + (goal[i] - v) * 0.2)
}

const DT = 1 / 240
let clock = 0, last = performance.now(), owed = 0, lag = 0, rest = 0
function step() {
  if (hand && !hand.swap) {
    const b = hand.body
    if (b.group || b.partner) letGo()
  }
  if (hand) {
    const b = hand.body, x = b.cx + hand.ox, y = b.cy + hand.oy
    const dx = hand.px - x, dy = hand.py - y, k = Math.min(1, 0.42 / (Math.hypot(dx, dy) + 1e-6))
    b.pull = { x, y, dx: dx * k, dy: dy * k }
  }
  board.update(DT)
  for (const b of board.world.bodies) if (!b.group) b.size += ((b === picked ? 1.07 + 0.03 * Math.sin(clock * 9) : 1) - b.size) * 0.05
  board.world.step(DT)
  clock += DT
}
function play(dt) {
  rest += dt
  if (!auto || rest < 0.45 || board.groups.length || board.swaps.length) return
  const list = choices(board.kinds(true))
  if (!list.length) return
  const { a, b } = list[Math.floor(Math.random() * list.length)]
  const swap = board.begin(a, b, Math.random() < 0.5 ? 1 : -1)
  if (swap) board.release(swap, true)
  rest = 0
}
function render() {
  stare()
  const k = dpr * scale
  renderer.draw({ bodies: board.world.bodies, drops: board.world.drops, blasts: board.blasts, skin, time: clock, cell: cell * k, org: [left * k, top * k], moods })
}
function frame(now) {
  if (!globalThis.squish.manual) {
    const ms = Math.min(50, now - last)
    last = now
    // Give up pixels before frames.
    lag = lag * 0.97 + ms * 0.03
    if (lag > 24 && scale > 0.55 && clock > 3) {
      scale *= 0.85
      lag = 16
      layout()
    }
    owed += (ms / 1000) * speed
    while (owed >= DT) {
      step()
      owed -= DT
    }
    play(ms / 1000)
    if (!board.chain) $('chain').classList.remove('live')
    render()
  }
  requestAnimationFrame(frame)
}
globalThis.squish = {
  board,
  tune,
  advance(s) {
    this.manual = true
    for (let i = 0; i < s / DT; i++) step()
    render()
  },
}
requestAnimationFrame(frame)
