import { asset } from './media.mjs'
import { dragRate, dragSound } from './drag.mjs'
import { specialRate, specialSound } from './special.mjs'
import { runningWater, splashRenderer, splashRate } from './splash.mjs'
const gains = {
  wind: 0.17,
  dirge: 0.24,
  grind: 0.44,
  abrasion: 0.22,
  land: 0.53,
  fracture: 0.61,
  scree: 0.24,
  drum: 0.69,
  rupture: 0.46,
  horn: 0.7,
  resonance: 0.29,
}
export const recordings = Object.keys(gains)
const streamVolume = 1.62
const renderSplashes = splashRenderer(),
  current = runningWater(),
  samples = new Map(),
  loops = new Map(),
  bytes = new Map()
let ctx,
  monitor,
  ready,
  master,
  music,
  bus,
  dry,
  water,
  stream,
  nextWater = 0,
  waterLoad = 0,
  lastEntry = 0,
  enabled = true,
  paused = false,
  wet = false,
  chainHorn,
  lastLanding = -1,
  lastGrit = -1
let synth, pendingHit, pendingWater, serial = 0
const jobs = new Map()

function offlineMix() {
  synth?.terminate()
  synth = null
  for (const finish of jobs.values()) finish()
  jobs.clear()
}

// Keep sample generation off the render thread. The standalone soundboard
// and browsers without workers can run the same generators synchronously.
function generate(request, finish) {
  if (!synth) return finish()
  const id = ++serial
  jobs.set(id, finish)
  try {
    synth.postMessage({ id, ...request })
  } catch {
    offlineMix()
  }
}

export function prepareHit(wave, immersionAt) {
  const { hit, create, blasts, delay } = wave
  if (!enabled || !ctx || (!create.size && !blasts.length) || !synth) return
  const immersion = wave.grid.map((_, i) => immersionAt(i))
  const job = { hit }
  pendingHit = job
  generate({ type: 'special', wave: { hit, create, blasts, delay }, immersion }, (result) => {
    job.channels = result?.channels ?? specialSound(wave, immersionAt)
    if (job.triggered && enabled) playStereo(job.channels, specialRate, bus, ctx.currentTime)
  })
}

