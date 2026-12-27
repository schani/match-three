// The hallway: two guests stand in the doors, one gets a room. The rules live in game.mjs (offer, choose).
// Units are cells, the house is 7 × 7.
import { clamp, ink, lettering, mix, oval } from './draw.mjs'
import { FIRST } from './families.mjs'
import { guests } from './guests.mjs'
import { Mind, pick } from './rig.mjs'
const { min, exp } = Math
const AT = [1.75, 5.25], PLATE = 0.86, FLOOR = 6.12, SIZE = 2.35 // where the picture has its doors, name plates and floor
const DOWN = 0.22, READY = 0.5 // seconds: the picture is down, the first tap counts
const nameOpt = { fill: ink, line: 0 }

export class Hall {
  // body(c, body): draws a guest.
  constructor(kit) {
    Object.assign(this, kit)
    this.two = null
  }
  // Fetches the pictures; true once they are all here.
  ready(kinds = []) {
    return ['hall', ...kinds.map((k) => guests[k - FIRST].id)].filter((n) => !this.has(n)).length === 0
  }
  get on() {
    return !!this.two
  }
  call(offer) {
    this.two = offer.kinds.map((kind, i) => ({ kind, cx: AT[i], cy: 0, size: SIZE, turn: 0, seed: 0.3 + 0.4 * i, frame: [1, 0, 0, 1], mind: new Mind(kind), dark: 0 }))
    this.t = this.down = 0
    this.here = false
    this.late = 0
    this.held = this.won = null
  }
  off() {
    if (this.two) this.forget('hall')
    this.two = null
  }
  // A finger: down and along. Whoever is under it when it lifts gets the room.
  press(x, y) {
    const i = this.won === null && this.t > READY && x > 0 && x < 7 && y > -0.4 && y < 7.4 ? +(x > 3.5) : null
    if (i !== this.held && i !== null) {
      this.sound.play('poke', AT[i])
      this.two[i].mind.feel(pick(['starry', 'whee', 'grin']), 9, 5)
      this.two[1 - i].mind.feel(pick(['uhoh', 'worry', 'sad']), 9, 5)
    }
    this.held = i
  }
  release() {
    if (this.held !== null) this.take(this.held)
    this.held = null
  }
  take(i) {
    if (this.won !== null || !this.two || this.t < READY) return
    const { kind, cx, cy, size } = this.two[i]
    this.won = i
    this.show.hello(kind, cx, 0.9)
    this.game.choose(i, cx, cy, size)
  }
  step(dt, look) {
    if (!this.two || !(this.here ||= this.ready(this.two.map((g) => g.kind)) || (this.late += dt) > 4)) return
    if (!this.t) this.sound.one('hall-bell', 3.5, 0.6)
    this.t += dt
    this.down = clamp(this.down + (this.won === null ? dt : -dt) / DOWN)
    if (this.won !== null && !this.down) return this.off()
    const near = 1 - exp(-dt * 14)
    this.two.forEach((g, i) => {
      const held = this.held === i
      g.dark += ((this.held !== null && !held ? 0.5 : 0) - g.dark) * near
      g.size += (SIZE * (held ? 1.12 : 1) - g.size) * near
      g.frame[0] = g.frame[3] = g.size
      g.cy = FLOOR - 0.5 * g.size
      g.mind.step(dt, look[0], look[1])
    })
  }
  draw(c) {
    if (!this.two || !this.down) return
    c.save()
    c.beginPath()
    c.rect(-0.12, -0.1, 7.24, 7.2)
    c.clip()
    c.translate(0, -7.3 * (1 - this.down) ** 2)
    c.drawImage(this.art.hall, -0.12, -0.12, 7.24, 7.24)
    this.two.forEach((g, i) => {
      const name = guests[g.kind - FIRST].name.replace('The late ', '').toUpperCase()
      lettering(c, name, AT[i], PLATE, min(0.44, 4.3 / name.length), nameOpt)
      if (this.won === i) return
      c.fillStyle = ink
      c.globalAlpha = 0.35
      oval(c, g.cx, FLOOR + 0.02, 0.8, 0.13)
      c.fill()
      c.globalAlpha = 1
      this.body(c, g, g.dark)
    })
    c.restore()
  }
}
