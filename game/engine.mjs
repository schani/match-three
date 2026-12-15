// Cell values encode one of five shapes and an optional charged effect.
export const N = 7,
  COUNT = N * N,
  GLASS = 5
export const ROW = 1,
  COLUMN = 2,
  NOVA = 3,
  ARC = 4
export const kind = (tile) => tile % 5
export const power = (tile) => Math.floor(tile / 5)
export const col = (i) => i % N,
  row = (i) => Math.floor(i / N)
export const adjacent = (a, b) =>
  a >= 0 && b >= 0 && a < COUNT && b < COUNT && Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) === 1

export const floodMs = 60000
// timeMs measures empty space at the average first-minute inflow.
// Integrate a linear ramp so an untouched board still fills in 60 seconds.
const doubleAt = 4 * floodMs
const reference = doubleAt + floodMs / 2
export const floodRate = (elapsedMs) => (doubleAt + Math.min(elapsedMs, doubleAt)) / reference
const maxRate = floodRate(doubleAt)
const rampLeft = (s) => Math.max(0, doubleAt - s.elapsedMs)
const rampRise = (s, ms) => ms * floodRate(s.elapsedMs + ms / 2)
export function advanceFlood(s, ms) {
  const ramp = Math.min(ms, rampLeft(s))
  s.timeMs = Math.max(0, s.timeMs - rampRise(s, ramp) - (ms - ramp) * maxRate)
  s.elapsedMs += ms
}

// Solve the same integral forward to the rim for the real countdown.
export function floodRemaining(s) {
  const ramp = rampLeft(s)
  const after = s.timeMs - rampRise(s, ramp)
  if (after >= 0) return ramp + after / maxRate
  const start = doubleAt + s.elapsedMs
  const area = 2 * s.timeMs * reference
  return area / (Math.sqrt(start * start + area) + start)
}

// A normal three-stone break clears 2% of the pool. A wave clears at most 5%.
export function recede(timeMs, points) {
  const relief = Math.min(3000, Math.round(1200 * Math.cbrt(points / 150)))
  return Math.min(floodMs, timeMs + relief)
}

export const levels = [
  {
    id: 'spillway',
    title: 'The Spillway',
    moves: 0,
    phase: 'flood',
    goals: [],
    tint: '#b7e8ed',
    wet: true,
  },
  {
    id: 'umbra',
    title: 'Umbra',
    moves: 19,
    goals: [
      [1, 21],
      [2, 13],
    ],
    tint: '#ffa85e',
    start: [[38, COLUMN]],
  },
  {
    id: 'reliquary',
    title: 'Reliquary',
    moves: 16,
    goals: [
      [3, 22],
      [GLASS, 7],
    ],
    tint: '#ffc775',
    start: [[24, ROW]],
    glass: [21, 22, 23, 24, 25, 26, 27],
  },
  {
    id: 'the-procession',
    title: 'The Procession',
    moves: 15,
    goals: [
      [2, 29],
      [0, 19],
    ],
    tint: '#ff7454',
    start: [
      [24, NOVA],
      [8, COLUMN],
      [40, ROW],
    ],
  },
  {
    id: 'overburden',
    title: 'Overburden',
    moves: 15,
    goals: [
      [0, 32],
      [GLASS, 16],
    ],
    tint: '#ffb452',
    start: [
      [23, NOVA],
      [24, ROW],
    ],
    glass: [8, 9, 10, 11, 12, 15, 19, 22, 26, 29, 33, 36, 37, 38, 39, 40],
    seed: 19654,
  },
]
function draw(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((s.seed * 5) / 4294967296)
}
function populate(s) {
  const grid = []
  for (let i = 0; i < COUNT; i++) {
    let k
    do k = draw(s)
    while (
      (col(i) >= 2 && grid[i - 1] === k && grid[i - 2] === k) ||
      (row(i) >= 2 && grid[i - N] === k && grid[i - N * 2] === k)
    )
    grid.push(k)
  }
  return grid
}
function deal(s) {
  do s.grid = populate(s)
  while (!hint(s.grid))
}

export function createLevel(index, seed = levels[index].seed ?? 39 + index * 3923) {
  const level = levels[index]
  const s = {
    index,
    seed,
    moves: level.moves,
    goals: level.goals.map((g) => g[1]),
    score: 0,
    bestChain: 0,
    glass: level.glass?.slice() || [],
  }
  if (level.phase === 'flood') {
    s.phase = level.phase
    s.timeMs = floodMs
    s.elapsedMs = 0
  }
  deal(s)
  for (const [i, p] of level.start || []) s.grid[i] += 5 * p
  return s
}

