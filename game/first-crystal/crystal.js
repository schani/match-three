// Cuts ice into meshes. Every crystal is built from its own random numbers, so no two are alike.
// A vertex is: position (3), distance to each hard edge of its face (3), the way its face looks (3), then: which piece it breaks off with, its splinter's dice,
// frost, and how deep in a hollow it lies.
// It all sits in one function so that a worker can be handed a copy.
function crystalKit() {
const FLOATS = 13, RAW = 9
const TAU = Math.PI * 2
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t) }
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

function sculptor(random) {
  const out = []
  let part = 0, dice = 0, frost = 0
  const s = { out, random, some: (a, b) => a + random() * (b - a) }
  // a part never breaks; its splinters differ a little
  s.part = () => { part++ }
  s.splinter = (at, rime = 0) => { dice = random(); frost = rime }
  // A flat face, turned so that it looks along `outward`. `soft` lists the edges that shouldn't show.
  s.face = (pts, outward, soft) => {
    const n = pts.length, p0 = pts[0], p1 = pts[1], p2 = pts[2]
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2]
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2]
    const flip = (ay * bz - az * by) * outward[0] + (az * bx - ax * bz) * outward[1] + (ax * by - ay * bx) * outward[2] < 0
    const s0 = !soft || soft.indexOf(0) < 0, sn = !soft || soft.indexOf(n - 1) < 0
    for (let i = 1; i < n - 1; i++) {
      let a = p0, b = pts[i], c = pts[i + 1]
      let ha = !soft || soft.indexOf(i) < 0, hb = i + 1 === n - 1 && sn, hc = i === 1 && s0
      if (flip) { const t = b; b = c; c = t; const h = hb; hb = hc; hc = h }
      out.push(
        a[0], a[1], a[2], 1, hb ? 0 : 1, hc ? 0 : 1, part, dice, frost,
        b[0], b[1], b[2], ha ? 0 : 1, 1, hc ? 0 : 1, part, dice, frost,
        c[0], c[1], c[2], ha ? 0 : 1, hb ? 0 : 1, 1, part, dice, frost,
      )
    }
  }
  // A long crystal from `o` along `d`: narrow at the root, widest at the shoulder, ending in a point.
  s.blade = (o, d, up, { l, w, h = w, rim = 0.35, root = 0.45, belly = 0.55, tip = 1.1, shoulder = 0.85, ridge = 0, rime = 0 }) => {
    d = unit(d); const side = unit(cross(up, d)), u = cross(d, side), at = (t, a, b) => o.map((c, i) => c + d[i] * t + side[i] * a + u[i] * b)
    s.part(); s.splinter(at(l * 0.5, 0, 0), rime)
    const section = ridge ? [[-1, rim], [-ridge, 1], [ridge, 1], [1, rim], [1, -rim], [ridge, -1], [-ridge, -1], [-1, -rim]] : [[-1, rim], [0, 1], [1, rim], [1, -rim], [0, -1], [-1, -rim]]
    const tipAt = Math.max(l * 0.5, l - w * tip), rings = [[0, root], [Math.min(l * belly, tipAt * 0.8), 1], [tipAt, shoulder], [l, 0]].map(([t, k]) => section.map(([a, b]) => at(t, a * w * k, b * h * (k ? 0.4 + 0.6 * k : 0))))
    for (let r = 0; r < 3; r++) section.forEach((_, i) => { const j = (i + 1) % section.length, mid = section[i].map((c, k) => (c + section[j][k]) / 2), outward = side.map((c, k) => (c * mid[0]) / w + (u[k] * mid[1]) / h); s.face(r < 2 ? [rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]] : [rings[r][i], rings[r][j], rings[3][0]], outward, r < 2 ? [2, ...(r ? [0] : [])] : []) })
    s.face(rings[0], d.map(c => -c))
  }
  // Rings around an axis. Each ring is [radius, height along the axis].
  s.lathe = (axis, u, v, sides, turn, rings, inward = false, rime = 0) => {
    const p = (i, [r, z]) => { const a = turn + (i / sides) * TAU, c = Math.cos(a) * r, d = Math.sin(a) * r; return axis.map((x, k) => x * z + u[k] * c + v[k] * d) }
    s.part(); for (let i = 0; i < sides; i++) {
      s.splinter(p(i + 0.5, [rings[0][0] * 0.7, (rings[0][1] + rings[rings.length - 1][1]) / 2]), rime)
      for (let r = 0; r + 1 < rings.length; r++) {
        const a = rings[r], b = rings[r + 1], m = p(i + 0.5, [b[1] - a[1], a[0] - b[0]]), outward = m.map(c => (inward ? -c : c)), q = [p(i, a), p(i + 1, a), p(i + 1, b), p(i, b)]
        if (a[0] < 1e-4) s.face([q[0], q[2], q[3]], outward, [0, 2]); else if (b[0] < 1e-4) s.face([q[0], q[1], q[2]], outward, [1, 2]); else s.face(q, outward)
      }
    }
  }
  // A thin plate with a terraced face, cut into one sector per side.
  s.plate = (corners, { steps, thick, relief, chips, spokes = corners.map((_, i) => i), spoke = 0.022, rime = 14 }) => {
    s.part(); const n = corners.length, reach = corners.map(c => Math.hypot(...c))
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % n], m = 5, cut = [], levels = [[0, thick * s.some(0.75, 1)]]
      let r = s.some(0.1, 0.2), up = true
      while (r < 0.8) { levels.push([r, levels[levels.length - 1][1]]); r += s.some(0.006, 0.018); levels.push([r, clamp(levels[levels.length - 1][1] + (up ? -1 : 1) * relief * s.some(0.3, 1.1), thick * 0.35, thick * 1.3)]); up = random() < 0.45; r += s.some(0.5, 1.5) / steps }
      levels.push([0.88, levels[levels.length - 1][1]])
      const p = (k, v, z) => [mix(a[0], b[0], v) * k, mix(a[1], b[1], v) * k, z]
      for (let k = 0; k <= m; k++) cut.push([k === 0 || k === m ? k / m : (k + s.some(-0.3, 0.3)) / m, k === 0 || k === m ? 1 : 1 - (random() < 0.6 ? s.some(0, 1) * chips : 0)])
      s.splinter(p(0.6, 0.5, 0))
      for (let j = 0; j + 1 < levels.length; j++) { const [k0, z0] = levels[j], [k1, z1] = levels[j + 1]; s.face(j ? [p(k0, 0, z0), p(k0, 1, z0), p(k1, 1, z1), p(k1, 0, z1)] : [[0, 0, z0], p(k1, 1, z1), p(k1, 0, z1)], [0, 0, 1], j ? [1, 3, ...[0, 2].filter(() => random() < 0.62)] : [0, 2]) }
      s.face([[0, 0, -thick], p(0.9, 1, -thick * 0.7), p(0.9, 0, -thick * 0.7)], [0, 0, -1], [0, 2])
      const z = levels[levels.length - 1][1], mid = p(1, 0.5, 0)
      for (let k = 0; k < m; k++) {
        const [v0, r0] = cut[k], [v1, r1] = cut[k + 1]
        s.splinter(p(0.95, (v0 + v1) / 2, 0))
        s.face([p(0.88, v0, z), p(0.88, v1, z), p(r1, v1, thick * 0.25), p(r0, v0, thick * 0.25)], [mid[0], mid[1], 0.4], [1, 3])
        s.face([p(r0, v0, thick * 0.25), p(r1, v1, thick * 0.25), p(r1, v1, -thick * 0.3), p(r0, v0, -thick * 0.3)], mid, [1, 3])
        s.face([p(0.9, v0, -thick * 0.7), p(0.9, v1, -thick * 0.7), p(r1, v1, -thick * 0.3), p(r0, v0, -thick * 0.3)], [mid[0], mid[1], -0.4], [1, 3])
      }
    })
    for (const i of spokes) { const [x, y] = corners[i], l = reach[i]; s.blade([0, 0, thick * 0.7], [x, y, -thick * 0.5], [0, 0, 1], { l: l * 0.97, w: spoke * s.some(0.8, 1.2), h: thick * 0.6, root: 1, tip: 2 }) }
    s.lathe([0, 0, 1], [1, 0, 0], [0, 1, 0], 6, 0, [[0.07, thick * 0.8], [0.045, thick * 1.7], [0, thick * 1.9]])
    for (let k = 0; k < rime; k++) { const i = (random() * n) | 0, v = random(), a = corners[i], b = corners[(i + 1) % n], q = s.some(0.9, 1), x = mix(a[0], b[0], v) * q, y = mix(a[1], b[1], v) * q; if (y > 0.1 && random() < 0.7) continue; s.drift([x, y, thick * s.some(0, 0.6)], unit([b[0] - a[0], b[1] - a[1], 0]), 2 + random() * 7) }
  }
  // A speck of frozen snow.
  s.crumb = (at, r) => { s.part(); s.splinter(at, 1); const a = random() * TAU, ring = [0, 1, 2, 3].map(i => [at[0] + Math.cos(a + i * 1.571) * r * s.some(0.7, 1.4), at[1] + Math.sin(a + i * 1.571) * r * s.some(0.6, 1.1), at[2]]); for (const z of [1, -1]) ring.forEach((p, i) => { const q = ring[(i + 1) % 4], t = [at[0], at[1], at[2] + z * r]; s.face([p, q, t], minus([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, at[2] + z * r * 0.5], at)) }) }
  // Specks frozen together along an edge
  s.drift = (at, along, n) => { for (let k = 0; k < n; k++) { const t = s.some(-0.09, 0.09), q = 1 - Math.abs(t) * 7; s.crumb(at.map((c, i) => c + along[i] * t + s.some(-0.014, 0.014)), s.some(0.007, 0.012 + 0.014 * q)) } }
  // A flat piece of ice with a worn rim, a groove and a raised middle. `pts` is its convex outline in the plane of ex and ey.
  s.slab = (o, ex, ey, pts, { t, inset = 0.82, groove = 0.56, dome = 1 }) => {
    s.part(); const n = unit(cross(ex, ey)), mid = [0, 1].map(k => pts.reduce((sum, p) => sum + p[k], 0) / pts.length), at = (p, k, z) => { const x = mid[0] + (p[0] - mid[0]) * k, y = mid[1] + (p[1] - mid[1]) * k; return o.map((c, i) => c + ex[i] * x + ey[i] * y + n[i] * z) }
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], half = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], out2 = minus(at(half, 1, 0), at(half, 0, 0))
      s.splinter(at(half, 0.6, 0))
      s.face([at(p, 1, t * 0.3), at(q, 1, t * 0.3), at(q, 1, -t * 0.3), at(p, 1, -t * 0.3)], out2, [1, 3])
      for (const g of [1, -1]) {
        const up = n.map(c => c * g), rings = [[1, 0.3], [inset, 1], [groove + 0.07, 1], [groove, 0.62]]
        for (let r = 0; r < 3; r++) s.face([at(p, rings[r][0], g * t * rings[r][1]), at(q, rings[r][0], g * t * rings[r][1]), at(q, rings[r + 1][0], g * t * rings[r + 1][1]), at(p, rings[r + 1][0], g * t * rings[r + 1][1])], up, r === 1 ? [1, 3] : [1, 3, 0])
        s.face([at(p, groove, g * t * 0.62), at(q, groove, g * t * 0.62), at(p, 0, g * t * dome)], up)
      }
    })
  }
  // A straight beam between two points
  s.beam = (a, b, w, h = w, up = [0, 0, 1]) => { const d = minus(b, a); s.blade(a, d, up, { l: Math.hypot(...d), w, h, root: 0.9, belly: 0.4, shoulder: 0.95, tip: 0.5 }) }
  return s
}
const turned = (a, r = 1) => [Math.cos(a) * r, Math.sin(a) * r]

