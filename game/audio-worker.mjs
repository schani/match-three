import { specialSound } from './special.mjs'
import { runningWater, splashRenderer } from './splash.mjs'
import { dragSound } from './drag.mjs'

const splashes = splashRenderer()
const current = runningWater()
self.onmessage = ({ data }) => {
  const { id, type } = data
  if (type === 'splash') {
    const { out, force } = splashes(data.contacts, data.time)
    self.postMessage({ id, out, force }, out.map((c) => c.buffer))
    return
  }
  let channels
  if (type === 'current') channels = current()
  if (type === 'drag') channels = dragSound(data.move, data.pan, data.immersion)
  if (type === 'special') channels = specialSound(data.wave, (i) => data.immersion[i])
  self.postMessage({ id, type, channels }, channels.map((c) => c.buffer))
}
