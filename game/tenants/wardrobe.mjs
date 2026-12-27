// No two tenants alike: heads, hats, gear, skins and hobbies, all drawn from one seed. Seed 0 is the plain model.
import { TAU, apart, clamp, colors, ink, keep, oval, paper, pink, star, white } from './ink.mjs'

// Eyes as [x, y, rx, ry], the mouth as [x, y, half width]. The first head of a family is the usual one.
const heads = [
  [
    { eyes: [[0, -0.07, 0.172, 0.168]], mouth: [0, 0.2, 0.095], brow: 0.17 },
    { eyes: [[0, -0.12, 0.12, 0.115]], mouth: [0, 0.14, 0.15], brow: 0.13 },
    { eyes: [[0, -0.05, 0.225, 0.15]], mouth: [0, 0.22, 0.08], brow: 0.19 },
    { eyes: [[0.03, -0.09, 0.13, 0.18]], mouth: [-0.02, 0.21, 0.12], brow: 0.13 },
  ],
  [
    { eyes: [[-0.108, -0.01, 0.084, 0.084], [0.108, -0.01, 0.084, 0.084], [0, -0.19, 0.074, 0.074]], mouth: [0, 0.18, 0.1], brow: 0.08 },
    { eyes: [[-0.17, 0.02, 0.07, 0.07], [0.17, 0.02, 0.07, 0.07], [0, 0.0, 0.085, 0.085]], mouth: [0, 0.19, 0.11], brow: 0.07 },
    { eyes: [[-0.09, 0.03, 0.075, 0.075], [0.09, 0.03, 0.075, 0.075], [-0.065, -0.13, 0.058, 0.058], [0.065, -0.13, 0.058, 0.058]], mouth: [0, 0.2, 0.09], brow: 0.07 },
    { eyes: [[-0.1, 0.03, 0.1, 0.1], [0.12, 0.04, 0.065, 0.065], [0.01, -0.17, 0.055, 0.055], [0.12, -0.1, 0.04, 0.04], [-0.11, -0.115, 0.036, 0.036]], mouth: [0, 0.2, 0.09], brow: 0.08 },
  ],
  [
    { eyes: [[-0.145, -0.05, 0.092, 0.1], [0.145, -0.05, 0.092, 0.1]], mouth: [0, 0.17, 0.125], brow: 0.13 },
    { eyes: [[-0.085, -0.09, 0.075, 0.075], [0.085, -0.09, 0.075, 0.075]], mouth: [0, 0.15, 0.2], brow: 0.11 },
    { eyes: [[-0.225, -0.03, 0.09, 0.105], [0.225, -0.03, 0.09, 0.105]], mouth: [0, 0.16, 0.08], brow: 0.16 },
    { eyes: [[-0.13, -0.05, 0.115, 0.085], [0.13, -0.05, 0.115, 0.085]], mouth: [0, 0.2, 0.15], brow: 0.13 },
  ],
  [
    { eyes: [[-0.11, -0.08, 0.128, 0.128], [0.135, -0.045, 0.082, 0.082]], mouth: [0.01, 0.15, 0.12], brow: 0.1 },
    { eyes: [[-0.14, -0.03, 0.07, 0.07], [0.09, -0.1, 0.14, 0.14]], mouth: [-0.02, 0.15, 0.13], brow: 0.1 },
    // Eyes on stalks.
    { eyes: [[-0.16, -0.36, 0.1, 0.1], [0.14, -0.4, 0.1, 0.1]], mouth: [0, 0.03, 0.17], brow: 0.08, stalks: true },
    { eyes: [[-0.075, -0.09, 0.1, 0.13], [0.105, -0.09, 0.1, 0.13]], mouth: [0.01, 0.15, 0.09], brow: 0.09 },
  ],
  [
    { eyes: [[-0.1, -0.12, 0.082, 0.112], [0.1, -0.12, 0.082, 0.112]], mouth: [0.01, 0.13, 0.085], brow: 0.085 },
    { eyes: [[-0.085, -0.19, 0.055, 0.06], [0.085, -0.19, 0.055, 0.06]], mouth: [0, 0.02, 0.06], brow: 0.06 },
    { eyes: [[-0.13, -0.06, 0.105, 0.085], [0.13, -0.06, 0.105, 0.085]], mouth: [0, 0.15, 0.1], brow: 0.09 },
    { eyes: [[-0.075, -0.17, 0.07, 0.15], [0.075, -0.17, 0.07, 0.15]], mouth: [0, 0.14, 0.11], brow: 0.07 },
  ],
  // An eye in each half of the heart.
  [
    { eyes: [[-0.15, -0.1, 0.108, 0.118], [0.15, -0.1, 0.108, 0.118]], mouth: [0, 0.13, 0.075], brow: 0.1, lashes: true },
    { eyes: [[-0.108, -0.05, 0.1, 0.13], [0.108, -0.05, 0.1, 0.13]], mouth: [0, 0.18, 0.055], brow: 0.1, lashes: true },
    { eyes: [[-0.215, -0.12, 0.078, 0.082], [0.215, -0.12, 0.078, 0.082]], mouth: [0, 0.08, 0.14], brow: 0.08, lashes: true },
    { eyes: [[-0.145, -0.09, 0.135, 0.135], [0.17, -0.11, 0.08, 0.085]], mouth: [0.01, 0.15, 0.08], brow: 0.1, lashes: true },
  ],
]
const crown = [-0.46, -0.5, -0.44, -0.49, -0.5, -0.4]
const SKINS = [0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8]
const bright = ['#ff4b6e', '#ffc629', '#36c9c0', '#ff8fb8', '#7d5cff', '#ff8a2b', '#fffaf0', '#8fd14f']
const cloths = colors.slice(0, 6).map((own) => bright.filter((q) => apart(q, own) > 90))
const nestX = [-0.12, -0.04, 0.05, 0.12], fezPoly = [-0.14, 0.02, -0.095, -0.17, 0.095, -0.17, 0.14, 0.02]
const tri = [0, 0, 0, 0, 0, 0], shades1 = [[-0.1, 0, 0.09, 0.09], [0.1, 0, 0.09, 0.09]]
const stalkFront = new Set(['tache', 'buck', 'fangs', 'gum', 'pipe', 'lipstick'])
const line = (c, w, color, x0, y0, x1, y1) => (c.beginPath(), c.moveTo(x0, y0), c.lineTo(x1, y1), (c.lineWidth = w), (c.strokeStyle = color), c.stroke())

