import { N, col, row } from './engine.mjs'

export const W = 756,
  S = 104,
  P = (W - N * S) / 2
export const X = (i) => P + S * (col(i) + 0.5),
  Y = (i) => P + S * (row(i) + 0.5)
export const clamp = (x) => Math.max(0, Math.min(1, x))
export const G = 5360

// Bound the jet by aerodynamic losses as the impact speed rises.
export const spraySpeed = (speed) => 0.5 * speed / Math.hypot(1, speed / 2600)

// Displaced water reduces the weight of granite and adds inertia.
// Quadratic drag scales with projected area / mass, hence inversely with radius.
export const densityRatio = 1000 / 2650
function gravity(g, f) {
  const displaced = f * densityRatio
  return (g * (1 - displaced)) / (1 + 0.5 * displaced)
}
function resistance(f, radius, cd) {
  return (0.375 * cd * densityRatio * f) / radius
}
const slabResistance = (f) => resistance(f, S / 2, 3.3)

export const swapMs = 192
export const swapProgress = (t) => t * t * (3 - 2 * t)

// Equal work per push, divided between accelerating rock and displaced
// water and overcoming drag across one slot.
export function swapDuration(base, f) {
  return base * Math.sqrt(1 + 0.5 * densityRatio * f + 2 * S * slabResistance(f))
}

function immersion(pool, p, x, y, radius, z, lag) {
  const f = pool?.immersion(x, y, radius, z) ?? 0
  // A piece that breaks under water never crosses the air-water boundary.
  if (f && p.wet === 0 && !p.entered && x >= 0 && x <= W && p.vy > 0) {
    p.entered = true
    pool.enter(x, z, radius, p.vy, lag)
  }
  p.wet = f
  return f
}

// A column has one vertical constraint per joint. A stone can hang on the
// rough sides briefly after losing support. The visible gaps then close in
// order, and an impact can catch a lower stone still on its rebound.
export function collapse(falls, pool, release = false) {
  const bodies = Array(falls.length).fill(null)
  const active = []
  for (let i = falls.length - 1; i >= 0; i--) {
    if (!falls[i]) continue
    const below = bodies[i + N]
    const grain = Math.sin(317 * (i + 1) + 3 * falls[i])
    const delay =
      below && falls[i] === falls[i + N] ? below.delay + 0.017 + grain * 0.006 : 0.018 + grain * 0.017
    const p = {
      i, below, delay: release ? col(i) * 0.009 : delay,
      h: release ? 0 : falls[i] * S, vy: 0, tilt: 0, spin: grain * 0.36, struck: false,
    }
    bodies[i] = p
    active.push(p)
  }
  let time = 0,
    settled = 0
  return {
    bodies,
    advance(ms, strike) {
      while (time + DT / 2 <= ms * 0.001) {
        time += DT
        let still = true
        for (const p of active) {
          if (time < p.delay) {
            still = false
            continue
          }
          // Slot walls impede water escaping around the slab.
          const y = Y(p.i) - p.h
          const f = immersion(pool, p, X(p.i), y, S / 2, 0, Math.max(0, ms * 0.001 - time))
          const v = p.vy + gravity(release ? G : G * 0.68, f) * DT
          const damping = 1 / (1 + DT * slabResistance(f) * Math.abs(v))
          p.acceleration = (v * damping - p.vy) / DT
          p.vy = v * damping
          p.spin *= damping
          if (release) {
            p.h = Math.max(p.h - p.vy * DT, p.below?.h ?? -Infinity)
            if (Y(p.i) - p.h < W + 60) still = false
            continue
          }
          p.h -= p.vy * DT
          const b = p.below
          const floor = b?.h ?? 0
          if (p.h <= floor) {
            p.h = floor
            const speed = p.vy - (b?.vy ?? 0)
            if (speed > 0) {
              const fixed = !b || (b.h === 0 && b.vy === 0)
              const impulse = speed * (speed > 180 ? 1.11 - 0.09 * f : 1) * (fixed ? 1 : 0.5)
              p.vy -= impulse
              if (!fixed) {
                b.vy += impulse
                // A joint at rest transmits the remaining load into the foundation.
                if (b.h === 0) b.vy = Math.min(0, b.vy)
              }
              if (p.h === 0) p.vy = Math.min(0, p.vy)
              if (!p.struck && speed > 160) {
                p.struck = true
                p.spin = -p.tilt * 28
                strike(p.i, speed, Y(p.i) - p.h)
              }
            }
          }
          if (p.struck) p.spin -= (p.tilt * 1390 + p.spin * 42) * DT
          p.tilt = Math.max(-0.088, Math.min(0.088, p.tilt + p.spin * DT))
          if (p.h > 0.01 || Math.abs(p.vy) > 1) still = false
        }
        settled = still ? settled + DT : 0
      }
      return settled >= 0.058
    },
  }
}

