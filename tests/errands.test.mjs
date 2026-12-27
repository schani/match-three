import test from 'node:test'
import assert from 'node:assert/strict'
import { lines, options } from '../game/tenants/board.mjs'
import { FIRST, kinds } from '../game/tenants/families.mjs'
import { Strangers, foes } from '../game/tenants/errands.mjs'
import { Game } from '../game/tenants/game.mjs'

const other = (...not) => kinds.find((k) => !not.includes(k))

const meet = (id, ripe) => {
  const s = new Strangers(ripe)
  s.come(id)
  return s
}

test('Everybody comes once before anybody comes again, easy ones first', () => {
  const s = new Strangers(), met = []
  for (let i = 0; i < 26; i++) s.renew(), s.next(), met.push(s.id)
  assert.ok(met.slice(0, 3).every((id) => ['raccoon', 'rats', 'goose'].includes(id)))
  assert.deepEqual(met.slice(0, 13).sort(), Object.keys(foes).sort())
  assert.ok(met.every((id, i) => id !== met[i - 1]))
})

test('Nobody asks for a large match while there is none', () => {
  for (let n = 0; n < 20; n++) {
    const s = new Strangers([3, 3, 3, 0, 0, 0])
    for (let i = 0; i < 20; i++) s.next(), assert.notEqual(s.rule, 'big')
    s.ripe = [3, 4, 0, 0, 0, 0]
    s.next()
    assert.equal(s.rule, 'big')
  }
})

test('Colors at hand are asked for first', () => {
  for (let n = 0; n < 30; n++) assert.ok([1, 4].includes(meet('raccoon', [0, 3, 0, 0, 3, 0]).want[0].kind))
})

test('One color, two in any order, three in order', () => {
  for (const [id, n] of [['raccoon', 1], ['rats', 2], ['pigeon', 3]]) {
    const s = meet(id), want = s.want.map((w) => w.kind).reverse()
    assert.equal(new Set(want).size, n)
    assert.equal(s.judge(other(...want), 3), -1)
    for (const k of want) assert.ok(!s.done), assert.equal(s.judge(k, 3), 1), assert.equal(s.want[s.take(k, 3)].kind, k), assert.equal(s.judge(k, 3), -1)
    assert.ok(s.done && !s.lost)
  }
  const s = meet('vulture'), [a, b, c] = s.want.map((w) => w.kind)
  assert.deepEqual([a, b, c].map((k) => s.judge(k, 3)), [1, -1, -1])
  s.take(b, 3)
  assert.equal(s.left, 3)
  for (const k of [a, b, c]) s.take(k, 3)
  assert.ok(s.done)
})

test('The others have rules of their own', () => {
  const bull = meet('bull'), no = bull.want[0].kind
  assert.equal(bull.judge(no, 5), -1)
  for (let i = 0; i < 3; i++) assert.ok(!bull.done), bull.take(other(no), 3)
  assert.ok(bull.done)
  const angry = meet('bull')
  angry.take(angry.want[0].kind, 3)
  assert.ok(angry.lost)
  const big = meet('gorilla')
  big.take(0, 3)
  assert.ok(!big.done)
  big.take(0, 4)
  assert.ok(big.done)
  const mime = meet('mime')
  for (const k of [0, 1, 2]) mime.take(k, 3), assert.ok(!mime.done)
  mime.take(2, 3)
  assert.ok(mime.done)
  const goose = meet('goose')
  goose.take(4, 3)
  assert.ok(goose.done)
  // Others barely scratch him; his weak color changes with every blow.
  const rhino = meet('rhino'), weak = rhino.want[0].kind
  assert.deepEqual([rhino.judge(weak, 3), rhino.judge(other(weak), 3)], [1, 0])
  rhino.take(other(weak), 5)
  assert.equal(rhino.left, 17)
  rhino.take(weak, 4)
  assert.equal(rhino.left, 9)
  assert.notEqual(rhino.want[0].kind, weak)
  rhino.take(rhino.want[0].kind, 5)
  assert.ok(rhino.done)
  const toad = meet('toad')
  toad.take(toad.want[1].kind, 3)
  assert.ok(toad.done)
  assert.deepEqual(toad.spoils, foes.toad.gives[1])
})

