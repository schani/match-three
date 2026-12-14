import { W, G, S, clamp, spraySpeed } from './physics.mjs'

export const splashRate = 24000
const rate = splashRate
const stereo = (seconds) => [
  new Float32Array(Math.round(seconds * rate)),
  new Float32Array(Math.round(seconds * rate)),
]

// Damped pressure oscillation of a pocket of air. Its radius changes
// during pinch-off, sliding the resonance over the first decay time.
function bubble(out, at, hz, gain, pan, cycles, glide) {
  const [left, right] = out
  const angle = (2 * Math.PI * Math.min(7600, hz)) / rate
  const life = (cycles * rate) / hz
  const decay = Math.exp(-1 / life)
  let coefficient = 2 * decay * Math.cos(angle)
  const drift = (2 * decay * angle * Math.sin(angle) * glide) / life
  const l = gain * Math.sqrt(1 - pan),
    r = gain * Math.sqrt(1 + pan)
  let previous = 0,
    y = Math.sin(angle)
  const end = Math.min(left.length, at + Math.ceil(life * 4))
  const attack = Math.min(31, life * 0.14)
  for (let i = at; i < end; i++) {
    const v = i - at < attack ? y * ((i - at) / attack) : y
    left[i] += l * v
    right[i] += r * v
    const next = coefficient * y - decay * decay * previous
    if (i - at < life) coefficient -= drift
    previous = y
    y = next
  }
}

// Clusters of bubbles form as each sheet of water tears and lands.
// Smaller pockets ring higher and decay faster.
function spray(out, at, width, pan, gain, count, random) {
  const center = 620 + 1250 * random()
  for (let i = 0; i < count; i++) {
    const t = random()
    const hz = center * 8 ** (random() - 0.4)
    const level = gain * (1 - 0.75 * t) * (0.25 + random()) * Math.sqrt(hz / 1800)
    bubble(
      out,
      at + Math.floor(t * width * rate),
      hz,
      level,
      pan + 0.23 * (random() - 0.5),
      2.5 + 4 * random(),
      0.015 + 0.12 * random(),
    )
  }
}

function entry(out, at, hit, pan, crowd, random) {
  const { radius, speed } = hit
  // Equate impact energy (r³v²) with gravitational work (G R⁴).
  const energy = radius ** 3 * speed ** 2
  const cavity = (energy / G) ** 0.25
  const closure = Math.sqrt(cavity / G)
  const gain = (energy / ((S / 2) ** 3 * 1000 ** 2)) ** 0.32
  const flight = (2 * spraySpeed(speed)) / G
  const close = at + Math.round(rate * closure * (0.73 + 0.51 * random()))

  // A small lip of water folds over before the main cavity closes.
  spray(out, at, 0.017, pan, 0.084 * gain, 18, random)
  const pockets = 2 + Math.floor(random() * 3)
  const fundamental = 3260 / (cavity * (0.082 + random() * 0.124))
  for (let i = 0; i < pockets; i++) {
    const t = close + Math.floor(closure * rate * (i === 0 ? 0 : random() * 1.05 - 0.31))
    const hz = fundamental * (i === 0 ? 1 : 0.65 + 3.8 * random())
    const level = gain * (i === 0 ? 0.355 : 0.216) * (0.7 + 0.6 * random())
    bubble(out, t, hz, level, pan, 2 + 2.1 * random(), 0.32 * random() - 0.12)
    for (let j = 0; j < 6; j++) {
      const f = hz * (0.66 + 2.5 * random())
      bubble(
        out,
        t + Math.floor(random() * 0.018 * rate),
        f,
        level * 0.39,
        pan,
        1.4 + random() * 2.2,
        0.35 * random() - 0.14,
      )
    }
    spray(out, t, 0.03, pan, 0.112 * gain, 20, random)
  }

  // The crown falls back in irregular sheets. Overlapping cavities
  // entrain more air and leave a deeper, longer rolling wake.
  const sheets = Math.ceil(4 + 14 * flight + 6 * crowd)
  for (let i = 0; i < sheets; i++) {
    const delay = random()
    const time = flight * (0.36 + delay * 1.85) + crowd * delay * 0.46
    const t = at + Math.floor(time * rate)
    const level = gain * (1 - delay * 0.69) * (0.43 + 0.95 * random())
    const x = pan * 0.78 + (random() - 0.5) * 0.54
    spray(out, t, 0.03 + 0.085 * random(), x, level * (0.144 + crowd * 0.074), 18, random)
    if (crowd > 0) {
      for (let j = 0; j < 3; j++) {
        const hz = 115 * 6 ** random()
        bubble(
          out,
          t + Math.floor(random() * 0.1 * rate),
          hz,
          level * crowd * 0.17,
          x,
          1.35 + random() * 1.1,
          0.29 * random() - 0.09,
        )
      }
    }
  }
}