// Voronoi fracture in the stone's own coordinates. Shared cut lines keep the texture continuous.
export function cells(count, random = Math.random) {
  const axis = random() * Math.PI
  const seeds = Array.from({ length: count }, (_, i) => {
    const angle = axis + (Math.PI * 2 * (i + random() * 0.56)) / count,
      radius = i === 0 ? 9 + random() * 15 : 23 + random() * 23
    return [Math.cos(angle) * radius, Math.sin(angle) * radius]
  })
  return seeds.map(([x, y], i) => {
    let poly = [
      [-52, -52],
      [52, -52],
      [52, 52],
      [-52, 52],
    ]
    for (let j = 0; j < count; j++) {
      if (i === j) continue
      const [u, v] = seeds[j],
        a = u - x,
        b = v - y,
        h = (a * (u + x) + b * (v + y)) * 0.5
      let [sx, sy] = poly.at(-1),
        s = a * sx + b * sy - h
      const next = []
      for (const [ex, ey] of poly) {
        const e = a * ex + b * ey - h
        if (s < 0 !== e < 0) {
          const t = s / (s - e)
          next.push([sx + (ex - sx) * t, sy + (ey - sy) * t])
        }
        if (e <= 0) next.push([ex, ey])
        sx = ex
        sy = ey
        s = e
      }
      poly = next
    }
    let area = 0,
      mx = 0,
      my = 0
    for (let j = 0; j < poly.length; j++) {
      const [ax, ay] = poly[j],
        [bx, by] = poly[(j + 1) % poly.length]
      const cross = ax * by - ay * bx
      area += cross
      mx += (ax + bx) * cross
      my += (ay + by) * cross
    }
    return { x: mx / (area * 3), y: my / (area * 3), poly, radius: Math.sqrt(area / (2 * Math.PI)) }
  })
}

// Sample the height of the raised marks and eroded shoulders in stone space.
// The five reliefs are shared by every instance of the same carving.
export const reliefSize = 33
const size = reliefSize
export const relief = Array.from({ length: 5 }, (_, k) => {
  const z = new Float32Array(size * size)
  for (let i = 0; i < z.length; i++) {
    const u = (i % size) * 4 - 64,
      v = Math.floor(i / size) * 4 - 64
    const x = Math.abs(u),
      y = Math.abs(v)
    const rim = Math.min(50 - x, 50 - y, (87 - x - y) * Math.SQRT1_2)
    let mark
    if (k === 0) mark = 8 - Math.abs(Math.hypot(x, y) - 28)
    if (k === 1) mark = Math.min(37 - x, 32 - y, Math.max(v - 19, 8 - Math.min(x, Math.abs(x - 29))))
    if (k === 2) mark = Math.min(31 + v, (36 - v) * 0.53 - x * 0.85)
    if (k === 3) mark = (43 - x - y) * Math.SQRT1_2
    if (k === 4) mark = Math.min(8 - Math.abs(x - 15), 35 - y)
    z[i] = 13 * clamp(rim / 13) + 7 * clamp(0.5 + mark / 10) + 0.95 * Math.sin(u * 0.29 + v * 0.18)
  }
  return z
})

// Broad phase for local impacts. Clip to edge bins so pieces just outside
// the board still interact with the curtain of water and with one another.
export function impactGrid() {
  const step = 64, width = Math.ceil(W / step)
  const bins = Array.from({ length: width * width }, () => [])
  const cell = (v) => Math.max(0, Math.min(width - 1, Math.floor(v / step)))
  const hits = []
  return {
    clear() {
      for (const bin of bins) bin.length = 0
    },
    add(p) {
      bins[cell(p.y) * width + cell(p.x)].push(p)
    },
    near(x, y, reach) {
      const left = cell(x - reach), right = cell(x + reach), bottom = cell(y + reach)
      hits.length = 0
      for (let j = cell(y - reach); j <= bottom; j++)
        for (let i = left; i <= right; i++) {
          const bin = bins[j * width + i]
          for (let k = 0; k < bin.length; k++) hits.push(bin[k])
        }
      return hits
    },
  }
}

// A low-resolution spatial index of the moving stone faces. Cut corners form spill channels.
const B = 32,
  STRIDE = 26
