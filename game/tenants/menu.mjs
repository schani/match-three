// The pause screen, also shown when the game is over, and the way to the other levels.
import { guests } from './guests.mjs'
const $ = (id) => document.getElementById(id), money = (n) => '$' + n.toLocaleString('en-US')

// flags: name => whether it is on. flip: name => switches it. more: opens the drawer. keep: saves the game.
export function createMenu({ board, sound, store, flags, flip, more, keep }) {
  const sheet = $('sheet'), [here, ...others] = $('levels').children
  const over = () => board.over === Infinity
  function write() {
    const best = store('best') || 0
    $('heading').textContent = over() ? 'Game over' : 'The Tenants'
    $('stats').replaceChildren(...[money(board.score), 'Lease ' + board.level, `Guests ${board.crew.length}/${guests.length}`, 'Best ' + money(Math.max(best, board.score))].map((s) => Object.assign(document.createElement('span'), { textContent: s })))
    $('go').textContent = over() ? 'Try again' : 'Resume'
    $('again').hidden = over()
    $('sound').lastChild.textContent = flags.sound() ? 'On' : 'Off'
    $('effects').lastChild.textContent = flags.effects() ? 'Full' : 'Gentle'
  }
  function show(on) {
    sheet.hidden = !on
    board.paused = on
    $('more').setAttribute('aria-expanded', on)
    if (on) write(), sheet.scrollTo(0, 0), $('go').focus({ preventScroll: true })
  }
  const menu = {
    get shown() { return !sheet.hidden },
    open: () => show(true),
    close: () => over() || show(false),
    end() {
      if (board.score > (store('best') || 0)) store('best', board.score)
      if ($('drawer').hidden) show(true)
    },
  }
  const go = () => {
    if (over()) board.restart()
    show(false)
  }
  function visit(level) {
    keep()
    try {
      sessionStorage.setItem('level', level)
    } catch {}
    location.href = level + '.html'
  }
  const press = (id, fn) => (id.onclick = () => (sound.start(), fn()))
  press($('more'), menu.open)
  press($('go'), go)
  press(here, go)
  for (const b of others) press(b, () => visit(b.dataset.level))
  press($('again'), () => (board.restart(), show(false)))
  for (const id of ['sound', 'effects']) press($(id), () => (flip[id](), write()))
  press($('extras'), () => (show(false), (board.paused = true), more()))
  return menu
}
