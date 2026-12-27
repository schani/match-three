// The game: input, the freezing and breaking of the sheet, falling, and what the view and the sound are told.
const query = new URLSearchParams(location.search), RECORD = query.has('rec'), AUTO = query.has('auto') || (RECORD && !query.has('still')), TRY = window.TRY ?? query.has('try'), PERF = query.has('perf')
const canvas = document.getElementById('ice'), hud = document.getElementById('hud'), ink = hud.getContext('2d')
const random = makeRandom(+(query.get('seed') ?? (RECORD ? 5 : (Math.random() * 1e9) | 0))), decor = makeRandom(77)
const between = (a, b) => a + decor() * (b - a), ease = t => { t = clamp(t); return t * t * (3 - 2 * t) }
const CELL = 99.2, LEFT = (WIDTH - CELL * N) / 2, SIZE = CELL * 0.52
const GRAVITY = 6200, FASTEST = 2600
// Seconds until a crystal is about two thirds frozen in
const FREEZING = 5
// air: the time of everything loose. It all but stops while the world stands still.
let clock = 0, time = 0, air = 0, calm = 0, hold = 0, height = 1560, upper = 470, ledge = 1290, view, board, looks = [], sheet, rubble, flake, cores, sound, audio, muted = false
let rumble = 3, ticking = 1, score = 0, shown = 0, best = 0, chain = 0, busy = 0, banner = { n: 0, at: -9 }, shine = 0, dawn = 0, farewell = 0, renew = false, jolt = 0
let tasks = [], dust = [], scars = [], stains = [], rings = [], motions = [], touch = null, finger = null
const events = []
const X = i => LEFT + (colOf(i) + 0.5) * CELL, Y = i => upper + (rowOf(i) + 0.5) * CELL
const say = (name, data, delay = 0) => { if (RECORD) events.push([clock + delay, name, data]); else if (audio?.state === 'running') sound.play(name, audio.currentTime + delay, data) }
const later = (delay, run) => tasks.push({ at: time + delay, run })

// ---- crystals are cut ahead of time, off the main thread. The color is what matches; the design is chance.
// If a long chain uses them all up, the latest of a design comes again rather than holding up the game.
const PLAYED = 10, STOCK = 2, latest = [], shelf = DESIGNS.map(() => []), ordered = DESIGNS.map(() => 0)
let cutter, cuts = 1
const HARD = [4, 9, 6, 7, 5, 8, 0, 1, 2, 3]
const workerBlob = () => URL.createObjectURL(new Blob([`const { cutCrystal } = (${crystalKit})(), { crackSheet } = (${iceKit})(), makeRandom = ${makeRandom}, day = ${(Math.random() * 1e6) | 0}; onmessage = ({ data }) => { if (data[0] < 0) { const s = crackSheet(makeRandom(data[1]), data[2], data[3]); postMessage([-1, s], [s.flat.buffer, ...s.solid.map(a => a.buffer), ...s.plain.map(a => a.buffer)]) } else { const cut = cutCrystal(data[0], makeRandom(day + data[1] * 7919)); postMessage([data[0], cut], [cut.mesh.buffer]) } }`], { type: 'text/javascript' }))
function restock(design) { while (cutter && shelf[design].length + ordered[design] < STOCK) { ordered[design]++; cutter.postMessage([design, cuts++]) } }
function openShop(reuse) {
  if (!RECORD) try { const url = reuse ? null : workerBlob(); cutter = reuse || new Worker(url); let got = !url; cutter.onmessage = ({ data: [design, cut] }) => { if (!got) { got = true; URL.revokeObjectURL(url) } if (design < 0) return; if (ordered[design] > 0) ordered[design]--; if (shelf[design].length < STOCK) shelf[design].push(cut) }; cutter.onerror = () => { if (url) URL.revokeObjectURL(url); cutter = null } } catch { cutter = null }
  for (let d = 0; d < PLAYED; d++) restock(d)
}
function startWorkers(count, seed, cell, left) {
  if (RECORD || typeof Worker === 'undefined' || typeof Blob === 'undefined') return { sheet: null, crystals: null, finish: () => null }
  let doneSheet, doneCrystals, leftCount = count
  const sheet = new Promise(r => { doneSheet = r }), crystals = new Promise(r => { doneCrystals = r })
  const pool = []; let url = null, next = 0, closed = false
  const per = Math.ceil(count / PLAYED), feed = w => { if (!closed && next < count) w.postMessage([HARD[((next++ / per) | 0) % PLAYED], cuts++]) }
  try {
    url = workerBlob()
    const n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 1))
    for (let i = 0; i < n; i++) {
      const w = new Worker(url); pool.push(w)
      w.onmessage = ({ data: [design, res] }) => {
        if (design < 0) { doneSheet(res); doneSheet = () => {} }
        else if (!closed) { shelf[design].push(res); if (--leftCount <= 0) { doneCrystals(); doneCrystals = () => {} } }
        feed(w)
      }
      w.onerror = () => { doneSheet(null); doneSheet = () => {}; doneCrystals(); doneCrystals = () => {}; w.terminate(); const k = pool.indexOf(w); if (k >= 0) pool.splice(k, 1) }
      if (i === 0) w.postMessage([-1, seed, cell, left]); else feed(w)
    }
  } catch { doneSheet(null); doneSheet = () => {}; doneCrystals(); doneCrystals = () => {} }
  const finish = () => { closed = true; if (url) URL.revokeObjectURL(url); const keep = pool.shift() ?? null; for (const w of pool) w.terminate(); for (let d = 0; d < PLAYED; d++) if (shelf[d].length > STOCK) shelf[d].length = STOCK; return keep }
  return { sheet, crystals, finish }
}
function newCrystal(kind, extra, mesh) {
  if (!mesh) { const ready = shelf.map((s, d) => (s.length ? d : -1)).filter(d => d >= 0), design = ready.length ? ready[(decor() * ready.length) | 0] : (decor() * PLAYED) | 0; const cut = shelf[design].pop() ?? (cutter && latest[design]) ?? cutCrystal(design, makeRandom(cuts++ * 7919)); latest[design] = cut; mesh = view.load(cut); restock(design) }
  // x, y: offset from its cell. rest: how it lies. roll: how far a swap has turned it. trip: a swap under way.
  return { kind, mesh, id: between(0, 50), size: between(0.97, 1.04), x: 0, y: 0, z: 0, speed: 0, wait: 0, slide: 0, landed: time, glow: 0, dying: false, rest: [between(-0.16, 0.16), between(-0.16, 0.16), between(-0.4, 0.4)], way: between(0, TAU), roll: 0, top: 0, trip: null,
    // the fall: how far it has turned from how it will lie, how fast it turns, how fast it drifts sideways, and its hop on landing
    turn: null, spin: [0, 0, 0], drift: 0, hop: 0, hopping: 0, shiver: 0, ...extra }
}

const move = (o, to, span, delay = 0) => motions.push({ o, to, from: null, at: time + delay, span, done: false })
const dropMotions = o => { let w = 0; for (let i = 0; i < motions.length; i++) if (motions[i].o !== o) motions[w++] = motions[i]; motions.length = w }
const still = l => l.y === 0 && !l.dying && !l.armed && time >= l.slide && time >= l.landed + 0.04
const free = i => still(looks[i])
// how much old ice lies around a cell
const deepAt = i => { const b = beside[i]; let s = 0; for (let k = 0; k < b.length; k++) s += ices[b[k]].ice; return s / b.length }

// Pooled monomorphic dust particles
const dustPool = [], C_ICE = [0.9, 0.97, 1], C_MIST = [0.86, 0.94, 1], C_PUFF = [0.8, 0.92, 1], C_PUFF2 = [0.7, 0.85, 1], C_DRIFT = [0.72, 0.86, 1], STAIN_TINTS = TINTS.map(t => [t[0] * 0.05, t[1] * 0.05, t[2] * 0.05])
const allocDust = () => dustPool.length ? dustPool.pop() : { x: 0.5, y: 0.5, vx: 0.5, vy: 0.5, fall: 0.5, size: 0.5, r: 0.5, g: 0.5, b: 0.5, age: 0.5, life: 0.5, soft: 0, home: 0, blown: 0, whirl: 0.5, around: 0.5, far: 0.5, cx: 0.5, cy: 0.5, tx: 0.5, ty: 0.5 }
function addDust(x, y, vx, vy, fall, size, ink, age, life, soft = 0, blown = 0) {
  const d = allocDust()
  d.x = x; d.y = y; d.vx = vx; d.vy = vy; d.fall = fall; d.size = size; d.r = ink[0]; d.g = ink[1]; d.b = ink[2]; d.age = age; d.life = life
  d.soft = soft; d.home = 0; d.blown = blown; d.whirl = 0; d.around = 0; d.far = 0; d.cx = 0; d.cy = 0; d.tx = 0; d.ty = 0
  dust.push(d)
}
function addHomeDust(x, y, vx, vy, tx, ty, size, ink, age, life) {
  const d = allocDust()
  d.x = x; d.y = y; d.vx = vx; d.vy = vy; d.fall = 0; d.size = size; d.r = ink[0]; d.g = ink[1]; d.b = ink[2]; d.age = age; d.life = life
  d.soft = 0; d.home = 1; d.blown = 0; d.whirl = 0; d.around = 0; d.far = 0; d.cx = 0; d.cy = 0; d.tx = tx; d.ty = ty
  dust.push(d)
}
function addWhirlDust(cx, cy, around, far, whirl, size, ink, life) {
  const d = allocDust()
  d.x = cx; d.y = cy; d.vx = 0; d.vy = 0; d.fall = 0; d.size = size; d.r = ink[0]; d.g = ink[1]; d.b = ink[2]; d.age = 0; d.life = life
  d.soft = 0; d.home = 0; d.blown = 0; d.whirl = whirl; d.around = around; d.far = far; d.cx = cx; d.cy = cy; d.tx = 0; d.ty = 0
  dust.push(d)
}

