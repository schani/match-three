// The parts of the 2D canvas the house is drawn with, gathered into a handful of WebGL draw calls.
const TAU = Math.PI * 2, UNITS = 8, SIZE = 24
const FLAT = 0, IMAGE = 1, SHADE = 2, DISK = 3, RING = 4, DOTS = 5, TEXT = 6, BULBS = 7, GLOW = 8, BLOCK = 9, BEAM = 10, EDGE = 11
const EM = 64, PAD = 14, SHEET = [1024, 1024] // glyphs as distances

const vertex = `#version 300 es
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aInk;
layout(location=3) in uint aMeta; layout(location=4) in vec2 aClip;
uniform vec3 uX,uY;
out highp vec2 uv,cl; out mediump vec4 ink; flat out ivec3 kind; flat out mediump vec4 more;
void main(){
  uint m=aMeta&15u;
  uv=(m==${IMAGE}u||m==${SHADE}u||m==${TEXT}u||m==${BEAM}u)?(aUv+32768.)/65535.:m==${DOTS}u?aUv/128.:m==${BULBS}u?aUv/64.:aUv/1024.;
  cl=aClip/1024.; ink=aInk;
  kind=ivec3(int(m),int((aMeta>>4u)&7u),int((aMeta>>7u)&3u));
  more=vec4(float((aMeta>>9u)&255u)/255.,m==${TEXT}u?float((aMeta>>17u)&1u):float((aMeta>>17u)&255u)/255.,float((aMeta>>18u)&127u)/127.,float(aMeta>>25u)/127.);
  vec3 p=vec3(aPos,1); gl_Position=vec4(dot(uX,p),dot(uY,p),0,1); }`
const fragment = `#version 300 es
precision mediump float; precision mediump int;
uniform sampler2D ${Array.from({ length: UNITS }, (_, i) => 'T' + i).join()};
in highp vec2 uv,cl; in mediump vec4 ink; flat in ivec3 kind; flat in mediump vec4 more; out mediump vec4 o;
vec4 tex(){ int u=kind.y; const float b=-.5;
  ${Array.from({ length: UNITS }, (_, i) => `${i < UNITS - 1 ? `if(u==${i}) ` : ''}return texture(T${i},uv,b);`).join('\n  ')} }
highp float slope(highp float d){ return max(length(vec2(dFdx(d),dFdy(d))),1e-6); }
float under(highp float d){ return clamp(.5-d/slope(d),0.,1.); }
void main(){ int m=kind.x; vec4 c=ink;
  if(m==${IMAGE}) c=tex()*ink.a;
  else if(m!=${FLAT}){
    if(m==${DISK}) c*=under(length(uv)-1.);
    else if(m==${EDGE}) c*=under(max(abs(uv.x),abs(uv.y))-1.);
    else if(m==${DOTS}) c*=more.x+more.y*clamp(.5-(length(fract(uv)-.5)-sqrt(max(cl.x,0.))*.62)/slope(uv.x),0.,1.)*step(.004,cl.x);
    else if(m==${RING}) c*=under(length(uv)-1.)*(1.-under(length(uv/max(more.xy,.004))-1.));
    else if(m==${TEXT}){ float d=tex().r;
      c*=more.y>0.?d*d*1.6:clamp((d-more.x)/(length(dFdx(uv)*vec2(${SHEET}))/${PAD * 2}.)+.5,0.,1.); }
    else if(m==${SHADE}) c*=tex().a;
    else if(m==${GLOW}) c=vec4(ink.rgb*pow(max(0.,1.-length(uv)),1.7),0);
    else if(m==${BLOCK}) c=vec4(0,0,0,ink.a*pow(max(0.,1.-length(uv)),1.7));
    else if(m==${BEAM}) c=vec4(ink.rgb*(uv.x<.55?1.-.79*uv.x:1.2556*(1.-uv.x)),0);
    else if(m==${BULBS}){ vec2 q=fract(uv)-.5; ivec2 at=ivec2(uv); vec4 lamp=vec4(0); highp float w=slope(uv.x);
      ${Array.from({ length: UNITS }, (_, i) => `${i ? 'else ' : ''}${i < UNITS - 1 ? `if(kind.y==${i}) ` : ''}lamp=texelFetch(T${i},at,0);`).join(' ')}
      float off=clamp(.5-(max(abs(q.x),abs(q.y))-.2)/w,0.,1.), on=clamp(.5-(length(q)-.42)/w,0.,1.)*step(.47,lamp.a)*more.x;
      c=mix(ink*off,vec4(lamp.rgb/max(lamp.a,.01),1),on); }
  }
  if(kind.z==1) c*=under(length(cl)-1.);
  else if(kind.z==2) c*=under(length(max(abs(cl)-1.+more.zw,0.)/more.zw)-1.);
  o=c; }`

// Shaders compile side by side until someone needs one.
const fresh = new Set()
export function compile(gl, vs, fs) {
  const p = gl.createProgram(), at = {}
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  fresh.add(p)
  return { p, u: (n) => (at[n] ??= gl.getUniformLocation(p, n)) }
}
export async function compiled(gl) {
  const done = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR
  while (done && !gl.isContextLost() && [...fresh].some((p) => !gl.getProgramParameter(p, done))) await new Promise((ok) => setTimeout(ok, 4))
  for (const p of fresh)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw Error([gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s))].join('\n'))
  fresh.clear()
}

// Colors as [r, g, b, a], 0 … 1.
const colors = new Map()
function color(s) {
  let c = colors.get(s)
  if (c) return c
  if (s[0] !== '#') throw Error('Colors are written as hex: ' + s)
  const h = s.length < 6 ? s.slice(1).replace(/./g, '$&$&') : s.slice(1)
  c = [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) / 255 : 1))
  colors.set(s, c)
  return c
}

// Distance to the edge of each glyph, so one copy serves every size, outline and glow.
let edgeOut = new Float32Array(0), edgeInn = new Float32Array(0), edgeRes = new Uint8Array(0)
const edgeF = new Float32Array(512), edgeZ = new Float32Array(513), edgeV = new Uint16Array(512)
function edges(alpha, w, h) {
  const n = w * h, far = 1e20
  if (n > edgeOut.length) (edgeOut = new Float32Array(n)), (edgeInn = new Float32Array(n)), (edgeRes = new Uint8Array(n))
  for (let i = 0; i < n; i++) {
    const a = alpha[i * 4 + 3] / 255
    edgeOut[i] = a === 1 ? 0 : a === 0 ? far : (a < 0.5 ? 0.5 - a : 0) ** 2
    edgeInn[i] = a === 1 ? far : a === 0 ? 0 : (a > 0.5 ? a - 0.5 : 0) ** 2
  }
  const pass = (g, at, step, len) => {
    let k = 0
    edgeV[0] = 0
    edgeZ[0] = -far
    edgeZ[1] = far
    edgeF[0] = g[at]
    for (let q = 1; q < len; q++) {
      const fq = (edgeF[q] = g[at + q * step])
      let s, vk
      do (vk = edgeV[k]), (s = (fq - edgeF[vk] + q * q - vk * vk) / (q - vk) / 2)
      while (s <= edgeZ[k] && --k > -1)
      edgeV[++k] = q
      edgeZ[k] = s
      edgeZ[k + 1] = far
    }
    for (let q = 0, i = 0; q < len; q++) {
      while (edgeZ[i + 1] < q) i++
      const d = q - edgeV[i]
      g[at + q * step] = edgeF[edgeV[i]] + d * d
    }
  }
  for (let x = 0; x < w; x++) pass(edgeOut, x, w, h), pass(edgeInn, x, w, h)
  for (let y = 0; y < h; y++) pass(edgeOut, y * w, 1, w), pass(edgeInn, y * w, 1, w)
  const k = 127.5 / PAD
  for (let i = 0; i < n; i++) {
    const v = 127.5 + (Math.sqrt(edgeInn[i]) - Math.sqrt(edgeOut[i])) * k
    edgeRes[i] = v < 0 ? 0 : v > 255 ? 255 : v
  }
  return edgeRes.subarray(0, n)
}

