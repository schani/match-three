// The street. A tenant is out for a walk, and somebody always wants something. The rules live in errands.mjs (Strangers).
import { TAU, badge, clamp, deep, drawTenant, ink, lettering, mix, oval, paper, print, star, text, white } from './draw.mjs'
import { Face, pick } from './rig.mjs'
import { kinds } from './families.mjs'
import { Strangers, foes } from './errands.mjs'
import { dim, shade } from './light.mjs'
import { gloves } from './limbs.mjs'
import { curve } from './wardrobe.mjs'
const { sin, cos, abs, min, max, exp, floor, PI } = Math, rand = (a, b) => a + Math.random() * (b - a)
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)), back = (t) => (t >= 1 ? 1 : 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2)
const red = '#d3203a', green = '#1c9a6c'

// What they say, and how they behave. still: keeps his distance. stays: does not run off with it. friend: takes nothing.
const manners = {
  raccoon: { say: 'Hand it over!' },
  rats: { say: 'Both, please!' },
  goose: { say: 'Any match! Quick!' },
  bull: { say: 'Not this color!', still: true },
  penguin: { say: 'Ice cream for…', still: true, stays: true, friend: true },
  dog: { say: 'Shhh! No matches!', still: true },
  pigeon: { say: 'One each!' },
  gorilla: { say: 'Four at once!' },
  weasel: { say: 'This one! Quick!', still: true, stays: true },
  mime: { say: 'Same color twice!' },
  toad: { say: 'Pick your luck!', still: true, stays: true, friend: true },
  vulture: { say: 'In this order!', stays: true },
  rhino: { say: 'Hit his weak color!' },
}
// Pavements, as parts of the picture's height, and lamps.
const scenes = { street: { foot: 0.735, lamps: [[0.266, 0.35], [0.772, 0.35]] }, alley: { foot: 0.75, lamps: [[0.766, 0.36]] }, park: { foot: 0.665, lamps: [] } }
const way = ['street', 'alley', 'street', 'park']
const cross = (c, x, y, r, w) => {
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(x - r, y - r)
  c.lineTo(x + r, y + r)
  c.moveTo(x + r, y - r)
  c.lineTo(x - r, y + r)
  c.strokeStyle = paper
  c.lineWidth = w * 1.9
  c.stroke()
  c.strokeStyle = '#d3203a'
  c.lineWidth = w
  c.stroke()
}
const lampRingR = [1.5, 0.85, 0.36], lampRingA = [0.13, 0.2, 0.55]
const heroOpt = { seed: 0 }, lootOpt = { fill: '', line: 0.24 }

