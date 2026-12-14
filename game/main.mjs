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
import { W, clamp, swapDuration } from './physics.mjs'
import { ease, boardView, icon, landscape, loadQuarry } from './stone.mjs'
import { rockShow } from './effects.mjs'
import { preloadSound, setLocation, unlock, mix, cue, streamWater } from './audio.mjs'
import { readProgress, saveProgress } from './save.mjs'

const $ = (s) => document.querySelector(s),
  stage = $('#game'),
  canvas = $('#board'),
  sheet = $('#sheet')
const scene = $('#level'),
  msg = $('#message'),
  chain = $('#chain'),
  floodDev = $('#flood-dev')
const view = boardView(canvas),
  fx = rockShow($('#effects'), canvas, stage, view, cue, $('#water'), $('#vista'))
let scenes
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
  const d = Math.min(1.75, ((devicePixelRatio || 1) * stage.clientWidth) / W)
  if (!s) return
  landscape(
    $('#vista'),
    scenes[s.index],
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
  if (st.phase === 'flood') {
    $('#meter i').style.width = (100 * st.timeMs) / floodMs + '%'
    return
  }
  $('#moves').textContent = pad(st.moves)
  $('#moves').classList.toggle('low', st.moves <= 4)
}
function status(st) {
  budget(st.phase === 'flood' ? s : st)
  if (st.phase === 'flood') {
    $('#goals').textContent = st.score.toLocaleString() + ' pts'
    return
  }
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
  if (!floodDev.hidden) {
    const rate = s.timeMs ? floodRate(s.elapsedMs) : 0
    const rise = (rate * 100 * 1000) / floodMs
    const text = `DEV  RISE +${rise.toFixed(3)}%/s  ${(rate / floodRate(0)).toFixed(3)}×`
    if (floodDev.textContent !== text) floodDev.textContent = text
  }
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
    msg.textContent = 'The water reached the top'
    return
  }
  if (Math.ceil(remaining / 1000) !== before) {
    budget(s)
    save()
  }
  if (remaining <= nextBeat) {
    cue('pressure', Math.min(1, s.timeMs / floodMs))
    nextBeat = remaining - Math.min(1600, 390 + remaining * 0.076)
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
  $('.legend span').textContent = timed ? 'The Flood' : 'Fault Line'
  scene.textContent = timed ? 'Best  ·  ' + (best[s.index] || 0).toLocaleString() : pad(s.index + 1) + ' / ' + level().title
  const style = document.documentElement.style
  const q = scenes[s.index]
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
  else if (timed) msg.textContent = 'Match stones to lower the water'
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
  mix(sound, true)
  const end = ended(s)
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
  el('small', 'Fault Line   /   ' + pad(s.index + 1) + ' of ' + pad(levels.length))
  const heading = el(
    'h1',
    name === 'end'
      ? won(s)
        ? s.index === levels.length - 1
          ? 'Journey complete'
          : 'Level clear'
        : s.phase === 'flood'
          ? 'Overwhelmed'
          : 'Out of moves'
      : name === 'list'
        ? 'Levels'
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
        best[i] ? (l.phase === 'flood' ? 'Best ' : '✓ ') + best[i].toLocaleString() : pad(i + 1),
        'chapter',
      )
      const img = document.createElement('img')
      img.src = scenes[i].background.src
      img.alt = ''
      b.prepend(img)
    })
    btn('Back', back)
  } else if (name === 'how') {
    for (const text of [
      'Swipe or tap two neighbors. Match three or more. Keep swapping settled stones during cascades to extend your chain.',
      s.phase === 'flood'
        ? 'The water rises faster the longer you play. Matches lower it. Bigger breaks and chains buy more time. Submerged stones move more slowly. If the water reaches the top, the run ends.'
        : 'Collect the marks at the top before you run out of moves.',
      'If no swap is possible, fresh stones fall into place. You keep your progress.',
      'Four makes a gold seam that splits a row or column. An L or T makes a molten shockwave stone. Five creates blue resonance crystals.',
      'Swap a glowing stone with any neighbor to activate it. Resonance breaks all stones bearing the other mark. Swap two charged stones to unleash a quake.',
      'A third cascade strikes more matching stones. Match a stone with a white fracture to clear the crack beneath it.',
    ])
      el('p', text)
    btn('Back', back, '', 'primary')
  } else {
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
    if (s.phase === 'flood')
      el('p', end ? 'The water reached the top.' : 'The Flood  ·  ' + Math.ceil(floodRemaining(s) / 1000) + 's left')
    if (name === 'end') {
      if (won(s)) {
        const next = (s.index + 1) % levels.length
        btn(
          next ? 'Next  /  ' + levels[next].title : 'Return to the Spillway',
          () => start(createLevel(next)),
          '',
          'primary',
        )
      } else btn('Try again', restart, '', 'primary')
    } else btn('Resume', closePanel, '', 'primary')
    if (name !== 'end' || won(s)) btn('Restart level', restart)
    btn('Levels', () => openPanel('list'), pad(s.index + 1) + ' / ' + pad(levels.length))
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
    cue('swap', duration, stereo(a), immersion)
    return
  }
  clearInput()
  const result = play(s, a, b)
  fx.displace(a, b)
  if (result) {
    view.swap(a, b)
    if (s.phase !== 'flood') budget(result.s)
  }
  const duration = swapDuration(quiet ? 85 : 192, immersion)
  cue('swap', duration, stereo(a), immersion)
  anim = { move: [a, b], duration, immersion, slides: [], result, start: clock, index: 0, phase: 'swap' }
  if (result && s.phase === 'flood') anim.before = { ...s }
}
function beginWave() {
  const w = anim.result.waves[anim.index]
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
      const progress = ease(elapsed / duration)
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
      cue('miss', 1, stereo(a.move[0]), a.immersion)
    }
  } else if (a.phase === 'return') {
    const duration = a.duration * 0.85
    view.render(s, clock, { move: a.move, progress: 1 - ease(clamp(elapsed / duration)) })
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
function frame(now) {
  requestAnimationFrame(frame)
  streamWater()
  const delta = Math.max(0, Math.min(55, now - last))
  last = now
  if (panel || document.hidden) return
  clock += delta
  countdown()
  if (!anim && lastFrame > 0 && clock - lastFrame < (quiet ? 60 : level().wet ? 15 : 30)) return
  const gap = lastFrame < 0 ? 0 : clock - lastFrame
  lastFrame = clock
  if (anim) tick()
  else {
    if (clock - idle > (s.score ? 1650 : 3000) && msg.textContent) msg.textContent = ''
    view.render(s, clock, { selected, quiet })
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
$('#pause').onclick = () => {
  if (!panel) openPanel('pause')
}
scene.onclick = () => {
  if (!panel) openPanel('list')
}
$('#map').onclick = scene.onclick
let cursor = 24
document.addEventListener('keydown', (e) => {
  unlock(sound)
  if (!s) return
  if (e.key.toLowerCase() === 'd' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
    floodDev.hidden = !floodDev.hidden
    return
  }
  if (e.key === 'Escape') {
    if (!panel) openPanel('pause')
    else if (panel === 'list' || panel === 'how') openPanel(ended(s) ? 'end' : 'pause')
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
  mix(sound, !!panel)
})
preloadSound()
soundBtn()
Promise.all(levels.map(loadQuarry))
  .then((data) => {
    scenes = data
    start(restoreLevel(prefs.state), prefs.state?.phase === 'flood')
    stage.classList.remove('loading')
    requestAnimationFrame(frame)
  })
  .catch((error) => {
    console.error(error)
    stage.classList.remove('loading')
    msg.textContent = 'Unable to load the stone artwork. Reload to try again.'
  })
