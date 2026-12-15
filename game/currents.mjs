import { spillway } from './spillway.mjs'
import { wetting } from './film.mjs'
import { currentMap } from './current.mjs'
import { W, DT, flow, wall, clamp, impactGrid } from './physics.mjs'
import { cross } from './basin.mjs'

// The pool and rigid bodies stay on the input thread. The currents see the
// latest shoreline and return the impulses where streams meet the pool.
export function currents() {
  const terrain = wall(),
    identities = new Map()
  const liquid = flow(1900),
    film = flow(2450, true),
    wet = wetting(),
    shelf = spillway(liquid, film),
    map = currentMap()
  let last = -1,
    t = 0,
    filmTime = 0,
    strikes,
    shoreline
  const pool = {
    mean: W,
    height(x) {
      const u = clamp(x / W) * (cross - 1)
      const i = Math.min(cross - 2, Math.floor(u))
      return shoreline[i] + (shoreline[i + 1] - shoreline[i]) * (u - i)
    },
  }
  function catchDrop(p, force) {
    const depth = p.y - pool.height(p.x)
    if (depth <= 0) return
    p.life = 0
    if (depth >= 9) return
    const y = p.y - depth
    map.splash(p.x, y, force)
    // A fast stream punches a deeper cavity than the thin film on a face.
    const momentum = Math.min(2, Math.max(0.12, (p.mass * p.vy) / 130))
    if (strikes) strikes.push(p.x, y, force, force * momentum)
  }
  function step(dt) {
    t += dt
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
  }
  const grid = impactGrid()
  let indexed = false, filmCount = 0
  // Impact responses change velocities, so buckets stay valid for the
  // whole tick. A fracture can also release fresh film into the stream.
  function nearby(x, y, reach) {
    if (!indexed) {
      grid.clear()
      for (const drop of liquid.drops) grid.add(drop)
      filmCount = 0
      indexed = true
    }
    while (filmCount < film.drops.length) grid.add(film.drops[filmCount++])
    return grid.near(x, y, reach)
  }
  // Project momentum from a large falling rock into the nearby current.
  function displace(p) {
    for (const drop of nearby(p.x, p.y, p.radius + 6)) {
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
    for (const p of nearby(x, y, 62)) {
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
    for (const p of nearby(x, y, 66)) {
      const dy = p.y - y,
        dx = p.x - x
      if (Math.abs(dx) > 66 || dy < -66 || dy > 28) continue
      const weight = 1 - Math.abs(dy + 19) / 47
      p.vx -= dx * weight * (1.3 + 1.8 * p.phase)
      p.vy += weight * 44
    }
  }

  // Structured cloning loses object identity. Keep each film attached to its stone.
  function identify(s) {
    const id = s.identity.id
    const existing = identities.get(id)
    if (existing) s.identity = existing
    else identities.set(id, s.identity)
  }
  return ({ stones, mean, line, steps, events, prime }) => {
    pool.mean = mean
    shoreline = line
    for (const stone of stones) if (stone) identify(stone)
    terrain.update(stones)
    if (prime) {
      // Let the inlet reach the pool before revealing the first frame.
      strikes = null
      for (let i = 0; i < 360; i++) step(1 / 30)
    }
    strikes = []
    let j = 0
    for (let i = 0; i <= steps; i++) {
      if (i) step(DT)
      indexed = false
      while (j < events.length && events[j][0] === i) {
        const [, type, a, b, c] = events[j++]
        if (type === 'release') {
          identify(a)
          release(a)
        } else if (type === 'displace') displace(a)
        else if (type === 'compress') compress(a, b, c)
        else map.splash(a, b, c)
      }
    }
    identities.clear()
    for (const s of stones) if (s) identities.set(s.identity.id, s.identity)
    map.update(liquid.drops, stones, t - last, film.drops, wet)
    last = t
    const beads = []
    for (const p of liquid.drops) {
      if (p.y < 0 || p.y > W + 50 || p.air < 0.22 || p.phase > 0.16) continue
      const x = p.x + 15 * Math.sin(p.phase * 238 + p.y * 0.022)
      const y = p.y + 6 * Math.sin(p.phase * 50)
      const r = p.phase * 2 + 0.55
      beads.push(x, y, x + 0.35 * r, y + r)
    }
    const { width, height, start, pitch, pixels, film: runoff, coat, motion } = map
    return {
      width,
      height,
      start,
      pitch,
      pixels,
      film: runoff,
      coat,
      motion,
      surface: shelf.sample(),
      t,
      strikes,
      beads,
    }
  }
}