export class Street {
  needs = ['street']
  crew = 3 // who goes down after a match, at most
  constructor(kit) {
    Object.assign(this, kit)
    this.job = new Strangers()
    this.view = this.job.view() // as far as anybody has arrived
    this.away = 0 // on their way down
    this.party = this.flop = 0 // seconds since he was beaten, or got his way
    this.places = []
    this.offer = [] // what the player's hand would burst: [{ kind, n }]
    this.tip = { kind: 0, n: 0, good: false }
    this.hero = { kind: pick(kinds), seed: Math.random(), face: new Face('whistle'), foot: 0, knock: 0, hop: 0 }
    this.road = 0 // walked so far, in pictures
    this.past = [] // whoever has had his turn
    this.scenes = {}
    this.loot = [] // on its way through the house
    this.sparks = []
    this.blows = [0, 0, 0]
    this.pace = 1
    this.wide = 390 // one picture
    this.stare = this.quiet = 0
    this.broke = false
    this.m = { ground: 0, room: 0, tight: false, k: 0, hero: 0, size: 0 }
    this.renew()
  }
  // Everything here that goes on the graphics card.
  get pictures() {
    return [...way, ...Object.keys(foes).map((id) => id + 0)]
  }
  renew() {
    if (this.cast) this.past.push(...this.cast.map((q) => ({ ...q, y: 0, turn: 0 })))
    this.cast = null
    this.gap = 1.6 // seconds until somebody comes
    this.near = 0 // how far he has come: 1 is face to face
    this.heat = 0
  }
  get asking() {
    return this.near >= 1 && !this.party && !this.flop
  }
  on(name, d) {
    // Moves made before he fell asleep do not wake him.
    if (name === 'pop' && (!this.asking || (this.job.rule === 'hush' && d.group.move?.at < this.since))) return
    if (name === 'win') this.hero.face.set('starry')
    const { move, list, kind } = d?.group || {}, { job } = this
    if (name !== 'pop' || !move) return
    move.pick ??= this.best(move.groups.map((g) => ({ g, kind: g.kind, n: g.list.length }))).g
    if (move.pick !== d.group || this.party || this.flop || job.done || job.lost) return
    const good = job.judge(kind, list.length) >= 0, place = job.take(kind, list.length), view = job.view(), last = min(this.crew, list.length) - 1
    list.slice(0, last + 1).forEach((b, i) => {
      this.away++
      this.boom.send({ kind, seed: b.seed, x: b.cx, y: b.cy, wait: 0.05 + i * 0.09, to: () => this.places[place] || this.places.at(-1), done: () => (this.away--, i === last && ((this.view = view), this.arrive(place, kind, b.seed, good))) })
    })
  }
  // One color per move: the one that fits best.
  best(list) {
    let m = null, best = -Infinity
    for (let i = 0; i < list.length; i++) {
      const q = list[i], s = this.job.judge(q.kind, q.n)
      if (!m || s > best) (m = q), (best = s)
    }
    return m
  }
  // What the match in hand would do here: { kind, n, good }.
  get hint() {
    if (!this.asking || this.away || this.job.done || this.job.lost || !this.offer.length) return null
    const q = this.best(this.offer)
    if (!q) return null
    const h = this.tip
    h.kind = q.kind
    h.n = q.n
    h.good = this.job.judge(q.kind, q.n) >= 0
    return h
  }
  // Counts the seconds of the celebration, or of the sulk. Says 'done' or 'lost' once either has just begun.
  cheer(dt, long, sad = 0) {
    const { job, party, flop } = this
    if (this.away || !(party || flop || job.done || job.lost)) return
    if (job.done) this.party += dt
    else this.flop += dt
    if (this.party > long || this.flop > sad) {
      this.party = this.flop = 0
      job.renew()
      this.view = job.view()
      this.renew()
    } else if (!party && !flop) return job.done ? 'done' : 'lost'
  }
  // Page to cells.
  cells(v, x, y, out) {
    const cx = (x - v.left) / v.cell, cy = (y - v.y) / v.cell + 7
    if (out) return (out[0] = cx), (out[1] = cy), out
    return [cx, cy]
  }
  arrive(i, kind, seed, good) {
    const { job, sound, blows } = this, at = this.places[i] || this.places[0]
    if (manners[job.id].friend && good) return
    if (job.lost) return
    if (!good) {
      this.heat = 1
      sound.one('foe-dodge', 4, 0.6, rand(0.95, 1.1))
      return
    }
    blows[job.id === 'pigeon' ? i : 0] = 1
    this.sparks.push({ at, age: 0, turn: rand(0, 1) })
    sound.one(pick(['foe-punch1', 'foe-punch2']), 4, 0.8, rand(0.9, 1.1))
  }
  tap(x) {
    this.hero.hop ||= 1e-6
    this.sound.say(this.hero.kind, 'poke', 1, 0.5)
  }

