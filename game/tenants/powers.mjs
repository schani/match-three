// What guests do. Each power is a small script that runs along with the house: `yield` waits for the next step.
// g: the game. a: the act { b, k, kind }, where k is 2 when two guests work together.
import { N, adjacent, col, row } from '../engine.mjs'
import { kinds } from './families.mjs'
import { isWall, isGuest, isTenant } from './guests.mjs'
const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a)
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t))
const shuffle = (l) => l.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1])
function* over(seconds, fn = () => {}) {
  for (let t = 0; t < seconds; ) {
    const dt = yield
    fn(clamp((t += dt) / seconds), dt)
  }
}
const from = (o, x, y) => Math.hypot(o.hx - x, o.hy - y)
const near = (g, x, y, r) => g.idle().filter((o) => from(o, x, y) < r).sort((p, q) => from(p, x, y) - from(q, x, y))

export const powers = {
  // Not a power: somebody new jumps from the stage into a room of his own.
  *debut(g, a) {
    const { b } = a, home = () => shuffle(g.idle()).filter(isTenant).sort((p, q) => from(p, 3.5, 3.5) - from(q, 3.5, 3.5))[Math.floor(rand(0, 6))]
    g.cue(a, 'move')
    let o = null
    while (!o || !g.idle().includes(o)) {
      while (!(o = home())) yield
      const { hx: x, hy: y, size } = b
      yield* over(0.5, (t) => ((b.hx = mix(x, o.hx, t)), (b.hy = mix(y, o.hy, t) - 1.6 * Math.sin(Math.PI * t)), (b.size = mix(size, 1, t * t))))
    }
    g.house(b, o)
    g.world.shove(b.hx, b.hy, 6, 2.4)
    g.cue(a, 'in')
  },

  *baloney(g, a) {
    const { b, k } = a, long = k > 1 ? 3.1 : 2.1
    let left = k > 1 ? 24 : 13
    g.cue(a, 'puff')
    yield* over(0.55, (t) => (b.size = 1 + 0.55 * ease(t)))
    g.lift(a, b)
    let { hx: x, hy: y } = b, way = rand(0, TAU), goal = null
    const rank = (o) => (from(o, x, y) < 1.8) - 2 * isWall(o)
    a.trail = []
    g.cue(a, 'fly')
    yield* over(long, (t, dt) => {
      // He heads for marble, or somebody new, but never straight.
      if (!goal || goal.group || goal.partner) goal = shuffle(left > 0 ? g.idle() : g.walls().filter((o) => !o.group && !o.src)).sort((p, q) => rank(p) - rank(q))[0]
      const want = goal ? Math.atan2(goal.cy - y, goal.cx - x) : way, off = Math.atan2(Math.sin(want - way), Math.cos(want - way))
      way += (clamp(off * 9, -10, 10) + 11 * Math.sin(t * long * 7)) * dt
      const speed = 10 - 3.5 * t
      x += speed * Math.cos(way) * dt
      y += speed * Math.sin(way) * dt
      if (x < 0.4 || x > N - 0.4) (way = Math.PI - way), (x = clamp(x, 0.4, N - 0.4))
      if (y < 0.4 || y > N - 0.4) (way = -way), (y = clamp(y, 0.4, N - 0.4))
      b.hx = x
      b.hy = y
      b.size = 1.55 - 1.05 * t
      a.way = way
      a.trail.push([b.cx, b.cy])
      if (a.trail.length > 60) a.trail.shift()
      for (const o of g.idle()) if ((isWall(o) || left > 0) && Math.hypot(o.cx - b.cx, o.cy - b.cy) < (isWall(o) ? 1 : 0.62)) (left -= !isWall(o)), g.strike([o], 0, 0.1)
    })
    g.cue(a, 'spent')
    b.grip = 1
    yield* over(0.35, (t, dt) => (b.hy += 14 * t * dt))
  },

  *donna(g, a) {
    const { b, k } = a, x = b.hx, y = b.hy, w = k > 1 ? 1.4 : 0.5
    g.cue(a, 'inhale')
    yield* over(0.75, (t, dt) => ((b.size = 1 + 0.42 * ease(t)), g.world.shove(x, y, -70 * dt, 2.2)))
    const hit = g.idle().filter((o) => Math.abs(o.hx - x) < w || Math.abs(o.hy - y) < w)
    g.grab(a, hit)
    a.r = 0.4
    g.cue(a, 'sing')
    yield* over(1.7, (t, dt) => {
      a.r = 0.4 + 8.6 * t
      b.size = 1.42 + 0.05 * Math.sin(a.t * 40)
      for (const o of hit) {
        if (o.group !== a) continue
        const d = Math.hypot(o.at[0] - x, o.at[1] - y), q = clamp((a.r - d) / 1.7)
        o.hx = o.at[0] + 0.07 * q * Math.sin(a.t * 130 + d)
        o.hy = o.at[1] + 0.05 * q * Math.sin(a.t * 117 + d * 2)
        if (q === 1) g.strike([o], 0, 0.05, a), g.cue(a, 'glass', o.hx, o.hy)
      }
    })
    g.cue(a, 'bow')
    yield* over(0.45, (t) => (b.size = 1.42 - 0.4 * ease(t)))
  },

  *babushka(g, a) {
    const { b, k } = a, areas = k > 1 ? [2.3, 1.5, 1.5, 1.1, 0.6] : [1.5, 1.1, 0.8, 0.5]
    let { hx: x, hy: y } = b
    for (const [n, r] of areas.entries()) {
      a.doll = n
      g.cue(a, 'twist')
      yield* over(n ? 0.16 : 0.45, (t) => (b.hx = x + 0.06 * Math.sin(t * 40)))
      const small = 1 - 0.16 * (n + 1)
      g.cue(a, 'open', x, y)
      g.world.shove(x, y, 5, 1.2)
      g.strike(near(g, x, y, r + 0.05), 0.03, 0.1)
      if (n === areas.length - 1) break
      g.lift(a, b)
      // The next one hops to where most tenants are still standing.
      const spots = shuffle(g.idle()).filter((o) => from(o, x, y) > r + 0.6 && from(o, x, y) < 4.4), crowd = (o) => near(g, o.hx, o.hy, areas[n + 1] + 0.05).length
      const goal = spots.sort((p, q) => crowd(q) - crowd(p))[0], x0 = x, y0 = y
      if (!goal) break
      x = goal.hx
      y = goal.hy
      g.cue(a, 'hop')
      yield* over(0.42, (t) => {
        b.size = small
        b.hx = mix(x0, x, t)
        b.hy = mix(y0, y, t) - 1.3 * Math.sin(Math.PI * t)
      })
      if (!goal.group && !goal.partner) g.strike([goal], 0, 0.1)
    }
  },

  *achoo(g, a) {
    const { b, k } = a, x = b.hx, y = b.hy
    g.cue(a, 'ah1')
    yield* over(0.42, (t, dt) => ((b.size = 1 + 0.17 * Math.sin(Math.PI * t)), (b.hy = y - 0.1 * Math.sin(Math.PI * t))))
    g.cue(a, 'ah2')
    yield* over(0.72, (t, dt) => ((b.size = 1 + 0.36 * ease(t)), (b.hy = y - 0.16 * ease(t)), g.world.shove(x, y, -45 * dt, 1.8)))
    g.cue(a, 'choo')
    b.hy = y + 0.12
    const hit = near(g, x, y, k > 1 ? 2.3 : 1.5)
    g.strike(hit.filter((o) => !isTenant(o)), 0.1, 0.5)
    const sick = hit.filter(isTenant)
    g.world.shove(x, y, 9, 2.6)
    g.grab(a, sick)
    for (const o of sick) if (o.kind !== a.kind) g.turn(o, a.kind)
    yield* over(0.5, (t) => (b.size = 1.36 - 0.36 * ease(t * 3)))
    g.turn(b, a.kind)
    g.fuse([b, ...sick]).work = true
  },

  *octavia(g, a) {
    const { k } = a, owed = new Set(g.goals.filter((q) => q.left).map((q) => q.kind)), first = (o) => 2 * isWall(o) + owed.has(o.kind)
    const list = shuffle(g.idle()).sort((p, q) => first(q) - first(p)).slice(0, k > 1 ? 15 : 8)
    a.arms = list.map((o, i) => ({ o, i, k: 0 }))
    g.grab(a, list)
    g.cue(a, 'reach')
    yield* over(0.5, (t) => a.arms.forEach((l) => (l.k = ease(t * 2 - l.i / list.length))))
    g.cue(a, 'tickle')
    yield* over(1.15, (t) => {
      for (const { o, i } of a.arms) {
        const w = 0.35 + 0.65 * t
        o.hx = o.at[0] + 0.09 * w * Math.sin(a.t * 47 + i)
        o.hy = o.at[1] + 0.06 * w * Math.sin(a.t * 39 + i * 2)
        o.size = 1 + 0.09 * w * Math.sin(a.t * 33 + i * 3)
      }
    })
    g.cue(a, 'pinch')
    g.strike(list, 0.06, 0.08, a)
    yield* over(0.4 + 0.06 * list.length, (t, dt) => a.arms.forEach((l) => (l.k = l.o.burst ? Math.max(0, l.k - dt * 5) : l.k)))
  },

  *bruno(g, a) {
    const { b, k } = a, x = b.hx, y0 = b.hy, w = k > 1 ? 1.4 : 0.5
    g.cue(a, 'crouch')
    yield* over(0.42, (t) => (b.hy = y0 + 0.2 * Math.sin(Math.PI * t)))
    const hit = new Set(g.idle().filter((o) => Math.abs(o.hx - x) < w))
    g.lift(a, b)
    g.cue(a, 'jump')
    yield* over(0.5, (t) => {
      b.hy = mix(y0, -1.7, 1 - (1 - t) ** 2)
      b.size = 1 + (k > 1 ? 1.2 : 0.35) * t
    })
    yield* over(0.22)
    let y = -1.7, v = 4
    b.grip = 9
    // Every floor slows him down a little.
    while (y < 6.45) {
      const dt = yield
      v += 95 * dt
      b.hy = y += v * dt
      for (const o of hit) {
        if (o.cy > y + 0.55 || !hit.delete(o) || o.group || o.partner) continue
        v *= 0.72
        g.strike([o], 0, 0.02)
        g.cue(a, 'floor', x, o.cy)
      }
    }
    b.hy = 6.5
    g.cue(a, 'land', x, 6.8)
    for (const o of g.world.bodies) if (o !== b && !o.group) for (let i = 1; i < o.v.length; i += 2) o.v[i] -= 5 + 9 * Math.exp(-Math.abs(o.cx - x) * 0.4)
    g.strike(g.idle().filter((o) => o.hy > 6), (o) => 0.07 * Math.abs(o.hx - x), 0.12)
    yield* over(0.6, (t) => (b.size = mix(b.size, 1, 0.02)))
  },

  *watt(g, a) {
    const { b, k } = a
    g.cue(a, 'hum')
    yield* over(0.45, (t) => (b.size = 1 + 0.12 * t + 0.05 * Math.sin(a.t * 90)))
    a.path = [b]
    const shake = () => {
      for (const o of a.path) if (o !== b) (o.hx = o.at[0] + rand(-0.07, 0.07)), (o.hy = o.at[1] + rand(-0.07, 0.07))
    }
    for (let i = 0; i < (k > 1 ? 19 : 10); i++) {
      const last = a.path.at(-1), next = near(g, last.hx, last.hy, 2.3).slice(0, 5)
      if (!next.length) break
      const o = next.find(isWall) || next[Math.floor(Math.random() * next.length)]
      g.grab(a, [o])
      o.shock = true
      a.path.push(o)
      g.cue(a, 'bolt', o.hx, o.hy)
      yield* over(0.085, shake)
    }
    yield* over(0.4, shake)
    for (const o of a.path) o.shock = false
    g.strike(a.path.slice(1), 0.03, 0.05, a)
    a.path = null
    g.cue(a, 'out')
    yield* over(0.3)
  },

  *gulp(g, a) {
    const { b, k } = a, x = b.hx, y = b.hy
    g.cue(a, 'open')
    yield* over(0.35, (t) => (a.gape = ease(t)))
    const hit = near(g, x, y, k > 1 ? 2.9 : 2.05)
    g.grab(a, hit)
    g.cue(a, 'suck')
    let eaten = 0, fat = 0
    hit.forEach((o, i) => ((o.thin = true), (o.grip = 4), (o.late = i * 0.075), (o.way = 0)))
    while (eaten < hit.length || fat < eaten - 0.3) {
      const dt = yield
      for (const o of hit) {
        if (o.group !== a) continue
        if ((o.late -= dt) > 0) {
          // Those still holding on are stretched toward her.
          o.hx = o.at[0] + (x - o.at[0]) * 0.1 + 0.03 * Math.sin(a.t * 50 + o.late * 9)
          continue
        }
        const e = (o.way = Math.min(1, o.way + dt / 0.34)) ** 2
        o.hx = mix(o.at[0], x, e)
        o.hy = mix(o.at[1], y + 0.14, e) - 0.25 * Math.sin(Math.PI * e)
        o.size = 1 - 0.68 * e
        if (o.way < 1) continue
        if (isGuest(o)) o.group = null, (o.thin = false), (o.grip = 1), (o.fuse = 0.6)
        else g.eat(o)
        eaten++
        g.cue(a, 'gulp')
      }
      fat += (eaten - fat) * (1 - Math.exp(-dt * 12))
      b.size = 1 + (0.95 * fat) / Math.max(8, hit.length)
    }
    g.cue(a, 'full')
    yield* over(0.2, (t) => (a.gape = 1 - ease(t)))
    const big = b.size
    yield* over(0.5, (t) => (b.size = big + 0.04 * Math.sin(t * 30)))
    a.meal = hit.map((o) => o.kind)
    g.cue(a, 'burp')
    g.world.shove(x, y, 8, 3)
    yield* over(0.55, (t) => (b.size = mix(big, 0.8, ease(t)) + 0.05 * Math.sin(a.t * 90)))
  },

  *leon(g, a) {
    const { b, k } = a, x = b.hx, y = b.hy
    g.cue(a, 'blend')
    yield* over(0.4)
    const list = near(g, x, y, 99).filter((o) => o.kind === a.kind).slice(0, k > 1 ? 13 : 7)
    g.grab(a, list)
    for (const [i, o] of list.entries()) {
      a.lick = { o, k: 0 }
      g.cue(a, 'lick')
      yield* over(0.1, (t) => (a.lick.k = ease(t)))
      o.thin = true
      o.grip = 5
      const w = i * 2.4 + 0.6, r = 0.42 + 0.07 * Math.sqrt(i), tx = clamp(x + r * Math.cos(w), 0.45, N - 0.45), ty = clamp(y + r * Math.sin(w), 0.45, N - 0.45)
      yield* over(0.17, (t) => {
        o.hx = mix(o.at[0], tx, t * t)
        o.hy = mix(o.at[1], ty, t * t)
        o.size = 1 - 0.2 * t
      })
    }
    a.lick = null
    if (!list.length) return
    g.turn(b, a.kind)
    for (const o of [b, ...list]) (o.melt = 1), (o.thin = false), (o.grip = 1)
    g.fuse([b, ...list]).work = true
  },

  *pym(g, a) {
    const { b, k } = a, x = b.hx, y = b.hy
    g.cue(a, 'rise')
    b.thin = true
    yield* over(0.7, (t) => ((b.size = 1 + 0.75 * ease(t)), (b.hy = y - 0.35 * ease(t)), (b.hx = x + 0.08 * Math.sin(t * 20))))
    const list = g.idle().filter(isTenant), spots = list.map((o) => g.cells.indexOf(o)), plan = homes(list, spots, k > 1 ? 8 : 5)
    g.grab(a, list)
    list.forEach((o, i) => {
      o.thin = true
      o.grip = 3
      o.hop = rand(0.5, 1.1)
      o.to = [col(plan[i]) + 0.5, row(plan[i]) + 0.5]
      g.cells[plan[i]] = o
    })
    g.cue(a, 'boo')
    g.strike(g.walls(), 0.06, 0.2)
    yield* over(0.16, () => list.forEach((o) => (o.hy = o.at[1] - 0.18)))
    g.cue(a, 'jump')
    yield* over(0.75, (t) => {
      b.size = 1.75 - 0.75 * t
      list.forEach((o) => {
        const e = ease(t)
        o.hx = mix(o.at[0], o.to[0], e)
        o.hy = mix(o.at[1], o.to[1], e) - o.hop * Math.sin(Math.PI * t)
        o.size = 1 - 0.3 * Math.sin(Math.PI * t)
      })
    })
  },

  *disco(g, a) {
    const { b, k } = a, x = b.hx, y = b.hy
    a.kinds = k > 1 ? [a.kind, g.wanted(a.kind)] : [a.kind]
    g.cue(a, 'start')
    g.lift(a, b)
    yield* over(0.5, (t) => ((b.hx = mix(x, 3.5, ease(t))), (b.hy = mix(y, 0.75, ease(t)))))
    const list = shuffle(g.idle().filter((o) => a.kinds.includes(o.kind))), beat = 60 / 138
    g.grab(a, list)
    g.cue(a, 'dance')
    // Left, right, on the beat; every other tenant the other way.
    yield* over(beat * 5, () => {
      for (const o of list) {
        const q = (a.t / beat) * Math.PI, s = (Math.floor(o.at[0]) + Math.floor(o.at[1])) % 2 ? 1 : -1
        o.hx = o.at[0] + 0.15 * s * Math.sin(q)
        o.hy = o.at[1] + 0.06 - 0.2 * Math.abs(Math.sin(q))
        o.size = 0.96 + 0.08 * Math.abs(Math.sin(q))
      }
      b.hy = 0.75 + 0.08 * Math.sin(a.t * 8)
    })
    g.cue(a, 'drop')
    g.strike(list, beat / 4, 0.08, a)
    // The bass cracks the marble next to a dancer.
    g.strike(g.walls().filter((o) => list.some((p) => from(o, ...p.at) < 1.2)), 0.1, 0.3)
    yield* over(0.3 + (list.length * beat) / 4)
  },

  *lou(g, a) {
    const { b, k } = a, x = clamp(b.hx, 1.5, N - 1.5), rows = k > 1 ? 4 : 2, bed = N - 0.42
    g.lift(a, b)
    // Three thrusts at the drain. The house feels every one of them.
    const { hx, hy } = b
    a.drain = x
    a.level = N // the surface
    yield* over(0.24, (t) => ((b.hx = mix(hx, x, ease(t))), (b.hy = mix(hy, bed - 1.1, ease(t)))))
    for (let n = 0; n < 3; n++) {
      yield* over(0.09, (t) => (b.hy = bed - 1.1 * (1 - t * t)))
      g.cue(a, 'plunge', x, N)
      for (const o of g.idle()) g.push(o, 0, -(1.6 + n) * Math.exp(-0.3 * from(o, x, N)))
      yield* over(0.2, (t) => (b.hy = bed - 1.1 * ease(t * 1.4 - 0.4)))
    }
    // Stuck. He pulls until it gives.
    b.hy = bed
    g.cue(a, 'strain')
    yield* over(0.5, (t) => ((b.hy = bed - 0.5 * t * t + 0.03 * Math.sin(a.t * 90)), (b.hx = x + 0.05 * t * Math.sin(a.t * 70))))
    const all = g.idle().filter((o) => o.hy > N - rows), list = all.filter((o) => !isGuest(o)).sort((p, q) => from(p, x, N) - from(q, x, N))
    g.strike(all.filter(isGuest), 0.1, 0.6)
    g.grab(a, list)
    g.cue(a, 'pop', x, N)
    for (const o of list) Object.assign(o, { thin: true, grip: 3, way: 0, side: Math.sign(o.hx - x) || 1 })
    a.jet = 1
    const top = N - rows + 0.22, wave = (o) => 0.13 * Math.sin(a.t * 7 + o.at[0] * 1.7)
    // The flood lifts everybody off the floor.
    yield* over(0.75, (t) => {
      a.level = mix(N, top, ease(t * 1.3))
      a.jet = 1 - t
      b.hy = mix(bed, top - 0.35, ease(t * 1.6)) - 1.7 * Math.sin(Math.PI * ease(t * 1.1))
      b.turn = 9 * ease(t)
      for (const o of list) o.hy = o.at[1] - 0.3 * ease(t * 1.4) + wave(o)
    })
    // Then it finds the hole: around and around, narrower and faster, and down.
    g.cue(a, 'whirl', x, N)
    let left = list.length
    const gap = 1.2 / list.length
    list.forEach((o, n) => (o.late = 0.12 + n * gap))
    while (left) {
      const dt = yield
      a.spin = Math.min(1, (a.spin || 0) + dt * 2.2)
      a.level += (mix(top, N - 0.5, 1 - left / list.length) - a.level) * Math.min(1, dt * 5)
      b.hx = x + 0.3 * Math.cos(a.t * 8)
      b.hy = a.level - 0.3 + 0.4 * a.spin + 0.05 * Math.sin(a.t * 15)
      b.turn += 9 * dt
      for (const o of list) {
        if (o.gone) continue
        if ((o.late -= dt) > 0) {
          o.hy = Math.max(a.level + 0.35, o.at[1] - 0.3) + wave(o)
          o.hx = o.at[0] + 0.25 * o.side * Math.sin(a.t * 5 + o.at[1])
          continue
        }
        o.way = Math.min(1, o.way + dt / 1.05)
        o.grip = 7
        const w = 3 * o.way + 13 * o.way ** 2.2, y = mix(o.at[1] - 0.3, N - 0.15, ease(o.way * 1.05)), r = mix(Math.abs(o.at[0] - x), funnel(y, a.level), ease(o.way * 3))
        o.hx = clamp(x + o.side * r * Math.cos(w), 0.4, N - 0.4)
        o.hy = y + 0.2 * r * Math.sin(w) * o.way
        o.size = (1 + 0.16 * Math.sin(w) * o.way) * (1 - 0.75 * o.way ** 4)
        if (o.way < 1) continue
        o.gone = true
        left--
        g.cue(a, 'gone', x, N)
        g.eat(o)
      }
    }
    // He goes last, and shuts it behind him.
    const { hy: high } = b, turns = b.turn
    yield* over(0.34, (t) => {
      a.level = mix(a.level, N, t)
      a.spin = 1 - t
      b.hx = mix(b.hx, x, t)
      b.hy = mix(high, bed, t * t) - 0.9 * Math.sin(Math.PI * t)
      b.turn = mix(turns, Math.ceil(turns / TAU) * TAU, t)
    })
    a.level = N
    b.turn = 0
    g.cue(a, 'plug', x, N)
    yield* over(0.4)
  },

  *gramps(g, a) {
    const { b, k } = a, x = b.hx, y = b.hy
    a.hand = 0
    g.cue(a, 'wind')
    yield* over(0.4, (t) => (b.size = 1 + 0.2 * ease(t)))
    for (let i = 0; i < (k > 1 ? 11 : 5); i++) {
      g.earn(2)
      g.cue(a, 'tick')
      yield* over(0.17, (t, dt) => {
        a.hand -= 7.4 * dt
        // Everyone leans against the turn.
        for (const o of g.world.bodies) if (!o.group) for (let j = 0, dx = o.cx - 3.5, dy = o.cy - 3.5; j < o.v.length; j += 2) (o.v[j] += dy * 5 * dt), (o.v[j + 1] -= dx * 5 * dt)
      })
    }
    g.cue(a, 'cuckoo')
    // Whoever was eaten is back.
    for (const o of g.walls()) if (!o.group && !o.src) g.turn(o, o.was), g.untie(o), g.cue(a, 'undo', o.cx, o.cy)
    yield* over(0.6, (t) => ((b.size = 1.2 - 0.2 * ease(t)), (b.hx = x), (b.hy = y - 0.2 * Math.sin(Math.PI * t))))
  },
}

