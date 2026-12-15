import { W, clamp } from './physics.mjs'

// Render directly into the water shader's rock texture. Its first row is
// the top of the board, so the offscreen camera looks up the Y axis.
const vertex = `#version 300 es
layout(location=0) in vec2 xy;
layout(location=1) in vec3 tile;
layout(location=2) in vec3 material;
out vec3 uv;
out vec3 surface;
void main(){
  uv=tile;
  surface=material;
  gl_Position=vec4(xy*(2./${W}.)-1.,0.,1.);
}`
// Each shard has a fixed outline and two chipped rims. Fetch those once per
// vertex on the GPU and stream only the rigid transform as the piece tumbles.
const shardVertex = `#version 300 es
layout(location=0) in vec4 pose;
layout(location=1) in vec4 rotation;
layout(location=2) in vec4 material;
layout(location=3) in vec4 shape;
uniform highp sampler2D rims;
uniform int edges;
out vec3 uv;
out vec3 surface;
void main() {
  bool cap = gl_VertexID >= 6 * edges;
  int i = cap ? gl_VertexID - 6 * edges : gl_VertexID;
  int j = i / (cap ? 3 : 6);
  int n = int(shape.y);
  gl_Position = vec4(2.,2.,0.,1.);
  if(j >= n) return;
  int row = int(shape.x);
  vec4 a = texelFetch(rims,ivec2(j,row),0);
  vec4 b = texelFetch(rims,ivec2(j+1==n?0:j+1,row),0);
  mat2 turn = mat2(rotation.xy,-rotation.y,rotation.x);
  float cs = rotation.z, sn = rotation.w, thickness = min(42.,shape.z*1.29), depth = sn * thickness;
  vec2 p;
  float h;
  float layer = 0.;
  if (cap) {
    bool back = cs < 0.;
    vec4 corner = i%3 == 1 ? a : b;
    p = i%3 == 0 ? vec2(0.) : back ? corner.zw : corner.xy;
    h = back ? depth : 0.;
    if(!back) layer = material.z;
    surface = vec3(5.+(i%3==0 ? shape.z : 0.),material.w,back ? .81 : .64+.36*cs);
  } else {
    vec2 d = b.xy-a.xy, taper = a.zw-a.xy;
    float crossZ = d.x*taper.y-d.y*taper.x;
    if(d.x*depth+cs*crossZ >= 0.) return;
    float ny = -cs*d.x+sn*crossZ/thickness;
    vec2 normal = turn*vec2(-ny,d.y);
    float light = dot(normal,vec2(.9,-.34))/max(1.,length(d));
    float shade = .21+clamp(.49+light*.39+sin(float(j)*7.71)*.18,0.,1.);
    int k = i%6;
    vec4 corner = k==0||k>=4 ? a : b;
    bool back = k>=2 && k<=4;
    p = back ? corner.zw : corner.xy;
    h = back ? depth : 0.;
    surface = vec3(4.,material.w,shade);
  }
  vec2 pos = pose.xy + pose.z * (turn * vec2(p.x,p.y*cs+h-depth*.5));
  gl_Position = vec4(pos * (2./${W}.)-1.,0.,1.);
  mat2 axis = mat2(material.xy,-material.y,material.x);
  uv = vec3(.5+(axis*p+vec2(pose.w,shape.w))/104.,layer);
}`

