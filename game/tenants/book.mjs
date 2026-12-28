// The fine print: the whole house cut open. Scroll it by hand or by lift, tap a room to walk in, tap again to see it once more.
// The words are in lore.mjs, what goes on in the rooms in acts.mjs.
import { lore } from './lore.mjs'
import { FLOOR, Player, TALL } from './acts.mjs'
import { clamp, ink, mix, text } from './draw.mjs'
import { kinds } from './families.mjs'
import { file } from './files.mjs'
import { pick } from './rig.mjs'
const { abs, exp, max, min } = Math
const $ = (id) => document.getElementById(id), ease = (t) => t * t * (3 - 2 * t)
const EDGE = 8, SHAFT = 38, WALL = 3, SIGN = 40, ROOF = 0.336 // pixels; the roof as tall as part of its width
const WALK = 0.42 // seconds from the street into a room
const outside = { street: 0.735, alley: 0.75, park: 0.665 } // where their pavements are

// How many share each floor: threes and twos in turn, never one alone.
function floors(list) {
  const rows = []
  let left = [...list], three = true
  while (left.length) {
    const n = left[0].wide > 1 ? 1 : left.length === 4 ? 2 : left.length < 4 ? left.length : left[0].wide || !three ? 2 : 3
    rows.push(left.splice(0, n))
    three = n === 2
  }
  return rows
}
// It only looks: nothing in here changes the game that waits outside.
// kit: { art, sound, owned() => heirlooms, left() }
export function createBook(kit) {
  const root = $('book'), canvas = root.querySelector('canvas'), scroller = $('floors'), tall = $('tall'), note = $('note'), c = canvas.getContext('2d')
  const rooms = [], signs = [], sheets = {}, pictures = {}, asked = new Set()
  let W = 0, H = 0, long = 0, dpr = 1, now = null, last = null, z = 0, t = 0, itch = 1, eye = null, house = 0, down = null, rang = 0, run = 0
  const spot = { x: 0, y: 0, k: 1 } // the room in view, and how large
  const view = { x: 0, y: 0, k: 1 }, look = [0, 0], rider = { kind: 0 }

  // ---- pictures, cut from their sheets at full size, as long as the book is open
  function pic(name) {
    if (pictures[name]) return pictures[name]
    if (!asked.has(name) && kit.art[name]) asked.add(name), cut(name, run)
  }
  async function cut(name, id) {
    const { width, height, sheet = kit.art[name], x = 0, y = 0 } = kit.art[name]
    const all = await (sheets[sheet.path] ??= file(sheet.path).then(createImageBitmap)), k = all.width / sheet.width
    if (id !== run) return
    const p = Object.assign(document.createElement('canvas'), { width, height })
    p.getContext('2d').drawImage(all, x * k, y * k, width * k, height * k, 0, 0, width, height)
    pictures[name] = p
  }
  function forget() {
    run++
    for (const k in sheets) sheets[k].then((b) => b.close()), delete sheets[k]
    for (const k in pictures) (pictures[k].width = 0), delete pictures[k]
    asked.clear()
    canvas.width = canvas.height = 0
  }

  // ---- the house
  for (const { title, list } of lore) {
    const h = document.createElement('h2')
    h.textContent = title
    tall.append(h)
    signs.push({ title, h, y: 0 })
    for (const row of floors(list)) for (const entry of row) {
      const b = document.createElement('button'), i = rooms.length
      b.ariaLabel = entry.name
      b.onclick = () => enter(i)
      tall.append(b)
      rooms.push({ entry, b, row, sign: signs.at(-1), side: Math.random(), player: null, x: 0, y: 0, w: 0, h: 0 })
    }
  }
  function layout() {
    const box = root.getBoundingClientRect()
    if (!box.width) return
    W = box.width
    H = box.height
    dpr = min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const wide = W - EDGE * 2 - SHAFT
    let y = max(64, H * 0.09) + W * ROOF, row = null, x = 0
    house = y
    for (const r of rooms) {
      if (r.row !== row) {
        if (row) y += rooms.find((q) => q.row === row).h + WALL
        if (r.sign.y !== undefined && r === rooms.find((q) => q.sign === r.sign)) (r.sign.y = y), place(r.sign.h, EDGE, y, wide, SIGN), (y += SIGN)
        row = r.row
        x = EDGE
      }
      const weight = (e) => (e.wide === 1 ? 1.6 : 1), all = row.reduce((s, e) => s + weight(e), 0), room = wide - WALL * (row.length - 1)
      Object.assign(r, { x, y, w: (room * weight(r.entry)) / all, h: wide * (row.length === 1 ? 0.56 : row.length === 2 ? 0.44 : 0.36) })
      x += r.w + WALL
      place(r.b, r.x, r.y, r.w, r.h)
    }
    long = y + rooms.at(-1).h + 74
    tall.style.height = long + 'px'
    if (now) Object.assign(spot, (spot.to = aim(now)))
  }
  const place = (el, x, y, w, h) => (el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`)
  // Where to stand so that a room fills the space over the note.
  function aim(r) {
    const free = H - note.offsetHeight - 14, k = min((W - 28) / r.w, (free - 74) / r.h)
    return { x: r.x + r.w / 2, y: r.y + r.h / 2, k, at: 66 + (free - 66) / 2 }
  }

  // ---- getting around
  function enter(i) {
    const r = rooms[i], { entry } = r, from = now
    if (!r) return
    now = r
    $('what').textContent = entry.name
    $('tale').textContent = entry.text
    $('small').textContent = entry.small
    note.hidden = false
    root.classList.add('in')
    note.style.animation = 'none'
    note.offsetWidth
    note.style.animation = ''
    const to = aim(r)
    if (!from) Object.assign(spot, to)
    spot.to = to
    kit.sound.one('book-note', 3.5, 0.5, from ? 1.15 : 1)
    player(r).play(true)
    if (from && from !== r && from.player) from.player.loud = false
    // The street view follows, for the way out.
    scroller.scrollTop = r.y + r.h / 2 - H / 2
  }
  function leave() {
    if (!now) return
    now.player.loud = false
    last = now
    now.b.focus({ preventScroll: true })
    now = null
    note.hidden = true
    root.classList.remove('in')
    kit.sound.one('book-note', 3.5, 0.3, 0.8)
  }
  const step = (d) => enter((rooms.indexOf(now) + d + rooms.length) % rooms.length)
  const player = (r) => (r.player ??= new Player(r.entry, { sound: kit.sound, pic }))
  function shut() {
    if (now) return leave()
    root.hidden = true
    forget()
    for (const r of rooms) r.player = null
    kit.left()
  }
  const press = (id, fn) => ($(id).onclick = () => (kit.sound.start(), fn()))
  press('shut', shut)
  press('prev', () => step(-1))
  press('next', () => step(1))
  // Inside a room the picture itself is what one touches: the same room again, the one next door, or a swipe.
  canvas.addEventListener('pointerdown', (e) => {
    kit.sound.start()
    down = [e.clientX, e.clientY]
    canvas.setPointerCapture(e.pointerId)
  })
  const local = (e) => [e.clientX - root.offsetLeft, e.clientY]
  root.addEventListener('pointermove', (e) => (eye = local(e)))
  canvas.addEventListener('pointerup', (e) => {
    if (!down || !now) return
    const dx = e.clientX - down[0], dy = e.clientY - down[1]
    down = null
    if (abs(dx) > 36 && abs(dx) > abs(dy)) return step(dx < 0 ? 1 : -1)
    // Where the camera is going counts, not where it is.
    const [px, py] = local(e), { to } = spot, x = to.x + (px - W / 2) / to.k, y = to.y + (py - to.at) / to.k, r = rooms.find((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)
    if (r === now) return player(r).play(true)
    r ? enter(rooms.indexOf(r)) : leave()
  })
  canvas.addEventListener('pointercancel', () => (down = null))
  addEventListener('keydown', (e) => {
    if (root.hidden) return
    // The game does not get to see it.
    e.stopImmediatePropagation()
    if (e.key === 'Escape') shut()
    if (now && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) step(e.key === 'ArrowRight' ? 1 : -1), e.preventDefault()
  })
  // The lift is the scroll bar.
  const lift = $('lift'), travel = () => [58, H - 118], ride = (e) => {
    const [top, low] = travel()
    scroller.scrollTop = clamp((e.clientY - top - 40) / (low - top)) * (long - H)
  }
  lift.addEventListener('pointerdown', (e) => (kit.sound.start(), lift.setPointerCapture(e.pointerId), (rider.held = true), (rider.kind = pick(kinds)), ride(e)))
  lift.addEventListener('pointermove', (e) => rider.held && ride(e))
  for (const n of ['pointerup', 'pointercancel']) lift.addEventListener(n, () => (rider.held = false))
  lift.addEventListener('wheel', (e) => (scroller.scrollTop += e.deltaY), { passive: true })
  addEventListener('resize', () => root.hidden || layout())

  // ---- every frame
  function frame(dt) {
    t += dt
    z = clamp(z + (now ? dt : -dt) / WALK)
    if (now && spot.to) for (const k of ['x', 'y', 'k', 'at']) spot[k] += (spot.to[k] - spot[k]) * (1 - exp(-dt * 11))
    const e = ease(z), top = scroller.scrollTop, k = spot.k ** e
    // The middle of that room moves from where it is on the page to where one stands in front of it.
    const px = mix(spot.x, W / 2, e), py = mix(spot.y - top, spot.at || H / 2, e)
    view.k = z ? k : 1
    view.x = z ? spot.x - px / k : 0
    view.y = z ? spot.y - py / k : top
    const seen = rooms.filter((r) => r.y < view.y + H / view.k && r.y + r.h > view.y && r.x < view.x + W / view.k && r.x + r.w > view.x)
    // Something is always going on somewhere.
    if (!now && (itch -= dt) < 0) {
      const idle = seen.filter((r) => r.player && !r.player.busy)
      if (idle.length) pick(idle).player.play(false)
      itch = 0.45 + Math.random() * 0.8
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.fillStyle = '#2b1b45'
    c.fillRect(0, 0, W, H)
    c.save()
    c.scale(view.k, view.k)
    c.translate(-view.x, -view.y)
    facade()
    for (const r of seen) room(r, dt)
    for (const s of signs) if (s.y < view.y + H / view.k && s.y + SIGN > view.y) sign(s)
    c.restore()
    shaft(dt, top, 1 - e)
  }
  // A picture over a box, its lower edge on the lower edge.
  function cover(img, x, y, w, h, at = 0.5, low = 1) {
    const s = max(w / img.width, h / img.height), sw = w / s, sh = h / s
    c.drawImage(img, (img.width - sw) * at, (img.height - sh) * low, sw, sh, x, y, w, h)
  }
  function facade() {
    const sky = pic('dusk'), roof = pic('roof'), right = W - EDGE - SHAFT
    if (view.y < house && sky) cover(sky, 0, 0, W, house + 10, 0.5, 0.75)
    c.fillStyle = ink
    c.fillRect(EDGE - 4, house - 4, W - EDGE * 2 + 8, long - house - 66)
    c.fillStyle = '#4a2350'
    c.fillRect(right + WALL + 2, house, SHAFT - WALL - 4, long - house - 72)
    if (view.y < house && roof) {
      const w = W - 4, h = w * ROOF
      c.drawImage(roof, 2, house - h + 6, w, h)
      text(c, 'The Fine Print', 2 + w * 0.478, house - h * 0.585, w * 0.066, { font: 'Shrikhand' })
    }
    text(c, 'Nothing in this house is guaranteed, including the house.', (W - SHAFT) / 2, long - 34, 13, { fill: '#b9a6c9' })
  }
  function sign({ title, y }) {
    const plate = pic('plate'), w = min(236, 60 + title.length * 11.5), h = 30, x = EDGE + (W - EDGE * 2 - SHAFT - w) / 2
    // Its ends keep their shape, however long the name.
    if (plate) for (const [a, b, p, q] of [[0, 60, 0, 26], [60, plate.width - 60, 26, w - 26], [plate.width - 60, plate.width, w - 26, w]]) c.drawImage(plate, a, 0, b - a, plate.height, x + p, y + 5, q - p + 0.4, h)
    text(c, title, x + w / 2, y + 5 + h * 0.5, 17, { font: 'Shrikhand' })
  }
  function room(r, dt) {
    const p = player(r), { x, y, w, h, entry } = r, name = entry.room, bg = pic(outside[name] ? name : 'flat-' + name), u = h / (TALL + FLOOR)
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    if (bg && outside[name]) {
      // A stretch of pavement, everybody at the same height on it.
      const sh = bg.height * 0.62, sw = min(bg.width, (sh * w) / h), low = outside[name] * bg.height + (sh * FLOOR) / (TALL + FLOOR)
      c.drawImage(bg, (bg.width - sw) * r.side, low - sh, sw, sh, x, y, w, h)
    } else if (bg) cover(bg, x, y, w, h)
    if (!now || now === r) c.globalAlpha = 1
    c.translate(x + w / 2, y + h - u * FLOOR)
    c.scale(u, u)
    // Eyes follow a finger, or drift.
    const ex = eye ? view.x + eye[0] / view.k - x - w / 2 : w * Math.sin(t * 0.6 + r.side * 9), ey = eye ? view.y + eye[1] / view.k - y - h * 0.6 : h * 0.4 * Math.sin(t * 0.43 + r.side * 5), d = Math.hypot(ex, ey) + 30
    look[0] = ex / d
    look[1] = ey / d
    p.step(dt, look)
    p.draw(c, w / 2 / u)
    c.restore()
    if (entry.ware && kit.owned().includes(entry.ware)) mine(r)
    if (z > 0 && r !== (now || last)) (c.globalAlpha = 0.55 * ease(z)), (c.fillStyle = ink), c.fillRect(x, y, w, h), (c.globalAlpha = 1)
  }
  // Yours: tied to a corner.
  function mine({ x, y, w, h, side }) {
    const tag = pic('tag')
    if (!tag) return
    const tw = h * 0.27, th = (tw * tag.height) / tag.width
    c.save()
    c.translate(x + w - tw * 0.62, y - 2)
    c.rotate(0.12 + 0.07 * Math.sin(t * 1.9 + side * 9))
    c.drawImage(tag, -tw / 2, 0, tw, th)
    text(c, 'YOURS', 0, th * 0.68, tw * 0.33, { fill: '#137a62' })
    c.restore()
  }
  function shaft(dt, top, a) {
    if (a < 0.02) return
    const [from, to] = travel(), y = mix(from, to, clamp(top / (long - H))), x = W - EDGE - SHAFT / 2 + 1, cab = pic('lift'), w = SHAFT - 1
    c.globalAlpha = a
    c.strokeStyle = ink
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(x, 0), c.lineTo(x, y + 6)
    c.stroke()
    if (cab) {
      const h = (w * cab.height) / cab.width
      c.drawImage(cab, x - w / 2, y, w, h)
      rider.player ??= new Player({ id: 'family0' }, { sound: kit.sound, pic })
      const p = rider.player
      p.step(dt, [-0.6, clamp((top - (rider.top ?? top)) / 6, -1, 1)])
      rider.top = top
      // He looks out between the bars.
      c.save()
      c.beginPath()
      c.rect(x - w * 0.29, y + h * 0.32, w * 0.58, h * 0.58)
      c.clip()
      c.translate(x, y + h * 0.89)
      c.scale(w * 0.56, w * 0.56)
      c.globalAlpha = a
      p.body(c, 'r', rider.kind, 0, 0, { mood: rider.held ? 'whee' : undefined, shade: false })
      c.restore()
      c.globalAlpha = a
      c.strokeStyle = ink
      c.lineWidth = 1.4
      c.beginPath()
      for (const q of [-0.16, 0, 0.16]) c.moveTo(x + q * w, y + h * 0.32), c.lineTo(x + q * w, y + h * 0.9)
      c.stroke()
    }
    c.globalAlpha = 1
    lift.style.transform = `translateY(${y}px)`
    // It rings at every section.
    const at = signs.findLastIndex((s) => s.y < top + H * 0.4)
    if (at !== rang && rider.held) kit.sound.one('book-lift', 6, 0.4, 1 + 0.05 * at)
    rang = at
  }
  return {
    get on() {
      return !root.hidden
    },
    open(id) {
      root.hidden = false
      note.hidden = true
      root.classList.remove('in')
      now = last = eye = null
      z = 0
      layout()
      if (id) enter(rooms.findIndex((r) => r.entry.id === id))
    },
    shut,
    frame,
    rooms,
  }
}
