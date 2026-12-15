import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createLevel,
  play,
  extendChain,
  restoreLevel,
  ended,
  won,
  ROW,
  floodMs,
  floodRate,
  advanceFlood,
  floodRemaining,
  recede,
} from '../game/engine.mjs'
import { W, DT, collapse, Y, fly, wall, swapDuration } from '../game/physics.mjs'
import { basin, cross, rows } from '../game/basin.mjs'
import { wetting, capacity } from '../game/film.mjs'

function flood(timeMs) {
  return { ...createLevel(0), timeMs }
}

test('the Spillway opens directly on a playable, timed flood', () => {
  const s = createLevel(0)
  assert.equal(s.phase, 'flood')
  assert.equal(s.timeMs, floodMs)
  assert.deepEqual(s.goals, [])
  assert.equal('drains' in s, false)
  assert.equal(won(s), false)
  assert.equal(ended(s), false)
  assert.equal(ended(flood(0)), true)
  for (const phase of [undefined, 'unseal', 'fracture']) {
    assert.deepEqual(restoreLevel({ index: 0, phase, moves: 0 }), s)
  }
})

test('the rise accelerates with active time and the display counts real seconds', () => {
  const s = flood(floodMs)
  let previous = 0
  for (let i = 0; i < 6; i++) {
    const start = s.timeMs
    advanceFlood(s, 10000)
    assert.ok(start - s.timeMs > previous)
    previous = start - s.timeMs
    assert.ok(Math.abs(floodRemaining(s) - (50000 - i * 10000)) < 1e-6)
  }
  assert.ok(ended(s))
})

test('the instantaneous flood rate matches the simulated rise and gains 25% per minute', () => {
  for (const minutes of [0, 1, 4]) {
    const s = { ...flood(floodMs), elapsedMs: minutes * 60000 }
    const rate = floodRate(s.elapsedMs)
    assert.ok(Math.abs(rate / floodRate(0) - (1 + minutes / 4)) < 1e-9)
    advanceFlood(s, 1)
    assert.ok(Math.abs(floodMs - s.timeMs - rate) < 0.00001)
  }
})

test('the rise and countdown stay at double speed past four minutes', () => {
  const cap = 2 * floodRate(0)
  const s = { ...flood(floodMs), elapsedMs: 235000 }
  const split = { ...s }
  const remaining = floodRemaining(s)
  advanceFlood(s, 12000)
  advanceFlood(split, 5000)
  assert.equal(floodRate(split.elapsedMs), cap)
  advanceFlood(split, 7000)
  assert.deepEqual(s, split)
  assert.ok(Math.abs(floodRemaining(s) - (remaining - 12000)) < 1e-8)
  const saved = restoreLevel({ ...s, elapsedMs: 900000, timeMs: recede(s.timeMs, 150) })
  assert.equal(floodRate(saved.elapsedMs), cap)
  assert.equal(floodRemaining(saved), saved.timeMs / cap)
  advanceFlood(saved, floodRemaining(saved))
  assert.ok(ended(saved))
})

test('scoring and reloading preserve the rise rate across frame sizes', () => {
  const s = flood(floodMs)
  advanceFlood(s, 30000)
  const saved = restoreLevel(play(s, 31, 30).s)
  assert.equal(saved.elapsedMs, 30000)
  assert.ok(floodRemaining(saved) > 30000)
  const start = saved.timeMs
  const later = { ...saved }
  advanceFlood(later, 10000)
  for (let i = 0; i < 1000; i++) advanceFlood(saved, 10)
  assert.ok(Math.abs(later.timeMs - saved.timeMs) < 1e-6)
  const fresh = flood(floodMs)
  advanceFlood(fresh, 10000)
  assert.ok(start - later.timeMs > floodMs - fresh.timeMs)
  const legacy = flood(15000)
  delete legacy.elapsedMs
  assert.equal(restoreLevel(legacy).elapsedMs, 45000)
})

