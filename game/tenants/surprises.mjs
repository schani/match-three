// What money buys, and what just happens: heirlooms, bribes, gold, parcels, the phone, sweethearts, the cat, odd leases and the Landlord's mother. Rules only.
import { N, adjacent, col, row } from '../engine.mjs'
import { FIRST, kinds } from './families.mjs'
import { BAG, GIFT, isBust, isBag, isGift, isTenant } from './guests.mjs'

const rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)]
const shuffle = (l) => l.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1])
// What the pawnshop sells, and for how much if it is the first. They stay until the game is over.
export const wares = {
  loo: 1800, // four at once flush a bust or a bag
  stove: 2000, // every other time he burns his fingers
  tank: 2200, // the cat has something better to do
  fridge: 2600, // what he goes for first in a lease
  fire: 3000, // bags burn after two moves
  bed: 3400, // every lease begins with a nap
  tv: 3800, // strangers wait longer
  cuckoo: 4400, // seconds when they are running out, once a lease
  mirror: 5200, // one guest more for four at once
  piano: 6000, // a chain of three brings a guest
  washer: 7200, // bursts pay half as much again
}
const DEARER = 1.5 // times as much with every heirloom bought
const things = ['parcel', 'love', 'phone', 'cat']
const twists = ['belt', 'reunion', 'moon']
export const PAWS = 3 // seats the cat takes before she has had enough
const RING = 8 // seconds the phone rings
const GOLD = 8 // moves until the gold wears off
const LUCKY = 0.02 // of the new tenants are gold
const EMBERS = 2 // moves until a bag burns
const NOTES = 3 // tenants one bribe pays for
const calls = ['pizza', 'aunt', 'clock', 'raffle', 'landlord', 'prank']

export class Surprises {
  constructor(game) {
    this.game = game
    this.heir = [] // heirlooms the next game begins with
    this.reset()
  }
  reset() {
    this.owned = [...this.heir]
    this.spent = 0
    this.deck = []
    this.odds = []
    this.moves = 3 // until something happens
    this.lease()
    this.shop = null
  }
  // A new lease. Every fifth one is his mother's.
  lease() {
    const { game } = this, level = game.level || 1
    this.free = this.boss // she leaves something behind
    this.boss = level % 5 === 0
    this.twist = level < 2 || this.boss ? '' : this.draw('odds', [...twists, '', ''])
    this.kin = pick(kinds)
    this.belt = { row: 2 + Math.floor(Math.random() * 3), way: Math.random() < 0.5 ? 1 : -1, due: false, t: 0, on: [] }
    this.whim = 14
    this.bribes = 0
    this.fed = this.rung = false
    this.burns ??= 0
    this.washed ??= 0
    this.ring = this.pair = this.cat = null
    this.post = 0 // parcels to be delivered
  }
  draw(pile, all) {
    if (!this[pile].length) this[pile] = shuffle(all)
    return this[pile].pop()
  }
  has(id) {
    return this.owned.includes(id)
  }
  // An heirloom does its job, at x, y.
  use(id, x, y) {
    this.game.on('heirloom', x, { id, x, y })
  }
  get tip() {
    return 40 + 10 * this.game.level
  }
  earn(n, x, y) {
    this.game.score += n
    this.game.on('cash', x, { n, x, y })
  }

