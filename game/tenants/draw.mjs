// Tenants on a 2D canvas, in cell units: ink, paper and halftone.
import { Body, M } from './soft.mjs'
import { TAU, clamp, colors, deep, heart, ink, mix, oval, paper, pink, star, white } from './ink.mjs'
import { dressOver, dressUnder, look } from './wardrobe.mjs'
import { guestHead, guestOver, guestUnder } from './costumes.mjs'
import { FIRST, families } from './families.mjs'
export * from './ink.mjs'

export const headOf = (kind, seed = 0) => (kind < FIRST ? look(kind, seed).head : guestHead(kind))

function eye(c, f, x, y, rx, ry, side, turn, way) {
  const { p } = f, pop = f.age < 0.22 ? 1 + 0.45 * Math.sin((f.age / 0.22) * Math.PI) - 0.6 * (1 - f.age / 0.22) : 1
  const s = p.big * pop
  rx *= s
  ry *= s
  c.lineWidth = 0.032
  c.strokeStyle = c.fillStyle = ink
  const m = f.mode
  if (m === 'happy' || m === 'sleep') {
    const k = m === 'happy' ? -1 : 1
    c.lineWidth = 0.036
    c.beginPath()
    c.moveTo(x - rx * 0.85, y - k * ry * 0.22)
    c.quadraticCurveTo(x, y + k * ry * 1.05, x + rx * 0.85, y - k * ry * 0.22)
    c.stroke()
    if (m === 'sleep') {
      c.lineWidth = 0.02
      c.beginPath()
      for (let i = -0.5; i <= 0.5; i += 0.5) {
        const a = Math.abs(i) * 0.3
        c.moveTo(x + i * rx, y + ry * (0.36 - a))
        c.lineTo(x + i * rx * 1.35, y + ry * (0.72 - a))
      }
      c.stroke()
    }
    return
  }
  if (m === 'squint' || m === 'cross') {
    c.lineWidth = 0.036
    c.beginPath()
    if (m === 'cross') {
      c.moveTo(x - rx * 0.62, y - ry * 0.62)
      c.lineTo(x + rx * 0.62, y + ry * 0.62)
      c.moveTo(x + rx * 0.62, y - ry * 0.62)
      c.lineTo(x - rx * 0.62, y + ry * 0.62)
    } else {
      const d = side || 1
      c.moveTo(x + d * rx * 0.75, y - ry * 0.6)
      c.lineTo(x - d * rx * 0.6, y)
      c.lineTo(x + d * rx * 0.75, y + ry * 0.6)
      if (!side) {
        c.moveTo(x - rx * 0.75, y - ry * 0.6)
        c.lineTo(x - rx * 0.05, y)
        c.lineTo(x - rx * 0.75, y + ry * 0.6)
      }
    }
    c.stroke()
    return
  }
  if (m === 'heart' || m === 'star') {
    const r = (rx < ry ? rx : ry) * (m === 'star' ? 1.4 : 1.12) * (1 + 0.09 * Math.sin(f.t * 11))
    m === 'star' ? star(c, x, y, r, 5, 0.5, -Math.PI / 2 + 0.2 * Math.sin(f.t * 4)) : heart(c, x, y, r)
    c.fillStyle = m === 'star' ? '#ffe45c' : '#ff3d6e'
    c.fill()
    c.stroke()
    oval(c, x - r * 0.3, y - r * 0.32, r * 0.15, r * 0.15)
    c.fillStyle = white
    c.fill()
    return
  }
  const lid = clamp(Math.max(p.lid + (side >= 0 ? Math.max(0, p.skew) : Math.max(0, -p.skew)), f.blink), 0, 1)
  const low = clamp(p.low, 0, 0.9)
  const tip = lid > 0.02 ? clamp(p.ba, -1, 1) * ry * 0.42 * (side || 0) * (1 - f.blink) : 0
  // Fully covered by the upper lid: no need to draw pupil or clip.
  if (lid >= 1 && tip === 0) {
    oval(c, x, y, rx, ry)
    c.fillStyle = turn
    c.fill()
    c.lineWidth = 0.03
    c.stroke()
    return
  }
  oval(c, x, y, rx, ry)
  c.fillStyle = white
  c.fill()
  let r = 0, dx = 0, dy = 0, clip = true
  if (m !== 'spiral') {
    const mr = rx < ry ? rx : ry
    r = mr * 0.58 * p.pupil
    dx = f.x * way * Math.max(0, rx - r * 0.85)
    dy = f.y * Math.max(0, ry - r * 0.85)
    if (lid <= 0.02 && low <= 0.02 && r < mr) {
      const a = 1 - r / mr, ex = dx / rx, ey = dy / ry
      if (ex * ex + ey * ey <= a * a) clip = false
    }
  }
  if (clip) {
    c.save()
    c.clip()
  }
  if (m === 'spiral') {
    c.lineWidth = 0.022
    c.beginPath()
    const mr = rx > ry ? rx : ry
    for (let i = 0; i < 40; i++) {
      const a = i * 0.42 + f.t * 9 * (side || 1), q = (i / 40) * mr
      c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a))
    }
    c.stroke()
  } else {
    const px = x + dx, py = y + dy
    oval(c, px, py, r, r)
    c.fillStyle = ink
    c.fill()
    oval(c, px - r * 0.34, py - r * 0.38, r * 0.3, r * 0.3)
    c.fillStyle = white
    c.fill()
    if (p.pupil > 1.15) {
      oval(c, px + r * 0.38, py + r * 0.36, r * 0.17, r * 0.17)
      c.fill()
    }
  }
  // Lids wear the skin's color. Only the visible curved edge is stroked.
  if (lid > 0.02 || low > 0.02) {
    c.strokeStyle = ink
    c.fillStyle = turn
    c.lineWidth = 0.026
    c.lineCap = 'butt'
    if (lid > 0.02) {
      const h = y - ry + 2 * ry * lid
      c.beginPath()
      c.moveTo(x - rx * 1.2, y - ry * 1.3)
      c.lineTo(x + rx * 1.2, y - ry * 1.3)
      c.lineTo(x + rx * 1.2, h - tip)
      c.quadraticCurveTo(x, h + ry * 0.16, x - rx * 1.2, h + tip)
      c.closePath()
      c.fill()
      c.beginPath()
      c.moveTo(x + rx * 1.2, h - tip)
      c.quadraticCurveTo(x, h + ry * 0.16, x - rx * 1.2, h + tip)
      c.stroke()
    }
    if (low > 0.02) {
      const h = y + ry - 2 * ry * low
      c.beginPath()
      c.moveTo(x - rx * 1.2, y + ry * 1.3)
      c.lineTo(x + rx * 1.2, y + ry * 1.3)
      c.lineTo(x + rx * 1.2, h + ry * 0.2)
      c.quadraticCurveTo(x, h - ry * 0.25, x - rx * 1.2, h + ry * 0.2)
      c.closePath()
      c.fill()
      c.beginPath()
      c.moveTo(x + rx * 1.2, h + ry * 0.2)
      c.quadraticCurveTo(x, h - ry * 0.25, x - rx * 1.2, h + ry * 0.2)
      c.stroke()
    }
    c.lineCap = 'round'
  }
  if (clip) c.restore()
  oval(c, x, y, rx, ry)
  c.lineWidth = 0.03
  c.stroke()
}

