// Whole games under Hegel: any moves, guests and surprises, in any order, at any moment. Bodies fly straight home, each at a speed of its own, so whoever is late is late by chance.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as hegel from '@hegeldev/hegel'
import * as gs from '@hegeldev/hegel/generators'
import { Game, HOUR } from '../game/tenants/game.mjs'
import { FIRST } from '../game/tenants/families.mjs'
import { GIFT, guests, isGuest, isTenant, isWall } from '../game/tenants/guests.mjs'
import { COUNT, N, lines, options } from '../game/tenants/grid.mjs'
import { tune } from '../game/tenants/soft.mjs'
import { wares } from '../game/tenants/surprises.mjs'

const DT = 1 / 60, DEEP = +process.env.DEEP || 1
const int = (minValue, maxValue) => gs.integers({ minValue, maxValue })
const cell = () => int(0, COUNT - 1)
// Chance is a number Hegel draws, so that every case can be played again.
function seeded(tc, body) {
  const { random } = Math
  let s = tc.draw(int(1, 2 ** 31 - 2), 'seed')
  Math.random = () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646
  try {
    body()
  } finally {
    Math.random = random
  }
}
const holds = (name, testCases, body) => test(name, () => hegel.test((tc) => seeded(tc, () => body(tc)), { testCases: testCases * DEEP, suppressHealthCheck: Object.values(hegel.HealthCheck) }))

// Who is or will be in this cell, as the player sees it.
const coming = (g, b) => !b.partner || g.swaps.some((s) => s.state === 'go' && (s.a === b || s.b === b))
const show = (g) => g.cells.map((b, i) => (b ? (isTenant(b) ? b.kind : isGuest(b) ? 'G' : '#') + (b.group ? '*' : b.partner ? '=' : b.src ? '^' : g.settled(b) ? ' ' : '~') : '. ') + (i % N === N - 1 ? '\n' : ' ')).join('')