// Everything on the graphics card that pens share: the program, pictures and type.
export function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!gl) throw Error('The house needs WebGL 2.')
  const pens = []
  let program, tied, pictures, packed = [], type, fill = 0 // counts new sheets of type
  const cold = []
  const texture = (filter, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, q)
    return t
  }
  const upload = (source, crisp, plain) => {
    const t = texture(crisp ? gl.NEAREST : plain ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(source instanceof ImageBitmap))
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    if (!crisp && !plain) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    return t
  }
  // Small pictures share one sheet.
  function sheet() {
    const list = [...packed].sort((a, b) => b.height - a.height), gap = 8, W = Math.min(2048, list.reduce((s, q) => s + q.width + gap, gap))
    let x = gap, y = gap, row = 0
    const at = list.map((img) => {
      if (x + img.width + gap > W) (x = gap), (y += row + gap), (row = 0)
      const spot = [img, x, y]
      x += img.width + gap
      row = Math.max(row, img.height)
      return spot
    })
    const s = document.createElement('canvas'), c = s.getContext('2d'), H = Math.ceil((y + row + gap) / 8) * 8
    s.width = W
    s.height = H
    for (const [img, u, v] of at) c.drawImage(img, u, v)
    const t = upload(s)
    for (const [img, u, v] of at) pictures.set(img, { t, x: u, y: v, W, H })
    s.width = 0
  }
  // Nothing while the pixels are on their way.
  function find(img) {
    let q = pictures.get(img)
    if (q) return q
    if (img.pen) return img.t, pictures.get(img)
    if (img.sheet) {
      if (!(q = find(img.sheet))) return
      q = { ...q, x: img.x, y: img.y }
    } else {
      const late = 'pixels' in img, source = late ? img.pixels : img
      if (!source) return
      q = { t: upload(source, img.crisp, img.plain), x: 0, y: 0, W: img.width, H: img.height, born: late && performance.now() }
      if (late) img.free()
    }
    pictures.set(img, q)
    return q
  }
  function forget(img) {
    const q = pictures.get(img)
    if (!q || packed.includes(img)) return
    for (const [k, { t }] of pictures) if (t === q.t) pictures.delete(k)
    gl.deleteTexture(q.t)
  }

  const raster = document.createElement('canvas'), r = raster.getContext('2d', { willReadFrequently: true })
  raster.width = EM * 3
  raster.height = EM * 2
  const use = (font) => (r.font = `400 ${EM}px '${font}', ui-rounded, system-ui, sans-serif`)
  function glyph(font, ch) {
    const key = font + ch
    let g = type.glyphs.get(key)
    if (g) return g
    use(font)
    r.textBaseline = 'alphabetic'
    const m = r.measureText(ch), left = Math.ceil(m.actualBoundingBoxLeft), up = Math.ceil(m.actualBoundingBoxAscent)
    const w = Math.max(1, left + Math.ceil(m.actualBoundingBoxRight)) + PAD * 2, h = Math.max(1, up + Math.ceil(m.actualBoundingBoxDescent)) + PAD * 2
    if (type.x + w > SHEET[0]) (type.x = 0), (type.y += type.row + 1), (type.row = 0)
    // Full: start over. Everything in use returns within a frame.
    if (type.y + h > SHEET[1]) (type.x = type.y = type.row = 0), type.glyphs.clear(), fill++
    g = { x: type.x, y: type.y, w, h, left: left + PAD, up: up + PAD }
    type.x += w + 1
    type.row = Math.max(type.row, h)
    type.glyphs.set(key, g)
    r.clearRect(0, 0, raster.width, raster.height)
    r.fillStyle = '#fff'
    r.fillText(ch, g.left, g.up)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, type.t)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, g.x, g.y, w, h, gl.RED, gl.UNSIGNED_BYTE, edges(r.getImageData(0, 0, w, h).data, w, h))
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    return g
  }
  // Where each letter stands, in ems. Middle is how far the baseline sits below the line's middle.
  function typeset(font, text) {
    const key = font + '|' + text
    let l = type.lines.get(key)
    if (l) return l
    if (type.lines.size > 600) type.lines.clear()
    use(font)
    const top = (base) => ((r.textBaseline = base), r.measureText('H').actualBoundingBoxAscent)
    const middle = (type.middle[font] ??= (top('alphabetic') - top('middle')) / EM), chars = [...text]
    let before = ''
    l = { middle, chars, at: chars.map((ch) => ((before += ch), (r.measureText(before).width - r.measureText(ch).width) / EM)), width: r.measureText(text).width / EM }
    type.lines.set(key, l)
    return l
  }

  function start() {
    program = compile(gl, vertex, fragment)
    pictures = new Map()
    fill++
    type = { t: texture(gl.LINEAR), glyphs: new Map(), lines: new Map(), middle: {}, x: 0, y: 0, row: 0 }
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, ...SHEET)
    if (packed.length) sheet()
    tied = false
    for (const p of pens) p.start()
  }
  const stage = {
    gl, find, forget, glyph, typeset, texture,
    get program() {
      if (!tied) {
        gl.useProgram(program.p)
        for (let i = 0; i < UNITS; i++) gl.uniform1i(program.u('T' + i), i)
        tied = true
      }
      return program
    },
    get type() { return type.t },
    get fill() { return fill },
    start,
    pack(list) {
      const old = pictures.get(packed[0])
      if (old) gl.deleteTexture(old.t)
      packed = list
      sheet()
    },
    // Text needs its glyphs before the first burst, not during it: a few in every frame.
    warm(font, chars) {
      for (const ch of chars) cold.push([font, ch])
    },
    step() {
      for (let i = 0; i < 3 && cold.length; i++) glyph(...cold.shift())
    },
    pen() {
      const p = createPen(stage)
      pens.push(p)
      return p
    },
    // A picture that pens can draw on and draw with.
    paper(w, h) {
      const pen = createPen(stage)
      let t, f
      const init = () => {
        if (t) return
        t = texture(gl.LINEAR)
        f = gl.createFramebuffer()
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h)
        gl.bindFramebuffer(gl.FRAMEBUFFER, f)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
        gl.disable(gl.SCISSOR_TEST)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        pictures.set(page, { t, x: 0, y: 0, W: w, H: h })
      }
      const clear = (r = 0, g = 0, b = 0, a = 0) => {
        const zero = !r && !g && !b && !a
        page.blank = zero
        if (zero && !f) return
        init()
        gl.bindFramebuffer(gl.FRAMEBUFFER, f)
        gl.disable(gl.SCISSOR_TEST)
        gl.clearColor(r, g, b, a)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
      const page = {
        width: w, height: h, pen, blank: true,
        get t() {
          init()
          return t
        },
        clear,
        // Top row first, like every other picture.
        flush(wiped) {
          if (pen.empty && !wiped) return
          if (pen.empty && page.blank && !f) return
          init()
          if (!pen.empty) page.blank = false
          gl.bindFramebuffer(gl.FRAMEBUFFER, f)
          gl.viewport(0, 0, w, h)
          pen.flush([2 / w, 0, -1], [0, 2 / h, -1], ([x0, y0, x1, y1]) => [x0, y0, x1 - x0, y1 - y0])
        },
        drop() {
          pictures.delete(page)
          if (f) gl.deleteFramebuffer(f)
          if (t) gl.deleteTexture(t)
          t = f = null
        },
      }
      return page
    },
  }
  start()
  return stage
}