const cap = (c, fill, w = 0.024) => {
  c.fillStyle = fill
  c.fill()
  if (!w) return
  c.strokeStyle = ink
  c.lineWidth = w
  c.stroke()
}
const disk = (c, x, y, rx, ry, fill, w) => (oval(c, x, y, rx, ry), cap(c, fill, w))
const poly = (c, list, fill, w) => {
  c.beginPath()
  for (let i = 0; i < list.length; i += 2) c.lineTo(list[i], list[i + 1])
  c.closePath()
  cap(c, fill, w)
}
const slab = (c, x, y, w, h, r, fill, l) => (c.beginPath(), c.roundRect(x, y, w, h, r), cap(c, fill, l))
const curve = (c, w, color, x0, y0, x1, y1, x2, y2) => {
  c.beginPath()
  c.moveTo(x0, y0)
  c.quadraticCurveTo(x1, y1, x2, y2)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}
// Half a disk standing on y = 0.
const dome = (c, x, y, rx, ry, fill, w) => {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, Math.PI, TAU)
  c.closePath()
  cap(c, fill, w)
}
export { cap, curve, disk, dome, poly, slab }

// The brim sits at the origin. a, b: this owner's colors. w: wind.
const hats = {
  bowler(c, t, a) {
    dome(c, 0, 0, 0.14, 0.14, '#4a3a63')
    c.fillStyle = a
    c.fillRect(-0.135, -0.05, 0.27, 0.032)
    disk(c, 0, 0, 0.215, 0.035, '#4a3a63')
  },
  party(c, t, a, b) {
    c.save()
    c.rotate(0.16)
    poly(c, [-0.12, 0.01, 0, -0.27, 0.12, 0.01], a)
    c.fillStyle = b
    for (const [x, y] of [[-0.05, -0.04], [0.04, -0.06], [-0.01, -0.13], [0.012, -0.2]]) (oval(c, x, y, 0.018, 0.018), c.fill())
    disk(c, 0, -0.27, 0.042, 0.042, b, 0.02)
    c.restore()
  },
  beanie(c, t, a, b) {
    dome(c, 0, 0.02, 0.2, 0.17, a)
    disk(c, 0, -0.17, 0.048, 0.048, b, 0.02)
    slab(c, -0.21, -0.02, 0.42, 0.07, 0.03, b, 0.022)
  },
  chef(c) {
    for (const x of [-0.1, 0.1, 0]) disk(c, x, -0.15 - (x ? 0 : 0.03), 0.095, 0.085, white)
    slab(c, -0.13, -0.1, 0.26, 0.12, 0.02, white)
  },
  crown(c) {
    poly(c, [-0.15, 0.02, -0.17, -0.15, -0.075, -0.06, 0, -0.19, 0.075, -0.06, 0.17, -0.15, 0.15, 0.02], '#ffc629')
    for (const [x, y] of [[-0.17, -0.16], [0, -0.2], [0.17, -0.16]]) disk(c, x, y, 0.024, 0.024, '#ff4b6e', 0.016)
  },
  nightcap(c, t, a, b, w) {
    const x = 0.27 + 0.03 * Math.sin(t * 2.2) + 0.06 * w, y = -0.02 + 0.02 * Math.cos(t * 2.2)
    c.beginPath()
    c.moveTo(-0.17, 0.01)
    c.quadraticCurveTo(-0.06, -0.27, x, y - 0.04)
    c.quadraticCurveTo(0.14, -0.1, 0.17, 0.01)
    c.closePath()
    cap(c, a)
    disk(c, x, y, 0.05, 0.05, white, 0.02)
    slab(c, -0.19, -0.02, 0.38, 0.06, 0.03, white, 0.022)
  },
  propeller(c, t, a, b) {
    dome(c, 0, 0.01, 0.16, 0.13, a)
    line(c, 0.022, ink, 0, -0.12, 0, -0.18)
    const k = Math.cos(t * 11), rx = 0.075 * Math.abs(k) + 0.012
    disk(c, 0.075 * k, -0.18, rx, 0.022, b, 0.018)
    disk(c, -0.075 * k, -0.18, rx, 0.022, '#ff4b6e', 0.018)
  },
  top(c, t, a) {
    slab(c, -0.12, -0.26, 0.24, 0.26, 0.02, '#4a3a63')
    c.fillStyle = a
    c.fillRect(-0.112, -0.075, 0.224, 0.045)
    disk(c, 0, 0, 0.2, 0.032, '#4a3a63')
  },
  daisy(c, t, a) {
    const dx = 0.03 + 0.015 * Math.sin(t * 2), fill = a === '#ffc629' ? white : a
    curve(c, 0.022, '#1c7a4c', 0, 0.03, 0.02, -0.06, dx, -0.12)
    c.translate(dx, -0.14)
    for (let i = 0; i < 6; i++) disk(c, 0.062 * Math.cos((i * TAU) / 6), 0.062 * Math.sin((i * TAU) / 6), 0.038, 0.038, fill, 0.018)
    disk(c, 0, 0, 0.036, 0.036, '#ffc629', 0.016)
  },
  sprout(c, t, a, b, w) {
    const s = 0.12 * Math.sin(t * 1.8) + 0.4 * w
    curve(c, 0.024, '#1c7a4c', 0, 0.03, 0, -0.06, s * 0.1, -0.11)
    c.translate(s * 0.1, -0.11)
    c.rotate(s)
    for (let q = -1; q <= 1; q += 2) disk(c, q * 0.075, -0.03, 0.07, 0.036, '#8fd14f', 0.018)
  },
  curlers(c) {
    for (const [x, y] of [[-0.14, 0.01], [0.14, 0.01], [0, -0.03]]) {
      slab(c, x - 0.065, y - 0.055, 0.13, 0.085, 0.03, '#ff8fb8', 0.02)
      c.fillStyle = '#c9477f'
      for (const q of [-0.03, 0, 0.03]) c.fillRect(x + q - 0.006, y - 0.04, 0.012, 0.055)
    }
  },
  mohawk(c, t, a) {
    for (const [i, h] of [0.13, 0.2, 0.24, 0.19, 0.11].entries()) poly(c, [(i - 2) * 0.062 - 0.045, 0.03, (i - 2) * 0.085, -h, (i - 2) * 0.062 + 0.045, 0.03], a, 0.02)
  },
  curls(c, t, a) {
    const hair = a === white || a === '#fffaf0' ? '#7a4630' : a
    for (const [x, y, r] of [[-0.18, 0.05, 0.065], [0.18, 0.05, 0.065], [-0.1, -0.02, 0.075], [0.1, -0.02, 0.075], [0, -0.05, 0.085]]) disk(c, x, y, r, r, hair, 0.02)
  },
  cat(c, t, a, b, w, own) {
    for (let s = -1; s <= 1; s += 2) {
      const tw = Math.sin(t * 1.3 + s) > 0.94 ? 0.03 : 0
      tri[0] = s * 0.28; tri[1] = 0.13; tri[2] = s * (0.3 + tw); tri[3] = -0.09; tri[4] = s * 0.1; tri[5] = 0.02
      poly(c, tri, own, 0.026)
      tri[0] = s * 0.255; tri[1] = 0.065; tri[2] = s * (0.275 + tw); tri[3] = -0.03; tri[4] = s * 0.17; tri[5] = 0.025
      poly(c, tri, pink, 0)
    }
  },
  horns(c) {
    for (let s = -1; s <= 1; s += 2) {
      c.beginPath()
      c.moveTo(s * 0.11, 0.04)
      c.quadraticCurveTo(s * 0.13, -0.08, s * 0.24, -0.13)
      c.quadraticCurveTo(s * 0.25, -0.02, s * 0.2, 0.07)
      c.closePath()
      cap(c, '#fff0cf')
    }
  },
  halo(c, t) {
    oval(c, 0, -0.1 + 0.015 * Math.sin(t * 2), 0.17, 0.045)
    c.lineWidth = 0.06
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 0.026
    c.strokeStyle = '#ffe45c'
    c.stroke()
  },
  phones(c, t, a) {
    c.beginPath()
    c.ellipse(0, 0.3, 0.42, 0.36, 0, Math.PI * 1.08, Math.PI * 1.92)
    c.lineWidth = 0.075
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 0.035
    c.strokeStyle = a
    c.stroke()
    for (let s = -1; s <= 1; s += 2) disk(c, s * 0.425, 0.28, 0.06, 0.09, a)
  },
  egg(c) {
    c.beginPath()
    for (let i = 0; i <= 14; i++) {
      const u = (i / 14) * TAU, r = 1 + 0.17 * Math.sin(u * 3 + 1)
      c.lineTo(0.2 * r * Math.cos(u), 0.01 + 0.07 * r * Math.sin(u))
    }
    c.closePath()
    cap(c, white)
    disk(c, 0.01, -0.03, 0.075, 0.05, '#ffc629', 0.018)
  },
  nest(c, t) {
    const up = 0.02 * Math.max(0, Math.sin(t * 3)), side = Math.sin(t * 0.8) > 0 ? 1 : -1
    disk(c, 0, -0.09 - up, 0.085, 0.085, '#ffd84a', 0.022)
    tri[0] = side * 0.07; tri[1] = -0.12 - up; tri[2] = side * 0.14; tri[3] = -0.095 - up; tri[4] = side * 0.07; tri[5] = -0.075 - up
    poly(c, tri, '#ff8a2b', 0.016)
    disk(c, side * 0.035, -0.115 - up, 0.014, 0.014, ink, 0)
    disk(c, 0, 0, 0.18, 0.06, '#8a5a3a')
    c.beginPath()
    for (let i = 0; i < 4; i++) {
      const x = nestX[i]
      c.moveTo(x - 0.04, 0.02)
      c.quadraticCurveTo(x, -0.03, x + 0.04, 0.01)
    }
    c.lineWidth = 0.014
    c.strokeStyle = ink
    c.stroke()
  },
  fez(c, t, a, b, w) {
    poly(c, fezPoly, '#d63a4a')
    curve(c, 0.018, ink, 0, -0.17, 0.1, -0.2, 0.15 + 0.03 * w, -0.08 + 0.01 * Math.sin(t * 3))
    disk(c, 0.15 + 0.03 * w, -0.06, 0.024, 0.036, '#ffc629', 0.014)
  },
  baseball(c, t, a, b) {
    dome(c, 0, 0.03, 0.2, 0.17, a)
    c.beginPath()
    c.moveTo(0.1, 0)
    c.quadraticCurveTo(0.3, -0.04, 0.35, 0.05)
    c.quadraticCurveTo(0.2, 0.035, 0.1, 0.045)
    c.closePath()
    cap(c, b)
    star(c, -0.02, -0.06, 0.05)
    c.fillStyle = white
    c.fill()
  },
  antennae(c, t, a, b, w) {
    for (let s = -1; s <= 1; s += 2) {
      const x = s * 0.17 + 0.03 * Math.sin(t * 4 + s) + 0.05 * w, y = -0.19 + 0.015 * Math.sin(t * 7 + s)
      curve(c, 0.022, ink, s * 0.07, 0.03, s * 0.06, -0.1, x, y)
      disk(c, x, y, 0.045, 0.045, a, 0.02)
    }
  },
  candle(c, t, a) {
    slab(c, -0.035, -0.15, 0.07, 0.19, 0.015, a === '#ffc629' ? '#36c9c0' : a, 0.02)
    c.fillStyle = white
    c.fillRect(-0.03, -0.12, 0.06, 0.018)
    c.fillRect(-0.03, -0.065, 0.06, 0.018)
    c.fillRect(-0.03, -0.01, 0.06, 0.018)
    c.beginPath()
    c.moveTo(0, -0.17)
    c.quadraticCurveTo(0.055, -0.21, 0.012 * Math.sin(t * 17), -0.28 - 0.015 * Math.sin(t * 23))
    c.quadraticCurveTo(-0.055, -0.21, 0, -0.17)
    c.closePath()
    cap(c, '#ffe45c', 0.018)
  },
  antlers(c) {
    c.beginPath()
    for (let s = -1; s <= 1; s += 2) {
      c.moveTo(s * 0.09, 0.04); c.quadraticCurveTo(s * 0.13, -0.06, s * 0.23, -0.17)
      c.moveTo(s * 0.15, -0.06); c.quadraticCurveTo(s * 0.24, -0.05, s * 0.28, -0.08)
      c.moveTo(s * 0.17, -0.1); c.quadraticCurveTo(s * 0.15, -0.14, s * 0.14, -0.18)
    }
    c.lineWidth = 0.062
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 0.03
    c.strokeStyle = '#b0713f'
    c.stroke()
  },
  plunger(c, t) {
    const sx = 0.03 * Math.sin(t * 2)
    c.beginPath()
    c.moveTo(0, -0.08)
    c.quadraticCurveTo(0, -0.18, sx, -0.3)
    c.lineWidth = 0.06
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 0.028
    c.strokeStyle = '#d9a566'
    c.stroke()
    dome(c, 0, 0.03, 0.14, 0.13, '#e0453a')
  },
  bow(c, t, a) {
    c.save()
    c.translate(0.13, 0.1)
    for (const s of [-1, 1]) poly(c, [0, 0, s * 0.11, -0.06, s * 0.11, 0.06], a, 0.022)
    disk(c, 0, 0, 0.026, 0.026, a, 0.02)
    c.restore()
  },
  tuft(c, t, a, b, w) {
    c.beginPath()
    for (let q = -0.5; q <= 0.5; q += 0.5) {
      c.moveTo(q * 0.06, 0.13)
      c.quadraticCurveTo(q * 0.1, 0.04, q * 0.28 + 0.02 * Math.sin(t * 3 + q) + 0.16 * w, 0.01)
    }
    c.lineWidth = 0.026
    c.strokeStyle = ink
    c.stroke()
  },
  comb(c) {
    // Three hairs, carefully arranged.
    c.beginPath()
    for (let y = 0.05; y <= 0.105; y += 0.025) {
      c.moveTo(-0.2, y + 0.05)
      c.quadraticCurveTo(0, y - 0.09, 0.22, y + 0.06)
    }
    c.lineWidth = 0.02
    c.strokeStyle = ink
    c.stroke()
  },
  pompadour(c) {
    c.beginPath()
    c.moveTo(-0.2, 0.09)
    c.quadraticCurveTo(-0.24, -0.09, -0.02, -0.1)
    c.quadraticCurveTo(0.27, -0.17, 0.27, 0)
    c.quadraticCurveTo(0.2, -0.03, 0.17, 0.08)
    c.quadraticCurveTo(0, 0, -0.2, 0.09)
    c.closePath()
    cap(c, '#4a3a63')
  },
}
// Things worn on the face or around the neck. m: the mouth, e: the eyes, p: the face right now.
const gear = {
  freckles(c) {
    for (const [a, b] of [[-0.19, 0.09], [-0.15, 0.12], [-0.22, 0.13], [0.19, 0.09], [0.15, 0.12], [0.22, 0.13]]) disk(c, a, b, 0.011, 0.011, ink, 0)
  },
  mole(c, { m }) {
    disk(c, 0.17, m[1] - 0.02, 0.016, 0.016, ink, 0)
  },
  plaster(c) {
    c.save()
    c.translate(-0.2, 0.17)
    c.rotate(-0.6)
    slab(c, -0.065, -0.024, 0.13, 0.048, 0.02, '#f5b98c', 0.016)
    c.restore()
  },
  scar(c) {
    curve(c, 0.018, ink, 0.17, -0.2, 0.23, -0.12, 0.2, 0)
    c.beginPath()
    for (const y of [-0.16, -0.1, -0.04]) (c.moveTo(0.17, y), c.quadraticCurveTo(0.21, y - 0.01, 0.245, y + 0.005))
    c.lineWidth = 0.014
    c.strokeStyle = ink
    c.stroke()
  },
  tie(c, { a }) {
    poly(c, [-0.045, 0.3, 0.045, 0.3, 0.025, 0.35, 0.055, 0.46, 0, 0.5, -0.055, 0.46, -0.025, 0.35], a, 0.02)
  },
  bowtie(c, { a }) {
    for (const s of [-1, 1]) poly(c, [0, 0.35, s * 0.11, 0.295, s * 0.11, 0.405], a, 0.022)
    disk(c, 0, 0.35, 0.028, 0.028, a, 0.018)
  },
  scarf(c, { a, b, t }) {
    slab(c, 0.12, 0.31, 0.09, 0.19 + 0.015 * Math.sin(t * 2), 0.02, b, 0.022)
    c.beginPath()
    c.moveTo(-0.37, 0.28)
    c.quadraticCurveTo(0, 0.4, 0.37, 0.28)
    c.lineWidth = 0.13
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 0.085
    c.strokeStyle = a
    c.stroke()
  },
  pearls(c) {
    for (let i = -4; i <= 4; i++) disk(c, i * 0.07, 0.36 - 0.0045 * i * i, 0.03, 0.03, white, 0.016)
  },
  medal(c) {
    poly(c, [0.12, 0.25, 0.2, 0.25, 0.18, 0.33, 0.14, 0.33], '#ff4b6e', 0.016)
    disk(c, 0.16, 0.36, 0.045, 0.045, '#ffc629', 0.018)
  },
  overalls(c, { a }) {
    for (const s of [-1, 1]) curve(c, 0.05, a, s * 0.17, 0.42, s * 0.18, 0.33, s * 0.24, 0.26), disk(c, s * 0.18, 0.33, 0.02, 0.02, '#ffc629', 0.012)
  },
}
const front = {
  glasses(c, { e }) {
    for (let i = 0, n = e.length < 2 ? e.length : 2; i < n; i++) {
      const q = e[i]
      oval(c, q[0], q[1], q[2] * 1.28, q[3] * 1.28)
      cap(c, '#ffffff22', 0.022)
    }
  },
  shades(c, { e }) {
    const ey0 = e[0][1]
    curve(c, 0.03, ink, -0.38, ey0 - 0.02, 0, ey0 - 0.06, 0.38, ey0 - 0.02)
    const list = e.length === 1 ? ((shades1[0][1] = shades1[1][1] = ey0), shades1) : e
    for (let i = 0, n = list.length < 2 ? list.length : 2; i < n; i++) {
      const q = list[i], x = q[0], y = q[1], rx = q[2], ry = q[3]
      slab(c, x - rx * 1.25, y - ry * 0.95, rx * 2.5, ry * 2, 0.05, '#2b1f4a', 0.024)
      curve(c, 0.022, '#ffffff', x - rx * 0.7, y, x - rx * 0.4, y - ry * 0.35, x, y - ry * 0.5)
    }
  },
  patch(c, { e }) {
    if (e.length < 2) return
    const q = e[1], x = q[0], y = q[1], rx = q[2], ry = q[3]
    curve(c, 0.022, ink, -0.36, y - 0.17, 0, y - 0.15, x, y)
    curve(c, 0.022, ink, x, y, 0.3, y - 0.02, 0.4, y - 0.07)
    disk(c, x, y + 0.01, rx * 1.15, ry * 1.2, '#2b1f4a', 0.02)
  },
  monocle(c, { e }) {
    const q = e[e.length - 1], x = q[0], y = q[1], rx = q[2], ry = q[3]
    oval(c, x, y, rx * 1.28, ry * 1.28)
    c.fillStyle = '#ffffff22'
    c.fill()
    c.lineWidth = 0.022
    c.strokeStyle = '#c98a1c'
    c.stroke()
    curve(c, 0.018, '#c98a1c', x + rx * 1.2, y + 0.05, x + rx * 1.6, y + 0.2, x + rx * 1.1, y + 0.32)
  },
  lashes(c, { e }) {
    c.beginPath()
    for (let i = 0; i < e.length; i++) {
      const q = e[i], x = q[0], y = q[1], rx = q[2], ry = q[3]
      for (let a = -0.5; a <= 0.5; a += 0.5) {
        const u = -Math.PI / 2 + a, co = Math.cos(u), si = Math.sin(u)
        c.moveTo(x + rx * 1.05 * co, y + ry * 1.05 * si)
        c.quadraticCurveTo(x + rx * 1.2 * co, y + ry * 1.25 * si, x + rx * 1.42 * co, y + ry * 1.42 * si)
      }
    }
    c.lineWidth = 0.02
    c.strokeStyle = ink
    c.stroke()
  },
  tache(c, { m }) {
    const x = m[0], y = m[1], w = Math.min(m[2], 0.12)
    c.beginPath()
    c.moveTo(x, y - 0.045)
    c.bezierCurveTo(x + w * 0.5, y - 0.09, x + w * 1.2, y - 0.02, x + w * 1.45, y - 0.065)
    c.bezierCurveTo(x + w * 1.2, y + 0.03, x + w * 0.4, y + 0.02, x, y - 0.012)
    c.bezierCurveTo(x - w * 0.4, y + 0.02, x - w * 1.2, y + 0.03, x - w * 1.45, y - 0.065)
    c.bezierCurveTo(x - w * 1.2, y - 0.02, x - w * 0.5, y - 0.09, x, y - 0.045)
    cap(c, ink, 0)
  },
  walrus(c, { m }) {
    const x = m[0], y = m[1]
    for (let s = -1; s <= 1; s += 2) {
      c.beginPath()
      c.moveTo(x, y - 0.06)
      c.quadraticCurveTo(x + s * 0.17, y - 0.08, x + s * 0.17, y + 0.06)
      c.quadraticCurveTo(x + s * 0.08, y, x, y - 0.005)
      c.closePath()
      cap(c, '#b0713f', 0.018)
    }
  },
  beard(c, { m: [x, y] }) {
    for (const [i, h] of [0.09, 0.14, 0.17, 0.14, 0.09].entries()) poly(c, [x + (i - 2) * 0.062 - 0.04, y + 0.07, x + (i - 2) * 0.062, y + 0.07 + h, x + (i - 2) * 0.062 + 0.04, y + 0.07], '#7a4630', 0.016)
  },
  buck(c, { m }) {
    const x = m[0], y = m[1] + 0.012
    slab(c, x - 0.045, y, 0.043, 0.065, 0.01, white, 0.016)
    slab(c, x + 0.002, y, 0.043, 0.065, 0.01, white, 0.016)
  },
  fangs(c, { m: [x, y, w] }) {
    for (const s of [-1, 1]) poly(c, [x + s * w * 0.55 - 0.02, y + 0.01, x + s * w * 0.55 + 0.02, y + 0.01, x + s * w * 0.55, y + 0.075], white, 0.014)
  },
  gum(c, { m, t, p }) {
    // Blows, pops, starts again.
    const u = (t * 0.28) % 1, r = u < 0.7 ? 0.03 + 0.11 * Math.sin((u / 0.7) * 1.57) : 0
    if (p.mo > 0.35 || !r) return
    const x = m[0] + 0.02, y = m[1] + 0.02
    disk(c, x, y, r, r * 0.95, '#ff8fc4', 0.02)
    disk(c, x - r * 0.35, y - r * 0.35, r * 0.2, r * 0.14, white, 0)
  },
  pipe(c, { m, t, p }) {
    if (p.mo > 0.6) return
    const x = m[0], y = m[1], w = m[2]
    c.beginPath()
    c.moveTo(x + w * 0.7, y + 0.01)
    c.quadraticCurveTo(x + w + 0.09, y + 0.05, x + w + 0.12, y)
    c.lineWidth = 0.05
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 0.022
    c.strokeStyle = '#b0713f'
    c.stroke()
    slab(c, x + w + 0.08, y - 0.075, 0.09, 0.09, 0.02, '#b0713f', 0.02)
    // Soap bubbles; nobody smokes indoors.
    for (let o = 0; o <= 0.5; o += 0.5) {
      const u = (t * 0.5 + o) % 1, r = 0.018 + 0.03 * u
      disk(c, x + w + 0.125 + 0.05 * Math.sin(u * 8 + o * 9), y - 0.1 - 0.26 * u, r, r, '#cfefff', 0.012)
    }
  },
  clown(c, { e, m }) {
    const y = e.length === 1 ? m[1] - 0.075 : (e[0][1] + m[1]) / 2 + 0.02
    disk(c, m[0], y, 0.052, 0.05, '#ff3d4e', 0.02)
    disk(c, m[0] - 0.018, y - 0.018, 0.012, 0.01, white, 0)
  },
  snout(c, { e, m, own }) {
    if (e.length === 1) return
    const y = (e[0][1] + m[1]) / 2 + 0.01
    disk(c, m[0], y, 0.07, 0.045, own, 0.022)
    for (let s = -1; s <= 1; s += 2) disk(c, m[0] + s * 0.025, y, 0.011, 0.016, ink, 0)
  },
  long(c, { e, m, own }) {
    if (e.length === 1) return
    const y = (e[0][1] + m[1]) / 2
    c.beginPath()
    c.moveTo(m[0] - 0.02, y - 0.06)
    c.quadraticCurveTo(m[0] + 0.12, y + 0.02, m[0] + 0.09, y + 0.05)
    c.quadraticCurveTo(m[0] + 0.02, y + 0.07, m[0] - 0.02, y + 0.035)
    cap(c, own, 0.022)
  },
  earrings(c, { t }) {
    for (let s = -1; s <= 1; s += 2) {
      const y = 0.16 + 0.004 * Math.sin(t * 5 + s)
      oval(c, s * 0.42, y, 0.042, 0.05)
      c.lineWidth = 0.042
      c.strokeStyle = ink
      c.stroke()
      c.lineWidth = 0.018
      c.strokeStyle = '#ffc629'
      c.stroke()
    }
  },
  lipstick(c, { m, p }) {
    if (p.mo > 0.12) return
    const x = m[0], y = m[1], w = m[2]
    c.beginPath()
    c.moveTo(x - w * 0.6, y + 0.01)
    c.quadraticCurveTo(x - w * 0.25, y - 0.055, x, y - 0.015)
    c.quadraticCurveTo(x + w * 0.25, y - 0.055, x + w * 0.6, y + 0.01)
    c.quadraticCurveTo(x, y + 0.085, x - w * 0.6, y + 0.01)
    c.closePath()
    cap(c, '#ff2f55', 0.018)
    curve(c, 0.014, ink, x - w * 0.5, y + 0.01, x, y + 0.03 * p.mc, x + w * 0.5, y + 0.01)
  },
}

