import { ROW, COLUMN, NOVA, ARC, kind } from './engine.mjs'
import { W, S, X, Y, ink, clamp, stroke, surface } from './neon.mjs'
const tau = Math.PI * 2
const dots = new Map()
function halo(color) {
  if (!dots.has(color)) {
    const sprite = surface(160),
      c = sprite.getContext('2d'),
      g = c.createRadialGradient(80, 80, 0, 80, 80, 80)
    g.addColorStop(0, 'white')
    g.addColorStop(0.08, color + 'ee')
    g.addColorStop(0.23, color + '70')
    g.addColorStop(0.55, color + '1f')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(0, 0, 160, 160)
    dots.set(color, sprite)
  }
  return dots.get(color)
}
export function lightShow(canvas, board, stage) {
  const c = canvas.getContext('2d')
  let top = 0,
    h = 0,
    trails = [],
    shocks = [],
    sparks = [],
    rays = [],
    drops = [],
    shake = 0,
    tint,
    quiet = false
  const y = (i) => top + Y(i)
  function glow(x, y, col, r, a, stretch = 1) {
    c.globalAlpha = clamp(a)
    c.drawImage(halo(col), x - r, y - r * stretch, r * 2, r * 2 * stretch)
  }
  function ring(x, y, color, born, size = 140, life = 400) {
    shocks.push({ x, y, color, born, size, life })
  }
  function spray(x, y, color, born, n, speed = 1, up = false) {
    for (let i = 0; i < (quiet ? n * 0.25 : n); i++) {
      const a = up ? -Math.random() * Math.PI : Math.random() * tau,
        v = (0.09 + Math.random() ** 1.6 * 0.87) * speed
      sparks.push({
        x,
        y,
        dx: v * Math.cos(a),
        dy: v * Math.sin(a) - 0.12,
        color: i % 5 ? color : '#fff8d3',
        born,
        life: 240 + Math.random() * 490,
        size: 1 + Math.random() * 3,
        shard: i % 4 === 0,
        spin: (Math.random() - 0.5) * 0.042,
      })
    }
    if (sparks.length > 690) sparks.splice(0, sparks.length - 690)
  }
  function lightning(x1, y1, x2, y2, bright) {
    const p = new Path2D()
    p.moveTo(x1, y1)
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 17)
    for (let i = 1; i < n; i++) {
      const x = x1 + ((x2 - x1) * i) / n + (Math.random() - 0.5) * 22
      const y = y1 + ((y2 - y1) * i) / n + (Math.random() - 0.5) * 22
      p.lineTo(x, y)
      if (Math.random() < 0.16) {
        const dx = (Math.random() - 0.5) * 64,
          dy = (Math.random() - 0.5) * 64
        p.lineTo(x + dx, y + dy)
        p.lineTo(x + dx * 1.6 + 10, y + dy * 1.7)
        p.moveTo(x, y)
      }
    }
    p.lineTo(x2, y2)
    c.globalAlpha = bright * 0.76
    stroke(c, p, '#298aff', 6, 12)
    c.globalAlpha = bright
    stroke(c, p, '#deffff', 2.2)
  }
  function ray(x1, y1, x2, y2, color, t, bolt = false) {
    rays.push({ x1, y1, x2, y2, color, t, bolt })
  }
  function blast({ at, p, cells }, time) {
    const x = X(at),
      cy = y(at)
    shake = Math.max(shake, p === NOVA ? 11 : 7)
    if (p === ROW || p === COLUMN) {
      const vert = p === COLUMN,
        k = vert ? '#00dcff' : '#ff29ee'
      ray(vert ? x : 0, vert ? top - 40 : cy, vert ? x : W, vert ? top + W + 120 : cy, k, time)
      ring(x, cy, k, time, 306, 470)
      spray(x, cy, k, time, 85, 1.22)
      for (const side of [-1, 1]) {
        const ex = vert ? x : x + side * W * 0.42,
          ey = top + W + 50
        if (!vert) ray(x, cy, ex, ey, k, time + 80)
        if (!vert || side === 1) {
          ring(ex, ey, k, time + 145, 115)
          spray(ex, ey, k, time + 145, 50, 0.65, true)
        }
      }
    } else if (p === ARC) {
      for (const i of cells) ray(x, cy, X(i), y(i), '#7cdcff', time, true)
      ring(x, cy, '#4ecaff', time, 245)
    } else {
      for (let n = 0; n < 3; n++) ring(x, cy, '#ff3814', time + n * 55, 525 - n * 72, 625)
      spray(x, cy, '#ff7a32', time, 172, 1.8)
    }
  }
  function impact(w, time) {
    const hot = w.depth > 1 || w.hit.size > 4
    shake = Math.max(shake, hot ? 5 : 2)
    for (const [i, delay] of w.hit) {
      const color = ink[kind(w.grid[i])],
        t = time + delay
      ring(X(i), y(i), color, t, hot ? 141 : 97, hot ? 420 : 320)
      spray(X(i), y(i), color, t, hot ? 27 : 19, hot ? 1 : 0.68)
      if (w.glass.includes(i)) spray(X(i), y(i), '#aeeaff', t, 32)
    }
    if (hot) {
      const cells = [...w.hit.keys()]
      const x = cells.reduce((sum, i) => sum + X(i), 0) / cells.length
      const cy = cells.reduce((sum, i) => sum + y(i), 0) / cells.length
      const k = ink[kind(w.grid[cells[0]])]
      ring(x, cy, k, time, 180 + 42 * Math.min(5, w.depth), 480)
      spray(x, cy, k, time, 104, 1.75)
      spray(x, top + W + 30, k, time + 100, 34, 0.59, true)
      if (w.depth >= 3) {
        ring(x, cy, k, time + 90, 435, 580)
        spray(x, cy, '#ffb464', time + 34, 80, 2.2)
      }
    }
  }
  function collect(i, k, tx, ty, t) {
    if (!quiet) trails.push({ x: X(i), y: y(i), tx, ty, color: ink[k], t })
  }
  function frame(time, delta) {
    c.clearRect(0, 0, W, h)
    c.globalCompositeOperation = 'lighter'
    if (!quiet) {
      c.lineWidth = 1
      for (const d of drops) {
        d.y += delta * d.v
        if (d.y > h + 30) {
          d.y = -35
          d.x = Math.random() * W
        }
        c.globalAlpha = d.a * (d.y >= top && d.y <= top + W ? 0.22 : 1)
        c.strokeStyle = d.x > W * 0.6 ? '#c4e6ff' : '#ffdfd9'
        c.beginPath()
        c.moveTo(d.x, d.y)
        c.lineTo(d.x + 1, d.y - d.v * 41)
        c.stroke()
      }
      glow(60, top * 0.48, tint, 140, 0.12 + 0.06 * Math.sin(time * 0.0018))
      glow(512, h - 120, tint, 210, 0.15 + 0.06 * Math.sin(time * 0.001), 0.28)
    }
    if (shake > 0.24 && !quiet) {
      stage.style.transform =
        'translate3d(' + (Math.random() - 0.5) * shake + 'px,' + (Math.random() - 0.5) * shake + 'px,0)'
      shake *= Math.exp(-delta / 65)
    } else if (stage.style.transform) stage.style.transform = ''
    trails = trails.filter((q) => time - q.t < 490)
    for (const { x, y, tx, ty, color, t } of trails) {
      if (time < t) continue
      const u = (time - t) / 400
      for (let i = 9; i >= 0; i--) {
        const v = u - i * 0.019
        if (v < 0 || v > 1) continue
        const px = x + (tx - x) * v * v - 54 * Math.sin(v * Math.PI),
          py = y + (ty - y) * Math.pow(v, 1.4)
        glow(px, py, color, i === 0 ? 28 : 13, 1 - i / 10)
      }
    }
    shocks = shocks.filter((b) => time - b.born < b.life)
    for (const { x, y, color, born, size, life } of shocks) {
      const t = (time - born) / life
      if (t < 0) continue
      const r = size * (1 - (1 - t) ** 3),
        f = (1 - t) ** 2 * (quiet ? 0.32 : 1)
      glow(x, y, color, size * 0.93, f * 0.92)
      glow(x, y, color, size * 1.23, f * 0.94, 0.085)
      if (size > 160) glow(x, top + W + 46, color, size * 0.9, f * 0.7, 0.24)
      c.globalAlpha = f * 0.84
      c.beginPath()
      c.arc(x, y, r, 0, tau)
      c.strokeStyle = color
      c.lineWidth = (size > 175 ? 13 : 4) * (1 - t)
      c.stroke()
      c.lineWidth = 1.6
      c.strokeStyle = '#ffe7d7'
      c.stroke()
    }
    rays = rays.filter((b) => time - b.t < 390)
    for (const { x1, y1, x2, y2, color, t, bolt } of rays) {
      const u = (time - t) / 390
      if (u < 0) continue
      const a = (1 - u) * (quiet ? 0.38 : 1)
      if (bolt) {
        lightning(x1, y1, x2, y2, a)
        continue
      }
      const p = new Path2D()
      p.moveTo(x1, y1)
      p.lineTo(x2, y2)
      c.globalAlpha = a * 0.46
      stroke(c, p, color, 14 * (1 - u), 22)
      c.globalAlpha = a
      stroke(c, p, color, 6 * (1 - u), 9)
      stroke(c, p, '#fff', 2.4 * (1 - u))
      glow(x1 + (x2 - x1) * clamp(u * 2), y1 + (y2 - y1) * clamp(u * 2), color, 157, a)
    }
    sparks = sparks.filter((b) => time - b.born < b.life)
    for (const p of sparks) {
      const t = time - p.born
      if (t < 0) continue
      const f = 1 - t / p.life,
        d = 355 * (1 - Math.exp(-t / 355))
      const x = p.x + p.dx * d,
        y = p.y + p.dy * d + 0.00052 * t * t
      c.globalAlpha = f
      c.fillStyle = p.color
      if (p.shard) {
        c.save()
        c.translate(x, y)
        c.rotate(p.spin * t)
        const size = p.size * (1 + f)
        c.beginPath()
        c.moveTo(-size, 0)
        c.lineTo(0, -size * 0.66)
        c.lineTo(size * 1.8, 0)
        c.lineTo(0, size * 0.45)
        c.closePath()
        c.globalAlpha = 0.55 * f
        c.fill()
        c.lineWidth = 1
        c.strokeStyle = '#fff'
        c.globalAlpha = f
        c.stroke()
        c.restore()
      } else {
        c.strokeStyle = p.color
        c.lineWidth = p.size * 0.65 * f
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x - p.dx * f * 17, y - (p.dy * f + 0.001 * t) * 13)
        c.stroke()
        if (p.size > 2.9) glow(x, y, p.color, 11, f)
      }
    }
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }
  return {
    frame,
    impact,
    blast,
    collect,
    setQuiet(v) {
      quiet = v
    },
    reset(color) {
      tint = color
      shake = 0
      trails = []
      shocks = []
      rays = []
      sparks = []
      stage.style.transform = ''
    },
    finale(time) {
      for (let i = 0; i < 5; i++) {
        const x = 76 + i * 151,
          t = time + 110 * i
        spray(x, top + W, ink[i], t, 100, 1.7, true)
        ring(x, top + W, ink[i], t, 268, 620)
      }
    },
    resize(ratio) {
      h = (stage.clientHeight * W) / stage.clientWidth
      top = (board.offsetTop * W) / stage.clientWidth
      canvas.width = W * ratio
      canvas.height = h * ratio
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      drops = Array.from({ length: 167 }, () => ({
        x: Math.random() * W,
        y: Math.random() * h,
        v: 0.12 + Math.random() * 0.71,
        a: 0.035 + Math.random() * 0.23,
      }))
    },
  }
}
