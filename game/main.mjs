import {
  N,
  col,
  levels,
  createLevel,
  restoreLevel,
  play,
  extendChain,
  available,
  won,
  ended,
  canExtend,
  floodMs,
  floodRate,
  advanceFlood,
  floodRemaining,
  recede,
  adjacent,
  GLASS,
  kind,
} from './engine.mjs'
import { animate, targetFPS } from './timing.mjs'
import { W, clamp, swapDuration, swapMs, swapProgress } from './physics.mjs'
import { boardView, icon, landscape, loadQuarry } from './stone.mjs'
import { rockShow } from './effects.mjs'
import { preloadSound, prepareHit, setLocation, unlock, mix, cue, streamWater } from './audio.mjs'
import { readDrag, readProgress, saveProgress } from './save.mjs'

const $ = (s) => document.querySelector(s),
  stage = $('#game'),
  canvas = $('#board'),
  sheet = $('#sheet')
const msg = $('#message'),
  chain = $('#chain'),
  floodDev = $('#flood-dev'),
  fps = $('#fps'),
  rise = $('#rise'),
  loader = $('#loader')
const view = boardView(canvas),
  fx = rockShow($('#effects'), canvas, stage, view, cue, $('#water'), $('#vista'))
const spillway = 0
let quarry
const prefs = readProgress()
const best = prefs.best || {}
let sound = prefs.sound !== false,
  quiet = prefs.quiet ?? matchMedia('(prefers-reduced-motion: reduce)').matches
let s,
  since,
  nextBeat,
  anim,
  selected = -1,
  drag,
  clock = 0,
  last = 0,
  lastFrame = -1,
  idle = 0,
  panel = ''
