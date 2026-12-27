import { guests } from './guests.mjs'

// Faces as springs: an expression is a set of targets, a temper decides which one fits.
const base = {
  lid: 0, low: 0, big: 1, pupil: 1, skew: 0, // eyes; skew closes one side more
  by: 0, ba: 0, bs: 0, bv: 0, // brow height, anger, asymmetry, visibility
  mw: 1, mo: 0, mc: 0.6, ms: 0, mx: 0, my: 0, round: 0, teeth: 0, grit: 0, tongue: 0, lick: 0, wob: 0,
  blush: 0, puff: 0, sweat: 0, tear: 0, tilt: 0, nod: 0, gx: 0, gy: 0, look: 1, // gaze offset and how much it follows
}
export const keys = Object.keys(base)
const e = (o) => ({ mode: 'eye', mark: '', shake: 0, talk: 0, ...base, ...o })
export const faces = {
  calm: e({}),
  smile: e({ mc: 1, low: 0.18, mw: 1.15 }),
  grin: e({ mc: 1.1, mw: 1.35, mo: 0.55, teeth: 1, low: 0.2, by: 0.3, bv: 0.6 }),
  laugh: e({ mode: 'happy', mc: 1, mw: 1.3, mo: 1, teeth: 0.7, tongue: 0.6, blush: 0.5, shake: 0.5, nod: -0.05 }),
  giggle: e({ mode: 'happy', mc: 1, mw: 0.9, mo: 0.3, blush: 0.8, shake: 0.7 }),
  smug: e({ lid: 0.48, low: 0.2, mc: 0.7, ms: 0.8, bs: 0.8, bv: 1, by: 0.2, look: 0.6 }),
  bored: e({ lid: 0.52, mc: -0.15, mw: 0.9, gx: 0.7, gy: 0.3, look: 0, tilt: 0.06 }),
  sigh: e({ lid: 0.6, mc: -0.3, mo: 0.3, round: 1, mw: 0.5, ms: 0.6, mark: 'puff', look: 0, gy: 0.6 }),
  drowsy: e({ lid: 0.74, mc: 0.1, mw: 0.7, pupil: 0.9, look: 0, gy: 0.5, tilt: 0.12 }),
  asleep: e({ mode: 'sleep', mc: 0, mo: 0.28, round: 1, mw: 0.45, mark: 'zzz', tilt: 0.14 }),
  yawn: e({ mode: 'squint', mo: 1.3, round: 1, mw: 1, mc: 0, tongue: 0.4, tear: 0.5, nod: -0.08, by: 0.5, bv: 0.6 }),
  whistle: e({ mo: 0.22, round: 1, mw: 0.35, mx: 0.35, mark: 'note', gx: 0.5, gy: -0.7, look: 0, by: 0.5, bv: 0.7 }),
  hum: e({ mode: 'happy', mc: 0.9, mw: 0.8, mark: 'note', shake: 0 }),
  side: e({ gx: 1, look: 0, lid: 0.32, mc: 0, ms: 0.7, mw: 0.8 }),
  suspect: e({ lid: 0.42, low: 0.42, ba: 0.45, bv: 1, bs: 0.5, mc: -0.3, ms: -0.6, pupil: 0.8 }),
  frown: e({ ba: 0.8, bv: 1, lid: 0.3, mc: -0.8 }),
  angry: e({ ba: 1.2, bv: 1, lid: 0.3, low: 0.25, mw: 1.2, mo: 0.45, grit: 1, mc: -0.4, mark: 'vein', shake: 0.25 }),
  fume: e({ ba: 1.1, bv: 1, lid: 0.34, mc: -0.9, puff: 0.7, blush: 0.9, mark: 'steam', shake: 0.35 }),
  sulk: e({ ba: 0.5, bv: 1, lid: 0.4, mc: -1, puff: 0.5, look: 0, gx: -0.8, gy: 0.4, tilt: -0.08 }),
  sad: e({ ba: -1, bv: 1, by: 0.2, mc: -0.8, lid: 0.18, pupil: 1.2, gy: 0.4 }),
  cry: e({ mode: 'squint', ba: -1, bv: 0, mc: -0.9, mo: 0.7, mw: 1.2, wob: 1, tear: 1, tongue: 0.3 }),
  plead: e({ big: 1.12, pupil: 1.45, ba: -1, bv: 1, by: 0.4, mc: -0.4, mw: 0.5, wob: 0.6, mark: 'shine' }),
  worry: e({ ba: -0.9, bv: 1, by: 0.3, pupil: 0.75, mc: -0.2, wob: 1, sweat: 0.8, mw: 1.1 }),
  scared: e({ big: 1.2, pupil: 0.45, ba: -1, bv: 1, by: 0.8, mo: 0.5, wob: 1, mc: -0.5, mw: 1.1, grit: 0.9, sweat: 1, shake: 0.6 }),
  scream: e({ big: 1.25, pupil: 0.32, by: 1, bv: 0.8, mo: 1.3, round: 0.75, mw: 1.1, tongue: 0.6, mc: -0.3, shake: 0.7 }),
  shock: e({ big: 1.32, pupil: 0.26, by: 1.2, bv: 1, mo: 0.5, round: 1, mw: 0.42, mark: 'bang' }),
  peek: e({ skew: 1, lid: 0.45, pupil: 0.6, big: 1.1, mo: 0.35, grit: 1, mw: 1.2, mc: -0.4, sweat: 0.7, ba: -0.6, bv: 1 }),
  brace: e({ mode: 'squint', mo: 0.45, grit: 1, mw: 1.25, mc: -0.5, sweat: 0.8, shake: 0.5 }),
  oof: e({ mode: 'squint', mo: 0.35, round: 1, mw: 0.6, puff: 0.5, mc: 0 }),
  squash: e({ big: 1.12, pupil: 0.55, puff: 1, mo: 0.12, mw: 0.5, round: 1, blush: 0.6, my: 0.02 }),
  dizzy: e({ mode: 'spiral', big: 1.1, wob: 1, mw: 1.2, mo: 0.25, tongue: 0.8, mark: 'stars', tilt: 0.12 }),
  ko: e({ mode: 'cross', mo: 0.5, mc: -0.2, tongue: 1, lick: 0.7, mw: 1.1, mark: 'stars' }),
  love: e({ mode: 'heart', big: 1.12, mc: 1, mw: 1.2, mo: 0.5, blush: 1, tongue: 0.4, mark: 'heart' }),
  smitten: e({ lid: 0.3, low: 0.2, pupil: 1.35, mc: 0.9, mw: 0.8, blush: 1, tilt: 0.1, by: 0.3, bv: 0.6 }),
  kiss: e({ mode: 'happy', mo: 0.2, round: 1, mw: 0.3, blush: 1, mark: 'heart', mx: 0.2 }),
  cuddle: e({ mode: 'sleep', mc: 1, mw: 1, blush: 0.8, tilt: 0.12 }),
  bleh: e({ skew: 1, lid: 0.1, mc: 0.6, mo: 0.42, tongue: 1, lick: 1, mw: 1, bs: 0.6, bv: 0.8 }),
  lick: e({ mc: 0.9, mw: 1.2, tongue: 1, lick: 0.55, ms: 0.6, gy: 0.5, look: 0.4, low: 0.2 }),
  wink: e({ skew: 1.6, mc: 1, ms: 0.5, mw: 1.15, bs: 0.6, bv: 0.7 }),
  yuck: e({ lid: 0.5, low: 0.35, skew: 0.3, ba: 0.3, bs: -0.7, bv: 1, mc: -0.7, wob: 0.6, mo: 0.35, tongue: 0.9, lick: 0.4 }),
  snoot: e({ lid: 0.55, by: 1, bv: 1, mc: -0.5, mw: 0.6, look: 0, gy: -0.6, nod: -0.05, tilt: -0.07 }),
  starry: e({ mode: 'star', big: 1.15, mc: 1, mo: 0.75, mw: 1.1, teeth: 0.5, tongue: 0.4, blush: 0.4 }),
  swoon: e({ mode: 'sleep', mo: 0.55, round: 1, mw: 0.5, mc: 0, blush: 1, ba: -0.7, by: 0.9, bv: 1, tilt: -0.24, nod: -0.02, mark: 'heart' }),
  think: e({ gx: 0.5, gy: -0.8, look: 0, ms: -0.8, mc: -0.1, mw: 0.7, bs: 0.8, bv: 1, mark: 'dots' }),
  puzzle: e({ skew: 0.5, bs: 1, bv: 1, mc: -0.2, ms: 0.5, mw: 0.7, mark: 'what', tilt: 0.14 }),
  chat: e({ talk: 1, mc: 0.5, mw: 0.9, mo: 0.4, tongue: 0.4, bv: 0.7, by: 0.3 }),
  listen: e({ mc: 0.3, big: 1.06, by: 0.4, bv: 0.7, mw: 0.7 }),
  gulp: e({ pupil: 0.6, mc: -0.1, mw: 0.5, wob: 0.5, sweat: 0.6, by: 0.5, bv: 0.8 }),
  stretch: e({ mode: 'squint', mo: 0.5, grit: 1, mw: 1.3, mc: 0.5, shake: 0.2 }),
  whee: e({ big: 1.12, mc: 1, mo: 1.1, mw: 1.3, tongue: 0.9, teeth: 0.6, by: 0.8, bv: 0.6, gy: 0.6 }),
  phew: e({ mode: 'sleep', mo: 0.3, round: 1, mw: 0.5, ba: -0.4, bv: 0.8, sweat: 0.9, mark: 'puff' }),
  bliss: e({ mode: 'happy', mc: 1.2, mw: 1.5, mo: 0.25, blush: 1 }),
  uhoh: e({ big: 1.1, pupil: 0.5, mc: -0.1, wob: 0.8, mw: 0.8, by: 0.9, bv: 1 }),
  swell: e({ mode: 'eye', big: 1.3, pupil: 0.35, puff: 1.2, mo: 0.1, mw: 0.45, round: 1, blush: 1, sweat: 1, shake: 1, by: 1, bv: 1 }),
  sing: e({ mode: 'happy', mo: 1.45, round: 0.7, mw: 1.15, tongue: 0.5, mc: 0.3, by: 1, bv: 1, blush: 0.7, nod: -0.03 }),
  sniff: e({ lid: 0.42, ba: -0.7, bv: 1, mc: -0.5, mo: 0.2, mw: 0.7, blush: 0.4, tear: 0.4, mark: 'puff' }),
  sneeze: e({ mode: 'squint', mo: 1.3, round: 0.3, mw: 1.4, tongue: 0.9, blush: 1, by: 0.8, bv: 0.8, shake: 1, nod: 0.05 }),
  burst: e({ mode: 'squint', puff: 1.4, mo: 0.6, grit: 1, mw: 1.3, mc: -0.3, blush: 1, sweat: 1, shake: 1.6 }),
}
export const names = Object.keys(faces)

