// Sample packs, voices and the house band. SOUNDS says where each clip is: file, first byte, length.
import { createAudio } from './audio.mjs'
import { file } from './files.mjs'
import { FIRST, kinds } from './families.mjs'
import { takeSpeaker } from '../speaker.mjs'

export const packs = [
  ['jelly', 'Jelly'], ['mouth', 'Mouth'], ['balloon', 'Balloon'], ['toybox', 'Toybox'], ['cartoon', 'Cartoon'], ['kitchen', 'Kitchen'],
  ['orchestra', 'Orchestra'], ['swamp', 'Swamp'], ['crisp', 'Crisp'], ['synth', 'Synth'], ['potluck', 'Potluck'],
]
export const casts = [['gremlins', 'Gremlins'], ['grownups', 'Grown-ups'], ['choir', 'Choir'], ['', 'Silent']]
// Each event: label, takes, loudness.
export const events = {
  pop: ['Burst', ['pop1', 'pop2', 'pop3'], 1],
  big: ['Big burst', ['big'], 1],
  melt: ['Merge', ['melt'], 0.5],
  squeeze: ['Squeeze', ['squeeze1', 'squeeze2'], 0.55],
  land: ['Land', ['land1', 'land2'], 0.4],
  nope: ['No match', ['nope'], 0.6],
  poke: ['Poke', ['poke'], 0.5],
  eye: ['Drop-off', ['eye'], 0.32],
}
const old = { wave: 'triangle', base: 300, rise: 0.55, ring: 0.13, wet: 0.7, room: 0.05 }
const steps = [0, 2, 4, 7, 9, 12, 14, 16]
const real = packs.slice(0, 9).map((p) => p[0])
// Clips that always follow an earlier sound by at least 0.35 s.
const after = {
  'landlord-chuckle': ['landlord-reach', 'landlord-chew', 'cheer', 'bust-spit', 'bust-land', 'bust-tap', 'bust-crumble'],
  'landlord-mad': ['lose', 'landlord-feast', 'thing-burp'],
  coin: ['win', 'cheer'],
  win: ['landlord-sulk'],
  'foe-dog': ['landlord-snore'],
  'guest-baloney-puff': ['drip'],
  'guest-gulp-open': ['thing-gulp', 'thing-burp'],
  'guest-lou-plunge': ['thing-gulp'],
  'guest-gramps-wind': ['band-hat'],
  'guest-disco-start': ['band-bass', 'band-kick', 'band-hat', 'band-bone', 'band-accordion', 'band-voice', 'band-vibes'],
}
const bandClips = [['band-bass'], ['band-kick', 'band-hat'], ['band-bone'], ['band-accordion'], ['band-vibes'], ['band-voice']]
const coreHouse = new Set(['coin', 'tick', 'snap', 'landlord-spit', 'landlord-chuckle', 'landlord-honk', 'landlord-mad', 'landlord-ouch', 'landlord-ahem'])
const coreGuest = new Set(['guest-poof', 'guest-leon-lick', 'guest-baloney-puff', 'guest-donna-inhale', 'guest-achoo-ah1', 'guest-octavia-reach', 'guest-watt-hum', 'guest-pym-rise', 'guest-disco-start', 'guest-lou-plunge', 'guest-gramps-wind'])

