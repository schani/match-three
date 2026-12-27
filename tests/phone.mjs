import { chromium } from 'playwright-core'
import { W, X, Y } from '../game/physics.mjs'
import { specialRate } from '../game/special.mjs'
import { dragRate } from '../game/drag.mjs'
import assert from 'node:assert/strict'
import { app } from '../game/app.mjs'
import { advanceFlood, extendChain, hint, levels, play, ended, createLevel, floodMs } from '../game/engine.mjs'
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
  await page.addInitScript(({ specialRate, dragRate }) => {
    window.waterFrames = 0
    const draw = WebGL2RenderingContext.prototype.drawArrays
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      if (this.canvas.id === 'water' && args[2] === 3) window.waterFrames++
      return draw.apply(this, args)
    }
    window.drags = 0
    window.decoded = 0
    window.specials = 0
    window.splashes = []
    const connect = AudioBufferSourceNode.prototype.connect
    AudioBufferSourceNode.prototype.connect = function (output, ...args) {
      if (this.buffer?.sampleRate === 24000 && this.buffer.duration === 0.5) window.streamGain = output.gain
      return connect.call(this, output, ...args)
    }
    const playSound = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.numberOfChannels === 2 && this.buffer.sampleRate === dragRate) window.drags++
      if (this.buffer?.numberOfChannels === 2 && this.buffer.sampleRate === specialRate)
        window.specials++
      if (this.buffer?.numberOfChannels === 2 && this.buffer.sampleRate === 24000) {
        const data = this.buffer.getChannelData(0)
        if (!data.every(Number.isFinite) || !this.buffer.getChannelData(1).every(Number.isFinite))
          throw new Error('Invalid splash samples')
        if (data.some((v) => Math.abs(v) > 0.001)) window.splashes.push(this.buffer.duration)
      }
      return playSound.apply(this, args)
    }
    window.filters = []
    const filter = BaseAudioContext.prototype.createBiquadFilter
    BaseAudioContext.prototype.createBiquadFilter = function () {
      const node = filter.call(this)
      window.filters.push(node)
      return node
    }
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const pcm = await decode.apply(this, args)
      if (pcm.length > 0) window.decoded++
      return pcm
    }
  }, { specialRate, dragRate })
  page.setDefaultTimeout(12000)
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('fault-line.1')).state)
  const tap = async (i) => {
    const b = await page.locator('#board').boundingBox()
    await page.touchscreen.tap(b.x + (b.width * X(i)) / W, b.y + (b.width * Y(i)) / W)
  }
  const commit = async (a, b, gesture) => {
    const before = await state(),
      expected = play(before, a, b)
    if (gesture) await gesture(a, b)
    else {
      await tap(a)
      await tap(b)
    }
    await page.waitForFunction(
      (points) => JSON.parse(localStorage.getItem('fault-line.1')).state.score > points,
      before.score,
    )
    const after = await state()
    if (before.phase === 'flood') {
      const spent = expected.s.timeMs - after.timeMs
      assert.ok(after.timeMs <= floodMs && spent > 0, 'The inflow continues between scoring waves')
      assert.ok(after.elapsedMs > before.elapsedMs)
      if (expected.s.timeMs < floodMs) {
        advanceFlood(expected.s, after.elapsedMs - before.elapsedMs)
        assert.ok(Math.abs(expected.s.timeMs - after.timeMs) < 1, 'Matches and elapsed time set the waterline')
      }
      expected.s.timeMs = after.timeMs
      expected.s.elapsedMs = after.elapsedMs
    }
    assert.deepEqual(after, expected.s)
  }
  await page.goto(new URL('../dist/spillway.html', import.meta.url).href)
  await page.waitForSelector('#game:not(.loading)')
  assert.ok(await page.locator('#loader').isHidden())
  const initial = await state()
  assert.equal(initial.phase, 'flood')
  assert.ok(await page.locator('.count').isHidden())
  assert.equal(await page.locator('#goals').textContent(), '0 pts')
  assert.equal(await page.locator('#message').textContent(), '')
  assert.equal(await page.locator('#pause').count(), 0)
  const score = await page.locator('#goals').boundingBox()
  assert.ok(score.x + score.width > page.viewportSize().width * 0.93)
  assert.equal(await page.locator('footer').innerText(), '')
  assert.equal(await page.locator('#meter').count(), 0)
  assert.ok(await page.locator('#sheet').isHidden())
  const dev = page.locator('#flood-dev')
  assert.ok(await dev.isHidden())
  await page.getByRole('button', { name: 'Menu' }).tap()
  const repo = page.getByRole('link', { name: 'GitHub' })
  assert.ok(await repo.locator('svg').isVisible())
  assert.equal(await repo.getAttribute('href'), 'https://github.com/schani/match-three')
  assert.equal(await repo.getAttribute('target'), '_blank')
  assert.equal(await page.locator('#heading').textContent(), 'The Spillway')
  assert.doesNotMatch(await page.locator('#sheet').textContent(), /How to play|\d+s left|\d+ of \d+/i)
  await page.getByRole('button', { name: 'Dev overlay Off' }).tap()
  await page.getByRole('button', { name: 'Dev overlay On', pressed: true }).waitFor()
  await page.getByText('Resume', { exact: true }).tap()
  await dev.filter({ hasText: /\d+ FPS\s+\d+\.\d ms/ }).waitFor()
  await page.keyboard.press('d')
  assert.ok(await dev.isHidden())
  await page.keyboard.down('d')
  await page.keyboard.down('d')
  await page.keyboard.up('d')
  await dev.filter({ hasText: '%/s' }).waitFor({ state: 'visible' })
  const rise = async () => parseFloat((await dev.textContent()).split('+')[1])
  const initialRise = await rise()
  assert.ok(initialRise >= 1.481 && initialRise < 1.55)
  // The fluid is simulated at rest and frozen while the player is in the pause menu.
  const surface = () => page.evaluate(() => window.waterFrames)
  const board = () => page.evaluate(() => document.querySelector('#board').toDataURL('image/png'))
  const curtain = page.locator('#water')
  await curtain.waitFor({ state: 'visible' })
  const falls = () => page.screenshot({ clip: { x: 145, y: 58, width: 100, height: 128 } })
  const original = await falls()
  const initialBoard = await board()
  const water = await surface()
  await page.waitForTimeout(2100)
  assert.ok((await rise()) > initialRise)
  await page.keyboard.press('d')
  assert.ok(await dev.isHidden())
  assert.ok((await board()) === initialBoard)
  assert.ok(!original.equals(await falls()))
  await page.waitForTimeout(5600)
  assert.ok((await board()) === initialBoard)
  assert.equal(await page.locator('#message').textContent(), '')
  assert.ok((await surface()) !== water)
  await page.locator('#map').tap()
  const frozen = await surface()
  await page.waitForTimeout(140)
  assert.ok((await surface()) === frozen)
  await page.getByRole('button', { name: 'Effects Full' }).tap()
  await page.getByText('Resume', { exact: true }).tap()
  await curtain.waitFor({ state: 'hidden' })
  await page.locator('#map').tap()
  await page.getByRole('button', { name: 'Effects Reduced' }).tap()
  await page.getByText('Resume', { exact: true }).tap()
  await curtain.waitFor({ state: 'visible' })
  assert.equal(play(initial, 0, 1), null)
  await tap(0)
  await tap(1)
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => window.drags), 2, 'push and return')
  const idle = await state()
  assert.ok(idle.timeMs < initial.timeMs)
  assert.deepEqual(idle, { ...initial, timeMs: idle.timeMs, elapsedMs: idle.elapsedMs })
  const cdp = await page.context().newCDPSession(page)
  const swipe = async (a, b) => {
    await page.locator('#loader').waitFor({ state: 'hidden' })
    const box = await page.locator('#board').boundingBox()
    const point = (i) => [{ x: box.x + (box.width * X(i)) / W, y: box.y + (box.height * Y(i)) / W }]
    for (const [type, touchPoints] of [
      ['touchStart', point(a)],
      ['touchMove', point(b)],
      ['touchEnd', []],
    ])
      await cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  }
  await commit(31, 30, async (a, b) => {
    await swipe(a, b)
    await page.locator('#map').tap()
    await page.getByText('Resume', { exact: true }).tap()
  })
  assert.equal(await page.evaluate(() => window.specials), 3, 'two new stones and a cascade arc')
  await commit(2, 9, swipe)
  await commit(41, 34, swipe)
  assert.equal(await page.evaluate(() => window.drags), 5, 'each valid swipe pushes once')
  assert.equal(await page.evaluate(() => window.decoded), 8)
  console.log('Audio decoded. Invalid swaps, horizontal and vertical swipes, pause and resume passed.')
  await page.keyboard.press('d')
  assert.ok(await dev.isVisible())
  await page.locator('#audio').tap()
  await page.locator('#map').tap()
  const paused = await state()
  assert.equal(paused.bestChain, 3)
  await page.waitForTimeout(1200)
  assert.deepEqual(await state(), paused)
  await page.reload()
  await page.waitForSelector('#game:not(.loading)')
  assert.equal(await page.locator('#audio').getAttribute('aria-label'), 'Enable audio')
  assert.ok(await dev.isHidden())
  assert.deepEqual(await state(), paused)
  await page.getByText('Resume', { exact: true }).tap()
  await commit(22, 23, swipe)
  assert.equal(await page.evaluate(() => window.specials), 0, 'muted crystals')
  assert.equal(await page.evaluate(() => window.drags), 0, 'muted drags')
  assert.ok(!ended(await state()))
  assert.equal(await page.locator('#goals').textContent(), (await state()).score.toLocaleString() + ' pts')
  console.log('Continuous Flood, pause, reload and scoring passed')
  for (const [i, level] of levels.entries()) {
    if (i === 0) continue
    await page.setViewportSize(i % 2 ? { width: 375, height: 667 } : { width: 412, height: 915 })
    await page.locator('#map').tap()
    await page.evaluate((state) => {
      const prefs = JSON.parse(localStorage.getItem('fault-line.1'))
      localStorage.setItem('fault-line.1', JSON.stringify({ ...prefs, state }))
    }, createLevel(i))
    await page.reload()
    await page.waitForSelector('#game:not(.loading)')
    assert.equal((await state()).index, 0, level.title)
    assert.ok(await page.locator('#sheet').isHidden())
    assert.equal(await page.locator('#audio').getAttribute('aria-label'), 'Enable audio')
    const boardRect = await page.locator('#board').boundingBox()
    assert.ok(boardRect.y + boardRect.height <= (await page.locator('footer').boundingBox()).y + 1)
  }
  console.log('Disabled levels redirect to the Spillway and preserve preferences')
  const opening = play(await state(), 31, 30)
  const linked = extendChain(opening, 1, 34, 41)
  await swipe(31, 30)
  const chain = page.locator('#chain')
  await page.waitForFunction(() => document.querySelector('#chain').textContent.startsWith('×2'))
  await swipe(33, 34)
  await swipe(34, 41)
  assert.match(await chain.textContent(), /×2/)
  await page.waitForFunction(() => document.querySelector('#chain').textContent.startsWith('×3'))
  await swipe(22, 23)
  assert.match(await chain.textContent(), /×3/)
  const expected = extendChain(linked, 2, 22, 23).s
  await page.waitForFunction(
    (score) => JSON.parse(localStorage.getItem('fault-line.1')).state.score === score,
    expected.score,
  )
  const live = await state()
  assert.ok(live.timeMs > 0 && live.timeMs <= floodMs)
  assert.deepEqual(live, { ...expected, timeMs: live.timeMs, elapsedMs: live.elapsedMs })
  assert.equal(await curtain.evaluate(el => el.getContext('webgl2').getError()), 0)
  console.log('Invalid gesture and live swaps during the second and third cascades passed')
  const loadSave = async (state, quiet) => {
    await page.locator('#map').tap()
    await page.evaluate(
      ({ state, quiet }) => localStorage.setItem('fault-line.1', JSON.stringify({ state, quiet })),
      { state, quiet },
    )
    await page.reload()
    await page.getByText('Resume', { exact: true }).tap()
  }
  const stuck = { ...createLevel(0), seed: 3, score: 300, timeMs: 30500 }
  stuck.grid = stuck.grid.map((_, i) => i % 5)
  stuck.grid.splice(0, 4, 3, 3, 4, 3)
  assert.ok(play(stuck, 2, 3).reshuffle)
  await loadSave(stuck, false)
  await commit(2, 3, async (a, b) => {
    await swipe(a, b)
    await page.getByText('No swaps  ·  Fresh stones').waitFor()
  })
  assert.ok(await page.locator('#sheet').isHidden())
  await commit(...hint((await state()).grid), swipe)
  console.log('Deadlock, continuous timer, full board refill and next swap passed')
  await loadSave({ ...createLevel(0), timeMs: 25000 }, false)
  await swipe(31, 30)
  await page.waitForFunction(() => document.querySelector('#goals').textContent === '300 pts')
  await page.locator('#map').tap()
  const interrupted = await state()
  assert.equal(interrupted.score, 0)
  assert.ok(interrupted.timeMs > 0 && interrupted.timeMs <= 25000)
  await page.reload()
  await page.getByText('Resume', { exact: true }).waitFor()
  assert.deepEqual(await state(), interrupted)
  await page.getByText('Resume', { exact: true }).tap()
  await commit(31, 30, swipe)
  const splashes = await page.evaluate(() => window.splashes)
  assert.ok(splashes.filter((duration) => duration === 0.5).length >= 3, 'continuous running water')
  assert.ok(splashes.some((duration) => duration >= 0.8), 'rock entries')
  assert.ok(splashes.some((duration) => duration < 0.2), 'returning droplets')
  console.log('Cascade lowers the water and triggers rock splashes')
  await loadSave({ ...createLevel(0), timeMs: 21500 }, false)
  await swipe(31, 30)
  await page.waitForFunction(() => document.querySelector('#goals').textContent === '300 pts')
  await page.evaluate(() => {
    const now = performance.now.bind(performance)
    performance.now = () => now() + 60000
  })
  await page.getByText('Overwhelmed', { exact: true }).waitFor()
  assert.doesNotMatch(await page.locator('#sheet').textContent(), new RegExp(app + '|How to play|\\d+s left', 'i'))
  assert.equal((await state()).score, 300)
  assert.equal((await state()).timeMs, 0)
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('fault-line.1')).best[0]), 300)
  assert.ok(await page.evaluate(() => window.filters.some(f => f.type === 'lowpass' && f.frequency.value < 800)))
  console.log('Submerged audio, timeout during a cascade and high score passed')
  await page.locator('#sheet .primary').tap()
  await loadSave({ ...createLevel(0), timeMs: 1800 }, true)
  const volume = () => page.evaluate(() => window.streamGain.value)
  await page.waitForTimeout(1000)
  const playing = await volume()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('fault-line.1')).state.timeMs === 0)
  await page.waitForTimeout(400)
  assert.ok(Math.abs(await volume() - playing) < 0.05, 'Steady water volume at timeout')
  await page.getByText('Overwhelmed', { exact: true }).waitFor()
  await page.waitForTimeout(400)
  assert.ok(Math.abs(await volume() - playing) < 0.05, 'Steady water volume on the results screen')
  assert.equal((await state()).timeMs, 0)
  await page.locator('#sheet .primary').tap()
  assert.equal((await state()).phase, 'flood')
  assert.deepEqual((await state()).goals, [])
  assert.ok((await state()).timeMs > floodMs - 2000)
  assert.ok(await page.locator('#sheet').isHidden())
  console.log('Timeout and retry in reduced effects passed')
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === 'webgl2' ? null : context.call(this, name, ...args)
    }
  })
  await loadSave({ ...createLevel(0), timeMs: 23000 }, false)
  await commit(31, 30, swipe)
  assert.ok(await curtain.isHidden())
  console.log('Submerged play without WebGL passed')
  assert.deepEqual(errors, [])
  console.log('No runtime errors or external requests')
} finally {
  await browser.close()
}