// Held in one glove. The glove's palm is at the origin.
const hobbies = {
  mug(c, t, a) {
    c.beginPath()
    c.arc(0.09, -0.04, 0.05, -1.4, 1.4)
    c.lineWidth = 0.022
    c.strokeStyle = ink
    c.stroke()
    slab(c, -0.085, -0.13, 0.17, 0.17, 0.03, a, 0.024)
    c.beginPath()
    for (let s = -1; s <= 1; s += 2) {
      c.moveTo(s * 0.03, -0.16)
      c.quadraticCurveTo(s * 0.03 + 0.03 * Math.sin(t * 3 + s), -0.21, s * 0.03, -0.26)
    }
    c.lineWidth = 0.014
    c.strokeStyle = white
    c.stroke()
  },
  phone(c, t) {
    slab(c, -0.055, -0.16, 0.11, 0.19, 0.022, '#2b1f4a', 0.02)
    c.fillStyle = Math.sin(t * 1.7) > 0 ? '#8fd8ff' : '#ffd1e6'
    c.fillRect(-0.038, -0.138, 0.076, 0.135)
  },
  paper(c) {
    poly(c, [-0.17, -0.13, 0, -0.1, 0, 0.08, -0.17, 0.05], white, 0.02)
    poly(c, [0.17, -0.13, 0, -0.1, 0, 0.08, 0.17, 0.05], white, 0.02)
    for (const s of [-1, 1]) for (const y of [-0.075, -0.035, 0.005]) curve(c, 0.012, ink, s * 0.03, y + 0.015, s * 0.08, y + 0.005, s * 0.14, y - 0.005)
  },
  cone(c) {
    poly(c, [-0.06, -0.1, 0.06, -0.1, 0, 0.08], '#e0a050', 0.02)
    disk(c, -0.035, -0.14, 0.055, 0.055, '#ff8fb8', 0.02)
    disk(c, 0.035, -0.14, 0.055, 0.055, '#8fe0c0', 0.02)
    disk(c, 0, -0.2, 0.055, 0.055, white, 0.02)
  },
  yoyo(c, t, a) {
    const y = 0.1 + 0.2 * Math.abs(Math.sin(t * 2.6))
    line(c, 0.012, ink, 0, 0, 0, y)
    disk(c, 0, y, 0.06, 0.06, a, 0.022)
    disk(c, 0, y, 0.02, 0.02, white, 0)
  },
  lolly(c, t, a) {
    line(c, 0.024, white, 0, 0.03, 0, -0.1)
    disk(c, 0, -0.17, 0.085, 0.085, a, 0.022)
    c.beginPath()
    for (let i = 0; i < 16; i++) c.lineTo((i / 16) * 0.07 * Math.cos(i * 0.7 + t), -0.17 + (i / 16) * 0.07 * Math.sin(i * 0.7 + t))
    c.lineWidth = 0.016
    c.strokeStyle = white
    c.stroke()
  },
  flag(c, t, a) {
    line(c, 0.024, ink, 0, 0.05, 0, -0.27)
    c.beginPath()
    c.moveTo(0, -0.27)
    for (let i = 1; i <= 5; i++) c.lineTo(i * 0.045, -0.27 + 0.02 * Math.sin(t * 7 - i))
    for (let i = 5; i >= 0; i--) c.lineTo(i * 0.045, -0.13 + 0.02 * Math.sin(t * 7 - i))
    c.closePath()
    cap(c, a, 0.02)
  },
  maraca(c, t, a) {
    c.rotate(0.35 * Math.sin(t * 13))
    c.beginPath(); c.moveTo(0, 0.04); c.lineTo(0, -0.08)
    c.lineWidth = 0.045; c.strokeStyle = ink; c.stroke()
    c.lineWidth = 0.02; c.strokeStyle = '#d9a566'; c.stroke()
    disk(c, 0, -0.17, 0.075, 0.095, a, 0.022)
    curve(c, 0.02, white, -0.06, -0.17, 0, -0.14, 0.06, -0.17)
  },
  balloon(c, t, a, b, w) {
    const x = 0.05 * Math.sin(t * 1.4) + 0.12 * w
    curve(c, 0.012, ink, 0, 0, x * 0.2, -0.12, x, -0.24)
    disk(c, x, -0.34, 0.095, 0.115, a, 0.022)
    disk(c, x - 0.035, -0.38, 0.018, 0.028, white, 0)
  },
  sandwich(c) {
    poly(c, [-0.11, 0.02, 0.11, 0.02, 0, -0.13], '#ffe0b0', 0.02)
    curve(c, 0.03, '#8fd14f', -0.09, 0.03, 0, 0.055, 0.09, 0.03)
  },
}
const pool = { hats: Object.keys(hats), under: Object.keys(gear), front: Object.keys(front), hobbies: Object.keys(hobbies) }
const animHat = new Set(['nightcap', 'propeller', 'daisy', 'sprout', 'cat', 'halo', 'nest', 'fez', 'antennae', 'candle', 'plunger', 'tuft'])
const always = () => true, small = (f) => f.p.mo <= 0.7, shut = (f) => f.p.mo <= 0.3
// Front gear that keeps its shape: when it shows, and how far it has slid down.
const stiff = {
  glasses: [always], patch: [always], monocle: [always], beard: [always], clown: [always], snout: [always], long: [always], tache: [small], walrus: [small], fangs: [shut],
  lashes: [(f) => f.mode === 'eye' || f.mode === 'spiral'],
  // Pushed up now and then to have a look.
  shades: [always, (f) => -0.13 * clamp(Math.sin(f.t * 0.7) * 9 - 7.5)],
  buck: [shut, (f) => f.p.mc * 0.05],
}
const animFront = new Set(['shades', 'gum', 'pipe', 'earrings'])
const held = new Map(), slot = (k) => held.get(k) || (held.set(k, {}), held.get(k))