export function createSound() {
  let ctx, out, wet, duck, muffle, muted = false, swept = 0
  const synth = createAudio(), buffers = {}, busy = {}, usedAt = {}, late = {}
  const mix = Object.fromEntries(Object.keys(events).map((k) => [k, 'jelly']))
  const usesSynth = () => Object.values(mix).includes('synth')
  const state = { mix, cast: 'gremlins', start, play, one, say, toggle, load, warm, rest, band: null, dip, chime, air, ambience: true, get on() { return !!ctx && !muted } }
  function start() {
    takeSpeaker(!muted)
    if (usesSynth()) synth.start()
    if (ctx) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
      return
    }
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -10
    limit.ratio.value = 8
    out = ctx.createGain()
    out.gain.value = muted ? 0 : 0.9
    out.connect(limit).connect(ctx.destination)
    // Everything played also echoes in the street.
    wet = ctx.createGain()
    wet.gain.value = 0.16
    const verb = ctx.createConvolver()
    verb.buffer = hall()
    wet.connect(verb).connect(out)
    // Band and ambience step back for bursts; the band also passes through the floor.
    duck = ctx.createGain()
    duck.connect(out)
    const floor = ctx.createGain()
    floor.gain.value = 0.62
    muffle = ctx.createBiquadFilter()
    muffle.type = 'lowpass'
    muffle.frequency.value = 420
    muffle.connect(floor).connect(duck)
    warm('foe-')
    load()
  }
  // Silent while something else plays.
  function rest(on) {
    ctx?.[on ? 'suspend' : 'resume']()
  }
  // The street answers: a short tail and three separate slaps.
  function hall() {
    const rate = ctx.sampleRate, b = ctx.createBuffer(2, Math.round(0.45 * rate), rate), soft = Math.exp((-2 * Math.PI * 3800) / rate), slaps = [0.09, 0.17, 0.29]
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch)
      let low = 0
      for (let i = 0; i < d.length; i++) {
        const t = i / rate, k = slaps.reduce((s, at, j) => s + (t > at + ch * 0.007 ? Math.exp(-(t - at) * 60) * 0.7 ** j : 0), 0)
        low = low * soft + (Math.random() * 2 - 1) * (1 - soft)
        d[i] = low * k
      }
    }
    return b
  }
  // Make space for something louder.
  function dip(depth = 0.4, back = 0.35) {
    if (!ctx) return
    const t = ctx.currentTime, g = duck.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(1 - depth, t, 0.012)
    g.setTargetAtTime(1, t + 0.1, back)
  }
  // A burst rings a note from the chord the band is on.
  function chime(x, n, chain) {
    if (!ctx) return
    const root = until.some((u) => u > ctx.currentTime) ? roots[Math.floor(Math.max(0, tick - 1) / 8) % 8] : 0
    const chord = [0, 4, 7, 12, 16, 19, 24]
    for (let i = 0; i < Math.min(4, n - 1); i++) one('band-vibes', x, 0.2, 2 ** ((67 + root + chord[(chain - 1 + i) % 7] - 80) / 12), ctx.currentTime + i * 0.05, 1.2)
  }
  // Beds of air: overlapped copies hide the ends of the file.
  const beds = {}
  let raining = false
  function air(id, level) {
    if (!ctx || ctx.state !== 'running') return
    const on = !muted && state.ambience
    for (const k in beds) if (k !== 'air-rain' && k !== 'air-' + id) bed(k, 0)
    bed('air-' + id, on ? 0.5 * (1 - 0.6 * level) : 0)
    bed('air-rain', on ? 0.85 * level : 0)
    if (level > 0.2 && !raining) (raining = true), decode('thunder'), decode('drip')
    else if (level < 0.05) raining = false
    if (ctx.currentTime - swept > 2) (swept = ctx.currentTime), prune()
  }
  function bed(name, gain) {
    const s = buffers[name], t = ctx.currentTime
    if (!s) return gain > 0.01 && decode(name)
    const b = (beds[name] ??= { g: null, next: 0, gain: -1, nodes: [] })
    if (gain < 0.01) {
      if (b.g && b.gain) {
        b.g.gain.setTargetAtTime((b.gain = 0), t, 0.7)
        clearTimeout(b.drop)
        b.drop = setTimeout(() => {
          if (b.gain || !b.g) return
          for (const [n] of b.nodes) try { n.stop() } catch {}
          b.nodes.length = 0
          b.g.disconnect()
          b.g = null
          b.next = 0
          delete buffers[name]
        }, 3500)
      }
      return
    }
    clearTimeout(b.drop)
    if (!b.g) (b.g = ctx.createGain()), (b.g.gain.value = 0), b.g.connect(duck)
    if (Math.abs(b.gain - gain) > 0.02) b.g.gain.setTargetAtTime((b.gain = gain), t, 0.7)
    if (t < b.next - 0.1) return
    const node = ctx.createBufferSource(), f = ctx.createGain(), at = Math.max(t, b.next), length = s.b.duration - 0.1, x = 1.4
    node.buffer = s.b
    f.gain.setValueAtTime(0, at)
    f.gain.linearRampToValueAtTime(1, at + x)
    f.gain.setValueAtTime(1, at + length - x)
    f.gain.linearRampToValueAtTime(0, at + length)
    node.connect(f).connect(b.g)
    node.start(at, 0.05)
    node.stop(at + length)
    b.nodes = b.nodes.filter(([, end]) => end > t)
    b.nodes.push([node, at + length])
    b.next = at + length - x
  }
  function activeGroups() {
    const used = new Set(['house', 'guest', 'foe', ...Object.values(mix), state.cast])
    if (used.has('potluck')) real.forEach((p) => used.add(p))
    return used
  }
  function needed(n) {
    const g = SOUNDS[n]?.[0]
    if (!g || g.startsWith('air-')) return false
    if (g === 'house') return coreHouse.has(n)
    if (g === 'foe') return true
    if (g === 'guest') return coreGuest.has(n)
    if (g === state.cast) return !n.endsWith('-strain') && !n.endsWith('-nope')
    return Object.values(mix).includes(g) || (Object.values(mix).includes('potluck') && real.includes(g))
  }
  function prune() {
    if (!ctx) return
    const now = ctx.currentTime, keep = activeGroups()
    for (const n in buffers) {
      const g = SOUNDS[n]?.[0]
      if (!g || g.startsWith('air-') || needed(n)) continue
      const idle = now - (usedAt[n] || 0)
      const bandIdx = bandClips.findIndex((l) => l.includes(n))
      const bandIdle = bandIdx >= 0 && until[bandIdx] < now - 2 && idle > 3
      const limit = /^(win|cheer|lose|landlord-feast)$/.test(n) ? 45 : 15
      if (!keep.has(g) || bandIdle || idle > limit) delete buffers[n], delete usedAt[n]
    }
  }
  function warm(prefix) {
    if (!ctx) return
    for (const n in SOUNDS) if (n.startsWith(prefix)) decode(n)
  }
  // Fetch only what the current mix can play, and decode what is needed now once there is a player.
  async function load() {
    if (usesSynth()) synth.start()
    const used = activeGroups()
    if (ctx) {
      for (const n in SOUNDS) if (needed(n)) decode(n)
      if (state.cast) decode(`${state.cast}-2-strain`)
      prune()
    }
    await Promise.all([...used].filter((g) => g && g !== 'synth' && g !== 'potluck').map((g) => file(`sounds/${g}.mp3`)))
  }
  const clips = (n) => file(`sounds/${SOUNDS[n][0]}.mp3`)
  // Air beds are 32 kHz mono (dusk has no content above 11 kHz); decode at native bandwidth.
  let airDec, duskDec
  async function decode(n) {
    if (!ctx || !SOUNDS[n]) return
    if (n in buffers) return void (usedAt[n] = ctx.currentTime)
    buffers[n] = null
    usedAt[n] = ctx.currentTime
    const [, from, size] = SOUNDS[n]
    const dec = n === 'air-dusk'
      ? (duskDec ??= typeof OfflineAudioContext === 'function' ? new OfflineAudioContext(1, 1, 22050) : ctx)
      : n.startsWith('air-')
        ? (airDec ??= typeof OfflineAudioContext === 'function' ? new OfflineAudioContext(1, 1, 32000) : ctx)
        : ctx
    dec.decodeAudioData(await (await clips(n)).slice(from, from + size).arrayBuffer(), (b) => {
      if (!(n in buffers)) return
      // Decoders disagree about padding, so find the attack.
      const d = b.getChannelData(0)
      let i = 0
      while (i < d.length && Math.abs(d[i]) < 0.02) i++
      buffers[n] = { b, from: Math.max(0, i / b.sampleRate - 0.003) }
      usedAt[n] = ctx.currentTime
      if (late[n]?.at > ctx.currentTime - 0.15) one(...late[n].args)
      delete late[n]
    }, () => {})
  }
  function one(n, x = 3.5, gain = 1, rate = 1, when = 0, length = 0, bus = out) {
    if (ctx) {
      usedAt[n] = ctx.currentTime
      if (after[n]) after[n].forEach(decode)
      if (n.startsWith('guest-')) {
        const parts = n.split('-')
        if (parts.length > 2) warm(`guest-${parts[1]}-`)
      }
    }
    const s = buffers[n]
    if (!ctx || muted || ctx.state !== 'running') return false
    if (!s) {
      // A little late beats never.
      late[n] = { at: ctx.currentTime, args: [n, x, gain, rate, when, length, bus] }
      decode(n)
      return false
    }
    const node = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), t = Math.max(ctx.currentTime, when)
    node.buffer = s.b
    node.playbackRate.value = rate
    p.pan.value = Math.max(-0.6, Math.min(0.6, (x - 3.5) / 6))
    g.gain.value = gain
    if (length) {
      g.gain.setValueAtTime(gain, t + length)
      g.gain.exponentialRampToValueAtTime(0.001, t + length + 0.06)
    }
    node.connect(g).connect(p).connect(bus)
    if (bus === out) p.connect(wet)
    node.start(t, s.from)
    if (length) node.stop(t + length + 0.07)
    return true
  }
  function gate(key, gap) {
    const t = performance.now()
    if (t < (busy[key] || 0)) return true
    busy[key] = t + gap
  }
  function play(name, x = 3.5, extra = {}) {
    const { n = 3, chain = 1, speed = 5, pack } = extra
    let from = pack || mix[name]
    if (ctx && name === 'poke' && state.cast) for (let k = 0; k < FIRST; k++) decode(`${state.cast}-${k}-nope`)
    if (ctx && name === 'melt') decode('band-vibes')
    if (gate(name, name === 'land' ? 26 : name === 'eye' ? 40 : 12)) return
    if (from === 'potluck') from = real[Math.floor(Math.random() * real.length)]
    if (from === 'synth') {
      if (name === 'big') synth.play('pop', old, x, { n: 7, chain })
      else if (name === 'eye') synth.play('poke', { ...old, base: 900 }, x)
      else synth.play(name, old, x, name === 'land' ? speed : name === 'melt' ? { list: { length: n } } : { n, chain })
      return
    }
    const [, takes, loud] = events[name]
    const take = takes[Math.floor(Math.random() * takes.length)]
    const up = name === 'pop' || name === 'melt' ? 2 ** (steps[Math.min(chain, steps.length) - 1] / 12) : 1
    const gain = loud * (name === 'land' ? Math.min(1, speed / 9) : 1)
    if (gain < 0.05) return
    one(from + '-' + take, x, gain, up * (0.94 + 0.12 * Math.random()))
  }
  function say(kind, act, x, gain = 0.5) {
    const k = kind % FIRST
    if (ctx && act === 'joy') {
      if (state.cast) decode(`${state.cast}-${k}-strain`)
      bandClips[k]?.forEach(decode)
    }
    if (!state.cast || gate('say', 70) || gate('say' + kind, 260)) return
    // Guests borrow a family's voice, a little higher.
    one(`${state.cast}-${k}-${act}`, x, gain, (kind >= FIRST ? 1.25 : 0.94) + 0.14 * Math.random())
  }
  function toggle() {
    muted = !muted
    takeSpeaker(!muted)
    synth.toggle()
    if (out) out.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02)
    return muted
  }

  // The players share one swung groove in G; a player is heard only while hired.
  let pace = 138
  const until = kinds.map(() => 0)
  const roots = [0, 0, 5, 0, 7, 5, 0, 7], blues = [0, 3, 5, 6, 7, 10, 12, 15]
  let next = 0, tick = 0, hits = [], walk = 0
  const note = (n, x, midi, base, gain, t, len) => one(n, x, gain, 2 ** ((midi - base) / 12), t, len, muffle)
  function brush(t, gain) {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    n.buffer = brush.noise ??= (() => {
      const b = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate), d = b.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.05))
      return b
    })()
    f.type = 'bandpass'
    f.frequency.value = 1900
    f.Q.value = 0.6
    g.gain.value = gain
    n.connect(f).connect(g).connect(muffle)
    n.start(t)
  }
  state.band = {
    until,
    get beat() { return 60 / pace },
    // Out of time, out of breath.
    hurry: (on) => (pace += ((on ? 172 : 138) - pace) * 0.02),
    now: () => (ctx ? ctx.currentTime : 0),
    hire(kind, beats) {
      if (!ctx) return
      bandClips[kind]?.forEach(decode)
      const beat = 60 / pace
      until[kind] = Math.min(ctx.currentTime + 36 * beat, Math.max(until[kind], ctx.currentTime) + beats * beat)
    },
    playing: (kind) => !!ctx && until[kind] > ctx.currentTime,
    // Notes already heard, for the players to bop to.
    pulse(kind) {
      if (!ctx) return 9
      const t = ctx.currentTime
      let last = -9
      for (const h of hits) if (h.kind === kind && h.t <= t && h.t > last) last = h.t
      return t - last
    },
    update() {
      if (!ctx || muted || ctx.state !== 'running') return
      const now = ctx.currentTime, beat = 60 / pace
      if (!until.some((u) => u > now)) {
        next = 0
        hits.length = 0
        return
      }
      if (next < now - 0.3) (next = now + 0.05), (tick = 0)
      hits = hits.filter((h) => h.t > now - 1)
      while (next < now + 0.18) {
        const t = next, eighth = tick % 8, bar = Math.floor(tick / 8) % 8, root = 43 + roots[bar], off = eighth % 2
        const on = (k) => until[k] > t
        const hit = (kind) => hits.push({ kind, t })
        if (on(0) && !off) {
          const line = [0, 4, 7, 9, 10, 9, 7, 4]
          note('band-bass', 1.2, root + line[(eighth / 2 + (bar % 2) * 4) % 8], 43, 0.75, t, beat * 0.9)
          hit(0)
        }
        if (on(1)) {
          if (eighth === 0 || eighth === 4 || (eighth === 7 && bar % 4 === 3)) one('band-kick', 2.2, 0.75, 1, t, 0, muffle), hit(1)
          if (eighth === 2 || eighth === 6) brush(t, 0.5), hit(1)
          if (!off || eighth === 3 || eighth === 7) one('band-hat', 2.6, off ? 0.16 : 0.3, 1.1, t, 0, muffle)
        }
        if (on(2) && (eighth === [1, 3, 0][bar % 3] || eighth === [4, 6, 3][bar % 3])) {
          note('band-bone', 3.5, root + 12 + [0, 7, 10, 4][(tick * 5) % 4], 55, 0.5, t, beat * 0.45)
          hit(2)
        }
        if (on(3) && (eighth === 1 || eighth === 5 || (eighth === 3 && bar % 2))) {
          for (const [i, k] of [16, 22, 26].entries()) note('band-accordion', 4.6 + i * 0.1, root + k, 60, 0.17, t, beat * 0.4)
          hit(3)
        }
        if (on(4) && (Math.random() < (off ? 0.4 : 0.62))) {
          walk = Math.max(0, Math.min(blues.length - 1, walk + Math.floor(Math.random() * 5) - 2))
          note('band-vibes', 5.8, 67 + blues[walk], 80, 0.3, t, beat * 2)
          hit(4)
        }
        // A torch song: one long note a bar and a sigh into the next.
        if (on(5) && (eighth === 0 || eighth === 5)) {
          note('band-voice', 3.5, root + 12 + (off ? [4, 3, 0, 3, -2, -3, 4, -2] : [0, 7, 4, 10, 0, 4, 7, -2])[bar], 60, 0.42, t, beat * (off ? 1.1 : 2.1))
          hit(5)
        }
        // Long-short swing.
        next += beat * (off ? 0.36 : 0.64)
        tick++
      }
    },
  }
  return state
}
