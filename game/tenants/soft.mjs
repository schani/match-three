// Soft bodies in cell units: closed rings of points with elastic shape,
// constant area, contact, cohesion between equals, and a spring to a home cell.
export const M = 24
const TAU = Math.PI * 2
export const tune = {
  softness: 0.5, // 0 firm … 1 runny
  bounce: 0.5,
  blast: 1,
  melt: 0.55, // seconds
  gravity: 42,
}
const gap = 0.034
const wall = 0.02

// A silhouette per kind keeps colors distinguishable without hue.
const outlines = [
  () => 1,
  (a) => 1 + 0.11 * Math.cos(3 * (a + Math.PI / 2)) + 0.012 * Math.cos(6 * (a + Math.PI / 2)),
  (a) => (Math.abs(Math.cos(a)) ** 3.6 + Math.abs(Math.sin(a)) ** 3.6) ** (-1 / 3.6),
  (a) => 1 + 0.085 * Math.cos(5 * (a + Math.PI / 2)),
  (a) => (Math.abs(Math.cos(a) / 0.82) ** 2.5 + Math.abs(Math.sin(a) / 1.06) ** 2.5) ** (-1 / 2.5),
]
export const ring = (r) => {
  const q = new Float32Array(M * 2)
  for (let i = 0; i < M; i++) {
    const a = (i / M) * TAU
    q[i * 2] = r(a) * Math.cos(a)
    q[i * 2 + 1] = r(a) * Math.sin(a)
  }
  let cx = 0, cy = 0
  for (let i = 0; i < M; i++) (cx += q[i * 2] / M), (cy += q[i * 2 + 1] / M)
  for (let i = 0; i < M; i++) (q[i * 2] -= cx), (q[i * 2 + 1] -= cy)
  const s = Math.sqrt(0.7 / area(q))
  return q.map((v) => v * s)
}
export const rests = outlines.map(ring)

export function area(x) {
  let a = 0
  for (let i = 0, j = M - 1; i < M; j = i++) a += x[j * 2] * x[i * 2 + 1] - x[i * 2] * x[j * 2 + 1]
  return a / 2
}

const M2 = M * 2
const D = new Float32Array(M2)
let boxes = new Float64Array(64 * 4)

function sumQQ(q) {
  let qq = 0
  for (let i = 0; i < M2; i += 2) qq += q[i] * q[i]
  return qq
}

let ids = 0
export class Body {
  constructor(kind, x, y) {
    this.id = ids++
    this.kind = kind
    this.seed = Math.random()
    this.q = rests[kind]
    this.known = this.q
    this.weight = sumQQ(this.q)
    this.rest = area(this.q)
    this.x = new Float32Array(M2)
    this.v = new Float32Array(M2)
    this.old = new Float32Array(M2)
    for (let i = 0; i < M; i++) {
      this.x[i * 2] = x + this.q[i * 2]
      this.x[i * 2 + 1] = y + this.q[i * 2 + 1]
    }
    this.cx = this.hx = x
    this.cy = this.hy = y
    this.vx = this.vy = this.spin = this.turn = 0
    this.size = 1
    this.melt = 0 // 0 separate … 1 one liquid
    this.grip = 1 // home spring multiplier
    this.stress = 0
    this.group = null
    this.partner = null
    this.pull = null
    this.thin = false // passes through others
    this.frame = new Float64Array([1, 0, 0, 1])
    this.box = new Float64Array(4)
    this.wait = 0
    this.air = false
    this.from = null
    this.src = null
    this.build = 1
    this.mind = null
    this.kept = null
    this.jam = 0
    this.room = -1
    this.best = 0
    this.move = null
    this.at = null
    this.shock = false
    this.fuse = 0
    this.burst = false
    this.scared = false
    this.glance = 0
    this.gaze = null
    this.wet = 0
    this.measure()
  }
  // Elsewhere at once, at rest, in another size.
  place(x, y, size) {
    const k = size / this.size
    for (let i = 0; i < M2; i += 2) {
      this.x[i] = x + (this.x[i] - this.cx) * k
      this.x[i + 1] = y + (this.x[i + 1] - this.cy) * k
    }
    this.v.fill(0)
    this.size = size
    this.measure()
  }
  measure() {
    const { x, v, q, box } = this
    let cx = 0, cy = 0, vx = 0, vy = 0
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (let i = 0; i < M2; i += 2) {
      const xi = x[i], yi = x[i + 1]
      cx += xi
      cy += yi
      vx += v[i]
      vy += v[i + 1]
      if (xi < x0) x0 = xi
      if (xi > x1) x1 = xi
      if (yi < y0) y0 = yi
      if (yi > y1) y1 = yi
    }
    box[0] = x0
    box[1] = y0
    box[2] = x1
    box[3] = y1
    this.cx = cx /= M
    this.cy = cy /= M
    this.vx = vx / M
    this.vy = vy / M
    if (this.known !== q) {
      this.known = q
      this.weight = sumQQ(q)
    }
    const qq = this.weight
    let xx = 0, xy = 0, yx = 0, yy = 0, spin = 0, rr = 0
    for (let i = 0; i < M2; i += 2) {
      const dx = x[i] - cx, dy = x[i + 1] - cy, qi = q[i], qi1 = q[i + 1]
      xx += dx * qi
      xy += dx * qi1
      yx += dy * qi
      yy += dy * qi1
      spin += dx * v[i + 1] - dy * v[i]
      rr += dx * dx + dy * dy
    }
    this.turn = Math.atan2(yx - xy, xx + yy)
    this.spin = spin / rr
    const f = this.frame
    f[0] = xx / qq
    f[1] = xy / qq
    f[2] = yx / qq
    f[3] = yy / qq
  }
}

