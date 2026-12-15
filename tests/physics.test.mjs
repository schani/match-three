import { coating, wetting, capacity, volume } from '../game/film.mjs'
import { currentMap } from '../game/current.mjs'
import { spillway, rows, columns, pitch, chutes, rim } from '../game/spillway.mjs'
import { gorgeMap } from '../game/gorge.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { W, X, Y, S, G, DT, cells, flow, wall, fly, collapse, collide, impactGrid } from '../game/physics.mjs'
function stone(i) {
  return { x: X(i), y: Y(i), w: 44, h: 46, corner: 14, vy: 0 }
}
test('impact bins cover adjacent cells, the board rim and freshly released drops', () => {
  const grid = impactGrid()
  const a = { x: 63, y: 64 }, b = { x: 64, y: 63 }, c = { x: W, y: W + 5 }
  grid.add(a)
  grid.add(c)
  assert.deepEqual(grid.near(64, 64, 2), [a])
  grid.add(b)
  assert.deepEqual(new Set(grid.near(64, 64, 2)), new Set([a,b]))
  assert.deepEqual(grid.near(W - 4, W, 10), [c])
  grid.clear()
  assert.deepEqual(grid.near(W, W, 10), [])
})

test('a full fracture partitions the original material without losing area', () => {
  for (const count of [3, 4, 5]) {
    const parts = cells(count, () => 0.537)
    const area = parts.reduce((n, p) => n + p.radius ** 2 * Math.PI, 0)
    assert.equal(parts.length, count)
    assert.ok(parts.every((p) => p.radius > 0 && p.poly.length >= 3))
    assert.ok(Math.abs(area - S * S) < 1e-6)
  }
})
test('stones accelerate into the joint, rebound and come to rest without penetration', () => {
  for (let d = 1; d <= 7; d++) {
    const falls = Array(49).fill(0)
    falls[42] = d
    const sim = collapse(falls),
      p = sim.bodies[42]
    const hits = []
    let bounced = false,
      done = false
    assert.equal(p.h, d * S)
    for (let ms = 0; ms <= 1100; ms += 4) {
      done = sim.advance(ms, (i, v) => hits.push([i, v]))
      assert.ok(p.h >= 0)
      if (p.vy < 0) bounced = true
      if (done) break
    }
    assert.ok(bounced && done)
    assert.equal(hits.length, 1)
    assert.equal(hits[0][0], 42)
    assert.ok(Math.abs(hits[0][1] - Math.sqrt(2 * G * 0.68 * d * S)) < G * DT)
    assert.equal(p.h, 0)
    assert.equal(p.vy, 0)
  }
})
test('a falling column separates, then lands from the bottom up at any render rate', () => {
  function run(interval) {
    const sim = collapse(Array.from({ length: 49 }, (_, i) => (i % 7 === 0 ? 3 : 0)))
    const order = []
    let gap = 0
    for (let ms = 0; ms < 1100; ms += interval) {
      const done = sim.advance(ms, (i, v) => order.push([i, v]))
      for (const p of sim.bodies)
        if (p?.below) {
          assert.ok(p.h >= p.below.h)
          gap = Math.max(gap, p.h - p.below.h)
        }
      if (done) {
        assert.ok(gap > 10)
        assert.deepEqual(
          order.map((e) => e[0]),
          [42, 35, 28, 21, 14, 7, 0],
        )
        return order
      }
    }
    assert.fail('Column never settled')
  }
  assert.deepEqual(run(8), run(43))
})
test('water diverts around a solid face and passes through a broken one', () => {
  const run = (present) => {
    const terrain = wall(),
      water = flow()
    terrain.update(present ? [stone(3)] : [])
    water.emit(X(3) + 10, 1, 0, 0)
    let spread = 0
    for (let i = 0; i < 1 / DT; i++) {
      water.step(terrain)
      const p = water.drops[0]
      assert.ok(Number.isFinite(p.y))
      if (present && Math.abs(p.y - Y(3)) < 26) assert.ok(Math.abs(p.x - X(3)) >= 43)
      spread = Math.max(spread, Math.abs(p.x - X(3)))
      if (p.y > Y(3) + stone(3).h) return [spread, i]
    }
    assert.fail('Water did not clear the bottom of the stone')
  }
  const [width, around] = run(true),
    [free, through] = run(false)
  assert.equal(free, 10)
  assert.ok(width > 44 && through < around)
})
test('liquid runs through the wall joints and drains within the simulation budget', () => {
  const terrain = wall(),
    water = flow(70)
  terrain.update(Array.from({ length: 49 }, (_, i) => stone(i)))
  let escaped = 0
  for (let k = 0; k < 1080; k++) {
    if (k < 300) water.emit(X(0) + S / 2, 0, 0, 30)
    water.step(terrain)
    for (const p of water.drops) if (p.y > W) escaped++
    assert.ok(water.drops.length <= 70)
  }
  assert.ok(escaped > 0)
  assert.equal(water.drops.length, 0)
})
test('two colliding shards conserve linear momentum and lose normal kinetic energy', () => {
  const a = { x: 0, y: 0, z: 0, vx: 120, vy: 0, vz: 0, radius: 6, spin: 0 }
  const b = { ...a, x: 13, radius: 12, vx: -10 }
  const momentum = () => a.vx + 8 * b.vx,
    energy = () => a.vx * a.vx + 8 * b.vx * b.vx
  const m = momentum(),
    e = energy()
  assert.ok(collide(a, b) > 0)
  assert.ok(Math.abs(momentum() - m) < 0.00001)
  assert.ok(energy() < e && b.vx > a.vx)
})
test('only debris within the depth of the masonry bounces off its face', () => {
  const terrain = wall()
  terrain.update([stone(3)])
  const p = { x: X(3), y: 13, z: 1, vx: 0, vy: 400, vz: 0, spin: 0, age: 0, angle: 0, radius: 5 }
  const front = { ...p, z: 50 }
  assert.ok(fly(p, terrain) > 0)
  assert.ok(p.vy < 0 && p.vz > 0)
  assert.equal(fly(front, terrain), 0)
  assert.equal(front.vy, 400 + G * DT)
})

