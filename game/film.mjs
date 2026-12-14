import { G, relief, reliefSize as n, clamp } from './physics.mjs'

// One finite-volume grid in each stone's material coordinates. One unit of
// depth covers a 4 x 4 cell. Carrier particles exchange volume with the grid.
export const pitch = 4
const mid = (n - 1) / 2,
  edge = 12
const lo = mid - edge,
  hi = mid + edge
const field = () => new Float32Array(n * n)
export const volume = 3.6
export const capacity = 0.036
export function coating(s) {
  const z = relief[s.kind ?? 0]
  const pores = field(),
    retention = field()
  let depth = field(),
    next = field()
  const rim = new Float32Array(3 * n)
  let seed = 391 + (s.identity?.variant ?? 0)
  for (let k = 0; k < retention.length; k++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    retention[k] = 0.007 + 0.029 * (seed / 4294967296) ** 2
  }

  function add(x, y, mass) {
    const u = Math.min(hi, Math.max(lo, mid + x / pitch))
    const v = Math.min(hi, Math.max(lo, mid + y / pitch))
    const i = Math.floor(u),
      j = Math.floor(v),
      k = j * n + i
    const a = u - i,
      b = v - j
    depth[k] += mass * (1 - a) * (1 - b)
    depth[k + 1] += mass * a * (1 - b)
    depth[k + n] += mass * (1 - a) * b
    depth[k + n + 1] += mass * a * b
  }

  function step(dt, stone, drain, pool) {
    next.fill(0)
    const gx = stone.sin ?? Math.sin(stone.angle || 0)
    const gy = stone.cos ?? Math.cos(stone.angle || 0)
    // In the stone's frame the driving force vanishes during free fall.
    const gravity = clamp(1 - (stone.acceleration || 0) / G)
    for (let j = lo; j <= hi; j++)
      for (let i = lo, k = j * n + lo; i <= hi; i++, k++) {
        // A retreating surface exposes saturated rock and a thin draining film.
        if (pool && stone.y + 68 > pool.mean) {
          const u = (i - mid) * pitch, v = (j - mid) * pitch
          if (stone.y + u * gx + v * gy >= pool.height(stone.x + u * gy - v * gx)) {
            pores[k] = capacity
            next[k] = retention[k] + 0.028
            continue
          }
        }
        const h = depth[k]
        if (h === 0 && pores[k] === 0) continue
        // Finite pore storage. A passing stream leaves a slower drying stain.
        const uptake = Math.min(h * Math.min(1, dt * 3.6), (capacity - pores[k]) * Math.min(1, dt * 3))
        pores[k] = Math.max(0, pores[k] + uptake - dt * 0.008)
        const free = Math.max(0, h - uptake - dt * 0.0025)
        const mobile = Math.max(0, free - retention[k] * (1 - (0.6 * pores[k]) / capacity))
        next[k] += free
        if (!mobile) continue

        // Tangent projection of gravity and the lateral head gradient. Adhesion
        // draws a contact line toward an already wetted path. Thin films stall
        // under viscous drag, thicker ones coalesce and drain much faster.
        const zx = (z[k + 1] - z[k - 1]) / (2 * pitch)
        const zy = (z[k + n] - z[k - n]) / (2 * pitch)
        const normal = (gx * zx + gy * zy) / (1 + zx * zx + zy * zy)
        const dx =
          gravity * (gx - zx * normal) +
          (depth[k - 1] - depth[k + 1]) * 0.24 +
          (pores[k + 1] - pores[k - 1]) * 1.35
        const dy = gravity * (gy - zy * normal) + (depth[k - n] - depth[k + n]) * 0.24
        const mobility = (48 * mobile * mobile) / (0.006 + mobile * mobile)
        // Bound the sum of outgoing fluxes to the available volume (CFL).
        const flux = mobile * Math.min((dt * mobility) / pitch, 0.96 / (0.0001 + Math.abs(dx) + Math.abs(dy)))
        const x = flux * Math.abs(dx),
          y = flux * Math.abs(dy)
        next[k] -= x + y
        if ((dx < 0 && i === lo) || (dx > 0 && i === hi)) rim[j + (dx < 0 ? n : 2 * n)] += x
        else next[k + (dx < 0 ? -1 : 1)] += x
        if (dy > 0 && j === hi) rim[i] += y
        else if (dy < 0 && j === lo) next[k] += y
        else next[k + (dy < 0 ? -n : n)] += y
      }
    const old = depth
    depth = next
    next = old
    for (let i = 0; i < rim.length; i++) {
      if (!rim[i]) continue
      rim[i] = Math.max(0, rim[i] - dt * 0.008)
      if (rim[i] < 0.33 * volume) continue
      const side = i < n ? 0 : i < 2 * n ? -1 : 1
      const x = side ? side * 52 : (i - mid) * pitch
      const y = side ? ((i % n) - mid) * pitch : 55
      if (drain(x, y, side, rim[i] / volume)) rim[i] = 0
    }
  }

  return {
    add,
    step,
    pores,
    rim,
    z,
    get depth() {
      return depth
    },
  }
}