const pad = (n) => String(n).padStart(2, '0')
const stereo = (i) => col(i) / 3 - 1
function save() {
  // A reload during a turn restores the last settled board and its clock together.
  saveProgress({ best, sound, quiet, state: anim?.before ?? s })
}
const level = () => levels[s.index]
function size() {
  const d = Math.min(1.75, (Math.min(2, devicePixelRatio || 1) * stage.clientWidth) / W)
  if (!s) return
  landscape(
    $('#vista'),
    quarry,
    (canvas.offsetTop * W) / stage.clientWidth,
    (stage.clientHeight * W) / stage.clientWidth,
    d,
  )
  view.resize(d)
  fx.resize(d)
  lastFrame = -1
}
new ResizeObserver(size).observe(stage)
function budget(st) {
  $('#moves').textContent = pad(st.moves)
  $('#moves').classList.toggle('low', st.moves <= 4)
}
function status(st) {
  if (st.phase === 'flood') {
    $('#goals').textContent = st.score.toLocaleString() + ' pts'
    return
  }
  budget(st)
  for (const [i, el] of [...$('#goals').children].entries()) {
    el.lastChild.textContent = st.goals[i] ? pad(st.goals[i]) : '✓'
    el.classList.toggle('done', !st.goals[i])
  }
}
function clearInput() {
  idle = clock
  selected = -1
  drag = null
  msg.textContent = ''
}
// The water rises in real time, independently of the animation timestep.
function countdown() {
  if (s.phase !== 'flood' || ended(s) || panel) return
  const now = performance.now()
  const before = Math.ceil(floodRemaining(s) / 1000)
  advanceFlood(s, now - (since ?? now))
  const remaining = floodRemaining(s)
  since = now
  fx.level(s.timeMs / floodMs)
  if (!s.timeMs) {
    // Count breaks already on screen, never the predicted tail of a cascade.
    if (anim?.scored) s = { ...anim.scored, timeMs: 0, elapsedMs: s.elapsedMs }
    best[s.index] = Math.max(best[s.index] || 0, s.score)
    status(s)
    clearInput()
    chain.textContent = ''
    anim = { phase: 'outro', result: { s }, start: clock, slides: [] }
    save()
    cue('breach')
    return
  }
  if (Math.ceil(remaining / 1000) !== before) save()
  if (remaining <= nextBeat) {
    cue('pressure', Math.min(1, s.timeMs / floodMs))
    nextBeat = remaining - Math.min(1600, 390 + remaining * 0.076)
  }
}
$('#fps-max').textContent = targetFPS
let frameStart, frames = 0, pageFrames = 0, previousDraw, sample = 0
const drawTimes = new Float64Array(512)
const gaps = new Float32Array(drawTimes.length)
function toggleDev() {
  floodDev.hidden = !floodDev.hidden
  frameStart = null
  if (panel) openPanel(panel)
}
function measure(now, pageCount) {
  if (floodDev.hidden) return
  const drawn = performance.now()
  if (frameStart == null) {
    previousDraw = drawn
    sample = 0
    $('#pacing').textContent = ''
    frameStart = now
    frames = pageFrames = 0
    $('#cadence').textContent = ''
    fps.textContent = 'DEV   — FPS'
    fps.parentNode.style.removeProperty('--load')
  } else {
    const index = sample++ % gaps.length
    gaps[index] = drawn - previousDraw
    drawTimes[index] = previousDraw = drawn
    frames++
    pageFrames += pageCount
    const ms = now - frameStart
    if (ms < 500) return
    const recent = []
    for (let i = 0; i < Math.min(sample, gaps.length); i++)
      if (drawTimes[i] >= drawn - 2000) recent.push(gaps[i])
    recent.sort((a, b) => a - b)
    const p95 = recent[Math.ceil(recent.length * .95) - 1]
    $('#pacing').textContent = `2s  P95 ${p95.toFixed(1)} ms  MAX ${recent.at(-1).toFixed(1)} ms`
    const rate = frames * 1000 / ms
    fps.textContent = `DEV  ${Math.round(rate)} FPS  ${(ms / frames).toFixed(1)} ms`
    fps.parentNode.style.setProperty('--load', Math.min(100, rate * 100 / targetFPS) + '%')
    $('#cadence').textContent = pageFrames < frames
      ? `PAGE  ${Math.round(pageFrames * 1000 / ms)} Hz   OFFSCREEN`
      : ''
    frameStart = now
    frames = pageFrames = 0
  }
  if (s.phase === 'flood') {
    const rate = s.timeMs ? floodRate(s.elapsedMs) : 0
    rise.textContent = `RISE +${(rate * 100000 / floodMs).toFixed(3)}%/s  ${(rate / floodRate(0)).toFixed(3)}×`
  }
}
async function prepare() {
  const pending = fx.prepare()
  if (pending) {
    loader.hidden = false
    stage.classList.add('loading')
    await pending
  }
  if (!loader.hidden) {
    if (!anim) view.render(s, clock, { selected, quiet })
    fx.frame(clock, 0)
    await new Promise(requestAnimationFrame)
    loader.hidden = true
    stage.classList.remove('loading')
    last = performance.now()
  }
}
function start(state, resume = false) {
  closePanel()
  s = state
  if (s.phase === 'flood') nextBeat = floodRemaining(s) - 1400
  anim = null
  clearInput()
  chain.textContent = ''
  const { tint, goals } = level()
  const timed = s.phase === 'flood'
  stage.classList.toggle('spillway', timed)
  const style = document.documentElement.style
  const q = quarry
  style.setProperty('--shot', 'url("' + q.background.src + '")')
  style.setProperty('--accent', tint)
  view.setScene(q)
  setLocation(level().wet)
  fx.reset(q)
  if (timed) fx.level(s.timeMs / floodMs)
  fx.setQuiet(quiet)
  $('#goals').replaceChildren(
    ...goals.map(([k]) => {
      const el = document.createElement('span'),
        cv = document.createElement('canvas')
      icon(cv, q, k)
      el.append(cv, document.createTextNode(''))
      return el
    }),
  )
  status(s)
  size()
  view.render(s, clock)
  save()
  if (ended(s)) openPanel('end')
  else if (timed && resume) openPanel('pause')
  return prepare()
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
  mix(sound, panel === 'pause')
  soundBtn()
  save()
}
function closePanel() {
  frameStart = null
  since = null
  panel = ''
  sheet.close()
  for (const item of stage.children) item.inert = false
  mix(sound, false)
  drag = null
  lastFrame = -1
  idle = clock
}
function openPanel(name) {
  if (!panel && s.phase === 'flood') {
    countdown()
    save()
    if (ended(s)) name = 'end'
  }
  panel = name
  drag = null
  if (panel === 'pause') mix(sound, true)
  const end = ended(s)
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
  const pickLevel = () => {
    sheet.replaceChildren()
    el('small', 'Fault Line')
    el('h1', 'Levels').id = 'heading'
    btn(level().title, end ? restart : closePanel, 'Best ' + (best[s.index] || 0).toLocaleString())
    btn('First Crystal', () => {
      try {
        sessionStorage.setItem('fault-line.level', 'first-crystal')
      } catch {}
      location.href = 'first-crystal.html'
    })
    btn('Back', () => openPanel(name), '', 'primary')
    sheet.querySelector('button').focus({ preventScroll: true })
  }
  const restart = () => start(createLevel(spillway, Math.floor(Math.random() * 4294967296)))
  if (!end) el('small', 'Fault Line')
  el('h1', end ? 'Overwhelmed' : level().title).id = 'heading'
  const stats = el('div', '', 'stats')
  for (const text of [
    (anim?.scored ?? s).score.toLocaleString() + ' pts',
    (anim?.scored ?? s).bestChain + '× chain',
    'Best ' + (best[s.index] || 0).toLocaleString(),
  ]) {
    const v = document.createElement('span')
    v.textContent = text
    stats.append(v)
  }
  if (end) {
    btn('Try again', restart, '', 'primary')
  } else {
    btn('Resume', closePanel, '', 'primary')
    btn('Restart level', restart)
  }
  btn('Levels', pickLevel)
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
      prepare()
      save()
      openPanel(name)
    },
    quiet ? 'Reduced' : 'Full',
  )
  btn('Dev overlay', toggleDev, floodDev.hidden ? 'Off' : 'On').setAttribute('aria-pressed', String(!floodDev.hidden))
  const repo = el('a', 'GitHub')
  repo.href = 'https://github.com/schani/match-three'
  repo.target = '_blank'
  repo.rel = 'noopener noreferrer'
  repo.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" fill="white" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"/></svg>')
  const arrow = document.createElement('span')
  arrow.setAttribute('aria-hidden', 'true')
  arrow.textContent = '↗'
  repo.append(arrow)
  if (!sheet.open) sheet.show()
  for (const item of stage.children) if (item !== sheet) item.inert = true
  sheet.querySelector('button')?.focus({ preventScroll: true })
}
function endTurn() {
  const t = anim.result
  if (s.phase === 'flood') {
    t.s.timeMs = s.timeMs
    t.s.elapsedMs = s.elapsedMs
  }
  s = t.s
  anim = null
  chain.textContent = ''
  if (t.reshuffle || ended(s)) clearInput()
  else {
    idle = clock
    msg.textContent = ''
  }
  status(s)
  if (won(s)) best[s.index] = Math.max(best[s.index] || 0, s.score)
  save()
  if (ended(s)) openPanel('end')
  else if (quiet && t.reshuffle) msg.textContent = 'Fresh stones'
}
function playable(i) {
  if (i < 0 || panel || !s || ended(s)) return false
  if (!anim) return true
  if (!anim.result || anim.phase === 'outro' || anim.phase === 'refill') return false
  const w = anim.result.waves[anim.index]
  if (anim.phase === 'swap' && anim.move.includes(i)) return false
  return canExtend(w) && available(w, i, anim.landed)
}

