import test from 'node:test'
import assert from 'node:assert/strict'
import { lines } from '../game/tenants/board.mjs'
import { Game } from '../game/tenants/game.mjs'
import { BAG, BUST, GIFT, isGift, isGuest } from '../game/tenants/guests.mjs'
import { PAWS, wares } from '../game/tenants/surprises.mjs'
import { Finds, drawParcel } from '../game/tenants/finds.mjs'
import { Shop } from '../game/tenants/shop.mjs'

const calm = (g) => !g.groups.length && !g.swaps.length && !g.acts.length && !g.over && g.cells.every((c) => c && g.settled(c) && !c.fuse) && !lines(g.kinds(true)).length
function run(g, seconds, done = () => false, each) {
  for (let i = 0; i < seconds * 160 && !done(); i++) {
    g.update(1 / 160)
    g.world.step(1 / 160)
    each?.(1 / 160)
  }
}
// No matches, one possible move: 2 (row 5, column 2) with the one below.
const plain = [
  '0123401', '1234512', '2345023', '3450134', '4501245', '0031450', '1102531',
]
function house(on) {
  const heard = [], g = new Game((name, x, d) => (heard.push([name, d]), on?.(name, d, x)))
  run(g, 25, () => calm(g))
  plain.forEach((line, y) => [...line].forEach((k, x) => g.turn(g.cells[y * 7 + x], +k)))
  g.odd.moves = 99
  g.heard = (name) => heard.filter((h) => h[0] === name).map((h) => h[1])
  g.goals = [{ kind: 0, left: 50 }, { kind: 1, left: 60 }, { kind: 2, left: 40 }]
  return g
}
const make = (g, i, kind) => (g.turn(g.cells[i], kind), kind === GIFT && ((g.cells[i].was = 0), g.untie(g.cells[i])), g.cells[i])
const always = (value, fn) => {
  const { random } = Math
  Math.random = () => value
  try { return fn() } finally { Math.random = random }
}

test('What was inherited makes nothing dearer', () => {
  const g = house(), price = g.odd.cost('loo')
  g.odd.heir = ['bed', 'tv', 'piano']
  g.odd.reset()
  assert.deepEqual([g.odd.owned.length, g.odd.cost('loo')], [3, price])
  g.odd.owned.push('stove')
  assert.ok(g.odd.cost('loo') > price)
})

test('The pawnshop sells what one can pay for, then the doors open', () => {
  const g = house()
  g.score = 0
  g.odd.stock()
  assert.equal(g.odd.shop.length, 3, 'Open to the poor')
  assert.ok(g.odd.shop.every((_, i) => !g.odd.buy(i)))
  g.odd.leave()
  g.score = 4000
  g.odd.stock()
  assert.equal(g.playing, false)
  assert.ok(g.odd.shop.some((q) => q.price > 4000), 'Something to save for')
  const { shop } = g.odd, i = shop.findIndex((q) => q.price <= 4000), { price, id } = shop[i]
  assert.equal(g.odd.buy(i), true)
  assert.deepEqual([g.money, g.score, g.odd.has(id)], [4000 - price, 4000, true])
  assert.equal(g.odd.buy(i), false, 'Sold once')
  const dear = shop.findIndex((q) => q.price > g.money)
  if (dear >= 0) assert.equal(g.odd.buy(dear), false)
  g.odd.leave()
  assert.equal(g.playing, true)
  assert.equal(g.heard('shopped').length, 2)
})

test('Whoever comes next inherits', () => {
  const g = house()
  g.odd.owned = ['loo', 'tv']
  g.odd.bequeath()
  assert.equal(g.odd.heir.length, 1)
  g.restart()
  assert.deepEqual(g.odd.owned, g.odd.heir)
  assert.equal(g.money, 0)
})

test('He forgets three tenants for money, each time for twice as much', () => {
  const g = house(), { price } = g.odd
  assert.equal(g.odd.bribe(1, 1), false)
  g.score = price * 3
  assert.equal(g.odd.bribe(1, 1), true)
  assert.deepEqual([g.goals[1].left, g.money, g.odd.price], [57, price * 2, price * 2])
})