// ---- the sheet. For each cell: how much ice, how far cracks have run, and where they began.
const ices = Array.from({ length: CELLS }, () => ({ ice: 0, crack: 0, ox: 0, oy: 0, mend: 0 }))
function crack(i, much, ox = 0, oy = 0, span = 0.07, mend = 0.5) { const s = ices[i]; if (much < s.crack) return; s.ox = ox; s.oy = oy; s.mend = time + span + mend; dropMotions(s); move(s, { crack: much }, span) }
// Breaks a cell open. push: the direction the crystal is driven in.
function breakOut(i, force, push, share) {
  const s = ices[i], ice = s.ice; s.ice = 0; s.crack = 0; dropMotions(s)
  if (ice < 0.05) return
  rubble.burst(i, ice, force * (0.55 + 0.45 * ice), push, X(i), Y(i) - upper, push ? 1 : share < 1 ? 0.5 : 0.85)
  rubble.chip(-1, 5 * ice * (share < 1 ? 0.6 : 1), 30, 11, X(i), Y(i) - upper, 14, push ? push[0] * 260 : 0, (push ? push[1] * 260 : 0) - 60, 260 * force, 480 * force)
  jolt = Math.min(1.25, jolt + (0.16 + 0.5 * ice) * force * (share ?? 1)); say('break', { x: colOf(i), ice, share, deep: deepAt(i) })
  // the blow runs on into the ice around it, and what is frozen there shudders
  for (const j of beside[i]) if (looks[j] && !looks[j].turn) { looks[j].shiver = Math.min(3.2, looks[j].shiver + 2.4 * ice * force) }
  for (const j of beside[i]) if (ices[j].ice > 0.25) crack(j, 0.42 * ice * force, (X(i) - X(j)) * 0.6, (Y(i) - Y(j)) * 0.6, 0.09, 0.7)
  powder(X(i), Y(i), 16 * ice + 4, 330 * force, ice)
}
function powder(x, y, n, fast, size) { for (let k = 0; k < n; k++) { const a = decor() * TAU, v = fast * decor() ** 0.7; addDust(x + between(-34, 34), y + between(-34, 34), Math.cos(a) * v, Math.sin(a) * v - 60, 700, between(2.5, 6 + 5 * size), C_ICE, 0, between(0.35, 0.95)) }
  // a breath of ice dust hangs where it broke
  for (let k = 0; k < n / 3; k++) addDust(x + between(-30, 30), y + between(-30, 30), between(-110, 110), between(-120, 40), 0, between(60, 130) * (0.5 + 0.5 * size), C_MIST, 0, between(0.4, 0.9), 1) }

function deal() {
  const kept = looks.map(l => l.special)
  looks.forEach((l, i) => { const far = Math.hypot(colOf(i) - 3, rowOf(i) - 3) * 0.03; crack(i, 1, 0, 0, far + 0.04); later(far + 0.05, () => { breakOut(i, 1, null, 0.45); shatter(l, i) }); l.dying = true })
  say('split', { x: 3, ice: 1 })
  board = newBoard(random); touch = null; wish = null; const start = time + 0.3; later(0.24, () => view.bury(drawRelics(decor)))
  later(0.25, () => { looks = board.map((k, i) => (kept[i] ? newSpecial : newCrystal)(k, ...(kept[i] ? [kept[i]] : []), { y: -(upper * 0.75 + CELL * (N - 0.4 * (N - rowOf(i)))), wait: start + 0.028 * (N - 1 - rowOf(i)) + 0.025 * Math.abs(colOf(i) - 3) + between(0, 0.03) })); looks.forEach(tumble) })
}
// The ice holds. It creaks, cracks a little, and heals.
function refuse(i, j) {
  const ux = Math.sign(X(j) - X(i)), uy = Math.sign(Y(j) - Y(i))
  for (const [a, s] of [[i, 1], [j, -1]]) { const l = looks[a]; l.slide = time + 0.3; crack(a, 0.62, -ux * s * 20, -uy * s * 20, 0.06, 0.15); [5, -4, 2.5, 0].forEach((d, k) => move(l, { x: ux * d * s, lift: uy * d * s }, 0.05, k * 0.055)) }
  say('strain', { x: colOf(i), ice: Math.max(ices[i].ice, ices[j].ice) })
}
const PRY = 0.045, TRIP = 0.2
// lies still, or has all but arrived and isn't part of a match
const ready = i => { const l = looks[i], t = l.trip; return free(i) || !!(t && !l.dying && time > t.out + TRIP * 0.7 && !findMatches(board).has(i)) }
function trySwap(i, j) {
  const free_ = stillness(), odd = looks[i].special || looks[j]?.special
  if (blocked() && (!free_ || free_.t < 0.3 || free_.left < 0.15)) return false
  if (!ready(i) || !ready(j) || !beside[i].includes(j)) return false
  trade(board, i, j)
  const made = findMatches(board.map((k, n) => (free(n) || n === i || n === j ? k : -1)))
  if (!made.has(i) && !made.has(j) && !odd && !free_) { trade(board, i, j); if (free(i) && free(j)) refuse(i, j); return false }
  const from = [i, j].map(n => [looks[n].x, looks[n].y_ ?? 0])
  for (const n of [i, j]) if (looks[n].trip) { const l = looks[n]; l.trip = null; l.y_ = l.z = l.roll = 0; impact(n, 0.5) }
  const ux = Math.sign(X(j) - X(i)), uy = Math.sign(Y(j) - Y(i)), ice = Math.max(ices[i].ice, ices[j].ice), pry = ice > 0.05 ? PRY : 0
  ;[looks[i], looks[j]] = [looks[j], looks[i]]
  // `at` is where it is going. They lean against the ice, burst out of it, pass over each other, and slam down.
  for (const [at, was, s] of [[j, i, 1], [i, j, -1]]) {
    const l = looks[at]; dropMotions(l); l.lift = 0; l.x = 0
    l.trip = { at: time, out: time + pry, dx: X(was) - X(at) + from[+(s < 0)][0], dy: Y(was) - Y(at) + from[+(s < 0)][1], high: s > 0 ? 125 : 62, way: Math.atan2(ux * s, -uy * s), turn: s > 0 ? TAU : 0 }; l.slide = time + pry + TRIP + 0.02
    crack(was, 1, -ux * s * 26, -uy * s * 26, 0.06)
    later(pry, () => { breakOut(was, 1, [ux * s, uy * s]); hold = Math.max(hold, 0.03 * ice) })
  }
  // a special goes off when it lands, the way it was swiped
  for (const [at, s] of [[j, 1], [i, -1]]) { const l = looks[at]; l.moved = time; if (l.special) l.armed = [ux * s, uy * s] }
  if (free_) { free_.kick = 1; free_.moves++ }
  busy = time; if (pry) say('split', { x: colOf(i), ice }); buzz(12)
  return true
}
const buzz = n => { if (!RECORD) navigator.vibrate?.(n) }
function impact(i, force) {
  const l = looks[i]; l.landed = time; ices[i].ice = 0; ices[i].crack = 0
  l.hopping = -230 * force
  for (const j of beside[i]) if (ices[j].ice > 0.2) crack(j, 0.3 * force * ices[j].ice + 0.08, (X(i) - X(j)) * 0.62, (Y(i) - Y(j)) * 0.62, 0.06, 0.5)
  powder(X(i), Y(i) + 12, 9 * force, 260 * force, 0.3); if (force > 0.3) rubble.chip(-1, 3 * force, 17, 9, X(i), Y(i) - upper + CELL * 0.38, 14, 0, -120, 260 * force, 330 * force, 260 * force)
  jolt = Math.min(1.25, jolt + 0.13 * force); say('land', { x: colOf(i), force, deep: deepAt(i) })
}

