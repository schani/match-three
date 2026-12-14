import { spillway, columns, rows, pitch, rim } from './spillway.mjs'
import { basin, poolDepth, viewSlope } from './basin.mjs'
import { wetting } from './film.mjs'
import { currentMap } from './current.mjs'
import { W, G, DT, flow, spraySpeed } from './physics.mjs'
const random = Math.random
const between = (a, b) => a + random() * (b - a)
function streak(c, x, y, u, v) {
  c.moveTo(x, y)
  c.lineTo(u, v)
}
function stroke(c, color, w) {
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}

// Software fallback uses the same volume and contact map on devices without WebGL 2.
function software(map) {
  const canvas = document.createElement('canvas')
  canvas.width = map.width
  canvas.height = map.height
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(map.width, map.height)
  return (c, t, surface) => {
    const d = image.data,
      p = map.pixels
    for (let k = 0; k < p.length; k += 4) {
      const x = (k / 4) % map.width,
        y = Math.floor(k / 4 / map.width)
      const wave =
        0.5 +
        0.25 * Math.sin(y * 0.47 - t * 8 + Math.sin(x * 2.3)) +
        0.25 * Math.cos(y * 0.23 - t * 4 + x * 0.8)
      const weight = Math.max((p[k] * p[k + 3]) / 255, p[k + 1], p[k + 2] * 0.65)
      const free = map.film[k] + map.coat[k]
      const slope = x ? (free - map.film[k - 4] - map.coat[k - 4]) / 100 : 0
      const glint = Math.min(1, free / 95) * Math.min(1, Math.abs(slope) + 0.28 * wave)
      const mist = weight * 0.62 + (map.film[k] * map.film[k + 2]) / 360
      const light = mist + 133 * glint
      const opacity = light + map.coat[k + 1] * 0.3
      const v =
        (Math.min(1, 0.24 + weight / 450 + wave * 0.51 + p[k + 1] / 410 + glint * 0.66) * light) /
        Math.max(1, opacity)
      d[k] = 221 * v
      d[k + 1] = 6 + 232 * v
      d[k + 2] = 12 + 243 * v
      d[k + 3] =
        Math.min(185, opacity) *
        Math.min(1, Math.max(0, (y - (map.start - 12) / map.pitch) / 5), (map.height - y) / 18)
    }
    // Project the same free surface into the low-resolution Canvas pass.
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const k = (j * columns + i) * 4
        const h = surface[k + 1]
        if (h < 0.1) continue
        const y = rim - surface[k] - h + 0.34 * pitch * (j - rows + 1)
        const row = Math.floor((map.start + y) / map.pitch)
        const col = Math.floor(((i + 0.5) * pitch) / map.pitch)
        const v = 4 * (row * map.width + col)
        const amount = Math.min(1, h * 0.27)
        d[v] = 180
        d[v + 1] = 215
        d[v + 2] = 233
        d[v + 3] = Math.max(d[v + 3], amount * (40 + 0.66 * Math.abs(surface[k + 3])))
      }
    }
    ctx.putImageData(image, 0, 0)
    c.drawImage(canvas, 0, -map.start, W, map.height * map.pitch)
  }
}
export function river(renderer, texture, splash) {
  const liquid = flow(1900),
    film = flow(2450, true),
    pool = basin(enter),
    wet = wetting(),
    shelf = spillway(liquid, film),
    map = currentMap()
  let fallback,
    last = -1
  const foam = []
  let t = 0,
    filmTime = 0
  function enter(hit) {
    const { x, y, z, load } = hit
    const force = 6 + 23 * load
    map.splash(x, y, force)
    eject(x, y, z, force, spraySpeed(hit.speed))
    splash(hit)
  }
  function eject(x, y, z, force, speed = 152 + force * 15) {
    for (let i = 0; i < force && foam.length < 330; i++) {
      const angle = random() * 2 * Math.PI
      const v = between(0.36, 1) * speed
      foam.push({
        x: x + Math.cos(angle) * force * 0.42,
        y,
        z,
        vx: v * Math.cos(angle) * 0.84,
        vy: -v,
        age: 0,
        r: between(0.48, force > 2 ? 2.3 : 0.94),
      })
    }
  }
  function catchDrop(p, force) {
    const depth = p.y - pool.height(p.x)
    if (depth <= 0) return
    p.life = 0
    if (depth >= 9) return
    const y = p.y - depth
    map.splash(p.x, y, force)
    // A fast stream punches a deeper cavity than the thin film on a face.
    const momentum = Math.min(2, Math.max(0.12, p.mass * p.vy / 130))
    pool.strike(p.x, force * momentum * 104, 0, force * momentum * 0.034)
    if (random() < 0.16) eject(p.x, y, 0, force)
  }
  function step(terrain, dt = DT, lag = 0) {
    t += dt
    pool.step(dt)
    shelf.step(dt)
    film.step(terrain, dt)
    for (const p of film.drops) {
      wet.transfer(p, true, dt)
      catchDrop(p, 1)
    }
    liquid.step(terrain, dt)
    for (const p of liquid.drops) {
      wet.transfer(p, false, dt)
      if (p.hit > 95) map.impact(p)
      catchDrop(p, 2)
    }
    filmTime += dt
    if (filmTime >= 2 * DT) {
      wet.step(terrain.stones, filmTime, film, pool)
      filmTime = 0
    }
    for (let i = foam.length - 1; i >= 0; i--) {
      const p = foam[i]
      p.age += dt
      p.vy += G * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      const landed = p.vy > 0 && p.y >= pool.height(p.x, p.z)
      if (landed || p.age > 0.56) {
        if (landed && p.r > 1 && p.x >= 0 && p.x <= W) {
          pool.strike(p.x, p.r * 8, p.z, 0.026)
          splash({ x: p.x, radius: p.r, speed: p.vy, lag, drop: true })
        }
        foam[i] = foam[foam.length - 1]
        foam.pop()
      }
    }
  }
  function prime(terrain) {
    // Let the inlet reach the pool before the first frame.
    for (let i = 0; i < 360; i++) step(terrain, 1 / 30)
  }
  function render(c, top, h, stones) {
    map.update(liquid.drops, stones, t - last, film.drops, wet)
    last = t
    const surface = shelf.sample()
    if (!renderer.render(map, texture, t, top, h, surface, pool)) {
      fallback ??= software(map)
      fallback(c, t, surface)
    }
    c.save()
    // Fine beads peel off the fast stream as it strikes the rock shoulders.
    c.beginPath()
    for (const p of liquid.drops) {
      if (p.y < 0 || p.y > W + 50 || p.air < 0.22 || p.phase > 0.16) continue
      const x = p.x + 15 * Math.sin(p.phase * 238 + p.y * 0.022)
      const y = p.y + 6 * Math.sin(p.phase * 50)
      const r = p.phase * 2 + 0.55
      streak(c, x, y, x + 0.35 * r, y + r)
    }
    stroke(c, '#ebf9ff9a', 1.2)
    // Wind-driven rain across the gorge and ballistic droplets in the plunge pool.
    c.beginPath()
    for (let i = 0; i < 46; i++) {
      const y = (i * 31.8 + t * (124 + (i % 5) * 28)) % top
      const x = (i * 103.2 - y * 0.21 + W) % W
      streak(c, x, y - top, x - 3, y - top + 14)
    }
    stroke(c, '#e5f8ff30', 1.1)
    c.beginPath()
    c.lineCap = 'round'
    for (const p of foam) {
      const y = p.y + Math.min(poolDepth, p.z) * viewSlope
      streak(c, p.x, y, p.x - 0.008 * p.vx, y - 0.008 * p.vy)
    }
    stroke(c, '#e3f7ff8e', 1.4)
    c.fillStyle = '#ddf6ffbf'
    for (const p of foam) {
      if (p.r < 1) continue
      c.beginPath()
      c.arc(p.x, p.y + Math.min(poolDepth, p.z) * viewSlope, p.r, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
  }
  // Project momentum from a large falling rock into the nearby current.
  function displace(p) {
    for (const layer of [liquid, film])
      for (const drop of layer.drops) {
        const dx = drop.x - p.x,
          dy = drop.y - p.y,
          r = p.radius + 6
        const d2 = dx * dx + dy * dy
        if (d2 >= r * r || d2 < 0.01) continue
        const d = Math.sqrt(d2),
          nx = dx / d,
          ny = dy / d
        const impulse = (p.vx - drop.vx) * nx + (p.vy - drop.vy) * ny
        if (impulse <= 0) continue
        drop.vx += nx * impulse * 0.91
        drop.vy += ny * impulse * 0.91
        drop.vy = Math.max(0, drop.vy)
      }
  }
  // A closing joint squeezes its existing water out to the sides.
  function compress(x, y, speed) {
    for (const layer of [liquid, film])
      for (const p of layer.drops) {
        const dx = p.x - x,
          dy = p.y - y
        if (Math.abs(dx) > 62 || Math.abs(dy) > 22) continue
        const kick = speed * (1 - Math.abs(dy) / 22)
        p.vx += (dx < 0 ? -1 : 1) * kick * 0.28
        p.vy += kick * 0.12
        p.air = Math.min(1, kick / 570)
        map.impact({ x: p.x, y: p.y, hit: kick * 0.3, mass: p.mass })
      }
  }
  // Loss of support lets the two streams on either side spread into the void.
  function release(stone) {
    const { x, y } = stone
    wet.release(stone, film)
    for (const layer of [liquid, film])
      for (const p of layer.drops) {
        const dy = p.y - y,
          dx = p.x - x
        if (Math.abs(dx) > 66 || dy < -66 || dy > 28) continue
        const weight = 1 - Math.abs(dy + 19) / 47
        p.vx -= dx * weight * (1.3 + 1.8 * p.phase)
        p.vy += weight * 44
      }
  }
  return { prime, step, render, pool, displace, release, compress }
}
