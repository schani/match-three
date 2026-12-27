import test from 'node:test'
import assert from 'node:assert/strict'
import { WALL, lines, options } from '../game/tenants/board.mjs'
import { Game } from '../game/tenants/game.mjs'
import { FIRST } from '../game/tenants/families.mjs'
import { BUST, guests, isBust } from '../game/tenants/guests.mjs'
import { drawBust, glance } from '../game/tenants/bust.mjs'

const calm = (g) => !g.groups.length && !g.swaps.length && !g.acts.length && !g.over && !g.taken.length && g.cells.every((c) => c && g.settled(c) && !c.fuse) && !lines(g.kinds(true)).length
function run(g, seconds, done = () => false) {
  for (let i = 0; i < seconds * 160 && !done(); i++) {
    g.update(1 / 160)
    g.world.step(1 / 160)
  }
}
// Everybody at home, no guests, no lines; busts in the cells given.
function house(at = []) {
  const events = [], g = new Game((name, x, d) => events.push([name, d]))
  g.cells.forEach((b, i) => {
    g.turn(b, (Math.floor(i / 7) * 2 + (i % 7)) % 5)
    b.wait = 0
    for (let k = 0; k < b.x.length; k++) (b.x[k] += k % 2 ? b.hy - b.cy : b.hx - b.cx), (b.v[k] = 0)
    b.measure()
  })
  for (const i of at) carve(g, i)
  g.free = true
  run(g, 3, () => calm(g))
  g.goals.forEach((q) => (q.left = 99))
  return [g, (name) => events.filter((e) => e[0] === name).map((e) => e[1])]
}
function carve(g, i) {
  const b = g.cells[i]
  b.was = b.kind
  g.turn(b, BUST)
  g.untie(b)
}

test('Marble cannot be dragged, passed or tapped, and nobody counts on it', () => {
  const [g] = house([24]), b = g.cells[24]
  assert.equal(g.ready(24), false)
  for (const j of [17, 23, 25, 31]) assert.equal(g.begin(24, j, null), null), assert.equal(g.begin(j, 24, null), null)
  assert.equal(g.call(b), false)
  assert.equal(g.kinds()[24], WALL)
  for (const { a, b } of options(g.kinds())) assert.ok(a !== 24 && b !== 24)
  for (let i = 0; i < 49; i++) g.plans(i), g.friends(i).forEach((o) => assert.ok(!isBust(o)))
})

test('A match beside it leaves it whole; a match under it lets it fall', () => {
  const [g, seen] = house([24]), b = g.cells[24]
  g.burst([23, 25, 17])
  run(g, 20, () => seen('pop').length > 2 && calm(g))
  assert.equal(g.cells[24], b)
  g.burst([31, 38])
  run(g, 20, () => g.cells.indexOf(b) > 24 && calm(g))
  assert.ok([38, 45].includes(g.cells.indexOf(b)), 'at ' + g.cells.indexOf(b))
})

for (const [i, { id, name }] of guests.entries())
  test(`${name} gets rid of a bust`, () => {
    // Each where they do the most.
    const at = { lou: 45, bruno: 31 }[id] || 25, [g, seen] = house([at]), b = g.cells[at], guest = g.cells[24]
    g.turn(guest, FIRST + i)
    // Dolores needs a dancer next to it.
    g.go(guest, id === 'disco' ? g.cells[26].kind : undefined)
    run(g, 12, () => !g.acts.length && !g.cells.includes(guest) && calm(g))
    if (id === 'gramps') assert.ok(g.cells.includes(b) && b.kind === b.was)
    else assert.ok(!g.cells.includes(b), seen('cue').map((q) => q.name).join())
    assert.equal(g.busts().length, 0)
  })

test('Walled in, he sends new tenants or a guest, never fewer busts', () => {
  const [g] = house([14, 15, 16, 17, 18, 19, 20, 28, 30, 32, 34])
  g.clear()
  run(g, 40, () => calm(g))
  assert.equal(g.busts().length, 11)
  assert.ok(g.guests().length || options(g.kinds()).length)
  for (let i = 0; i < 49; i++) if (!isBust(g.cells[i])) carve(g, i)
  g.turn(g.cells[0], 0)
  g.deal()
  assert.ok(g.next.some((k) => k >= FIRST && k < BUST))
})

test('There are never more than nine', () => {
  const [g] = house([0, 1, 2, 3, 4, 5, 6, 7])
  for (const i of [9, 10]) g.reach = { b: g.cells[i], t: 1, hold: 1 }, g.grasp()
  run(g, 30, () => calm(g))
  assert.equal(g.busts().length, 9)
})

test('Its eyes and cracks draw at every size and stage', () => {
  let depth = 0
  const c = new Proxy({}, { get: (o, k) => o[k] ?? ((...a) => { a.forEach((n) => typeof n !== 'number' || assert.ok(Number.isFinite(n), k)), (depth += k === 'save' ? 1 : k === 'restore' ? -1 : 0) }), set: (o, k, v) => ((o[k] = v), true) })
  for (const seed of [0, 0.5, 0.99]) for (const broken of [0, 0.01, 0.5, 1]) drawBust(c, { cx: 1, cy: 1, turn: 0.1, size: 0.4, build: 1.06, seed }, { width: 270, height: 280 }, glance({ cx: 1, cy: 1 }, 1, 1, 0), broken)
  assert.equal(depth, 0)
})
