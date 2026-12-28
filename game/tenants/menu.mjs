// The pause screen, also shown when the game is over, and the way to the other levels.
import { guests } from './guests.mjs'
const $ = (id) => document.getElementById(id), money = (n) => '$' + n.toLocaleString('en-US')

// muted: whether the sound is off. mute: switches it. keep: saves the game.
// lore: opens the fine print. cutout(name, height): a picture.
export function createMenu({ board, sound, store, muted, mute, lore, keep, cutout }) {
  const sheet = $('sheet'), [here, ...others] = $('levels').children
  const over = () => board.over === Infinity
  function write() {
    const best = store('earned') || 0
    $('heading').textContent = over() ? 'Game over' : 'The Tenants'
    $('stats').replaceChildren(...[money(board.money), 'Lease ' + board.level, `Guests ${board.crew.length}/${guests.length}`, 'Best ' + money(Math.max(best, board.score))].map((s) => Object.assign(document.createElement('span'), { textContent: s })))
    const left = over() ? board.odd.heir : []
    $('things').replaceChildren(...left.map((id) => cutout('ware-' + id, 44)))
    $('will').hidden = !left.length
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
      if (board.score > (store('earned') || 0)) store('earned', board.score)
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
  press($('lore'), () => (show(false), (board.paused = true), lore()))
  // The glass, and what it shows.
  $('lore').append(cutout('lens', 74))
  $('lore').children[1].textContent = $('lore').ariaLabel
  return menu
}