test('gorge currents follow the channels and stop at the bridge and cliff', () => {
  const map = gorgeMap()
  const path = (x, y) => {
    const i = 4 * (Math.floor(y / 2) * map.width + Math.floor(x / 2))
    return map.data.slice(i, i + 3)
  }
  for (const [x, y] of [
    [482, 193],
    [481, 213],
    [368, 211],
    [210, 301],
    [225, 280],
    [171, 325],
    [601, 240],
  ]) {
    assert.equal(path(x, y)[2], 0)
  }
  assert.ok(path(421, 299)[0] < 128 && path(421, 299)[1] > 0)
  assert.ok(path(191, 408)[0] > 128 && path(191, 408)[2] > 0)
  for (const [, , [x]] of chutes) assert.ok(path(x, 492)[2] > 0)
})

test('only the wet rim feeds the board and the shelf conserves volume through shutdown', () => {
  let received = 0,
    first,
    elapsed = 0,
    supplied = 0
  const sink = {
    emit(x, y, vx, vy, life, mass) {
      first ??= elapsed
      const k = (rows - 1) * columns + Math.floor(x / pitch)
      assert.ok(x > 0 && x < W && vy > 0 && Number.isFinite(vx))
      assert.ok(Math.abs(y - (rim - shelf.bed[k] - shelf.depth[k])) < 1e-6)
      assert.ok(shelf.depth[k] > 0)
      received += mass
      return true
    },
  }
  const shelf = spillway(sink, sink, () => 0.5)
  const sum = (a) => a.reduce((acc, x) => acc + x, 0)
  for (let i = 0; i < 1200; i++) {
    const rate = i < 600 ? 185 : 0
    supplied += rate * DT
    shelf.step(DT, rate)
    elapsed += DT
    if (i === 0) {
      assert.ok(sum(shelf.depth) > 0)
      assert.ok(sum(shelf.depth.subarray(columns, 2 * columns)) > 0)
      assert.equal(sum(shelf.depth.subarray(2 * columns)), 0)
    }
    if (i % 30 === 0) {
      const pixels = shelf.sample()
      for (let k = 0; k < shelf.depth.length; k++) {
        assert.equal(pixels[4 * k], shelf.bed[k])
        assert.equal(pixels[4 * k + 1], shelf.depth[k])
        assert.ok(shelf.depth[k] >= 0 && shelf.depth[k] < 24)
      }
      const stored = sum(shelf.depth) / shelf.volume + sum(shelf.pending)
      assert.ok(Math.abs(supplied - stored - received) < 0.001)
    }
  }
  assert.ok(first > 1 && first < 2)
  assert.ok(received > 0.83 * supplied)
})

test('a raised sill stops discharge there and redirects it to the sides', () => {
  const out = new Float32Array(columns)
  const sink = {
    emit(x, y, vx, vy, life, mass) {
      out[Math.floor(x / pitch)] += mass
      return true
    },
  }
  const shelf = spillway(sink, sink, () => 0.5)
  const from = 36,
    to = 46
  for (let i = from; i < to; i++) shelf.bed[(rows - 1) * columns + i] = 50
  for (let i = 0; i < 720; i++) shelf.step()
  assert.ok(out.slice(from, to).every((n) => !n))
  assert.ok(out[from - 1] > 1 && out[to] > 1)
})

