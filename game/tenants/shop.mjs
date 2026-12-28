// The pawnshop, printed on a roller blind: three things in three niches. The enamel plate is the way out: the cord pulls itself and the blind whips up. Pulling the cord does it too. The rules live in surprises.mjs (stock, buy, leave).
// Units are cells, the house is 7 × 7.
import { clamp, ink, lettering, mix, oval, paper } from './draw.mjs'
import { pick } from './rig.mjs'
const { abs, exp, hypot, max, min, sin, cos, PI } = Math
const AT = [1.21, 3.5, 5.82], SHELF = 3.38, TAG = 4.17, SIGN = [5.05, 6.13], TALL = 1.78 // where the picture has its niches, tags and enamel plate
const PLATE = [488, 810, 486, 148], BEAK = [2.42, 4.86] // the plate in pixels of the picture
const TALK = 2.2 // seconds a remark hangs in the air
const DOWN = 0.22, READY = 0.5 // seconds: the picture is down, the first tap counts
const HEM = 7.06, LONG = 0.5, REACH = 0.95 // the slat, the cord, and how far it can be pulled
const FLAP = 0.75 // seconds the slat goes round and round up there
const back = (t) => (t >= 1 ? 1 : 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2)
const priceOpt = { fill: ink, line: 0 }, green = '#137a62', red = '#d3203a'
const money = (n) => (n ? '$' + n.toLocaleString('en') : 'FREE')
// What the magpie has to say.
const says = {
  rich: ['ALL SALES FINAL', 'NO REFUNDS', 'AS GOOD AS NEW', 'ASK ME NOTHING'],
  poor: ['JUST LOOKING?', 'DREAM ON', 'NO CREDIT', 'COME BACK RICH'],
  no: ['NICE TRY', 'HA!', 'WITH WHAT?'],
  sold: ['NO REFUNDS', 'SUCKER', 'PLEASURE'],
  poke: ['HANDS OFF', 'I BITE', 'NOT FOR SALE'],
  bye: ['SO SOON?', 'YOUR LOSS', 'FINE. GO.'],
}

