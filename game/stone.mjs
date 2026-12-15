import { W, S, P, X, Y, clamp, cells, swapProgress } from './physics.mjs'
import { N, COUNT, COLUMN, NOVA, ARC, kind, power, GLASS } from './engine.mjs'
import { asset } from './media.mjs'
import { gameCanvas } from './timing.mjs'

// Each material uses several different faces sampled from its own concept painting.
// Source coordinates are in the native 887 × 1774 texture space.
const quarries = [
  {
    top: 425,
    base: 1444,
    names: ['rings', 'tridents', 'wedges', 'diamonds', 'bars'],
    faces: [
      [
        [801, 588],
        [210, 713],
        [685, 1078],
        [89, 1197],
      ],
      [
        [326, 585],
        [89, 712],
        [687, 710],
        [447, 833],
      ],
      [
        [446, 592],
        [327, 714],
        [686, 837],
        [805, 1081],
      ],
      [
        [207, 586],
        [564, 712],
        [810, 834],
        [446, 1199],
      ],
      [
        [90, 587],
        [566, 586],
        [445, 715],
        [569, 834],
      ],
    ],
  },
  {
    top: 439,
    base: 1450,
    names: ['rings', 'gates', 'wedges', 'crosses', 'bars'],
    faces: [
      [
        [210, 610],
        [451, 734],
        [805, 731],
        [702, 1106],
      ],
      [
        [85, 613],
        [685, 608],
        [329, 738],
        [205, 849],
      ],
      [
        [572, 610],
        [203, 732],
        [687, 729],
        [447, 851],
      ],
      [
        [331, 606],
        [568, 731],
        [84, 863],
        [812, 861],
      ],
      [
        [442, 602],
        [807, 609],
        [83, 735],
        [334, 857],
      ],
    ],
  },
  {
    top: 394,
    base: 1428,
    names: ['disks', 'gates', 'wedges', 'crosses', 'bars'],
    faces: [
      [
        [209, 583],
        [448, 709],
        [811, 710],
        [690, 1081],
      ],
      [
        [82, 586],
        [693, 584],
        [325, 707],
        [200, 829],
      ],
      [
        [569, 579],
        [202, 707],
        [691, 704],
        [448, 835],
      ],
      [
        [324, 581],
        [569, 702],
        [84, 834],
        [811, 833],
      ],
      [
        [441, 583],
        [815, 581],
        [83, 707],
        [324, 835],
      ],
    ],
  },
  {
    top: 437,
    base: 1444,
    names: ['disks', 'bars', 'wedges', 'diamonds', 'slashes'],
    faces: [
      [
        [568, 604],
        [199, 733],
        [692, 850],
        [806, 1096],
      ],
      [
        [447, 601],
        [800, 598],
        [83, 732],
        [683, 725],
      ],
      [
        [83, 605],
        [690, 606],
        [321, 728],
        [210, 850],
      ],
      [
        [329, 603],
        [451, 730],
        [805, 727],
        [567, 849],
      ],
      [
        [205, 610],
        [570, 730],
        [79, 845],
        [445, 847],
      ],
    ],
  },
  {
    top: 428,
    base: 1450,
    names: ['rings', 'angles', 'wedges', 'plus', 'bars'],
    faces: [
      [
        [203, 603],
        [443, 727],
        [321, 851],
        [690, 856],
      ],
      [
        [76, 601],
        [692, 598],
        [325, 724],
        [565, 850],
      ],
      [
        [442, 604],
        [814, 604],
        [202, 731],
        [689, 725],
      ],
      [
        [566, 602],
        [808, 731],
        [566, 1232],
        [684, 1359],
      ],
      [
        [320, 604],
        [79, 729],
        [564, 727],
        [444, 856],
      ],
    ],
  },
]
export function surface(size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas
}
function outline(seed) {
  const path = new Path2D()
  let h = seed + 12
  const noise = () => (h = Math.imul(48271, h) >>> 0) / 4294967296
  const side = [
    [-35, -48],
    [-18, -50],
    [3, -49],
    [24, -49],
    [38, -47],
    [45, -39],
  ]
  for (let j = 0; j < 4; j++) {
    for (const [x, y] of side) {
      const a = x + noise() * 9 - 4.5,
        b = y + noise() * 7 - 2.8
      if (j === 0) path.lineTo(a, b)
      if (j === 1) path.lineTo(-b, a)
      if (j === 2) path.lineTo(-a, -b)
      if (j === 3) path.lineTo(b, -a)
    }
  }
  path.closePath()
  return path
}
// Give both sides of each cut the same jagged boundary. The crack visible
// under load is also the edge of the piece that subsequently falls away.
function fracture(id) {
  let seed = (id + 13) * 733
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const crack = new Path2D()
  const parts = cells(3 + (id % 3), random).map((part) => {
    const { x, y, poly } = part,
      points = []
    for (let j = 0; j < poly.length; j++) {
      const [ax, ay] = poly[j],
        [bx, by] = poly[(j + 1) % poly.length]
      const boundary = (Math.abs(ax) === 52 && ax === bx) || (Math.abs(ay) === 52 && ay === by)
      const segments = Math.max(1, Math.round(Math.hypot(ax - bx, ay - by) / 9))
      if (!boundary) crack.moveTo(ax, ay)
      for (let k = 0; k <= segments; k++) {
        let u = ax + ((bx - ax) * k) / segments,
          v = ay + ((by - ay) * k) / segments
        if (k && k < segments) {
          const a = Math.sin(u * 2.85 + v * 3.5) * 3.2,
            b = Math.cos(u * 0.44 - v * 0.8) * 2.7
          if (!boundary || ay === by) u += a
          if (!boundary || ax === bx) v += b
        }
        if (!boundary) crack.lineTo(u, v)
        if (k === segments) continue
        const bevel = Math.max(0, Math.abs(u) + Math.abs(v) - 87) * 0.5
        points.push([u - Math.sign(u) * bevel - x, v - Math.sign(v) * bevel - y])
      }
    }
    const path = new Path2D()
    for (const [u, v] of points) path.lineTo(u, v)
    path.closePath()
    return { ...part, path, points }
  })
  return { crack, parts }
}
// Jasper, malachite, ochre, lapis and ivory. Each quarry has different
// illumination, so separate the mineral from the matrix before relighting it.
const pigments = [
  [193, 74, 49],
  [72, 159, 122],
  [218, 154, 62],
  [80, 128, 180],
  [215, 211, 195],
]
function inlay(c, level, k) {
  const face = c.getImageData(0, 0, 144, 144)
  const pixels = face.data,
    pigment = pigments[level === 3 && k === 1 ? 4 : level === 3 && k === 4 ? 1 : k]
  for (let j = 0; j < pixels.length; j += 4) {
    const r = pixels[j],
      g = pixels[j + 1],
      b = pixels[j + 2]
    if (!pixels[j + 3]) continue
    const u = ((j / 4) % 144) - 72,
      v = Math.floor(j / 576) - 72,
      x = Math.abs(u),
      y = Math.abs(v)
    // Suppress baked white spray on the perimeter of the Spillway cutouts.
    if (level === 0) {
      const edge = clamp((Math.max(x, y) - 44) / 18)
      const glare = clamp((b - r + 4) / 26) * clamp((g - 48) / 78)
      const diffuse = 1 - edge * (0.24 + 0.54 * glare)
      pixels[j] *= diffuse
      pixels[j + 1] *= diffuse
      pixels[j + 2] *= diffuse
    }
    const light = Math.max(r, g, b)
    let mask, exposure
    if (level === 0) {
      mask = k === 1 || k === 3 ? (g - r - 11) / 16 : (r - b + 5) / 12
      exposure = [141, 113, 116, 111, 146][k]
    } else if (level === 1 || level === 2) {
      mask = [
        level === 1 ? (r - g - 42) / 45 : (r - b - 48) / 45,
        level === 1 ? (b - r + 38) / 20 : (r - b - 55) / 40,
        (g - 68) / 39,
        level === 1 ? (g - 49) / 26 : (g - r + 23) / 20,
        level === 1 ? (r - b - 54) / 36 : (g - 65) / 38,
      ][k]
      exposure = level === 1 ? [159, 96, 177, 125, 177][k] : [190, 166, 193, 104, 165][k]
    } else if (level === 3) {
      mask = k === 0 || k === 4 ? (r - g - 54) / 52 : (g - 67) / 32
      exposure = [175, 144, 209, 203, 171][k]
    } else {
      mask = k >= 3 ? (r - b - 53) / 44 : (g - 73) / 40
      exposure = [181, 149, 133, 183, 193][k]
    }
    let margin = 67 - Math.max(x, y)
    if (k === 0) margin = 62 - Math.hypot(x, y)
    if (k === 1 && (level === 1 || level === 2)) {
      const width = v < -21 ? 39 : v < 3 ? 53 : 69
      margin = Math.min(width - x, x - Math.min(33, v + 16), 54 - v, 60 + v)
    }
    if (k === 1 && level === 3) margin = Math.min(46 - x, 61 - y)
    if (k === 2) margin = Math.min(margin, (level === 4 ? v : -v) * 0.58 + 42 - x * 0.86)
    if (k === 3 && (level === 1 || level === 2)) margin = Math.min(60 - Math.max(x, y), 27 - Math.abs(x - y))
    if (k === 3 && level === 3) margin = 74 - x - y
    const weight = clamp(mask) * clamp(margin / 10) * clamp((124 - x - y) / 25)
    const diffuse = (light / exposure) ** 0.92
    const glint = 0.81 * clamp((light - exposure) / (255 - exposure)) ** 2
    for (let channel = 0; channel < 3; channel++) {
      const target = pigment[channel] * diffuse * (1 - glint) + light * glint
      pixels[j + channel] += weight * (target - pixels[j + channel])
    }
  }
  c.putImageData(face, 0, 0)
}
function rock(texture, [x, y], id, level) {
  const sprite = surface(144),
    c = sprite.getContext('2d', { willReadFrequently: true }),
    edge = outline(id)
  c.translate(72, 72)
  c.scale(144 / 104, 144 / 104)
  c.clip(edge)
  c.drawImage(texture, x - 59, y - 60, 118, 118, -53, -52, 106, 104)
  inlay(c, level, id >> 2)
  const light = c.createLinearGradient(0, -50, 0, 50)
  light.addColorStop(0, '#ffecc525')
  light.addColorStop(0.075, '#ffffff00')
  light.addColorStop(0.8, '#00000000')
  light.addColorStop(1, '#000000af')
  c.fillStyle = light
  c.fillRect(-52, -52, 104, 104)
  c.strokeStyle = '#0008'
  c.lineWidth = 2
  c.stroke(edge)
  return { sprite, edge }
}
async function material(name) {
  const image = new Image()
  image.src = asset('terrain/' + name + '.webp')
  await image.decode()
  return image
}
const minerals = material('charges')
const bedrock = material('overburden')
export async function loadQuarry(level, index) {
  const texture = await (level.id === 'overburden' ? bedrock : material(level.id))
  const q = quarries[index]
  let rocks
  const background = level.wet ? await material('dam') : texture
  return {
    ...q,
    minerals: await minerals,
    bedrock: await bedrock,
    water: level.wet ? await material('whitewater') : null,
    texture,
    background,
    level,
    get rocks() {
      return (rocks ??= q.faces.map((row, k) => row.map((pos, n) => rock(texture, pos, k * 4 + n, index))))
    },
  }
}
export function landscape(canvas, q, top, height, ratio) {
  canvas.width = Math.round(W * ratio)
  canvas.height = Math.round(height * ratio)
  const c = canvas.getContext('2d')
  c.scale(ratio, ratio)
  const horizon = top - (q.level.wet ? 96 : 80),
    waterline = top + W - 24
  c.fillStyle = '#060809'
  c.fillRect(0, 0, W, height)
  c.drawImage(q.texture, 0, 0, 887, q.top, 0, 0, W, horizon)
  c.drawImage(q.texture, 0, q.base, 887, 1680 - q.base, 0, waterline, W, height - waterline)
  const fade = (y, h, stops) => {
    const g = c.createLinearGradient(0, y, 0, y + h)
    for (const [t, color] of stops) g.addColorStop(t, color)
    c.fillStyle = g
    c.fillRect(0, y, W, h)
  }
  if (q.level.wet) {
    c.drawImage(q.background, 0, 0, 887, 425, 0, 0, W, horizon)
    c.drawImage(q.background, 0, 425, 887, 986, 0, horizon, W, waterline - horizon)
    c.drawImage(q.background, 0, 1411, 887, 363, 0, waterline, W, height - waterline)
    // Keep the center of the spillway exposed through the gap in the HUD.
    const shadow = c.createLinearGradient(0, 0, W, 0)
    for (const [offset, v] of [
      [0, 0.67],
      [0.29, 0.5],
      [0.41, 0],
      [0.57, 0],
      [0.76, 0.5],
      [1, 0.68],
    ])
      shadow.addColorStop(offset, 'rgba(3,10,18,' + v + ')')
    c.fillStyle = shadow
    for (let dy = -56; dy < 56; dy++) {
      c.globalAlpha = Math.cos((dy * Math.PI) / 112) ** 2
      c.fillRect(0, Math.floor(top) - 43 + dy, W, 1)
    }
    c.globalAlpha = 1
    fade(top + 8, W, [
      [0, '#02101b00'],
      [0.06, '#02101b79'],
      [0.89, '#02101b83'],
      [1, '#02101b00'],
    ])
    fade(waterline, height - waterline, [
      [0, '#05090b00'],
      [0.55, '#0305093b'],
      [1, '#020306ce'],
    ])
    return
  }
  // Sample a strip of cliff for the dark recess exposed when stones leave the wall.
  c.drawImage(q.texture, 0, q.top - 154, 887, 153, 0, horizon - 1, W, 160)
  fade(horizon - 22, W + 102, [
    [0, '#04050600'],
    [0.03, '#070a0bb0'],
    [0.14, '#050708ea'],
    [0.94, '#030406ee'],
    [1, '#05080a'],
  ])
  fade(waterline + 4, height - waterline, [
    [0, '#060809'],
    [0.29, '#0608090c'],
    [0.55, '#02050940'],
    [1, '#020407f0'],
  ])
}
const fissure = new Path2D(
  'M-45 -24 L-24 -14 -7 -20 4 -8 0 6 13 16 20 14 47 34 M0 6 L-10 17 -24 14 -34 34 -41 38 M4 -8 L27 -32 34 -46',
)
function line(c, path, color, w) {
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke(path)
}
function cracked(c) {
  line(c, fissure, '#100f0e', 7)
  line(c, fissure, '#ede7cd', 2)
}
export function icon(canvas, q, k) {
  canvas.width = canvas.height = 112
  const c = canvas.getContext('2d')
  c.translate(56, 56)
  if (k === GLASS) {
    c.fillStyle = '#534c42'
    c.fill(outline(0))
    line(c, outline(0), '#fff5d5', 3)
    cracked(c)
  } else c.drawImage(q.rocks[k][0].sprite, -60, -60, 120, 120)
  canvas.setAttribute('aria-label', q.names[k] ?? 'cracked stones')
}
function seal(name) {
  const p = new Path2D()
  if (name === 'rings' || name === 'disks') p.arc(0, 0, 37, 0, Math.PI * 2)
  else if (name === 'diamonds') return new Path2D('M0 -43L43 0 0 43 -43 0Z')
  else if (name === 'wedges') return new Path2D('M-42 -32L42 -32 0 36Z')
  else if (name === 'bars') p.rect(-25, -36, 50, 72)
  else if (name === 'plus') return new Path2D('M-38 -14H-14V-38H14V-14H38V14H14V38H-14V14H-38Z')
  else if (name === 'tridents') return new Path2D('M-37 -31H-18V8H-11V-32H11V8H18V-31H37V33H-37Z')
  else if (name === 'crosses')
    return new Path2D('M-37 -22L-22 -37 0 -15 22 -37 37 -22 15 0 37 22 22 37 0 15 -22 37 -37 22 -15 0Z')
  else if (name === 'slashes') return new Path2D('M0 -36L48 -36 0 36 -48 36Z')
  else p.rect(-37, -34, 74, 68)
  return p
}

