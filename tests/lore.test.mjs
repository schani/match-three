import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { entries, lore } from '../game/tenants/lore.mjs'
import { Player, known } from '../game/tenants/acts.mjs'
import { guests } from '../game/tenants/guests.mjs'
import { kinds } from '../game/tenants/families.mjs'
import { foes } from '../game/tenants/errands.mjs'
import { wares } from '../game/tenants/surprises.mjs'
const { art, sounds } = JSON.parse(readFileSync(new URL('../game/tenants/files.json', import.meta.url)))
const ids = (kind) => entries.filter((e) => e.kind === kind).map((e) => (e.ware ?? e.id)).sort()

test('Everybody and everything in the game has a room in the fine print', () => {
  assert.deepEqual(ids('guest'), guests.map((g) => g.id).sort())
  assert.deepEqual(ids('foe'), Object.keys(foes).sort())
  assert.deepEqual(ids('ware'), Object.keys(wares).sort())
  for (const id of ['belt', 'reunion', 'moon', 'mother', 'parcel', 'phone', 'love', 'cat', 'gold', 'rubbish', 'bust', ...kinds.map((k) => 'family' + k)]) assert.ok(entries.some((e) => e.id === id), id)
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length)
  for (const { title, list } of lore) assert.ok(title && list.length)
})

test('What strangers take and leave is what they really take and leave', () => {
  for (const e of entries.filter((e) => e.kind === 'foe')) {
    const said = [...e.text.matchAll(/\d+/g)].map(([n]) => +n), { takes, gives } = foes[e.id]
    for (const { time, debt } of [takes, gives].flat()) for (const n of [time, debt]) if (n) assert.ok(said.includes(n), `${e.id}: ${n}`)
  }
})

test('Every room has wallpaper, words and something going on', () => {
  for (const e of entries) {
    assert.ok(art['flat-' + e.room] || ['street', 'alley', 'park'].includes(e.room), e.id)
    assert.ok(e.name && e.text && e.small, e.id)
    assert.ok(known(e), e.id)
  }
})

// A canvas that only minds its numbers, and that everything saved is restored.
const seen = { id: '', calls: 0, depth: 0 }
const paper = new Proxy({}, {
  get: (o, k) => o[k] ?? ((...a) => {
    seen.calls++
    seen.depth += k === 'save' ? 1 : k === 'restore' ? -1 : 0
    for (const n of a) if (typeof n === 'number') assert.ok(Number.isFinite(n), `${seen.id} ${String(k)}(${a})`)
    return { width: 1, addColorStop() {} }
  }),
  set(o, k, n) {
    if (typeof n === 'number') assert.ok(Number.isFinite(n), `${seen.id} ${String(k)} = ${n}`)
    o[k] = n
    return true
  },
})
globalThis.document = { createElement: () => ({ getContext: () => paper }) }
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} quadraticCurveTo() {} addPath() {} }
test('Everybody performs, over and over, with every picture and sound they ask for', () => {
  const sound = {
    one: (n) => assert.ok(sounds[n], n), play() {}, say() {},
    band: { hire() {}, playing: () => true, pulse: () => 0.1 },
  }
  for (const entry of entries) {
    Object.assign(seen, { id: entry.id, calls: 0 })
    const pic = (n) => (assert.ok(art[n], `${entry.id} wants ${n}`), { width: art[n][0], height: art[n][1] })
    const q = new Player(entry, { sound, pic })
    const run = (s) => { for (let i = 0; i < s * 20; i++) q.step(0.05, [0.3, -0.2]), q.draw(paper, 1.27) }
    run(1)
    for (let i = 0; i < 7; i++) q.play(true), run(i % 3 ? 4 : 0.7)
    assert.ok(seen.calls > 100, entry.id)
    assert.equal(seen.depth, 0, entry.id)
  }
})