// Push a point out of, or draw it onto, another ring.
function touch(a, b, reach, stiff, cohesion, io, jo) {
  const ax = a.x, bx = b.x, box = b.box
  const pad = Math.max(reach, cohesion ? 0.2 : 0)
  const bx0 = box[0] - pad, by0 = box[1] - pad, bx1 = box[2] + pad, by1 = box[3] + pad
  let ax0 = boxes[io], ay0 = boxes[io + 1], ax1 = boxes[io + 2], ay1 = boxes[io + 3]
  let lx0 = boxes[jo], ly0 = boxes[jo + 1], lx1 = boxes[jo + 2], ly1 = boxes[jo + 3]
  for (let i = 0; i < M2; i += 2) {
    const px = ax[i], py = ax[i + 1]
    if (px < bx0 || px > bx1 || py < by0 || py > by1) continue
    // The nearest corner, then the edges around it.
    let best = 1e9, at = 0, to = 0, bt = 0, nx = 0, ny = 0, inside = false, corner = 0
    if (px >= lx0 && px <= lx1 && py >= ly0 && py <= ly1) {
      let jx = bx[M2 - 2], jy = bx[M2 - 1]
      for (let k = 0; k < M2; k += 2) {
        const kx = bx[k], ky = bx[k + 1], wx = px - kx, wy = py - ky, dd = wx * wx + wy * wy
        if (jy > py !== ky > py && px < ((kx - jx) * (py - jy)) / (ky - jy) + jx) inside = !inside
        if (dd < best) {
          best = dd
          corner = k
        }
        jx = kx
        jy = ky
      }
    } else {
      for (let k = 0; k < M2; k += 2) {
        const wx = px - bx[k], wy = py - bx[k + 1], dd = wx * wx + wy * wy
        if (dd < best) {
          best = dd
          corner = k
        }
      }
    }
    best = 1e9
    let j = corner - 4
    if (j < 0) j += M2
    for (let e = 0; e < 4; e++) {
      const k = j === M2 - 2 ? 0 : j + 2
      const bxj = bx[j], byj = bx[j + 1]
      const ex = bx[k] - bxj, ey = bx[k + 1] - byj, wx = px - bxj, wy = py - byj
      let t = (wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-9)
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const dx = wx - t * ex, dy = wy - t * ey, dd = dx * dx + dy * dy
      if (dd < best) {
        best = dd
        at = j
        to = k
        bt = t
        nx = dx
        ny = dy
      }
      j = k
    }
    const dist = Math.sqrt(best) + 1e-6
    const sign = inside ? -1 : 1
    let push = reach - sign * dist
    if (push > 0) push = Math.min(push * stiff, 0.03)
    else if (cohesion && dist < 0.2 && !inside) push = -Math.min(-push, 0.1) * cohesion
    else continue
    const s = sign / dist
    nx *= s
    ny *= s
    const u = 1 - bt, l = push / (1 + u * u + bt * bt)
    const nlx = nx * l, nly = ny * l
    ax[i] += nlx
    ax[i + 1] += nly
    bx[at] -= nlx * u
    bx[at + 1] -= nly * u
    bx[to] -= nlx * bt
    bx[to + 1] -= nly * bt
    const nax = ax[i], nay = ax[i + 1]
    if (nax < ax0) ax0 = nax
    if (nax > ax1) ax1 = nax
    if (nay < ay0) ay0 = nay
    if (nay > ay1) ay1 = nay
    const b1x = bx[at], b1y = bx[at + 1], b2x = bx[to], b2y = bx[to + 1]
    if (b1x < lx0) lx0 = b1x
    if (b1x > lx1) lx1 = b1x
    if (b1y < ly0) ly0 = b1y
    if (b1y > ly1) ly1 = b1y
    if (b2x < lx0) lx0 = b2x
    if (b2x > lx1) lx1 = b2x
    if (b2y < ly0) ly0 = b2y
    if (b2y > ly1) ly1 = b2y
  }
  boxes[io] = ax0; boxes[io + 1] = ay0; boxes[io + 2] = ax1; boxes[io + 3] = ay1
  boxes[jo] = lx0; boxes[jo + 1] = ly0; boxes[jo + 2] = lx1; boxes[jo + 3] = ly1
}

