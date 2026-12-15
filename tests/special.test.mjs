import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ARC, COLUMN, NOVA, ROW, createLevel, play } from '../game/engine.mjs'
import { specialRate, specialSound } from '../game/special.mjs'

const energy = (pcm) => pcm.reduce((sum, x) => sum + x * x, 0)
function render(wave, wet = 0, seed = 39) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  return specialSound(wave, () => wet, random)
}

test('formation cues vary by mineral and ordinary matches add no cue', () => {
  const plain = play(createLevel(0), 2, 9).waves[0]
  assert.equal(render(plain), undefined)
  const variants = [ROW, COLUMN, NOVA, ARC].map((p) => {
    const [left, right] = render({ ...plain, create: new Map([[21, 5 * p]]) })
    assert.ok(energy(left) > 4 * energy(right))
    return left
  })
  for (const [i, a] of variants.entries())
    for (const b of variants.slice(i + 1)) assert.notDeepEqual(a, b)
})

test('charged stones and cascade arcs carry low impact energy', () => {
  const cutoff = 1 - Math.exp((-2 * Math.PI * 150) / specialRate)
  const waves = [play(createLevel(0), 31, 30).waves[2], play(createLevel(4), 23, 24).waves[0]]
  for (const power of [ROW, COLUMN, NOVA, ARC]) {
    const s = createLevel(0)
    s.grid[23] += 5 * power
    waves.push({ delay: 0, hit: [], blasts: [], create: new Map([[24, power * 5]]) }, play(s, 23, 24).waves[0])
  }
  for (const wave of waves) {
    const [sound] = render(wave)
    let low = 0
    const bass = sound.map((x) => (low += cutoff * (x - low)))
    assert.ok(energy(bass) > 0.3 * energy(sound))
  }
})

test('seams follow the split across a row or stay in one column', () => {
  const fire = (p) => {
    const s = createLevel(0)
    s.grid[28] += 5 * p
    return render(play(s, 28, 21).waves[0])
  }
  const [l, r] = fire(ROW)
  const start = Math.round(0.022 * specialRate)
  assert.ok(energy(l.subarray(0, start)) > 8 * energy(r.subarray(0, start)))
  const end = Math.round(0.132 * specialRate)
  assert.ok(energy(r.subarray(end)) > 2 * energy(l.subarray(end)))
  const [a, b] = fire(COLUMN)
  assert.ok(energy(a) > 8 * energy(b))
})

test('the third cascade starts on the delayed arc and loses brightness underwater', () => {
  const wave = play(createLevel(0), 31, 30).waves[2]
  const [a] = render(wave)
  const start = Math.round((wave.blasts[0].t * specialRate) / 1000)
  assert.equal(energy(a.subarray(0, start)), 0)
  assert.ok(energy(a.subarray(start, start + 200)) > 0)
  const treble = (c) => energy(c.map((x, i) => x - (c[i - 1] ?? 0)))
  assert.ok(treble(render(wave, 1)[0]) < treble(a) / 2)
  assert.notDeepEqual(a, render(wave, 0, 98)[0])
})

test('a paired swap adds a rolling aftershock beyond the component blasts', () => {
  const wave = play(createLevel(4), 23, 24).waves[0]
  const [quake] = render(wave)
  assert.ok(quake.every(Number.isFinite))
  const blasts = wave.blasts.map((b) => ({ ...b, quake: false }))
  const [parts] = render({ ...wave, blasts })
  const tail = (pcm) => energy(pcm.subarray(0.45 * specialRate))
  assert.ok(tail(quake) > 2 * tail(parts))
})
