// What the inhabitants of the fine print get up to in their rooms. Seen from the middle of a room's floor: one tenant is 1 wide, up is negative.
// An act draws itself with q, its player. q.a: seconds since the tap. q.n: how many taps so far.
import { FIRST, kinds } from './families.mjs'
import { guests } from './guests.mjs'
import { TAU, badge, clamp, colors, drawFace, drawTenant, heart, ink, lettering, mix, oval, paper, star, text, white } from './draw.mjs'
import { guestBody, guestPose } from './costumes.mjs'
import { drawBust } from './bust.mjs'
import { OPEN, SHUT, SORE, drawArm } from './arm.mjs'
import { drawBag, drawFlies } from './bag.mjs'
import { Finds, drawParcel } from './finds.mjs'
import { Landlord } from './landlord.mjs'
import { Show } from './show.mjs'
import { Face, Mind, pick } from './rig.mjs'
const { abs, ceil, cos, floor, max, min, sin, PI } = Math, rand = (a, b) => a + Math.random() * (b - a)
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)), back = (t) => ((t = clamp(t)), 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2)
const still = [0, 0], gold = '#ffc629'
export const TALL = 2.5, FLOOR = 0.28 // a room, and the floor in it
const FOE = 136 // pixels of a stranger's picture in one unit

export class Player {
  // kit: { sound, pic(name) => picture or nothing yet }
  constructor(entry, kit) {
    Object.assign(this, { entry, kit, a: 99, was: 99, n: 0, t: rand(0, 9), dt: 0, W: 1, salt: Math.floor(rand(0, FIRST)), loud: false, who: {}, bits: [] })
    this.act = acts[entry.id] || byKind[entry.kind]
  }
  play(loud) {
    this.n++
    this.a = 0
    this.was = -1
    this.loud = loud
    this.bits.length = 0
  }
  get busy() {
    return this.a < 2.6
  }
  step(dt, look) {
    this.dt = dt
    this.t += dt
    this.was = this.a === 0 ? -1 : this.a
    this.a += dt
    this.look = look
    for (const b of this.bits) (b.age += dt), (b.vy += (b.float ? -1 : 14) * dt), (b.x += b.vx * dt), (b.y += b.vy * dt), (b.turn += b.spin * dt)
    this.bits = this.bits.filter((b) => b.age < b.long)
  }
  draw(c, W) {
    this.W = W
    c.lineCap = c.lineJoin = 'round'
    this.act(c, this)
    for (const b of this.bits) this.bit(c, b)
  }
  // ---- for the acts
  // Once, when the time has come.
  at(sec, fn) {
    if (this.was < sec && this.a >= sec) fn()
  }
  one(sec, name, gain = 0.8, rate = 1) {
    this.at(sec, () => this.loud && this.kit.sound.one(name, 3.5, gain, rate))
  }
  play_(sec, name, extra) {
    this.at(sec, () => this.loud && this.kit.sound.play(name, 3.5, extra))
  }
  say(sec, kind, act, gain = 0.7) {
    this.at(sec, () => this.loud && this.kit.sound.say(kind, act, 3.5, gain))
  }
  // How far along between two moments, 0 … 1.
  k(from, to) {
    return clamp((this.a - from) / (to - from))
  }
  // Up and down again.
  hop(from, to, high) {
    return high * sin(PI * this.k(from, to))
  }
  // vx, vy: from … to.
  throw(n, x, y, { vx = [-2.6, 2.6], vy = [-5, -1.5], ...o } = {}) {
    for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: rand(...vx), vy: rand(...vy), turn: rand(0, 6), spin: rand(-9, 9), r: rand(0.05, 0.11), age: 0, long: rand(0.5, 1), color: gold, ...o })
  }
  bit(c, b) {
    const s = b.r * clamp((b.long - b.age) * 5)
    if (s < 0.004) return
    c.save()
    c.translate(b.x, b.y)
    if (b.text) return lettering(c, b.text, 0, 0, s * 4, { fill: b.color, turn: 0.2 * sin(b.turn) }), c.restore()
    if (!b.heart) c.rotate(b.turn)
    b.heart ? heart(c, 0, 0, s) : b.coin ? oval(c, 0, 0, s * (0.3 + 0.7 * abs(cos(b.age * 14))), s) : b.shard ? (c.beginPath(), c.moveTo(-s, 0), c.lineTo(s * 0.5, -s), c.lineTo(s, s * 0.7), c.closePath()) : oval(c, 0, 0, s, s * 1.2)
    c.fillStyle = b.color
    c.fill()
    c.strokeStyle = ink
    c.lineWidth = 0.03
    c.stroke()
    c.restore()
  }
  actor(key, kind) {
    const o = this.who[key]
    return o?.kind === kind ? o : (this.who[key] = { kind, seed: Math.random(), mind: new Mind(kind) })
  }
  shadow(c, x, w, k = 1) {
    if (k <= 0) return
    c.globalAlpha = 0.28 * k
    c.fillStyle = ink
    oval(c, x, 0.02, w, w * 0.16), c.fill()
    c.globalAlpha = 1
  }
  // y: where the feet are. mood: the face, instead of whatever crosses the mind.
  body(c, key, kind, x, y = 0, { size = 1, sx = 1, sy = 1, turn = 0, mood, shade = true, seed } = {}) {
    const o = this.actor(key, kind)
    if (size < 0.02) return o
    if (seed !== undefined) o.seed = seed
    if (mood) o.mind.face.set(mood), (o.mind.left = 0.25), o.mind.face.step(this.dt, ...still)
    else o.mind.step(this.dt, ...this.look)
    if (shade) this.shadow(c, x, 0.42 * size, 1 + y)
    if (kind < FIRST) {
      drawTenant(c, kind, x, y - 0.5 * size * sy, size, o.mind.face, { seed: o.seed, sx, sy, turn })
      return o
    }
    const img = this.kit.pic(guests[kind - FIRST].id)
    if (!img) return o
    c.save()
    c.translate(x, y - 0.5 * size * sy)
    c.rotate(turn)
    c.scale(size * sx, size * sy)
    guestPose(c, kind, this.t + o.seed * 9)
    guestBody(c, kind, img)
    drawFace(c, kind, o.mind.face, o.seed)
    c.restore()
    return o
  }
  // A picture standing on y, so high.
  pic(c, name, x, y, high, { turn = 0, sx = 1, sy = 1, middle = false } = {}) {
    const img = this.kit.pic(name)
    if (!img || high <= 0.01) return
    const w = (high * img.width) / img.height
    c.save()
    c.translate(x, y)
    if (turn) c.rotate(turn)
    c.scale(sx, sy)
    c.drawImage(img, -w / 2, middle ? -high / 2 : -high, w, high)
    c.restore()
  }
  flash(c, x, y, r, from) {
    const k = this.k(from, from + 0.22)
    if (k <= 0 || k >= 1) return
    star(c, x, y, r * back(k * 1.6), 9, 0.55, from)
    c.fillStyle = white
    c.strokeStyle = ink
    c.lineWidth = 0.05
    c.fill()
    c.stroke()
  }
  pop(sec, kind, x, y, n = 3, chain = 1) {
    this.play_(sec, 'pop', { n, chain })
    this.at(sec, () => this.throw(9, x, y, { color: colors[kind] }))
  }
  // Something changes hands.
  fly(c, name, from, to, a, b, high = 0.5, label, good = true) {
    const k = this.k(a, b)
    if (k <= 0 || k >= 1) return
    const e = ease(k), x = mix(from[0], to[0], e), y = mix(from[1], to[1], e) - 0.6 * sin(PI * e)
    this.pic(c, name, x, y, high * min(1, k * 6), { middle: true, turn: 0.4 * sin(k * 9) })
    if (label) lettering(c, label, x + 0.1, y + high * 0.55, 0.36, { fill: good ? '#9ff0b8' : '#ff8d8d' })
  }
}

