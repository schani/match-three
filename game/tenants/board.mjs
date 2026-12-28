// Soft bodies that live by the rules in grid.mjs. Every piece settles, melts and falls on its own clock.
import { COUNT, adjacent, col, createLevel, row } from '../engine.mjs'
import { AWAY, COMING, HOME, MELTING, N, NONE, WALL, fall, gather, hasOption, inLine, lines, options, swapped } from './grid.mjs'
import { Body, World, tune } from './soft.mjs'

export { N, WALL, hasOption, lines, options }
const SWAP = 0.27 // seconds two take to change places
const LATE = 0.55 // how far a group is set back when somebody joins it
const HOLD = 0.92 // it holds its breath here until everybody is in
const ease = (t) => t * t * (3 - 2 * t)
const rand = (a, b) => a + Math.random() * (b - a)

export class Board {
  constructor(on) {
    this.on = on
    this.world = new World(N)
    this.cells = Array(COUNT).fill(null)
    this.seen = Array(COUNT)
    this.where = Array(COUNT)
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
  // Whom a cell counts as.
  kindOf(b) {
    return b ? b.kind : NONE
  }
  kinds(settled) {
    return this.cells.map((b) => {
      const k = b?.group ? NONE : this.kindOf(b)
      return k === WALL || !settled || !b || this.settled(b) ? k : NONE
    })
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
    const next = this.after(a, b)
    return inLine(next, a) || inLine(next, b)
  }
  // The house once these two have changed places, as far as one can count on it: with those who melt long enough to be joined,
  // without those who are about to fall, not yet in the house, in a hand, or falling in a stack, where they may still trade floors.
  after(a, b) {
    const { cells, swaps } = this, sure = Array(COUNT)
    for (let x = 0; x < N; x++) {
      let firm = true
      for (let i = COUNT - N + x; i >= 0; i -= N) {
        const o = cells[i], g = o?.group
        if (!o || o.src) firm = false
        const held = o?.partner && i !== a && i !== b && swaps.some((s) => s.state !== 'go' && (s.a === o || s.b === o))
        const stacked = o?.air && (cells[i - N]?.air || cells[i + N]?.air)
        sure[i] = this.kindOf(o) === WALL || (firm && !held && !stacked && (!g || g.match)) ? this.kindOf(o) : NONE
        if (g && !((1 - g.t) * tune.melt > SWAP + 0.08 && this.groups.includes(g))) firm = false
      }
    }
    return swapped(sure, a, b)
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
    swap.valid = this.valid(swap.i, swap.j)
    d = Math.max(0, d)
    swap.s = swap.valid ? Math.min(0.6, d * 0.8) : 0.34 * (1 - Math.exp(-d * 1.7))
    if (swap.valid && d > 0.55) this.release(swap, true)
  }
  release(swap, go) {
    if (swap.state !== 'drag') return
    if (go && !(swap.valid = this.valid(swap.i, swap.j))) {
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
    if (swap.state === 'go') swap.s = Math.min(1, swap.s + dt / SWAP)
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
    const { cells, world } = this, { falls, rooms } = fall(cells, (b) => b.group || b.partner)
    let column = -1, order = 0, high = 0
    for (const { from, to } of falls) {
      if (column !== col(to)) (column = col(to)), (order = 0)
      const b = cells[from]
      cells[to] = b
      cells[from] = null
      b.wait = Math.max(b.wait || 0, 0.012 + 0.035 * order++ + rand(0, 0.03))
      b.air = true
    }
    column = -1
    for (const to of rooms) {
      if (column !== col(to)) {
        column = col(to)
        high = this.top - 0.1
        for (const b of world.bodies) if (Math.abs(b.cx - column - 0.5) < 0.7 && b.cy - 0.5 < high) high = b.cy - 0.5
      }
      const b = this.spawn(to, high)
      high = b.cy - 0.5
      cells[to] = b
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
  // Somebody who lands beside his like while they melt goes along; so does a group he links them to.
  join(group, list, others) {
    for (const o of others) {
      this.groups.splice(this.groups.indexOf(o), 1)
      list = [...list, ...o.list]
    }
    for (const b of list) {
      if (!b.group) b.from = [b.hx, b.hy]
      b.group = group
      group.list.push(b)
    }
    const n = group.list.length
    group.x = group.list.reduce((s, b) => s + b.from[0], 0) / n
    group.y = group.list.reduce((s, b) => s + b.from[1], 0) / n
    group.t = Math.min(group.t, LATE)
    this.on('join', group.x, group)
  }
  // Who bursts with whom. Only those who are home count, but a group waits for whoever is on his way to it.
  match() {
    const { cells, groups, seen, where } = this, open = groups.filter((g) => g.match)
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i], n = b?.group ? open.indexOf(b.group) : -1
      seen[i] = this.kindOf(b)
      where[i] = !b || b.src ? AWAY : n >= 0 ? MELTING + n : b.group ? AWAY : this.settled(b) ? HOME : !b.partner || this.swaps.some((s) => s.state === 'go' && (s.a === b || s.b === b)) ? (b.pull ? AWAY : COMING) : AWAY
    }
    const { fuse, hold } = gather(seen, where)
    open.forEach((g, n) => (g.hold = hold.has(n)))
    for (const { cells: list, into } of fuse) {
      const who = list.map((i) => cells[i]), [first, ...more] = into.map((n) => open[n]).filter((g) => groups.includes(g))
      first ? this.join(first, who, more) : (this.fuse(who).match = true)
    }
  }
  stuck() {
    return !this.free && !hasOption(this.kinds())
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
    // Whoever got another room is not home before he is there.
    this.home()
    this.match()
    const kinds = this.seen, { where } = this
    let f9 = -1, f35 = -1, f12 = -1
    const pairs = this.pairs
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      if (!b) continue
      let goal = 0
      if (b.group) goal = b.group.still ? 0 : 1
      else if (pairs && where[i] === HOME && kinds[i] === b.kind) {
        const c = i % N, r = (i - c) / N, k = b.kind
        if ((c > 0 && where[i - 1] === HOME && kinds[i - 1] === k) || (c < N - 1 && where[i + 1] === HOME && kinds[i + 1] === k) || (r > 0 && where[i - N] === HOME && kinds[i - N] === k) || (r < N - 1 && where[i + N] === HOME && kinds[i + N] === k)) goal = 0.65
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
    // A burst can change who is in line, so the next line waits until they have been matched again.
    let burst = false
    for (const g of [...groups]) {
      g.t += dt / tune.melt
      if (g.hold) g.t = Math.min(g.t, HOLD)
      this.brew(g)
      if (g.t >= 1 && !(g.match && burst)) (burst = true), this.pop(g)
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
    this.score += this.worth(n)
    this.on('pop', g.x, { n, chain: this.chain, y: g.y, group: g })
  }
  worth(n) {
    return n * 50 * this.chain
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
