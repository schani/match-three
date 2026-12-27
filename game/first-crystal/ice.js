// The sheet of ice the crystals freeze into: how it is cracked, and how its pieces fly.
// Positions are relative to the top left corner of the board. z points at the viewer.
const PLATE_FLOATS = 8, FLAT_FLOATS = 7
// Self-contained so a worker can build the sheet off the main thread.
function iceKit() {
  const N = 7, CELLS = N * N, TAU = Math.PI * 2
  const colOf = i => i % N, rowOf = i => (i / N) | 0, mix = (a, b, t) => a + (b - a) * t, turned = (a, r = 1) => [Math.cos(a) * r, Math.sin(a) * r]
  // Cuts a plate into the fragments it will break into. Outlines are relative to the plate's middle.
  function fragments(p, random) {
    const n = p.size > 17 ? 3 : p.size > 10 ? 2 : 1; if (n === 1) return [p.rim]
    const turn = random() * TAU, seeds = Array.from({ length: n }, (_, k) => turned(turn + ((k + random() * 0.4) / n) * TAU, p.size * (0.3 + 0.3 * random())))
    return seeds.map(a => seeds.reduce((shape, b) => {
      if (a === b) return shape
      const dx = b[0] - a[0], dy = b[1] - a[1], half = (dx * (a[0] + b[0]) + dy * (a[1] + b[1])) / 2, out = []
      const m = shape.length
      for (let k = 0; k < m; k++) {
        const v = shape[k], w = shape[(k + 1) % m], c = v[0] * dx + v[1] * dy - half, d = w[0] * dx + w[1] * dy - half
        if (c <= 0) out.push(v)
        if (c * d < 0) { const t = c / (c - d); out.push([v[0] + (w[0] - v[0]) * t, v[1] + (w[1] - v[1]) * t]) }
      }
      return out
    }, p.rim)).filter(shape => shape.length > 2)
  }
  // The same plates as solid pieces: position (3, z in thicknesses), edge distances (3), fragment, dice.
  // And once more with a third of the triangles, for phones: every other corner, straight sides.
  function solidPlates(plates, random) {
    const full = [], plain = []; let slot = 0, out = full
    const face = (a, b, c, ea, eb, ec, ox, oy, oz, n, dice) => {
      const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2], acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2]
      const flip = (aby * acz - abz * acy) * ox + (abz * acx - abx * acz) * oy + (abx * acy - aby * acx) * oz < 0
      if (flip) out.push(a[0], a[1], a[2], ea[0], ea[1], ea[2], n, dice, c[0], c[1], c[2], ec[0], ec[1], ec[2], n, dice, b[0], b[1], b[2], eb[0], eb[1], eb[2], n, dice)
      else out.push(a[0], a[1], a[2], ea[0], ea[1], ea[2], n, dice, b[0], b[1], b[2], eb[0], eb[1], eb[2], n, dice, c[0], c[1], c[2], ec[0], ec[1], ec[2], n, dice)
    }
    const E1 = [1, 9, 9], E0 = [0, 9, 9], T0 = [0, 1, 9], T1 = [1, 1, 9], W0 = [9, 1, 9], W1 = [9, 0, 9], B1 = [1, 0, 9]
    for (const p of plates) p.parts = fragments(p, random).map(shape => {
      const m = shape.length; let ax = 0, ay = 0
      for (let k = 0; k < m; k++) { ax += shape[k][0]; ay += shape[k][1] }
      ax /= m; ay /= m
      const rim = Array(m), rough = Array(m), low = Array(m), n = slot++
      const some = (a, b) => a + random() * (b - a)
      let sz = 0
      for (let k = 0; k < m; k++) { const rx = shape[k][0] - ax, ry = shape[k][1] - ay; rim[k] = [rx, ry]; sz += Math.hypot(rx, ry); rough[k] = some(-0.07, 0.07) }
      for (let k = 0; k < m; k++) low[k] = some(0.72, 0.97)
      const top = Array(m), waist = Array(m), foot = Array(m)
      for (let k = 0; k < m; k++) { const rx = rim[k][0], ry = rim[k][1], r = rough[k], lw = low[k]; top[k] = [rx, ry, 0.5 + r]; waist[k] = [rx * 1.02, ry * 1.02, 0.12 + r * 2]; foot[k] = [rx * lw, ry * lw, -0.5 + r] }
      const crown = [0, 0, 0.5 + some(-0.05, 0.13)], root = [0, 0, -0.5 - some(0.02, 0.2)]
      for (let k = 0; k < m; k++) {
        const j = (k + 1) % m, ox = top[k][0] + top[j][0], oy = top[k][1] + top[j][1]
        face(crown, top[k], top[j], E1, E0, E0, 0, 0, 1, n, p.dice)
        face(root, foot[k], foot[j], E1, E0, E0, 0, 0, -1, n, p.dice)
        face(top[k], top[j], waist[j], T0, T0, T1, ox, oy, 0, n, p.dice)
        face(top[k], waist[j], waist[k], T0, T1, T1, ox, oy, 0, n, p.dice)
        face(waist[k], waist[j], foot[j], W0, W0, W1, ox, oy, 0, n, p.dice)
        face(waist[k], foot[j], foot[k], W0, W1, W1, ox, oy, 0, n, p.dice)
      }
      out = plain
      for (let k = 0, step = m > 7 ? 2 : 1; k < m; k += step) {
        const j = k + step < m ? k + step : 0, ox = top[k][0] + top[j][0], oy = top[k][1] + top[j][1]
        face(crown, top[k], top[j], E1, E0, E0, 0, 0, 1, n, p.dice)
        face(root, foot[k], foot[j], E1, E0, E0, 0, 0, -1, n, p.dice)
        face(top[k], top[j], foot[j], T0, T0, B1, ox, oy, 0, n, p.dice)
        face(top[k], foot[j], foot[k], T0, B1, B1, ox, oy, 0, n, p.dice)
      }
      out = full
      return { slot: n, x: ax, y: ay, rim, size: sz / m }
    })
    return [new Float32Array(full), new Float32Array(plain)]
  }
  // Splits the sheet into plates that fit together without gaps. Every plate belongs to the cell whose crystal breaks it out.
  function crackSheet(random, cell, left) {
    const some = (a, b) => a + random() * (b - a), sites = []
    for (let r = -1; r <= N; r++) for (let c = -1; c <= N; c++) {
      const x = left + (c + 0.5) * cell, y = (r + 0.5) * cell, home = r >= 0 && r < N && c >= 0 && c < N ? r * N + c : -1, turn = some(0, TAU)
      // cracks run outward from the crystal, crossed by rings
      for (let k = 0; k < 4; k++) { const a = turn + ((k + some(-0.28, 0.28)) / 4) * TAU, d = cell * some(0.1, 0.27); sites.push([x + Math.cos(a) * d, y + Math.sin(a) * d, home]) }
      for (let k = 0; k < 7; k++) { const a = turn + ((k + some(-0.3, 0.3)) / 7) * TAU, d = cell * some(0.36, 0.55); sites.push([x + Math.cos(a) * d, y + Math.sin(a) * d, home]) }
      if (random() < 0.7) sites.push([x + cell * some(0.44, 0.56), y + cell * some(0.44, 0.56), home])
    }
    // 180 > sqrt(32000), so every neighbor within range lies in a 3x3 grid of buckets
    const BIN = 180, ox = left - cell * 2, oy = -cell * 2, cols = 8, rows = 8, grid = Array.from({ length: cols * rows }, () => [])
    for (let i = 0; i < sites.length; i++) {
      const gx = Math.max(0, Math.min(cols - 1, Math.floor((sites[i][0] - ox) / BIN))), gy = Math.max(0, Math.min(rows - 1, Math.floor((sites[i][1] - oy) / BIN)))
      grid[gy * cols + gx].push(i)
    }
    const warp = (x, y) => [x + 1.5 * Math.sin(x * 0.29 + y * 0.17) + 1.1 * Math.sin(y * 0.61 - x * 0.23) + 0.6 * Math.sin(x * 1.1 + y * 0.9), y + 1.5 * Math.sin(y * 0.27 - x * 0.19 + 2) + 1.1 * Math.sin(x * 0.57 + y * 0.31) + 0.6 * Math.sin(y * 1.3 - x * 0.8)]
    const cells = Array.from({ length: CELLS }, () => []), near = []
    for (let si = 0; si < sites.length; si++) {
      const [x, y, home] = sites[si]; if (home < 0) continue
      const gx = Math.max(0, Math.min(cols - 1, Math.floor((x - ox) / BIN))), gy = Math.max(0, Math.min(rows - 1, Math.floor((y - oy) / BIN)))
      near.length = 0
      for (let dy = -1; dy <= 1; dy++) { const ry = gy + dy; if (ry < 0 || ry >= rows) continue; for (let dx = -1; dx <= 1; dx++) { const rx = gx + dx; if (rx < 0 || rx >= cols) continue; const b = grid[ry * cols + rx]; for (let k = 0; k < b.length; k++) near.push(b[k]) } }
      near.sort((a, b) => a - b)
      let shape = [[x - 90, y - 90], [x + 90, y - 90], [x + 90, y + 90], [x - 90, y + 90]]
      for (let ni = 0; ni < near.length; ni++) {
        const s2 = sites[near[ni]], dx = s2[0] - x, dy = s2[1] - y, far = dx * dx + dy * dy; if (!far || far > 32000) continue
        const half = far * 0.5, next = [], sl = shape.length
        for (let i = 0; i < sl; i++) {
          const p = shape[i], q = shape[(i + 1) % sl], a = (p[0] - x) * dx + (p[1] - y) * dy - half, b = (q[0] - x) * dx + (q[1] - y) * dy - half
          if (a <= 0) next.push(p)
          if (a * b < 0) next.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)])
        }
        shape = next
      }
      const rim = [], sl = shape.length
      for (let i = 0; i < sl; i++) {
        const p = shape[i], q = shape[(i + 1) % sl], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < 0.01) continue
        const n = Math.max(1, Math.round(len / 15))
        for (let k = 0; k < n; k++) rim.push(warp(mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)))
      }
      let ax = 0, ay = 0; for (let i = 0; i < rim.length; i++) { ax += rim[i][0]; ay += rim[i][1] }
      ax /= rim.length; ay /= rim.length
      let sz = 0; const rel = Array(rim.length)
      for (let i = 0; i < rim.length; i++) { const rx = rim[i][0] - ax, ry = rim[i][1] - ay; rel[i] = [rx, ry]; sz += Math.hypot(rx, ry) }
      cells[home].push({ x: ax, y: ay, rim: rel, size: sz / rim.length, dice: random() })
    }
    // The sheet lying flat: position, distance to the crack, distance to the crystal, cell, dice
    const flat = []
    for (let i = 0; i < CELLS; i++) {
      const plates = cells[i], cx = left + (colOf(i) + 0.5) * cell, cy = (rowOf(i) + 0.5) * cell
      for (let pi = 0; pi < plates.length; pi++) {
        const p = plates[pi], rim = p.rim, m = rim.length, fc = Math.hypot(p.x - cx, p.y - cy) / cell
        for (let k = 0; k < m; k++) {
          const a = rim[k], b = rim[(k + 1) % m], tall = Math.abs(a[0] * b[1] - a[1] * b[0]) / Math.hypot(b[0] - a[0], b[1] - a[1])
          flat.push(p.x, p.y, tall, fc, i, p.dice, 0, p.x + a[0], p.y + a[1], 0, Math.hypot(p.x + a[0] - cx, p.y + a[1] - cy) / cell, i, p.dice, 0, p.x + b[0], p.y + b[1], 0, Math.hypot(p.x + b[0] - cx, p.y + b[1] - cy) / cell, i, p.dice, 0)
        }
      }
    }
    const solid = cells.map(plates => solidPlates(plates, random))
    return { cells, flat: new Float32Array(flat), solid: solid.map(s => s[0]), plain: solid.map(s => s[1]) }
  }
  return { crackSheet, fragments, solidPlates }
}
const { crackSheet, fragments, solidPlates } = iceKit()

