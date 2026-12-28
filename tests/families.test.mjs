import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { col, row } from '../game/engine.mjs'
import { rests } from '../game/tenants/soft.mjs'
import { options } from '../game/tenants/board.mjs'
import { Game } from '../game/tenants/game.mjs'
import { FIRST, families, kinds } from '../game/tenants/families.mjs'
import { apart, colors, deep } from '../game/tenants/ink.mjs'
import { GIFT, guests } from '../game/tenants/guests.mjs'
import { cast } from '../game/tenants/rig.mjs'
import { casts } from '../game/tenants/sound.mjs'
import { look, wardrobe } from '../game/tenants/wardrobe.mjs'

const has = (f) => assert.ok(existsSync(new URL('../game/tenants/' + f, import.meta.url)), f)

test('Every family has a temper, faces, a body and voices', () => {
  assert.equal(cast.length, FIRST + guests.length)
  assert.deepEqual([colors.length, deep.length], [GIFT + 1, GIFT + 1])
  for (const k of kinds) {
    assert.ok(families[k].glow && cast[k].name)
    assert.equal(wardrobe.heads[k].length, 4)
    assert.ok(rests[k])
    for (const [voice] of casts) if (voice) for (const act of ['joy', 'strain', 'fear', 'poke', 'nope']) has(`sounds/${voice}-${k}-${act}.mp3`)
  }
})

test('No two families share a color, and nobody wears their own', () => {
  for (const i of kinds) for (const j of kinds) if (j < i) assert.ok(apart(colors[i], colors[j]) > 45, `${i} ${j}: ${apart(colors[i], colors[j])}`)
  for (const k of kinds) for (let n = 1; n < 200; n++) for (const c of [look(k, n / 200).a, look(k, n / 200).b]) assert.ok(apart(c, colors[k]) > 90)
})

test('A fresh house has every family, a move and no line', () => {
  const seen = new Set()
  for (let n = 0; n < 30; n++) {
    const g = new Game(() => {}), k = g.cells.map((b) => b.kind)
    k.forEach((v) => seen.add(v))
    assert.ok(options(k).length)
    k.forEach((v, i) => {
      if (col(i) > 1) assert.ok(k[i - 1] !== v || k[i - 2] !== v)
      if (row(i) > 1) assert.ok(k[i - 7] !== v || k[i - 14] !== v)
    })
  }
  for (const k of kinds) assert.ok(seen.has(k), 'family ' + k)
})

test('Families match only themselves', () => {
  for (const a of kinds)
    for (const b of kinds) {
      const g = new Game(() => {})
      g.cells.forEach((o, i) => {
        o.wait = 0
        o.vx = o.vy = 0
        o.kind = i < 42 ? (col(i) + 2 * row(i)) % FIRST : i < 44 ? a : i === 44 ? b : (a + 1 + (i % 2)) % FIRST
        ;[o.cx, o.cy] = [o.hx, o.hy]
      })
      g.update(1 / 240)
      assert.equal(g.groups.length, a === b ? 1 : 0, `${a} ${a} ${b}`)
      if (a === b) assert.equal(g.groups[0].kind, a)
    }
})
