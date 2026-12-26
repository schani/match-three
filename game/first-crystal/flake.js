// The great crystal. Its six arms lengthen, and wherever a tip has passed, side branches sprout.
// What sprouts records the run: short chains leave broad plates, long chains leave ferns.
const FULL = 290 // reach of a finished crystal, in its own units

const CORE = 29 // the clear hexagon in the middle

// One blade as triangles: station along it, side, height, unused; distances to its hard edges (3).
function unitBlade() {
  const section = [[-1, 0.3], [-0.34, 1], [0.34, 1], [1, 0.3], [1, -0.3], [0.34, -1], [-0.34, -1], [-1, -0.3]], wide = [0.55, 1, 0.8, 0], out = []
  const tri = (p, hard, outward) => { const n = cross(minus(p[1], p[0]), minus(p[2], p[0])), t = [0, 1, 2]; if (dot(n, outward) < 0) t.reverse(); t.forEach((v, k) => out.push(...p[v], 0, ...t.map((e, j) => (hard[e] ? +(j === k) : 1)))) }
  const at = (r, i) => [r, section[i][0] * wide[r], section[i][1] * (wide[r] ? 0.35 + 0.65 * wide[r] : 0)]
  section.forEach((_, i) => {
    const j = (i + 1) % section.length, outward = [0, section[i][0] + section[j][0], section[i][1] + section[j][1]]
    for (let r = 0; r < 2; r++) { const q = [at(r, i), at(r, j), at(r + 1, j), at(r + 1, i)]; tri([q[0], q[1], q[2]], [r === 1, false, false], outward); tri([q[0], q[2], q[3]], [r === 1, true, false], outward) }
    tri([at(2, i), at(2, j), [3, 0, 0]], [true, true, true], outward)
    if (i > 0 && i < section.length - 1) tri([at(0, 0), at(0, i), at(0, j)], [true, false, false], [-1, 0, 0])
  })
  return new Float32Array(out)
}

// What a crystal becomes depends on the cloud it falls through.
//   arms: [angle in sixths of a turn, share of full length]. angle: how far side branches lean from their arm.
//   long, width, gap: side branches when chains are [short, long]. twigs: how much they branch again. blocks: broad plates around the core.
const six = share => [0, 1, 2, 3, 4, 5].map(i => [i, share])
const SPECIES = [
  { name: 'fern', arms: six(1), angle: 1.047, long: [0.5, 0.8], width: [6.5, 3.6], gap: [18, 14], twigs: 1, blocks: 2, core: 0 },
  { name: 'lace', arms: six(1), angle: 2.0944, long: [1, 1], width: [3.6, 2.8], gap: [30, 21], twigs: 0, exact: true, blocks: 0, core: 1 },
  { name: 'paddles', arms: six(1), angle: 1.047, long: [0.36, 0.5], width: [15, 10], gap: [34, 27], twigs: 0, tip: 0.6, blocks: 1, core: 0 },
  { name: 'twelve', arms: [...six(1), ...six(0.66).map(([a, l]) => [a + 0.5, l])], angle: 0.8, long: [0.24, 0.34], width: [4.4, 2.8], gap: [16, 11], twigs: 0, blocks: 0, core: 2 },
  { name: 'arrows', arms: six(1), angle: 2.2, long: [0.3, 0.42], width: [6.4, 4.2], gap: [15, 11], twigs: 0, blocks: 0, core: 1 },
  { name: 'trident', arms: [[0, 1], [2, 1], [4, 1], [1, 0.42], [3, 0.42], [5, 0.42]], angle: 0.95, long: [0.62, 0.92], width: [7, 3.8], gap: [21, 15], twigs: 1, blocks: 1, core: 0 },
  { name: 'needles', arms: six(1), angle: 0.62, long: [0.24, 0.34], width: [2.6, 1.9], gap: [8, 6], twigs: 0, loose: 0.3, blocks: 0, core: 2 },
]
// The hearts of those crystals, one unit across
function cutCores() {
  const cut = (seed, shape) => { const s = sculptor(makeRandom(seed)); shape(s); return finish(s.out) }, corners = n => Array.from({ length: n }, (_, i) => turned((i * TAU) / n)), X = [1, 0, 0], Y = [0, 1, 0]
  return [
    cut(8, s => s.plate(corners(6), { steps: 9, thick: 0.1, relief: 0.03, chips: 0.02, rime: 0, spokes: [] })),
    cut(9, s => { for (const [r, w] of [[0.94, 0.09], [0.6, 0.07]]) corners(6).forEach((p, i, all) => { const q = all[(i + 1) % 6]; s.beam([p[0] * r, p[1] * r, 0], [q[0] * r, q[1] * r, 0], w, 0.1); s.beam([0, 0, 0], [p[0], p[1], 0], 0.07, 0.09) }); s.slab([0, 0, 0], X, Y, corners(6).map(p => p.map(c => c * 0.3)), { t: 0.16 }) }),
    cut(10, s => { s.slab([0, 0, 0], X, Y, corners(12).map(p => p.map(c => c * 0.95)), { t: 0.12 }); s.slab([0, 0, 0.12], X, Y, corners(6).map(p => p.map(c => c * 0.5)), { t: 0.12 }) }),
  ]
}

