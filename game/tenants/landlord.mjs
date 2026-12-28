// The Landlord. He sits on the roof with his watch and his bill, helps himself to tenants and spits out new ones.
// Every fifth lease his mother takes his place.
// v: x, w (stage), y (top), h (height), u (scale), cell, left, t, dt, look(x, y) => gaze, dusk, wind, wet
import { TAU, badge, clamp, cover, ink, keep, mix, oval, paper, pink, star, text, white } from './draw.mjs'
import { Face, pick } from './rig.mjs'
import { HOUR } from './game.mjs'
import { kinds } from './families.mjs'
import { isBust } from './guests.mjs'
import { dim, shade } from './light.mjs'
import { OPEN, SHUT, SORE, drawArm } from './arm.mjs'
const { sin, cos, abs, min, max, PI, hypot, exp } = Math, rand = (a, b) => a + Math.random() * (b - a)
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t))
const back = (t) => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2
const STAMP = 0.42 // seconds until the stamp comes down on a paid bill
const BREATH = 2.9 // seconds, asleep
const gold = '#ffc629', red = '#ff3b2e', scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
const levelOpt = { font: 'Shrikhand' }, scoreOpt = { fill: '#137a62' }, stamp = '#d3203a', stampOpt = { fill: stamp, line: 0 }, goalOpt = { align: 'left', fill: ink }
const flushK = [1, 0.78, 0.55], bloodA = [2.6, 3.1, 3.6], dropC = ['#e4f3ff', '#9fe6ff', '#ffc4ee'], tipF = [-0.37, -0.13, 0.13, 0.36]
const plasterX = [-0.13, 0.13, -0.37, 0.36], plasterY = [0.12, 0.1, -0.04, -0.06], plasterR = [0.25, -0.2, -0.35, 0.3]

function billBase(c, w, h, u) {
  c.fillStyle = ink
  c.fillRect(-w / 2 + 3, -h / 2 + 4, w, h)
  c.fillStyle = paper
  c.strokeStyle = ink
  c.lineWidth = 2.4
  c.fillRect(-w / 2, -h / 2, w, h)
  c.strokeRect(-w / 2, -h / 2, w, h)
  c.fillStyle = gold
  c.fillRect(-13, -h / 2 - 6, 26, 11)
  c.strokeRect(-13, -h / 2 - 6, 26, 11)
  text(c, 'RENT DUE', 0, -37 * u, 15 * u)
}
function chainBase(c, u, up) {
  c.lineWidth = 1.8 * u
  c.strokeStyle = ink
  c.fillStyle = gold
  for (let i = -Math.ceil(up / (6.4 * u)); i < 5; i++) (oval(c, 0, up + (3 + i * 6.4) * u, (i % 2 ? 1.6 : 2.9) * u, 4 * u), c.fill(), c.stroke())
}
function bezelBase(c, u) {
  const r = 31 * u
  c.lineWidth = 1.8 * u
  c.strokeStyle = ink
  c.fillStyle = gold
  c.beginPath()
  c.roundRect(-4.5 * u, -r - 6 * u, 9 * u, 9 * u, 2)
  c.fill()
  c.stroke()
  oval(c, 0, 0, r, r); c.fillStyle = ink; c.fill()
  oval(c, 0, 0, r * 0.93, r * 0.93); c.fillStyle = gold; c.fill()
  oval(c, 0, 0, r * 0.78, r * 0.78); c.fillStyle = ink; c.fill()
  oval(c, 0, 0, r * 0.735, r * 0.735); c.fillStyle = white; c.fill()
}
function ticksBase(c, u) {
  const r = 31 * u
  c.strokeStyle = ink
  c.lineCap = 'round'
  for (let major = 0; major < 2; major++) {
    c.lineWidth = (major ? 2.4 : 1.4) * u
    c.beginPath()
    for (let i = 0; i < 12; i++) {
      if ((i % 3 === 0) !== !!major) continue
      const w = (i * TAU) / 12, co = cos(w), si = sin(w), q = major ? 0.54 : 0.62
      c.moveTo(r * q * co, r * q * si)
      c.lineTo(r * 0.67 * co, r * 0.67 * si)
    }
    c.stroke()
  }
}