// The Landlord's arm out of the ceiling, his knuckles at x, y.
function arm(c, q, x, y, { sore = 0, close = 0 } = {}) {
  drawArm(c, (name) => q.kit.pic(name), { elbow: [x + 0.75 + 0.05 * sin(q.t * 2), min(-TALL - 0.6, y - 1.4)], tip: [x, y + 0.62], palm: 1, flip: -1, pose: sore ? SORE : close > 0.5 ? SHUT : OPEN, squeeze: sore || close > 0.5 ? 1 : 1 - 0.4 * close })
}
// The man himself, or his mother, W wide. His parts are measured in pixels: a hundred to one.
function boss(c, q, name, tricks) {
  const img = q.kit.pic(name), o = (q.boss ??= Object.assign(Object.create(Landlord.prototype), { face: new Face('bored'), anger: 0, chew: 0, open: 0, dozed: false, drops: 0, breath: 0, blown: 0, wobble: 0, left: 2, squash: 0, game: { nap: 9 } }))
  if (!img) return
  const W = min(q.W * 1.9, 3.35) * 100, H = W * 0.663, trick = tricks[(q.n + tricks.length - 1) % tricks.length], v = { t: q.t, dt: q.dt, wind: 0 }
  o.squash *= 1 - q.dt * 8
  o.dozed = o.anger = 0
  o.open += ((q.goal || 0) - o.open) * (1 - Math.exp(-q.dt * 20))
  o.chew = q.goal = 0
  if (q.busy && q.n) trick(q, o, c)
  else if ((o.left -= q.dt) < 0) o.face.set(pick(['bored', 'smug', 'side', 'suspect', 'yawn', 'snoot', 'frown'])), (o.left = rand(1.5, 3.5))
  if (!q.busy) o.drops = 0
  o.face.step(q.dt, ...q.look)
  c.save()
  c.translate(0, FLOOR)
  c.scale(0.01 * (1 - o.squash * 0.7), 0.01 * (1 + o.squash + 0.012 * sin(q.t * 1.7)))
  c.drawImage(img, -W / 2, -H * 0.945, W, H)
  c.translate(0, H * 0.055)
  if (name === 'landlord') text(c, q.n + 1, 0.0405 * W, -0.878 * H, W * 0.042, { font: 'Shrikhand' })
  else text(c, 5, 0.002 * W, -0.847 * H, W * 0.036, { font: 'Shrikhand' })
  o.features(c, v, W, H)
  c.restore()
  q.lip = [0, FLOOR - (0.1 * H) / 100]
}
const nose = (rate) => (q, o) => (q.at(0, () => ((o.squash = 0.12), o.face.set(pick(['dizzy', 'fume', 'shock'])))), q.one(0, 'landlord-honk', 0.9, rate))
const meal = (rate) => (q, o) => {
  q.at(0, () => o.face.set('lick'))
  q.goal = q.a < 0.75 ? 1 : 0
  q.at(0.75, () => o.face.set('bliss'))
  o.chew = q.a > 0.75 && q.a < 2 ? 1 : 0
  q.one(0.7, 'landlord-chew', 0.9, rate)
  q.snack = q.n
}
const doze = (rate) => (q, o) => {
  q.at(0, () => (o.face.set('asleep'), (o.blown = 0)))
  q.one(0, 'landlord-snore', 0.8, rate)
  if (q.a < 2.2) (o.dozed = true), (o.blown += q.dt), (o.breath = ease(q.a / 1.9))
  q.at(2.2, () => ((o.drops = 1e-6), o.face.set('shock')))
  q.one(2.2, 'snap', 0.9)
}
const rage = (rate) => (q, o) => {
  q.at(0, () => (o.face.set('fume'), (o.squash = -0.1)))
  q.one(0, 'landlord-mad', 0.9, rate)
  o.anger = clamp(1 - q.a / 2.4)
}
// Whoever is on the menu.
function snack(c, q) {
  if (q.snack !== q.n || q.a > 0.72 || !q.lip) return
  const e = ease(q.a / 0.72)
  q.say(0.05, q.n % FIRST, 'fear')
  q.body(c, 'snack', q.n % FIRST, mix(-q.W * 0.8, 0, e), mix(0, q.lip[1] + 0.1, e) - 1.1 * sin(PI * e) , { size: 0.62 * (1 - 0.6 * e), mood: 'scream', turn: 5 * e, shade: false })
}
// Somebody is dropped in from above and bounces once.
const drop = (q, from) => {
  const k = q.k(from, from + 0.3), b = q.k(from + 0.3, from + 0.55)
  return -2.6 * (1 - k * k) - 0.12 * sin(PI * b)
}
const any = (q, salt = 0) => FIRST + ((q.n * 5 + salt) % guests.length)
const id = (name) => FIRST + guests.findIndex((g) => g.id === name)
const show = (name, c, a) => Show.prototype[name].call({ again() {}, boom: { gentle: false } }, c, a)
// A crowd left and right of a guest.
const crowd = (c, q, fn, list = [-0.86, 0.86]) => list.forEach((x, i) => q.body(c, 'c' + i, (i * 2 + q.n) % FIRST, x, 0, { size: 0.55, ...fn(i, x) }))

