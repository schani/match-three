// The six families and whatever follows from their color. A kind is an index into this list; guests come after.
import { rests, ring } from './soft.mjs'
const { PI, exp } = Math
const bump = (a, at, width) => exp(-((Math.atan2(Math.sin(a - at), Math.cos(a - at)) / width) ** 2))

// glow: the ink as light. shape: only where Squish has no silhouette for the kind.
export const families = [
  { name: 'Otto', ink: '#ff3d1f', deep: '#bd1f3a', glow: '#ff6a4a', blush: '#ffb199' },
  { name: 'The Dots', ink: '#ffc21a', deep: '#e0801a', glow: '#ffd04a' },
  { name: 'Boris', ink: '#2f4ff0', deep: '#2030a4', glow: '#6a8cff' },
  { name: 'Gus', ink: '#12a37c', deep: '#0c6a60', glow: '#3fe0a0' },
  { name: 'Blanche', ink: '#fff8ee', deep: '#f0b9a4', glow: '#fff0d8' },
  { name: 'Fifi', ink: '#ff6fcf', deep: '#c42f9a', glow: '#ff7ac8', blush: '#ff3d8a', shape: (a) => 1 - 0.38 * bump(a, -PI / 2, 0.4) + 0.2 * bump(a, PI / 2, 0.45) },
]
export const kinds = families.map((_, i) => i), FIRST = families.length
for (const k of kinds) if (families[k].shape) rests[k] = ring(families[k].shape)