// Lips as [x, y, …], reused by every mouth.
const N = 11, up = new Float64Array(N * 2 + 2), down = new Float64Array(N * 2 + 2), mid = new Float64Array(N * 2 + 2), mid2 = new Float64Array(N * 2 + 2)
const trace = (c, list) => {
  for (let i = 0; i < list.length; i += 2) c.lineTo(list[i], list[i + 1])
}
// Between two lines, on a pen or a plain canvas.
function band(c, a, b, k = a.length / 2) {
  if (c.band) return c.band(a, b, k)
  c.beginPath()
  for (let i = 0; i < k * 2; i += 2) c.lineTo(a[i], a[i + 1])
  for (let i = k * 2 - 2; i >= 0; i -= 2) c.lineTo(b[i], b[i + 1])
  c.fill()
}
function mouth(c, f, m) {
  let x = m[0], y = m[1], w = m[2]
  const { p } = f, open = Math.max(0, p.mo), curve = p.mc * 0.055
  x += p.mx * 0.12
  y += p.my + 0.012
  w *= Math.max(0.2, p.mw)
  c.strokeStyle = ink
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = 0.032
  const rise = p.ms * 0.045
  if (open < 0.07) {
    c.beginPath()
    if (Math.abs(p.wob) < 0.005) {
      c.moveTo(x - w, y - curve + rise)
      c.quadraticCurveTo(x, y + 3 * curve, x + w, y - curve - rise)
    } else {
      const h = open * 0.15, round = clamp(p.round), upK = h * mix(0.18, 0.5, round)
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * 2 - 1, k = 1 - u * u, bulge = round ? mix(k, Math.sqrt(Math.max(0, k)), round) : k
        const line = y + curve * (k - 0.5) * 2 - u * rise + p.wob * 0.014 * Math.sin(u * 9 + f.t * 13)
        c.lineTo(x + u * w, line - upK * bulge)
      }
    }
    c.stroke()
    if (p.tongue > 0.4 && p.lick > 0.3) tongue(c, x + w * 0.35, y + curve * 0.5, 0.035 + 0.012 * p.lick, 0.05 * p.lick, f)
    return
  }
  const h = open * 0.15, round = clamp(p.round), upK = h * mix(0.18, 0.5, round), dnK = h * mix(0.95, 0.6, round), wob = p.wob * 0.014
  // Ends lift with a smile; round mouths let the corners go vertical.
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1, k = 1 - u * u, bulge = round ? mix(k, Math.sqrt(Math.max(0, k)), round) : k
    const line = y + curve * (k - 0.5) * 2 - u * rise + (wob ? wob * Math.sin(u * 9 + f.t * 13) : 0)
    up[i * 2] = down[i * 2] = mid[i * 2] = x + u * w
    up[i * 2 + 1] = line - upK * bulge
    down[i * 2 + 1] = line + dnK * bulge
  }
  c.fillStyle = p.grit > 0.5 ? white : '#5c1030'
  band(c, up, down)
  // What is inside stays between the lips.
  if (p.grit > 0.5) {
    c.lineWidth = 0.016
    c.lineCap = 'butt'
    c.beginPath()
    for (let i = 1; i < N; i += 2) {
      c.moveTo(up[i * 2], up[i * 2 + 1])
      c.lineTo(down[i * 2], down[i * 2 + 1])
    }
    for (let i = 0; i <= N; i++) i ? c.lineTo(up[i * 2], (up[i * 2 + 1] + down[i * 2 + 1]) / 2) : c.moveTo(up[0], (up[1] + down[1]) / 2)
    c.stroke()
    c.lineCap = 'round'
  } else {
    if (p.tongue > 0.05) {
      const ty = y + h + Math.abs(curve) + 0.012, ry = h * 0.62 * Math.min(1, p.tongue + 0.2), invW = 1 / (w * 0.72)
      let k = 0
      for (let i = 0; i <= N; i++) {
        const px = up[i * 2], u = (px - x) * invW, u2 = u * u
        const my = u2 > 1 ? down[i * 2 + 1] : clamp(ty - ry * Math.sqrt(1 - u2), up[i * 2 + 1], down[i * 2 + 1])
        if (u2 <= 1 || (i > 0 && ((up[(i - 1) * 2] - x) * invW) ** 2 <= 1) || (i < N && ((up[(i + 1) * 2] - x) * invW) ** 2 <= 1)) {
          mid[k * 2] = mid2[k * 2] = px
          mid[k * 2 + 1] = my
          mid2[k * 2 + 1] = down[i * 2 + 1]
          k++
        }
      }
      if (k > 1) (c.fillStyle = pink), band(c, mid, mid2, k)
    }
    if (p.teeth > 0.3) {
      for (let i = 0; i <= N; i++) (mid[i * 2] = up[i * 2]), (mid[i * 2 + 1] = Math.min(up[i * 2 + 1] + h * 0.34 * p.teeth, down[i * 2 + 1]))
      c.fillStyle = white
      band(c, up, mid)
    }
  }
  c.beginPath()
  trace(c, up)
  for (let i = N * 2; i >= 0; i -= 2) c.lineTo(down[i], down[i + 1])
  c.closePath()
  c.lineWidth = 0.032
  c.stroke()
  if (p.lick > 0.3 && p.tongue > 0.4) tongue(c, x + w * 0.15, y + h * 0.55, w * 0.42, 0.11 * p.lick, f)
}
function tongue(c, x, y, w, l, f) {
  const sway = 0.02 * Math.sin(f.t * 8)
  c.beginPath()
  c.moveTo(x - w, y)
  c.bezierCurveTo(x - w * 1.1 + sway, y + l * 1.35, x + w * 1.1 + sway, y + l * 1.35, x + w, y)
  c.closePath()
  c.fillStyle = pink
  c.fill()
  c.lineWidth = 0.024
  c.stroke()
  c.lineWidth = 0.014
  c.beginPath()
  c.moveTo(x, y + l * 0.1)
  c.lineTo(x + sway * 0.6, y + l * 0.65)
  c.stroke()
}

