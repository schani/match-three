// Six special crystals. Each keeps its color, and goes off when it is matched, hit, or swapped with anything.
//   ball: rolls, picking up what it passes, and bursts on the shelf.   sun: rays that bounce off the walls of the board.
//   whirl: lifts what is around it and sets it down matching.          hush: the world stands still while you go on swapping.
//   fault: cracks run through the old ice.                             bloom: a great crystal grows over the board and dyes what it touches.
const NAMES = { ball: 'SNOWBALL', sun: 'SUNSTONE', whirl: 'WHIRLWIND', hush: 'STILLNESS', fault: 'FAULT', bloom: 'BLOOM' }
// What a match leaves behind. group: from groupsOf. first: is it the biggest group of this wave? own: did the player make it?
// late: it was lined up while the world stood still
function recipe(group, first, groups, chain, own, late) {
  if (!own && !late) return first && chain >= 6 && !bloomed ? 'bloom' : undefined
  const long = Math.max(...group.runs.map(r => r.length))
  if (long >= 5) return 'hush'
  if (group.runs.some(r => r.across) && group.runs.some(r => !r.across)) return 'whirl'
  if (long === 4) return group.runs[0].across ? 'ball' : 'sun'
  if (first && own && groups > 1) return 'fault'
}

// ---- how they are cut
const SNOW = 3 // this much frost is no longer ice
const SHAPES = (() => {
  const Z = [0, 0, 1], X = [1, 0, 0], Y = [0, 1, 0], sixths = [0, 1, 2, 3, 4, 5].map(i => -Math.PI / 2 + (i * TAU) / 6), out = (a, z = 0) => [[...turned(a), z], [...turned(a + Math.PI / 2), 0]]
  const petal = (l, w) => [[0, w * 0.35], [l * 0.5, w], [l * 0.82, w * 0.78], [l, 0], [l * 0.82, -w * 0.78], [l * 0.5, -w], [0, -w * 0.35]], polygon = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => turned(turn + (i * TAU) / n, r))
  const arm = (s, a) => { s.blade([...turned(a, 0.16), 0], [...turned(a), 0], Z, { l: 0.86, w: 0.06, h: 0.07, root: 0.8, tip: 2 }); [0.42, 0.62, 0.8].forEach((t, k) => { for (const g of [-1, 1]) s.blade([...turned(a, t), 0], [...turned(a + g * 1.047), 0], Z, { l: [0.24, 0.3, 0.16][k], w: 0.045, h: 0.05, root: 0.8, tip: 1.6 }) }) }
  return {
    // a star with a snowball packed around it
    ball(s) {
      const R = 0.6, n = 16, m = 10, p = (i, k) => { const u = ((i % n) / n) * TAU, v = (k / m) * Math.PI, d = [Math.sin(v) * Math.cos(u), Math.sin(v) * Math.sin(u), Math.cos(v)], r = R * (0.93 + 0.05 * Math.sin(d[0] * 7 + 1) * Math.cos(d[1] * 6 + d[2] * 5) + 0.05 * Math.sin(d[1] * 13 + d[2] * 11 + 2)); return d.map(c => c * r) }
      s.part(); for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const q = [p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)], mid = p(i + 0.5, k + 0.5); if (!((i + k * 3) % 8)) s.part(); s.splinter(mid, SNOW); if (k === 0) s.face([q[0], q[2], q[3]], mid, [0, 1, 2]); else if (k === m - 1) s.face([q[0], q[1], q[2]], mid, [0, 1, 2]); else s.face(q, mid, [0, 1, 2, 3]) }
      for (const a of sixths) { s.blade([...turned(a, 0.4), 0], [...turned(a), 0], Z, { l: 0.62, w: 0.15, h: 0.12, root: 0.9, tip: 1 }); s.blade([...turned(a, 0.03), 0.6], [...turned(a), -0.45], Z, { l: 0.44, w: 0.105, h: 0.1, root: 0.7, tip: 1 }) }
      for (const [a, b] of [[Y, X], [X, Y]]) for (const g of [-1, 1]) if (a === Y) s.blade([0, 0, -0.5], [0.3 * g, 0.2, -1], X, { l: 0.3, w: 0.12, tip: 1 })
    },
    // a cut gem with a crown of points
    sun(s) {
      s.lathe(Z, X, Y, 12, Math.PI / 12, [[0, -0.42], [0.4, -0.24], [0.7, -0.02], [0.7, 0.06], [0.5, 0.24]]); s.lathe(Z, X, Y, 6, 0, [[0.52, 0.22], [0.34, 0.35], [0, 0.35]])
      polygon(12, 1).forEach(([x, y], i) => s.blade([x * 0.66, y * 0.66, 0], [x, y, 0], Z, { l: i % 2 ? 0.3 : 0.42, w: i % 2 ? 0.07 : 0.11, h: 0.08, root: 1, tip: i % 2 ? 1.5 : 2.4 }))
    },
    // a pinwheel of bent blades
    whirl(s) {
      for (const a of sixths) for (let k = 0; k < 6; k++) { const at = t => turned(a + 1.75 * t ** 1.3, 0.12 + 0.9 * t), t0 = k / 6, t1 = (k + 1.25) / 6, p = at(t0), q = at(Math.min(1, t1)), d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d), ex = [d[0] / l, d[1] / l, 0], w = t => 0.05 + 0.19 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.8; s.slab([...p, 0.1 - 0.12 * t0], ex, [-ex[1] * 0.86, ex[0] * 0.86, 0.5], [[0, w(t0) * 0.45], [l, w(t1) * 0.45], [l, -w(t1) * 0.55], [0, -w(t0) * 0.55]], { t: 0.05, inset: 0.86 }) }
      s.lathe(Z, X, Y, 6, 0, [[0, -0.14], [0.2, -0.06], [0.2, 0.1], [0.1, 0.26], [0, 0.3]])
    },
    // a clock without hands
    hush(s) {
      for (const [r, n, w] of [[0.9, 24, 0.05], [0.56, 18, 0.036]]) polygon(n, r).forEach((p, i, all) => { const q = all[(i + 1) % n]; s.beam([...p, 0], [...q, 0], w, w * 1.3) })
      sixths.forEach((a, i) => { s.slab([...turned(a, 0.9), 0], ...out(a), [[-0.13, 0], [0, 0.1], [0.17, 0], [0, -0.1]], { t: 0.09 }); s.blade([...turned(a, 0.13), 0], [...turned(a), 0], Z, { l: i % 3 ? 0.4 : 0.72, w: 0.045, h: 0.07, root: 0.7, tip: 3 }); s.slab([...turned(a + TAU / 12, 0.9), 0], ...out(a), polygon(6, 0.055), { t: 0.08 }) })
      s.slab([0, 0, 0], X, Y, polygon(6, 0.17), { t: 0.13 })
    },
    // a plate that has cracked and only just holds together
    fault(s) {
      const hex = polygon(6, 1, 0.2), p = [0.14, -0.1], cut = [[0, 1], [2], [3], [4, 5]]
      for (const wedge of cut) { const a = wedge[0], b = wedge[wedge.length - 1] + 1, pts = [p]; for (let k = a; k <= b; k++) pts.push(hex[k % 6]); if (wedge.length === 1) pts.splice(2, 0, [0, 1].map(k => (hex[a][k] + hex[b % 6][k]) * 0.47)); const mid = [0, 1].map(k => pts.reduce((sum, q) => sum + q[k], 0) / pts.length), l = Math.hypot(mid[0] - p[0], mid[1] - p[1]) || 1, o = [((mid[0] - p[0]) / l) * 0.09, ((mid[1] - p[1]) / l) * 0.09, s.some(-0.06, 0.08)]; s.slab(o, unit([1, 0, s.some(-0.22, 0.22)]), unit([0, 1, s.some(-0.22, 0.22)]), pts.map(q => q.map(c => c * 0.93)), { t: 0.085, inset: 0.88, groove: 0.6 }) }
      for (const [x, y, a] of [[0.86, 0.62, 0.5], [-0.75, 0.75, 2.2], [-0.2, -1, 4.6]]) s.blade([x * 0.9, y * 0.9, 0.08], [...turned(a), 0.3], Z, { l: 0.24, w: 0.07, tip: 1.4 })
    },
    // a lotus
    bloom(s) {
      for (const [n, l, w, lift, z, turn] of [[9, 1, 0.2, 0.16, -0.1, 0], [8, 0.8, 0.18, 0.55, -0.04, 0.35], [6, 0.62, 0.15, 1.3, 0, 0.1], [4, 0.44, 0.1, 2.6, 0.02, 0.5]]) for (const [x, y] of polygon(n, 1, turn)) { const ex = unit([x, y, lift]); s.slab([x * 0.08, y * 0.08, z], ex, [-y, x, 0], petal(l, w), { t: 0.042, inset: 0.84 }) }
      s.lathe(Z, X, Y, 6, 0, [[0, -0.12], [0.14, -0.04], [0.12, 0.2], [0, 0.34]])
    },
    // the timer of the stillness: its heart, and its six arms
    heart(s) { s.slab([0, 0, 0], X, Y, polygon(6, 0.2, Math.PI / 2), { t: 0.12 }); s.lathe(Z, X, Y, 6, 0, [[0, -0.1], [0.12, 0], [0, 0.2]]) },
    ...Object.fromEntries(sixths.map((a, i) => ['arm' + i, s => arm(s, a)])),
  }
})()
const cuts_ = {}
function cutSpecials() { for (const n in SHAPES) { const s = sculptor(makeRandom(51)); SHAPES[n](s); cuts_[n] = finish(s.out) } }
let parts = {}, bud
function readySpecials() { cutSpecials(); for (const n in SHAPES) if (!NAMES[n]) parts[n] = view.load(cuts_[n]); bud = makeFlake(view, makeRandom(5)) }
const newSpecial = (kind, special, extra) => ({ ...newCrystal(kind, null, view.load(cuts_[special])), special, size: 1.13, rest: special === 'fault' || special === 'sun' ? [0.05, -0.05, 0] : [0.1, -0.1, 0], swell: 1, ...extra })

