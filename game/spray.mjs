import { W, clamp } from './physics.mjs'
import { poolDepth, viewSlope } from './basin.mjs'
import { COLUMN, ROW } from './engine.mjs'

// Premultiplied colors allow additive light (alpha zero) and occluding
// particles in one ordered pass over the refracted scene.
const vertex = `#version 300 es
layout(location=0) in vec4 segment;
layout(location=1) in vec4 brush;
uniform vec2 viewport;
out vec2 local;
flat out vec4 shape;
flat out vec3 tint;
const vec3 palette[8] = vec3[8](
  vec3(1.,.966,.831), vec3(1.,.64,.153), vec3(1.,.64,.153),
  vec3(1.,.259,.047), vec3(.267,.98,1.), vec3(.915,.973,1.),
  vec3(.716,.91,.93), vec3(.686,.878,.937)
);
void main(){
  float len=length(segment.zw);
  vec2 axis=len>0. ? segment.zw/len : vec2(1.,0.);
  float r=brush.x;
  vec2 corner=vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.-1.;
  float extent=brush.y==2. ? 1.4*r : r;
  if (brush.y==7.) extent=viewport.y;
  // Adjacent segments already cover the halo on either side of a bend.
  float cap=brush.y==5. ? min(extent,2.) : extent;
  local=corner*(vec2(.5*len+cap,extent)+1.);
  vec2 p=segment.xy+.5*segment.zw+mat2(axis,-axis.y,axis.x)*local;
  gl_Position=vec4(2.*p.x/${W}.-1.,1.-2.*(p.y+viewport.x)/viewport.y,0.,1.);
  shape=vec4(r,brush.y,brush.w,len*.5);
  tint=palette[int(brush.z)];
}`
const fragment = `#version 300 es
precision highp float;
in vec2 local;
flat in vec4 shape;
flat in vec3 tint;
out vec4 color;
float cover(float d){return clamp(.5-d,0.,1.);}
void main() {
  float r=shape.x, opacity=shape.z;
  int mode=int(shape.y);
  vec2 p=local;
  float d=length(vec2(max(0.,abs(p.x)-shape.w),p.y));
  if(mode==0) {
    color=vec4(tint,1.)*(opacity*cover(d-r));
  } else if(mode==1) {
    float rim=cover(abs(d-r)-.42);
    float glint=cover(length(p+r*vec2(.32,.35))-.34*r);
    vec4 shell=mix(vec4(.005,.033,.05,.4)*cover(d-r),vec4(.39,.564,.61,.61),rim);
    color=mix(shell,vec4(.87,.92,.92,.92),glint);
  } else if(mode==2) {
    float edge=abs(p.x)*(p.x<0.? .714:1.)+abs(p.y)*(p.y>0.?1.43:1.);
    float light=cover(.74*(p.y-p.x)-.34*r);
    color=vec4(mix(vec3(.098,.11,.118),vec3(.616,.635,.643),light),1.)*cover(edge-r);
  } else if(mode==3 || mode==4) {
    float falloff=max(0.,1.-d/r);
    float a=opacity*falloff*(.128+.625*falloff);
    color=vec4(tint*a,mode==3?0.:a);
  } else if(mode==5) {
    float halo=.094*cover(d-r)+.26*cover(d-.38*r);
    float core=cover(d-.14*r);
    // Attenuate overlapping end caps at the bends.
    float join=1./(1.+max(0.,abs(p.x)-shape.w));
    color=vec4((tint*(halo+core)+vec3(1.,1.,.94)*cover(d-.067*r))*opacity*join,0.);
  } else if(mode==6) {
    color=vec4(tint*cover(d-r)*opacity,0.);
  } else color=vec4(tint*opacity,0.);
}`

