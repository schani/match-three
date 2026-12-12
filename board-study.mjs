// Run with node board-study.mjs. No dependencies.
const size = 8, trials = 10000
const cells = size ** 2
const edges = []
const triples = []
for (let i = 0; i < cells; i++) {
  for (const d of [1, size]) {
    const pos = d === 1 ? i % size : Math.floor(i / size)
    if (pos + 1 < size) edges.push([i, i+d])
    if (pos + 2 < size) triples.push([i, i+d, i+2*d])
  }
}

function clears(board) {
  const hits = new Set()
  for (const [i,j,k] of triples) {
    if (board[i] && board[i] === board[j] && board[i] === board[k]) {
      hits.add(i).add(j).add(k)
    }
  }
  return hits
}

function drop(board, hits) {
  const out = Array(cells).fill(0)
  for (let c = 0; c < size; c++) {
    let dest = cells - size + c
    for (let i = dest; i >= 0; i -= size) {
      if (!hits.has(i)) {
        out[dest] = board[i]
        dest -= size
      }
    }
  }
  return out
}

function study(colors) {
  let seed = 12531 + colors
  function draw() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return 1 + Math.floor(colors * seed / 4294967296)
  }
  const stats = { colors, trials, legal: 0, dead: 0, visible: 0, center: 0, corner: 0 }
  const rate = { guaranteed: 0, cascade: 0, lowest: 0, highest: 0 }
  for (let t = 0; t < trials; t++) {
    const board = []
    for (let i = 0; i < cells; i++) {
      let p
      do {
        p = draw()
      } while ((i % size >= 2 && board[i-1] === p && board[i-2] === p) ||
               (i >= 2*size && board[i-size] === p && board[i-2*size] === p))
      board.push(p)
    }
    const moves = []
    for (const [a,b] of edges) {
      if (board[a] === board[b]) continue
      const swap = board.slice()
      swap[a] = board[b]
      swap[b] = board[a]
      const hits = clears(swap)
      if (!hits.size) continue
      const fallen = drop(swap, hits)
      const guaranteed = clears(fallen).size > 0
      const cascade = clears(fallen.map(x => x || draw())).size > 0
      const depth = [...hits].reduce((sum,i) => sum + Math.floor(i/size), 0) / hits.size
      moves.push({hits, guaranteed, cascade, depth})
    }
    stats.legal += moves.length
    if (!moves.length) {
      stats.dead++
      continue
    }
    if (moves.some(m => m.guaranteed)) stats.visible++
    if (moves.some(m => m.hits.has(27))) stats.center++
    if (moves.some(m => m.hits.has(63))) stats.corner++
    const mean = (list, key) => list.filter(m => m[key]).length / list.length
    const depths = moves.map(m => m.depth)
    const low = Math.max(...depths), high = Math.min(...depths)
    rate.guaranteed += mean(moves, 'guaranteed')
    rate.cascade += mean(moves, 'cascade')
    rate.lowest += mean(moves.filter(m => m.depth === low), 'cascade')
    rate.highest += mean(moves.filter(m => m.depth === high), 'cascade')
  }
  const playable = trials - stats.dead
  const pct = x => +(100 * x / playable).toFixed(2)
  return { ...stats, movesPerBoard: stats.legal / trials,
    pctPlayableBoardsWith: { visible: pct(stats.visible), center: pct(stats.center), corner: pct(stats.corner) },
    pctMoves: Object.fromEntries(Object.entries(rate).map(([k,v]) => [k, pct(v)])) }
}

for (const colors of [4,5,6,7]) console.log(study(colors))