// ---- breaking and falling
function shatter(l, i) {
  const x = X(i) + l.x, y = Y(i) + l.y; l.gone = true; rubble.scatter(l, SIZE * l.size, x, y - upper, l.z, turnOf(l))
  const c = tint(l.kind)
  for (let n = 0; n < 12; n++) { const a = decor() * TAU, v = between(20, 260); addDust(x + between(-24, 24), y + between(-24, 24), Math.cos(a) * v, Math.sin(a) * v, 500, between(3, 8), c, 0, between(0.4, 1)) }
}
// ---- what the shelf remembers: [x, z, size, 2 (a round dot)] and how much it adds to ice taken in, powder, cracks
const scar = (b, size, bump, powder, crack) => scars.push(b.x, b.z, size, 2, bump, powder, crack, 0)
// where a point of the board's space is on the screen
const seenOut = [0, 0, 0]
const seen = b => { const w = 1 / (1 - Math.min(b.z, 640) / EYE), my = upper + (CELL * N) / 2; seenOut[0] = WIDTH / 2 + (b.x - WIDTH / 2) * w; seenOut[1] = my + (b.y + upper - my) * w; seenOut[2] = w; return seenOut }
// Everything that hits something in this moment. The hardest blows are heard one by one, the rest as one clatter; together they shake the shelf.
// What just sounded drowns out whatever is much quieter.
let hits = [], thump = 0, clatter = 0, din = 0
const hitPool = []
const pushHit = (x, size, force, kind, snow, broke) => { const h = hitPool.length ? hitPool.pop() : { x: 0.5, size: 0.5, force: 0.5, kind: -1, snow: 0.5, broke: false, loud: 0.5 }; h.x = x; h.size = size; h.force = force; h.kind = kind; h.snow = snow; h.broke = broke; h.loud = 0; hits.push(h) }
const heard = b => (b.x - LEFT) / CELL - 0.5
const RUBBLE = {
  knock(b, force, low) {
    if (low && force > 0.2 && b.size > 6) { scar(b, b.size * (3 + 3 * force), 0, 0, 0.25 * force); puff(b, force * 0.5) }
    pushHit(heard(b), b.size, force, b.kind, low ? smooth(80, 25, b.z) : 0, false)
  },
  smash(b, force) {
    const big = Math.min(1, b.size / 18); if (big > 0.4) scar(b, b.size * (5 + 6 * force), 0, 0.05 * force, 1.3 * force * big); puff(b, force * (0.4 + 0.8 * big), b.kind); jolt = Math.min(1.1, jolt + 0.09 * force * big)
    pushHit(heard(b), b.size, force, b.kind, 0, true)
  },
  soak(b) { scar(b, b.size * 3.2, 0.3, 0, 0); if (b.kind >= 0) { const c = STAIN_TINTS[b.kind]; stains.push(b.x, b.z, b.size * 7, 2, c[0], c[1], c[2], 0) } },
  gone(batch) { if (batch.crystal) view.free(batch.crystal.mesh) },
}
function listen(dt) {
  if (thump > 0) thump -= dt; if (clatter > 0) clatter -= dt; din *= Math.exp(-6 * dt)
  const n = hits.length; if (!n) return
  let rest = 0, at = 0, weight = 0, fine = 0
  for (let i = 0; i < n; i++) { const h = hits[i]; h.loud = h.force * Math.min(1.6, h.size / 16) ** 1.2 * (h.broke ? 1.6 : 1); weight += h.force * h.size * h.size * (h.broke ? 1 : 0.4) }
  if (n > 1) hits.sort((a, b) => b.loud - a.loud)
  const firstX = hits[0].x
  for (let k = 0; k < n; k++) {
    const h = hits[k]
    if (k < 3 && h.loud > 0.03 && h.loud > din * 0.5) { din = Math.max(din, h.loud); say(h.broke ? 'smash' : 'chip', h, decor() * dt) }
    else { rest += h.loud * h.loud + 0.0004; at += h.x; fine++; if (hitPool.length < 256) hitPool.push(h) }
  }
  if (fine && clatter <= 0) { clatter = 0.045; say('spill', { x: at / fine, force: Math.min(1, Math.sqrt(rest)) }) }
  if (weight > 260 && thump <= 0) { thump = 0.16; say('slab', { x: firstX, force: clamp(weight / 4000) }) }
  hits.length = 0
}
// powder and glints thrown up where something hits the shelf
function puff(b, force, kind = -1) {
  const s = seen(b), x = s[0], y = s[1], w = s[2], color = kind < 0 ? C_PUFF : tint(kind, 0.45), lim = 2 + 11 * force
  for (let k = 0; k < lim && dust.length < 1500; k++) { const a = -Math.PI * decor(), v = between(90, 900) * force * w; addDust(x + between(-8, 8), y + b.thick * 0.4, Math.cos(a) * v, Math.sin(a) * v * 0.8, 1700, between(1.6, 5) * w, decor() < 0.5 ? color : C_ICE, 0, between(0.2, 0.6)) }
  if (decor() < force * 0.3) addDust(x, y, between(-90, 90), between(-70, -10), 0, between(50, 120) * w * (0.5 + 0.5 * force), C_PUFF2, 0, between(0.35, 0.8), 1)
}
const openBoard = Array(CELLS)
const fillOpen = () => { for (let i = 0; i < CELLS; i++) openBoard[i] = free(i) ? board[i] : -1; return openBoard }
function hasMatch(k) {
  for (let i = 0; i < CELLS; i++) {
    const c = k[i]; if (c < 0) continue
    if (colOf(i) < N - 2 && k[i + 1] === c && k[i + 2] === c) return true
    if (rowOf(i) < N - 2 && k[i + N] === c && k[i + 2 * N] === c) return true
  }
  return false
}
function hasMatchAt(k, i) {
  const c = k[i]; if (c < 0) return false
  const col = colOf(i), row = rowOf(i)
  let n = 1
  if (col > 0 && k[i - 1] === c) { n++; if (col > 1 && k[i - 2] === c) return true }
  if (col < N - 1 && k[i + 1] === c) { n++; if (n >= 3 || (col < N - 2 && k[i + 2] === c)) return true }
  n = 1
  if (row > 0 && k[i - N] === c) { n++; if (row > 1 && k[i - 2 * N] === c) return true }
  if (row < N - 1 && k[i + N] === c) { n++; if (n >= 3 || (row < N - 2 && k[i + 2 * N] === c)) return true }
  return false
}
function hasAnyMove(k) {
  for (let i = 0; i < CELLS; i++) {
    const a = k[i]; if (a < 0) continue
    const nb = beside[i]
    for (let m = 0; m < nb.length; m++) {
      const j = nb[m]; if (j < i) continue
      const c = k[j]; if (c < 0 || a === c) continue
      k[i] = c; k[j] = a
      const ok = hasMatchAt(k, i) || hasMatchAt(k, j)
      k[i] = a; k[j] = c
      if (ok) return true
    }
  }
  return false
}
function wave() {
  if (blocked()) return
  const open = fillOpen(); if (!hasMatch(open)) return
  const gone = findMatches(open)
  if (!gone.size) return
  const groups = groupsOf(open, gone); chain += released ? groups.length : 1; busy = time; music.lift(chain)
  const n = chain, cells = [...gone], ringing = Math.max(0.06, 0.11 - 0.008 * n), dying = cells.map(i => looks[i]), cx = cells.reduce((s, i) => s + X(i), 0) / cells.length, cy = cells.reduce((s, i) => s + Y(i), 0) / cells.length, ice = Math.max(...cells.map(i => ices[i].ice))
  // some matches freeze together into a special crystal, where the player's finger was
  const own = dying.some(l => l.moved > time - 0.7), making = new Map(), joins = new Map()
  for (const g of groups) { const name = making.size < 3 && recipe(g, g === groups[0], groups.length, n, own, released), at = name && [...g.cells].filter(i => !looks[i].special).sort((a, b) => (looks[b].moved ?? -9) - (looks[a].moved ?? -9) || Math.hypot(X(a) - cx, Y(a) - cy) - Math.hypot(X(b) - cx, Y(b) - cy))[0]; if (at != null && name) { making.set(looks[at], name); for (const i of g.cells) joins.set(looks[i], looks[at]) } }
  released = false
  score += cells.length * 50 * n; best = Math.max(best, n)
  if (n > 1) banner = { n, at: time }
  // cracks race out from the middle of the match
  for (const i of cells) { looks[i].dying = true; move(looks[i], { glow: 0.28 }, ringing); later(Math.hypot(X(i) - cx, Y(i) - cy) * 0.0004, () => crack(i, 1, (cx - X(i)) * 0.4, (cy - Y(i)) * 0.4, ringing * 0.6)) }
  if (ice > 0.08) say('split', { x: colOf(cells[0]), ice })
  say('shatter', { chain: n, cells: cells.map(colOf), deep: cells.reduce((s, i) => s + deepAt(i), 0) / cells.length * 0.5 }, ringing)
  later(ringing, () => {
    const now = new Set(dying.map(l => looks.indexOf(l)).filter(i => i >= 0)), at = [...now]; if (!at.length) return
    rings.push({ x: cx, y: cy, radius: 20, light: Math.min(1, 0.4 + n * 0.1) }); if (n > 2) shine = Math.min(0.8, shine + 0.05 * n)
    hold = Math.max(hold, 0.045 * ice); buzz([18, 20, 30]); jolt = Math.min(1.25, jolt + 0.12)
    const made = new Map()
    for (const i of at) if (making.has(looks[i])) { const l = looks[i]; breakOut(i, 1, null, 0.5); made.set(l, born(l, i, making.get(l))); now.delete(i) }
    for (const i of [...now]) {
      const l = looks[i]; breakOut(i, 1.15, null, 1.5 / Math.sqrt(at.length))
      if (l.special) { l.dying = false; fire(l, i, null); if (l.held) now.delete(i) } else if (made.has(joins.get(l))) fuse(l, i, made.get(joins.get(l))); else shatter(l, i)
      // vapor rises to feed the great crystal
      const vc = tint(l.kind, 0.45)
      for (let k = 0; k < 5; k++) { const arm = ((decor() * 6) | 0) * TAU / 6, txy = onFlake(Math.cos(arm) * flake.reach, Math.sin(arm) * flake.reach); addHomeDust(X(i) + between(-20, 20), Y(i) + between(-20, 20), between(-90, 90), between(-140, 20), clamp(txy[0], -10, WIDTH + 10), clamp(txy[1], -10, upper - 60), between(5, 12), vc, -between(0, 0.2), between(1, 1.5)) }
    }
    drop(now)
  })
  later(ringing + 1, () => { flake.feed(n); say('flake', { chain: Math.min(n, 6) }) })
}
function drop(gone) {
  const { from, drop } = collapse(board, gone, random), old = looks, tops = Array(N).fill(0), height_ = i => rowOf(i) * CELL + looks[i].y
  // a crystal only falls once the ice around it has let go, from the bottom up
  const floor = Array(N).fill(-1); for (const i of gone) floor[colOf(i)] = Math.max(floor[colOf(i)], rowOf(i))
  const letGo = i => { const s = ices[i], far = Math.max(0, floor[colOf(i)] - rowOf(i)) * 0.018 + 0.015; if (s.ice > 0.05) { crack(i, 1, 0, 40, far); later(far, () => breakOut(i, 0.72, null, 0.5)) } return far }
  looks = from.map((f, i) => (f < 0 ? null : old[f]))
  for (let i = CELLS - 1; i >= 0; i--) {
    const c = colOf(i)
    if (from[i] >= 0) { const l = looks[i]; if (drop[i]) { if (l.y === 0) { l.wait = time + letGo(from[i]); l.speed = 0 } l.y -= drop[i] * CELL; tumble(l) } tops[c] = Math.min(tops[c], height_(i)) }
    else { tops[c] -= CELL * between(1.02, 1.3); looks[i] = newCrystal(board[i], { y: tops[c] - rowOf(i) * CELL, speed: between(350, 520), wait: time + 0.02 }); tumble(looks[i]) }
  }
}
// Lets go: from here on it turns and drifts freely in its shaft
function tumble(l) { l.top = Math.min(-1, l.y); if (l.turn) return; const hard = clamp(-l.y / 300, 0.3, 1); l.turn = [0, 0, 0, 1]; l.spin = [between(-14, 14) * hard, between(-14, 14) * hard, between(-4, 4)]; l.drift = between(-70, 70) }
const SHAFT = 9
// A free body in its shaft; close to its bed, or on it, the bed turns it flat, and it rocks until it lies still
function rock(l, dt) {
  const h = dt / 2, q = l.turn, w = l.spin, k = h / 2
  for (let n = 0; n < 2; n++) {
    const s = q[3] < 0 ? -2 : 2, near = l.y < 0 ? smooth(-120, 0, l.y) * 0.35 : 1, stiff = 1200 * near, drag = Math.exp(-(l.y < 0 ? 5 * near : 27) * h)
    w[0] = (w[0] - s * q[0] * stiff * h) * drag; w[1] = (w[1] - s * q[1] * stiff * h) * drag; w[2] = (w[2] - s * q[2] * stiff * h) * drag
    const x = q[0], y = q[1], z = q[2], r = q[3]
    const nx = x + k * (w[0] * r + w[1] * z - w[2] * y), ny = y + k * (w[1] * r + w[2] * x - w[0] * z), nz = z + k * (w[2] * r + w[0] * y - w[1] * x), nr = r - k * (w[0] * x + w[1] * y + w[2] * z)
    const len = Math.hypot(nx, ny, nz, nr) || 1; q[0] = nx / len; q[1] = ny / len; q[2] = nz / len; q[3] = nr / len
    if (l.y < 0) { l.x += l.drift * h; if (Math.abs(l.x) > SHAFT) { l.x = SHAFT * Math.sign(l.x); l.drift *= -0.55; w[2] += between(-5, 5); w[1] += Math.sign(l.x) * between(1, 6); if (l.speed > 500 && l.y > -CELL * N) say('chip', { x: (l.x > 0 ? 0.4 : -0.4) + 3, size: 16, force: 0.18, kind: l.kind, snow: 0 }) } }
    else { l.drift = (l.drift - 520 * l.x * h) * Math.exp(-22 * h); l.x += l.drift * h }
  }
  if (l.y === 0 && Math.abs(q[3]) > 0.99999 && Math.hypot(w[0], w[1], w[2]) < 0.08 && Math.abs(l.x) < 0.1) { l.turn = null; l.x = 0 }
}
function settle(dt) {
  const shivDrag = Math.exp(-7.5 * dt)
  for (let i = CELLS - 1; i >= 0; i--) {
    const l = looks[i], s = ices[i]
    if (l.y < 0 && time >= l.wait) {
      l.speed = Math.min(FASTEST, l.speed + GRAVITY * dt); l.y += l.speed * dt
      const j = i + N
      if (j < CELLS && looks[j].y < 0 && l.y + CELL * 0.92 > looks[j].y + CELL) { l.y = looks[j].y + CELL * 0.08; l.speed = Math.min(l.speed, looks[j].speed) }
      if (l.y >= 0) { const force = clamp(l.speed / FASTEST); l.y = l.z = l.speed = 0; impact(i, force); l.spin[0] += between(-13, 13) * force; l.spin[1] += between(-13, 13) * force }
      else { l.z = 48 * smooth(0, 70, -l.y) * smooth(0, 50, l.y - l.top) }
    }
    if (l.turn && (l.y === 0 || time >= l.wait)) rock(l, dt)
    if (l.hopping || l.hop) { l.hopping += GRAVITY * dt; l.hop += l.hopping * dt; if (l.hop >= 0) { l.hop = 0; l.hopping = l.hopping > 90 ? -0.32 * l.hopping : 0 } }
    l.shiver = l.shiver < 0.12 ? 0 : l.shiver * shivDrag
    const t = l.trip
    if (t) {
      const u = (time - t.out) / TRIP
      if (u < 0) { const strain = clamp((time - t.at) / Math.max(0.01, t.out - t.at)); l.x = t.dx * (1 - 0.05 * strain); l.y_ = t.dy * (1 - 0.05 * strain) }
      else if (u < 1) { const e = 1 - ease(u * 0.96 + 0.04 * u * u); l.x = t.dx * 0.95 * e; l.y_ = t.dy * 0.95 * e; l.z = t.high * Math.sin(Math.PI * u ** 0.85); l.way = t.way; l.roll = t.turn ? t.turn * ease(u) : -0.95 * Math.sin(Math.PI * u) }
      else { l.x = l.y_ = l.z = l.roll = 0; l.trip = null; impact(i, 0.8) }
    }
    // Once it lies still, the ice comes for it
    if (still(l) && !l.trip) s.ice = Math.min(1, s.ice + ((1.04 - s.ice) * dt) / FREEZING)
    if (time > s.mend) s.crack = Math.max(0, s.crack - dt * 0.55)
  }
}

