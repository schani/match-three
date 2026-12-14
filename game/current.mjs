import { W, clamp, reliefSize as n } from './physics.mjs'
import { capacity, pitch as cellSize } from './film.mjs'

// Downsample the water for display. The stone grids keep their own resolution.
// R = volume, G = wet lip of a stone, B = aeration, A = space outside solid rock.
const pitch = 6,
  width = W / pitch,
  start = 80,
  height = width + Math.ceil((start + 224) / pitch)
export function currentMap() {
  const pixels = new Uint8ClampedArray(width * height * 4)
  const density = new Float32Array(width * height)
  const air = new Float32Array(width * height)
  // Free stream and surface film each carry depth, momentum and aeration.
  const film = new Uint8ClampedArray(pixels.length)
  const coat = new Uint8ClampedArray(pixels.length)
  const motion = new Uint8ClampedArray(2 * density.length)
  const vx = new Float32Array(density.length)
  const vy = new Float32Array(density.length)
  const bubbles = new Float32Array(density.length)

  function deposit(buffer, x, y, rx, ry, shear, strength, particle) {
    const cx = x / pitch - 0.5,
      cy = (y + start) / pitch - 0.5
    const w = rx / pitch,
      h = ry / pitch
    const bottom = Math.min(height - 1, cy + h)
    for (let j = Math.max(0, Math.ceil(cy - h)); j <= bottom; j++) {
      const u = cx + (j - cy) * shear
      const end = Math.min(width - 1, u + w)
      const r = 1 - ((j - cy) / h) ** 2
      for (let i = Math.max(0, Math.ceil(u - w)); i <= end; i++) {
        const weight = r - ((i - u) / w) ** 2
        if (weight <= 0) continue
        const k = j * width + i,
          mass = strength * weight * weight
        buffer[k] += mass
        if (particle) {
          vx[k] += particle.vx * mass
          vy[k] += particle.vy * mass
          bubbles[k] += (particle.air ?? 0) * mass
        }
      }
    }
  }
  function pressure(x, y) {
    const col = Math.max(0, Math.min(width - 1, Math.floor(x / pitch)))
    const row = Math.max(0, Math.min(height - 1, Math.floor((y + start) / pitch)))
    return pixels[4 * (row * width + col)]
  }
  // Rasterize the retained water in the current pose, including rolling,
  // falling and swapping stones. Interpolate from their local surface grid.
  function project(k, d, p, z, u, v) {
    const a = Math.floor(u),
      b = Math.floor(v),
      i = a + b * n
    const x = u - a,
      y = v - b
    const tl = (1 - x) * (1 - y),
      tr = x * (1 - y),
      bl = (1 - x) * y,
      br = x * y
    const h = tl * d[i] + tr * d[i + 1] + bl * d[i + n] + br * d[i + n + 1]
    coat[k] = (255 * h) / (h + 0.042)
    coat[k + 1] = (255 * (tl * p[i] + tr * p[i + 1] + bl * p[i + n] + br * p[i + n + 1])) / capacity
    coat[k + 2] = 11 * (tl * z[i] + tr * z[i + 1] + bl * z[i + n] + br * z[i + n + 1])
    coat[k + 3] = 255
  }
  function shoulder(s, state) {
    const cs = (s.cos ?? 1) / (s.scale ?? 1),
      sn = (s.sin ?? 0) / (s.scale ?? 1)
    const depth = state?.depth
    const left = pressure(s.x - 52, s.y - 36)
    const right = pressure(s.x + 52, s.y - 36)
    const bottom = Math.min(height - 1, Math.floor((s.y + start + 53) / pitch))
    const end = Math.min(width - 1, Math.floor((s.x + 61) / pitch))
    for (let j = Math.max(0, Math.floor((s.y + start - 68) / pitch)); j <= bottom; j++) {
      const y = (j + 0.5) * pitch - start - s.y
      for (let i = Math.max(0, Math.floor((s.x - 61) / pitch)); i <= end; i++) {
        const k = (j * width + i) * 4
        const dx = (i + 0.5) * pitch - s.x
        const local = dx * cs + y * sn,
          x = Math.abs(local)
        const dy = y * cs - dx * sn
        if (state && x <= 52 && Math.abs(dy) <= 52 && x + Math.abs(dy) < 93)
          project(k, depth, state.pores, state.z, (n - 1) / 2 + local / cellSize, (n - 1) / 2 + dy / cellSize)
        const bend = (x / 55) ** 2
        const lip = dy + s.h + 2 - 12 * bend * bend
        if (Math.abs(lip) < 18) {
          const incoming = pressure(s.x + dx, s.y + y - 8)
          const wet = Math.max(incoming, (local < 0 ? left : right) * clamp((x - 16) / 32))
          const foam = wet * (1 - (lip / 18) ** 2) ** 2
          pixels[k + 1] = Math.max(pixels[k + 1], foam)
        }
        const a = x - s.w,
          b = Math.abs(dy) - s.h
        const distance = Math.max(a, b, (a + b + s.corner) * Math.SQRT1_2)
        pixels[k + 3] = Math.min(pixels[k + 3], 255 * clamp((distance + 13) / 17))
      }
    }
  }
  function clear() {
    density.fill(0)
    vx.fill(0)
    vy.fill(0)
    bubbles.fill(0)
  }
  function update(drops, stones, dt, surface = [], wet) {
    clear()
    coat.fill(0)
    for (const p of drops) {
      if (p.y < -start - 44) continue
      const reach = 19 + Math.min(15, Math.abs(p.vy) * 0.06)
      const lateral = p.vx / Math.max(126, Math.abs(p.vy))
      deposit(
        density,
        p.x,
        p.y,
        18 + Math.min(12, Math.max(0, p.y - W) * 0.15),
        reach,
        lateral,
        p.mass ?? 1,
        p,
      )
    }
    const blend = 1 - Math.exp(-dt * 12),
      decay = Math.exp(-dt * 8)
    for (let i = 0, k = 0; i < density.length; i++, k += 4) {
      const d = density[i]
      pixels[k] += blend * ((255 * d) / (d + 3.4) - pixels[k])
      pixels[k + 1] = 0
      const inv = 1 / (d + 0.1)
      motion[i * 2] = 128 + vx[i] * inv * 0.22
      motion[i * 2 + 1] = vy[i] * inv * 0.21
      pixels[k + 2] = 255 * Math.min(1, air[i] + bubbles[i] * inv * 0.84)
      pixels[k + 3] = 255
      air[i] = Math.min(1.4, air[i]) * decay
    }
    for (const s of stones) if (s) shoulder(s, wet?.get(s))
    clear()
    for (const p of surface) {
      if (p.y < -start - 44) continue
      const shear = Math.max(-1, Math.min(1, p.vx / Math.max(64, p.vy)))
      const radius = 13.5 + 3.5 * p.phase
      deposit(density, p.x, p.y, radius, 18 + Math.min(18, Math.abs(p.vy) * 0.065), shear, p.mass ?? 1, p)
    }
    const mix = 1 - Math.exp(-dt * 15)
    for (let i = 0, k = 0; i < density.length; i++, k += 4) {
      const d = density[i],
        inv = 1 / (d + 0.05)
      film[k] += mix * ((255 * d) / (d + 1.9) - film[k])
      film[k + 1] = 128 + vx[i] * inv * 0.25
      film[k + 2] = 255 * bubbles[i] * inv
      film[k + 3] = vy[i] * inv * 0.27
    }
  }
  function impact(p) {
    deposit(air, p.x, p.y, 26, 14, 0, (p.mass ?? 1) * Math.min(0.5, p.hit / 1100))
  }
  function splash(x, y, force) {
    const rock = force > 2
    deposit(air, x, y, rock ? 88 : 47, rock ? 59 : 35, 0, rock ? 1.4 : 0.045)
  }
  return { pixels, film, coat, motion, width, height, start, pitch, update, impact, splash }
}