// The families. Every list is drawn from at random, so repeats weigh more.
export const cast = [
  {
    name: 'Otto',
    idle: ['smile', 'grin', 'whistle', 'starry', 'wink', 'lick', 'laugh', 'yawn', 'think', 'bleh'],
    fall: ['whee', 'whee', 'laugh', 'scream'], land: ['oof', 'laugh', 'dizzy'], dread: ['shock', 'plead', 'cry'],
    poke: ['giggle', 'laugh', 'wink'], near: ['love', 'smitten', 'grin', 'chat'], hit: ['dizzy', 'ko', 'whee'], nope: ['sad', 'plead'], after: ['phew', 'laugh', 'cry'], goo: ['lick', 'yuck'],
  },
  {
    name: 'The Dots',
    idle: ['gulp', 'worry', 'side', 'suspect', 'chat', 'listen', 'puzzle', 'uhoh', 'smile'],
    fall: ['scream', 'scream', 'scared', 'cry'], land: ['ko', 'oof', 'phew'], dread: ['scream', 'scared', 'peek', 'brace'],
    poke: ['shock', 'scream', 'giggle'], near: ['chat', 'listen', 'smitten', 'cuddle'], hit: ['cry', 'dizzy', 'scared'], nope: ['worry', 'cry'], after: ['worry', 'phew', 'gulp'], goo: ['cry', 'yuck'],
  },
  {
    name: 'Boris',
    idle: ['frown', 'bored', 'sulk', 'suspect', 'side', 'asleep', 'sigh', 'calm', 'frown'],
    fall: ['bored', 'frown', 'brace', 'angry'], land: ['oof', 'angry', 'fume'], dread: ['brace', 'suspect', 'uhoh', 'peek'],
    poke: ['angry', 'fume', 'yuck'], near: ['sulk', 'smug', 'cuddle', 'side'], hit: ['angry', 'ko', 'fume'], nope: ['fume', 'angry'], after: ['sigh', 'fume', 'smug'], goo: ['yuck', 'fume'],
  },
  {
    name: 'Gus',
    idle: ['bleh', 'lick', 'grin', 'puzzle', 'laugh', 'whistle', 'drowsy', 'whee', 'think', 'hum'],
    fall: ['whee', 'bleh', 'dizzy', 'laugh'], land: ['dizzy', 'laugh', 'squash'], dread: ['starry', 'puzzle', 'scream', 'whee'],
    poke: ['laugh', 'bleh', 'giggle'], near: ['kiss', 'love', 'laugh', 'chat'], hit: ['dizzy', 'laugh', 'ko'], nope: ['puzzle', 'bleh'], after: ['starry', 'laugh', 'puzzle'], goo: ['lick', 'lick', 'laugh'],
  },
  {
    name: 'Blanche',
    idle: ['snoot', 'drowsy', 'asleep', 'bored', 'smug', 'yawn', 'sigh', 'hum', 'side'],
    fall: ['asleep', 'snoot', 'shock', 'yawn'], land: ['snoot', 'oof', 'shock'], dread: ['shock', 'yuck', 'side', 'gulp'],
    poke: ['shock', 'snoot', 'yuck'], near: ['cuddle', 'smitten', 'kiss', 'smug'], hit: ['shock', 'ko', 'fume'], nope: ['snoot', 'yuck'], after: ['snoot', 'sigh', 'phew'], goo: ['yuck', 'yuck', 'shock'],
  },
  {
    name: 'Fifi',
    idle: ['swoon', 'smitten', 'kiss', 'wink', 'starry', 'love', 'cry', 'swoon', 'side', 'sigh'],
    fall: ['swoon', 'scream', 'whee'], land: ['swoon', 'oof', 'dizzy'], dread: ['swoon', 'plead', 'cry', 'scream'],
    poke: ['giggle', 'kiss', 'shock'], near: ['love', 'kiss', 'smitten', 'cuddle'], hit: ['swoon', 'ko', 'cry'], nope: ['cry', 'plead', 'sad'], after: ['swoon', 'cry', 'phew'], goo: ['yuck', 'cry'],
  },
]
// Guests keep their own idle faces and react like anyone else.
const manners = { fall: ['whee', 'shock', 'laugh'], land: ['oof', 'phew'], dread: ['uhoh', 'suspect', 'side'], poke: ['wink', 'giggle', 'shock'], near: ['smug', 'side'], hit: ['dizzy', 'shock'], nope: ['puzzle'], after: ['phew'], goo: ['yuck', 'lick'] }
cast.push(...guests.map(({ name, idle }) => ({ ...manners, name, idle })))
export const pick = (list) => list[Math.floor(Math.random() * list.length)]
const clip = (n) => (n < -1 ? -1 : n > 1 ? 1 : n)
const nKeys = keys.length