const acts = {
  landlord(c, q) {
    boss(c, q, 'landlord', [nose(1), meal(1), rage(1), doze(1)])
    snack(c, q)
  },
  mother(c, q) {
    boss(c, q, 'mother', [nose(1.45), rage(1.45), meal(1.45)])
    snack(c, q)
  },
  rent(c, q) {
    const u = 1.42, none = kinds.map(() => 0), n = q.n && q.a < 4 ? q.k(0.1, 0.9) : 0
    const o = (q.bill ??= Object.assign(Object.create(Landlord.prototype), { flip: 1, tally: 1, coming: none, bump: [...none], sting: none, slots: kinds.map(() => [0, 0]), billAt: [0, 0], billKeep: {}, scoreNum: -1, money: 0 }))
    const owed = [7, 5, 6], count = owed.map((m, i) => ceil(m * (1 - ease(n * 1.2 - i * 0.1))))
    count.forEach((m, i) => m !== q.last?.[i] && ((o.bump[i] = 1), n && q.loud && q.kit.sound.one('coin', 1, 0.3, 1 + 0.06 * (owed[i] - m))))
    q.last = count
    for (const i of kinds) o.bump[i] = max(0, o.bump[i] - q.dt * 3)
    o.paid = n === 1 ? max(0, q.a - 0.95) : 0
    o.money = n === 1 ? 480 : 0
    o.game = { goals: count.map((left, kind) => ({ kind, left })), over: 0, paid: () => n === 1 }
    q.one(1.37, 'bust-land', 0.9, 1.25)
    q.one(1.37, 'win', 0.5)
    c.save()
    c.translate(0, -1.08)
    c.scale(0.01, 0.01)
    o.bill(c, { x: -48 * u, y: -59 * u, w: 96 * u, h: 118 * u, left: 0, cell: 50 }, u)
    c.restore()
  },
  watch(c, q) {
    const u = 1.75, on = q.n && q.a < 2.2, dial = on ? 0.35 * (1 - q.k(0, 1.6)) : 1 - ((q.t * 0.05) % 0.6)
    const o = (q.watch ??= Object.assign(Object.create(Landlord.prototype), { clock: [0, 0], swing: 0, speed: 0, dial: 1, chainKeep: {}, bezelKeep: {}, ticksKeep: {} }))
    if (on) for (let i = 0; i < 7; i++) q.at(i * 0.23, () => (o.speed += i % 2 ? 3 : -3)), q.one(i * 0.23, 'tick', 0.4 + 0.08 * i, i % 2 ? 1 : 0.84)
    q.one(1.65, 'landlord-feast', 0.5)
    o.speed += (-o.swing * 60 - o.speed * 2.2) * q.dt
    o.swing += o.speed * q.dt
    if (abs(o.swing) < 0.02 && abs(o.speed) < 0.1) o.speed = 1.2
    Object.assign(o, { dial, beat: on ? 1 - ((q.a / 0.23) % 1) : 0, game: { nap: 0, time: on ? 5 : 40 } })
    c.save()
    c.scale(0.01, 0.01)
    o.watch(c, { x: 0, w: 44 * u, y: -TALL * 100 + 30 }, u)
    c.restore()
    if (on && q.a > 1.6) (c.globalAlpha = 0.45 * sin(PI * q.k(1.6, 2.2))), (c.fillStyle = '#5c1030'), c.fillRect(-q.W, -TALL, q.W * 2, TALL + FLOOR), (c.globalAlpha = 1)
  },
  hand(c, q) {
    const saved = q.n % 2 === 0, k = q.k(0, 0.5), { a } = q
    if (!q.n || a > 2.5) {
      q.body(c, 'prey', q.n % FIRST, -0.05, a < 3 ? drop(q, 2.45) : 0, { size: 0.9 })
      return arm(c, q, 0.45, -1.95 + 0.12 * sin(q.t * 1.3))
    }
    const kind = (q.n + FIRST - 1) % FIRST, grab = q.k(0.5, 0.75), gone = saved ? 0 : ease(q.k(0.8, 1.35)), shy = saved ? ease(q.k(0.95, 1.4)) : 0
    const y = mix(-1.95, -1.05, ease(k)) - 2.6 * gone - 1.2 * shy
    q.say(0.3, kind, 'fear')
    q.one(0.1, 'landlord-chuckle', 0.7)
    if (saved) {
      q.pop(0.8, (kind + 2) % FIRST, 0.75, -0.4), q.one(0.85, 'landlord-ouch', 0.9), q.one(1, 'cheer', 0.7)
      if (a < 0.8) for (const i of [0, 1, 2]) q.body(c, 'line' + i, (kind + 2) % FIRST, 0.85, -0.42 * i, { size: 0.42 * (1 + 0.2 * q.k(0.5, 0.8)), mood: 'burst', shade: !i })
      q.flash(c, 0.8, -0.5, 0.6, 0.8)
    } else q.one(1.4, 'landlord-chew', 0.9)
    q.body(c, 'prey', kind, -0.05 + 0.03 * sin(a * 50) * grab * (1 - shy), -2.6 * gone, { size: 0.9, mood: saved && a > 0.9 ? 'starry' : 'scream', sy: 1 + 0.12 * grab * (1 - shy) })
    arm(c, q, 0, y, { close: grab * (1 - shy), sore: saved && a > 0.85 ? 1 : 0 })
  },
  bust(c, q) {
    const { a } = q, down = q.n && a < 1.7 ? 0 : a < 2.4 ? drop(q, 1.7) : 0, img = q.kit.pic('bust' + (q.n % 3)), b = { cx: 0, cy: down - 0.68, turn: 0, size: 1.32, build: 1, seed: (q.n % 3) / 3 + 0.1 }
    if (q.n && a < 0.75) {
      // Somebody with a power walks into him.
      const e = q.k(0, 0.35)
      q.body(c, 'g', any(q), mix(-q.W - 0.6, -0.75, e * e), 0, { size: 0.8, mood: 'whee', turn: 0.3 * e })
      b.seed = ((q.n + 2) % 3) / 3 + 0.1
      const old = q.kit.pic('bust' + ((q.n + 2) % 3))
      old && drawBust(c, b, old, [cos(q.t * 38) * e, sin(q.t * 31) * e], q.k(0.32, 0.7))
    } else {
      if (q.n && a < 2) q.body(c, 'g', any(q), mix(-0.75, -q.W - 0.8, ease(q.k(0.9, 1.6))), 0, { size: 0.8, mood: 'smug' })
      if (img && (!q.n || a > 1.7)) q.shadow(c, 0, 0.6, 1 + down), drawBust(c, b, img, q.look)
    }
    q.one(0.33, 'bust-tap', 0.9)
    q.one(0.75, 'bust-crumble', 0.9)
    q.at(0.75, () => q.throw(16, 0, -0.7, { color: '#d9d6e4', shard: true, r: 0.14 }))
    q.one(2, 'bust-land', 0.8)
  },
  three(c, q) {
    const { a } = q, k = q.n % FIRST, o = (q.n + 3) % FIRST, s = 0.72, X = [-0.76, 0, 0.76], on = q.n && a < 2.3
    const kind = on ? (k + FIRST - 1) % FIRST : k, other = on ? (o + FIRST - 1) % FIRST : o
    q.play_(0, 'squeeze'), q.play_(0.4, 'melt', { n: 3 }), q.pop(1.15, kind, 0, -0.4), q.play_(1.15, 'big')
    if (on && a > 1.15) {
      q.flash(c, 0, -0.4, 1, 1.15)
      q.body(c, 'odd', other, X[2], -0.78 * (1 - q.k(1.3, 1.5) ** 2), { size: s, mood: 'shock' })
      const now = [k, k, o]
      X.slice(0, 2).forEach((x, i) => a > 1.5 + i * 0.1 && q.body(c, 'n' + i, now[i], x, drop(q, 1.5 + i * 0.1), { size: s }))
      if (a > 1.7) q.body(c, 'n3', k, X[2], min(-0.74, drop(q, 1.7)), { size: s, shade: false })
      return
    }
    const w = on ? ease(q.k(0, 0.35)) : 0, m = on ? q.k(0.45, 1.15) : 0, lean = on ? 0 : 0.05 * max(0, sin(q.t * 3))
    q.body(c, 'odd', other, X[2] + 0.35 * sin(PI * w), -0.74 * w, { size: s, shade: !w, mood: w ? 'uhoh' : undefined })
    ;[0, 1, 2].forEach((i) => q.body(c, 'n' + i, kind, X[i] * (1 - 0.45 * m) - (i === 2 ? 0.35 * sin(PI * w) : 0), (i === 2 ? -0.74 * (1 - w) + lean : 0), { size: s * (1 + 0.25 * m), mood: m > 0.6 ? 'burst' : m ? 'bliss' : undefined, shade: i < 2 || w > 0.5 }))
  },
  four(c, q) {
    const { a } = q, on = q.n && a < 2.6, k = (q.n + 1) % FIRST, X = [-0.84, -0.28, 0.28, 0.84], m = on ? q.k(0, 0.6) : 0
    q.play_(0, 'melt', { n: 4 }), q.pop(0.6, k, 0, -0.4, 4), q.one(0.65, 'guest-poof', 0.7), q.one(0.8, 'cheer', 0.5)
    if (m < 1) return X.forEach((x, i) => q.body(c, 'n' + i, on ? k : (q.n + 2) % FIRST, x * (1 - 0.4 * m), on || !q.n ? 0 : drop(q, 2.6 + i * 0.07), { size: 0.56 * (1 + 0.3 * m), mood: m > 0.6 ? 'burst' : m ? 'bliss' : undefined }))
    q.flash(c, 0, -0.5, 1.1, 0.6)
    const s = 1.25 * back(q.k(0.62, 0.9))
    q.body(c, 'g', any(q), 0, -q.hop(0.9, 1.3, 0.4) - 3 * ease(q.k(2.2, 2.6)), { size: s, mood: 'whee' })
  },
  chain(c, q) {
    const { a } = q, on = q.n && a < 2.8, at = (i) => 0.15 + i * 0.32
    for (let i = 0; i < 5; i++) {
      const x = -0.86 + i * 0.43, y = -0.36 * i, k = (i + q.n) % FIRST, old = (k + FIRST - 1) % FIRST, m = on ? q.k(at(i) - 0.15, at(i)) : 0
      q.pop(at(i), old, x, y - 0.25, 3, i + 1)
      q.at(at(i), () => q.throw(1, x, y - 0.6, { text: '$' + 6 * (i + 1), vx: [0, 0], vy: [-1.4, -1.4], float: true, r: 0.075, long: 0.7, color: '#9ff0b8' }))
      if (m < 1) q.body(c, 's' + i, on ? old : k, x, y, { size: 0.44 * (1 + 0.3 * m), mood: m ? 'burst' : undefined, shade: !i })
      else if (a > 2.1 + i * 0.08) q.body(c, 's' + i, k, x, min(y, y + drop(q, 2.1 + i * 0.08)), { size: 0.44, shade: !i })
      q.flash(c, x, y - 0.25, 0.42, at(i))
    }
    q.one(at(4) + 0.1, 'guest-poof', 0.7)
  },
  paid(c, q) {
    const { a } = q, on = q.n && a < 2.4, l = any(q), r = any(q, 7), won = q.n % 2
    q.one(0, 'hall-bell', 0.7), q.one(0.6, 'cheer', 0.8)
    ;[l, r].forEach((k, i) => {
      const mine = i === won, y = on && mine ? -q.hop(0.5, 1, 0.6) - q.hop(1, 1.4, 0.3) : 0
      q.body(c, 'g' + i, k, (i ? 0.56 : -0.56) * (1 - (on && mine ? 0.5 * ease(q.k(0.5, 1)) : 0)), y, { size: 0.92 * (on ? mix(1, mine ? 1.2 : 0.8, ease(q.k(0.5, 0.9))) : 1), mood: on && a > 0.4 ? (mine ? 'whee' : 'cry') : on ? 'starry' : undefined })
    })
  },
  pair(c, q) {
    const { a } = q, on = q.n && a < 2, e = on ? ease(q.k(0, 0.6)) : 0, l = any(q), r = any(q, 4)
    q.play_(0, 'squeeze'), q.one(0.7, 'guest-bruno-land', 0.8), q.at(0.7, () => q.throw(14, 0, -0.7))
    const shake = on ? 0.06 * sin(a * 70) * (1 - q.k(0.7, 1.4)) * (a > 0.7) : 0
    ;[l, r].forEach((k, i) => q.body(c, 'g' + i, k, (i ? 0.56 : -0.56) * cos(PI * e) + shake, -(i ? 0.5 : 0.12) * sin(PI * e), { size: 0.92 * (1 + 0.35 * (on ? sin(PI * q.k(0.6, 1.6)) : 0)), mood: on ? (a > 0.6 ? 'laugh' : 'whee') : undefined }))
    q.flash(c, 0, -0.75, 1.2, 0.68)
    if (on && a > 0.7) lettering(c, '×2', 0, -1.7, 0.7 * back(q.k(0.7, 0.95)) * (1 - q.k(1.8, 2)), { fill: gold })
  },

  // ---- guests
  bruno(c, q) {
    const { a } = q, on = q.n && a < 2, up = on ? 2.9 * sin((PI / 2) * q.k(0.3, 0.7)) * (1 - q.k(0.95, 1.08) ** 2) : 0, land = on ? 1 - q.k(1.08, 1.5) : 0, shock = a > 1.08 && land
    q.one(0.25, 'guest-bruno-jump', 0.9), q.one(1.05, 'guest-bruno-land', 1), q.at(1.08, () => q.throw(12, 0, -0.1, { color: '#b9a6c9', shard: true }))
    ;[-0.88, 0.88].forEach((x, i) => q.body(c, 'c' + i, (i * 2 + q.n) % FIRST, x, on ? -q.hop(1.08, 1.6, 0.9) : 0, { size: 0.5, mood: on ? 'scream' : undefined, turn: on ? (i ? 1 : -1) * 6 * ease(q.k(1.08, 1.6)) : 0 }))
    const crouch = on ? sin(PI * q.k(0, 0.3)) : 0
    q.body(c, 'g', id('bruno'), 0, -up, { size: 1.25, sy: 1 - 0.25 * crouch - 0.35 * (shock || 0), sx: 1 + 0.15 * crouch + 0.25 * (shock || 0), mood: on ? (a < 0.3 ? 'fume' : up > 0.2 ? 'whee' : 'smug') : undefined })
  },
  baloney(c, q) {
    const { a } = q, on = q.n && a < 2.9
    q.one(0, 'guest-baloney-puff', 0.9), q.one(0.45, 'guest-baloney-fly', 1), q.one(2.4, 'drip', 0.7)
    if (!on) return void q.body(c, 'g', id('baloney'), 0, 0, { size: 1.2 })
    if (a < 0.45) return void q.body(c, 'g', id('baloney'), 0, 0, { size: 1.2 + 0.5 * ease(a / 0.45), mood: 'swell' })
    const k = q.k(0.45, 2.4), w = k * 13, r = 1 - k * k, x = 0.85 * q.W * sin(w) * r, y = -0.75 - 0.65 * sin(w * 1.6) * r
    if (k < 1 && Math.random() < 0.5) q.throw(1, x, y, { vx: [-0.5, 0.5], vy: [0, 0], float: true, color: white, r: 0.1, long: 0.4 })
    q.body(c, 'g', id('baloney'), k < 1 ? x : 0, k < 1 ? y + 0.4 : mix(-0.35, 0, q.k(2.4, 2.5)), { size: k < 1 ? 1.5 - 0.85 * k : mix(0.65, 1.2, ease(q.k(2.6, 2.9))), turn: k < 1 ? w * 1.4 : 0, mood: k < 1 ? 'whee' : 'ko', shade: k >= 1 })
  },
  donna(c, q) {
    const { a } = q, on = q.n && a < 2.8, sing = on && a > 0.7 && a < 2.4
    q.one(0, 'guest-donna-inhale', 0.9), q.one(0.7, 'guest-donna-sing', 0.9), q.one(1.7, 'guest-donna-glass', 0.6), q.at(1.7, () => q.throw(12, rand(-0.7, 0.7), -1.2, { color: '#d8f4ff', shard: true }))
    if (sing && Math.random() < q.dt * 13) q.throw(1, 0.15, -0.8, { text: pick(['♪', '♫']), vx: [-1.8, 1.8], vy: [-2.2, -0.8], float: true, r: 0.11, long: 0.9, color: pick(['#ffe45c', '#ff8fe0', '#8fe8ff']) })
    crowd(c, q, (i, x) => ({ mood: sing ? 'scream' : undefined, turn: sing ? 0.1 * sin(a * 60 + i) : 0 }), [-0.95, 0.95])
    q.body(c, 'g', id('donna'), sing ? 0.02 * sin(a * 90) : 0, 0, { size: 1.15 + (on ? 0.32 * ease(q.k(0, 0.7)) * (1 - ease(q.k(2.4, 2.7))) : 0), mood: on ? (a < 0.7 ? 'yawn' : sing ? 'sing' : 'bliss') : undefined })
  },
  babushka(c, q) {
    const { a } = q, X = [0, -0.72, 0.68, -0.18], S = [1.2, 0.82, 0.6, 0.4]
    for (let n = 3; n >= 0; n--) {
      const from = 0.2 + n * 0.42, on = q.n && a < 3
      if (n && (!on || a < from - 0.42 + 0.3)) continue
      const e = n ? ease(q.k(from - 0.12, from + 0.25)) : 1, shut = on ? ease(q.k(2.5, 2.8)) : 1, s = n ? S[n] * (on ? 1 - shut : 0) : S[0]
      q.one(from, 'guest-babushka-open', 0.9, 1 + 0.12 * n), n && q.one(from - 0.1, 'guest-babushka-hop', 0.8, 1 + 0.12 * n)
      q.at(from, () => q.throw(4, X[n], -S[n] * 0.7))
      q.body(c, 'g' + n, id('babushka'), mix(X[n - 1] ?? 0, X[n], e), n ? -0.8 * sin(PI * e) : 0, { size: s, mood: on ? (a < from ? 'wink' : 'whee') : undefined })
    }
  },
  achoo(c, q) {
    const { a } = q, on = q.n && a < 2.6, kind = q.n % FIRST, hit = on && a > 1.1
    q.one(0, 'guest-achoo-ah1', 0.9), q.one(0.42, 'guest-achoo-ah2', 0.9), q.one(1.08, 'guest-achoo-choo', 1), q.at(1.1, () => q.throw(16, 0, -0.7, { color: colors[kind], vy: [-4, 1] }))
    ;[-0.9, 0.9].forEach((x, i) => q.body(c, 'c' + i, hit || !on ? kind : (kind + 2 + i) % FIRST, x + (hit ? Math.sign(x) * 0.12 * (1 - q.k(1.1, 1.5)) : 0), 0, { size: 0.58, mood: hit ? 'yuck' : on ? 'worry' : undefined }))
    const swell = on ? (a < 0.42 ? 0.15 * sin((PI * a) / 0.42) : a < 1.1 ? 0.35 * ease(q.k(0.42, 1.1)) : -0.12 * (1 - q.k(1.1, 1.4))) : 0
    q.body(c, 'g', id('achoo'), 0, -max(0, swell) * 0.4, { size: 1.1 * (1 + swell), mood: on ? (a < 0.42 ? 'sniff' : a < 1.1 ? 'yawn' : a < 1.6 ? 'sneeze' : 'phew') : undefined })
  },
  octavia(c, q) {
    const { a } = q, on = q.n && a < 2.5, k = on ? ease(q.k(0, 0.4)) * (1 - ease(q.k(2, 2.4))) : 0, X = [-0.98, -0.62, 0.62, 0.98], Y = [0, -0.95, -0.95, 0]
    q.one(0, 'guest-octavia-reach', 0.8), q.one(0.4, 'guest-octavia-tickle', 0.9), q.one(2, 'snap', 0.7)
    X.forEach((x, i) => q.body(c, 'c' + i, (i + q.n) % FIRST, x + 0.04 * k * sin(q.t * 47 + i), Y[i] + (Y[i] ? 0.06 * sin(q.t * 2 + i) : 0), { size: 0.46, mood: k > 0.5 ? (i % 2 ? 'laugh' : 'giggle') : undefined, turn: 0.15 * k * sin(q.t * 39 + i), shade: !Y[i] }))
    const g = { kind: id('octavia'), cx: 0, cy: -0.5 }
    if (k > 0.02) show('octavia', c, { b: g, t: q.t, phase: k > 0.9 ? 'tickle' : 'reach', arms: X.map((x, i) => ({ i, k, o: { cx: x, cy: Y[i] - 0.2 } })) })
    q.body(c, 'g', g.kind, 0, 0, { size: 1.05, mood: on ? 'grin' : undefined })
  },
  watt(c, q) {
    const { a } = q, on = q.n && a < 2.2, zap = on && a > 0.4 && a < 1.5, at = [{ cx: 0, cy: -0.75 }, { cx: -0.88, cy: -0.3 }, { cx: 0.88, cy: -0.35 }]
    q.one(0, 'guest-watt-hum', 0.9)
    for (const t of [0.4, 0.62, 0.8, 1.05, 1.3]) q.one(t, 'guest-watt-bolt', 0.5, 0.9 + t * 0.2)
    crowd(c, q, (i) => ({ mood: zap ? 'shock' : on && a > 1.5 ? 'ko' : undefined, turn: zap ? 0.12 * sin(a * 90 + i) : 0 }), [-0.88, 0.88])
    q.body(c, 'g', id('watt'), 0, 0, { size: 1.15 * (1 + (zap ? 0.04 * sin(a * 90) : 0)), mood: on ? (zap ? 'laugh' : a < 0.4 ? 'starry' : 'ko') : undefined })
    if (zap) show('watt', c, { t: a, path: [at[0], at[1], at[0], at[2]] })
  },
  gulp(c, q) {
    const { a } = q, on = q.n && a < 2.9, gape = on ? ease(q.k(0, 0.25)) * (1 - ease(q.k(1.2, 1.35))) : 0, fat = on ? (q.k(0.55, 0.65) + q.k(0.95, 1.05)) * 0.17 * (1 - ease(q.k(1.85, 2.1))) : 0
    q.one(0.1, 'guest-gulp-suck', 0.9), q.one(0.6, 'thing-gulp', 0.9), q.one(1, 'thing-gulp', 0.9, 1.25), q.one(1.85, 'thing-burp', 1)
    q.at(1.85, () => q.throw(8, 0.1, -1, { color: '#b9dc4a', vx: [-2, 2] }))
    const size = 1.15 * (1 + fat), g = { cx: 0, cy: -0.5 * size, frame: [size, 0, 0, size] }
    q.body(c, 'g', id('gulp'), 0, 0, { size, mood: on ? (gape ? 'shock' : a < 1.85 ? 'bliss' : a < 2.2 ? 'oof' : 'lick') : undefined })
    if (gape > 0.02) show('gulp', c, { b: g, gape, t: q.t, phase: 'open' })
    ;[-0.88, 0.88].forEach((x, i) => {
      const e = on ? q.k(0.3 + i * 0.4, 0.6 + i * 0.4) ** 2 : 0
      if (on && e === 1) return
      q.body(c, 'c' + i, (i * 2 + q.n) % FIRST, x * (1 - e), -0.75 * e, { size: 0.55 * (1 - 0.65 * e), turn: e * 4, mood: on ? 'scream' : undefined, shade: !e })
    })
  },
  leon(c, q) {
    const { a } = q, on = q.n && a < 2.4, n = floor(a / 0.6), k = (a / 0.6) % 1, X = [0.98, -0.98, 0.9], Y = [0, -0.2, -1.05], kind = q.n % FIRST
    const b = { cx: -0.05, cy: -0.42 }
    X.forEach((x, i) => {
      const got = on && a > i * 0.6 + 0.2, e = got ? ease((a - i * 0.6 - 0.2) / 0.22) : 0
      q.one(i * 0.6, 'guest-leon-lick', 0.9, 0.9 + 0.15 * i)
      q.body(c, 'c' + i, kind, mix(x, (i - 1) * 0.3, e), mix(Y[i], -0.1, e) , { size: 0.44, mood: got ? 'dizzy' : undefined, shade: !Y[i] || e > 0.5 })
    })
    q.pop(1.95, kind, 0, -0.4, 4)
    q.body(c, 'g', id('leon'), 0, 0, { size: 1.08, mood: on ? 'starry' : undefined })
    if (on && n < 3) show('leon', c, { b, t: q.t, lick: { o: { cx: X[n], cy: Y[n] - 0.25 }, k: k < 0.33 ? ease(k * 3) : 1 - ease((k - 0.33) * 2.6) } })
    q.flash(c, 0, -0.5, 1, 1.95)
  },
  pym(c, q) {
    const { a } = q, on = q.n && a < 2.3, rise = on ? ease(q.k(0, 0.7)) * (1 - ease(q.k(1.2, 1.9))) : 0, boo = on && a > 0.75
    q.one(0, 'guest-pym-rise', 0.9), q.one(0.75, 'guest-pym-boo', 1)
    if (on) (c.globalAlpha = 0.4 * (a > 0.75) * (1 - q.k(0.75, 1.4))), (c.fillStyle = '#d3dcff'), c.fillRect(-q.W, -TALL, q.W * 2, TALL + FLOOR), (c.globalAlpha = 1)
    ;[-0.88, 0.88].forEach((x, i) => q.body(c, 'c' + i, (i * 2 + 1) % FIRST, x * cos(PI * (boo ? ease(q.k(0.8, 1.6)) : 0)), boo ? -q.hop(0.8, 1.6, 1 + 0.4 * i) : 0, { size: 0.55, mood: boo ? 'scream' : undefined, shade: !boo }))
    q.body(c, 'g', id('pym'), 0.06 * sin(a * 20) * rise, -0.12 - 0.15 * rise, { size: 1.05 * (1 + 0.5 * rise), mood: on ? (a < 0.75 ? 'smug' : a < 1.3 ? 'scream' : 'laugh') : undefined })
  },
  disco(c, q) {
    const { a } = q, on = q.n && a < 3.4, beat = 60 / 138, w = (a / beat) * PI, kind = q.n % FIRST
    q.one(0, 'guest-disco-start', 0.7), q.at(0.3, () => q.loud && kinds.forEach((k) => q.kit.sound.band.hire(k, 7)))
    if (on) for (let i = 0; i < 5; i++) {
      const x = 0.9 * q.W * sin(q.t * 1.1 + i * 1.3)
      c.globalAlpha = 0.3
      c.fillStyle = ['#ff6ad5', '#5cf0ff', '#fff27a'][i % 3]
      c.beginPath(), c.moveTo(0, -1.9), c.lineTo(x - 0.22, FLOOR), c.lineTo(x + 0.22, FLOOR), c.closePath(), c.fill()
      c.globalAlpha = 1
    }
    ;[-0.92, 0.92].forEach((x, i) => q.body(c, 'c' + i, on ? kind : (kind + i) % FIRST, x + (on ? 0.1 * sin(w) * (i ? 1 : -1) : 0), on ? -0.24 * abs(sin(w)) : 0, { size: 0.56, mood: on ? 'whee' : undefined }))
    q.body(c, 'g', id('disco'), 0, on ? -0.14 * abs(sin(w)) : 0, { size: 1.15, turn: on ? 0.16 * sin(w) : 0, mood: on ? 'hum' : undefined })
    if (on && Math.random() < q.dt * 6) q.throw(1, rand(-1, 1), rand(-2, -0.6), { text: '♪', vx: [0, 0], vy: [0, 0], float: true, r: 0.08, long: 0.5, color: '#fff27a' })
  },
  lou(c, q) {
    const { a } = q, on = q.n && a < 2.7, hit = on ? [0.1, 0.4, 0.7].reduce((m, t) => m + sin(PI * q.k(t, t + 0.25)), 0) : 0, pop = on && a > 1.35, up = pop ? 1.5 * sin(PI * q.k(1.35, 2.2)) : 0
    for (const t of [0.2, 0.5, 0.8]) q.one(t, 'guest-lou-plunge', 0.8)
    q.one(0.95, 'guest-lou-strain', 0.8), q.one(1.35, 'guest-lou-pop', 1), q.one(2.2, 'guest-lou-plug', 0.8)
    q.at(1.35, () => q.throw(26, 0, -0.2, { color: '#7fdcff', r: 0.11, vy: [-8, -3] }))
    if (pop) oval(c, 0, 0.05, 0.42, 0.09), (c.fillStyle = ink), c.fill()
    ;[-0.92, 0.92].forEach((x, i) => q.body(c, 'c' + i, (i * 3 + q.n) % FIRST, x * (1 - (pop ? 0.2 * sin(a * 9) : 0)), pop ? -0.3 * abs(sin(a * 8 + i)) * (1 - q.k(2, 2.5)) : -0.08 * hit, { size: 0.52, mood: on ? (pop ? 'dizzy' : 'uhoh') : undefined }))
    q.body(c, 'g', id('lou'), on && a > 0.95 && !pop ? 0.03 * sin(a * 80) : 0, -up - 0.25 * hit, { size: 1.05, turn: pop ? TAU * ease(q.k(1.35, 2.2)) : 0, sy: 1 - 0.12 * hit, mood: on ? (pop ? 'whee' : a > 0.95 ? 'burst' : 'angry') : undefined })
  },
  gramps(c, q) {
    const { a } = q, on = q.n && a < 2.6, k = on ? back(q.k(0, 0.3)) * (1 - ease(q.k(2.1, 2.5))) : 0
    q.one(0, 'guest-gramps-wind', 0.9), q.one(1.5, 'guest-gramps-cuckoo', 0.9)
    if (k > 0.02) {
      oval(c, 0, -1.05, 1.02 * k, 1.02 * k)
      c.fillStyle = paper, c.fill()
      c.lineWidth = 0.12, (c.strokeStyle = ink), c.stroke()
      c.lineWidth = 0.06, (c.strokeStyle = gold), c.stroke()
      c.strokeStyle = ink
      c.lineWidth = 0.05
      c.beginPath()
      for (let i = 0; i < 12; i++) c.moveTo(0.78 * k * cos((i * TAU) / 12), -1.05 + 0.78 * k * sin((i * TAU) / 12)), c.lineTo(0.9 * k * cos((i * TAU) / 12), -1.05 + 0.9 * k * sin((i * TAU) / 12))
      c.stroke()
      const h = -9 * ease(q.k(0.1, 1.5))
      for (const [l, w] of [[0.8, h * 2], [0.55, h * 0.4 - 1]]) c.beginPath(), c.moveTo(0, -1.05), c.lineTo(l * k * cos(w), -1.05 + l * k * sin(w)), (c.lineWidth = 0.1), (c.strokeStyle = '#ff4b6e'), c.stroke()
    }
    q.body(c, 'g', id('gramps'), 0, on ? -q.hop(1.5, 1.9, 0.25) : 0, { size: 1.05, mood: on ? (a < 1.5 ? 'think' : 'laugh') : undefined })
    if (on && a > 1.5) lettering(c, '+10', 0.72, -1.75 - 0.3 * q.k(1.5, 2.4), 0.5 * back(q.k(1.5, 1.7)) * (1 - q.k(2.3, 2.5)), { fill: '#9ff0b8' })
  },

  // ---- odd leases
  belt(c, q) {
    const n = 5, step = 0.56, go = q.n ? q.n - 1 + ease(q.k(0, 0.5)) : 0
    q.one(0, 'belt', 0.8)
    c.fillStyle = ink
    c.fillRect(-q.W, -0.3, q.W * 2, 0.34)
    c.fillStyle = '#7d7391'
    c.fillRect(-q.W, -0.25, q.W * 2, 0.24)
    c.strokeStyle = gold
    c.lineWidth = 0.05
    c.beginPath()
    for (let i = -6; i <= 6; i++) {
      const x = i * 0.35 + ((go * step) % 0.35)
      c.moveTo(x - 0.05, -0.2), c.lineTo(x + 0.03, -0.13), c.lineTo(x - 0.05, -0.06)
    }
    c.stroke()
    for (let i = 0; i < n; i++) {
      const at = ((i + go) % n) - (n - 1) / 2
      q.body(c, 's' + i, i, at * step, -0.28, { size: 0.55, shade: false, mood: q.n && q.a < 0.5 ? 'whee' : undefined, turn: q.n && q.a < 0.5 ? -0.12 : 0 })
    }
  },
  reunion(c, q) {
    const kin = q.n % FIRST
    q.one(0, 'cheer', 0.8), q.say(0.2, kin, 'joy')
    c.save()
    c.translate(-q.W, -TALL + 0.42)
    c.scale((q.W * 2) / 7, (q.W * 2) / 7)
    Finds.prototype.bunting.call({ game: { odd: { kin } }, show: { t: q.t } }, c)
    c.restore()
    ;[[-0.5, -0.5, 0.55], [0.5, -0.5, 0.55], [-0.82, 0, 0.62], [0.82, 0, 0.62], [0, 0, 0.8]].forEach(([x, y, size], i) => q.body(c, 's' + i, kin, x, y - (q.n ? q.hop(i * 0.09, 0.4 + i * 0.09, 0.4) : 0), { size, shade: !y, mood: q.n && q.a < 1 ? 'laugh' : undefined }))
  },
  moon(c, q) {
    q.one(0, 'mouth-melt', 0.7, 0.7)
    ;[-0.72, 0, 0.72].forEach((x, i) => {
      const high = q.n && q.a < 3.4 ? 1.5 * sin(PI * q.k(i * 0.15, 2.9 + i * 0.15)) : 0.3 + 0.2 * sin(q.t * 0.9 + i * 2)
      q.body(c, 's' + i, (i * 2 + q.n) % FIRST, x, -high, { size: 0.62, turn: 0.35 * sin(q.t * 0.7 + i * 2) + (q.n && q.a < 3.4 ? TAU * ease(q.k(i * 0.15, 2.9 + i * 0.15)) * (i % 2 ? 1 : -1) : 0), mood: q.n && q.a < 3 ? 'whee' : undefined })
    })
  },

  // ---- trouble
  parcel(c, q) {
    const { a } = q, on = q.n && a < 2.4, what = q.n % 4, img = q.kit.pic('parcel')
    q.one(0.35, 'parcel-open', 0.9), q.at(0.35, () => q.throw(12, 0, -0.6, { color: '#d79a55', shard: true }))
    if (img && (!on || a < 0.35)) q.shadow(c, 0, 0.6), c.save(), c.translate(on ? 0.05 * sin(a * 70) : 0, -0.7), c.scale(1.3, 1.3), drawParcel(c, { seed: 0.3 }, img, q.t), c.restore()
    if (!on || a < 0.35) return
    const s = back(q.k(0.35, 0.6)) * (1 - ease(q.k(2.1, 2.4)))
    if (what === 1) q.one(0.4, 'guest-poof', 0.8), q.body(c, 'g', any(q), 0, -q.hop(0.4, 0.8, 0.5), { size: 1.15 * s, mood: 'whee' })
    if (what === 2) q.one(0.4, 'coin', 0.9), q.at(0.4, () => q.throw(8, 0, -0.8, { coin: true, r: 0.12 })), q.pic(c, 'medal', 0, -0.25, 1.4 * s, { turn: 0.2 * sin(a * 8) })
    if (what === 3) q.play_(0.4, 'big', { n: 6, chain: 4 }), q.at(0.4, () => q.throw(20, 0, -0.8, { color: '#ff7a3d', r: 0.15 })), q.flash(c, 0, -0.9, 1.3, 0.4), q.flash(c, 0.3, -0.6, 0.9, 0.52)
    if (what === 0) q.one(0.4, 'bag-land', 0.9), q.pic(c, 'bag0', 0, 0.03, 1.2 * s)
  },
  phone(c, q) {
    const { a } = q, on = q.n && a < 1.7, calls = ['pizza', 'aunt', 'clock', 'raffle', 'landlord', 'prank'], what = calls[(q.n + 5) % 6], names = { pizza: 'cake', aunt: 'notes', clock: 'watch', raffle: 'medal', landlord: 'landlord', prank: 'bag0' }
    const art = { dial: q.kit.pic('dial'), [names[what]]: q.kit.pic(names[what]) }
    q.one(0, 'phone-pick', 0.8), q.one(0.12, 'phone-talk', 0.9)
    if (!art.dial) return
    c.save()
    // The bubble needs the space above and to the right.
    c.translate(-3 - (on ? 0.4 * ease(a / 0.2) : 0), -3.55)
    if (!on) Finds.prototype.phone.call({ art }, c, { x: 3, y: 3, t: 1 + ((q.t * 0.8) % 2) }, q.t)
    else if (art[names[what]]) Finds.prototype.message.call({ art, talk: { what, x: 3, y: 3, age: a }, pour: Finds.prototype.pour }, c)
    c.restore()
  },
  love(c, q) {
    const { a } = q, on = q.n && a < 2.8, e = on ? ease(q.k(0, 0.6)) : 0, l = q.n % FIRST, r = (q.n + 2) % FIRST, kiss = on && a > 0.6 && a < 1.6, gone = on && a >= 1.6
    q.one(0, 'love-start', 0.8), q.one(0.6, 'love-kiss', 1), q.at(0.65, () => q.throw(12, 0, -0.9, { heart: true, float: true, vy: [-2, -0.5], color: '#ff5d8f', r: 0.12, long: 1.2 }))
    q.pop(1.6, l, -0.4, -0.4), q.pop(1.65, r, 0.4, -0.4)
    q.flash(c, 0, -0.5, 1.2, 1.6)
    if (gone && a < 2.2) return
    const x = mix(0.72, 0.36, e), y = gone ? drop(q, 2.2) : 0
    const A = { cx: -x, cy: y - 0.42 }, B = { cx: x, cy: y - 0.42 }
    q.body(c, 'l', gone ? (l + 1) % FIRST : l, -x, y, { size: 0.82, mood: kiss ? 'kiss' : gone ? undefined : 'love', turn: 0.15 * e })
    q.body(c, 'r', gone ? (r + 1) % FIRST : r, x, y, { size: 0.82, mood: kiss ? 'kiss' : gone ? undefined : 'smitten', turn: -0.15 * e })
    if (!kiss && !gone) Finds.prototype.thread.call({ pour: Finds.prototype.pour }, c, { a: A, b: B }, q.t)
  },
  cat(c, q) {
    const { a } = q, seat = q.n % 2, on = q.n && a < 0.55, e = on ? ease(q.k(0.05, 0.5)) : 1, X = [-0.52, 0.52], x = mix(X[1 - seat], X[seat], e), hiss = a > 1.1 && a < 1.7 && q.n
    q.one(0, 'cat-leap', 0.7), q.one(0.55, 'cat-sit', 0.8), q.one(1.1, 'cat-hiss', 0.7)
    X.forEach((x, i) => {
      const sat = i === seat && e === 1
      q.body(c, 's' + i, (i * 3 + 1) % FIRST, x, 0, { size: 0.82, sy: sat ? 0.9 : 1, sx: sat ? 1.05 : 1, mood: sat ? (hiss ? 'scared' : undefined) : on ? 'shock' : undefined })
    })
    const pose = on ? 2 : hiss ? 1 : 0, img = q.kit.pic('cat' + pose)
    if (!img) return
    const k = 1 / 190, w = img.width * k, h = img.height * k, breath = pose ? 0 : 0.025 * sin(q.t * 2.6), way = seat ? -1 : 1
    c.save()
    c.translate(x + (hiss ? 0.03 * sin(a * 90) : 0), -0.62 - (on ? 0.6 * sin(PI * e) : 0))
    if (on) c.rotate(-way * 0.4 * cos(PI * e))
    c.scale((on ? way : 1) * (1 - breath), 1 + breath)
    c.drawImage(img, -w / 2, -h, w, h)
    c.restore()
  },
  gold(c, q) {
    const { a } = q, on = q.n && a < 1.9, kind = (q.n + 3) % FIRST, m = on ? q.k(0, 0.4) : 0
    q.pop(0.4, (kind + FIRST - 1) % FIRST, 0, -0.6), q.one(0.4, 'foe-loot', 0.9), q.at(0.4, () => (q.throw(14, 0, -0.7, { coin: true, r: 0.13 }), q.throw(1, 0, -1.2, { text: '+$50', vx: [0, 0], vy: [-1, -1], float: true, r: 0.14, long: 1.1, color: '#9ff0b8' })))
    q.flash(c, 0, -0.6, 1.1, 0.4)
    if (on && a > 0.4 && a < 1.3) return
    const y = on && a >= 1.3 ? drop(q, 1.3) : 0, medal = q.kit.pic('medal'), old = on && a < 1.3
    q.body(c, 's', old ? (kind + FIRST - 1) % FIRST : kind, 0, y, { size: 1.2 * (1 + 0.2 * m), mood: m ? 'burst' : undefined })
    if (medal) Finds.prototype.medal.call({ art: { medal } }, c, { size: 1.35, cx: 0, cy: y - 0.6, gold: 8, seed: 0.2 }, q.t)
  },
  rubbish(c, q) {
    const { a } = q, stage = q.n % 3, freed = q.n && !stage && a < 2, kind = floor(q.n / 3) % FIRST, b = { cx: 0, cy: -0.72, rot: stage * 2, seed: 0.4 }, img = q.kit.pic('bag' + stage)
    q.at(0, () => q.throw(8, 0, -0.6, { color: '#a9b82e' }))
    if (stage) q.one(0, 'bag-land', 0.9), q.one(0.1, 'bag-spill', 0.7)
    else q.one(0, 'bag-gone', 0.9), q.say(0.2, kind, 'joy')
    if (freed) return void q.body(c, 's', kind, 0, -q.hop(0, 0.4, 0.5), { size: 1.15, mood: a < 1 ? 'dizzy' : 'starry' })
    if (!img) return
    const grow = back(q.k(0, 0.3))
    q.shadow(c, 0, 0.62)
    c.save()
    c.translate(0, -0.72 + (q.n && a < 0.3 ? 0.02 * sin(a * 90) : 0))
    c.scale(1.4 * (0.85 + 0.15 * grow), 1.4 * (0.85 + 0.15 * grow))
    drawBag(c, b, img, q.t)
    c.restore()
    c.save()
    c.translate(0, 0.1)
    c.scale(1.3, 1.3)
    drawFlies(c, { ...b, cy: -0.6 }, q.t)
    c.restore()
  },

  // ---- the pawnshop
  magpie(c, q) {
    const img = q.kit.pic('shop'), says = ['HANDS OFF', 'NO REFUNDS', 'SO SOON?', 'I BITE']
    q.one(0, 'shop-no', 0.9)
    if (!img) return
    // The corner of the shop where he sits.
    const high = TALL * 1.02, k = high / 390, on = q.n && q.a < 0.9 ? sin(q.a * 26) * (1 - q.a / 0.9) : 0
    c.save()
    c.translate(0, FLOOR)
    const w = (q.W * 2) / k
    c.drawImage(img, 0, 585, min(1024, w), 390, -q.W, -high, min(1024, w) * k, high)
    c.beginPath()
    c.rect(-q.W, -TALL + 0.02, q.W * 2, TALL)
    c.clip()
    if (on) c.translate(-q.W + 1.7, 0), c.rotate(0.03 * on), c.scale(1 + 0.03 * on, 1 - 0.03 * on), c.translate(q.W - 1.7, 0), c.drawImage(img, 40, 625, 425, 290, -q.W + 40 * k, -high + 40 * k, 425 * k, 290 * k)
    c.restore()
    if (q.n && q.a < 1.8) lettering(c, says[(q.n - 1) % 4], q.W * 0.42, -1.62, 0.42 * back(q.k(0, 0.2)) * (1 - q.k(1.6, 1.8)), { turn: -0.08 })
  },
  money(c, q) {
    const on = q.n && q.a < 1.4, high = 0.95 + (on ? 0.12 * sin(q.a * 20) * (1 - q.a / 1.4) : 0)
    q.one(0, 'shop-buy', 0.9)
    for (let i = 0; i < 5; i++) q.at(i * 0.09, () => q.throw(4, rand(-0.4, 0.4), -0.9, { coin: true, r: 0.12, long: rand(0.7, 1.2) })), q.one(i * 0.09, 'coin', 0.4, 1 + 0.12 * i)
    q.shadow(c, 0, 0.8)
    q.pic(c, 'notes', -0.42, 0, high * 0.8, { turn: -0.25 }), q.pic(c, 'notes', 0.42, 0, high * 0.8, { turn: 0.25 }), q.pic(c, 'sack', 0, 0.02, high * 1.3, { sy: 1 + 0.02 * sin(q.t * 2.4) })
  },
  heirs(c, q) {
    const list = ['ware-loo', 'ware-tv', 'ware-cuckoo', 'ware-piano', 'ware-tank', 'ware-bed']
    q.one(0, 'shop-bell', 0.8), q.one(0.25, 'cheer', 0.6)
    q.body(c, 's', q.n % FIRST, 0.55, q.n ? -q.hop(0.3, 0.7, 0.25) : 0, { size: 0.8, mood: q.n && q.a < 2.2 ? 'starry' : undefined })
    for (let i = 0; i < 2; i++) {
      const k = q.n ? q.k(i * 0.25, 0.6 + i * 0.25) : 1, img = list[(q.n * 2 + i) % 6]
      q.pic(c, img, mix(-0.95, i ? 0.25 : -0.32, ease(k)), mix(-0.6, i ? -0.95 : 0, k * k) - 1.1 * sin(PI * k) + (i ? 0.05 * sin(q.t * 2) : 0), (i ? 0.6 : 0.85) * min(1, 0.3 + k), { turn: (1 - k) * 5 })
    }
  },
  bribe(c, q) {
    const { a } = q, on = q.n && a < 2.2, tag = q.kit.pic('tag'), price = 150 * 2 ** (q.n % 5)
    q.one(0, 'shop-buy', 0.8), q.one(0.75, 'landlord-chew', 0.8), q.one(1.1, 'landlord-chuckle', 0.7)
    if (!tag) return
    const h = 1.55, w = (h * tag.width) / tag.height
    c.save()
    c.translate(0, -2.05)
    c.rotate(0.1 * sin(q.t * 2.1) + (on ? 0.4 * sin(a * 12) * (1 - q.k(0, 0.9)) : 0))
    c.drawImage(tag, -w / 2, 0, w, h)
    text(c, '$' + price, 0, h * 0.6, 0.3, { fill: '#137a62' })
    text(c, '-3', -0.17, h * 0.8, 0.3)
    badge(c, q.n % FIRST, 0.2, h * 0.8, 0.34)
    c.restore()
    for (let i = 0; i < 3; i++) on && q.fly(c, 'notes', [-q.W * 0.6, -0.1], [0.1, -2.7], i * 0.13, 0.65 + i * 0.13, 0.42)
  },
  street(c, q) {
    const { a } = q, on = q.n && a < 2, p = q.t * 6, foes = ['raccoon0', 'goose0', 'weasel0', 'mime0']
    q.say(0, q.n % FIRST, 'poke'), q.one(0.15, 'foe-dodge', 0.7)
    const x = -0.6, y = -0.2 - 0.06 * abs(sin(p)) - (on ? q.hop(0, 0.6, 0.8) : 0)
    for (const s of [-1, 1]) {
      const fx = x + 0.17 * cos(p + (s > 0 ? PI : 0)), fy = -0.07 * max(0, -sin(p + (s > 0 ? PI : 0))) + (on ? y + 0.2 : 0)
      c.strokeStyle = ink, (c.lineWidth = 0.08), c.beginPath(), c.moveTo(x + s * 0.12, y - 0.05), c.lineTo(fx, fy - 0.03), c.stroke()
      oval(c, fx + 0.05, fy - 0.03, 0.1, 0.05), (c.fillStyle = ink), c.fill()
    }
    q.pic(c, 'sack', x - 0.36, y - 0.05, 0.75, { turn: -0.5 + 0.06 * sin(p) })
    q.body(c, 'hero', (q.n + q.salt) % FIRST, x, y, { size: 0.85, mood: on ? 'whee' : undefined, turn: on ? -TAU * ease(q.k(0, 0.6)) : 0.06 * sin(p) })
    const img = q.kit.pic(foes[q.n % 4])
    if (img) q.shadow(c, 0.95, 0.5), q.pic(c, foes[q.n % 4], 0.95 + 0.6 * ease(on ? 1 - q.k(0.4, 0.9) : 0), 0.02, img.height / FOE, { sy: 1 + 0.02 * sin(q.t * 3) })
  },
}
kinds.forEach((k) => (acts['family' + k] = (c, q) => {
  const { a } = q, on = q.n && a < 0.7, { band } = q.kit.sound, plays = q.loud && band.playing(k)
  q.at(0.15, () => ((q.who.s.seed = Math.random()), q.throw(8, 0, -0.6, { color: colors[k] })))
  q.say(0, k, 'poke', 0.8), q.at(0.1, () => q.loud && band.hire(k, 8))
  const bop = plays ? max(0, 1 - band.pulse(k) * 5) : 0
  if (plays && Math.random() < q.dt * 4) q.throw(1, rand(-0.5, 0.5), -1.2, { text: pick(['♪', '♫']), vx: [-0.5, 0.5], vy: [-0.8, -0.8], float: true, r: 0.09, long: 1, color: paper })
  q.body(c, 's', k, 0, on ? -q.hop(0, 0.55, 0.55) : 0, { size: 1.25, sy: 1 - 0.1 * bop, sx: 1 + 0.07 * bop, turn: on ? TAU * ease(q.k(0, 0.5)) : 0, mood: on ? 'whee' : undefined })
}))

