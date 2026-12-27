// Rubbish from the street. The fuller the bag, the sooner it spills onto a neighbor.
import { clamp, ink, oval, white } from './ink.mjs'
import { ROT } from './game.mjs'
const { cos, floor, max, sin } = Math
const CELL = 238 // pixels of the pictures in one cell

export const bagOf = (b) => 'bag' + clamp(floor(((b.rot || 0) * 3) / ROT), 0, 2)
// Drawn in the frame of its body, so it squashes like everybody else.
export function drawBag(c, b, img, t) {
  const w = img.width / CELL, h = img.height / CELL, late = max(0, (b.rot || 0) - ROT + 2), q = 0.02 * sin(t * 3 + b.seed * 9) + 0.025 * late * sin(t * 21)
  c.save()
  c.translate(0, 0.52)
  c.scale(1 + q, 1 - q)
  c.drawImage(img, -w / 2, -h, w, h)
  c.restore()
}
export function drawFlies(c, b, t) {
  const n = 2 + floor((b.rot || 0) / 2)
  for (let i = 0; i < n; i++) {
    const a = t * (2.1 + 0.7 * i) + b.seed * 20 + i * 2.4, x = b.cx + 0.55 * cos(a) + 0.08 * sin(a * 5.3), y = b.cy - 0.38 + 0.24 * sin(a * 1.7) + 0.06 * cos(a * 6.1)
    c.fillStyle = white
    c.globalAlpha = 0.75
    oval(c, x - 0.035, y - 0.04, 0.045, 0.022, 0.6), c.fill()
    oval(c, x + 0.035, y - 0.04, 0.045, 0.022, -0.6), c.fill()
    c.globalAlpha = 1
    c.fillStyle = ink
    oval(c, x, y, 0.036, 0.03), c.fill()
  }
}
