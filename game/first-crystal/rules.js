// The board: 7 x 7 crystals of five kinds. Matches break, crystals above fall, new ones follow. No drawing, no clocks.
const N = 7, CELLS = 49, KINDS = 5
// How often a new crystal matches one it lands beside. This sets how long chains run.
const CLING = 0.4
const colOf = i => i % N, rowOf = i => (i / N) | 0
const beside = Array.from({ length: CELLS }, (_, i) => [colOf(i) ? i - 1 : -1, colOf(i) < N - 1 ? i + 1 : -1, i - N, i + N < CELLS ? i + N : -1].filter(j => j >= 0))
const roll = r => (r() * KINDS) | 0
const makeRandom = s => { const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; r.seed = () => s; return r }
// A kind of -1 can't match right now.
function findMatches(kind) {
  const found = new Set()
  for (let i = 0; i < CELLS; i++) {
    if (kind[i] < 0) continue
    for (const [d, ok] of [[1, colOf(i) < N - 2], [N, rowOf(i) < N - 2]]) if (ok && kind[i] === kind[i + d] && kind[i] === kind[i + 2 * d]) found.add(i).add(i + d).add(i + 2 * d)
  }
  return found
}
function trade(kind, x, y) { [kind[x], kind[y]] = [kind[y], kind[x]] }
function findMoves(kind) {
  const moves = []
  for (let i = 0; i < CELLS; i++)
    for (const j of beside[i]) {
      if (j < i || kind[i] < 0 || kind[j] < 0 || kind[i] === kind[j]) continue
      trade(kind, i, j)
      if (findMatches(kind).size) moves.push([i, j])
      trade(kind, i, j)
    }
  return moves
}
function newBoard(random) {
  for (;;) {
    const kind = []
    for (let i = 0; i < CELLS; i++) { let k; do k = roll(random); while ((colOf(i) > 1 && kind[i - 1] === k && kind[i - 2] === k) || (rowOf(i) > 1 && kind[i - N] === k && kind[i - 2 * N] === k)); kind.push(k) }
    if (findMoves(kind).length) return kind
  }
}
// The matched cells, sorted into groups that hang together, with the lines each is made of
function groupsOf(kind, found) {
  const groups = [], runs = []
  for (const across of [true, false]) for (let i = 0; i < CELLS; i++) {
    const d = across ? 1 : N, at = across ? colOf(i) : rowOf(i); if (!found.has(i) || (at && kind[i - d] === kind[i])) continue
    let n = 1; while (at + n < N && kind[i + n * d] === kind[i]) n++
    if (n > 2) runs.push({ across, length: n, cells: Array.from({ length: n }, (_, k) => i + k * d) })
  }
  for (const run of runs) { const touching = groups.filter(g => run.cells.some(i => g.cells.has(i))), g = { cells: new Set(run.cells), runs: [run] }; for (const t of touching) { t.cells.forEach(i => g.cells.add(i)); g.runs.push(...t.runs); groups.splice(groups.indexOf(t), 1) } groups.push(g) }
  return groups.sort((a, b) => b.cells.size - a.cells.size)
}
// Removes `gone` and lets everything above fall. Returns where each crystal came from (-1 is new) and how many cells it falls.
// Without `random`, newcomers stay unknown: that is what a player can foresee.
function collapse(kind, gone, random, cling = CLING) {
  const from = Array(CELLS), drop = Array(CELLS).fill(0), next = Array(CELLS)
  for (let c = 0; c < N; c++) {
    let to = N - 1
    for (let r = N - 1; r >= 0; r--) { const i = r * N + c; if (gone.has(i)) continue; const j = to-- * N + c; from[j] = i; drop[j] = (j - i) / N; next[j] = kind[i] }
    for (let r = to; r >= 0; r--) { from[r * N + c] = -1; drop[r * N + c] = to + 1; next[r * N + c] = -1 }
  }
  if (random) for (let i = CELLS - 1; i >= 0; i--) if (from[i] < 0) { const near = beside[i].map(j => next[j]).filter(k => k >= 0); next[i] = near.length && random() < cling ? near[(random() * near.length) | 0] : roll(random) }
  next.forEach((k, i) => { kind[i] = k })
  return { from, drop }
}
// How many waves a swap sets off that a player could see coming.
function foresee(kind, x, y) {
  const k = [...kind]; trade(k, x, y)
  let n = 0
  for (let gone; n < 40 && (gone = findMatches(k)).size; n++) collapse(k, gone, null)
  return n
}
if (typeof module !== 'undefined') module.exports = { CELLS, makeRandom, findMatches, findMoves, newBoard, collapse, foresee, trade, beside, groupsOf }