// Heirlooms at work.
const uses = {
  loo(c, q, on) {
    q.one(0.45, 'guest-lou-plug', 0.9), q.at(0.45, () => q.throw(14, 0.1, -0.7, { color: '#7fdcff' }))
    const e = q.k(0, 0.45)
    if (on && e < 1) q.pic(c, q.n % 2 ? 'bust0' : 'bag1', mix(-0.9, 0.05, e), mix(-0.9, -0.5, e) - 0.9 * sin(PI * e), 0.6 * (1 - 0.5 * e), { turn: 6 * e })
  },
  stove(c, q, on) {
    q.one(0.4, 'landlord-ouch', 0.9), q.at(0.4, () => q.throw(8, 0, -1.3, { float: true, color: white, r: 0.12 }))
    if (on) arm(c, q, 0.05 + (q.a > 0.4 ? 0.06 * sin(q.a * 60) : 0), mix(-2.4, -1.5, ease(q.k(0, 0.4))) - 1.4 * ease(q.k(0.8, 1.3)), { sore: +(q.a > 0.4) })
  },
  tank(c, q, on) {
    q.one(0, 'cat-sit', 0.8)
    q.pic(c, on && q.a < 0.5 ? 'cat1' : 'cat0', 0.72 - (on ? 0.12 * sin(PI * q.k(0, 0.8)) : 0), 0.02, 0.8, { sx: -1 })
    if (Math.random() < q.dt * 2) q.throw(1, -0.35 + rand(-0.2, 0.2), -0.7, { float: true, vx: [0, 0], vy: [-0.4, -0.4], color: '#bff0ff', r: 0.05, long: 0.7 })
  },
  fridge(c, q, on) {
    q.one(0.4, 'landlord-chew', 0.9)
    if (on) arm(c, q, 0.35, mix(-2.4, -1.3, ease(q.k(0, 0.35))) - 1.6 * ease(q.k(0.8, 1.3)), { close: 0.6 })
    if (on && q.a > 0.8) q.pic(c, 'cake', 0.35, -0.25 - 1.6 * ease(q.k(0.8, 1.3)), 0.5)
  },
  fire(c, q, on) {
    const e = q.k(0, 0.5)
    q.one(0.5, 'bag-gone', 0.8), q.at(0.5, () => q.throw(18, 0, -0.5, { color: '#ff9a3d', float: true }))
    if (Math.random() < q.dt * 5) q.throw(1, rand(-0.15, 0.15), -0.5, { color: pick(['#ffc629', '#ff7a3d']), float: true, vx: [-0.3, 0.3], vy: [-0.7, -0.7], r: 0.05 })
    if (on && e < 1) q.pic(c, 'bag0', mix(-1.1, 0, e), mix(-0.2, -0.15, e) - 0.8 * sin(PI * e), 0.7 * (1 - 0.6 * e), { turn: 5 * e })
  },
  bed(c, q) {
    q.one(0, 'landlord-snore', 0.8), q.one(1.7, 'landlord-snore', 0.6)
    if (Math.random() < q.dt * (q.busy && q.n ? 4 : 0.9)) q.throw(1, 0, -1.15, { text: 'Z', float: true, vx: [0.2, 0.6], vy: [-0.6, -0.6], r: rand(0.08, 0.13), long: 1.3, color: white })
  },
  tv(c, q, on) {
    const who = ['raccoon', 'goose', 'weasel', 'mime'][q.n % 4]
    q.one(0, 'foe-' + who, 0.8)
    q.pic(c, who + 0, 0.72, 0.02, 1.05, { sy: 1 + 0.02 * sin(q.t * 3) + (on ? 0.05 * sin(q.a * 20) * (1 - q.a / 1.6) : 0) })
  },
  cuckoo(c, q, on) {
    q.one(0, 'guest-gramps-cuckoo', 0.9)
    if (on) q.pic(c, 'watch', 0.72, -1 - 0.4 * q.k(0, 1.6), 0.5 * back(q.k(0, 0.2))), lettering(c, '+8', 0.72, -0.8 - 0.4 * q.k(0, 1.6), 0.46 * back(q.k(0, 0.2)), { fill: '#9ff0b8' })
  },
  mirror(c, q, on) {
    q.one(0.3, 'guest-poof', 0.8), q.one(0.45, 'cheer', 0.5)
    const g = any(q), e = on ? ease(q.k(0.3, 0.7)) : 0
    q.body(c, 'g', g, -0.72, 0, { size: 0.68, mood: on ? 'starry' : undefined })
    if (on) q.body(c, 'h', g, mix(0, 0.72, e), -q.hop(0.3, 0.7, 0.4), { size: 0.68 * e, sx: -1, mood: 'whee' })
  },
  piano(c, q, on) {
    ;[0, 4, 7, 12].forEach((n, i) => q.one(i * 0.14, 'band-vibes', 0.6, 2 ** ((n - 5) / 12)))
    for (let i = 0; i < 4; i++) q.at(i * 0.14, () => q.throw(1, rand(-0.5, 0.5), -1.2, { text: pick(['♪', '♫']), float: true, vx: [-0.8, 0.8], vy: [-1, -1], r: 0.11, long: 1, color: ['#ffe45c', '#ff8fe0', '#8fe8ff', white][i] }))
    q.one(0.6, 'guest-poof', 0.7)
    if (on && q.a > 0.6) q.body(c, 'g', any(q), 0.75, -q.hop(0.6, 1, 0.4), { size: 0.75 * back(q.k(0.6, 0.85)), mood: 'hum' })
  },
  washer(c, q) {
    q.one(0, 'guest-lou-whirl', 0.4, 1.4)
    for (let i = 0; i < 6; i++) q.at(0.4 + i * 0.1, () => q.throw(2, 0.05, -0.6, { coin: true, r: 0.12 })), q.one(0.4 + i * 0.1, 'coin', 0.45, 1 + 0.1 * i)
    if (Math.random() < q.dt * 2) q.throw(1, rand(-0.3, 0.3), -0.3, { color: white, float: true, vx: [-0.4, 0.4], vy: [-0.5, -0.5], r: 0.07 })
  },
}
const beside = { tank: -0.35, tv: -0.4, mirror: 0, cuckoo: -0.15, piano: -0.15 }, hung = { cuckoo: 0.45, mirror: 0.1 }
// Strangers whose third pose is thanks, not defeat.
const kindly = new Set(['penguin', 'toad'])
const takes = { raccoon: ['-6', '+4'], rats: ['-8', '+6'], goose: ['-5', '+3'], bull: ['-8'], penguin: ['', '+5'], dog: ['-6'], pigeon: ['+3', '-3', 1], gorilla: ['-8', '+8'], weasel: ['+3', '-3', 1], mime: ['-8', '+6'], toad: ['', '+6'], vulture: ['+4', '-6', 1], rhino: ['+4', '', 1] }
const byKind = {
  ware(c, q) {
    const { ware } = q.entry, on = q.n && q.a < 1.6, shake = on ? (1 - q.a / 1.6) * sin(q.a * 30) : 0, x = beside[ware] || 0, y = -(hung[ware] || 0)
    q.one(0, 'shop-bell', 0.35, 1.1)
    if (!y) q.shadow(c, x, 0.62)
    if (ware === 'mirror') uses.mirror(c, q, on)
    q.pic(c, 'ware-' + ware, x, 0.02 + y, 1.5, { turn: 0.05 * shake, sy: 1 + 0.04 * shake, sx: 1 - 0.03 * shake })
    if (ware !== 'mirror') uses[ware](c, q, on)
  },
  foe(c, q) {
    const { id } = q.entry, { a } = q, on = q.n && a < 2.4, nice = kindly.has(id), beaten = nice || q.n % 2 === 0, flock = id === 'pigeon' ? 3 : 1, [bad, good, debt] = takes[id], hero = -q.W + 0.42
    const img = q.kit.pic(id + 0), hit = on && !beaten && a > 0.3
    if (!img) return
    const wide = (flock > 1 ? 1.2 : 1) * (img.width / FOE), home = min(0.42, q.W - wide * 0.4)
    q.one(0, id === 'dog' && !beaten ? 'foe-dogbite' : 'foe-' + id, 0.8)
    if (nice) q.one(0.4, 'foe-loot', 0.8), q.one(0.6, 'cheer', 0.5)
    else if (beaten && id !== 'dog') q.one(0.25, pick(['foe-punch1', 'foe-punch2']), 0.9), q.one(0.45, 'foe-out', 0.8)
    else if (beaten) q.one(0.3, 'landlord-snore', 0.6)
    else q.one(0.3, 'foe-mugged', 0.9)
    const lunge = hit || !on || beaten ? 0 : ease(a / 0.3), away = hit ? ease(q.k(0.5, 0.9)) : 0
    q.body(c, 'hero', (q.n * 2 + q.salt) % FIRST, hero + (on && beaten && !nice && id !== 'dog' ? 0.5 * sin(PI * q.k(0.05, 0.5)) : 0), hit ? -q.hop(0.3, 0.9, 0.7) : 0, { size: 0.62, turn: hit ? -TAU * ease(q.k(0.3, 0.9)) : 0, mood: on ? (beaten ? (a > 0.3 ? 'laugh' : 'angry') : hit ? 'cry' : 'scared') : undefined })
    for (let i = flock - 1; i >= 0; i--) {
      const pose = !on ? 0 : beaten ? (a > 0.25 ? 2 : 0) : 1, p = q.kit.pic(id + pose), down = on && beaten && !nice && id !== 'dog'
      if (!p) continue
      const x = home + (i - (flock - 1) / 2) * 0.42 - 0.75 * lunge - (hit ? 0.75 * (1 - away) : 0) + (down ? 0.12 * back(q.k(0.25, 0.5)) : 0), y = down ? -q.hop(0.25, 0.6, 0.45) : on && nice ? -0.12 * abs(sin(a * 9)) : 0
      q.shadow(c, x, (0.4 * p.width) / FOE, 1 + y)
      q.pic(c, id + pose, x, 0.03 + y, p.height / FOE, { sy: 1 + 0.018 * sin(q.t * 3 + i), turn: down ? 0.3 * (1 - q.k(0.25, 0.7)) * sin(a * 18) : on && !beaten ? -0.06 : 0 })
    }
    if (on && beaten && !nice && id !== 'dog') q.flash(c, home - 0.2, -0.75, 0.6, 0.25)
    if (on) {
      const label = beaten ? good : bad, name = debt ? 'notes' : 'watch', from = beaten ? [home, -0.8] : [hero, -0.7]
      if (label) q.fly(c, name, from, [beaten ? hero : home, -2.4], 0.45, 1.6, 0.42, label, beaten)
      if (id === 'dog' && beaten && Math.random() < q.dt * 5) q.throw(1, home, -0.8, { text: 'Z', float: true, vx: [0.3, 0.3], vy: [-0.6, -0.6], r: 0.1, long: 1, color: white })
      if (beaten && !good && id !== 'dog') q.at(0.5, () => q.throw(16, 0, -2, { color: '#d79a55', shard: true, r: 0.12 })), q.one(0.5, 'guest-bruno-floor', 0.9)
    }
  },
}
// Whether somebody has thought of something for each entry.
export const known = (e) => !!acts[e.id] || (e.kind === 'ware' ? !!uses[e.ware] : e.kind === 'foe' && !!takes[e.id])
