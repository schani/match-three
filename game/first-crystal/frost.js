// Feathery frost: a height map of needles that branch at sixty degrees.
function bakeFrost(w, h, random) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#fff'
  const unitLength = w / 1024; let lastW = -1
  const branch = (x, y, a, l, d, light) => {
    const bend = (random() - 0.5) * 1.6, n = Math.max(3, (l / (d > 1 ? 7 : 5) / unitLength) | 0)
    let px = x, py = y
    for (let i = 1; i <= n; i++) {
      const t = i / n, dir = a + bend * t + (random() - 0.5) * 0.5, step = (l / n) * (0.7 + 0.6 * random()), qx = px + Math.cos(dir) * step, qy = py + Math.sin(dir) * step
      if ((px >= -2 || qx >= -2) && (px <= w + 2 || qx <= w + 2) && (py >= -2 || qy >= -2) && (py <= h + 2 || qy <= h + 2)) {
        const lw = unitLength * Math.max(0.5, (d + 0.4) * 0.5 * (1 - 0.75 * t))
        if (lw !== lastW) g.lineWidth = lastW = lw
        g.globalAlpha = light * (1 - 0.6 * t); g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke()
      }
      if (d && i < n) {
        if (random() < 0.6) branch(qx, qy, dir - (1.0 + (random() - 0.5) * 0.4), l * 0.45 * (1 - t * 0.8) * (0.35 + random()), d - 1, light * (0.55 + 0.4 * random()))
        if (random() < 0.6) branch(qx, qy, dir + (1.0 + (random() - 0.5) * 0.4), l * 0.45 * (1 - t * 0.8) * (0.35 + random()), d - 1, light * (0.55 + 0.4 * random()))
      }
      px = qx; py = qy
    }
  }
  for (let i = 0; i < 1100; i++) branch(random() * w, random() * h, random() * TAU, w * (0.02 + 0.07 * random()), 2, 0.12 + 0.4 * random() ** 3)
  g.globalAlpha = 1
  return c
}
