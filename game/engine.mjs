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

export const levels = [
  { id: 'cold-open', title: 'Cold Open', moves: 18, goals: [[0, 18]], tint: '#ff3038' },
  {
    id: 'last-train',
    title: 'Last Train',
    moves: 19,
    goals: [
      [1, 21],
      [2, 13],
    ],
    tint: '#00ecd4',
    start: [[38, COLUMN]],
  },
  {
    id: 'violet-room',
    title: 'Violet Room',
    moves: 16,
    goals: [
      [3, 22],
      [GLASS, 7],
    ],
    tint: '#ec36ed',
    start: [[24, ROW]],
    glass: [21, 22, 23, 24, 25, 26, 27],
  },
  {
    id: 'overdrive',
    title: 'Overdrive',
    moves: 15,
    goals: [
      [2, 29],
      [0, 19],
    ],
    tint: '#ff8f19',
    start: [
      [24, NOVA],
      [8, COLUMN],
      [40, ROW],
    ],
  },
  {
    id: 'black-rain',
    title: 'Black Rain',
    moves: 17,
    goals: [
      [4, 22],
      [GLASS, 13],
    ],
    tint: '#9cdcff',
    start: [[24, ARC]],
    glass: [0, 6, 8, 12, 16, 18, 24, 30, 32, 36, 40, 42, 48],
  },
  {
    id: 'daybreak',
    title: 'Daybreak',
    moves: 15,
    goals: [
      [0, 32],
      [GLASS, 16],
    ],
    tint: '#ff5540',
    start: [
      [23, NOVA],
      [24, ROW],
    ],
    glass: [8, 9, 10, 11, 12, 15, 19, 22, 26, 29, 33, 36, 37, 38, 39, 40],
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
export function createLevel(index, seed = 39 + index * 3923) {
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
  do s.grid = populate(s)
  while (!hint(s.grid))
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
function wave(s, groups, depth, swap) {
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
    const pos = [...(swap || []).slice().reverse(), g.at, ...g.cells.slice(1), g.cells[0]].find(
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
    blasts.push({ at, p, t, cells })
  }
  if (swap && swap.some((i) => power(grid[i]))) {
    const [a, b] = swap
    add(a)
    add(b)
    if (power(grid[a]) && power(grid[b])) {
      blast(b, ROW, 0)
      blast(b, COLUMN, 0)
      blast(b, NOVA, 50)
    }
  }
  // On the third cascade an extra arc jumps to distant, matching signs.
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
    const other = swap?.find((i) => i !== at)
    const target = swap?.includes(at) ? kind(grid[other]) : kind(grid[at])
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
  s.score += depth * (tiles.length * 50 + blasts.length * 150 + create.size * 100 + broken.length * 50)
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
    goals: s.goals,
    score: s.score,
    delay: Math.max(...hit.values()),
    distance: Math.max(...falls),
  }
}
export const won = (s) => s.goals.every((n) => n === 0)
export function play(state, a, b) {
  if (!adjacent(a, b) || won(state) || !state.moves) return null
  const s = { ...state, grid: swapped(state.grid, a, b), moves: state.moves - 1 }
  let groups = matches(s.grid)
  if (!groups.length && !power(s.grid[a]) && !power(s.grid[b])) return null
  const waves = []
  do {
    waves.push(wave(s, groups, waves.length + 1, waves.length ? null : [a, b]))
    groups = matches(s.grid)
  } while (groups.length)
  let reshuffle = false
  if (!won(s) && s.moves && !hint(s.grid)) {
    reshuffle = true
    do s.grid = populate(s)
    while (!hint(s.grid))
  }
  return { s, waves, reshuffle }
}
