import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { lines, options as choices } from '../game/tenants/board.mjs'
import { Game } from '../game/tenants/game.mjs'
import { FIRST, kinds } from '../game/tenants/families.mjs'
import { BUST, guests, isGuest } from '../game/tenants/guests.mjs'
import { Face, Mind, faces } from '../game/tenants/rig.mjs'
import { Show } from '../game/tenants/show.mjs'
import { Hall } from '../game/tenants/hall.mjs'
import { drawFace, drawTenant } from '../game/tenants/draw.mjs'
import { hold, look } from '../game/tenants/wardrobe.mjs'
import { guestOver, guestUnder } from '../game/tenants/costumes.mjs'

// A canvas that only checks what it is told.
let depth = 0
const sheet = new Proxy({ show: () => false, hold: (o, fn) => fn() }, {
  get: (o, k) => o[k] ?? ((...args) => {
    for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${k}(${args})`)
    if (k === 'save') depth++
    if (k === 'restore') assert.ok(--depth >= 0, 'restore without save')
    if (k === 'measure') return args[0].length * args[1] * 0.45
    return { width: 10, addColorStop() {} }
  }),
  set: (o, k, v) => ((o[k] = v), true),
})
globalThis.document = { createElement: () => ({ getContext: () => sheet }) }
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} quadraticCurveTo() {} addPath() {} }
const even = (fn) => {
  depth = 0
  fn()
  assert.equal(depth, 0, 'Every save is restored')
}

const calm = (g) => !g.groups.length && !g.swaps.length && !g.acts.length && !g.over && g.cells.every((c) => c && g.settled(c) && !c.fuse) && !lines(g.kinds(true)).length
function run(g, seconds, done = () => false, each) {
  for (let i = 0; i < seconds * 160 && !done(); i++) {
    g.update(1 / 160)
    g.world.step(1 / 160)
    if (i % 4 === 0) each?.()
  }
}
function house(on = () => {}) {
  const g = new Game((...a) => on(...a))
  run(g, 25, () => calm(g))
  for (const b of g.guests()) g.turn(b, 0)
  run(g, 25, () => calm(g))
  g.waiting = true
  g.goals.forEach((q) => (q.left = 99))
  return g
}

for (const [i, { id, name }] of guests.entries())
  test(`${name} does the job, alone and in a pair, and leaves a full house`, () => {
    const said = new Set(), nothing = () => {}
    const sound = { one: (n) => said.add(n), play: nothing, dip: nothing, band: { hire: nothing } }
    const boom = { speed: [0, 0, 0], hold: 0, film: nothing, pop: nothing }
    let show, hits = 0
    const g = house((event, x, d) => {
      if (event === 'pop') hits += d.n
      if (event === 'guest') show?.enter(d, x)
      if (event === 'act') show.begin(d)
      if (event === 'cue') show.cue(d)
      if (event === 'bye') show.leave(d)
    })
    boom.world = g.world
    show = new Show({ game: g, sound, boom, rooms: { rattle: nothing, crack: nothing } })
    show.again = nothing
    const eat = g.eat
    g.eat = (b) => (hits++, eat.call(g, b))
    const lamp = { glow: (...a) => a.slice(0, 3).forEach((n) => assert.ok(Number.isFinite(n))), beam: nothing }
    const look = () => {
      for (const b of g.world.bodies) {
        assert.ok(Number.isFinite(b.cx) && Math.abs(b.cx) < 20 && Math.abs(b.cy) < 20, 'Everyone stays near the house')
        b.mind ??= new Mind(b.kind)
        if (b.group?.still) assert.ok(faces[show.face(b)], show.face(b))
      }
      show.step(1 / 40)
      even(() => (show.back(sheet), show.front(sheet), show.light(lamp, { left: 0, top: 0, cell: 54, t: 1 })))
    }
    for (const k of [1, 2]) {
      const b = g.cells[24], time = (g.time = 15)
      g.crew = [FIRST + i]
      g.turn(b, FIRST + i)
      hits = 0
      look()
      g.turn(b, 0)
      look()
      g.turn(b, FIRST + i)
      g.go(b, g.wanted(), k)
      run(g, 9, () => !g.acts.includes(b.group) && !g.world.bodies.includes(b), look)
      assert.ok(!g.world.bodies.includes(b), 'The guest leaves')
      run(g, 40, () => calm(g), look)
      assert.ok(calm(g), 'The house settles')
      assert.equal(g.world.bodies.length, 49)
      assert.equal(new Set(g.cells).size, 49)
      if (id === 'gramps') assert.ok(g.time >= time + 10)
      else assert.ok(hits >= 3, `Hits ${hits}`)
      for (const q of g.guests()) g.turn(q, 1)
      run(g, 20, () => calm(g))
    }
    const clip = (n) => existsSync(new URL(`../game/tenants/sounds/${n}.mp3`, import.meta.url))
    for (const n of said) if (!n.startsWith(`guest-${id}-`)) assert.ok(clip(n), n)
    assert.ok([...said].some((n) => n.startsWith('guest-' + id) && clip(n)), 'A sound of their own')
  })

test('A tap sends a guest to work and starts the watch; tenants and busy guests stay put', () => {
  const g = house(), b = g.cells[24]
  assert.equal(g.call(b), false)
  g.turn(b, FIRST)
  assert.equal(g.call(b), true)
  assert.equal(g.waiting, false)
  assert.equal(g.call(b), false)
})

test('A swap sets a guest off with the color it met; two guests go off together', () => {
  for (const other of [2, FIRST + 1]) {
    const acts = [], g = house((event, x, d) => event === 'act' && acts.push(d))
    g.turn(g.cells[24], FIRST + 12)
    g.turn(g.cells[25], other)
    g.release(g.begin(24, 25), true)
    run(g, 2, () => acts.length)
    assert.deepEqual(acts.map((a) => a.k), other < FIRST ? [1] : [2, 2])
    if (other < FIRST) assert.equal(acts[0].kind, other)
  }
})

test('Guests never match, and four in a row bring one', () => {
  const g = house()
  for (const i of [21, 22, 23]) g.turn(g.cells[i], FIRST + 3)
  run(g, 1)
  assert.equal(g.groups.length, 0)
  g.guests().forEach((b) => g.turn(b, 0))
  run(g, 25, () => calm(g))
  // A board of pairs, but for one row.
  g.cells.forEach((b, i) => g.turn(b, i > 41 && i < 46 ? 4 : (Math.floor(i / 7) + (i % 7)) % 4))
  run(g, 3, () => g.guests().length)
  assert.equal(g.guests().length, 1)
})

test('No guest at the start or from threes; the fifth burst that falls into place brings one', () => {
  const g = new Game(() => {}), other = kinds.find((k) => !g.goals.some((q) => q.kind === k))
  const pop = (move) => {
    const before = g.guests().length, list = g.cells.filter((b) => b && !isGuest(b)).slice(0, 3)
    for (const b of list) g.turn(b, other)
    g.pop({ list, kind: other, x: 3, y: 4, move })
    return g.guests().length - before
  }
  run(g, 25, () => calm(g))
  assert.equal(g.guests().length, 0)
  g.luck = 0
  for (let i = 0; i < 6; i++) assert.equal(pop({}), 0)
  g.restart()
  run(g, 25, () => calm(g))
  g.luck = 0
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => pop()), [0, 0, 0, 0, 1, 0])
  g.guests().forEach((b) => g.turn(b, 0))
  run(g, 25, () => calm(g) && !g.luck)
  assert.equal(g.luck, 0, 'A quiet house forgets the chain')
})

test('Every rent paid offers two guests, a higher rent, and breaks all busts', () => {
  const g = new Game(() => {}), sum = () => g.goals.reduce((s, q) => s + q.left, 0), offered = new Set()
  run(g, 25, () => calm(g))
  assert.deepEqual(g.crew.map((k) => guests[k - FIRST].id), ['bruno'])
  for (let level = 2; level < 16; level++) {
    const owed = sum(), had = [...g.crew]
    for (const i of [30, 40]) g.cells[i].was = 0, g.turn(g.cells[i], BUST), g.untie(g.cells[i])
    g.goals.forEach((q) => (q.left = 0))
    run(g, 40, () => g.level === level)
    assert.equal(g.level, level)
    assert.ok(!g.busts().length && (sum() > owed || level > 10 || level % 5 === 1)) // his mother asks for more
    const { kinds: two } = g.offer, before = g.guests().length
    two.forEach((k) => offered.add(k))
    assert.equal(new Set(two).size, 2)
    if (level < 13) assert.ok(two.every((k) => !had.includes(k)), 'Somebody new')
    // Nothing moves, and nobody comes, before the choice.
    const { a, b: to } = choices(g.kinds())[0]
    run(g, 2)
    assert.deepEqual([g.begin(a, to), g.guests().length, g.time], [null, before, Math.max(24, 45 - 3 * (level - 1))])
    g.choose(level % 2, 1.8, 3, 2)
    const { b } = g.acts[0]
    assert.equal(b.kind, two[level % 2])
    assert.ok(g.crew.includes(b.kind) && !g.offer && (level > 12 || g.crew.length === level))
    if (level < 13) assert.ok(g.bench.includes(two[1 - (level % 2)]), 'The other one gets another chance')
    run(g, 25, () => !g.acts.length)
    assert.ok(g.cells.includes(b) && !b.group && !b.thin && g.playing)
    run(g, 25, () => calm(g))
    assert.equal(new Set(g.cells).size, 49)
    assert.equal(g.world.bodies.length, 49)
    for (const o of g.guests()) g.turn(o, 0)
    run(g, 25, () => calm(g))
  }
  assert.ok(offered.size >= 12, 'Everybody gets a chance')
  g.restart()
  assert.deepEqual([g.crew.length, g.bench.length, g.offer], [1, 12, null])
})

test('A finger picks one of two in the hallway, once the pictures are there', () => {
  let here = false
  const taken = [], drawn = new Set(), nothing = () => {}, hall = new Hall({
    game: { choose: (...a) => taken.push(a) }, art: { hall: {} }, has: () => here, forget: nothing,
    sound: { one: nothing, play: nothing }, show: { hello: nothing }, body: (c, b) => (assert.ok([b.cx, b.cy, ...b.frame].every(Number.isFinite)), drawn.add(b.kind)),
  }), pass = (s) => { for (let t = 0; t < s; t += 0.05) hall.step(0.05, [0, 0]), hall.draw(sheet) }
  for (let i = 0; i < guests.length; i++) {
    here = i > 0
    hall.call({ kinds: [FIRST + i, FIRST + ((i + 1) % guests.length)] })
    pass(1)
    if (!i) assert.equal(hall.t, 0), pass(4)
    pass(1)
    hall.press(1.8, 3), hall.press(9, 3), hall.release()
    assert.equal(hall.won, null, 'Sliding off changes nothing')
    hall.press(1.8, 3), hall.press(5.2, 3), hall.release()
    assert.deepEqual([taken.length, taken.at(-1)[0]], [i + 1, 1])
    hall.press(1.8, 3), hall.release()
    pass(1)
    assert.deepEqual([taken.length, hall.on], [i + 1, false])
  }
  assert.equal(drawn.size, guests.length)
})

test('No time left: no swaps, no taps, and the lease ends', () => {
  const events = [], g = house((event) => events.push(event)), { a, b } = choices(g.kinds())[0]
  g.turn(g.cells[24], FIRST + 5)
  g.time = 0
  g.waiting = false
  assert.equal(g.begin(a, b), null)
  assert.equal(g.call(g.cells[24]), false)
  run(g, 25, () => events.includes('lose'))
  assert.ok(events.includes('lose'))
})

test('With the rent paid, swaps go on for a few seconds, not forever', () => {
  const events = [], g = house((event) => events.push(event)), next = () => {
    const free = [...Array(28).keys()].find((i) => i % 7 < 6 && g.ready(i) && g.ready(i + 1))
    return g.begin(free, free + 1, null)
  }
  for (const b of g.guests()) g.turn(b, b.kind % FIRST)
  g.burst([44, 45, 46])
  g.goals.forEach((q) => (q.left = 0))
  run(g, 0.1)
  const swap = next()
  assert.ok(swap)
  g.release(swap, false)
  // Somebody who never pauses still gets to celebrate.
  for (let i = 0; i < 40 && !events.includes('win'); i++) {
    const s = next()
    if (s) g.release(s, true)
    if (i < 4 && !g.groups.length) g.burst([44, 45, 46])
    run(g, 0.4, () => events.includes('win'))
  }
  assert.ok(events.includes('win'))
  assert.equal(g.begin(0, 1, null), null)
})

test('A tenant caught inside another gets home', () => {
  const g = house(), a = g.cells[38], b = g.cells[31]
  for (let i = 0; i < a.x.length; i++) {
    a.x[i] = (i % 2 ? b.cy + 0.1 : b.cx) + (a.x[i] - (i % 2 ? a.hy : a.hx)) * 0.5
    a.v[i] = 0
  }
  a.measure()
  run(g, 12, () => calm(g))
  assert.ok(calm(g))
})

test('Guests still visiting go off before the rent is settled', () => {
  const events = [], g = house((event) => events.push(event))
  g.turn(g.cells[24], FIRST + 12)
  g.goals.forEach((q) => (q.left = 0))
  run(g, 30, () => events.includes('win'))
  assert.ok(events.indexOf('act') >= 0 && events.indexOf('act') < events.indexOf('win'))
})

test('Every head, hat, gadget, skin and hobby draws with every face', () => {
  const list = Object.keys(faces).map((n) => new Face(n)), seen = new Set()
  for (const f of list) for (let i = 0; i < 20; i++) f.step(0.05, 0.3, 0.2)
  for (let kind = 0; kind < FIRST + guests.length; kind++)
    for (let n = 0; n < 300; n++) {
      const seed = n / 300
      even(() => drawFace(sheet, kind, list[n % list.length], seed))
      if (kind >= FIRST) even(() => (guestUnder(sheet, kind, list[n % list.length]), guestOver(sheet, kind, list[n % list.length])))
      even(() => hold(sheet, kind % FIRST, seed, n, 0.2))
      if (kind < FIRST) seen.add(JSON.stringify(look(kind, seed)))
      if (n < 3 && kind < FIRST) even(() => drawTenant(sheet, kind, 9, 9, 50, list[n], { seed }))
    }
  assert.ok(seen.size > 1000, `${seen.size} looks`)
})
