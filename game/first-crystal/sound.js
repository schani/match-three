// Every sound is synthesized from what ice does: fractures firing in bursts, slabs ringing, crystals creaking under load.
// Each is computed once in a worker (or small slices if workers can't start), sample by sample, and played as collisions demand.
function soundKit(rate, random) {
  const TAU = Math.PI * 2, some = (a, b) => a + random() * (b - a)
  const ring = (d, at, freq, level, decay, bend = 0) => {
    const s = (at * rate) | 0, n = Math.min(d.length - s, (decay * 6 * rate) | 0); let a = random() * TAU
    if (bend) for (let i = 0; i < n; i++) { const t = i / rate; a += (TAU * freq * (1 + bend * Math.exp(-t / 0.02))) / rate; d[s + i] += Math.sin(a) * level * Math.exp(-t / decay) * Math.min(1, i / 6) }
    else { const step = (TAU * freq) / rate; for (let i = 0; i < n; i++) { const t = i / rate; a += step; d[s + i] += Math.sin(a) * level * Math.exp(-t / decay) * (i < 6 ? i / 6 : 1) } }
  }
  const burst = (d, at, level, decay, dull) => { const s = (at * rate) | 0, n = Math.min(d.length - s, (decay * 7 * rate) | 0); let low = 0; for (let i = 0; i < n; i++) { low += ((random() * 2 - 1) - low) * dull; d[s + i] += low * level * Math.exp(-i / rate / decay) } }
  const finish = (d, drive) => { let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); const tail = Math.min(d.length, rate * 0.02); for (let i = 0; i < d.length; i++) d[i] = Math.tanh((d[i] / top) * drive) / Math.tanh(drive) * Math.min(1, (d.length - i) / tail) }
  // One fracture: a snap and the ice around it answering
  const snapInto = (d, at, level, low, high) => { burst(d, at, level * 1.5, some(0.0004, 0.0016), 0.9); for (let k = 0; k < 5; k++) ring(d, at, low * (high / low) ** random(), level * some(0.15, 0.5), some(0.002, 0.014)) }
  // A stiff body struck: all its modes at once, the high ones dying first, and the click of the contact itself
  const mode = (d, at, freq, level, decay) => { const s = (at * rate) | 0, n = Math.min(d.length - s, (decay * 6 * rate) | 0), w = (TAU * freq) / rate, r = Math.exp(-1 / (decay * rate)), k = 2 * r * Math.cos(w), q = r * r; let a = level * Math.sin(w), b = 0; for (let i = 0; i < n; i++) { d[s + i] += a; const c = k * a - q * b; b = a; a = c } }
  const PLATE = [1, 1.59, 2.14, 2.92, 3.6, 4.35, 5.41, 6.7, 8.2, 9.9], strike = (d, at, freq, level, rings, click = 1) => { for (const m of PLATE) { const f = freq * m * some(0.94, 1.06); if (f < 15000) mode(d, at, f, (level * some(0.35, 1)) / m ** 0.45, rings * (1000 / f) ** 0.8) } burst(d, at, level * click * 2.2, some(0.0002, 0.0007), 0.95) }
  const trim = d => { let n = d.length; while (n > 1 && d[n - 1] === 0) n--; return n < d.length ? d.slice(0, n) : d }
  const make = (seconds, fill, channels = 1, cut = false) => { const out = []; for (let c = 0; c < channels; c++) { const d = new Float32Array(Math.ceil(rate * seconds)); fill(d); out.push(cut ? trim(d) : d) } return out }

  const jobs = []
  const add = (name, sub, run) => jobs.push(() => [name, sub, run()])
  add('cave', 0, () => make(1.3, d => { for (let i = 0; i < d.length; i++) d[i] = (random() * 2 - 1) * Math.exp((-6.5 * i) / d.length) * Math.min(1, i / 1500) * 0.35; for (let k = 0; k < 10; k++) d[(rate * some(0.009, 0.11)) | 0] += some(-1, 1) * 2.6 }, 2))
  // Thick ice giving way: the first crack, then a crunch of hundreds of smaller ones, few of them loud, over the groan of the slab
  for (let i = 0; i < 5; i++) add('breaks', 0, () => make(0.75, d => {
    snapInto(d, 0.001, 8, 420, 5200); burst(d, 0.001, 5, 0.004, 0.5); let t = 0.003; for (let k = 0; k < 5; k++) { t += some(0.004, 0.03); snapInto(d, t, some(1.4, 3.4) * Math.exp(-t * 14), 600, 6500) }
    for (let k = 0; k < 260; k++) { const at = 0.012 - Math.log(1 - random() * 0.985) * 0.085, loud = Math.min(2, 0.085 / (random() + 0.035)) * Math.exp(-at * 9); if (at < 0.6) snapInto(d, at, loud, 500 + 900 * at * 3, 8000) }
    for (const [f, a, q] of [[64, 1.7, 0.075], [97, 1.3, 0.06], [171, 1, 0.05], [268, 0.7, 0.055], [430, 0.55, 0.04], [715, 0.4, 0.035], [1130, 0.3, 0.028]]) ring(d, 0.002, f * some(0.93, 1.07), a, q, 0.9)
    finish(d, 1.7)
  }, 1, true))
  for (let i = 0; i < 5; i++) add('cracks', 0, () => make(0.3, d => { let t = 0.001; snapInto(d, t, 2, 900, 7000); for (let k = 0; k < 9; k++) { t += some(0.003, 0.028); snapInto(d, t, some(0.3, 1.5), 900, 8000) } ring(d, 0.001, some(300, 420), 0.5, 0.03, 0.5); finish(d, 2) }, 1, true))
  // Ice that sticks and slips under load
  for (let i = 0; i < 4; i++) add('creaks', 0, () => make(0.42, d => { let t = 0.002, gap = some(0.006, 0.009); const body = [some(520, 700), some(1050, 1400), some(1900, 2500), some(3300, 4200)]; while (t < 0.38) { const swell = Math.sin(Math.PI * (t / 0.4)) ** 0.6; body.forEach((f, i) => ring(d, t, f * (1 + t * 0.35), (swell * some(0.5, 1)) / (i + 1), 0.006)); burst(d, t, swell * 0.5, 0.0006, 0.9); t += gap * some(0.7, 1.4); gap *= 1.012 } finish(d, 1.6) }, 1, true))
  // from crumbs to slabs; crystals ring, plain ice clacks
  ;[5400, 3200, 1900, 1080].forEach((f, c) => { for (let i = 0; i < 5; i++) add('clinks', c, () => make(0.24, d => { strike(d, 0.0005, f * some(0.88, 1.14), 1, 0.075); finish(d, 1.2) }, 1, true)) })
  ;[3700, 2000, 1050, 500].forEach((f, c) => { for (let i = 0; i < 5; i++) add('clacks', c, () => make(0.2, d => { strike(d, 0.0005, f * some(0.86, 1.16), 1, 0.026, 1.6); for (let k = 0; k < 5; k++) burst(d, some(0.001, 0.02), some(0.2, 0.9), 0.0005, 0.9); finish(d, 1.5) }, 1, true)) })
  // the shelf itself, half a meter thick, answering a blow
  for (let i = 0; i < 4; i++) add('slabs', 0, () => make(0.8, d => { for (const [f, a, q] of [[58, 1.5, 0.11], [83, 1.3, 0.09], [121, 1.1, 0.075], [178, 0.9, 0.06], [262, 0.6, 0.045], [410, 0.45, 0.03], [690, 0.3, 0.02]]) mode(d, 0.001, f * some(0.93, 1.07), a, q); burst(d, 0.001, 2.4, 0.003, 0.25); for (let k = 0; k < 40; k++) snapInto(d, 0.004 - Math.log(1 - random() * 0.98) * 0.03, 0.08 / (random() + 0.12), 500, 5000); finish(d, 1.6) }, 1, true))
  // brittle crystal bursting: one hard snap, then its own splinters ringing as they part
  for (let i = 0; i < 6; i++) add('bursts', 0, () => make(0.45, d => { snapInto(d, 0.0005, 5, 1200, 9000); burst(d, 0.0005, 4, 0.002, 0.8); for (let k = 0; k < 46; k++) { const at = 0.001 - Math.log(1 - random() * 0.985) * 0.045; if (at < 0.35) strike(d, at, 2600 * 3.4 ** random(), Math.min(1.3, 0.09 / (random() + 0.05)) * Math.exp(-at * 6), some(0.03, 0.09), 0.8) } finish(d, 1.5) }, 1, true))
  // hundreds of splinters a second raining on ice
  for (let i = 0; i < 2; i++) add('spills', 0, () => make(1.4, d => { for (let k = 0; k < 520; k++) strike(d, random() * 1.3, 1500 * 5 ** random(), Math.min(1, 0.06 / (random() + 0.03)), some(0.015, 0.06), 1.2); finish(d, 1.6) }))
  // a bar of ice, struck: the one thing here that has a pitch
  for (let i = 0; i < 3; i++) add('bars', 0, () => make(0.9, d => { for (const [m, a, q] of [[1, 1, 0.16], [2.756, 0.55, 0.07], [5.404, 0.3, 0.035], [8.933, 0.2, 0.018]]) mode(d, 0.0005, 784 * m, a * some(0.8, 1.1), q); burst(d, 0.0005, 1.6, 0.0006, 0.9); for (let k = 0; k < 4; k++) burst(d, some(0.001, 0.012), some(0.1, 0.4), 0.0005, 0.9); finish(d, 1.1) }, 1, true))
  add('wind', 0, () => make(2, d => { for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1 }))
  return jobs
}

