import test from 'node:test'
import assert from 'node:assert/strict'
import { lines, options as choices } from '../game/tenants/board.mjs'
import { Game, HOUR } from '../game/tenants/game.mjs'
import { BAG } from '../game/tenants/guests.mjs'
import { Mind, cast, faces, keys } from '../game/tenants/rig.mjs'
import { Limbs } from '../game/tenants/limbs.mjs'
import { Landlord } from '../game/tenants/landlord.mjs'

const calm = (g) => !g.groups.length && !g.swaps.length && !g.over && g.cells.every((c) => c && g.settled(c)) && !lines(g.kinds(true)).length
function run(g, seconds, done = () => false) {
  for (let i = 0; i < seconds * 240 && !done(); i++) {
    g.update(1 / 240)
    g.world.step(1 / 240)
  }
}
function start(source) {
  const events = [], g = new Game((name) => events.push(name))
  // Large matches on the way bring guests.
  do {
    for (const b of g.guests()) g.turn(b, 0)
    run(g, 25, () => calm(g))
  } while (g.guests().length)
  g.source = source || null
  return [g, events]
}
const mouth = (x, n) => ({ x: 3.5, y: -0.5, vx: (x - 3) * 5, vy: 3, size: 0.4, wait: 0.1 + n * 0.05 })

for (const [name, source] of [['the sky', null], ['one mouth', mouth]])
  test('A swap starts the watch and refills from ' + name, () => {
    const [g, events] = start(source)
    const { a, b } = choices(g.kinds())[0]
    run(g, 0.5)
    assert.equal(g.time, HOUR)
    events.length = 0
    g.release(g.begin(a, b), true)
    run(g, 5, () => events.includes('pop'))
    run(g, 40, () => calm(g))
    assert.ok(calm(g), 'The house settles')
    assert.equal(g.world.bodies.length, 49)
    assert.equal(events.includes('launch'), !!source)
    run(g, 0.5)
    assert.ok(g.time < HOUR)
  })

test('Bursting a row clears it and counts toward the goals', () => {
  const [g, events] = start(mouth)
  const before = g.goals.map((q) => q.left), row = g.line7(42, true), kinds = row.map((i) => g.cells[i].kind)
  events.length = 0
  g.burst(row)
  run(g, 2, () => events.filter((e) => e === 'pop').length >= 7)
  g.goals.forEach((q, i) => assert.ok(q.left <= Math.max(0, before[i] - kinds.filter((k) => k === q.kind).length)))
  run(g, 40, () => calm(g))
  assert.equal(g.world.bodies.length, 49)
})

test('Paid up, the tenants stay; out of time, he eats them all and it is over until somebody starts again', () => {
  const [g, events] = start(mouth), home = [...g.world.bodies]
  g.stuck = () => false
  g.goals.forEach((q) => (q.left = 0))
  run(g, 30, () => g.level === 2)
  assert.ok(events.includes('win'))
  assert.ok(home.every((b) => g.world.bodies.includes(b)))
  assert.ok(g.waiting && g.time > HOUR / 2 && g.time < HOUR)
  g.choose(0)
  run(g, 10, () => !g.acts.length)
  for (const b of g.guests()) g.turn(b, 0)
  run(g, 40, () => calm(g))
  g.time = 0
  g.waiting = false
  run(g, 20, () => events.includes('end'))
  assert.equal(events.filter((e) => e === 'gulp').length, 49)
  run(g, 5)
  assert.equal(events.filter((e) => e === 'end').length, 1)
  assert.deepEqual([g.level, g.world.bodies.length, g.begin(0, 1, null)], [2, 0, null])
  g.restart()
  assert.deepEqual([g.level, g.score, g.over, g.waiting], [1, 0, 0, true])
  run(g, 40, () => calm(g))
  assert.equal(new Set(g.cells).size, 49)
  assert.equal(g.world.bodies.length, 49)
})

