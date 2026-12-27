// Wet sounds from bubbles: a ringing sine whose pitch climbs as the cavity closes.
export function createAudio() {
  let ctx, out, send, noise, muted = false, quiet = 0
  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      return
    }
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -14
    out = ctx.createGain()
    out.gain.value = muted ? 0 : 0.8
    out.connect(limit).connect(ctx.destination)
    const n = ctx.sampleRate
    noise = ctx.createBuffer(1, n, n)
    const d = noise.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    const hall = ctx.createBuffer(2, n * 1.6, n)
    for (let c = 0; c < 2; c++) {
      const h = hall.getChannelData(c)
      for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * (1 - i / h.length) ** 3
    }
    const verb = ctx.createConvolver()
    verb.buffer = hall
    send = ctx.createGain()
    send.connect(verb).connect(out)
  }
  function route(x, room) {
    const p = ctx.createStereoPanner()
    p.pan.value = Math.max(-0.7, Math.min(0.7, (x - 3.5) / 5))
    p.connect(out)
    const g = ctx.createGain()
    g.gain.value = room
    p.connect(g).connect(send)
    return p
  }
  function tone(dest, wave, f0, f1, t, length, gain, attack = 0.004) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = wave
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(f1, t + length)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0005, t + length)
    o.connect(g).connect(dest)
    o.start(t)
    o.stop(t + length + 0.02)
  }
  function hiss(dest, f0, f1, q, t, length, gain) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noise
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(f0, t)
    f.frequency.exponentialRampToValueAtTime(f1, t + length)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0005, t + length)
    s.connect(f).connect(g).connect(dest)
    s.start(t, Math.random() * 0.8)
    s.stop(t + length + 0.02)
  }
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
  const pitch = (chain) => 2 ** (scale[Math.min(chain, scale.length) - 1] / 12)
  const jitter = (n) => 1 + (Math.random() - 0.5) * n
  const sounds = {
    pop(v, x, { n, chain }) {
      const t = ctx.currentTime, d = route(x, v.room), f = v.base * pitch(chain) * jitter(0.04)
      tone(d, 'sine', 150, 46, t, 0.17, 0.75)
      tone(d, v.wave, f, f * v.rise, t + 0.008, v.ring * 1.3, 0.5)
      tone(d, v.wave, f * 1.5, f * 1.5 * v.rise, t + 0.03, v.ring, 0.24)
      hiss(d, 2600, 500, 0.8, t, 0.09, 0.5 * v.wet)
      for (let i = 0; i < n + 2; i++) {
        const g = f * (1.6 + 2.2 * Math.random())
        tone(d, 'sine', g, g * v.rise, t + 0.06 + Math.random() * 0.24, 0.05, 0.1 * v.wet)
      }
    },
    melt(v, x, group) {
      const t = ctx.currentTime, d = route(x, v.room)
      for (let i = 0; i < group.list.length + 2; i++) {
        const f = v.base * (0.7 + i * 0.13) * jitter(0.1)
        tone(d, 'sine', f, f * 1.5, t + i * 0.07 + Math.random() * 0.03, 0.08, 0.1 + 0.02 * i, 0.012)
      }
    },
    squeeze(v, x) {
      const t = ctx.currentTime, d = route(x, v.room)
      hiss(d, 340, 1150, 5, t, 0.19, 0.55 * v.wet)
      tone(d, 'sine', v.base * 0.9, v.base * 1.5, t + 0.03, 0.16, 0.13, 0.05)
    },
    nope(v, x) {
      const t = ctx.currentTime, d = route(x, v.room)
      tone(d, v.wave, v.base * 0.8, v.base * 0.52, t, 0.12, 0.24, 0.01)
      tone(d, v.wave, v.base * 0.62, v.base * 0.4, t + 0.12, 0.17, 0.24, 0.01)
    },
    poke(v, x) {
      const f = v.base * 1.2 * jitter(0.1)
      tone(route(x, v.room), 'sine', f, f * 1.35, ctx.currentTime, 0.06, 0.13)
    },
    land(v, x, speed) {
      const t = ctx.currentTime
      if (t < quiet || speed < 1) return
      quiet = t + 0.018
      const k = Math.min(1, speed / 9), f = (125 + 60 * Math.random()) * (v.base > 350 ? 1.6 : 1)
      const d = route(x, v.room * 0.6)
      tone(d, 'sine', f * 1.25, f * 0.62, t, 0.1, 0.3 * k)
      hiss(d, 700, 260, 1.2, t, 0.05, 0.13 * k * v.wet)
    },
  }
  return {
    start,
    play(name, voice, x, extra) {
      if (ctx && !muted && ctx.state === 'running') sounds[name]?.(voice, x, extra)
    },
    toggle() {
      muted = !muted
      if (out) out.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02)
      return muted
    },
  }
}
