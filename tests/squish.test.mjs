import test from 'node:test'
import assert from 'node:assert/strict'
import { choices } from '../game/engine.mjs'
import { Board } from '../game/tenants/board.mjs'
import { area } from '../game/tenants/soft.mjs'

const calm = (b) => !b.groups.length && !b.swaps.length && b.cells.every((c) => c && b.settled(c))
function run(b, seconds, done = () => false) {
  for (let i = 0; i < seconds * 240 && !done(); i++) {
    b.update(1 / 240)
    b.world.step(1 / 240)
    for (const { x, rest, size } of b.world.bodies) {
      const ratio = area(x) / (rest * size * size)
      assert.ok(ratio > 0.6 && ratio < 1.5, 'Bodies keep their volume')
    }
  }
}
function find(b, valid) {
  for (let i = 0; i < 42; i++)
    if (b.cells[i].kind !== b.cells[i + 7].kind && b.valid(i, i + 7) === valid) return [i, i + 7]
}

for (const pairs of [true, false])
  test('A match melts, bursts and refills with equals melting at ' + (pairs ? 2 : 3), () => {
    const events = []
    const b = new Board((name) => events.push(name))
    b.pairs = pairs
    run(b, 20, () => calm(b))
    assert.ok(calm(b), 'The first pour settles')
    const { a, b: to } = choices(b.kinds())[0]
    b.release(b.begin(a, to), true)
    run(b, 5, () => events.includes('pop'))
    assert.ok(events.indexOf('melt') >= 0 && events.indexOf('melt') < events.indexOf('pop'))
    assert.ok(b.score >= 150)
    run(b, 30, () => calm(b))
    assert.ok(calm(b), 'New pieces settle')
    assert.equal(b.world.bodies.length, 49)
  })

test('A swap without a match springs back', () => {
  const b = new Board(() => {})
  run(b, 20, () => calm(b))
  const [i, j] = find(b, false), [p, q] = [b.cells[i], b.cells[j]]
  b.release(b.begin(i, j), true)
  run(b, 3, () => calm(b))
  assert.equal(b.cells[i], p)
  assert.equal(b.cells[j], q)
  assert.equal(b.score, 0)
})
