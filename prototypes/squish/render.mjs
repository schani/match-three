// Each color accumulates its own smooth field, so equals fuse while others keep a seam.
import { M } from '../../game/tenants/soft.mjs'
import { prelude, skins, faces } from './skins.mjs'

const SUB = 3, R = M * SUB, V = 1 + R * 2, STRIDE = 10
const MAXB = 90, MAXD = 700
const seam = 0.026, reach = 0.301

const fieldVS = `#version 300 es
layout(location=0) in vec4 a; // xy, radius, kind
layout(location=1) in vec4 b; // rest xy, seed, melt
layout(location=2) in vec2 c; // stress, angle
uniform vec4 uMap;
out vec2 q; out vec4 m; out vec2 e; flat out vec4 k; flat out float k4; flat out float bend;
// Match the skirt's slope to the dome so the surface stays smooth across the contour.
// Interpolating a disk rather than a radius keeps the normals free of facets.
void main(){ q=a.z*vec2(cos(c.y),sin(c.y)); bend=2.-4.26*mix(${seam},${reach},b.w); m=b; e=vec2(c.x,1);
  k=vec4(equal(vec4(a.w),vec4(0,1,2,3))); k4=float(a.w==4.);
  gl_Position=vec4(a.xy*uMap.xy+uMap.zw,0,1); }`
const fieldFS = `#version 300 es
precision highp float;
in vec2 q; in vec4 m; in vec2 e; flat in vec4 k; flat in float k4; flat in float bend;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  float r=length(q), s=max(0.,2.-r), f=r<1.?1.-.5*r*r:.5*s*s*(1.+bend*(r-1.));
  // Summed as a power so two touching skins meet in a saddle, not a ridge.
  f=pow(f*e.y,2.5);
  o0=k*f; o1=vec4(k4,m.w,e.x,1.)*f; o2=vec4(m.xy,min(r*r,1.),m.z)*f; }`
const dropVS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b;
uniform vec4 uMap; out vec4 m; out vec2 e; flat out vec4 k; flat out float k4; out vec2 q; flat out float bend;
void main(){ bend=0.; vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  // Stretch along the flight path.
  float v=length(b.xy); vec2 d=v>.01?b.xy/v:vec2(1,0); float l=1.+min(v*.045,.7);
  vec2 w=d*c.x*l+vec2(-d.y,d.x)*c.y/sqrt(l);
  q=c*2.; m=vec4(c*.4,b.z,1.); e=vec2(0,1.25);
  k=vec4(equal(vec4(a.w),vec4(0,1,2,3))); k4=float(a.w==4.);
  gl_Position=vec4((a.xy+w*a.z*2.)*uMap.xy+uMap.zw,0,1); }`
const quadVS = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1); }`
const mapFS = `#version 300 es
precision highp float; uniform sampler2D F0,F1; uniform vec3 uPal[5]; uniform vec2 uStep; out vec4 o;
void main(){ vec4 s=vec4(0);
  for(int i=0;i<4;i++){ vec2 u=(gl_FragCoord.xy+vec2(i&1,i>>1)*.5-.25)*uStep;
    vec4 a=texture(F0,u); float b=texture(F1,u).x;
    vec3 c=uPal[4]; float f=b;
    for(int k=0;k<4;k++) if(a[k]>f){ f=a[k]; c=uPal[k]; }
    s+=vec4(c,1)*smoothstep(.4,.6,pow(f,.4)); }
  o=s/4.; }`
const blurFS = `#version 300 es
precision highp float; uniform sampler2D T; uniform vec2 uStep; uniform vec2 uDir; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy*uStep; vec4 s=vec4(0); float w=0.;
  for(int i=-7;i<=7;i++){ float g=exp(-float(i*i)/18.); s+=g*texture(T,u+uDir*float(i)); w+=g; }
  o=s/w; }`
const faceVS = `#version 300 es
layout(location=0) in vec4 a; // xy, kind, size
layout(location=1) in vec4 b; // frame
layout(location=2) in vec4 c; // look xy, blink, fright
layout(location=3) in vec2 d; // bliss, seed
uniform vec4 uMap; out vec2 q; flat out vec4 mood; flat out vec2 more; flat out int kind;
void main(){ q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*.62; mood=c; more=d; kind=int(a.z+.5);
  gl_Position=vec4((a.xy+vec2(dot(b.xy,q),dot(b.zw,q)))*uMap.xy+uMap.zw,0,1); }`