// In-place 3x3 matrix ops for GPU-only draw data
function setTurn(o, x, y, z) {
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z)
  o[0] = c * e; o[1] = a * f + b * d * e; o[2] = b * f - a * d * e; o[3] = -c * f; o[4] = a * e - b * d * f; o[5] = b * e + a * d * f; o[6] = d; o[7] = -b * c; o[8] = a * c
  return o
}
function setQuatMat(o, q) {
  const x = q[0], y = q[1], z = q[2], w = q[3]
  o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y + z * w); o[2] = 2 * (x * z - y * w)
  o[3] = 2 * (x * y - z * w); o[4] = 1 - 2 * (x * x + z * z); o[5] = 2 * (y * z + x * w)
  o[6] = 2 * (x * z + y * w); o[7] = 2 * (y * z - x * w); o[8] = 1 - 2 * (x * x + y * y)
  return o
}
function mulMat(o, a, b) {
  const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7], a8 = a[8]
  const b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3], b4 = b[4], b5 = b[5], b6 = b[6], b7 = b[7], b8 = b[8]
  o[0] = a0 * b0 + a3 * b1 + a6 * b2; o[1] = a1 * b0 + a4 * b1 + a7 * b2; o[2] = a2 * b0 + a5 * b1 + a8 * b2
  o[3] = a0 * b3 + a3 * b4 + a6 * b5; o[4] = a1 * b3 + a4 * b4 + a7 * b5; o[5] = a2 * b3 + a5 * b4 + a8 * b5
  o[6] = a0 * b6 + a3 * b7 + a6 * b8; o[7] = a1 * b6 + a4 * b7 + a7 * b8; o[8] = a2 * b6 + a5 * b7 + a8 * b8
  return o
}
function rollMat(o, m, way, angle) {
  const x = Math.cos(way), y = Math.sin(way), c = Math.cos(angle), s = Math.sin(angle), k = 1 - c
  const r0 = c + x * x * k, r1 = x * y * k, r2 = -y * s, r3 = r1, r4 = c + y * y * k, r5 = x * s, r6 = y * s, r7 = -x * s, r8 = c
  const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7], m8 = m[8]
  o[0] = r0 * m0 + r3 * m1 + r6 * m2; o[1] = r1 * m0 + r4 * m1 + r7 * m2; o[2] = r2 * m0 + r5 * m1 + r8 * m2
  o[3] = r0 * m3 + r3 * m4 + r6 * m5; o[4] = r1 * m3 + r4 * m4 + r7 * m5; o[5] = r2 * m3 + r5 * m4 + r8 * m5
  o[6] = r0 * m6 + r3 * m7 + r6 * m8; o[7] = r1 * m6 + r4 * m7 + r7 * m8; o[8] = r2 * m6 + r5 * m7 + r8 * m8
  return o
}

