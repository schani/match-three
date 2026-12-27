// One small map of colored light for the whole page, and the dot screen that brings the night.
import { clamp } from './draw.mjs'
import { families } from './families.mjs'

export class Light {
  constructor(stage) {
    this.stage = stage
  }
  begin(w, h) {
    const k = 96 / Math.min(w, h), W = Math.round(w * k), H = Math.round(h * k)
    if (this.map?.width !== W || this.map.height !== H) this.map?.drop(), (this.map = this.stage.paper(W, H))
    this.pen = this.map.pen
    this.pen.setTransform(W / w, 0, 0, H / h, 0, 0)
  }
  finish() {
    this.map.clear(0, 0, 0, 1)
    this.map.flush()
    return this.map.t
  }
  // Positions and sizes in page pixels.
  glow(x, y, r, color, power = 1, ry = r) {
    if (power >= 0.01) this.pen.glow(x, y, r, ry, color, clamp(power))
  }
  beam(x, y, angle, spread, length, color, power = 1) {
    if (power >= 0.01) this.pen.beam(x, y, angle, spread, length, color, clamp(power))
  }
  // Something in the way.
  block(x, y, rx, ry, power = 1) {
    this.pen.glow(x, y, rx, ry, '#000000', clamp(power), true)
  }
}

// Darkness as a flat ink and growing dots.
export function dim(c, v, k, color = '#1d1145') {
  const level = clamp(k * 0.75)
  if (level < 0.02) return
  const base = 0.42 * clamp(k)
  c.fillStyle = color
  c.globalAlpha = 1
  c.beginPath()
  c.rect(v.x, v.y, v.w, v.h)
  c.fillDots(3.82, level, 1.08, base, 0.6 * (1 - base))
}

// A copy of a picture in one ink: its shadow, or the night on it.
const dark = new Map()
export function shade(img, ink = '#1d1145') {
  if (!dark.has(img)) dark.set(img, {})
  return (dark.get(img)[ink] ??= { shade: img, ink, get width() { return img.width }, get height() { return img.height } })
}
// Family colors as light: blue and red need more punch than their inks have.
export const glows = families.map((f) => f.glow)