function createPen(stage) {
  const { gl } = stage
  // Vertices: place, picture spot, ink, kind, clip spot, extras.
  let room = 1 << 13, data, F, U, S, index, vao, vbo, ibo, sized
  let n = 0, m = 0, vbase = 0 // vertices, indices, and batch base vertex
  const grow = () => {
    const old = data && new Uint8Array(data), was = index
    data = new ArrayBuffer(room * SIZE)
    F = new Float32Array(data)
    U = new Int32Array(data)
    S = new Int16Array(data)
    index = new Uint16Array(room * 3)
    if (old) new Uint8Array(data).set(old), index.set(was)
  }
  grow()
  const attribs = (off) => {
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, SIZE, off)
    gl.vertexAttribPointer(1, 2, gl.SHORT, false, SIZE, off + 8)
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, SIZE, off + 12)
    gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_INT, SIZE, off + 16)
    gl.vertexAttribPointer(4, 2, gl.SHORT, false, SIZE, off + 20)
  }
  function start() {
    vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, (vbo = gl.createBuffer()))
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, (ibo = gl.createBuffer()))
    sized = 0
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i)
    attribs(0)
    gl.bindVertexArray(null)
  }
  start()

  // ---- batches
  let batches = [], batch = null, scissor = null
  const bound = new Array(UNITS)
  // Type always sits in the first unit, so held drawings stay valid.
  const open = () => batches.push((batch = { from: m, to: m, base: (vbase = n), scissor, tex: [stage.type] }))
  const unit = (t) => {
    if (!batch) open()
    let i = batch.tex.indexOf(t)
    if (i >= 0) return i
    if (batch.tex.length === UNITS) (batch.to = m), open()
    return batch.tex.push(t) - 1
  }
  const cut = () => {
    if (batch) (batch.to = m), (batch = null)
  }
  const need = (v, i) => {
    if (batch && n - vbase + v > 65535) {
      const tex = batch.tex
      batch.to = m
      batches.push((batch = { from: m, to: m, base: (vbase = n), scissor, tex }))
    }
    while (n + v > room || m + i > room * 3) (room *= 2), grow()
  }

  // ---- state
  // Typed arrays keep floats off the heap. T: transform + alpha + width. K: page back into clip shape. H: hub + shape. W: ink, meta.
  const T = new Float64Array([1, 0, 0, 1, 0, 0, 1, 1]), K = new Float64Array(6), H = new Float64Array(7), W = new Int32Array(2)
  let cap = 0, join = 0, hasHub = 0, hasShape = 0
  let fillName = '#000', strokeName = '#000', fillInk = color('#000'), strokeInk = fillInk
  let clip = 0, clipMore = 0
  const stack = []
  let depth = 0
  const tint = (q) => {
    const a = T[6], s = q[3] * (a < 0 ? 0 : a > 1 ? 1 : a) * 255
    W[0] = (q[0] * s + 0.5) | ((q[1] * s + 0.5) << 8) | ((q[2] * s + 0.5) << 16) | ((s + 0.5) << 24)
  }
  const mode = (id, u = 0) => {
    if (!batch) open()
    W[1] = id | (u << 4) | (clip << 7) | clipMore
  }
  const put = (x, y, uv) => {
    const X = T[0] * x + T[2] * y + T[4], Y = T[1] * x + T[3] * y + T[5], i = n * 6
    F[i] = X
    F[i + 1] = Y
    U[i + 2] = uv
    U[i + 3] = W[0]
    U[i + 4] = W[1]
    if (clip) {
      const cx = K[0] * X + K[2] * Y + K[4], cy = K[1] * X + K[3] * Y + K[5]
      S[i * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
      S[i * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
    } else U[i + 5] = 0
    return n++
  }
  const quad = () => {
    const p = n - vbase - 4
    index[m] = p
    index[m + 1] = p + 1
    index[m + 2] = p + 2
    index[m + 3] = p + 1
    index[m + 4] = p + 3
    index[m + 5] = p + 2
    m += 6
  }
  const box = (x, y, w, h) => {
    need(4, 6)
    const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5], w0 = W[0], w1 = W[1]
    const x0 = t0 * x + t2 * y + t4, y0 = t1 * x + t3 * y + t5
    const dx = t0 * w, dy = t1 * w, ex = t2 * h, ey = t3 * h, i = n * 6
    F[i] = x0; F[i + 1] = y0
    F[i + 6] = x0 + dx; F[i + 7] = y0 + dy
    F[i + 12] = x0 + ex; F[i + 13] = y0 + ey
    F[i + 18] = x0 + dx + ex; F[i + 19] = y0 + dy + ey
    U[i + 2] = U[i + 8] = U[i + 14] = U[i + 20] = 0
    U[i + 3] = U[i + 9] = U[i + 15] = U[i + 21] = w0
    U[i + 4] = U[i + 10] = U[i + 16] = U[i + 22] = w1
    if (clip) {
      const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
      for (let j = 0; j < 24; j += 6) {
        const X = F[i + j], Y = F[i + j + 1], cx = k0 * X + k2 * Y + k4, cy = k1 * X + k3 * Y + k5
        S[(i + j) * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
        S[(i + j) * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
      }
    } else U[i + 5] = U[i + 11] = U[i + 17] = U[i + 23] = 0
    n += 4
    quad()
  }
  // An ellipse, or the ring its outline makes, as one quad.
  function round(x, y, rx, ry, turn, w = 0) {
    const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5]
    const s = Math.sqrt(Math.abs(t0 * t3 - t1 * t2)) || 1e-6, ox = rx + w, oy = ry + w, px = ox + 1 / s, py = oy + 1 / s
    const co = turn ? Math.cos(turn) : 1, si = turn ? Math.sin(turn) : 0
    mode(w ? RING : DISK)
    if (w) W[1] |= ((Math.max(0, ((rx - w) / ox) * 255 + 0.5) & 255) << 9) | ((Math.max(0, ((ry - w) / oy) * 255 + 0.5) & 255) << 17)
    need(4, 6)
    const u = px / ox, v = py / oy, ax = px * co, ay = px * si, bx = -py * si, by = py * co
    const cx = t0 * x + t2 * y + t4, cy = t1 * x + t3 * y + t5
    const sax = t0 * ax + t2 * ay, say = t1 * ax + t3 * ay, sbx = t0 * bx + t2 * by, sby = t1 * bx + t3 * by
    const i = n * 6, w0 = W[0], w1 = W[1]
    const uq = u > 31 ? 31744 : Math.round(u * 1024), vq = v > 31 ? 31744 : Math.round(v * 1024)
    const nu = -uq & 0xffff, pu = uq & 0xffff, nv = (-vq) << 16, pv = vq << 16
    F[i] = cx - sax - sbx; F[i + 1] = cy - say - sby; U[i + 2] = nu | nv
    F[i + 6] = cx + sax - sbx; F[i + 7] = cy + say - sby; U[i + 8] = pu | nv
    F[i + 12] = cx - sax + sbx; F[i + 13] = cy - say + sby; U[i + 14] = nu | pv
    F[i + 18] = cx + sax + sbx; F[i + 19] = cy + say + sby; U[i + 20] = pu | pv
    U[i + 3] = U[i + 9] = U[i + 15] = U[i + 21] = w0
    U[i + 4] = U[i + 10] = U[i + 16] = U[i + 22] = w1
    if (clip) {
      const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
      for (let j = 0; j < 24; j += 6) {
        const X = F[i + j], Y = F[i + j + 1], kx = k0 * X + k2 * Y + k4, ky = k1 * X + k3 * Y + k5
        S[(i + j) * 2 + 10] = kx > 31 ? 31744 : kx < -31 ? -31744 : kx * 1024
        S[(i + j) * 2 + 11] = ky > 31 ? 31744 : ky < -31 ? -31744 : ky * 1024
      }
    } else U[i + 5] = U[i + 11] = U[i + 17] = U[i + 23] = 0
    n += 4
    quad()
  }

  // ---- paths: runs of points in the current units; whole ellipses stay whole
  let P = new Float64Array(1 << 12), pn = 0, runs = new Int32Array(1 << 10), rn = 0, live = false
  const point = (x, y) => {
    if (pn + 2 > P.length) P = grown(P)
    P[pn] = x
    P[pn + 1] = y
    pn += 2
  }
  const grown = (list) => {
    const g = new list.constructor(list.length * 2)
    g.set(list)
    return g
  }
  // Each run: from, to, closed, ellipse.
  const run = (oval) => {
    if (rn) runs[rn - 3] = runs[rn - 3] || pn
    if (rn + 4 > runs.length) runs = grown(runs)
    runs[rn] = pn
    runs[rn + 1] = 0
    runs[rn + 2] = +oval
    runs[rn + 3] = +oval
    rn += 4
    live = !oval
  }
  const seal = () => {
    if (rn) runs[rn - 3] = pn
  }
  function arc(x, y, rx, ry, turn, from, to, back) {
    let sweep = to - from
    if (!back) sweep = sweep >= TAU - 1e-6 ? TAU : ((sweep % TAU) + TAU) % TAU
    else sweep = -sweep >= TAU - 1e-6 ? -TAU : -(((-sweep % TAU) + TAU) % TAU)
    if (Math.abs(sweep) > TAU - 1e-5 && (!live || pn - runs[rn - 4] <= 2)) {
      if (live) (pn = runs[rn - 4]), (rn -= 4)
      run(true)
      point(x, y)
      point(rx, ry)
      point(turn, 0)
      seal()
      return
    }
    const sc = Math.sqrt(Math.abs(T[0] * T[3] - T[1] * T[2])) || 1e-6
    const s = Math.max(1, Math.ceil(Math.abs(sweep) * 0.7 * Math.sqrt(Math.max(rx, ry) * sc))), co = Math.cos(turn), si = Math.sin(turn)
    for (let i = 0; i <= s; i++) {
      const q = from + (sweep * i) / s, u = rx * Math.cos(q), v = ry * Math.sin(q)
      pen.lineTo(x + u * co - v * si, y + u * si + v * co)
    }
  }

  // ---- filling
  const ears = []
  function solid(from, to, tone, dco, dsi) {
    let k = (to - from) / 2
    if (k > 3 && P[from] === P[to - 2] && P[from + 1] === P[to - 1]) k--
    if (k < 3) return
    let x = 0, y = 0
    for (let i = 0; i < k; i++) (x += P[from + i * 2]), (y += P[from + i * 2 + 1])
    x /= k
    y /= k
    // Anything that can be seen whole from its middle becomes a fan.
    let left = 0, right = 0
    if (hasHub) (x = H[0]), (y = H[1])
    else for (let i = 0, j = k - 1; i < k; j = i++) {
      const q = (P[from + j * 2] - x) * (P[from + i * 2 + 1] - y) - (P[from + i * 2] - x) * (P[from + j * 2 + 1] - y)
      q > 0 ? (left += q) : (right -= q)
    }
    need(k * 2 + 1, k * 9)
    const base = n - vbase, startV = n, t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5], w0 = W[0], w1 = W[1]
    const hasTone = tone !== undefined, toneFn = typeof tone === 'function'
    const ou = hasTone ? Math.floor(x * dco + y * dsi) : 0, ov = hasTone ? Math.floor(y * dco - x * dsi) : 0
    if (hasTone) {
      for (let i = 0; i < k; i++) {
        const px = P[from + i * 2], py = P[from + i * 2 + 1], idx = n * 6
        F[idx] = t0 * px + t2 * py + t4; F[idx + 1] = t1 * px + t3 * py + t5
        const du = px * dco + py * dsi - ou, dv = py * dco - px * dsi - ov
        S[idx * 2 + 4] = du > 255 ? 32704 : du < -255 ? -32704 : Math.round(du * 128)
        S[idx * 2 + 5] = dv > 255 ? 32704 : dv < -255 ? -32704 : Math.round(dv * 128)
        U[idx + 3] = w0; U[idx + 4] = w1; U[idx + 5] = 0
        const fv = toneFn ? tone(px, py) : tone
        S[idx * 2 + 10] = fv > 31 ? 31744 : fv < -31 ? -31744 : fv * 1024
        n++
      }
    } else if (clip) {
      const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
      for (let i = 0; i < k; i++) {
        const px = P[from + i * 2], py = P[from + i * 2 + 1], X = t0 * px + t2 * py + t4, Y = t1 * px + t3 * py + t5, idx = n * 6
        F[idx] = X; F[idx + 1] = Y; U[idx + 2] = 0; U[idx + 3] = w0; U[idx + 4] = w1
        const cx = k0 * X + k2 * Y + k4, cy = k1 * X + k3 * Y + k5
        S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
        S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        n++
      }
    } else {
      for (let i = 0; i < k; i++) {
        const px = P[from + i * 2], py = P[from + i * 2 + 1], idx = n * 6
        F[idx] = t0 * px + t2 * py + t4; F[idx + 1] = t1 * px + t3 * py + t5
        U[idx + 2] = 0; U[idx + 3] = w0; U[idx + 4] = w1; U[idx + 5] = 0
        n++
      }
    }
    if (hasHub || Math.min(left, right) < 0.004 * (left + right)) {
      const middle = n - vbase, idx = n * 6, X = t0 * x + t2 * y + t4, Y = t1 * x + t3 * y + t5
      F[idx] = X; F[idx + 1] = Y; U[idx + 3] = w0; U[idx + 4] = w1
      if (hasTone) {
        const du = x * dco + y * dsi - ou, dv = y * dco - x * dsi - ov
        S[idx * 2 + 4] = du > 255 ? 32704 : du < -255 ? -32704 : Math.round(du * 128)
        S[idx * 2 + 5] = dv > 255 ? 32704 : dv < -255 ? -32704 : Math.round(dv * 128)
        U[idx + 5] = 0
        const fv = toneFn ? tone(x, y) : tone
        S[idx * 2 + 10] = fv > 31 ? 31744 : fv < -31 ? -31744 : fv * 1024
      } else {
        U[idx + 2] = 0
        if (clip) {
          const cx = K[0] * X + K[2] * Y + K[4], cy = K[1] * X + K[3] * Y + K[5]
          S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        } else U[idx + 5] = 0
      }
      n++
      for (let i = 0, j = k - 1; i < k; j = i++) {
        index[m++] = middle
        index[m++] = base + j
        index[m++] = base + i
      }
    } else {
      // Otherwise clip ears.
      const turn = left > right ? 1 : -1
      ears.length = 0
      for (let i = 0; i < k; i++) ears.push(i)
      for (let guard = k * k; ears.length > 2 && guard > 0; ) {
        let found = false
        const el = ears.length
        for (let i = 0; i < el; i++, guard--) {
          const p = ears[(i || el) - 1], q = ears[i], o = ears[(i + 1) % el]
          const px = P[from + p * 2], py = P[from + p * 2 + 1], qx = P[from + q * 2], qy = P[from + q * 2 + 1], ox = P[from + o * 2], oy = P[from + o * 2 + 1]
          if (((qx - px) * (oy - py) - (ox - px) * (qy - py)) * turn <= 0) continue
          let inside = false
          for (let t = 0; t < el; t++) {
            const l = ears[t]
            if (l === p || l === q || l === o) continue
            const lx = P[from + l * 2], ly = P[from + l * 2 + 1]
            if (((qx - px) * (ly - py) - (lx - px) * (qy - py)) * turn > 0 && ((ox - qx) * (ly - qy) - (lx - qx) * (oy - qy)) * turn > 0 && ((px - ox) * (ly - oy) - (lx - ox) * (py - oy)) * turn > 0) {
              inside = true
              break
            }
          }
          if (inside) continue
          index[m++] = base + p
          index[m++] = base + q
          index[m++] = base + o
          ears.splice(i, 1)
          found = true
          break
        }
        if (!found) ears.shift()
      }
    }
    // 0.7 px transparent fringe around filled polygons replaces MSAA on their edges.
    if (hasTone) return
    let area2 = 0
    for (let i = 0, j = k - 1; i < k; j = i++) {
      const a = (startV + j) * 6, b = (startV + i) * 6
      area2 += F[a] * F[b + 1] - F[b] * F[a + 1]
    }
    const sign = area2 >= 0 ? 1 : -1, outBase = n - vbase, k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
    let p0 = (startV + k - 1) * 6, p1 = startV * 6
    let dx = F[p1] - F[p0], dy = F[p1 + 1] - F[p0 + 1], l = Math.sqrt(dx * dx + dy * dy) || 1
    let n0x = (dy / l) * sign, n0y = (-dx / l) * sign
    for (let i = 0; i < k; i++) {
      const x1 = F[p1], y1 = F[p1 + 1], p2 = (startV + (i + 1 === k ? 0 : i + 1)) * 6
      dx = F[p2] - x1; dy = F[p2 + 1] - y1; l = Math.sqrt(dx * dx + dy * dy) || 1
      const n1x = (dy / l) * sign, n1y = (-dx / l) * sign
      const mx = n0x + n1x, my = n0y + n1y, f = 1.4 / Math.max(1, mx * mx + my * my)
      const ox = x1 + mx * f, oy = y1 + my * f, idx = n * 6
      F[idx] = ox; F[idx + 1] = oy; U[idx + 2] = 0; U[idx + 3] = 0; U[idx + 4] = w1
      if (clip) {
        const cx = k0 * ox + k2 * oy + k4, cy = k1 * ox + k3 * oy + k5
        S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
        S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
      } else U[idx + 5] = 0
      n++
      p1 = p2; n0x = n1x; n0y = n1y
    }
    for (let i = 0, j = k - 1; i < k; j = i++) {
      index[m] = base + j; index[m + 1] = base + i; index[m + 2] = outBase + j
      index[m + 3] = base + i; index[m + 4] = outBase + i; index[m + 5] = outBase + j
      m += 6
    }
  }

  // ---- lines
  let Q = new Float64Array(1 << 11), D = new Float64Array(1 << 11)
  const link = (p, q) => {
    p -= vbase
    q -= vbase
    index[m] = p
    index[m + 1] = p + 1
    index[m + 2] = q
    index[m + 3] = p + 1
    index[m + 4] = q + 1
    index[m + 5] = q
    m += 6
  }
  function trace(from, to, closed) {
    if (to - from > Q.length) (Q = new Float64Array((to - from) * 2)), (D = new Float64Array((to - from) * 2))
    const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5]
    const sc = Math.sqrt(Math.abs(t0 * t3 - t1 * t2)) || 1e-6, w = T[7] / 2, tiny = 1e-4 / sc
    let k = 0
    for (let i = from; i < to; i += 2) {
      if (k && Math.abs(P[i] - Q[k * 2 - 2]) < tiny && Math.abs(P[i + 1] - Q[k * 2 - 1]) < tiny) continue
      Q[k * 2] = P[i]
      Q[k * 2 + 1] = P[i + 1]
      k++
    }
    if (closed && k > 1 && Math.abs(Q[0] - Q[k * 2 - 2]) < tiny && Math.abs(Q[1] - Q[k * 2 - 1]) < tiny) k--
    if (k < 2) return k && cap ? round(Q[0], Q[1], w, w, 0) : 0
    if (k < 3) closed = false
    const s = closed ? k : k - 1
    for (let i = 0; i < s; i++) {
      const j = (i + 1) % k, dx = Q[j * 2] - Q[i * 2], dy = Q[j * 2 + 1] - Q[i * 2 + 1], l = Math.sqrt(dx * dx + dy * dy)
      D[i * 2] = dx / l
      D[i * 2 + 1] = dy / l
    }
    mode(EDGE)
    need(k * 8 + 12, k * 12 + 12)
    const sharp = join ? 0.72 : -0.6, w0 = W[0], w1 = W[1], tipG = 1 + 1 / (w * sc), pw = w * tipG, tipW1 = (w1 & ~15) | DISK
    const gq = tipG > 31 ? 31744 : Math.round(tipG * 1024), pg = gq & 0xffff, ng = -gq & 0xffff, gv = gq << 16
    const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
    let first = -1, last = -1
    for (let i = 0; i < (closed ? k + 1 : k); i++) {
      const j = i % k, x = Q[j * 2], y = Q[j * 2 + 1], inn = i ? i - 1 : closed ? k - 1 : -1, out = i < s ? i : closed ? j : -1
      if (i === k && first >= 0) {
        link(last, first)
        break
      }
      const at = n
      if (inn < 0 || out < 0) {
        const q = inn < 0 ? out : inn, dx = D[q * 2], dy = D[q * 2 + 1], nx = -dy * pw, ny = dx * pw
        const X = t0 * x + t2 * y + t4, Y = t1 * x + t3 * y + t5, u = t0 * nx + t2 * ny, v = t1 * nx + t3 * ny, idx = n * 6
        F[idx] = X + u; F[idx + 1] = Y + v; F[idx + 6] = X - u; F[idx + 7] = Y - v
        U[idx + 2] = pg; U[idx + 8] = ng; U[idx + 3] = U[idx + 9] = w0; U[idx + 4] = U[idx + 10] = w1
        if (clip) {
          let cx = k0 * (X + u) + k2 * (Y + v) + k4, cy = k1 * (X + u) + k3 * (Y + v) + k5
          S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
          cx = k0 * (X - u) + k2 * (Y - v) + k4; cy = k1 * (X - u) + k3 * (Y - v) + k5
          S[idx * 2 + 22] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 23] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        } else U[idx + 5] = U[idx + 11] = 0
        n += 2
        if (inn >= 0) link(last, at)
        last = at
        if (cap) {
          const sdx = inn < 0 ? -dx : dx, sdy = inn < 0 ? -dy : dy
          const fx = (t0 * sdx + t2 * sdy) * pw, fy = (t1 * sdx + t3 * sdy) * pw
          const px = (t0 * -sdy + t2 * sdx) * pw, py = (t1 * -sdy + t3 * sdx) * pw, ti = n * 6
          F[ti] = X + px; F[ti + 1] = Y + py; U[ti + 2] = pg
          F[ti + 6] = X - px; F[ti + 7] = Y - py; U[ti + 8] = ng
          F[ti + 12] = X + fx + px; F[ti + 13] = Y + fy + py; U[ti + 14] = pg | gv
          F[ti + 18] = X + fx - px; F[ti + 19] = Y + fy - py; U[ti + 20] = ng | gv
          U[ti + 3] = U[ti + 9] = U[ti + 15] = U[ti + 21] = w0
          U[ti + 4] = U[ti + 10] = U[ti + 16] = U[ti + 22] = tipW1
          if (clip) {
            for (let c = 0; c < 24; c += 6) {
              const cx = k0 * F[ti + c] + k2 * F[ti + c + 1] + k4, cy = k1 * F[ti + c] + k3 * F[ti + c + 1] + k5
              S[(ti + c) * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
              S[(ti + c) * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
            }
          } else U[ti + 5] = U[ti + 11] = U[ti + 17] = U[ti + 23] = 0
          n += 4
          quad()
        }
        continue
      }
      const ax = D[inn * 2], ay = D[inn * 2 + 1], bx = D[out * 2], by = D[out * 2 + 1], dot = ax * bx + ay * by
      const X = t0 * x + t2 * y + t4, Y = t1 * x + t3 * y + t5
      if (dot > sharp) {
        const g = pw / (1 + dot), nx = -(ay + by) * g, ny = (ax + bx) * g
        const u = t0 * nx + t2 * ny, v = t1 * nx + t3 * ny, idx = n * 6
        F[idx] = X + u; F[idx + 1] = Y + v; F[idx + 6] = X - u; F[idx + 7] = Y - v
        U[idx + 2] = pg; U[idx + 8] = ng; U[idx + 3] = U[idx + 9] = w0; U[idx + 4] = U[idx + 10] = w1
        if (clip) {
          let cx = k0 * (X + u) + k2 * (Y + v) + k4, cy = k1 * (X + u) + k3 * (Y + v) + k5
          S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
          cx = k0 * (X - u) + k2 * (Y - v) + k4; cy = k1 * (X - u) + k3 * (Y - v) + k5
          S[idx * 2 + 22] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 23] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        } else U[idx + 5] = U[idx + 11] = 0
        n += 2
        if (i) link(last, at)
        else first = at
        last = at
        continue
      }
      if (i) {
        const nx = -ay * pw, ny = ax * pw, u = t0 * nx + t2 * ny, v = t1 * nx + t3 * ny, idx = n * 6
        F[idx] = X + u; F[idx + 1] = Y + v; F[idx + 6] = X - u; F[idx + 7] = Y - v
        U[idx + 2] = pg; U[idx + 8] = ng; U[idx + 3] = U[idx + 9] = w0; U[idx + 4] = U[idx + 10] = w1
        if (clip) {
          let cx = k0 * (X + u) + k2 * (Y + v) + k4, cy = k1 * (X + u) + k3 * (Y + v) + k5
          S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
          cx = k0 * (X - u) + k2 * (Y - v) + k4; cy = k1 * (X - u) + k3 * (Y - v) + k5
          S[idx * 2 + 22] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 23] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        } else U[idx + 5] = U[idx + 11] = 0
        n += 2
        link(last, at)
      }
      if ((i || !closed) && join) {
        const was = W[1]
        round(x, y, w, w, 0)
        W[1] = was
      }
      if (i === k) break
      last = n
      const nx = -by * pw, ny = bx * pw, u = t0 * nx + t2 * ny, v = t1 * nx + t3 * ny, idx = n * 6
      F[idx] = X + u; F[idx + 1] = Y + v; F[idx + 6] = X - u; F[idx + 7] = Y - v
      U[idx + 2] = pg; U[idx + 8] = ng; U[idx + 3] = U[idx + 9] = w0; U[idx + 4] = U[idx + 10] = w1
      if (clip) {
        let cx = k0 * (X + u) + k2 * (Y + v) + k4, cy = k1 * (X + u) + k3 * (Y + v) + k5
        S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
        S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        cx = k0 * (X - u) + k2 * (Y - v) + k4; cy = k1 * (X - u) + k3 * (Y - v) + k5
        S[idx * 2 + 22] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
        S[idx * 2 + 23] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
      } else U[idx + 5] = U[idx + 11] = 0
      n += 2
    }
  }

  const writePass = (font, l, size, k, left, base, u, q, spread, dx, dy, soft) => {
    tint(color(q))
    mode(TEXT, u)
    W[1] |= (Math.max(1, Math.round((0.5 - (spread * EM) / (PAD * 2)) * 255)) << 9) | (soft ? 1 << 17 : 0)
    const chars = l.chars, at = l.at, len = chars.length
    need(len * 4, len * 6)
    const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5], w0 = W[0], w1 = W[1]
    const sw = 65535 / SHEET[0], sh = 65535 / SHEET[1]
    for (let i = 0; i < len; i++) {
      const ch = chars[i]
      if (ch === ' ') continue
      const g = stage.glyph(font, ch), X = left + dx + at[i] * size - g.left * k, Y = base + dy - g.up * k, gw = g.w * k, gh = g.h * k
      const u0 = (Math.round(g.x * sw) - 32768) & 0xffff, v0 = (Math.round(g.y * sh) - 32768) << 16
      const u1 = (Math.round((g.x + g.w) * sw) - 32768) & 0xffff, v1 = (Math.round((g.y + g.h) * sh) - 32768) << 16
      const x0 = t0 * X + t2 * Y + t4, y0 = t1 * X + t3 * Y + t5, ax = t0 * gw, ay = t1 * gw, bx = t2 * gh, by = t3 * gh, idx = n * 6
      F[idx] = x0; F[idx + 1] = y0; U[idx + 2] = u0 | v0
      F[idx + 6] = x0 + ax; F[idx + 7] = y0 + ay; U[idx + 8] = u1 | v0
      F[idx + 12] = x0 + bx; F[idx + 13] = y0 + by; U[idx + 14] = u0 | v1
      F[idx + 18] = x0 + ax + bx; F[idx + 19] = y0 + ay + by; U[idx + 20] = u1 | v1
      U[idx + 3] = U[idx + 9] = U[idx + 15] = U[idx + 21] = w0
      U[idx + 4] = U[idx + 10] = U[idx + 16] = U[idx + 22] = w1
      if (clip) {
        const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
        for (let c = 0; c < 24; c += 6) {
          const cx = k0 * F[idx + c] + k2 * F[idx + c + 1] + k4, cy = k1 * F[idx + c] + k3 * F[idx + c + 1] + k5
          S[(idx + c) * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[(idx + c) * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        }
      } else U[idx + 5] = U[idx + 11] = U[idx + 17] = U[idx + 23] = 0
      n += 4
      quad()
    }
  }

  const pen = {
    start,
    get empty() { return !m && !batches.length },
    set fillStyle(s) { if (s !== fillName) (fillName = s), (fillInk = color(s)) },
    get fillStyle() { return fillName },
    set strokeStyle(s) { if (s !== strokeName) (strokeName = s), (strokeInk = color(s)) },
    get strokeStyle() { return strokeName },
    set globalAlpha(q) { T[6] = q },
    get globalAlpha() { return T[6] },
    set lineWidth(q) { T[7] = q },
    get lineWidth() { return T[7] },
    set lineCap(q) { cap = +(q === 'round') },
    set lineJoin(q) { join = +(q === 'round') },
    save() {
      const s = (stack[depth++] ??= new Float64Array(18)), t = (stack.names ??= [])
      s.set(T)
      s.set(K, 8)
      s[14] = cap
      s[15] = join
      s[16] = clip
      s[17] = clipMore
      t[depth * 3] = fillName
      t[depth * 3 + 1] = strokeName
      t[depth * 3 + 2] = scissor
    },
    restore() {
      const t = stack.names, was = t[depth * 3 + 2], s = stack[--depth]
      for (let i = 0; i < 8; i++) T[i] = s[i]
      for (let i = 0; i < 6; i++) K[i] = s[i + 8]
      cap = s[14]
      join = s[15]
      clip = s[16]
      clipMore = s[17]
      pen.fillStyle = t[depth * 3 + 3]
      pen.strokeStyle = t[depth * 3 + 4]
      if (was !== scissor) cut(), (scissor = was)
    },
    setTransform(a, b, c, d, e, f) {
      T[0] = a; T[1] = b; T[2] = c; T[3] = d; T[4] = e; T[5] = f
    },
    transform(a, b, c, d, e, f) {
      const x = T[0] * e + T[2] * f + T[4], y = T[1] * e + T[3] * f + T[5], p = T[0] * a + T[2] * b, q = T[1] * a + T[3] * b
      T[2] = T[0] * c + T[2] * d
      T[3] = T[1] * c + T[3] * d
      T[0] = p
      T[1] = q
      T[4] = x
      T[5] = y
    },
    translate(x, y) {
      T[4] += T[0] * x + T[2] * y
      T[5] += T[1] * x + T[3] * y
    },
    scale(x, y) {
      T[0] *= x
      T[1] *= x
      T[2] *= y
      T[3] *= y
    },
    rotate(q) {
      const co = Math.cos(q), si = Math.sin(q), a = T[0], b = T[1]
      T[0] = a * co + T[2] * si
      T[1] = b * co + T[3] * si
      T[2] = T[2] * co - a * si
      T[3] = T[3] * co - b * si
    },
    beginPath() {
      pn = rn = hasHub = hasShape = 0
      live = false
    },
    // For paths that can be filled as a fan around a known point.
    hub(x, y) {
      hasHub = 1
      H[0] = x
      H[1] = y
    },
    moveTo(x, y) {
      if (live && pn - runs[rn - 4] <= 2) pn = runs[rn - 4]
      else run(false)
      point(x, y)
    },
    lineTo(x, y) {
      if (!live) run(false)
      point(x, y)
    },
    closePath() {
      if (!live) return
      runs[rn - 2] = 1
      seal()
      live = false
    },
    quadraticCurveTo(x1, y1, x, y) {
      if (!live) pen.moveTo(x1, y1)
      const x0 = P[pn - 2], y0 = P[pn - 1], bend = Math.abs(x0 - 2 * x1 + x) + Math.abs(y0 - 2 * y1 + y)
      const sc = Math.sqrt(Math.abs(T[0] * T[3] - T[1] * T[2])) || 1e-6
      const s = Math.min(24, Math.max(1, Math.ceil(Math.sqrt(bend * sc) * 0.9)))
      for (let i = 1; i <= s; i++) {
        const t = i / s, u = 1 - t
        point(u * u * x0 + 2 * u * t * x1 + t * t * x, u * u * y0 + 2 * u * t * y1 + t * t * y)
      }
    },
    bezierCurveTo(x1, y1, x2, y2, x, y) {
      if (!live) pen.moveTo(x1, y1)
      const x0 = P[pn - 2], y0 = P[pn - 1], bend = Math.max(Math.abs(x0 - 2 * x1 + x2) + Math.abs(y0 - 2 * y1 + y2), Math.abs(x1 - 2 * x2 + x) + Math.abs(y1 - 2 * y2 + y))
      const sc = Math.sqrt(Math.abs(T[0] * T[3] - T[1] * T[2])) || 1e-6
      const s = Math.min(24, Math.max(2, Math.ceil(Math.sqrt(3 * bend * sc) * 0.8)))
      for (let i = 1; i <= s; i++) {
        const t = i / s, u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, w = t * t * t
        point(p * x0 + q * x1 + r * x2 + w * x, p * y0 + q * y1 + r * y2 + w * y)
      }
    },
    arc(x, y, r, from, to, back) {
      arc(x, y, r, r, 0, from, to, back)
    },
    ellipse: arc,
    rect(x, y, w, h) {
      run(false)
      point(x, y)
      point(x + w, y)
      point(x + w, y + h)
      point(x, y + h)
      pen.closePath()
      hasShape = 1; H[2] = x; H[3] = y; H[4] = w; H[5] = h; H[6] = 0
    },
    roundRect(x, y, w, h, r) {
      let p, q, s, t
      if (Array.isArray(r)) (p = r[0]), (q = r[1]), (s = r[2]), (t = r[3])
      else p = q = s = t = r
      run(false)
      arc(x + p, y + p, p, p, 0, Math.PI, Math.PI * 1.5)
      arc(x + w - q, y + q, q, q, 0, -Math.PI / 2, 0)
      arc(x + w - s, y + h - s, s, s, 0, 0, Math.PI / 2)
      arc(x + t, y + h - t, t, t, 0, Math.PI / 2, Math.PI)
      pen.closePath()
      hasShape = 1; H[2] = x; H[3] = y; H[4] = w; H[5] = h; H[6] = Math.max(p, q, s, t)
    },
    fill() {
      seal()
      for (let i = 0; i < rn; i += 4) {
        const at = runs[i]
        tint(fillInk)
        if (runs[i + 3]) round(P[at], P[at + 1], P[at + 2], P[at + 3], P[at + 4])
        else mode(FLAT), solid(at, runs[i + 1])
      }
    },
    stroke() {
      seal()
      tint(strokeInk)
      for (let i = 0; i < rn; i += 4) {
        const at = runs[i]
        if (runs[i + 3]) round(P[at], P[at + 1], P[at + 2], P[at + 3], P[at + 4], T[7] / 2)
        else trace(at, runs[i + 1], runs[i + 2])
      }
    },
    // A rectangle cuts everything after it; an ellipse or rounded box replaces the last such shape.
    clip() {
      const at = runs[0], a = T[0], b = T[1], c = T[2], d = T[3], e = T[4], f = T[5]
      if (hasShape && !H[6]) {
        const x0 = a * H[2] + e, y0 = d * H[3] + f, x1 = x0 + a * H[4], y1 = y0 + d * H[5]
        const lx = Math.min(x0, x1), ly = Math.min(y0, y1), rx = Math.max(x0, x1), ry = Math.max(y0, y1)
        cut()
        scissor = scissor ? [Math.max(scissor[0], lx), Math.max(scissor[1], ly), Math.min(scissor[2], rx), Math.min(scissor[3], ry)] : [lx, ly, rx, ry]
        return
      }
      let x, y, rx, ry, turn = 0
      if (hasShape) {
        rx = H[4] / 2; ry = H[5] / 2; x = H[2] + rx; y = H[3] + ry
        clip = 2
        clipMore = (Math.min(127, Math.round((H[6] / rx) * 127)) << 18) | (Math.min(127, Math.round((H[6] / ry) * 127)) << 25)
      } else {
        if (rn !== 4 || !runs[3]) throw Error('Only rectangles and ellipses clip.')
        x = P[at]; y = P[at + 1]; rx = P[at + 2]; ry = P[at + 3]; turn = P[at + 4]
        clip = 1
        clipMore = 0
      }
      // From page pixels back into the unit shape.
      const co = Math.cos(turn), si = Math.sin(turn)
      const A = (a * co + c * si) * rx, B = (b * co + d * si) * rx, C = (c * co - a * si) * ry, D = (d * co - b * si) * ry, E = a * x + c * y + e, G = b * x + d * y + f, det = A * D - B * C || 1e-9
      K[0] = D / det
      K[1] = -B / det
      K[2] = -C / det
      K[3] = A / det
      K[4] = (C * G - D * E) / det
      K[5] = (B * E - A * G) / det
    },
    fillRect(x, y, w, h) {
      tint(fillInk)
      if (T[1] || T[2]) {
        mode(EDGE)
        need(4, 6)
        const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5], w0 = W[0], w1 = W[1]
        const dx = t0 * w, dy = t1 * w, ex = t2 * h, ey = t3 * h
        const lx = Math.sqrt(dx * dx + dy * dy), ly = Math.sqrt(ex * ex + ey * ey)
        if (lx > 1e-4 && ly > 1e-4) {
          const ux = 1 + 2 / lx, uy = 1 + 2 / ly, uq = ux > 31 ? 31744 : Math.round(ux * 1024), vq = uy > 31 ? 31744 : Math.round(uy * 1024)
          const nu = -uq & 0xffff, pu = uq & 0xffff, nv = -vq << 16, pv = vq << 16
          const px = dx / lx, py = dy / lx, qx = ex / ly, qy = ey / ly
          const x0 = t0 * x + t2 * y + t4 - px - qx, y0 = t1 * x + t3 * y + t5 - py - qy
          const ddx = dx + px * 2, ddy = dy + py * 2, eex = ex + qx * 2, eey = ey + qy * 2, i = n * 6
          F[i] = x0; F[i + 1] = y0; U[i + 2] = nu | nv
          F[i + 6] = x0 + ddx; F[i + 7] = y0 + ddy; U[i + 8] = pu | nv
          F[i + 12] = x0 + eex; F[i + 13] = y0 + eey; U[i + 14] = nu | pv
          F[i + 18] = x0 + ddx + eex; F[i + 19] = y0 + ddy + eey; U[i + 20] = pu | pv
          U[i + 3] = U[i + 9] = U[i + 15] = U[i + 21] = w0
          U[i + 4] = U[i + 10] = U[i + 16] = U[i + 22] = w1
          if (clip) {
            const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
            for (let j = 0; j < 24; j += 6) {
              const X = F[i + j], Y = F[i + j + 1], cx = k0 * X + k2 * Y + k4, cy = k1 * X + k3 * Y + k5
              S[(i + j) * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
              S[(i + j) * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
            }
          } else U[i + 5] = U[i + 11] = U[i + 17] = U[i + 23] = 0
          n += 4
          quad()
          return
        }
      }
      mode(FLAT)
      box(x, y, w, h)
    },
    strokeRect(x, y, w, h) {
      const was = pn
      point(x, y)
      point(x + w, y)
      point(x + w, y + h)
      point(x, y + h)
      tint(strokeInk)
      trace(was, pn, 1)
      pn = was
    },
    // Between two lines with the same number of points: [x, y, x, y, …].
    band(A, B, k) {
      tint(fillInk)
      mode(EDGE)
      need(k * 2, k * 6)
      const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5], w0 = W[0], w1 = W[1]
      const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
      for (let i = 0; i < k; i++) {
        const ax = A[i * 2], ay = A[i * 2 + 1], bx = B[i * 2], by = B[i * 2 + 1], idx = n * 6
        let X0 = t0 * ax + t2 * ay + t4, Y0 = t1 * ax + t3 * ay + t5, X1 = t0 * bx + t2 * by + t4, Y1 = t1 * bx + t3 * by + t5
        const dx = X0 - X1, dy = Y0 - Y1, l = Math.sqrt(dx * dx + dy * dy)
        let uq = 0
        if (l > 1e-4) {
          const nx = dx / l, ny = dy / l, u = 1 + 2 / l
          X0 += nx; Y0 += ny; X1 -= nx; Y1 -= ny
          uq = u > 31 ? 31744 : Math.round(u * 1024)
        }
        F[idx] = X0; F[idx + 1] = Y0; F[idx + 6] = X1; F[idx + 7] = Y1
        U[idx + 2] = uq & 0xffff; U[idx + 8] = -uq & 0xffff; U[idx + 3] = U[idx + 9] = w0; U[idx + 4] = U[idx + 10] = w1
        if (clip) {
          let cx = k0 * X0 + k2 * Y0 + k4, cy = k1 * X0 + k3 * Y0 + k5
          S[idx * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
          cx = k0 * X1 + k2 * Y1 + k4; cy = k1 * X1 + k3 * Y1 + k5
          S[idx * 2 + 22] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[idx * 2 + 23] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        } else U[idx + 5] = U[idx + 11] = 0
        n += 2
        if (i) link(n - 4, n - 2)
      }
    },
    // The path filled with halftone; f gives 0 … 1 at each corner. No clip shapes here.
    fillDots(step, f, angle = 0.5, base = 0, scale = 1) {
      seal()
      tint(fillInk)
      if (!batch) open()
      W[1] = DOTS | (Math.round(base * 255) << 9) | (Math.round(scale * 255) << 17)
      const co = Math.cos(angle) / step, si = Math.sin(angle) / step, held = clip
      clip = 0
      for (let i = 0; i < rn; i += 4) solid(runs[i], runs[i + 1], f, co, si)
      clip = held
    },
    drawImage(img, sx, sy, sw, sh, x, y, w, h) {
      if (img.blank && img.pen?.empty) return
      const shade = img.shade
      if (x === undefined) (x = sx), (y = sy), (w = sw), (h = sh), (sx = sy = 0), (sw = img.width), (sh = img.height)
      const q = stage.find(shade || img)
      if (!q) return
      const u = unit(q.t), was = T[6]
      if (q.born) T[6] *= Math.min(1, (performance.now() - q.born) / 200)
      tint(shade ? color(img.ink) : white)
      T[6] = was
      mode(shade ? SHADE : IMAGE, u)
      need(4, 6)
      const fu0 = (q.x + sx) / q.W, fv0 = (q.y + sy) / q.H, fu1 = fu0 + sw / q.W, fv1 = fv0 + sh / q.H
      const u0 = (Math.max(0, Math.min(65535, Math.round(fu0 * 65535))) - 32768) & 0xffff
      const v0 = (Math.max(0, Math.min(65535, Math.round(fv0 * 65535))) - 32768) << 16
      const u1 = (Math.max(0, Math.min(65535, Math.round(fu1 * 65535))) - 32768) & 0xffff
      const v1 = (Math.max(0, Math.min(65535, Math.round(fv1 * 65535))) - 32768) << 16
      const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5], w0 = W[0], w1 = W[1]
      const x0 = t0 * x + t2 * y + t4, y0 = t1 * x + t3 * y + t5, ax = t0 * w, ay = t1 * w, bx = t2 * h, by = t3 * h, i = n * 6
      F[i] = x0; F[i + 1] = y0; U[i + 2] = u0 | v0
      F[i + 6] = x0 + ax; F[i + 7] = y0 + ay; U[i + 8] = u1 | v0
      F[i + 12] = x0 + bx; F[i + 13] = y0 + by; U[i + 14] = u0 | v1
      F[i + 18] = x0 + ax + bx; F[i + 19] = y0 + ay + by; U[i + 20] = u1 | v1
      U[i + 3] = U[i + 9] = U[i + 15] = U[i + 21] = w0
      U[i + 4] = U[i + 10] = U[i + 16] = U[i + 22] = w1
      if (clip) {
        const k0 = K[0], k1 = K[1], k2 = K[2], k3 = K[3], k4 = K[4], k5 = K[5]
        for (let c = 0; c < 24; c += 6) {
          const cx = k0 * F[i + c] + k2 * F[i + c + 1] + k4, cy = k1 * F[i + c] + k3 * F[i + c + 1] + k5
          S[(i + c) * 2 + 10] = cx > 31 ? 31744 : cx < -31 ? -31744 : cx * 1024
          S[(i + c) * 2 + 11] = cy > 31 ? 31744 : cy < -31 ? -31744 : cy * 1024
        }
      } else U[i + 5] = U[i + 11] = U[i + 17] = U[i + 23] = 0
      n += 4
      quad()
    },
    measure: (text, size, font) => stage.typeset(font, text).width * size,
    // line: outline width; glow: a soft halo instead. All in ems.
    write(text, x, y, size, { font = 'Bangers', align = 'center', fill = fillName, line = 0, shade = false, middle = true, glow = '' } = {}) {
      const l = stage.typeset(font, text), k = size / EM, left = x - (align === 'center' ? l.width / 2 : align === 'right' ? l.width : 0) * size, base = y + (middle ? l.middle * size : 0)
      // Glyphs first: a new one may wipe the sheet.
      for (const ch of l.chars) if (ch !== ' ') stage.glyph(font, ch)
      const u = unit(stage.type)
      if (glow) writePass(font, l, size, k, left, base, u, glow, 0, 0, 0, true)
      if (line && shade) writePass(font, l, size, k, left, base, u, outline, line / 2, size * 0.06, size * 0.08, false)
      if (line) writePass(font, l, size, k, left, base, u, outline, line / 2, 0, 0, false)
      writePass(font, l, size, k, left, base, u, fill, 0, 0, 0, false)
    },
    // A tiny picture shown as rows of lamps.
    bulbs(img, x, y, w, h, on) {
      const u = unit(stage.find(img).t)
      tint(fillInk)
      mode(BULBS, u)
      if (on) W[1] |= 255 << 9
      need(4, 6)
      const uw = (img.width * 64) & 0xffff, vh = (img.height * 64) << 16
      put(x, y, 0)
      put(x + w, y, uw)
      put(x, y + h, vh)
      put(x + w, y + h, uw | vh)
      quad()
    },
    // Light adds up; a block takes it away.
    glow(x, y, rx, ry, tone, power, block) {
      const was = T[6]
      T[6] = power
      tint(color(tone))
      T[6] = was
      mode(block ? BLOCK : GLOW)
      need(4, 6)
      const nu = -1024 & 0xffff, pu = 1024, nv = -1024 << 16, pv = 1024 << 16
      put(x - rx, y - ry, nu | nv)
      put(x + rx, y - ry, pu | nv)
      put(x - rx, y + ry, nu | pv)
      put(x + rx, y + ry, pu | pv)
      quad()
    },
    beam(x, y, angle, spread, length, tone, power) {
      const was = T[6]
      T[6] = power
      tint(color(tone))
      T[6] = was
      mode(BEAM)
      need(3, 3)
      const end = ((Math.round(Math.cos(spread) * 65535) - 32768) & 0xffff) | (-32768 << 16), zero = (-32768 & 0xffff) | (-32768 << 16)
      index[m++] = put(x, y, zero) - vbase
      index[m++] = put(x + length * Math.cos(angle - spread), y + length * Math.sin(angle - spread), end) - vbase
      index[m++] = put(x + length * Math.cos(angle + spread), y + length * Math.sin(angle + spread), end) - vbase
    },
    forget: stage.forget,
    // Keeps what fn draws in the current units, without pictures.
    hold(o, fn) {
      if (!batch) open()
      const v = n, i = m, vb = vbase, k = (o.kept ??= {}), det = T[0] * T[3] - T[1] * T[2] || 1e-9
      fn()
      const size = (n - v) * 6, im = m - i
      if (!(k.F?.length >= size)) (k.F = new Float32Array(Math.ceil(size * 1.5))), (k.U = new Int32Array(k.F.buffer))
      if (!(k.I?.length >= im)) k.I = new Uint16Array(Math.ceil(im * 1.5))
      k.n = n - v
      k.m = im
      k.U.set(U.subarray(v * 6, n * 6))
      k.V = k.U.subarray(0, size)
      const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5]
      for (let j = 0; j < size; j += 6) {
        const x = F[v * 6 + j] - t4, y = F[v * 6 + j + 1] - t5
        k.F[j] = (t3 * x - t2 * y) / det
        k.F[j + 1] = (t0 * y - t1 * x) / det
      }
      const rel = v - vb
      for (let j = 0; j < im; j++) k.I[j] = index[i + j] - rel
      k.fill = stage.fill
      k.det = Math.abs(det)
      if (vbase !== vb) o.kept = null
    },
    // Shows it again wherever the units have moved. False: nothing kept, or drawn too small for here, or its letters have moved.
    show(o) {
      const k = o.kept
      if (!k || k.fill !== stage.fill || Math.abs(T[0] * T[3] - T[1] * T[2]) > k.det * 2) return false
      if (!batch) open()
      const A = T[0], B = T[1], C = T[2], D = T[3], x0 = T[4], y0 = T[5], q = k.F, size = k.n * 6
      need(k.n, k.m)
      const at = n * 6, off = n - vbase, kI = k.I, km = k.m
      U.set(k.V, at)
      for (let j = 0; j < size; j += 6) {
        const qx = q[j], qy = q[j + 1]
        F[at + j] = A * qx + C * qy + x0
        F[at + j + 1] = B * qx + D * qy + y0
      }
      for (let j = 0; j < km; j++) index[m + j] = kI[j] + off
      n += k.n
      m += km
      return true
    },
    // Something else draws here, between what came before and what follows.
    between(fn) {
      cut()
      batches.push({ fn })
    },
    // X and Y: rows that take page pixels to the target. at: page rectangle to target pixels, for cuts.
    flush(X, Y, at) {
      cut()
      if (sized < room) {
        sized = room
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
        gl.bufferData(gl.ARRAY_BUFFER, room * SIZE, gl.DYNAMIC_DRAW)
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, room * 6, gl.DYNAMIC_DRAW)
      }
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, F, 0, n * 6)
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, index.subarray(0, m))
      let set = false, synced = false, lastBase = 0
      const prog = stage.program
      for (const q of batches) {
        if (q.fn) {
          gl.disable(gl.SCISSOR_TEST)
          q.fn()
          set = false
          continue
        }
        if (q.to === q.from) continue
        if (!set) {
          gl.useProgram(prog.p)
          if (!synced) gl.uniform3fv(prog.u('uX'), X), gl.uniform3fv(prog.u('uY'), Y), (synced = true)
          gl.bindVertexArray(vao)
          gl.enable(gl.BLEND)
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          bound.fill(null)
          set = true
        }
        if (q.base !== lastBase) attribs((lastBase = q.base) * SIZE)
        if (q.scissor && at) {
          const [x, y, w, h] = at(q.scissor)
          gl.enable(gl.SCISSOR_TEST)
          gl.scissor(x, y, Math.max(0, w), Math.max(0, h))
        } else gl.disable(gl.SCISSOR_TEST)
        // Unused units too: one may still hold the sheet being drawn on.
        for (let i = 0; i < UNITS; i++) {
          const tex = q.tex[i] || stage.type
          if (bound[i] !== tex) {
            bound[i] = tex
            gl.activeTexture(gl.TEXTURE0 + i)
            gl.bindTexture(gl.TEXTURE_2D, tex)
          }
        }
        gl.drawElements(gl.TRIANGLES, q.to - q.from, gl.UNSIGNED_SHORT, q.from * 2)
      }
      if (lastBase) attribs(0)
      gl.disable(gl.SCISSOR_TEST)
      gl.bindVertexArray(null)
      pen.last = [n, batches.length]
      n = m = vbase = 0
      batches = []
      scissor = null
      depth = clip = clipMore = 0
      T[6] = 1
    },
  }
  return pen
}
const white = [1, 1, 1, 1], outline = '#21173a'
