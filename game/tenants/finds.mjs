// How surprises look and sound: gold, parcels, the phone, sweethearts, the cat, heirlooms at work, odd leases. The rules live in surprises.mjs.
// Units are cells, the house is 7 × 7.
import { TAU, clamp, colors, heart, ink, lettering, mix, oval, paper, star, white } from './draw.mjs'
import { GIFT } from './guests.mjs'
import { pick } from './rig.mjs'
const { sin, cos, abs, max, min, PI, hypot } = Math, rand = (a, b) => a + Math.random() * (b - a)
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)), back = (t) => (t >= 1 ? 1 : 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2)
const gold = '#ffc629', rose = '#ff5d8f', MOUTH = [3.5, -1.1]
const RINGS = 2, LEAP = 0.42, POP = 1.15, FLY = 0.7, TALK = 1.7 // seconds
// What comes out of the receiver.
const news = { pizza: 'cake', aunt: 'notes', clock: 'watch', raffle: 'medal', landlord: 'landlord', prank: 'bag0' }
const cashOpt = { fill: '#9ff0b8', line: 0.24 }

export class Finds {
  constructor(kit) {
    Object.assign(this, kit)
    this.pops = [] // heirlooms at work
    this.coins = []
    this.sums = []
    this.hearts = []
    this.wads = [] // on their way into his mouth
    this.puss = null // the cat: { x, y, from, t, hiss, off }
    this.talk = null
    this.roll = 0
    this.stare = 0
  }
  on(name, d, x) {
    const { sound, show, game } = this
    if (name === 'heirloom') this.pop(d.id, d.x, d.y)
    if (name === 'cash') {
      const n = min(6, 2 + Math.floor(d.n / 60))
      for (let i = 0; i < n; i++) this.coins.push({ x: d.x, y: d.y, age: -i * 0.07, bow: rand(-1, 1) })
      this.sums.push({ x: clamp(d.x, 0.7, 6.3), y: d.y, text: '+$' + d.n, age: 0 })
    }
    if (name === 'bribe') {
      sound.one('shop-buy', 1, 0.8)
      for (let i = 0; i < 3; i++) this.wads.push({ x: d.x, y: d.y, age: -i * 0.12, turn: rand(-1, 1) })
    }
    if (name === 'gild') sound.one('coin', x, 0.5, 1.3), d.mind?.feel('starry', 1.6, 6)
    if (name === 'unwrap') this.torn(x, d.b.cy)
    if (name === 'love') sound.one('love-start', x, 0.8), [d.a, d.b].forEach((b) => b.mind?.feel('love', 2, 7))
    if (name === 'jilted') d.mind?.feel('cry', 3, 8), sound.say(d.kind, 'nope', x, 0.5)
    if (name === 'kiss') {
      sound.one('love-kiss', x, 1)
      for (const b of [d.a, d.b]) b.mind?.feel('kiss', 1.2, 9)
      const y = (d.a.cy + d.b.cy) / 2
      for (let i = 0; i < 9; i++) this.hearts.push({ x: x + rand(-0.4, 0.4), y: y + rand(-0.3, 0.3), vx: rand(-1.2, 1.2), vy: rand(-3.4, -1.4), r: rand(0.09, 0.2), age: -rand(0, 0.25) })
    }
    if (name === 'cat') this.puss = { x: x, y: -1.4, ...this.puss, t: 0, hiss: 0, off: false }, (this.puss.from = [this.puss.x, this.puss.y]), sound.one('cat-sit', x, 0.7, rand(0.95, 1.05))
    if (name === 'catgone' && this.puss) Object.assign(this.puss, { from: [this.puss.x, this.puss.y], t: 0, off: true }), sound.one('cat-leap', x, 0.8)
    if (name === 'scratch') this.hiss()
    if (name === 'answer') (this.talk = { ...d, age: 0 }), sound.one('phone-pick', x, 0.7), setTimeout(() => sound.one('phone-talk', x, 0.8), 120)
    if (name === 'hungup') show.sound.one('phone-pick', x, 0.4)
    if (name === 'belt') sound.one('belt', 3.5, 0.6)
    if (name === 'restart') (this.puss = this.talk = null), (this.pops.length = this.coins.length = this.sums.length = this.hearts.length = 0), game.odd.owned.forEach((id, i) => this.pop(id, 2 + i * 1.5, 2.5, 1 + i * 0.35))
  }
  // An heirloom comes forward, does its job and goes back.
  pop(id, x, y, wait = 0) {
    if (this.pops.some((p) => p.id === id && p.age < 0.4)) return
    this.pops.push({ id, x: clamp(x, 0.8, 6.2), y: clamp(y, 1, 6.4), age: -wait })
  }
  torn(x, y) {
    this.sound.one('parcel-open', x, 0.9, rand(0.95, 1.08))
    for (let i = 0; i < 9; i++) this.show.shells.push({ x: x + rand(-0.3, 0.3), y: y + rand(-0.3, 0.3), vx: rand(-4.5, 4.5), vy: rand(-10, -3), a: rand(0, 6), w: rand(-9, 9), stone: rand(0.08, 0.17), ink: colors[GIFT], age: 0 })
  }
  hiss() {
    if (!this.puss) return
    this.puss.hiss = 0.7
    this.sound.one('cat-hiss', this.puss.x, 0.8, rand(0.95, 1.1))
  }
  step(dt) {
    const { game, sound } = this, { odd } = game, { ring, pair, belt } = odd
    const run = (list, long) => {
      let k = 0
      for (const q of list) if ((q.age += dt) < long) list[k++] = q
      list.length = k
    }
    for (const p of this.pops) if (p.age <= 0 && p.age + dt > 0) sound.one('shop-bell', p.x, 0.5, 1.1)
    for (const q of this.coins) if (q.age + dt >= FLY) sound.one('coin', 1, 0.3, rand(1, 1.5))
    run(this.pops, POP), run(this.coins, FLY), run(this.sums, 0.95), run(this.hearts, 1.1), run(this.wads, FLY)
    for (const h of this.hearts) if (h.age > 0) (h.x += h.vx * dt), (h.y += h.vy * dt), (h.vx *= 1 - dt)
    if (this.talk && (this.talk.age += dt) > TALK) this.talk = null
    if (ring && !game.paused && Math.floor(ring.t / RINGS) !== this.rang) (this.rang = Math.floor(ring.t / RINGS)), sound.one('phone-ring', ring.x, 0.75)
    if (!ring) this.rang = -1
    if (pair && (this.stare -= dt) < 0) (this.stare = rand(0.6, 1.4)), pick([pair.a, pair.b]).mind?.feel(pick(['love', 'smitten', 'swoon', 'plead']), 1.4, 3)
    this.roll += (belt.t > 0 ? belt.way * dt * 1.7 : 0)
    const p = this.puss
    if (p) {
      p.t += dt / LEAP
      p.hiss = max(0, p.hiss - dt)
      if (p.off && p.t > 1.6) this.puss = null
      if (!p.off && !odd.cat) this.puss = null
    }
  }
  // The belt runs under one floor, all lease long; bunting hangs for a family that has everybody over.
  back(c) {
    const { odd } = this.game
    if (odd.twist !== 'belt') return
    const y = odd.belt.row + 0.9
    c.fillStyle = ink
    c.fillRect(-0.02, y - 0.03, 7.04, 0.2)
    c.fillStyle = '#7d7391'
    c.fillRect(0, y, 7, 0.14)
  }
  bunting(c) {
    const tint = colors[this.game.odd.kin], sag = (x) => -0.06 + 0.3 * abs(sin((x / 7) * PI * 2)) + 0.012 * sin(this.show.t * 2 + x)
    c.lineJoin = c.lineCap = 'round'
    c.lineWidth = 0.045
    c.strokeStyle = ink
    c.beginPath()
    for (let i = 0; i <= 28; i++) c.lineTo(i / 4, sag(i / 4))
    c.stroke()
    for (let i = 0; i < 17; i++) {
      const x = 0.25 + i * 0.41, y = sag(x)
      c.beginPath()
      c.moveTo(x - 0.13, sag(x - 0.13))
      c.lineTo(x + 0.13, sag(x + 0.13))
      c.lineTo(x + 0.02 * sin(this.show.t * 3 + i), y + 0.27)
      c.closePath()
      c.fillStyle = i % 2 ? paper : tint
      c.fill()
      c.stroke()
    }
  }
  // Over the tenants.
  front(c, v) {
    const { game, art } = this, { odd } = game, { t } = this.show
    c.lineJoin = c.lineCap = 'round'
    if (odd.twist === 'reunion') this.bunting(c)
    if (odd.twist === 'belt') {
      const y = odd.belt.row + 0.97, { way } = odd.belt
      c.strokeStyle = gold
      c.lineWidth = 0.035
      c.beginPath()
      for (let i = 0; i < 12; i++) {
        const x = (((i * 0.6 + this.roll) % 7.2) + 7.2) % 7.2 - 0.1
        c.moveTo(x - 0.035 * way, y - 0.045), c.lineTo(x + 0.035 * way, y), c.lineTo(x - 0.035 * way, y + 0.045)
      }
      c.stroke()
    }
    for (const b of game.world.bodies) if (b.gold && !b.group) this.medal(c, b, t)
    if (odd.pair) this.thread(c, odd.pair, t)
    if (this.puss) this.cat(c, odd.cat?.b)
    if (odd.ring) this.phone(c, odd.ring, t)
    if (this.talk) this.message(c)
    for (const h of this.hearts) if (h.age > 0) heart(c, h.x, h.y, h.r * back(clamp(h.age / 0.15)) * clamp((1.1 - h.age) / 0.3)), this.pour(c, rose, 0.035)
    for (const p of this.pops) {
      if (p.age < 0) continue
      const s = back(clamp(p.age / 0.2)) * (1 - ease((p.age - POP + 0.18) / 0.18)), img = art['ware-' + p.id], h = 1.7 * s, w = (h * img.width) / img.height
      if (s < 0.02) continue
      c.save()
      c.translate(p.x, p.y + 0.8 - 0.25 * abs(sin(p.age * 9)) * clamp(1 - p.age))
      c.rotate(0.07 * sin(p.age * 24) * clamp(1 - p.age))
      c.drawImage(img, -w / 2, -h, w, h)
      c.restore()
    }
    const [bx, by] = this.target('bill'), to = [(bx - v.left) / v.cell, (by - v.top) / v.cell]
    for (const q of this.coins) {
      if (q.age < 0) continue
      const e = ease(q.age / FLY), r = 0.15
      oval(c, mix(q.x, to[0], e) + q.bow * sin(PI * e), mix(q.y, to[1], e) - 0.6 * sin(PI * e), r * (0.25 + 0.75 * abs(cos(q.age * 14))), r)
      this.pour(c, gold, 0.035)
    }
    for (const q of this.wads) {
      if (q.age < 0) continue
      const e = ease(q.age / FLY), h = 0.62 * (1 - 0.4 * e), w = (h * art.notes.width) / art.notes.height
      c.save()
      c.translate(mix(q.x, MOUTH[0], e), mix(q.y, MOUTH[1], e) - 0.8 * sin(PI * e))
      c.rotate(q.turn + 5 * e)
      c.drawImage(art.notes, -w / 2, -h / 2, w, h)
      c.restore()
    }
    for (const q of this.sums) lettering(c, q.text, q.x, q.y - 0.2 - 0.9 * ease(q.age), 0.46 * back(clamp(q.age / 0.15)) * clamp((0.95 - q.age) / 0.2), cashOpt)
  }
  pour(c, fill, line) {
    c.fillStyle = fill
    c.strokeStyle = ink
    c.lineWidth = line
    c.fill()
    c.stroke()
  }
  // Pinned on; it hangs by a thread in the end.
  medal(c, b, t) {
    const { medal } = this.art, h = 0.56 * b.size, w = (h * medal.width) / medal.height, loose = b.gold < 3 ? 0.35 * sin(t * 11 + b.seed * 9) : 0.1 * sin(t * 2.4 + b.seed * 9)
    c.save()
    c.translate(b.cx + 0.23, b.cy + 0.02)
    c.rotate(loose)
    c.drawImage(medal, -w / 2, 0, w, h)
    c.restore()
    const q = (t * 0.7 + b.seed) % 1
    if (q > 0.3) return
    star(c, b.cx + 0.16, b.cy + 0.36, 0.17 * sin((PI * q) / 0.3), 4, 0.25, q * 3)
    c.fillStyle = white
    c.fill()
  }
  thread(c, { a, b }, t) {
    const dx = b.cx - a.cx, dy = b.cy - a.cy, d = hypot(dx, dy) + 1e-6, n = max(3, Math.round(d * 2.6)), bow = 0.35 * min(1, d / 3)
    for (let i = 0; i < n; i++) {
      const q = ((i + ((t * 1.1) % 1)) / n) % 1, u = i % 2 ? 1 - q : q, side = i % 2 ? 1 : -1, off = side * bow * sin(PI * u), s = 0.13 * sin(PI * u) ** 0.5
      if (s < 0.02) continue
      heart(c, a.cx + dx * u - (dy / d) * off, a.cy + dy * u + (dx / d) * off, s)
      this.pour(c, rose, 0.028)
    }
    for (const o of [a, b]) heart(c, o.cx, o.cy - 0.5, 0.17 + 0.03 * abs(sin(t * 5))), this.pour(c, rose, 0.04)
  }
  // She sits on somebody's head, or is on her way.
  cat(c, seat) {
    const p = this.puss, { art } = this
    let pose = 0, flip = 1, turn = 0
    if (p.off) {
      const e = p.t, way = p.from[0] < 3.5 ? -1 : 1
      p.x = p.from[0] + way * 4.2 * e
      p.y = p.from[1] - 2.6 * e + 4.4 * e * e
      ;(pose = 2), (flip = -way), (turn = way * (0.7 * e - 0.4))
    } else if (seat) {
      const e = ease(p.t), x = seat.cx, y = seat.cy + 0.12 * seat.size
      p.x = mix(p.from[0], x, e)
      p.y = mix(p.from[1], y, e) - 1.1 * sin(PI * clamp(p.t))
      if (p.t < 1) (pose = 2), (flip = x > p.from[0] ? -1 : 1), (turn = flip * 0.5 * cos(PI * p.t))
      else if (p.hiss) pose = 1
    }
    const img = art['cat' + pose], w = img.width / 215, h = img.height / 215, breath = pose ? 0 : 0.025 * sin(this.show.t * 2.6)
    c.save()
    c.translate(p.x + (p.hiss ? 0.025 * sin(p.hiss * 90) : 0), p.y)
    c.rotate(turn)
    c.scale(flip * (1 - breath), 1 + breath)
    c.drawImage(img, -w / 2, pose === 2 ? -h * 0.8 : -h, w, h)
    c.restore()
  }
  phone(c, { x, y, t }, now) {
    const { dial } = this.art, ringing = t % RINGS < 1.1, s = back(clamp(t / 0.25)) * (1 + (ringing ? 0.05 * sin(now * 50) : 0)), w = 1.3 * s, h = (w * dial.height) / dial.width
    c.save()
    c.translate(x, y + 0.55 - (ringing ? 0.12 * abs(sin(now * 13)) : 0))
    c.rotate(ringing ? 0.09 * sin(now * 47) : 0)
    c.drawImage(dial, -w / 2, -h, w, h)
    c.restore()
    if (!ringing) return
    c.strokeStyle = ink
    c.lineWidth = 0.05
    c.beginPath()
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) {
      const a = -PI / 2 + q * (0.75 + i * 0.32), r0 = 0.72, r1 = 0.88 + 0.06 * sin(now * 30 + i)
      c.moveTo(x + r0 * cos(a), y + r0 * sin(a)), c.lineTo(x + r1 * cos(a), y + r1 * sin(a))
    }
    c.stroke()
  }
  message(c) {
    const { what, x, y, age } = this.talk, { dial } = this.art, img = this.art[news[what]], s = back(clamp(age / 0.18)) * clamp((TALK - age) / 0.15), q = y < 2 ? -1 : 1, w0 = 1.3, h0 = (w0 * dial.height) / dial.width
    c.save()
    c.translate(x, y + 0.55)
    c.scale(clamp((TALK - age) / 0.15), clamp((TALK - age) / 0.15))
    c.drawImage(dial, -w0 / 2, -h0, w0, h0)
    c.restore()
    c.save()
    c.translate(clamp(x + 0.75, 0.9, 6.1), y - q * 1.15)
    c.scale(s, s)
    c.rotate(0.03 * sin(age * 40))
    c.beginPath()
    c.roundRect(-0.68, -0.55, 1.36, 1.1, 0.24)
    this.pour(c, paper, 0.06)
    c.beginPath()
    c.moveTo(-0.4, 0.52 * q), c.lineTo(-0.6, 0.86 * q), c.lineTo(-0.08, 0.52 * q)
    this.pour(c, paper, 0.05)
    c.fillStyle = paper
    c.fillRect(-0.42, (q > 0 ? 0.42 : -0.52), 0.36, 0.1)
    const h = min(0.86, (1.1 * img.height) / img.width), w = (h * img.width) / img.height
    c.drawImage(img, -w / 2, -h / 2, w, h)
    c.restore()
  }
  light(L, v) {
    const { game } = this, { odd } = game, { left, top, cell } = v, at = (x, y, r, color, k) => L.glow(left + x * cell, top + y * cell, r * cell, color, k)
    for (const b of game.world.bodies) if (b.gold) at(b.cx, b.cy, 1.1, gold, 0.6)
    if (odd.ring) at(odd.ring.x, odd.ring.y, 1.8, '#ffe9b0', 0.8)
    if (odd.pair) for (const b of [odd.pair.a, odd.pair.b]) at(b.cx, b.cy, 1.2, rose, 0.6)
    for (const p of this.pops) if (p.age > 0) at(p.x, p.y, 2, '#ffe9b0', 0.9)
  }
}
// Something in there is alive.
export function drawParcel(c, b, img, t) {
  const w = 1.04, h = (w * img.height) / img.width, q = (t * 0.45 + b.seed) % 1, stir = q < 0.16 ? sin(q * 120) * 0.05 : 0
  c.save()
  c.translate(0, 0.53)
  c.rotate(stir)
  c.drawImage(img, -w / 2, -h, w, h)
  c.restore()
}
