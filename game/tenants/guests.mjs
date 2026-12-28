// The guests: who they are and what shape they are in. Their kinds follow the families; the Landlord's bust, the rubbish and the parcels come last.
import { rests, ring } from './soft.mjs'
import { FIRST } from './families.mjs'
const { abs, cos, sin, exp } = Math
const box = (a, w, h, n) => (abs(cos(a) / w) ** n + abs(sin(a) / h) ** n) ** (-1 / n)

export const guests = [
  { id: 'baloney', name: 'Baloney', ink: '#ff8c2e', deep: '#c9501a', shape: () => 1, idle: ['whee', 'grin', 'bleh', 'giggle', 'starry'] },
  { id: 'donna', name: 'Donna Forte', ink: '#d92c8f', deep: '#8a1560', shape: (a) => 1 + 0.06 * sin(a), idle: ['snoot', 'smug', 'hum', 'smitten', 'side'] },
  { id: 'babushka', name: 'Babushka', ink: '#c4283c', deep: '#7a1630', shape: (a) => 1 + 0.12 * sin(a) - 0.12 * (exp(-(((a + 0.35) / 0.3) ** 2)) + exp(-(((a - Math.PI * 2 + 0.35) / 0.3) ** 2)) + exp(-(((a - Math.PI - 0.35) / 0.3) ** 2))), idle: ['smile', 'cuddle', 'kiss', 'side', 'hum'] },
  { id: 'achoo', name: 'Mr. Achoo', ink: '#b9dc4a', deep: '#6f9a2a', shape: (a) => box(a, 1.02, 0.98, 6), idle: ['drowsy', 'sad', 'sniff', 'sniff', 'worry'] },
  { id: 'octavia', name: 'Octavia', ink: '#b065ff', deep: '#6a2fc0', shape: (a) => 1 + 0.06 * cos(8 * a) * Math.max(0, sin(a)) + 0.03 * cos(2 * a), idle: ['grin', 'smug', 'wink', 'giggle', 'side'] },
  { id: 'bruno', name: 'Little Bruno', ink: '#7d83ad', deep: '#3d3f5c', shape: (a) => box(a, 1.04, 0.96, 4) * (1 + 0.07 * sin(a)), idle: ['frown', 'fume', 'brace', 'calm', 'hum'] },
  { id: 'watt', name: 'Miss Watt', ink: '#ffe98a', deep: '#b8651a', shape: (a) => 1.05 - 0.2 * Math.max(0, sin(a)) ** 2 + 0.02 * cos(2 * a), idle: ['starry', 'shock', 'whee', 'puzzle', 'dizzy'] },
  { id: 'gulp', name: 'Aunt Gulp', ink: '#ff5d6c', deep: '#b3203f', shape: () => 1, idle: ['lick', 'lick', 'smile', 'bliss', 'drowsy'] },
  { id: 'leon', name: 'Leon', ink: '#6fdc3a', deep: '#2f8a24', shape: (a) => box(a, 1.06, 0.95, 2.4), idle: ['side', 'lick', 'suspect', 'bored', 'smug'] },
  { id: 'pym', name: 'The late Mr. Pym', ink: '#c4d8ff', deep: '#5f77c4', shape: (a) => 1 - 0.08 * sin(a), idle: ['snoot', 'bored', 'side', 'sigh', 'smug'] },
  { id: 'disco', name: 'Disco Dolores', ink: '#9ea8c4', deep: '#d02a86', shape: () => 1, idle: ['smug', 'hum', 'grin', 'wink', 'whistle'] },
  { id: 'lou', name: 'Lou', ink: '#1fb6c4', deep: '#0f7284', shape: (a) => box(a, 1.04, 0.96, 2.6) * (1 + 0.05 * sin(a)), idle: ['hum', 'whistle', 'smile', 'giggle', 'calm'] },
  { id: 'gramps', name: 'Gramps', ink: '#a0602f', deep: '#7a3d12', shape: (a) => box(a, 0.87, 1.06, 4.4), idle: ['drowsy', 'asleep', 'calm', 'smile', 'yawn'] },
]
guests.forEach((g, i) => (rests[FIRST + i] = ring(g.shape)))
export const BUST = FIRST + guests.length, marble = { ink: '#d9d6e4', deep: '#8d87a6' }
rests[BUST] = ring((a) => box(a, 1.02, 0.98, 7))
export const BAG = BUST + 1, plastic = { ink: '#4b3a5c', deep: '#2b1b45' }
rests[BAG] = ring((a) => box(a, 1.04, 0.96, 3) * (1 + 0.05 * sin(a)))
export const GIFT = BAG + 1, card = { ink: '#d79a55', deep: '#9a5f2c' }
rests[GIFT] = ring((a) => box(a, 1, 1, 7))
export const isGuest = (b) => b.kind >= FIRST && b.kind < BUST
export const isBust = (b) => b.kind === BUST
export const isBag = (b) => b.kind === BAG
export const isGift = (b) => b.kind === GIFT
// Nobody can move or match it.
export const isWall = (b) => b.kind >= BUST
export const isTenant = (b) => b.kind < FIRST
