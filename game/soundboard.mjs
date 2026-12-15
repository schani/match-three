import { makeDeck } from './deck.mjs'
import { stones, combos, drags, groups } from './sounds.mjs'
import { readDrag, saveDrag } from './save.mjs'

const $ = (selector) => document.querySelector(selector)
const buttons = new Map()
const now = $('#now')
const canvas = $('canvas')
const pen = canvas.getContext('2d')
const bins = new Uint8Array(256)
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let frame, active = false
function draw() {
  pen.clearRect(0, 0, canvas.width, canvas.height)
  if (active) deck.spectrum(bins)
  pen.fillStyle = active ? '#efbf78' : '#9b8971'
  for (let i = 0; i < 24; i++) {
    const bin = Math.round(1.24 ** i)
    const level = active ? (bins[bin] / 255) ** 1.6 : 0.12 * (1 + Math.sin(i * 1.9) * Math.cos(i * 0.56))
    const height = 4 + level * 58
    pen.fillRect(6 * i, 32 - height / 2, 3, height)
  }
  if (active && canvas.offsetWidth && !reduce.matches) frame = requestAnimationFrame(draw)
}
const deck = makeDeck((playing) => {
  for (const [pad, button] of buttons) {
    const on = playing.has(pad)
    button.classList.toggle('playing', on)
    if (pad.loop) button.setAttribute('aria-pressed', on)
  }
  $('.status').classList.remove('error')
  const latest = [...playing.keys()].pop()
  now.textContent = latest ? latest.label + (playing.size > 1 ? '  +' + (playing.size - 1) : '') : 'Tap a sound'
  active = !!latest
  cancelAnimationFrame(frame)
  draw()
})
draw()

const pressed = (el) => el.getAttribute('aria-pressed') === 'true'
for (const toggle of document.querySelectorAll('.toggle')) {
  toggle.onclick = () => toggle.setAttribute('aria-pressed', !pressed(toggle))
}
function key(pad, text = pad.label) {
  const button = document.createElement('button')
  button.className = 'pad'
  if (pad.id) button.classList.add(pad.id)
  button.setAttribute('aria-label', pad.label)
  if (pad.loop) {
    button.setAttribute('aria-pressed', 'false')
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V9a3 3 0 0 1 3-3h13m-3-3 3 3-3 3m3 5v1a3 3 0 0 1-3 3H4m3 3-3-3 3-3"/></svg>'
  }
  button.prepend(text)
  button.onclick = async () => {
    try {
      await deck.press(pad, Number(pressed($('#wet'))), pressed($('#solo')))
    } catch (error) {
      $('.status').classList.add('error')
      now.textContent = error.message
    }
  }
  buttons.set(pad, button)
  return button
}

const descriptions = { Granite: 'Heavy scrape', Gravel: 'Loose grit', Basalt: 'Deep rumble' }
function showSurface() {
  const current = readDrag()
  for (const button of $('#surfaces').querySelectorAll('.choose')) {
    const selected = button.value === current
    button.disabled = selected
    button.textContent = selected ? '✓ In game' : 'Use in game'
  }
}
for (const pad of drags) {
  const tile = document.createElement('div')
  const preview = key(pad)
  const detail = document.createElement('small')
  detail.textContent = descriptions[pad.label]
  preview.append(detail)
  const button = document.createElement('button')
  button.className = 'choose'
  button.value = pad.label
  button.setAttribute('aria-label', 'Use ' + pad.label + ' in game')
  button.onclick = () => {
    if (saveDrag(pad.label)) showSurface()
    else {
      $('.status').classList.add('error')
      now.textContent = 'Could not save sound'
    }
  }
  tile.append(preview, button)
  $('#surfaces').append(tile)
}
showSurface()
window.addEventListener('pageshow', showSurface)
window.addEventListener('storage', showSurface)

for (const { name, form, fire } of stones) {
  const tile = document.createElement('div')
  tile.className = 'stone'
  const title = document.createElement('h3')
  title.textContent = name
  const trigger = key(fire, 'Trigger')
  tile.append(title, key(form, 'Form'), trigger)
  title.onclick = () => trigger.click()
  $('#stones').append(tile)
}
for (const pad of combos) $('#combos').append(key(pad))
for (const [name, pads] of groups) {
  const section = document.createElement('section')
  const heading = document.createElement('h2')
  heading.textContent = name
  const grid = document.createElement('div')
  grid.className = 'grid'
  grid.style.setProperty('--cols', pads.length % 3 === 0 ? 3 : 4)
  for (const pad of pads) grid.append(key(pad))
  section.append(heading, grid)
  $('main').append(section)
}

const slider = $('input')
const mute = $('#mute')
let previous = slider.value
slider.oninput = () => {
  const value = Number(slider.value)
  if (value) previous = value
  mute.setAttribute('aria-pressed', !value)
  slider.style.setProperty('--volume', value + '%')
  deck.volume(value / 100)
}
mute.onclick = () => {
  slider.value = pressed(mute) ? previous : 0
  slider.oninput()
}
$('#stop').onclick = deck.stopAll
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') deck.stopAll()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) deck.stopAll()
})