// ---- one goes off. They take turns; one that waits hovers over the board.
let acts = []
const blocked = () => acts.some(a => a.name !== 'ball'), stillness = () => (acts[0]?.name === 'hush' && acts[0].on ? acts[0] : null)
function fire(l, i, way) {
  if (l.fired) return; l.fired = true; l.armed = null
  const a = { name: l.special, kind: l.kind, l, i, way, x: X(i) + l.x, y: Y(i) + l.y + (l.y_ ?? 0), z: 12, age: 0, on: 0, turn: turnOf(l), size: SIZE * 1.13, glow: 0.3 }
  if (a.name === 'fault') { l.dying = l.held = true } else l.gone = true
  acts.push(a); named = { text: NAMES[a.name], at: time }; say('born', { x: colOf(i), n: 4 }); buzz([10, 30, 20])
}
// Breaks these cells. Specials among them go off too.
function take(cells, force = 1) {
  const gone = new Set(), list = cells.filter(i => looks[i] && !looks[i].gone && !looks[i].held), share = 1.4 / Math.sqrt(list.length || 1)
  for (const i of list) { const l = looks[i]; breakOut(i, force, null, share); if (l.special) fire(l, i); else shatter(l, i); if (!l.held) gone.add(i) }
  score += gone.size * 60 * Math.max(1, chain); return gone
}
function runActs(dt) {
  // Swapped, and it has landed
  if (!blocked()) {
    let armed = null
    for (let i = 0; i < CELLS; i++) { const l = looks[i]; if (l.armed && !l.trip && l.y === 0 && !l.dying) (armed ??= []).push(i) }
    if (armed) { chain++; music.lift(chain + 2); const gone = new Set(); for (let k = 0; k < armed.length; k++) { const i = armed[k], l = looks[i]; breakOut(i, 1, null, 0.6); fire(l, i, l.armed); if (!l.held) gone.add(i) } drop(gone) }
  }
  if (fusing.length) {
    let fw = 0
    for (let i = 0; i < fusing.length; i++) { const f = fusing[i]; if (time < f.at + f.span) fusing[fw++] = f; else view.free(f.l.mesh) }
    fusing.length = fw
  }
  if (!acts.length) return
  busy = time
  for (let k = 0; k < acts.length; k++) { const a = acts[k]; a.age += dt; if (a.on) continue; const u = ease(a.age / 0.08); if (a.name !== 'fault') a.z = 12 + 90 * u; a.turn = rolled(a.turn, 1.2, dt * 12 * u); a.glow = 0.3 + 0.2 * u }
  const a = acts[0], act = ACTS[a.name]
  if (!a.on) { if (a.age < 0.05 || (a.name !== 'ball' && !looks.every(l => (!l.dying || l.held) && !l.trip && (a.name !== 'hush' && a.name !== 'fault' || l.y === 0)))) return; a.on = 1; a.t = 0; act.begin(a) }
  a.t += dt
  if (act.tick(a, dt)) { acts.shift(); flake.feed(4) }
}
const TINT15 = TINTS.map(t => t.map(c => mix(c, 1, 0.15))), TINT35 = TINTS.map(t => t.map(c => mix(c, 1, 0.35))), TINT45 = TINTS.map(t => t.map(c => mix(c, 1, 0.45))), TINT60 = TINTS.map(t => t.map(c => mix(c, 1, 0.6)))
const C_WHITE = [1, 1, 1], C_SNOW = [0.9, 0.97, 1], C_SNOW2 = [0.92, 0.97, 1], C_SNOW3 = [0.93, 0.98, 1], C_SNOW4 = [0.94, 0.98, 1], C_MIST_B = [0.86, 0.94, 1], C_SUN1 = [1, 0.95, 0.85], C_SUN2 = [1, 0.96, 0.88], C_SUN3 = [1, 0.9, 0.7], C_SUN4 = [1, 0.94, 0.8], C_SUN5 = [1, 0.93, 0.8], C_SUN6 = [1, 0.95, 0.9], C_SUN7 = [1, 0.88, 0.62], C_SUN8 = [1, 0.97, 0.9], C_FAULT = [0.55, 0.88, 1], C_FAULT2 = [0.7, 0.93, 1]
const HUSH_TURN = turnMatrix(0.25, -0.2, 0), ID_TURN = [1, 0, 0, 0, 1, 0, 0, 0, 1], BLOOM_SINK = [4000, 5000], HUSH_A = [1, 0.45, 0.2]
const tint = (kind, white = 0.35) => white === 0.35 ? TINT35[kind] : white === 0.15 ? TINT15[kind] : white === 0.45 ? TINT45[kind] : white === 0.6 ? TINT60[kind] : TINTS[kind].map(c => mix(c, 1, white))
const spray = (x, y, n, fast, ink, more) => { const fall = more?.fall ?? 420; for (let k = 0; k < n; k++) { const a = decor() * TAU, v = fast * decor() ** 0.6; addDust(x, y, Math.cos(a) * v, Math.sin(a) * v, fall, between(3, 9), ink, 0, between(0.4, 1.1)) } }
// column-major basis whose third axis is p
const facing = p => { const u = unit(cross(Math.abs(p[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], p)); return [...u, ...cross(p, u), ...p] }
const back = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]
const onto = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]
const whirlTmp = new Int8Array(CELLS), whirlMark = new Uint8Array(CELLS)
function fastMatchCount(k) {
  whirlMark.fill(0); let n = 0
  for (let i = 0; i < CELLS; i++) {
    const c = k[i]; if (c < 0) continue
    if (colOf(i) < N - 2 && k[i + 1] === c && k[i + 2] === c) { if (!whirlMark[i]) { whirlMark[i] = 1; n++ } if (!whirlMark[i + 1]) { whirlMark[i + 1] = 1; n++ } if (!whirlMark[i + 2]) { whirlMark[i + 2] = 1; n++ } }
    if (rowOf(i) < N - 2 && k[i + N] === c && k[i + 2 * N] === c) { if (!whirlMark[i]) { whirlMark[i] = 1; n++ } if (!whirlMark[i + N]) { whirlMark[i + N] = 1; n++ } if (!whirlMark[i + 2 * N]) { whirlMark[i + 2 * N] = 1; n++ } }
  }
  return n
}
function fastWaves(k) {
  let n = 0
  while (n < 9) {
    if (!fastMatchCount(k)) break
    for (let c = 0; c < N; c++) {
      let to = N - 1
      for (let r = N - 1; r >= 0; r--) { const i = r * N + c; if (!whirlMark[i]) k[to-- * N + c] = k[i] }
      for (let r = to; r >= 0; r--) k[r * N + c] = -1
    }
    n++
  }
  return n
}

