// Match-three rules over soft bodies. Every piece settles, melts and falls on its own clock.
import { N, COUNT, ROW, COLUMN, adjacent, col, createLevel, row } from '../engine.mjs'
import { Body, World, tune } from './soft.mjs'

export { N }
export const WALL = -2 // a cell nobody can swap with
const EMPTY = []
const SCRATCH = new Int8Array(COUNT)
const ease = (t) => t * t * (3 - 2 * t)
const rand = (a, b) => a + Math.random() * (b - a)

export function lines(kinds) {
  let groups = null
  for (let dir = 0; dir < 2; dir++) {
    const step = dir ? N : 1
    for (let n = 0; n < N; n++) {
      const base = dir ? n : n * N
      for (let j = 0; j < N; ) {
        const start = j, k = kinds[base + j * step]
        if (!(k >= 0)) {
          j++
          continue
        }
        while (++j < N && kinds[base + j * step] === k) {}
        const len = j - start
        if (len < 3) continue
        const cells = []
        for (let c = start; c < j; c++) cells.push(base + c * step)
        const group = { cells, axis: dir ? COLUMN : ROW, at: -1, large: len >= 5 }
        if (!groups) groups = [group]
        else {
          for (let i = groups.length - 1; i >= 0; i--) {
            const old = groups[i]
            let crossing = -1
            for (let u = 0; u < old.cells.length; u++) {
              if (cells.includes(old.cells[u])) {
                crossing = old.cells[u]
                break
              }
            }
            if (crossing < 0) continue
            group.at = crossing
            group.large ||= old.large
            for (let u = 0; u < old.cells.length; u++) {
              if (!group.cells.includes(old.cells[u])) group.cells.push(old.cells[u])
            }
            groups.splice(i, 1)
          }
          groups.push(group)
        }
      }
    }
  }
  return groups || EMPTY
}

function hasRunAt(g, i) {
  const k = g[i]
  if (!(k >= 0)) return false
  const c = i % N, r = (i - c) / N
  let n = 1
  for (let x = c - 1; x >= 0 && g[i - (c - x)] === k; x--) n++
  for (let x = c + 1; x < N && g[i + (x - c)] === k; x++) n++
  if (n >= 3) return true
  n = 1
  for (let y = r - 1; y >= 0 && g[i - (r - y) * N] === k; y--) n++
  for (let y = r + 1; y < N && g[i + (y - r) * N] === k; y++) n++
  return n >= 3
}

export function hasOption(kinds) {
  for (let i = 0; i < COUNT; i++) SCRATCH[i] = kinds[i] >= 0 || kinds[i] === WALL ? kinds[i] : -1
  for (let a = 0; a < COUNT; a++) {
    const ka = SCRATCH[a]
    if (ka === WALL) continue
    if (a % N < N - 1) {
      const b = a + 1, kb = SCRATCH[b]
      if (ka !== kb && kb !== WALL) {
        SCRATCH[a] = kb; SCRATCH[b] = ka
        const hit = hasRunAt(SCRATCH, a) || hasRunAt(SCRATCH, b)
        SCRATCH[a] = ka; SCRATCH[b] = kb
        if (hit) return true
      }
    }
    if (a + N < COUNT) {
      const b = a + N, kb = SCRATCH[b]
      if (ka !== kb && kb !== WALL) {
        SCRATCH[a] = kb; SCRATCH[b] = ka
        const hit = hasRunAt(SCRATCH, a) || hasRunAt(SCRATCH, b)
        SCRATCH[a] = ka; SCRATCH[b] = kb
        if (hit) return true
      }
    }
  }
  return false
}

export function options(kinds) {
  const moves = []
  for (let i = 0; i < COUNT; i++) SCRATCH[i] = kinds[i] >= 0 || kinds[i] === WALL ? kinds[i] : -1
  const existing = lines(SCRATCH).length > 0
  for (let a = 0; a < COUNT; a++) {
    const ka = SCRATCH[a]
    if (ka === WALL) continue
    if (a % N < N - 1) {
      const b = a + 1, kb = SCRATCH[b]
      if (ka !== kb && kb !== WALL) {
        SCRATCH[a] = kb; SCRATCH[b] = ka
        if (existing || hasRunAt(SCRATCH, a) || hasRunAt(SCRATCH, b)) {
          const groups = lines(SCRATCH)
          if (groups.length) moves.push({ a, b, groups, special: 0 })
        }
        SCRATCH[a] = ka; SCRATCH[b] = kb
      }
    }
    if (a + N < COUNT) {
      const b = a + N, kb = SCRATCH[b]
      if (ka !== kb && kb !== WALL) {
        SCRATCH[a] = kb; SCRATCH[b] = ka
        if (existing || hasRunAt(SCRATCH, a) || hasRunAt(SCRATCH, b)) {
          const groups = lines(SCRATCH)
          if (groups.length) moves.push({ a, b, groups, special: 0 })
        }
        SCRATCH[a] = ka; SCRATCH[b] = kb
      }
    }
  }
  return moves
}