test('the waterfall crosses all seven rows starting above the board', () => {
  const terrain = wall(),
    liquid = flow(1600)
  terrain.update(Array.from({ length: 49 }, (_, i) => stone(i)))
  const inlet = spillway(liquid, liquid, () => 0.55)
  for (let j = 0; j < 1080; j++) {
    inlet.step()
    liquid.step(terrain)
  }
  for (let i = 0; i < 7; i++) assert.ok(liquid.drops.some((d) => Math.abs(d.y - Y(i * 7)) < S / 2))
  assert.ok(liquid.drops.some((d) => d.y > W))
})

test('wet ledges follow the stone and a breach opens the film without emitting water', () => {
  const map = currentMap()
  const s = { ...stone(3), angle: 0 }
  const sample = (x, y, channel) =>
    map.pixels[
      4 * (Math.floor((y + map.start) / map.pitch) * map.width + Math.floor(x / map.pitch)) + channel
    ]
  const inputs = Array.from({ length: 18 }, (_, i) => ({ x: s.x + 52, y: s.y - 68 + i * 6, vx: 0, vy: 655 }))
  map.update(inputs, [s], 1)
  assert.ok(sample(s.x + 52, s.y, 0) > 100)
  assert.equal(sample(s.x, s.y, 3), 0)
  assert.ok(sample(s.x + 38, s.y - 45, 1) > 60)
  assert.equal(sample(s.x, s.y - 45, 1), 0)
  map.update(inputs, [null], DT)
  assert.equal(sample(s.x, s.y, 3), 255)
  assert.equal(sample(s.x + 38, s.y - 45, 1), 0)
  assert.equal(sample(s.x, s.y, 0), 0)
  map.splash(s.x, W + 70, 40)
  map.update([], [], 1)
  assert.ok(sample(s.x, W + 70, 2) > 210)
  assert.equal(sample(s.x + 52, s.y, 0), 0)
  map.update([], [], 1)
  assert.ok(sample(s.x, W + 70, 2) < 2)
})

test('water exiting the lip feeds every interior joint at both step sizes', () => {
  const terrain = wall()
  terrain.update(Array.from({ length: 49 }, (_, i) => stone(i)))
  for (const dt of [DT, 2 * DT]) {
    let seed = 17
    const sim = flow(1900)
    const feed = spillway(sim, { emit: () => true }, () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296)
    const out = Array(8).fill(0)
    for (let i = 0; i < 18 / dt; i++) {
      feed.step(dt)
      sim.step(terrain, dt)
      for (const d of sim.drops)
        if (d.y > W) {
          d.life = 0
          out[Math.round((d.x - X(0)) / S + 0.5)]++
        }
    }
    assert.ok(out.slice(1, 7).every((n) => n > 50))
    assert.ok(out[2] > out[1] && out[5] > out[6])
    assert.ok(sim.drops.length < 1900)
  }
})

test('the surface film crosses the raised diamond, deflects and speeds up with the stone', () => {
  const s = { ...stone(3), kind: 3, angle: 0 }
  function run(vy) {
    const t = wall(),
      film = flow(1, true)
    t.update([{ ...s, vy }])
    film.emit(s.x + 12, 0, 0, 580)
    for (let i = 0; i < 72; i++) film.step(t)
    return film.drops[0]
  }
  const p = run(0),
    moving = run(600)
  assert.ok(Math.abs(p.y - s.y) < 12)
  assert.ok(p.x > s.x + 15 && p.x < s.x + 26)
  assert.ok(p.vy > 50 && p.vy < 110)
  assert.ok(p.vy < moving.vy && p.air > moving.air)
  const map = currentMap()
  map.update([], [s], 1, [p])
  const k = 4 * (Math.floor((p.y + map.start) / map.pitch) * map.width + Math.floor(p.x / map.pitch))
  assert.equal(map.pixels[k + 3], 0)
  assert.ok(map.film[k] > 0 && map.film[k + 2] > 0)
  assert.ok(map.film[k + 3] > 0)
  const movingWater = map.film[k]
  map.update([], [s], 0.2)
  assert.ok(map.film[k] < movingWater * 0.1)
  map.update([], [s], 0.2)
  assert.ok(map.film[k] < 2)
  assert.equal(map.film[k + 3], 0)
})
test('a crest-fed film reaches the bottom across every course of masonry', () => {
  const terrain = wall(),
    film = flow(1900, true)
  const stones = Array.from({ length: 49 }, (_, i) => ({ ...stone(i), kind: i % 5 }))
  terrain.update(stones)
  let seed = 123
  const feed = spillway({ emit: () => true }, film, () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296)
  const wet = new Set()
  let drained = 0
  let firstDrain
  for (let i = 0; i < 1920; i++) {
    feed.step()
    film.step(terrain)
    for (const p of film.drops) {
      if (p.y > W) {
        firstDrain ??= i * DT
        drained++
        p.life = 0
        continue
      }
      const row = Math.round((p.y - Y(0)) / S),
        col = Math.round((p.x - X(0)) / S)
      const j = row * 7 + col
      if (stones[j] && Math.hypot(p.x - X(j), p.y - Y(j)) < 28) wet.add(row)
    }
  }
  assert.ok(firstDrain > 6 && firstDrain < 12)
  assert.equal(wet.size, 7)
  assert.ok(drained > 200 && film.drops.length < 1900)
})

