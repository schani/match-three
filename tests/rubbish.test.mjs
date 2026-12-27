import test from 'node:test'
import assert from 'node:assert/strict'
import { WALL, lines } from '../game/tenants/board.mjs'
import { Game, ROT } from '../game/tenants/game.mjs'
import { FIRST } from '../game/tenants/families.mjs'
import { BAG, guests, isBag } from '../game/tenants/guests.mjs'
import { bagOf } from '../game/tenants/bag.mjs'

const calm = (g) => !g.groups.length && !g.swaps.length && !g.acts.length && !g.over && !g.taken.length && g.cells.every((c) => c && g.settled(c) && !c.fuse) && !lines(g.kinds(true)).length
function run(g, seconds, done = () => false) {
  for (let i = 0; i < seconds * 160 && !done(); i++) {
    g.update(1 / 160)
    g.world.step(1 / 160)
  }
}
// Everybody at home, no lines; rubbish in the cells given.
function house(at = []) {
  const events = [], g = new Game((name, x, d) => events.push([name, d]))
  g.cells.forEach((b, i) => {
    g.turn(b, (Math.floor(i / 7) * 2 + (i % 7)) % 5)
    b.wait = 0
    for (let k = 0; k < b.x.length; k++) (b.x[k] += k % 2 ? b.hy - b.cy : b.hx - b.cx), (b.v[k] = 0)
    b.measure()
  })
  g.free = true
  run(g, 3, () => calm(g))
  g.goals.forEach((q) => (q.left = 99))
  for (const i of at) g.bury(g.cells[i])
  return [g, (name) => events.filter((e) => e[0] === name).length]
}

test('Losing in the street brings a bag, five at most, and none on a guest or in an empty house', () => {
  const [g, seen] = house()
  g.turn(g.cells[30], FIRST + 5)
  for (let n = 1; n < 8; n++) {
    g.litter(5, 9)
    assert.equal(g.thrown.length, +(n < 6))
    run(g, 2, () => !g.thrown.length)
    assert.equal(g.bags().length, Math.min(5, n))
  }
  assert.equal(seen('bury'), 5)
  assert.equal(g.cells[30].kind, FIRST + 5)
  assert.ok(g.bags().every((b) => b.was < FIRST))
  g.litter(5, 9)
  g.restart()
  assert.deepEqual([g.bags().length, g.thrown.length], [0, 0])
})

test('Rubbish cannot be moved, tapped or matched', () => {
  const [g] = house([24]), b = g.cells[24]
  assert.equal(g.kinds()[24], WALL)
  for (const j of [17, 23, 25, 31]) assert.equal(g.begin(24, j), null), assert.equal(g.begin(j, 24), null)
  assert.equal(g.call(b), false)
})

test('A match right beside it frees the tenant; one farther off does not', () => {
  const [g, seen] = house([24, 13]), b = g.cells[24], { was } = b, at = (l) => l.map((i) => g.cells[i])
  g.fuse(at([23, 22, 21]))
  run(g, 1.2, () => seen('clean'))
  assert.deepEqual([seen('clean'), b.kind, isBag(g.cells[13])], [1, was, true])
  run(g, 25, () => calm(g))
  assert.equal(new Set(g.cells).size, 49)
  assert.equal(g.world.bodies.length, 49)
})

test('Left alone it swells with every move, then spills onto a neighbor', () => {
  const [g, seen] = house([24]), looks = new Set()
  for (let n = 0; n < ROT; n++) {
    run(g, 0.6)
    assert.deepEqual([g.bags().length, g.cells[24].rot], [1, n])
    looks.add(bagOf(g.cells[24]))
    g.spend()
  }
  assert.equal(looks.size, 3)
  run(g, 1)
  assert.deepEqual([seen('spill'), g.bags().length, g.cells[24].rot], [1, 2, 0])
  assert.ok([17, 23, 25, 31].some((i) => isBag(g.cells[i])))
})

for (const [i, { id, name }] of guests.entries())
  test(`${name} gets rid of rubbish`, () => {
    const at = { lou: 45, bruno: 31 }[id] || 25, [g] = house([at]), b = g.cells[at], guest = g.cells[24]
    g.turn(guest, FIRST + i)
    g.go(guest, id === 'disco' ? g.cells[26].kind : undefined)
    run(g, 12, () => !g.acts.length && !g.cells.includes(guest) && calm(g))
    assert.ok(!isBag(b) || !g.cells.includes(b))
  })

test('Paid rent takes the rubbish away too', () => {
  const [g] = house([24, 40])
  g.litter(5, 9)
  g.goals.forEach((q) => (q.left = 0))
  run(g, 40, () => g.level === 2)
  assert.deepEqual([g.level, g.bags().length, g.thrown.length], [2, 0, 0])
})