const roll = (seed, n) => {
  const x = Math.sin(seed * 9301.7 + n * 49.71) * 43758.5453
  return x - Math.floor(x)
}
const seen = new Map()
export function look(kind, seed) {
  const key = kind + seed
  let l = seen.get(key)
  if (l) return l
  if (seen.size > 500) seen.clear()
  const own = colors[kind], cloth = cloths[kind], of = (list, n) => list[Math.floor(roll(seed, n) * list.length)]
  l = seed
    ? { head: heads[kind][roll(seed, 1) < 0.4 ? 0 : 1 + Math.floor(roll(seed, 2) * 3)], hat: roll(seed, 3) < 0.44 ? of(pool.hats, 4) : '', under: roll(seed, 5) < 0.2 ? of(pool.under, 6) : '', front: roll(seed, 7) < 0.36 ? of(pool.front, 8) : '', skin: of(SKINS, 9), hobby: roll(seed, 10) < 0.45 ? of(pool.hobbies, 11) : '', a: of(cloth, 12), b: of(cloth, 13) }
    : { head: heads[kind][0], hat: '', under: '', front: '', skin: 0, hobby: '', a: bright[0], b: bright[1] }
  if (l.a === l.b) l.b = cloth[(cloth.indexOf(l.a) + 1) % cloth.length]
  // Stalks need the room a hat would take, and too much on one face hides it.
  if (l.head.stalks) (l.hat = ''), (l.front = stalkFront.has(l.front) ? l.front : '')
  l.own = own
  if (l.hat && !animHat.has(l.hat)) l.hatKeep = slot('h:' + l.hat + l.a + l.b)
  if (l.under && l.under !== 'scarf' && l.under !== 'mole') l.underKeep = slot('u:' + l.under + l.a)
  if (stiff[l.front]) l.frontKeep = {}
  l.anim = (!!l.hat && !l.hatKeep) || l.under === 'scarf' || animFront.has(l.front)
  seen.set(key, l)
  return l
}
const kit = { e: null, m: null, p: null, f: null, t: 0, a: '', b: '', own: '' }
const pack = (f, l) => ((kit.e = l.head.eyes), (kit.m = l.head.mouth), (kit.p = f.p), (kit.f = f), (kit.t = f.t), (kit.a = l.a), (kit.b = l.b), (kit.own = l.own), kit)
// Worn under the features.
export function dressUnder(c, kind, f, l) {
  if (l.head.stalks) for (const [x, y] of l.head.eyes) curve(c, 0.13, ink, x * 0.7, -0.22, x, -0.28, x, y), curve(c, 0.078, l.own, x * 0.7, -0.2, x, -0.28, x, y)
  if (l.underKeep) keep(c, l.underKeep, () => gear[l.under](c, pack(f, l)))
  else if (l.under) gear[l.under](c, pack(f, l))
}
export function dressOver(c, kind, f, l) {
  if (l.frontKeep) {
    const [shows, slides] = stiff[l.front], y = slides ? slides(f) : 0
    if (shows(f)) {
      if (y) c.translate(0, y)
      keep(c, l.frontKeep, () => front[l.front](c, pack(f, l)))
      if (y) c.translate(0, -y)
    }
  } else if (l.front) front[l.front](c, pack(f, l))
  if (!l.hat) return
  c.save()
  c.translate(0, crown[kind] + 0.07)
  if (l.hatKeep) keep(c, l.hatKeep, () => hats[l.hat](c, 0, l.a, l.b, 0, l.own))
  else hats[l.hat](c, f.t, l.a, l.b, clamp(f.wind || 0, -1.2, 1.2), l.own)
  c.restore()
}
export function hold(c, kind, seed, t, wind) {
  const l = look(kind, seed)
  if (l.hobby) hobbies[l.hobby](c, t, l.a, l.b, clamp(wind || 0, -1.2, 1.2))
}
export const wardrobe = { hats, gear, front, hobbies, heads }