// tint: the color of a guest who changes it.
export function drawFace(c, kind, f, seed = 0, tint = colors[kind]) {
  const guest = kind >= FIRST, wear = guest ? null : look(kind, seed), head = guest ? guestHead(kind) : wear.head, { p } = f
  const jit = f.now.shake * 0.013, jx = jit ? jit * Math.sin(f.t * 71) : 0, jy = jit ? jit * Math.sin(f.t * 83 + 1) : 0
  c.save()
  if (jx || jy || p.nod) c.translate(jx, jy + p.nod)
  if (p.tilt) c.rotate(p.tilt * 0.9)
  c.lineCap = c.lineJoin = 'round'
  guest ? guestUnder(c, kind, f) : dressUnder(c, kind, f, wear)
  if (p.blush > 0.05 || p.puff > 0.05) {
    const r = 0.055 + 0.05 * clamp(p.puff, 0, 1.4), cy = head.mouth[1] - 0.045, fill = families[kind]?.blush || '#ff7d92', a0 = clamp(Math.max(p.blush * 0.75, p.puff * 0.5), 0, 0.85), a1 = clamp(p.puff * 1.2)
    for (let s = -1; s <= 1; s += 2) {
      const bx = head.mouth[0] + s * (0.215 + 0.02 * p.puff)
      oval(c, bx, cy, r * 1.15, r)
      c.fillStyle = fill
      c.globalAlpha = a0
      c.fill()
      if (p.puff > 0.1) {
        c.globalAlpha = a1
        c.strokeStyle = ink
        c.lineWidth = 0.022
        c.beginPath()
        c.arc(bx, cy, r * 1.05, s > 0 ? -1.1 : Math.PI - 1.1, s > 0 ? 1.1 : Math.PI + 1.1)
        c.stroke()
      }
      c.globalAlpha = 1
    }
  }
  mouth(c, f, head.mouth)
  const eyes = head.eyes, n = eyes.length, lift = kind ? 0 : -0.035 * clamp(p.mo), lidInk = head.lid || tint, lashes = head.lashes && (f.mode === 'eye' || f.mode === 'spiral')
  for (let i = 0; i < n; i++) {
    const e = eyes[i], x = e[0], y = e[1] + lift, rx = e[2], ry = e[3]
    const side = Math.abs(x) < 0.05 ? 0 : x < 0 ? -1 : 1
    eye(c, f, x, y, rx, ry, side, lidInk, head.apart && i ? -1 : 1)
    if (lashes) {
      c.strokeStyle = ink
      c.lineWidth = 0.02
      c.beginPath()
      for (let a = -0.5; a <= 0.5; a += 0.5) {
        const u = -Math.PI / 2 + a, co = Math.cos(u), si = Math.sin(u)
        c.moveTo(x + rx * 1.05 * co, y + ry * 1.05 * si)
        c.lineTo(x + rx * 1.42 * co, y + ry * 1.42 * si)
      }
      c.stroke()
    }
  }
  const bv = clamp(p.bv)
  if (bv > 0.05) {
    c.strokeStyle = ink
    c.globalAlpha = bv
    c.lineWidth = kind === 2 ? 0.05 : kind === 4 ? 0.022 : 0.034
    const lidded = clamp(p.by, -0.5, 1.3) * 0.045, flat = 1 - Math.abs(clamp(p.ba, -1, 1))
    if (kind === 0 || kind === 2) {
      // One brow for the cyclops and one for the grump.
      const top = eyes[0], w = head.brow * (kind === 2 ? 1.75 : 1), y = top[1] - top[3] * p.big - 0.028 - lidded + lift + (kind === 2 ? 0.02 : 0)
      const dip = p.ba * 0.055, tip = p.bs * 0.04
      c.beginPath()
      c.moveTo(-w, y - dip * 0.6 + tip)
      c.quadraticCurveTo(0, y + dip * 1.7 - flat * 0.035, w, y - dip * 0.6 - tip)
      c.stroke()
    } else if (!(kind === 1 && p.ba <= 0 && p.by < 0.5)) {
      c.beginPath()
      for (let i = 0, m = n < 2 ? n : 2; i < m; i++) {
        const e = eyes[i], x = e[0], y0 = e[1], rx = e[2], ry = e[3]
        const s = i ? 1 : -1, y = y0 - ry * p.big - (head.lashes ? 0.055 : 0.03) - lidded - (s > 0 ? p.bs : -p.bs) * 0.022
        c.moveTo(x - s * rx * 0.9, y + p.ba * 0.04)
        c.quadraticCurveTo(x, y - 0.028 * flat, x + s * rx * 0.9, y - p.ba * 0.04)
      }
      c.stroke()
    }
    c.globalAlpha = 1
  }
  guest ? guestOver(c, kind, f) : dressOver(c, kind, f, wear)
  if (p.tear > 0.1)
    for (let i = 0, m = n < 2 ? n : 2; i < m; i++) {
      const e = eyes[i], u = (f.t * 1.6 + i * 0.5) % 1, s = i || n === 1 ? 1 : -1
      drop(c, e[0] + s * e[2] * 0.9, e[1] + e[3] * 0.7 + u * 0.17, 0.032 * p.tear * (1 - u * 0.4), '#8fd8ff')
    }
  if (p.sweat > 0.1) {
    const u = (f.t * 0.8) % 1
    drop(c, 0.27, -0.24 + u * 0.12, 0.036 * p.sweat * Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.1)), '#8fd8ff')
  }
  c.restore()
  if (f.now.mark) mark(c, f)
}
function drop(c, x, y, r, color) {
  if (r < 0.004) return
  c.beginPath()
  c.moveTo(x, y - r * 1.9)
  c.quadraticCurveTo(x + r * 1.2, y - r * 0.2, x + r, y + r * 0.3)
  c.arc(x, y + r * 0.25, r, 0, Math.PI)
  c.quadraticCurveTo(x - r * 1.2, y - r * 0.2, x, y - r * 1.9)
  c.fillStyle = color
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 0.016
  c.stroke()
}
const markOpt = { fill: white, line: 0.25, middle: false }
function markWord(c, s, x, y, size, a = 0, fill = white) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  if (c.write) {
    markOpt.fill = fill
    c.write(s, 0, 0, size, markOpt)
    return c.restore()
  }
  c.scale(size / 40, size / 40)
  c.font = "400 40px 'Bangers'"
  c.textAlign = 'center'
  c.lineWidth = 10
  c.strokeText(s, 0, 0)
  c.fillStyle = fill
  c.fillText(s, 0, 0)
  c.restore()
}
// Comic marks that drift off the head.
function mark(c, f) {
  const m = f.now.mark
  if (!m) return
  const { t } = f
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.fillStyle = white
  c.strokeStyle = ink
  if (m === 'zzz' || m === 'note' || m === 'heart' || m === 'puff' || m === 'steam')
    for (let o = 0; o <= 0.5; o += 0.5) {
      const u = (t * 0.55 + o) % 1, x = 0.22 + 0.13 * u + 0.03 * Math.sin(u * 9), y = -0.22 - 0.28 * u
      c.globalAlpha = Math.sqrt(Math.sin(Math.PI * u))
      if (m === 'zzz') markWord(c, 'Z', x, y, 0.12 + 0.1 * u, 0.2)
      if (m === 'note') markWord(c, o ? '♪' : '♫', x, y, 0.2, 0.2 * Math.sin(u * 12), '#ffe45c')
      if (m === 'heart') {
        heart(c, x, y, 0.045 + 0.02 * u)
        c.fillStyle = '#ff3d6e'
        c.lineWidth = 0.022
        c.stroke()
        c.fill()
      }
      if (m === 'puff' || m === 'steam')
        for (let s = m === 'steam' ? -1 : 1; s <= 1; s += 2) {
          oval(c, s * (0.24 + 0.17 * u), (m === 'steam' ? -0.2 : 0.14) - 0.09 * u, 0.03 + 0.035 * u, 0.026 + 0.03 * u)
          c.fillStyle = white
          c.lineWidth = 0.018
          c.fill()
          c.stroke()
        }
    }
  c.globalAlpha = 1
  if (m === 'bang') markWord(c, '!', 0.25, -0.2 - 0.03 * Math.abs(Math.sin(t * 9)), 0.27, 0.2, '#ffe45c')
  if (m === 'what') markWord(c, '?', 0.27, -0.2, 0.25, 0.15 + 0.1 * Math.sin(t * 4), '#ffe45c')
  if (m === 'dots') for (let i = 0; i < 3; i++) if ((t * 2.4) % 4 > i) (oval(c, 0.2 + i * 0.075, -0.33 - i * 0.02, 0.026, 0.026), (c.lineWidth = 0.026), c.stroke(), c.fill())
  if (m === 'vein') {
    c.translate(0.24, -0.24)
    const s = 1 + 0.15 * Math.sin(t * 14)
    c.scale(s, s)
    c.strokeStyle = '#ff2b4e'
    c.lineWidth = 0.028
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      c.beginPath()
      c.moveTo(0.02, 0.075)
      c.quadraticCurveTo(0.02, 0.02, 0.075, 0.02)
      c.stroke()
    }
  }
  if (m === 'stars')
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i * TAU) / 3
      star(c, 0.3 * Math.cos(a), -0.36 + 0.07 * Math.sin(a), 0.052)
      c.fillStyle = '#ffe45c'
      c.lineWidth = 0.024
      c.stroke()
      c.fill()
    }
  if (m === 'shine') for (let s = -1; s <= 1; s += 2) (star(c, s * 0.29, -0.23, 0.05 * (1 + 0.3 * Math.sin(t * 6 + s)), 4, 0.3), (c.lineWidth = 0.018), c.stroke(), c.fill())
  c.restore()
}

