import assert from 'node:assert/strict'
import { test } from 'node:test'
import { basin, poolDepth } from '../game/basin.mjs'
import { droplets } from '../game/droplets.mjs'
import { DT } from '../game/physics.mjs'

test('small drops stick, then slide together once their weight overcomes pinning', () => {
  const glass = droplets(basin())
  const bead = { x: 200, y: 160, r: 1.1, vx: 0, vy: 0 }
  glass.stick(bead)
  for (let i = 0; i < 60; i++) glass.step(DT)
  assert.equal(glass.drops[0].y, bead.y)
  glass.stick({ ...bead, x: 206 })
  const volume = glass.drops.reduce((sum, p) => sum + p.r ** 3, 0)
  glass.step(DT)
  assert.equal(glass.drops.length, 1)
  const [drop] = glass.drops
  assert.ok(Math.abs(drop.r ** 3 - volume) < 0.2)
  assert.ok(drop.x > 200 && drop.x < 206)
  for (let i = 0; i < 60; i++) glass.step(DT)
  assert.ok(drop.y > bead.y + 5 && drop.ry > drop.rx)
})

test('a drop stretches in place between short slips down the glass', () => {
  const glass = droplets(basin())
  glass.stick({ x: 300, y: 100, r: 2, vx: 0, vy: 0 })
  const [p] = glass.drops
  let still = 0, bursts = 0, peak = 0
  for (let i = 0; i < 6 / DT; i++) {
    const { y, ry } = p
    glass.step(DT)
    if (p.y === y) {
      if (++still > 30) assert.ok(p.ry > ry)
    } else {
      if (still > 30) bursts++
      still = 0
    }
    peak = Math.max(peak, p.vy)
  }
  assert.ok(bursts >= 3)
  assert.ok(peak > 40 && p.y > 130 && p.y < 200)
})

test('a running drop veers around pinned edges and sheds water from its tail', () => {
  const glass = droplets(basin())
  glass.stick({ x: 120, y: 120, r: 2.4, vx: 0, vy: 0 })
  const [p] = glass.drops
  const volume = p.r ** 3
  let longest = 0
  for (let i = 0; i < 6 / DT; i++) {
    glass.step(DT)
    longest = Math.max(longest, -p.rim[1] / p.r)
    if (glass.drops.length > 1) break
  }
  assert.ok(longest > 1.5 && Math.abs(p.x - 120) > 0.1)
  const [, bead] = glass.drops
  assert.ok(bead.y < p.y - p.ry && bead.r < p.r / 3)
  assert.ok(Math.abs(p.r ** 3 + bead.r ** 3 - volume) < 1e-6)
})

test('a sliding drop drains into the front of the pool and sends a ripple back', () => {
  const pool = basin()
  pool.setLevel(350)
  const glass = droplets(pool)
  glass.stick({ x: 300, y: 260, r: 2, vx: 0, vy: -300 })
  glass.step(DT)
  assert.ok(glass.drops[0].y < 260)
  let drained = false
  for (let i = 0; i < 12 / DT && glass.drops.length; i++) {
    pool.step(DT)
    glass.step(DT)
    const [p] = glass.drops
    if (p?.draining) {
      drained = true
      assert.ok(Math.abs(p.y + p.ry - pool.height(p.x, poolDepth)) < 1e-6)
    }
  }
  assert.ok(drained)
  assert.equal(glass.drops.length, 0)
  assert.ok(pool.height(300, poolDepth) > 350)
  assert.equal(pool.height(300, 0), 350)
})

test('a wave can absorb a pinned bead without waiting for the mean water level', () => {
  const pool = basin()
  pool.setLevel(400)
  const glass = droplets(pool)
  glass.stick({ x: 270, y: 392, r: 1, vx: 0, vy: 0 })
  glass.stick({ x: 510, y: 392, r: 1, vx: 0, vy: 0 })
  pool.strike(270, -300, poolDepth)
  for (let i = 0; i < 12; i++) {
    pool.step(DT)
    glass.step(DT)
  }
  assert.deepEqual(glass.drops.map((p) => p.x), [510])
})
