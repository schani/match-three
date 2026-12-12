import { asset } from './media.mjs'
const samples = ['slide', 'pop', 'shards', 'beam', 'arc', 'thunder', 'charge', 'win', 'rain', 'pulse']
const bank = new Map()
let ctx,
  bus,
  bed,
  enabled = true
const bytes = new Map()
export function preloadSound() {
  for (const name of samples)
    bytes.set(
      name,
      fetch(asset('audio/' + name + '.mp3'))
        .then((r) => r.arrayBuffer())
        .catch(() => null),
    )
}
function source(name, gain, rate = 1, pan = 0, loop = false, wait = 0) {
  if (!ctx || !bank.has(name) || (!enabled && !loop)) return
  const s = ctx.createBufferSource(),
    v = ctx.createGain()
  s.buffer = bank.get(name)
  s.loop = loop
  s.playbackRate.value = rate
  v.gain.value = gain
  s.connect(v)
  if (!loop && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner()
    p.pan.value = pan * 0.65
    v.connect(p).connect(bus)
  } else v.connect(loop ? bed : bus)
  s.start(ctx.currentTime + wait)
}
export function unlock(on) {
  enabled = on
  if (!on || !(window.AudioContext || window.webkitAudioContext)) return
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.ratio.value = 6
    comp.attack.value = 0.003
    comp.release.value = 0.18
    const trim = ctx.createGain()
    trim.gain.value = 0.79
    bus = ctx.createGain()
    bus.gain.value = 0.83
    bus.connect(comp).connect(trim).connect(ctx.destination)
    bed = ctx.createGain()
    bed.connect(bus)
    for (const [name, file] of bytes)
      file
        .then((data) => data && ctx.decodeAudioData(data))
        .then((buf) => {
          if (!buf) return
          bank.set(name, buf)
          if (name === 'rain') source(name, 0.84, 1, 0, true)
          if (name === 'pulse') source(name, 0.185, 1, 0, true)
        })
        .catch(() => {})
  }
  ctx.resume().catch(() => {})
}
export function mix(on, paused) {
  enabled = on
  if (!ctx) return
  bus.gain.setTargetAtTime(on && !document.hidden ? 0.83 : 0, ctx.currentTime, 0.04)
  bed.gain.setTargetAtTime(paused ? 0.32 : 1, ctx.currentTime, 0.14)
}
function note(hz, end, level, length, delay = 0, type = 'sine') {
  if (!enabled || !ctx) return
  const s = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay
  s.type = type
  s.frequency.setValueAtTime(hz, t)
  s.frequency.exponentialRampToValueAtTime(end, t + length * 0.65)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(level, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  s.connect(g).connect(bus)
  s.start(t)
  s.stop(t + length + 0.02)
}
export function cue(id, n = 1, pan = 0) {
  if (!enabled || !ctx) return
  if (id === 'select') {
    note(920, 650, 0.075, 0.068)
    source('slide', 0.7, 1.35, pan)
  }
  if (id === 'swap') {
    source('slide', 1.4, 1, pan)
    note(325, 147, 0.14, 0.14)
  }
  if (id === 'miss') {
    note(155, 73, 0.2, 0.21, 0, 'triangle')
  }
  if (id === 'hit') {
    const scale = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880, 1046.5]
    const root = scale[Math.min(7, n - 1)]
    source('pop', 0.75, 1 + Math.min(n, 6) * 0.08, pan)
    source('shards', Math.min(0.62, 0.22 + n * 0.085), 1.22 - n * 0.035, pan)
    note(152 + n * 3, 47, 0.48, 0.33)
    note(root * 1.03, root, 0.19, 0.55, 0.01, 'triangle')
    note(root * 2, root * 2, 0.088, 0.48, 0.036)
    if (n >= 2) {
      note(root * 1.5, root * 1.5, 0.12, 0.56, 0.085)
      source('charge', 0.36, 1.3, pan)
    }
    if (n >= 3) source('thunder', 0.26, 1)
    bed.gain.setTargetAtTime(0.45, ctx.currentTime, 0.02)
    bed.gain.setTargetAtTime(1, ctx.currentTime + 0.23, 0.24)
  }
  if (id === 'drop') note(134, 88, 0.1, 0.105)
  if (id === 'charge') source('charge', 0.45, 1.1, pan)
  if (id === 'burst') source('thunder', 0.46, 0.94, pan)
  if (id === 'beam') source('beam', 0.39, 1.1, pan)
  if (id === 'arc') source('arc', 0.87, 0.94, pan)
  if (id === 'win') {
    source('win', 0.49)
    note(110, 55, 0.34, 0.92)
  }
  if (id === 'loss') {
    note(146, 73, 0.2, 1)
    note(110, 55, 0.28, 1.4, 0.15, 'triangle')
  }
}