function house(tc, source) {
  tune.melt = tc.draw(gs.sampledFrom([0.95, 0.55]), 'melt')
  const seen = {}, g = new Game((name) => (seen[name] = (seen[name] || 0) + 1))
  g.source = source ? (x, n) => ({ x: 3.5, y: -0.5, vx: (x - 3) * 5, vy: 3, size: 0.4, wait: 0.1 + n * 0.05 }) : null
  const pop = g.pop
  g.pop = function (group) {
    if (group.match) {
      const now = g.cells.map((b) => (b && isTenant(b) && !b.src && (b.group === group || (!b.group && coming(g, b))) ? b.kind : -1))
      for (const { cells } of lines(now)) {
        const inside = cells.filter((i) => g.cells[i].group === group)
        if (inside.length && inside.length < cells.length) assert.fail(`${inside.length} of ${cells.length} burst (${cells})\n${show(g)}`)
      }
    }
    const { reach } = g, idx = reach ? g.cells.indexOf(reach.b) : -1, beside = group.list.some((b) => { const i = g.cells.indexOf(b); return idx >= 0 && i >= 0 && reach.b.group !== group && Math.abs((i % N) - (idx % N)) + Math.abs(Math.floor(i / N) - Math.floor(idx / N)) === 1 })
    pop.call(g, group)
    if (beside && !group.swept && !reach.b.air) assert.ok(g.reach !== reach, 'A burst right beside his hand stops it\n' + show(g))
  }
  // The cat may be a nuisance, not the end.
  const { sit } = g.odd
  g.odd.sit = function () {
    const before = g.ways(true).length, sat = sit.call(g.odd)
    if (sat && before) assert.ok(g.ways(true).length, 'She leaves a move\n' + show(g))
    return sat
  }
  const members = new Set(), held = new Map()
  let holes = [], idle = []
  const step = () => {
    g.update(DT)
    check(g)
    for (const q of g.groups) if (q.match) {
      held.set(q, q.hold ? (held.get(q) || 0) + DT : 0)
      assert.ok(held.get(q) < 6, 'Holds its breath forever\n' + show(g))
      for (const b of q.list) {
        if (members.has(b)) continue
        members.add(b)
        const i = g.cells.indexOf(b)
        assert.ok(i >= 0 && Math.hypot(b.cx - (i % N) - 0.5, b.cy - Math.floor(i / N) - 0.5) < 0.35, `Burst away from home: ${i} at ${b.cx.toFixed(2)}, ${b.cy.toFixed(2)}\n${show(g)}`)
      }
    }
    // Nobody stays in line, no room stays empty.
    if (!g.over) {
      const left = lines(g.kinds(true)).map((l) => l.cells.join()), open = g.cells.flatMap((b, i) => { for (let j = i; j >= 0; j -= N) if (g.cells[j]) return []; return [i] })
      for (const l of left) assert.ok(!idle.includes(l), `Left in line: ${l}\n${show(g)}`)
      for (const i of open) assert.ok(!holes.includes(i), `Left empty: ${i}\n${show(g)}`)
      idle = left
      holes = open
    }
    for (const b of g.world.bodies) {
      b.pace ??= 3 + 22 * Math.random() ** 2
      const dx = b.hx - b.cx, dy = b.hy - b.cy, d = Math.hypot(dx, dy), go = Math.min(d, b.pace * DT)
      if (d) (b.cx += (dx / d) * go), (b.cy += (dy / d) * go)
      b.vx = 0
      b.vy = d > go ? 9 : 0
    }
  }
  const run = (seconds, done = () => false) => {
    for (let t = 0; t < seconds && !done(); t += DT) step()
    return done()
  }
  return { g, seen, run, calm: () => run(60, () => quiet(g)) }
}
const quiet = (g) => !g.groups.length && !g.swaps.length && !g.acts.length && !g.taken.length && !g.over && g.cells.every((b) => b && !b.fuse && g.settled(b)) && !lines(g.kinds(true)).length && g.calm > 0.6
function check(g) {
  const live = g.cells.filter(Boolean), { bodies } = g.world
  assert.equal(new Set(live).size, live.length, 'One room each\n' + show(g))
  assert.equal(new Set(bodies).size, bodies.length, 'One body each')
  // Whoever he has eaten at the end keeps his room, or it would fill up again.
  if (!g.over) for (const b of live) assert.ok(!!b.src !== bodies.includes(b), 'In the house or in line for it')
  for (const b of bodies) assert.ok(live.includes(b) || b.group, 'Nobody without a room')
  for (const b of live) assert.ok(b.kind >= 0 && b.kind <= GIFT && Number.isFinite(b.hx + b.hy + b.cx + b.cy + b.size), 'Somebody real')
  for (const b of bodies) assert.ok(typeof b.place === 'function' && typeof b.measure === 'function', 'No trick of a guest overwrites what a body can do')
  for (const { a, b } of g.swaps) assert.ok(a.partner === b && b.partner === a, 'Partners agree')
  for (const b of live) if (b.partner) assert.ok(g.swaps.some((s) => s.a === b || s.b === b), 'Nobody waits for a partner who left')
  const grouped = g.groups.flatMap((q) => q.list)
  assert.equal(new Set(grouped).size, grouped.length, 'One group each\n' + show(g))
  for (const q of g.groups) for (const b of q.list) assert.ok(b.group === q && live.includes(b), 'Members are there and know their group')
  for (const { a, b } of g.swaps) assert.ok(!g.odd.holds(a) && !g.odd.holds(b), 'Nobody moves whoever the cat sits on')
  for (const b of live) if (isWall(b)) assert.ok(b.was >= 0 && b.was < FIRST, 'A tenant is under it')
  for (const q of g.goals) assert.ok(Number.isInteger(q.left) && q.left >= 0, 'Whole debts')
  assert.ok(g.time >= 0 && g.time <= HOUR && g.money >= 0 && g.score >= g.money, 'Sane books')
}

