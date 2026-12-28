// Palette and the smallest shapes. Families come first, then the guests, then marble, plastic and cardboard.
import { families } from './families.mjs'
import { card, guests, marble, plastic } from './guests.mjs'

export const ink = '#21173a', paper = '#fff3df', white = '#fffaf0', pink = '#ff6b76'
export const colors = [...families, ...guests, marble, plastic, card].map((f) => f.ink)
export const deep = [...families, ...guests, marble, plastic, card].map((f) => f.deep)
const ch = (h, i) => parseInt(h.slice(i, i + 2), 16)
// How different two inks are, 0 … 441.
export const apart = (a, b) => {
  const dr = ch(a, 1) - ch(b, 1), dg = ch(a, 3) - ch(b, 3), db = ch(a, 5) - ch(b, 5)
  return Math.sqrt(dr * dr + dg * dg + db * db)
}
export const TAU = Math.PI * 2
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const mix = (a, b, t) => a + (b - a) * t

// Draws once and shows that again until the key changes, on canvases that can.
export function keep(c, o, fn, key) {
  if (!c.show) return fn()
  if (o.key === key && c.show(o)) return
  o.key = key
  c.hold(o, fn)
}
export const oval = (c, x, y, rx, ry, a = 0) => {
  c.beginPath()
  c.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), a, 0, TAU)
}
export function star(c, x, y, r, points = 5, inner = 0.45, turn = -Math.PI / 2) {
  c.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i * Math.PI) / points, k = i % 2 ? r * inner : r
    c.lineTo(x + k * Math.cos(a), y + k * Math.sin(a))
  }
  c.closePath()
}
export function heart(c, x, y, r) {
  c.beginPath()
  c.moveTo(x, y + r * 0.9)
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.75, y - r * 1.15, x, y - r * 0.35)
  c.bezierCurveTo(x + r * 0.75, y - r * 1.15, x + r * 1.5, y - r * 0.1, x, y + r * 0.9)
  c.closePath()
}