// A burst of needles through one center, each with a few splinters of its own.
function needles(s) {
  const n = 4, first = s.random() * TAU
  for (let i = 0; i < n; i++) {
    const a = first + (i + s.some(-0.24, 0.24)) * (Math.PI / n), z = s.some(-0.45, 0.45), d = unit([Math.cos(a), Math.sin(a), z])
    for (const k of [1, -1]) { const l = s.some(0.86, 1.06), dir = d.map(c => c * k); s.blade([0, 0, 0], dir, [0, 0, 1], { l, w: s.some(0.05, 0.07), h: 0.06, root: 1, belly: 0.2, shoulder: 0.5, tip: 5 }); barbs(s, dir, l, 2) }
  }
  for (let i = 0; i < 7; i++) { const a = first + s.random() * TAU, d = unit([Math.cos(a), Math.sin(a), s.some(-0.6, 0.8)]), l = s.some(0.5, 0.86); s.blade([0, 0, 0], d, [0, 0, 1], { l, w: s.some(0.026, 0.04), root: 1, belly: 0.2, shoulder: 0.5, tip: 6 }); barbs(s, d, l, 1) }
  for (let i = 0; i < 9; i++) { const a = s.random() * TAU, r = s.some(0.1, 0.75); s.crumb([Math.cos(a) * r, Math.sin(a) * r, 0.06], s.some(0.008, 0.02)) }
}
function barbs(s, d, l, n) { for (let k = 0; k < n; k++) { const t = l * s.some(0.35, 0.8), a = Math.atan2(d[1], d[0]) + (s.random() < 0.5 ? -1 : 1) * s.some(0.45, 0.8); s.blade(d.map(c => c * t), [...turned(a), d[2]], [0, 0, 1], { l: s.some(0.09, 0.24), w: 0.02, root: 1, tip: 5 }) } }
// A hollow six-sided column between two plates.
function column(s) {
  const axis = unit([s.some(-0.05, 0.05), -1, 0.36]), u = unit(cross(axis, [0, 0, 1])), v = cross(axis, u), turn = s.some(0.1, 0.95), r = s.some(0.23, 0.29), half = s.some(0.54, 0.62)
  s.lathe(axis, u, v, 6, turn, [[r, -half], [r, half]])
  const wall = r * s.some(0.62, 0.74), end = s.some(0.04, 0.12)
  s.lathe(axis, u, v, 6, turn, [[wall, -half], [wall * 0.86, -end], [0, -end * 0.4]], true); s.lathe(axis, u, v, 6, turn, [[0, end * 0.4], [wall * 0.86, end], [wall, half]], true)
  for (const k of [1, -1]) {
    const big = s.some(0.5, 0.6), t = s.some(0.045, 0.065), z = q => half * k + q * k
    const rings = [[0, z(t * 1.5)], [big * 0.5, z(t * 1.5)], [big * 0.56, z(t * 1.05)], [big * 0.84, z(t)], [big, z(0)], [big * 0.86, z(-t)], [r * 1.12, z(-t * 1.25)], [r, z(-t * 2.4)]]
    s.lathe(axis, u, v, 6, turn, k > 0 ? rings.reverse() : rings.map(q => q))
    for (let i = 0; i < 7; i++) { const a = s.random() * TAU, q = big * s.some(0.8, 1); s.crumb(axis.map((c, j) => c * z(t * 0.6) + u[j] * Math.cos(a) * q + v[j] * Math.sin(a) * q), s.some(0.012, 0.03)) }
  }
  for (let i = 0; i < 6; i++) s.crumb(axis.map((c, j) => c * s.some(-half, half) + u[j] * s.some(-r, r) + v[j] * r * 0.3), s.some(0.006, 0.013))
}
// A six-armed fern.
function fern(s) {
  const n = 5 + ((s.random() * 3) | 0), spread = s.some(0.95, 1.1), nodes = Array.from({ length: n }, (_, k) => { const t = 0.17 + (0.72 * (k + s.some(-0.2, 0.2))) / n; return { t, l: Math.max(0.05, Math.min(t * 0.92, (1 - t) * s.some(0.42, 0.66))) } })
  for (let arm = 0; arm < 6; arm++) {
    const a = -Math.PI / 2 + (arm * TAU) / 6 + s.some(-0.02, 0.02), l = s.some(0.94, 1.03), d = turned(a), z = s.some(-0.05, 0.05)
    s.blade([0, 0, 0], [...d, z], [0, 0, 1], { l, w: 0.05, h: 0.055, root: 1, belly: 0.4, shoulder: 0.6, tip: 2.5 })
    for (const { t, l: long } of nodes) for (const k of [-1, 1]) {
      const b = a + k * 1.047 * spread * s.some(0.94, 1.05), q = long * s.some(0.8, 1.15), o = [d[0] * t, d[1] * t, z * t]
      s.blade(o, [...turned(b), 0], [0, 0, 1], { l: q, w: 0.034, h: 0.036, root: 0.8, shoulder: 0.8, tip: 1.8 })
      if (q > 0.17) for (const f of [0.42, 0.7]) for (const g of [-1, 1]) if (s.random() < 0.7) s.blade([o[0] + Math.cos(b) * q * f, o[1] + Math.sin(b) * q * f, o[2]], [...turned(b + g * 1.0), 0], [0, 0, 1], { l: q * s.some(0.2, 0.36) * (1.3 - f), w: 0.022, h: 0.024, root: 0.8, tip: 1.6 })
      if (s.random() < 0.5) s.crumb([o[0] + Math.cos(b) * q, o[1] + Math.sin(b) * q, 0.03], s.some(0.012, 0.024))
    }
  }
  s.lathe([0, 0, 1], [1, 0, 0], [0, 1, 0], 6, 0, [[0, -0.012], [0.3, -0.008], [0.33, 0], [0.3, 0.008], [0, 0.012]])
  s.lathe([0, 0, 1], [1, 0, 0], [0, 1, 0], 6, 0, [[0.11, -0.05], [0.12, 0], [0.09, 0.07], [0, 0.09]])
}
function hexagon(s) {
  const corners = Array.from({ length: 6 }, (_, i) => turned(-Math.PI / 2 + (i * TAU) / 6 + s.some(-0.05, 0.05), s.some(0.8, 0.9)))
  s.plate(corners, { steps: s.some(6, 9), thick: 0.085, relief: 0.03, chips: 0.09, rime: 20 })
  for (let i = 0; i < 12; i++) { const a = s.random() * TAU, r = s.some(0.1, 0.7); s.crumb([Math.cos(a) * r, Math.sin(a) * r, 0.1], s.some(0.007, 0.016)) }
}
function triangle(s) {
  const cut = s.some(0.07, 0.15), size = s.some(0.98, 1.05), corners = []
  for (let i = 0; i < 3; i++) for (const k of [-1, 1]) corners.push(turned(Math.PI / 2 + (i * TAU) / 3 + k * cut + s.some(-0.02, 0.02), size * s.some(0.93, 1)))
  const low = corners.map(([x, y]) => [x * 0.93, (y - 0.0) * 0.9 - 0.12])
  s.plate(low, { steps: s.some(5, 7), thick: 0.095, relief: 0.036, chips: 0.06, spokes: [0, 2, 4], spoke: 0.02, rime: 16 })
  for (let i = 0; i < 8; i++) s.crumb([s.some(-0.4, 0.4), s.some(-0.45, 0.2), 0.1], s.some(0.007, 0.015))
}

