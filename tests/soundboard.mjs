import { chromium } from 'playwright-core'
import { dragRate } from '../game/drag.mjs'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('External request')
  })
  await page.addInitScript(() => {
    const analyser = AudioContext.prototype.createAnalyser
    AudioContext.prototype.createAnalyser = function () {
      const meter = analyser.call(this)
      const spectrum = meter.connect(analyser.call(this))
      spectrum.fftSize = 8192
      spectrum.smoothingTimeConstant = 0
      const binHz = this.sampleRate / spectrum.fftSize
      const bins = new Float32Array(Math.ceil(520 / binHz))
      window.hasStonePitch = (hz) => {
        spectrum.getFloatFrequencyData(bins)
        const mids = bins.subarray(Math.ceil(225 / binHz))
        const peak = Math.max(...mids)
        return peak > -43 && Math.abs(bins.lastIndexOf(peak) * binHz - hz) < 10
      }
      const samples = new Float32Array(512)
      setInterval(() => {
        meter.getFloatTimeDomainData(samples)
        for (const x of samples) window.peak = Math.max(window.peak, Math.abs(x))
      }, 5)
      return meter
    }
    const start = AudioBufferSourceNode.prototype.start
    window.takes = {}
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.currentTake.push(this.buffer)
      return start.apply(this, args)
    }
  })
  await page.goto(new URL('../dist/soundboard.html', import.meta.url).href)
  const stop = page.locator('#stop')
  const pads = page.locator('.pad')
  const labels = await pads.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
  assert.equal(labels.length, 54)
  const reset = (name) => page.evaluate((name) => {
    window.peak = 0
    window.currentTake = []
    if (name) window.takes[name] = window.currentTake
  }, name)
  async function checkSilence() {
    await page.waitForTimeout(100)
    await reset()
    await page.waitForTimeout(70)
    assert.ok((await page.evaluate(() => window.peak)) < 0.001)
  }
  const chainHz = [246, 268, 293, 319, 348, 379, 414]
  let step = 0
  for (const [i, name] of labels.entries()) {
    await reset(name)
    await pads.nth(i).tap()
    await page.waitForFunction(() => window.peak > 0.001, null, { timeout: 2500 })
      .catch(() => assert.fail('Silent pad ' + name))
    if (name === 'Match' || name.startsWith('Chain ×')) {
      const hz = chainHz[step++]
      await page.waitForFunction((hz) => window.hasStonePitch(hz), hz, { polling: 8, timeout: 750 })
        .catch(() => assert.fail(name + ' missing ' + hz + ' Hz in the mix'))
    }
    assert.equal(await page.locator('#now').textContent(), name)
    await stop.tap()
    await checkSilence()
    assert.equal(await page.locator('.playing').count(), 0)
  }
  for (const pad of ['Granite', 'Gravel', 'Basalt', 'Push', 'Chain swap']) {
    const rates = await page.evaluate((name) => window.takes[name].map((b) => b.sampleRate), pad)
    assert.deepEqual(rates, [dragRate])
  }
  const choose = (name) => page.getByRole('button', { name: 'Use ' + name + ' in game' })
  assert.ok(await choose('Granite').isDisabled())
  await choose('Basalt').tap()
  assert.ok(await choose('Basalt').isDisabled())
  const using = (clip) => page.evaluate((clip) => {
    const takes = window.takes
    return Object.keys(takes).filter((name) => takes[name].includes(takes[clip][0]))
  }, clip)
  assert.deepEqual(await using('Horn'), ['Chain ×7+', 'Level clear', 'Horn'])
  assert.deepEqual(await using('Resonance'), ['Resonance'])
  const impacts = await page.evaluate(() => {
    const takes = window.takes
    const rock = ['Fracture', 'Land', 'Rupture', 'Grind', 'Horn'].map((name) => takes[name][0])
    return Object.entries(takes)
      .filter(([name]) => name === 'Match' || name.startsWith('Chain ×'))
      .map(([, buffers]) => {
        if (!buffers.every((b) => rock.includes(b))) throw Error('Unexpected chain layer')
        return buffers.filter((b) => b === takes.Land[0]).length
      })
  })
  assert.deepEqual(impacts, [1, 2, 3, 4, 5, 6, 7])
  console.log(labels.length, 'pads produced audio and stopped')
  await page.locator('#wet').tap()
  await page.locator('#solo').tap()
  await reset()
  await page.getByRole('button', { name: 'Trigger resonance' }).tap()
  await page.waitForFunction(() => window.peak > 0.001)
  assert.deepEqual(await page.evaluate(() => window.currentTake.map((b) => b.sampleRate)), [16000])
  await page.waitForSelector('.playing', { state: 'detached', timeout: 3000 })
  for (const name of ['Running water', 'Canyon wind', 'Dirge score']) {
    await page.locator('.pad[aria-pressed]').filter({ hasText: name }).tap()
  }
  assert.equal(await page.locator('.playing').count(), 3)
  await page.locator('#mute').tap()
  await checkSilence()
  await page.locator('#mute').tap()
  await page.waitForFunction(() => window.peak > 0.001)
  await page.getByRole('button', { name: 'Running water' }).tap()
  assert.equal(await page.locator('.playing').count(), 2)
  await page.keyboard.press('Escape')
  await checkSilence()
  await page.reload()
  assert.ok(await choose('Basalt').isDisabled())
  assert.deepEqual(errors, [])
  console.log('Isolation, layered ambience, mute and Escape passed')
} finally {
  await browser.close()
}
