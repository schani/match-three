// Rubber-hose arms. They grow when there is something to do and shrink away afterwards.
import { clamp, colors, ink, mix, white } from './draw.mjs'
import { FIRST } from './families.mjs'
import { hold, look } from './wardrobe.mjs'
const TAU = Math.PI * 2, cover = new Set(['scared', 'brace', 'uhoh', 'peek']), cheeks = new Set(['shock', 'scream', 'gulp', 'worry']), rage = new Set(['angry', 'fume', 'frown'])
const up = new Set(['yawn', 'stretch']), cheer = new Set(['whee', 'laugh', 'starry']), hug = new Set(['cuddle', 'smitten', 'kiss', 'love'])

let drawn
// Three gloves, drawn once: open, fist, point. The wrist is at the origin, fingers toward +x.
export function gloves() {
  return (drawn ??= [0, 1, 2].map((k) => {
    const s = document.createElement('canvas'), c = s.getContext('2d')
    s.width = s.height = 128
    c.translate(28, 64)
    c.scale(64, 64)
    c.lineJoin = c.lineCap = 'round'
    const parts = () => {
      c.beginPath()
      c.ellipse(0.52, 0, 0.42, 0.4, 0, 0, TAU)
      const f = k === 1 ? [[0.86, -0.24, 0.17], [0.92, 0, 0.17], [0.86, 0.24, 0.17]] : k === 2 ? [[0.95, -0.2, 0.15], [1.15, -0.2, 0.15], [0.86, 0.08, 0.16], [0.8, 0.27, 0.15]] : [[1.02, -0.32, 0.17], [1.18, -0.02, 0.17], [1.04, 0.28, 0.17]]
      for (const [x, y, r] of f) (c.moveTo(x + r, y), c.arc(x, y, r, 0, TAU))
      c.moveTo(0.62, -0.5)
      c.ellipse(k === 1 ? 0.62 : 0.42, -0.5, 0.24, 0.15, k === 1 ? 0.3 : -0.6, 0, TAU)
    }
    parts()
    c.strokeStyle = ink
    c.lineWidth = 0.24
    c.stroke()
    parts()
    c.fillStyle = white
    c.fill()
    c.fillStyle = white
    c.lineWidth = 0.11
    c.beginPath()
    c.roundRect(-0.1, -0.3, 0.24, 0.6, 0.1)
    c.fill()
    c.stroke()
    c.beginPath()
    for (const y of [-0.13, 0.13]) (c.moveTo(0.5, y), c.lineTo(0.72, y))
    c.lineWidth = 0.07
    c.stroke()
    return s
  }))
}
const P0 = [0, 0, 0], P1 = [0, 0, 0], POSE = [P0, P1]
function set2(x0, y0, g0, x1, y1, g1, soft = false, hobby = false) {
  P0[0] = x0; P0[1] = y0; P0[2] = g0
  P1[0] = x1; P1[1] = y1; P1[2] = g1
  POSE[1] = P1
  POSE.soft = soft
  POSE.hobby = hobby
  return POSE
}
function set1(x0, y0, g0, soft = true, hobby = false) {
  P0[0] = x0; P0[1] = y0; P0[2] = g0
  POSE[1] = null
  POSE.soft = soft
  POSE.hobby = hobby
  return POSE
}