export function wall() {
  const bins = Array.from({ length: STRIDE * STRIDE }, () => [])
  function lookup(x, y) {
    if (x < 0 || x > W || y < 0 || y > W) return
    return bins[(y >> 5) * STRIDE + (x >> 5)]
  }
  return {
    update(stones) {
      this.stones = stones
      for (const bin of bins) bin.length = 0
      for (const s of stones) {
        if (!s || s.y < -60) continue
        s.cos = Math.cos(s.angle || 0)
        s.sin = Math.sin(s.angle || 0)
        for (let y = Math.max(0, Math.floor((s.y - 59) / B)); y <= Math.min(STRIDE - 1, (s.y + 59) >> 5); y++)
          for (
            let x = Math.max(0, Math.floor((s.x - 59) / B));
            x <= Math.min(STRIDE - 1, (s.x + 59) >> 5);
            x++
          )
            bins[y * STRIDE + x].push(s)
      }
    },
    // Project the incoming film onto each uphill facet. Water crossing a
    // ridge loses normal momentum, runs along its edge and entrains air.
    skim(p, dt) {
      const bin = lookup(p.x, p.y)
      if (!bin) return 0
      for (const s of bin) {
        const dx = p.x - s.x,
          dy = p.y - s.y,
          scale = s.scale || 1
        const x = (dx * s.cos + dy * s.sin) / scale,
          y = (dy * s.cos - dx * s.sin) / scale
        if (Math.abs(x) > 51 || Math.abs(y) > 52 || Math.abs(x) + Math.abs(y) > 91) continue
        p.support = s
        const z = relief[s.kind ?? 0]
        const i = Math.round(16 + x / 4) + size * Math.round(16 + y / 4)
        const a = (z[i + 1] - z[i - 1]) / 8,
          b = (z[i + size] - z[i - size]) / 8
        const gx = a * s.cos - s.sin * b,
          gy = b * s.cos + s.sin * a
        const slip = p.vy - s.vy
        const toward = Math.max(0, gx * p.vx + gy * slip)
        const impulse = (toward / (1 + gx * gx + gy * gy)) * Math.min(1, dt * 24)
        p.vx -= gx * impulse + p.vx * dt * 3.7
        p.vy -= gy * impulse
        return impulse
      }
      return 0
    },
    // Resolve contact against one of the eight faces, in the reference frame of the moving rock.
    contact(p, r, restitution, water) {
      let impulse = 0
      const bin = lookup(p.x, p.y)
      if (!bin) return 0
      for (const s of bin) {
        const x = p.x - s.x,
          y = p.y - s.y,
          ax = Math.abs(x),
          ay = Math.abs(y)
        const dx = s.w + r - ax,
          dy = s.h + r - ay
        if (dx <= 0 || dy <= 0) continue
        const diag = (dx + dy - s.corner) * Math.SQRT1_2
        if (diag <= 0) continue
        const dist = Math.min(dx, dy, diag)
        let nx = 0,
          ny = 0
        if (dist === diag) {
          nx = Math.sign(x) * Math.SQRT1_2
          ny = Math.sign(y) * Math.SQRT1_2
        } else if (dist === dx) nx = x < 0 ? -1 : 1
        else ny = y < 0 ? -1 : 1
        p.x += nx * dist
        p.y += ny * dist
        const inward = p.vx * nx + (p.vy - s.vy) * ny
        if (inward >= 0) continue
        if (water && -inward > impulse) p.support = s
        impulse = Math.max(impulse, -inward)
        p.vx -= (1 + restitution) * inward * nx
        p.vy -= (1 + restitution) * inward * ny
        if (water && ny === -1) {
          // Tangential runoff on a convex top face.
          p.vx = p.vx * 0.93 + (x < 0 ? -1 : 1) * (9 + Math.min(57, -inward * 0.2))
        }
      }
      return impulse
    },
  }
}

export const DT = 1 / 120
const span = 12,
  across = 68