export class Board {
  constructor(on) {
    this.on = on
    this.world = new World(N)
    this.cells = Array(COUNT).fill(null)
    this.seen = new Int8Array(COUNT)
    this.groups = []
    this.swaps = []
    this.pairs = true // equals start melting at two instead of three
    this.free = false
    this.top = -3
    this.spray = { n: 11, g: 34, drag: 1.4, life: 0.75, size: 1 }
    this.score = this.chain = this.calm = 0
    this.next = null
    this.blasts = []
    this.deal()
  }
  deal() {
    this.next = createLevel(0, Math.floor(Math.random() * 2 ** 32)).grid
  }
  fillKinds(settled, out) {
    const cells = this.cells
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      out[i] = b && !b.group && (!settled || this.settled(b)) ? b.kind : -1
    }
    return out
  }
  kinds(settled) {
    const cells = this.cells, out = new Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      out[i] = b && !b.group && (!settled || this.settled(b)) ? b.kind : NaN
    }
    return out
  }
  settled(b) {
    if (b.partner || b.group || b.wait) return false
    const dx = b.cx - b.hx, dy = b.cy - b.hy
    return dx * dx + dy * dy < 0.04 && b.vx * b.vx + b.vy * b.vy < 9
  }
  hit(x, y) {
    const i = Math.floor(y) * N + Math.floor(x)
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : i
  }
  valid(a, b) {
    if (this.free) return true
    this.fillKinds(false, SCRATCH)
    const t = SCRATCH[a]
    SCRATCH[a] = SCRATCH[b]
    SCRATCH[b] = t
    return hasRunAt(SCRATCH, a) || hasRunAt(SCRATCH, b)
  }
  ready(i) {
    const b = this.cells[i]
    if (!b || b.group || b.partner) return false
    const dx = b.cx - b.hx, dy = b.cy - b.hy
    return dx * dx + dy * dy < 0.36
  }
  begin(i, j, side = 1) {
    if (!adjacent(i, j) || !this.ready(i) || !this.ready(j)) return null
    const a = this.cells[i], b = this.cells[j]
    const swap = { a, b, i, j, s: 0, side, state: 'drag', valid: this.valid(i, j) }
    a.partner = b
    b.partner = a
    a.grip = b.grip = 2.4
    a.wait = b.wait = 0
    this.swaps.push(swap)
    return swap
  }
  drag(swap, d) {
    if (swap.state !== 'drag') return
    d = Math.max(0, d)
    swap.s = swap.valid ? Math.min(0.6, d * 0.8) : 0.34 * (1 - Math.exp(-d * 1.7))
    if (swap.valid && d > 0.55) this.release(swap, true)
  }
  release(swap, go) {
    if (swap.state !== 'drag') return
    if (go && !swap.valid) {
      swap.state = 'nope'
      this.on('nope', swap.a.cx)
      return
    }
    swap.state = go ? 'go' : 'back'
    if (!go) return
    this.cells[swap.i] = swap.b
    this.cells[swap.j] = swap.a
    this.on('squeeze', swap.a.cx)
  }
  move(swap, dt) {
    const { a, b, i, j, side } = swap
    if (swap.state === 'go') swap.s = Math.min(1, swap.s + dt / 0.27)
    if (swap.state === 'back') swap.s = Math.max(0, swap.s - dt / 0.16)
    if (swap.state === 'nope') {
      swap.s += dt / 0.2
      if (swap.s > 0.42) swap.state = 'back'
    }
    const x0 = col(i) + 0.5, y0 = row(i) + 0.5, x1 = col(j) + 0.5, y1 = row(j) + 0.5
    const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5, ux = (x1 - x0) * 0.5, uy = (y1 - y0) * 0.5
    const c = Math.cos(Math.PI * swap.s), s = 0.52 * Math.sin(Math.PI * swap.s) * side
    a.hx = mx - ux * c + uy * s
    a.hy = my - uy * c - ux * s
    b.hx = mx + ux * c - uy * s
    b.hy = my + uy * c + ux * s
    if ((swap.state === 'go' && swap.s >= 1) || (swap.state === 'back' && swap.s <= 0)) {
      a.partner = b.partner = null
      a.grip = b.grip = 1
      this.swaps.splice(this.swaps.indexOf(swap), 1)
      this.home()
    }
  }
  home() {
    const cells = this.cells
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      if (!b || b.partner || b.group || b.wait) continue
      const c = i % N, r = (i - c) / N
      if (!b.melt) {
        b.hx = c + 0.5
        b.hy = r + 0.5
        continue
      }
      const k = b.kind, bm = b.melt
      let dx = 0, dy = 0, o
      if (c > 0 && (o = cells[i - 1]) && o.kind === k) dx -= o.melt < bm ? o.melt : bm
      if (c < N - 1 && (o = cells[i + 1]) && o.kind === k) dx += o.melt < bm ? o.melt : bm
      if (r > 0 && (o = cells[i - N]) && o.kind === k) dy -= o.melt < bm ? o.melt : bm
      if (r < N - 1 && (o = cells[i + N]) && o.kind === k) dy += o.melt < bm ? o.melt : bm
      b.hx = c + 0.5 + 0.09 * dx
      b.hy = r + 0.5 + 0.09 * dy
    }
  }
  fall() {
    const cells = this.cells, bodies = this.world.bodies
    for (let x = 0; x < N; x++) {
      let dest = COUNT - N + x, order = 0
      for (let i = dest; i >= 0; i -= N) {
        const b = cells[i]
        if (!b) continue
        if (b.group || b.partner) {
          dest = i - N
          continue
        }
        if (dest !== i) {
          cells[dest] = b
          cells[i] = null
          b.wait = Math.max(b.wait || 0, 0.012 + 0.035 * order++ + rand(0, 0.03))
          b.air = true
        }
        dest -= N
      }
      if (dest < 0) continue
      let high = this.top - 0.1
      for (let k = 0; k < bodies.length; k++) {
        const b = bodies[k]
        if (Math.abs(b.cx - x - 0.5) < 0.7 && b.cy - 0.5 < high) high = b.cy - 0.5
      }
      for (; dest >= 0; dest -= N) {
        const b = this.spawn(dest, high)
        high = b.cy - 0.5
        cells[dest] = b
      }
    }
    this.next = null
  }
  take(dest) {
    return this.next ? this.next[dest] : Math.floor(Math.random() * 5)
  }
  spawn(dest, high) {
    const kind = this.take(dest)
    const hx = col(dest) + 0.5, hy = row(dest) + 0.5
    const b = new Body(kind, hx + rand(-0.12, 0.12), high - 0.6 - rand(0, 0.35))
    b.hx = hx
    b.hy = hy
    b.air = true
    const spin = rand(-3, 3), wide = rand(-2.2, 2.2)
    for (let i = 0; i < b.x.length; i += 2) {
      const rx = b.x[i] - b.cx, ry = b.x[i + 1] - b.cy
      b.v[i] = wide * rx - spin * ry
      b.v[i + 1] = 3 - wide * ry + spin * rx
    }
    this.world.bodies.push(b)
    return b
  }
  fuse(list) {
    const group = { list, t: 0, kind: list[0].kind }
    let gx = 0, gy = 0
    for (let i = 0; i < list.length; i++) {
      gx += list[i].hx
      gy += list[i].hy
    }
    group.x = gx / list.length
    group.y = gy / list.length
    for (const b of list) {
      b.group = group
      b.from = [b.hx, b.hy]
    }
    this.groups.push(group)
    this.chain++
    this.calm = 0
    this.on('melt', group.x, group)
    return group
  }
  stuck() {
    return !this.free && !hasOption(this.fillKinds(false, SCRATCH))
  }
  update(dt) {
    const { cells, swaps, groups, blasts } = this
    if (swaps.length === 1) this.move(swaps[0], dt)
    else if (swaps.length > 1) for (const s of [...swaps]) this.move(s, dt)
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      if (b && b.wait) b.wait = b.wait > dt ? b.wait - dt : 0
    }
    this.fall()
    const kinds = this.fillKinds(true, this.seen)
    const found = lines(kinds)
    if (found.length) {
      for (let k = 0; k < found.length; k++) this.fuse(found[k].cells.map((i) => cells[i]))
    }
    let f9 = -1, f35 = -1, f12 = -1
    const pairs = this.pairs
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      if (!b) continue
      let goal = 0
      if (b.group) goal = b.group.still ? 0 : 1
      else if (pairs && kinds[i] === b.kind) {
        const c = i % N, r = (i - c) / N, k = b.kind
        if ((c > 0 && kinds[i - 1] === k) || (c < N - 1 && kinds[i + 1] === k) || (r > 0 && kinds[i - N] === k) || (r < N - 1 && kinds[i + N] === k)) goal = 0.65
      }
      if (goal !== b.melt) {
        let f
        if (goal > b.melt) {
          if (b.group) f = f9 < 0 ? (f9 = 1 - Math.exp(-dt * 9)) : f9
          else f = f35 < 0 ? (f35 = 1 - Math.exp(-dt * 3.5)) : f35
        } else f = f12 < 0 ? (f12 = 1 - Math.exp(-dt * 12)) : f12
        b.melt += (goal - b.melt) * f
      }
      if (b.air) {
        const dx = b.cx - b.hx, dy = b.cy - b.hy
        if (dx * dx + dy * dy < 0.0625) {
          b.air = false
          this.on('land', b.cx, Math.abs(b.vy), b)
        }
      }
    }
    this.home()
    if (groups.length === 1) {
      const g = groups[0]
      g.t += dt / tune.melt
      this.brew(g)
      if (g.t >= 1) this.pop(g)
    } else if (groups.length > 1) {
      for (const g of [...groups]) {
        g.t += dt / tune.melt
        this.brew(g)
        if (g.t >= 1) this.pop(g)
      }
    }
    if (blasts.length) {
      for (let i = 0; i < blasts.length; i++) blasts[i].age += dt
      while (blasts.length && blasts[0].age > 2.5) blasts.shift()
    }
    let quiet = !groups.length && !swaps.length
    if (quiet) {
      for (let i = 0; i < COUNT; i++) {
        const b = cells[i]
        if (!b || !this.settled(b)) {
          quiet = false
          break
        }
      }
    }
    this.calm = groups.length ? 0 : this.calm + dt
    if (this.calm > 1.2 && quiet) this.chain = 0
    if (quiet && this.calm > 0.4 && this.stuck()) this.clear()
  }
  brew(g) {
    const pull = 0.5 * ease(Math.min(1, g.t / 0.8)), swell = ease(Math.max(0, (g.t - 0.72) / 0.28))
    for (const b of g.list) {
      b.hx = b.from[0] + (g.x - b.from[0]) * pull
      b.hy = b.from[1] + (g.y - b.from[1]) * pull
      // Inhale, then swell until the skin gives.
      b.size = 1 - 0.1 * Math.sin(Math.PI * Math.min(1, g.t / 0.72)) + 0.2 * swell
    }
  }
  pop(g) {
    const { world, spray, cells } = this, n = g.list.length
    this.groups.splice(this.groups.indexOf(g), 1)
    const bodies = world.bodies
    let w = 0
    for (let i = 0; i < bodies.length; i++) if (bodies[i].group !== g) bodies[w++] = bodies[i]
    bodies.length = w
    for (let i = 0; i < COUNT; i++) if (cells[i]?.group === g) cells[i] = null
    for (const b of g.list) {
      world.shove(b.cx, b.cy, 5.2 * tune.blast)
      for (let i = 0; i < spray.n; i++) {
        const a = rand(0, Math.PI * 2), v = rand(1.5, 8.5) * (0.6 + 0.4 * tune.blast), r = rand(0, 0.35)
        const dx = b.cx - g.x, dy = b.cy - g.y
        world.drops.push({
          x: b.cx + r * Math.cos(a),
          y: b.cy + r * Math.sin(a),
          vx: v * Math.cos(a) + dx * 2,
          vy: v * Math.sin(a) + dy * 2 - spray.g * 0.06,
          r: (0.04 + 0.13 * Math.random() ** 2.2) * spray.size,
          kind: g.kind,
          g: spray.g,
          drag: spray.drag,
          age: 0,
          life: spray.life * rand(0.5, 1.2),
          seed: Math.random(),
        })
      }
    }
    this.blasts.push({ x: g.x, y: g.y, age: 0, power: Math.min(2, n / 3) * tune.blast, kind: g.kind })
    if (this.blasts.length > 8) this.blasts.shift()
    this.score += n * 50 * this.chain
    this.on('pop', g.x, { n, chain: this.chain, y: g.y, group: g })
  }
  // No moves left: burst the board and pour a new one.
  clear(list = [...this.cells]) {
    this.deal()
    for (const b of list) b.group = null
    list.forEach((b) => {
      const g = { list: [b], x: b.cx, y: b.cy, kind: b.kind, swept: true }
      b.group = g
      this.groups.push(g)
      this.pop(g)
    })
  }
}
