import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  N,
  COUNT,
  levels,
  floodMs,
  advanceFlood,
  recede,
  matches,
  play,
  extendChain,
  hint,
  createLevel,
  restoreLevel,
  choices,
  won,
  ended,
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
  assert.equal(s.timeMs, floodMs)
})
test('first hint creates a vertical fault then chains', () => {
  const s = createLevel(0),
    copy = structuredClone(s)
  const move = hint(s.grid, [0])
  assert.deepEqual(move, [31, 30])
  const t = play(s, ...move)
  assert.deepEqual(s, copy)
  assert.equal(t.s.timeMs, floodMs)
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
    const s = createLevel(4)
    s.grid = base.slice()
    for (const i of form) s.grid[i] = 0
    ;[s.grid[24], s.grid[17]] = [s.grid[17], s.grid[24]]
    const a = p === COLUMN ? 23 : 17
    if (p === COLUMN) [s.grid[24], s.grid[23]] = [s.grid[23], s.grid[24]]
    const t = play(s, a, 24)
    assert.equal(power(t.waves[0].create.get(24)), p)
    assert.equal(t.waves[0].goals[0], 32 - form.length)
  }
})
test('a pair of charged pieces detonates a cross and breaks glass once', () => {
  const t = play(createLevel(4), 23, 24)
  const w = t.waves[0]
  for (let i = 0; i < N; i++) assert.ok(w.hit.has(21 + i) && w.hit.has(i * N + 3))
  assert.equal(w.goals[1], 16 - w.glass.filter((i) => w.hit.has(i)).length)
  assert.equal(w.blasts.length, 5)
})
test('every move-limited level can be beaten from the opening', () => {
  for (const [i, l] of levels.entries()) {
    if (l.phase === 'flood') continue
    let s = createLevel(i)
    while (!ended(s)) {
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
    let s = createLevel(trial % levels.length, trial + 130)
    assert.equal(matches(s.grid).length, 0)
    while (!ended(s)) {
      if (s.phase === 'flood') {
        advanceFlood(s, 9000)
        if (ended(s)) break
      }
      const opts = choices(s.grid)
      const { a, b } = opts[(trial * 73 + s.moves * 13) % opts.length]
      const t = play(s, a, b)
      assert.equal(t.s.moves, s.phase === 'flood' ? s.moves : s.moves - 1)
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

test('a live swap joins the next cascade without replaying completed hits', () => {
  const t = play(createLevel(0), 31, 30)
  const copy = structuredClone(t)
  assert.equal(extendChain(t, 0, 0, 1), null)
  assert.equal(extendChain(t, 0, 37, 44), null)
  const r = extendChain(t, 0, 34, 41)
  assert.deepEqual(t, copy)
  const [first, next] = r.waves
  assert.equal(first.after[34], t.waves[0].grid[41])
  assert.equal(first.grid[41], t.waves[0].grid[34])
  assert.deepEqual(first.hit, t.waves[0].hit)
  assert.equal(first.score, t.waves[0].score)
  for (const i of [20, 27, 34, 39, 40, 41]) assert.ok(next.hit.has(i))
  assert.deepEqual(first.after, next.grid)
  assert.equal(r.s.timeMs, floodMs)
  assert.equal(r.s.score, r.waves.at(-1).score)
  assert.equal(matches(r.s.grid).length, 0)
  const again = extendChain(r, 0, 45, 46)
  assert.equal(again.s.timeMs, floodMs)
  for (const i of [20, 27, 34, 39, 40, 41, 31, 38, 45]) assert.ok(again.waves[1].hit.has(i))
  assert.equal(extendChain(again, 0, 34, 41), null)
})
test('live moves respect the last move, completed goals and individually landed stones', () => {
  const s = createLevel(0)
  const t = play(s, 31, 30)
  const r = extendChain(t, 0, 37, 44, new Set([37, 44]))
  assert.ok(r.waves[1].blasts.some((blast) => blast.at === 37 && blast.p === COLUMN))
  const last = { ...createLevel(4), grid: s.grid, moves: 1 }
  assert.equal(extendChain(play(last, 31, 30), 0, 34, 41), null)
  const finish = { ...createLevel(4), grid: s.grid, goals: [1, 0] }
  assert.equal(extendChain(play(finish, 31, 30), 0, 34, 41), null)
  const duringSecond = extendChain(t, 1, 37, 38)
  assert.deepEqual(duringSecond.waves[0], t.waves[0])
  assert.equal(duringSecond.waves[2].depth, 3)
  assert.equal(duringSecond.s.bestChain, duringSecond.waves.length)
})
test('a deadlock after a cascade replaces every stone without scoring the refill', () => {
  const s = { ...createLevel(0), seed: 3, score: 300, timeMs: 5432 }
  s.grid = s.grid.map((_, i) => i % 5)
  s.grid.splice(0, 4, 3, 3, 4, 3)
  assert.equal(choices(s.grid).length, 1)
  const turn = play(s, 2, 3)
  const stuck = turn.waves.at(-1).checkpoint
  assert.equal(choices(stuck.grid).length, 0)
  assert.ok(turn.reshuffle)
  assert.deepEqual(turn.s, { ...stuck, seed: turn.s.seed, grid: turn.s.grid })
  assert.equal(turn.s.timeMs, recede(recede(5432, 150), 300))
  assert.equal(turn.s.score, 750)
  assert.equal(turn.s.grid.length, COUNT)
  assert.equal(matches(turn.s.grid).length, 0)
  assert.ok(choices(turn.s.grid).length > 0)
  assert.ok(!ended(turn.s))
  assert.deepEqual(restoreLevel(stuck), turn.s)
})

test('restoring a stuck board preserves move and glass progress on other levels', () => {
  const saved = { ...createLevel(2), glass: [21, 22], goals: [4, 2], moves: 1 }
  saved.grid = saved.grid.map((_, i) => i % 5)
  const fresh = restoreLevel(saved)
  assert.ok(hint(fresh.grid))
  assert.deepEqual(fresh, { ...saved, seed: fresh.seed, grid: fresh.grid })
  assert.equal(hint(saved.grid), undefined)
  assert.deepEqual(restoreLevel(fresh), fresh)
})
