// What the guests look like: a picture each, cut out like a sticker, and the parts of it that move.
// under: below the face. over: on top of it. pose: how they carry themselves while nobody needs them, around their feet.
import { clamp, ink, oval, paper, star, white } from './ink.mjs'
import { cap, curve, disk, poly } from './wardrobe.mjs'
import { FIRST } from './families.mjs'
import { guests } from './guests.mjs'
const { sin, cos, abs, PI } = Math
const donnaLip = [-0.07, -0.01, -0.03, -0.045, 0, -0.028, 0.03, -0.045, 0.07, -0.01, 0, 0.04]
const wattBolt = [-0.03, -0.12, 0.05, -0.05, -0.02, -0.01, 0.06, 0.1]
const discoX = [0.3, -0.27], discoY = [-0.62, -0.1]
const grampsPoly = [0, -0.385, 0, 0, 0, 0, 0, 0]

// tall: height in cells. The picture's middle sits `up` cells above the middle of the room.
// Eyes: x, y, rx, ry. Mouth: x, y, width. All in cells from the middle of the room.
const costumes = {
  baloney: {
    tall: 1.38, up: 0.13,
    head: { eyes: [[-0.11, -0.2, 0.1, 0.12], [0.11, -0.2, 0.1, 0.12]], mouth: [0, 0.0, 0.13], brow: 0.1 },
    pose(c, t) {
      c.translate(0, 0.5 - 0.045 * abs(sin(t * 6)))
      c.rotate(0.05 * sin(t * 6))
      c.translate(0, -0.5)
    },
  },
  donna: {
    tall: 1.42, up: 0.15,
    head: { eyes: [[-0.12, -0.2, 0.09, 0.085], [0.12, -0.2, 0.09, 0.085]], mouth: [0, -0.01, 0.1], brow: 0.09, lashes: true },
    pose(c, t) {
      c.translate(0, 0.5)
      c.rotate(0.045 * sin(t * 1.7))
      c.scale(1, 1 + 0.025 * sin(t * 3.4))
      c.translate(0, -0.5)
    },
    over(c, f) {
      if (f.p.mo > 0.1) return
      poly(c, donnaLip, '#ff2f55', 0.018)
      curve(c, 0.014, ink, -0.055, -0.008, 0, 0.002, 0.055, -0.008)
    },
  },
  babushka: {
    tall: 1.4, up: 0.14,
    head: { eyes: [[-0.08, -0.51, 0.06, 0.07], [0.08, -0.51, 0.06, 0.07]], mouth: [0, -0.385, 0.055], brow: 0.055, lid: '#fbe3bd', lashes: true },
    // She always swings back up.
    pose(c, t) {
      c.translate(0, 0.5)
      c.rotate(0.15 * sin(t * 2.3))
      c.translate(0, -0.5)
    },
    under(c) {
      for (let s = -1; s <= 1; s += 2) disk(c, s * 0.125, -0.42, 0.032, 0.026, '#ff8f9f', 0)
    },
  },
  achoo: {
    tall: 1.34, up: 0.12,
    head: { eyes: [[-0.27, -0.12, 0.1, 0.095], [0.27, -0.12, 0.1, 0.095]], mouth: [0, 0.35, 0.1], brow: 0.09 },
    pose(c, t) {
      const x = 0.014 * sin(t * 47) * clamp(sin(t * 1.3) * 3 - 1.4)
      if (x) c.translate(x, 0)
    },
    over(c, f) {
      const u = (f.t * 0.45) % 1
      disk(c, 0.03, 0.27 + 0.09 * u * u, 0.018 + 0.014 * u, 0.026 + 0.02 * u, '#cfefff', 0.014)
    },
  },
  octavia: {
    tall: 1.2, up: 0.08,
    head: { eyes: [[-0.13, -0.34, 0.11, 0.125], [0.13, -0.34, 0.11, 0.125]], mouth: [0, -0.12, 0.12], brow: 0.1 },
    pose(c, t) {
      const s = sin(t * 2.4)
      c.translate(0, 0.5)
      c.scale(1 + 0.06 * s, 1 - 0.05 * s)
      c.translate(0, -0.5)
    },
  },
  bruno: {
    tall: 1.32, up: 0.12,
    head: { eyes: [[-0.14, 0.02, 0.085, 0.085], [0.14, 0.02, 0.085, 0.085]], mouth: [0, 0.23, 0.1], brow: 0.1 },
    pose() {},
  },
  watt: {
    tall: 1.38, up: 0.13,
    head: { eyes: [[-0.13, -0.27, 0.095, 0.11], [0.13, -0.27, 0.095, 0.11]], mouth: [0, -0.06, 0.1], brow: 0.085 },
    pose(c, t) {
      c.translate(0, 0.5)
      c.rotate(0.03 * sin(t * 9))
      c.translate(0, -0.5)
    },
    over(c, f) {
      for (let s = -1; s <= 1; s += 2) {
        if (sin(f.t * 13 + s * 2) < 0.1) continue
        const x = s * 0.5, y = -0.4 + 0.12 * sin(f.t * 31 + s)
        c.beginPath()
        for (let i = 0; i < 8; i += 2) c.lineTo(x + s * wattBolt[i], y + wattBolt[i + 1])
        c.lineWidth = 0.07
        c.strokeStyle = ink
        c.stroke()
        c.lineWidth = 0.032
        c.strokeStyle = '#fff27a'
        c.stroke()
      }
    },
  },
  gulp: {
    tall: 1.42, up: 0.15,
    head: { eyes: [[-0.12, -0.49, 0.085, 0.095], [0.12, -0.49, 0.085, 0.095]], mouth: [0, -0.28, 0.2], brow: 0.08, lashes: true },
    pose(c, t) {
      c.translate(0, 0.5)
      c.rotate(0.085 * sin(t * 1.6) + 0.02 * sin(t * 5))
      c.translate(0, -0.5)
    },
  },
  leon: {
    tall: 1.26, up: 0.1,
    head: { eyes: [[-0.395, -0.3, 0.115, 0.115], [0.135, -0.3, 0.115, 0.115]], mouth: [-0.13, -0.15, 0.17], brow: 0.05, apart: true },
    // One step, then he thinks it over.
    pose(c, t) {
      c.translate((0.03 * Math.round(sin(t * 1.4) * 2.4)) / 2.4, 0.5)
      c.rotate(0.02 * sin(t * 7))
      c.translate(0, -0.5)
    },
  },
  pym: {
    tall: 1.42, up: 0.17,
    head: { eyes: [[-0.12, -0.27, 0.095, 0.125], [0.12, -0.27, 0.095, 0.125]], mouth: [0, 0.03, 0.08], brow: 0.085 },
    pose(c, t) {
      c.translate(0, 0.45 + 0.055 * sin(t * 1.9))
      c.rotate(0.07 * sin(t * 1.1))
      c.translate(0, -0.5)
    },
    over(c, f) {
      oval(c, 0.12, -0.27, 0.135, 0.158)
      c.lineWidth = 0.05
      c.strokeStyle = ink
      c.stroke()
      c.lineWidth = 0.022
      c.strokeStyle = '#ffc629'
      c.stroke()
      curve(c, 0.018, '#c98a1c', 0.24, -0.2, 0.34, -0.05, 0.28, 0.16)
      if (f.p.mo > 0.7) return
      for (let s = -1; s <= 1; s += 2) {
        c.beginPath()
        c.moveTo(0, -0.045)
        c.quadraticCurveTo(s * 0.1, -0.075, s * 0.16, -0.005)
        c.quadraticCurveTo(s * 0.22, 0.005, s * 0.205, -0.065)
        c.quadraticCurveTo(s * 0.25, 0.03, s * 0.14, 0.035)
        c.quadraticCurveTo(s * 0.05, 0.03, 0, -0.01)
        c.closePath()
        cap(c, white, 0.018)
      }
    },
  },
  disco: {
    tall: 1.42, up: 0.15,
    head: { eyes: [[-0.15, -0.36, 0.085, 0.08], [0.15, -0.36, 0.085, 0.08]], mouth: [0, -0.13, 0.12], brow: 0 },
    pose(c, t) {
      const s = sin(t * 4.6)
      c.translate(0, 0.5 - 0.04 * abs(s))
      c.rotate(0.08 * s)
      c.translate(0, -0.5)
    },
    under(c) {
      for (let s = -1; s <= 1; s += 2) star(c, s * 0.15, -0.36, 0.215, 5, 0.58), cap(c, '#ff3da8', 0.028)
      curve(c, 0.034, ink, -0.03, -0.38, 0, -0.4, 0.03, -0.38)
      // Something to smile on.
      disk(c, 0, -0.12, 0.15, 0.075, paper, 0)
    },
    over(c, f) {
      for (let i = 0; i < 2; i++) star(c, discoX[i], discoY[i], 0.12 * abs(sin(f.t * 2 + i * 1.5)), 4, 0.25, f.t), cap(c, white, 0)
    },
  },
  lou: {
    tall: 1.5, up: 0.22,
    head: { eyes: [[-0.12, 0.2, 0.085, 0.095], [0.12, 0.2, 0.085, 0.095]], mouth: [0, 0.35, 0.1], brow: 0.085 },
    // Practice makes perfect.
    pose(c, t) {
      const q = Math.max(0, sin(t * 3.2)), q3 = q * q * q
      if (!q3) return
      c.translate(0, 0.5)
      c.scale(1 + 0.08 * q3, 1 - 0.1 * q3)
      c.translate(0, -0.5)
    },
  },
  gramps: {
    tall: 1.5, up: 0.19,
    head: { eyes: [[-0.075, -0.46, 0.05, 0.058], [0.075, -0.46, 0.05, 0.058]], mouth: [0, -0.31, 0.045], brow: 0.055, lid: '#fff3df' },
    pose(c, t) {
      c.translate(0, 0.5)
      c.rotate(0.05 * clamp(sin(t * PI) * 5, -1, 1))
      c.translate(0, -0.5)
    },
    over(c, f) {
      // The hands of the clock are his mustache.
      const u = (f.hand || 0) + 0.12 * sin(f.t * 1.2)
      for (let i = 0; i < 2; i++) {
        const a = i ? PI - 0.45 + u * 0.4 : 0.45 + u, l = i ? 0.14 : 0.17
        const co = cos(a), si = sin(a), x = l * co, y = l * si, nx = -si * 0.028, ny = co * 0.028
        grampsPoly[2] = x * 0.55 + nx
        grampsPoly[3] = -0.385 + y * 0.55 + ny
        grampsPoly[4] = x
        grampsPoly[5] = -0.385 + y
        grampsPoly[6] = x * 0.55 - nx
        grampsPoly[7] = -0.385 + y * 0.55 - ny
        poly(c, grampsPoly, ink, 0.01)
      }
      disk(c, 0, -0.385, 0.034, 0.03, '#e8936a', 0.015)
    },
  },
}
const list = guests.map((g) => costumes[g.id])
export const guestHead = (kind) => list[kind - FIRST].head
export const guestUnder = (c, kind, f) => list[kind - FIRST].under?.(c, f)
export const guestOver = (c, kind, f) => list[kind - FIRST].over?.(c, f)
// From here on the canvas moves with the guest.
export const guestPose = (c, kind, t) => list[kind - FIRST].pose(c, t)
export function guestBody(c, kind, picture) {
  const { tall, up } = list[kind - FIRST], w = (tall * picture.width) / picture.height
  c.drawImage(picture, -w / 2, -tall / 2 - up, w, tall)
}