export class Face {
  constructor(name = 'calm') {
    this.now = faces[name]
    this.name = name
    this.p = {}
    this.v = {}
    for (let i = 0; i < nKeys; i++) {
      const k = keys[i]
      this.p[k] = this.now[k]
      this.v[k] = 0
    }
    this.moving = false
    this.dirty = true
    this.mode = this.now.mode
    this.age = 1 // seconds since the eyes last changed shape
    this.x = this.y = this.blink = 0
    this.wait = Math.random() * 4
    this.t = Math.random() * 9
  }
  set(name) {
    if (this.name === name) return
    this.name = name
    this.now = faces[name]
    this.moving = this.dirty = true
  }
  // gx, gy: where to look, each −1 … 1.
  step(dt, gx = 0, gy = 0) {
    const { p, v, now } = this
    dt = dt > 1 / 30 ? 1 / 30 : dt
    this.t += dt
    this.age += dt
    if (this.moving || now.talk) {
      this.dirty = true
      let active = false
      const talk = now.talk ? 0.6 + 0.9 * Math.sin(this.t * 17) * Math.sin(this.t * 5.3) : 1
      for (let i = 0; i < nKeys; i++) {
        const k = keys[i], goal = k === 'mo' ? now.mo * talk : now[k], vk = v[k] + ((goal - p[k]) * 420 - v[k] * 27) * dt, pk = p[k] + vk * dt
        v[k] = vk
        p[k] = pk
        if (!active && (Math.abs(goal - pk) > 1e-4 || Math.abs(vk) > 1e-4)) active = true
      }
      if (!active && !now.talk) {
        for (let i = 0; i < nKeys; i++) {
          const k = keys[i]
          p[k] = now[k]
          v[k] = 0
        }
        this.moving = false
      }
    }
    if (now.mode !== this.mode) {
      this.mode = now.mode
      this.age = 0
    }
    const f = 1 - Math.exp(-dt * 13)
    this.x += (clip(gx * now.look + now.gx) - this.x) * f
    this.y += (clip(gy * now.look + now.gy) - this.y) * f
    this.wait -= dt
    if (this.wait < -0.13) this.wait = Math.random() < 0.2 ? 0.1 : 1.5 + Math.random() * 4
    this.blink = this.wait < 0 ? Math.sin((this.wait / -0.13) * Math.PI) : 0
  }
}

// One mind per tenant decides what the face does and for how long.
export class Mind {
  constructor(kind) {
    this.who = cast[kind]
    this.kind = kind
    this.face = new Face(pick(this.who.idle))
    this.left = Math.random() * 3 // seconds the current expression holds
    this.rank = 0
    this.fear = 0
  }
  // Higher rank interrupts lower.
  feel(name, seconds, rank) {
    if (rank < this.rank && this.left > 0) return
    this.face.set(name)
    this.left = seconds
    this.rank = rank
  }
  stir(list, seconds, rank) {
    if (rank === this.rank && this.left > 0) return
    this.feel(pick(this.who[list]), seconds * (0.7 + Math.random() * 0.6), rank)
  }
  step(dt, gx, gy, idle = 'idle') {
    this.left -= dt
    if (this.left <= 0) {
      this.rank = 0
      this.face.set(Math.random() < 0.25 ? 'calm' : pick(this.who[idle]))
      this.left = 1.4 + Math.random() * 3.4
    }
    this.face.step(dt, gx, gy)
  }
}
