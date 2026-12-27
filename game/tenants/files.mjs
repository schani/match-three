// Pictures and sounds, fetched when first needed.
const kept = {}
export const file = (path, low) => (kept[path] ??= get(path, low))

async function get(path, low) {
  if (globalThis._F?.[path]) {
    const p = _F[path]
    delete _F[path]
    try {
      return await p
    } catch {}
  }
  for (let wait = 300; ; wait = Math.min(8000, wait * 2)) {
    try {
      const r = await fetch(path, { priority: low ? 'low' : 'high' })
      if (r.ok) return await r.blob()
    } catch {}
    await new Promise((ok) => setTimeout(ok, wait))
  }
}

// Sizes are known from the start; asking for the pixels brings them.
class Picture {
  constructor(name, [width, height], small) {
    Object.assign(this, { width, height, path: `art/${name}${small ? '-s' : ''}.avif`, image: null, coming: null })
    if (globalThis._F?.[this.path]) this.pixels
  }
  fetch() {
    return file(this.path, true)
  }
  get pixels() {
    this.coming ??= file(this.path).then((b) => createImageBitmap(b, { premultiplyAlpha: 'premultiply' })).then((image) => (this.image = image))
    return this.image
  }
  // The graphics card has its own copy now.
  free() {
    this.image.close()
    this.image = this.coming = null
  }
}
export function pictures(index, small) {
  const all = {}
  for (const [name, at] of Object.entries(index)) if (!at[2]) all[name] = new Picture(name, at, small)
  for (const [name, [width, height, sheet, x, y]] of Object.entries(index)) if (sheet) all[name] = { width, height, sheet: all[sheet], x, y }
  return all
}