// Whole tenants for the scenery, printed like the ones on the board.
const outline = (kind) => {
  const { q } = new Body(kind, 0, 0), path = new Path2D()
  const at = (i) => [q[(i % M) * 2], q[(i % M) * 2 + 1]]
  for (let i = 0; i < M; i++) {
    const [ax, ay] = at(i), [bx, by] = at(i + 1)
    i ? path.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2) : path.moveTo((ax + bx) / 2, (ay + by) / 2)
  }
  const [ax, ay] = at(0), [bx, by] = at(1)
  path.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2)
  path.closePath()
  return path
}
const prints = {}
export function print(kind, size = prints[kind]?.width || 256) {
  const s = (prints[kind] ??= document.createElement('canvas'))
  if (s.width === size) return s
  const c = s.getContext('2d'), path = outline(kind)
  s.width = s.height = size
  c.translate(size / 2, size / 2)
  c.scale(size / 1.1, size / 1.1)
  c.fillStyle = colors[kind]
  c.fill(path)
  c.save()
  c.clip(path)
  tone(c, -0.55, -0.55, 0.55, 0.55, 0.062, deep[kind], (x, y) => clamp((x * 0.5 + y * 0.8) * 1.7 - 0.12))
  tone(c, -0.55, -0.55, 0.55, 0.55, 0.062, white, (x, y) => clamp((-x * 0.55 - y * 0.75) * 2.2 - 0.62))
  c.restore()
  c.strokeStyle = ink
  c.lineWidth = 0.045
  c.lineJoin = 'round'
  c.stroke(path)
  return s
}
// Halftone dots over a box; f returns 0 … 1.
export function tone(c, x0, y0, x1, y1, step, color, f, angle = 0.5) {
  c.fillStyle = color
  const co = Math.cos(angle), si = Math.sin(angle), r = Math.hypot(x1 - x0, y1 - y0) / 2, mx = (x0 + x1) / 2, my = (y0 + y1) / 2
  c.beginPath()
  for (let u = -r; u < r; u += step)
    for (let v = -r; v < r; v += step) {
      const x = mx + u * co - v * si, y = my + u * si + v * co
      if (x < x0 - step || x > x1 + step || y < y0 - step || y > y1 + step) continue
      const k = Math.sqrt(f(x, y)) * step * 0.62
      if (k < step * 0.07) continue
      c.moveTo(x + k, y)
      c.arc(x, y, k, 0, TAU)
    }
  c.fill()
}
// Whether a tenant's face needs redrawing into its vertex cache.
export function faceDirty(f, kind, seed) {
  const { p, now } = f
  const dirty = f.dirty || f.moving || f.blink > 0 || f.wasBlink || f.age < 0.24 || f.drawnKind !== kind || f.drawnSeed !== seed || Math.abs(f.x - (f.dx ?? 9)) > 0.004 || Math.abs(f.y - (f.dy ?? 9)) > 0.004 || now.shake || now.talk || now.mark || f.mode === 'spiral' || f.mode === 'heart' || f.mode === 'star' || p.wob > 0.01 || p.tear > 0.1 || p.sweat > 0.1 || (p.lick > 0.3 && p.tongue > 0.4) || (kind < FIRST && look(kind, seed).anim)
  if (dirty) (f.dirty = false), (f.dx = f.x), (f.dy = f.y), (f.wasBlink = f.blink > 0), (f.drawnKind = kind), (f.drawnSeed = seed)
  return dirty
}
// x, y in pixels; size is the cell size in pixels. sx/sy squash around the feet.
export function drawTenant(c, kind, x, y, size, face, { seed = 0, sx = 1, sy = 1, turn = 0 } = {}) {
  c.save()
  c.translate(x, y)
  if (turn) c.rotate(turn)
  c.scale(size * sx, size * sy)
  c.lineCap = c.lineJoin = 'round'
  c.drawImage(print(kind), -0.55, -0.55, 1.1, 1.1)
  if (face) {
    const draw = () => drawFace(c, kind, face, seed)
    if (!c.show) draw()
    else if (faceDirty(face, kind, seed) || !c.show(face)) c.hold(face, draw)
  }
  c.restore()
}
// A plain family badge for goals.
export const badge = (c, kind, x, y, size) => c.drawImage(print(kind), x - size * 0.55, y - size * 0.55, size * 1.1, size * 1.1)
export function eyeball(c, x, y, r, turn, look = 0.35) {
  oval(c, x, y, r, r)
  c.fillStyle = white
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = r * 0.26
  c.stroke()
  const px = x + r * look * Math.cos(turn), py = y + r * look * Math.sin(turn)
  oval(c, px, py, r * 0.5, r * 0.5)
  c.fillStyle = ink
  c.fill()
  oval(c, px - r * 0.17, py - r * 0.19, r * 0.15, r * 0.15)
  c.fillStyle = white
  c.fill()
}
const writeOpt = { fill: paper, font: 'Bangers', align: 'center', line: 0.2, shade: '', glow: '' }, emptyOpt = {}
export function lettering(c, text, x, y, size, o = emptyOpt) {
  const fill = o.fill ?? paper, turn = o.turn ?? 0, font = o.font ?? 'Bangers', align = o.align ?? 'center', line = o.line ?? 0.2, shade = o.shade ?? '', glow = o.glow ?? ''
  if (c.write) {
    writeOpt.fill = fill; writeOpt.font = font; writeOpt.align = align; writeOpt.line = line; writeOpt.shade = shade; writeOpt.glow = glow
    if (!turn) return c.write(text + '', x, y, size, writeOpt)
    c.save(); c.translate(x, y); c.rotate(turn); c.write(text + '', 0, 0, size, writeOpt)
    return c.restore()
  }
  c.save()
  c.translate(x, y)
  if (turn) c.rotate(turn)
  c.font = `400 ${size}px '${font}'`
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (line) {
    c.lineWidth = size * line
    c.strokeStyle = ink
    if (shade) (c.fillStyle = ink), c.strokeText(text, size * 0.06, size * 0.08)
    c.strokeText(text, 0, 0)
  }
  c.fillStyle = fill
  c.fillText(text, 0, 0)
  c.restore()
}

