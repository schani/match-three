// The Landlord in marble: he spits one out for everyone he eats. Only the pupils move.
import { clamp, ink, oval } from './ink.mjs'
const { cos, sin, hypot, floor } = Math
const WIDE = 1.1 // cells
// From the middle of the picture, in its width: [left eye, right eye], for each hat.
const eyes = [[-0.103, 0.128], [-0.111, 0.116], [-0.1, 0.12]]
// Where it breaks: three jagged lines, in cells.
const cracks = [[-0.1, -0.62, -0.02, -0.4, -0.16, -0.22, -0.04, 0, -0.14, 0.18, -0.03, 0.46], [-0.02, -0.1, 0.2, -0.16, 0.26, 0.02, 0.5, -0.02], [-0.1, 0.1, -0.28, 0.06, -0.34, 0.2, -0.52, 0.16]]

export const bustOf = (b) => 'bust' + floor(b.seed * 3)
// look: where the pupils point, each −1 … 1. broken: 0 … 1.
export function drawBust(c, b, img, look, broken = 0, flash = null) {
  const tall = (WIDE * img.height) / img.width, foot = 0.5
  c.save()
  c.translate(b.cx, b.cy)
  c.rotate(b.turn)
  c.scale(b.size / b.build, b.size / b.build)
  c.drawImage(flash || img, -WIDE / 2, foot - tall, WIDE, tall)
  if (!flash) {
    c.fillStyle = ink
    for (const x of eyes[floor(b.seed * 3)]) oval(c, x * WIDE + 0.036 * look[0], foot - 0.715 * WIDE + 0.022 * look[1], broken ? 0.02 : 0.034, broken ? 0.02 : 0.034), c.fill()
  }
  if (broken) {
    c.strokeStyle = ink
    c.lineWidth = 0.035
    c.lineCap = c.lineJoin = 'round'
    c.beginPath()
    for (const l of cracks) {
      const n = clamp(broken * 1.4) * (l.length / 2 - 1)
      c.moveTo(l[0], l[1])
      for (let i = 1; i <= Math.ceil(n); i++) {
        const k = Math.min(1, n - i + 1), x = l[i * 2 - 2], y = l[i * 2 - 1]
        c.lineTo(x + (l[i * 2] - x) * k, y + (l[i * 2 + 1] - y) * k)
      }
    }
    c.stroke()
  }
  c.restore()
}
// Nothing worries it until it cracks.
const out = [0, 0]
export function glance(b, x, y, t) {
  const dx = x - b.cx, dy = y - b.cy, d = hypot(dx, dy) + 0.6
  if (b.group) (out[0] = cos(t * 38)), (out[1] = sin(t * 31))
  else (out[0] = dx / d), (out[1] = dy / d)
  return out
}
