// Run from the project root with node concept/spillway-pacing.mjs
import { choices, createLevel, hint, levels, play, power, won } from '../game/engine.mjs'

const drains = [
  [35, 36, 42, 43],
  [37, 38, 39, 44, 45, 46],
  [40, 41, 47, 48],
]
const courses = ['18 rings', '36 rings', 'Three stages']

// Model the ring target independently of the playable Spillway.
const study = levels.push({ moves: 80, seed: 39, goals: [[0, 18]] }) - 1

function playRun(seed, course, random) {
  let state = createLevel(study, seed)
  let rng = (seed ?? 39) ^ 0xf34e8d56
  let stage = 0
  const openings = []
  const turns = [],
    seam = new Set([21, 22, 23, 24, 25, 26, 27]),
    caps = [2, 2, 2]
  if (course === 1) state.goals = [36]
  function choose() {
    if (!random && !stage) return hint(state.grid, [0])
    const moves = choices(state.grid)
    if (random) {
      rng = (Math.imul(1664525, rng) + 1013904223) >>> 0
      const m = moves[Math.floor((rng / 4294967296) * moves.length)]
      return rng & 1 ? [m.a, m.b] : [m.b, m.a]
    }
    // Same preference for specials and long lines as hint(). Aim the
    // visible first match at the remaining masonry, with no refill lookahead.
    let high = -1,
      best
    for (const { a, b, special, groups } of moves) {
      const cells = groups.flatMap((g) => g.cells)
      const hits =
        stage === 1
          ? cells.filter((i) => seam.has(i)).length
          : drains.filter((d, i) => caps[i] && d.some((k) => cells.includes(k))).length
      const value = special * 5 + groups.reduce((n, g) => n + g.cells.length ** 2, 0) + hits * 12
      if (value > high) {
        high = value
        best = cells.includes(a) || power(state.grid[b]) ? [b, a] : [a, b]
      }
    }
    return best
  }
  for (let turn = 1; turn <= 80; turn++) {
    const result = play(state, ...choose())
    state = result.s
    let complete = won(state)
    if (course === 2) {
      // Change objectives only on a settled board. Each wave can break
      // one layer on each outlet, regardless of how many cells it hits.
      if (stage === 1) {
        for (const w of result.waves) for (const i of w.hit.keys()) seam.delete(i)
        complete = seam.size <= 2
      }
      if (stage === 2) {
        for (const w of result.waves)
          drains.forEach((d, i) => {
            if (!caps[i] || !d.some((k) => w.hit.has(k))) return
            caps[i]--
            if (!caps[i]) openings.push(turn - turns[1])
          })
        complete = caps.every((n) => n === 0)
      }
      if (complete && stage < 2) {
        turns.push(turn)
        stage++
        state.goals = [10000]
        continue
      }
    }
    if (complete) return { turns: [...turns, turn], openings }
  }
  return { turns: [...turns, 81], openings }
}
const runs = 1000
for (const [index, name] of courses.entries()) {
  console.log(name, 'opening with target priority', playRun(undefined, index, false).turns)
  for (const random of [false, true]) {
    const attempts = Array.from({ length: runs }, (_, i) => playRun(i + 1, index, random))
    const results = attempts.map((a) => a.turns)
    const moves = results.map((r) => r.at(-1)).sort((a, b) => a - b)
    const percentile = (p) => moves[Math.ceil(p * runs) - 1]
    if (index === 2) {
      // Assume a fixed cost per swap while settled. A completed drain
      // buys four seconds for the following swaps. No mid-chain inputs.
      const setup = attempts.filter((a) => a.turns[1] <= 16)
      console.log(random ? 'random' : 'target priority', 'reached flood', setup.length)
      for (const seconds of [2, 4, 6]) {
        const clears = setup.filter(
          (a) => a.openings.length === 3 && a.openings.every((turn, i) => turn * seconds <= 20 + i * 4),
        )
        console.log(seconds, 'seconds per swap, wins', clears.length)
      }
      for (let stage = 0; stage < 3; stage++) {
        const ticks = results.map((row) => (row[stage] ?? 81) - (row[stage - 1] || 0)).sort((a, b) => a - b)
        console.log(
          'Stage',
          stage + 1,
          'moves p10, p50, p90',
          [99, 499, 899].map((i) => ticks[i]),
        )
      }
    }
    console.log(random ? 'random' : 'target priority', {
      p10: percentile(0.1),
      median: percentile(0.5),
      p90: percentile(0.9),
      winsByMove: Object.fromEntries(
        [5, 8, 12, 15, 18, 20, 22, 24, 26, 28, 30, 32, 36].map((budget) => [
          budget,
          moves.filter((n) => n <= budget).length,
        ]),
      ),
    })
  }
}
