// The pause screen, also shown when the game is over, and the way to the other levels.
import { guests } from './guests.mjs'
const $ = (id) => document.getElementById(id), money = (n) => '$' + n.toLocaleString('en-US')

// muted: whether the sound is off. mute: switches it. keep: saves the game.
export function createMenu({ board, sound, store, muted, mute, keep }) {
  const sheet = $('sheet'), [here, ...others] = $('levels').children
  const over = () => board.over === Infinity
  function write() {
    const best = store('best') || 0
    $('heading').textContent = over() ? 'Game over' : 'The Tenants'
    $('stats').replaceChildren(...[money(board.score), 'Lease ' + board.level, `Guests ${board.crew.length}/${guests.length}`, 'Best ' + money(Math.max(best, board.score))].map((s) => Object.assign(document.createElement('span'), { textContent: s })))
    $('go').textContent = over() ? 'Try again' : 'Resume'
    $('again').hidden = over()
    $('sound').lastChild.textContent = muted() ? 'Off' : 'On'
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
      show(true)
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
  press($('sound'), () => (mute(), write()))
  return menu
}