const swap = (tc, g) => {
  const a = tc.draw(cell(), 'from'), b = a + tc.draw(gs.sampledFrom([1, N]), 'by')
  return b < COUNT ? g.begin(a, b, tc.draw(gs.sampledFrom([1, -1]))) : null
}
const stats = {}
if (process.env.STATS) process.on('exit', () => console.log(JSON.stringify(stats)))
const rules = {
  wait: { weight: 5, apply: (tc, s) => void s.run(tc.draw(int(1, 90), 'steps') * DT) },
  move: { weight: 4, apply(tc, { g }) {
    const list = g.ways(true)
    tc.assume(list.length > 0 && g.playing)
    const { a, b } = list[tc.draw(int(0, list.length - 1), 'way')], q = g.begin(a, b)
    if (q) g.release(q, true)
  } },
  swap: { weight: 2, apply(tc, { g }) {
    const q = swap(tc, g)
    if (q) g.release(q, tc.draw(gs.booleans()))
  } },
  hold(tc, s) {
    tc.assume(!s.held)
    s.held = swap(tc, s.g)
  },
  drag(tc, s) {
    tc.assume(!!s.held)
    s.g.drag(s.held, tc.draw(int(0, 12)) / 10)
    if (tc.draw(gs.booleans())) s.g.release(s.held, tc.draw(gs.booleans())), (s.held = null)
    if (s.held?.state !== 'drag') s.held = null
  },
  // Two or three of a kind anywhere, the raw material of trouble.
  paint(tc, { g }) {
    const kind = tc.draw(int(0, FIRST - 1))
    for (const i of tc.draw(gs.arrays(cell(), { minSize: 1, maxSize: 6 }))) if (g.odd.plain(g.cells[i])) g.turn(g.cells[i], kind)
  },
  strike: (tc, { g }) => g.burst(tc.draw(gs.arrays(cell(), { minSize: 1, maxSize: 6, unique: true })), (i, n) => n * 0.05, tc.draw(int(0, 40)) / 100),
  invite: (tc, { g }) => void g.invite(FIRST + tc.draw(int(0, guests.length - 1), 'guest')),
  tap(tc, { g }) {
    const list = g.guests()
    tc.assume(list.length > 0)
    g.call(list[tc.draw(int(0, list.length - 1))])
  },
  surprise: (tc, { g }) => void (g.playing && g.odd.start(tc.draw(gs.sampledFrom(['parcel', 'phone', 'love', 'cat'])))),
  answer: (tc, { g }) => g.odd.answer(),
  twist: (tc, { g }) => void (g.odd.twist = tc.draw(gs.sampledFrom(['', 'belt', 'reunion', 'moon']))),
  own(tc, { g }) {
    const id = tc.draw(gs.sampledFrom(Object.keys(wares)))
    if (!g.odd.has(id)) g.odd.owned.push(id)
  },
  litter: (tc, { g }) => g.litter(5, 9),
  hand(tc, { g }) {
    if (g.reach || g.grope()) g.reach && (g.reach.t = tc.draw(int(0, 10)) / 10)
  },
  nap: (tc, { g }) => g.doze(2),
  hour: { weight: 0.5, apply: (tc, { g }) => void (g.time = Math.min(g.time, tc.draw(int(0, 3)))) },
  // The street brings what it owes whenever it gets here.
  pay: { weight: 0.7, apply: (tc, { g }) => g.rebate(tc.draw(gs.sampledFrom([1, 99])), 1, 0) },
  rob: (tc, { g }) => g.rob({ time: tc.draw(int(0, 8)), debt: tc.draw(int(0, 4)) }),
  bribe(tc, { g }) {
    g.score += 500
    g.odd.bribe(1, -1)
  },
  door(tc, { g }) {
    tc.assume(!!(g.offer || g.odd.shop || g.over === Infinity))
    if (g.over === Infinity) return g.restart()
    if (g.odd.shop) return g.odd.buy(tc.draw(int(0, 2))), g.odd.leave()
    g.choose(tc.draw(int(0, 1)))
  },
  // Straight to the end of whatever is going on.
  later: (tc, s) => void s.run(tc.draw(int(6, 12), 'seconds')),
  save(tc, { g }) {
    const kept = JSON.parse(JSON.stringify(g.save()))
    if (!kept) return
    const s = house(tc), copy = s.g, visitors = (g) => new Set([...g.guests(), ...g.acts.map((a) => a.b)]).size
    copy.world.bodies = []
    assert.ok(copy.restore(kept))
    assert.deepEqual(JSON.parse(JSON.stringify(copy.save())), kept)
    assert.equal(visitors(copy), visitors(g), 'Every guest is still there')
    const doomed = copy.cells.filter((b, i) => kept.cells[i].hit && !isGuest(b))
    if (copy.offer || copy.odd.shop) return
    s.run(3)
    for (const b of doomed) assert.ok(!copy.cells.includes(b) || copy.over, 'What was struck still bursts')
  },
}

