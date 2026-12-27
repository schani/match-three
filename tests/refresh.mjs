import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { targetFPS } from '../game/timing.mjs'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: 402, height: 874 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    // Drive only the game callback with rounded high-refresh timestamps.
    // Count actual final WebGL draws independently of the dev readout.
    let next,
      frames = 0,
      last,
      changed = 0,
      t = 0
    let sounds = 0
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({ data }) => {
          if (data.type === 'special' && data.channels?.length === 2) sounds++
        })
      }
    }
    const gl = WebGL2RenderingContext.prototype
    const draw = gl.drawArrays,
      uniform = gl.uniform1f
    gl.uniform1f = function (location, value) {
      t = value
      return uniform.call(this, location, value)
    }
    gl.drawArrays = function (mode, start, count) {
      if (this.canvas.id === 'water' && count === 3) {
        frames++
        if (last !== t) changed++
        last = t
      }
      return draw.call(this, mode, start, count)
    }
    const raf = requestAnimationFrame
    window.requestAnimationFrame = (fn) => {
      if (document.getElementById('loader')?.hidden) {
        next = fn
        return 1
      }
      return raf(fn)
    }
    let start
    window.renderFrames = async ({ hz, seconds }) => {
      const gl = document.querySelector('#water').getContext('webgl2')
      const samples = []
      const begin = performance.now()
      if (start == null) {
        start = begin
        next(start)
      }
      frames = changed = 0
      let fence,
        inTime = 0
      for (let i = 1; i <= seconds * hz; i++) {
        const at = (i * 1000) / hz
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, begin + at - performance.now())))
        if (fence) {
          if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) inTime++
          gl.deleteSync(fence)
        }
        const now = performance.now()
        next(start + Math.round(at))
        samples.push(performance.now() - now)
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        gl.flush()
      }
      gl.deleteSync(fence)
      start += seconds * 1000
      samples.sort((a, b) => a - b)
      return {
        frames,
        changed,
        sounds,
        gauge: document.getElementById('fps').innerText,
        load: parseFloat(document.querySelector('.fps').style.getPropertyValue('--load')),
        score: document.getElementById('goals').innerText,
        ms: Math.round(performance.now() - begin),
        p95: +samples[Math.floor(samples.length * 0.95)].toFixed(2),
        gpuReady: inTime + '/' + (samples.length - 1),
        error: gl.getError(),
      }
    }
  })
  await page.goto(new URL('../dist/spillway.html', import.meta.url).href)
  await page.waitForSelector('#game:not(.loading)')
  await page.keyboard.press('d')
  async function check(hz, seconds) {
    const result = await page.evaluate((options) => window.renderFrames(options), { hz, seconds })
    console.log(hz + ' Hz simulated', result)
    assert.equal(result.frames, seconds * hz)
    assert.equal(result.changed, result.frames)
    assert.equal(result.error, 0)
    assert.match(result.gauge, new RegExp(hz + ' FPS'))
    assert.ok(Math.abs(result.load - (100 * hz) / targetFPS) < 1)
    return result
  }
  await check(120, 1)
  const b = await page.locator('#board').boundingBox()
  for (const col of [3, 2])
    await page.touchscreen.tap(b.x + (b.width * (66 + 104 * col)) / 756, b.y + (b.width * 482) / 756)
  const cascade = await check(120, 3)
  assert.match(cascade.score, /2,350/)
  assert.equal(cascade.sounds, 3)
  await check(60, 1)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
