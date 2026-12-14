import { W } from './physics.mjs'

export function waterline(c, board, pool, low) {
  const y = pool.mean
  c.save()
  const edge = new Path2D()
  for (let x = 0; x <= W; x += 3) edge.lineTo(x, low ? y : pool.height(x))
  edge.lineTo(W, W + 160)
  edge.lineTo(0, W + 160)
  if (!low) {
    c.save()
    c.clip(edge)
    const scale = board.width / W
    // Approximate the refracted ray from the local slope of each column.
    for (let x = 0; x < W; x += 4) {
      const slope = (pool.height(x + 6) - pool.height(x - 6)) / 12
      const bend = (16 * slope) / Math.sqrt(1 + slope * slope)
      const shift = (pool.height(x) - y) * 0.7
      c.drawImage(board, (x + bend) * scale, 0, 4 * scale, board.width, x, shift, 4.1, W)
    }
    c.restore()
  }
  const tint = c.createLinearGradient(0, y, 0, W + 160)
  tint.addColorStop(0, '#1c9abc44')
  tint.addColorStop(0.8, '#01395c88')
  tint.addColorStop(1, '#00669200')
  c.fillStyle = tint
  c.fill(edge)
  c.clip(edge)
  // Low-angle reflections follow the local surface in the Canvas fallback.
  for (let x = 0; x < W; x += 3) {
    const h = low ? y : pool.height(x)
    const slope = low ? 0 : (pool.height(x + 6) - pool.height(x - 6)) / 12
    const band = c.createLinearGradient(0, h, 0, h + 15 + 5 * slope)
    band.addColorStop(0, '#071e2b99')
    band.addColorStop(0.26, '#bddeec99')
    band.addColorStop(0.58, '#43667cbe')
    band.addColorStop(1, '#09202e00')
    c.fillStyle = band
    c.fillRect(x, h - 3, 3.2, 28)
  }
  c.restore()
}