// ---- the great crystal's place in the scene, and smaller ones drifting far behind it
const flakePos = { x: 0, y: 0, scale: 0, turn: new Float32Array(9) }, flakePt = [0, 0]
const flakeAt = () => {
  flakePos.x = 222 + 6 * Math.sin(air * 0.06); flakePos.y = upper * 0.43 + 5 * Math.sin(air * 0.08)
  flakePos.scale = mix(3, 2.25, smooth(60, FULL, flake.reach)) * (1 + 0.25 * ease(farewell)) * (0.02 + 0.98 * ease((flake.clock - flake.born) / 4))
  setTurn(flakePos.turn, 0.42 + 0.3 * Math.sin(air * 0.09), -0.3 + 0.4 * Math.sin(air * 0.07 + 1), 0.25 + air * 0.009)
  return flakePos
}
function onFlake(x, y) { const f = flakeAt(), m = f.turn, p0 = (m[0] * x + m[3] * y) * f.scale, p1 = (m[1] * x + m[4] * y) * f.scale, p2 = (m[2] * x + m[5] * y) * f.scale, w = 1 / (1 - p2 * 0.0009); flakePt[0] = f.x + p0 * w; flakePt[1] = f.y + p1 * w; return flakePt }
let drifters = []
// ---- the weather. A gust takes everything loose with it. The light goes from a cool morning to a golden evening as the great crystal grows.
let gust = { at: 5, force: 0, way: 1 }, wind = 0, blowing = 0
const spinPt = { x: 0, y: 0, z: 0 }
function weather(dt) {
  if (time > gust.at + 4) { gust = { at: time + between(5, 11), force: between(0.5, 1), way: decor() < 0.7 ? 1 : -1 }; gust.told = false }
  const u = time - gust.at; if (u > 0 && !gust.told) { gust.told = true; say('gust', gust) }
  blowing = u > 0 ? gust.way * gust.force * smooth(0, 1.1, u) * smooth(3.9, 1.6, u) : 0; wind += (0.12 + blowing * 1.6) * dt
  // spindrift runs along the shelf
  if (Math.abs(blowing) > 0.2 && decor() < 0.5) { spinPt.z = between(0, 250); spinPt.x = between(-60, WIDTH + 60); spinPt.y = rubble.floor; const s = seen(spinPt), x = s[0], y = s[1], w = s[2]; addDust(x, y - between(0, 12) * w, blowing * between(260, 460) * w, between(-14, 4), 0, between(26, 60) * w, C_DRIFT, 0, between(0.7, 1.3), 1, 1) }
}
const STILL = [[0.45, 0.6, 0.95], [0.72, 0.84, 1.05]], MORNING = [[0.5, 0.47, 0.43], [0.94, 1, 1.08]], NOON = [[0.68, 0.6, 0.48], [1, 1, 1]], EVENING = [[0.86, 0.5, 0.3], [1, 0.9, 1.1]]
const sunOut = [0, 0, 0], ambOut = [0, 0, 0], lightOut = [sunOut, ambOut]
const light = () => {
  const u = dawn * 2, a = u < 1 ? MORNING : NOON, b = u < 1 ? NOON : EVENING, t = u % 1 || +(u >= 2)
  for (let k = 0; k < 3; k++) { sunOut[k] = mix(a[0][k], b[0][k], t) * mix(1, STILL[0][k], calm); ambOut[k] = mix(a[1][k], b[1][k], t) * mix(1, STILL[1][k], calm) }
  return lightOut
}
function launch(d, y) { d.flake.start(between(62, 120)); Object.assign(d, { x: between(0.06, 0.94) * WIDTH, y, size: between(0.3, 0.62), fall: between(6, 11), way: between(0, TAU), rate: between(0.1, 0.2), phase: between(0, TAU) }); d._m ??= new Float32Array(9); d._g ??= { grove: d.flake.grove, x: 0, y: 0, scale: 0, turn: d._m, clock: 0, reach: 0, sink: [0, 0], alpha: 0.6, soft: 0.8 } }
const driftTurnInto = (d, o) => rollMat(o, setTurn(o, 0.4 * Math.sin(air * 0.13 + d.phase), 0, air * 0.05 + d.phase), d.way, air * d.rate + d.phase)

// ---- time
const dueTasks = []
function advance(dt) {
  clock += dt; jolt *= Math.exp(-11 * dt)
  // a heavy break stops the world for a moment
  if (hold > 0) { hold -= dt; dt *= 0.1 }
  time += dt
  if (tasks.length) {
    dueTasks.length = 0; let tw = 0
    for (let i = 0; i < tasks.length; i++) { const k = tasks[i]; if (k.at <= time) dueTasks.push(k); else tasks[tw++] = k }
    tasks.length = tw
    for (let i = 0; i < dueTasks.length; i++) dueTasks[i].run()
    dueTasks.length = 0
  }
  if (motions.length) {
    let mw = 0
    for (let i = 0; i < motions.length; i++) {
      const m = motions[i]
      if (time >= m.at) {
        if (!m.from) { const f = {}; for (const k in m.to) f[k] = m.o[k] ?? 0; m.from = f }
        const u = ease((time - m.at) / m.span)
        for (const k in m.to) m.o[k] = mix(m.from[k], m.to[k], u)
        if (time >= m.at + m.span) continue
      }
      motions[mw++] = m
    }
    motions.length = mw
  }
  // while the world stands still it only moves when you do
  const world = stillness(); calm += ((world ? 1 : 0) - calm) * Math.min(1, dt * 7); const loose = world && world.level > 0.3 ? dt * Math.max(0.03, world.kick) : dt; air += loose
  settle(dt); runActs(dt); rubble.tick(dt); listen(dt); if (!world) { weather(dt); music.tick(clock, dt) } else music.skip(clock)
  if (wish) { const i = looks.indexOf(wish.l), j = i + wish.step; if (blocked()) wish.until = time + 1; if (time > wish.until || i < 0 || wish.l.dying) wish = null; else if (ready(i) && ready(j)) { wish = null; trySwap(i, j) } }
  if (dust.length) {
    const drag = Math.exp(-2.5 * loose), gustV = blowing * 420 * loose
    let dw = 0
    for (let i = 0; i < dust.length; i++) {
      const d = dust[i]
      d.age += loose
      if (d.age >= d.life) { if (dustPool.length < 2000) dustPool.push(d); continue }
      if (d.age >= 0) {
        if (d.whirl) { d.around += d.whirl * loose; d.x = d.cx + Math.cos(d.around) * d.far; d.y = d.cy + Math.sin(d.around) * d.far * 0.86 }
        else {
          if (d.home) { const u = d.age / d.life, left = Math.max(0.06, d.life - d.age); d.vx = mix(d.vx, (d.tx - d.x) / left, u * 0.12); d.vy = mix(d.vy, (d.ty - d.y) / left, u * 0.12) }
          else { if (!d.blown) d.vx = d.vx * drag + gustV; d.vy = d.vy * drag + d.fall * loose }
          d.x += d.vx * loose; d.y += d.vy * loose
        }
      }
      dust[dw++] = d
    }
    dust.length = dw
  }
  if (rings.length) {
    const rdrag = Math.exp(-2.1 * dt); let rw = 0
    for (let i = 0; i < rings.length; i++) { const r = rings[i]; r.radius += 620 * dt; r.light *= rdrag; if (r.light > 0.02) rings[rw++] = r }
    rings.length = rw
  }
  shine *= Math.exp(-2.4 * dt); dawn += (smooth(90, FULL, flake.reach) - dawn) * Math.min(1, dt * 0.5); shown += (score - shown) * Math.min(1, dt * 9)
  flake.tick(loose)
  for (let i = 0; i < drifters.length; i++) { const d = drifters[i]; d.y += d.fall * loose; d.x += (Math.sin(air * 0.3 + d.phase) * 6 + blowing * 46) * loose; d.phase += blowing * 0.25 * loose; if (d.y > upper + 60) launch(d, -110) }
  if (time > rumble) { say('lake'); rumble = time + between(5, 11) }
  if (time > ticking) { const i = (decor() * CELLS) | 0, s = ices[i].ice; if (s > 0.05 && s < 0.85) say('freeze', { x: colOf(i) }); ticking = time + between(0.1, 0.4) }
  // Complete: it flashes, floats away, and a new one starts from a seed
  if (flake.reach > FULL - 1.5) { if (!farewell) { shine = 1.2; say('flake', { chain: 12 }) } farewell += dt / 5; if (farewell >= 1) { farewell = 0; flake.start(); renew = true } }
  if (AUTO) autoplay()
  wave()
  for (let i = 0; i < CELLS; i++) if (!free(i)) { busy = time; break }
  if (chain && time > busy + 0.22) { chain = 0; bloomed = false }
  // with it goes the whole sheet
  if (time > busy + (renew ? 0.25 : 0.45) && (renew || (!hasAnyMove(board) && !looks.some(l => l.special)))) { renew = false; deal() }
}

