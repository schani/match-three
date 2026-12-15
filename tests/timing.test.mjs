import test from 'node:test'
import assert from 'node:assert/strict'
import { animate, targetFPS, waterScale } from '../game/timing.mjs'
import { collapse, DT } from '../game/physics.mjs'

function run(scale, hz, seconds) {
  let value
  for (let i = 1; i <= hz * seconds; i++)
    value = scale(Math.round((1000 * i) / hz) - Math.round((1000 * (i - 1)) / hz))
  return value
}

test('a page refresh covers a late canvas timer without replaying its frame', (t) => {
  let refresh,
    now = 0,
    independent = true
  const timers = new Set(),
    draws = []
  t.mock.method(performance, 'now', () => now)
  t.mock.method(globalThis, 'setTimeout', (fn) => {
    timers.add(fn)
    return fn
  })
  t.mock.method(globalThis, 'clearTimeout', (fn) => timers.delete(fn))
  globalThis.requestAnimationFrame = (fn) => {
    refresh = fn
  }
  t.after(() => {
    delete globalThis.requestAnimationFrame
  })
  animate(
    (time, pages) => draws.push([time, pages]),
    () => independent,
  )
  refresh(0)
  refresh((now = 17))
  assert.equal(timers.size, 1)
  refresh((now = 34))
  assert.equal(timers.size, 1)
  const [draw] = timers
  timers.delete(draw)
  now = 38
  draw()
  independent = false
  refresh((now = 50))
  assert.equal(timers.size, 0)
  assert.deepEqual(draws, [
    [0, 1],
    [17, 1],
    [34, 1],
    [38, 0],
    [50, 1],
  ])
})

test('steady 60, 90 and 120 Hz displays keep full resolution', () => {
  for (const hz of [60, 90, 120]) assert.equal(run(waterScale(), hz, 5), 1)
})

test('water scales down on missed refreshes and recovers when stable', () => {
  const scale = waterScale()
  run(scale, 120, 1)
  assert.ok(run(scale, 90, 1) < 1)
  assert.equal(run(scale, 45, 2), 0.7)
  assert.equal(run(scale, 60, 22), 1)
})

test('a sustained sub-60 burst reduces water cost within 150 ms', () => {
  const scale = waterScale()
  run(scale, 120, 1)
  for (let i = 0; i < 6; i++) scale(20)
  assert.ok(scale(20) < 1)
})

test('rounded 120 Hz timestamps advance a falling stone once per frame', () => {
  assert.equal(targetFPS, 120)
  assert.equal(DT, 1 / targetFPS)
  const fall = collapse([4])
  let h = fall.bodies[0].h
  for (let i = 1; i <= 36; i++) {
    fall.advance(Math.round((1000 * i) / targetFPS), () => {})
    const next = fall.bodies[0].h
    if (i > 5) assert.ok(next < h)
    h = next
  }
})