export function splashRenderer(random = Math.random) {
  let density = 0,
    previous = 0
  return function render(contacts, now) {
    let lag = 0,
      force = 0
    for (const hit of contacts) {
      lag = Math.max(lag, hit.lag)
      if (!hit.drop) force += hit.load ** 2
    }
    const out = stereo(lag + (force ? 1.6 : 0.05))
    for (const hit of contacts.slice().sort((a, b) => b.lag - a.lag)) {
      const at = Math.round((lag - hit.lag) * rate)
      const pan = 0.75 * ((2 * hit.x) / W - 1)
      if (hit.drop) {
        const gain = (0.016 * hit.radius ** 1.5 * hit.speed) / 600
        const mm = hit.radius * (0.48 + 0.63 * random())
        bubble(out, at, 3260 / mm, gain, pan, 4.5, 0.13 * random())
        continue
      }
      const time = now - hit.lag
      density *= Math.exp(-Math.max(0, time - previous) / 0.43)
      density += Math.min(1, hit.radius / 26)
      previous = time
      entry(out, at, hit, pan, clamp((density - 3) / 17), random)
    }
    return { out, force }
  }
}

// A diffuse current behind three independently wandering rivulets.
// Filter history, pending drops and resonance tails span audio buffers.
export function runningWater(random = Math.random) {
  const streams = [-0.66, 0, 0.66].map((pan) => ({ pan, next: 0, change: 0 }))
  const block = 0.5,
    tail = 0.18
  const carry = stereo(tail)
  const filters = carry.map(() => ({ low: 0, mid: 0, high: 0 }))
  return function generate() {
    const n = rate * block
    const out = stereo(block + tail)
    for (let c = 0; c < 2; c++) {
      out[c].set(carry[c])
      const state = filters[c]
      for (let i = 0; i < n; i++) {
        state.high += 0.55 * (random() - 0.5 - state.high)
        state.mid += 0.19 * (state.high - state.mid)
        state.low += 0.035 * (state.mid - state.low)
        out[c][i] += 0.18 * (state.mid - state.low) + 0.043 * (state.high - state.mid)
      }
    }
    for (const stream of streams) {
      while (stream.next < n) {
        if (stream.next >= stream.change) {
          stream.level = 0.28 + random() * 0.72
          stream.center = 660 + 1550 * random()
          stream.change = stream.next + rate * (0.09 + random() * 0.83)
        }
        const hz = stream.center * 5 ** (random() - 0.5)
        const gain = stream.level * (0.009 + 0.057 * random() ** 3)
        const pan = stream.pan + (random() - 0.5) * 0.38
        bubble(out, stream.next, hz, gain, pan, 3 + random() * 4, 0.03 + random() * 0.16)
        stream.next += 1 + Math.floor((-Math.log(1 - random()) * rate) / (100 + 340 * stream.level))
      }
      stream.next -= n
      stream.change -= n
    }
    for (let c = 0; c < 2; c++) carry[c].set(out[c].subarray(n))
    return out.map((channel) => channel.subarray(0, n))
  }
}
