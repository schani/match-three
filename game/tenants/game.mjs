// The Tenants' rules on top of the soft board: rent, the Landlord's watch and his hand, queues, staged bursts and guests.
import { Board } from './board.mjs'
import { N, NONE, WALL, deal, hasOption, lines, options, swapped } from './grid.mjs'
import { Body, area, rests, tune } from './soft.mjs'
import { COUNT, adjacent, col, row } from '../engine.mjs'
import { FIRST, kinds } from './families.mjs'
import { BAG, BUST, GIFT, guests, isBag, isBust, isGift, isGuest, isTenant, isWall } from './guests.mjs'
import { powers } from './powers.mjs'
import { Surprises } from './surprises.mjs'

export { N, options }
export const HOUR = 45 // seconds once around the watch
const HURRY = 0.15 // how much faster it runs with every lease
const ease = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t)), rand = (a, b) => a + Math.random() * (b - a)
const any = () => Math.floor(Math.random() * FIRST), pick = (l) => l[Math.floor(Math.random() * l.length)]
const CROWD = 7 // guests at a time
const GRACE = 4 // seconds to go on once the bill is paid
const EXTRA = 2 // owed on top for everyone he gets
const BUSTS = 9 // busts at a time
const BAGS = 5 // bags of rubbish at a time
export const ROT = 6 // moves until a bag spills over
const FLIGHT = 0.75 // seconds a bag is in the air
const CHEW = 2.1 // seconds between a tenant's end and his bust
const MOUTH = [3.5, -1.1]
// Every rent paid lets the player pick one of two guests, the simple ones first.
const TIERS = [['bruno'], ['achoo', 'donna', 'babushka', 'baloney'], ['gulp', 'octavia', 'leon', 'gramps'], ['watt', 'pym', 'lou', 'disco']]
const bench = () => TIERS.flatMap((tier) => tier.map((id) => FIRST + guests.findIndex((g) => g.id === id)).sort(() => Math.random() - 0.5))
const around = (i) => [i - 1, i + 1, i - N, i + N].filter((j) => adjacent(i, j))