function swap(a, b) {
  countdown()
  if (!adjacent(a, b) || !playable(a) || !playable(b)) return
  const immersion = (fx.immersion(a) + fx.immersion(b)) / 2
  if (anim) {
    selected = -1
    const result = extendChain(anim.result, anim.index, a, b, anim.landed)
    if (!result) {
      cue('miss', 1, stereo(a), immersion)
      return
    }
    anim.result = result
    fx.displace(a, b)
    view.swap(a, b)
    const duration = swapDuration(quiet ? 75 : 148, immersion)
    anim.slides.push({ a, b, start: clock, duration })
    if (s.phase !== 'flood') budget(result.s)
    cue('swap', { duration, surface: readDrag(), to: stereo(b) }, stereo(a), immersion)
    return
  }
  clearInput()
  const result = play(s, a, b)
  fx.displace(a, b)
  if (result) {
    view.swap(a, b)
    if (s.phase !== 'flood') budget(result.s)
  }
  const duration = swapDuration(quiet ? 85 : swapMs, immersion)
  const surface = readDrag()
  cue('swap', { duration, surface, to: stereo(b), settle: !!result }, stereo(a), immersion)
  anim = { move: [a, b], duration, surface, immersion, slides: [], result, start: clock, index: 0, phase: 'swap' }
  if (result && s.phase === 'flood') anim.before = { ...s }
}
function beginWave() {
  const w = anim.result.waves[anim.index]
  prepareHit(w, fx.immersion)
  view.prepareWave(w)
  anim.phase = 'wave'
  anim.start = clock
  anim.fired = new Set()
  anim.delay = quiet ? 95 : Math.max(122, 190 - (w.depth - 1) * 19)
  anim.immersion = [...w.hit.keys()].reduce((sum, i) => sum + fx.immersion(i), 0) / w.hit.size
  cue('stress', w.depth, stereo(w.hit.keys().next().value), anim.immersion)
  anim.hit = false
  anim.settled = false
  anim.falling = null
  anim.landed = null
  if (!playable(selected)) selected = -1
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
function advanceFall(a, elapsed) {
  let energy = 0, position = 0, immersed = 0
  a.settled = a.falling.advance(elapsed, (i, speed, y) => {
    const weight = (speed / 1000) ** 2
    fx.settle(i, speed, y)
    energy += weight
    position += stereo(i) * weight
    immersed += fx.immersion(i, y) * weight
  })
  if (energy) cue('drop', Math.min(1.8, Math.sqrt(energy)), position / energy, immersed / energy)
}

function refill(a, elapsed) {
  if (!a.falling) {
    a.falls ??= a.result.s.grid.map(() => N)
    a.release ??= fx.collapse(a.falls, true)
    if (!quiet && !a.release.advance(elapsed)) {
      view.render(a.result.waves.at(-1).checkpoint, clock, { release: a.release.bodies })
      return
    }
    view.fall(a)
    a.falling = fx.collapse(a.falls)
    a.start = clock
  }
  if (!quiet) advanceFall(a, clock - a.start)
  view.render(a.result.s, clock, { drop: quiet ? undefined : a.falling.bodies })
  if (quiet || a.settled) endTurn()
}

function tick() {
  const a = anim,
    elapsed = clock - a.start
  if (a.slides.length) a.slides = a.slides.filter((slide) => clock - slide.start < slide.duration)
  if (a.phase === 'swap') {
    const { duration } = a
    if (elapsed < duration) {
      const progress = swapProgress(elapsed / duration)
      if (a.result)
        view.render(a.result.waves[0], clock, {
          move: [a.move[1], a.move[0]],
          progress: 1 - progress,
          slides: a.slides,
          selected,
        })
      else view.render(s, clock, { move: a.move, progress })
    } else if (a.result) {
      beginWave()
      view.render(a.result.waves[0], clock, { slides: a.slides, selected })
    } else {
      a.phase = 'return'
      a.start = clock
      a.duration *= 0.85
      const back = { duration: a.duration, surface: a.surface, to: stereo(a.move[0]), returning: true }
      cue('swap', back, stereo(a.move[1]), a.immersion)
    }
  } else if (a.phase === 'return') {
    const { duration } = a
    view.render(s, clock, { move: a.move, progress: 1 - swapProgress(clamp(elapsed / duration)) })
    if (elapsed >= duration) {
      anim = null
      idle = clock
    }
  } else if (a.phase === 'wave') {
    const w = a.result.waves[a.index],
      age = elapsed - a.delay,
      drop = age - w.delay - (quiet ? 65 : Math.max(78, 126 - w.depth * 12))
    if (age >= 0 && !a.hit) {
      a.hit = true
      fx.impact(w, clock - age)
      cue('hit', { wave: w, immersionAt: fx.immersion }, stereo(w.hit.keys().next().value), a.immersion)
      const gain = '+' + w.gained.toLocaleString()
      if (s.phase === 'flood') {
        // Apply only the wave that just broke, even if a live swap rebuilt the tail.
        const before = floodRemaining(s)
        s.timeMs = recede(s.timeMs, w.gained)
        const credit = floodRemaining(s) - before
        nextBeat += credit
        fx.level(s.timeMs / floodMs, true)
        msg.textContent = gain + ' pts' + (credit >= 100 ? '  ·  +' + (credit / 1000).toFixed(1) + ' s' : '')
      } else if (stage.clientHeight / stage.clientWidth > 1.77)
        msg.textContent = gain + '   /   ' + w.score.toLocaleString() + ' pts'
      a.scored = w.checkpoint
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
            ((rect.left + rect.width / 2 - bounds.left) * W) / bounds.width,
            ((rect.top + rect.height / 2 - bounds.top) * W) / bounds.width,
            clock + w.hit.get(i),
          )
      }
      status(w.checkpoint)
    }
    for (const b of w.blasts)
      if (age >= b.t && !a.fired.has(b)) {
        a.fired.add(b)
        fx.blast(b)
      }
    if (drop >= 0) {
      if (!a.falling) {
        view.fall(w)
        a.falling = fx.collapse(w.falls)
        a.landed = new Set(w.create.keys())
      }
      advanceFall(a, drop)
      for (const p of a.falling.bodies) {
        if (!p) continue
        if (p.struck && p.h < 0.5 && Math.abs(p.vy) < 15) a.landed.add(p.i)
        else a.landed.delete(p.i)
      }
    }
    view.render(s, clock, { wave: w, age, quiet, drop: a.falling?.bodies, slides: a.slides, selected })
    if (a.settled && !a.slides.length) {
      if (++a.index < a.result.waves.length) beginWave()
      else if (a.result.reshuffle) {
        clearInput()
        chain.textContent = ''
        msg.textContent = 'No swaps  ·  Fresh stones'
        cue('refill', 1, 0, fx.immersion(24))
        a.phase = 'refill'
        a.falling = null
        a.start = clock
      } else if (ended(a.result.s)) {
        a.phase = 'outro'
        a.start = clock
        chain.textContent = ''
        if (won(a.result.s)) {
          fx.finale()
          cue('win')
          msg.textContent = 'Level clear'
        } else cue('loss')
      } else endTurn()
    }
  } else if (a.phase === 'refill') {
    refill(a, elapsed)
  } else {
    view.render(a.result.s, clock)
    if (elapsed > (won(a.result.s) ? 1220 : s.phase === 'flood' ? 950 : 500)) endTurn()
  }
}
function frame(now, pageCount) {
  streamWater()
  const delta = Math.max(0, Math.min(55, now - last))
  last = now
  if (panel || document.hidden || !loader.hidden) return
  clock += delta
  countdown()
  if (quiet && !anim && lastFrame > 0 && clock - lastFrame < 60) return
  const gap = lastFrame < 0 ? 0 : clock - lastFrame
  lastFrame = clock
  if (anim) tick()
  else {
    if (clock - idle > (s.score ? 1650 : 3000) && msg.textContent) msg.textContent = ''
    view.render(s, clock, { selected, quiet })
  }
  fx.frame(clock, gap)
  measure(now, pageCount)
}
function choose(i) {
  if (i === -1) {
    clearInput()
    return
  }
  if (selected !== -1 && adjacent(selected, i)) return swap(selected, i)
  const old = selected
  if (!anim) clearInput()
  selected = i === old ? -1 : i
  cue('select', 1, stereo(i), fx.immersion(i))
}
for (const type of ['pointerdown', 'pointerup'])
  document.addEventListener(type, () => unlock(sound), { capture: true })
