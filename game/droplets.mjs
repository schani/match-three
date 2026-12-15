import { G, W, clamp } from './physics.mjs'
import { poolDepth } from './basin.mjs'

const pinnedRadius = 4.8
export const points = 20, maxDrops = 144
const curvature = 2 * Math.cos((2 * Math.PI) / points)
const directions = Array.from({ length: points }, (_, i) => {
  const a = (i * Math.PI * 2) / points
  return [Math.sin(a), -Math.cos(a)]
})

// A fixed roughness field gives each contact patch a different release threshold.
function adhesion(x, y) {
  return 0.94 + 0.31 * Math.sin(0.57 * x + 0.39 * y) + 0.2 * Math.sin(0.23 * x - 0.83 * y)
}

// Each part of the contact line wets a different patch of glass. Receding
// edges hang back while the leading edge advances with the bulk of the water.
function footprint(p, dt) {
  const { rim, rx, ry } = p
  const mobility = p.draining ? 1 : 1 - Math.exp(-dt * 58)
  const skew = p.skew * Math.exp(-p.age * 3)
  for (let i = 0; i < points; i++) {
    const [u, v] = directions[i]
    const y = ry * v
    const x = rx * (u + skew * v)
    const grip = adhesion(p.x + x, p.y + y)
    const spread = 1 + (grip - 0.94) * (0.29 + 0.21 * p.wetting)
    const trailing = Math.max(0, -v)
    const neck = p.tail * trailing ** 8
    const dx = x * spread * (1 - 0.24 * neck) - p.lean * neck
    const dy = y * (spread + neck)
    const follow = !p.age || p.draining ? 1 : mobility / (1 + grip * trailing)
    rim[i * 2] += (dx - rim[i * 2]) * follow
    rim[i * 2 + 1] += (dy - rim[i * 2 + 1]) * follow
  }
  // Surface tension rounds sharp corners between neighboring contact points.
  for (let i = 0; i < rim.length; i++) {
    const a = (i + rim.length - 2) % rim.length, b = (i + 2) % rim.length
    rim[i] += 0.11 * (rim[a] + rim[b] - curvature * rim[i])
  }
}

function slide(p, dt) {
  // Weight scales with volume, capillary retention with contact perimeter.
  const load = clamp(1 - (pinnedRadius / p.r) ** 2)
  const drag = 1 / (1 + (dt * 385) / p.r)
  // The side with less resistance advances first.
  const bias = adhesion(p.x - p.r, p.y) - adhesion(p.x + p.r, p.y)
  p.vx = (p.vx + (p.slipping ? 0.38 * bias * G * dt : 0)) * drag
  p.x += p.vx * dt
  if (!p.slipping) {
    // Fluid collects at the lower edge while the trailing contact line is pinned.
    p.strain += dt * (1.2 + 1.2 * p.wetting) * load
    p.slipping = load > 0 && p.strain >= adhesion(p.x, p.y)
  }
  if (p.slipping) {
    const force = G * (0.62 * load + 0.38 * p.strain)
    p.vy = (p.vy + force * dt) * drag
    // The trailing edge catches up, dissipating the stored deformation.
    p.strain = Math.max(0, p.strain - (Math.max(0, p.vy) * dt) / (1.45 * p.r))
    if (!p.strain) p.slipping = false
  } else {
    p.vy *= drag
    if (Math.abs(p.vy) < 1) p.vy = 0
    if (!load) p.r = Math.sqrt(Math.max(0, p.r * p.r - 1.5 * dt))
  }
  const travel = p.vy * dt
  p.y += travel
  p.lean = (p.lean + p.vx * dt) / (1 + 6 * dt)
  p.tail = Math.min(1.7, (p.tail + Math.max(0, travel) / p.r) / (1 + dt * (p.slipping ? 2 : 8)))
}