export function wetting() {
  const surfaces = new WeakMap()
  const get = (s) => surfaces.get(s.identity ?? s)
  function transfer(p, front, dt) {
    const s = p.support
    if (!s || (!front && p.hit < 75)) return
    let state = get(s)
    if (!state) {
      state = coating(s)
      surfaces.set(s.identity ?? s, state)
    }
    const dx = p.x - s.x,
      dy = p.y - s.y,
      scale = s.scale || 1
    const x = (dx * s.cos + dy * s.sin) / scale,
      y = (dy * s.cos - dx * s.sin) / scale
    const fraction = front ? dt * (0.112 + Math.min(0.52, p.hit * 0.005)) : Math.min(0.12, p.hit * 0.00017)
    const take = p.mass * fraction
    // Distribute contact over the width of the rivulet.
    if (front) {
      const width = Math.min(5, 3 + 2 * p.mass)
      state.add(x, y, take * volume * 0.5)
      state.add(x - width, y, take * volume * 0.25)
      state.add(x + width, y, take * volume * 0.25)
    } else state.add(x, y, take * volume)
    p.mass -= take
  }
  function step(stones, dt, runoff, pool) {
    for (const s of stones) {
      if (!s) continue
      let state = get(s)
      if (!state && pool && s.y + 60 > pool.mean) {
        state = coating(s)
        surfaces.set(s.identity ?? s, state)
      }
      if (!state) continue
      state.step(dt, s, (x, y, side, mass) => {
        const scale = s.scale ?? 1
        return runoff.emit(
          s.x + scale * (s.cos * x - s.sin * y),
          s.y + scale * (s.sin * x + s.cos * y),
          side * 32 - s.sin * 74,
          64 + s.vy,
          18,
          mass,
        )
      }, pool)
    }
  }
  // When a stone fractures, release the unabsorbed film from each strip at
  // its center of mass. Moisture in the pores stays inside the fragments.
  function release(s, runoff) {
    const state = get(s)
    if (!state) return
    const { depth, rim } = state
    for (let i = lo; i <= hi; i++) {
      let total = rim[i],
        moment = rim[i] * edge
      for (let j = lo; j <= hi; j++) {
        const h = depth[j * n + i]
        total += h
        moment += h * (j - mid)
      }
      if (i === lo || i === hi) {
        const start = i === lo ? n : 2 * n
        for (let j = lo; j <= hi; j++) {
          total += rim[start + j]
          moment += rim[start + j] * (j - mid)
        }
      }
      if (!total) continue
      const x = (i - mid) * pitch,
        y = (moment * pitch) / total
      runoff.emit(
        s.x + s.cos * x - s.sin * y,
        s.y + s.sin * x + s.cos * y,
        x * 1.3,
        105 + s.vy,
        18,
        total / volume,
      )
    }
    surfaces.delete(s.identity ?? s)
  }
  return { transfer, step, get, release }
}