// Merge intersecting lines, keeping parallel adjacent runs independent.
export function matches(grid) {
  const groups = []
  for (const step of [1, N]) {
    for (let n = 0; n < N; n++) {
      const base = step === 1 ? n * N : n
      for (let j = 0; j < N;) {
        const cells = [base + j * step],
          k = kind(grid[cells[0]])
        while (++j < N && kind(grid[base + j * step]) === k) cells.push(base + j * step)
        if (cells.length < 3) continue
        const group = { cells, axis: step === 1 ? ROW : COLUMN, at: -1, large: cells.length >= 5 }
        for (let i = groups.length - 1; i >= 0; i--) {
          const old = groups[i],
            crossing = old.cells.find((x) => group.cells.includes(x))
          if (crossing === undefined) continue
          group.at = crossing
          group.large ||= old.large
          group.cells = [...new Set([...group.cells, ...old.cells])]
          groups.splice(i, 1)
        }
        groups.push(group)
      }
    }
  }
  return groups
}
function swapped(grid, a, b) {
  const copy = grid.slice()
  copy[a] = grid[b]
  copy[b] = grid[a]
  return copy
}
export function choices(grid) {
  const moves = []
  for (let a = 0; a < COUNT; a++)
    for (const b of [a + 1, a + N]) {
      if (!adjacent(a, b)) continue
      const special = power(grid[a]) + power(grid[b])
      if (!special && grid[a] === grid[b]) continue
      const groups = matches(swapped(grid, a, b))
      if (special || groups.length) moves.push({ a, b, groups, special })
    }
  return moves
}
export function hint(grid, targets = []) {
  let best,
    high = -1
  for (const { a, b, groups, special } of choices(grid)) {
    const tiles = swapped(grid, a, b)
    const value =
      special * 5 +
      groups.reduce(
        (n, g) => n + g.cells.length ** 2 + (targets.includes(kind(tiles[g.cells[0]])) ? 6 : 0),
        0,
      )
    if (value > high) {
      high = value
      best = groups.some((g) => g.cells.includes(a)) || power(grid[b]) ? [b, a] : [a, b]
    }
  }
  return best
}
function gravity(s, clear, create) {
  const falls = Array(COUNT).fill(0),
    grid = s.grid.slice()
  for (let x = 0; x < N; x++) {
    let dest = COUNT - N + x
    for (let i = dest; i >= 0; i -= N) {
      if (clear.has(i) && !create.has(i)) continue
      grid[dest] = create.get(i) ?? s.grid[i]
      falls[dest] = (dest - i) / N
      dest -= N
    }
    const count = row(dest) + 1
    for (; dest >= 0; dest -= N) {
      grid[dest] = draw(s)
      falls[dest] = count
    }
  }
  s.grid = grid
  return falls
}
function wave(s, groups, depth, swaps) {
  const { grid, glass } = s
  const hit = new Map(),
    create = new Map(),
    blasts = [],
    triggered = new Set()
  const add = (i, t = 0) => hit.set(i, Math.min(t, hit.get(i) ?? Infinity))
  for (const g of groups) {
    g.cells.forEach((i) => add(i))
    if (g.cells.length < 4) continue
    const p = g.large ? ARC : g.at >= 0 ? NOVA : g.axis
    const pos = [...swaps.flat().reverse(), g.at, ...g.cells.slice(1), g.cells[0]].find(
      (i) => g.cells.includes(i) && !power(grid[i]),
    )
    if (pos !== undefined) create.set(pos, kind(grid[pos]) + 5 * p)
  }
  function blast(at, p, t, target = kind(grid[at]), limit = COUNT) {
    const cells = []
    for (let i = 0; i < COUNT; i++) {
      const dx = Math.abs(col(i) - col(at)),
        dy = Math.abs(row(i) - row(at))
      const d = Math.hypot(dx, dy)
      if (
        i === at ||
        (p === ROW && dy === 0) ||
        (p === COLUMN && dx === 0) ||
        (p === NOVA && d <= 2.25) ||
        (p === ARC && kind(grid[i]) === target && cells.length < limit && (limit === COUNT || !hit.has(i)))
      ) {
        add(i, t + Math.round(d * 22))
        if (i !== at) cells.push(i)
      }
    }
    const event = { at, p, t, cells }
    blasts.push(event)
    return event
  }
  for (const swap of swaps) {
    if (!swap.some((i) => power(grid[i]))) continue
    const [a, b] = swap
    add(a)
    add(b)
    if (power(grid[a]) && power(grid[b])) {
      blast(b, ROW, 0)
      blast(b, COLUMN, 0)
      blast(b, NOVA, 50).quake = true
    }
  }
  // On the third cascade an extra arc jumps to distant, matching stones.
  if (depth === 3 && groups.length) {
    const at = groups[0].cells[0]
    blast(at, ARC, 40, kind(grid[at]), 3)
  }
  while (true) {
    let at,
      earliest = Infinity
    for (const [i, t] of hit)
      if (power(grid[i]) && !triggered.has(i) && t < earliest) {
        at = i
        earliest = t
      }
    if (at === undefined) break
    triggered.add(at)
    const swap = swaps.find((pair) => pair.includes(at))
    const target = kind(grid[swap ? swap.find((i) => i !== at) : at])
    blast(at, power(grid[at]), earliest, target)
  }
  const broken = glass.filter((i) => hit.has(i))
  s.glass = glass.filter((i) => !hit.has(i))
  const tiles = [...hit.keys()]
  s.goals = s.goals.map((left, i) => {
    const goal = levels[s.index].goals[i][0]
    const n = goal === GLASS ? broken.length : tiles.filter((j) => kind(grid[j]) === goal).length
    return Math.max(0, left - n)
  })
  s.bestChain = Math.max(depth, s.bestChain)
  const gained = depth * (tiles.length * 50 + blasts.length * 150 + create.size * 100 + broken.length * 50)
  s.score += gained
  if (s.phase === 'flood') s.timeMs = recede(s.timeMs, gained)
  const falls = gravity(s, hit, create)
  return {
    depth,
    grid,
    glass,
    hit,
    blasts,
    create,
    falls,
    after: s.grid,
    checkpoint: { ...s },
    goals: s.goals,
    score: s.score,
    gained,
    delay: Math.max(...hit.values()),
    distance: Math.max(...falls),
  }
}
export const won = (s) => s.phase !== 'flood' && s.goals.every((n) => n === 0)
export const ended = (s) => won(s) || (s.phase === 'flood' ? s.timeMs <= 0 : !s.moves)
const remaining = (s) => (s.phase === 'flood' ? s.moves : s.moves - 1)
export const canExtend = (w) => !ended(w.checkpoint)

