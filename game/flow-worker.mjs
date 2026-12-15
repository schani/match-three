import { currents } from './currents.mjs'

const simulate = currents()
self.onmessage = ({ data }) => {
  const frame = simulate(data)
  const buffers = []
  // The solver needs its previous fields. Recycle a pair of display copies.
  for (const key of ['pixels', 'film', 'coat', 'motion', 'surface']) {
    const source = frame[key]
    const copy = data.spare ? data.spare[key] : new source.constructor(source.length)
    copy.set(source)
    frame[key] = copy
    buffers.push(copy.buffer)
  }
  self.postMessage(frame, buffers)
}