const ACTS = {
  ball: {
    begin(a) { const c = clamp(Math.floor((a.x - LEFT) / CELL), 0, N - 1); a.row = clamp(Math.floor((a.y - upper) / CELL), 0, N - 1); a.dir = a.way?.[0] || (c < 3 ? 1 : c > 3 ? -1 : decor() < 0.5 ? 1 : -1); a.r = 36; a.speed = 900; a.stuck = []; a.seen = new Set(); a.vy = 0; a.next = 0; a.left = 13; a.stage = 'roll' },
    tick(a, dt) {
      const x0 = a.x, y0 = a.y
      if (a.stage === 'roll') {
        a.speed = Math.min(1750, a.speed + 2600 * dt); a.x += a.dir * a.speed * dt; a.y += (upper + (a.row + 0.5) * CELL - a.y) * Math.min(1, dt * 30); a.z += (a.r + 6 - a.z) * Math.min(1, dt * 24)
        const c = Math.floor((a.x + a.dir * a.r * 0.45 - LEFT) / CELL), i = a.row * N + c
        if (c >= 0 && c < N && !a.seen.has(i)) { a.seen.add(i); this.pick(a, i) }
        if (a.left <= 0) this.leave(a)
        else if ((a.dir > 0 ? a.x > LEFT + CELL * N - 34 : a.x < LEFT + 34)) { jolt = Math.min(1.25, jolt + 0.7); say('land', { x: a.dir > 0 ? 6 : 0, force: 1 }); say('slab', { x: a.dir > 0 ? 6 : 0, force: a.r / 80 }); spray(a.x + a.dir * a.r, a.y, 14, 520, C_SNOW); rubble.chip(-1, 6, 30, 12, a.x + a.dir * a.r, a.y - upper, a.z, -a.dir * 420, -260, 120, 420, 300); if (a.row === N - 1) this.leave(a); else { a.stage = 'step'; a.vy = 300; a.dir = -a.dir; a.speed = 620 } }
      } else if (a.stage === 'step') {
        a.vy += GRAVITY * dt; a.y += a.vy * dt; const to = upper + (a.row + 1.5) * CELL
        if (a.y >= to) { a.y = to; a.row++; a.stage = 'roll'; jolt = Math.min(1.25, jolt + 0.35); say('crunch', { x: (a.x - LEFT) / CELL, size: a.r / 80 }); spray(a.x, a.y + a.r, 16, 340, C_SNOW) }
      } else {
        a.vy += GRAVITY * dt; a.y += a.vy * dt; a.x = clamp(a.x + a.vx * dt, a.r, WIDTH - a.r); a.z = Math.min(170, a.z + 520 * dt)
        if (a.y > upper + rubble.floor - a.r) return this.burst(a)
      }
      const dx = a.x - x0, dy = a.y - y0, far = Math.hypot(dx, dy); if (far) a.turn = rolled(a.turn, Math.atan2(dx, -dy), far / a.r)
      if (time > a.next) { a.next = time + 0.045; say('roll', { x: (a.x - LEFT) / CELL, size: a.r / 80 }); spray(a.x - a.dir * a.r * 0.7, a.y + a.r * 0.6, 4, 190, C_SNOW2) }
    },
    pick(a, i) {
      const l = looks[i]; if (!l || l.gone || l.dying || l.trip) return
      a.left--; breakOut(i, 1, [a.dir, 0], 0.5); crackAhead(i, a.dir)
      if (l.special) { fire(l, i); if (!l.held) drop(new Set([i])); return }
      const p = back(a.turn, unit([a.dir * 0.75, 0, -0.6])); a.stuck.push({ mesh: l.mesh, kind: l.kind, id: l.id, p, m: times(facing(p), turnMatrix(0, 0, decor() * TAU)) }); l.gone = true; a.r += 3.6
      score += 60 * Math.max(1, chain); say('crunch', { x: colOf(i), size: a.r / 80, n: a.stuck.length }); spray(X(i), Y(i), 8, 260, tint(l.kind)); jolt = Math.min(1, jolt + 0.12); drop(new Set([i]))
    },
    leave(a) { a.stage = 'leave'; a.vy = -520; a.vx = a.dir * 170 },
    burst(a) {
      const y = a.y - upper; hold = 0.06; jolt = 1.25; buzz([60, 30, 40]); say('whump', { x: (a.x - LEFT) / CELL, n: a.stuck.length })
      for (const s of a.stuck) { const w = onto(a.turn, s.p); rubble.scatter({ mesh: s.mesh, kind: s.kind }, SIZE, a.x + w[0] * a.r, y + w[1] * a.r - 20, a.z + w[2] * a.r, times(a.turn, s.m)) }
      rubble.scatter({ mesh: a.l.mesh, kind: a.kind }, a.r * 1.5, a.x, y - 16, a.z, a.turn); rubble.chip(-1, 34, 90, 26, a.x, y, a.z, a.vx, 0, 0, 950, 1300); rubble.blow(a.x, a.z, 3e7)
      const [sx, sy, w] = seen({ x: a.x, y: rubble.floor, z: a.z }); for (let k = 0; k < 130; k++) { const q = -Math.PI * decor(), v = between(120, 1050); addDust(sx + between(-40, 40), sy - 8, Math.cos(q) * v, Math.sin(q) * v * 0.9, 1100, between(3, 11) * w, C_SNOW3, 0, between(0.5, 1.2)) }
      for (let k = 0; k < 14; k++) addDust(sx + between(-60, 60), sy - between(0, 60), between(-420, 420), between(-200, 0), 0, between(120, 260), C_MIST_B, 0, between(0.7, 1.5), 1)
      scars.push(a.x, a.z, 300, 2, 0, 0.9, 1.4, 0, a.x, a.z, 130, 2, 0.3, 0.8, 1, 0); rings.push({ x: a.x, y: upper + CELL * N, radius: 30, light: 1 }); return true
    },
    draw(a, show) {
      const [x, y, w] = seen({ x: a.x, y: a.y - upper, z: a.on ? a.z : 0 }); show.piece({ mesh: a.l.mesh, kind: a.kind, id: a.l.id, x, y, z: a.z, size: (a.on ? a.r * 1.5 : a.size) * w, turn: a.turn, glow: 0.02 })
      if (a.on) for (const s of a.stuck) { const q = onto(a.turn, s.p); show.piece({ mesh: s.mesh, kind: s.kind, id: s.id, x: x + q[0] * a.r * w * 0.93, y: y + q[1] * a.r * w * 0.93, z: a.z + q[2] * a.r * 0.93, size: SIZE * 0.82 * w, turn: times(a.turn, s.m) }) }
    },
  },
  sun: {
    begin(a) {
      const c = clamp(Math.floor((a.x - LEFT) / CELL), 0, N - 1), r = clamp(Math.floor((a.y - upper) / CELL), 0, N - 1), [ux, uy] = a.way ?? [0, 0]
      const ways = ux ? [[ux, 1], [ux, -1]] : uy ? [[1, uy], [-1, uy]] : [[1, 1], [-1, -1], [1, -1], [-1, 1]], long = a.way ? 10 : 5
      a.rays = ways.map(([dx, dy]) => { const path = [[a.x, a.y, null]]; let x = c, y = r; for (let k = 0; k < long; k++) { if (x + dx < 0 || x + dx >= N) dx = -dx; if (y + dy < 0 || y + dy >= N) dy = -dy; x += dx; y += dy; path.push([LEFT + (x + 0.5) * CELL, upper + (y + 0.5) * CELL, y * N + x]) } return path })
      a.hit = new Set(); a.told = 0; a.long = long; say('charge', { x: c })
    },
    tick(a, dt) {
      const lit = Math.max(0, a.t - 0.17) * 44; a.head = lit; a.turn = rolled(a.turn, 0.6, dt * 1.5); a.glow = 0.5 + 1.1 * ease(a.t / 0.17); a.z += (70 - a.z) * Math.min(1, dt * 20)
      while (a.told < Math.min(a.long, Math.floor(lit))) { a.told++; for (const ray of a.rays) { const [x, y, i] = ray[a.told], l = looks[i]; rings.push({ x, y, radius: 6, light: 0.5 }); spray(x, y, 7, 300, C_SUN1, { fall: 0 }); if (a.hit.has(i) || l.dying || l.gone) continue; a.hit.add(i); if (!l.special) l.dying = l.held = true; move(l, { glow: 1.1 }, 0.05); crack(i, 1, 0, 0, 0.04); say('ray', { x: colOf(i), n: a.told }) } jolt = Math.min(0.8, jolt + 0.12) }
      if (lit < a.long + 3.5) return
      hold = 0.05; jolt = 1.1; for (const i of a.hit) looks[i].dying = looks[i].held = false
      const all = [...a.hit]; say('shatter', { chain: Math.max(3, chain), cells: all.slice(0, 7).map(colOf) }); drop(take(all, 1.1)); spray(a.x, a.y, 60, 620, C_SUN2, { fall: 200 }); rings.push({ x: a.x, y: a.y, radius: 20, light: 1 }); shine = Math.max(shine, 0.5); rubble.scatter({ mesh: a.l.mesh, kind: a.kind }, a.size, a.x, a.y - upper, a.z, a.turn); buzz([30, 20, 50]); return true
    },
    draw(a, show) {
      show.piece({ mesh: a.l.mesh, kind: a.kind, id: a.l.id, x: a.x, y: a.y, z: a.z, size: a.size * 1.12, turn: a.turn, glow: a.glow }); if (!a.on) return
      const u = ease(a.t / 0.2), out = 1 - ease((a.head - a.long - 1.5) / 2)
      show.beam(a.x - 760, a.y - 943, a.x, a.y, 60 * u, C_SUN3, 0.55 * u * out, 0); show.beam(a.x - 760, a.y - 943, a.x, a.y, 16 * u, C_SUN4, 1.1 * u * out, 0)
      show.dot(a.x, a.y, 260 * u, 1, C_SUN5, 0.9 * u * out)
      for (const ray of a.rays) for (let k = 0; k < Math.min(a.long, a.head); k++) { const [x0, y0] = ray[k], [x, y] = ray[k + 1], v = Math.min(1, a.head - k); show.beam(x0, y0, mix(x0, x, v), mix(y0, y, v), (15 + k * 2.6) * (0.9 + 0.1 * Math.sin(clock * 60 + k)), C_WHITE, 1.5 * out, 1); if (v === 1) show.dot(x, y, 90, 1, C_SUN6, 0.6 * out) }
    },
  },
  whirl: {
    begin(a) {
      const c = (a.x - LEFT) / CELL - 0.5, r = (a.y - upper) / CELL - 0.5; a.cx = clamp(c, 1.5, 4.5) * CELL + LEFT + CELL / 2; a.cy = clamp(r, 1.5, 4.5) * CELL + upper + CELL / 2
      a.cells = looks.map((_, i) => i).filter(i => Math.hypot(X(i) - a.cx, Y(i) - a.cy) < CELL * 2.4 && !looks[i].special && !looks[i].dying)
      // torn out of the ice all at once
      a.lot = a.cells.map(i => { const l = looks[i], x = X(i) + l.x, y = Y(i) + l.y, far = Math.hypot(x - a.cx, y - a.cy); breakOut(i, 1.1, null, 0.35); Object.assign(l, { y: 0, speed: 0, turn: null, hop: 0, hopping: 0, slide: time + 9, way: between(0, TAU) }); return { l, i, a: Math.atan2(y - a.cy, x - a.cx), far, wait: far * 0.0002, high: between(70, 230), rate: between(0.9, 1.15) } })
      a.best = a.cells.map(i => board[i]); a.order = a.lot.map((_, k) => k); a.worth = -1; say('whirl', { x: colOf(a.i), long: this.SET }); jolt = 0.8; a.landed = 0
    },
    SET: 0.42,
    tick(a, dt) {
      const SET = this.SET
      // while they whirl, look for the arrangement that sets off the most
      if (a.t < SET && a.lot.length > 1) {
        const o = a.order, olen = o.length, cells = a.cells, lot = a.lot
        for (let n = 0; n < 70; n++) {
          const p = (decor() * olen) | 0, q = (decor() * olen) | 0, tmp = o[p]; o[p] = o[q]; o[q] = tmp
          for (let i = 0; i < CELLS; i++) whirlTmp[i] = board[i]
          for (let k = 0; k < olen; k++) whirlTmp[cells[k]] = lot[o[k]].l.kind
          const hit = fastMatchCount(whirlTmp), worth = (hit < 15 ? hit : 15) + (hit ? fastWaves(whirlTmp) * 3 : 0)
          if (worth >= a.worth) a.worth = worth
          else { o[q] = o[p]; o[p] = tmp }
        }
      }
      rubble.storm = a.t < SET ? { x: a.cx, y: a.cy - upper, power: Math.min(1, a.t * 8) } : null
      const spin = 9 * a.t * Math.min(1, a.t / 0.2) + 4 * a.t
      if (a.t >= SET && !a.dealt) { a.dealt = true; a.order.map(k => a.lot[k]).forEach((q, k) => { const i = a.cells[k]; looks[i] = q.l; board[i] = q.l.kind; q.i = i; q.wait2 = SET + k * 0.009; q.from = null }) }
      a.turn = times(turnMatrix(0, 0, dt * 30 * Math.min(1, a.t * 6)), a.turn); a.x += (a.cx - a.x) * Math.min(1, dt * 16); a.y += (a.cy - a.y) * Math.min(1, dt * 16); a.z += (230 - a.z) * Math.min(1, dt * 12)
      for (const q of a.lot) {
        if (q.done) continue
        const l = q.l, up = ease((a.t - q.wait) / 0.13), w = q.a + spin * q.rate * up, far = q.far * mix(1, 0.72 + 0.14 * Math.sin(a.t * 17 + q.high), up), fx = a.cx + Math.cos(w) * far, fy = a.cy + Math.sin(w) * far * mix(1, 0.86, up) - 20 * up, down = a.dealt ? clamp((a.t - q.wait2) / 0.15) : 0
        // flung over its bed, then driven straight down into it
        if (down > 0) q.from ??= [fx, fy]
        const [x, y] = q.from ?? [fx, fy], e = ease(down / 0.7)
        l.x = mix(x, X(q.i), e) - X(q.i); l.y_ = mix(y, Y(q.i), e) - Y(q.i); l.z = q.high * up * (1 - down ** 4); l.roll = (up * a.t * 22 * q.rate) * (1 - down ** 2); l.slide = time + 1
        if (down >= 1) { q.done = true; l.x = l.y_ = l.z = l.roll = 0; l.slide = time; l.turn = [0, 0, 0, 1]; l.spin = [between(-9, 9), between(-9, 9), between(-4, 4)]; impact(q.i, 0.95); a.landed++ }
      }
      if (a.t < SET + 0.05) for (let n = 0; n < 12; n++) addWhirlDust(a.cx, a.cy, decor() * TAU, between(40, 340), between(13, 22), between(3, 9), decor() < 0.3 ? tint(a.kind) : C_SNOW4, between(0.2, 0.45))
      jolt = Math.max(jolt, 0.35 * Math.min(1, a.t * 4)); wind += 4 * dt
      if (a.landed < a.lot.length || a.t < SET + 0.05) return
      rubble.storm = null; jolt = 1.25; hold = 0.04; spray(a.x, a.y, 40, 820, tint(a.kind)); rubble.scatter({ mesh: a.l.mesh, kind: a.kind }, a.size, a.x, a.y - upper, a.z, a.turn); rings.push({ x: a.cx, y: a.cy, radius: 30, light: 0.9 }); return true
    },
    draw(a, show) { const [x, y, w] = seen({ x: a.x, y: a.y - upper, z: a.z * 0.6 }); show.piece({ mesh: a.l.mesh, kind: a.kind, id: a.l.id, x, y, z: a.z, size: a.size * w * (a.on ? 1 + 0.4 * ease(a.t * 5) : 1), turn: a.turn, glow: 0.25 }) },
  },
  hush: {
    ARM: 0.6, // seconds for each of its six arms
    begin(a) { a.left = 6; a.level = 0; a.kick = 0; a.moves = 0; a.x0 = a.x; a.y0 = a.y; say('hush', { long: 6 * this.ARM }) },
    tick(a, dt) {
      a.level = Math.min(1, a.level + dt * 5); a.kick *= Math.exp(-9 * dt); const u = ease(a.t / 0.3); a.x = mix(a.x0, 556, u); a.y = mix(a.y0, upper * 0.44, u); a.z = 100 + 120 * Math.sin(Math.PI * u)
      if (a.t < 0.3) return
      const was = Math.ceil(a.left); a.left -= dt / this.ARM; if (Math.ceil(a.left) < was) { const k = Math.ceil(a.left), q = -Math.PI / 2 + (k * TAU) / 6; say(k ? 'tick' : 'free', { n: 6 - k }); const ink = tint(a.kind); for (let n = 0; n < 16; n++) { const t = between(20, 100); addDust(a.x + Math.cos(q) * t, a.y + Math.sin(q) * t, between(-60, 60), between(-60, 60), 0, between(3, 9), ink, 0, between(0.02, 0.05)) } }
      if (a.left > 0 || looks.some(l => l.trip)) return
      released = a.moves > 0; jolt = 0.9; hold = 0.05; shine = 0.6; spray(a.x, a.y, 40, 460, tint(a.kind)); view.free(a.l.mesh); return true
    },
    draw(a, show) {
      if (!a.on || a.t < 0.15) return show.piece({ mesh: a.l.mesh, kind: a.kind, id: a.l.id, x: a.x, y: a.y, z: a.z, size: a.size * (1 + (a.on ? a.t : 0)), turn: a.turn, glow: 0.3 })
      const size = 104 * ease(a.t / 0.3); show.piece({ mesh: parts.heart, kind: a.kind, id: 3, x: a.x, y: a.y, z: a.z, size, turn: HUSH_TURN, glow: 0.3 })
      for (let k = 0; k < 6; k++) { const v = clamp(a.left - k, 0, 1); if (v > 0) show.piece({ mesh: parts['arm' + k], kind: a.kind, id: 3, x: a.x, y: a.y, z: a.z, size: size * (0.55 + 0.45 * ease(v * 3)), turn: HUSH_TURN, glow: 0.08 + 0.5 * (1 - v) * (v < 1), alpha: ease(v * 4) }) }
    },
  },
  fault: {
    begin(a) { a.i = looks.indexOf(a.l); a.tree = treeOf(a.i); a.step = 0; a.next = 0; a.lines = [] ; a.l.shiver = 2 },
    tick(a, dt) {
      const all = a.tree
      while (a.step < all.length && a.t >= a.next) { const { i, from } = all[a.step], x = X(from), y = Y(from); a.lines.push({ ...jag(from, i), at: a.t, i }); crack(i, 1, (x - X(i)) * 0.5, (y - Y(i)) * 0.5, 0.035, 9); looks[i].shiver = 2.6; if (!looks[i].special) { looks[i].dying = looks[i].held = true } move(looks[i], { glow: 0.25 }, 0.15); say('fissure', { x: colOf(i), n: a.step }); spray(X(i), Y(i), 4, 160, C_SNOW); a.step++; a.next = a.t + 0.05 * 0.86 ** a.step + 0.008; jolt = Math.min(0.6, jolt + 0.07); buzz(6) }
      if (a.step < all.length) return
      a.end ??= a.t; if (a.t < a.end + 0.17) return // silence
      const cells = [a.i, ...all.map(q => q.i)]; for (const i of cells) looks[i].dying = looks[i].held = false
      a.l.special = null; hold = 0.07; jolt = 1.25; say('quake', { x: colOf(a.i), n: cells.length }); buzz([80, 30, 60]); drop(take(cells, 1.3)); shine = Math.max(shine, 0.5); for (const q of cells.filter((_, k) => k % 3 === 0)) rings.push({ x: X(q), y: Y(q), radius: 15, light: 0.8 }); return true
    },
    draw(a, show) { if (a.on) for (const q of a.lines) lightLine(show, q, clamp((a.t - q.at) / 0.045), a.end && a.t > a.end + 0.08 ? 0.35 : 1.5, 13) },
  },
  bloom: {
    begin(a) {
      bud.start(0, 0); a.scale = 1.12; a.tilt = decor() < 0.5 ? 0 : TAU / 12; a.tiltM = turnMatrix(0, 0, a.tilt); a.cells = []; a.n = 0; a.cx = a.x; a.cy = a.y; a.reach = 0
      for (let arm = 0; arm < 6; arm++) for (const d of [1.12, 2.15, 3.15]) { const q = a.tilt + (arm * TAU) / 6, x = Math.round((a.x - LEFT) / CELL - 0.5 + Math.cos(q) * d), y = Math.round((a.y - upper) / CELL - 0.5 + Math.sin(q) * d), i = y * N + x; if (x >= 0 && y >= 0 && x < N && y < N && !a.cells.some(c => c.i === i)) a.cells.push({ i, far: Math.hypot(X(i) - a.x, Y(i) - a.y) }) }
      a.cells.sort((p, q) => p.far - q.far); say('grow', { x: colOf(a.i) })
    },
    tick(a, dt) {
      a.reach = Math.min(FULL, a.reach + 1050 * ease(a.t / 0.15) * dt); bud.goal = bud.reach = a.reach; bud.speed = 0; bud.tick(dt * 70)
      a.z += (34 - a.z) * Math.min(1, dt * 16); a.turn = ID_TURN; a.glow = 0.3
      while (a.n < a.cells.length && a.cells[a.n].far < a.reach * a.scale) { const { i } = a.cells[a.n++], l = looks[i]; if (l.special || l.dying || l.gone) continue; if (l.kind !== a.kind) { l.was = l.kind; l.dye = 0; l.kind = a.kind; board[i] = a.kind; move(l, { dye: 1 }, 0.15) } l.shiver = 2; l.glow = 0.7; move(l, { glow: 0 }, 0.35, 0.03); rings.push({ x: X(i), y: Y(i), radius: 8, light: 0.5 }); spray(X(i), Y(i), 9, 240, tint(a.kind), { fall: 120 }); say('bud', { x: colOf(i), n: a.n }) }
      if (a.reach < FULL) return
      a.end ??= a.t; if (a.t < a.end + 0.16) return
      const ink = tint(a.kind, 0.45)
      for (let k = 0; k < 150; k++) { const q = a.tilt + (((decor() * 6) | 0) * TAU) / 6 + between(-0.16, 0.16), r = between(20, 300); addDust(a.x + Math.cos(q) * r, a.y + Math.sin(q) * r, Math.cos(q) * between(20, 260), Math.sin(q) * between(20, 260) - 40, 420, between(3, 10), ink, 0, between(0.4, 1.2)) }
      say('shatter', { chain: Math.max(4, chain), cells: [1, 3, 5] }); jolt = 1.1; view.clear(bud.grove)
      // the great crystal bursts into splinters along its arms
      for (let k = 0; k < 18; k++) { const q = a.tilt + (k % 6) * TAU / 6, r = 55 + 85 * ((k / 6) | 0); rubble.chip(a.kind, 6, 56, 18, a.x + Math.cos(q) * r, a.y - upper + Math.sin(q) * r, 40, Math.cos(q) * 330, Math.sin(q) * 330 - 160, 260, 380, 200) }
      rubble.scatter({ mesh: a.l.mesh, kind: a.kind }, a.size, a.x, a.y - upper, a.z, a.turn); return true
    },
    draw(a, show) {
      show.piece({ mesh: a.l.mesh, kind: a.kind, id: a.l.id, x: a.x, y: a.y, z: a.z + (a.on ? 10 : 0), size: a.size, turn: a.turn, glow: a.glow })
      if (a.on) show.grove({ grove: bud.grove, kind: a.kind, x: a.x, y: a.y, z: 30, scale: a.scale, turn: a.tiltM, clock: bud.clock, reach: bud.reach, sink: BLOOM_SINK, alpha: 1, glow: a.end ? 0.8 * ease((a.t - a.end) / 0.16) ** 2 : 0 })
    },
  },
}
const crackAhead = (i, dir) => { const j = i + dir; if (beside[i].includes(j)) crack(j, 0.7, -dir * 40, 0, 0.06, 0.4) }
// how many waves an arrangement sets off
function wavesOf(kind) { for (let i = 0; i < CELLS; i++) whirlTmp[i] = kind[i]; return fastWaves(whirlTmp) }
// Where a fault would run from cell i: through old ice, nearest first
const OLD = 0.55, FARTHEST = 13
function treeOf(i) {
  const out = [], seen = new Set([i]), queue = [i]
  while (queue.length && out.length < FARTHEST) { const from = queue.shift(); for (const j of beside[from]) { if (seen.has(j) || out.length >= FARTHEST) continue; const l = looks[j]; if (l.dying || l.y || l.trip || (ices[j].ice < OLD && from !== i)) continue; seen.add(j); out.push({ i: j, from }); queue.push(j) } }
  return out
}
// a jagged line between two cells, always the same one
function jag(from, to) { const r = makeRandom(from * 53 + to * 7 + 1), pts = [], dx = X(to) - X(from), dy = Y(to) - Y(from); for (let k = 0; k <= 6; k++) { const t = k / 6, off = k && k < 6 ? (r() - 0.5) * 26 : 0; pts.push([X(from) + dx * t - (dy / CELL) * off, Y(from) + dy * t + (dx / CELL) * off]) } return { pts } }
function lightLine(show, { pts }, far, light, wide) { for (let k = 0; k < 6; k++) { const v = clamp(far * 6 - k); if (v) { const [x, y] = pts[k], [p, q] = pts[k + 1]; show.beam(x, y, mix(x, p, v), mix(y, q, v), wide, C_FAULT, light, 0) } } }