// What the flash shows: a skull that fits the face, ribs, and something swallowed.
const bone = '#fff6cf', meals = [
  // Key, spring, fish, clock, duck.
  (c) => (c.arc(-0.07, 0, 0.045, 0, TAU), c.moveTo(-0.025, 0), c.lineTo(0.12, 0), c.lineTo(0.12, 0.045), c.moveTo(0.075, 0), c.lineTo(0.075, 0.04)),
  (c) => { for (let i = 0; i <= 12; i++) c.lineTo(-0.11 + i * 0.018, i % 2 ? -0.05 : 0.05) },
  (c) => (c.moveTo(-0.08, 0), c.lineTo(0.1, 0), c.moveTo(0.06, -0.05), c.lineTo(0.11, 0), c.lineTo(0.06, 0.05), [-0.03, 0, 0.03].forEach((x) => (c.moveTo(x, -0.045), c.lineTo(x, 0.045))), c.moveTo(-0.07, 0), c.arc(-0.1, 0, 0.032, 0, TAU)),
  (c) => (c.arc(0, 0, 0.075, 0, TAU), c.moveTo(0, -0.045), c.lineTo(0, 0), c.lineTo(0.035, 0.02)),
  (c) => (c.moveTo(-0.1, 0.01), c.quadraticCurveTo(-0.08, 0.07, 0, 0.065), c.quadraticCurveTo(0.09, 0.06, 0.1, -0.03), c.quadraticCurveTo(0.03, 0.01, -0.02, -0.01), c.moveTo(-0.02, -0.045), c.arc(-0.055, -0.045, 0.036, 0, TAU), c.moveTo(-0.09, -0.045), c.lineTo(-0.125, -0.035)),
]
export function xray(c, kind, seed) {
  const { eyes, mouth: [mx, my, mw] } = headOf(kind, seed)
  c.lineJoin = c.lineCap = 'round'
  c.fillStyle = c.strokeStyle = bone
  c.beginPath()
  for (const [x, y, rx, ry] of eyes) (c.moveTo(x + rx * 1.55, y), c.ellipse(x, y, rx * 1.55, ry * 1.5, 0, 0, TAU))
  c.roundRect(mx - mw * 1.05, my - 0.115, mw * 2.1, 0.13, 0.045)
  c.fill()
  c.fillStyle = '#26104d'
  c.beginPath()
  for (const [x, y, rx, ry] of eyes) (c.moveTo(x + rx, y), c.ellipse(x, y, rx, ry, 0, 0, TAU))
  for (const s of [-1, 1]) (c.moveTo(mx + s * 0.02, my - 0.075), c.lineTo(mx + s * 0.02 + 0.014, my - 0.045), c.lineTo(mx + s * 0.02 - 0.014, my - 0.045))
  c.fill()
  c.strokeStyle = '#26104d'
  c.lineWidth = 0.014
  c.beginPath()
  for (let i = -2; i <= 2; i++) (c.moveTo(mx + i * mw * 0.38, my - 0.03), c.lineTo(mx + i * mw * 0.38, my + 0.015))
  c.stroke()
  c.strokeStyle = bone
  c.lineWidth = 0.026
  c.beginPath()
  for (const s of [-1, 1]) for (const [y, w] of [[my + 0.06, 0.2], [my + 0.11, 0.17]]) (c.moveTo(mx + s * 0.03, y), c.quadraticCurveTo(mx + s * w, y - 0.02, mx + s * w * 1.1, y + 0.05))
  c.stroke()
  c.save()
  c.translate(mx, Math.min(0.31, my + 0.13))
  c.rotate((seed - 0.5) * 2)
  c.strokeStyle = '#7dffe0'
  c.lineWidth = 0.022
  c.beginPath()
  meals[Math.floor(seed * 991) % meals.length](c)
  c.stroke()
  c.restore()
}

