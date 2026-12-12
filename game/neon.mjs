import { N, COUNT, COLUMN, ROW, NOVA, ARC, kind, power, col, row, GLASS } from './engine.mjs'

export const W = 756,
  S = 102,
  P = (W - S * N) / 2
export const X = (i) => P + S * (col(i) + 0.5),
  Y = (i) => P + S * (row(i) + 0.5)
export const ink = ['#ff231e', '#00ecff', '#ff9b00', '#6068ff', '#e8faff', '#b1eeff']
export const clamp = (x) => Math.max(0, Math.min(x, 1))
export const ease = (x) => x * x * (3 - 2 * x)
export function surface(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c
}
export function stroke(c, path, color, w, blur = 0) {
  c.strokeStyle = color
  c.lineWidth = w
  c.shadowBlur = blur
  c.shadowColor = color
  c.stroke(path)
  c.shadowBlur = 0
}
function path(k) {
  const p = new Path2D()
  if (k === 0) {
    p.moveTo(-26, -26)
    p.lineTo(26, 26)
    p.moveTo(26, -26)
    p.lineTo(-26, 26)
  }
  if (k === 1) p.arc(0, 0, 31, 0, Math.PI * 2)
  if (k === 2) {
    p.moveTo(0, -31)
    p.lineTo(31, 25)
    p.lineTo(-31, 25)
    p.closePath()
  }
  if (k === 3) {
    p.moveTo(-26, -28)
    p.lineTo(-26, 26)
    p.lineTo(26, 26)
    p.lineTo(26, -28)
  }
  if (k === 4)
    for (const dx of [-19, 0, 19]) {
      p.moveTo(-13 + dx, 25)
      p.lineTo(13 + dx, -25)
    }
  if (k === GLASS) {
    p.rect(-27, -27, 54, 54)
    p.moveTo(-26, 14)
    p.lineTo(-6, -3)
    p.lineTo(-13, -14)
    p.lineTo(6, -27)
    p.moveTo(-6, -3)
    p.lineTo(9, 0)
    p.lineTo(26, -11)
    p.moveTo(9, 0)
    p.lineTo(5, 15)
    p.lineTo(11, 27)
  }
  return p
}
const images = ink.map((color, k) => {
  const sprite = surface(256),
    c = sprite.getContext('2d')
  c.translate(128, 128)
  c.scale(2, 2)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const p = path(k)
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 60)
  glow.addColorStop(0, color + '24')
  glow.addColorStop(0.58, color + '13')
  glow.addColorStop(1, color + '00')
  c.fillStyle = glow
  c.fillRect(-60, -60, 120, 120)
  c.globalAlpha = 0.46
  stroke(c, p, color, 6, 35)
  c.globalAlpha = 0.91
  stroke(c, p, color, 4.4, 15)
  c.globalAlpha = 1
  stroke(c, p, color, 3.7, 6)
  stroke(c, p, k === 0 ? '#ffe6ce' : '#ffffff', k === 4 ? 5 : 1.65)
  return sprite
})
export function icon(canvas, k) {
  canvas.width = canvas.height = 128
  canvas.getContext('2d').drawImage(images[k], -19, -19, 166, 166)
}
function tile(c, t, x, y, zoom, time) {
  const k = kind(t),
    p = power(t),
    color = ink[k]
  c.save()
  c.translate(x, y)
  c.scale(zoom, zoom)
  if (p) {
    const pulse = Math.sin(time * 0.005) * 0.5 + 0.5
    c.fillStyle = color + '27'
    c.fillRect(-47, -47, 94, 94)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    const trace = new Path2D()
    if (p === ROW || p === COLUMN) {
      if (p === COLUMN) c.rotate(Math.PI / 2)
      for (const sign of [-1, 1]) {
        trace.moveTo(-46, sign * 37)
        trace.lineTo(46, sign * 37)
        trace.moveTo(sign * 37, -6)
        trace.lineTo(sign * 45, 0)
        trace.lineTo(sign * 37, 6)
      }
    } else {
      for (let j = 0; j < 4; j++) {
        const a = time * 0.001 + (j * Math.PI) / 2
        trace.moveTo(42 * Math.cos(a), 42 * Math.sin(a))
        trace.arc(0, 0, 42, a, a + 1.13)
      }
    }
    stroke(c, trace, p === ARC ? '#54cbff' : color, 2.8, 10)
    stroke(c, trace, '#fff', 0.8 + pulse)
    if (p === COLUMN) c.rotate(-Math.PI / 2)
    if (p === ARC || p === NOVA) {
      c.globalAlpha = 0.65 + pulse * 0.3
      c.drawImage(images[k], -33, -33, 66, 66)
      c.globalAlpha = 1
    }
  }
  c.drawImage(images[k], -64, -64, 128, 128)
  c.restore()
}
export function pane(c, i) {
  c.save()
  c.translate(X(i), Y(i))
  const g = c.createLinearGradient(-45, -45, 40, 42)
  g.addColorStop(0, '#b9faff55')
  g.addColorStop(0.36, '#95eaff11')
  g.addColorStop(0.39, '#ffffff38')
  g.addColorStop(1, '#8ad4ff33')
  c.fillStyle = g
  c.fillRect(-46, -46, 92, 92)
  c.strokeStyle = '#a2e0ffb0'
  c.lineWidth = 1.5
  c.strokeRect(-46, -46, 92, 92)
  const p = new Path2D(
    'M-45 32 L-32 24 -29 12 -22 8 M-32 24 L-26 29 -12 27 M20 -46 L29 -31 25 -21 M29 -31 L45 -18',
  )
  stroke(c, p, '#dbf9ffd6', 1.6)
  c.restore()
}
// Bake the rain behind the interactive layer once per scene.
function wetGlass(accent) {
  const bg = surface(W),
    c = bg.getContext('2d')
  c.fillStyle = '#04090d'
  c.fillRect(0, 0, W, W)
  for (const [x, y, r, color] of [
    [0.06, 0.14, 220, accent],
    [0.95, 0.56, 200, '#008bca'],
    [0.62, 0.98, 160, accent],
    [0.68, 0.2, 150, accent],
    [0.2, 0.85, 130, '#005070'],
  ]) {
    const g = c.createRadialGradient(W * x, W * y, 0, W * x, W * y, r)
    g.addColorStop(0, color + '35')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(0, 0, W, W)
  }
  for (let j = 0; j < 1350; j++) {
    const x = Math.random() * W,
      y = Math.random() * W,
      len = Math.random() * 220
    c.fillStyle = Math.random() < 0.6 ? '#00000022' : '#86bfda0a'
    c.fillRect(x, y, Math.random() * 2, len)
    c.fillStyle = Math.random() < 0.5 ? '#ffdbc635' : '#b4e3ff38'
    c.fillRect(x, y + len, 1, Math.random() * 3)
  }
  for (let j = 0; j < 14000; j++) {
    const x = Math.random() * W,
      y = Math.random() * W,
      r = 0.3 + Math.random() ** 7 * 1.8
    c.fillStyle = '#0005'
    c.fillRect(x, y, r * 1.3, r * 1.7)
    c.fillStyle = j % 2 ? '#ffc6a635' : '#b9ebff33'
    c.fillRect(x + 0.3, y + r, r * 0.86, r * 0.75)
  }
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = P + i * S,
        y = P + j * S
      c.fillStyle = '#ffffff08'
      if (i < N) c.fillRect(x, y, S, 1)
      if (j < N) c.fillRect(x, y, 1, S)
      const g = c.createRadialGradient(x - 1.5, y - 2, 0.4, x, y, 4.6)
      g.addColorStop(0, '#eee')
      g.addColorStop(0.36, '#727879')
      g.addColorStop(0.8, '#131517')
      g.addColorStop(1, '#05070d')
      c.fillStyle = g
      c.beginPath()
      c.arc(x, y, 4.2, 0, Math.PI * 2)
      c.fill()
    }
  return bg
}
export function boardView(canvas) {
  const c = canvas.getContext('2d')
  let bg
  return {
    setScene(accent) {
      bg = wetGlass(accent)
    },
    resize(ratio) {
      canvas.width = canvas.height = Math.round(W * ratio)
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
    },
    locate(ev) {
      const rect = canvas.getBoundingClientRect()
      const x = Math.floor((((ev.clientX - rect.left) / rect.width) * W - P) / S)
      const y = Math.floor((((ev.clientY - rect.top) / rect.height) * W - P) / S)
      return x < 0 || x >= N || y < 0 || y >= N ? -1 : y * N + x
    },
    render(state, time, { selected = -1, advice, move, progress = 0, wave, age, quiet, drop } = {}) {
      c.drawImage(bg, 0, 0, W, W)
      const grid = drop !== undefined ? wave.after : (wave?.grid ?? state.grid)
      const glass = wave?.glass ?? state.glass
      for (const i of glass) if (!wave || age <= (wave.hit.get(i) ?? Infinity)) pane(c, i)
      if (advice) {
        c.fillStyle = '#0003'
        c.fillRect(0, 0, W, W)
      }
      for (let i = 0; i < COUNT; i++) {
        let x = X(i),
          y = Y(i),
          z = 1,
          t = grid[i]
        if (move?.includes(i)) {
          const j = move[0] === i ? move[1] : move[0]
          x += (X(j) - x) * progress
          y += (Y(j) - y) * progress
          z = 1 + 0.13 * Math.sin(progress * Math.PI)
        } else if (drop !== undefined && wave.falls[i]) {
          const d = wave.falls[i]
          const u = clamp((drop - Math.min(34, col(i) * 4)) / (106 + Math.sqrt(d) * 50))
          const f = u < 0.8 ? (u / 0.8) ** 2 : 1 + (Math.sin((u - 0.8) * Math.PI * 5) * 0.052) / d
          y -= d * S * (1 - f)
          if (y < 0) continue
        } else if (wave && drop === undefined && wave.hit.has(i)) {
          const delay = age - wave.hit.get(i)
          if (delay >= 0) {
            if (!wave.create.has(i)) continue
            t = wave.create.get(i)
            z = 0.6 + 0.4 * clamp(delay / 90)
          } else if (delay > -155) {
            const v = 1 + delay / 155
            z = 1 + 0.17 * Math.sin(v * Math.PI) - v ** 4 * 0.32
            const k = ink[kind(t)]
            c.fillStyle = k + '38'
            c.fillRect(x - 44, y - 44, 88, 88)
            c.strokeStyle = k
            c.lineWidth = 3
            c.strokeRect(x - 44, y - 44, 88, 88)
          }
        } else if (selected === i) {
          c.strokeStyle = '#fff'
          c.lineWidth = 2.5
          c.strokeRect(x - 45, y - 45, 90, 90)
          c.fillStyle = ink[kind(t)] + '33'
          c.fillRect(x - 45, y - 45, 90, 90)
          z = 1.09
        } else if (advice?.includes(i)) {
          const n = (1 - Math.cos(time * 0.006)) * 0.5
          c.lineWidth = 1.8
          c.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.54 * n) + ')'
          c.strokeRect(x - 46, y - 46, 92, 92)
          z += 0.07 * n
          x += (X(advice[1]) - X(advice[0])) * n * 0.11 * (i === advice[0] ? 1 : -1)
          y += (Y(advice[1]) - Y(advice[0])) * n * 0.11 * (i === advice[0] ? 1 : -1)
        }
        if (wave && !quiet && age > 0 && wave.hit.size >= 4) {
          const center = wave.blasts[0]?.at ?? wave.hit.keys().next().value
          const dx = x - X(center),
            dy = y - Y(center),
            r = Math.hypot(dx, dy)
          const phase = clamp((age - r * 0.31) / 265)
          const push =
            (Math.sin(phase * Math.PI) * (1 - phase) * (wave.blasts.length ? 27 : 15)) / Math.max(r, 1)
          x += dx * push
          y += dy * push
        }
        tile(c, t, x, y, z, time)
      }
      if (advice) {
        const [a, b] = advice
        c.save()
        c.translate((X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2)
        c.rotate(Math.atan2(Y(b) - Y(a), X(b) - X(a)))
        c.fillStyle = '#fff'
        c.fill(new Path2D('M-5 -13 L10 0 -5 13 Z'))
        c.restore()
      }
    },
  }
}
