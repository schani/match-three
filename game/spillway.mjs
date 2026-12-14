import { W, G, DT, clamp } from './physics.mjs'

// Traces on dam.webp, in its original 887px coordinate system. Each last
// chute ends at the upstream boundary of the shelf. [x, y, half width].
// prettier-ignore
export const chutes = [
  [[267,418,28],[234,449,32],[189,498,49]],
  [[307,422,26],[284,451,26],[262,498,39]],
  [[368,425,47],[342,452,42],[313,498,43]],
  [[423,409,40],[398,440,35],[380,498,43]],
  [[466,403,33],[447,442,40],[436,498,33]],
  [[509,408,29],[486,437,28],[476,498,31]],
  [[564,409,45],[544,439,34],[538,498,40]],
  [[599,408,25],[613,436,27],[622,498,45]],
  [[646,414,36],[677,442,33],[696,498,44]],
  [[706,429,31],[746,451,28],[782,498,29]],
]
export const pitch = 6,
  columns = W / pitch,
  rows = 16,
  rim = -4
const count = columns * rows,
  last = count - columns
const bell = (x) => Math.exp(-x * x)
function rock(x, z) {
  const ridge =
    0.95 * Math.sin(0.086 * x + 0.037 * z) +
    0.65 * Math.cos(0.203 * x - 0.065 * z) +
    0.45 * Math.sin(0.34 * x + 0.084 * z) +
    0.55 * Math.sin(0.22 * z + 0.005 * x)
  const shoulder = 5 * bell((x - 44) / 63) + 6 * bell((x - 714) / 49) + 3 * bell((x - 396) / 33)
  const sill = 1.9 * Math.cos(0.039 * x + 0.067 * z) + 1.5 * Math.sin(0.059 * x - 0.033 * z)
  // High basalt outcrops split the sheet just before the brink.
  const crest =
    8 * bell((x - 60 - 0.18 * z) / 17) +
    6 * bell((x - 181) / 14) +
    10 * bell((x - 331 + 0.27 * z) / 16) +
    6.5 * bell((x - 400) / 29) +
    8 * bell((x - 516 - 0.33 * z) / 18) +
    8 * bell((x - 668) / 21) +
    8 * bell((x - 747) / 22)
  return (
    shoulder * 0.7 +
    ridge * 1.28 +
    3.3 * (1 - z / 96) +
    (sill + 0.75) * clamp((z - 44) / 44) +
    crest * bell((z - 78) / 24)
  )
}

// A pressure-driven shallow layer on the x,z plane. Each edge stores a
// signed volume flux per unit width, shared by its two neighboring cells.
export function spillway(liquid, film, rng = Math.random) {
  const bed = new Float32Array(count),
    depth = new Float32Array(count)
  const east = new Float32Array(count),
    forward = new Float32Array(count)
  const inlet = new Float32Array(columns),
    sideways = new Float32Array(columns),
    pending = new Float64Array(columns)
  const surface = new Float32Array(count * 4)
  for (let k = 0; k < count; k++) {
    bed[k] = rock(((k % columns) + 0.5) * pitch, Math.floor(k / columns) * pitch)
  }
  let time = 0
  // One unit of particle mass corresponds to 40 cell-depth units here.
  const volume = 40
  function feed(dt, rate) {
    inlet.fill(0)
    sideways.fill(0)
    let sum = 0
    for (let i = 0; i < chutes.length; i++) {
      const [x, y, w] = chutes[i][2]
      const surge = 1 + 0.31 * Math.sin(1.84 * time + 3.2 * i) + 0.19 * Math.cos(3.68 * time + 1.65 * i)
      const center = x + w * 0.24 * Math.sin(1.3 * time + 2 * i)
      const slope = (x - chutes[i][1][0]) / (y - chutes[i][1][1])
      for (let j = 0; j < columns; j++) {
        const u = (((j + 0.5) * 887) / columns - center) / w
        if (Math.abs(u) >= 1) continue
        const q = ((1 - u * u) ** 2 * surge) / (1 + slope * slope * 0.38)
        inlet[j] += q
        sideways[j] += q * slope * 82
        sum += q
      }
    }
    const weight = (rate * volume * dt) / sum
    for (let j = 0; j < columns; j++) {
      const h = inlet[j] * weight
      depth[j] += h
      // Retain the incoming lateral momentum as the falls hit the shelf.
      if (j + 1 < columns) east[j] += 0.5 * (sideways[j] + sideways[j + 1]) * weight
      forward[j] += h * 55
    }
  }
  function flux(a, b, previous, dt) {
    const high = Math.max(bed[a], bed[b])
    const left = Math.max(0, bed[a] + depth[a] - high)
    const right = Math.max(0, bed[b] + depth[b] - high)
    const pressure = (0.5 * G * (left * left - right * right)) / pitch
    const q = (previous + pressure * dt) / (1 + dt * 5.5)
    // Each of four edges can spend at most a quarter of the donor's water.
    const limit = (0.25 * pitch) / dt
    return Math.max(-right * limit, Math.min(left * limit, q))
  }
  function advance(dt, rate) {
    time += dt
    if (rate > 0) feed(dt, rate)
    for (let k = 0; k < count; k++) {
      if ((k + 1) % columns) east[k] = flux(k, k + 1, east[k], dt)
      forward[k] =
        k < last
          ? flux(k, k + columns, forward[k], dt)
          : depth[k] * Math.min((0.25 * pitch) / dt, Math.sqrt(G * depth[k]))
    }
    for (let k = 0; k < count; k++) {
      const inflow = (k >= columns ? forward[k - columns] : 0) + (k ? east[k - 1] : 0)
      depth[k] = Math.max(0, depth[k] + ((inflow - east[k] - forward[k]) * dt) / pitch)
    }
    for (let i = 0; i < columns; i++) {
      const k = last + i
      pending[i] += (forward[k] * dt) / (pitch * volume)
      if (pending[i] < 0.8) continue
      const vx = (east[k - 1] + east[k]) / (0.5 + 2 * depth[k])
      const vy = forward[k] / Math.max(0.1, depth[k])
      const x = (i + rng()) * pitch,
        y = rim - bed[k] - depth[k]
      const stream = rng() < 0.65 ? film : liquid
      if (stream.emit(x, y, vx, vy, 18, 0.8)) pending[i] -= 0.8
    }
  }
  function step(dt = DT, rate = 185 * (1 + 0.046 * Math.sin(time * 0.64))) {
    const steps = Math.ceil(dt / DT)
    for (let i = 0; i < steps; i++) advance(dt / steps, rate)
  }
  // Geometry and shading use the same bed, depth and flow as the solver.
  function sample() {
    for (let k = 0; k < count; k++) {
      const h = depth[k],
        inv = 1 / (0.5 + 2 * h)
      surface[k * 4] = bed[k]
      surface[k * 4 + 1] = h
      surface[k * 4 + 2] = (east[k] + (k ? east[k - 1] : 0)) * inv
      surface[k * 4 + 3] = (forward[k] + (k >= columns ? forward[k - columns] : forward[k])) * inv
    }
    return surface
  }
  return { step, sample, depth, bed, pending, volume }
}