// A soap bubble, drawn once: thin in the middle, colors at the rim, a window and a crescent of light.
let film = null
function soap() {
  if (film) return film
  const S = 384, R = S / 2.08, m = S / 2, g = (film = Object.assign(document.createElement('canvas'), { width: S, height: S })).getContext('2d')
  g.translate(m, m)
  const disk = (r) => (g.beginPath(), g.arc(0, 0, r, 0, TAU))
  const body = g.createRadialGradient(-R * 0.2, -R * 0.25, R * 0.1, 0, 0, R)
  for (const [at, color] of [[0, '#ffffff3a'], [0.55, '#d9f1ff55'], [0.82, '#a9dcff99'], [1, '#d6b8ffdd']]) body.addColorStop(at, color)
  disk(R * 0.97)
  g.fillStyle = body
  g.fill()
  g.save()
  g.clip()
  // Dots, as everywhere on this wall: cyan from above, pink from below.
  const step = R * 0.105
  for (let i = -14; i <= 14; i++)
    for (let j = -14; j <= 14; j++) {
      const x = (i + j) * step * 0.7071, y = (i - j) * step * 0.7071, d = hypot(x, y) / R, k = clamp((d - 0.42) / 0.55)
      if (d > 1 || k < 0.05) continue
      g.fillStyle = x + y > 0 ? '#ff6fcf' : '#35c4f2'
      g.globalAlpha = 0.75
      g.beginPath()
      g.arc(x, y, step * 0.56 * k * clamp(abs(x + y) / R + 0.25), 0, TAU)
      g.fill()
    }
  g.globalAlpha = 1
  const rim = g.createConicGradient(-2.4, 0, 0)
  ;['#7ff0ff', '#ffffff', '#ffe98a', '#ff9be0', '#c79bff', '#6fd0ff', '#8ff5cf', '#7ff0ff'].forEach((color, i, l) => rim.addColorStop(i / (l.length - 1), color))
  g.strokeStyle = rim
  g.lineWidth = R * 0.13
  disk(R * 0.88)
  g.stroke()
  g.restore()
  // Four panes, bent around the curve.
  g.fillStyle = white
  for (const [r0, r1] of [[0.44, 0.565], [0.595, 0.72]])
    for (const [a0, a1] of [[-2.86, -2.5], [-2.44, -2.08]]) {
      g.beginPath()
      g.arc(0, 0, R * r1, a0, a1)
      g.arc(0, 0, R * r0, a1, a0, true)
      g.closePath()
      g.fill()
    }
  g.lineCap = 'round'
  g.strokeStyle = white
  g.lineWidth = R * 0.075
  g.beginPath()
  g.arc(0, 0, R * 0.7, 0.35, 1.15)
  g.stroke()
  g.beginPath()
  g.arc(0, 0, R * 0.7, 1.38, 1.44)
  g.stroke()
  g.strokeStyle = ink
  g.lineWidth = R * 0.07
  disk(R * 0.965)
  g.stroke()
  return film
}

