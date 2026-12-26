// What breaks off: rigid bodies that are thrown clear of the wall, fall, and hit the shelf of ice at its foot.
// There they break again and again into splinters, skitter, come to rest against each other, freeze on, and sink in.
// x and y are measured from the top left corner of the board, y points down, z toward the viewer. The wall is z = 0, the shelf y = rubble.floor.
const THICK = 13, ROWS = 128, SLOTS = 64, SHELF = 340
// For each piece: how it is turned (4), where it is (3), frost and paleness in one number, how fast it goes (3), unused
const CARD = 12
// Splinters of each color, plain ice last: how each is turned (4), where it is and how pale (4), how fast it goes and its seed (4), its half length, width and thickness (4)
const SHARDS = 1100, SPLINTER = 16

// on: { knock(body, force, onShelf), smash(body, force), soak(body), gone(batch) }
function makeRubble(sheet, random, gravity, on) {
  const some = (a, b) => a + random() * (b - a), rubble = { all: [], data: new Float32Array(ROWS * SLOTS * CARD), floor: 900, bodies: [], shards: Array.from({ length: KINDS + 1 }, () => ({ data: new Float32Array(SHARDS * SPLINTER), count: 0 })), storm: null }
  const EMPTY = [], pool = [], blowPool = [], blows = []
  const rows = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i)
  // Float64Array indices for unboxed per-body physics state
  const VX = 0, VY = 1, VZ = 2, WX = 3, WY = 4, WZ = 5, QX = 6, QY = 7, QZ = 8, QW = 9
  const IM = 10, IXY = 11, IZ = 12, TOUCH = 13, CALM = 14, REST = 15, STAY = 16, SINK = 17, SUNK = 18, DEEP = 19, PALE = 20, DICE = 21, AX = 22, AY = 23, AZ = 24, SL = 25, SW = 26, ST = 27
  const allocBody = () => pool.length ? pool.pop() : { x: 0.5, y: 0.5, z: 0.5, size: 0.5, thick: 0.5, wait: 0.5, frost: 0.5, kind: -1, shard: false, dead: false, bin: 0, pLen: 0, batch: null, parts: EMPTY, points: new Float64Array(60), one: [{ slot: 0, x: 0, y: 0, size: 0, rim: null }], s: new Float64Array(28) }
  const initBody = (b, batch, parts, pLen, size, thick, kind, x, y, z, vx, vy, vz, wx, wy, wz, qx, qy, qz, qw, wait, touched, shard, L, W, T) => {
    const m = size * size * thick, s = b.s
    b.x = x; b.y = y; b.z = z; b.size = size; b.thick = thick; b.wait = wait; b.frost = 0; b.kind = kind; b.shard = shard; b.dead = false; b.bin = 0; b.pLen = pLen; b.batch = batch; b.parts = parts
    s[VX] = vx; s[VY] = vy; s[VZ] = vz; s[WX] = wx; s[WY] = wy; s[WZ] = wz
    s[QX] = qx; s[QY] = qy; s[QZ] = qz; s[QW] = qw
    s[IM] = 1 / m; s[IXY] = 1 / (m * (size * size / 4 + thick * thick / 12)); s[IZ] = 2 / (m * size * size)
    s[TOUCH] = touched; s[CALM] = 0; s[REST] = 0; s[STAY] = 0; s[SINK] = 0; s[SUNK] = 0; s[DEEP] = 0; s[PALE] = 0
    s[DICE] = random()
    s[AX] = 0; s[AY] = 0; s[AZ] = 0; s[SL] = L; s[SW] = W; s[ST] = T
    return b
  }
  const freeBody = b => { b.batch = null; b.parts = EMPTY; b.one[0].rim = null; if (pool.length < 1800) pool.push(b) }
  const writeOutline = (out, rim, thick, most) => {
    const step = Math.max(1, rim.length / most), h = thick / 2; let n = 0
    for (let k = 0; k < rim.length; k += step) { const v = rim[k | 0], x = v[0], y = v[1]; out[n++] = x; out[n++] = y; out[n++] = h; out[n++] = x * 0.85; out[n++] = y * 0.85; out[n++] = -h }
    return n
  }
  const open = batch => { if (!rows.length) return false; batch.row = rows.pop(); batch.left = 0; rubble.data.fill(0, batch.row * SLOTS * CARD, (batch.row + 1) * SLOTS * CARD); for (let k = 0; k < SLOTS; k++) rubble.data[(batch.row * SLOTS + k) * CARD + 5] = 1e5; rubble.all.push(batch); return true }
  const add = b => { rubble.bodies.push(b); b.batch.left++ }
  const pushBlow = (x, z, p) => { const o = blowPool.length ? blowPool.pop() : { x: 0.5, z: 0.5, p: 0.5, str: 0.5, max2: 0.5 }; o.x = x; o.z = z; o.p = p; blows.push(o) }

  // Splinters of what was `whole` across and `thick`, flying from x, y, z. They share out its size: a few big ones, many small.
  const LOOSE = { left: 0 }
  rubble.chip = (kind, n, whole, thick, x, y, z, vx, vy, vz, fast, up = 0, touched = 0) => {
    n = Math.round(n * clamp(1.7 - rubble.bodies.length / 1100, 0, 1)); let left = whole * whole
    for (let k = 0; k < n; k++) {
      const share = k < n - 1 ? some(0.18, 0.6) : 0.9, area = left * share; left -= area; const size = Math.sqrt(area) * 0.8; if (size < 2.2) break
      const long = some(1.1, 2.1), sl = Math.sqrt(long), L = size * sl, W = size / sl, T = Math.max(1.6, Math.min(thick * some(0.35, 0.6), W * 0.9)), a = random() * TAU, v = fast * some(0.25, 1) * clamp(Math.sqrt(12 / size), 0.7, 1.7), mean = (L + W) / 2, w = v / mean * 0.25
      const ca = Math.cos(a), sa = Math.sin(a), vy1 = vy - up * random() ** 1.5
      const wx = some(-1, 1) * w, wy = some(-1, 1) * w, wz = some(-1, 1) * w
      const q0 = some(-1, 1), q1 = some(-1, 1), q2 = some(-1, 1), q3 = some(-1, 1), ql = Math.hypot(q0, q1, q2, q3) || 1
      const b = allocBody(), pts = b.points
      pts[0] = L * 0.8; pts[1] = W * 0.2; pts[2] = T * 0.6; pts[3] = -L * 0.8; pts[4] = W * 0.6; pts[5] = T * 0.7
      pts[6] = -L * 0.8; pts[7] = -W * 0.6; pts[8] = -T * 0.7; pts[9] = L * 0.8; pts[10] = -W * 0.2; pts[11] = -T * 0.6
      pts[12] = -L * 0.2; pts[13] = W * 0.8; pts[14] = -T * 0.7; pts[15] = 0; pts[16] = -W * 0.8; pts[17] = T * 0.7
      add(initBody(b, LOOSE, EMPTY, 18, mean, T * 2, kind, x + ca * whole * 0.4, y, Math.max(T, z + sa * whole * 0.4), vx + ca * v, vy1, vz + sa * v * 0.5, wx, wy, wz, q0 / ql, q1 / ql, q2 / ql, q3 / ql, 0, touched, true, L, W, T))
    }
  }
  // The ice of cell i. force: 0..1. push: which way the crystal was driven, or none. whole: how much of it flies as plates; the rest is powder.
  rubble.burst = (i, ice, force, push, cx, cy, whole = 1) => {
    const thick = THICK * (0.3 + 0.7 * ice), batch = { cell: i, thick }; if (!open(batch)) return
    whole *= clamp(1.4 - rubble.bodies.length / 900, 0.3, 1)
    const cells = sheet.cells[i]
    for (let j = 0; j < cells.length; j++) {
      const p = cells[j]
      if (random() > whole) continue
      const dx = p.x - cx, dy = p.y - cy, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, ahead = push ? ux * push[0] + uy * push[1] : 0, kick = force * some(0.6, 1.4) * (1 + 0.5 * ahead), light = clamp(20 / p.size, 0.7, 1.5), spin = kick * some(3, 10) * light
      const vz = some(150, 430) * kick * light, wx = uy * spin + some(-2, 2) * kick, wy = -ux * spin + some(-2, 2) * kick, wz = some(-3, 3) * kick
      const b = allocBody(), pLen = writeOutline(b.points, p.rim, thick, 8)
      add(initBody(b, batch, p.parts, pLen, p.size, thick, -1, p.x, p.y, thick / 2, ux * 170 * kick * light + (push ? push[0] * 170 * kick : 0), uy * 170 * kick * light + (push ? push[1] * 170 * kick : 0) - 60 * kick, vz, wx, wy, wz, 0, 0, 0, 1, (far / 60) * 0.045 * (push ? 1.3 - 0.6 * ahead : 1), 0, false, 0, 0, 0))
    }
  }
  const sq = new Float64Array(4)
  // A crystal, `unit` across from heart to tip, lying at x, y, z as `turn` says
  rubble.scatter = (crystal, unit, x, y, z, turn) => {
    const batch = { crystal, unit }; if (!open(batch)) return on.gone(batch)
    asQuaternionInto(turn, sq)
    const qx = sq[0], qy = sq[1], qz = sq[2], qw = sq[3], pieces = crystal.mesh.pieces, kind = crystal.kind
    for (let pi = 0; pi < pieces.length; pi++) {
      const { slot, c, half } = pieces[pi]
      const a = slot ? (((slot - 1) % 6) + 0.5) * (TAU / 6) : 0, u0 = Math.cos(a), u1 = Math.sin(a), size = Math.max(0.09, (half[0] + half[1]) * 0.55) * unit, thick = Math.max(0.1, half[2] * 1.7) * unit
      const c0 = c[0], c1 = c[1], c2 = c[2], at0 = (turn[0] * c0 + turn[3] * c1 + turn[6] * c2) * unit, at1 = (turn[1] * c0 + turn[4] * c1 + turn[7] * c2) * unit, at2 = (turn[2] * c0 + turn[5] * c1 + turn[8] * c2) * unit
      const kick = some(0.6, 1.3), b = allocBody(), pts = b.points, h0 = half[0], h1 = half[1], h2 = half[2]; let pn = 0
      for (let f = -1; f <= 1; f += 2) for (let g = -1; g <= 1; g += 2) for (let h = -1; h <= 1; h += 2) { pts[pn++] = (u0 * f * h0 - u1 * g * h1) * unit * 0.85; pts[pn++] = (u1 * f * h0 + u0 * g * h1) * unit * 0.85; pts[pn++] = h * h2 * unit * 0.85 }
      const vx = at0 * 5.5 * kick + some(-50, 50), vy = at1 * 5.5 * kick - 90, vz = some(110, 380) * kick, wx = some(-14, 14), wy = some(-14, 14), wz = some(-10, 10)
      const one = b.one; one[0].slot = slot; one[0].x = 0; one[0].y = 0; one[0].size = size; one[0].rim = null
      add(initBody(b, batch, one, pn, size, thick, kind, x + at0, y + at1, Math.max(6, z + at2), vx, vy, vz, wx, wy, wz, qx, qy, qz, qw, 0, 0, false, 0, 0, 0))
    }
    rubble.chip(kind, 5, unit * 0.42, unit * 0.2, x, y, z + 10, 0, -120, some(150, 300), 420, 260)
  }

  const m = new Float64Array(9), arm = new Float64Array(3 * 48)
  const axes = s => { const x = s[QX], y = s[QY], z = s[QZ], w = s[QW]; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + z * w); m[2] = 2 * (x * z - y * w); m[3] = 2 * (x * y - z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + x * w); m[6] = 2 * (x * z + y * w); m[7] = 2 * (y * z - x * w); m[8] = 1 - 2 * (x * x + y * y) }
  // One flat side of the world, n pointing out of it, `far` from b's middle. Returns the speed of the hardest hit.
  const lean = (b, s, count, nx, ny, nz, far, bounce, grip) => {
    const im = s[IM], ixy = s[IXY], iz = s[IZ], m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7], m8 = m[8]
    let vx = s[VX], vy = s[VY], vz = s[VZ], wx = s[WX], wy = s[WY], wz = s[WZ], hit = 0, most = 0
    for (let k = 0; k < count; k++) {
      const k3 = k * 3, x = arm[k3], y = arm[k3 + 1], z = arm[k3 + 2], d = -(x * nx + y * ny + z * nz) - far; if (d <= 0) continue
      if (d > most) most = d
      const px = vx + wy * z - wz * y, py = vy + wz * x - wx * z, pz = vz + wx * y - wy * x, v = px * nx + py * ny + pz * nz; if (v >= 0) continue
      if (-v > hit) hit = -v
      let tx = y * nz - z * ny, ty = z * nx - x * nz, tz = x * ny - y * nx
      let a = m0 * tx + m1 * ty + m2 * tz, c = m3 * tx + m4 * ty + m5 * tz, e = m6 * tx + m7 * ty + m8 * tz
      const j = (-v * (1 + (v < -130 ? bounce : 0))) / (im + ixy * (a * a + c * c) + iz * e * e)
      const jx = nx * j, jy = ny * j, jz = nz * j
      vx += jx * im; vy += jy * im; vz += jz * im
      tx = y * jz - z * jy; ty = z * jx - x * jz; tz = x * jy - y * jx
      a = (m0 * tx + m1 * ty + m2 * tz) * ixy; c = (m3 * tx + m4 * ty + m5 * tz) * ixy; e = (m6 * tx + m7 * ty + m8 * tz) * iz
      wx += m0 * a + m3 * c + m6 * e; wy += m1 * a + m4 * c + m7 * e; wz += m2 * a + m5 * c + m8 * e
      const sx = px - v * nx, sy = py - v * ny, sz = pz - v * nz, sp = Math.hypot(sx, sy, sz); if (sp < 1e-3) continue
      const snx = sx / sp, sny = sy / sp, snz = sz / sp
      tx = y * snz - z * sny; ty = z * snx - x * snz; tz = x * sny - y * snx
      a = m0 * tx + m1 * ty + m2 * tz; c = m3 * tx + m4 * ty + m5 * tz; e = m6 * tx + m7 * ty + m8 * tz
      const f = Math.min(grip * j, sp / (im + ixy * (a * a + c * c) + iz * e * e)) / sp
      const fx = -sx * f, fy = -sy * f, fz = -sz * f
      vx += fx * im; vy += fy * im; vz += fz * im
      tx = y * fz - z * fy; ty = z * fx - x * fz; tz = x * fy - y * fx
      a = (m0 * tx + m1 * ty + m2 * tz) * ixy; c = (m3 * tx + m4 * ty + m5 * tz) * ixy; e = (m6 * tx + m7 * ty + m8 * tz) * iz
      wx += m0 * a + m3 * c + m6 * e; wy += m1 * a + m4 * c + m7 * e; wz += m2 * a + m5 * c + m8 * e
    }
    s[VX] = vx; s[VY] = vy; s[VZ] = vz; s[WX] = wx; s[WY] = wy; s[WZ] = wz
    if (most > 0) { b.x += nx * most * 0.7; b.y += ny * most * 0.7; b.z += nz * most * 0.7; return hit > 1e-3 ? hit : 1e-3 }
    return 0
  }
  // How fast something may land without breaking. Big things break easily, crumbs hardly ever.
  const holds = (b, s) => 430 * Math.sqrt(20 / b.size) * (0.65 + 0.8 * s[DICE])
  // What hits harder comes apart along its flaws, and the parts into splinters. The blow throws them out along the shelf, small ones fastest.
  const split = (b, s, speed) => {
    const over = speed / holds(b, s), n = clamp(Math.round(1.5 + over * 1.6), 2, 7), out = speed * 0.42, up = speed * 0.19, vx = s[VX] * 0.55, vz = s[VZ] * 0.55
    if (b.shard) rubble.chip(b.kind, Math.min(n, 4), b.size * 1.05, b.thick, b.x, b.y, b.z, vx, 0, vz, out, up, 0.01)
    else {
      const parts = b.parts, multi = parts.length > 1, m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5]
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i], cx = m0 * p.x + m3 * p.y, cy = m1 * p.x + m4 * p.y, cz = m2 * p.x + m5 * p.y, far = Math.hypot(cx, cz) || 1
        // one part in three stays whole
        if (p.rim && multi && random() < 0.34) {
          const nvx = vx + (cx / far) * out * random(), nvy = -up * random(), nvz = vz + (cz / far) * out * random(), wx = some(-14, 14), wy = some(-8, 8), wz = some(-14, 14)
          const nb = allocBody(), pLen = writeOutline(nb.points, p.rim, b.thick, 6), one = nb.one
          one[0].slot = p.slot; one[0].x = 0; one[0].y = 0; one[0].size = p.size; one[0].rim = p.rim
          add(initBody(nb, b.batch, one, pLen, p.size, b.thick, b.kind, b.x + cx, b.y + cy, b.z + cz, nvx, nvy, nvz, wx, wy, wz, s[QX], s[QY], s[QZ], s[QW], 0, 0.01, false, 0, 0, 0))
        } else rubble.chip(b.kind, n, p.size * (p.rim ? 1.1 : 1), b.thick, b.x + cx, b.y + cy, b.z + cz, vx + (cx / far) * out * 0.5, 0, vz + (cz / far) * out * 0.5, out, up, 0.01)
      }
    }
    b.dead = true; b.batch.left--; pushBlow(b.x, b.z, speed * b.size * b.size * b.thick); on.smash(b, clamp(speed / 2600))
  }
  // A heavy blow on the shelf throws up what lies around it
  rubble.blow = (x, z, power) => pushBlow(x, z, power)
  const kick = () => {
    if (blows.length > 1) blows.sort((a, b) => b.p - a.p)
    const bn = blows.length < 6 ? blows.length : 6
    for (let k = 0; k < bn; k++) { const bl = blows[k], str = Math.sqrt(bl.p / 4e6) * 330, lim = str > 40 ? 90 * Math.log(str * 1.5 / 60) - 1 + 1e-6 : -1; bl.str = str; bl.max2 = lim > 0 ? lim * lim : -1 }
    const bodies = rubble.bodies, len = bodies.length, floorCut = rubble.floor - 60
    for (let i = 0; i < len; i++) {
      const b = bodies[i], s = b.s
      if (!s[TOUCH] || b.dead || s[SINK] > 0.25 || b.y < floorCut) continue
      const bx = b.x, bz = b.z, scale = clamp(12 / b.size, 0.5, 1.5)
      for (let k = 0; k < bn; k++) {
        const bl = blows[k], dx = bx - bl.x, dz = bz - bl.z; if (dx * dx + dz * dz > bl.max2) continue
        const far = Math.hypot(dx, dz) + 1; if (far < 4) continue
        const near = bl.str * Math.exp(-far / 90) * scale; if (near < 60) continue
        const u = near * some(0.5, 1); if (s[REST]) { s[REST] = 0; s[SINK] = 0; s[SUNK] = 0; s[TOUCH] = 0.01; s[CALM] = 0 }
        s[VY] -= u; s[VX] += (dx / far) * u * 0.6; s[VZ] += (dz / far) * u * 0.6; s[WX] += some(-1, 1) * u * 0.05; s[WZ] += some(-1, 1) * u * 0.05
      }
    }
    for (let k = 0; k < blows.length; k++) blowPool.push(blows[k])
    blows.length = 0
  }
  let dragW = 1, dragXZ = 1
  const step = (b, s, h) => {
    const storm = rubble.storm
    // a whirlwind takes along what is loose, and lets it fly when it ends
    if (storm && !s[TOUCH]) { const dx = b.x - storm.x, dy = b.y - storm.y, far = Math.hypot(dx, dy) || 1, f4 = (far / 330) ** 4, k = storm.power * Math.exp(-f4) * Math.min(1, h * 14), v = 1500 * Math.min(1, far / 120), pull = (far - 210) * 5; s[VX] += (-(dy / far) * v - (dx / far) * pull - s[VX]) * k; s[VY] += ((dx / far) * v - (dy / far) * pull - s[VY]) * k; s[VZ] += ((150 - b.z) * 6 - s[VZ]) * k }
    if (b.z > 170 && s[VZ] > 0) s[VZ] *= Math.exp(-(b.z - 170) * 0.45 * h) // nothing flies in our face
    if (b.frost && !s[REST]) b.frost = Math.max(0, b.frost - 4 * h)
    s[VY] += gravity * h; b.x += s[VX] * h; b.y += s[VY] * h; b.z += s[VZ] * h
    const x = s[QX], y = s[QY], z = s[QZ], w = s[QW], wx = s[WX], wy = s[WY], wz = s[WZ], k = h / 2
    const i = x + k * (wx * w + wy * z - wz * y), j = y + k * (wy * w + wz * x - wx * z), l = z + k * (wz * w + wx * y - wy * x), n = w - k * (wx * x + wy * y + wz * z), one = 1 / Math.sqrt(i * i + j * j + l * l + n * n)
    s[QX] = i * one; s[QY] = j * one; s[QZ] = l * one; s[QW] = n * one
    const reach = b.size * 1.7 + b.thick, floor = rubble.floor, below = b.y + reach > floor && b.z < SHELF, behind = b.z < reach && b.y < floor
    if (!below && !behind) return
    axes(s); const p = b.points, pLen = b.pLen, count = pLen / 3, m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7], m8 = m[8]
    for (let idx = 0; idx < pLen; idx += 3) { const p0 = p[idx], p1 = p[idx + 1], p2 = p[idx + 2]; arm[idx] = m0 * p0 + m3 * p1 + m6 * p2; arm[idx + 1] = m1 * p0 + m4 * p1 + m7 * p2; arm[idx + 2] = m2 * p0 + m5 * p1 + m8 * p2 }
    if (behind) { const hit = lean(b, s, count, 0, 0, 1, b.z, 0.35, 0.12); if (hit > 150) on.knock(b, clamp(hit / 900), false) }
    if (below) {
      const hit = lean(b, s, count, 0, -1, 0, floor - b.y, b.shard ? 0.38 : 0.26, 0.13)
      if (hit > 500 && b.size > 4.5 && hit > holds(b, s)) return split(b, s, hit)
      if (hit) { if (hit > 110) on.knock(b, clamp(hit / 2600), true); s[TOUCH] += h; s[WX] *= dragW; s[WY] *= dragW; s[WZ] *= dragW; s[VX] *= dragXZ; s[VZ] *= dragXZ }
    }
    if (s[TOUCH]) {
      const quiet = s[VX] * s[VX] + s[VY] * s[VY] + s[VZ] * s[VZ] < 3025 && s[WX] * s[WX] + s[WY] * s[WY] + s[WZ] * s[WZ] < 6
      s[CALM] = quiet ? s[CALM] + h : 0
      if (s[CALM] > 0.07 || s[TOUCH] > 1.1) { s[REST] = 1e-6; s[STAY] = some(0.25, 1.1) * clamp(1.6 - rubble.bodies.length / 700, 0.12, 1); s[VX] = s[VY] = s[VZ] = s[WX] = s[WY] = s[WZ] = 0 }
    }
  }
  // How far a body reaches from its middle in direction y
  const extentY = (b, s) => { const up = Math.abs(2 * (s[QY] * s[QZ] - s[QX] * s[QW])); return (b.thick / 2) * up + b.size * 0.8 * Math.sqrt(Math.max(0, 1 - up * up)) }
  // Pieces near the shelf push each other aside. Those that move look for neighbors; those at rest only stand in the way.
  const WIDE = 18, bins = Array.from({ length: WIDE * 8 }, () => []), dirtyBins = [], loose = []
  const jostle = () => {
    const bodies = rubble.bodies, blen = bodies.length, floorCut = rubble.floor - 90
    for (let i = 0; i < blen; i++) {
      const b = bodies[i], s = b.s
      if (b.wait || s[SINK] || b.size < 6 || b.y < floorCut || b.z > SHELF) continue
      let bx = Math.floor(b.x / 48) + 1; if (bx < 0) bx = 0; else if (bx >= WIDE) bx = WIDE - 1
      let bz = Math.floor(b.z / 48); if (bz < 0) bz = 0; else if (bz > 7) bz = 7
      const bi = bx + WIDE * bz, cell = bins[bi]; if (!cell.length) dirtyBins.push(bi); cell.push(b); b.bin = bi
      const qx = s[QX], qy = s[QY], qz = s[QZ], qw = s[QW]
      s[AX] = 2 * (qx * qz + qy * qw); s[AY] = 2 * (qy * qz - qx * qw); s[AZ] = 1 - 2 * (qx * qx + qy * qy)
      if (!s[REST]) loose.push(b)
    }
    const llen = loose.length
    for (let li = 0; li < llen; li++) {
      const a = loose[li], as = a.s, au = a.bin % WIDE, av = (a.bin / WIDE) | 0
      const u0 = au > 0 ? au - 1 : 0, u1 = au < WIDE - 1 ? au + 1 : WIDE - 1
      const v0 = av > 0 ? av - 1 : 0, v1 = av < 7 ? av + 1 : 7
      const adice = as[DICE], asize = a.size, ahalf = a.thick * 0.5, a08 = asize * 0.8, aax = as[AX], aay = as[AY], aaz = as[AZ], ia = as[IM]
      for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) {
        const cell = bins[v * WIDE + u], clen = cell.length
        for (let ci = 0; ci < clen; ci++) {
          const b = cell[ci], bs = b.s
          if (a === b || (!bs[REST] && bs[DICE] <= adice)) continue
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, dd = dx * dx + dy * dy + dz * dz, most = (asize + b.size) * 0.8; if (dd > most * most) continue
          const d = Math.sqrt(dd) || 1, x = dx / d, y = dy / d, z = dz / d
          const upA = Math.abs(aax * x + aay * y + aaz * z), rA = ahalf * upA + a08 * Math.sqrt(Math.max(0, 1 - upA * upA))
          const upB = Math.abs(bs[AX] * x + bs[AY] * y + bs[AZ] * z), rB = (b.thick * 0.5) * upB + b.size * 0.8 * Math.sqrt(Math.max(0, 1 - upB * upB))
          const inside = rA + rB - d; if (inside <= 0) continue
          const ib = bs[REST] ? 0 : bs[IM], sum = ia + ib, vel = (bs[VX] - as[VX]) * x + (bs[VY] - as[VY]) * y + (bs[VZ] - as[VZ]) * z, push = Math.min(5, inside * 0.35) / sum, jerk = vel < 0 ? (-1.15 * vel) / sum : 0
          a.x -= x * push * ia; a.y -= y * push * ia; a.z -= z * push * ia; b.x += x * push * ib; b.y += y * push * ib; b.z += z * push * ib
          as[VX] -= x * jerk * ia; as[VY] -= y * jerk * ia; as[VZ] -= z * jerk * ia; bs[VX] += x * jerk * ib; bs[VY] += y * jerk * ib; bs[VZ] += z * jerk * ib
          // what lies on something counts as lying on the shelf
          if (y > 0.4) as[TOUCH] += 0.016; if (!bs[REST] && y < -0.4) bs[TOUCH] += 0.016
        }
      }
    }
    for (let i = 0; i < dirtyBins.length; i++) bins[dirtyBins[i]].length = 0
    dirtyBins.length = 0; loose.length = 0
  }
  rubble.clear = () => {
    for (let i = 0; i < rubble.bodies.length; i++) freeBody(rubble.bodies[i])
    rubble.bodies.length = 0
    for (let i = 0; i < blows.length; i++) blowPool.push(blows[i])
    blows.length = 0
    for (let i = 0; i < rubble.all.length; i++) { const batch = rubble.all[i]; rows.push(batch.row); on.gone(batch) }
    rubble.all.length = 0
  }
  rubble.tick = dt => {
    const all = rubble.bodies, steps = Math.max(1, Math.ceil(dt / (all.length > 500 ? 0.017 : 0.0085))), h = dt / steps, maxY = rubble.floor + 700
    dragW = Math.exp(-3.2 * h); dragXZ = Math.exp(-1.1 * h)
    for (let n = 0; n < steps; n++) {
      const count = all.length
      for (let i = 0; i < count; i++) {
        const b = all[i]; if (b.dead) continue
        if (b.wait) { b.wait = Math.max(0, b.wait - h); continue }
        const s = b.s
        if (s[TOUCH]) s[PALE] = Math.min(1, s[PALE] + h * 1.3) // its color goes as it lands
        if (!s[REST]) { step(b, s, h); if (b.x < -90 || b.x > WIDTH + 90 || b.y > maxY || b.z > 640) { b.dead = true; b.batch.left-- } continue }
        // lying still it freezes on, then the shelf takes it in
        s[REST] += h; b.frost = smooth(0, s[STAY] + 0.6, s[REST])
        if (s[REST] > s[STAY]) { if (!s[SINK]) { s[DEEP] = Math.max(8, extentY(b, s)); on.soak(b) } const u = smooth(0, 1, (s[SINK] += h / 0.95)); b.y += 2 * s[DEEP] * (u - s[SUNK]) + 3 * h; s[SUNK] = u; if (s[SINK] >= 1) { b.dead = true; b.batch.left-- } }
      }
    }
    if (blows.length) kick()
    if (dt > 0.004) jostle()
    const to = rubble.data, shards = rubble.shards
    for (let i = 0; i < shards.length; i++) shards[i].count = 0
    let w = 0
    for (let i = 0; i < all.length; i++) {
      const b = all[i], s = b.s
      if (b.shard) {
        if (!b.dead) {
          const list = shards[b.kind < 0 ? KINDS : b.kind]
          if (list.count < SHARDS) {
            const d = list.data, o = list.count++ * SPLINTER
            d[o] = s[QX]; d[o + 1] = s[QY]; d[o + 2] = s[QZ]; d[o + 3] = s[QW]
            d[o + 4] = b.x; d[o + 5] = b.y; d[o + 6] = b.z; d[o + 7] = Math.floor(s[PALE] * 100) + b.frost * 0.99
            d[o + 8] = s[VX]; d[o + 9] = s[VY]; d[o + 10] = s[VZ]; d[o + 11] = s[DICE]
            d[o + 12] = s[SL]; d[o + 13] = s[SW]; d[o + 14] = s[ST]; d[o + 15] = 0
          }
          all[w++] = b
        } else freeBody(b)
        continue
      }
      const parts = b.parts, rowBase = b.batch.row * SLOTS, pf = Math.floor(s[PALE] * 100) + b.frost * 0.99
      if (parts.length === 1 && parts[0].x === 0 && parts[0].y === 0) {
        const o = (rowBase + parts[0].slot) * CARD
        to[o] = s[QX]; to[o + 1] = s[QY]; to[o + 2] = s[QZ]; to[o + 3] = s[QW]
        to[o + 4] = b.x; to[o + 5] = b.dead ? 1e5 : b.y; to[o + 6] = b.z; to[o + 7] = pf
        to[o + 8] = s[VX]; to[o + 9] = s[VY]; to[o + 10] = s[VZ]
      } else {
        axes(s)
        const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5]
        for (let k = 0; k < parts.length; k++) {
          const p = parts[k], o = (rowBase + p.slot) * CARD
          to[o] = s[QX]; to[o + 1] = s[QY]; to[o + 2] = s[QZ]; to[o + 3] = s[QW]
          to[o + 4] = b.x + m0 * p.x + m3 * p.y; to[o + 5] = b.dead ? 1e5 : b.y + m1 * p.x + m4 * p.y; to[o + 6] = b.z + m2 * p.x + m5 * p.y; to[o + 7] = pf
          to[o + 8] = s[VX]; to[o + 9] = s[VY]; to[o + 10] = s[VZ]
        }
      }
      if (!b.dead) all[w++] = b
      else freeBody(b)
    }
    all.length = w
    const batches = rubble.all; let bw = 0
    for (let i = 0; i < batches.length; i++) { const r = batches[i]; if (r.left > 0) batches[bw++] = r; else { rows.push(r.row); on.gone(r) } }
    batches.length = bw
  }
  return rubble
}
// A column-major rotation as a quaternion
function asQuaternionInto(m, q) {
  const t = m[0] + m[4] + m[8]
  if (t > 0) { const s = 2 * Math.sqrt(t + 1); q[0] = (m[5] - m[7]) / s; q[1] = (m[6] - m[2]) / s; q[2] = (m[1] - m[3]) / s; q[3] = s / 4; return q }
  const i = m[0] > m[4] && m[0] > m[8] ? 0 : m[4] > m[8] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = 2 * Math.sqrt(1 + m[i * 4] - m[j * 4] - m[k * 4])
  q[i] = s / 4; q[j] = (m[i * 3 + j] + m[j * 3 + i]) / s; q[k] = (m[i * 3 + k] + m[k * 3 + i]) / s; q[3] = (m[j * 3 + k] - m[k * 3 + j]) / s; return q
}
function asQuaternion(m) { return asQuaternionInto(m, [0, 0, 0, 0]) }