export function droplets(pool) {
  const drops = []

  function deposit(x, y, r, vx = 0, vy = 0) {
    if (drops.length >= maxDrops || x < 0 || x > W) return
    const wetting = 0.5 + 0.5 * Math.sin(x * 1.73 + y * 2.37)
    const p = {
      x, y, r, vx, vy, wetting, rx: r, ry: r, age: 0, strain: 0, tail: 0, lean: 0,
      skew: vx / (Math.abs(vx) + 180), rim: new Float32Array(points * 2),
    }
    footprint(p, 0)
    drops.push(p)
  }

  function stick(p) {
    const r = p.r * 3.8
    deposit(p.x, p.y, r, p.vx * 0.27, p.vy * 0.34)
    // Fast splats break into a main drop and a scattering of fine spray.
    if (r < 4 || !p.vz) return
    const count = Math.min(6, Math.floor((p.vz * r) / 1050))
    for (let j = 0; j < count; j++) {
      const angle = Math.random() * 2 * Math.PI
      const distance = r * (1.3 + 2.4 * Math.random())
      deposit(p.x + distance * Math.cos(angle), p.y + distance * Math.sin(angle), 0.8 + Math.random() * 1.45)
    }
  }

  function touches(p, depth) {
    for (let i = 0; i < p.rim.length; i += 2) {
      if (p.y + p.rim[i + 1] >= pool.height(p.x + p.rim[i], depth)) return true
    }
    return false
  }

  function step(dt, depth = poolDepth) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i]
      if (p.draining) {
        // Keep the neck attached to the moving surface as it draws the drop in.
        p.ry -= 325 * dt
        p.rx -= 135 * dt
        p.y = pool.height(p.x, depth) - p.ry
        if (Math.min(p.rx, p.ry) <= 0) drops.splice(i, 1)
        else footprint(p, dt)
        continue
      }
      p.age += dt
      const wasSlipping = p.slipping
      slide(p, dt)
      if (wasSlipping && !p.slipping && p.tail > 0.68 && drops.length < maxDrops) {
        const r = Math.min(2, p.r * 0.18)
        deposit(p.x + p.rim[0], p.y + p.rim[1], r)
        p.r = Math.cbrt(p.r ** 3 - r ** 3)
      }
      if (p.x < 0 || p.x > W || p.r < 0.5) {
        drops.splice(i, 1)
        continue
      }
      for (let j = i + 1; j < drops.length; j++) {
        const q = drops[j]
        if (q.draining) continue
        if (((q.x - p.x) / (q.rx + p.rx)) ** 2 + ((q.y - p.y) / (q.ry + p.ry)) ** 2 > 1) continue
        const volume = p.r ** 3 + q.r ** 3
        const share = q.r ** 3 / volume
        p.x += (q.x - p.x) * share
        p.y += (q.y - p.y) * share
        p.vx += (q.vx - p.vx) * share
        p.vy += (q.vy - p.vy) * share
        p.r = Math.cbrt(volume)
        p.strain += (q.strain - p.strain) * share
        // Coalescence releases surface energy, strongest for equal-sized drops.
        if (p.r > pinnedRadius) p.strain = Math.max(p.strain, 4 * share * (1 - share))
        p.slipping = p.slipping || q.slipping || p.strain >= 0.8
        p.age = 0
        drops.splice(j--, 1)
      }
      // The flattened footprint recoils, then elongates as the drop runs.
      const recoil = Math.exp(-20 * p.age) * Math.cos(53 * p.age)
      const stretch = 0.91 + 0.22 * p.wetting + 0.17 * p.strain + 0.18 * clamp(p.vy / 85) - 0.16 * recoil
      p.rx = (p.r * (1 + 0.22 * recoil)) / Math.sqrt(stretch)
      p.ry = p.r * stretch
      footprint(p, dt)
      const line = pool.height(p.x, depth)
      if (p.y + 1.5 * p.ry + 15 >= line && touches(p, depth)) {
        pool.strike(p.x, p.r * (2 + 0.012 * Math.max(0, p.vy)), depth, 0.03)
        p.draining = true
        p.tail = 0
        p.ry = Math.max(0, (line - p.y + p.ry) / 2)
        p.y = line - p.ry
        if (!p.ry) drops.splice(i, 1)
        else footprint(p, dt)
      }
    }
  }
  return { drops, stick, step }
}