for (const [from, source] of [['the sky', false], ['one mouth', true]])
  holds(`Whatever happens, lines burst whole and the house fills up again, from ${from}`, 60, (tc) => {
    const s = house(tc, source), { g } = s
    // Some games are about to be lost, some about to be won, some far along.
    g.level = tc.draw(gs.sampledFrom([1, 4, 11]), 'level')
    g.time = tc.draw(gs.sampledFrom([HOUR, 4, 0.5]), 'time')
    const left = tc.draw(gs.sampledFrom([12, 4, 1]), 'left')
    g.goals.forEach((q) => (q.left = left))
    g.waiting = tc.draw(gs.booleans(), 'waiting')
    s.run(tc.draw(int(0, 200)) * DT)
    hegel.stateful.run(tc, { rules }, s, { stepCount: 40 })
    if (process.env.STATS) for (const n in s.seen) stats[n] = (stats[n] || 0) + 1
    if (s.held) g.release(s.held, false)
    while (g.offer || g.odd.shop || g.over === Infinity) g.over ? g.restart() : g.odd.shop ? g.odd.leave() : g.choose(0)
    g.goals.forEach((q) => (q.left = 99))
    g.time = HOUR
    g.waiting = true // his watch stands still
    assert.ok(s.run(60, () => quiet(g) || g.over === Infinity || !!g.offer), `Never comes to rest\n${show(g)}` + JSON.stringify({ calm: g.calm, over: g.over, groups: g.groups.length, acts: g.acts.map((a) => [a.id, a.phase]), swaps: g.swaps.length, taken: g.taken.length }))
    // If need be everybody is replaced, and the slowest take their time.
    if (quiet(g)) assert.ok(s.run(20, () => quiet(g) && (g.guests().length || g.ways().length || g.odd.loves(g.cells.find((b) => g.odd.loves(b))))), 'Nobody can move\n' + show(g))
  })

holds('A move that puts somebody in line bursts that line; any other goes back', 150, (tc) => {
  const { g, run, calm } = house(tc)
  assert.ok(calm())
  for (const b of g.guests()) g.turn(b, b.seed * FIRST | 0)
  run(0.1)
  assert.ok(calm())
  tc.assume(!g.guests().length && !g.walls().length)
  g.odd.moves = 99
  const a = tc.draw(cell(), 'from'), b = a + tc.draw(gs.sampledFrom([1, N]), 'by')
  tc.assume(b < COUNT && (b - a === N || b % N > 0))
  const [p, q] = [g.cells[a], g.cells[b]], way = options(g.kinds()).find((m) => m.a === a && m.b === b), burst = [], pop = g.pop
  const want = way?.groups.flatMap(({ cells }) => cells.map((i) => g.cells[i === a ? b : i === b ? a : i])) || []
  g.pop = function (group) { burst.push(...group.list); pop.call(g, group) }
  g.release(g.begin(a, b), true)
  run(4, () => want.length > 0 && burst.length >= want.length)
  if (way) assert.ok(burst.length >= want.length && want.every((o) => burst.includes(o)), 'All in line burst\n' + show(g))
  else assert.ok(!burst.length && g.cells[a] === p && g.cells[b] === q, 'Back where they were\n' + show(g))
})

test('What the street pays after the last second no longer counts', () => {
  const g = new Game(() => {})
  const run = (seconds) => { for (let i = 0; i < seconds * 160; i++) g.update(1 / 160), g.world.step(1 / 160) }
  run(12)
  for (const b of g.guests()) g.turn(b, 0)
  g.waiting = false
  g.time = 0
  for (let i = 0; i < 60 && !g.over; i++) run(0.5)
  assert.ok(g.over > 0)
  g.goals.forEach((q) => (q.left = 1))
  g.rebate(1, 1, 0)
  run(6)
  assert.deepEqual([g.level, g.over], [1, Infinity])
})

// Nothing but moves, as fast as anybody likes, and somebody changing his looks now and then.
holds('A move that counts bursts something, unless somebody in its line changes or is carried off meanwhile', 60, (tc) => {
  const s = house(tc), { g, run } = s, gone = [], burst = new Set(), pop = g.pop
  g.odd.start = () => false
  g.pop = function (group) { group.list.forEach((b) => burst.add(b)); pop.call(g, group) }
  const go = (q) => {
    if (!q) return
    if (isGuest(q.a) || isGuest(q.b)) return g.release(q, false)
    const after = lines(g.after(q.i, q.j))
    g.release(q, true)
    if (q.state !== 'go') return
    const line = after.flatMap(({ cells }) => (cells.includes(q.i) || cells.includes(q.j) ? cells.map((i) => [i, g.cells[i], g.cells[i].kind]) : []))
    gone.push([q, show(g), line])
  }
  run(tc.draw(int(0, 300)) * DT)
  hegel.stateful.run(tc, { rules: {
    wait: { weight: 3, apply: (tc) => void run(tc.draw(int(1, 60), 'steps') * DT) },
    move: { weight: 3, apply(tc) {
      const list = options(g.kinds())
      tc.assume(list.length > 0)
      const { a, b } = list[tc.draw(int(0, list.length - 1), 'way')]
      go(g.begin(a, b))
    } },
    swap: (tc) => go(swap(tc, g)),
    paint: rules.paint,
  } }, s, { stepCount: 30 })
  run(8)
  for (const [{ a, b, i, j }, then, line] of gone) {
    assert.ok(line.length > 2, `No line at ${i} and ${j}\n${then}`)
    assert.ok(burst.has(a) || burst.has(b) || line.some(([c, o, kind]) => g.cells[c] !== o || o.kind !== kind), `Nothing came of ${i} and ${j}\n${then}\n${show(g)}`)
  }
})