canvas.addEventListener('pointerdown', (e) => {
  if (panel || drag || !e.isPrimary || e.button !== 0) return
  const i = view.locate(e)
  if (!playable(i)) return
  if (!anim) msg.textContent = ''
  idle = clock
  drag = { i, identity: view.stones[i]?.identity, x: e.clientX, y: e.clientY, id: e.pointerId }
  canvas.setPointerCapture(e.pointerId)
})
function trySwipe(e) {
  if (!drag || drag.id !== e.pointerId) return
  if (!playable(drag.i) || view.stones[drag.i]?.identity !== drag.identity) {
    drag = null
    return
  }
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
$('#map').onclick = () => {
  if (!panel) openPanel('pause')
}
let cursor = 24
document.addEventListener('keydown', (e) => {
  unlock(sound)
  if (!s || !loader.hidden) return
  if (e.key.toLowerCase() === 'd' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
    toggleDev()
    return
  }
  if (e.key === 'Escape') {
    if (!panel) openPanel('pause')
    else if (panel === 'pause') closePanel()
    return
  }
  if (panel || anim?.phase === 'outro' || e.target.closest('button')) return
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
  if (s && document.hidden && !panel) openPanel('pause')
  mix(sound, panel === 'pause')
})
preloadSound()
soundBtn()
loadQuarry(levels[spillway], spillway)
  .then(async (data) => {
    quarry = data
    const saved = prefs.state?.index === spillway ? prefs.state : null
    await start(restoreLevel(saved), saved?.phase === 'flood')
    animate(frame, () => fx.independent && !panel && !document.hidden && loader.hidden)
    if (location.protocol !== 'file:' && isSecureContext && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Offline setup failed', e))
  })
  .catch((error) => {
    console.error(error)
    loader.hidden = true
    stage.classList.remove('loading')
    msg.textContent = 'Unable to load the stone artwork. Reload to try again.'
  })