  // ---- the pawnshop
  cost(id) {
    const bought = this.owned.filter((id) => !this.heir.includes(id)).length
    return Math.round((wares[id] * DEARER ** bought) / 50) * 50
  }
  stock() {
    const { game } = this, left = Object.keys(wares).filter((id) => !this.has(id)), afford = left.filter((id) => this.cost(id) <= game.money)
    if (!left.length) return
    // Something he can have, if anything, and something to save for.
    const list = [...new Set([...shuffle(afford).slice(0, 2), ...shuffle(left.filter((id) => !afford.includes(id))), ...shuffle(afford)])].slice(0, 3).sort((a, b) => wares[a] - wares[b])
    this.shop = list.map((id) => ({ id, price: this.cost(id), sold: false }))
    if (this.free) this.shop.at(-1).price = 0
    this.free = false
    game.on('shop', 3.5, this.shop)
  }
  buy(i) {
    const q = this.shop?.[i]
    if (!q || q.sold || q.price > this.game.money) return false
    q.sold = true
    this.spent += q.price
    this.owned.push(q.id)
    for (const o of this.shop) if (!o.sold && o.price) o.price = this.cost(o.id)
    this.game.on('bought', 3.5, q)
    return true
  }
  leave() {
    this.shop = null
    this.game.on('shopped', 3.5)
  }
  // Whoever comes next inherits something, more of it the longer this game lasted.
  bequeath() {
    this.heir = shuffle(this.owned).slice(0, 1 + Math.floor(this.game.level / 5))
  }

  // ---- bribes
  get price() {
    return (100 + 50 * this.game.level) * 2 ** this.bribes
  }
  get bribable() {
    const { game } = this
    return game.playing && !game.paid() && game.money >= this.price
  }
  bribe(x, y) {
    if (!this.bribable) return false
    const { game } = this, goal = [...game.goals].sort((a, b) => b.left - a.left)[0]
    this.spent += this.price
    this.bribes++
    game.on('bribe', x, { x, y })
    game.pay(goal.kind, Array.from({ length: NOTES }, () => ({ cx: x, cy: y, seed: Math.random() })))
    return true
  }

  // ---- gold
  gild(b) {
    b.gold = GOLD
    this.game.on('gild', b.cx, b)
  }
  lucky(b) {
    if (isTenant(b) && Math.random() < LUCKY) b.gold = GOLD
  }

  // ---- what just happens
  plain(b) {
    return b && isTenant(b) && this.game.settled(b) && !b.fuse && !b.gold && b !== this.game.reach?.b && b !== this.cat?.b && b !== this.pair?.a && b !== this.pair?.b && !this.game.thrown.some((q) => q.b === b)
  }
  start(what) {
    const { game } = this, list = game.cells.filter((b) => this.plain(b))
    if (what === 'parcel') return (this.post = 1), true
    if (what === 'phone') {
      if (this.ring) return false
      this.ring = { x: Math.floor(rand(1, 6)) + 0.5, y: Math.floor(rand(1, 6)) + 0.5, t: 0 }
      game.on('ring', this.ring.x, this.ring)
      return true
    }
    if (what === 'love') {
      if (this.pair) return false
      for (const a of shuffle(list)) {
        const i = game.cells.indexOf(a), far = (b) => Math.abs(col(game.cells.indexOf(b)) - col(i)) + Math.abs(row(game.cells.indexOf(b)) - row(i))
        const b = pick(list.filter((b) => b.kind !== a.kind && far(b) > 2 && far(b) < 5))
        if (!b) continue
        this.pair = { a, b, t: 0 }
        game.on('love', a.cx, this.pair)
        return true
      }
      return false
    }
    if (what === 'cat') {
      if (this.cat) return false
      if (this.has('tank')) return this.use('tank', 3.5, 3.5), true
      this.cat = { b: null, seats: 0 }
      return this.sit()
    }
  }
  // The most inconvenient seat there is, as long as another move remains.
  sit() {
    const { game, cat } = this, was = cat.b, ways = game.ways(true), wanted = new Set(ways.flatMap(({ a, b }) => [a, b]))
    const ok = (i) => row(i) > 0 && game.cells[i] !== was && this.plain(game.cells[i])
    const spots = shuffle([...wanted].filter((i) => ok(i) && ways.some(({ a, b }) => a !== i && b !== i)))
    const i = spots[0] ?? pick(game.cells.map((_, i) => i).filter((i) => ok(i) && !wanted.has(i)))
    if (i === undefined || cat.seats >= PAWS) return this.shoo(), false
    cat.b = game.cells[i]
    cat.seats++
    game.on('cat', cat.b.cx, cat)
    return true
  }
  shoo() {
    const { cat } = this
    this.cat = null
    this.game.on('catgone', cat.b?.cx ?? 3.5, cat)
  }
  answer() {
    const { game, ring } = this
    if (!ring) return
    this.ring = null
    let what = pick(calls)
    const { x, y } = ring, gild = shuffle(game.cells.filter((b) => this.plain(b))).slice(0, 3)
    if (what === 'landlord' && (game.reach || !game.grope())) what = 'aunt'
    game.on('answer', x, { what, x, y })
    if (what === 'pizza') game.invite(pick(game.crew)) || (what = 'aunt')
    if (what === 'aunt') this.earn(3 * this.tip, x, y)
    if (what === 'clock') game.earn(8)
    if (what === 'raffle') gild.forEach((b) => this.gild(b))
    if (what === 'prank') game.litter(x, y)
  }
  // Nobody knows what is in it.
  unwrap(b) {
    const { game } = this, i = game.cells.indexOf(b), luck = Math.random(), what = luck < 0.4 ? 'guest' : luck < 0.65 ? 'gold' : luck < 0.85 ? 'boom' : 'bag', near = game.around(i).map((j) => game.cells[j]).filter((o) => o && o !== b && !o.group && !o.partner)
    game.on('unwrap', b.cx, { b, what })
    if (what === 'bag') return game.turn(b, BAG), game.untie(b), void (b.rot = 0)
    game.turn(b, what === 'guest' ? pick(game.crew) : b.was)
    game.untie(b)
    if (what === 'guest') game.on('guest', b.cx, b)
    if (what === 'gold') [b, ...near.filter((o) => this.plain(o)).slice(0, 2)].forEach((o) => this.gild(o))
    if (what === 'boom') game.strike([b, ...near.filter((o) => !isGift(o))], 0.03, 0.15)
  }

