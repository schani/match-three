// Trim, split and compress the raw scenery. node cut-art.mjs <raw dir>
import sharp from 'sharp'
const raw = process.argv[2], out = new URL('art/', import.meta.url).pathname
const save = (img, name, w) => img.resize({ width: w }).webp({ quality: 80, alphaQuality: 85 }).toFile(`${out}${name}.webp`)
for (const n of ['dusk', 'street', 'alley', 'park']) await save(sharp(`${raw}/${n}.png`), n, 1170)
for (const [n, w] of [['landlord', 1000], ['hand', 340]])
  await save(sharp(await sharp(`${raw}/${n}.png`).trim({ threshold: 12 }).toBuffer()), n, w)
// Islands of paint: flood the sheet, let specks join the big shape nearest to them.
function islands(data, W, H, want) {
  const label = new Int32Array(W * H), list = [], solid = (i) => data[i * 4 + 3] > 60
  for (let s = 0; s < W * H; s++) {
    if (label[s] || !solid(s)) continue
    const stack = [s], id = list.length + 1, a = { id, n: 0, x0: W, x1: 0 }
    label[s] = id
    while (stack.length) {
      const i = stack.pop(), x = i % W
      a.n++
      a.x0 = Math.min(a.x0, x)
      a.x1 = Math.max(a.x1, x)
      for (const j of [i - W, i + W, x ? i - 1 : -1, x < W - 1 ? i + 1 : -1]) if (j >= 0 && j < W * H && !label[j] && solid(j)) (label[j] = id), stack.push(j)
    }
    list.push(a)
  }
  const big = [...list].sort((a, b) => b.n - a.n).slice(0, want).sort((a, b) => a.x0 - b.x0)
  const away = (a, b) => Math.max(0, b.x0 - a.x1, a.x0 - b.x1) + Math.abs(a.x0 + a.x1 - b.x0 - b.x1) * 0.01
  const own = list.map((a) => big.reduce((m, b) => (away(a, b) < away(a, m) ? b : m)).id)
  return big.map((b) => (i) => label[i] && own[label[i] - 1] === b.id)
}
// How far every pixel is from the shape, for an even border.
function away(solid, W, H) {
  const d = new Float32Array(W * H).map((_, i) => (solid(i) ? 0 : 1e9)), r = Math.SQRT2
  const pass = (from, to, step, list) => {
    for (let i = from; i !== to; i += step) for (const [x, y, w] of list) {
      const c = (i % W) + x, n = i + x + y * W
      if (c >= 0 && c < W && n >= 0 && n < W * H && d[n] + w < d[i]) d[i] = d[n] + w
    }
  }
  pass(0, W * H, 1, [[-1, 0, 1], [0, -1, 1], [-1, -1, r], [1, -1, r]])
  pass(W * H - 1, -1, -1, [[1, 0, 1], [0, 1, 1], [1, 1, r], [-1, 1, r]])
  return d
}
// Guests are cut out like stickers: a cream border, and a thin line of ink around it.
for (const [n, names] of [['guests1', [, , 'babushka', 'achoo']], ['guests2', ['octavia', 'bruno', 'watt', 'gulp', 'leon']], ['guests3', [, 'disco', 'lou', 'gramps']], ['guests4', ['baloney', 'donna', 'pym']]]) {
  const { data, info } = await sharp(`${raw}/${n}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const parts = islands(data.map((v, i) => (i % 4 === 3 && v < 170 ? 0 : v)), info.width, info.height, names.length)
  for (const [i, mine] of parts.entries()) {
    if (!names[i]) continue
    const only = Buffer.from(data)
    for (let p = 0; p < only.length / 4; p++) if (!mine(p)) only[p * 4 + 3] = 0
    const png = await sharp(only, { raw: info }).png().toBuffer(), cut = await sharp(png).trim({ threshold: 12 }).toBuffer()
    const big = await sharp(cut).resize({ height: 460, width: 460, fit: 'inside' }).extend({ top: 20, bottom: 20, left: 20, right: 20, background: '#0000' }).raw().toBuffer({ resolveWithObject: true })
    const { width: W, height: H } = big.info, q = big.data, d = away((p) => q[p * 4 + 3] > 128, W, H)
    // Cast iron comes out too dark to draw a face on.
    if (names[i] === 'bruno')
      for (let p = 0; p < W * H * 4; p += 4) {
        const l = (q[p] + q[p + 1] + q[p + 2]) / 3, up = 66 * Math.min(1, Math.max(0, (l - 46) / 20)) * Math.min(1, Math.max(0, (200 - l) / 60))
        q[p] += up * 0.95
        q[p + 1] += up
        q[p + 2] += up * 1.2
      }
    for (let p = 0; p < W * H; p++) {
      const a = q[p * 4 + 3] / 255, k = Math.min(1, Math.max(0, 13.5 - d[p])), out = Math.min(1, Math.max(0, 18 - d[p]))
      ;[255, 243, 223].forEach((v, j) => (q[p * 4 + j] = q[p * 4 + j] * a + (v * k + [33, 23, 58][j] * (1 - k)) * (1 - a)))
      q[p * 4 + 3] = 255 * Math.max(a, out)
    }
    await save(sharp(q, { raw: big.info }), names[i], Math.round(W * 0.6))
  }
}
// Busts keep their edges but lose the glow around them. All at one scale.
{
  const { data, info } = await sharp(`${raw}/busts.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const [i, mine] of islands(data.map((v, i) => (i % 4 === 3 && v < 235 ? 0 : v)), info.width, info.height, 3).entries()) {
    const only = Buffer.from(data)
    for (let p = 0; p < only.length / 4; p++) if (!mine(p)) only[p * 4 + 3] = 0
    const cut = await sharp(await sharp(only, { raw: info }).png().toBuffer()).trim({ threshold: 12 }).toBuffer()
    await save(sharp(cut), 'bust' + i, 270)
  }
}
// One bag, three times fuller. All at one scale; drops of slime belong to the nearest bag.
{
  const { data, info } = await sharp(`${raw}/bags.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const [i, mine] of islands(data.map((v, i) => (i % 4 === 3 && v < 200 ? 0 : v)), info.width, info.height, 3).entries()) {
    const only = Buffer.from(data)
    for (let p = 0; p < only.length / 4; p++) if (!mine(p)) only[p * 4 + 3] = 0
    const cut = await sharp(await sharp(only, { raw: info }).png().toBuffer()).trim({ threshold: 12 }).png().toBuffer({ resolveWithObject: true })
    const { data: q, info: at } = await sharp(cut.data).resize(Math.round(cut.info.width * 0.53)).extend({ top: 7, bottom: 7, left: 7, right: 7, background: '#0000' }).raw().toBuffer({ resolveWithObject: true })
    const d = away((p) => q[p * 4 + 3] > 128, at.width, at.height)
    for (let p = 0; p < at.width * at.height; p++) {
      const a = q[p * 4 + 3] / 255
      ;[255, 243, 223].forEach((v, j) => (q[p * 4 + j] = q[p * 4 + j] * a + v * (1 - a)))
      q[p * 4 + 3] = 255 * Math.max(a, Math.min(1, Math.max(0, 6.5 - d[p])))
    }
    await save(sharp(q, { raw: at }), 'bag' + i, at.width)
  }
}
await save(sharp(`${raw}/hall.png`), 'hall', 1024)
// People of the street: three poses each at one scale, all standing on the lower edge, with a cream rim that lifts them off the houses.
for (const [n, tall] of Object.entries({ raccoon: 205, rats: 250, pigeon: 170, vulture: 255, bull: 215, gorilla: 265, weasel: 235, dog: 112, goose: 150, rhino: 265, mime: 230, penguin: 235, toad: 220 })) {
  const { data, info: { width: W, height: H } } = await sharp(`${raw}/${n}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const solid = data.map((v, i) => (i % 4 === 3 && v < 120 ? 0 : v)), boxes = islands(solid, W, H, 3).map((mine) => {
    const only = Buffer.from(solid), box = { only, x0: W, x1: 0, y0: H, y1: 0 }
    for (let p = 0; p < W * H; p++) {
      if (!mine(p)) only[p * 4 + 3] = 0
      else (box.x0 = Math.min(box.x0, p % W)), (box.x1 = Math.max(box.x1, p % W)), (box.y0 = Math.min(box.y0, Math.floor(p / W))), (box.y1 = Math.max(box.y1, Math.floor(p / W)))
    }
    return box
  })
  const ground = Math.max(...boxes.map((b) => b.y1)), k = tall / (boxes[0].y1 - boxes[0].y0), edge = 5
  for (const [i, { only, x0, x1, y0 }] of boxes.entries()) {
    const cut = await sharp(only, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: ground - y0 + 1 }).png().toBuffer()
    const { data: q, info } = await sharp(cut).resize({ height: Math.round((ground - y0 + 1) * k) }).extend({ top: edge, bottom: edge, left: edge, right: edge, background: '#0000' }).raw().toBuffer({ resolveWithObject: true })
    const d = away((p) => q[p * 4 + 3] > 128, info.width, info.height)
    for (let p = 0; p < info.width * info.height; p++) {
      const a = q[p * 4 + 3] / 255
      ;[255, 243, 223].forEach((v, j) => (q[p * 4 + j] = q[p * 4 + j] * a + v * (1 - a)))
      q[p * 4 + 3] = 255 * Math.max(a, Math.min(1, Math.max(0, edge - 0.5 - d[p])))
    }
    await save(sharp(q, { raw: info }), n + i, info.width)
  }
}
for (const [n, names, h] of [['things', ['barrel', 'sack', 'watch', 'notes', 'coin', ,], 120],
  ['home1', ['bed', 'bath', 'chair', 'piano', 'tv', 'fridge'], 150], ['home2', ['lamp', 'plant', 'clock', 'tank', 'horn', 'stove'], 150], ['home3', ['cake', 'loo', 'washer', 'bird', 'fire', 'desk'], 150], ['walls', ['cuckoo', 'trout', 'mirror', 'window', 'volcano', 'phone'], 100]]) {
  const { data, info } = await sharp(`${raw}/${n}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const parts = islands(data, info.width, info.height, names.length)
  for (const [i, mine] of parts.entries()) {
    if (!names[i]) continue
    const only = Buffer.from(data)
    for (let p = 0; p < only.length / 4; p++) if (data[p * 4 + 3] > 60 && !mine(p)) only[p * 4 + 3] = 0
    for (let p = 0; p < only.length / 4; p++) if (data[p * 4 + 3] <= 60 && !(mine(p - 1) || mine(p + 1) || mine(p - info.width) || mine(p + info.width))) only[p * 4 + 3] = 0
    const part = await sharp(only, { raw: info }).png().toBuffer()
    const cut = await sharp(part).trim({ threshold: 12 }).toBuffer({ resolveWithObject: true })
    await save(sharp(cut.data), names[i], Math.round(cut.info.width * Math.min(1, h / cut.info.height)))
  }
}
