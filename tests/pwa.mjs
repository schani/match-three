import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright-core'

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
  page.on('pageerror', (e) => errors.push(e.message))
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
  await page.goto(url)
  await page.waitForSelector('#game:not(.loading)')
  assert.ok(await page.locator('#loader').isHidden())
  await page.waitForFunction(() => navigator.serviceWorker?.controller && window.framesReady >= 10)
  const client = await ctx.newCDPSession(page)
  const { data, errors: manifestErrors } = await client.send('Page.getAppManifest')
  assert.deepEqual(manifestErrors, [])
  const manifest = JSON.parse(data)
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.name, 'Fault Line')
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors, [])
  console.log('Manifest, installability and worker passed')
  await page.locator('#map').tap()
  await ctx.setOffline(true)
  await page.goto(new URL(manifest.start_url, url).href)
  await page.getByText('Resume', { exact: true }).tap()
  await page.waitForFunction(() => window.framesReady > 10)
  assert.ok(await page.locator('#water').isVisible())
  assert.equal(await page.evaluate(() => document.querySelector('#water').getContext('webgl2').getError()), 0)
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
  const b = await page.locator('#board').boundingBox()
  for (const col of [3, 2])
    await page.touchscreen.tap(b.x + (b.width * (66 + 104 * col)) / 756, b.y + (b.width * 482) / 756)
  await page.getByText('300 pts', { exact: true }).waitFor()
  await page.goto(url)
  await page.getByText('Resume', { exact: true }).waitFor()
  const crystal = new URL('first-crystal.html', url).href
  await page.goto(crystal)
  await page.getByText('Resume', { exact: true }).waitFor()
  assert.equal(page.url(), url, 'Only the picker opens First Crystal')
  await page.getByRole('button', { name: 'Levels' }).tap()
  await page.getByRole('button', { name: 'The Spillway' }).tap()
  assert.ok(await page.locator('#sheet').isHidden())
  await page.locator('#map').tap()
  await page.getByRole('button', { name: 'Levels' }).tap()
  await page.getByRole('button', { name: 'First Crystal' }).tap()
  await page.waitForSelector('.ready #ice')
  assert.equal(page.url(), crystal)
  await page.reload()
  await page.waitForSelector('.ready #ice')
  assert.equal(page.url(), crystal)
  await page.getByRole('button', { name: 'Menu' }).tap()
  await page.getByText('Resume', { exact: true }).waitFor()
  console.log('Level picker, redirect and offline First Crystal passed')
  assert.deepEqual(errors, [])
  console.log('Offline launch, icons, full-effects match and reload passed')
} finally {
  server?.kill()
  await ctx.close()
}