// ---- a player for the video and for ?auto
let auto = { at: 1.6 }
const leaves = (kind, i, j) => { const k = [...kind]; trade(k, i, j); const g = groupsOf(k, findMatches(k)); return g.length && recipe(g[0], true, g.length, 1, true) ? 1 : 0 }
function autoplay() {
  if (auto.go) { if (time >= auto.go.at) { const [i, j] = auto.go.pair; auto.go = null; finger = { x: X(j), y: Y(j), a: 1, to: 0 }; auto.at = time + (trySwap(i, j) ? (stillness() ? 0.45 : between(1.2, 2)) : 0.8) } return }
  const world = stillness()
  if (world) { // it lines up as many as it can
    if (time < auto.at || world.t < 0.4 || world.left < 0.5) return
    const now = fillOpen(), done = findMatches(now); let most = done.size, go = null
    for (let i = 0; i < CELLS; i++) for (const j of beside[i]) { if (j < i || now[i] < 0 || now[j] < 0 || now[i] === now[j] || done.has(i) || done.has(j)) continue; trade(now, i, j); const n = findMatches(now).size + decor() * 0.5; if (n > most + 1) { most = n; go = [i, j] } trade(now, i, j) }
    auto.at = time + 0.1; if (go) { finger = { x: X(go[0]), y: Y(go[0]), a: 1, to: 1 }; auto.go = { pair: go, at: time + 0.2 } } return
  }
  if (time < auto.at || time < busy + 0.7) return
  const now = fillOpen(), moves = findMoves(now), odd = looks.flatMap((l, i) => (l.special && free(i) ? beside[i].filter(free).map(j => [i, j]) : [])); if (!moves.length && !odd.length) return
  if (odd.length && decor() < 0.6) moves.length = 0
  // likes long chains and thick ice
  const [, pair] = [...moves, ...odd].map(p => [(odd.includes(p) ? 3 : foresee(now, ...p) + 3 * leaves(now, ...p)) + ices[p[0]].ice + ices[p[1]].ice + decor() * 0.7, p]).sort((a, b) => b[0] - a[0])[0], go = odd.includes(pair) || decor() < 0.5 ? [...pair] : [pair[1], pair[0]]
  finger = { x: X(go[0]), y: Y(go[0]), a: 0, to: 1 }; press(go[0]); auto.go = { pair: go, at: time + 0.3 }
}