test('only scoring waves push the flood back, including live chains and blasts', () => {
  const s = flood(1)
  const first = play(s, 31, 30)
  const linked = extendChain(first, 0, 34, 41)
  assert.ok(linked.s.score > first.s.score)
  s.grid[42] += 5 * ROW
  const blast = play(s, 42, 43)
  assert.equal(s.timeMs, 1)
  for (const { s, waves } of [first, linked, blast]) {
    let time = 1,
      score = 0
    for (const w of waves) {
      time = recede(time, w.score - score)
      assert.equal(w.checkpoint.timeMs, time)
      score = w.score
    }
    assert.equal(s.timeMs, time)
    assert.ok(time > 1)
    assert.equal(s.moves, 0)
    assert.equal(ended(s), false)
    assert.equal(won(s), false)
  }
  assert.equal(won(flood(0)), false)
  assert.equal(play(flood(0), 31, 30), null)
})

test('relief scales with points, caps per wave and cannot bank time above the empty pool', () => {
  assert.equal(recede(8100, 0), 8100)
  assert.equal(recede(8100, 150), 9300)
  assert.equal(recede(8100, 1200), 10500)
  assert.equal(recede(8100, 6800), 11100)
  assert.equal(play(flood(floodMs - 10), 31, 30).s.timeMs, floodMs)
  assert.equal(play(flood(6000), 0, 1), null)
})

test('old saves keep their grid, relative water height and score', () => {
  const old = { ...flood(7500), drains: [2, 1, 0], goals: [2], score: 950 }
  const restored = restoreLevel(old)
  assert.deepEqual(restored, { ...flood(floodMs * 0.375), score: 950 })
  assert.deepEqual(restoreLevel(restored), restored)
})

test('gravity waves travel and decay around the rising mean', () => {
  const pool = basin()
  pool.setLevel(400)
  pool.strike(W / 2, 480)
  pool.step(DT)
  assert.ok(pool.height(W / 2) > 400)
  assert.equal(pool.height(W / 2 + 90), 400)
  for (let i = 0; i < 40; i++) pool.step(DT)
  assert.ok(Math.abs(pool.height(W / 2 + 90) - 400) > 0.1)
  pool.setLevel(250)
  assert.equal(pool.mean, 250)
  for (let i = 0; i < 480; i++) pool.step(DT)
  assert.ok(pool.line.every((h) => Math.abs(h - 250) < 0.1))
})

test('outflow is gradual and the regular rise continues through it', () => {
  const pool = basin()
  pool.setLevel(150)
  pool.setLevel(210, true)
  assert.equal(pool.mean, 150)
  pool.step(DT)
  assert.ok(pool.mean > 150 && pool.mean < 160)
  for (let i = 1; i <= 120; i++) {
    pool.setLevel(210 - i * 0.1)
    pool.step(DT)
  }
  assert.ok(Math.abs(pool.mean - 198) < 0.1)
})

test('a splash travels across the pool and carries foam away from the wall', () => {
  const pool = basin()
  pool.setLevel(300)
  pool.enter(W / 2, 0, 28, 1240)
  pool.step(DT)
  assert.equal(pool.height(W / 2, 84), 300)
  for (let i = 0; i < 38; i++) pool.step(DT)
  assert.ok(Math.abs(pool.height(W / 2, 84) - 300) > 0.05)
  const surface = pool.sample()
  assert.equal(surface.length, 4 * cross * rows)
  assert.ok(surface[4 * (cross * 4 + Math.floor(cross / 2)) + 2] > 0.01)
})

test('receding water leaves a film on the portion of the stone that was submerged', () => {
  const pool = basin(),
    wet = wetting()
  const s = { x: 330, y: 410, sin: 0, cos: 1, vy: 0, kind: 3 }
  const runoff = { emit: () => true }
  pool.setLevel(410)
  wet.step([s], DT, runoff, pool)
  const face = wet.get(s)
  assert.equal(face.pores[33 * 9 + 16], 0)
  assert.ok(face.pores[33 * 22 + 16] > 0.99 * capacity)
  pool.setLevel(590)
  wet.step([s], DT, runoff, pool)
  assert.ok(face.depth[33 * 22 + 16] > 0)
})

