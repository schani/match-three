// The rules of grid.mjs, checked by Hegel against models that are too simple to be wrong.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as hegel from '@hegeldev/hegel'
import * as gs from '@hegeldev/hegel/generators'
import { AWAY, COMING, COUNT, HOME, MELTING, N, NONE, WALL, deal, fall, gather, hasOption, inLine, lines, options, swapped } from '../game/tenants/grid.mjs'

const all = Array.from({ length: COUNT }, (_, i) => i), at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x)
const holds = (name, body, testCases = 3000) => test(name, () => hegel.test(body, { testCases }))
const cell = () => gs.integers({ minValue: 0, maxValue: COUNT - 1 })
// Any grid. Few families make many lines; the holes and walls are as likely as a family.
const grids = () => gs.composite((tc) => tc.draw(gs.arrays(gs.integers({ minValue: WALL, maxValue: tc.draw(gs.integers({ minValue: 0, maxValue: 5 })) }), { minSize: COUNT, maxSize: COUNT })))
// Two neighbors.
const pairs = () => gs.composite((tc) => {
  const [x, y, down] = [tc.draw(gs.integers({ minValue: 0, maxValue: N - 2 })), tc.draw(gs.integers({ minValue: 0, maxValue: N - 1 })), tc.draw(gs.booleans())]
  return down ? [at(y, x), at(y, x + 1)] : [at(x, y), at(x + 1, y)]
})

// Every three in a row, joined whenever they share somebody.
function model(kinds) {
  const threes = all.flatMap((i) => [[1, 0], [0, 1]].map(([dx, dy]) => [0, 1, 2].map((n) => at((i % N) + n * dx, Math.floor(i / N) + n * dy)))).filter((t) => t.every((c) => c >= 0 && kinds[c] >= 0 && kinds[c] === kinds[t[0]]))
  const groups = []
  for (const t of threes) {
    const touching = groups.filter((g) => t.some((c) => g.has(c)))
    for (const g of touching) groups.splice(groups.indexOf(g), 1)
    groups.push(new Set([...t, ...touching.flatMap((g) => [...g])]))
  }
  return groups
}
const plain = (groups) => groups.map((g) => [...g].sort((a, b) => a - b).join()).sort()

holds('lines: exactly those in three or more, crossing lines together', (tc) => {
  const kinds = tc.draw(grids()), found = lines(kinds)
  assert.deepEqual(plain(found.map((g) => g.cells)), plain(model(kinds)))
})

holds('inLine agrees with lines for everybody', (tc) => {
  const kinds = tc.draw(grids()), inside = new Set(lines(kinds).flatMap((g) => g.cells))
  assert.deepEqual(all.filter((i) => inLine(kinds, i)), all.filter((i) => inside.has(i)))
})

holds('swapped trades two and leaves the rest and the original alone', (tc) => {
  const kinds = tc.draw(grids()), copy = [...kinds], [a, b] = tc.draw(pairs()), next = swapped(kinds, a, b)
  assert.deepEqual(kinds, copy)
  assert.deepEqual(next, kinds.map((k, i) => (i === a ? kinds[b] : i === b ? kinds[a] : k)))
})

holds('options: every move that puts one of the two in line, and no other', (tc) => {
  const kinds = tc.draw(grids()), want = []
  for (const a of all) for (const b of [a % N < N - 1 ? a + 1 : -1, a + N < COUNT ? a + N : -1]) {
    if (b < 0 || kinds[a] === WALL || kinds[b] === WALL || kinds[a] === kinds[b]) continue
    const groups = model(swapped(kinds, a, b)).filter((g) => g.has(a) || g.has(b))
    if (groups.length) want.push([a, b, plain(groups)])
  }
  const got = options(kinds)
  assert.deepEqual(got.map(({ a, b, groups }) => [a, b, plain(groups.map((g) => g.cells))]), want)
  assert.equal(hasOption(kinds), want.length > 0)
}, 1500)

