import {
  N,
  col,
  levels,
  createLevel,
  play,
  hint,
  won,
  adjacent,
  power,
  ROW,
  COLUMN,
  ARC,
  GLASS,
  kind,
} from './engine.mjs'
import { W, clamp, ease, boardView, icon } from './neon.mjs'
import { lightShow } from './effects.mjs'
import { preloadSound, unlock, mix, cue } from './audio.mjs'
import { readProgress, saveProgress } from './save.mjs'
import { asset } from './media.mjs'

const $ = (s) => document.querySelector(s),
  stage = $('#game'),
  canvas = $('#board'),
  sheet = $('#sheet')
const scene = $('#level'),
  msg = $('#message'),
  chain = $('#chain')
const view = boardView(canvas),
  fx = lightShow($('#effects'), canvas, stage)
const prefs = readProgress()
const best = prefs.best || {}
let sound = prefs.sound !== false,
  quiet = prefs.quiet ?? matchMedia('(prefers-reduced-motion: reduce)').matches
let s,
  anim,
  selected = -1,
  drag,
  advice,
  clock = 0,
  last = 0,
  lastFrame = -1,
  idle = 0,
  panel = '',
  fresh = true
const pad = (n) => String(n).padStart(2, '0')
const stereo = (i) => col(i) / 3 - 1
const save = () => saveProgress({ best, sound, quiet, state: s })
const level = () => levels[s.index]
function size() {
  const d = Math.min(1.75, ((devicePixelRatio || 1) * stage.clientWidth) / W)
  view.resize(d)
  fx.resize(d)
  lastFrame = -1
}
new ResizeObserver(size).observe(stage)
function status(st) {
  $('#moves').textContent = pad(st.moves)
  $('#moves').classList.toggle('low', st.moves < 5)
  for (const [i, el] of [...$('#goals').children].entries()) {
    el.lastChild.textContent = st.goals[i] ? pad(st.goals[i]) : '✓'
    el.classList.toggle('done', !st.goals[i])
  }
  const progress = st.goals.reduce((v, n, i) => v + 1 - n / level().goals[i][1], 0) / st.goals.length
  $('#meter i').style.width = progress * 100 + '%'
}
function clearInput() {
  idle = clock
  selected = -1
  advice = null
  drag = null
  msg.textContent = ''
}
function start(state) {
  closePanel()
  s = state
  anim = null
  clearInput()
  chain.textContent = ''
  const { tint, id, title, goals } = level()
  const style = document.documentElement.style
  style.setProperty('--shot', 'url("' + asset('assets/' + id + '.webp') + '")')
  style.setProperty('--road', 'url("' + asset('assets/' + id + '-road.webp') + '")')
  style.setProperty('--accent', tint)
  view.setScene(tint)
  fx.reset(tint)
  fx.setQuiet(quiet)
  scene.textContent = pad(s.index + 1) + ' / ' + title
  const names = ['crosses', 'circles', 'triangles', 'cups', 'slashes', 'glass panes']
  $('#goals').replaceChildren(
    ...goals.map(([k]) => {
      const el = document.createElement('span'),
        cv = document.createElement('canvas')
      icon(cv, k)
      cv.setAttribute('aria-label', names[k])
      el.append(cv, document.createTextNode(''))
      return el
    }),
  )
  status(s)
  size()
  view.render(s, clock)
  save()
  if (won(s) || !s.moves) openPanel('end')
}
function soundBtn() {
  const audio = $('#audio')
  audio.setAttribute('aria-label', sound ? 'Mute audio' : 'Enable audio')
  audio.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path fill="currentColor" d="M3 10h4l5-4v12l-5-4H3z"/>' +
    (sound ? '<path d="M15 8q4 4 0 8 M18 5q7 7 0 14"/>' : '<path d="m16 9 6 6m0-6-6 6"/>') +
    '</svg>'
}
function toggleAudio() {
  sound = !sound
  unlock(sound)
  mix(sound, !!panel)
  soundBtn()
  save()
}
function closePanel() {
  panel = ''
  sheet.close()
  for (const item of stage.children) item.inert = false
  mix(sound, false)
  drag = null
  lastFrame = -1
  idle = clock
}
function openPanel(name) {
  panel = name
  drag = null
  mix(sound, true)
  const end = won(s) || !s.moves
  const back = () => openPanel(end ? 'end' : 'pause')
  sheet.replaceChildren()
  function el(tag, text, cls = '') {
    const node = document.createElement(tag)
    node.className = cls
    node.textContent = text
    sheet.append(node)
    return node
  }
  function btn(label, fn, sub = '', cls = '') {
    const b = el('button', label, cls)
    if (sub) {
      const sp = document.createElement('span')
      sp.textContent = sub
      b.append(sp)
    }
    b.onclick = () => {
      unlock(sound)
      cue('select')
      fn()
    }
    return b
  }
  const restart = () => start(createLevel(s.index, Math.floor(Math.random() * 4294967296)))
  el('small', 'After Hours   /   ' + pad(s.index + 1) + ' of 06')
  const heading = el(
    'h1',
    name === 'end'
      ? won(s)
        ? s.index === 5
          ? 'Day breaks'
          : 'Scene clear'
        : 'Out of moves'
      : name === 'list'
        ? 'Scenes'
        : name === 'how'
          ? 'How to play'
          : level().title,
  )
  heading.id = 'heading'
  if (name === 'list') {
    levels.forEach((l, i) => {
      const b = btn(
        l.title,
        () => (i === s.index && !end ? closePanel() : start(createLevel(i))),
        best[i] ? '✓ ' + best[i].toLocaleString() : pad(i + 1),
        'chapter',
      )
      const img = document.createElement('img')
      img.src = asset('assets/' + l.id + '.webp')
      img.alt = ''
      b.prepend(img)
    })
    btn('Back', back)
  } else if (name === 'how') {
    for (const text of [
      'Swipe or tap two neighbors. Line up three matching signs to collect the targets before your moves run out.',
      'Four in a line charges a laser. An L or T creates a shockwave. Five in a line charges lightning.',
      'Swap a charged sign with any neighbor to fire it. Lightning clears the other shape. Two charged signs unleash a crossfire.',
      'A third cascade arcs to more signs. Clear a sign over cracked glass to break the pane.',
    ])
      el('p', text)
    btn('Back', back, '', 'primary')
  } else {
    const stats = el('div', '', 'stats')
    for (const text of [
      s.score.toLocaleString() + ' pts',
      s.bestChain + '× chain',
      'Best ' + (best[s.index] || 0).toLocaleString(),
    ]) {
      const v = document.createElement('span')
      v.textContent = text
      stats.append(v)
    }
    if (name === 'end') {
      if (won(s)) {
        const next = (s.index + 1) % levels.length
        btn(
          next ? 'Next  /  ' + levels[next].title : 'Start another night',
          () => start(createLevel(next)),
          '',
          'primary',
        )
      } else btn('Try again', restart, '', 'primary')
    } else btn('Resume', closePanel, '', 'primary')
    if (name !== 'end' || won(s)) btn('Restart scene', restart)
    btn('Scenes', () => openPanel('list'), pad(s.index + 1) + ' / 06')
    btn('How to play', () => openPanel('how'))
    btn(
      'Audio',
      () => {
        toggleAudio()
        openPanel(name)
      },
      sound ? 'On' : 'Off',
    )
    btn(
      'Effects',
      () => {
        quiet = !quiet
        fx.setQuiet(quiet)
        save()
        openPanel(name)
      },
      quiet ? 'Reduced' : 'Full',
    )
  }
  if (!sheet.open) sheet.show()
  for (const item of stage.children) if (item !== sheet) item.inert = true
  sheet.querySelector('button')?.focus({ preventScroll: true })
}
function endTurn() {
  const t = anim.result
  s = t.s
  anim = null
  chain.textContent = ''
  clearInput()
  status(s)
  if (won(s)) best[s.index] = Math.max(best[s.index] || 0, s.score)
  save()
  if (won(s) || !s.moves) openPanel('end')
  else if (t.reshuffle) msg.textContent = 'Reshuffled'
}
function swap(a, b) {
  if (!adjacent(a, b) || anim || panel) return
  clearInput()
  const result = play(s, a, b)
  if (result) {
    fresh = false
    $('#moves').textContent = pad(result.s.moves)
  }
  cue('swap', 1, stereo(a))
  anim = { move: [a, b], result, start: clock, index: 0, phase: 'swap' }
}
function beginWave() {
  const w = anim.result.waves[anim.index]
  anim.phase = 'wave'
  anim.start = clock
  anim.fired = new Set()
  anim.delay = w.depth === 1 ? 134 : 105
  anim.hit = false
  anim.land = false
  if (w.depth > 1) {
    chain.textContent = '×' + w.depth + '  Chain'
    if (!quiet)
      chain.animate(
        [
          { transform: 'scale(1.4)', opacity: 0.25 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 170 },
      )
  }
}
function tick() {
  const a = anim,
    elapsed = clock - a.start
  if (a.phase === 'swap') {
    const duration = quiet ? 85 : 136
    if (elapsed < duration) view.render(s, clock, { move: a.move, progress: ease(elapsed / duration) })
    else if (a.result) beginWave()
    else {
      a.phase = 'return'
      a.start = clock
      cue('miss')
    }
  } else if (a.phase === 'return') {
    view.render(s, clock, { move: a.move, progress: 1 - ease(clamp(elapsed / 142)) })
    if (elapsed >= 142) {
      anim = null
      idle = clock
    }
  } else if (a.phase === 'wave') {
    const w = a.result.waves[a.index],
      age = elapsed - a.delay,
      drop = age - w.delay - 117
    if (age >= 0 && !a.hit) {
      a.hit = true
      fx.impact(w, clock)
      cue('hit', w.depth, stereo(w.hit.keys().next().value))
      if (w.create.size) cue('charge')
      const gained = w.score - (a.index ? a.result.waves[a.index - 1].score : s.score)
      if (stage.clientHeight / stage.clientWidth > 1.77)
        msg.textContent = '+' + gained.toLocaleString() + '   /   ' + w.score.toLocaleString() + ' pts'
      for (const [j, [k]] of level().goals.entries()) {
        if (!(a.index ? a.result.waves[a.index - 1].goals[j] : s.goals[j])) continue
        const goal = $('#goals').children[j],
          rect = goal.querySelector('canvas').getBoundingClientRect(),
          bounds = stage.getBoundingClientRect()
        const targets = [...w.hit.keys()].filter((i) =>
          k === GLASS ? w.glass.includes(i) : kind(w.grid[i]) === k,
        )
        if (!targets.length) continue
        if (!quiet)
          goal.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.24)' }, { transform: 'scale(1)' }], {
            duration: 255,
            delay: 245,
          })
        for (const i of targets.slice(0, 5))
          fx.collect(
            i,
            k,
            ((rect.left + rect.width / 2 - bounds.left) * W) / bounds.width,
            ((rect.top + rect.height / 2 - bounds.top) * W) / bounds.width,
            clock + w.hit.get(i),
          )
      }
      status({ moves: a.result.s.moves, goals: w.goals })
    }
    for (const b of w.blasts)
      if (age >= b.t && !a.fired.has(b)) {
        a.fired.add(b)
        fx.blast(b, clock)
        if (a.fired.size <= 3)
          cue(b.p === ARC ? 'arc' : b.p === ROW || b.p === COLUMN ? 'beam' : 'burst', 1, stereo(b.at))
      }
    view.render(s, clock, { wave: w, age, quiet, drop: drop >= 0 ? drop : undefined })
    const end = 154 + Math.sqrt(w.distance) * 50
    if (drop >= end - 65 && !a.land) {
      cue('drop')
      a.land = true
    }
    if (drop >= end) {
      if (++a.index < a.result.waves.length) beginWave()
      else if (won(a.result.s) || !a.result.s.moves) {
        a.phase = 'outro'
        a.start = clock
        chain.textContent = ''
        if (won(a.result.s)) {
          fx.finale(clock)
          cue('win')
          msg.textContent = 'Scene clear'
        } else cue('loss')
      } else endTurn()
    }
  } else {
    view.render(a.result.s, clock)
    if (elapsed > (won(a.result.s) ? 1220 : 500)) endTurn()
  }
}
function frame(now) {
  requestAnimationFrame(frame)
  const delta = Math.max(0, Math.min(55, now - last))
  last = now
  if (panel || document.hidden) return
  clock += delta
  if (!anim && lastFrame > 0 && clock - lastFrame < 30) return
  const gap = lastFrame < 0 ? 0 : clock - lastFrame
  lastFrame = clock
  if (anim) tick()
  else {
    const intro = fresh && s.index === 0 && !s.score
    if (!advice && selected === -1 && !drag && clock - idle > (intro ? 1700 : 7200)) {
      advice = hint(
        s.grid,
        level()
          .goals.filter((g, j) => s.goals[j] > 0)
          .map((g) => g[0]),
      )
      msg.textContent = intro
        ? 'Swipe to match three'
        : advice.some((i) => power(s.grid[i]))
          ? 'Swap to discharge'
          : s.glass.length
            ? 'Clear the cracked glass'
            : ''
    }
    if (clock - idle > 1650 && !advice && msg.textContent) msg.textContent = ''
    view.render(s, clock, { selected, advice })
  }
  fx.frame(clock, gap)
}
function choose(i) {
  if (i === -1) {
    clearInput()
    return
  }
  if (selected !== -1 && adjacent(selected, i)) return swap(selected, i)
  const old = selected
  clearInput()
  selected = i === old ? -1 : i
  cue('select')
}
for (const type of ['pointerdown', 'pointerup'])
  document.addEventListener(type, () => unlock(sound), { capture: true })