const fragment = `#version 300 es
precision highp float;
uniform highp sampler2DArray tiles;
uniform float grain;
in vec3 uv;
in vec3 surface;
out vec4 color;
void main(){
  vec4 ink=texture(tiles,uv);
  float mode=surface.x, alpha=surface.y, light=surface.z;
  if(mode<.5){
    ink.rgb=mix(ink.rgb,vec3(1.,.92,.71),.16*light);
    if(light>.5 && ink.a>.05 && ink.a<.95) ink.rgb=vec3(1.,.96,.84);
  }else if(mode<1.5){
    ink.rgb=vec3(.016,.067,.114);
  }else if(mode<2.5){
    color=vec4(ink.rgb*ink.a*alpha,0.);
    return;
  }else if(mode<3.5){
    float width=1.2+8.*pow(light,4.);
    float distance=(1.-ink.r)*9.;
    float rim=smoothstep(.5*width-.3,.5*width+.4,distance);
    rim*=1.-smoothstep(.5*width+.65,.5*width+1.7,distance);
    ink=vec4(mix(vec3(.015,.02,.027),vec3(.93,.87,.77),rim),1.-smoothstep(.5*width+1.,.5*width+3.,distance));
  }else{
    vec3 rock=texture(tiles,vec3(uv.xy,grain)).rgb;
    ink=vec4(mix(rock,ink.rgb,ink.a)*light,1.);
    if(mode>4.5) {
      float edge=1.-smoothstep(0.,2.,mode-5.);
      ink.rgb=mix(ink.rgb,vec3(.56,.54,.48),edge*.66);
    }
  }
  color=vec4(ink.rgb,1.)*(ink.a*alpha);
}`

function shards(gl, compile, tile) {
  const program = compile(gl, shardVertex, fragment)
  if (!program) return null
  gl.useProgram(program)
  gl.uniform1i(gl.getUniformLocation(program, 'tiles'), 11)
  gl.uniform1i(gl.getUniformLocation(program, 'rims'), 12)
  const edges = gl.getUniformLocation(program, 'edges')
  const vao = gl.createVertexArray(),
    buffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16)
    gl.vertexAttribDivisor(i, 1)
  }
  gl.bindVertexArray(null)
  gl.activeTexture(gl.TEXTURE12)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  let width = 0,
    rows = 0,
    used = 0,
    ids,
    poses,
    rims,
    count,
    max
  return {
    prepare(chunks) {
      count = chunks.length
      max = 0
      for (const p of chunks) max = Math.max(max, p.points.length)
      if (count > rows || max > width) {
        rows = Math.max(512, rows, count * 2)
        width = Math.max(48, width, max)
        gl.activeTexture(gl.TEXTURE12)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, rows, 0, gl.RGBA, gl.FLOAT, null)
        poses = new Float32Array(rows * 16)
        rims = new Float32Array(rows * width * 4)
        used = rows
      }
      if (used + count > rows) {
        used = 0
        ids = new WeakMap()
      }
      const start = used
      let k = 0
      for (const p of chunks) {
        let id = ids.get(p)
        if (id === undefined) {
          id = used++
          ids.set(p, id)
          let i = (id - start) * width * 4
          for (const point of p.points) {
            rims.set(point, i)
            i += 4
          }
        }
        poses[k++] = p.x
        poses[k++] = p.y
        poses[k++] = 1 + Math.min(0.22, p.z * 0.00145)
        poses[k++] = p.ox
        poses[k++] = Math.cos(p.angle + p.axis)
        poses[k++] = Math.sin(p.angle + p.axis)
        poses[k++] = Math.cos(p.pitch)
        poses[k++] = Math.sin(p.pitch)
        poses[k++] = Math.cos(p.axis)
        poses[k++] = -Math.sin(p.axis)
        poses[k++] = tile(p.sprite)
        poses[k++] = clamp((W + 18 - p.y) / 82)
        poses[k++] = id
        poses[k++] = p.points.length
        poses[k++] = p.radius
        poses[k++] = p.oy
      }
      if (used !== start) {
        gl.activeTexture(gl.TEXTURE12)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, start, width, used - start, gl.RGBA, gl.FLOAT, rims)
      }
    },
    draw() {
      gl.useProgram(program)
      gl.uniform1i(edges, max)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, poses.subarray(0, count * 16), gl.STREAM_DRAW)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, max * 9, count)
    },
  }
}

