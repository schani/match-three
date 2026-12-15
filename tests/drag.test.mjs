import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dragRate, dragSound, surfaces } from '../game/drag.mjs'
import { swapDuration } from '../game/physics.mjs'

function render(options = {}, wet = 0, seed = 52, pan = 0) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  return dragSound({ duration: swapDuration(192, wet), ...options }, pan, wet, random)
}
const energy = (a) => a.reduce((total, v) => total + v * v, 0)
const brightness = (a) => energy(a.map((v, i) => v - (a[i - 1] ?? 0))) / energy(a)

test('stone textures vary between drags and carry different amounts of grit', () => {
  const [granite] = render()
  assert.notDeepEqual(granite, render({}, 0, 53)[0])
  assert.ok(brightness(render({ surface: 'Gravel' })[0]) > brightness(granite))
  assert.ok(brightness(render({ surface: 'Basalt' })[0]) < brightness(granite))
})

test('both stones follow the swap, then seat only at their final destination', () => {
  const [left, right] = render({ to: -2 / 3 }, 0, 52, -1)
  assert.ok(energy(left) > 3 * energy(right))
  assert.deepEqual(render({ to: 2 / 3 }, 0, 52, 1), [right, left])
  for (const duration of [75, 148, 192, swapDuration(192, 1)]) {
    const [seated] = render({ duration })
    const [outward] = render({ duration, settle: false })
    const arrival = Math.round(dragRate * duration / 1000)
    assert.deepEqual(seated.subarray(0, arrival), outward.subarray(0, arrival))
    assert.ok(energy(seated.subarray(arrival)) > 5 * energy(outward.subarray(arrival)))
    assert.ok(energy(render({ duration, returning: true })[0]) < energy(seated))
  }
})

test('water lengthens the slide, damps the load and muffles high frequencies', () => {
  for (const surface of Object.keys(surfaces)) {
    const [dry] = render({ surface })
    const [wet] = render({ surface }, 1)
    assert.ok(wet.length > dry.length)
    assert.ok(energy(wet) > 0 && energy(wet) < energy(dry))
    assert.ok(brightness(wet) < brightness(dry))
    assert.ok(Math.abs(wet.at(-1)) < 0.001)
  }
})