canvas.addEventListener('pointerdown', (e) => {
  if (panel || anim || drag || !e.isPrimary || e.button !== 0) return
  const i = view.locate(e)
  if (i < 0) return
  advice = null
  msg.textContent = ''
  idle = clock
  drag = { i, x: e.clientX, y: e.clientY, id: e.pointerId }
  canvas.setPointerCapture(e.pointerId)
})
function trySwipe(e) {
  if (!drag || drag.id !== e.pointerId) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < canvas.clientWidth * 0.034) return
  const dest = drag.i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * N)
  const from = drag.i
  drag = null
  swap(from, dest)
}
canvas.addEventListener('pointermove', trySwipe)
canvas.addEventListener('pointerup', (e) => {
  trySwipe(e)
  if (drag?.id === e.pointerId) {
    const i = drag.i
    drag = null
    choose(i)
  }
})
canvas.addEventListener('pointercancel', () => {
  drag = null
})
$('#audio').onclick = toggleAudio
$('#pause').onclick = () => {
  if (!panel) openPanel('pause')
}
scene.onclick = () => {
  if (!panel) openPanel('list')
}
let cursor = 24
document.addEventListener('keydown', (e) => {
  unlock(sound)
  if (e.key === 'Escape') {
    if (!panel) openPanel('pause')
    else if (panel === 'list' || panel === 'how') openPanel(won(s) || !s.moves ? 'end' : 'pause')
    else if (panel === 'pause') closePanel()
    return
  }
  if (panel || anim || e.target.closest('button')) return
  const dir = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[e.key]
  if (dir) {
    e.preventDefault()
    if (adjacent(cursor, cursor + dir)) {
      if (e.shiftKey) swap(cursor, cursor + dir)
      else {
        clearInput()
        cursor += dir
        selected = cursor
      }
    }
  } else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    choose(cursor)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !panel) openPanel('pause')
  mix(sound, !!panel)
})
preloadSound()
soundBtn()
start(prefs.state ?? createLevel(0))
requestAnimationFrame(frame)
