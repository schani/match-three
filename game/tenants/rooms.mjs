// The apartments behind the tenants: wallpaper, furniture, and the mess that stays until the rent is paid.
import { N } from './game.mjs'
import { clamp, deep, ink, star, tone } from './draw.mjs'
import { col, row } from '../engine.mjs'
const TAU = Math.PI * 2, PAD = 0.14, rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)]

// Height in cells, then the lamp: color, height of the bulb, reach, power.
const props = {
  bed: [0.6], bath: [0.62], chair: [0.62], piano: [0.64], fridge: [0.74], plant: [0.72], clock: [0.84], horn: [0.72], cake: [0.7], loo: [0.74], washer: [0.62], bird: [0.78],
  tv: [0.66, '#7fd6ff', 0.4, 1.1, 0.5], lamp: [0.82, '#ffb347', 0.7, 1.35, 0.75], tank: [0.7, '#49c8e8', 0.55, 1, 0.5], stove: [0.8, '#ff8a3a', 0.2, 0.9, 0.5], fire: [0.74, '#ff7a2a', 0.2, 1.3, 0.75], desk: [0.62, '#ffc66b', 0.5, 1, 0.5],
}
const hangs = ['cuckoo', 'trout', 'mirror', 'window', 'volcano', 'phone']
const inks = [['#5c3370', '#74468a'], ['#4a2a68', '#60407f'], ['#6b2a52', '#883d68'], ['#1f4a5a', '#2c6272'], ['#6a3830', '#874c3c'], ['#474a34', '#5e6242']]
const papers = [
  (c, b) => tone(c, 0, 0, 1, 1, 0.075, b, (x, y) => clamp(0.75 - y * 0.9)),
  (c, b) => {
    c.fillStyle = b
    for (let i = 0; i < 6; i++) c.fillRect(i / 6 + 0.04, 0, 0.07, 1)
  },
  (c, b) => {
    c.fillStyle = b
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) (c.beginPath(), star(c, x / 5 + (y % 2) * 0.1, y / 5 + 0.1, 0.036, 4, 0.42), c.fill())
  },
  (c, b) => {
    c.strokeStyle = b
    c.lineWidth = 0.018
    for (let i = 0; i <= 6; i++) (c.beginPath(), c.moveTo(i / 6, 0), c.lineTo(i / 6, 1), c.moveTo(0, i / 6), c.lineTo(1, i / 6), c.stroke())
  },
  (c, b) => {
    c.strokeStyle = b
    c.lineWidth = 0.03
    for (let y = 0; y < 7; y++) {
      c.beginPath()
      for (let x = 0; x <= 8; x++) c.lineTo(x / 8, y * 0.15 + (x % 2) * 0.06)
      c.stroke()
    }
  },
  (c, b) => {
    c.fillStyle = b
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2) c.fillRect(x / 5, y / 5, 0.2, 0.2)
  },
]

// Wallpaper and furniture for one lease.
class Walls {
  constructor(k) {
    const s = (this.sheet = document.createElement('canvas'))
    s.nomip = true
    this.c = s.getContext('2d')
    this.fill()
    this.size(k)
  }
  fill() {
    const names = Object.keys(props)
    let bag = []
    this.list = Array.from({ length: N * N }, () => {
      if (!bag.length) bag = [...names].sort(() => Math.random() - 0.5)
      const id = bag.pop(), side = Math.random() < 0.5 ? -1 : 1, hung = props[id][0] < 0.73 && Math.random() < 0.5
      return { id, x: hung ? side * 0.1 : side * rand(0, 0.1), flip: Math.random() < 0.5, hung: hung && pick(hangs), hx: -side * rand(0.18, 0.24), paper: Math.floor(Math.random() * papers.length), ink: pick(inks), a: 0, v: 0, t: rand(0, 9) }
    })
  }
  size(k) {
    const { sheet: s, c } = this
    this.done = 0
    this.w = this.h = s.width = s.height = Math.ceil((N + PAD * 2) * k)
    c.scale(k, k)
    c.translate(PAD, PAD)
    this.slab(-0.11, -0.11, 7.22, 7.22, 0.1, ink)
    this.slab(-0.06, -0.06, 7.12, 7.12, 0.08, '#6a3a7e')
  }
  drop() {
    this.sheet.width = this.sheet.height = 0
  }
  slab(x, y, w, h, r, fill) {
    const { c } = this
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = fill
    c.fill()
  }
  paint() {
    const { c } = this, i = this.done++, r = this.list[i]
    c.save()
    c.translate(col(i), row(i))
    this.slab(0.035, 0.035, 0.93, 0.93, 0.13, r.ink[0])
    c.clip()
    papers[r.paper](c, r.ink[1])
    c.fillStyle = '#2b173d88'
    c.fillRect(0, 0, 1, 0.075)
    // Floorboards.
    c.fillStyle = ['#7a4a32', '#6a5a78', '#8a5a3a'][i % 3]
    c.fillRect(0, 0.86, 1, 0.14)
    c.fillStyle = ink
    c.fillRect(0, 0.845, 1, 0.018)
    c.fillStyle = '#21173a55'
    for (let x = 0.1 + (i % 4) * 0.05; x < 1; x += 0.24) c.fillRect(x, 0.86, 0.012, 0.14)
    c.restore()
  }
}

