// One breeze and one sky for the whole street.
import { clamp, ink } from './draw.mjs'
const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a)

export class Weather {
  constructor(sound) {
    this.sound = sound
    this.mode = 'auto' // auto, clear, rain
    this.wet = 0
    this.wind = this.gust = 0
    this.flash = 0
    this.next = rand(35, 60)
    this.storm = rand(5, 10)
    this.leaks = []
    this.leak = 3
    this.t = 0
  }
  // A blast below pushes air up and out.
  blow(power) {
    this.gust += power
  }
  step(dt, bodies, outside) {
    this.t += dt
    this.next -= dt
    if (this.next < 0) (this.pour = !this.pour), (this.next = this.pour ? rand(22, 34) : rand(50, 90))
    const want = this.mode === 'rain' || (this.mode === 'auto' && this.pour) ? 1 : 0
    this.wet += (want - this.wet) * (1 - Math.exp(-dt * 0.8))
    this.gust *= Math.exp(-dt * 1.9)
    this.wind = (0.35 + 0.65 * this.wet) * (0.6 * Math.sin(this.t * 0.43) + 0.4 * Math.sin(this.t * 1.13 + 2)) + this.gust * Math.cos(this.t * 5)
    this.flash = Math.max(0, this.flash - dt * 1.6)
    if (this.wet > 0.8 && outside && (this.storm -= dt) < 0) {
      this.storm = rand(9, 20)
      this.flash = 1
      setTimeout(() => this.sound.one('thunder', rand(1, 6), 0.4), 700)
    }
    // The roof is not what it was.
    if (this.wet > 0.6 && (this.leak -= dt) < 0) {
      this.leak = rand(2.5, 6)
      const x = rand(0.5, 6.5)
      this.leaks.push({ x, y: 0.02, v: 0, age: 0 })
    }
    if (this.leaks.length) {
      let k = 0
      for (let i = 0; i < this.leaks.length; i++) {
        const d = this.leaks[i]
        d.age += dt
        if (!d.done && d.age >= 0.7) {
          d.v += 26 * dt
          d.y += d.v * dt
          let b = null
          for (let j = 0; j < bodies.length; j++) {
            const o = bodies[j]
            if (!o.group && Math.abs(o.cx - d.x) < 0.42 && d.y > o.cy - 0.4 && d.y < o.cy + 0.3) { b = o; break }
          }
          if (b || d.y >= 7) {
            d.done = d.age
            if (b) {
              b.wet = 3
              b.mind?.stir('goo', 1.6, 5)
              this.sound.one('drip', d.x, 0.5, rand(0.85, 1.2))
            }
          }
        }
        if (!d.done || d.age - d.done < 0.3) this.leaks[k++] = d
      }
      this.leaks.length = k
    }
  }
  rain(c, v) {
    if (this.wet < 0.03) return
    const n = Math.round(54 * this.wet), slant = -this.wind * 26 - 10, dx = slant * 0.18, dy = 15 * v.u
    c.save()
    c.beginPath()
    c.rect(v.x, v.y, v.w, v.h)
    c.clip()
    c.lineCap = 'butt'
    c.beginPath()
    for (let i = 0; i < n; i++) {
      const u = (i * 0.61803) % 1, f = (i * 0.754877 + this.t * (1.7 + 0.5 * u)) % 1, y = v.y - 20 + f * (v.h + 40), x = v.x - 30 + ((u * 7.3) % 1) * (v.w + 60) + (slant * (y - v.y)) / 90
      c.moveTo(x, y)
      c.lineTo(x + dx, y + dy)
    }
    c.strokeStyle = ink; c.globalAlpha = 0.28; c.lineWidth = 3.4; c.stroke()
    c.strokeStyle = '#dff3ff'; c.globalAlpha = 0.9; c.lineWidth = 1.5; c.stroke()
    c.beginPath()
    for (let i = 0; i < n / 4; i++) {
      const q = this.t * 2.3 + i * 0.37, f = q % 1, x = v.x + ((i * 0.61803 + Math.floor(q) * 0.381) % 1) * v.w
      c.moveTo(x - 2 - 6 * f, v.y + v.h - 3 - 7 * f)
      c.lineTo(x - 1 - 3 * f, v.y + v.h - 2)
      c.moveTo(x + 2 + 6 * f, v.y + v.h - 3 - 7 * f)
      c.lineTo(x + 1 + 3 * f, v.y + v.h - 2)
    }
    c.stroke()
    c.restore()
  }
  // Drips inside the house, in cells.
  front(c) {
    if (!this.leaks.length) return
    c.strokeStyle = ink
    c.fillStyle = '#8fd8ff'
    c.lineWidth = 0.022
    for (let i = 0; i < this.leaks.length; i++) {
      const d = this.leaks[i]
      c.beginPath()
      if (d.done) {
        const f = (d.age - d.done) / 0.3, s0 = Math.sin(Math.PI * f)
        for (let j = 0; j < 4; j++) {
          const s = j === 0 ? -1 : j === 1 ? -0.4 : j === 2 ? 0.4 : 1
          const x = d.x + s * 0.26 * f, y = d.y - 0.2 * s0 * (1.4 - Math.abs(s) * 0.5)
          c.moveTo(x + 0.03, y)
          c.arc(x, y, 0.034 * (1 - f * 0.6), 0, TAU)
        }
      } else {
        const r = 0.055 * clamp(d.age / 0.7), l = 1.5 + Math.min(2.5, d.v * 0.2)
        c.moveTo(d.x, d.y - r * l)
        c.quadraticCurveTo(d.x + r * 1.2, d.y, d.x + r, d.y + r * 0.4)
        c.arc(d.x, d.y + r * 0.4, r, 0, Math.PI)
        c.quadraticCurveTo(d.x - r * 1.2, d.y, d.x, d.y - r * l)
      }
      c.fill()
      c.stroke()
    }
  }
}