// How wide the whirlpool is at a height, from its surface down to the drain.
export const funnel = (y, level) => 0.14 + 2 * clamp((N - y) / Math.max(0.6, N - level)) ** 1.5

// New homes that put as many threes in line as asked; the rest stay where they are if they can.
function homes(list, spots, want) {
  const pool = kinds.map(() => []), open = new Set(spots), given = new Map()
  for (const o of shuffle(list)) pool[o.kind].push(o)
  const lines = shuffle(spots.flatMap((i) => [[i, i + 1, i + 2], [i, i + N, i + 2 * N]].filter((l) => l.every((c, n) => open.has(c) && (!n || adjacent(l[n - 1], c))))))
  for (const l of lines) {
    if (!want || !l.every((c) => open.has(c))) continue
    const kind = shuffle(kinds).sort((p, q) => pool[q].length - pool[p].length)[0]
    if (pool[kind].length < 3) break
    for (const c of l) given.set(pool[kind].pop(), c), open.delete(c)
    want--
  }
  const rest = list.filter((o) => !given.has(o))
  rest.forEach((o) => {
    const was = spots[list.indexOf(o)]
    if (open.delete(was)) given.set(o, was)
  })
  for (const o of rest) if (!given.has(o)) {
    const [c] = open
    open.delete(c)
    given.set(o, c)
  }
  return list.map((o) => given.get(o))
}