// Outlines tangled deep inside each other pull no way in particular, so the bodies slide apart whole.
function part(a, b) {
  const dx = a.cx - b.cx, dy = a.cy - b.cy, d = Math.sqrt(dx * dx + dy * dy) + 1e-6, lap = 0.32 * (a.size + b.size) - d
  if (lap <= 0) return
  const px = (dx / d) * lap * 0.04, py = (dy / d) * lap * 0.04
  for (let i = 0; i < M2; i += 2) {
    a.x[i] += px
    a.x[i + 1] += py
    b.x[i] -= px
    b.x[i + 1] -= py
  }
}

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x)
export class World {
  constructor(n) {
    this.n = n
    this.bodies = []
    this.drops = []
  }
  step(dt) {
    const { bodies, n } = this, len = bodies.length
    if (boxes.length < len * 4) boxes = new Float64Array(len * 4)
    const freq = TAU * (6.6 - 4.4 * tune.softness)
    const ks = freq * freq, kb = 2600
    const ring = 0.3 - 0.24 * tune.bounce
    const damp = 2 * ring * freq
    const homing = 21, hold = homing * homing
    const settle = 2 * (0.62 - 0.44 * tune.bounce) * homing
    const nw = n - wall
    for (let bi = 0, bo = 0; bi < len; bi++, bo += 4) {
      const b = bodies[bi], { x, v, q, old, box } = b
      const cx = b.cx, cy = b.cy, vx = b.vx, vy = b.vy, spin = b.spin, size = b.size
      const ex = b.hx - cx, ey = b.hy - cy
      const near = 1 / (1 + (ex * ex + ey * ey) * 6)
      const grip = b.grip, k = hold * grip
      const cap = grip > 1 ? 400 : tune.gravity
      const c = settle * Math.sqrt(grip)
      const fx = clamp(k * ex, -260, 260) - c * vx
      const fy = (ey > 0 ? Math.min(k * ey, cap) : Math.max(k * 1.5 * ey, -500)) - c * near * vy
      const turn = b.turn * 0.72, co = Math.cos(turn) * size, si = Math.sin(turn) * size
      for (let i = 0; i < M2; i += 2) {
        const qi = q[i], qi1 = q[i + 1]
        D[i] = cx + co * qi - si * qi1 - x[i]
        D[i + 1] = cy + si * qi + co * qi1 - x[i + 1]
      }
      let strain = 0
      const g = b.pull
      let dp0 = D[M2 - 2], dp1 = D[M2 - 1], dc0 = D[0], dc1 = D[1]
      const df0 = dc0, df1 = dc1
      if (g) {
        const gx = g.x, gy = g.y, gdx = g.dx, gdy = g.dy
        for (let i = 0; i < M2; i += 2) {
          const ds0 = i < M2 - 2 ? D[i + 2] : df0, ds1 = i < M2 - 2 ? D[i + 3] : df1
          const xi = x[i], yi = x[i + 1], rx = xi - cx, ry = yi - cy
          let ax = fx + ks * dc0 + kb * (dc0 - (dp0 + ds0) * 0.5)
          let ay = fy + ks * dc1 + kb * (dc1 - (dp1 + ds1) * 0.5)
          ax -= damp * (v[i] - vx + spin * ry) - 7 * spin * ry
          ay -= damp * (v[i + 1] - vy - spin * rx) + 7 * spin * rx
          const wx = xi - gx, wy = yi - gy
          const w = 900 * Math.exp(-(wx * wx + wy * wy) / 0.13)
          ax += w * gdx
          ay += w * gdy
          old[i] = xi
          old[i + 1] = yi
          v[i] += ax * dt
          v[i + 1] += ay * dt
          x[i] += v[i] * dt
          x[i + 1] += v[i + 1] * dt
          strain += dc0 * dc0 + dc1 * dc1
          dp0 = dc0; dp1 = dc1; dc0 = ds0; dc1 = ds1
        }
      } else {
        for (let i = 0; i < M2; i += 2) {
          const ds0 = i < M2 - 2 ? D[i + 2] : df0, ds1 = i < M2 - 2 ? D[i + 3] : df1
          const xi = x[i], yi = x[i + 1], rx = xi - cx, ry = yi - cy
          let ax = fx + ks * dc0 + kb * (dc0 - (dp0 + ds0) * 0.5)
          let ay = fy + ks * dc1 + kb * (dc1 - (dp1 + ds1) * 0.5)
          ax -= damp * (v[i] - vx + spin * ry) - 7 * spin * ry
          ay -= damp * (v[i + 1] - vy - spin * rx) + 7 * spin * rx
          old[i] = xi
          old[i + 1] = yi
          v[i] += ax * dt
          v[i + 1] += ay * dt
          x[i] += v[i] * dt
          x[i + 1] += v[i + 1] * dt
          strain += dc0 * dc0 + dc1 * dc1
          dp0 = dc0; dp1 = dc1; dc0 = ds0; dc1 = ds1
        }
      }
      b.stress += (Math.sqrt(strain / M) * 9 - b.stress) * dt * 14
      let a2 = 0, sum = 0
      let px = x[M2 - 2], py = x[M2 - 1], xc = x[0], yc = x[1]
      const fx0 = xc, fy0 = yc
      for (let i = 0; i < M2; i += 2) {
        const sx = i < M2 - 2 ? x[i + 2] : fx0, sy = i < M2 - 2 ? x[i + 3] : fy0
        a2 += px * yc - xc * py
        const gx0 = (sy - py) * 0.5, gy0 = (px - sx) * 0.5
        sum += gx0 * gx0 + gy0 * gy0
        px = xc; py = yc; xc = sx; yc = sy
      }
      const l = clamp(((b.rest * size * size - a2 * 0.5) / (sum + 1e-6)) * 0.35, -0.12, 0.12)
      let lx = x[M2 - 2], ly = x[M2 - 1]
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
      for (let i = 0; i < M2; i += 2) {
        const cxi = x[i], cyi = x[i + 1]
        const sx = i < M2 - 2 ? x[i + 2] : fx0, sy = i < M2 - 2 ? x[i + 3] : fy0
        x[i] = cxi + (sy - ly) * 0.5 * l
        x[i + 1] = cyi + (lx - sx) * 0.5 * l
        lx = cxi; ly = cyi
        const nx = x[i], ny = x[i + 1]
        if (nx < x0) x0 = nx
        if (nx > x1) x1 = nx
        if (ny < y0) y0 = ny
        if (ny > y1) y1 = ny
      }
      box[0] = x0; box[1] = y0; box[2] = x1; box[3] = y1
      if (b.thin) {
        boxes[bo] = 1e9; boxes[bo + 2] = -1e9
      } else {
        boxes[bo] = x0; boxes[bo + 1] = y0; boxes[bo + 2] = x1; boxes[bo + 3] = y1
      }
    }
    for (let i = 0, io = 0; i < len; i++, io += 4) {
      const a = bodies[i]
      if (a.thin) continue
      const padA = a.melt > 0 ? 0.2 : gap
      let p0 = boxes[io] - padA, p1 = boxes[io + 1] - padA, p2 = boxes[io + 2] + padA, p3 = boxes[io + 3] + padA
      for (let j = i + 1, jo = io + 4; j < len; j++, jo += 4) {
        if (p0 > boxes[jo + 2] || boxes[jo] > p2 || p1 > boxes[jo + 3] || boxes[jo + 1] > p3) continue
        const b = bodies[j]
        let reach = gap, stiff = 0.42, glue = 0
        if (a.kind === b.kind && Math.abs(a.hx - b.hx) + Math.abs(a.hy - b.hy) < 1.3) {
          const m = a.melt < b.melt ? a.melt : b.melt
          reach = gap - 0.2 * m
          glue = 0.03 * m
        }
        if (a.group && a.group === b.group) reach = gap - 0.6 * (a.melt < b.melt ? a.melt : b.melt)
        if (a.partner === b) stiff = 0.12
        const epad = glue ? 0.2 : reach > 0 ? reach : 0
        if (boxes[io] > boxes[jo + 2] + epad || boxes[jo] > boxes[io + 2] + epad || boxes[io + 1] > boxes[jo + 3] + epad || boxes[jo + 1] > boxes[io + 3] + epad) continue
        if (reach > 0 && a.partner !== b) part(a, b)
        touch(a, b, reach, stiff, glue, io, jo)
        touch(b, a, reach, stiff, glue, jo, io)
        p0 = boxes[io] - padA; p1 = boxes[io + 1] - padA; p2 = boxes[io + 2] + padA; p3 = boxes[io + 3] + padA
      }
    }
    const invDt = 1 / dt
    for (let bi = 0, bo = 0; bi < len; bi++, bo += 4) {
      const b = bodies[bi], { x, v, old, q, box } = b
      if (b.thin || boxes[bo] < wall || boxes[bo + 2] > nw || boxes[bo + 3] > nw) {
        for (let i = 0; i < M2; i += 2) {
          const xi = x[i], yi = x[i + 1]
          if (xi < wall) x[i] = xi + (wall - xi) * 0.5
          else if (xi > nw) x[i] = xi + (nw - xi) * 0.5
          if (yi > nw) x[i + 1] = yi + (nw - yi) * 0.5
          v[i] = (x[i] - old[i]) * invDt
          v[i + 1] = (x[i + 1] - old[i + 1]) * invDt
        }
      } else {
        for (let i = 0; i < M2; i++) v[i] = (x[i] - old[i]) * invDt
      }
      let lx = v[M2 - 2], ly = v[M2 - 1]
      const fx = v[0], fy = v[1]
      let cx = 0, cy = 0, vx = 0, vy = 0
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
      for (let i = 0; i < M2; i += 2) {
        const cvx = v[i], cvy = v[i + 1]
        const svx = i < M2 - 2 ? v[i + 2] : fx, svy = i < M2 - 2 ? v[i + 3] : fy
        v[i] = cvx + 0.09 * ((lx + svx) * 0.5 - cvx)
        v[i + 1] = cvy + 0.09 * ((ly + svy) * 0.5 - cvy)
        lx = cvx; ly = cvy
        const xi = x[i], yi = x[i + 1]
        cx += xi; cy += yi
        vx += v[i]; vy += v[i + 1]
        if (xi < x0) x0 = xi
        if (xi > x1) x1 = xi
        if (yi < y0) y0 = yi
        if (yi > y1) y1 = yi
      }
      box[0] = x0; box[1] = y0; box[2] = x1; box[3] = y1
      b.cx = cx /= M
      b.cy = cy /= M
      b.vx = vx / M
      b.vy = vy / M
      if (b.known !== q) {
        b.known = q
        b.weight = sumQQ(q)
      }
      const qq = b.weight
      let xx = 0, xy = 0, yx = 0, yy = 0, spin = 0, rr = 0
      for (let i = 0; i < M2; i += 2) {
        const dx = x[i] - cx, dy = x[i + 1] - cy, qi = q[i], qi1 = q[i + 1]
        xx += dx * qi
        xy += dx * qi1
        yx += dy * qi
        yy += dy * qi1
        spin += dx * v[i + 1] - dy * v[i]
        rr += dx * dx + dy * dy
      }
      b.turn = Math.atan2(yx - xy, xx + yy)
      b.spin = spin / rr
      const f = b.frame
      f[0] = xx / qq
      f[1] = xy / qq
      f[2] = yx / qq
      f[3] = yy / qq
    }
    const drops = this.drops
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i], f = Math.exp(-p.drag * dt)
      p.vx *= f
      p.vy = p.vy * f + p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.age += dt
      if (p.age > p.life) {
        drops[i] = drops[drops.length - 1]
        drops.pop()
      }
    }
  }
  // Each point is hit separately, so near sides cave in before the body moves.
  shove(x, y, power, radius = 1.25) {
    const r3 = radius * 3, r32 = r3 * r3, r2 = radius * radius
    for (const b of this.bodies) {
      const bdx = b.cx - x, bdy = b.cy - y
      if (bdx * bdx + bdy * bdy > r32) continue
      const bx = b.x, bv = b.v
      for (let i = 0; i < M2; i += 2) {
        const dx = bx[i] - x, dy = bx[i + 1] - y, r = Math.sqrt(dx * dx + dy * dy) + 0.05
        const j = power * Math.exp(-(r * r) / r2)
        bv[i] += (dx / r) * j
        bv[i + 1] += (dy / r) * j
      }
    }
  }
}