test('a wet patch follows a moving stone, dries and never transfers to a replacement', () => {
  const terrain = wall(),
    wet = wetting(),
    map = currentMap()
  // Sample the same material point at texel centers in both poses.
  const center = (x) => (Math.floor(x / map.pitch) + 0.5) * map.pitch
  const s = {
    ...stone(3),
    x: center(X(3)),
    y: center(Y(3) + map.start) - map.start,
    kind: 3,
    identity: { variant: 1 },
  }
  terrain.update([s])
  const dx = 3 * map.pitch,
    dy = -4 * map.pitch
  const p = { support: s, x: s.x + dx, y: s.y + dy, mass: 1, hit: 60 }
  const sum = (a) => a.reduce((v, h) => v + h, 0)
  for (let i = 0; i < 10; i++) wet.transfer(p, true, DT)
  const film = wet.get(s)
  assert.ok(p.mass < 1 && Math.abs(sum(film.depth) - (1 - p.mass) * volume) < 1e-6)
  const runoff = { emit: () => true }
  for (let i = 0; i < 6; i++) wet.step([s], 2 * DT, runoff)
  const moisture = (x, y) =>
    map.coat[4 * (Math.floor((y + map.start) / map.pitch) * map.width + Math.floor(x / map.pitch)) + 1]
  map.update([], [s], 1, [], wet)
  const stain = moisture(p.x, p.y)
  assert.ok(stain > 25)
  assert.equal(moisture(s.x - dx, p.y), 0)
  const moved = { ...s, x: center(X(5)), angle: Math.PI / 2 }
  const fresh = { ...s, identity: { variant: 1 } }
  terrain.update([fresh, moved])
  map.update([], [fresh, moved], 1, [], wet)
  assert.equal(moisture(p.x, p.y), 0)
  assert.equal(moisture(moved.x - dy, moved.y + dx), stain)
  for (let i = 0; i < 480; i++) wet.step([moved], 2 * DT, runoff)
  assert.equal(sum(film.pores) + sum(film.depth), 0)
})
test('surface flux stays bounded and runoff spends only water collected at the rim', () => {
  const s = { ...stone(3), kind: 0 },
    film = coating(s)
  film.add(0, 40, 6)
  let drained = 0,
    previous = 6
  for (let i = 0; i < 140; i++) {
    film.step(2 * DT, s, (x, y, side, mass) => {
      assert.ok(y > 48 || Math.abs(x) > 48)
      drained += mass * volume
      return true
    })
    let total = drained
    for (const a of [film.depth, film.pores, film.rim])
      for (const h of a) {
        assert.ok(h >= 0 && (a !== film.pores || h <= capacity + 1e-6))
        total += h
      }
    assert.ok(total <= previous + 1e-5)
    previous = total
  }
  assert.ok(drained > 0)
})
test('unequal water parcels exchange equal impulses before drag', () => {
  const f = flow(),
    t = wall()
  t.update([])
  f.emit(60, 40, 0, 100, 1, 1)
  f.emit(64, 40, 0, 100, 1, 0.25)
  f.step(t)
  const [a, b] = f.drops
  assert.ok(a.vx < 0 && b.vx > 0)
  assert.ok(Math.abs(a.mass * a.vx + b.mass * b.vx) < 1e-6)
})

test('a fracture sheds the remaining surface water once, without releasing absorbed moisture', () => {
  const s = { ...stone(12), identity: { variant: 2 } }
  const wet = wetting(),
    runoff = flow()
  wall().update([s])
  wet.transfer({ support: s, x: s.x + 8, y: s.y, mass: 1, hit: 400 }, false, DT)
  wet.step([s], 2 * DT, runoff)
  const water = wet.get(s),
    sum = (a) => a.reduce((total, h) => total + h, 0)
  assert.ok(sum(water.pores) > 0)
  const free = sum(water.depth) + sum(water.rim)
  wet.release(s, runoff)
  wet.release(s, runoff)
  assert.equal(wet.get(s), undefined)
  assert.ok(runoff.drops.every((p) => p.vy > 0 && Math.abs(p.x - s.x - 8) <= 4))
  const offset = (sum(runoff.drops.map((p) => (p.x - s.x) * p.mass)) * volume) / free
  assert.ok(Math.abs(offset - 8) < 1)
  assert.ok(Math.abs(sum(runoff.drops.map((p) => p.mass)) * volume - free) < 1e-6)
})