// ---- picture
function preview() {
  if (touch?.over == null) return null
  const kind = fillOpen(); trade(kind, touch.i, touch.over)
  const made = findMatches(kind); return made.has(touch.i) || made.has(touch.over) ? made : null
}
const turnOf = l => { const m = l.turn ? times(asMatrix(l.turn), turnMatrix(...l.rest)) : turnMatrix(...l.rest); return l.roll ? rolled(m, l.way, l.roll) : m }
const restMat = l => l._rm || (l._rm = setTurn(new Float32Array(9), l.rest[0], l.rest[1], l.rest[2]))
const cellData = new Float32Array(CELLS * 4)
const under = [], over = [], addList = [], beams = [], grown = [], groves = [], piecePool = [], corePool = [], matPool = [], beamPool = [], shakeOut = [0, 0]
const mainGrove = { grove: null, x: 0, y: 0, scale: 0, turn: flakePos.turn, clock: 0, reach: 0, sink: [0, 0], alpha: 1, glow: 0 }
const qScratch = new Float32Array(9)
let dotsBuf = new Float32Array(16384), dotsN = 0, touchBuf = new Float32Array(4096), touchN = 0, pieceN = 0, coreN = 0, matN = 0, beamN = 0
const ensureDots = add => { if (dotsN + add > dotsBuf.length) { let cap = dotsBuf.length * 2; while (cap < dotsN + add) cap *= 2; const nb = new Float32Array(cap); nb.set(dotsBuf); dotsBuf = nb } }
const ensureTouch = add => { if (touchN + add > touchBuf.length) { let cap = touchBuf.length * 2; while (cap < touchN + add) cap *= 2; const nb = new Float32Array(cap); nb.set(touchBuf); touchBuf = nb } }
const allocPiece = () => {
  if (pieceN < piecePool.length) return piecePool[pieceN++]
  const p = { mesh: null, kind: 0, id: 0.5, x: 0.5, y: 0.5, z: 0.5, was: undefined, dye: undefined, size: 0.5, turn: null, glow: 0.5, alpha: 0.5, far: 16.5, bright: 0.5 }
  piecePool.push(p); pieceN++; return p
}
const allocCore = () => {
  if (coreN < corePool.length) return corePool[coreN++]
  const p = { mesh: null, x: 0.5, y: 0.5, size: 0.5, turn: null, alpha: 0.5, lens: undefined, far: undefined, soft: undefined }
  corePool.push(p); coreN++; return p
}
const allocMat = () => matN < matPool.length ? matPool[matN++] : (matPool.push(new Float32Array(9)), matPool[matN++])
const turnInto = l => {
  const rm = restMat(l); if (!l.turn && !l.roll) return rm
  const o = allocMat()
  if (l.turn) mulMat(o, setQuatMat(qScratch, l.turn), rm)
  else o.set(rm)
  if (l.roll) rollMat(o, o, l.way, l.roll)
  return o
}
const show = {
  piece(p) { addList.push(p) },
  beam(x0, y0, x1, y1, wide, ink, light, kind) {
    if (light <= 0.01 || wide <= 0.1) return
    const b = beamN < beamPool.length ? beamPool[beamN++] : (beamPool.push([0, 0, 0, 0, 0, 0, 0, 0, 0]), beamPool[beamN++])
    b[0] = x0; b[1] = y0; b[2] = x1; b[3] = y1; b[4] = wide; b[5] = ink[0] * light; b[6] = ink[1] * light; b[7] = ink[2] * light; b[8] = kind
    beams.push(b)
  },
  dot(x, y, size, soft, ink, a) { if (a > 0.01) { ensureDots(8); dotsBuf[dotsN++] = x; dotsBuf[dotsN++] = y; dotsBuf[dotsN++] = size; dotsBuf[dotsN++] = soft; dotsBuf[dotsN++] = ink[0]; dotsBuf[dotsN++] = ink[1]; dotsBuf[dotsN++] = ink[2]; dotsBuf[dotsN++] = a } },
  grove(g) { grown.push(g) },
}
const sceneArg = { time: 0, dawn: 0, top: 0, cell: CELL, left: LEFT, floor: 0, rings, shine: 0, shake: shakeOut, cells: cellData, under, over, broken: null, table: null, shards: null, groves, dots: null, beams, calm: 0, sun: sunOut, ambient: ambOut, wind: 0, touches: null, scars: null, stains: null }
function picture() {
  under.length = 0; over.length = 0; addList.length = 0; beams.length = 0; grown.length = 0; groves.length = 0
  dotsN = 0; touchN = 0; pieceN = 0; coreN = 0; matN = 0; beamN = 0
  const soon = preview(), at = flakeAt(), gone = 1 - ease(farewell * 1.1 - 0.1)
  { const p = allocCore(); p.mesh = cores[flake.kind.core]; p.x = at.x; p.y = at.y; p.size = (CORE + 1) * at.scale; p.turn = at.turn; p.alpha = gone; p.lens = 0.0009; p.far = 90; p.soft = undefined; over.push(p) }
  for (let i = 0; i < CELLS; i++) { const s = ices[i], o = i * 4; cellData[o] = s.ice; cellData[o + 1] = s.crack; cellData[o + 2] = s.ox; cellData[o + 3] = s.oy }
  const lined = stillness() ? findMatches(fillOpen()) : null
  for (let i = 0; i < CELLS; i++) {
    const l = looks[i]; if (l.gone) continue
    if (l.special && !l.fired) idle(l, i, show)
    let x = X(i) + l.x, y = Y(i) + l.y + (l.lift ?? 0) + (l.y_ ?? 0) + l.hop, glow = l.glow
    if (l.shiver) { x += l.shiver * Math.sin(clock * 143 + i); y += l.shiver * Math.sin(clock * 171 + i * 2) }
    if (touch?.i === i) glow += 0.12
    if (lined?.has(i)) glow += 0.22
    if (soon) { const home = i === touch.i ? touch.over : i === touch.over ? touch.i : i; if (home !== i) { x += (X(home) - X(i)) * 0.06; y += (Y(home) - Y(i)) * 0.06 } if (soon.has(home)) glow += 0.3 + 0.15 * Math.sin(time * 9) }
    // newcomers come loose from the mist under the great crystal
    const seen_ = smooth(upper * 0.32, upper * 0.8, y); if (!seen_) continue
    const loose = l.z > 0 || (l.y < 0 && time >= l.wait) || (l.trip && time >= l.trip.out)
    const p = allocPiece()
    p.mesh = l.mesh; p.kind = l.kind; p.id = l.id; p.x = x; p.y = y; p.z = l.z; p.was = l.was; p.dye = l.dye
    p.size = ((SIZE * l.size) / (1 - l.z * 0.00125)) * (l.swell == null ? 1 : l.swell * (1 + 0.5 * Math.sin(Math.PI * l.swell)))
    p.turn = turnInto(l); p.glow = glow; p.alpha = seen_; p.far = 16 + l.z; p.bright = loose ? 0 : smooth(0, 0.45, ices[i].ice)
    ;(loose ? addList : under).push(p)
  }
  for (let i = 0; i < fusing.length; i++) {
    const f = fusing[i], u = clamp((time - f.at) / f.span), e = u * u, fi = looks.indexOf(f.into), tx = fi < 0 ? f.x : X(fi), ty = fi < 0 ? f.y : Y(fi) + f.into.y
    const p = allocPiece(), fm = allocMat(); rollMat(fm, f.turn, f.l.way, e * 5)
    p.mesh = f.l.mesh; p.kind = f.l.kind; p.id = f.l.id; p.x = mix(f.x, tx, e); p.y = mix(f.y, ty, e); p.z = 20 + 60 * Math.sin(Math.PI * u); p.was = undefined; p.dye = undefined; p.size = SIZE * f.l.size * (1 - 0.75 * e); p.turn = fm; p.glow = 0.3 + 0.6 * u; p.alpha = 1; p.far = 16; p.bright = 0
    addList.push(p)
    if (fi >= 0) show.beam(p.x, p.y, tx, ty, 9, tint(f.l.kind), 0.5 * u, 0)
  }
  for (let i = 0; i < acts.length; i++) ACTS[acts[i].name].draw(acts[i], show)
  for (let i = 0; i < addList.length; i++) over.push(addList[i])
  const bodies = rubble.bodies, blen = bodies.length, rfloor = rubble.floor
  ensureTouch(blen * 8)
  const tb = touchBuf; let tn = touchN
  for (let i = 0; i < blen; i++) {
    const b = bodies[i]; if (b.wait || b.size < 5) continue
    const up = rfloor - b.y; if (up < 170 && b.z < SHELF) { tb[tn++] = b.x + up * 0.2; tb[tn++] = b.z + up * 0.1; tb[tn++] = b.size * 2.6 + up * 0.7; tb[tn++] = 2; tb[tn++] = (0.75 * (1 - b.frost)) / (1 + up * 0.03); tb[tn++] = 0; tb[tn++] = 0; tb[tn++] = 0 }
  }
  touchN = tn
  const dlen = dust.length
  ensureDots(dlen * 8)
  const db = dotsBuf; let dn = dotsN
  for (let i = 0; i < dlen; i++) {
    const d = dust[i]; if (d.age <= 0) continue
    const u = d.age / d.life
    db[dn++] = d.x; db[dn++] = d.y
    db[dn++] = d.size * (d.home ? 1 : d.soft ? 0.6 + u * 0.7 : 1 - u * 0.6)
    db[dn++] = d.soft; db[dn++] = d.r; db[dn++] = d.g; db[dn++] = d.b
    db[dn++] = (d.home ? Math.min(1, u * 6) * (1 - u ** 6) : 1 - u) * (d.soft ? 0.34 : 0.9)
  }
  dotsN = dn
  for (let i = 0; i < drifters.length; i++) {
    const d = drifters[i], tm = driftTurnInto(d, d._m)
    const p = allocCore(); p.mesh = cores[d.flake.kind.core]; p.x = d.x; p.y = d.y; p.size = (CORE + 1) * d.size; p.turn = tm; p.alpha = 0.6 * (1 - smooth(upper - 120, upper + 40, d.y)); p.lens = undefined; p.far = undefined; p.soft = 0.8
    over.push(p)
    const g = d._g; g.grove = d.flake.grove; g.x = d.x; g.y = d.y; g.scale = d.size; g.clock = d.flake.clock; g.reach = d.flake.reach; g.sink[0] = upper - 120; g.sink[1] = upper + 40
    groves.push(g)
  }
  mainGrove.grove = flake.grove; mainGrove.x = at.x; mainGrove.y = at.y; mainGrove.scale = at.scale; mainGrove.clock = flake.clock; mainGrove.reach = flake.reach; mainGrove.sink[0] = upper - 140; mainGrove.sink[1] = upper + 45; mainGrove.alpha = gone; mainGrove.glow = shine * 0.2
  groves.push(mainGrove)
  for (let i = 0; i < grown.length; i++) groves.push(grown[i])
  if (jolt > 0.01) { shakeOut[0] = 9 * jolt * Math.sin(clock * 151); shakeOut[1] = 9 * jolt * Math.sin(clock * 187 + 1) } else { shakeOut[0] = 0; shakeOut[1] = 0 }
  light()
  sceneArg.time = air; sceneArg.dawn = dawn; sceneArg.top = upper; sceneArg.floor = ledge; sceneArg.rings = rings; sceneArg.shine = shine
  sceneArg.broken = rubble.all; sceneArg.table = rubble.data; sceneArg.shards = rubble.shards
  sceneArg.dots = dotsBuf.subarray(0, dotsN); sceneArg.calm = calm; sceneArg.wind = wind
  sceneArg.touches = touchBuf.subarray(0, touchN); sceneArg.scars = scars; sceneArg.stains = stains
  view.draw(sceneArg)
  scars.length = 0; stains.length = 0
  words()
}
let hudW = 0, hudH = 0, hudUp = -1, hudPts = -1, hudPtsText = '', hudBan = false, hudNam = false, hudGrad = null, hudFx = 0, hudFy = 0, hudFa = 0
function words() {
  if (PERF) requestAnimationFrame(speed)
  const resized = hud.width !== hudW || hud.height !== hudH || upper !== hudUp
  if (resized) { hudW = hud.width; hudH = hud.height; hudUp = upper; hudPts = -1; hudBan = false; hudNam = false; hudFa = 0; hudGrad = null }
  const pts = Math.round(shown), age = time - banner.at, banOn = age < 1.5 && banner.n > 1, told = time - named.at, namOn = told > 0 && told < 1.8
  if (finger) finger.a += (finger.to - finger.a) * 0.2
  const finOn = !!(finger && finger.a > 0.02), finDirty = (finOn !== (hudFa > 0.02)) || (finOn && (finger.x !== hudFx || finger.y !== hudFy || Math.abs(finger.a - hudFa) > 1e-4))
  const topDirty = resized || banOn || hudBan || namOn || hudNam, ptsDirty = pts !== hudPts
  if (!topDirty && !ptsDirty && !finDirty) return
  const k = hudW / WIDTH
  ink.setTransform(k, 0, 0, k, 0, 0)
  if (topDirty || ptsDirty) {
    if (resized) ink.clearRect(0, 0, WIDTH, height)
    else if (topDirty) { const y0 = Math.max(0, upper - 156); ink.clearRect(0, y0, WIDTH, upper + 16 - y0) }
    else { const y0 = Math.max(0, upper - 76); ink.clearRect(WIDTH - 400, y0, 400, upper + 8 - y0) }
    if (ptsDirty) { hudPts = pts; hudPtsText = pts.toLocaleString('en-US') + ' PTS' }
    ink.fillStyle = '#fff'; ink.textAlign = 'right'; ink.font = '32px Marcellus'; ink.letterSpacing = '3px'; ink.shadowColor = 'rgba(8,34,66,.85)'; ink.shadowBlur = 9
    ink.fillText(hudPtsText, WIDTH - 34, upper - 24)
    if (banOn) {
      if (!hudGrad) { hudGrad = ink.createLinearGradient(0, upper - 80, 0, upper - 18); hudGrad.addColorStop(0, '#fff'); hudGrad.addColorStop(0.45, '#d9f3ff'); hudGrad.addColorStop(0.55, '#8fcdf2'); hudGrad.addColorStop(1, '#e8f9ff') }
      ink.textAlign = 'left'; ink.globalAlpha = Math.min(1, age * 10) * (1 - clamp((age - 1.1) / 0.4)); ink.font = `${Math.round((44 + Math.min(banner.n, 12) * 2.5) * (1 + 0.25 * Math.exp(-age * 14)))}px Marcellus`; ink.letterSpacing = '5px'; const text = '×' + banner.n + ' CHAIN'; ink.lineJoin = 'round'; ink.lineWidth = 7; ink.strokeStyle = '#1b466f'; ink.shadowColor = 'rgba(190,232,255,.9)'; ink.shadowBlur = 16; ink.strokeText(text, 34, upper - 22); ink.shadowBlur = 0; ink.fillStyle = hudGrad; ink.fillText(text, 34, upper - 22); ink.globalAlpha = 1
    }
    if (namOn) { ink.textAlign = 'left'; ink.globalAlpha = Math.min(1, told * 7) * (1 - clamp((told - 1.3) / 0.5)); ink.font = '27px Marcellus'; ink.letterSpacing = `${6 + 3 * ease(told)}px`; ink.lineJoin = 'round'; ink.lineWidth = 5; ink.strokeStyle = '#1b466f'; ink.shadowColor = 'rgba(190,232,255,.9)'; ink.shadowBlur = 12; ink.strokeText(named.text, 36, upper - 82); ink.shadowBlur = 0; ink.fillStyle = '#fff'; ink.fillText(named.text, 36, upper - 82); ink.globalAlpha = 1 }
    hudBan = banOn; hudNam = namOn
  }
  if (finDirty) {
    if (hudFa > 0.02) ink.clearRect(hudFx - 40, hudFy - 28, 80, 80)
    if (finOn) { ink.globalAlpha = finger.a; ink.shadowColor = 'rgba(20,30,60,.5)'; ink.shadowBlur = 10; ink.fillStyle = 'rgba(255,255,255,.4)'; ink.strokeStyle = '#fff'; ink.lineWidth = 2; ink.beginPath(); ink.arc(finger.x, finger.y + 12, 22, 0, 7); ink.fill(); ink.stroke(); ink.globalAlpha = 1; hudFx = finger.x; hudFy = finger.y; hudFa = finger.a }
    else hudFa = 0
  }
}

