import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { app } from '../game/app.mjs'

const ctx = await chromium.launchPersistentContext('', {
  channel: 'chrome',
  headless: true,
  viewport: { width: 402, height: 874 },
  deviceScaleFactor: 3,
  hasTouch: true,
  isMobile: true,
})
let server
try {
  let url = process.argv[2]
  if (!url) {
    server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: '0' } })
    url = String((await once(server.stdout, 'data'))[0]).split('\n')[0]
  }
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (msg) => {
    if (msg.text().includes('Offline setup failed') || msg.text().includes('WebGL: INVALID'))
      errors.push(msg.text())
  })
  await page.addInitScript(() => {
    const Original = Worker
    window.framesReady = 0
    window.Worker = class extends Original {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', () => window.framesReady++)
      }
    }
  })
  const ready = () => page.waitForFunction(() => globalThis.squish?.landlord.shown === 1 && squish.street.shown === 1)
  await page.goto(url)
  await ready()
  assert.equal(await page.title(), app)
  assert.ok(await page.locator('#sheet').isHidden(), 'A new game starts right away')
  await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60000 })
  const client = await ctx.newCDPSession(page)
  const { data, errors: manifestErrors } = await client.send('Page.getAppManifest')
  assert.deepEqual(manifestErrors, [])
  const manifest = JSON.parse(data)
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.name, app)
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors, [])
  console.log('Manifest, installability and worker passed')
  await ctx.setOffline(true)
  await page.goto(new URL(manifest.start_url, url).href)
  await ready()
  const played = await page.evaluate(() => {
    squish.auto = true
    squish.advance(6, 30)
    squish.auto = false
    for (let i = 0; i < 200 && squish.board.calm < 1.5; i++) squish.advance(0.1, 30)
    return squish.board.save()
  })
  await page.getByRole('button', { name: 'Pause' }).tap()
  assert.ok(await page.getByText(app, { exact: true }).isVisible())
  const sizes = await page.evaluate(async (icons) => {
    const paths = [document.querySelector('[rel=apple-touch-icon]').href, ...icons.map((icon) => icon.src)]
    return Promise.all(
      paths.map(async (path) => {
        const img = new Image()
        img.src = path
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      }),
    )
  }, manifest.icons)
  assert.deepEqual(sizes, [
    [180, 180],
    [192, 192],
    [512, 512],
  ])
  await page.getByRole('button', { name: 'The Spillway' }).tap()
  await page.waitForSelector('#game:not(.loading)')
  const spillway = new URL('spillway.html', url).href
  assert.equal(page.url(), spillway)
  await page.waitForFunction(() => window.framesReady > 10)
  assert.ok(await page.locator('#water').isVisible())
  assert.equal(await page.evaluate(() => document.querySelector('#water').getContext('webgl2').getError()), 0)
  const b = await page.locator('#board').boundingBox()
  for (const col of [3, 2])
    await page.touchscreen.tap(b.x + (b.width * (66 + 104 * col)) / 756, b.y + (b.width * 482) / 756)
  await page.getByText('300 pts', { exact: true }).waitFor()
  await page.reload()
  await page.getByText('Resume', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Levels' }).tap()
  await page.getByRole('button', { name: 'The Tenants' }).tap()
  await ready()
  assert.equal(page.url(), url)
  assert.ok(await page.locator('#go', { hasText: 'Resume' }).isVisible())
  const kept = await page.evaluate(() => squish.board.save())
  assert.deepEqual(kept.cells, played.cells, 'Everybody is still at home')
  assert.deepEqual([kept.score, kept.goals], [played.score, played.goals])
  const crystal = new URL('first-crystal.html', url).href
  await page.goto(crystal)
  await page.waitForURL(url)
  await ready()
  await page.getByRole('button', { name: 'First Crystal' }).tap()
  await page.waitForSelector('.ready #ice')
  assert.equal(page.url(), crystal)
  await page.reload()
  await page.waitForSelector('.ready #ice')
  assert.equal(page.url(), crystal)
  await page.getByRole('button', { name: 'Menu' }).tap()
  await ready()
  assert.ok(await page.locator('#go').isVisible())
  await page.getByRole('button', { name: 'Start over' }).tap()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('tenants.game')) === null)
  await page.reload()
  await ready()
  assert.ok(await page.locator('#sheet').isHidden(), 'What was given up does not come back')
  console.log('Saved game, all levels and the way back passed offline')
  assert.deepEqual(errors, [])
  console.log('Offline launch, icons and matches passed')
} finally {
  server?.kill()
  await ctx.close()
}