// Build each charged face once. The same mineral texture stays on its shards.
function mineral(rock, name, p, texture) {
  const sprite = surface(144),
    light = surface(144)
  const c = sprite.getContext('2d'),
    glow = light.getContext('2d')
  const width = texture.width / 3
  c.translate(72, 72)
  c.scale(144 / 104, 144 / 104)
  c.clip(rock.edge)
  c.save()
  if (p === COLUMN) c.rotate(Math.PI / 2)
  c.drawImage(texture, (p === NOVA ? 1 : p === ARC ? 2 : 0) * width, 0, width, width, -53, -53, 106, 106)
  c.restore()
  glow.drawImage(sprite, 0, 0)
  c.scale(0.82, 0.82)
  const mark = seal(name)
  c.shadowColor = '#040503'
  c.shadowBlur = 9
  c.shadowOffsetY = 4
  c.fill(mark)
  c.clip(mark)
  c.drawImage(rock.sprite, -52, -52, 104, 104)
  glow.globalCompositeOperation = 'destination-out'
  glow.translate(72, 72)
  glow.scale((144 * 0.82) / 104, (144 * 0.82) / 104)
  glow.fill(mark)
  return { sprite, light, edge: rock.edge }
}
export function boardView(element) {
  const canvas = gameCanvas(element)
  const c = canvas.getContext('2d')
  let painter, q,
    serial,
    ids,
    idleState,
    lastSelection,
    lastLight,
    revision = 0
  const bodies = Array.from({ length: COUNT }, () => ({}))
  const stones = Array(COUNT)
  const faults = Array.from({ length: COUNT }, (_, i) => fracture(i))
  const breaks = (i) => faults[ids[i].variant % COUNT]
  function face(t, i) {
    const k = kind(t),
      p = power(t),
      rock = q.rocks[k][ids[i].variant % 4]
    if (!p) return rock
    rock.charges ??= []
    return (rock.charges[p] ??= mineral(rock, q.names[k], p, q.minerals))
  }
  function draw(i, pose, t, z, focus, breaking, glass, time) {
    const { x, y, angle } = pose,
      rock = face(t, i),
      { sprite, light, edge } = rock
    const glow = light ? 0.21 + 0.14 * Math.sin(time * 0.005 + ids[i].variant) : 0
    if (painter) return painter.stone(pose, rock, glow, focus, breaking && breaks(i).crack, breaking)
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(z, z)
    c.fillStyle = q.level.wet ? '#04111d55' : '#000a'
    c.translate(1, 4)
    c.fill(edge)
    c.translate(-1, -4)
    c.drawImage(sprite, -52, -52, 104, 104)
    if (light) {
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = glow
      c.drawImage(light, -52, -52, 104, 104)
      c.restore()
    }
    if (glass) cracked(c)
    if (focus) {
      line(c, edge, '#fff6d9', 2.8)
      c.fillStyle = '#ffe9b526'
      c.fill(edge)
    }
    if (breaking) {
      const { crack } = breaks(i)
      c.globalAlpha = Math.sqrt(breaking)
      c.clip(edge)
      c.lineJoin = 'bevel'
      // A thin advancing split widens as the last support gives way.
      c.setLineDash([85 * breaking, 85 * (1 - breaking)])
      const gap = 1.2 + 8 * breaking ** 4
      line(c, crack, '#211e19a0', gap + 6)
      c.translate(0, 1.6)
      line(c, crack, '#eddec5', gap + 1.4)
      c.translate(0, -1.6)
      line(c, crack, '#040507', gap)
    }
    c.restore()
  }
  return {
    canvas,
    setPainter(next) {
      painter = next
      idleState = null
      c.clearRect(0, 0, W, W)
    },
    prepare(shadow) {
      if (!painter) return
      painter.preload(shadow)
      for (const { crack } of faults) painter.preload(crack)
      for (const row of q.rocks) for (const rock of row) painter.preload(rock.sprite)
    },
    prepareWave(wave) {
      if (!painter) return
      for (const [i, t] of wave.create) {
        const { sprite, light } = face(t, i)
        painter.preload(sprite)
        if (light) painter.preload(light)
      }
    },
    composite(draw) {
      draw(c, painter)
      idleState = null
      revision++
    },
    get revision() {
      return revision
    },
    stones,
    face,
    breaks,
    interior() {
      const tile = surface(128)
      const c = tile.getContext('2d')
      // Sample fresh fracture grain from the bare face of the Overburden slab.
      c.drawImage(q.bedrock, 150, 156, 162, 133, 0, 0, 128, 128)
      const img = c.getImageData(0, 0, 128, 128)
      const d = img.data
      let seed = 307
      const grain = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296 - 0.5
      for (let i = 0; i < d.length; i += 4) {
        const g = 13 + d[i + 1] * 1.09 + 63 * grain() + 25 * grain()
        d[i] = g * 0.97
        d[i + 1] = g
        d[i + 2] = g * 1.04
      }
      c.putImageData(img, 0, 0)
      return tile
    },
    setScene(data) {
      q = data
      serial = COUNT
      ids = bodies.map((_, i) => ({ id: i, variant: (i * 13 + Math.floor(i / 5) * 7) % COUNT }))
    },
    swap(a, b) {
      ;[ids[a], ids[b]] = [ids[b], ids[a]]
    },
    fall(w) {
      ids = w.falls.map((d, i) => (i - d * N < 0 ? { id: serial, variant: serial++ } : ids[i - d * N]))
    },
    resize(d) {
      idleState = null
      canvas.width = canvas.height = Math.round(W * d)
      c.setTransform(d, 0, 0, d, 0, 0)
    },
    locate(e) {
      const r = element.getBoundingClientRect()
      const x = Math.floor((((e.clientX - r.left) * W) / r.width - P) / S),
        y = Math.floor((((e.clientY - r.top) * W) / r.width - P) / S)
      return x < 0 || x >= N || y < 0 || y >= N ? -1 : y * N + x
    },
    render(state, time, { selected = -1, move, progress = 0, wave, age, quiet, drop, slides, release } = {}) {
      // Reuse the board under the moving water until a pose or mineral glow changes.
      const idle = !move && !wave && !drop && release === undefined
      const light = idle && !quiet && state.grid.some(power) ? Math.floor(time / 42) : 0
      if (idle && idleState === state && lastSelection === selected && lastLight === light) return
      idleState = idle ? state : null
      lastSelection = selected
      lastLight = light
      revision++
      if (painter) painter.begin()
      else c.clearRect(0, 0, W, W)
      const grid = wave && drop ? wave.after : (wave?.grid ?? state.grid)
      const glass = wave?.glass ?? state.glass
      const later = []
      for (let i = 0; i < COUNT; i++) {
        const id = ids[i].variant,
          jitter = Math.sin(id * 31.7)
        let x = X(i) + 2.1 * jitter,
          y = Y(i) + 2.75 * Math.cos(id * 47),
          z = 1,
          t = grid[i],
          vy = 0
        const focus = i === selected
        let angle = jitter * 0.049,
          breaking = 0
        stones[i] = null
        const slide = slides?.length && slides.find(({ a, b }) => a === i || b === i)
        if (slide || move?.includes(i)) {
          const [a, b] = slide ? [slide.b, slide.a] : move
          const dest = a === i ? b : a
          const offset = slide ? 1 - swapProgress(clamp((time - slide.start) / slide.duration)) : progress
          const hump = Math.sin(offset * Math.PI)
          x += (X(dest) - X(i)) * offset
          y += (Y(dest) - Y(i)) * offset
          z += hump * (i === a ? 0.064 : -0.072)
          angle += hump * 0.038
        } else if (release !== undefined) {
          y -= release[i].h
          vy = release[i].vy
          if (y > W + 53) continue
        } else if (drop?.[i]) {
          const p = drop[i]
          y -= p.h
          vy = p.vy
          if (y < -53) continue
          if (!quiet) {
            angle += p.tilt
            x += p.tilt * 26
          }
        } else if (wave && drop === undefined && wave.hit.has(i)) {
          const lag = age - wave.hit.get(i)
          if (lag >= 0) {
            if (!wave.create.has(i)) continue
            t = wave.create.get(i)
            z = 1 + 0.035 * (1 - clamp(lag / 160))
          } else {
            breaking = clamp(1 + lag / 174)
            if (!quiet) {
              y += 1.5 * breaking ** 3
              angle += 0.012 * Math.sin(lag * 0.19) * breaking
            }
          }
        } else if (focus) z = 1.08
        if (wave && !quiet && age >= 0) {
          const origin = wave.blasts[0]?.at ?? wave.hit.keys().next().value
          const dx = x - X(origin),
            dy = y - Y(origin),
            r = Math.hypot(dx, dy),
            t = Math.max(0, age - r * 0.34)
          const push =
            (Math.sin(t * 0.025) *
              Math.exp(-t * 0.02) *
              Math.min(17, 5 + 2 * wave.depth + wave.blasts.length * 2)) /
            Math.max(1, r)
          x += push * dx
          y += push * dy
        }
        const pose = bodies[i]
        pose.identity = ids[i]
        pose.scale = z
        pose.x = x
        pose.y = y
        pose.angle = angle
        pose.vy = vy
        pose.acceleration = vy > 0 && drop?.[i] && !drop[i].struck ? drop[i].acceleration : 0
        pose.kind = kind(t)
        pose.power = power(t)
        pose.w = 43 + jitter * 3.5
        pose.h = 45 - jitter * 1.5
        pose.corner = 14 + jitter * 4
        stones[i] = pose
        const cracked = glass.includes(i) && !(wave && age >= wave.hit.get(i))
        if (z > 1 || focus) later.push([i, pose, t, z, focus, breaking, cracked, quiet ? 0 : time])
        else draw(i, pose, t, z, focus, breaking, cracked, quiet ? 0 : time)
      }
      for (const args of later) draw(...args)
    },
  }
}
