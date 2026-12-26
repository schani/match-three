// What the wall holds deep inside: last summer, frozen in. A few things for each board, seen best where the ice is open.
function drawRelics(random) {
  const size = 1024, c = document.createElement('canvas'); c.width = c.height = size
  const g = c.getContext('2d'), some = (a, b) => a + random() * (b - a); g.lineCap = g.lineJoin = 'round'
  const shape = (fill, points, close = true) => { g.beginPath(); points.forEach(([x, y, ...q], i) => (i ? (q.length ? g.quadraticCurveTo(x, y, ...q) : g.lineTo(x, y)) : g.moveTo(x, y))); if (close) g.closePath(); if (fill) { g.fillStyle = fill; g.fill() } }
  const line = (ink, width, points) => { shape(null, points, false); g.strokeStyle = ink; g.lineWidth = width; g.stroke() }
  const petal = (l, w) => [[0, 0], [l * 0.45, -w, l, 0], [l * 0.45, w, 0, 0]], turnedBy = (a, draw) => { g.save(); g.rotate(a); draw(); g.restore() }
  const things = {
    maple() { // a red leaf
      const tips = [[-1.57, 1], [-0.72, 0.92], [-2.42, 0.92], [0.12, 0.66], [3.02, 0.66]]
      for (const [a, l] of tips) turnedBy(a, () => { shape('#b4532a', [[0, 12], [30, 34 * l], [46 * l, 22], [62 * l, 40 * l], [80 * l, 16], [112 * l, 0], [80 * l, -16], [62 * l, -40 * l], [46 * l, -22], [30, -34 * l], [0, -12]]) })
      for (const [a, l] of tips) turnedBy(a, () => { line('#e6a35c', 2.4, [[0, 0], [100 * l, 0]]); for (const s of [-1, 1]) line('#d98f4a', 1.4, [[42 * l, 0], [62 * l, 26 * l * s]]) }); line('#8a4a26', 5, [[0, 0], [8, 50, 22, 92]])
    },
    fern() { line('#5e7a35', 4, [[-120, 40], [-20, 20, 120, -50]]); for (let k = 0; k < 15; k++) { const t = k / 15, x = mix(-112, 116, t), y = 40 - 90 * t * t * 0.9 - 6 * t, l = 58 * Math.sin(Math.PI * (0.18 + 0.8 * t)); for (const s of [-1, 1]) { g.save(); g.translate(x, y); turnedBy(-0.35 + s * 1.05, () => shape(k % 2 ? '#7f9b46' : '#6d8a3c', petal(l, 8))); g.restore() } } },
    daisy() { line('#6b8a45', 5, [[0, 0], [20, 70, -14, 150]]); for (let k = 0; k < 17; k++) turnedBy((k / 17) * TAU + some(-0.06, 0.06), () => shape(k % 2 ? '#f4ead2' : '#dfd6c4', petal(some(62, 74), 11))); g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fillStyle = '#d99a2b'; g.fill(); for (let k = 0; k < 26; k++) { const a = random() * TAU, r = 16 * Math.sqrt(random()); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 2, 0, TAU); g.fillStyle = '#a8681c'; g.fill() } },
    feather() { for (let k = 0; k < 70; k++) { const t = k / 70, x = -120 + 220 * t, l = 44 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.92)) ** 0.7; for (const s of [-1, 1]) if (random() < 0.94) line(t > 0.78 ? '#3e4a5c' : k % 7 < 4 ? '#b9a78c' : '#8d7a62', 3.2, [[x, 6 * t * t], [x + 18, s * l * 0.5, x + 34, s * l * (s > 0 ? 0.72 : 1)]]) } line('#e9dfca', 3, [[-150, 2], [0, 0, 112, 8]]) },
    dragonfly() { for (const [a, l] of [[-0.5, 108], [-0.12, 100]]) for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.translate(4, a < -0.3 ? -34 : -20); turnedBy(a, () => { g.globalAlpha = 0.6; shape('#b8d3cf', petal(l, 15)); g.globalAlpha = 1; line('#50706f', 1.6, [[0, 0], [l * 0.5, -4, l, 0]]); for (let k = 1; k < 7; k++) line('#50706f', 0.8, [[l * k * 0.13, -6], [l * k * 0.13 + 6, 6]]) }); g.restore() } line('#1f7a86', 9, [[0, -10], [2, 40, -4, 104]]); shape('#2a5f63', [[-10, -44], [0, -56, 10, -44], [12, -12, 0, -4], [-12, -12, -10, -44]]); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 8, -56, 8, 0, TAU); g.fillStyle = '#7d3a2a'; g.fill() } },
    berries() { line('#6a4a34', 5, [[-90, 50], [-10, 10, 80, -70]]); for (const [x, y] of [[-34, 58], [-8, 44], [22, 34], [36, 8], [60, 0], [-52, 4], [6, -26]]) { line('#6a4a34', 2.6, [[x * 0.7 - 10, y * 0.5 - 4], [x, y]]); g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fillStyle = '#a5342c'; g.fill(); g.beginPath(); g.arc(x - 4, y - 5, 4, 0, TAU); g.fillStyle = '#e59a80'; g.fill() } turnedBy(-2.2, () => shape('#8c8a3a', petal(74, 17))) },
  }
  const names = Object.keys(things).map(n => [random(), n]).sort((a, b) => a[0] - b[0]).map(n => n[1]), spots = [[0.24, 0.2], [0.74, 0.3], [0.32, 0.55], [0.76, 0.66], [0.24, 0.84]]
  spots.forEach(([x, y], i) => { g.save(); g.translate((x + some(-0.05, 0.05)) * size, (y + some(-0.04, 0.04)) * size); g.rotate(some(-0.8, 0.8)); const k = some(1.15, 1.45); g.scale(k, k); things[names[i]](); g.restore() })
  return c
}
