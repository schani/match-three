import test from 'node:test'
import assert from 'node:assert/strict'
import { lines, options } from '../game/tenants/board.mjs'
import { Game, HOUR } from '../game/tenants/game.mjs'

const calm = (g) => !g.groups.length && !g.swaps.length && !g.over && !g.taken.length && g.cells.every((c) => c && g.settled(c)) && !lines(g.kinds(true)).length
function run(g, seconds, done = () => false) {
  for (let i = 0; i < seconds * 160 && !done(); i++) {
    g.update(1 / 160)
    g.world.step(1 / 160)
  }
}
// Everybody at home, no guests, the watch running.
function house() {
  const events = [], g = new Game((name, x, d) => events.push([name, d]))
  for (const b of g.guests()) g.turn(b, 0)
  for (const b of g.world.bodies) {
    b.wait = 0
    for (let i = 0; i < b.x.length; i++) (b.x[i] += i % 2 ? b.hy - b.cy : b.hx - b.cx), (b.v[i] = 0)
    b.measure()
  }
  run(g, 30, () => calm(g) && g.calm > 0.1)
  events.length = 0
  g.waiting = false
  g.itch = 99
  g.time = 30
  return [g, (name) => events.filter((e) => e[0] === name).map((e) => e[1])]
}
// He reaches for somebody.
function reaching() {
  for (;;) {
    const [g, seen] = house()
    if (g.grope()) return [g, seen, g.reach.b]
  }
}

test('The watch runs only while nothing bursts', () => {
  const [g] = house(), after = (seconds) => {
    const was = g.time
    run(g, seconds)
    return was - g.time
  }
  assert.ok(Math.abs(after(1) - 1) < 0.02)
  g.paused = true
  assert.equal(after(0.5), 0)
  g.paused = false
  g.doze(1)
  assert.ok(Math.abs(after(1.5) - 0.5) < 0.02)
  g.burst([48])
  assert.ok(after(0.3) < 0.02)
})

test('Nobody pays more than is owed, and the watch never holds more than an hour', () => {
  const [g, seen] = house(), [goal] = g.goals, from = g.cells.slice(0, 4)
  goal.left = 3
  assert.equal(g.pay(goal.kind, from), 3)
  assert.equal(seen('pay')[0].list.length, 3)
  assert.equal(g.pay(goal.kind, from), 0)
  g.earn(HOUR)
  assert.equal(g.time, HOUR)
})

test('He only wants somebody who owes him and can still be saved', () => {
  for (let n = 0; n < 6; n++) {
    const [g, , b] = reaching(), kinds = g.kinds()
    assert.ok(g.goals.some((q) => q.kind === b.kind && q.left))
    assert.ok(options(kinds).length)
    const near = (i) => Math.hypot(g.cells[i].hx - b.hx, g.cells[i].hy - b.hy) < 1.1
    assert.ok(g.cells.some((o, i) => o && near(i)))
  }
})

test('Left alone he eats the tenant, the family owes two more, and his bust comes down the same column', () => {
  const [g, seen, b] = reaching(), { hx } = b, goal = g.goals.find((q) => q.kind === b.kind), { left } = goal
  run(g, 12, () => seen('snatch').length)
  assert.equal(goal.left, left + 2)
  run(g, 3, () => seen('gulp').length)
  assert.equal(seen('gulp')[0], b)
  assert.ok(!g.world.bodies.includes(b) && !g.cells.includes(b))
  assert.equal(g.reach, null)
  run(g, 30, () => calm(g))
  assert.equal(new Set(g.cells).size, 49)
  assert.deepEqual(g.busts().map((o) => [o.hx, o.was]), [[hx, b.kind]])
})

test('A burst under his fingers saves the tenant and three seconds', () => {
  const [g, seen, b] = reaching(), i = g.cells.indexOf(b), near = i % 7 ? i - 1 : i + 1, was = g.time
  g.burst([near])
  run(g, 3, () => seen('ouch').length)
  assert.equal(seen('ouch')[0], b)
  assert.equal(g.reach, null)
  assert.ok(g.time > was + 2.5)
  assert.ok(g.cells.includes(b))
})

test('Only lines of three merge and burst, and those that cross do it together', () => {
  const [g] = house()
  g.cells.forEach((b, i) => g.turn(b, (Math.floor(i / 7) * 2 + (i % 7)) % 5))
  g.free = true
  const pair = [30, 31].map((i) => g.cells[i])
  for (const b of pair) g.turn(b, 5)
  run(g, 1)
  assert.equal(g.groups.length, 0)
  assert.ok(pair.every((b) => b.melt < 0.01))
  for (const i of [21, 22, 23]) g.turn(g.cells[i], 5)
  run(g, 0.2, () => g.groups.length)
  assert.deepEqual(g.groups.map((q) => q.list.length), [3])
  run(g, 1.5, () => !g.groups.length)
  assert.ok(pair.every((b) => g.cells.includes(b)))
  const [h] = house()
  h.cells.forEach((b, i) => h.turn(b, (Math.floor(i / 7) * 2 + (i % 7)) % 5))
  for (const i of [21, 22, 23, 30, 37]) h.turn(h.cells[i], 5)
  run(h, 0.2, () => h.groups.length)
  assert.deepEqual(h.groups.map((q) => q.list.length), [5])
})

test('His savings pay a part of every bill', () => {
  const [g] = house(), was = g.goals.map((q) => q.left)
  g.goals[0].left = 2
  g.rebate(3, 3.5, 8)
  assert.deepEqual(g.goals.map((q) => q.left), [0, was[1] - 3, was[2] - 3])
})