test('partial immersion tracks the local surface and wakes stay below it', () => {
  const pool = basin()
  pool.setLevel(400)
  assert.equal(pool.immersion(260, 320), 0)
  assert.equal(pool.immersion(260, 400), 0.5)
  assert.equal(pool.immersion(260, 480), 1)
  pool.strike(260, 300)
  pool.disturb(260, 483, 230, 55)
  pool.step(DT)
  assert.ok(pool.immersion(260, 400) < 0.5)
  assert.equal(
    pool.ripples.subarray(0, pool.ripples.length / 2).every((x) => x === 128),
    true,
  )
  assert.ok(pool.ripples.some((x) => x > 130))
  for (let i = 0; i < 480; i++) pool.step(DT)
  assert.ok(pool.ripples.every((x) => Math.abs(x - 128) <= 1))
})

test('a fixed push takes longer as more of the stone is immersed', () => {
  assert.equal(swapDuration(192, 0), 192)
  assert.ok(swapDuration(192, 0.5) > 192)
  assert.ok(swapDuration(192, 1) > swapDuration(192, 0.5))
})

test('water slows whole stones only after contact and damps their landing', () => {
  const run = (height) => {
    const pool = basin()
    pool.setLevel(height)
    const sim = collapse(
      Array.from({ length: 49 }, (_, i) => (i === 42 ? 4 : 0)),
      pool,
    )
    let speed
    for (let i = 1; i < 240; i++) {
      pool.step(DT)
      if (sim.advance(1000 * DT * i, (_, impact) => (speed = impact))) return { speed, frames: i }
    }
    assert.fail('Stone never settled')
  }
  const air = run(W)
  const partial = run(Y(42))
  const wet = run(80)
  assert.ok(air.speed > partial.speed && partial.speed > wet.speed)
  assert.ok(wet.speed < air.speed * 0.4 && wet.frames > air.frames * 1.5)
})

test('entry is reported once per falling block or fragment and never for submerged breaks', () => {
  const hits = []
  const pool = basin((hit) => hits.push(hit))
  pool.setLevel(430)
  const terrain = wall()
  terrain.update([])
  const shard = { x: 130, y: 10, z: 56, radius: 22, vx: 0, vy: 0, vz: 0, age: 0, angle: 0, spin: 0 }
  const wet = { ...shard, x: 250, y: 520 }
  const column = collapse(
    Array.from({ length: 49 }, (_, i) => (i === 45 ? 5 : 0)),
    pool,
  )
  for (let i = 0; i <= 150; i++) {
    pool.step(DT)
    fly(shard, terrain, DT, pool)
    fly(wet, terrain, DT, pool)
    column.advance(1000 * DT * i, () => {})
  }
  assert.deepEqual(
    hits.map(({ x }) => x).sort((a, b) => a - b),
    [130, W / 2],
  )
  assert.ok(hits.every(({ load, radius, speed }) => load > 0 && radius > 0 && speed > 0))
})

test('pieces cross the surface continuously and smaller fragments sink more slowly', () => {
  const terrain = wall()
  terrain.update([])
  const pool = basin()
  pool.setLevel(225)
  function shard(radius) {
    return { x: 210, y: 40, z: 80, radius, vx: 80, vy: 0, vz: 4, age: 0, angle: 0, spin: 3, tumble: 5 }
  }
  const air = shard(25),
    big = shard(25),
    small = shard(9)
  for (let frame = 0; frame < 95; frame++) {
    fly(air, terrain)
    fly(big, terrain, DT, pool)
    fly(small, terrain, DT, pool)
    if (frame === 20) assert.deepEqual(big, air)
  }
  assert.ok(small.y > 225 && small.y < big.y && big.y < air.y)
  assert.ok(small.vy < big.vy && big.vy < air.vy)
  assert.ok(small.spin < big.spin && big.spin < air.spin)
})