  // ---- hooks of the game
  // Whoever cannot be moved just now, for whatever reason.
  holds(b) {
    return !!b && b === this.cat?.b
  }
  // Love needs no match to change places.
  loves(b) {
    return !!this.pair && (b === this.pair.a || b === this.pair.b)
  }
  moved(first) {
    const { game } = this
    if (first && this.has('bed')) game.doze(6), this.use('bed', 3.5, 1)
    for (const b of game.cells) if (b?.gold && !--b.gold) game.on('dull', b.cx, b)
    this.moves--
    if (this.twist === 'belt') this.belt.due = true
  }
  // rooms: the cells it leaves empty.
  popped(g, rooms) {
    const { game, cat } = this, n = g.list.length
    if (g.swept) return
    const gold = g.list.filter((b) => b.gold)
    for (const b of gold) this.earn(this.tip, b.cx, b.cy)
    if (isGift(g)) this.earn(this.tip, g.x, g.y)
    if (this.has('washer') && n > 2 && this.washed++ % 9 === 0) this.use('washer', g.x, g.y)
    if (n < 3) return
    if (cat && !g.list.includes(cat.b) && rooms.some((i) => adjacent(i, game.cells.indexOf(cat.b)))) this.sit()
    if (n > 3 && this.has('loo')) {
      const b = pick(game.walls().filter((b) => (isBust(b) || isBag(b)) && !b.group && !b.src))
      if (b) this.use('loo', b.cx, b.cy), game.strike([b], 0, 0.35)
    }
  }
  // Bursts in a row that bring a guest, and how many come along.
  get long() {
    return this.has('piano') ? 3 : 5
  }
  ride(dt) {
    const { belt, game } = this
    belt.t = Math.max(0, belt.t - dt)
    if (belt.on.length && !belt.t) belt.on = belt.on.filter((b) => (b.group || b.partner ? (b.thin = false) : game.untie(b)))
    if (!belt.due || !(game.calm > 0.2) || game.swaps.length || game.acts.length || game.paid()) return
    const at = Array.from({ length: N }, (_, x) => belt.row * N + x), list = at.map((i) => game.cells[i])
    if (!list.every((b) => b && !b.src && game.settled(b))) return
    belt.due = false
    belt.t = 0.6
    belt.on = list
    list.forEach((b, x) => ((game.cells[belt.row * N + ((x + belt.way + N) % N)] = b), (b.thin = true), (b.grip = 1.6)))
    // Whoever is carried out at one end comes back in at the other.
    const last = belt.way > 0 ? list[N - 1] : list[0]
    last.place(belt.way > 0 ? 0.2 : N - 0.2, last.cy, 0.3)
    game.on('belt', 3.5, belt)
  }
  // She cannot decide who should pay.
  fuss(dt) {
    const { game } = this
    if (!this.boss || !game.ticking || (this.whim -= dt) > 0) return
    this.whim = 14
    const goal = pick(game.goals.filter((g) => g.left)), kind = pick(kinds.filter((k) => !game.goals.some((g) => g.kind === k)))
    if (!goal) return
    const was = goal.kind
    goal.kind = kind
    game.on('whim', 3.5, { was, kind })
  }
  step(dt) {
    const { game, pair, cat, ring } = this, { cells } = game
    if (ring && !game.paused && (game.over || (ring.t += dt) > RING)) (this.ring = null), game.on('hungup', ring.x, ring)
    if (cat && (game.over || !cells.includes(cat.b) || cat.b.group || !isTenant(cat.b))) {
      if (cat.b.group?.kind >= 0 && !game.over) this.earn(this.tip, cat.b.cx, cat.b.cy)
      this.shoo()
    }
    if (pair) {
      const { a, b } = pair, i = cells.indexOf(a), j = cells.indexOf(b)
      pair.t += dt
      if (i < 0 || j < 0 || !isTenant(a) || !isTenant(b) || game.over) {
        this.pair = null
        game.on('jilted', a.cx, i < 0 ? b : a)
      } else if (adjacent(i, j) && game.settled(a) && game.settled(b)) {
        this.pair = null
        game.on('kiss', (a.cx + b.cx) / 2, { a, b })
        const far = (o) => Math.hypot(o.hx - (a.hx + b.hx) / 2, o.hy - (a.hy + b.hy) / 2)
        // It is catching: both families are swept off their feet.
        game.strike(game.idle().filter((o) => o.kind === a.kind || o.kind === b.kind).sort((p, q) => far(p) - far(q)), (o) => 0.13 * far(o), 0.7)
      }
    }
    if (this.twist === 'belt') this.ride(dt)
    this.fuss(dt)
    if (!this.rung && game.time < 9 && game.ticking && this.has('cuckoo')) (this.rung = true), game.earn(8), this.use('cuckoo', 5.5, 1)
    if (this.moves <= 0 && game.ticking && game.calm > 0.3) {
      let what
      do what = this.draw('deck', things)
      while (what === 'cat' && game.level < 2)
      this.moves = this.start(what) ? 4 + Math.floor(Math.random() * 3) : 1
    }
  }
  // True if the bag is gone.
  burn(b) {
    if (b.rot < EMBERS || !this.has('fire')) return false
    this.use('fire', b.cx, b.cy)
    this.game.clean(b)
    return true
  }

  // ---- as plain data
  save() {
    const { owned, spent, deck, odds, moves, twist, boss, free, kin, bribes, fed, rung, shop, post, cat, pair, game } = this, at = (b) => game.cells.indexOf(b)
    return { owned, spent, deck, odds, moves, twist, boss, free, kin, bribes, fed, rung, shop, post, belt: [this.belt.row, this.belt.way], cat: cat && [at(cat.b), cat.seats], pair: pair && [at(pair.a), at(pair.b)] }
  }
  restore({ belt: [line, way], cat, pair, ...rest }) {
    const { cells } = this.game
    Object.assign(this, rest)
    Object.assign(this.belt, { row: line, way })
    this.cat = cat && cells[cat[0]] ? { b: cells[cat[0]], seats: cat[1] } : null
    this.pair = pair && cells[pair[0]] && cells[pair[1]] ? { a: cells[pair[0]], b: cells[pair[1]], t: 0 } : null
  }
}
