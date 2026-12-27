// What goes on in the street. Only the match a player makes counts, one color per move. Rules only.
// judge(kind, n) foretells a match of n: 1 helps, 0 may help, -1 hurts. take(kind, n) plays it and returns the place it goes to.
// done: the reward is due. lost: this try is over. Both wait for renew(). view() is a copy to draw.
import { kinds } from './families.mjs'
const shuffle = (l) => l.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1])

// Who comes along the street. Each wants something before the time is up, or helps himself.
// rule, and how much of it: set, row (in order): n colors. either: one of n. not: n matches, never that color. big: one match of n.
// shift: a color that keeps changing. twin: one color twice running. quick: any match. box: n points; the weak color hits twice as hard as it is large and then changes, others barely. hush: no match at all.
// takes, gives: seconds, or tenants owed; a nap for the Landlord, floors that burst.
export const foes = {
  raccoon: { rule: 'set', n: 1, time: 11, takes: { time: 6 }, gives: { time: 4 } },
  rats: { rule: 'set', n: 2, time: 17, takes: { time: 8 }, gives: { time: 6 } },
  goose: { rule: 'quick', n: 1, time: 5, takes: { time: 5 }, gives: { time: 3 } },
  bull: { rule: 'not', n: 3, time: 16, takes: { time: 8 }, gives: { floors: 1 } },
  penguin: { rule: 'set', n: 1, time: 11, takes: {}, gives: { time: 5 } },
  dog: { rule: 'hush', n: 0, time: 5, takes: { time: 6 }, gives: { nap: 6 } },
  pigeon: { rule: 'set', n: 3, time: 23, takes: { debt: 1 }, gives: { debt: 3 } }, // each of the three takes his
  gorilla: { rule: 'big', n: 4, time: 17, takes: { time: 8 }, gives: { time: 8 } },
  weasel: { rule: 'shift', n: 1, time: 15, takes: { debt: 3 }, gives: { debt: 3 } },
  mime: { rule: 'twin', n: 2, time: 18, takes: { time: 8 }, gives: { time: 6 } },
  toad: { rule: 'either', n: 2, time: 12, takes: {}, gives: [{ time: 6 }, { debt: 3 }] },
  vulture: { rule: 'row', n: 3, time: 25, takes: { debt: 4 }, gives: { debt: 6 } },
  rhino: { rule: 'box', n: 18, time: 26, takes: { debt: 4 }, gives: { floors: 2 } },
}
const TURN = 4, HASTE = 2.5 // seconds a changing color holds, and lost by the wrong match
export class Strangers {
  // ripe: the largest match each color could make right now.
  constructor(ripe = kinds.map(() => 9)) {
    this.ripe = ripe
    this.deck = [...shuffle(['raccoon', 'rats', 'goose']), ...shuffle(['penguin', 'bull', 'dog', 'gorilla']), ...shuffle(['pigeon', 'weasel', 'mime', 'toad', 'vulture']), 'rhino']
    this.renew()
  }
  // The street is empty.
  renew() {
    this.id = this.rule = ''
    this.want = []
    this.left = this.time = this.full = 0
    this.won = -1 // which of two
    this.done = this.lost = false
  }
  // Everybody once, then again in another order. Whoever wants the impossible waits.
  next(level = 1) {
    if (this.deck.length < 3) this.deck.push(...shuffle(Object.keys(foes).filter((id) => !this.deck.includes(id))))
    const most = Math.max(...this.ripe), i = Math.max(0, this.deck.findIndex((id) => foes[id].rule !== 'big' || most >= foes[id].n))
    this.come(this.deck.splice(i, 1)[0], level)
  }
  come(id, level = 1) {
    const { rule, n, time } = foes[id], { ripe } = this
    this.renew()
    this.id = id
    this.rule = rule
    this.full = this.time = time * (rule === 'hush' ? 1 : Math.max(0.65, 1 - 0.06 * (level - 1)))
    this.left = rule === 'either' || rule === 'big' ? 1 : n
    this.turn = TURN
    // Colors to be had right away come first.
    this.want = shuffle(kinds).sort((a, b) => !!ripe[b] - !!ripe[a]).slice(0, { set: n, row: n, either: n, not: 1, shift: 1, box: 1 }[rule] || 0).map((kind) => ({ kind, got: false }))
  }
  judge(kind, n) {
    const { rule, want } = this, next = want.find((w) => !w.got)
    if (rule === 'set' || rule === 'either') return want.some((w) => w.kind === kind && !w.got) ? 1 : -1
    if (rule === 'row' || rule === 'shift') return next?.kind === kind ? 1 : -1
    if (rule === 'not') return want[0].kind === kind ? -1 : 1
    if (rule === 'big') return n >= foes[this.id].n ? 1 : -1
    if (rule === 'twin') return !next || next.kind === kind ? 1 : -1
    return rule === 'hush' ? -1 : rule === 'box' && next.kind !== kind ? 0 : 1
  }
  take(kind, n) {
    const { rule, want } = this, good = this.judge(kind, n) > 0 || rule === 'box', i = Math.max(0, want.findIndex((w) => w.kind === kind && !w.got))
    if (rule === 'twin') this.want = [{ kind, got: false }]
    if (good) {
      if (/set|row|either|shift/.test(rule)) want[i].got = true
      this.left = Math.max(0, this.left - (rule === 'box' ? this.blow(kind, n) : 1))
      if (rule === 'box' && want[0].kind === kind) this.change()
      if (!this.left) (this.done = true), (this.won = i)
    } else if (rule === 'hush' || rule === 'not') this.lost = true
    else if (rule !== 'twin') this.time = Math.max(Math.min(this.time, 1), this.time - HASTE)
    return i
  }
  blow(kind, n) {
    return kind === this.want[0].kind ? n * 2 : 1
  }
  // Another color, one that can be had if there is any.
  change() {
    const { ripe, want: [w] } = this
    w.kind = shuffle(kinds.filter((k) => k !== w.kind)).sort((a, b) => !!ripe[b] - !!ripe[a])[0]
  }
  // sure: a match that will count is on its way, and time waits for it.
  tick(dt, sure) {
    const { rule, want, ripe } = this
    if (this.done || this.lost) return
    if (rule === 'shift' && !sure && (this.turn -= dt) <= 0) {
      this.turn = TURN
      this.change()
    }
    // What nobody could do right now costs half.
    let hard = false
    if (rule === 'big') {
      hard = true
      const need = foes[this.id].n
      for (let i = 0; i < ripe.length; i++) if (ripe[i] >= need) { hard = false; break }
    } else if (rule === 'set' || rule === 'row' || rule === 'either') {
      hard = true
      for (let i = 0; i < want.length; i++) {
        if (want[i].got) continue
        if (ripe[want[i].kind]) hard = false
        if (rule === 'row' || !hard) break
      }
    }
    this.time = Math.max(sure ? 0.01 : 0, this.time - dt * (hard ? 0.5 : 1))
    if (!this.time) this[rule === 'hush' ? 'done' : 'lost'] = true
  }
  // What changes hands: his loot, or yours.
  get spoils() {
    const { takes, gives } = foes[this.id]
    if (this.done) return [gives].flat()[Math.max(0, gives.length ? this.won : 0)]
    return this.id === 'pigeon' ? { debt: takes.debt * this.left } : takes
  }
  view() {
    return { want: this.want.map((w) => ({ ...w })), left: this.left }
  }
}