function makeSound(ctx, random) {
  const rate = ctx.sampleRate, seed = random.seed?.(), some = (a, b) => a + random() * (b - a), pick = a => a[(random() * a.length) | 0]
  const out = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), cave = ctx.createConvolver(), thin = ctx.createBiquadFilter(), limit = ctx.createDynamicsCompressor(), soft = ctx.createWaveShaper()
  // whatever gets past the limiter is rounded off instead of clipped
  soft.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 4, a = Math.abs(x); return Math.sign(x) * (a < 0.55 ? a : 0.55 + 0.4 * Math.tanh((a - 0.55) / 0.4)) }); const pre = ctx.createGain(); pre.gain.value = 0.25
  out.gain.value = 0.85; dry.gain.value = 0.5; wet.gain.value = 0.2; limit.threshold.value = -8; limit.ratio.value = 4; limit.attack.value = 0.004; limit.release.value = 0.12; thin.type = 'highpass'; thin.frequency.value = 260
  // the world under a pillow while it stands still
  const veil = ctx.createBiquadFilter(), clear = ctx.createGain(); veil.frequency.value = 20000; veil.Q.value = 0.4; clear.gain.value = 0.5; clear.connect(limit); clear.connect(cave)
  dry.connect(veil); veil.connect(limit); veil.connect(thin); thin.connect(cave); cave.connect(wet); wet.connect(limit); limit.connect(pre); pre.connect(soft); soft.connect(out); out.connect(ctx.destination)

  const breaks = [], cracks = [], creaks = [], clinks = [[], [], [], []], clacks = [[], [], [], []], slabs = [], bursts = [], spills = [], bars = []
  const bank = { breaks, cracks, creaks, slabs, bursts, spills, bars }
  let wind = null, beds = []
  const startBed = (t, seconds) => {
    const parts = [], blow = (freq, q, level, slow, sway) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); s.buffer = wind; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = level; l.frequency.value = slow; d.gain.value = sway; l.connect(d); d.connect(f.frequency); s.connect(f); f.connect(g); g.connect(dry); parts.push(s, l) }
    blow(1150, 9, 0.06, 0.07, 340); blow(1870, 14, 0.036, 0.11, 420); blow(7000, 0.8, 0.012, 0.05, 1500)
    for (const p of parts) { p.start(t); if (seconds) p.stop(t + seconds) }
  }
  const store = (name, sub, ch) => {
    const b = ctx.createBuffer(ch.length, ch[0].length, rate); for (let c = 0; c < ch.length; c++) b.copyToChannel(ch[c], c)
    if (name === 'cave') cave.buffer = b
    else if (name === 'wind') { wind = b; for (const [t, sec] of beds) startBed(Math.max(t, ctx.currentTime), sec); beds = [] }
    else if (name === 'clinks') clinks[sub].push(b)
    else if (name === 'clacks') clacks[sub].push(b)
    else bank[name].push(b)
  }
  let done; const ready = new Promise(r => { done = r })
  const fallback = () => {
    const jobs = soundKit(rate, seed != null ? makeRandom(seed) : random); let i = 0
    const step = () => { const t0 = performance.now(); while (i < jobs.length) { store(...jobs[i++]()); if (performance.now() - t0 > 4) return setTimeout(step, 0) } done() }
    setTimeout(step, 0)
  }
  if (seed != null && typeof Worker !== 'undefined' && typeof Blob !== 'undefined') try {
    const url = URL.createObjectURL(new Blob([`const makeRandom = ${makeRandom}, soundKit = ${soundKit}; onmessage = ({ data: [rate, seed] }) => { for (const job of soundKit(rate, makeRandom(seed))) { const [name, sub, ch] = job(); postMessage([name, sub, ch], ch.map(a => a.buffer)) } postMessage(null) }`], { type: 'text/javascript' }))
    const w = new Worker(url); let got = false
    w.onmessage = ({ data }) => { got = true; if (!data) { w.terminate(); URL.revokeObjectURL(url); return done() } store(...data) }
    w.onerror = () => { w.terminate(); URL.revokeObjectURL(url); if (!got) fallback() }
    w.postMessage([rate, seed])
  } catch { fallback() } else fallback()

  // dull: how much old ice lies over it, 0 to 1
  const play = (kinds, t, level, speed, pan, dull = 0, into = dry) => { if (!kinds.length) return; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = pick(kinds); s.playbackRate.value = speed; g.gain.value = level; p.pan.value = clamp(pan, -1, 1); if (dull > 0.05) { const f = ctx.createBiquadFilter(); f.frequency.value = 16000 * 0.16 ** dull; f.Q.value = 0.3; s.connect(f); f.connect(g) } else s.connect(g); g.connect(p); p.connect(into); s.start(t) }
  // Thick ice carries high notes faster than low ones, so a distant crack arrives as a falling chirp
  const chirp = (t, level, pan, high, low, time) => { for (const [m, a, late] of [[1, 1, 0], [1.31, 0.45, 0.006], [0.74, 0.5, 0.012]]) { const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), s = t + late; o.frequency.setValueAtTime(high * m, s); o.frequency.exponentialRampToValueAtTime(low * m * 2.2, s + time * 0.22); o.frequency.exponentialRampToValueAtTime(low * m, s + time); g.gain.value = 0; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(level * a, s + 0.002); g.gain.exponentialRampToValueAtTime(level * a * 0.001, s + time * 1.3); p.pan.value = clamp(pan, -1, 1); o.connect(g); g.connect(p); p.connect(dry); o.start(s); o.stop(s + time * 1.4) } }
  const chime = (t, freq, level, pan, into = dry) => play(bars, t, level, freq / 784, pan, 0, into)
  // a knock between things `size` across, of crystal or of ice
  const knock = (t, { size, force, kind = -1, snow = 0 }, level, pan) => { const c = size > 20 ? 3 : size > 11 ? 2 : size > 5.5 ? 1 : 0; play((kind < 0 ? clacks : clinks)[c], t, level, clamp([4, 8, 15, 27][c] / size, 0.72, 1.5) * some(0.94, 1.06), pan, Math.max(0.75 * snow, 0.6 * (1 - Math.min(1, force * 1.8)))) }
  // moving air or snow; a blow felt more than heard
  const hiss = (t, long, freq, q, level, pan) => { if (!wind) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = wind; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.008); g.gain.exponentialRampToValueAtTime(level * 0.002, t + long); p.pan.value = clamp(pan, -1, 1); s.connect(f); f.connect(g); g.connect(p); p.connect(dry); s.start(t, random()); s.stop(t + long) }
  const boom = (t, level, pan, freq) => { const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); o.frequency.setValueAtTime(freq * 2.6, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75); p.pan.value = clamp(pan * 0.4, -1, 1); o.connect(g); g.connect(p); p.connect(dry); o.start(t); o.stop(t + 0.8); play(slabs, t, level * 0.8, 0.85, pan) }
  const SCALE = [0, 2, 4, 7, 9], note = n => 784 * 2 ** (((n / 5) | 0) + SCALE[n % 5] / 12), side = x => (x - 3) / 4.5
  // many cells breaking or landing together are one big blow, not a sum
  const crowded = () => { let struck = []; return t => { struck = struck.filter(s => Math.abs(t - s) < 0.09); struck.push(t); return 1 / struck.length ** 0.65 } }, crowd = crowded(), pack = crowded()
  const sounds = {
    // a finger's weight on the ice
    press: (t, { x, ice }) => play(cracks, t, 0.05 + 0.1 * ice, some(1.5, 1.9), side(x)),
    strain: (t, { x, ice }) => { play(creaks, t, 0.07 + 0.15 * ice, some(0.9, 1.2), side(x)); play(cracks, t + some(0.05, 0.14), 0.09 * ice, some(1.2, 1.6), side(x)) },
    // cracks racing through the sheet, just before it goes
    split: (t, { x, ice }) => { play(cracks, t, 0.22 + 0.3 * ice, some(0.95, 1.2), side(x)); play(cracks, t + 0.045, 0.12 + 0.2 * ice, some(1.2, 1.5), side(x)) },
    // the older the ice, the deeper and louder it breaks
    break: (t, { x, ice, share = 1, deep = 0 }) => { share *= crowd(t); play(breaks, t, (0.2 + 0.75 * ice) * share, mix(1.55, 0.86, ice) * some(0.94, 1.06), side(x), deep * 0.55); if (ice > 0.55 && share > 0.6) chirp(t + 0.015, 0.07 * ice, side(x) * 0.6, some(6000, 9000), some(260, 420), some(0.14, 0.22)) },
    // the crystals themselves. The longer the chain, the higher they are struck.
    shatter: (t, { chain, cells, deep = 0 }) => { const n = Math.min(chain - 1, 12), share = 1 / cells.length ** 0.4; cells.forEach((x, i) => { play(bursts, t + i * 0.011, 0.62 * share, some(0.85, 1.15) + 0.02 * n, side(x), deep * 0.6); chime(t + i * 0.018, note(n + i * 2), 0.15, side(x)) }); play(slabs, t, 0.16 + 0.03 * n, 1.5, side(cells[0]), deep) },
    land: (t, { x, force, deep = 0 }) => { force *= pack(t); play(slabs, t, 0.05 + 0.36 * force, some(1.35, 1.7), side(x), deep * 0.6); play(clinks[3], t, 0.04 + 0.3 * force, some(0.8, 1.05), side(x), 0.5 * (1 - force)); play(clacks[2], t + some(0.004, 0.012), 0.22 * force, some(0.85, 1.1), side(x), deep) },
    // ---- the shelf: every collision is heard as what it was
    chip: (t, h) => knock(t, h, 0.75 * h.force ** 0.8 * clamp(h.size / 14, 0.2, 1.3) ** 0.7 * (1 - 0.45 * h.snow), side(h.x) + some(-0.05, 0.05)),
    smash: (t, h) => { const heavy = clamp(h.size / 26), level = (0.16 + 0.6 * h.force) * (0.3 + 0.7 * heavy); play(h.kind < 0 ? cracks : bursts, t, level, mix(1.75, 0.8, heavy) * some(0.92, 1.08), side(h.x)); knock(t, h, level * 0.8, side(h.x)) },
    spill: (t, { x, force }) => { if (!spills.length) return; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), long = some(0.05, 0.11); s.buffer = pick(spills); s.playbackRate.value = some(0.8, 1.25); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32 * force, t + 0.004); g.gain.linearRampToValueAtTime(0, t + long); p.pan.value = clamp(side(x) * 0.7 + some(-0.25, 0.25), -1, 1); s.connect(g); g.connect(p); p.connect(dry); s.start(t, random()); s.stop(t + long) },
    slab: (t, { x, force }) => play(slabs, t, 0.95 * force ** 0.8, some(0.95, 1.08) * (1.35 - 0.4 * force), side(x) * 0.6, 0.35 * (1 - force)),
    gust: (t, { force, way }) => { if (!wind) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = wind; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(1100, t + 1.1); f.frequency.linearRampToValueAtTime(420, t + 3.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * force, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 3.8); p.pan.setValueAtTime(-0.8 * way, t); p.pan.linearRampToValueAtTime(0.8 * way, t + 3.2); s.connect(f); f.connect(g); g.connect(p); p.connect(dry); s.start(t); s.stop(t + 4) },
    // music: breathing chords, a low voice, and plucked ice
    tone: (t, { voice, note: n, level, long = 1, pan = 0 }) => {
      if (voice === 'pluck') return play(bars, t, level * 0.07, 2 ** ((n - 79) / 12), pan, 0.3)
      const hz = 440 * 2 ** ((n - 69) / 12), g = ctx.createGain(), p = ctx.createStereoPanner(), voices = { pad: [[1, 'triangle', 0.5], [1.004, 'sine', 0.7], [0.996, 'sine', 0.7]], bass: [[1, 'sine', 1], [2, 'sine', 0.25]] }[voice]
      const loud = level * { pad: 0.022, bass: 0.13 }[voice], rise = { pad: 1.6, bass: 0.05 }[voice], end = long
      p.pan.value = clamp(pan, -1, 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + rise); if (voice === 'pad') { g.gain.setValueAtTime(loud, t + end * 0.65); g.gain.linearRampToValueAtTime(0, t + end) } else g.gain.exponentialRampToValueAtTime(loud * 0.001, t + end)
      for (const [m, type, a] of voices) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = hz * m; v.gain.value = a; o.connect(v); v.connect(g); o.start(t); o.stop(t + end + 0.05) }
      g.connect(p); p.connect(dry)
    },
    // ---- the special crystals
    // n 0: one has formed, its parts snapping together. Otherwise one is torn loose.
    born: (t, { x, n }) => { if (n) { play(breaks, t, 0.4, 1.25, side(x)); return chime(t, note(n), 0.16, side(x)) } for (let k = 0; k < 5; k++) play(clinks[3 - (k >> 1)], t + 0.12 - 0.12 * (1 - k / 5) ** 2, 0.14 + 0.05 * k, some(0.9, 1.1), side(x) + some(-0.2, 0.2)); play(slabs, t + 0.13, 0.4, 1.5, side(x)); chime(t + 0.13, note(6), 0.2, side(x)) },
    roll: (t, { x, size }) => { hiss(t, 0.09, 300 - 150 * size, 0.6, 0.45 + 0.5 * size, side(x)); hiss(t, 0.06, 1900, 0.5, 0.16, side(x)); play(slabs, t + some(0, 0.03), 0.1 + 0.2 * size, mix(1.4, 0.75, size) * some(0.9, 1.1), side(x), 0.4) },
    crunch: (t, { x, size }) => { hiss(t, 0.07, 1500, 0.5, 0.45, side(x)); play(slabs, t, 0.25 + 0.35 * size, mix(1.5, 0.8, size), side(x), 0.2); play(cracks, t, 0.4, some(0.9, 1.4), side(x)); play(clinks[2], t + 0.004, 0.2, some(0.8, 1.2), side(x)) },
    whump: (t, { x, n }) => { boom(t, 1.1, side(x), 46); hiss(t, 0.6, 620, 0.4, 1.1, side(x)); hiss(t + 0.02, 0.9, 3000, 0.5, 0.3, side(x)); for (let k = 0; k < 3; k++) play(breaks, t + k * 0.022, 0.85 - 0.2 * k, 0.6 + 0.15 * k, side(x) + (k - 1) * 0.3); for (let k = 0; k < Math.min(n, 13); k++) play(bursts, t + 0.01 + k * 0.013, 0.26, some(0.7, 1.2), side(x) + some(-0.5, 0.5)) },
    // heat makes ice crack, faster and faster
    charge: (t, { x }) => { for (let k = 0; k < 16; k++) play(k % 3 ? clinks[1] : cracks, t + 0.17 * (k / 16) ** 0.6, 0.06 + 0.018 * k, 0.8 + 0.06 * k, side(x) + some(-0.15, 0.15)); hiss(t, 0.3, 6500, 0.8, 0.12, side(x)) },
    ray: (t, { x, n }) => { play(bursts, t, 0.4, 0.95 + 0.05 * n, side(x)); play(cracks, t, 0.35, 1.1, side(x)); chime(t, note(n + 3), 0.17, side(x)) },
    // a wall of air, and what it carries knocking together
    whirl: (t, { x, long }) => { if (wind) for (const [from, to, q, level] of [[180, 900, 0.9, 1.5], [900, 3800, 0.8, 0.42]]) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), l = ctx.createOscillator(), d = ctx.createGain(); s.buffer = wind; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long * 0.9); f.frequency.exponentialRampToValueAtTime(from, t + long + 0.22); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + long * 0.8); g.gain.linearRampToValueAtTime(0, t + long + 0.2); l.frequency.setValueAtTime(2.5, t); l.frequency.linearRampToValueAtTime(7, t + long); d.gain.value = 0.85; l.connect(d); d.connect(p.pan); s.connect(f); f.connect(g); g.connect(p); p.connect(dry); s.start(t, random()); s.stop(t + long + 0.25); l.start(t); l.stop(t + long + 0.25) } for (let k = 0; k < 20; k++) knock(t + 0.08 + some(0, long), { size: some(5, 26), force: some(0.3, 0.7), kind: k % 3 ? 0 : -1 }, some(0.08, 0.26), Math.sin(k * 2.4)) },
    // the world stops: everything sinks under a veil
    hush: (t, { long }) => { veil.frequency.cancelScheduledValues(t); veil.frequency.setValueAtTime(20000, t); veil.frequency.exponentialRampToValueAtTime(380, t + 0.22); veil.frequency.setValueAtTime(380, t + long + 0.3); veil.frequency.exponentialRampToValueAtTime(20000, t + long + 0.42); play(slabs, t, 0.8, 0.6, 0, 0, clear); play(creaks, t + 0.05, 0.16, 0.5, 0.3, 0, clear) },
    // an arm of the timer snaps off
    tick: (t, { n }) => { play(cracks, t, 0.3, 1.2 + 0.05 * n, 0.4, 0, clear); play(clinks[2], t, 0.3, 0.8 + 0.07 * n, 0.4, 0, clear); for (let k = 0; k < 4; k++) play(clinks[1], t + 0.05 + 0.09 * k ** 0.8 + some(0, 0.02), 0.1 / (k + 1), some(0.9, 1.3), 0.4, 0, clear) },
    free: t => { play(bursts, t, 0.7, 0.8, 0.4, 0, clear); for (let k = 0; k < 6; k++) play(cracks, t + k * 0.02, 0.35, some(0.7, 1.3), some(-0.8, 0.8), 0, clear); play(slabs, t + 0.02, 0.9, 0.8, 0, 0, clear) },
    fissure: (t, { x, n }) => { play(cracks, t, 0.4 + 0.04 * n, 1.3 - 0.045 * n, side(x)); play(slabs, t, 0.08 + 0.03 * n, 1.3, side(x)); if (n % 4 === 0) chirp(t, 0.08, side(x), 7000, 260, 0.14) },
    quake: (t, { x, n }) => { boom(t, 1.25, 0, 38); for (let k = 0; k < 5; k++) play(breaks, t + k * 0.024, 0.95 - 0.13 * k, 0.5 + 0.13 * k, (k % 2 ? 1 : -1) * 0.5); hiss(t, 0.7, 420, 0.5, 0.8, 0); for (let k = 0; k < n; k++) play(k % 2 ? bursts : cracks, t + 0.02 + some(0, 0.2), 0.32, some(0.7, 1.4), some(-0.8, 0.8)); chirp(t + 0.05, 0.12, 0.4, 9000, 140, 0.4) },
    // ice growing under pressure
    grow: (t, { x }) => { play(creaks, t, 0.5, 0.75, side(x)); play(creaks, t + 0.12, 0.42, 1.1, -side(x)); for (let k = 0; k < 22; k++) play(k % 2 ? clinks[0] : cracks, t + 0.38 * (k / 22) ** 0.8, 0.07 + 0.007 * k, some(0.9, 1.5), some(-0.8, 0.8)) },
    bud: (t, { x, n }) => { play(bursts, t, 0.26, 1.25, side(x)); chime(t, note(2 + n), 0.13, side(x)) },
    // freezing: ticks, now and then
    freeze: (t, { x }) => { for (let k = 0; k < 4; k++) play(clacks[0], t + some(0, 0.25), some(0.006, 0.02), some(1.2, 2), side(x) + some(-0.2, 0.2)); if (random() < 0.3) play(creaks, t, 0.012, some(1.7, 2.4), side(x)) },
    flake: (t, { chain }) => { for (let k = 0; k < 2 + chain; k++) chime(t + k * 0.09, note(5 + ((k * 2) % 9)), 0.02, some(-0.7, 0.7)) },
    lake: t => { const p = some(-0.9, 0.9); chirp(t, 0.045, p, some(5000, 9000), some(180, 420), some(0.3, 0.6)); if (random() < 0.6) chirp(t + some(0.15, 0.5), 0.02, -p, some(4000, 8000), some(200, 500), some(0.25, 0.5)) },
  }
  const bed = (t, seconds) => { if (wind) startBed(t, seconds); else beds.push([t, seconds]) }
  return { play: (name, t, data = {}) => sounds[name]?.(t, data), bed, mute: m => out.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.05), ready }
}
