// The guests' stagecraft: faces, sounds, light and everything they draw while at work. The rules live in powers.mjs.
import { FIRST, kinds } from './families.mjs'
import { BAG, BUST, guests, isGuest } from './guests.mjs'
import { TAU, clamp, colors, deep, ink, lettering, mix, oval, paper, pink, star, white } from './draw.mjs'
import { glows } from './light.mjs'
import { gloves } from './limbs.mjs'
import { cap, curve } from './wardrobe.mjs'
import { funnel } from './powers.mjs'
const { sin, cos, abs, PI, hypot } = Math, rand = (a, b) => a + Math.random() * (b - a)
const FINE = 48 // points across a surface
const ARMS = 4 // of the whirlpool
const FLAT = 0.24 // how flat a circle lies on the water
const top = new Float64Array(FINE * 2 + 2), low = new Float64Array(FINE * 2 + 2)
const back = (t) => (t >= 1 ? 1 : 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2)
const noTint = [], tintOut = ['', 0]
const donnaDx = [1, 0, -1, 0], donnaDy = [0, 1, 0, -1], donnaC = ['#ffe45c', '#ff8fe0', '#8fe8ff'], donnaOpt = { fill: '', line: 0.28, turn: 0 }
const discoC = ['#fff27a', '#ff8fe0', '#8fe8ff', white], discoGlow = ['#ff6ad5', '#5cf0ff', '#fff27a']

// Phase: the guest's face, then the faces of those involved.
const faces = {
  baloney: { puff: ['swell'], fly: ['whee'], spent: ['ko'] },
  donna: { inhale: ['yawn'], sing: ['sing', 'scream'], glass: ['sing', 'scream'], bow: ['bliss'] },
  babushka: { twist: ['wink'], open: ['starry'], hop: ['whee'] },
  achoo: { ah1: ['sniff'], ah2: ['yawn'], choo: ['sneeze', 'yuck'] },
  octavia: { reach: ['grin', 'uhoh'], tickle: ['giggle', 'laugh'], pinch: ['laugh', 'cry'] },
  bruno: { crouch: ['fume'], jump: ['whee'], floor: ['angry'], land: ['smug'] },
  watt: { hum: ['starry'], bolt: ['laugh', 'shock'], out: ['ko'] },
  gulp: { open: ['shock', 'scream'], suck: ['shock', 'scream'], gulp: ['shock', 'scream'], full: ['bliss'], burp: ['oof'] },
  leon: { blend: ['suspect'], lick: ['starry', 'dizzy'] },
  pym: { rise: ['smug'], boo: ['scream', 'scream'], jump: ['laugh', 'scream'] },
  disco: { start: ['grin'], dance: ['hum', 'whee'], drop: ['wink', 'starry'] },
  lou: { plunge: ['angry'], strain: ['burst'], pop: ['whee', 'scream'], whirl: ['laugh', 'dizzy'], gone: ['laugh', 'dizzy'], plug: ['smug'] },
  gramps: { wind: ['think'], tick: ['grin'], cuckoo: ['laugh'] },
  taken: { up: ['scream'] },
}
// How each introduces himself.
const hello = { baloney: 'puff', donna: 'sing', babushka: 'open', achoo: 'choo', octavia: 'tickle', bruno: 'land', watt: 'hum', gulp: 'suck', leon: 'lick', pym: 'boo', disco: 'start', lou: 'pop', gramps: 'cuckoo' }
// Clip, loudness. Anything else is called guest-<name>-<phase>, if there is one.
const clips = { 'gulp-gulp': ['thing-gulp', 0.6], 'gulp-burp': ['thing-burp', 1], 'gramps-tick': ['band-hat', 0.8], 'lou-gone': ['thing-gulp', 0.35], 'lou-plunge': ['guest-lou-plunge', 1], 'lou-whirl': ['guest-lou-whirl', 1], 'octavia-pinch': ['snap', 0.6], 'leon-blend': ['guest-poof', 0.35], 'donna-glass': ['guest-donna-glass', 0.28], 'watt-bolt': ['guest-watt-bolt', 0.4], 'pym-jump': ['balloon-squeeze1', 0], 'baloney-spent': ['drip', 0.6], 'achoo-choo': ['guest-achoo-choo', 1], 'bruno-land': ['guest-bruno-land', 1] }