test('The dog sleeps on if nobody makes a match', () => {
  const calm = meet('dog'), loud = meet('dog')
  for (let t = 0; t < 6; t += 0.1) calm.tick(0.1)
  assert.ok(calm.done && !calm.lost)
  loud.take(0, 3)
  assert.ok(loud.lost)
})

test('Time runs out, but not on a match that is on its way; the wrong one costs some', () => {
  const s = meet('raccoon'), { full } = s
  s.tick(full - 3, false)
  s.take(other(s.want[0].kind), 3)
  assert.equal(s.time, 1)
  for (let i = 0; i < 50; i++) s.tick(0.1, true)
  assert.ok(!s.lost)
  s.tick(0.1, false)
  assert.ok(s.lost && !s.done)
  assert.deepEqual(s.spoils, foes.raccoon.takes)
  const flock = meet('pigeon')
  flock.take(flock.want[1].kind, 3)
  flock.tick(99)
  assert.equal(flock.spoils.debt, 2 * foes.pigeon.takes.debt)
  s.come('raccoon', 9)
  assert.ok(s.full < full)
})

test('The weasel changes the color, but not under a match on its way', () => {
  const s = meet('weasel'), first = s.want[0].kind
  s.tick(3.9)
  assert.equal(s.want[0].kind, first)
  s.tick(0.2, true)
  assert.equal(s.want[0].kind, first)
  s.tick(0.2)
  assert.notEqual(s.want[0].kind, first)
})

test('A mugger takes time, but never the last of it, or adds to the rent', () => {
  const seen = [], g = new Game((name, x, d) => name === 'robbed' && seen.push(d)), owed = () => g.goals.reduce((s, q) => s + q.left, 0), was = owed()
  g.time = 30
  g.rob({ time: 6 })
  assert.equal(g.time, 24)
  g.time = 7
  g.rob({ time: 6 })
  assert.equal(g.time, 5)
  g.time = 3
  g.rob({ time: 6 })
  assert.equal(g.time, 3)
  assert.equal(owed(), was)
  g.rob({ debt: 5 })
  assert.equal(owed(), was + 5)
  assert.deepEqual(seen.map((d) => d.more), [0, 0, 0, 5])
  // Nothing left to take once the bill is paid.
  for (const q of g.goals) q.left = 0
  g.rob({ debt: 5 })
  assert.equal(owed(), 0)
})

const settle = (g, limit = 20) => {
  for (let i = 0; i < limit * 120; i++) {
    g.update(1 / 120)
    g.world.step(1 / 120)
    if (!g.groups.length && !g.swaps.length && !g.acts.length && g.cells.every((b) => b && g.settled(b) && !b.fuse) && !lines(g.kinds(true)).length) return
  }
  assert.fail('restless')
}

test('A move foretells its own match; nothing that falls into place counts', () => {
  let falls = 0
  for (let n = 0; n < 4; n++) {
    const pops = [], g = new Game((name, x, d) => name === 'pop' && pops.push(d.group))
    g.free = true
    settle(g)
    for (const b of g.guests()) g.turn(b, b.kind % FIRST)
    settle(g)
    pops.length = 0
    const { a: i, b: j } = options(g.kinds())[0], plan = g.plan(i, j)
    assert.ok(plan.length)
    assert.ok(g.plans(i).some((q) => q.kind === plan[0].kind && q.n === plan[0].n))
    g.release(g.begin(i, j, null), true)
    settle(g)
    const own = pops.filter((q) => q.move)
    assert.deepEqual(own.map((q) => [q.kind, q.list.length]).sort(), plan.map((q) => [q.kind, q.n]).sort())
    // A burst that nobody's hand made.
    const at = pops.length
    g.burst([24, 25, 26])
    settle(g)
    falls += pops.length - at
    assert.ok(pops.slice(at).every((q) => !q.move))
  }
  assert.ok(falls)
})