export function preloadSound() {
  if (globalThis.audioWorker) {
    const url = URL.createObjectURL(new Blob([globalThis.audioWorker], { type: 'text/javascript' }))
    try {
      synth = new Worker(url)
      synth.onmessage = ({ data }) => {
        const finish = jobs.get(data.id)
        jobs.delete(data.id)
        finish?.(data)
      }
      synth.onerror = offlineMix
    } catch {
      offlineMix()
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  for (const name of recordings)
    bytes.set(
      name,
      fetch(asset('foley/' + name + '.mp3'))
        .then((r) => r.arrayBuffer())
        .catch(() => null),
    )
}
function sample(name, vol = 1, rate = 1, pan = 0, delay = 0, loop = false, output = bus) {
  if (!ctx || !samples.has(name) || (!enabled && !loop)) return
  const { buffer, trim, offset } = samples.get(name)
  const src = ctx.createBufferSource(),
    gain = ctx.createGain()
  src.buffer = buffer
  src.loop = loop
  src.playbackRate.value = rate
  gain.gain.value = vol * gains[name] * trim
  src.connect(gain)
  if (loop) {
    if (!monitor) loops.set(name, gain)
    gain.connect(music)
  } else if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner()
    p.pan.value = pan * 0.7
    gain.connect(p).connect(output)
  } else gain.connect(output)
  monitor?.track(src)
  src.start(ctx.currentTime + delay, loop || output === master ? 0 : offset)
  return { src, gain: gain.gain }
}
export function playRecording(name, loop = false) {
  return sample(name, 1, 1, 0, 0, loop, master)
}
function playStereo([left, right], rate, output, time) {
  const buffer = ctx.createBuffer(2, left.length, rate)
  buffer.copyToChannel(left, 0)
  buffer.copyToChannel(right, 1)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(output)
  if (output !== stream) monitor?.track(source)
  source.start(time)
  return buffer.duration
}

// Queue fresh half-second blocks against the audio clock, ahead of rendering stalls.
export function streamWater() {
  if (!ctx || !enabled || !wet || document.hidden) return
  const now = ctx.currentTime
  if (!pendingWater && nextWater < now + 0.55) {
    pendingWater = true
    generate({ type: 'current' }, (result) => {
      pendingWater = false
      const at = Math.max(ctx.currentTime + 0.01, nextWater)
      nextWater = at + playStereo(result?.channels ?? current(), splashRate, stream, at)
    })
  }
}
function streamLevel() {
  stream.gain.cancelScheduledValues(ctx.currentTime)
  stream.gain.setTargetAtTime(wet ? (paused ? 0.45 : streamVolume) : 0, ctx.currentTime, 0.14)
}
function ambience() {
  for (const [name, gain] of loops) {
    const on = name === 'dirge' || !wet
    gain.gain.setTargetAtTime(on ? gains[name] * samples.get(name).trim : 0, ctx.currentTime, 0.27)
  }
}
export function setLocation(isWet) {
  wet = !!isWet
  if (ctx) streamLevel()
  ambience()
}
function decoded(name, buffer) {
  const pcm = buffer.getChannelData(0)
  let peak = 0,
    i = 0
  for (const v of pcm) peak = Math.max(peak, Math.abs(v))
  while (i < pcm.length && Math.abs(pcm[i]) < peak * 0.09) i++
  samples.set(name, {
    buffer,
    trim: Math.min(32, 0.93 / Math.max(0.02, peak)),
    offset: Math.max(0, i / buffer.sampleRate - 0.011),
  })
  if (!monitor && ['wind', 'dirge'].includes(name)) {
    sample(name, 0, 1, 0, 0, true)
    ambience()
  }
}
export function unlock(on, preview) {
  enabled = on
  if (!on || !(window.AudioContext || window.webkitAudioContext)) return
  if (!ctx) {
    monitor = preview
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain()
    bus = ctx.createGain()
    dry = ctx.createGain()
    music = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 9
    limiter.ratio.value = 9
    limiter.attack.value = 0.003
    limiter.release.value = 0.17
    music.connect(bus)
    // Keep subsonic impacts and the score's 73 Hz drone from driving the compressor.
    const rumble = ctx.createBiquadFilter()
    rumble.type = 'highpass'
    rumble.frequency.value = 65
    rumble.Q.value = -3
    const bass = ctx.createBiquadFilter()
    bass.type = 'lowshelf'
    bass.frequency.value = 145
    bass.gain.value = -5
    bus.connect(rumble).connect(bass).connect(limiter).connect(dry).connect(master)
    // Preserve the dynamics of water independently of the rock compressor.
    water = ctx.createGain()
    water.gain.value = 0.75
    water.connect(master)
    stream = ctx.createGain()
    stream.gain.value = 0
    stream.connect(master)
    // Round only the loudest combined peaks. The shaper domain is [-1, 1].
    const scale = ctx.createGain()
    scale.gain.value = 1 / 8
    const peaks = ctx.createWaveShaper()
    peaks.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = (i - 2048) / 256
      return Math.abs(x) < 0.6 ? x : Math.sign(x) * (0.6 + 0.34 * Math.tanh((Math.abs(x) - 0.6) / 0.34))
    })
    master.connect(scale).connect(peaks).connect(monitor ? monitor.output(ctx) : ctx.destination)
    // Early reflections from opposing canyon walls.
    for (const [latency, gain] of [
      [0.074, 0.13],
      [0.145, 0.08],
      [0.263, 0.05],
    ]) {
      const d = ctx.createDelay(),
        v = ctx.createGain(),
        filter = ctx.createBiquadFilter()
      filter.frequency.value = 1700
      d.delayTime.value = latency
      v.gain.value = gain
      bass.connect(d).connect(filter).connect(v).connect(limiter)
      water.connect(d)
    }
    ready = Promise.all(
      Array.from(bytes, ([name, file]) =>
        file
          .then((b) => b && ctx.decodeAudioData(b))
          .then((b) => b && decoded(name, b))
          .catch(() => {}),
      ),
    )
    mix(on, paused)
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  return ready
}
export function mix(on, isPaused) {
  enabled = on
  paused = isPaused
  if (!ctx) return
  master.gain.setTargetAtTime(on && !document.hidden ? 0.73 : 0, ctx.currentTime, 0.025)
  music.gain.cancelScheduledValues(ctx.currentTime)
  music.gain.setTargetAtTime(paused ? 0.29 : 1, ctx.currentTime, 0.13)
  streamLevel()
  streamWater()
}
function tone(output, hz, end, amp, duration, delay = 0) {
  const wave = ctx.createOscillator(),
    envelope = ctx.createGain(),
    t = ctx.currentTime + delay
  wave.frequency.setValueAtTime(hz, t)
  wave.frequency.exponentialRampToValueAtTime(end, t + duration * 0.42)
  envelope.gain.setValueAtTime(0.0001, t)
  envelope.gain.exponentialRampToValueAtTime(amp, t + 0.006)
  envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  wave.connect(envelope).connect(output)
  monitor?.track(wave)
  wave.start(t)
  wave.stop(t + duration + 0.012)
}
const jitter = () => 0.96 + Math.random() * 0.085
// Keep the body of each break audible above the sub-bass on small speakers.
function rockfall(step, pan, loading, output, volume) {
  const floor = ctx.createBiquadFilter()
  floor.type = 'highpass'
  floor.frequency.value = 31
  floor.Q.value = -3
  const body = ctx.createBiquadFilter()
  body.type = 'peaking'
  body.frequency.value = 255
  body.Q.value = 0.62
  body.gain.value = 6
  const grit = ctx.createBiquadFilter()
  grit.frequency.value = 5100
  grit.Q.value = -4
  floor.connect(body).connect(grit).connect(output)

  const rock = (name, level, speed, x, delay) =>
    sample(name, level * volume, speed * loading, x, delay, false, floor)
  const pitch = 2 ** (step / 24) * (0.995 + Math.random() * 0.01)
  rock('fracture', 1.22, 0.86 * pitch, pan, 0)
  rock('land', 1.28, 1.46 * pitch, pan, 0.016 + 0.012 * Math.random())
  rock('rupture', 0.55 + 0.039 * step, 0.74 + Math.random() * 0.17, -pan, 0.04)
  rock('grind', 0.38 + 0.053 * step, 0.8 + Math.random() * 0.21, pan, 0.068)

  // Follow the fracture's 260 Hz peak up 1½ semitones per step.
  // Water damps the resonance without changing the chain's pitch.
  const hz = 246 * 2 ** (step / 8)
  const ring = ctx.createBiquadFilter()
  ring.type = 'bandpass'
  ring.frequency.value = hz
  ring.Q.value = hz / 6
  ring.connect(floor)
  sample('fracture', 2.2 + step * 0.49, hz / 260, pan, 0.032, false, ring)

  // Successive breaks dislodge more blocks over a wider area.
  let delay = 0.06
  for (let i = 0; i < step; i++) {
    delay += 0.044 + Math.random() * 0.065
    const x = 0.3 * pan + 0.7 * (Math.random() * 2 - 1)
    const mass = 0.65 + Math.random() * 0.55
    rock('land', 0.92 * mass, 1.58 / mass, x, delay)
    rock('fracture', 0.39 * mass, 0.62 / mass, x, delay + Math.random() * 0.022)
  }
}
export function cue(id, n = 1, pan = 0, immersion = 0) {
  if (!enabled || !ctx) return
  const t = ctx.currentTime
  if (id === 'splash') {
    const contacts = n.slice()
    generate({ type: 'splash', contacts, time: t }, (result) => {
      if (!enabled) return
      const { out, force } = result ?? renderSplashes(contacts, t)
      if (force) {
        waterLoad = waterLoad * Math.exp((lastEntry - t) / 0.18) + force
        lastEntry = t
        const depth = Math.min(1, Math.sqrt(waterLoad))
        dry.gain.cancelScheduledValues(t)
        dry.gain.setTargetAtTime(1 - 0.35 * depth, t, 0.03)
        dry.gain.setTargetAtTime(1, t + 0.24, 0.14)
      }
      playStereo(out, splashRate, water, ctx.currentTime)
    })
    return
  }
  // Filter at the source. Dry impacts can ring out over a submerged fracture.
  let output = bus
  if (immersion > 0) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 17000 * Math.pow(0.039, immersion)
    filter.Q.value = -1
    filter.connect(bus)
    output = filter
  }
  const loading = 1 / Math.sqrt(1 + 0.46 * immersion)
  const start = (name, volume, rate = 1, position, delay) =>
    sample(name, volume, rate * loading, position, delay, false, output)
  const mode = (hz, end, amp, duration, delay) =>
    tone(output, hz * loading, end * loading, amp, duration, delay)
  if (id === 'select') {
    start('land', 0.53, 1.56 * jitter(), pan)
    mode(315, 259, 0.1, 0.09)
  }
  if (id === 'swap') {
    generate({ type: 'drag', move: n, pan, immersion }, (result) => {
      if (enabled) playStereo(result?.channels ?? dragSound(n, pan, immersion), dragRate, output, t)
    })
  }
  if (id === 'miss') start('land', 0.83, 0.83, pan)
  if (id === 'stress') mode(47, 82, 0.2, 0.195)
  if (id === 'hit') {
    const { wave, immersionAt } = n
    const job = pendingHit && pendingHit.hit === wave.hit ? pendingHit : null
    pendingHit = null
    const special = wave.blasts.length || wave.create.size
    if (special) {
      if (job && !job.channels) job.triggered = true
      else playStereo(job?.channels ?? specialSound(wave, immersionAt), specialRate, bus, ctx.currentTime)
      if (n.solo) return
    }
    const { depth } = wave
    const volume = wave.blasts.length ? 0.44 : special ? 0.78 : 1
    rockfall(Math.min(6, depth - 1), pan, loading, output, volume)
    if (depth >= 7) {
      chainHorn?.gain.setTargetAtTime(0, t, 0.045)
      chainHorn = start('horn', 0.56, 1)
    }
    music.gain.cancelScheduledValues(t)
    music.gain.setTargetAtTime(0.28, t, 0.01)
    music.gain.setTargetAtTime(1, t + 0.28, 0.21)
  }
  if (id === 'drop') {
    // Submerged landings transfer more of their impulse to water.
    n *= 1 - 0.66 * immersion
    // Resolve closely spaced contacts as a clatter over one low impact.
    if (t - lastLanding < 0.105) {
      if (t - lastGrit > 0.031) {
        start('land', 0.54 * n, 1.06 * jitter(), pan)
        lastGrit = t
      }
      return
    }
    lastLanding = t
    start('land', 1.1 * n, 0.73 * jitter(), pan)
    start('fracture', n * 0.29 * (1 - immersion), 0.69 * jitter(), pan, 0.016)
    mode(143, 44, 0.25 * n, 0.35)
    mode(238, 105, 0.15 * n, 0.12)
    start('drum', n * 0.43 * (1 - immersion), 0.81, pan)
  }
  if (id === 'grit' && t - lastGrit >= 0.082) {
    lastGrit = t
    start('land', 0.44 * n, 1.21 * jitter(), pan)
    start('scree', 0.33 * n, 0.78 * jitter(), pan)
  }
  if (id === 'refill') {
    start('rupture', 1, 0.58)
    start('grind', 0.86, 0.38, -0.4)
    mode(102, 36, 0.33, 1.4)
  }
  if (id === 'pressure') {
    start('drum', 0.61 - n * 0.36, 0.74 + (1 - n) * 0.11)
    mode(114, 47, 0.21 - n * 0.12, 0.34)
    if (n < 0.33) start('grind', 0.28, 0.41 * jitter(), 0, 0.12)
  }
  if (id === 'breach') {
    stream.gain.setTargetAtTime(8, t, 0.19)
    stream.gain.setTargetAtTime(streamVolume, t + 0.65, 0.42)
    start('rupture', 0.96, 0.47)
    mode(145, 30, 0.41, 1.6)
  }
  if (id === 'win') {
    start('horn', 1)
    start('drum', 1, 0.85)
    mode(110, 42, 0.34, 0.98)
  }
  if (id === 'loss') {
    start('drum', 0.68, 0.67)
    mode(97, 55, 0.26, 1.35)
  }
}
