import { columns, rows, pitch, rim } from './spillway.mjs'
import { basin, poolDepth, viewSlope } from './basin.mjs'
import { droplets } from './droplets.mjs'
import { currents } from './currents.mjs'
import { W, G, spraySpeed } from './physics.mjs'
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
  const pool = basin(enter)
  const glass = droplets(pool)
  const foam = []
  let fallback,
    worker,
    simulate,
    pending,
    frame,
    spare,
    steps = 0,
    events = []
  function receive(data) {
    spare = frame
    frame = data
    const hits = data.strikes
    for (let i = 0; i < hits.length; i += 4) {
      const x = hits[i],
        impulse = hits[i + 3]
      pool.strike(x, impulse * 104, 0, impulse * 0.034)
      if (random() < 0.16) eject(x, hits[i + 1], 0, hits[i + 2])
    }
    pending?.ready?.()
    pending = null
  }
  function local() {
    worker?.terminate()
    worker = null
    simulate = currents()
    // Clone the poses just as the worker does. Never mutate the live board.
    if (pending) receive(simulate({ ...pending, stones: structuredClone(pending.stones), prime: true }))
  }
  function send(stones, ready) {
    // At most one solve in flight. Combine elapsed ticks under back pressure.
    if (pending || (!ready && !steps && !events.length)) return
    pending = { stones, mean: pool.mean, line: pool.line, steps, events, prime: !frame, ready }
    steps = 0
    events = []
    if (simulate) {
      receive(simulate({ ...pending, stones: structuredClone(stones) }))
      return
    }
    if (!worker) {
      if (!globalThis.faultWorker) return local()
      try {
        const url = URL.createObjectURL(new Blob([globalThis.faultWorker], { type: 'text/javascript' }))
        try {
          worker = new Worker(url)
        } finally {
          URL.revokeObjectURL(url)
        }
        worker.onmessage = (e) => receive(e.data)
        worker.onerror = (e) => {
          e.preventDefault()
          local()
        }
      } catch {
        local()
        return
      }
    }
    const transfer = spare
      ? [spare.pixels, spare.film, spare.coat, spare.motion, spare.surface].map((a) => a.buffer)
      : []
    try {
      worker.postMessage({ ...pending, ready: undefined, spare }, transfer)
      spare = null
    } catch {
      local()
    }
  }
  function prime(stones) {
    return new Promise((resolve) => send(stones, resolve))
  }
  function enter(hit) {
    const { x, y, z, load } = hit
    const force = 6 + 23 * load
    events.push([steps, 'splash', x, y, force])
    eject(x, y, z, force, spraySpeed(hit.speed), Math.floor(2.5 * load + random()))
    splash(hit)
  }
  function eject(x, y, z, force, speed = 152 + force * 15, forward = 0) {
    for (let i = 0; i < force && foam.length < 330; i++) {
      const angle = random() * 2 * Math.PI
      const jet = i < forward
      const v = (jet ? between(0.82, 2.2) : between(0.36, 1)) * speed
      foam.push({
        x: x + Math.cos(angle) * force * 0.42,
        y,
        z: jet ? Math.min(z, poolDepth * between(0.28, 0.85)) : z,
        vx: v * Math.cos(angle) * (jet ? 0.42 : 0.84),
        vy: -v,
        vz: jet ? (0.2 + random() ** 1.65) * speed : 0,
        age: 0,
        r: jet ? 0.36 + 2.45 * random() ** 2.1 : between(0.48, force > 2 ? 2.3 : 0.94),
      })
    }
  }
  function step(dt, lag) {
    pool.step(dt)
    steps = Math.min(steps + 1, 8)
    for (let i = foam.length - 1; i >= 0; i--) {
      const p = foam[i]
      p.age += dt
      p.vy += G * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      const landed = p.vy > 0 && p.y >= pool.height(p.x, p.z)
      const contact = p.vz > 0 && p.z >= poolDepth
      if (landed || contact || p.age > 0.56) {
        if (contact && !landed) glass.stick(p)
        if (landed && p.r > 1 && p.x >= 0 && p.x <= W) {
          pool.strike(p.x, p.r * 8, p.z, 0.026)
          splash({ x: p.x, radius: p.r, speed: p.vy, lag, drop: true })
        }
        foam[i] = foam[foam.length - 1]
        foam.pop()
      }
    }
    glass.step(dt, renderer.hardware ? poolDepth : 0)
  }
  let t
  function render(c, top, h, stones, elapsed, effects) {
    send(stones)
    if (!frame) return
    const map = frame,
      { surface, beads } = map
    // Keep the optical ripples and rain moving between worker snapshots.
    t = (t ?? map.t) + elapsed / 1000
    if (renderer.render(map, texture, t, top, h, surface, pool, elapsed, foam, glass.drops, effects)) return
    fallback ??= software(map)
    fallback(c, t, surface)
    c.save()
    // Fine beads peel off the fast stream as it strikes the rock shoulders.
    c.beginPath()
    for (let i = 0; i < beads.length; i += 4) streak(c, beads[i], beads[i + 1], beads[i + 2], beads[i + 3])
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
    for (const p of glass.drops) {
      const { x, y, rim, ry, wetting } = p
      c.save()
      c.translate(x, y)
      const lens = c.createLinearGradient(0, -ry, (wetting - 0.5) * ry, ry)
      lens.addColorStop(0, '#09141e9b')
      lens.addColorStop(0.55, '#10243640')
      lens.addColorStop(0.87, '#bce4f79a')
      lens.addColorStop(1, '#13243286')
      c.fillStyle = lens
      c.beginPath()
      for (let i = 0; i < rim.length; i += 2) c.lineTo(rim[i], rim[i + 1])
      c.fill()
      c.restore()
    }
    c.restore()
  }
  return {
    prime,
    step,
    render,
    pool,
    dispose() {
      worker?.terminate()
      pending?.ready?.()
    },
    displace({ x, y, vx, vy, radius }) {
      events.push([steps, 'displace', { x, y, vx, vy, radius }])
    },
    release(stone) {
      events.push([steps, 'release', stone])
    },
    compress(x, y, speed) {
      events.push([steps, 'compress', x, y, speed])
    },
  }
}