export class Show {
  constructor(kit) {
    Object.assign(this, kit)
    this.shells = []
    this.rings = []
    this.t = 0
  }
  kick(x, y, zoom = 0) {
    if (this.boom.gentle) return
    this.boom.speed[0] += x / 2
    this.boom.speed[1] += y / 2
    this.boom.speed[2] += zoom / 2
  }
  face(b) {
    const a = b.group
    if (a.id === 'debut') return 'whee'
    const [own, others = own] = faces[a.id][a.phase] || ['calm']
    return b === a.b ? own : others
  }
  // A guest moves in.
  enter(b, x) {
    this.sound.one('guest-poof', x, 0.5, rand(0.95, 1.1))
    this.boom.film(b.cx, b.cy, b.kind, 0.9)
  }
  begin(act) {
    act.b.mind && (act.b.mind.face.hand = 0)
    this.sound.dip(0.5, 0.8)
  }
  cue({ act: a, name, x, y }) {
    if (a.id === 'debut') return this.greet(a, name, x, y)
    const { sound, boom, rooms } = this, key = a.id + '-' + name, [clip, loud] = clips[key] || ['guest-' + key, 0.85], big = a.k > 1
    sound.one(clip, x, loud, name === 'tick' ? 0.7 : name === 'gulp' ? rand(0.9, 1.5) : name === 'lick' ? rand(0.9, 1.25) : key === 'donna-sing' ? 1 : rand(0.96, 1.05))
    if (name === 'choo') {
      this.kick(0, -260, 1.2)
      this.rings.push({ x, y, age: 0, r: big ? 3.4 : 2.3, color: colors[a.kind] })
    }
    if (name === 'glass') rooms.rattle(x, y, 0.6), this.shard(x, y)
    if (name === 'sing') this.kick(0, 0, 0.5)
    if (name === 'open' && a.id === 'babushka') {
      const s = 1 - 0.16 * a.doll
      for (const up of [-1, 1]) this.shells.push({ x, y: y + up * 0.12, vx: up * rand(1, 3.5), vy: up < 0 ? rand(-13, -9) : rand(-5, -2), a: 0, w: up * rand(5, 9), up, s, age: 0 })
      this.rings.push({ x, y, age: 0, r: 1.9 * s, color: '#ffd24a' })
      this.kick(rand(-120, 120), -140 * s, 0.7 * s)
    }
    if (name === 'burp') {
      this.rings.push({ x, y: y + 0.1, age: 0, r: 3.4, wide: 0.22, color: '#b9dc4a' })
      this.kick(0, -330, 1.3)
    }
    if (name === 'plunge') this.kick(0, 210, 0.4), rooms.rattle(x, 6.6, 0.7), this.splash(x, 5)
    if (name === 'pop') this.kick(0, -340, 1.2), this.splash(x, 16)
    if (name === 'gone') this.splash(x, 2)
    if (name === 'plug') this.kick(0, 260, 0.5), this.splash(x, 9)
    if (name === 'floor') this.kick(0, 90, 0.25), rooms.crack(x, y, 0.6)
    if (name === 'land') {
      boom.hold = Math.max(boom.hold, 0.07)
      this.kick(0, 620, 1.7)
      for (const dx of [-1.5, 0, 1.5]) rooms.crack(x + dx, 6.8, 1.6)
      for (let i = 0; i < 7; i++) rooms.rattle(i + 0.5, 6.5, 1.1)
      this.rings.push({ x, y: 6.9, age: 0, r: 3.6, flat: 0.35, color: white })
    }
    if (name === 'boo') {
      this.kick(0, 0, 1.6)
      this.rings.push({ x, y, age: 0, r: 6, color: '#d3dcff' })
    }
    if (name === 'undo') boom.film(x, y, a.b.kind, 0.9)
    if (name === 'dance') for (const k of kinds) sound.band.hire(k, 12)
    if (name === 'drop') this.kick(0, -80, 0.6)
    if (name === 'bolt') this.kick(rand(-70, 70), rand(-70, 70))
    if (name === 'lick') a.b.mind.face.set('starry')
  }
  // A guest introduces himself.
  hello(kind, x, loud) {
    const { id } = guests[kind - FIRST], [clip, gain] = clips[id + '-' + hello[id]] || [`guest-${id}-${hello[id]}`, 0.9]
    this.sound.one(clip, x, gain * loud)
  }
  // From the stage into the house.
  greet({ b }, name, x, y) {
    const { sound } = this
    if (name === 'move') sound.one('foe-dodge', x, 0.6, 0.7)
    if (name !== 'in') return
    sound.one('guest-poof', x, 0.5)
    sound.one('cheer', x, 0.6)
    this.boom.film(x, y, b.kind, 1.2)
    this.rooms.rattle(x, y, 1.2)
    this.kick(0, 220, 0.4)
  }
  leave(act) {
    const { b } = act
    this.boom.pop({ list: [b], kind: b.kind, x: b.cx, y: b.cy })
    this.sound.play('pop', b.cx, { n: 3, chain: 3 })
  }
  splash(x, n) {
    for (let i = 0; i < n; i++) this.shells.push({ x, y: 6.9, vx: rand(-4.5, 4.5), vy: rand(-13, -4), a: 0, w: 0, drop: rand(0.05, 0.13), age: 0 })
  }
  // Marble to rubble. The nose comes off in one piece.
  crumble(x, y) {
    this.sound.one('bust-crumble', x, 0.9, rand(0.9, 1.1))
    for (let i = 0; i < 9; i++) this.shells.push({ x: x + rand(-0.35, 0.35), y: y + rand(-0.4, 0.4), vx: rand(-5, 5), vy: rand(-9, -1), a: rand(0, 6), w: rand(-9, 9), stone: rand(0.08, 0.2), age: 0 })
    this.shells.push({ x, y, vx: rand(-2, 2), vy: -11, a: 0, w: rand(-7, 7), nose: true, age: 0 })
  }
  // What was in the bag.
  rubbish(x, y) {
    this.sound.one('bag-gone', x, 0.9, rand(0.92, 1.1))
    for (let i = 0; i < 7; i++) this.shells.push({ x: x + rand(-0.3, 0.3), y: y + rand(-0.3, 0.3), vx: rand(-5, 5), vy: rand(-10, -2), a: rand(0, 6), w: rand(-9, 9), stone: rand(0.08, 0.17), ink: colors[BAG], age: 0 })
    this.slime(x, y, 6)
  }
  slime(x, y, n) {
    for (let i = 0; i < n; i++) this.shells.push({ x, y, vx: rand(-4.5, 4.5), vy: rand(-9, -2), a: 0, w: 0, drop: rand(0.05, 0.12), ink: '#a9b82e', age: 0 })
  }
  shard(x, y) {
    for (let i = 0; i < 4; i++) this.shells.push({ x, y, vx: rand(-5, 5), vy: rand(-8, 0), a: rand(0, 6), w: rand(-12, 12), glass: rand(0.06, 0.14), age: 0 })
    if (this.shells.length > 90) this.shells.splice(0, this.shells.length - 90)
  }
  step(dt) {
    this.t += dt
    if (this.shells.length) {
      let k = 0
      for (let i = 0; i < this.shells.length; i++) {
        const s = this.shells[i]
        s.age += dt
        s.vy += 32 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.a += s.w * dt
        if (s.age < 1.6 && s.y < 13) this.shells[k++] = s
      }
      this.shells.length = k
    }
    if (this.rings.length) {
      let k = 0
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i]
        if ((r.age += dt) < 0.5) this.rings[k++] = r
      }
      this.rings.length = k
    }
    // Leon tries on the colors around him.
    const bodies = this.game.world.bodies
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]
      if (!isGuest(b)) continue
      if (guests[b.kind - FIRST].id !== 'leon') continue
      const sh = (b.shift ??= [0, 0])
      if (b.group) (sh[0] = b.group.kind), (sh[1] = clamp(b.group.t * 3))
      else {
        const q = this.t * 0.28 + b.seed * 5
        sh[0] = Math.floor(q) % FIRST
        sh[1] = clamp(2.2 - abs((q % 1) * 6 - 3))
      }
    }
  }
  // The color he shows right now, and how much of it.
  tint(b) {
    if (!b.shift) return noTint
    tintOut[0] = colors[b.shift[0]]
    tintOut[1] = 0.55 * b.shift[1]
    return tintOut
  }

  // ---- behind the tenants
  back(c) {
    for (const a of this.game.acts) {
      if (a.drain) this.pool(c, a)
      if (a.id === 'bruno' && (a.phase === 'jump' || a.phase === 'floor')) {
        const w = a.k > 1 ? 1.45 : 0.5
        c.fillStyle = ink
        c.globalAlpha = 0.35 * clamp(a.t * 3 - 1)
        c.fillRect(a.x - w, Math.max(0, a.b.cy), w * 2, 7 - Math.max(0, a.b.cy))
        c.globalAlpha = 1
      }
    }
  }
  // The surface at x: waves, and a slope toward the whirlpool.
  surface(a, x) {
    const { level, spin = 0 } = a, low = 7 - level, d = (x - a.drain) / 1.8
    return level + clamp(low) * (0.07 * sin(x * 2.3 + a.t * 6) + 0.05 * sin(x * 4.1 - a.t * 9)) + 0.16 * low * spin * Math.exp(-d * d)
  }
  water(c, a) {
    for (let i = 0; i <= FINE; i++) (top[i * 2] = low[i * 2] = (7 * i) / FINE), (top[i * 2 + 1] = Math.min(7, this.surface(a, top[i * 2]))), (low[i * 2 + 1] = 7)
    c.band(top, low, FINE + 1)
  }
  // The whirlpool's lip and the foam winding down it: the far half behind the tenants, the near half in front of them.
  whirl(c, a, near) {
    const { spin = 0, drain: x, level } = a, lip = funnel(level, level) * spin
    if (spin < 0.03) return
    for (let p = 0; p < ARMS; p++) {
      let k = 0
      for (let j = 0; j <= FINE; j++) {
        const q = j / FINE, u = a.t * 8 + (p * TAU) / ARMS + 13 * q ** 0.8, su = sin(u), side = near ? su : -su
        if (side <= 0) {
          if (k > 2) (c.fillStyle = near ? (p % 2 ? '#9fe6ff' : white) : '#3fa9d2'), c.band(top, low, k)
          k = 0
          continue
        }
        const y = mix(level, 6.94, q), r = funnel(y, level) * spin, w = 0.1 * spin * (1 - 0.6 * q) * side ** 0.7 * clamp(q * 12)
        const vy = y + FLAT * r * su
        top[k * 2] = low[k * 2] = clamp(x + r * cos(u), 0, 7)
        top[k * 2 + 1] = vy - w
        low[k++ * 2 + 1] = vy + w
      }
      if (k > 2) (c.fillStyle = near ? (p % 2 ? '#9fe6ff' : white) : '#3fa9d2'), c.band(top, low, k)
    }
    if (lip < 0.2) return
    c.beginPath()
    c.ellipse(x, this.surface(a, x + lip), lip, FLAT * lip, 0, near ? 0 : PI, near ? PI : TAU)
    if (near) {
      c.strokeStyle = ink; c.lineWidth = 0.15; c.stroke()
      c.strokeStyle = white; c.lineWidth = 0.085; c.stroke()
    } else (c.strokeStyle = '#9fe6ff'), (c.lineWidth = 0.085), c.stroke()
  }
  pool(c, a) {
    const { drain: x, level } = a
    c.lineCap = c.lineJoin = 'round'
    // The hole in the floor.
    if (a.phase !== 'plunge' && a.phase !== 'strain') oval(c, x, 6.95, 0.42, 0.1), cap(c, ink, 0)
    if (level > 6.97) return
    c.fillStyle = '#1789b8'
    this.water(c, a)
    c.fillStyle = '#0b4a78'
    if (a.spin > 0.03) {
      // The inside of the funnel.
      for (let i = 0; i <= 12; i++) {
        const y = mix(level + 0.1, 7, i / 12), r = funnel(y, level) * a.spin
        top[i * 2] = clamp(x - r, 0, 7)
        low[i * 2] = clamp(x + r, 0, 7)
        top[i * 2 + 1] = low[i * 2 + 1] = y
      }
      c.band(top, low, 13)
    }
    this.whirl(c, a, false)
  }

  // ---- over the tenants
  front(c) {
    c.lineCap = c.lineJoin = 'round'
    for (const r of this.rings) {
      const k = r.age / 0.5, w = (r.wide || 0.13) * (1 - k) ** 1.4
      for (const [q, color] of [[w + 0.05 * (1 - k), ink], [w, r.color]]) oval(c, r.x, r.y, r.r * back(k), r.r * back(k) * (r.flat || 1)), (c.lineWidth = q), (c.strokeStyle = color), c.stroke()
    }
    for (const a of this.game.acts) this[a.id]?.(c, a)
    for (const { b, from, t } of this.game.thrown) {
      const img = this.art.bag0, s = 1.05 + 0.75 * sin(PI * t), h = (s * img.height) / img.width
      c.save()
      c.translate(mix(from[0], b.cx, t), mix(from[1], b.cy, t) - 2.2 * sin(PI * t))
      c.rotate(-7 * (1 - t))
      c.drawImage(img, -s / 2, -h / 2, s, h)
      c.restore()
    }
    for (const s of this.shells) {
      c.save()
      c.translate(s.x, s.y)
      c.rotate(s.a)
      if (s.drop) oval(c, 0, 0, s.drop, s.drop * 1.2), cap(c, s.ink || '#7fdcff', 0.03)
      else if (s.nose) oval(c, 0, 0, 0.23, 0.17), cap(c, deep[BUST], 0.045)
      else if (s.stone) {
        c.beginPath()
        for (let i = 0; i < 5; i++) c.lineTo(s.stone * (i % 2 ? 0.75 : 1.1) * cos(i * 1.257), s.stone * cos(i * 1.257 - PI / 2))
        c.closePath()
        cap(c, s.ink || colors[BUST], 0.04)
      } else if (s.glass) {
        c.beginPath()
        c.moveTo(-s.glass, 0)
        c.lineTo(s.glass * 0.5, -s.glass)
        c.lineTo(s.glass, s.glass * 0.7)
        c.closePath()
        cap(c, '#d8f4ff', 0.02)
      } else {
        // Half a doll.
        c.scale(s.s, s.s)
        c.beginPath()
        c.ellipse(0, 0, s.up < 0 ? 0.36 : 0.44, 0.34, 0, s.up < 0 ? PI : 0, s.up < 0 ? TAU : PI)
        c.closePath()
        cap(c, colors[FIRST + 2], 0.04)
        oval(c, 0, 0, s.up < 0 ? 0.36 : 0.44, 0.075)
        cap(c, '#ffd24a', 0.035)
      }
      c.restore()
    }
  }
  lou(c, a) {
    const { drain: x, level, jet = 0, b } = a
    if (level < 6.97) {
      c.globalAlpha = 0.36
      c.fillStyle = '#39c3ec'
      this.water(c, a)
      c.globalAlpha = 1
      this.whirl(c, a, true)
      // Up to the edge of the whirlpool, on either side: build each span once, stroke ink then white.
      const gap = funnel(level, level) * (a.spin || 0), nSpan = gap > 0.2 ? 2 : 1
      for (let s = 0; s < nSpan; s++) {
        const x0 = nSpan === 1 ? 0 : s ? x + gap : 0, x1 = nSpan === 1 ? 7 : s ? 7 : x - gap
        if (x1 - x0 < 0.2) continue
        c.beginPath()
        for (let i = 0; i <= FINE; i++) {
          const px = mix(x0, x1, i / FINE)
          c.lineTo(px, Math.min(6.97, this.surface(a, px)))
        }
        c.strokeStyle = ink; c.lineWidth = 0.15; c.stroke()
        c.save(); c.translate(0, 0.01); c.strokeStyle = white; c.lineWidth = 0.085; c.stroke(); c.restore()
      }
      // Foam hurries toward the hole.
      const rim = funnel(level, level) * (a.spin || 0)
      for (let i = 0; i < 9; i++) {
        const s = i % 2 ? 1 : -1, q = (i * 0.37 + a.t * (0.25 + (a.spin || 0))) % 1, fx = x + s * mix(s < 0 ? x : 7 - x, rim, q)
        if (fx < 0.1 || fx > 6.9) continue
        oval(c, fx, this.surface(a, fx) - 0.03, 0.1 + 0.05 * sin(i * 5), 0.075)
        cap(c, white, 0.03)
      }
    }
    // What shoots up when the plug gives.
    if (jet > 0.02) {
      const high = 4.6 * sin(PI * clamp(1.05 - jet)) ** 0.6, y = Math.max(0.35, Math.min(level, 7) - high)
      for (let pass = 0; pass < 3; pass++) {
        const grow = pass === 0 ? 0.07 : pass === 1 ? 0 : -0.13, color = pass === 0 ? ink : pass === 1 ? '#39c3ec' : '#bff0ff'
        for (let i = 0; i <= 12; i++) {
          const q = i / 12, u = 1 - q, w = Math.max(0.02, (0.2 + 0.3 * u * u + 0.05 * sin(q * 14 + a.t * 40)) * clamp(jet * 4) + grow)
          top[i * 2] = x - w
          low[i * 2] = x + w
          top[i * 2 + 1] = low[i * 2 + 1] = mix(y, 7, q)
        }
        c.fillStyle = color
        c.band(top, low, 13)
        for (let s = -1; s <= 1; s++) oval(c, x + s * 0.3, y + 0.1 * abs(s) + 0.05 * sin(a.t * 30 + s), 0.24 + grow, 0.2 + grow), c.fill()
      }
    }
    this.again(c, b)
  }
  baloney(c, a) {
    if (!a.trail) return
    // Puffs where he has been.
    const n = a.trail.length
    for (let i = 4; i < n; i += 5) {
      const [x, y] = a.trail[i], k = i / n
      oval(c, x, y, 0.24 * (1.25 - k), 0.21 * (1.25 - k))
      c.globalAlpha = Math.min(1, k * 1.6)
      cap(c, white, 0.035)
    }
    c.globalAlpha = 1
  }
  donna(c, a) {
    if (a.phase !== 'sing' && a.phase !== 'glass') return
    // Staves run along her floor and staircase, with notes on them.
    for (let d = 0; d < 4; d++) {
      const ux = donnaDx[d], uy = donnaDy[d], end = Math.min(a.r, d === 0 ? 7 - a.x : d === 1 ? 7 - a.y : d === 2 ? a.x : a.y)
      if (end < 0.6) continue
      c.beginPath()
      for (let off = -0.2; off <= 0.21; off += 0.2)
        for (let i = 0; i <= 16; i++) {
          const s = mix(0.5, end, i / 16), q = off * clamp(s - 0.3) + 0.085 * sin(s * 5 - a.t * 26), px = a.x + ux * s - uy * q, py = a.y + uy * s + ux * q
          i ? c.lineTo(px, py) : c.moveTo(px, py)
        }
      c.lineWidth = 0.075; c.strokeStyle = ink; c.stroke()
      c.lineWidth = 0.03; c.strokeStyle = white; c.stroke()
      for (let i = 0; i < 3; i++) {
        const s = 0.6 + ((a.t * 3.4 + i * 1.7) % Math.max(0.5, end - 0.5)), q = 0.13 * sin(s * 5 - a.t * 26)
        donnaOpt.fill = donnaC[i]; donnaOpt.turn = 0.2 * sin(a.t * 9 + i)
        lettering(c, i % 2 ? '♪' : '♫', a.x + ux * s - uy * q, a.y + uy * s + ux * q, 0.55, donnaOpt)
      }
    }
  }
  octavia(c, a) {
    if (!a.arms) return
    const { b } = a, skin = colors[b.kind]
    for (const l of a.arms) {
      if (l.k < 0.02) continue
      const { o } = l, x = mix(b.cx, o.cx, l.k), y = mix(b.cy, o.cy, l.k), dx = x - b.cx, dy = y - b.cy, d = hypot(dx, dy) + 1e-6
      const bow = (l.i % 2 ? 1 : -1) * (0.35 + 0.12 * sin(a.t * 9 + l.i)) * Math.min(1, d * 0.5), mx = (b.cx + x) / 2 - (dy / d) * bow, my = (b.cy + y) / 2 + (dx / d) * bow
      const w = 0.15 - 0.012 * d
      curve(c, w + 0.055, ink, b.cx, b.cy + 0.1, mx, my, x, y)
      curve(c, w, skin, b.cx, b.cy + 0.1, mx, my, x, y)
      const turn = Math.atan2(y - my, x - mx), itch = a.phase === 'tickle' ? 0.5 * sin(a.t * 44 + l.i) : 0
      for (const s of [-1, 1]) {
        c.save()
        c.translate(x - 0.08 * cos(turn) + s * 0.13 * sin(turn), y - 0.08 * sin(turn) - s * 0.13 * cos(turn))
        c.rotate(turn + s * itch)
        c.drawImage(gloves()[0], -0.08, -0.19, 0.38, 0.38)
        c.restore()
      }
    }
    // She stays in front of her own arms.
    this.again(c, b)
  }
  watt(c, a) {
    if (!a.path) return
    const jag = this.boom.gentle ? 0.05 : 0.17
    c.beginPath()
    for (let i = 1; i < a.path.length; i++) {
      const p = a.path[i - 1], q = a.path[i], dx = q.cx - p.cx, dy = q.cy - p.cy, d = hypot(dx, dy) + 1e-6, seed = Math.floor(a.t * 24) + i * 7
      c.moveTo(p.cx, p.cy)
      for (let j = 1; j < 5; j++) {
        const r = sin(seed * 12.9 + j * 78.2) * 43758.5, off = (r - Math.floor(r) - 0.5) * 2 * jag
        c.lineTo(p.cx + (dx * j) / 5 - (dy / d) * off, p.cy + (dy * j) / 5 + (dx / d) * off)
      }
      c.lineTo(q.cx, q.cy)
    }
    c.strokeStyle = ink; c.lineWidth = 0.17; c.stroke()
    c.strokeStyle = '#8fe8ff'; c.lineWidth = 0.095; c.stroke()
    c.strokeStyle = white; c.lineWidth = 0.035; c.stroke()
  }
  gulp(c, a) {
    if (!a.gape) return
    const { b, gape: k } = a, f = b.frame, wide = a.phase === 'suck' || a.phase === 'gulp'
    if (wide)
      for (let i = 0; i < 14; i++) {
        // Everything leans toward the mouth.
        const u = 1 - ((a.t * 1.9 + i * 0.377) % 1), w = i * 2.399, r = 0.75 + 2.1 * u, x = (q) => b.cx + q * cos(w + 0.35 * q), y = (q) => b.cy - 0.3 + q * sin(w + 0.35 * q)
        curve(c, 0.05 * u + 0.012, white, x(r), y(r), x(r - 0.25), y(r - 0.25), x(r - 0.5), y(r - 0.5))
      }
    c.save()
    c.transform(f[0], f[2], f[1], f[3], b.cx, b.cy)
    const s = k * (1 + 0.05 * sin(a.t * 40)), y = -0.33
    oval(c, 0, y, 0.33 * s, 0.27 * s)
    cap(c, '#4a0c2c', 0.035)
    oval(c, 0, y + 0.13 * s, 0.2 * s, 0.1 * s)
    cap(c, pink, 0)
    c.fillStyle = white
    c.strokeStyle = ink
    c.lineWidth = 0.018
    for (const q of [-0.14, -0.045, 0.05]) (c.beginPath(), c.roundRect(q * s, y - 0.262 * s, 0.09 * s, 0.075 * s, 0.015), c.fill(), c.stroke())
    c.restore()
  }
  leon(c, a) {
    if (!a.lick) return
    const { b, lick: { o, k } } = a, x = mix(b.cx, o.cx, k), y = mix(b.cy + 0.08, o.cy, k), sag = 0.12 * sin(a.t * 30)
    curve(c, 0.17, ink, b.cx, b.cy + 0.08, (b.cx + x) / 2, (b.cy + y) / 2 + sag, x, y)
    curve(c, 0.115, pink, b.cx, b.cy + 0.08, (b.cx + x) / 2, (b.cy + y) / 2 + sag, x, y)
    oval(c, x, y, 0.14, 0.14)
    cap(c, pink, 0.03)
  }
  pym(c, a) {
    // The house goes cold.
    if (a.phase === 'rise') return
    const k = clamp(1 - (a.t - 0.7) / 0.5)
    c.globalAlpha = 0.4 * k
    c.fillStyle = '#d3dcff'
    c.fillRect(0, 0, 7, 7)
    c.globalAlpha = 1
  }
  disco(c, a) {
    if (a.phase !== 'dance' && a.phase !== 'drop') return
    for (let i = 0; i < 22; i++) {
      const w = i * 2.399 + a.t * 0.9, r = 0.8 + ((i * 0.618) % 1) * 4.6, x = 3.5 + r * cos(w), y = 3.2 + r * 0.9 * sin(w)
      if (x < 0.1 || x > 6.9 || y < 0.1 || y > 6.9) continue
      c.globalAlpha = 0.5 + 0.3 * sin(a.t * 6 + i)
      star(c, x, y, 0.11, 4, 0.35, a.t + i)
      cap(c, discoC[i % 4], 0)
    }
    c.globalAlpha = 1
  }
  gramps(c, a) {
    const k = back(clamp(a.t / 0.35)) * (a.phase === 'cuckoo' ? clamp(1 - (a.t - a.since) / 0.5) : 1)
    // One huge clock over the whole house, running backwards.
    c.globalAlpha = 0.85 * clamp(k)
    oval(c, 3.5, 3.5, 3.15 * k, 3.15 * k)
    c.lineWidth = 0.17; c.strokeStyle = ink; c.stroke()
    c.lineWidth = 0.09; c.strokeStyle = '#ffc629'; c.stroke()
    c.beginPath()
    for (let i = 0; i < 12; i++) {
      const w = (i * TAU) / 12, r = i % 3 ? 2.85 : 2.65, co = cos(w), si = sin(w)
      c.moveTo(3.5 + r * k * co, 3.5 + r * k * si)
      c.lineTo(3.5 + 2.98 * k * co, 3.5 + 2.98 * k * si)
    }
    c.lineWidth = 0.15; c.strokeStyle = ink; c.stroke()
    c.lineWidth = 0.075; c.strokeStyle = paper; c.stroke()
    for (let i = 0; i < 2; i++) {
      const w = i ? a.hand : a.hand * 5, l = i ? 1.7 : 2.5, wide = i ? 0.24 : 0.17, co = cos(w), si = sin(w)
      c.beginPath()
      c.moveTo(3.5 - 0.35 * co, 3.5 - 0.35 * si)
      c.lineTo(3.5 + l * k * co, 3.5 + l * k * si)
      c.lineWidth = wide + 0.08; c.strokeStyle = ink; c.stroke()
      c.lineWidth = wide; c.strokeStyle = '#ff4b6e'; c.stroke()
    }
    oval(c, 3.5, 3.5, 0.2, 0.2)
    cap(c, '#ffc629', 0.05)
    c.globalAlpha = 1
    a.b.mind.face.hand = a.hand * 2
  }

  // ---- light
  light(L, v) {
    const { left, top: topY, cell } = v, calm = this.boom.gentle ? 0.4 : 1, bodies = this.game.world.bodies
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]
      if (isGuest(b)) L.glow(left + b.cx * cell, topY + b.cy * cell, (1.15 + 0.1 * sin(v.t * 3 + b.seed * 9)) * cell, colors[b.kind], 0.5)
    }
    const acts = this.game.acts
    for (let j = 0; j < acts.length; j++) {
      const a = acts[j], { b } = a
      if (a.id === 'debut') L.glow(left + b.cx * cell, topY + b.cy * cell, 3.1 * cell, '#ffe9b0', 1)
      if (a.id === 'watt' && a.path) for (let i = 0; i < a.path.length; i++) L.glow(left + a.path[i].cx * cell, topY + a.path[i].cy * cell, 1.5 * cell, i % 2 ? '#8fe8ff' : '#fff27a', calm * (0.6 + 0.4 * sin(a.t * 60 + i)))
      if (a.id === 'donna' && a.r) L.glow(left + b.cx * cell, topY + b.cy * cell, a.r * cell, '#ff8fe0', 0.7)
      if (a.id === 'pym') L.glow(left + b.cx * cell, topY + b.cy * cell, 5 * cell, '#b9c6ff', 0.8 * clamp(a.t))
      if (a.id === 'gramps') L.glow(left + 3.5 * cell, topY + 3.5 * cell, 5 * cell, '#ffd98a', 0.8 * clamp(a.t * 2))
      if (a.id === 'disco' && a.phase !== 'start') {
        for (let i = 0; i < 6; i++) L.beam(left + b.cx * cell, topY + b.cy * cell, a.t * (i % 2 ? 1.1 : -0.8) + i * 1.05, 0.15, 8 * cell, i % 4 === 0 ? glows[a.kind] : discoGlow[(i % 4) - 1], 0.8 * calm)
        for (let i = 0; i < 16; i++) L.glow(left + (3.5 + 3.4 * cos(i * 2.4 + a.t * 0.8)) * cell, topY + (3.5 + 3.4 * sin(i * 1.7 + a.t * 0.6)) * cell, 0.5 * cell, discoGlow[i % 3], 0.8)
      }
    }
  }
}