function refillIfStuck(s) {
  if (ended(s) || hint(s.grid)) return false
  deal(s)
  return true
}

export function restoreLevel(saved) {
  if (!saved || saved.phase !== levels[saved.index].phase) return createLevel(0)
  const s = { ...saved }
  if (s.phase === 'flood' && s.goals.length) {
    delete s.drains
    s.goals = []
    s.timeMs = Math.min(floodMs, s.timeMs * (floodMs / 20000))
  }
  if (s.phase === 'flood') s.elapsedMs ??= floodMs - s.timeMs
  refillIfStuck(s)
  return s
}

export function play(state, a, b) {
  if (!adjacent(a, b) || ended(state)) return null
  const s = { ...state, grid: swapped(state.grid, a, b), moves: remaining(state) }
  return resolve(s, [], [[a, b]])
}

// Check the exchanged stones themselves. Another match may already be forming
// across the board. An unsettled slot cannot complete a visible line.
function settled(w, i, landed) {
  return (!w.hit.has(i) && !w.falls[i]) || !!landed?.has(i)
}

export function available(w, i, landed) {
  return settled(w, i, landed) && !w.links?.some((pair) => pair.includes(i))
}

export function extendChain(turn, index, a, b, landed) {
  const w = turn.waves[index]
  if (!w || !adjacent(a, b) || !canExtend(w)) return null
  if (!available(w, a, landed) || !available(w, b, landed)) return null
  const after = swapped(w.after, a, b)
  const visible = after.map((tile, i) => (settled(w, i, landed) ? tile : NaN))
  const groups = matches(visible)
  const links = [...(w.links ?? []), [a, b]]
  // Preserve every earlier paid match if several gestures arrive in one wave.
  for (const [x, y] of links) {
    if (power(visible[x]) || power(visible[y])) continue
    if (visible[x] === visible[y] || !groups.some(({ cells }) => cells.includes(x) || cells.includes(y)))
      return null
  }
  // Rebuild only the unresolved part of the chain, including its random draws.
  const checkpoint = { ...w.checkpoint, grid: after, moves: remaining(w.checkpoint) }
  const grid = landed ? w.grid : swapped(w.grid, a, b)
  const current = { ...w, grid, after, links, checkpoint }
  return resolve({ ...checkpoint }, [...turn.waves.slice(0, index), current], links)
}

function resolve(s, waves, swaps) {
  let groups = matches(s.grid)
  if (!groups.length && !swaps.some(([a, b]) => power(s.grid[a]) || power(s.grid[b]))) return null
  do {
    waves.push(wave(s, groups, waves.length + 1, swaps))
    swaps = []
    groups = matches(s.grid)
  } while (groups.length)
  const reshuffle = refillIfStuck(s)
  return { s, waves, reshuffle }
}