export function masonry(gl, compile, target) {
  const program = compile(gl, vertex, fragment)
  if (!program) return null
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const vao = gl.createVertexArray(),
    buffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (const [i, size, start] of [
    [0, 2, 0],
    [1, 3, 2],
    [2, 3, 5],
  ]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, start * 4)
  }
  gl.bindVertexArray(null)
  gl.useProgram(program)
  gl.uniform1i(gl.getUniformLocation(program, 'tiles'), 11)
  gl.uniform1f(gl.getUniformLocation(program, 'grain'), 0)
  gl.activeTexture(gl.TEXTURE11)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  // 20 faces, 80 charged faces and glows, 49 fractures, interior and shadow.
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 144, 144, 231)
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 144
  const ctx = sheet.getContext('2d', { willReadFrequently: true })
  const ids = new Map()
  function tile(source) {
    if (ids.has(source)) return ids.get(source)
    const id = ids.size
    ids.set(source, id)
    let image = source
    if (source instanceof Path2D) {
      // Encode distance from each fissure once. Pressure widens it at draw time.
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, 144, 144)
      ctx.save()
      ctx.translate(72, 72)
      ctx.scale(144 / 104, 144 / 104)
      ctx.lineJoin = 'bevel'
      for (let i = 17; i > 0; i -= 2) {
        const value = (255 * (18 - i + 1)) / 18
        ctx.strokeStyle = `rgb(${value},${value},${value})`
        ctx.lineWidth = i
        ctx.stroke(source)
      }
      ctx.restore()
      image = sheet
    } else if (source.width !== 144) {
      ctx.clearRect(0, 0, 144, 144)
      ctx.drawImage(source, 0, 0, 144, 144)
      image = sheet
    }
    gl.activeTexture(gl.TEXTURE11)
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, id, 144, 144, 1, gl.RGBA, gl.UNSIGNED_BYTE, image)
    return id
  }

  let data = new Float32Array(32768),
    offset = 0,
    size = 0,
    revision = -1
  function point(x, y, u, v, index, mode, alpha, light) {
    if (offset === data.length) {
      const larger = new Float32Array(data.length * 2)
      larger.set(data)
      data = larger
    }
    data[offset++] = x
    data[offset++] = y
    data[offset++] = u
    data[offset++] = v
    data[offset++] = index
    data[offset++] = mode
    data[offset++] = alpha
    data[offset++] = light
  }
  function quad(x, y, angle, radius, index, mode, alpha, light = 0) {
    const c = radius * Math.cos(angle),
      s = radius * Math.sin(angle)
    point(x - c + s, y - s - c, 0, 0, index, mode, alpha, light)
    point(x + c + s, y + s - c, 1, 0, index, mode, alpha, light)
    point(x + c - s, y + s + c, 1, 1, index, mode, alpha, light)
    point(x + c - s, y + s + c, 1, 1, index, mode, alpha, light)
    point(x - c - s, y - s + c, 0, 1, index, mode, alpha, light)
    point(x - c + s, y - s - c, 0, 0, index, mode, alpha, light)
  }
  function stone({ x, y, angle, scale }, face, glow, focus, crack, stress) {
    const id = tile(face.sprite),
      r = 52 * scale
    quad(x + 1, y + 4, angle, r, id, 1, 0.33)
    quad(x, y, angle, r, id, 0, 1, focus ? 1 : 0)
    if (face.light) quad(x, y, angle, r, tile(face.light), 2, glow)
    if (stress) quad(x, y, angle, r, tile(crack), 3, Math.sqrt(stress), stress)
  }

  const fragments = shards(gl, compile, tile)
  if (!fragments) return null
  let debris = false
  return {
    reset(interior) {
      ids.clear()
      tile(interior)
      revision = -1
    },
    begin() {
      offset = 0
      debris = false
    },
    preload: tile,
    stone,
    debris(chunks, shade) {
      for (const p of chunks) {
        const d = Math.max(0, p.z)
        quad(
          p.x + d * 0.11,
          p.y + 11 + d * 0.28,
          0,
          2.1 * p.radius + d * 0.19,
          tile(shade),
          0,
          0.94 * clamp(1 - d / 208),
        )
      }
      fragments.prepare(chunks)
      debris = true
    },
    render(view) {
      if (view.revision === revision) return
      revision = view.revision
      if (size !== view.canvas.width) {
        size = view.canvas.width
        gl.activeTexture(gl.TEXTURE4)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
      gl.viewport(0, 0, size, size)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.useProgram(program)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, offset), gl.STREAM_DRAW)
      gl.drawArrays(gl.TRIANGLES, 0, offset / 8)
      if (debris) fragments.draw()
      gl.bindVertexArray(null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
    },
  }
}
