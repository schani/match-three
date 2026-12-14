import { N, ROW, COLUMN, NOVA, ARC, col, row, power } from './engine.mjs'

export const specialRate = 16000
const rate = specialRate

// One stereo buffer per wave keeps even simultaneous cracks on the same clock.
export function specialSound(wave, immersionAt, random = Math.random) {
  const { blasts, create, hit } = wave
  if (!blasts.length && !create.size) return
  const length = Math.ceil((wave.delay / 1000 + 1.25) * rate)
  const left = new Float32Array(length),
    right = new Float32Array(length)
  const volume = 1 / Math.sqrt(blasts.length + create.size)
  const detune = () => 0.975 + random() * 0.05

  // A stone mode struck once, or excited continuously by turbulent noise.
  // Bandwidth controls the transition from a clear ring to a rough roar.
  function strike(i, time, hz, gain, decay, bandwidth = 0, rise = 0.001) {
    const wet = immersionAt(i)
    hz /= Math.sqrt(1 + 0.46 * wet)
    // Filter the whole impulse, including the grit above the center frequency.
    const cutoff = Math.min(17000 * 0.039 ** wet, bandwidth ? hz * 4 : Infinity)
    const smooth = 1 - Math.exp((-2 * Math.PI * cutoff) / rate)
    const pan = 0.84 * ((2 * col(i)) / (N - 1) - 1)
    const l = volume * gain * Math.sqrt(1 - pan),
      r = volume * gain * Math.sqrt(1 + pan)
    const angle = (2 * Math.PI * hz) / rate
    const damping = Math.exp((-Math.PI * bandwidth) / rate)
    const a = 2 * damping * Math.cos(angle),
      b = damping * damping,
      drive = Math.sqrt(3 * (1 - damping))
    const start = Math.round(time * rate)
    const end = Math.min(length, start + Math.ceil(4.5 * decay * rate))
    const fade = Math.exp(-1 / (rate * decay))
    const attack = rate * rise
    let level = 1,
      low = 0,
      filtered = 0,
      x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = bandwidth ? 0 : -Math.sin(angle)
    for (let j = start; j < end; j++) {
      const x = bandwidth ? drive * (random() * 2 - 1) : 0
      const y = a * y1 - b * y2 + x - x2
      low += smooth * (y - low)
      filtered += smooth * (low - filtered)
      const v = filtered * level * Math.min(1, (j - start) / attack, (end - j) / 128)
      left[j] += v * l
      right[j] += v * r
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      level *= fade
    }
  }

  // A short brittle failure above a much slower displacement of rock.
  function crack(i, t, hz, level) {
    hz *= 0.8 + random() * 0.4
    strike(i, t, hz, level, 0.052, hz * 0.55)
    strike(i, t, hz * 2.4, level * 0.68, 0.028, hz * 1.9)
    for (let j = 0; j < 4; j++) {
      const dt = 0.065 * random() ** 2
      strike(i, t + dt, 700 + random() * 1500, level * (0.6 - 6 * dt), 0.009, 1100)
    }
  }

  function rumble(i, t, hz, level, decay) {
    hz *= 0.89 + random() * 0.22
    strike(i, t, hz, level, decay, hz * 0.54, 0.009)
    strike(i, t, hz * 2.3, level * 0.67, decay * 0.83, hz * 1.7, 0.018)
    strike(i, t, hz * 4.7, level * 0.39, decay * 0.55, hz * 3.5, 0.007)
  }

  // Short, uneven return strokes give the lightning a tearing attack.
  function lightning(i, t, level, strokes = 3) {
    for (let j = 0; j < strokes; j++) {
      strike(i, t, 2400 * detune(), level * 0.65, 0.007, 2600, 0.00025)
      strike(i, t, 590 + random() * 340, level, 0.024, 710)
      t += 0.007 + random() * 0.034
      level *= 0.68
    }
  }

  for (const [i, tile] of create) {
    const p = power(tile)
    if (p === NOVA) {
      strike(i, 0.035, 510, 0.105, 0.12, 300, 0.095)
      for (const [j, note] of [146.83, 220].entries()) {
        const t = 0.092 + j * 0.082,
          hz = note * (0.994 + 0.012 * random())
        strike(i, t, hz, 0.28, 0.115)
        strike(i, t, hz * 2.71, 0.28 * 0.42, 0.07)
        strike(i, t, hz * 5.16, 0.28 * 0.21, 0.033)
      }
      continue
    }
    // Stress builds inside the new stone, then it locks into place.
    strike(i, 0.024, 165, 0.29, 0.126, 116, 0.108)
    if (p === ARC) {
      lightning(i, 0.077, 0.17)
      rumble(i, 0.14, 96, 0.32, 0.146)
    } else {
      if (p === ROW) crack(i, 0.062, 270, 0.18)
      crack(i, 0.132, p === ROW ? 215 : 145, 0.29)
      rumble(i, 0.14, p === ROW ? 106 : 73, 0.32, 0.083)
    }
  }

  for (const { at, p, t, cells, quake } of blasts) {
    const start = t / 1000
    const arrival = (i) => Math.max(t, hit.get(i)) / 1000
    if (p === ROW || p === COLUMN) {
      const across = p === ROW
      crack(at, start, across ? 245 : 175, 0.41)
      rumble(at, start, 105, 0.29, across ? 0.06 : 0.106)
      for (const i of cells) {
        const time = arrival(i)
        crack(i, time, across ? 230 : 220 - 18 * Math.abs(row(i) - row(at)), 0.2)
        strike(i, time + 0.08 + random() ** 2 * 0.23, 290 + random() * 410, 0.12, 0.022, 170)
        if (across && (col(i) === 0 || col(i) === N - 1)) rumble(i, time + 0.012, 89, 0.44, 0.18)
      }
      if (!across) {
        const bottom = (N - 1) * N + col(at)
        const impact = Math.max(...cells.map(arrival)) + 0.032
        crack(bottom, impact, 163, 0.39)
        rumble(bottom, impact, 66, 0.61, 0.226)
      }
    } else if (p === NOVA) {
      // Pressure pulse, expanding steam, then hot fragments cooling at the rim.
      strike(at, start, 82 * detune(), 0.46, 0.17, 28)
      strike(at, start + 0.035, 215, 0.31, 0.17, 140, 0.035)
      strike(at, start + 0.052, 1480, 0.145, 0.21, 1600, 0.083)
      for (const i of cells) {
        const time = arrival(i) + 0.043 + random() ** 2 * 0.33
        strike(i, time, 1200 + 3200 * random(), 0.085, 0.013, 950)
      }
      if (quake) {
        // Two charged stones drive a second, rolling failure of the bedrock.
        for (const delay of [0.11, 0.29, 0.42]) {
          const level = 1.2 - delay * 1.6
          strike(at, start + delay, 61 * detune(), level, 0.2, 27, 0.012)
          strike(at, start + delay, 183 * detune(), level * 0.51, 0.16, 74, 0.022)
          strike(at, start + delay, 420 * detune(), level * 0.25, 0.095, 245)
        }
      }
    } else if (p === ARC) {
      lightning(at, start, 0.43)
      const gain = 0.5 / Math.sqrt(Math.max(3, cells.length))
      for (const i of cells) {
        const time = arrival(i)
        lightning(i, time, gain, 1)
        strike(i, time + 0.009, 220 * detune(), gain * 1.4, 0.092, 180)
      }
      // Larger discharges roll back across the gorge in successive peals.
      rumble(at, start + 0.028, 88, 0.47, 0.18)
      const peals = Math.min(4, Math.ceil(cells.length / 3))
      for (let j = 0; j < peals; j++) {
        const i = cells[Math.floor(random() * cells.length)]
        rumble(i, arrival(i) + 0.076 + 0.104 * j + random() * 0.052, 72, 0.36 - 0.05 * j, 0.211)
      }
    }
  }
  return [left, right]
}