// ---- ten more, after the shapes real snow takes
const SIX = [0, 1, 2, 3, 4, 5].map(i => -Math.PI / 2 + (i * TAU) / 6)
const petal = (l, w) => [[0, w * 0.35], [l * 0.5, w], [l * 0.82, w * 0.78], [l, 0], [l * 0.82, -w * 0.78], [l * 0.5, -w], [0, -w * 0.35]]
const ring = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => turned(turn + (i * TAU) / n, r))
const flat = (a, z = 0) => [[...turned(a), z], [...turned(a + Math.PI / 2), 0]]
const FACE = [[1, 0, 0], [0, 1, 0]]
const snow = (s, n, r, z = 0.08) => { for (let i = 0; i < n; i++) { const a = s.random() * TAU, q = r * Math.sqrt(s.random()); s.crumb([Math.cos(a) * q, Math.sin(a) * q, s.some(-z, z)], s.some(0.008, 0.02)) } }

// Six arms that end in broad plates
function paddles(s) {
  const w = s.some(0.17, 0.23), l = s.some(0.5, 0.6), t = 0.085
  s.slab([0, 0, 0], ...FACE, ring(6, s.some(0.27, 0.33), -Math.PI / 2), { t: 0.11 })
  for (const a of SIX) {
    const [ex, ey] = flat(a + s.some(-0.02, 0.02), s.some(-0.06, 0.06)), o = turned(a, 0.98 - l)
    s.blade([0, 0, 0], ex, [0, 0, 1], { l: 0.98, w: 0.05, h: 0.12, root: 1, tip: 2 })
    s.slab([...o, 0], ex, ey, petal(l, w * s.some(0.94, 1.06)), { t })
    for (const g of [-1, 1]) s.blade([...turned(a, 0.34), 0], [...turned(a + g * 1.047), 0], [0, 0, 1], { l: s.some(0.12, 0.17), w: 0.045, h: 0.05, root: 0.8 })
  }
  snow(s, 10, 0.9)
}
// Two six-armed crystals grown together
function twelve(s) {
  const knots = [s.some(0.42, 0.5), s.some(0.6, 0.66), s.some(0.78, 0.84)]
  for (let i = 0; i < 12; i++) {
    const long = i % 2 === 0, a = -Math.PI / 2 + (i * TAU) / 12 + s.some(-0.02, 0.02), z = long ? 0.05 : -0.05, l = long ? s.some(0.96, 1.03) : s.some(0.68, 0.76), d = [...turned(a), long ? 0.04 : -0.06]
    s.blade([0, 0, z], d, [0, 0, 1], { l, w: long ? 0.055 : 0.07, h: 0.06, root: 0.9, belly: 0.5, shoulder: 0.7, tip: long ? 2.2 : 1.3 })
    if (long) knots.forEach((t, k) => { for (const g of [-1, 1]) s.blade([...turned(a, t), z + t * 0.04], [...turned(a + g * 0.95), 0], [0, 0, 1], { l: [0.13, 0.17, 0.11][k] * s.some(0.85, 1.15), w: 0.032, h: 0.036, root: 0.8 }) })
  }
  s.slab([0, 0, 0], ...FACE, ring(12, 0.2), { t: 0.12 })
  snow(s, 8, 0.7)
}
// Open hexagons strung on six spokes
function lace(s) {
  const radii = [s.some(0.3, 0.36), s.some(0.58, 0.66), s.some(0.86, 0.92)]
  for (const a of SIX) {
    s.blade([0, 0, 0], [...turned(a), 0], [0, 0, 1], { l: 1.04, w: 0.045, h: 0.075, root: 1, tip: 2 })
    radii.forEach((r, k) => s.beam([...turned(a, r), 0], [...turned(a + TAU / 6, r), 0], [0.05, 0.045, 0.042][k], [0.07, 0.06, 0.05][k]))
    const m = turned(a + TAU / 12, radii[1] * 0.866)
    for (const g of [0, 1]) { const q = turned(a + (g * TAU) / 6, radii[2]); s.beam([...m, 0], [mix(m[0], q[0], 0.95), mix(m[1], q[1], 0.95), 0], 0.03, 0.04) }
  }
  s.slab([0, 0, 0], ...FACE, ring(6, 0.14, -Math.PI / 2), { t: 0.12 })
  snow(s, 14, 0.9)
}
// Arms fletched like arrows
function arrows(s) {
  const n = 4, first = s.some(0.26, 0.32), grow = s.some(0.9, 1.1)
  for (const a of SIX) {
    s.blade([0, 0, 0], [...turned(a), 0], [0, 0, 1], { l: 0.92, w: 0.05, h: 0.08, root: 1, tip: 2 })
    for (let k = 0; k < n; k++) for (const g of [-1, 1]) s.blade([...turned(a, first + 0.2 * k), 0], [...turned(a + g * 2.25), g * 0.12], [0, 0, 1], { l: [0.13, 0.2, 0.26, 0.24][k] * grow * s.some(0.94, 1.06), w: 0.062, h: 0.045, root: 1, belly: 0.3, shoulder: 0.8, tip: 1 })
    s.slab([...turned(a, 0.8), 0], ...flat(a), [[0, 0], [0.1, 0.075], [0.25, 0], [0.1, -0.075]], { t: 0.06 })
  }
  s.slab([0, 0, 0], ...FACE, ring(6, 0.17, 0), { t: 0.12 })
  snow(s, 10, 0.8)
}
// Three great lobes over three small ones
function trillium(s) {
  const w = s.some(0.32, 0.38), first = Math.PI / 2
  for (let i = 0; i < 3; i++) {
    const a = first + (i * TAU) / 3 + s.some(-0.03, 0.03), b = a + Math.PI
    s.slab([...turned(a, 0.05), 0.06], ...flat(a, 0.12), petal(s.some(0.9, 0.98), w), { t: 0.08, inset: 0.86, groove: 0.62 })
    s.blade([...turned(a, 0.1), 0.12], [...turned(a), 0.12], [0, 0, 1], { l: 0.72, w: 0.035, h: 0.07, root: 1, tip: 3 })
    s.slab([...turned(b, 0.05), -0.07], ...flat(b, -0.18), petal(s.some(0.62, 0.72), w * 0.55), { t: 0.065 })
    s.blade([...turned(b, 0.4), -0.1], [...turned(b), -0.18], [0, 0, 1], { l: 0.45, w: 0.04, h: 0.045, tip: 2 })
  }
  s.slab([0, 0, 0.06], ...FACE, ring(6, 0.2, Math.PI / 6), { t: 0.13 })
  snow(s, 14, 0.75, 0.12)
}
// Petals that cup toward the light, in two rings
function blossom(s) {
  const lift = s.some(0.24, 0.36), w = s.some(0.25, 0.29)
  for (const a of SIX) {
    s.slab([...turned(a, 0.1), -0.08], ...flat(a + s.some(-0.03, 0.03), lift), petal(0.88 * s.some(0.96, 1.04), w), { t: 0.055, inset: 0.86 })
    s.slab([...turned(a + TAU / 12, 0.06), 0.0], ...flat(a + TAU / 12, lift * 2.4), petal(0.5 * s.some(0.94, 1.06), w * 0.6), { t: 0.05 })
  }
  s.lathe([0, 0, 1], [1, 0, 0], [0, 1, 0], 6, 0, [[0, -0.16], [0.16, -0.08], [0.17, 0.08], [0.1, 0.2], [0, 0.24]])
  snow(s, 12, 0.8, 0.15)
}
// Two stars on one axle
function twin(s) {
  const gap = s.some(0.26, 0.33), half = s.some(0.4, 0.55)
  s.lathe([0, 0, 1], [1, 0, 0], [0, 1, 0], 6, 0, [[0, -gap - 0.1], [0.13, -gap - 0.04], [0.15, 0], [0.13, gap + 0.04], [0, gap + 0.1]])
  for (const k of [1, -1]) for (const a of SIX) {
    const b = a + (k > 0 ? 0 : half), l = (k > 0 ? 0.94 : 0.84) * s.some(0.96, 1.04), o = [0, 0, k * gap]
    s.blade(o, [...turned(b), k * 0.05], [0, 0, 1], { l, w: 0.085, h: 0.05, root: 0.7, belly: 0.6, shoulder: 0.85, tip: 1.2 })
    for (const g of [-1, 1]) s.blade([...turned(b, l * 0.45), k * gap], [...turned(b + g * 1.047), 0], [0, 0, 1], { l: l * s.some(0.2, 0.28), w: 0.05, h: 0.04, root: 0.8 })
  }
  for (const k of [1, -1]) s.slab([0, 0, k * gap], ...FACE, ring(6, 0.24, k > 0 ? 0 : half), { t: 0.06 })
}
// Hexagonal bullets shot out of one seed, in every direction
function rosette(s) {
  const dirs = [...SIX.map((a, i) => [...turned(a + s.some(-0.12, 0.12)), (i % 2 ? 0.2 : -0.2) + s.some(-0.08, 0.08)]), [0.15, 0.1, 1], [-0.1, -0.15, -1]]
  for (const [i, v] of dirs.entries()) {
    const d = unit(v), u = unit(cross(d, [0.3, 0.2, 0.93])), w = cross(d, u), l = (i > 5 ? 0.5 : 0.98) * s.some(0.92, 1.04), r = s.some(0.14, 0.18)
    s.lathe(d, u, w, 6, s.random(), [[0, 0], [r * 0.95, l * 0.5], [r, l * 0.8], [r * 0.7, l * 0.88], [r * 0.6, l * 0.86], [0, l]])
  }
  snow(s, 12, 0.7, 0.3)
}
// A ball of branches
function burr(s) {
  const dirs = SIX.map(a => [...turned(a), 0]); for (let i = 0; i < 6; i++) { const a = -Math.PI / 3 + (i * TAU) / 6; dirs.push([...turned(a, 0.72), i % 2 ? 0.72 : -0.72]) } dirs.push([0, 0, 1], [0, 0, -1])
  dirs.forEach((v, i) => {
    const d = unit(v.map(c => c + s.some(-0.06, 0.06))), l = (i < 6 ? 1 : 0.86) * s.some(0.92, 1.04), u = unit(cross(d, [0.31, 0.2, 0.93])), w = cross(d, u), up = u
    s.blade([0, 0, 0], d, up, { l, w: 0.045, h: 0.045, root: 1, tip: 3 })
    for (const t of [0.5, 0.7]) for (let k = 0; k < 4; k++) { const q = (k * TAU) / 4 + t, side = u.map((c, j) => c * Math.cos(q) + w[j] * Math.sin(q)); s.blade(d.map(c => c * l * t), d.map((c, j) => c * 0.55 + side[j]), d, { l: (t < 0.6 ? 0.2 : 0.15) * s.some(0.8, 1.2), w: 0.028, h: 0.028, root: 0.9 }) }
  })
  s.lathe([0, 0, 1], [1, 0, 0], [0, 1, 0], 6, 0.4, [[0, -0.15], [0.13, -0.06], [0.13, 0.06], [0, 0.15]])
}
// Arms that end in a ring with a jewel inside
function keyholes(s) {
  const r = s.some(0.19, 0.23), at = 0.97 - r
  for (const a of SIX) {
    const c = turned(a, at)
    s.blade([0, 0, 0], [...turned(a), 0], [0, 0, 1], { l: at - r * 0.75, w: 0.055, h: 0.08, root: 1, tip: 0.6 })
    ring(6, r, a).forEach((p, i, all) => { const q = all[(i + 1) % 6]; s.beam([c[0] + p[0], c[1] + p[1], 0], [c[0] + q[0], c[1] + q[1], 0], 0.042, 0.06) })
    s.slab([...c, 0], ...flat(a), ring(6, r * 0.42), { t: 0.08 })
    for (const g of [-1, 1]) s.blade([...turned(a, 0.3), 0], [...turned(a + g * 1.047), 0], [0, 0, 1], { l: s.some(0.15, 0.2), w: 0.04, h: 0.045, root: 0.8 })
  }
  s.slab([0, 0, 0], ...FACE, ring(6, 0.22, 0), { t: 0.12 })
  snow(s, 10, 0.9)
}
const DESIGNS = [['Paddle star', paddles], ['Lace', lace], ['Trillium', trillium], ['Rosette', rosette], ['Snow burr', burr], ['Blossom', blossom], ['Arrowhead', arrows], ['Twelve arms', twelve], ['Double star', twin], ['Keyhole', keyholes], ['Needles', needles], ['Column', column], ['Fern', fern], ['Plate', hexagon], ['Triangle', triangle]]
// Where a crystal comes apart: its heart, and for each of six sectors an inner and an outer piece. A part goes whole, with the piece its middle lies in.
const slotOf = (x, y) => { const r = Math.hypot(x, y); return r < 0.2 ? 0 : 1 + (Math.floor(Math.atan2(y, x) / (TAU / 6) + 6) % 6) + (r > 0.56 ? 6 : 0) }
const AROUND = Array.from({ length: 8 }, (_, k) => turned((k * TAU) / 8, 0.1))
const G = 44, high_ = new Float32Array(G * G), low_ = new Float32Array(G * G)
const AX = AROUND.map(p => p[0]), AY = AROUND.map(p => p[1])
const SCOS = new Float64Array(13), SSIN = new Float64Array(13)
for (let s = 0; s < 13; s++) { const a = s ? (((s - 1) % 6) + 0.5) * (TAU / 6) : 0; SCOS[s] = Math.cos(a); SSIN[s] = Math.sin(a) }
let fCap = 0, fArea, fVert, fNx, fNy, fNz, fOver
// The finished mesh, big faces first so that a prefix of it (`few` vertices) will do from afar, a shorter one (`least`) for splinters, and its pieces: middle, and reach outward, sideways and through.
function finish(raw) {
  const n = raw.length / RAW, px = [], py = [], pn = []
  high_.fill(-9); low_.fill(9)
  for (let i = 0; i < n; i++) {
    const o = i * RAW, rx = raw[o], ry = raw[o + 1], rz = raw[o + 2], id = raw[o + 6]
    if (pn[id] === undefined) { px[id] = rx; py[id] = ry; pn[id] = 1 } else { px[id] += rx; py[id] += ry; pn[id]++ }
    const gx = clamp(Math.floor((rx / 2.3 + 0.5) * G), 0, G - 1), gy = clamp(Math.floor((ry / 2.3 + 0.5) * G), 0, G - 1), g = gy * G + gx
    if (rz > high_[g]) high_[g] = rz; if (rz < low_[g]) low_[g] = rz
  }
  const slots = new Int8Array(pn.length)
  for (let i = 0; i < pn.length; i++) if (pn[i]) slots[i] = slotOf(px[i] / pn[i], py[i] / pn[i])
  const nf = (n / 3) | 0
  if (nf > fCap) { fCap = nf; fArea = new Float64Array(nf); fVert = new Int32Array(nf); fNx = new Float32Array(nf); fNy = new Float32Array(nf); fNz = new Float32Array(nf); fOver = new Float32Array(nf) }
  let count = 0, all = 0
  for (let i = 0; i < n; i += 3) {
    const o = i * RAW, x = raw[o], y = raw[o + 1], z = raw[o + 2]
    const a = raw[o + RAW] - x, b = raw[o + RAW + 1] - y, d = raw[o + RAW + 2] - z
    const e = raw[o + 2 * RAW] - x, f = raw[o + 2 * RAW + 1] - y, h = raw[o + 2 * RAW + 2] - z
    const cx = b * h - d * f, cy = d * e - a * h, cz = a * f - b * e
    const area = Math.sqrt(cx * cx + cy * cy + cz * cz) / 2; if (area < 1e-9) continue
    // how much the ice around it stands higher
    const mx = x + (a + e) / 3, my = y + (b + f) / 3, mz = z + (d + h) / 3, up = cz >= 0
    let over = 0
    for (let k = 0; k < 8; k++) {
      const gx = clamp(Math.floor(((mx + AX[k]) / 2.3 + 0.5) * G), 0, G - 1), gy = clamp(Math.floor(((my + AY[k]) / 2.3 + 0.5) * G), 0, G - 1)
      const g = gy * G + gx, t = up ? high_[g] - mz : mz - low_[g]
      if (t > -5 && t < 5) over += clamp(t / 0.09) / 8
    }
    fArea[count] = area; fVert[count] = i; fNx[count] = cx / area / 2; fNy[count] = cy / area / 2; fNz[count] = cz / area / 2; fOver[count] = over
    count++; all += area
  }
  const order = new Int32Array(count); for (let i = 0; i < count; i++) order[i] = i
  order.sort((a, b) => fArea[b] - fArea[a])
  const mesh = new Float32Array(count * 3 * FLOATS), box = Array.from({ length: 13 }, () => ({ n: 0, c: [0, 0, 0], half: [0.02, 0.02, 0.02] }))
  let few = 0, least = 0, sum = 0, o = 0
  for (let m = 0; m < count; m++) {
    const fi = order[m], i = fVert[fi], nx = fNx[fi], ny = fNy[fi], nz = fNz[fi], over = fOver[fi]
    if (sum < all * 0.86) few += 3; if (sum < all * 0.65) least += 3; sum += fArea[fi]
    for (let k = 0; k < 3; k++) {
      const q = (i + k) * RAW, slot = slots[raw[q + 6]], b = box[slot]
      mesh[o] = raw[q]; mesh[o + 1] = raw[q + 1]; mesh[o + 2] = raw[q + 2]
      mesh[o + 3] = raw[q + 3]; mesh[o + 4] = raw[q + 4]; mesh[o + 5] = raw[q + 5]
      mesh[o + 6] = nx; mesh[o + 7] = ny; mesh[o + 8] = nz
      mesh[o + 9] = slot; mesh[o + 10] = raw[q + 7]; mesh[o + 11] = raw[q + 8]; mesh[o + 12] = over
      o += FLOATS; b.n++; b.c[0] += raw[q]; b.c[1] += raw[q + 1]; b.c[2] += raw[q + 2]
    }
  }
  for (const b of box) if (b.n) { b.c[0] /= b.n; b.c[1] /= b.n; b.c[2] /= b.n }
  for (let i = 0; i < mesh.length; i += FLOATS) {
    const slot = mesh[i + 9], b = box[slot], x = mesh[i] - b.c[0], y = mesh[i + 1] - b.c[1], c = SCOS[slot], s = SSIN[slot]
    const h0 = Math.abs(x * c + y * s), h1 = Math.abs(y * c - x * s), h2 = Math.abs(mesh[i + 2] - b.c[2])
    if (h0 > b.half[0]) b.half[0] = h0; if (h1 > b.half[1]) b.half[1] = h1; if (h2 > b.half[2]) b.half[2] = h2
  }
  return { mesh, few, least, pieces: box.map((b, slot) => ({ slot, ...b })).filter(b => b.n > 8) }
}
function cutCrystal(design, random) { const s = sculptor(random); DESIGNS[design][1](s); return finish(s.out) }
return { FLOATS, TAU, clamp, mix, smooth, unit, cross, minus, dot, turned, sculptor, finish, cutCrystal, DESIGNS }
}
const { FLOATS, TAU, clamp, mix, smooth, unit, cross, minus, dot, turned, sculptor, finish, cutCrystal, DESIGNS } = crystalKit()