  // Where everything stands, in page pixels.
  measure(v) {
    const m = this.m, ground = v.safe - 5 * v.u, room = ground - v.y, tight = room < 105
    m.ground = ground; m.room = room; m.tight = tight; m.k = min(0.5 * max(1, v.u), (room - 4) / 290); m.hero = v.x + v.w * 0.135; m.size = min(v.w * 0.135, room * (tight ? 0.46 : 0.36))
    return m
  }
  back(c, v) {
    const { dt, t } = v, m = this.measure(v)
    this.live(v, m)
    c.beginPath()
    c.rect(v.x, v.y, v.w, v.h)
    c.clip()
    this.scenery(c, v, m)
    // The houses step back when somebody steps up.
    this.quiet += ((this.cast ? 1 : 0) - this.quiet) * (1 - exp(-dt * 5))
    if (this.quiet > 0.005) {
      c.fillStyle = '#2b1b45'
      c.globalAlpha = 0.3 * this.quiet
      c.fillRect(v.x, v.y, v.w, m.ground - v.y - 0.045 * 780 * (this.wide / 1170))
      c.globalAlpha = 1
    }
    for (let i = 0; i < this.past.length; i++) this.figure(c, m, this.past[i])
    this.walker(c, v, m)
    if (this.cast) this.players(c, v, m)
    if (this.sparks.length) {
      let k = 0
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i], u = (s.age += dt) / 0.2, x = v.left + s.at[0] * v.cell, y = v.y + (s.at[1] - 7) * v.cell
        star(c, x, y, m.size * 0.5 * back(clamp(u * 1.6)), 8, 0.5, s.turn)
        c.fillStyle = white
        c.strokeStyle = ink
        c.lineWidth = 2.4
        c.fill()
        c.stroke()
        if (s.age < 0.2) this.sparks[k++] = s
      }
      this.sparks.length = k
    }
    if (this.asking && this.cast) this.demand(c, v, m, t)
  }
  live(v, m) {
    const { dt } = v, { job, game, hero, sound } = this
    // The road moves while nobody is in the way.
    const free = !this.cast || this.near < 1
    this.pace += ((free && !(this.party || this.flop) && !game.over ? 1 : 0) - this.pace) * (1 - exp(-dt * 7))
    const step = this.pace * 0.4 * dt
    this.road += step
    hero.foot += this.pace * dt * 11
    if (this.past.length) {
      let k = 0
      for (let i = 0; i < this.past.length; i++) {
        const q = this.past[i]
        q.x -= step * this.wide
        if (q.x + q.w > v.x) this.past[k++] = q
        else if (!(this.cast && job.id === q.id) && !this.past.some((o, j) => (j < k || j > i) && o.id === q.id)) this.forget(q.id + 0)
      }
      this.past.length = k
    }
    if (this.heat > 0) this.heat = max(0, this.heat - dt * 1.4)
    for (let i = 0; i < 3; i++) if (this.blows[i] > 0) this.blows[i] = max(0, this.blows[i] - dt * 5)
    if (hero.knock && (hero.knock += dt * 1.5) > 1) hero.knock = 0
    if (hero.hop && (hero.hop += dt * 2.6) > 1) hero.hop = 0

    if (!this.cast) {
      // Nobody new until the house is quiet, or while the pictures are still coming.
      const here = !(this.shown < 1) && this.has(job.deck[0] + 0)
      this.gap -= dt * !game.over
      if (this.gap > 0 || !game.calm || !here) return
      job.ripe = game.ripe()
      job.next(game.level)
      this.enter(v, m)
      if (game.odd.has('tv')) game.odd.use('tv', 5.5, 1)
    }
    if (this.near < 1) {
      this.near = min(1, this.near + dt / 0.9)
      if (this.near === 1) this.since = game.clock
      return
    }
    // Won or lost.
    const { friend, stays } = manners[job.id], end = this.cheer(dt, 1.5, 1.5)
    if (end === 'done') this.success(v, friend)
    if (end === 'lost') {
      if (friend) hero.face.set('sigh')
      else sound.one(job.id === 'dog' ? 'foe-dogbite' : 'foe-' + job.id, 4, 0.8)
    }
    if (this.flop > 0.3 && !friend && !this.robbed) this.mugged(v, m)
    if (!this.flop) this.robbed = false
    if (!this.cast || this.party || this.flop) return

    if (game.calm && !this.calm) job.ripe = game.ripe()
    this.calm = game.calm
    const rate = game.waiting || game.paused || game.over || game.paid() || this.away ? 0 : (game.ticking ? 1 : 0.4) * (game.odd.has('tv') ? 0.7 : 1), due = this.sure && this.best(this.offer), was = job.time
    job.tick(dt * rate, !!due && job.judge(due.kind, due.n) > 0)
    if (job.rule === 'shift') this.view = job.view()
    if (job.time < 3 && floor(job.time * 2) < floor(was * 2)) sound.one('tick', 5, 0.35, 1.3)
    this.glare(dt)
  }
  // The tenants he is after do not like it.
  glare(dt) {
    if ((this.stare -= dt) > 0) return
    this.stare = rand(0.35, 0.8)
    const { want } = this.view, { rule, id } = this.job, open = want.filter((w) => !w.got).slice(0, rule === 'row' ? 1 : 9).map((w) => w.kind)
    const b = pick(this.game.idle().filter((b) => open.includes(b.kind)))
    b?.mind?.feel(rule === 'not' ? pick(['uhoh', 'worry']) : manners[id].friend ? pick(['starry', 'lick', 'plead']) : pick(['angry', 'fume', 'frown']), 1, 1)
  }
  enter(v, m) {
    const { job, art } = this, n = job.id === 'pigeon' ? 3 : 1
    this.cast = Array.from({ length: n }, (_, i) => ({ id: job.id, i, pose: 0, x: v.x + v.w, w: art[job.id + 0].width * m.k, y: 0, turn: 0 }))
    this.view = job.view()
    this.sound.one('foe-' + job.id, 5, 0.75)
    this.hero.face.set(manners[job.id].friend ? 'starry' : pick(['uhoh', 'gulp', 'suspect']))
  }
  success(v, friend) {
    const { job, sound, hero, game } = this, { time, debt, nap, floors } = job.spoils
    if (!friend) sound.one('foe-out', 5, 0.75, rand(0.95, 1.05))
    this.broke = false
    hero.hop = 1e-6
    hero.face.set(pick(['laugh', 'starry', 'whee']))
    const from = this.places[0], at = [v.left + from[0] * v.cell, v.y + (from[1] - 7) * v.cell]
    if (time) this.send('watch', '+' + time, at, 'watch', () => game.earn(time))
    if (debt) this.send('notes', '−' + debt, at, 'bill', () => game.rebate(debt / 3, 0.8, 0))
    if (nap) game.doze(nap)
    if (floors) game.burst([...game.line7(42, true), ...(floors > 1 ? game.line7(35, true) : [])], (i, n) => (6 - (n % 7)) * 0.05 + (n > 6) * 0.1, 0.4)
  }
  mugged(v, m) {
    const { job, sound, hero, game } = this, { spoils } = job, { time, debt } = spoils
    this.robbed = this.broke = true
    hero.knock = 1e-6
    hero.face.set(pick(['cry', 'shock', 'ko']))
    sound.one('foe-mugged', 2, 0.9)
    this.boom.gentle || (this.boom.speed[0] -= 60)
    this.sparks.push({ at: this.cells(v, m.hero + m.size * 0.4, m.ground - m.size * 0.7), age: 0, turn: 0 })
    this.send(time ? 'watch' : 'notes', time ? '−' + time : '+' + debt, [m.hero, m.ground - m.size], time ? 'watch' : 'bill', () => game.rob(spoils), true)
    game.litter(...(this.places[0] || [5.5, 9]))
  }
  // Something changes hands, through the house: to the Landlord's watch or to his bill.
  send(img, label, from, to, done, bad) {
    this.loot.push({ img, label, from, to, done, bad, age: 0 })
    if (!bad) this.sound.one('foe-loot', 3.5, 0.6, rand(0.95, 1.1))
  }
  fly(dt) {
    if (!this.loot.length) return
    let k = 0
    for (let i = 0; i < this.loot.length; i++) {
      const q = this.loot[i]
      if ((q.age += dt) < 0.95) this.loot[k++] = q
      else q.done()
    }
    this.loot.length = k
  }

  // ---- pictures
  // As many pictures side by side as it takes, all with their pavements in one line. A drainpipe hides the seam.
  tile(i) {
    const name = way[((i % 4) + 4) % 4]
    return (this.scenes[i] ??= i && this.shown < 1 ? 'street' : this.has(name) ? name : 'street')
  }
  scenery(c, v, m) {
    const s = max(v.w / 1170, m.room / 510, (v.h - m.room) / 190), w = (this.wide = 1170 * s), h = 780 * s, from = floor(this.road)
    for (let i = from; v.x + (i - this.road) * w < v.x + v.w; i++) {
      const name = this.tile(i), x = v.x + (i - this.road) * w
      c.drawImage(this.art[name], x, m.ground - scenes[name].foot * h, w + 1, h)
    }
    c.lineWidth = 2.6
    c.strokeStyle = ink
    for (let i = from; i <= from + 1; i++) {
      const x = v.x + (i - this.road) * w, y = m.ground - 0.045 * h
      if (!i) continue
      c.fillStyle = '#7d4a8f'
      c.fillRect(x - 7, v.y - 4, 14, y - v.y + 4)
      c.strokeRect(x - 7, v.y - 4, 14, y - v.y + 4)
      c.fillStyle = '#a674b8'
      const y1 = mix(v.y, y, 0.2), y2 = mix(v.y, y, 0.62)
      c.fillRect(x - 9, y1, 18, 6); c.strokeRect(x - 9, y1, 18, 6)
      c.fillRect(x - 9, y2, 18, 6); c.strokeRect(x - 9, y2, 18, 6)
    }
    dim(c, v, v.dusk * 0.8 + v.wet * 0.1)
    // Street lamps come on at dusk.
    const k = clamp(v.dusk * 1.8 - 0.1)
    if (k > 0.02) {
      c.fillStyle = '#ffd98a'
      const right = v.x + v.w + v.cell
      for (let i = from; i <= from + 1; i++) {
        const sc = scenes[this.tile(i)], lm = sc.lamps
        for (let j = 0; j < lm.length; j++) {
          const lx = v.x + (i - this.road + lm[j][0]) * w
          if (lx >= right) continue
          const ly = m.ground + (lm[j][1] - sc.foot) * h
          for (let q = 0; q < 3; q++) {
            const r = lampRingR[q]
            c.globalAlpha = lampRingA[q] * k
            oval(c, lx, ly, r * v.cell * (0.96 + 0.04 * sin(v.t * 9 + r)), r * v.cell * 0.96)
            c.fill()
          }
        }
      }
      c.globalAlpha = 1
    }
  }
  light(L, v) {
    const { m } = this, k = clamp(v.dusk * 1.8 - 0.1)
    if (k > 0.01) {
      const w = this.wide, from = floor(this.road), h = (w * 780) / 1170, right = v.x + v.w + v.cell
      for (let i = from; i <= from + 1; i++) {
        const sc = scenes[this.tile(i)], lm = sc.lamps
        for (let j = 0; j < lm.length; j++) {
          const lx = v.x + (i - this.road + lm[j][0]) * w
          if (lx < right) L.glow(lx, m.ground + (lm[j][1] - sc.foot) * h, v.cell * 2.6, '#ffd98a', k * 0.9)
        }
      }
    }
    // Danger shines up into the ground floor.
    const { job } = this, hot = this.asking && !manners[job.id]?.friend && job.rule !== 'hush' ? clamp(1.4 - job.time / 3) : 0
    if (hot) L.glow(v.x + v.w / 2, v.y, v.w * 0.55, '#ff3b2e', hot * (this.boom.gentle ? 0.4 : 0.4 + 0.25 * sin(v.t * 13)), v.cell * 1.7)
  }
  // Somebody from the sheet, feet on the pavement.
  figure(c, m, { id, pose, x, y = 0, turn = 0, sx = 1, sy = 1 }) {
    const img = this.art[id + pose], w = img.width * m.k, h = img.height * m.k
    c.fillStyle = ink
    c.globalAlpha = 0.28 * clamp(1 + y / 60)
    oval(c, x + w / 2, m.ground, w * 0.44, 5 * m.k * 2)
    c.fill()
    c.globalAlpha = 1
    c.save()
    c.translate(x + w / 2, m.ground + 3 + y)
    if (turn) c.rotate(turn)
    if (sx !== 1 || sy !== 1) c.scale(sx, sy)
    c.drawImage(img, -w / 2, -h, w, h)
    c.restore()
  }
  players(c, v, m) {
    const { job, hint, party, flop, cast, near } = this, { t, dt } = v, { still, stays, friend } = manners[job.id]
    const flock = cast.length > 1, wide = flock ? cast[0].w * 2.3 : cast[0].w, far = min(v.x + v.w * 0.64, v.x + v.w - wide + 8), close = max(v.x + v.w * 0.36, (this.edge || 0) - 12)
    const danger = 1 - job.time / job.full, creep = still ? 0 : ease(danger)
    const stand = mix(far, min(far, close), creep), n = cast.length
    this.places.length = n
    for (let i = 0; i < n; i++) {
      const q = cast[i]
      this.places[i] = this.cells(v, q.x + q.w * 0.42, m.ground - this.art[q.id + 0].height * m.k * 0.5, this.places[i])
    }
    for (let i = n - 1; i >= 0; i--) {
      const q = cast[i], home = stand + i * q.w * 0.66, beaten = party || (flock && this.view.want[i]?.got), blow = this.blows[i], sweat = hint?.good && job.rule !== 'hush'
      q.y = 0; q.turn = 0; q.sx = 1; q.sy = 1
      if (near < 1) {
        // On his way.
        q.x = mix(v.x + v.w + i * 40, home, ease(near))
        q.y = -abs(sin(t * 11 + i)) * 5 * (1 - near)
        q.turn = 0.05 * sin(t * 11 + i)
      } else if (flop && !(flock && this.view.want[i]?.got)) {
        q.pose = 1
        const hit = m.hero + m.size * 0.35
        if (friend) q.x = home
        else if (flop < 0.3) { const u = flop / 0.3; q.x = mix(home, hit, u * u); q.y = -26 * sin(PI * u) * m.k * 2 }
        else if (stays) q.x = mix(hit, home, ease((flop - 0.3) / 0.35)), (q.sy = 1 + 0.05 * sin(t * 18))
        else q.x = hit - (flop - 0.3) * v.w * 1.5, (q.y = -abs(sin(t * 15 + i)) * 6), (q.turn = -0.08)
      } else if (beaten) {
        const s = clamp((q.down = (q.down || 0) + dt) / 0.3)
        q.pose = 2
        q.y = friend || job.id === 'dog' ? -abs(sin(t * 9)) * 7 * (party < 1) : -34 * sin(PI * s) * m.k * 2
        q.turn = friend || job.id === 'dog' ? 0 : 0.35 * (1 - s) * sin(s * 9)
        q.x = home + 14 * back(s)
      } else {
        q.pose = 0
        const angry = this.heat, breath = sin(t * (3 + 5 * danger) + i)
        q.x = home + (blow ? 16 * blow * m.k * 2 : 0) - angry * 10 * sin(PI * angry) + (sweat ? 1.6 * sin(t * 40) : danger > 0.7 && !still ? 1.2 * sin(t * 34) : 0)
        q.sy = 1 + 0.016 * breath - 0.14 * blow * sin(blow * 9) + 0.06 * angry
        q.sx = 1 - 0.016 * breath + 0.1 * blow
        q.turn = 0.12 * blow + (hint && !hint.good ? -0.05 : 0) - 0.06 * angry
      }
      this.figure(c, m, q)
    }
  }
  // Legs, sack and all.
  walker(c, v, m) {
    const { hero, pace, job, hint, broke } = this, { t, dt } = v, s = m.size, danger = this.asking ? 1 - job.time / job.full : 0
    if (!this.asking && !this.party && !this.flop && this.near === 0 && (hero.rest = (hero.rest || 0) - dt) < 0) hero.face.set(broke ? pick(['sulk', 'sad', 'worry']) : pick(['whistle', 'hum', 'smile', 'side'])), (hero.rest = rand(1.5, 3))
    if (this.asking && !hero.knock && !manners[job.id].friend) hero.face.set(hint ? (hint.good ? 'grin' : 'scream') : job.rule === 'hush' ? 'peek' : danger > 0.65 ? 'scared' : danger > 0.3 ? 'worry' : 'suspect')
    hero.face.step(dt, this.cast ? 0.8 : 0.4, -0.1)
    const p = hero.foot, leg = s * 0.27, walk = pace > 0.05 ? pace : 0, shiver = danger > 0.65 ? sin(t * 40) * 1.2 : 0
    const air = (hero.hop ? 26 * sin(PI * hero.hop) : 0) + (hero.knock ? 40 * sin(PI * hero.knock) : 0), up = (air * s) / 52, x = m.hero + shiver - (hero.knock ? 14 * sin(PI * hero.knock) : 0)
    const y = m.ground - leg - s * 0.44 - up - walk * abs(sin(p)) * s * 0.06, turn = (hero.knock ? -TAU * ease(hero.knock) : 0) + 0.07 * walk * sin(p)
    c.fillStyle = ink
    c.globalAlpha = 0.28
    oval(c, x, m.ground, s * 0.36, s * 0.08)
    c.fill()
    c.globalAlpha = 1
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    c.lineCap = 'round'
    // The sack over the shoulder.
    if (!broke) {
      const { sack } = this.art, h = s * 0.86, w = (h * sack.width) / sack.height
      c.save()
      c.translate(-s * 0.42, s * 0.02 + walk * sin(p) * 2)
      c.rotate(-0.5 + 0.06 * sin(p) * walk)
      c.drawImage(sack, -w / 2, -h * 0.4, w, h)
      c.restore()
    }
    for (let q = -1; q <= 1; q += 2) {
      const a = p + (q > 0 ? PI : 0), fx = q * s * 0.17 * (1 - walk) + walk * cos(a) * s * 0.27, fy = s * 0.44 + leg - walk * max(0, -sin(a)) * s * 0.17 - (air ? s * 0.1 : 0)
      curve(c, s * 0.085, ink, q * s * 0.14, s * 0.32, mix(q * s * 0.14, fx, 0.5) + s * 0.05, mix(s * 0.32, fy, 0.5), fx, fy - s * 0.04)
      oval(c, fx + s * 0.07, fy - s * 0.045, s * 0.15, s * 0.085)
      c.fillStyle = deep[hero.kind]
      c.strokeStyle = ink
      c.lineWidth = s * 0.04
      c.fill()
      c.stroke()
    }
    heroOpt.seed = hero.seed
    drawTenant(c, hero.kind, 0, 0, s, hero.face, heroOpt)
    if (broke) {
      const { barrel } = this.art, h = s * 0.8, w = s * 0.9
      c.drawImage(barrel, -w / 2, -s * 0.05, w, h)
    }
    // Arms: swinging, up in fright, or at the ready.
    const fright = this.asking && !manners[job.id].friend && danger > 0.55 && !hint?.good, G = gloves()[this.asking && !fright ? 1 : 0]
    for (let q = -1; q <= 1; q += 2) {
      const swing = sin(p + (q > 0 ? 0 : PI)) * walk, hx = fright ? q * s * 0.52 : this.asking && !broke ? s * (0.5 + 0.06 * q) : q * s * 0.42 + swing * s * 0.2, hy = fright || air ? -s * 0.38 + 2 * sin(t * 30 + q) : this.asking && !broke ? s * (0.05 + 0.13 * q) + sin(t * 6 + q) * 2 : s * 0.2
      const sx = q * s * 0.38, sy = s * 0.06, a = Math.atan2(hy - sy, hx - sx)
      curve(c, s * 0.075, ink, sx, sy, (sx + hx) / 2 + s * 0.06, (sy + hy) / 2 + s * 0.08, hx, hy)
      c.save()
      c.translate(hx, hy)
      c.rotate(a)
      c.drawImage(G, -s * 0.07, -s * 0.16, s * 0.32, s * 0.32)
      c.restore()
    }
    c.restore()
  }
  // What he wants, for how long, and what is at stake.
  demand(c, v, m, t) {
    const { job, view, hint } = this, { tight } = m, { say, friend } = manners[job.id], b = tight ? 23 : 31, { time, debt } = job.spoils, calm = friend || job.rule === 'hush'
    const list = [], put = (w, draw) => list.push([w, draw]), word = (s, size = b * 0.62, o = {}) => put(c.measure(s, size, 'Bangers') + 4, (x, y) => text(c, s, x, y + 1, size, o))
    const face = (w, i, now) => put(b + 2, (x, y) => {
      const meant = hint && hint.kind === w.kind && now, turn = job.rule === 'shift' ? abs(cos((PI / 2) * clamp(1 - job.turn * 5) + (PI / 2) * clamp(1 - (4 - job.turn) * 5))) : 1
      c.globalAlpha = now || w.got ? 1 : 0.45
      c.save()
      c.translate(x, y)
      c.scale(turn, 1)
      badge(c, w.kind, 0, 0, b * (meant ? 1.12 + 0.08 * sin(t * 14) : now ? 1 + 0.04 * sin(t * 5) : 1))
      if (w.got) (c.globalAlpha = 0.62), c.drawImage(shade(print(w.kind), paper), -b * 0.55, -b * 0.55, b * 1.1, b * 1.1), (c.globalAlpha = 1), text(c, '✓', 0, 0, b * 0.9, { fill: green })
      c.restore()
      c.globalAlpha = 1
    })
    const { want, left } = view, next = want.findIndex((w) => !w.got), pip = (on) => put(b * 0.36, (x, y) => (oval(c, x, y, b * 0.13, b * 0.13), (c.fillStyle = on ? green : '#d9c6ad'), c.fill(), (c.strokeStyle = ink), (c.lineWidth = 1.8), c.stroke()))
    if (job.rule === 'set') want.forEach((w, i) => (i && word('+'), face(w, i, !w.got)))
    if (job.rule === 'row') want.forEach((w, i) => (i && word('›'), face(w, i, i === next)))
    if (job.rule === 'shift') face(want[0], 0, true)
    if (job.rule === 'either') want.forEach((w, i) => (i && word('or', b * 0.5), face(w, i, true), this.icon(c, put, i ? 'notes' : 'watch', b * 0.8)))
    if (job.rule === 'not') {
      if (tight) word('Not')
      put(b + 4, (x, y) => (badge(c, want[0].kind, x, y, b), cross(c, x, y, b * 0.36 * (hint && !hint.good ? 1.15 + 0.1 * sin(t * 20) : 1), b * 0.1)))
      for (let i = 0; i < 3; i++) pip(i < 3 - left)
    }
    if (job.rule === 'big') {
      const n = hint?.n || 0
      for (let i = 0; i < foes.gorilla.n; i++) put(b * 0.62, (x, y) => ((c.globalAlpha = i < n ? 1 : 0.3), hint ? badge(c, hint.kind, x, y, b * 0.6) : (oval(c, x, y, b * 0.23, b * 0.23), (c.fillStyle = ink), c.fill()), (c.globalAlpha = 1)))
      if (tight) word('4+')
    }
    if (job.rule === 'twin') {
      if (want[0]) face(want[0], 0, true), word('again!', b * 0.5)
      else for (let i = 0; i < 2; i++) put(b * 0.8, (x, y) => (hint ? badge(c, hint.kind, x, y, b * 0.8) : text(c, '?', x, y, b * 0.8, { fill: '#9a86a8' })))
    }
    if (job.rule === 'box') {
      face(want[0], 0, true)
      const full = foes.rhino.n, hit = hint ? job.blow(hint.kind, hint.n) : 0, W = tight ? 52 : 84
      put(W + 6, (x, y) => {
        c.fillStyle = '#d9c6ad'; c.strokeStyle = ink; c.lineWidth = 2
        c.fillRect(x - W / 2, y - 6, W, 12)
        c.fillStyle = red; c.fillRect(x - W / 2, y - 6, (W * left) / full, 12)
        c.fillStyle = '#ffc629'
        const cut = min(hit, left) / full
        c.globalAlpha = 0.6 + 0.4 * sin(t * 14)
        c.fillRect(x - W / 2 + W * (left / full - cut), y - 6, W * cut, 12)
        c.globalAlpha = 1; c.strokeRect(x - W / 2, y - 6, W, 12)
      })
    }
    if (tight && !list.length) word(say, b * 0.62)
    // What he will take.
    if (!friend) put(6, () => {}), word(time ? '−' + time : '+' + debt, b * 0.55, { fill: red }), this.icon(c, put, time ? 'watch' : 'notes', b * 0.72)
    else if (job.rule === 'set') word('+5', b * 0.55, { fill: green }), this.icon(c, put, 'watch', b * 0.72)
    let row = 0
    for (let i = 0; i < list.length; i++) row += list[i][0]
    const size = 17, W = max(row, tight ? 0 : c.measure(say, size, 'Bangers')) + 22, bar = tight ? 5 : 7, H = (tight ? 0 : 20) + b + (tight ? 12 : 13) + bar, x = tight ? m.hero + m.size * 0.6 : v.x + 8, y = v.y + 5
    this.edge = x + W
    const age = clamp((this.game.clock - this.since) / 0.18), pop = back(age), late = !calm && job.time < 3 ? 0.03 * sin(t * 22) : 0, sc = pop * (1 + late)
    const bg = hint ? (hint.good ? '#e9ffd9' : '#ffd9d0') : paper
    c.save()
    c.translate(x + W, y + H * 0.7)
    if (sc !== 1) c.scale(sc, sc)
    c.translate(-x - W, -y - H * 0.7)
    c.lineJoin = 'round'
    c.fillStyle = ink; c.beginPath(); c.roundRect(x + 3, y + 3, W, H, 11); c.fill()
    c.fillStyle = bg; c.strokeStyle = ink; c.lineWidth = 2.6; c.beginPath(); c.roundRect(x, y, W, H, 11); c.fill(); c.stroke()
    // Its tail points at whoever is speaking.
    c.beginPath(); c.moveTo(x + W - 2, y + H * 0.42); c.lineTo(x + W + 13, y + H * 0.56); c.lineTo(x + W - 2, y + H * 0.68); c.fill(); c.stroke()
    if (!tight) text(c, say, x + W / 2, y + 15, size, { fill: friend ? '#7a3a96' : ink })
    let at = x + (W - row) / 2
    const mid = y + (tight ? 0 : 20) + 4 + b / 2 + 2
    for (let i = 0; i < list.length; i++) list[i][1](at + list[i][0] / 2, mid), (at += list[i][0])
    // Time burns down along the lower edge.
    const f = clamp(job.time / job.full), left0 = x + 9, long = W - 18, by = y + H - bar - 5
    c.fillStyle = '#d9c6ad'; c.beginPath(); c.roundRect(left0, by, long, bar, bar / 2); c.fill()
    c.fillStyle = calm ? '#6a8cff' : f > 0.5 ? '#3fb58a' : f > 0.25 ? '#ffb02e' : red
    c.beginPath(); c.roundRect(left0, by, max(bar, long * f), bar, bar / 2); c.fill()
    c.restore()
  }
  icon(c, put, name, h) {
    const img = this.art[name], w = (h * img.width) / img.height
    put(w + 2, (x, y) => c.drawImage(img, x - w / 2, y - h / 2, w, h))
  }
  // Over the house: what changes hands.
  front(c, v) {
    this.fly(v.dt)
    for (let i = 0; i < this.loot.length; i++) {
      const q = this.loot[i], e = ease(q.age / 0.95), [x1, y1] = this.target(q.to), x = mix(q.from[0], x1, e) + 34 * sin(PI * e), y = mix(q.from[1], y1, e), h = v.cell * (0.72 + 0.35 * sin(PI * clamp(e * 1.2))), img = this.art[q.img], w = (h * img.width) / img.height
      c.save()
      c.translate(x, y)
      c.rotate(0.18 * sin(q.age * 11))
      c.drawImage(img, -w / 2, -h / 2, w, h)
      if (q.label) (lootOpt.fill = q.bad ? '#ff8f84' : '#9ff0b8'), lettering(c, q.label, 0, -h * 0.72, h * 0.62, lootOpt)
      c.restore()
    }
  }
}