export function flow(limit = 960, front = false) {
  const drops = []
  const buckets = new Int32Array(across * across)
  const links = new Int32Array(limit)
  function emit(x, y, vx, vy, life = 18, mass = 1) {
    if (drops.length >= limit) return false
    drops.push({ x, y, vx, vy, life, mass, air: 0, phase: Math.random(), support: null })
    return true
  }
  function step(wall, dt = DT) {
    // Local pair forces approximate fluid pressure, cohesion and viscosity. Equal and opposite impulses.
    buckets.fill(-1)
    for (let i = 0; i < drops.length; i++) {
      const p = drops[i]
      if (p.x < 0 || p.x > W || p.y < 0 || p.y > W) continue
      const k = (1 + Math.floor(p.y / span)) * across + 1 + Math.floor(p.x / span)
      for (let b = k - across; b <= k + across; b += across)
        for (let c = b - 1; c <= b + 1; c++)
          for (let j = buckets[c]; j !== -1; j = links[j]) {
            const q = drops[j],
              dx = q.x - p.x,
              dy = q.y - p.y,
              dd = dx * dx + dy * dy
            if (dd > 144 || dd < 0.001) continue
            const r = Math.sqrt(dd),
              w = 1 - r / span
            const pressure = ((Math.max(0, 6 - r) * 1650 - 260) * w * dt) / r
            const ix = dx * pressure + (p.vx - q.vx) * w * dt * 9,
              iy = dy * pressure + (p.vy - q.vy) * w * dt * 9
            const f = (2 * q.mass) / (p.mass + q.mass)
            p.vx -= ix * f
            p.vy -= iy * f
            q.vx += ix * (2 - f)
            q.vy += iy * (2 - f)
          }
      links[i] = buckets[k]
      buckets[k] = i
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i]
      p.life -= dt
      if (p.life < 0 || p.x < -12 || p.x > W + 12 || p.y > W + 330) {
        drops[i] = drops[drops.length - 1]
        drops.pop()
        continue
      }
      // Implicit drag against the local rock face. A shallow film has
      // much more wetted area per unit volume than a falling strand.
      const onFace = front && p.support && p.y >= 0 && p.y < W
      const terminal = onFace
        ? 56 + 38 * Math.min(1, p.mass)
        : p.y < 0
          ? 206
          : p.y > W
            ? 290
            : front
              ? 148
              : 158
      const drag = (G * dt) / terminal
      const wallSpeed = onFace ? p.support.vy : 0
      p.vy = (p.vy + G * dt + drag * wallSpeed) / (1 + drag)
      p.vx *= 1 - (p.y < 0 ? 0.23 : front ? 2.1 : 1.5) * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.support = null
      p.hit = front ? wall.skim(p, dt) : wall.contact(p, 1.9, 0.09, true)
      const turbulence = p.hit / (front ? 175 : 440)
      p.air = Math.max(p.air * (1 - dt * (front ? 9 : 3.2)), Math.min(1, turbulence))
    }
  }
  return { emit, step, drops }
}

export function fly(body, terrain, dt = DT, pool, lag = 0) {
  body.age += dt
  const f = immersion(pool, body, body.x, body.y, body.radius, body.z, lag)
  body.vy += gravity(G, f) * dt
  if (f) {
    const speed = Math.hypot(body.vx, body.vy, body.vz)
    const damping = 1 / (1 + dt * resistance(f, body.radius, 1.9) * speed)
    body.vx *= damping
    body.vy *= damping
    body.vz *= damping
    body.spin *= Math.sqrt(damping)
    body.tumble = (body.tumble || 0) * Math.sqrt(damping)
  }
  body.x += body.vx * dt
  body.y += body.vy * dt
  body.z += body.vz * dt
  body.angle += body.spin * dt
  body.pitch = (body.pitch || 0) + (body.tumble || 0) * dt
  // A shard can bounce off the wall while still within the relief of the stone faces.
  if (body.z > body.radius + 16) return 0
  const impulse = terrain.contact(body, Math.min(21, body.radius * 0.8), 0.16, false)
  if (impulse) {
    body.vz += impulse * 0.42
    body.spin -= body.vx * 0.005
    body.tumble = (body.tumble || 0) + (impulse * 0.14) / body.radius
    body.vx *= 0.76
  }
  return impulse
}

// Collide the volume proxies of freshly separated shards in three dimensions.
// Normal impulse and limited tangential friction use mass proportional to fragment volume.
export function collide(a, b) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z,
    r = 0.88 * (a.radius + b.radius)
  const rr = x * x + y * y + z * z
  if (rr >= r * r || rr < 0.001) return 0
  const d = Math.sqrt(rr),
    nx = x / d,
    ny = y / d,
    nz = z / d
  const invA = 1 / a.radius ** 3,
    invB = 1 / b.radius ** 3
  const f = invA / (invA + invB),
    g = 1 - f
  const depth = r - d
  a.x -= nx * depth * f
  a.y -= ny * depth * f
  a.z -= nz * depth * f
  b.x += nx * depth * g
  b.y += ny * depth * g
  b.z += nz * depth * g
  const vx = b.vx - a.vx,
    vy = b.vy - a.vy,
    vz = b.vz - a.vz
  const closing = -(vx * nx + vy * ny + vz * nz)
  if (closing <= 0) return 0
  const normal = closing * 1.2
  const tangent = Math.max(
    -normal * 0.19,
    Math.min(normal * 0.19, (vy * nx - vx * ny - a.spin * a.radius - b.spin * b.radius) * 0.23),
  )
  const ix = nx * normal + ny * tangent,
    iy = ny * normal - nx * tangent
  a.vx -= ix * f
  a.vy -= iy * f
  a.vz -= nz * normal * f
  b.vx += ix * g
  b.vy += iy * g
  b.vz += nz * normal * g
  a.spin += (2.5 * f * tangent) / a.radius
  b.spin += (2.5 * g * tangent) / b.radius
  return closing
}