// ---- a match freezes together into a special
let bloomed = false, fusing = [], named = { text: '', at: -9 }, released = false
const fuse = (l, i, into) => { l.gone = true; fusing.push({ l, x: X(i) + l.x, y: Y(i) + l.y, into, at: time, span: 0.15, turn: turnOf(l) }) }
function born(l, i, name) {
  bloomed ||= name === 'bloom'
  const s = newSpecial(l.kind, name, { swell: 0, slide: time + 0.24, landed: time }); looks[i] = s; view.free(l.mesh); move(s, { swell: 1 }, 0.2, 0.05); s.glow = 0.9; move(s, { glow: 0 }, 0.4, 0.15)
  later(0.15, () => { const at = looks.indexOf(s); if (at < 0) return; const y = Y(at) + s.y; spray(X(at), y, 26, 380, tint(s.kind)); rings.push({ x: X(at), y, radius: 10, light: 0.9 }); say('born', { x: colOf(at), n: 0 }); jolt = Math.min(1, jolt + 0.3) })
  named = { text: NAMES[name], at: time + 0.12 }; return s
}
// What lives around one that waits in the wall. The crystal itself is still.
function idle(l, i, show) {
  const x = X(i), y = Y(i) + l.y + l.hop, t = air + l.id; show.dot(x, y, CELL * 1.55, 1, tint(l.kind, 0.15), 0.34 + 0.08 * Math.sin(t * 2)); if (l.y || l.trip || l.dying) return
  if (l.special === 'ball') for (let k = 0; k < 4; k++) { const u = (t * 0.45 + k / 4) % 1; show.dot(x + Math.sin(k * 2.4 + t) * 34, y - 38 + u * 80, 7, 0, C_WHITE, Math.sin(Math.PI * u) * 0.9) }
  if (l.special === 'bloom') { const c = tint(l.kind, 0.6); for (let k = 0; k < 5; k++) { const u = (t * 0.3 + k / 5) % 1, a = k * 2.5 + l.id; show.dot(x + Math.cos(a + u) * 40 * u, y + Math.sin(a + u) * 20 * u - 34 * u, 8, 0, c, Math.sin(Math.PI * u)) } }
  if (l.special === 'whirl') for (let k = 0; k < 9; k++) { const a = -t * 3.2 + (k % 3) * (TAU / 3) + ((k / 3) | 0) * 0.2; show.dot(x + Math.cos(-a) * 45, y + Math.sin(-a) * 45, 9 - 2.4 * ((k / 3) | 0), 0, C_WHITE, 0.9 - 0.27 * ((k / 3) | 0)) }
  if (l.special === 'sun') { const u = 0.7 + 0.3 * Math.sin(t * 1.4); show.beam(x - 190, y - 236, x - 4, y - 5, 26, C_SUN7, 0.24 * u, 2); show.beam(x + 12, y + 15, x + 58, y + 72, 30, C_WHITE, 0.3 * u, 3); show.beam(x - 39, y - 12, x + 21, y - 12, 5, C_SUN8, 0.9 * u, 4); show.beam(x - 9, y - 42, x - 9, y + 18, 5, C_SUN8, 0.9 * u, 4) }
  if (l.special === 'hush') { const n = Math.floor(t), a = (n * TAU) / 12 - Math.PI / 2, u = t - n; for (let k = 0; k < 3; k++) { const b = a - (k * TAU) / 12; show.dot(x + Math.cos(b) * 47, y + Math.sin(b) * 47, 15 - 3 * k, 0, C_WHITE, HUSH_A[k] * (k ? 1 : Math.min(1, u * 8))) } }
  if (l.special === 'fault') { l.tree ??= []; if (!(((clock * 60) | 0) % 12)) l.tree = treeOf(i).map(q => jag(q.from, q.i)); const u = 0.3 + 0.12 * Math.sin(t * 2.6); for (const q of l.tree) lightLine(show, q, 1, u, 7); show.dot(x + 6, y - 5, 46, 1, C_FAULT2, 0.7) }
}
