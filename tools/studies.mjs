import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
const endpoint = 'https://queue.fal.run/fal-ai/kling-video/v2.5-turbo/pro/image-to-video'
const studies = [
  [
    'shockwave',
    'cold-open',
    'First, two adjacent neon tiles snap past one another, lining up three red X shapes. They pulse together shrinking, then burst into razor-sharp glowing red glass splinters. A huge red concentric circular shockwave ripples violently through the rain glass. The tiles above fall vertically into the dark holes, bounce, form a second match of cyan rings. The rings overload with intense white cores and shatter, electric blue lightning forks across the whole board between blue rings in a chain reaction. Sparks fall with gravity. Fresh icons rain down in aligned columns.',
  ],
  [
    'crossfire',
    'violet-room',
    'A razor bright magenta laser sweeps horizontally through one row. All seven neon glyphs on that row burst one after another into hundreds of tiny glass sparks. The whole row is now blank. Pieces from above drop vertically and bounce into place. A second chain reaction! Three orange triangles flare white hot. Perpendicular beams sweep down the columns like a laser-cut cross with fountains of electric sparks cascading to the bottom. Reflections of these light blasts rain down on the wet pavement. Then new neon pieces drop in to fill the gaps.',
  ],
]
async function api(url, body) {
  if (new URL(url).origin !== 'https://queue.fal.run') throw Error('Unexpected API origin')
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Key ' + process.env.FAL_API_KEY, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(90000),
  })
  if (!res.ok) throw Error('fal HTTP ' + res.status + ' ' + (await res.text()).slice(0, 160))
  return res.json()
}
async function generate([name, src, action]) {
  const file = 'concept/' + name + '.mp4',
    cache = 'tools/' + name + '.queue.json'
  if (existsSync(file)) return
  let job
  if (existsSync(cache)) job = JSON.parse(readFileSync(cache))
  else {
    const image_url = 'data:image/png;base64,' + readFileSync('concept/' + src + '.png').toString('base64')
    job = await api(endpoint, {
      image_url,
      duration: '5',
      prompt:
        'Locked-off static direct screen capture of a kinetic match-three puzzle game. No camera movement. Play the following fast decisive satisfying game actions on the grid. ' +
        action +
        ' Keep the exact graphic style. The photo above is nearly still, neon flickers lightly in the rain. No overlays.',
      negative_prompt:
        'zoom, camera movement, cuts, fingers, hands, changing text, UI warping, blurry, unrelated objects',
    })
    writeFileSync(cache, JSON.stringify({ response_url: job.response_url, status_url: job.status_url }))
    console.log(name, 'submitted')
  }
  let prev
  for (let i = 0; i < 150; i++) {
    await sleep(4500)
    const s = await api(job.status_url)
    if (prev !== s.status) console.log(name, (prev = s.status))
    if (s.status === 'COMPLETED') {
      const { video } = await api(job.response_url)
      const res = await fetch(video.url)
      if (!res.ok) throw Error('download error ' + res.status)
      const bytes = Buffer.from(await res.arrayBuffer())
      if (bytes.toString('ascii', 4, 8) !== 'ftyp') throw Error('invalid mp4')
      writeFileSync(file, bytes)
      console.log(file, bytes.length)
      return
    }
  }
}
if (!process.env.FAL_API_KEY) throw Error('Missing fal key')
await Promise.all(
  studies.map((s) =>
    generate(s).catch((e) => {
      console.error(s[0], e.message)
      process.exitCode = 1
    }),
  ),
)
