// The rules without the bodies: who is in line, what a move would do, what bursts together, who falls where.
// No time, no chance, no pictures. A grid is a flat list of N × N kinds: 0 and up combine, WALL cannot be moved, NONE is anybody else.
import { N, COUNT, col, row } from '../engine.mjs'

export { N, COUNT }
export const WALL = -2, NONE = -1
// Where somebody is: gone for this purpose, on the way to the cell, at home in it. From MELTING on: in group n - MELTING.
export const AWAY = 0, COMING = 1, HOME = 2, MELTING = 3
const EMPTY = []

// Three or more equals side by side: [{ cells }]. Lines that cross are one group.
export function lines(kinds) {
  let groups = null
  for (let dir = 0; dir < 2; dir++) {
    const step = dir ? N : 1
    for (let n = 0; n < N; n++) {
      const base = dir ? n : n * N
      for (let j = 0; j < N; ) {
        const start = j, k = kinds[base + j * step]
        if (!(k >= 0)) {
          j++
          continue
        }
        while (++j < N && kinds[base + j * step] === k) {}
        if (j - start < 3) continue
        const cells = []
        for (let c = start; c < j; c++) cells.push(base + c * step)
        const group = { cells }
        if (!groups) groups = [group]
        else {
          for (let i = groups.length - 1; i >= 0; i--) {
            const old = groups[i]
            if (!old.cells.some((c) => cells.includes(c))) continue
            for (const c of old.cells) if (!group.cells.includes(c)) group.cells.push(c)
            groups.splice(i, 1)
          }
          groups.push(group)
        }
      }
    }
  }
  return groups || EMPTY
}

// Whether whoever lives in i is in a line.
export function inLine(kinds, i) {
  const k = kinds[i]
  if (!(k >= 0)) return false
  const c = col(i), r = row(i)
  let n = 1
  for (let x = c - 1; x >= 0 && kinds[i - (c - x)] === k; x--) n++
  for (let x = c + 1; x < N && kinds[i + (x - c)] === k; x++) n++
  if (n >= 3) return true
  n = 1
  for (let y = r - 1; y >= 0 && kinds[i - (r - y) * N] === k; y--) n++
  for (let y = r + 1; y < N && kinds[i + (y - r) * N] === k; y++) n++
  return n >= 3
}

export function swapped(kinds, a, b) {
  const next = Array.from(kinds)
  next[a] = kinds[b]
  next[b] = kinds[a]
  return next
}

// Every move that puts one of the two in line. some: stop at the first.
function moves(kinds, some) {
  const list = [], next = Array.from(kinds)
  for (let a = 0; a < COUNT; a++)
    for (const b of [col(a) < N - 1 ? a + 1 : -1, a + N < COUNT ? a + N : -1]) {
      const ka = kinds[a], kb = kinds[b]
      if (b < 0 || ka === kb || ka === WALL || kb === WALL) continue
      next[a] = kb
      next[b] = ka
      if (inLine(next, a) || inLine(next, b)) {
        if (some) return true
        list.push({ a, b, groups: lines(next).filter(({ cells }) => cells.includes(a) || cells.includes(b)) })
      }
      next[a] = ka
      next[b] = kb
    }
  return some ? false : list
}
export const options = (kinds) => moves(kinds, false)
export const hasOption = (kinds) => moves(kinds, true)

// What goes together. where: AWAY … MELTING + n, for every cell.
// fuse: those who are in line now, each { cells, into }: the newcomers, and the groups they get into; none for a new one.
// hold: the groups somebody is still on his way to.
export function gather(kinds, where) {
  const now = Array.from(kinds, (k, i) => (where[i] >= HOME ? k : NONE)), found = lines(now), fuse = [], hold = new Set()
  const groupsOf = (cells) => [...new Set(cells.filter((c) => where[c] >= MELTING).map((c) => where[c] - MELTING))]
  for (const { cells } of found) {
    const fresh = cells.filter((c) => where[c] === HOME)
    if (fresh.length) fuse.push({ cells: fresh, into: groupsOf(cells) })
  }
  if (where.some((w) => w >= MELTING) && where.includes(COMING))
    for (const { cells } of lines(Array.from(kinds, (k, i) => (where[i] === AWAY ? NONE : k)))) if (cells.some((c) => where[c] === COMING)) for (const g of groupsOf(cells)) hold.add(g)
  return { fuse, hold }
}

// Everybody drops to the lowest free cell. Nobody passes whoever stays put.
// falls: { from, to }, column by column, lowest first. rooms: the cells left at the top of each column, lowest first.
export function fall(cells, stays) {
  const falls = [], rooms = []
  for (let x = 0; x < N; x++) {
    let to = COUNT - N + x
    for (let i = to; i >= 0; i -= N) {
      if (!cells[i]) continue
      if (stays(cells[i])) {
        to = i - N
        continue
      }
      if (to !== i) falls.push({ from: i, to })
      to -= N
    }
    for (; to >= 0; to -= N) rooms.push(to)
  }
  return { falls, rooms }
}

// A new house: nobody in line and, if that is to be had, somebody to move. tall: walls at the foot of each column. draw: anybody, of three kinds at least.
export function deal(draw, tall = Array(N).fill(0), tries = 200) {
  const g = Array(COUNT)
  do {
    for (let i = 0; i < COUNT; i++) {
      const c = col(i), r = row(i)
      if (r >= N - tall[c]) g[i] = WALL
      else
        do g[i] = draw()
        while ((c > 1 && g[i - 1] === g[i] && g[i - 2] === g[i]) || (r > 1 && g[i - N] === g[i] && g[i - 2 * N] === g[i]))
    }
  } while (!hasOption(g) && --tries > 0)
  return g
}
