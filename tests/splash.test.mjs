import { test } from 'node:test'
import assert from 'node:assert/strict'
import { basin } from '../game/basin.mjs'
import { DT, S, W, Y, collapse } from '../game/physics.mjs'
import { runningWater, splashRenderer, splashRate } from '../game/splash.mjs'

function falls(rows, count = 1) {
  const hits = []
  const pool = basin((hit) => hits.push(hit))
  pool.setLevel(Y(45) - S / 2)
  const distances = Array(49).fill(0)
  distances.fill(rows + 1, 45 - (count >> 1), 46 + (count >> 1))
  const sim = collapse(distances, pool)
  for (let i = 1; i < 150; i++) {
    sim.advance(1000 * DT * i, () => {})
    pool.step(DT)
  }
  assert.equal(hits.length, count)
  return hits
}

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function sound(contacts, seed = 17) {
  return splashRenderer(randomSource(seed))(contacts, 0).out
}
const energy = (pcm) => pcm.reduce((sum, v) => sum + v * v, 0)

test('a higher fall changes impact speed, sound energy and decay', () => {
  const low = falls(1),
    high = falls(5)
  assert.ok(high[0].speed > 2 * low[0].speed)
  const [short] = sound(low),
    [long] = sound(high)
  assert.ok(energy(long) > 2 * energy(short))
  const tail = 0.31 * splashRate
  assert.ok(energy(long.subarray(tail)) / energy(long) > energy(short.subarray(tail)) / energy(short))
})

test('simultaneous stones add independent impacts and preserve subframe timing and direction', () => {
  const hits = falls(4, 3)
  const [single] = sound([hits[0]])
  const [crowd] = sound(hits)
  assert.ok(energy(crowd) > 2 * energy(single))
  const first = { ...hits[0], x: W / 6, lag: 0.02 }
  const second = { ...first, x: (W * 5) / 6, lag: 0 }
  const [left, right] = sound([first, second])
  const [solo] = sound([first])
  const next = splashRate * first.lag
  assert.deepEqual(left.subarray(0, next), solo.subarray(0, next))
  assert.ok(energy(left.subarray(0, next)) > 2 * energy(right.subarray(0, next)))
  assert.ok(energy(right.subarray(next, next * 2)) > energy(left.subarray(next, next * 2)))
})

test('identical drops vary, and the returning spray is lighter than the entry', () => {
  const impacts = falls(3)
  const render = splashRenderer(randomSource(19))
  const [a] = render(impacts, 0).out,
    [b] = render(impacts, 3).out
  const correlation = a.reduce((sum, v, i) => sum + v * b[i], 0) / Math.sqrt(energy(a) * energy(b))
  assert.ok(Math.abs(correlation) < 0.3)
  const [bead] = sound([{ x: W / 2, speed: 420, radius: 1.4, drop: true, lag: 0 }])
  assert.ok(energy(bead) > 0 && energy(bead) < 0.01 * energy(a))
})

test('thirty entries sound louder and churn longer than five, including across frames', () => {
  for (const radius of [26, S / 2]) {
    const hits = Array.from({ length: 30 }, (_, i) => ({
      x: (W * ((i % 5) + 0.5)) / 5,
      radius,
      speed: 1500,
      lag: 0,
      load: 1,
    }))
    const small = sound(hits.slice(0, 5))
    const large = sound(hits)
    const total = ([l, r]) => energy(l) + energy(r)
    assert.ok(total(large) > 6 * total(small))
    const render = splashRenderer(randomSource(14))
    const tail = ([l, r]) => energy(l.subarray(0.64 * splashRate)) + energy(r.subarray(0.64 * splashRate))
    for (let i = 0; i < 5; i++) render(hits.slice(i * 5, i * 5 + 5), i * 0.05)
    const surge = render(hits.slice(25), 0.25).out
    assert.ok(tail(surge) > 0.02 * total(surge))
    const calm = render(hits.slice(25), 5).out
    assert.ok(tail(calm) < 0.05 * tail(surge))
  }
})

test('subframe impacts build the same wake whether batched or played separately', () => {
  const hit = falls(4)[0]
  const hits = Array.from({ length: 12 }, (_, i) => ({ ...hit, lag: (11 - i) / 240 }))
  const batched = splashRenderer(randomSource(4))
  const separate = splashRenderer(randomSource(4))
  batched(hits.toReversed(), 1)
  for (const h of hits) separate([{ ...h, lag: 0 }], 1 - h.lag)
  assert.deepEqual(batched([hit], 1.05).out, separate([hit], 1.05).out)
})

test('spray alone never builds a surge', () => {
  const render = splashRenderer(randomSource(100))
  const drops = Array.from({ length: 200 }, () => ({ x: 210, radius: 2, speed: 610, drop: true, lag: 0 }))
  const { out, force } = render(drops, 0)
  assert.equal(force, 0)
  assert.ok(out[0].length < splashRate * 0.1)
  const entry = render(falls(1), 0.1).out
  assert.equal(energy(entry[0].subarray(0.7 * splashRate)), 0)
})

test('running water varies continuously across stereo blocks without looping', () => {
  const generate = runningWater(randomSource(7))
  let last
  for (let i = 0; i < 48; i++) {
    const [left, right] = generate()
    for (const channel of [left, right]) {
      const rms = Math.sqrt(energy(channel) / channel.length)
      assert.ok(rms > 0.01 && rms < 0.05)
    }
    assert.notDeepEqual(left, right)
    if (last) {
      const correlation =
        left.reduce((sum, x, j) => sum + x * last[j], 0) / Math.sqrt(energy(left) * energy(last))
      assert.ok(Math.abs(correlation) < 0.2)
      assert.ok(Math.abs(left[0] - last.at(-1)) < 0.1)
    }
    last = left
  }
})
