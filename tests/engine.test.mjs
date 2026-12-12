import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  N,
  COUNT,
  levels,
  matches,
  play,
  hint,
  createLevel,
  choices,
  won,
  power,
  ROW,
  COLUMN,
  NOVA,
  ARC,
  kind,
} from '../game/engine.mjs'
test('unmatched moves, edges and same-tile taps are free', () => {
  const s = createLevel(0)
  for (const [a, b] of [
    [0, 0],
    [6, 7],
    [2, 9 + 1],
    [-1, 0],
    [48, 49],
  ])
    assert.equal(play(s, a, b), null)
  const legal = choices(s.grid)
  assert.ok(legal.length > 0)
  const a = Array.from({ length: 49 }, (_, i) => i).find(
    (i) => i % 7 < 6 && !legal.some((m) => m.a === i && m.b === i + 1),
  )
  assert.equal(play(s, a, a + 1), null)
  assert.equal(s.moves, 18)
})
test('first hint creates a vertical beam then chains', () => {
  const s = createLevel(0),
    copy = structuredClone(s)
  const move = hint(s.grid, [0])
  assert.deepEqual(move, [31, 30])
  const t = play(s, ...move)
  assert.deepEqual(s, copy)
  assert.equal(t.s.moves, 17)
  assert.equal(t.s.goals[0], 14)
  assert.equal(t.waves.length, 3)
  assert.equal(power(t.waves[0].create.get(30)), COLUMN)
  assert.ok(t.waves[2].blasts.some((b) => b.p === ARC))
})
test('shape rules and goal counting', () => {
  const base = Array.from({ length: 49 }, (_, i) => (((i % 7) + Math.floor(i / 7) * 2) % 4) + 1)
  for (const [form, p] of [
    [[21, 22, 23, 24], ROW],
    [[3, 10, 17, 24], COLUMN],
    [[22, 23, 24, 31, 38], NOVA],
    [[21, 22, 23, 24, 25], ARC],
  ]) {
    const s = createLevel(0)
    s.grid = base.slice()
    for (const i of form) s.grid[i] = 0
    ;[s.grid[24], s.grid[17]] = [s.grid[17], s.grid[24]]
    const a = p === COLUMN ? 23 : 17
    if (p === COLUMN) [s.grid[24], s.grid[23]] = [s.grid[23], s.grid[24]]
    const t = play(s, a, 24)
    assert.equal(power(t.waves[0].create.get(24)), p)
    assert.equal(t.waves[0].goals[0], 18 - form.length)
  }
})
test('a pair of charged pieces detonates a cross and breaks glass once', () => {
  const t = play(createLevel(5), 23, 24)
  const w = t.waves[0]
  for (let i = 0; i < N; i++) assert.ok(w.hit.has(21 + i) && w.hit.has(i * N + 3))
  assert.equal(w.goals[1], 16 - w.glass.filter((i) => w.hit.has(i)).length)
  assert.equal(w.blasts.length, 5)
})
test('the campaign can be beaten from every opening', () => {
  for (const [i, l] of levels.entries()) {
    let s = createLevel(i)
    while (s.moves && !won(s)) {
      const targets = l.goals.filter((g, j) => s.goals[j]).map((g) => g[0])
      s = play(s, ...hint(s.grid, targets)).s
    }
    assert.ok(won(s), l.title)
    assert.equal(play(s, 0, 1), null)
  }
})
test('random games stay stable between swaps and preserve falling order', () => {
  let losses = 0
  for (let trial = 0; trial < 120; trial++) {
    let s = createLevel(trial % 6, trial + 130)
    assert.equal(matches(s.grid).length, 0)
    while (s.moves && !won(s)) {
      const opts = choices(s.grid)
      const { a, b } = opts[(trial * 73 + s.moves * 13) % opts.length]
      const t = play(s, a, b)
      assert.equal(t.s.moves, s.moves - 1)
      assert.ok(t.s.score > s.score)
      assert.equal(matches(t.s.grid).length, 0)
      for (const w of t.waves) {
        assert.equal(w.after.length, COUNT)
        for (let i = 0; i < COUNT; i++) {
          const src = i - w.falls[i] * N
          if (src >= 0) assert.equal(w.after[i], w.create.get(src) ?? w.grid[src])
          assert.ok(kind(w.after[i]) >= 0 && power(w.after[i]) <= ARC)
        }
      }
      s = t.s
    }
    if (!won(s)) losses++
    assert.equal(play(s, 0, 1), null)
  }
  assert.ok(losses > 0)
})
