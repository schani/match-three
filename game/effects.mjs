import { ROW, COLUMN, NOVA, ARC } from './engine.mjs'
import { W, X, Y, DT, G, wall, clamp, fly, collide, collapse, impactGrid } from './physics.mjs'
import { waterfall } from './waterfall.mjs'
import { river } from './water.mjs'
import { waterline } from './waterline.mjs'
import { surface } from './stone.mjs'
import { gameCanvas } from './timing.mjs'

const rand = Math.random
const range = (a, b) => a + (b - a) * rand()
const TAU = Math.PI * 2
function puff(color) {
  const img = surface(88),
    c = img.getContext('2d')
  const g = c.createRadialGradient(44, 44, 0, 44, 44, 44)
  g.addColorStop(0, color + 'c0')
  g.addColorStop(0.43, color + '62')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(0, 0, 88, 88)
  return img
}
const shade = puff('#010508')
const flash = puff('#fff6d4')
const heat = ['', '#ffa327', '#ffa327', '#ff420c', '#44faff']
const halos = heat.map((color) => color && puff(color))
function slash(x, y, u, v, rough = 11) {
  const segments = []
  const vein = new Path2D(),
    hairline = new Path2D()
  // Displace the fracture at progressively smaller scales. Side branches
  // dissipate before the main fault reaches the other stone.
  function split(path, ax, ay, bx, by, length) {
    if (length < 5) {
      segments.push(ax, ay, bx - ax, by - ay, path === vein ? 1 : 0)
      path.lineTo(bx, by)
      return
    }
    const k = range(-1, 1) * Math.min(0.2, rough / length)
    const mx = (ax + bx) / 2 + (by - ay) * k,
      my = (ay + by) / 2 - (bx - ax) * k
    if (path === vein && length >= 29 && length < 105 && rand() < 0.55) {
      const side = rand() < 0.5 ? -0.55 : 0.55
      hairline.moveTo(mx, my)
      split(
        hairline,
        mx,
        my,
        mx + (bx - ax) * 0.4 + (by - ay) * side,
        my + (by - ay) * 0.4 - (bx - ax) * side,
        length * 0.54,
      )
    }
    split(path, ax, ay, mx, my, length * 0.5)
    split(path, mx, my, bx, by, length * 0.5)
  }
  vein.moveTo(x, y)
  split(vein, x, y, u, v, Math.hypot(x - u, y - v))
  return { vein, hairline, segments }
}
function stroke(c, path, color, w) {
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke(path)
}
export function rockShow(element, board, stage, view, noise, layer, vista) {
  const canvas = gameCanvas(element)
  const c = canvas.getContext('2d'),
    curtain = waterfall(layer, vista, view),
    terrain = wall(),
    debris = impactGrid()
  let top, h, ratio, tint, water, dust, low, force, recoil, lift, rumble, dt, warm, whiteout, grain, interior
  let terrainRevision = -1
  let submergedGrit = 0
  const contacts = []
  let chunks = [],
    motes = [],
    fog = [],
    flares = [],
    rifts = [],
    impacts = [],
    targets = []
  function reset({ level, water: texture }) {
    tint = level.tint
    interior = view.interior()
    grain = c.createPattern(interior, 'repeat')
    water?.dispose()
    water = level.wet ? river(curtain, texture, splash) : null
    contacts.length = 0
    submergedGrit = 0
    dust = puff(level.wet ? '#afe0ef' : tint)
    chunks = []
    motes = []
    fog = []
    flares = []
    rifts = []
    impacts = []
    targets = []
    force = recoil = lift = rumble = dt = whiteout = 0
    warm = true
    stage.style.transform = ''
  }
  function immersion(i, y = Y(i)) {
    return water?.pool.immersion(X(i), y) ?? 0
  }
  function kick(power) {
    if (!low) force = Math.min(15, force + power)
  }
  function spray(x, y, n, speed, light = false) {
    const submerged = water && y > water.pool.height(x)
    for (let j = 0; j < n && motes.length < 550; j++) {
      const a = rand() * TAU,
        v = range(0.25, 1) * speed
      motes.push({
        x,
        y,
        vx: v * Math.cos(a),
        vy: v * Math.sin(a) - speed * 0.09,
        bubble: submerged && rand() < 0.62,
        r: 1.2 + (submerged ? 3.6 : 7.5) * rand() ** 4,
        bright: rand() < (light ? 0.8 : 0.25),
        age: 0,
        life: submerged ? range(0.48, 1.45) : range(0.22, 0.87),
      })
    }
  }
  function cloud(x, y, n, size) {
    for (let j = 0; j < n && fog.length < 95; j++)
      fog.push({
        x: x + range(-19, 19),
        y: y + range(-14, 14),
        vx: range(-205, 205),
        vy: range(-200, 50),
        age: 0,
        life: range(0.32, 0.88),
        size: size * range(0.6, 1.6),
      })
  }
  function impact(w, time) {
    for (const [i, delay] of w.hit) {
      impacts.push({
        i,
        due: time + delay,
        depth: w.depth,
        created: w.create.has(i),
        rock: view.face(w.grid[i], i),
        parts: view.breaks(i).parts,
        pose: { ...view.stones[i] },
      })
    }
    kick(4 + Math.min(7, w.depth * 1.15 + w.blasts.length))
    whiteout = low ? 0 : Math.min(0.075, w.depth * 0.01 + w.blasts.length * 0.012)
  }
  function split({ i, rock, parts, pose, created, depth }) {
    const { x = X(i), y = Y(i), angle = 0 } = pose
    const power = Math.min(1.65, 1 + 0.12 * (depth - 1))
    if (created) flares.push({ x, y, age: 0, size: 130 })
    if (low) return
    if (!created) {
      water?.release(pose)
      if (water) {
        const distance = Math.abs(y - water.pool.height(x))
        water.pool.strike(x, -280 * power * Math.exp(-distance / 85))
        water.pool.disturb(x, y, -240 * power * immersion(i), 54)
      }
      const cos = Math.cos(angle),
        sin = Math.sin(angle)
      for (const part of parts) {
        const r = part.radius,
          dx = part.x * cos - part.y * sin,
          dy = part.x * sin + part.y * cos
        const impulse = power * range(0.79, 1.17) * (26 / r)
        const axis = Math.atan2(-dx, dy) + range(-0.7, 0.7)
        const ca = Math.cos(axis),
          sa = Math.sin(axis)
        chunks.push({
          ...part,
          points: part.points.map(([u, v]) => {
            const x = u * ca + v * sa,
              y = v * ca - u * sa
            return [x, y, x * 0.68 + range(-5, 5), y * 0.68 + range(-5, 5)]
          }),
          axis,
          ox: part.x,
          oy: part.y,
          x: x + dx * 1.075,
          y: y + dy * 1.075,
          z: 0,
          vx: (dx * 3.9 + range(-27, 27)) * impulse,
          vy: dy * 3.4 * impulse,
          vz: range(86, 175) * impulse,
          angle,
          spin: range(-2.7, 2.7) * impulse,
          age: -range(0.008, 0.041) - (dy < 0 ? 0.02 : 0),
          sprite: rock.sprite,
          pitch: 0,
          tumble: range(2.6, 5.4) * (rand() < 0.5 ? 1 : -1) * impulse,
          thickness: Math.min(42, r * 1.29),
        })
      }
    }
    spray(x, y, Math.round(34 * power), 395 * power, created)
    cloud(x, y, 5, 72 * power)
    if (depth > 1) kick(0.38 * power)
  }
  function settle(i, speed, center) {
    if (low) return
    const x = X(i),
      y = center + 48,
      weight = Math.min(2, speed / 950)
    water?.compress(x, y, speed)
    if (water) {
      water.pool.strike(x, speed * 0.32 * Math.exp(-Math.abs(y - water.pool.height(x)) / 80))
      water.pool.disturb(x, y, speed * immersion(i, center) * 0.24, 45)
    }
    for (const side of [-1, 1]) {
      spray(x + side * 38, y, Math.ceil(4 * weight), 174 * weight, !!water)
      cloud(x + side * 33, y, 1, 45 * weight)
    }
    recoil = Math.min(320, recoil + 127 * weight)
  }
  function blast(b) {
    const x = X(b.at),
      y = Y(b.at),
      paths = []
    if (b.p === COLUMN) paths.push(slash(x, 0, x, W))
    if (b.p === ROW) paths.push(slash(0, y, W, y))
    if (b.p === ARC) for (const j of b.cells) paths.push(slash(x, y, X(j), Y(j), 18))
    if (b.p === NOVA) {
      for (const i of b.cells) {
        if (Math.hypot(X(i) - x, Y(i) - y) > 160) paths.push(slash(x, y, X(i), Y(i), 14))
      }
    }
    rifts.push({ paths, age: 0, color: heat[b.p], power: b.p })
    if (!low) {
      spray(x, y, 62, 890, true)
      flares.push({ x, y, age: 0, size: 310, power: b.p, image: halos[b.p] })
      kick(4)
    }
  }
  function finale() {
    kick(10)
    for (let i = 0; i < 7; i++) {
      const x = X(i),
        y = Y(42 + i)
      flares.push({ x, y, size: 320, age: -0.04 * i })
      if (!low) {
        spray(x, y, 60, 1720, true)
        cloud(x, y, 5, 215)
      }
    }
  }
  function collect(i, x, y, due) {
    targets.push({ x: X(i), y: Y(i), u: x, v: y - top, due })
  }
  function splash(hit) {
    contacts.push(hit)
    if (low || hit.drop) return
    const { x, y, load } = hit
    spray(x, y + 9, Math.ceil(load * 6), 155, true)
    cloud(x, y, 2, 35 + 23 * load)
  }
  function advance(lag) {
    if (water && !low) water.step(DT, lag)
    else if (low) water?.pool.step(DT)
    recoil -= (lift * 1800 + recoil * 32) * DT
    lift += recoil * DT
    force *= Math.exp(-DT * 15)
    whiteout *= Math.exp(-DT * 16)
    const crowded = chunks.length > 32
    if (crowded) {
      debris.clear()
      for (let i = 0; i < chunks.length; i++) {
        const p = chunks[i]
        p.order = i
        if (p.age > 0) debris.add(p)
      }
    }
    for (let j = chunks.length - 1; j >= 0; j--) {
      const p = chunks[j]
      // Briefly hold the opening crack before the surrounding stone lets go.
      if (p.age < 0) {
        p.age += DT
        continue
      }
      const pool = water?.pool
      const impulse = fly(p, terrain, DT, pool, lag)
      const f = p.wet
      if (p.z < 178) {
        const near = crowded ? debris.near(p.x, p.y, 80) : chunks
        const end = crowded ? near.length : j
        for (let k = 0; k < end; k++) {
          const other = near[k]
          if (crowded && other.order >= j) continue
          if (other.age > 0 && Math.abs(p.x - other.x) < 76 && Math.abs(p.y - other.y) < 76) {
            const collision = collide(p, other)
            rumble += collision
            submergedGrit += f * collision
          }
        }
        if (water && f < 1 && p.z < 39 && p.radius > 13) water.displace(p)
      }
      if (impulse > 240) {
        rumble += impulse
        submergedGrit += f * impulse
        spray(p.x, p.y + p.radius, 5, impulse * 0.45, !!water)
      }
      if (p.x < -80 || p.x > W + 80 || p.y > (water ? W : h - top) + 66 || p.age > 3.5) {
        chunks[j] = chunks[chunks.length - 1]
        chunks.pop()
      }
    }
    for (let j = motes.length - 1; j >= 0; j--) {
      const p = motes[j]
      p.age += DT
      if (p.age >= p.life || p.y > h - top) {
        motes[j] = motes[motes.length - 1]
        motes.pop()
        continue
      }
      if (water && p.y > water.pool.height(p.x)) {
        // Entrained air rises while fine grit settles out of suspension.
        const speed = Math.hypot(p.vx, p.vy)
        const drag = 1 / (1 + DT * speed * (p.bubble ? 0.022 : 0.09) / p.r)
        p.vy = (p.vy + G * (p.bubble ? -0.65 : 0.38) * DT) * drag
        p.vx *= drag
      } else if (p.bubble) {
        p.age = p.life
        continue
      } else {
        p.vy += G * 0.75 * DT
        p.vx *= 0.99
      }
      p.x += p.vx * DT
      p.y += p.vy * DT
    }
    for (const f of fog) {
      f.x += f.vx * DT
      f.y += f.vy * DT
      f.vx *= 0.964
      f.vy *= 0.981
      f.age += DT
    }
    for (const r of rifts) r.age += DT
    for (const f of flares) f.age += DT
  }
  // Orthographic projection of a thick, rotating prism. Each exposed rock
  // facet has its own normal, so its brightness changes as the block rolls.
  function drawShard(c, p) {
    const cs = Math.cos(p.pitch),
      sn = Math.sin(p.pitch)
    const depth = p.thickness * sn,
      scale = 1 + Math.min(0.22, p.z * 0.00145)
    const points = p.points
    c.save()
    if (water) c.globalAlpha = clamp((W + 18 - p.y) / 82)
    c.translate(p.x, p.y)
    c.rotate(p.angle + p.axis)
    c.scale(scale, scale)
    c.translate(0, -depth * 0.5)
    if (Math.abs(depth) > 1) {
      const a = p.angle + p.axis,
        ca = Math.cos(a),
        sa = Math.sin(a)
      const base = new Path2D()
      const facets = []
      for (let j = 0; j < points.length; j++) {
        const [x, y, bx, by] = points[j],
          [u, v, bu, bv] = points[(j + 1) % points.length]
        const dx = u - x,
          dy = v - y
        const ax = bx - x,
          ay = by - y
        // Back-face culling after projecting the tapered, chipped edge.
        if (dx * depth + cs * (dx * ay - dy * ax) >= 0) continue
        const path = new Path2D()
        path.moveTo(x, y * cs)
        path.lineTo(u, v * cs)
        path.lineTo(bu, bv * cs + depth)
        path.lineTo(bx, by * cs + depth)
        path.closePath()
        base.addPath(path)
        const normalY = -cs * dx + (sn * (dx * ay - dy * ax)) / p.thickness
        const light =
          (0.9 * (ca * -normalY - sa * dy) - 0.34 * (ca * dy - sa * normalY)) /
          Math.max(1, Math.hypot(dx, dy))
        facets.push([path, clamp(0.49 + light * 0.39 + Math.sin(j * 7.71) * 0.18)])
      }
      c.fillStyle = grain
      c.strokeStyle = grain
      c.lineWidth = 1.8
      c.stroke(base)
      c.fill(base)
      for (const [path, lit] of facets) {
        c.fillStyle =
          lit > 0.79 ? 'rgba(233,239,240,' + (lit - 0.79) + ')' : 'rgba(4,8,11,' + (0.79 - lit) + ')'
        c.fill(path)
      }
    }
    if (cs < 0) {
      c.translate(0, depth)
      c.scale(0.72, 0.72)
    }
    c.scale(1, cs)
    c.rotate(-p.axis)
    c.clip(p.path)
    c.fillStyle = grain
    c.fill(p.path)
    if (cs >= 0) c.drawImage(p.sprite, -52 - p.ox, -52 - p.oy, 104, 104)
    c.fillStyle = 'rgba(5,7,9,' + (cs < 0 ? 0.19 : 0.36 * (1 - cs)) + ')'
    c.fill(p.path)
    stroke(c, p.path, '#06080a95', 3.3)
    stroke(c, p.path, '#f8f5e47d', 1)
    c.restore()
  }
  function drawChunks(c, painter) {
    chunks.sort((a, b) => a.z - b.z)
    if (painter) return painter.debris(chunks, shade)
    for (const p of chunks) {
      const d = Math.max(0, p.z),
        r = 2.1 * p.radius + d * 0.19
      c.globalAlpha = 0.94 * clamp(1 - d / 208)
      c.drawImage(shade, p.x + d * 0.11 - r, p.y + 11 + d * 0.28 - r, 2 * r, 2 * r)
    }
    c.globalAlpha = 1
    for (const p of chunks) drawShard(c, p)
  }
  function frame(time, elapsed) {
    if (terrainRevision !== view.revision) {
      terrain.update(view.stones)
      terrainRevision = view.revision
    }
    for (let i = impacts.length - 1; i >= 0; i--) if (impacts[i].due <= time) split(impacts.splice(i, 1)[0])
    dt += Math.min(65, elapsed) * 0.001
    // Round to the nearest tick so 8/9 ms timestamps give one step per refresh.
    while (dt >= DT / 2) {
      dt -= DT
      advance(Math.max(0, dt))
    }
    if (contacts.length) {
      noise('splash', contacts)
      contacts.length = 0
    }
    if (rumble > 950) {
      noise('grit', Math.min(1, rumble / 2800), 0, submergedGrit / rumble)
      rumble = submergedGrit = 0
    }
    const gpu = !low && !!water && curtain.hardware
    if (element.hidden !== gpu) element.hidden = gpu
    if (gpu) {
      if (chunks.length) view.composite(drawChunks)
      water.render(c, top, h, view.stones, elapsed, { time, fog, rifts, flares, whiteout, motes })
    } else drawOverlay(time, elapsed)
    fog = fog.filter((p) => p.age < p.life)
    rifts = rifts.filter((r) => r.age < 0.26)
    flares = flares.filter((f) => f.age < 0.24)
    stage.style.transform =
      (force > 0.18 || Math.abs(lift) > 0.1) && !low
        ? 'translate3d(' +
          Math.sin(time * 0.121) * force * 0.4 +
          'px,' +
          (Math.cos(time * 0.094) * force * 0.45 + lift) +
          'px,0)'
        : ''
  }
  function drawOverlay(time, elapsed) {
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.clearRect(0, 0, W + 1, h + 1)
    c.translate(0, top)
    if (!low && water) {
      // Shards and intact stones share one refracted image.
      if (chunks.length) view.composite(drawChunks)
      water.render(c, top, h, view.stones, elapsed)
    } else if (!low) {
      c.fillStyle = tint
      for (let j = 0; j < 78; j++) {
        const u = (j * 0.486 + time * (0.000045 + (j % 5) * 0.000012)) % 1
        const x = (179 * j + 65 * Math.sin(3 * u + j) + W) % W
        c.globalAlpha = 0.2 + 0.36 * Math.sin(u * Math.PI)
        c.fillRect(x, u * h - top, (j % 3) + 0.6, (j % 3) + 0.6)
      }
      c.globalAlpha = 1
    }
    // Light from an exposed seam catches the spray on both sides of the stone.
    if (!low && water) {
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 0.28 + 0.055 * Math.sin(time * 0.008)
      for (const s of view.stones) {
        if (!s?.power) continue
        const dx = s.power === COLUMN ? 0 : 45,
          dy = s.power === ROW ? 0 : 45
        for (const sign of [-1, 1]) {
          c.drawImage(halos[s.power], s.x + sign * dx - 48, s.y + sign * dy - 48, 96, 96)
        }
      }
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = 1
    }
    for (const p of fog) {
      const a = p.age / p.life,
        r = p.size * (0.28 + a)
      c.globalAlpha = (water && p.y > water.pool.height(p.x) ? 0.19 : 0.37) * clamp(1 - a)
      c.drawImage(dust, p.x - r, p.y - r, r * 2, r * 2)
    }
    c.globalAlpha = 1
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.lineJoin = 'round'
    for (const r of rifts) {
      const heat = 1 - clamp(r.age / 0.26)
      c.globalAlpha = heat ** 2 * (low ? 0.25 : 1)
      for (const { vein, hairline } of r.paths) {
        stroke(c, vein, r.color + '18', 21 * heat)
        stroke(c, vein, r.color + '42', 8 * heat)
        stroke(c, hairline, r.color + 'b0', 1.2)
        stroke(c, vein, r.color, 3 * heat)
        stroke(c, vein, '#ffffef', 1.4 * heat)
      }
    }
    c.restore()
    c.globalAlpha = 1
    if (!water) drawChunks(c)
    c.globalCompositeOperation = 'lighter'
    for (const f of flares) {
      if (f.age < 0) continue
      const a = clamp(f.age / 0.24),
        r = f.size * (0.6 + a)
      c.globalAlpha = (1 - a) ** 2 * (low ? 0.24 : 0.68)
      c.drawImage(f.image ?? flash, f.x - r, f.y - r, r * 2, r * 2)
    }
    if (whiteout > 0.002) {
      c.globalAlpha = whiteout
      c.fillStyle = tint
      c.fillRect(0, -top, W, h)
    }
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    for (const p of motes) {
      if (p.bubble) {
        const r = p.r * clamp((p.life - p.age) * 4)
        c.beginPath()
        c.arc(p.x, p.y, r, 0, TAU)
        c.fillStyle = '#03152066'
        c.fill()
        c.lineWidth = 0.85
        c.strokeStyle = '#a3edff9b'
        c.stroke()
        c.beginPath()
        c.arc(p.x - r * 0.32, p.y - r * 0.35, r * 0.34, 0, TAU)
        c.fillStyle = '#efffffeb'
        c.fill()
        continue
      }
      if (p.bright) {
        c.beginPath()
        c.moveTo(p.x, p.y)
        c.lineTo(p.x - p.vx * 0.006, p.y - p.vy * 0.006)
        c.lineWidth = Math.min(2.2, p.r * 0.55)
        c.strokeStyle = tint
        c.stroke()
        continue
      }
      const { x, y, r } = p
      const dx = Math.cos(y * 0.008 + r * 23) * r,
        dy = Math.sin(y * 0.008 + r * 23) * r
      c.fillStyle = '#191c1e'
      c.beginPath()
      c.moveTo(x + dx, y + dy)
      c.lineTo(x + dy, y - dx)
      c.lineTo(x - dx * 1.4, y - dy * 1.4)
      c.lineTo(x - dy * 0.7, y + dx * 0.7)
      c.closePath()
      c.fill()
      c.fillStyle = '#9da2a4'
      c.beginPath()
      c.moveTo(x + dx, y + dy)
      c.lineTo(x + dy, y - dx)
      c.lineTo(x - dx * 0.34, y - dy * 0.34)
      c.fill()
    }
    targets = targets.filter((p) => time - p.due < 395)
    for (const p of targets) {
      const u = clamp((time - p.due) / 395)
      if (u <= 0) continue
      const x = p.x + (p.u - p.x) * u,
        y = p.y + (p.v - p.y) * u - 315 * u * (1 - u)
      c.drawImage(flash, x - 17, y - 17, 34, 34)
      c.fillStyle = '#fffbe4'
      c.beginPath()
      c.arc(x, y, 4, 0, TAU)
      c.fill()
    }
    if (water && (low || layer.hidden)) waterline(c, view.canvas, water.pool, low)
  }
  return {
    reset,
    immersion,
    displace(a, b) {
      if (!water || low) return
      for (const i of [a, b]) water.pool.disturb(X(i), Y(i), (i === a ? -1 : 1) * 126 * immersion(i), 56)
    },
    level(fraction, receding = false) {
      water.pool.setLevel(fraction * W, receding)
    },
    collapse(falls, release) {
      return collapse(falls, water?.pool, release)
    },
    impact,
    settle,
    blast,
    finale,
    collect,
    frame,
    get independent() {
      return !low && canvas !== element && (water ? curtain.independent : board !== view.canvas)
    },
    prepare() {
      if (warm && water && !low) {
        warm = false
        const pending = water.prime(view.stones)
        view.prepare(shade)
        return pending
      }
    },
    setQuiet(v) {
      curtain.setBoard(water && !v ? interior : null)
      low = v
    },
    resize(d) {
      curtain.resize()
      ratio = d
      const scale = W / stage.clientWidth
      top = board.offsetTop * scale
      h = stage.clientHeight * scale
      canvas.width = Math.round(W * d)
      canvas.height = Math.round(h * d)
    },
  }
}
