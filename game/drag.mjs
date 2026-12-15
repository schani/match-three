import { S, densityRatio, swapMs, swapProgress } from './physics.mjs'

export const dragRate = 22050
const rate = dragRate
export const surfaces = {
  Granite: { hz: 109, grain: 0.23, grit: 0.32, spacing: 5, seat: 1.2 },
  Gravel: { hz: 139, grain: 0.13, grit: 0.43, spacing: 2.4, seat: 0.72 },
  Basalt: { hz: 84, grain: 0.42, grit: 0.13, spacing: 11, seat: 1.45 },
}

// Sample a rough joint by distance. Slowing down spreads the same ridges out in time.
function profile(size, random) {
  let start = 0, end = 0, a = 0, b = 0
  return (x) => {
    while (end <= x) {
      start = end
      end += size * (0.35 + 1.3 * random())
      a = b
      b = 2 * random() - 1
    }
    return a + (b - a) * ((x - start) / (end - start))
  }
}

// Damped stone vibration driven by contact force.
function mode(hz, width) {
  const decay = Math.exp(-Math.PI * width / rate)
  const a = 2 * decay * Math.cos(2 * Math.PI * hz / rate)
  const b = decay * decay
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return (force) => {
    const y = a * y1 - b * y2 + (1 - decay) * (force - x2)
    x2 = x1
    x1 = force
    y2 = y1
    y1 = y
    return y
  }
}

export function dragSound(
  { duration, surface = 'Granite', to, settle = true, returning = false },
  pan = 0, wet = 0, random = Math.random,
) {
  const rock = surfaces[surface]
  const travel = Math.round(duration * rate / 1000)
  const left = new Float32Array(travel + Math.round(0.16 * rate))
  const right = new Float32Array(left.length)
  const speed = swapMs / duration
  const load = Math.sqrt(1 - densityRatio * wet) * (returning ? 0.68 : 1)
  // Limit the energy of shortened slides in reduced motion.
  const drive = load / Math.sqrt(Math.max(1, speed))

  // Two slabs cross, then seat a few milliseconds apart.
  function slide(from, dest, gain, lag) {
    const mass = 0.87 + 0.28 * random()
    const hz = rock.hz / Math.sqrt(mass * (1 + 0.46 * wet))
    const body = mode(hz, hz * 0.65)
    const face = mode(hz * 2.54, hz * 1.5)
    const scrape = mode(hz * 7.3, hz * 6)
    const grit = mode(2850, 2050)
    const ridges = profile(rock.grain * 4, random)
    const grains = profile(rock.grain, random)
    const pressure = profile(6, random)
    const stop = travel + Math.round(lag * rate)
    let x = 0, catchAt = 0.5 + random(), crush = 0, impact = 0, pulse = 0
    for (let i = 0; i < left.length; i++) {
      const last = x
      x = S * swapProgress(Math.min(1, i / travel))
      const v = (x - last) * ((rate * swapMs) / (1000 * S))
      // A grain wedges under the slab and crumbles under load.
      if (x >= catchAt) {
        const size = 0.25 + random() ** 3 * 2
        crush += size
        pulse += size * Math.sqrt(v) * 0.5
        catchAt += rock.spacing * (0.25 + 1.5 * random())
      }
      crush *= 0.986
      const friction = Math.sqrt(v) * (0.85 + pressure(x) * 0.48)
      if (settle && i === stop) {
        impact = rock.seat * Math.sqrt(speed)
        pulse += impact * 2.2
      }
      pulse *= 0.948
      impact *= 0.997
      const noise = 2 * random() - 1
      const knock = impact * noise
      const coarse = ridges(x) * friction * (0.8 + 0.4 * crush)
      const fine = grains(x) * friction * (0.6 + crush)
      const low = body(coarse + pulse + 4.2 * knock) + 0.57 * face(coarse + 0.26 * pulse + 2 * knock)
      const high = scrape(fine + knock) + 0.67 * grit(noise * friction * (0.4 + crush))
      const value = gain * drive * mass * (low + high * rock.grit * (1 - 0.65 * wet))
      const p = 0.7 * (from + (dest - from) * x / S)
      left[i] += value * Math.sqrt(1 - p)
      right[i] += value * Math.sqrt(1 + p)
    }
  }
  slide(pan, to ?? pan, 0.34, 0)
  slide(to ?? pan, pan, 0.23, 0.009 + random() * 0.019)
  return [left, right]
}