export class Landlord {
  needs = ['dusk', 'landlord', 'hand']
  air = 'dusk'
  constructor(kit) {
    Object.assign(this, kit)
    this.face = new Face('bored')
    this.until = 0 // seconds the current mood holds
    this.mother = false // who is up there now
    this.tagged = 0 // the price tag on the bill: 0 … 1
    this.tagAt = [0, 0, 0]
    this.open = this.feed = this.chew = 0
    this.squash = this.lean = this.sink = 0
    this.swing = this.beat = 0
    this.wobble = this.drops = this.snore = 0
    this.dial = 1
    this.coming = kinds.map(() => 0) // rent still in the air
    this.bump = kinds.map(() => 0)
    this.sting = kinds.map(() => 0)
    this.slots = kinds.map(() => [0.7, -2])
    this.flip = this.tally = 1
    this.paid = 0 // seconds since the last of the rent came in
    this.coins = [] // what is left on the watch, on its way to the bill
    this.money = 0
    this.billAt = [0, 0]
    this.run = this.quiet = 0
    this.paw = null // the hand in the house: { x, y, d, k, b, hurt }
    this.sore = [0, 0]
    this.plasters = [0, 0]
    this.lift = [0, 0]
    this.liftv = [0, 0]
    this.shape = { x: 0, y: 0, W: 0, H: 0 }
    this.clock = [0, 0]
    this.scoreNum = -1
    this.scoreStr = '$0'
    this.billKeep = {}
    this.chainKeep = {}
    this.bezelKeep = {}
    this.ticksKeep = {}
    this.swingv = this.dialv = this.wobblev = this.leanv = this.sinkv = this.squashv = 0
    // Tenants are spat out of the mouth, fanned toward their columns, and never from inside the house, even when he ducks.
    this.source = (x, n) => ({ x: 3.5 + rand(-0.45, 0.45), y: min(-0.5, this.lip ?? -0.6), vx: (x - 3) * 5, vy: 5 - abs(x - 3) * 2.4, size: 0.4, wait: 0.12 + n * 0.055 })
  }
  voice(name, x, gain, rate = 1) {
    this.sound.one(name, x, gain, rate * (this.mother ? 1.45 : 1))
  }
  on(name, d) {
    const { sound } = this
    if (name === 'launch' && isBust(d)) {
      this.squash = -0.22
      this.feed = 0.35
      this.feel('oof', 1.1)
      this.after = 'smug'
      sound.one('bust-spit', 3.5, 1, rand(0.95, 1.05))
    } else if (name === 'launch') {
      this.squash = -0.09
      this.feed = 0.16
      if (Math.random() < 0.4) this.voice('landlord-spit', 3.5, 0.32, rand(0.85, 1.15))
    }
    if (name === 'pop' && !this.game.nap) this.feel(d.n > 3 || d.chain > 1 ? pick(['shock', 'fume', 'uhoh']) : pick(['side', 'smug', 'suspect', 'yuck']), 1.1)
    if (name === 'pay') {
      // Whoever owes brings it up in person.
      this.coming[d.kind] += d.list.length
      d.list.forEach((b, i) => this.boom.send({ kind: d.kind, seed: b.seed, x: b.cx, y: b.cy, wait: 0.03 + i * 0.07, to: () => this.slots[d.kind], done: () => this.cash(d.kind) }))
    }
    if (name === 'fed') (this.chew = 1.3), this.feel('bliss', 1.8), this.voice('landlord-chew', 3.5, 0.8)
    if (name === 'bribe') this.feel('starry', 1.8), (this.feed = 0.7)
    if (name === 'whim') (this.coming[d.was] = 0), (this.flip = 0), (this.sting[d.kind] = 1), this.feel('snoot', 2), this.voice('landlord-ahem', 3.5, 0.8)
    if (name === 'nope') this.feel(pick(['laugh', 'smug']), 1.2)
    if (name === 'reach') {
      this.feel('lick', 1.4)
      this.voice('landlord-chuckle', d.b.cx, 0.55, rand(0.92, 1.08))
      setTimeout(() => this.voice('landlord-reach', d.b.cx, 0.4), 700)
    }
    if (name === 'ouch') {
      if (this.paw) {
        this.paw.hurt = 1e-6
        const i = +(this.paw.s > 0)
        this.sore[i] = 5
        this.plasters[i] = min(4, this.plasters[i] + 1)
      }
      this.squash = -0.12
      this.swingv = 6
      this.feel('cry', 1.8)
      this.voice('landlord-ouch', d.cx, 0.9)
    }
    if (name === 'snatch') {
      this.feel('smug', 2.6)
      if (d.more) this.sting[d.b.kind] = this.bump[d.b.kind] = 1
    }
    if (name === 'robbed') {
      this.feel('laugh', 1.8)
      if (d.more) this.sting[d.kind] = this.bump[d.kind] = 1
      else this.swingv = 7
    }
    if (name === 'gulp') {
      this.squash = 0.07
      if (!this.game.over) (this.chew = 1.3), this.voice('landlord-chew', 3.5, 0.8), this.feel('bliss', 1.8)
    }
    if (name === 'win') {
      this.feel('shock', 0.8)
      this.after = 'sulk'
      for (let i = 0, n = min(12, Math.ceil(d.time / 3)); i < n; i++) this.coins.push({ age: -0.35 - i * 0.09, bow: rand(20, 60) })
      setTimeout(() => this.voice('landlord-sulk', 3.5, 0.8), 500)
    }
    if (name === 'lose') this.feel('starry', 9), this.voice('landlord-feast', 3.5, 0.9)
    if (name === 'end') this.squash = -0.16, this.feel('bliss', 3), sound.one('thing-burp', 3.5, 1)
    if (name === 'restart') this.for = this.money = this.coins.length = 0
  }
  feel(name, seconds) {
    this.face.set(name)
    this.until = seconds
  }
  // One of them has arrived at the bill.
  cash(kind) {
    this.coming[kind] = max(0, this.coming[kind] - 1)
    this.bump[kind] = 1
    this.run = this.quiet < 0.9 ? min(scale.length - 1, this.run + 1) : 0
    this.quiet = 0
    this.sound.one('coin', 1, 0.3, 0.8 * 2 ** (scale[this.run] / 12))
  }
  // What a finger finds: his watch, his nose, an eye, or the rest of him.
  tap(x, y, v) {
    const { sound } = this
    if (hypot(x - this.clock[0], y - this.clock[1]) < 40 * v.u) {
      this.swingv = rand(5, 8) * (x < this.clock[0] ? 1 : -1)
      sound.one('tick', 6, 0.6)
      return
    }
    if (this.tagged > 0.8 && hypot(x - this.tagAt[0], y - this.tagAt[1]) < this.tagAt[2]) return void this.game.odd.bribe((x - v.left) / v.cell, (y - v.y - v.h) / v.cell)
    if (this.game.nap) return (this.wobblev = 5), this.voice('landlord-snore', 3.5, 0.5, 1.2)
    const { x: fx, y: fy, W, H } = this.shape, dx = (x - fx) / W, dy = (y - fy) / H
    if (abs(dx) > 0.42) return
    if (abs(dx) < 0.15 && abs(dy + 0.42) < 0.2) {
      this.squash = 0.1
      this.feel(pick(['dizzy', 'fume', 'shock']), 1)
      return this.voice('landlord-honk', 3.5, 0.8, rand(0.9, 1.15))
    }
    const eye = abs(abs(dx) - 0.165) < 0.09 && abs(dy + 0.585) < 0.14
    this.squash = eye ? -0.08 : 0.14
    this.feel(eye ? 'cry' : pick(['fume', 'angry', 'giggle', 'shock']), 1.3)
    this.voice(eye ? 'landlord-ouch' : 'landlord-mad', 3.5, 0.6, rand(1, 1.15))
  }
  // Seconds, moods and money.
  live(v) {
    const { dt } = v, { game, sound } = this, now = game.time, was = this.was ?? now, { ticking, nap } = game
    this.was = now
    this.quiet += dt
    for (let k = 0; k < kinds.length; k++) {
      if (this.bump[k] > 0) this.bump[k] = max(0, this.bump[k] - dt * 2.5)
      if (this.sting[k] > 0) this.sting[k] = max(0, this.sting[k] - dt * 0.8)
    }
    if (this.for !== game.level) {
      this.for = game.level
      this.flip = this.tally = this.paid = 0
      this.coming.fill(0)
    }
    this.flip = min(1, this.flip + dt * 2.4)
    this.tally = min(1, this.tally + dt * 1.1)
    // Once the last of it has arrived, he has to stamp the bill.
    if (this.for === game.level && game.paid() && !this.coming.some(Boolean)) {
      const before = this.paid
      this.paid += dt
      if (before < STAMP && this.paid >= STAMP) {
        this.squash = 0.13
        this.feel('shock', 1.2)
        sound.one('bust-land', 3.5, 0.9, 1.25)
        sound.one('win', 3.5, 0.6)
        if (!this.boom.gentle) this.boom.speed[1] += 260
      }
    }
    if (this.coins.length) {
      for (const q of this.coins) if ((q.age += dt) >= 0.5) sound.one('coin', 1, 0.35, 0.8 * 2 ** (scale[(this.run = min(scale.length - 1, this.run + 1))] / 12))
      this.coins = this.coins.filter((q) => q.age < 0.5)
    }
    this.money = abs(game.money - this.money) < 1 ? game.money : this.money + (game.money - this.money) * (1 - exp(-dt * 7))
    if (ticking && !nap && Math.ceil(now) !== Math.ceil(was) && now < was) {
      const late = clamp(1 - now / 12)
      this.beat = late ? 1 : 0.35
      this.swingv += (now % 2 < 1 ? 1 : -1) * (0.25 + 2.6 * late)
      sound.one('tick', 6, 0.05 + 0.5 * late, Math.ceil(now) % 2 ? 1 : 0.84)
    }
    if (was >= HOUR / 2 && now < HOUR / 2) this.feel('suspect', 2.4), this.voice('landlord-ahem', 3.5, 0.6), (this.glance = 1.6)
    if (was >= 12 && now < 12) this.feel('fume', 2.4), this.voice('landlord-mad', 3.5, 0.6), (this.glance = 1.2)
    this.glance = max(0, (this.glance || 0) - dt)
    this.beat = max(0, this.beat - dt * 4)
    this.swingv += (-this.swing * 60 - this.swingv * 2.2) * dt; this.swing += this.swingv * dt
    this.dialv += (((game.over && game.paid() ? 0 : now / HOUR) - this.dial) * 90 - this.dialv * 13) * dt; this.dial += this.dialv * dt
    if (!nap && this.dozed) this.feel('shock', 1), sound.one('snap', 3.5, 0.5), (this.drops = 1e-6), (this.snore = 0)
    if (nap && (this.snore -= dt) < 0) (this.snore = BREATH), this.voice('landlord-snore', 3.5, 0.45)
    // In with the snore, out into the bubble.
    const q = nap ? 1 - this.snore / BREATH : 0
    this.breath = q < 0.36 ? 1 - ease(q / 0.36) : ease((q - 0.36) / 0.6)
    this.blown = nap && (this.dozed ? this.blown + dt : 0)
    this.wobblev += (-this.wobble * 190 - this.wobblev * 5) * dt; this.wobble += this.wobblev * dt
    this.dozed = nap > 0
    const lost = game.over && !game.paid(), won = game.over && !lost, anger = (this.anger = nap ? 0 : clamp(1 - now / 20))
    this.until -= dt
    if (this.dozed) this.feel('asleep', 0.2)
    else if (this.until < 0) {
      this.feel(this.after || (game.reach ? pick(['lick', 'smug', 'grin']) : now < 12 ? pick(['fume', 'angry', 'suspect']) : now < HOUR / 2 ? pick(['frown', 'suspect', 'side']) : pick(['bored', 'smug', 'side', 'yawn', 'whistle', 'snoot'])), rand(1.5, 3.5))
      this.after = null
    }
    const leanGoal = lost ? 0.2 : 0.11 * anger + (game.reach ? 0.03 : 0) - (nap ? 0.03 : 0)
    this.leanv += ((leanGoal - this.lean) * 50 - this.leanv * 11) * dt; this.lean += this.leanv * dt
    this.has('sleeve') // on its way before he needs it
    // One goes down, the other comes up.
    const swap = !game.over && this.mother !== game.odd.boss
    if (swap && this.has(game.odd.boss ? 'mother' : 'landlord') && this.sink > 0.98) (this.mother = game.odd.boss), this.mother && this.voice('landlord-ahem', 3.5, 0.9), this.feel(this.mother ? 'snoot' : 'sulk', 2.5)
    this.sinkv += (((swap ? 1.05 : won ? 0.3 : 0) - this.sink) * 40 - this.sinkv * 9) * dt; this.sink += this.sinkv * dt
    this.squashv += (-this.squash * 420 - this.squashv * 15) * dt; this.squash += this.squashv * dt
    this.chew = max(0, this.chew - dt)
    let hasSrc = false
    for (let i = 0; i < game.cells.length; i++) if (game.cells[i]?.src && !game.cells[i].wait) { hasSrc = true; break }
    this.feed = max(this.feed - dt, hasSrc ? 0.1 : 0)
    const wide = lost && game.taken.length ? 1.25 : this.feed > 0 || game.taken.length ? 1 : nap ? 0.1 + 0.2 * this.breath + 0.03 * sin(v.t * 46) * (1 - this.breath) : 0
    this.open += (wide - this.open) * (1 - exp(-dt * (lost ? 5 : 24)))
  }
  // The sky goes on above his area where the screen does.
  back(c, v, sky) {
    cover(c, this.art.dusk, sky)
    dim(c, sky, v.dusk * 0.85)
    this.live(v)
    const { game, face } = this, { u } = v, img = this.mother ? this.art.mother : this.art.landlord, prey = game.reach?.b
    // Eyes on the prize, then on the watch, then on you.
    const cx = v.x + v.w / 2, fy = v.y + v.h * 0.4
    if (prey || this.glance) {
      const dx = (prey ? v.left + prey.cx * v.cell : this.clock[0]) - cx, dy = (prey ? v.y + v.h + prey.cy * v.cell : this.clock[1]) - fy, d = Math.sqrt(dx * dx + dy * dy) || 1
      face.step(v.dt, dx / d, dy / d)
    } else {
      const lk = v.look(cx, fy)
      face.step(v.dt, lk[0], lk[1])
    }
    const near = 1 + this.lean, W = min(v.w * 1.03, v.h / 0.663) * near, H = W * 0.663
    const sy = 1 + this.squash + 0.012 * sin(v.t * (this.dozed ? 1.1 : 1.7)) * (this.dozed ? 2.4 : 1), sx = 1 - this.squash * 0.7
    const foot = v.y + v.h + H * (0.055 + this.sink)
    const sh = this.shape
    sh.x = cx; sh.y = foot; sh.W = W; sh.H = H
    c.save()
    c.translate(cx, foot)
    c.scale(sx, sy)
    c.drawImage(img, -W / 2, -H, W, H)
    // How long you have been living here.
    if (this.mother) text(c, game.level, 0.002 * W, -0.847 * H, W * 0.036, levelOpt)
    else text(c, game.level, 0.0405 * W, -0.878 * H, W * 0.042, levelOpt)
    this.features(c, v, W, H)
    c.restore()
    this.lip = (foot - 0.155 * H * sy - v.y - v.h) / v.cell
    dim(c, sky, v.dusk * 0.3)
    this.bill(c, v, u)
    this.tag(c, v, u)
    this.watch(c, v, u)
    this.purse(c, u)
  }
  features(c, v, W, H) {
    const f = this.face, p = f.p, { anger } = this
    if (anger > 0) {
      c.globalAlpha = 0.14 * anger
      c.fillStyle = '#ff2b4e'
      for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 3; i++) oval(c, s * W * 0.31, -H * 0.31, W * 0.13 * flushK[i], H * 0.12 * flushK[i]), c.fill()
      c.globalAlpha = 1
    }
    // The rig is drawn large: eyes over the nose, mouth under it.
    c.save()
    c.translate(0, -H * 0.585)
    for (let s = -1; s <= 1; s += 2) {
      c.save()
      c.translate(s * W * 0.165, 0)
      c.scale(W * 0.95, W * 0.95)
      this.eye(c, f, s)
      c.restore()
    }
    c.restore()
    const jaw = this.chew ? sin(v.t * 17) : 0, mx = jaw * W * 0.018, my = -H * 0.155 - abs(jaw) * H * 0.012
    const mw = W * mix(0.12 * (0.7 + 0.3 * p.mw), 0.125, min(1, this.open)) * (this.open > 1 ? 1 + (this.open - 1) * 2 : 1), mh = H * max(0.105 * this.open, 0.035 * clamp(p.mo, 0, 1.3))
    c.lineCap = c.lineJoin = 'round'
    c.strokeStyle = ink
    c.lineWidth = W * 0.012
    c.beginPath()
    if (mh < 3 || this.chew) {
      c.moveTo(mx - mw, my - p.mc * 5)
      c.quadraticCurveTo(mx, my + p.mc * 9, mx + mw, my - p.mc * 5 - p.ms * 5)
      c.stroke()
    } else {
      c.ellipse(0, my, mw, mh, 0, 0, TAU)
      c.fillStyle = '#5c1030'
      c.fill()
      c.save()
      c.clip()
      oval(c, 0, my + mh * 0.95, mw * 0.7, mh * 0.75)
      c.fillStyle = pink
      c.fill()
      c.fillStyle = white
      c.fillRect(-0.55 * mw, my - mh - 2, mw * 0.34, mh * 0.75); c.strokeRect(-0.55 * mw, my - mh - 2, mw * 0.34, mh * 0.75)
      c.fillRect(0.1 * mw, my - mh - 2, mw * 0.34, mh * 0.75); c.strokeRect(0.1 * mw, my - mh - 2, mw * 0.34, mh * 0.75)
      c.restore()
      c.beginPath()
      c.ellipse(0, my, mw, mh, 0, 0, TAU)
      c.stroke()
    }
    if (this.dozed || this.drops) this.bubble(c, v, W, H)
    // Steam from the ears once patience runs out.
    if (anger > 0.4 || f.name === 'fume')
      for (let s = -1; s <= 1; s += 2)
        for (let i = 0; i < 3; i++) {
          const q = (v.t * 1.3 + i * 0.33) % 1
          oval(c, s * W * (0.45 + 0.1 * q) + v.wind * 26 * q, -H * (0.56 + 0.2 * q), W * (0.012 + 0.03 * q), W * (0.01 + 0.026 * q))
          c.globalAlpha = 1 - q
          c.fillStyle = white
          c.fill()
          c.lineWidth = 2
          c.stroke()
          c.globalAlpha = 1
        }
  }
  // It hangs from his nostril and holds one breath. Waking up is what bursts it.
  bubble(c, v, W, H) {
    const { game } = this, x = W * 0.104, y = -H * 0.285
    if (this.dozed) {
      const late = clamp(1 - game.nap / 1.5), k = clamp(this.blown / 1.2), r = (this.size = W * (0.022 + (0.08 + 0.02 * late) * this.breath * k)), turn = 0.8 - 0.5 * this.breath * k + 0.07 * sin(v.t * 1.7) + 0.05 * late * sin(v.t * 55)
      const q = 0.05 * sin(v.t * 5.3) * this.breath + this.wobble
      oval(c, x, y, W * 0.02, W * 0.011, 0.5)
      c.fillStyle = ink
      c.fill()
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      // The neck, then the skin.
      const from = W * 0.006, to = r * 0.42, at = r * 0.34
      c.beginPath()
      c.moveTo(0, -from)
      c.quadraticCurveTo(at * 0.6, -from, at + r * 0.12, -to)
      c.lineTo(at + r * 0.12, to)
      c.quadraticCurveTo(at * 0.6, from, 0, from)
      c.closePath()
      c.fillStyle = '#e4f3ff'
      c.fill()
      c.strokeStyle = ink
      c.lineWidth = W * 0.007
      c.stroke()
      c.translate(at + r * 0.92, 0)
      c.scale(1 + q, 1 - q)
      c.rotate(-turn)
      c.drawImage(soap(), -r * 1.04, -r * 1.04, r * 2.08, r * 2.08)
      c.restore()
      this.skin = [x + (at + r * 0.92) * cos(turn), y + (at + r * 0.92) * sin(turn)]
    } else if (this.drops) {
      const k = (this.drops += v.dt) / 0.45, r = this.size, [bx, by] = this.skin
      if (k > 1) return void (this.drops = 0)
      c.lineCap = 'round'
      for (let i = 0; i < 11; i++) {
        const a = i * 0.571 + 0.2, far = r * (0.95 + (0.5 + 0.35 * (i % 3)) * back(k)), px = bx + far * cos(a), py = by + far * sin(a) + r * 1.5 * k * k, s = r * (0.24 - 0.05 * (i % 3)) * (1 - k * k)
        oval(c, px, py, s, s)
        c.fillStyle = dropC[i % 3]
        c.fill()
        c.strokeStyle = ink
        c.lineWidth = W * 0.004
        c.stroke()
      }
    }
  }
  bill(c, v, u) {
    const { game } = this, near = ease(this.paid / 0.34), hit = this.paid - STAMP, off = game.over && game.paid() ? clamp(1 - game.over / 0.5) : 0
    // Paid: it comes forward for the stamp, then drops behind the house.
    const k = (this.flip < 1 ? ease(this.flip) * (1 + 0.25 * sin(PI * this.flip)) : 1) * (1 + 0.75 * near) * (hit > 0 ? 1 - 0.13 * exp(-hit * 9) * cos(hit * 30) : 1)
    const x = mix(v.x + 48 * u, v.x + v.w / 2, near), y = mix(v.y + 59 * u, v.y + v.h * 0.5, near) + v.h * 1.3 * off * off, turn = -0.07 - (1 - ease(this.flip)) * 0.8 - 0.7 * off
    this.billAt[0] = x
    this.billAt[1] = y
    c.save()
    c.translate(x, y)
    if (k !== 1) c.scale(k, k)
    c.rotate(turn)
    keep(c, this.billKeep, () => billBase(c, 80 * u, 102 * u, u), u)
    const goals = game.goals, sx = (v.x + 34 * u - v.left) / v.cell
    for (let i = 0; i < goals.length; i++) {
      const { kind, left } = goals[i], gy = (-18 + i * 19.5) * u, n = Math.ceil((left + this.coming[kind]) * ease(this.tally)), s = 18.5 * u * (1 + 0.35 * sin(PI * this.bump[kind]))
      const sl = this.slots[kind]
      sl[0] = sx
      sl[1] = (59 * u + gy - v.h) / v.cell
      badge(c, kind, -14 * u, gy, s)
      goalOpt.fill = this.sting[kind] ? '#e02a3c' : n ? ink : '#137a62'
      text(c, n || '✓', -14 * u + s * 0.62, gy + s * 0.05, s * 0.85, goalOpt)
    }
    const money = Math.round(this.money)
    if (this.scoreNum !== money) (this.scoreNum = money), (this.scoreStr = '$' + money.toLocaleString('en'))
    text(c, this.scoreStr, 0, 39.5 * u, 13 * u, scoreOpt)
    if (hit > -0.12) {
      const s = 1 + 2.2 * clamp(-hit / 0.12)
      c.rotate(-0.24)
      c.scale(s, s)
      c.globalAlpha = 1 / s
      c.strokeStyle = stamp
      c.lineWidth = 3.4 * u
      c.beginPath()
      c.roundRect(-35 * u, -17 * u, 70 * u, 34 * u, 5 * u)
      c.stroke()
      text(c, 'PAID', 0, 1 * u, 30 * u, stampOpt)
      c.globalAlpha = 1
    }
    c.restore()
  }
  // What it costs to have him forget three of them. It shows once you can pay.
  tag(c, v, u) {
    const { game } = this, { odd } = game
    this.tagged = clamp(this.tagged + (odd.bribable && this.flip >= 1 ? v.dt : -v.dt) * 4)
    if (!this.tagged) return
    const { tag } = this.art, w = 47 * u, h = (w * tag.height) / tag.width, x = v.x + 82 * u, y = v.y + 84 * u, goal = game.goals.reduce((m, g) => (g.left > m.left ? g : m)), a = 0.12 + 0.05 * sin(v.t * 2.1)
    this.tagAt = [x - h * 0.6 * sin(a), y + h * 0.6 * cos(a), w * 0.75]
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.scale(back(this.tagged), back(this.tagged))
    c.drawImage(tag, -w / 2, 0, w, h)
    text(c, '$' + odd.price.toLocaleString('en'), 0, h * 0.62, 15 * u, scoreOpt)
    text(c, '−3', -9 * u, h * 0.81, 14 * u)
    badge(c, goal.kind, 9 * u, h * 0.81, 16 * u)
    c.restore()
  }
  purse(c, u) {
    for (const q of this.coins) {
      if (q.age < 0) continue
      const t = q.age / 0.5, e = ease(t), r = 7.5 * u
      oval(c, mix(this.clock[0], this.billAt[0], e), mix(this.clock[1], this.billAt[1], e) - q.bow * u * sin(PI * t), r * (0.25 + 0.75 * abs(cos(q.age * 14))), r)
      c.fillStyle = gold
      c.fill()
      c.strokeStyle = ink
      c.lineWidth = 1.8 * u
      c.stroke()
    }
  }
  watch(c, v, u) {
    const { game } = this, low = !game.nap && game.time < 12, pulse = 1 + 0.1 * this.beat * low, x = v.x + v.w - 44 * u, long = v.y + 64 * u, a = (clamp(this.swing, -0.7, 0.7) * 64 * u) / long
    this.clock[0] = x - long * sin(a)
    this.clock[1] = long * cos(a) - 3
    c.save()
    c.translate(x, -3)
    c.rotate(a)
    keep(c, this.chainKeep, () => chainBase(c, u, v.y), v.y * 8 + u)
    c.translate(0, long)
    if (pulse !== 1) c.scale(pulse, pulse)
    keep(c, this.bezelKeep, () => bezelBase(c, u), u)
    // What is left of the hour.
    const f = clamp(this.dial), from = -PI / 2 + (1 - f) * TAU, r0 = 31 * u, R = r0 * 0.735
    if (f > 0.004) {
      const seg = Math.max(4, Math.ceil(f * 40))
      c.beginPath()
      c.hub?.(0, 0)
      c.moveTo(0, 0)
      for (let i = 0; i <= seg; i++) {
        const ang = mix(from, TAU * 0.75, i / seg)
        c.lineTo(R * cos(ang), R * sin(ang))
      }
      c.closePath()
      c.fillStyle = game.nap ? '#a9b8ff' : f > 0.5 ? '#5fd3a4' : f > 0.2 ? '#ffb02e' : red
      c.fill()
    }
    keep(c, this.ticksKeep, () => ticksBase(c, u), u)
    const cf = cos(from), sf = sin(from)
    c.strokeStyle = ink
    c.lineCap = 'round'
    c.lineWidth = 3.4 * u
    c.beginPath()
    c.moveTo(-0.12 * r0 * cf, -0.12 * r0 * sf)
    c.lineTo(0.6 * r0 * cf, 0.6 * r0 * sf)
    c.stroke()
    oval(c, 0, 0, 3.4 * u, 3.4 * u)
    c.fillStyle = low ? red : ink
    c.fill()
    c.stroke()
    c.restore()
  }
  light(L, v) {
    const { game } = this, low = game.nap || game.over ? 0 : clamp(1 - game.time / 12)
    L.glow(v.x + v.w * 0.1, v.y + v.h * 0.55, v.w * 0.75, '#ff9a4a', 0.75 * (1 - v.dusk))
    L.glow(v.x + v.w * 0.92, v.y + v.h * 0.6, v.w * 0.6, '#7f93ff', 0.7 * v.dusk)
    // The last seconds glow through the roof.
    if (low) L.glow(v.x + v.w / 2, v.y + v.h, v.w * 0.7, red, low * (this.boom.gentle ? 0.6 : 0.45 + 0.4 * this.beat), v.cell * (1.4 + 2.2 * low))
  }
  eye(c, f, s) {
    const { p } = f, r = 0.08 * p.big
    c.strokeStyle = ink
    c.lineWidth = 0.011
    c.lineCap = 'round'
    if (f.mode === 'happy' || f.mode === 'squint' || f.mode === 'sleep') {
      const k = f.mode === 'happy' ? 1 : f.mode === 'sleep' ? -1 : 0
      c.lineWidth = 0.014
      c.beginPath()
      if (k) (c.moveTo(-r * 0.8, k * r * 0.2), c.quadraticCurveTo(0, -k * r, r * 0.8, k * r * 0.2))
      else (c.moveTo(s * r * 0.7, -r * 0.55), c.lineTo(-s * r * 0.5, 0), c.lineTo(s * r * 0.7, r * 0.55))
      c.stroke()
    } else {
      oval(c, 0, 0, r, r * 1.05)
      c.fillStyle = white
      c.fill()
      c.save()
      c.clip()
      const q = r * 0.42 * p.pupil, x = f.x * (r - q), y = f.y * (r - q)
      if (f.mode === 'star') (star(c, 0, 0, r * 0.95), (c.fillStyle = '#ffc629'), c.fill(), c.stroke())
      else {
        // Bloodshot at the rim.
        c.strokeStyle = '#ff6b76'
        c.lineWidth = 0.004
        c.beginPath()
        for (let i = 0; i < 3; i++) {
          const a = bloodA[i]
          c.moveTo(s * -r * cos(a), r * sin(a))
          c.lineTo(s * -r * 0.62 * cos(a + 0.12), r * 0.62 * sin(a + 0.12))
        }
        c.stroke()
        oval(c, x, y, q, q)
        c.fillStyle = ink
        c.fill()
        oval(c, x - q * 0.3, y - q * 0.35, q * 0.28, q * 0.28)
        c.fillStyle = white
        c.fill()
      }
      const lid = clamp(Math.max(p.lid * 0.9 + 0.1, f.blink)), h = -r + 2.1 * r * lid, tip = p.ba * r * 0.35 * s
      c.beginPath()
      c.moveTo(-r * 1.3, -r * 1.4)
      c.lineTo(r * 1.3, -r * 1.4)
      c.lineTo(r * 1.3, h - tip)
      c.lineTo(-r * 1.3, h + tip)
      c.closePath()
      c.fillStyle = '#a06fd0'
      c.fill()
      c.strokeStyle = ink
      c.lineWidth = 0.01
      c.lineCap = 'butt'
      c.beginPath()
      c.moveTo(r * 1.3, h - tip)
      c.lineTo(-r * 1.3, h + tip)
      c.stroke()
      c.lineCap = 'round'
      c.restore()
      oval(c, 0, 0, r, r * 1.05)
      c.stroke()
    }
    c.lineWidth = 0.026
    const y = -r * 1.3 - 0.014 * p.by - s * p.bs * 0.012, tip = s * p.ba * 0.022
    c.beginPath()
    c.moveTo(-r * 1.05, y + tip)
    c.quadraticCurveTo(0, y - 0.02, r * 1.05, y - tip)
    c.stroke()
  }
  // His hand in the house, in cells. It lets go of the roof, comes down on somebody's head and closes.
  over(c, v) {
    const { game } = this, r = game.reach, wide = v.w / v.cell
    let p = this.paw
    if (r && p?.b !== r.b) {
      if (p?.b.pull) p.b.pull = null
      p = this.paw = { x: 0, y: 0, out: 0, ...p, b: r.b, s: p?.s || (r.b.hx > 3.5 ? 1 : -1), k: 0, hurt: 0 }
    }
    if (!p) return
    const { b, s } = p, taken = game.taken.includes(b), home = [3.5 + s * wide * 0.405, 0.4]
    if (p.hurt) p.hurt += v.dt
    if (r) {
      p.k = 0.75 * clamp((r.t - 0.25) / 0.65) ** 1.5 + 0.25 * clamp((r.t - 0.92) / 0.08)
      // He has got hold of some skin already.
      if (p.k > 0.05) b.pull = { x: b.cx, y: b.cy - 0.3, dx: 0.05 * sin(v.t * 9), dy: -(0.05 + 0.2 * p.k) * (1 + 0.3 * sin(v.t * 13)) }
    } else {
      b.pull = null
      p.k = taken ? 1 : max(0.2, p.k - v.dt * 5)
    }
    p.out = clamp(p.out + (r || taken ? 1 : -1) * v.dt * (r ? 0.9 : p.hurt ? 3.2 : 1.5))
    if (!p.out) return void (this.paw = null)
    if (r || taken) (p.x = b.cx), (p.y = b.cy - 0.12 + 0.05 * sin(v.t * 2.3))
    // Up over the edge, then down, along the same way back.
    const e = ease(p.out), side = ease(p.out * 1.7), x = mix(home[0], p.x, side) + (p.hurt ? 0.07 * sin(p.hurt * 60) * e : 0), y = mix(home[1], p.y, e * e) - 0.75 * sin(PI * e) * (1 - 0.6 * e)
    const edge = 3.5 + s * (wide / 2 + 0.3), shut = p.k > 0.5 && !p.hurt
    c.save()
    c.beginPath()
    c.rect(3.5 - wide / 2, -9, wide, 20)
    c.clip()
    drawArm(c, (name) => this.art[name], {
      from: [edge, 0.1], elbow: [mix(edge, x, 0.4) + 0.05 * sin(v.t * 1.9), min(-0.7, y - 2.2)], tip: [x, y], palm: mix(1.1, 0.95, e), flip: -s,
      pose: p.hurt ? SORE : shut ? SHUT : OPEN, squeeze: shut ? 1 + 0.04 * sin(v.t * 11) : 1 - 0.3 * p.k + 0.05 * sin(v.t * 7), wide: 0.61 * min(1, 0.4 + p.out * 5), shade,
    })
    c.restore()
  }
  // Four sore fingertips.
  throb(c, w, y, h, t, k = 1) {
    c.fillStyle = red
    c.globalAlpha = k * (0.45 + 0.25 * sin(t * 14))
    for (let i = 0; i < 4; i++) oval(c, tipF[i] * w, y + h * 0.27, w * 0.1, h * 0.17), c.fill()
    c.globalAlpha = 1
  }
  front(c, v) {
    // Fingers drum on the edge, and lift out of the way of yours.
    const img = this.art.hand, w = v.w * 0.17, h = (w * img.height) / img.width, { game, paw } = this
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, x = v.x + v.w / 2 + s * v.w * 0.405
      const near = v.hand && (v.hand[0] - x) ** 2 + (v.hand[1] - v.y - v.h) ** 2 < (v.cell * 1.7) ** 2
      this.liftv[i] += (((near ? 1 : 0) - this.lift[i]) * 260 - this.liftv[i] * 22) * v.dt
      this.lift[i] += this.liftv[i] * v.dt
      this.sore[i] = max(0, this.sore[i] - v.dt)
      if (paw?.s === s) continue
      let drum = 0
      if (!this.dozed) {
        if (game.time < 20) drum = max(0, sin(v.t * 9 + s)) * 3
        else {
          const d = max(0, sin(v.t * 2.2 + s * 2)), d2 = d * d, d4 = d2 * d2
          drum = d4 * d4 * 4
        }
      }
      const up = this.lift[i] * h * 0.75 + drum
      c.save()
      c.translate(x, v.y + v.h + h * 0.2 - up)
      c.scale(-s, 1)
      // The shadow stays on the wall while the hand lifts.
      c.globalAlpha = 0.38
      c.drawImage(shade(img), -w / 2 - s * 5, -h / 2 + 7 + up * 0.8, w, h)
      c.globalAlpha = 1
      c.drawImage(img, -w / 2, -h / 2, w, h)
      if (this.sore[i]) this.throb(c, w, 0, h, v.t, clamp(this.sore[i]))
      // One plaster for every tenant you saved.
      for (let k = 0; k < this.plasters[i]; k++) {
        c.save()
        c.translate(plasterX[k] * w, h * plasterY[k])
        c.rotate(plasterR[k])
        c.fillStyle = '#ffd9a8'
        c.strokeStyle = ink
        c.lineWidth = 1.6
        c.beginPath()
        c.roundRect(-w * 0.115, -h * 0.075, w * 0.23, h * 0.15, 3)
        c.fill()
        c.stroke()
        c.restore()
      }
      if (v.dusk > 0.01) {
        c.globalAlpha = 0.45 * v.dusk
        c.drawImage(shade(img), -w / 2, -h / 2, w, h)
      }
      c.restore()
    }
  }
}
