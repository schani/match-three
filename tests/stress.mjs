import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright-core'
import { createLevel, play, NOVA, ARC, ROW, COLUMN } from '../game/engine.mjs'

const state = createLevel(0)
state.timeMs = 28000
for (const [i, power] of [
  [23, NOVA],
  [24, ARC],
  [22, ROW],
  [3, COLUMN],
  [37, NOVA],
  [40, ROW],
  [21, COLUMN],
  [27, COLUMN],
  [17, ROW],
])
  state.grid[i] += 5 * power
const turn = play(state, 23, 24)
assert.equal(turn.waves[0].hit.size, 41)
assert.equal(turn.waves[0].blasts.length, 11)

const safari = !!process.env.WEBKIT_PATH
const browser = safari
  ? await webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 402, height: 874 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'warning') console.warn(msg.text().slice(0, 150))
  })
  await page.addInitScript(
    ({ state, safari }) => {
      localStorage.setItem('fault-line.1', JSON.stringify({ state, sound: true, quiet: false }))
      if (safari) Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 })
      const gl = WebGL2RenderingContext.prototype
      const draw = gl.drawArrays,
        upload = gl.bufferData
      const samples = []
      const instanced = gl.drawArraysInstanced
      let shards = 0, particles = 0
      gl.drawArraysInstanced = function (mode, start, count, instances) {
        if (mode === this.TRIANGLES) shards = Math.max(shards, instances)
        if (mode === this.TRIANGLE_STRIP) particles = Math.max(particles, instances)
        return instanced.call(this, mode, start, count, instances)
      }
      let bytes = 0,
        active = false,
        ctx
      gl.bufferData = function (...args) {
        if (args[2] === this.STREAM_DRAW) bytes += args[1].byteLength || 0
        return upload.apply(this, args)
      }
      gl.drawArrays = function (...args) {
        if (args[2] === 3) {
          ctx = this
          if (active) samples.push([performance.now(), bytes, this.canvas.width])
          bytes = 0
        }
        return draw.apply(this, args)
      }
      window.startSample = () => {
        active = true
      }
      window.report = () => {
        active = false
        const start = samples[0][0]
        const summarize = (list) => {
          if (list.length < 2) return null
          const gaps = list
            .slice(1)
            .map((s, i) => s[0] - list[i][0])
            .sort((a, b) => a - b)
          return {
            fps: Math.round((1000 * gaps.length) / (list.at(-1)[0] - list[0][0])),
            p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1),
            worst: +gaps.at(-1).toFixed(1),
            over17: gaps.filter((v) => v > 17).length,
            peakKiB: Math.ceil(Math.max(...list.map((s) => s[1])) / 1024),
            width: list.at(-1)[2],
          }
        }
        return {
          burst: summarize(samples.filter((s) => s[0] - start >= 350 && s[0] - start < 1450)),
          total: summarize(samples),
          shards, particles,
          glError: ctx.getError(),
        }
      }
    },
    { state, safari },
  )
  await page.goto(process.argv[2] || new URL('../dist/spillway.html', import.meta.url).href)
  await page.waitForSelector('#game:not(.loading)')
  await page.getByText('Resume', { exact: true }).tap()
  await page.keyboard.press('d')
  await page.waitForTimeout(1400)
  const b = await page.locator('#board').boundingBox()
  if (!safari && process.env.CPU) {
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU) })
  }
  const tap = (col) =>
    page.touchscreen.tap(b.x + (b.width * (66 + 104 * col)) / 756, b.y + (b.width * 378) / 756)
  await tap(2)
  await page.evaluate(() => window.startSample())
  await tap(3)
  await page.waitForFunction(
    (score) => JSON.parse(localStorage.getItem('fault-line.1')).state.score === score,
    turn.s.score,
  )
  const stats = await page.evaluate(() => window.report())
  console.log(safari ? 'WebKit' : 'Chrome', process.env.CPU || 1, stats)
  assert.equal(stats.glError, 0)
  assert.ok(stats.shards > 100, 'fractures drew over 100 tumbling shards')
  assert.ok(stats.particles > 1000, 'spray and lightning rendered together')
  assert.match(await page.locator('#pacing').textContent(), /P95 .* MAX/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
