import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { hint, levels, play, won } from '../game/engine.mjs'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('External request')
  })
  await page.addInitScript(() => {
    window.decoded = 0
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const pcm = await decode.apply(this, args)
      if (pcm.length > 0) window.decoded++
      return pcm
    }
  })
  page.setDefaultTimeout(12000)
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('after-hours.1')).state)
  const tap = async (i) => {
    const b = await page.locator('#board').boundingBox()
    await page.touchscreen.tap(
      b.x + (b.width * (72 + (i % 7) * 102)) / 756,
      b.y + (b.width * (72 + Math.floor(i / 7) * 102)) / 756,
    )
  }
  const commit = async (a, b) => {
    const before = await state(),
      expected = play(before, a, b)
    await tap(a)
    await tap(b)
    await page.waitForFunction(
      (m) => JSON.parse(localStorage.getItem('after-hours.1')).state.moves < m,
      before.moves,
    )
    assert.deepEqual(await state(), expected.s)
  }
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  const initial = await state()
  assert.equal(play(initial, 0, 1), null)
  await tap(0)
  await tap(1)
  await page.waitForTimeout(500)
  assert.deepEqual(await state(), initial)
  const cdp = await page.context().newCDPSession(page)
  const box = await page.locator('#board').boundingBox()
  const point = (x) => [{ x: box.x + box.width * x, y: box.y + (box.height * 480) / 756 }]
  for (const [type, touchPoints] of [
    ['touchStart', point(0.5)],
    ['touchMove', point(0.38)],
    ['touchEnd', []],
  ])
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await page.waitForFunction(() => document.querySelector('#moves').textContent === '17')
  await page.locator('#pause').tap()
  await page.getByText('Resume', { exact: true }).tap()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('after-hours.1')).state.moves === 17)
  assert.deepEqual(await state(), play(initial, 31, 30).s)
  assert.equal(await page.evaluate(() => window.decoded), 10)
  console.log('Audio decoded. Invalid swaps, touch swipe, pause and resume passed.')
  await page.locator('#audio').tap()
  await page.reload()
  assert.equal(await page.locator('#audio').getAttribute('aria-label'), 'Enable audio')
  let s = await state()
  assert.equal(s.bestChain, 3)
  while (!won(s) && s.moves > 0) {
    const next = hint(s.grid, [0])
    await commit(...next)
    s = await state()
  }
  await page.locator('#sheet .primary').tap()
  assert.equal((await state()).index, 1)
  for (const i of [1, 2, 3, 4, 5]) {
    await page.setViewportSize(i % 2 ? { width: 375, height: 667 } : { width: 412, height: 915 })
    if (i > 1) {
      await page.locator('#level').tap()
      await page.locator('.chapter').nth(i).tap()
    }
    const l = await state()
    assert.equal(l.index, i)
    const rects = await page.evaluate(() =>
      ['#level', '#goals', '#board', 'footer'].map((sel) =>
        document.querySelector(sel).getBoundingClientRect().toJSON(),
      ),
    )
    assert.ok(rects[0].right < rects[1].left && rects[2].bottom < rects[3].top)
    await commit(
      ...(i === 5
        ? [23, 24]
        : hint(
            l.grid,
            levels[i].goals.map((g) => g[0]),
          )),
    )
    console.log(levels[i].title, 'passed')
  }
  assert.deepEqual(errors, [])
  console.log('No runtime errors or external requests')
} finally {
  await browser.close()
}