export function sprayPass(gl, compile) {
  const program = compile(gl, vertex, fragment)
  if (!program) return null
  const viewport = gl.getUniformLocation(program, 'viewport')
  const vao = gl.createVertexArray(),
    buffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16)
    gl.vertexAttribDivisor(i, 1)
  }
  gl.bindVertexArray(null)
  let data = new Float32Array(8 * 2048),
    k = 0
  function mark(x, y, dx, dy, r, mode, color, alpha) {
    if (r <= 0 || alpha <= 0) return
    if (k === data.length) {
      const next = new Float32Array(k * 2)
      next.set(data)
      data = next
    }
    data[k++] = x
    data[k++] = y
    data[k++] = dx
    data[k++] = dy
    data[k++] = r
    data[k++] = mode
    data[k++] = color
    data[k++] = alpha
  }
  return function drawSpray(
    top,
    h,
    t,
    beads,
    foam,
    pool,
    stones,
    { time, fog, rifts, flares, whiteout, motes },
  ) {
    k = 0
    for (let i = 0; i < beads.length; i += 4)
      mark(beads[i], beads[i + 1], beads[i + 2] - beads[i], beads[i + 3] - beads[i + 1], 0.6, 0, 5, 0.604)
    for (let i = 0; i < 46; i++) {
      const y = (i * 31.8 + t * (124 + (i % 5) * 28)) % top
      mark((i * 103.2 - y * 0.21 + W) % W, y - top, -3, 14, 0.55, 0, 5, 0.188)
    }
    for (const p of foam) {
      const y = p.y + Math.min(poolDepth, p.z) * viewSlope
      mark(p.x, y, -0.008 * p.vx, -0.008 * p.vy, 0.7, 0, 5, 0.557)
      if (p.r >= 1) mark(p.x, y, 0, 0, p.r, 0, 5, 0.75)
    }
    const glow = 0.28 + 0.055 * Math.sin(time * 0.008)
    for (const s of stones) {
      if (!s?.power) continue
      const dx = s.power === COLUMN ? 0 : 45,
        dy = s.power === ROW ? 0 : 45
      mark(s.x + dx, s.y + dy, 0, 0, 48, 3, s.power, glow)
      mark(s.x - dx, s.y - dy, 0, 0, 48, 3, s.power, glow)
    }
    for (const p of fog) {
      const a = p.age / p.life
      mark(p.x, p.y, 0, 0, p.size * (0.28 + a), 4, 7, (p.y > pool.height(p.x) ? 0.19 : 0.37) * (1 - a))
    }
    for (const r of rifts) {
      const heat = 1 - clamp(r.age / 0.26)
      for (const { segments } of r.paths) {
        for (let i = 0; i < segments.length; i += 5) {
          const main = segments[i + 4]
          mark(
            segments[i],
            segments[i + 1],
            segments[i + 2],
            segments[i + 3],
            main ? 10.5 * heat : 0.6,
            main ? 5 : 6,
            r.power,
            heat * heat * (main ? 1 : 0.69),
          )
        }
      }
    }
    for (const f of flares) {
      if (f.age < 0) continue
      const a = clamp(f.age / 0.24)
      mark(f.x, f.y, 0, 0, f.size * (0.6 + a), 3, f.power ?? 0, 0.68 * (1 - a) ** 2)
    }
    if (whiteout > 0.002) mark(W / 2, h / 2 - top, 0, 0, h, 7, 6, whiteout)
    for (const p of motes) {
      if (p.bubble) mark(p.x, p.y, 0, 0, p.r * clamp((p.life - p.age) * 4), 1, 5, 1)
      else if (p.bright) mark(p.x, p.y, -p.vx * 0.006, -p.vy * 0.006, Math.min(1.1, p.r * 0.275), 0, 6, 1)
      else {
        const a = p.y * 0.008 + p.r * 23,
          x = Math.cos(a),
          y = Math.sin(a)
        mark(p.x - x * 0.5, p.y - y * 0.5, x, y, p.r, 2, 5, 1)
      }
    }
    gl.useProgram(program)
    gl.uniform2f(viewport, top, h)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, k), gl.STREAM_DRAW)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k / 8)
    gl.bindVertexArray(null)
  }
}
