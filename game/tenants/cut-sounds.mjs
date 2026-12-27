// Trim, level and compress the raw sounds. node cut-sounds.mjs <raw dir>
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
const raw = process.argv[2], out = new URL('sounds/', import.meta.url).pathname, rate = 44100
for (const f of readdirSync(raw)) {
  const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', `${raw}/${f}`, '-ac', '1', '-ar', rate, '-f', 'f32le', '-'], { maxBuffer: 1e9 })
  const x = new Float32Array(dec.stdout.buffer.slice(dec.stdout.byteOffset, dec.stdout.byteOffset + dec.stdout.length))
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  if (peak < 0.005) {
    console.log('silent', f)
    continue
  }
  let a = x.findIndex((v) => Math.abs(v) > peak * 0.04), b = x.length - 1
  while (Math.abs(x[b]) < peak * 0.012) b--
  a = Math.max(0, a - 90)
  const y = x.slice(a, b + 1)
  if (f.startsWith('air-')) {
    // Beds stay quiet and whole; the player overlaps their ends.
    const loud = Math.sqrt(x.reduce((e, v) => e + v * v, 0) / x.length), k = Math.min(0.09 / loud, 0.9 / peak)
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', rate, '-ac', '1', '-i', '-', '-ar', '32000', '-b:a', '40k', `${out}${f}`], { input: Buffer.from(x.map((v) => v * k).buffer) })
    continue
  }
  // Level by the loudest 60 ms, then keep peaks under full scale.
  const w = Math.min(y.length, 2646)
  let e = 0, most = 0
  for (let i = 0; i < y.length; i++) {
    e += y[i] ** 2 - (i >= w ? y[i - w] ** 2 : 0)
    most = Math.max(most, e)
  }
  const k = Math.min(0.24 / Math.sqrt(most / w), 0.95 / peak), fade = Math.min(y.length / 4, 1300)
  for (let i = 0; i < y.length; i++) y[i] *= k * Math.min(1, i / 60, (y.length - i) / fade)
  const enc = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', rate, '-ac', '1', '-i', '-', '-b:a', '64k', `${out}${f}`], { input: Buffer.from(y.buffer) })
  if (enc.status) throw Error(f + enc.stderr)
  if (a > rate * 0.12) console.log('late', f, (a / rate).toFixed(2))
}