export class Game extends Board {
  constructor(on) {
    super(on)
    this.spray = { n: 0 }
    this.pairs = false
    this.clock = 0
    this.luck = 0 // bursts nobody's hand made since the house last stood still
    this.waves = [] // shocks on their way through the house
    this.taken = [] // on their way into his mouth
    this.owing = [] // busts to come: { x: column, was: who he ate }
    this.thrown = [] // rubbish in the air: { b: who will be under it, from: [x, y], t: 0 … 1 }
    this.paused = false
    this.line = Array.from({ length: N }, () => [any(), any(), any()]) // next up, per column
    this.source = null // where new tenants come from: column => { x, y, vx, vy, size, wait }
    this.level = 0
    this.over = 0
    this.acts = [] // guests at work
    this.odd = new Surprises(this)
    this.hire()
    this.open()
    // The first tenants are nearly home when the curtain rises.
    this.fall()
    for (const b of this.world.bodies) {
      const down = 0.7 * (b.hy - b.cy)
      for (let i = 1; i < b.x.length; i += 2) b.x[i] += down
      b.measure()
    }
  }
  // Every family, no line yet, at least one move. Busts are at the bottom of their columns by then.
  deal() {
    const tall = Array(N).fill(0)
    this.cells.forEach((b, i) => b && isWall(b) && tall[col(i)]++)
    const g = (this.next = deal(() => this.anyone(), tall))
    // Walled in: somebody comes to help.
    if (!hasOption(g)) g[pick(g.flatMap((k, i) => (k === WALL ? [] : [i])))] = pick(this.crew)
  }
  // One family has everybody over: every third is one of them.
  anyone() {
    return this.odd?.twist === 'reunion' && Math.random() < 0.22 ? this.odd.kin : any()
  }
  // What is left to spend. The score counts everything ever earned.
  get money() {
    return this.score - this.odd.spent
  }
  // crew: the guests who may drop in so far. bench: those still to be offered.
  hire() {
    this.bench = bench()
    this.crew = this.bench.splice(0, 1)
    this.offer = null // { kinds: [one, other] } until the player has picked
  }
  open() {
    this.level++
    this.time = Math.max(24, HOUR - 3 * (this.level - 1))
    this.waiting = true // his watch starts with the first move
    this.nap = 0 // seconds he sleeps
    this.grace = GRACE
    this.idling = 0
    this.reach = null // his hand: { b, t, hold }
    this.itch = 6 // seconds until he wants somebody
    this.odd.lease()
    const owed = [...kinds].sort(() => Math.random() - 0.5).slice(0, 3).sort()
    this.goals = owed.map((kind) => ({ kind, left: Math.round((10 + 3.5 * (this.level - 1) + Math.floor(Math.random() * 3)) * (this.odd.boss ? 1.2 : 1)) }))
    if (this.level < 2) return
    const old = [...this.crew].sort(() => Math.random() - 0.5)
    this.offer = { kinds: [...this.bench.slice(0, 2), ...old].slice(0, 2) }
    this.odd.stock()
    this.on('offer', 3.5, this.offer)
  }
  take(dest) {
    if (this.next) return this.next[dest]
    const bust = this.owing.findIndex((q) => q.x === col(dest))
    if (bust >= 0) return (this.was = this.owing.splice(bust, 1)[0].was), BUST
    if (this.odd.post) return this.odd.post--, (this.was = any()), GIFT
    const line = this.line[col(dest)]
    line.push(this.anyone())
    return line.shift()
  }
  spawn(dest, high) {
    const pour = this.next, b = super.spawn(dest, high)
    this.dress(b)
    if (isGuest(b)) this.on('guest', b.cx, b)
    if (isBust(b) || isGift(b)) (b.was = this.was), this.untie(b)
    if (!pour) this.odd.lucky(b)
    if (this.source && !pour) {
      this.world.bodies.pop()
      b.src = this.source(col(dest), this.cells.filter((c) => c?.src).length)
      b.wait = isBust(b) ? CHEW : b.src.wait
    }
    return b
  }
  launch(b) {
    const { x, y, vx, vy, size } = b.src, turn = Math.random() - 0.5
    for (let i = 0; i < b.x.length; i += 2) {
      b.x[i] = x + size * (b.q[i] - turn * b.q[i + 1])
      b.x[i + 1] = y + size * (b.q[i + 1] + turn * b.q[i])
      b.v[i] = vx
      b.v[i + 1] = vy
    }
    b.size = size
    b.src = null
    b.measure()
    this.world.bodies.push(b)
    this.on('launch', x, b)
  }
  // Nobody is built quite like the next one. Area stays the same.
  dress(b) {
    const q = rests[b.kind], wide = 1 + 0.16 * (Math.random() - 0.5)
    b.q = isTenant(b) ? q.map((v, i) => (i % 2 ? v / wide : v * wide)) : q
    b.rest = area(b.q)
    b.build = isTenant(b) ? 0.92 + 0.13 * Math.random() : 1.06
  }
  turn(b, kind) {
    b.gold = 0
    b.kind = kind
    b.seed = Math.random()
    b.mind = b.kept = null
    this.dress(b)
  }
  queue() {
    const { cells, world } = this, bodies = world.bodies
    for (let i = cells.length - 1; i >= 0; i--) {
      const b = cells[i], low = cells[i + N]
      if (!b) continue
      // One at a time through each opening, lowest floor first.
      if (b.src) {
        if (!b.wait && !low?.src) {
          const sx = b.src.x, sy = b.src.y, r = 0.36 + 0.42 * b.src.size, r2 = r * r
          let blocked = false
          for (let k = 0; k < bodies.length; k++) {
            const dx = bodies[k].cx - sx, dy = bodies[k].cy - sy
            if (dx * dx + dy * dy < r2) {
              blocked = true
              break
            }
          }
          if (!blocked) this.launch(b)
        }
      } else if (low && !low.src && b.air && low.air && !b.group && !low.group && !b.partner && !low.partner && b.cy > low.cy + 0.05) {
        // Two who cannot pass each other trade floors.
        cells[i] = low
        cells[i + N] = b
      }
    }
  }
  // Whoever comes no closer to his room, wedged or lying on top of others, squeezes through.
  unjam(dt) {
    const cells = this.cells
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      if (!b || b.group || b.partner || b.src || b.wait || b.pull) continue
      // Whoever stands on somebody still on his way is not stuck, he waits. Pushing would only drive him into the one below.
      const o = cells[i + N]
      if (!b.thin && o && !o.group && !o.partner && !isWall(o) && (o.src || (o.cy < o.hy - 0.12 && o.cy > b.cy))) {
        if (b.jam > 0.5) this.untie(b)
        b.jam = 0
        b.room = -1
        continue
      }
      const dx = b.cx - b.hx, dy = b.cy - b.hy, far2 = dx * dx + dy * dy
      if (far2 < 0.04 && b.vx * b.vx + b.vy * b.vy < 9) {
        // Solid again only once all the way home, or he is pushed straight back out.
        if (b.jam > 0.5) {
          if (far2 > 0.0049) continue
          this.untie(b)
        }
        b.jam = 0
        b.room = -1
      } else {
        const far = Math.sqrt(far2)
        if (b.room !== i || far < b.best - 0.05) {
          b.room = i
          b.best = far
        } else if ((b.jam += b.jam < 0.5 && b.vx * b.vx + b.vy * b.vy > 9 ? dt / 10 : dt) > 0.5) { // in full flight nobody is stuck
          b.grip = 5
          b.thin = b.jam > 1
        }
      }
    }
  }
  // Nobody moves once the hour is over. After the bill is paid, the combo that did it may still run: a few seconds more.
  get playing() {
    return !this.offer && !this.odd.shop && (this.free || (!!this.time && !this.over && !!this.grace))
  }
  // Marble stays where it is.
  ready(i) {
    return super.ready(i) && !this.blocked(this.cells[i])
  }
  blocked(b) {
    return isWall(b) || this.odd.holds(b)
  }
  // Moves with two who can be moved.
  ways(settled) {
    return options(this.kinds(settled)).filter(({ a, b }) => this.ready(a) && this.ready(b))
  }
  begin(i, j, side) {
    const swap = this.playing ? super.begin(i, j, side) : null
    return swap && Object.assign(swap, { plan: this.plan(i, j) })
  }
  // What a swap would burst: [{ kind, n }].
  plan(i, j) {
    const kinds = this.after(i, j)
    return lines(kinds).filter(({ cells }) => cells.includes(i) || cells.includes(j)).map(({ cells }) => ({ kind: kinds[cells[0]], n: cells.length }))
  }
  // The largest match one move could make of each family.
  ripe() {
    const most = kinds.map(() => 0)
    for (const { a, b } of this.ways(true)) for (const { kind, n } of this.plan(a, b)) most[kind] = Math.max(most[kind], n)
    return most
  }
  // The best a tenant could do from where he is.
  plans(i) {
    return isTenant(this.cells[i]) ? around(i).flatMap((j) => (this.cells[j] && isTenant(this.cells[j]) ? this.plan(i, j) : [])) : []
  }
  release(swap, go) {
    const was = swap.state
    if (was === 'drag' && this.playing) swap.plan = this.plan(swap.i, swap.j)
    super.release(swap, go && this.playing)
    if (was === 'drag' && swap.state === 'go') this.spend()
  }
  spend() {
    this.odd.moved(this.waiting)
    this.waiting = false
    this.idling = 0
    for (const b of this.bags()) b.rot++
  }

  // ---- the Landlord
  // His watch runs while the player thinks, not while things burst.
  get ticking() {
    return !!this.calm && !this.waiting && !this.free && !this.paused && !this.over && !this.acts.length && !this.paid()
  }
  earn(seconds) {
    if (!this.over) this.time = Math.min(HOUR, this.time + seconds)
  }
  // Somebody helped himself: to the hour, though never to its last seconds, or to the rent money.
  rob({ time = 0, debt = 0 }) {
    const goal = pick(this.goals.filter((g) => g.left))
    if (this.over || !goal) return
    this.time = Math.min(this.time, Math.max(5, this.time - time))
    goal.left += debt
    this.on('robbed', 3.5, { kind: goal.kind, more: debt })
  }
  // Whoever beats you in the street also throws his rubbish into the house, from x, y.
  litter(x, y) {
    const b = this.bags().length + this.thrown.length < BAGS && this.victim()
    if (!b) return
    this.thrown.push({ b, from: [x, y], t: 0 })
    this.on('throw', x, b)
  }
  // A tenant who can be buried; rather not next to other rubbish.
  victim(among = this.cells.filter((_, i) => row(i) > 1)) {
    const list = among.filter((b) => b && isTenant(b) && this.settled(b) && !b.fuse && b !== this.reach?.b && !this.odd.holds(b) && !this.thrown.some((q) => q.b === b))
    return pick(list.filter((b) => !around(this.cells.indexOf(b)).some((i) => this.cells[i] && isBag(this.cells[i])))) || pick(list)
  }
  bury(b) {
    b.was = b.kind
    this.turn(b, BAG)
    this.untie(b)
    b.rot = 0
  }
  // A match right beside it: out comes whoever was under it.
  clean(b) {
    this.turn(b, b.was)
    this.untie(b)
    this.on('clean', b.cx, b)
  }
  rubbish(dt) {
    if (this.thrown.length)
      this.thrown = this.thrown.filter((q) => {
        if ((q.t += dt / FLIGHT) < 1) return true
        const b = this.cells.includes(q.b) && isTenant(q.b) && this.settled(q.b) && q.b !== this.reach?.b ? q.b : this.victim()
        if (b && !this.over && !this.paid()) this.bury(b), this.on('bury', b.cx, b)
      })
    // Full bags spill once everything has come to rest: the last move can still save the neighbors.
    if (!(this.calm > 0.35) || this.over || this.offer || this.paid()) return
    for (const b of this.bags()) {
      if (!this.settled(b) || this.odd.burn(b) || b.rot < ROT) continue
      const o = this.bags().length < BAGS && this.victim(around(this.cells.indexOf(b)).map((i) => this.cells[i]))
      b.rot = o ? 0 : ROT - 1
      if (o) this.bury(o), this.on('spill', o.cx, { b, o })
    }
  }
  // Nothing hurries while he sleeps.
  doze(seconds) {
    this.nap = Math.max(this.nap, seconds)
    this.drop()
  }
  watch(dt) {
    if (!this.ticking) return
    if (this.nap) return void (this.nap = Math.max(0, this.nap - dt))
    this.time = Math.max(0, this.time - dt * (1 + HURRY * (this.level - 1)))
    if ((this.idling += dt) > 7) {
      this.idling = 4.6
      this.nudge(pick(this.ways(true)))
    }
    if (this.reach) this.reach.t += dt / this.reach.hold
    else if ((this.itch -= dt) <= 0 && !this.grope()) this.itch = 1.5
  }
  // He wants somebody who owes him, on a high floor, and only where a single move can stop him.
  grope() {
    const kinds = this.kinds(true), owed = this.goals.filter((g) => g.left).map((g) => g.kind), prey = new Set()
    for (const { a, b } of this.ways(true)) {
      for (const { cells } of lines(swapped(kinds, a, b))) for (const c of cells) for (const i of [c, ...around(c)]) if (row(i) < Math.min(5, 2 + this.level) && i !== a && i !== b && owed.includes(kinds[i])) prey.add(i)
    }
    const b = this.cells[pick([...prey])]
    if (!b) return false
    this.reach = { b, t: 0, hold: Math.max(4.5, 8.5 - 0.5 * this.level), burn: this.odd.has('stove') && this.odd.burns++ % 2 === 0 }
    this.on('reach', b.cx, this.reach)
    return true
  }
  // Empty-handed.
  drop() {
    this.reach = null
    this.itch = Math.max(3, rand(7, 10) - 0.5 * this.level) * (this.odd.boss ? 0.5 : 1)
  }
  grasp() {
    const { reach: r } = this
    if (!r) return
    const { b } = r, idx = this.cells.indexOf(b)
    if (idx < 0) return this.slap()
    if (this.odd.has('fridge') && !this.odd.fed && r.t > 0.4) return this.drop(), (this.odd.fed = true), this.odd.use('fridge', b.cx, b.cy), this.on('fed', b.cx, b)
    if (r.burn && r.t > 0.6) return this.odd.use('stove', b.cx, b.cy), this.slap()
    if (r.t < 1 || b.group || b.partner || !this.settled(b)) return
    // The cat does not share.
    if (this.odd.holds(b)) return this.on('scratch', b.cx, b), this.slap()
    this.drop()
    this.cells[idx] = null
    if (this.busts().length + this.owing.length < BUSTS) this.owing.push({ x: col(idx), was: b.kind })
    this.swallow(b)
    const goal = this.goals.find((g) => g.kind === b.kind && g.left)
    if (goal) goal.left += EXTRA
    this.on('snatch', b.cx, { b, more: goal ? EXTRA : 0 })
  }
  slap() {
    const { b } = this.reach
    this.drop()
    this.earn(3)
    this.on('ouch', b.cx, b)
  }
  // Up and into his mouth.
  swallow(b, wait = 0) {
    b.group = { id: 'taken', phase: 'up', still: true, b, t: -wait, from: [b.hx, b.hy] }
    b.partner = null
    this.taken.push(b)
  }
  digest(dt) {
    const taken = this.taken
    if (!taken.length) return
    let w = 0
    for (let i = 0; i < taken.length; i++) {
      const b = taken[i], g = b.group
      g.t += dt / 0.8
      if (g.t < 0) {
        taken[w++] = b
        continue
      }
      const e = ease(g.t)
      b.thin = true
      b.grip = 6
      b.hx = g.from[0] + (MOUTH[0] - g.from[0]) * e + 0.05 * Math.sin(g.t * 40)
      b.hy = g.from[1] + (MOUTH[1] - g.from[1]) * e * e
      b.size = 1 - 0.7 * g.t ** 3
      if (g.t < 1.05) {
        taken[w++] = b
        continue
      }
      const bodies = this.world.bodies, bi = bodies.indexOf(b)
      if (bi >= 0) bodies.splice(bi, 1)
      this.on('gulp', b.cx, b)
    }
    taken.length = w
  }
  // Two who should trade places lean toward each other.
  nudge(move) {
    if (!move) return
    const [a, b] = [this.cells[move.a], this.cells[move.b]]
    this.push(a, 2.6 * (b.hx - a.hx), 2.6 * (b.hy - a.hy))
    this.push(b, 2.6 * (a.hx - b.hx), 2.6 * (a.hy - b.hy))
    this.on('nudge', a.cx, [a, b])
  }
  push(b, vx, vy) {
    if (isBust(b)) return
    for (let i = 0; i < b.v.length; i += 2) (b.v[i] += vx), (b.v[i + 1] += vy)
  }
  // Who would go along if this tenant moved one door.
  friends(i) {
    const kinds = this.kinds(), all = new Set()
    for (const j of around(i)) {
      if (kinds[j] === WALL) continue
      for (const { cells } of lines(swapped(kinds, i, j))) if (cells.includes(i) || cells.includes(j)) for (const c of cells) if (c !== i && c !== j) all.add(this.cells[c])
    }
    return [...all]
  }

  // ---- guests
  guests() {
    return this.cells.filter((b) => b && isGuest(b))
  }
  busts() {
    return this.cells.filter((b) => b && isBust(b))
  }
  bags() {
    return this.cells.filter((b) => b && isBag(b))
  }
  walls() {
    return this.cells.filter((b) => b && isWall(b))
  }
  paid() {
    const g = this.goals
    for (let i = 0; i < g.length; i++) if (g[i].left) return false
    return true
  }
  // Everybody with nothing going on.
  idle() {
    return this.cells.filter((b) => b && !b.group && !b.partner && !b.src && !b.fuse)
  }
  kindOf(b) {
    return !b ? NONE : isWall(b) ? WALL : isTenant(b) ? b.kind : NONE
  }
  valid(a, b) {
    return isGuest(this.cells[a]) || isGuest(this.cells[b]) || this.odd.loves(this.cells[a]) || this.odd.loves(this.cells[b]) || super.valid(a, b)
  }
  stuck() {
    const cells = this.cells
    for (let i = 0; i < COUNT; i++) if (cells[i] && isGuest(cells[i])) return false
    return this.odd.cat ? !this.free && !this.ways().length : super.stuck()
  }
  // The color that helps most.
  wanted(not) {
    const n = kinds.map(() => 0)
    for (const b of this.idle()) if (isTenant(b)) n[b.kind]++
    for (const g of this.goals) if (g.left && n[g.kind]) n[g.kind] += 50
    if (not !== undefined) n[not] = -1
    return n.indexOf(Math.max(...n))
  }
  // A tap sends a guest to work; so does a swap.
  call(b) {
    if (!isGuest(b) || b.group || b.partner || b.src || this.over || !this.playing) return false
    this.spend()
    this.go(b)
    return true
  }
  move(swap, dt) {
    super.move(swap, dt)
    if (swap.state !== 'go' || swap.s < 1) return
    const { a, b } = swap, two = [a, b].filter(isGuest)
    // Whatever these two burst within a second is the player's doing.
    if (!two.length) a.move = b.move = { at: this.clock, groups: [], most: swap.plan.length }
    if (two.length > 1) two.forEach((o) => this.go(o, this.wanted(), 2))
    else if (two.length) this.go(two[0], (two[0] === a ? b : a).kind)
  }
  go(b, kind = this.wanted(), k = 1) {
    const { id } = guests[b.kind - FIRST], act = { id, b, k, kind, t: 0, list: [], still: true, x: b.hx, y: b.hy }
    this.grab(act, [b])
    b.fuse = 0
    act.run = powers[id](this, act)
    this.acts.push(act)
    this.on('act', b.cx, act)
    return act
  }
  cue(act, name, x = act.b.cx, y = act.b.cy) {
    act.phase = name
    act.since = act.t
    this.on('cue', x, { act, name, x, y })
  }
  // An act owns its tenants until it lets go of them.
  grab(act, list) {
    for (const b of list) {
      b.group = act
      b.at = [b.hx, b.hy]
      act.list.push(b)
    }
  }
  untie(b) {
    b.group = null
    b.thin = b.shock = false
    b.grip = isWall(b) ? 2.5 : 1
  }
  // Out of the room, still in the house.
  lift(act, b) {
    this.cells = this.cells.map((o) => (o === b ? null : o))
    b.thin = true
    b.grip = 4
  }
  leave(b) {
    this.cells = this.cells.map((o) => (o === b ? null : o))
    this.world.bodies = this.world.bodies.filter((o) => o !== b)
  }
  eat(b) {
    this.leave(b)
    b.group = null
    this.pay(b.kind, [b])
    this.score += this.worth(1)
  }
  // Dollars. A long chain pays well, but not without end.
  worth(n) {
    return n * 2 * Math.min(5, Math.max(1, this.chain)) * (this.odd.has('washer') ? 1.5 : 1)
  }
  // b takes over the room of o.
  house(b, o) {
    const i = this.cells.indexOf(o)
    this.leave(o)
    this.cells[i] = b
    this.untie(b)
  }
  born(kind, x, y, i) {
    const b = new Body(kind, x, y)
    this.dress(b)
    b.size = 0.25
    b.hx = col(i) + 0.5
    b.hy = row(i) + 0.5
    this.cells[i] = b
    this.world.bodies.push(b)
    this.on('guest', x, b)
  }
  // The player has picked. The other one goes to the end of the bench.
  choose(i, x = 3.5, y = 3.5, size = 1) {
    const { kinds } = this.offer, kind = kinds[i], other = kinds[1 - i], waits = this.bench.includes(other)
    this.offer = this.odd.shop = null
    this.bench = this.bench.filter((k) => !kinds.includes(k))
    if (waits) this.bench.push(other)
    if (!this.crew.includes(kind)) this.crew.push(kind)
    this.debut(kind, x, y, size)
  }
  // Somebody new, straight from the stage. He has no room yet; the act finds him one.
  debut(kind, x, y, size) {
    const b = new Body(kind, x, y), act = { id: 'debut', b, t: 0, list: [], still: true }
    this.dress(b)
    b.size = size
    b.thin = true
    b.grip = 4
    this.world.bodies.push(b)
    this.grab(act, [b])
    act.run = powers.debut(this, act)
    this.acts.push(act)
  }
  invite(kind) {
    const list = this.idle().filter((b) => this.odd.plain(b)), inner = list.filter((b) => Math.abs(b.hx - 3.5) < 2.2 && Math.abs(b.hy - 3.5) < 2.2), b = pick(inner.length ? inner : list)
    if (!b || this.over || this.offer || this.guests().length >= CROWD) return false
    this.turn(b, kind)
    b.size = 0.4
    this.on('guest', b.cx, b)
    return true
  }
  work(dt) {
    const acts = this.acts
    if (acts.length) {
      const list = acts.length === 1 ? acts : [...acts]
      for (let i = 0; i < list.length; i++) {
        const act = list[i]
        act.t += dt
        if (!act.run.next(dt).done) continue
        acts.splice(acts.indexOf(act), 1)
        if (act.b.group === act) {
          this.leave(act.b)
          this.on('bye', act.b.cx, act)
        }
        for (const b of act.list) if (b.group === act) this.untie(b)
      }
    }
    // Guests caught in a burst go off too.
    const cells = this.cells
    for (let i = 0; i < COUNT; i++) {
      const b = cells[i]
      if (!b || !b.fuse || b.group || b.partner) continue
      this.calm = 0
      if ((b.fuse -= dt) <= 0) this.go(b)
    }
    if (acts.length) this.calm = 0
  }

  update(dt) {
    this.clock += dt
    super.update(dt)
    this.work(dt)
    this.queue()
    this.unjam(dt)
    this.ripple(dt)
    this.watch(dt)
    this.grasp()
    this.digest(dt)
    this.rubbish(dt)
    this.odd.step(dt)
    if (this.luck && !this.groups.length && !this.acts.length && this.cells.every((b) => b && !b.fuse && this.settled(b)) && !lines(this.kinds(true)).length) this.luck = 0
    // Nobody holds up the end.
    if (!this.playing) for (const s of this.swaps) if (s.state === 'drag') super.release(s, false)
    const done = this.paid()
    this.grace = done ? Math.max(0, this.grace - dt) : GRACE
    if (this.over) {
      this.over -= dt
      if (this.over > 0 || (done && (this.calm < 0.3 || (this.calm < 3 && !this.cells.every((b) => this.settled(b)))))) return
      // Paid up, the tenants stay. Otherwise it is over until restart().
      this.over = done ? 0 : Infinity
      done ? this.open() : (this.odd.bequeath(), this.on('end', 3.5, this))
    } else if ((done || !this.time) && this.calm > 0.5 && !this.swaps.length && !this.taken.length) {
      const cells = this.cells
      for (let i = 0; i < COUNT; i++) {
        const b = cells[i]
        if (!b || b.src || (this.calm <= 3 && !this.settled(b))) return
      }
      // Whoever is still visiting goes off before the bill is settled.
      const [last] = this.guests()
      if (last) return void this.go(last)
      this.drop()
      this.over = done ? 2.6 : 3.4
      this.score += 5 * Math.round(this.time)
      this.on(done ? 'win' : 'lose', 3.5, this)
      // A clean house for whoever pays.
      if (done) this.strike(this.walls(), 0.13, 0.5)
      else for (const b of cells) this.swallow(b, 0.9 + 0.17 * row(cells.indexOf(b)) + rand(0, 0.25))
    }
  }
  restart() {
    this.score = this.level = this.chain = this.luck = this.over = 0
    this.cells.fill(null)
    for (const k of ['groups', 'swaps', 'acts', 'waves', 'taken', 'owing', 'thrown']) this[k] = []
    this.world.bodies = []
    this.odd.reset()
    this.hire()
    this.deal()
    this.open()
    this.on('restart', 3.5, this)
  }
  // The game as plain data, to go on with later. Null before the first match and between two leases.
  // Whoever was about to burst is still in line and will do so again; bags in the air have landed.
  save() {
    if ((!this.score && !this.offer) || this.over || (this.paid() && !this.offer)) return null
    const { level, score, time, nap, waiting, goals, crew, bench, offer, owing } = this
    // Out of their rooms: just picked, or at work.
    const guests = this.acts.filter(({ b }) => !this.cells.includes(b)).map(({ b }) => b.kind)
    const cells = this.cells.map((b) => {
      if (!b) return { kind: any(), seed: Math.random() }
      const { kind, seed, was, rot, gold } = b
      return isTenant(b) && this.thrown.some((q) => q.b === b) ? { kind: BAG, seed, was: kind, rot: 0 } : { kind, seed, was, rot, gold, hit: b.fuse || (this.groups.includes(b.group) && !b.group.match) ? 1 : undefined }
    })
    return { v: 1, level, score, time, nap, waiting, goals, crew, bench, offer, owing, guests, cells, odd: this.odd.save() }
  }
  restore({ v, cells, guests = [], odd, ...rest }) {
    if (v !== 1) return false
    Object.assign(this, rest)
    this.cells = cells.map(({ hit, ...q }, i) => {
      const b = new Body(q.kind, col(i) + 0.5, row(i) + 0.5)
      this.dress(b)
      return Object.assign(b, q, { size: b.build })
    })
    this.world.bodies = [...this.cells]
    this.strike(this.cells.filter((_, i) => cells[i].hit))
    for (const kind of guests) this.debut(kind, 3.5, 3.5, 1)
    if (odd) this.odd.restore(odd)
    if (this.odd.shop) this.on('shop', 3.5, this.odd.shop)
    if (this.offer) this.on('offer', 3.5, this.offer)
    return true
  }
  fuse(list) {
    const group = super.fuse(list)
    this.credit(group, list)
    return group
  }
  // The player's own doing?
  credit(group, list) {
    const move = !group.move && list.find((b) => b.move && this.clock - b.move.at < 1 && b.move.groups.length < b.move.most)?.move
    if (move) (group.move = move), move.groups.push(group)
  }
  join(group, list, others) {
    // What belongs to one move of the player's cannot count for another.
    for (const o of others) if (o.move) {
      const { move } = o, ours = (group.move ??= move) === move
      move.groups = move.groups.filter((q) => q !== o && q !== group)
      if (ours) move.groups.push(group)
      if (move.pick === o) move.pick = ours ? group : undefined
    }
    super.join(group, list, others)
    this.credit(group, list)
  }
  // A shock takes its time: near tenants first, the far side of the house last.
  ripple(dt) {
    const waves = this.waves
    if (!waves.length) return
    const bodies = this.world.bodies
    let w = 0
    for (let i = 0; i < waves.length; i++) {
      const q = waves[i], from = q.r
      q.r += 13 * dt
      const from2 = from * from, r2 = q.r * q.r
      for (let j = 0; j < bodies.length; j++) {
        const b = bodies[j]
        if (b.group || b.partner) continue
        const dx = b.cx - q.x, dy = b.cy - q.y, d2 = dx * dx + dy * dy
        if (d2 < from2 || d2 >= r2) continue
        const d = Math.sqrt(d2)
        const k = (q.power * Math.exp(-0.36 * d)) / (d + 1e-6)
        this.push(b, dx * k, dy * k)
      }
      if (q.r < 9) waves[w++] = q
    }
    waves.length = w
  }
  // Fuse into one creature, hold its breath, swell until the skin gives.
  brew(g) {
    const { t } = g, one = g.list.length === 1
    // Marble trembles, then breaks.
    if (g.kind === BUST) return void (g.list[0].hx = g.x + 0.05 * Math.max(0, t) * Math.sin(t * 160))
    const pull = 0.62 * ease(t / 0.55), breath = Math.sin(Math.PI * Math.min(1, t / 0.6)), swell = ease((t - 0.5) / 0.5)
    const quake = 0.05 * Math.max(0, t - 0.55) * Math.sin(t * 160)
    for (const b of g.list) {
      b.hx = b.from[0] + (g.x - b.from[0]) * pull + quake
      b.hy = b.from[1] + (g.y - b.from[1]) * pull
      b.size = 1 - 0.07 * breath + (one ? 0.36 : 0.4) * swell
    }
  }
  pop(g) {
    const n = g.list.length, rooms = g.list.map((b) => this.cells.indexOf(b)).filter((i) => i >= 0), { reach } = this
    for (const b of g.list) b.burst = true
    this.chain = Math.max(1, this.chain)
    if (!g.swept) this.pay(g.kind, g.list)
    super.pop(g)
    this.waves.push({ x: g.x, y: g.y, r: 0.4, power: 7 * tune.blast * Math.sqrt(n / 3) })
    // Under his fingers.
    if (reach && reach === this.reach && rooms.some((i) => around(i).some((j) => this.cells[j] === reach.b))) this.slap()
    // What a guest brings together also cracks the marble around it.
    if (g.work) this.strike(this.walls().filter((b) => Math.hypot(b.hx - g.x, b.hy - g.y) < 2.1), 0.08, 0.1)
    if (n > 2) for (const b of new Set(rooms.flatMap(around).map((i) => this.cells[i]))) if (b && !b.group) isBag(b) ? this.clean(b) : isGift(b) && !b.src && this.odd.unwrap(b)
    this.odd.popped(g, rooms)
    // Four at once, or a long chain, make room for a guest until the lease is up.
    const long = n > 2 && !g.move && !g.work && ++this.luck === this.odd.long, many = n > 6 ? 3 : n > 4 ? 2 : +(n > 3 || long), some = many && many + this.odd.has('mirror')
    if (!some || g.work || !this.time || this.paid()) return
    const far = (i) => Math.hypot(col(i) + 0.5 - g.x, row(i) + 0.5 - g.y)
    if (this.odd.has('mirror') && n > 3) this.odd.use('mirror', g.x, g.y)
    if (this.odd.has('piano') && long) this.odd.use('piano', g.x, g.y)
    for (const i of rooms.sort((a, b) => far(a) - far(b)).slice(0, some)) if (this.guests().length < CROWD) this.born(pick(this.crew), g.x, g.y, i)
  }
  // from: who pays. Returns how many still owed something.
  pay(kind, from) {
    const goal = this.goals.find((q) => q.kind === kind), list = from.slice(0, this.over ? 0 : goal?.left || 0)
    if (!list.length) return 0
    goal.left -= list.length
    this.on('pay', list[0].cx, { kind, list })
    return list.length
  }
  // Somebody else picks up part of the bill, from x, y.
  rebate(n, x, y) {
    for (const g of this.goals) this.pay(g.kind, Array.from({ length: n }, () => ({ cx: x + rand(-0.8, 0.8), cy: y, seed: Math.random() })))
  }
  // Burst tenants one by one, evenly spaced or as told. Guests go off instead.
  strike(list, delay = 0.05, lead = 0.35, act = null) {
    list.forEach((b, n) => {
      if (!b || b.partner || b.src || (b.group && b.group !== act) || !this.cells.includes(b)) return
      const wait = lead + (typeof delay === 'number' ? delay * n : delay(b, n))
      this.untie(b)
      if (isGuest(b)) return void (b.fuse ||= wait + 0.15)
      const g = { list: [b], t: 1 - wait / tune.melt, kind: b.kind, x: b.hx, y: b.hy }
      b.group = g
      b.from = [b.hx, b.hy]
      this.groups.push(g)
    })
    this.calm = 0
  }
  // The same by cells: tools, jars, burps.
  burst(cells, delay = (i, n) => n * 0.05, lead = 0.35) {
    this.strike(cells.map((i) => this.cells[i]), (b, n) => delay(cells[n], n), lead)
  }
  // Nobody can move: new tenants, no payment. Busts and rubbish stay.
  clear() {
    for (const b of this.guests()) this.turn(b, any())
    this.drop()
    super.clear(this.cells.filter((b) => !isWall(b)))
  }
  of(kind) {
    return this.cells.flatMap((b, i) => (b?.kind === kind ? [i] : []))
  }
  line7(i, across) {
    return Array.from({ length: N }, (_, k) => (across ? row(i) * N + k : k * N + col(i)))
  }
  around(i) {
    return this.cells.flatMap((_, j) => (Math.abs(col(i) - col(j)) < 2 && Math.abs(row(i) - row(j)) < 2 ? [j] : []))
  }
}