test('Every temper uses known, complete faces', () => {
  for (const { name, ...lists } of cast) for (const list of Object.values(lists)) for (const f of list) assert.ok(faces[f], `${name}: ${f}`)
  for (const [n, f] of Object.entries(faces)) for (const k of keys) assert.ok(Number.isFinite(f[k]), `${n}.${k}`)
})

test('Arms stay attached through every expression, drag and burst', () => {
  const [g] = start(mouth), limbs = new Limbs()
  g.world.bodies.forEach((b) => (b.mind = new Mind(b.kind)))
  const { a, b } = choices(g.kinds())[0], body = g.cells[a], hand = { body, x: 3, y: 3, px: body.cx < 3 ? 2.6 : 3.4, py: 3 }
  const ctx = (hand) => ({ bodies: g.world.bodies, groups: g.groups, hand, t: Math.random() * 9, idle: true })
  const check = () => {
    for (const o of g.world.bodies) for (const l of o.limbs) assert.ok(Math.hypot(l.x - o.cx, l.y - o.cy) < 2.2)
  }
  for (const name of Object.keys(faces)) {
    for (const o of g.world.bodies) o.mind.face.set(name)
    limbs.step(1 / 60, ctx(null))
    check()
  }
  for (let i = 0; i < 20; i++) limbs.step(1 / 60, ctx(hand))
  assert.ok(g.world.bodies.some((o) => o.held > 0), 'Someone is held on to')
  g.release(g.begin(a, b), true)
  for (let i = 0; i < 240; i++) {
    run(g, 1 / 60)
    g.world.bodies.forEach((o) => (o.mind ??= new Mind(o.kind)))
    limbs.step(1 / 60, ctx(null))
    check()
  }
})

test('The Landlord counts everyone who pays, then asks for the next rent', () => {
  const nothing = () => {}, sent = [], [g] = start(mouth)
  const him = new Landlord({ game: g, sound: { one: nothing }, boom: { send: (q) => sent.push(q) } }), { kind } = g.goals[0]
  him.on('pay', { kind, list: [{ seed: 0.1, cx: 1, cy: 1 }, { seed: 0.2, cx: 2, cy: 1 }] })
  assert.equal(him.coming[kind], 2)
  sent.forEach((q) => (assert.ok(q.to().every(Number.isFinite)), q.done()))
  assert.equal(him.coming[kind], 0)
})

test('A saved game goes on where it was, even from the middle of a combo', () => {
  const run = (g, n) => { for (let i = 0; i < n * 160; i++) g.update(1 / 160), g.world.step(1 / 160) }, plain = (v) => JSON.parse(JSON.stringify(v))
  const g = new Game(() => {}), offers = [], h = new Game((name, x, d) => name === 'offer' && offers.push(d))
  assert.equal(g.save(), null)
  run(g, 3)
  g.score = 100
  g.goals.forEach((q) => (q.left = 20))
  g.bury(g.cells[24])
  g.cells[24].rot = 3
  const kept = plain(g.save())
  assert.ok(h.restore(kept))
  assert.deepEqual(plain(h.save()), kept)
  run(h, 1)
  assert.equal(h.world.bodies.length, 49)
  assert.deepEqual(h.cells.map((b) => b.kind), kept.cells.map((q) => q.kind))

  for (const i of [42, 43, 44]) g.turn(g.cells[i], g.goals[0].kind)
  g.fuse(g.cells.slice(42, 45))
  const prey = g.cells[30], { kind } = prey
  g.thrown.push({ b: prey, from: [5, 9], t: 0.5 })
  g.owing.push({ x: 6, was: 1 })
  assert.ok(h.restore(plain(g.save())))
  assert.deepEqual([h.cells[30].kind, h.cells[30].was, h.owing.length], [BAG, kind, 1])
  run(h, 4)
  assert.ok(h.score > 100, 'The match under way bursts again')
  assert.equal(new Set(h.cells).size, 49)

  g.time = 0
  g.over = Infinity
  assert.equal(g.save(), null)
  assert.equal(h.restore({ ...kept, v: 0 }), false)
  h.restore({ ...kept, offer: { kinds: kept.bench.slice(0, 2) } })
  assert.equal(offers.length, 1)
})