export class Limbs {
  constructor() {
    this.busy = 0
  }
  // Where the hands want to be, relative to the body's center: [x, y, glove]. Soft poses are optional.
  pose(b, ctx) {
    const { t, hand, bodies } = ctx, f = b.mind.face.name, s = b.seed < 0.5 ? -1 : 1, k = t + b.seed * 40
    if (hand?.body === b && !hand.zone) {
      const dx = hand.px - hand.x, dy = hand.py - hand.y, d2 = dx * dx + dy * dy
      if (d2 < 0.01) return null
      const d = Math.sqrt(d2), ux = dx / d, uy = dy / d
      // Hold on to whoever is on the far side.
      let grab = null, best = 1.5
      for (let i = 0; i < bodies.length; i++) {
        const o = bodies[i]
        if (o === b || o === b.partner || o.group) continue
        const x = o.cx - b.cx, y = o.cy - b.cy, l2 = x * x + y * y
        if (l2 > best * best) continue
        const l = Math.sqrt(l2)
        if ((x * ux + y * uy) / l > -0.6) continue
        best = l
        grab = o
      }
      if (!grab) return set2(-ux * 0.5 - uy * 0.3, -uy * 0.5 + ux * 0.3 + 0.08 * Math.sin(k * 22 - 1), 0, -ux * 0.5 + uy * 0.3, -uy * 0.5 - ux * 0.3 + 0.08 * Math.sin(k * 22 + 1), 0)
      grab.held = 0.2
      const ox = grab.cx - b.cx + ux * 0.3, oy = grab.cy - b.cy + uy * 0.3
      return set2(ox + uy * 0.2, oy - ux * 0.2, 0, ox - uy * 0.2, oy + ux * 0.2, 0)
    }
    if (b.partner && b.partner !== hand?.body) return null
    if (b.partner) {
      const dx = b.partner.cx - b.cx, dy = b.partner.cy - b.cy, inv = 1 / (Math.sqrt(dx * dx + dy * dy) + 1e-6)
      const ux = dx * inv, uy = dy * inv
      return set2(ux * 0.5 + uy * 0.2, uy * 0.5 - ux * 0.2, 0, ux * 0.5 - uy * 0.2, uy * 0.5 + ux * 0.2, 0)
    }
    if (b.air && b.vy > 3) {
      const rx = 0.5 + 0.05 * Math.sin(k * 19)
      return set2(-rx, -0.36 + 0.14 * Math.sin(k * 24 - 1.4), 0, rx, -0.36 + 0.14 * Math.sin(k * 24 + 1.4), 0)
    }
    if (rage.has(f)) return set2(s * 0.5, -0.34 + 0.1 * Math.sin(k * 17), 1, -s * 0.45, 0.16, 1)
    if (b.scared || cover.has(f)) {
      if (b.kind === 2) return set2(-0.2, 0.3, 1, 0.2, 0.3, 1)
      // Most would rather watch.
      if (f !== 'peek' && (b.seed * 7) % 1 > 0.3) return (b.seed * 13) % 1 > 0.35 ? null : set2(-0.27, 0.13 + 0.015 * Math.sin(k * 40 - 1), 0, 0.27, 0.13 + 0.015 * Math.sin(k * 40 + 1), 0)
      const peek = f === 'peek' || b.seed > 0.6, r = b.kind ? 0.13 : 0.1
      return set2(-r, peek && s === -1 ? 0.12 : -0.07, 0, r, peek && s === 1 ? 0.12 : -0.07, 0)
    }
    if (cheeks.has(f)) return set2(-0.27, 0.12, 0, 0.27, 0.12, 0)
    if (up.has(f)) {
      const y = -0.46 + 0.02 * Math.sin(k * 6)
      return set2(-0.46, y, 1, 0.46, y, 1, true)
    }
    if (hug.has(f)) {
      for (let i = 0; i < bodies.length; i++) {
        const o = bodies[i]
        if (o === b || o.kind !== b.kind || o.group) continue
        const x = o.cx - b.cx, y = o.cy - b.cy
        if (x * x + y * y < 1.5625) return set1(Math.abs(x) > 0.5 ? x * 0.72 : s * 0.3, Math.abs(x) > 0.5 ? 0.24 : y * 0.62, 0)
      }
      return set2(-0.07, 0.29, 0, 0.07, 0.29, 0, true)
    }
    if (cheer.has(f)) return set2(-0.5, -0.32 + 0.1 * Math.sin(k * 13 - 1), 0, 0.5, -0.32 + 0.1 * Math.sin(k * 13 + 1), 0, true)
    if (f === 'swoon') return set2(s * 0.13, -0.27, 1, -s * 0.5, 0.1 + 0.03 * Math.sin(k * 3), 0, true)
    if (f === 'think' || f === 'puzzle') return set1(s * 0.1, 0.3, 2)
    if (f === 'cry' || f === 'sad') return set1(s * 0.17, 0.02 + 0.03 * Math.sin(k * 9), 1)
    if (f === 'wink' || f === 'kiss') return set1(s * 0.52, -0.2 + 0.05 * Math.sin(k * 10), 2)
    if (f === 'snoot' || f === 'sulk') return set2(-0.44, 0.18, 1, 0.44, 0.18, 1, true)
    // Everyone has a life: now and then they get their things out.
    if (b.kind < FIRST && look(b.kind, b.seed).hobby && !b.mind.rank && Math.sin(t * 0.33 + b.seed * 60) > 0.35) return set1(s * 0.36, 0.16 + 0.02 * Math.sin(k * 2.2), 1, true, true)
    if ((f === 'smile' || f === 'grin') && b.seed > 0.55) return set1(s * 0.52 + 0.05 * Math.sin(k * 12), -0.3, 0)
    return null
  }
  reach(o, i, x, y, hasGoal, gx, gy, g, dt) {
    let list = o.limbs
    if (!list) list = o.limbs = [null, null]
    let l = list[i]
    if (!l) l = list[i] = { x, y, vx: 0, vy: 0, k: 0, g: 0 }
    if (!hasGoal && l.k < 0.01) {
      l.k = 0
      l.x = x
      l.y = y
      l.vx = l.vy = 0
      return
    }
    l.k += ((hasGoal ? 1 : 0) - l.k) * (1 - Math.exp(-dt * (hasGoal ? 16 : 12)))
    if (hasGoal) l.g = g
    else (gx = x), (gy = y)
    const n = dt > 0.008 ? Math.ceil(dt / 0.008) : 1, h = dt / n
    for (let j = 0; j < n; j++) {
      l.vx += ((gx - l.x) * 620 - l.vx * 26) * h
      l.vy += ((gy - l.y) * 620 - l.vy * 26) * h
      l.x += l.vx * h
      l.y += l.vy * h
    }
    // Shoulders move faster than springs; never trail far behind.
    const dx = l.x - x, dy = l.y - y, d2 = dx * dx + dy * dy
    if (d2 > 2.56) {
      const k = 1.6 / Math.sqrt(d2)
      l.x = x + dx * k
      l.y = y + dy * k
    }
  }
  step(dt, ctx) {
    if (!dt) return
    let busy = 0
    const { bodies, groups } = ctx
    for (let j = 0; j < bodies.length; j++) {
      const b = bodies[j]
      if (b.held > 0) b.held -= dt
      const p = b.group || b.shock || b.kind >= FIRST ? null : this.pose(b, ctx), had = b.reaching
      b.reaching = !!p && (!p.soft || (ctx.idle && (had || this.busy < 4)))
      if (b.reaching && p.soft) busy++
      b.hobby = b.reaching && p.hobby
      const f = b.frame, f0 = f[0] * 0.36, f1 = f[1] * 0.08, f2 = f[2] * 0.36, f3 = f[3] * 0.08
      const p0 = p && p[0], p1 = p && p[1]
      for (let i = 0; i < 2; i++) {
        const q = i ? 1 : -1
        let goal = null
        if (b.reaching) {
          if (p0 && p1) goal = Math.sign(p0[0]) === q ? p0 : Math.sign(p1[0]) === q ? p1 : p[i]
          else if (p0 && Math.sign(p0[0]) === q) goal = p0
        }
        const sx = b.cx + f0 * q + f1, sy = b.cy + f2 * q + f3
        if (goal) this.reach(b, i, sx, sy, true, b.cx + goal[0], b.cy + goal[1], goal[2], dt)
        else this.reach(b, i, sx, sy, false, 0, 0, 0, dt)
      }
    }
    this.busy = busy
    // The fused giant paddles for balance.
    for (let j = 0; j < groups.length; j++) {
      const g = groups[j], list = g.list, n = list.length
      if (n < 2) continue
      const r = 0.36 + 0.09 * n
      let mx = 0, my = 0
      for (let k = 0; k < n; k++) (mx += list[k].cx), (my += list[k].cy)
      g.mx = mx / n
      g.my = my / n
      const active = g.t > 0.4
      for (let i = 0; i < 2; i++) {
        const q = i ? 1 : -1
        if (active) this.reach(g, i, g.mx + q * r, g.my + 0.1, true, g.mx + q * (r + 0.42), g.my - 0.25 + 0.4 * Math.sin(ctx.t * 26 + (q > 0 ? 2 : 0)), 0, dt)
        else this.reach(g, i, g.mx + q * r, g.my + 0.1, false, 0, 0, 0, dt)
      }
    }
  }
  hose(c, l, x, y, kind, q, size, b, t, wind, G) {
    if (!l || l.k < 0.04) return
    const hx = mix(x, l.x, l.k), hy = mix(y, l.y, l.k), dx = hx - x, dy = hy - y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) + 1e-6
    // Slack bends the hose outward and down.
    const reach = 0.52 * size * l.k, slack = Math.sqrt(Math.max(0, reach * reach - d2)) * 0.7, mx = x + dx * 0.5 + q * slack * 0.9, my = y + dy * 0.5 + slack * 0.7, thin = clamp(1.25 - d * 0.42, 0.45, 1) * size
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(mx, my, hx, hy)
    c.strokeStyle = ink
    c.lineWidth = 0.105 * thin
    c.stroke()
    c.strokeStyle = colors[kind]
    c.lineWidth = 0.052 * thin
    c.stroke()
    const a = Math.atan2(hy - my, hx - mx), s = 0.31 * size * (0.35 + 0.65 * l.k)
    if (b) {
      c.save()
      c.translate(hx + 0.12 * Math.cos(a), hy + 0.12 * Math.sin(a))
      c.scale(l.k, l.k)
      hold(c, b.kind, b.seed, t + b.seed * 40, wind)
      c.restore()
    }
    c.save()
    c.translate(hx, hy)
    c.rotate(a)
    if (hx < mx) c.scale(1, -1)
    c.drawImage(G[l.g], (-28 / 128) * s, -s * 0.5, s, s)
    c.restore()
  }
  draw(c, { bodies, groups, t, wind }) {
    c.lineCap = 'round'
    const G = gloves()
    for (let j = 0; j < bodies.length; j++) {
      const b = bodies[j], limbs = b.limbs
      if (!limbs || b.group) continue
      const l0 = limbs[0], l1 = limbs[1]
      if ((!l0 || l0.k < 0.04) && (!l1 || l1.k < 0.04)) continue
      const f = b.frame, f0 = f[0] * 0.36, f1 = f[1] * 0.08, f2 = f[2] * 0.36, f3 = f[3] * 0.08, hs = b.hobby ? (b.seed < 0.5 ? -1 : 1) : 0
      if (l0 && l0.k >= 0.04) this.hose(c, l0, b.cx - f0 + f1, b.cy - f2 + f3, b.kind, -1, 1, hs === -1 ? b : null, t, wind, G)
      if (l1 && l1.k >= 0.04) this.hose(c, l1, b.cx + f0 + f1, b.cy + f2 + f3, b.kind, 1, 1, hs === 1 ? b : null, t, wind, G)
    }
    for (let j = 0; j < groups.length; j++) {
      const g = groups[j], limbs = g.limbs
      if (!limbs || !g.mx) continue
      const r = 0.3 + 0.08 * g.list.length
      if (limbs[0] && limbs[0].k >= 0.04) this.hose(c, limbs[0], g.mx - r, g.my + 0.1, g.kind, -1, 1.45, null, t, wind, G)
      if (limbs[1] && limbs[1].k >= 0.04) this.hose(c, limbs[1], g.mx + r, g.my + 0.1, g.kind, 1, 1.45, null, t, wind, G)
    }
  }
}
