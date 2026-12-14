import { W, S, clamp } from './physics.mjs'

// The pool extends from the stone faces toward the camera. Both axes use
// the same cell size so an impact spreads in rings across the free surface.
export const spacing = 6,
  cross = W / spacing + 1,
  rows = 15
export const poolDepth = (rows - 1) * spacing,
  viewSlope = 0.27
const dx = spacing,
  last = cross - 1,
  speed = 264
// Ripples on the water facing the camera, in board coordinates.
export const resolution = 96
const cell = W / resolution
export function basin(onEntry) {
  const z = new Float32Array(resolution ** 2)
  const velocity = new Float32Array(z.length)
  const ripples = new Uint8Array(z.length).fill(128)
  let wakeLife = 0
  function disturb(x, y, impulse, radius) {
    if (!impulse) return
    wakeLife = 4
    const cx = x / cell - 0.5,
      cy = y / cell - 0.5,
      r = radius / cell
    for (let j = Math.max(1, Math.floor(cy - r)); j < Math.min(resolution - 1, cy + r); j++) {
      for (let i = Math.max(1, Math.floor(cx - r)); i < Math.min(resolution - 1, cx + r); i++) {
        const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r)
        if (d2 < 1) velocity[j * resolution + i] += impulse * (1 - d2) ** 2 * (1 - 4 * d2)
      }
    }
  }
  function propagate(dt) {
    const n = resolution
    const drag = Math.exp(-dt * 3.8)
    for (let j = 1; j < n - 1; j++) {
      for (let i = 1; i < n - 1; i++) {
        const k = j * n + i
        if ((j + 0.5) * cell < line[Math.round((i * cell) / dx)]) {
          z[k] = velocity[k] = 0
          continue
        }
        const lap = z[k - 1] + z[k + 1] + z[k - n] + z[k + n] - 4 * z[k]
        velocity[k] = (velocity[k] + dt * ((speed / cell) ** 2 * lap - 22 * z[k])) * drag
      }
    }
    for (let k = 0; k < z.length; k++) {
      z[k] += dt * velocity[k]
      ripples[k] = Math.max(0, Math.min(255, Math.round(128 + z[k] * 12)))
    }
  }
  const surface = new Float32Array(cross * rows)
  const line = surface.subarray(0, cross)
  const v = new Float32Array(surface.length)
  const foam = new Float32Array(surface.length)
  const texture = new Float32Array(surface.length * 4)
  let mean = W,
    target = W
  surface.fill(W)
  function translate(dy) {
    if (!dy) return
    for (let k = 0; k < surface.length; k++) surface[k] += dy
    mean += dy
  }
  function setLevel(y, receding = false) {
    // Carry the ordinary rise through a score-driven outflow.
    if (!receding) translate(Math.max(y - target, -mean))
    target = y
  }
  function immersion(x, y, r = S / 2, z = 0) {
    return clamp((y + r - height(x, z)) / (2 * r))
  }
  function height(x, z = 0) {
    const pos = clamp(x / W) * last
    const i = Math.min(last - 1, Math.floor(pos))
    const j = Math.round(clamp(z / poolDepth) * (rows - 1))
    const k = j * cross + i
    return surface[k] + (surface[k + 1] - surface[k]) * (pos - i)
  }
  function enter(x, z, radius, vy, lag = 0) {
    const j = Math.round(clamp(z / poolDepth) * (rows - 1))
    const speed = vy - v[j * cross + Math.round(x / dx)] - (target - mean) * 6.8
    if (speed < 105) return
    // Compress the displaced volume smoothly for the finite spray budget.
    const strength = ((radius / 29) ** 1.5 * speed) / 1350
    const load = (3 * strength) / (2 + strength)
    const y = height(x, z)
    strike(x, (560 * strength) / (1.3 + strength), z, Math.min(1, load * 0.85))
    disturb(x, y + 14, 150 * load, radius + 12)
    onEntry?.({ x, y, z, load, radius, speed, lag })
  }
  function strike(x, impulse, z = 0, air = 0) {
    const cx = x / dx,
      cz = Math.min(rows - 1, Math.max(0, z / dx))
    const radius = 2.8 + Math.min(1, Math.abs(impulse) / 400)
    for (let j = Math.max(0, Math.floor(cz - 10)); j <= Math.min(rows - 1, cz + 10); j++) {
      for (let i = Math.max(0, Math.floor(cx - 10)); i <= Math.min(last, cx + 10); i++) {
        const k = j * cross + i
        const r2 = ((i - cx) ** 2 + (j - cz) ** 2) / (radius * radius)
        const weight = Math.exp(-0.5 * r2)
        v[k] += impulse * (1 - 0.5 * r2) * weight
        foam[k] = Math.min(1, foam[k] + air * weight)
      }
    }
  }
  function step(dt) {
    if (dt * speed * Math.SQRT2 > dx) {
      step(dt / 2)
      step(dt / 2)
      return
    }
    translate((target - mean) * (1 - Math.exp(-dt * 6.8)))
    if (wakeLife > 0) {
      propagate(dt)
      wakeLife -= dt
    }
    const drag = Math.exp(-dt * 2.6),
      decay = Math.exp(-dt * 1.88)
    // Reflect at the walls. Aerated water drifts away from the falls.
    for (let j = rows - 1; j >= 0; j--) {
      for (let i = 0; i <= last; i++) {
        const k = j * cross + i,
          h = surface[k]
        const left = i ? k - 1 : k,
          right = i < last ? k + 1 : k
        const back = j ? k - cross : k,
          front = j < rows - 1 ? k + cross : k
        const lap = surface[left] + surface[right] + surface[back] + surface[front] - 4 * h
        const a = (speed / dx) ** 2 * lap - 20 * (h - mean)
        const velocity = (v[k] + a * dt) * drag
        v[k] = velocity / (1 + Math.abs(velocity) * dt * 0.009)
        const drift = 9 * (foam[back] - foam[k]) + 3 * (foam[left] + foam[right] - 2 * foam[k])
        foam[k] = (foam[k] + dt * drift) * decay
      }
    }
    for (let k = 0; k < surface.length; k++) surface[k] += dt * v[k]
  }
  function sample() {
    for (let k = 0; k < surface.length; k++) {
      const i = k % cross
      texture[4 * k] = surface[k]
      texture[4 * k + 1] = (surface[i < last ? k + 1 : k] - surface[i ? k - 1 : k]) / (2 * dx)
      texture[4 * k + 2] = foam[k]
      texture[4 * k + 3] = v[k]
    }
    return texture
  }
  return {
    line,
    ripples,
    sample,
    disturb,
    height,
    immersion,
    get mean() {
      return mean
    },
    strike,
    enter,
    setLevel,
    step,
  }
}