// Who falls: an id each, some of whom stay put.
holds('fall: everybody drops until something is below, in order, and the rooms are those open to the sky', (tc) => {
  const who = tc.draw(gs.arrays(gs.sampledFrom(['', 'falls', 'stays']), { minSize: COUNT, maxSize: COUNT }))
  const cells = who.map((w, i) => (w ? { i, stays: w === 'stays' } : null)), end = [...cells]
  for (let moved = true; moved; ) {
    moved = false
    for (const i of all) if (i + N < COUNT && end[i] && !end[i].stays && !end[i + N]) (end[i + N] = end[i]), (end[i] = null), (moved = true)
  }
  const { falls, rooms } = fall(cells, (b) => b.stays), got = [...cells]
  for (const { from, to } of falls) {
    assert.ok(got[from] && !got[to], 'Only into an empty cell')
    got[to] = got[from]
    got[from] = null
  }
  assert.deepEqual(got.map((b) => b?.i), end.map((b) => b?.i))
  const open = all.filter((i) => { for (let j = i; j >= 0; j -= N) if (end[j]) return false; return true })
  assert.deepEqual([...rooms].sort((a, b) => a - b), open)
  assert.deepEqual(rooms, [...rooms].sort((a, b) => (a % N) - (b % N) || b - a), 'Column by column, lowest first')
})

holds('gather: those at home in a line fuse, with every group that line touches', (tc) => {
  const kinds = tc.draw(grids()), where = tc.draw(places(kinds)), { fuse } = gather(kinds, where)
  const want = model(kinds.map((k, i) => (where[i] >= HOME ? k : NONE))).map((g) => [[...g].filter((i) => where[i] === HOME), new Set([...g].filter((i) => where[i] >= MELTING).map((i) => where[i] - MELTING))]).filter(([list]) => list.length)
  assert.deepEqual(plain(fuse.map((f) => f.cells)), plain(want.map(([list]) => list)))
  for (const { cells, into } of fuse) assert.deepEqual(new Set(into), want.find(([list]) => list.includes(cells[0]))[1])
})

holds('gather: a group waits exactly while somebody is on the way to its line', (tc) => {
  const kinds = tc.draw(grids()), where = tc.draw(places(kinds)), { hold } = gather(kinds, where), want = new Set()
  for (const g of model(kinds.map((k, i) => (where[i] === AWAY ? NONE : k)))) if ([...g].some((i) => where[i] === COMING)) for (const i of g) if (where[i] >= MELTING) want.add(where[i] - MELTING)
  assert.deepEqual([...hold].sort(), [...want].sort())
})
// Anywhere; groups are of one kind.
const places = (kinds) => gs.composite((tc) => {
  const where = tc.draw(gs.arrays(gs.integers({ minValue: AWAY, maxValue: MELTING }), { minSize: COUNT, maxSize: COUNT }))
  return where.map((w, i) => (w < MELTING ? w : kinds[i] < 0 ? AWAY : MELTING + kinds[i]))
})

// The point of it all. Whoever is first, whoever is late, and whenever groups go off.
holds('Everybody in a line bursts together, in whatever order they arrive', (tc) => {
  const kinds = tc.draw(grids()), order = tc.draw(gs.permutations(all.filter((i) => kinds[i] >= 0))), where = kinds.map((k) => (k >= 0 ? COMING : AWAY)), groups = [], burst = []
  const settle = () => {
    const { fuse, hold } = gather(kinds, where)
    for (const { cells, into } of fuse) {
      const n = into.length ? into[0] : groups.push([]) - 1
      for (const o of into.slice(1)) groups[n].push(...groups[o].splice(0))
      groups[n].push(...cells)
      for (const i of groups[n]) where[i] = MELTING + n
    }
    return fuse.length ? settle() : hold
  }
  for (const i of order) {
    where[i] = HOME
    const hold = settle()
    for (const [n, g] of groups.entries()) if (g.length && !hold.has(n) && tc.drawSilent(gs.booleans())) {
      burst.push(g.splice(0))
      for (const c of burst.at(-1)) where[c] = AWAY
    }
  }
  assert.equal(settle().size, 0, 'Nobody left to wait for')
  assert.deepEqual(plain([...burst, ...groups.filter((g) => g.length)]), plain(model(kinds)))
})

holds('deal: walls at the foot, nobody in line, and a move unless there is no room for one', (tc) => {
  const tall = tc.draw(gs.arrays(gs.integers({ minValue: 0, maxValue: N }), { minSize: N, maxSize: N })), n = tc.draw(gs.integers({ minValue: 3, maxValue: 6 }))
  let seed = tc.draw(gs.integers({ minValue: 1, maxValue: 2 ** 31 - 2 }))
  const g = deal(() => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n), tall)
  assert.equal(g.length, COUNT)
  for (const i of all) assert.equal(g[i] === WALL, Math.floor(i / N) >= N - tall[i % N])
  assert.ok(g.every((k) => k === WALL || (k >= 0 && k < n)))
  assert.deepEqual(lines(g), [])
  if (Math.max(...tall) < 4) assert.ok(hasOption(g))
}, 1000)
