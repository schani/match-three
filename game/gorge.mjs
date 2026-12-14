import { clamp } from './physics.mjs'
import { chutes } from './spillway.mjs'

// Follow the terraces on the distant plate. Taper each stroke to its banks.
// Separate paths above and below the bridge leave its masonry stationary.
// prettier-ignore
const paths = [
  [[360,102,13],[386,129,24],[381,163,23],[352,200,24]],
  [[432,96,48],[407,132,48],[390,167,36],[377,200,32]],
  [[515,88,42],[481,116,51],[455,166,52],[429,203,52]],
  [[581,78,51],[546,119,50],[522,180,52],[507,203,46]],
  [[651,69,44],[641,92,39],[599,138,30],[553,204,38]],
  [[693,53,18],[681,100,20],[672,143,12]],
  [[108,94,17],[116,117,14],[121,177,16]],
  [[201,201,5],[201,248,5],[196,319,10]],
  [[720,190,11],[717,224,14],[720,331,18],[696,402,24]],
  [[732,185,7],[733,236,7],[728,285,8]],
  [[814,204,10],[805,239,11],[794,286,11]],
  [[114,357,14],[164,371,12],[193,414,15],[224,444,28]],
  [[396,225,19],[374,267,21],[336,305,26],[311,369,26],[270,426,33]],
  [[436,221,35],[401,283,32],[387,316,28],[363,379,39],[329,426,36]],
  [[469,219,33],[429,278,34],[409,349,34],[369,432,52]],
  [[496,218,23],[478,284,29],[462,356,33],[423,419,36]],
  [[533,222,30],[522,267,33],[505,330,42],[476,417,42]],
  [[562,229,27],[547,292,29],[521,412,44]],
  [[590,249,15],[580,315,25],[551,376,34],[559,415,36]],
  [[612,364,30],[637,386,35],[652,425,32]],
  ...chutes
]
const width = 444,
  height = 260
export function gorgeMap() {
  const weights = new Float32Array(width * height * 3)
  for (const path of paths)
    for (let j = 1; j < path.length; j++) {
      const [x, y, w] = path[j - 1],
        [u, v, r] = path[j]
      const slope = (u - x) / (v - y)
      for (let b = Math.ceil(y / 2); b < v / 2; b++) {
        const f = (2 * b - y) / (v - y),
          center = x + (u - x) * f,
          radius = w + (r - w) * f
        const speed = Math.sqrt(1.1 + 0.018 * (2 * b - path[0][1])) / Math.hypot(1, slope)
        const taper = clamp((2 * b - path[0][1]) / 9) * clamp((path[path.length - 1][1] - 2 * b) / 9)
        for (let a = Math.ceil((center - radius) / 2); a < (center + radius) / 2; a++) {
          const weight = taper * (1 - ((2 * a - center) / radius) ** 2)
          const k = 3 * (b * width + a)
          weights[k] += slope * weight * speed
          weights[k + 1] += weight * speed
          weights[k + 2] += weight
        }
      }
    }
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const x = (i % width) * 2,
      y = Math.floor(i / width) * 2
    const strength = weights[i * 3 + 2]
    if (!strength) {
      data[4 * i] = 128
      continue
    }
    const under = 224 + 0.0024 * (x - 477) ** 2
    const above = 198 - 21 * clamp(1 - Math.abs(x - 481) / 15)
    const bridge = x > 280 && x < 660 ? clamp(Math.max(above - y, y - under) / 9) : 1
    data[4 * i] = 128 + (54 * weights[i * 3]) / strength
    data[4 * i + 1] = (100 * weights[i * 3 + 1]) / strength
    data[4 * i + 2] = 255 * clamp(1.4 * strength) * bridge
    data[4 * i + 3] = 255 * clamp((y - 399) / 72) * clamp(strength)
  }
  return { data, width, height }
}