export class Rooms {
  constructor(art, stage) {
    this.art = art
    this.stage = stage
    this.rest = 0
  }
  paint(k) {
    if (this.scale === k) return
    this.scale = k
    this.mess?.drop()
    this.mess = null
    if (this.next) this.stage.forget(this.next.sheet), this.next.drop(), (this.next = null)
    this.rest = 0
    this.walls ??= new Walls(k)
    this.walls.size(k)
    while (this.walls.done < N * N) this.walls.paint()
    this.stage.forget(this.walls.sheet)
    this.stage.find(this.walls.sheet)
    this.walls.drop()
    this.walls.ready = true
  }
  get list() {
    return this.walls.list
  }
  // Cracks are on a sheet of their own, created on first crack.
  get ink() {
    const size = Math.ceil(N * this.scale * 0.6)
    this.mess ??= this.stage.paper(size, size, true)
    const { pen, width } = this.mess, k = width / N
    pen.setTransform(k, 0, 0, k, 0, 0)
    return pen
  }
  crack(x, y, r) {
    const c = this.ink
    c.save()
    c.beginPath()
    c.rect(0, 0, N, N)
    c.clip()
    c.strokeStyle = ink
    c.lineJoin = c.lineCap = 'round'
    for (let i = 0; i < 7; i++) {
      let a = (i / 7) * TAU + rand(-0.3, 0.3), px = x + 0.2 * Math.cos(a), py = y + 0.2 * Math.sin(a)
      c.lineWidth = 0.045
      for (let q = 0; q < 5; q++) {
        c.beginPath()
        c.moveTo(px, py)
        a += rand(-0.7, 0.7)
        px += (r / 5) * Math.cos(a)
        py += (r / 5) * Math.sin(a)
        c.lineTo(px, py)
        c.stroke()
        c.lineWidth *= 0.72
      }
    }
    c.restore()
  }
  rattle(x, y, power) {
    this.list.forEach((r, i) => {
      const dx = col(i) + 0.5 - x, d = Math.hypot(dx, row(i) + 0.5 - y)
      r.v += Math.sign(dx || rand(-1, 1)) * power * 9 * Math.exp(-d * 0.8)
    })
  }
  // A new lease: other furniture, empty walls.
  move() {
    this.stage.forget(this.walls.sheet)
    this.walls = this.next ?? (this.walls.fill(), this.walls.size(this.scale), (this.walls.ready = false), this.walls)
    this.next = null
    this.rest = 0
    while (this.walls.done < N * N) this.walls.paint()
    if (!this.walls.ready) this.stage.find(this.walls.sheet), this.walls.drop(), (this.walls.ready = true)
    this.mess?.drop()
    this.mess = null
  }
  // Paper the next lease one room at a time only while this one is ending.
  step(dt, ending) {
    if (!ending) {
      if (this.next) this.stage.forget(this.next.sheet), this.next.drop(), (this.next = null)
      return
    }
    if (this.next?.ready || (this.rest -= dt) > 0) return
    this.rest = Math.max(0, this.rest + 0.035)
    this.next ??= new Walls(this.scale)
    if (this.next.done < N * N) this.next.paint()
    else this.stage.find(this.next.sheet), this.next.drop(), (this.next.ready = true)
  }
  back(c, dt) {
    c.drawImage(this.walls.sheet, 0, 0, this.walls.w, this.walls.h, -PAD, -PAD, N + PAD * 2, N + PAD * 2)
    this.list.forEach((r, i) => {
      r.v += (-r.a * 520 - r.v * 9) * dt
      r.a = clamp(r.a + r.v * dt, -0.35, 0.35)
      const img = this.art[r.id], h = Math.min(props[r.id][0], (0.8 * img.height) / img.width), w = (h * img.width) / img.height, x = col(i) + 0.5, y = row(i)
      if (r.hung) {
        const g = this.art[r.hung], gh = 0.3, gw = (gh * g.width) / g.height
        c.save()
        c.translate(x + r.hx, y + 0.1)
        c.rotate(-r.a * 1.6)
        c.drawImage(g, -gw / 2, 0, gw, gh)
        c.restore()
      }
      c.save()
      c.translate(x + r.x, y + 0.935 - Math.abs(r.a) * 0.3)
      c.rotate(r.a * 0.6)
      if (r.flip) c.scale(-1, 1)
      c.drawImage(img, -w / 2, -h, w, h)
      c.restore()
    })
    if (this.mess) c.drawImage(this.mess, 0, 0, N, N)
  }
  prepare() {
    this.mess?.flush()
  }
  // Lamps, fires and screens come into their own after dark.
  light(L, v) {
    this.list.forEach((r, i) => {
      const [h, color, at, reach, power] = props[r.id]
      if (!color) return
      const f = r.id === 'tv' ? 0.65 + 0.35 * Math.sin(v.t * 7 + r.t) * Math.sin(v.t * 2.3 + r.t * 3) : r.id === 'fire' || r.id === 'stove' ? 0.8 + 0.2 * Math.sin(v.t * 11 + r.t) * Math.sin(v.t * 5.7 + r.t) : 1
      L.glow(v.left + (col(i) + 0.5 + r.x) * v.cell, v.top + (row(i) + 0.93 - h * at) * v.cell, reach * v.cell, color, power * f * (0.15 + 0.85 * v.dusk))
    })
  }
}