function makeFlake(view, random) {
  const some = (a, b) => a + random() * (b - a), grove = view.grove()
  const flake = { grove, clock: 0, reach: 0, goal: 0, speed: 0, wild: 0.1, kind: null }
  let next = 0, planted = [], bag = []
  // x y z direction, length width height tip, birth duration arm lift
  const sprout = (x, y, z, a, l, w, h, tip, birth, life, arm = 0, lift = 0) => planted.push(x, y, z, a, l, w, h, tip, birth, life, arm, lift)
  const node = d => {
    const k = flake.kind, wild = clamp(flake.wild + some(-0.15, 0.15)), t = flake.clock, pick = ([a, b]) => mix(a, b, wild), length = k.exact ? 1 : pick(k.long) * some(0.75, 1.15), slow = mix(6, 8, wild) * some(0.85, 1.15), width = pick(k.width) * some(0.75, 1.25), high = 2.6 + width * 0.1
    const twigs = []
    if (k.twigs) for (let q = 0.24; q < 0.88; q += mix(0.24, 0.13, wild) * some(0.8, 1.2)) twigs.push([q, some(0.7, 1)])
    for (const [sixth, share] of k.arms) for (const side of [-1, 1]) {
      const a = sixth * TAU / 6, b = a + side * (k.angle + some(-0.015, 0.015) + (k.loose ? some(-k.loose, k.loose) : 0)), far = d * share, l = Math.max(5, k.exact ? far * 0.53 : Math.min(far * 0.95, length * (far + 12) * some(0.8, 1.12))), x = Math.cos(a) * far, y = Math.sin(a) * far, z = k.exact ? 0 : some(-2.5, 2.5), lift = k.exact ? 0 : some(-0.06, 0.06) + (k.loose ? some(-0.3, 0.3) : 0), wait = some(0, 0.5)
      if (far < CORE + 6) continue
      if (k.exact) sprout(x, y, 0, a + side * 1.047, Math.min(far * 0.3, some(15, 24)), width * 1.7, 2.6, 1, t + 2 + wait, 5)
      sprout(x, y, z, b, l, Math.min(width, l * 0.3), high, k.tip ?? 1.15, t + wait, slow, 0, lift)
      for (const [u, w] of twigs) for (const g of [-1, 1]) { if (random() < 0.2 || l < 30) continue; const q = u * l, at = 1 - (1 - Math.min(0.97, u)) ** (1 / 2.2); sprout(x + Math.cos(b) * q, y + Math.sin(b) * q, z + q * lift, b + g * 1.0472, Math.min(q * 0.5, some(8, 17), (l - q) * 0.6 + 3) * some(0.85, 1.1), mix(3.2, 1.7, wild) * w, 1.7, 1.2, t + wait + at * slow, some(2.6, 4.2), 0, some(-0.06, 0.06)) }
    }
  }
  flake.start = (grown = 0, kind) => {
    // every species has its turn before one comes back
    if (!bag.length) bag = SPECIES.map(s => [random(), s]).sort((a, b) => a[0] - b[0]).map(s => s[1]).filter(s => s !== flake.kind)
    flake.kind = kind == null ? bag.pop() : SPECIES[kind]; if (kind != null) bag = bag.filter(s => s !== flake.kind)
    view.clear(grove); flake.reach = 0; flake.speed = 0; flake.goal = 60; next = CORE + 12; planted = []; flake.wild = some(0, 0.5); flake.born = flake.clock
    for (const [sixth, share] of flake.kind.arms) { const a = sixth * TAU / 6; sprout(Math.cos(a) * CORE * 0.9, Math.sin(a) * CORE * 0.9, 0, a, share, share < 1 ? 4.4 : 6, 5.5, 3.4, flake.clock, 0.5, 1) }
    for (let i = 0; i < 6; i++) for (let k = 0; k < flake.kind.blocks; k++) { const a = (i + 0.5) * TAU / 6; sprout(Math.cos(a) * (CORE * 0.84 + k * 9), Math.sin(a) * (CORE * 0.84 + k * 9), k ? -1.6 : 1.6, a, 21 + k * 4, 15.5 - k * 2, 2.4, 0.2, flake.clock + 1.5 + k, 5) }
    if (grown) { flake.goal = grown; while (flake.reach < grown - 1) flake.tick(0.05); flake.tick(5) }
  }
  // `chain` waves in a row feed the crystal. It takes its time to grow.
  flake.feed = chain => { flake.goal = Math.min(FULL, flake.goal + 3 + Math.min(8, chain) * 1.1); flake.wild = mix(flake.wild, clamp((chain - 1) / 5), 0.35) }
  flake.tick = dt => {
    flake.clock += dt
    const pull = clamp((flake.goal - flake.reach) * 0.55, 0, 15); flake.speed += (pull - flake.speed) * Math.min(1, dt * 1.4); flake.reach = Math.min(FULL, flake.reach + flake.speed * dt)
    while (next < flake.reach + CORE * 0.9 - 5) { node(next); next += mix(...flake.kind.gap, flake.wild) * (flake.kind.exact ? 1 : some(0.85, 1.15)) }
    if (planted.length) { view.plant(grove, planted); planted.length = 0 }
  }
  return flake
}