export function createRenderer(canvas, alpha = false) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha, powerPreference: 'high-performance' })
  if (!gl) throw Error('This prototype needs WebGL 2.')
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    throw Error('This prototype needs float render targets.')
  function program(vs, fs) {
    const p = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => i + 1 + ' ' + l).join('\n'))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    const at = {}
    return { p, u: (n) => (at[n] ??= gl.getUniformLocation(p, n)) }
  }
  const field = program(fieldVS, fieldFS), drop = program(dropVS, fieldFS)
  const map = program(quadVS, mapFS), blur = program(quadVS, blurFS)
  const looks = {}
  let face

  const verts = new Float32Array(MAXB * V * STRIDE)
  const index = new Uint16Array(MAXB * R * 9)
  for (let b = 0, n = 0; b < MAXB; b++)
    for (let i = 0; i < R; i++) {
      const o = b * V, p = o + 1 + i, q = o + 1 + ((i + 1) % R)
      index.set([o, p, q, p, p + R, q, q, p + R, q + R], n)
      n += 9
    }
  const attributes = (vao, buffer, sizes, step, divisor) => {
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    let at = 0
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, step * 4, at * 4)
      gl.vertexAttribDivisor(i, divisor)
      at += size
    })
  }
  const vbo = gl.createBuffer(), vao = gl.createVertexArray()
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW)
  attributes(vao, vbo, [4, 4, 2], STRIDE, 0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW)
  const dropData = new Float32Array(MAXD * 8), dropBuf = gl.createBuffer(), dropVAO = gl.createVertexArray()
  gl.bindBuffer(gl.ARRAY_BUFFER, dropBuf)
  gl.bufferData(gl.ARRAY_BUFFER, dropData.byteLength, gl.DYNAMIC_DRAW)
  attributes(dropVAO, dropBuf, [4, 4], 8, 1)
  const faceData = new Float32Array(MAXB * 14), faceBuf = gl.createBuffer(), faceVAO = gl.createVertexArray()
  gl.bindBuffer(gl.ARRAY_BUFFER, faceBuf)
  gl.bufferData(gl.ARRAY_BUFFER, faceData.byteLength, gl.DYNAMIC_DRAW)
  attributes(faceVAO, faceBuf, [4, 4, 4, 2], 14, 1)
  const empty = gl.createVertexArray()

  let W = 0, H = 0, fields = [], fbo, small = [], sw, sh
  const target = (w, h, n) => {
    const f = gl.createFramebuffer(), list = []
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    for (let i = 0; i < n; i++) {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)
      list.push(t)
    }
    gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    return { f, list }
  }
  function resize(w, h) {
    if (w === W && h === H) return
    for (const t of [fbo, ...small]) if (t) (gl.deleteFramebuffer(t.f), t.list.forEach((x) => gl.deleteTexture(x)))
    canvas.width = W = w
    canvas.height = H = h
    fbo = target(W, H, 3)
    fields = fbo.list
    sw = Math.ceil(W / 4)
    sh = Math.ceil(H / 4)
    small = [target(sw, sh, 1), target(sw, sh, 1)]
  }
  function load(b, o) {
    const { x, q } = b
    const w = seam + (reach - seam) * b.melt
    const put = (px, py, r, u, v, angle) => {
      verts[o++] = px
      verts[o++] = py
      verts[o++] = r
      verts[o++] = b.kind
      verts[o++] = u
      verts[o++] = v
      verts[o++] = b.seed
      verts[o++] = b.melt
      verts[o++] = Math.min(1, b.stress)
      verts[o++] = angle
    }
    put(b.cx, b.cy, 0, 0, 0, 0)
    const start = o
    for (let i = 0; i < M; i++) {
      const p0 = ((i + M - 1) % M) * 2, p1 = i * 2, p2 = ((i + 1) % M) * 2, p3 = ((i + 2) % M) * 2
      for (let k = 0; k < SUB; k++) {
        const t = k / SUB, t2 = t * t, t3 = t2 * t
        const a = (-t3 + 2 * t2 - t) / 2, c = (3 * t3 - 5 * t2 + 2) / 2, d = (-3 * t3 + 4 * t2 + t) / 2, e = (t3 - t2) / 2
        put(
          a * x[p0] + c * x[p1] + d * x[p2] + e * x[p3],
          a * x[p0 + 1] + c * x[p1 + 1] + d * x[p2 + 1] + e * x[p3 + 1],
          1,
          q[p1] * (1 - t) + q[p2] * t,
          q[p1 + 1] * (1 - t) + q[p2 + 1] * t,
          ((i + t) / M) * Math.PI * 2,
        )
      }
    }
    for (let i = 0; i < R; i++) {
      const s = start + i * STRIDE
      const dx = verts[s] - b.cx, dy = verts[s + 1] - b.cy, l = 1 + w / (Math.hypot(dx, dy) + 1e-4)
      put(b.cx + dx * l, b.cy + dy * l, 2, verts[s + 4], verts[s + 5], verts[s + 9])
    }
    return o
  }
  const texture = (prog, name, unit, t) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.uniform1i(prog.u(name), unit)
  }
  const blasts = new Float32Array(32)

  function draw({ bodies, drops, blasts: list, skin, time, cell, org, moods }) {
    const look = (looks[skin.id] ??= program(quadVS, prelude + skin.glsl + skin.main))
    const pal = skin.palette.flat()
    const uMap = [(2 * cell) / W, (-2 * cell) / H, (2 * org[0]) / W - 1, 1 - (2 * org[1]) / H]
    gl.viewport(0, 0, W, H)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.f)
    for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0])
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    const n = Math.min(MAXB, bodies.length)
    let o = 0
    for (let i = 0; i < n; i++) o = load(bodies[i], o)
    gl.useProgram(field.p)
    gl.uniform4fv(field.u('uMap'), uMap)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts, 0, o)
    gl.drawElements(gl.TRIANGLES, n * R * 9, gl.UNSIGNED_SHORT, 0)
    const m = Math.min(MAXD, drops.length)
    if (m) {
      for (let i = 0; i < m; i++) {
        const d = drops[i], left = 1 - d.age / d.life
        dropData.set([d.x, d.y, d.r * Math.min(1, left * 3), d.kind, d.vx, d.vy, d.seed, 0], i * 8)
      }
      gl.useProgram(drop.p)
      gl.uniform4fv(drop.u('uMap'), uMap)
      gl.bindVertexArray(dropVAO)
      gl.bindBuffer(gl.ARRAY_BUFFER, dropBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dropData, 0, m * 8)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m)
    }
    gl.disable(gl.BLEND)
    gl.bindVertexArray(empty)
    gl.viewport(0, 0, sw, sh)
    gl.bindFramebuffer(gl.FRAMEBUFFER, small[0].f)
    gl.useProgram(map.p)
    texture(map, 'F0', 0, fields[0])
    texture(map, 'F1', 1, fields[1])
    gl.uniform3fv(map.u('uPal'), pal)
    gl.uniform2f(map.u('uStep'), 1 / sw, 1 / sh)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.useProgram(blur.p)
    gl.uniform2f(blur.u('uStep'), 1 / sw, 1 / sh)
    const spread = (skin.blur * cell) / 4 / 7
    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, small[1 - i].f)
      texture(blur, 'T', 0, small[i].list[0])
      gl.uniform2f(blur.u('uDir'), i ? 0 : spread / sw, i ? spread / sh : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, W, H)
    gl.useProgram(look.p)
    fields.forEach((t, i) => texture(look, 'F' + i, i, t))
    texture(look, 'G', 3, small[0].list[0])
    blasts.fill(0)
    list.forEach((b, i) => blasts.set([b.x, b.y, b.age, b.power], i * 4))
    gl.uniform4fv(look.u('uBlast'), blasts)
    gl.uniform3fv(look.u('uPal'), pal)
    gl.uniform2f(look.u('uRes'), W, H)
    gl.uniform2f(look.u('uOrg'), org[0], org[1])
    gl.uniform1f(look.u('uCell'), cell)
    gl.uniform1f(look.u('uTime'), time)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (!skin.faces) return
    face ??= program(faceVS, faces)
    for (let i = 0; i < n; i++) {
      const b = bodies[i], f = moods(b)
      faceData.set([b.cx, b.cy, b.kind, b.size, ...b.frame, f.x, f.y, f.blink, f.fright, f.bliss, b.seed], i * 14)
    }
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.useProgram(face.p)
    gl.uniform4fv(face.u('uMap'), uMap)
    gl.bindVertexArray(faceVAO)
    gl.bindBuffer(gl.ARRAY_BUFFER, faceBuf)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, faceData, 0, n * 14)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
    gl.disable(gl.BLEND)
  }
  return { resize, draw }
}