// ---- hands
const cellAt = e => { const r = hud.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * WIDTH, y = ((e.clientY - r.top) / r.height) * height, c = Math.floor((x - LEFT) / CELL), w = Math.floor((y - upper) / CELL); return { x, y, i: c >= 0 && c < N && w >= 0 && w < N ? w * N + c : -1 } }
// A swipe on something still moving is kept until it lies still
let wish = null
const crystalAt = p => { let best = CELL * 0.62, found = null; looks.forEach((l, i) => { const d = Math.hypot(X(i) + l.x - p.x, Y(i) + l.y + (l.y_ ?? 0) - p.y); if (!l.dying && d < best) { best = d; found = l } }); return found }
function ask(l, dx, dy) { const i = looks.indexOf(l), across = Math.abs(dx) > Math.abs(dy), step = across ? Math.sign(dx) : N * Math.sign(dy); if (i < 0 || !beside[i].includes(i + step)) return; if (!trySwap(i, i + step) && (blocked() || !(free(i) && free(i + step)))) wish = { l, step, until: time + 1.3 } }
// Phones let sound start only when a finger is lifted, not when it comes down. They also stop it whenever something else needs the speaker.
let asleep = false
// An iPhone's silent switch mutes web pages. The installed app plays on, unless its own sound is off.
const installed = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
const takeSpeaker = () => { if (navigator.audioSession && installed) navigator.audioSession.type = muted ? 'ambient' : 'playback' }
const wake = () => { takeSpeaker(); if (audio && audio.state !== 'running') audio.resume().catch(() => {}) }
if (!RECORD) {
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { asleep = !!audio && audio.state !== 'running' }, true)
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, wake, true)
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio?.suspend(); else wake() })
}
// A finger's weight starts the first cracks; dragging drives them on
function press(i) { if (ices[i].ice < 0.05) return; crack(i, 0.5, 0, 0, 0.09, 0.4); say('press', { x: colOf(i), ice: ices[i].ice }) }
hud.onpointerdown = e => { if (AUTO) return; const p = cellAt(e); if (p.i < 0 || !free(p.i)) { const l = crystalAt(p); if (l) { hud.setPointerCapture(e.pointerId); touch = { early: l, x: p.x, y: p.y } } return } hud.setPointerCapture(e.pointerId); if (touch?.picked && beside[touch.i].includes(p.i)) { trySwap(touch.i, p.i); touch = null; return } touch = { i: p.i, crystal: looks[p.i], x: p.x, y: p.y, at: time }; press(p.i) }
hud.onpointermove = e => {
  if (!touch || touch.picked) return
  if (touch.early) { const p = cellAt(e), dx = p.x - touch.x, dy = p.y - touch.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > CELL * 0.32) { ask(touch.early, dx, dy); touch = null } return }
  if (looks[touch.i] !== touch.crystal) { touch = null; return }
  const p = cellAt(e), dx = p.x - touch.x, dy = p.y - touch.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < CELL * 0.32) { touch.over = null; return }
  const c = colOf(touch.i) + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0), r = rowOf(touch.i) + (Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy))
  if (c < 0 || r < 0 || c >= N || r >= N) return
  const j = r * N + c
  // a quick flick swaps at once, a slow drag shows what would break first
  if (time - touch.at < 0.3) { ask(touch.crystal, dx, dy); touch = null } else if (touch.over !== j) { touch.over = j; crack(touch.i, 0.8, 0, 0, 0.12, 1.5); crack(j, 0.6, (X(touch.i) - X(j)) * 0.5, (Y(touch.i) - Y(j)) * 0.5, 0.12, 1.5); say('strain', { x: colOf(j), ice: ices[touch.i].ice }) }
}
hud.onpointerup = () => { if (!touch) return; if (touch.early) touch = null; else if (looks[touch.i] !== touch.crystal) touch = null; else if (touch.over != null) { trySwap(touch.i, touch.over); touch = null } else touch.picked = true }
hud.onpointercancel = () => { touch = null }

// ---- start
// A phone starts out lean, with about a million pixels; it has more of them than its graphics chip can fill 60 times a second.
const PHONE = matchMedia('(pointer: coarse)').matches, PIXELS = 0.95e6
let music, sharpness = 1
function fit() {
  const r = hud.getBoundingClientRect(), full = RECORD ? +(query.get('scale') ?? 1) : Math.min(devicePixelRatio, 2.5), d = RECORD ? full : (PHONE ? Math.min(full, Math.sqrt(PIXELS / (r.width * r.height))) : full) * sharpness
  const w = Math.round(r.width * full), h = Math.round(r.height * full); if (hud.width !== w || hud.height !== h) { hud.width = w; hud.height = h }
  height = view.resize(Math.round(r.width * d), Math.round(r.height * d)); upper = clamp(height * 0.305, 330, height - CELL * N - 150); const foot = upper + CELL * N; ledge = foot + clamp((height - foot) * 0.3, 40, 130); rubble.floor = ledge - upper
}
// Too slow: first the lean way, then fewer pixels. If the fewest make no difference, something else sets the pace (a battery saver, say), and it goes back.
const LEAST = 0.55, SLOW = 21.5, gaps = []
let first = 0, settled = false
function govern(gap) {
  if (settled) return
  gaps.push(gap); if (gaps.length < 12 || (gaps.length < 40 && gaps.reduce((a, b) => a + b) < 400)) return
  const usual = gaps.sort((a, b) => a - b)[gaps.length >> 1]; gaps.length = 0
  if (usual < SLOW) return
  first ||= usual
  if (view.fine > 1) view.fine = 1
  else if (sharpness > LEAST) sharpness = Math.max(LEAST, sharpness * clamp(Math.sqrt(16 / usual), 0.7, 0.88))
  else { settled = true; if (usual < first * 0.9) return; sharpness = 1; if (!PHONE) view.fine = 2 }
  fit()
}
const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0) })
async function begin() {
  const loaded = performance.now()
  const fontReady = document.fonts.load('32px Marcellus').catch(() => {})
  const work = startWorkers(CELLS + 1, 21, CELL, LEFT)
  const frost = thicken(bakeFrost(1440, 2880, makeRandom(9)), makeRandom(12))
  if (!RECORD) await pause()
  view = makeRenderer(canvas, frost, makeRandom(4))
  frost.width = frost.height = 0
  if (!RECORD) await pause()
  cores = cutCores().map(view.load); readySpecials()
  flake = makeFlake(view, makeRandom(RECORD ? 3 : (Math.random() * 1e9) | 0)); flake.start(RECORD ? 165 : 105)
  sheet = (work.sheet && await work.sheet) || crackSheet(makeRandom(21), CELL, LEFT); view.freeze(sheet); sheet.flat = sheet.solid = sheet.plain = null
  rubble = makeRubble(sheet, decor, 4300, RUBBLE)
  music = makeMusic(makeRandom(8), say); const rel = drawRelics(decor); view.bury(rel); rel.width = rel.height = 0
  if (PHONE && !RECORD) view.fine = 1
  fit(); addEventListener('resize', fit)
  if (work.crystals) await work.crystals
  // it begins frozen in
  board = newBoard(random); looks = board.map(k => newCrystal(k)); ices.forEach(s => { s.ice = between(0.62, 1) })
  if (TRY) [['ball', 8], ['sun', 11], ['whirl', 22], ['hush', 26], ['fault', 36], ['bloom', 39]].forEach(([n, i]) => { looks[i] = newSpecial(board[i], n) })
  drifters = [0, 1, 2].map(i => { const d = { flake: makeFlake(view, makeRandom(i * 31 + ((decor() * 1e6) | 0))) }; launch(d, upper * (0.1 + i * 0.4)); return d })
  await fontReady
  // everything is drawn once before anyone looks, so that the first break doesn't stall
  view.warm(); rubble.burst(24, 1, 1, null, X(24), Y(24) - upper); rubble.scatter(newCrystal(0), SIZE, X(24), Y(24) - upper, 0, [1, 0, 0, 0, 1, 0, 0, 0, 1]); rubble.tick(1 / 60); picture(); rubble.clear(); dust = []; scars = []; hits = []
  document.body.classList.add('ready')
  window.game = { loadedIn: Math.round(performance.now() - loaded), advance, picture, events, canvas, hud, layout: () => ({ top: upper, height }), get state() { return { sharpness, time, score, best, chain, reach: flake.reach, blades: flake.grove.count, kinds: board, free: looks.map((_, i) => free(i)) } }, trySwap, flake, ices, view, put: (i, name) => { looks[i] = newSpecial(board[i], name); return board[i] } }
  if (RECORD) return
  openShop(work.finish())
  setTimeout(() => { takeSpeaker(); audio = new AudioContext(); sound = makeSound(audio, makeRandom(3)); sound.bed(audio.currentTime); sound.mute(muted) }, 60)
  let last = performance.now()
  const loop = now => {
    const gap = now - last; last = now; if (gap < 400) govern(gap)
    // however slow it is drawn, it is played at full speed
    const steps = gap > 40 ? 2 : 1, dt = Math.min(0.05, gap / 1000 / steps); for (let i = 0; i < steps; i++) advance(dt)
    picture(); requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}
// ?perf: how fast it runs here
const ticks = []
function speed(now) { ticks.push(now); while (ticks[0] < now - 2000) ticks.shift(); let box = document.getElementById('speed'); if (!box) { box = document.body.appendChild(document.createElement('div')); box.id = 'speed'; box.style.cssText = 'position:fixed;top:max(8px,env(safe-area-inset-top));left:8px;font:14px/1.3 monospace;color:#fff;background:#0008;padding:4px 8px;white-space:pre;pointer-events:none' } if (ticks.length % 20) return; const gaps = ticks.slice(1).map((t, i) => t - ticks[i]).sort((a, b) => a - b); box.textContent = `${Math.round(((ticks.length - 1) * 1000) / (now - ticks[0]))} fps, worst ${Math.round(gaps[gaps.length - 1])} ms\n${canvas.width} x ${canvas.height}, detail ${view.fine}, pieces ${rubble.bodies.length}, sound ${audio?.state}` }
// Whoever reaches for the button because there is no sound yet wants it on
document.getElementById('sound').onclick = e => { if (asleep && !muted) { asleep = false; return } muted = !muted; takeSpeaker(); sound?.mute(muted); e.currentTarget.classList.toggle('off', muted) }
begin().catch(e => { document.getElementById('wait').textContent = e.message })