// Hoarfrost: the feathers of `frost` laid over each other until they close, kept in the green channel
function thicken(frost, random) {
  const { width: w, height: h } = frost, c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d'); g.globalCompositeOperation = 'lighter'
  for (let k = 0; k < 16; k++) {
    const size = 0.45 + 0.5 * random(), x = random() * w, y = random() * h, sx = random() < 0.5 ? size : -size, sy = random() < 0.5 ? size : -size
    g.setTransform(sx, 0, 0, sy, x, y)
    for (let i = -3; i < 3; i++) {
      const x0 = x + sx * i * w, x1 = x0 + sx * w; if (Math.max(x0, x1) <= 0 || Math.min(x0, x1) >= w) continue
      for (let j = -3; j < 3; j++) { const y0 = y + sy * j * h, y1 = y0 + sy * h; if (Math.max(y0, y1) > 0 && Math.min(y0, y1) < h) g.drawImage(frost, i * w, j * h) }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#0f0'; g.fillRect(0, 0, w, h)
  const f = frost.getContext('2d'); f.globalCompositeOperation = 'multiply'; f.fillStyle = '#f0f'; f.fillRect(0, 0, w, h); f.globalCompositeOperation = 'lighter'; f.drawImage(c, 0, 0)
  c.width = c.height = 0
  return frost
}
