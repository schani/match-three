import { W } from './physics.mjs'
import { poolDepth, viewSlope } from './basin.mjs'
import { maxDrops, points } from './droplets.mjs'

const vertex = `#version 300 es
layout(location=0) in vec4 surface;
layout(location=1) in vec2 profile;
uniform vec2 viewport;
out vec2 slope;
out float radius;
out float radial;
void main(){
  gl_Position=vec4(surface.x*2./${W}.-1.,1.-2.*(surface.y+viewport.x)/viewport.y,0.,1.);
  slope=surface.zw;
  radial=profile.x;
  radius=profile.y;
}`

const fragment = `#version 300 es
precision highp float;
in vec2 slope;
in float radius, radial;
uniform sampler2D scene, vista;
uniform vec2 viewport;
out vec4 color;
void main(){
  vec2 uv=gl_FragCoord.xy/vec2(textureSize(scene,0));
  vec2 span=vec2(${W}.,viewport.y);
  float edge=1.-smoothstep(.98-fwidth(radial)*.72,1.+fwidth(radial)*.54,radial);
  vec3 n=normalize(vec3(slope,sqrt(max(.045,.72-.69*radial*radial))));
  vec3 ray=refract(vec3(0.,0.,-1.),n,1./1.333);
  vec2 bend=ray.xy/max(.5,-ray.z);
  vec2 hit=uv+bend*vec2(1.,-1.)*(54.+1.8*min(14.,radius))/span;
  vec4 through=textureLod(scene,hit,0.);
  vec3 wall=textureLod(vista,vec2(hit.x,1.-hit.y),0.).rgb;
  vec3 rock=through.rgb+wall*(1.-through.a);
  // Downward-facing slopes bend the sightline up into the gorge.
  vec2 skyUV=vec2(.5+.79*bend.x+.28*(uv.x-.5),1.-2.15*max(0.,-bend.y));
  float skyHeight=(viewport.x-96.)/viewport.y;
  vec3 sky=textureLod(vista,skyUV*vec2(1.,skyHeight),1.6).rgb;
  vec3 mirror=reflect(vec3(0.,0.,-1.),n);
  vec3 reflected=textureLod(vista,vec2(.5+.48*mirror.x,.92+.84*mirror.y)*vec2(1.,skyHeight),1.4).rgb;
  float fresnel=.02+.98*pow(1.-n.z,5.);
  float open=smoothstep(.045,.255,-bend.y-.13*abs(bend.x));
  vec3 daylight=vec3(.72,.87,1.);
  vec3 light=mix(rock*rock*(.92-.66*smoothstep(.42,1.,radial)),sky*sky*1.74+daylight*.24,open);
  float window=smoothstep(.63,1.,-mirror.y)*(1.-smoothstep(.12,.7,abs(mirror.x+.13)));
  light=mix(light,reflected*reflected*(.7+window*22.)+daylight*window*7.,fresnel);
  light+=daylight*pow(max(0.,dot(mirror,normalize(vec3(-.23,-.94,.25)))),52.)*.42;
  float alpha=edge*mix(.56,.88,smoothstep(.45,4.,radius));
  color=vec4(sqrt(light)*alpha,alpha);
}`

export function glassPass(gl, compile) {
  const program = compile(gl, vertex, fragment)
  if (!program) return null
  const viewport = gl.getUniformLocation(program, 'viewport')
  gl.useProgram(program)
  gl.uniform1i(gl.getUniformLocation(program, 'vista'), 0)
  gl.uniform1i(gl.getUniformLocation(program, 'scene'), 13)
  gl.activeTexture(gl.TEXTURE13)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const vao = gl.createVertexArray(), buffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16)
  const data = new Float32Array(maxDrops * (points + 1) * 6)
  const indices = new Uint16Array(maxDrops * points * 3)
  for (let i = 0; i < maxDrops * points; i++) {
    const center = Math.floor(i / points) * (points + 1)
    indices.set([center, center + 1 + i % points, center + 1 + (i + 1) % points], i * 3)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  let width, height
  return (drops, top, h) => {
    if (!drops.length) return
    let k = 0, min = h, max = 0
    for (const p of drops) {
      const y = p.y + poolDepth * viewSlope, rim = p.rim
      data[k++] = p.x
      data[k++] = y
      data[k++] = 0
      data[k++] = 0
      data[k++] = 0
      data[k++] = p.r
      for (let i = 0; i < rim.length; i += 2) {
        const a = (i + rim.length - 2) % rim.length, b = (i + 2) % rim.length
        const x = rim[i], dy = rim[i + 1]
        // The normal follows the local tangent, with shallower slopes at the tail.
        const nx = rim[b + 1] - rim[a + 1], ny = rim[a] - rim[b]
        const scale = 1 / Math.max(0.01, Math.sqrt(nx * nx + ny * ny))
        const slope = 0.84 + 0.45 * p.wetting
        const reach = 1 + 0.65 / Math.max(1, p.r)
        data[k++] = p.x + x * reach
        data[k++] = y + dy * reach
        data[k++] = (0.74 * nx * scale + 0.26 * x / p.rx) * slope * reach
        data[k++] = (0.74 * ny * scale + 0.26 * dy / p.ry) * slope * reach / (dy < 0 ? 1 + p.tail : 1)
        data[k++] = reach
        data[k++] = p.r
        min = Math.min(min, y + dy)
        max = Math.max(max, y + dy)
      }
    }
    // Copy only the band sampled by the lenses, including spray and moving waves.
    gl.activeTexture(gl.TEXTURE13)
    if (width !== gl.drawingBufferWidth || height !== gl.drawingBufferHeight) {
      width = gl.drawingBufferWidth
      height = gl.drawingBufferHeight
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    }
    const bottom = Math.max(0, Math.floor(((h - top - max - 88) * height) / h))
    const end = Math.min(height, Math.ceil(((h - top - min + 88) * height) / h))
    if (bottom >= end) return
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, bottom, 0, bottom, width, end - bottom)
    gl.useProgram(program)
    gl.uniform2f(viewport, top, h)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, k), gl.STREAM_DRAW)
    gl.drawElements(gl.TRIANGLES, drops.length * points * 3, gl.UNSIGNED_SHORT, 0)
    gl.bindVertexArray(null)
  }
}