test('Gold pays once, and wears off', () => {
  const g = house(), a = g.cells[0], b = g.cells[1]
  g.odd.gild(a), g.odd.gild(b)
  g.strike([a], 0, 0.1)
  run(g, 3, () => g.heard('cash').length)
  assert.equal(g.heard('cash')[0].n, g.odd.tip)
  for (let i = 0; i < 8; i++) g.odd.moved(false)
  assert.equal(b.gold, 0)
  assert.equal(g.heard('dull').length, 1)
})

for (const [luck, what] of [[0.1, 'guest'], [0.5, 'gold'], [0.7, 'boom'], [0.95, 'bag']])
  test(`A parcel stays put until a match beside it opens it: ${what}`, () => {
    const g = house(), b = make(g, 45, GIFT)
    assert.ok(g.blocked(b) && !g.ready(45))
    always(luck, () => g.odd.unwrap(b))
    assert.equal(g.heard('unwrap')[0].what, what)
    assert.equal(isGift(b), false)
    if (what === 'guest') assert.ok(isGuest(b))
    if (what === 'gold') assert.ok(b.gold)
    if (what === 'bag') assert.equal(b.kind, BAG)
    run(g, 20, () => calm(g))
    assert.ok(g.cells.every(Boolean))
  })

test('The phone rings, and gives up; every call is good for something', () => {
  const g = house()
  g.odd.start('phone')
  run(g, 9)
  assert.equal(g.odd.ring, null)
  assert.equal(g.heard('hungup').length, 1)
  for (const [i, what] of ['pizza', 'aunt', 'clock', 'raffle', 'landlord', 'prank'].entries()) {
    const g = house(), before = g.time - 10
    g.time = before
    g.odd.start('phone')
    always((i + 0.5) / 6, () => g.odd.answer())
    const said = g.heard('answer')[0].what
    assert.ok(said === what || (what === 'landlord' && said === 'aunt'), said)
    if (said === 'aunt') assert.equal(g.score, 3 * g.odd.tip)
    if (said === 'clock') assert.ok(g.time > before)
    if (said === 'raffle') assert.equal(g.cells.filter((b) => b.gold).length, 3)
    if (said === 'landlord') assert.ok(g.reach)
    run(g, 20, () => calm(g))
    assert.ok(g.cells.every(Boolean), what)
  }
})

test('Sweethearts need no match to move; together they sweep both families away', () => {
  const g = house(), a = g.cells[0], b = g.cells[2]
  assert.equal(g.valid(0, 1), false)
  g.odd.pair = { a, b, t: 0 }
  assert.equal(g.valid(0, 1), true)
  const both = g.cells.filter((o) => o.kind === a.kind || o.kind === b.kind).length
  let n = 0
  g.on = ((on) => (name, x, d) => (name === 'pop' && (n += d.n), on(name, x, d)))(g.on)
  g.release(g.begin(0, 1), true)
  run(g, 12, () => g.heard('kiss').length)
  assert.equal(g.heard('kiss').length, 1)
  run(g, 20, () => calm(g))
  assert.ok(n >= both - 2, `${n} of ${both}`)
})

test('Nobody moves whoever the cat sits on; she leaves after three seats', () => {
  const g = house()
  assert.equal(g.odd.start('cat'), true)
  const { b } = g.odd.cat, i = g.cells.indexOf(b)
  assert.ok(g.blocked(b) && !g.ready(i))
  assert.ok(g.ways().every((w) => w.a !== i && w.b !== i))
  for (let n = 1; n < PAWS; n++) assert.equal(g.odd.sit(), true)
  g.odd.sit()
  assert.equal(g.odd.cat, null)
  assert.equal(g.heard('catgone').length, 1)
  g.odd.owned = ['tank']
  g.odd.start('cat')
  assert.equal(g.odd.cat, null, 'Fish are better')
})