// Fill the area, anchored to its lower edge.
export function cover(c, img, v, down = 0) {
  const s = Math.max(v.w / img.width, v.h / img.height), w = v.w / s, y = Math.max(0, img.height - (v.h + down) / s), h = Math.min(v.h / s, img.height - y)
  c.drawImage(img, (img.width - w) / 2, y, w, h, v.x, v.y + v.h + down - (img.height - y) * s, v.w, h * s)
}
export const spring = (o, k, goal, stiff, damp, dt) => {
  o[k + 'v'] = (o[k + 'v'] || 0) + ((goal - o[k]) * stiff - (o[k + 'v'] || 0) * damp) * dt
  o[k] += o[k + 'v'] * dt
}
const textOpt = { fill: ink, font: 'Bangers', align: 'center', line: 0, shade: '', glow: '', turn: 0 }
export const text = (c, s, x, y, size, o = emptyOpt) => {
  textOpt.fill = o.fill ?? ink
  textOpt.font = o.font ?? 'Bangers'
  textOpt.align = o.align ?? 'center'
  textOpt.line = o.line ?? 0
  textOpt.shade = o.shade ?? ''
  textOpt.glow = o.glow ?? ''
  textOpt.turn = o.turn ?? 0
  return lettering(c, s, x, y, size, textOpt)
}