test('A hint while a finger holds somebody over an empty room', () => {
  const g = new Game(() => {}), run = (seconds) => { for (let i = 0; i < seconds * 160; i++) g.update(1 / 160), g.world.step(1 / 160) }
  run(12)
  for (const b of g.guests()) g.turn(b, 0)
  run(4)
  g.waiting = false
  g.goals.forEach((q) => (q.left = 99))
  const q = g.begin(22, 23)
  g.burst([29, 30, 36, 37])
  run(2)
  assert.ok(!g.cells[29] && !g.cells[30] && q.state === 'drag')
  for (const { a, b } of g.ways()) assert.ok(g.cells[a] && g.cells[b])
  run(20)
})

holds('No finger keeps a lease from ending', 40, (tc) => {
  const { g, run, calm } = house(tc)
  assert.ok(calm())
  g.waiting = false
  if (tc.draw(gs.booleans(), 'paid')) g.goals.forEach((q) => (q.left = 0))
  else g.time = 0.2
  g.begin(...tc.draw(gs.sampledFrom([[0, 1], [24, 31], [47, 48]]), 'held'))
  run(40, () => g.over || g.offer)
  assert.ok(g.over || g.offer)
})

const three = (line) => {
  const g = new Game(() => {}), run = (seconds) => { for (let i = 0; i < seconds * 160; i++) g.update(1 / 160), g.world.step(1 / 160) }
  run(12)
  const plain = ['0123401', '1234512', '2345023', '3450134', '4501245', '0031450', '1102531']
  plain.forEach((l, y) => [...l].forEach((k, x) => g.turn(g.cells[y * N + x], +k)))
  g.goals.forEach((q) => (q.left = 99))
  g.turn(g.cells[46], 4)
  for (const i of line) g.turn(g.cells[i], 5)
  const sizes = [], pop = g.pop
  g.pop = function (group) { sizes.push(group.list.length); pop.call(g, group) }
  return { g, run, sizes }
}
test('A fourth moved beside three who melt goes along', () => {
  const { g, run, sizes } = three([42, 43, 44, 38])
  run(0.3)
  assert.equal(g.groups.length, 1)
  g.release(g.begin(38, 45), true)
  run(3)
  assert.equal(sizes[0], 4)
})
test('A move does not count on those whose floor is about to go', () => {
  const { g, run } = three([42, 43, 44])
  for (const i of [36, 37, 31]) g.turn(g.cells[i], 4)
  run(0.2)
  assert.ok(g.valid(31, 38), 'Time enough')
  while (g.groups[0].t < 0.8) run(0.02)
  assert.ok(!g.valid(31, 38), 'Too late')
})
test('Whoever comes out of a parcel goes along with a line about to burst that very moment', () => {
  const { g, run, sizes } = three([42, 43, 44]), { random } = Math
  for (const i of [38, 39, 40]) g.turn(g.cells[i], 2)
  g.turn(g.cells[45], GIFT)
  g.cells[45].was = 5
  Math.random = () => 0.5 // gold, not a bang
  try {
    run(3)
  } finally {
    Math.random = random
  }
  assert.deepEqual(sizes.slice(0, 2), [3, 4])
})
test('Nobody waits for a tenant in the player’s hand', () => {
  const { g, run, sizes } = three([0, 1, 2, 3]), b = g.cells[3]
  Object.assign(b, { pull: { x: 3.5, y: -1, dx: 0, dy: -0.42 } })
  for (let i = 0; i < b.x.length; i += 2) b.x[i + 1] -= 1
  b.measure()
  run(2)
  assert.equal(sizes[0], 3)
})