test('He gets scratched when he reaches for the cat', () => {
  const g = house()
  g.odd.start('cat')
  const { b } = g.odd.cat
  g.reach = { b, t: 1, hold: 5 }
  g.grasp()
  assert.equal(g.heard('scratch').length, 1)
  assert.ok(g.cells.includes(b))
})

test('The conveyor belt takes one floor along after a move', () => {
  const g = house()
  g.odd.twist = 'belt'
  Object.assign(g.odd.belt, { row: 3, way: 1 })
  const was = g.cells.slice(21, 28), rest = g.cells.filter((_, i) => i < 21 || i > 27)
  g.odd.moved(false)
  run(g, 5, () => g.heard('belt').length)
  run(g, 0.6, () => false, () => assert.ok(g.cells[21].cx < 1, 'In at the other end, not back through everybody'))
  assert.deepEqual(g.cells.slice(21, 28).map((b) => was.indexOf(b)), [6, 0, 1, 2, 3, 4, 5])
  assert.deepEqual(g.cells.filter((_, i) => i < 21 || i > 27).map((b) => rest.indexOf(b)), rest.map((_, i) => i))
  run(g, 20, () => calm(g) && !g.odd.belt.on.length)
  assert.ok(g.cells.every((b) => b && !b.thin))
})

test('Whoever waits on somebody still falling does not push', () => {
  const g = house(), i = 3 * 7 + 2, a = g.cells[i], b = g.cells[i + 7]
  a.place(2.5, 2.4, 1)
  run(g, 1.5, () => false, () => (b.place(2.5, 3.5, 1), assert.ok(a.grip === 1 && !a.thin)))
  run(g, 4, () => g.settled(a) && g.settled(b))
  assert.ok(g.settled(a) && g.settled(b))
})

test('Two in each other\'s way still get home', () => {
  const g = house(), i = 3 * 7 + 2, a = g.cells[i], b = g.cells[i + 7]
  a.place(2.5, 4.5, 1)
  b.place(2.5, 3.5, 1)
  run(g, 6, () => g.settled(a) && g.settled(b))
  assert.ok(g.settled(a) && g.settled(b) && !a.thin && !b.thin)
})

test('His mother comes every fifth time, changes her mind and leaves something', () => {
  const g = house()
  g.level = 4
  g.open()
  assert.equal(g.level, 5)
  assert.ok(g.odd.boss && !g.odd.twist)
  g.offer = g.odd.shop = null
  g.waiting = false
  g.nap = 0
  const was = g.goals.map((q) => q.kind)
  for (let i = 0; i < 15 * 60; i++) g.time = 30, g.odd.fuss(1 / 60)
  assert.equal(g.goals.filter((q, i) => q.kind !== was[i]).length, 1)
  assert.equal(new Set(g.goals.map((q) => q.kind)).size, 3)
  g.score = 0
  g.open()
  assert.equal(g.odd.boss, false)
  assert.ok(g.odd.shop.some((q) => q.price === 0))
})

test('Heirlooms do what they are for', () => {
  const g = house(), used = () => g.heard('heirloom').map((h) => h.id)
  g.odd.owned = Object.keys(wares)
  assert.equal(g.worth(3), 9, 'washer')
  assert.equal(g.odd.long, 3, 'piano')
  g.odd.moved(true)
  assert.ok(g.nap > 0 && used().includes('bed'))
  const b = g.cells[20]
  g.reach = { b, t: 0.5, hold: 5 }
  g.grasp()
  assert.ok(used().includes('fridge') && !g.reach)
  g.reach = { b, t: 0.7, hold: 5, burn: true }
  g.grasp()
  assert.ok(used().includes('stove') && !g.reach && g.cells.includes(b))
  const bag = make(g, 30, BAG)
  Object.assign(bag, { rot: 2, was: 0 })
  assert.equal(g.odd.burn(bag), true)
  assert.ok(used().includes('fire'))
  const bust = make(g, 47, BUST)
  g.odd.popped({ list: g.cells.slice(0, 4), kind: 0, x: 1, y: 1 }, [])
  assert.ok(used().includes('loo') && (bust.fuse || bust.group || !g.cells.includes(bust)))
  g.nap = 0
  g.waiting = false
  g.time = 40
  run(g, 25, () => calm(g) && g.ticking)
  g.time = 8
  g.odd.step(1 / 60)
  assert.ok(used().includes('cuckoo') && g.time > 8)
})

