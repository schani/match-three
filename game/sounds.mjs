import { recordings } from './audio.mjs'
import { basin } from './basin.mjs'
import { surfaces } from './drag.mjs'
import { readDrag } from './save.mjs'
import { createLevel, play, ROW, COLUMN, NOVA, ARC } from './engine.mjs'
import { G, S, W, swapDuration, swapMs } from './physics.mjs'

const plain = { depth: 1, delay: 0, create: new Map(), blasts: [] }
function match(label, wave, special = false) {
  return {
    label,
    id: 'hit',
    stone: true,
    args: (wet, solo) => ({ wave, immersionAt: () => wet, solo: special && solo }),
  }
}

export const stones = ['Row split', 'Column split', 'Molten core', 'Resonance'].map((name, i) => {
  const power = [ROW, COLUMN, NOVA, ARC][i]
  const level = createLevel(0)
  level.grid[23] += 5 * power
  const form = { ...plain, create: new Map([[24, 5 * power]]) }
  return {
    name,
    form: match('Form ' + name.toLowerCase(), form, true),
    fire: match('Trigger ' + name.toLowerCase(), play(level, 23, 24).waves[0], true),
  }
})
export const combos = [
  match('Cascade arc', play(createLevel(0), 31, 30).waves[2], true),
  match('Two-stone quake', play(createLevel(4), 23, 24).waves[0], true),
]

// Feed the same pool entry and spray synthesis as the live board.
function splash(label, count, rows, radius = S / 2) {
  return {
    label,
    id: 'splash',
    args() {
      const hits = []
      const pool = basin((hit) => hits.push(hit))
      for (let i = 0; i < count; i++) {
        const x = count === 1 ? W / 2 : W * (0.08 + 0.84 * Math.random())
        const speed = Math.sqrt(2 * G * S * rows) * (0.87 + 0.08 * Math.random())
        pool.enter(x, Math.random() * 80, radius, speed, (0.2 * i) / count)
      }
      return hits
    },
  }
}

function push(label, base, surface) {
  return {
    label,
    id: 'swap',
    stone: true,
    args: (wet) => ({ duration: swapDuration(base, wet), surface: surface ?? readDrag(), to: 1 / 3 }),
  }
}
export const drags = Object.keys(surfaces).map((name) => push(name, swapMs, name))

export const groups = [
  ['Ambience', [
    { label: 'Running water', stream: true, loop: true },
    { label: 'Canyon wind', recording: 'wind', loop: true },
    { label: 'Dirge score', recording: 'dirge', loop: true },
  ]],
  ['Stone movement', [
    { label: 'Select', id: 'select' },
    push('Push', swapMs),
    push('Chain swap', 148),
    { label: 'Invalid move', id: 'miss' },
    { label: 'Tension', id: 'stress' },
    { label: 'Light landing', id: 'drop', value: 0.68 },
    { label: 'Heavy landing', id: 'drop', value: 1.8 },
    { label: 'Loose rubble', id: 'grit' },
  ].map((pad) => ({ ...pad, stone: true }))],
  ['Matches & chains', Array.from({ length: 7 }, (_, i) =>
    match(i === 0 ? 'Match' : 'Chain ×' + (i + 1) + (i === 6 ? '+' : ''), { ...plain, depth: i + 1 }),
  )],
  ['Water impacts', [
    {
      label: 'Spray',
      id: 'splash',
      args: () => Array.from({ length: 80 }, () => ({
        x: W * Math.random(), radius: 1 + Math.random() * 1.3,
        speed: 200 + Math.random() * 420, lag: Math.random() * 0.24, drop: true,
      })),
    },
    splash('Stone shard', 1, 2, 20),
    splash('Short fall', 1, 1),
    splash('Long fall', 1, 5),
    splash('5 stones', 5, 3),
    splash('30 stones', 30, 3),
  ]],
  ['Flood & outcomes', [
    { label: 'Rising water', id: 'pressure', value: 0.84 },
    { label: 'Final warning', id: 'pressure', value: 0.07 },
    { label: 'Breach', id: 'breach' },
    { label: 'Board refill', id: 'refill', stone: true },
    { label: 'Level clear', id: 'win' },
    { label: 'Defeat', id: 'loss' },
  ]],
  ['Source recordings', recordings.map((name) => ({
    label: name[0].toUpperCase() + name.slice(1), recording: name,
  }))],
]