export class Shop {
  constructor(kit) {
    Object.assign(this, kit)
    this.list = null
  }
  // Fetches the pictures; true once they are all here.
  ready() {
    return ['shop', 'ware-bed'].filter((n) => !this.has(n)).length === 0
  }
  get on() {
    return !!this.list
  }
  call(list) {
    this.list = list.map((q) => ({ q, size: 1, shake: 0, gone: q.sold ? 1 : 0 }))
    this.t = this.down = this.late = this.flap = this.door = 0
    this.here = this.closed = false
    this.held = null
    this.pull = { x: 3.5, y: HEM + LONG, vx: 0, vy: 0, ox: 0, oy: 0, tug: 0, still: 0 }
    this.say(list.some((q) => q.price <= this.game.money) ? 'rich' : 'poor')
  }
  off() {
    if (this.list) this.forget('shop')
    this.list = null
  }
  say(what) {
    this.sign = pick(says[what].filter((s) => s !== this.sign))
    this.talk = TALK
  }
  // The pull hangs out of the house, in front of the street.
  near(x, y) {
    const { pull } = this
    return this.on && !this.closed && this.t > READY && abs(x - pull.x) < 0.95 && y > HEM - 0.1 && y < pull.y + 1.5
  }
  press(x, y) {
    const { pull } = this
    if (this.closed || this.t < READY) return
    if (this.held === 'pull') return (pull.gx = x - pull.ox), (pull.gy = y - pull.oy), (pull.moved = max(pull.moved, hypot(x - pull.x0, y - pull.y0)))
    let i = null
    if (this.held === null && this.near(x, y)) {
      this.held = 'pull'
      Object.assign(pull, { ox: x - pull.x, oy: y - pull.y, gx: pull.x, gy: pull.y, x0: x, y0: y, moved: 0, clicks: 0 })
      this.say('bye')
      return this.sound.play('poke', 3.5)
    }
    if (x > 0 && x < 7) {
      if (y > 0.9 && y < 4.7) i = AT.findIndex((at) => abs(at - x) < 1.16)
      else if (y > 4.7 && y < 7) i = x < 3.2 ? 'magpie' : y > 5.5 ? 'out' : null
      if (i === -1 || (i >= 0 && (!this.list[i] || this.list[i].q.sold))) i = null
    }
    if (i !== this.held && i !== null) this.sound.play('poke', i >= 0 ? AT[i] : x)
    this.held = i
  }
  release() {
    const { held: i, pull } = this
    this.held = null
    if (i >= 0 && i !== null) this.buy(i)
    if (i === 'magpie') this.say('poke'), this.sound.one('shop-no', 1.5, 0.8)
    if (i === 'out') this.say('bye'), this.tug()
    // Far enough, or a mere tap: that pulls by itself.
    if (i === 'pull') this.taut > 0.5 ? this.leave() : pull.moved < 0.12 && this.tug()
  }
  tug() {
    if (this.pull.tug) return
    this.pull.tug = 1e-6
    this.sound.one('shop-pull', 3.5, 0.6)
  }
  buy(i) {
    const { odd } = this.game
    if (odd.buy(i)) return this.say('sold'), this.sound.one('shop-buy', AT[i], 0.9)
    this.list[i].shake = 1
    this.say('no')
    this.sound.one('shop-no', 1.5, 0.8)
  }
  leave() {
    if (this.closed || !this.list || this.t < READY) return
    this.closed = true
    this.sound.one('shop-whip', 3.5, 1)
    this.sound.one('shop-no', 1.5, 0.6, 1.25)
    this.game.odd.leave()
  }
  // How far the cord is pulled, 0 … 1.
  get taut() {
    return clamp((hypot(this.pull.x - 3.5, this.pull.y - HEM) - LONG) / REACH)
  }
  step(dt) {
    if (!this.list || !(this.here ||= this.ready() || (this.late += dt) > 4)) return
    if (!this.t) this.sound.one('shop-bell', 3.5, 0.8)
    this.t += dt
    if (this.closed && !this.down && (this.flap += dt) > FLAP) return this.off()
    this.down = clamp(this.down + (this.closed ? -dt : dt) / DOWN)
    this.talk = max(0, this.talk - dt)
    this.swing(dt)
    const near = 1 - exp(-dt * 14)
    this.door += ((this.held === 'out' || this.pull.tug ? 1 : 0) - this.door) * near
    this.list.forEach((w, i) => {
      w.size += ((this.held === i ? 1.13 : 1) - w.size) * near
      w.shake = max(0, w.shake - dt * 2.2)
      if (w.q.sold) w.gone = min(1, w.gone + dt / 0.5)
    })
  }
  // A weight on a cord. The spring in the roller pulls back.
  swing(dt) {
    const p = this.pull, held = this.held === 'pull'
    let gx = p.gx, gy = p.gy
    if (p.tug) {
      p.tug += dt / 0.3
      ;(gx = 3.5), (gy = HEM + LONG + REACH * sin((min(1, p.tug) * PI) / 2))
      if (p.tug >= 1) return (p.tug = 0), this.leave()
    }
    if (held || p.tug) {
      const dx = gx - 3.5, dy = gy - HEM, d = hypot(dx, dy) + 1e-6, k = min(1, (LONG + REACH) / d), q = 1 - exp(-dt * 30)
      p.x += (3.5 + dx * k - p.x) * q
      p.y += (HEM + dy * k - p.y) * q
      p.vx = p.vy = 0
      const clicks = Math.floor(this.taut * 3.5)
      if (held && clicks > p.clicks) this.sound.one('shop-pull', 3.5, 0.5, 0.9 + 0.15 * clicks)
      p.clicks = clicks
      return
    }
    // Every now and then it reminds you that it is there.
    if ((p.still += dt) > 2.4) (p.still = 0), (p.vx += pick([-3, 3]))
    for (let i = 0; i < 4; i++) {
      const h = dt / 4, dx = p.x - 3.5, dy = p.y - HEM, d = hypot(dx, dy) + 1e-6, over = max(0, d - LONG)
      p.vx += (-(dx / d) * over * 420 - p.vx * 1.1) * h
      p.vy += (26 - (dy / d) * (over * 420 + (over ? p.vy * 9 : 0)) - p.vy * 1.1) * h
      p.x += p.vx * h
      p.y += p.vy * h
    }
  }
  // The slat, the cord and what hangs from it, the slat's middle at y.
  hem(c, y, x, px, py, turn, tall = 1) {
    const { slat, pull } = this.art, w = 7.36, h = (w * slat.height) / slat.width, k = 1.02 / pull.height, bow = max(0, LONG - hypot(px - x, py - y)) * 0.7
    c.save()
    c.translate(x, y)
    c.scale(1, tall)
    c.drawImage(slat, -w / 2, -h * 0.4, w, h)
    c.restore()
    c.lineCap = 'round'
    for (const [wide, color] of [[0.12, ink], [0.055, '#ffd98a']]) {
      c.lineWidth = wide
      c.strokeStyle = color
      c.beginPath()
      c.moveTo(x, y + 0.3 * tall)
      c.quadraticCurveTo((x + px) / 2 + bow, (y + py) / 2 + 0.15, px, py + 0.06)
      c.stroke()
    }
    c.save()
    c.translate(px, py)
    c.rotate(turn)
    c.drawImage(pull, (-pull.width * k) / 2, 0, pull.width * k, pull.height * k)
    c.restore()
  }
  draw(c) {
    if (!this.list || (!this.down && !this.closed)) return
    const p = this.pull, up = 7.3 * (1 - this.down) ** 2, give = 0.3 * this.taut
    if (this.down) {
      c.save()
      c.beginPath()
      c.rect(-0.12, -0.1, 7.24, 7.2 + give)
      c.clip()
      c.translate(0, -up)
      if (give) c.scale(1, 1 + give / 7.12)
      c.drawImage(this.art.shop, -0.12, -0.12, 7.24, 7.24)
      this.wares(c)
      this.exit(c)
      this.remark(c)
      c.restore()
      if (HEM - up > 0.1) this.hem(c, HEM - up + give, 3.5, p.x, p.y - up, Math.atan2(3.5 - p.x, max(0.2, p.y - HEM)))
      return
    }
    // All the way up, and around the roller a few times more.
    const t = this.flap / FLAP, a = 9 * PI * (1 - (1 - t) ** 1.6), out = 0.55 * (1 - 0.6 * t), y = 0.12 - 1.1 * clamp((t - 0.8) / 0.2) + out * max(0, sin(a))
    c.save()
    c.beginPath()
    c.rect(-0.4, -0.1, 7.8, 7.2)
    c.clip()
    if (sin(a) > 0) {
      c.fillStyle = '#8c2a63'
      c.strokeStyle = ink
      c.lineWidth = 0.06
      c.fillRect(-0.1, -0.2, 7.2, y + 0.2)
      c.strokeRect(-0.1, -0.2, 7.2, y + 0.2)
    }
    this.hem(c, y, 3.5, 3.5 + 0.7 * cos(a * 0.7), y + (LONG + 0.2) * sin(a), a - PI / 2, mix(0.6, 1, abs(sin(a))))
    c.restore()
  }
  // The plate, taken out of the picture and held up while a finger is on it.
  exit(c) {
    const [x, y, w, h] = PLATE, k = 7.24 / 1024, s = 1 + 0.1 * this.door + 0.05 * max(0, sin(this.t * 3.2)) ** 6
    c.save()
    c.translate(...SIGN)
    c.scale(s, s)
    c.drawImage(this.art.shop, x, y, w, h, (-w * k) / 2, (-h * k) / 2, w * k, h * k)
    c.globalAlpha = 0.72
    c.fillStyle = '#ffc629'
    c.beginPath()
    c.roundRect(-1.56, -0.38, 3.12, 0.76, 0.38)
    c.fill()
    c.globalAlpha = 1
    priceOpt.fill = ink
    lettering(c, 'LET ME OUT', 0, 0, 0.6, priceOpt)
    c.restore()
  }
  // The magpie speaks.
  remark(c) {
    const s = min(1, back(clamp((TALK - this.talk) / 0.16)) * clamp(this.talk / 0.12)), w = 0.5 + 0.19 * this.sign.length
    if (s < 0.02) return
    c.save()
    c.translate(...BEAK)
    c.scale(s, s)
    c.lineJoin = 'round'
    c.fillStyle = paper
    c.strokeStyle = ink
    c.lineWidth = 0.06
    c.beginPath()
    c.roundRect(0.42, -0.24, w, 0.66, 0.24)
    c.fill()
    c.stroke()
    c.beginPath()
    c.moveTo(0.45, 0), c.lineTo(0.08, 0.02), c.lineTo(0.45, 0.22)
    c.fill()
    c.stroke()
    c.fillRect(0.43, -0.02, 0.12, 0.26)
    priceOpt.fill = ink
    lettering(c, this.sign, 0.42 + w / 2, 0.1, 0.42, priceOpt)
    c.restore()
  }
  wares(c) {
    this.list.forEach((w, i) => {
      const { q, gone } = w, img = this.art['ware-' + q.id], k = min(TALL / img.height, 1.8 / img.width) * w.size, x = AT[i] + 0.09 * sin(w.shake * 40) * w.shake
      if (gone < 1) {
        // Bought: a hop, and into the house.
        const s = 1 + 0.5 * sin(PI * gone), y = SHELF - 3.2 * sin(PI * gone * 0.55) * (gone > 0) + 6 * gone * gone
        c.fillStyle = ink
        c.globalAlpha = 0.28 * (1 - gone)
        oval(c, x, SHELF, 0.62, 0.09), c.fill()
        c.globalAlpha = 1
        c.save()
        c.translate(x, y)
        c.rotate(gone * 5)
        c.drawImage(img, (-img.width * k * s) / 2, -img.height * k * s, img.width * k * s, img.height * k * s)
        c.restore()
      }
      priceOpt.fill = q.sold ? '#9a86a8' : q.price > this.game.money ? red : green
      lettering(c, q.sold ? 'SOLD' : money(q.price), AT[i], TAG, 0.46 * (q.sold ? back(clamp(gone * 2)) : 1), priceOpt)
    })
  }
}
