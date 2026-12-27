// What a burst leaves behind: a film of color, gone in a moment, and small tenants on an errand.
import { colors, drawTenant, ink, white, clamp, mix } from './draw.mjs'
import { Face, pick } from './rig.mjs'
const rand = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2
const back = (t) => (t >= 1 ? 1 : 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2)
const shines = [-0.24, -0.28, 0.1, 0.035, -0.75, -0.36, -0.12, 0.034, 0.018, -1.2, 0.3, 0.25, 0.06, 0.018, -0.8]
const pos = [0, 0, 0], courierOpt = { seed: 0, turn: 0 }

export class Boom {
  constructor(world) {
    this.world = world
    this.films = []
    this.couriers = []
    this.hold = 0 // frozen seconds
    this.kick = [0, 0, 0] // x, y, zoom
    this.speed = [0, 0, 0]
    this.gentle = false // no shaking
  }
  pop({ list, kind, x, y }) {
    const n = list.length
    this.film(x, y, kind, Math.sqrt(n / 3))
    if (n > 1) this.hold = 0.035
    if (n > 4 && !this.gentle) this.speed[2] += 0.5
  }
  film(x, y, kind, size) {
    this.films.push({ x, y, r: 0.62 + 0.42 * size, kind, age: 0, turn: rand(0, 6), n: Math.round(5 + 2 * size) })
  }
  // Somebody small, on the way from x, y to wherever `to` is by then. All in cells.
  send(q) {
    const up = q.to()[1] < q.y
    this.couriers.push({ ...q, up, age: -(q.wait || 0), time: up ? rand(0.62, 0.74) : rand(0.5, 0.6), bow: rand(0.5, 1.4) * (q.x < 3.5 ? -1 : 1), face: new Face(pick(up ? ['worry', 'sad', 'gulp', 'plead'] : ['whee', 'laugh', 'starry'])) })
  }
  // Rubber keeps moving at full speed; the board may be frozen.
  step(dt) {
    for (let i = 0; i < 3; i++) {
      this.speed[i] += (-this.kick[i] * (i > 1 ? 620 : 900) - this.speed[i] * (i > 1 ? 22 : 17)) * dt
      this.kick[i] += this.speed[i] * dt
    }
    if (this.hold > 0) return
    if (this.films.length) {
      let k = 0
      for (let i = 0; i < this.films.length; i++) if ((this.films[i].age += dt) < 0.34) this.films[k++] = this.films[i]
      this.films.length = k
    }
    if (this.couriers.length) {
      let k = 0
      for (let i = 0; i < this.couriers.length; i++) {
        const q = this.couriers[i]
        q.age += dt
        q.face.step(dt, 0, q.up ? -0.8 : 0.8)
        if (q.age < q.time) this.couriers[k++] = q
        else q.done()
      }
      this.couriers.length = k
    }
    const bodies = this.world.bodies
    for (let i = 0; i < bodies.length; i++) if (bodies[i].wet > 0) bodies[i].wet -= dt
  }
  at(q, out) {
    const t = clamp(q.age / q.time), to = q.to(), e = q.up ? t * t * (3 - 2 * t) : t * t * 0.7 + t * 0.3
    const x = mix(q.x, to[0], e) + q.bow * Math.sin(Math.PI * e) * (q.up ? 1 : 0.3), y = mix(q.y, to[1], e) - (q.up ? 0 : 0.5 * Math.sin(Math.PI * t))
    if (out) return (out[0] = x), (out[1] = y), (out[2] = t), out
    return [x, y, t]
  }
  // Films and swelling giants light the rooms around them.
  light(L, v, groups) {
    const { left, top, cell } = v, k = this.gentle ? 0.3 : 0.6
    for (let i = 0; i < this.films.length; i++) {
      const f = this.films[i]
      L.glow(left + f.x * cell, top + f.y * cell, f.r * 2.2 * cell, colors[f.kind], k * clamp(1 - f.age / 0.34))
    }
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i]
      if (g.list.length > 1) {
        const gt = clamp(g.t)
        L.glow(left + g.x * cell, top + g.y * cell, (1 + 0.28 * g.list.length) * cell, colors[g.kind], 0.75 * gt * gt)
      }
    }
  }
  // Behind the tenants. Units are cells.
  back(c) {
    if (!this.films.length) return
    c.lineCap = 'round'
    for (let j = 0; j < this.films.length; j++) {
      // A skin under tension: it opens in the middle, tears, and the pieces shrink into the edge.
      const f = this.films[j], t = f.age / 0.34, r = f.r * (0.55 + 0.45 * back(t)), w = 0.085 * (1 - t) ** 1.3, long = (TAU / f.n) * (1 - 0.8 * t)
      c.beginPath()
      for (let i = 0; i < f.n; i++) {
        const a = f.turn + (i * TAU) / f.n
        for (let k = 0; k <= 5; k++) {
          const ang = a + (long * k) / 5, px = f.x + r * Math.cos(ang), py = f.y + r * Math.sin(ang)
          k ? c.lineTo(px, py) : c.moveTo(px, py)
        }
      }
      c.strokeStyle = ink; c.lineWidth = Math.max(0.004, w + 0.045 * (1 - t)); c.stroke()
      c.strokeStyle = colors[f.kind]; c.lineWidth = Math.max(0.004, w); c.stroke()
      c.strokeStyle = white; c.lineWidth = Math.max(0.004, w * 0.3); c.stroke()
    }
  }
  // Over the bodies, under the faces.
  smear(c) {
    // Whoever got wet shines.
    const bodies = this.world.bodies
    c.fillStyle = white
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]
      if (!(b.wet > 0) || b.group) continue
      const f = b.frame, k = clamp(b.wet)
      c.save()
      c.transform(f[0], f[2], f[1], f[3], b.cx, b.cy)
      for (let j = 0; j < 15; j += 5) (c.beginPath(), c.ellipse(shines[j], shines[j + 1], shines[j + 2] * k, shines[j + 3] * k, shines[j + 4], 0, TAU), c.fill())
      c.restore()
    }
  }
  front(c) {
    for (let i = 0; i < this.couriers.length; i++) {
      const q = this.couriers[i]
      if (q.age < 0) continue
      this.at(q, pos)
      courierOpt.seed = q.seed
      courierOpt.turn = 0.3 * Math.sin(q.age * 17)
      drawTenant(c, q.kind, pos[0], pos[1], mix(0.58, 0.36, pos[2]) * back(clamp(q.age / 0.12)), q.face, courierOpt)
    }
  }
}
export { back as spring }