test('A saved game keeps its surprises', () => {
  const g = house()
  g.score = 2000
  g.odd.stock()
  g.odd.buy(0)
  g.odd.gild(g.cells[3])
  g.odd.start('cat')
  g.odd.start('love')
  g.odd.twist = 'belt'
  const plain = JSON.parse(JSON.stringify(g.save())), copy = new Game(() => {})
  assert.equal(copy.restore(plain), true)
  assert.deepEqual(JSON.parse(JSON.stringify(copy.save())), plain)
  assert.equal(copy.playing, false)
})

test('Everything draws, and every save is restored', () => {
  let depth = 0
  const c = new Proxy({}, { get: (o, k) => o[k] ?? ((...a) => { a.forEach((n) => typeof n !== 'number' || assert.ok(Number.isFinite(n), `${String(k)}(${a})`)), (depth += k === 'save' ? 1 : k === 'restore' ? -1 : 0) }), set: (o, k, v) => ((o[k] = v), true) })
  const art = new Proxy({}, { get: () => ({ width: 200, height: 180 }) }), nothing = () => {}
  const sound = { one: nothing, play: nothing, say: nothing }, show = { t: 1, shells: [], sound }
  let finds, shop
  const g = house((name, d, x) => (finds?.on(name, d, x), name === 'shop' && shop?.call(d)))
  const v = { left: 0, top: 0, cell: 50 }
  const kit = { art, game: g, sound, show, has: () => true, forget: nothing, target: () => [10, 10] }
  const light = { glow: (...a) => a.forEach((n) => typeof n !== 'number' || assert.ok(Number.isFinite(n))) }
  finds = new Finds(kit)
  shop = new Shop(kit)
  g.score = 3000
  for (const start of [
    () => g.odd.start('cat'), () => g.odd.start('love'), () => g.odd.start('phone'), () => g.odd.answer(), () => g.odd.gild(g.cells[10]), () => g.odd.bribe(1, -2), () => g.odd.use('piano', 3, 3),
    () => (g.odd.twist = 'belt'), () => (g.odd.twist = 'reunion'), () => g.odd.cat && g.odd.shoo(),
    () => g.odd.stock(), () => shop.press(1.2, 2.5), () => shop.release(), () => (shop.press(1, 6), shop.release()), () => (shop.press(3.6, 8), shop.press(3.7, 8.2), shop.release()), () => shop.press(5, 6.1), () => shop.release(),
  ]) {
    start()
    for (let i = 0; i < 40; i++) finds.step(1 / 30), shop.step(1 / 30), g.odd.step(1 / 30), show.t += 1 / 30, finds.back(c), finds.light(light, v), finds.front(c, v), shop.draw(c), drawParcel(c, g.cells[0], art.parcel, show.t)
  }
  assert.equal(depth, 0)
  assert.equal(shop.on, false)
  assert.equal(g.odd.owned.length, 1)
})

test('The plate and the cord both lead out of the pawnshop', () => {
  for (const way of [[[5, 6.1]], [[3.5, 8]], [[3.5, 8], [3.7, 9.2]]]) {
    let shop, left = 0
    const g = house((name, d) => name === 'shop' ? shop?.call(d) : name === 'shopped' && left++)
    shop = new Shop({ game: g, sound: { one() {}, play() {} }, has: () => true, forget() {} })
    g.odd.stock()
    const run = (n) => { for (let i = 0; i < n; i++) shop.step(1 / 60) }
    run(60)
    way.forEach(([x, y]) => (shop.press(x, y), run(6)))
    assert.equal(shop.on, true)
    shop.release()
    run(120)
    assert.deepEqual([shop.on, g.odd.shop, left], [false, null, 1])
  }
})
