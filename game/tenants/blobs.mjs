// The tenants' skin, printed. Each color gathers its own smooth field, so a match can fuse while everybody else keeps a seam.
// Light and dark change dot size or ink, never the tint of a whole surface.
import { M } from './soft.mjs'
import { compile } from './pen.mjs'
import { families } from './families.mjs'
import { look } from './wardrobe.mjs'

const SUB = 3, R = M * SUB, MAX = 96, ROW = 26
const seam = 0.026, reach = 0.301
const solid = 0.15 // the field just outside a skin
const blur = 0.4 // of the glow, in cells
const left = -0.5, right = 7.5, low = 7.6, spill = 1.75

const turn = (a) => `vec2(${Math.cos(a).toFixed(6)},${Math.sin(a).toFixed(6)})`
const gw = Array.from({ length: 6 }, (_, i) => Math.exp(-(i * i) / 9.2)), gsum = gw[0] + 2 * (gw[1] + gw[2] + gw[3] + gw[4] + gw[5])
const bw = gw.map((w) => (w / gsum).toFixed(7))

// Rings follow a curve through the points; an outer skirt lets the field fade.
const fieldVS = `#version 300 es
precision highp float; uniform highp sampler2D B; uniform vec4 uMap;
out vec2 q; out vec4 m; out vec2 e; flat out vec4 k; flat out vec2 k4; flat out float bend;
vec2 rq(int i){ i%=${M}; vec4 t=texelFetch(B,ivec2(14+(i>>1),gl_InstanceID),0); return (i&1)==0?t.xy:t.zw; }
vec2 at(int i){ i=(i+${M})%${M}; vec4 t=texelFetch(B,ivec2(i>>1,gl_InstanceID),0); return (i&1)==0?t.xy:t.zw; }
void main(){ vec4 h=texelFetch(B,ivec2(12,gl_InstanceID),0), g=texelFetch(B,ivec2(13,gl_InstanceID),0);
  int kind=int(h.z); vec2 p=h.xy, rest=vec2(0); float r=0., angle=0., skirt=mix(${seam},${reach},h.w);
  if(gl_VertexID>0){ int v=(gl_VertexID-1)%${R}, i=v/${SUB}; float t=float(v%${SUB})/${SUB}., t2=t*t, t3=t2*t;
    p=(at(i-1)*(-t3+2.*t2-t)+at(i)*(3.*t3-5.*t2+2.)+at(i+1)*(-3.*t3+4.*t2+t)+at(i+2)*(t3-t2))*.5;
    rest=mix(rq(i),rq(i+1),t); angle=(float(i)+t)*${(Math.PI * 2) / M}; r=1.;
    if(gl_VertexID>${R}){ vec2 d=p-h.xy; p+=d*skirt/(length(d)+1e-4); r=2.; } }
  // Match the skirt's slope to the dome so the surface stays smooth across the contour.
  // Interpolating a disk rather than a radius keeps the normals free of facets.
  q=r*vec2(cos(angle),sin(angle)); bend=2.-4.26*skirt; m=vec4(rest,g.x,h.w); e=g.yz;
  k=vec4(equal(ivec4(kind),ivec4(0,1,2,3))); k4=vec2(kind==4,kind==5);
  gl_Position=vec4(p*uMap.xy+uMap.zw,0,1); }`
const fieldFS = `#version 300 es
precision mediump float;
in highp vec2 q; in vec4 m; in vec2 e; flat in vec4 k; flat in vec2 k4; flat in highp float bend;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  highp float r=length(q), s=max(0.,2.-r), f=r<1.?1.-.5*r*r:.5*s*s*(1.+bend*(r-1.));
  // Summed as a power so two touching skins meet in a saddle, not a ridge.
  f=f*f*sqrt(f);
  o0=k*f; o1=vec4(k4.x,m.w,e.x,k4.y)*f; o2=vec4(m.xy,e.y,m.z)*f; }`
const quadVS = `#version 300 es
out vec2 u; void main(){ u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(u*2.-1.,0,1); }`
const mapFS = `#version 300 es
precision mediump float; uniform mediump sampler2D F0,F1; uniform vec3 uPal[6]; in highp vec2 u; out vec4 o;
void main(){ vec4 a=texture(F0,u); vec2 b=texture(F1,u).xw; float f=max(b.x,b.y); vec3 c=uPal[b.y>b.x?5:4];
  for(int k=0;k<4;k++) if(a[k]>f){ f=a[k]; c=uPal[k]; }
  if(f<=.10119){ o=vec4(0); return; }
  o=vec4(c,1)*(f>=.27885?1.:smoothstep(.4,.6,pow(f,.4))); }`
const blurFS = `#version 300 es
precision mediump float; uniform sampler2D T; uniform highp vec2 uDir; in highp vec2 u; out vec4 o;
void main(){
  o=${bw[0]}*texture(T,u)+${bw[1]}*(texture(T,u+uDir)+texture(T,u-uDir))+${bw[2]}*(texture(T,u+uDir*2.)+texture(T,u-uDir*2.))
   +${bw[3]}*(texture(T,u+uDir*3.)+texture(T,u-uDir*3.))+${bw[4]}*(texture(T,u+uDir*4.)+texture(T,u-uDir*4.))+${bw[5]}*(texture(T,u+uDir*5.)+texture(T,u-uDir*5.)); }`

const pageVS = `#version 300 es
uniform vec3 uX,uY; uniform vec4 uArea; uniform vec3 uCell; out vec2 vP;
void main(){ vP=mix(uArea.xy,uArea.zw,vec2(gl_VertexID&1,gl_VertexID>>1)); vec3 q=vec3(vP*uCell.z+uCell.xy,1);
  gl_Position=vec4(dot(uX,q),dot(uY,q),0,1); }`
const pageFS = `#version 300 es
precision mediump float; precision mediump int;
uniform mediump sampler2D F0,F1,F2; uniform sampler2D G,L; uniform highp vec4 uBox,uLamp; uniform highp vec3 uCell; uniform vec3 uPal[6]; uniform highp vec2 uGrid,uSpan; uniform float uDusk;
in highp vec2 vP; out vec4 o;
struct Blob{ int k; highp float f,seed; float cov,melt,film,nz,seam; highp vec2 g,uv; vec2 n; vec3 c; };
const vec3 ink=vec3(.13,.09,.22);
const vec2 off=vec2(-.009,-.007);
float hash(highp vec2 p){ highp vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
highp float box(highp vec2 p, vec2 b, float r){ highp vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec4 glow(highp vec2 p){ return texture(G,(p-uBox.xy)*uBox.zw); }
vec3 light(highp vec2 p){ return texture(L,p*uLamp.xy+uLamp.zw).rgb; }
float top(vec3 c){ return max(c.r,max(c.g,c.b)); }
float edge(highp float f, highp vec2 g){ return clamp((f-.5)*uCell.z/max(length(g),.004*uCell.z)+.5,0.,1.); }
highp float rise(highp float f){ return min(1.,exp(1.-2.*f)); }
void finish(inout Blob s, highp vec2 u, highp vec4 a, highp vec4 b, highp float own){
  // A lone dome levels off near t = .37. Overlapping equals keep rising smoothly.
  s.n=-s.g*.47*min(1.,exp(.8-1.6*s.f)); float l=length(s.n); s.n*=min(1.,.985/max(l,1e-4)); s.nz=sqrt(1.-dot(s.n,s.n));
  // Everyone's fields together weigh what a pixel says.
  highp vec4 r=texture(F2,u); highp float all=max(dot(a,vec4(1))+b.x+b.w,1e-3); r/=all;
  s.uv=r.xy; s.seed=r.w; highp float m=b.y/all, ratio=own/all; s.melt=max(m,.6*smoothstep(.995,.95,ratio)); s.film=smoothstep(1.2,1.8,b.z/all); s.c=uPal[s.k];
  // Equals run together only within a match: a line where the checkerboard changes, or the melting ends.
  s.seam=max(smoothstep(.44,.3,abs(r.z-.5))*smoothstep(.45,.15,m),smoothstep(.26,.14,abs(m-.5)))*smoothstep(.75,.95,ratio); }
float dots(highp vec2 p, float tone, highp vec2 a, highp float n){ vec2 q=fract(mat2(a.x,a.y,-a.y,a.x)*p*n)-.5; float r=sqrt(clamp(tone,0.,1.))*.62, w=n/uCell.z; return smoothstep(r+w,r-w,length(q)); }
// Dots ride on the skin until two skins meet, then they sit on the page.
float pin(highp vec2 p, Blob s, float tone, highp vec2 a, highp float n){
  float k=smoothstep(.2,.45,s.melt), d=0.;
  if(k<1.) d+=(1.-k)*dots(s.uv+s.seed*3.,tone,a,n);
  if(k>0.) d+=k*dots(p,tone,a,n);
  return d; }
// Stripes, spots, bellies, socks: cut into the skin, gone once two run together.
float suit(highp vec2 q, float id, float w){
  if(id<1.5) return smoothstep(.5-w*5.5,.5+w*5.5,abs(fract(q.y*5.5)*2.-1.));
  if(id<2.5){ q*=4.4; q.x+=.5*mod(floor(q.y),2.); float r=.24+.08*hash(floor(q)); return smoothstep(r+w*4.4,r-w*4.4,length(fract(q)-.5)); }
  if(id<3.5) return smoothstep(1.+w*4.,1.-w*4.,length((q-vec2(0,.3))/vec2(.27,.25)));
  if(id<4.5) return smoothstep(-w,w,q.y-.2-.07*abs(fract(q.x*5.+.5)*2.-1.));
  if(id<5.5) return smoothstep(.5-w*4.6,.5+w*4.6,abs(fract(q.x*4.6+.5)*2.-1.));
  if(id<6.5){ vec2 k=sin(q*20.); return smoothstep(-w*14.,w*14.,k.x*k.y); }
  if(id<7.5){ vec2 d=q-vec2(.17,-.15); float s=d.y/max(length(d),1e-4), s2=s*s;
    return smoothstep(1.+w*4.,1.-w*4.,length(d/vec2(.24,.27))+.09*s*(5.-20.*s2+16.*s2*s2)); }
  return smoothstep(w,-w,q.y+.17+.035*sin(q.x*24.)); }
vec3 body(highp vec2 p, Blob s){
  vec2 n=s.n; vec3 c=s.c; float rim=1.-s.nz;
  // Caught in a flash, the body turns to film.
  if(s.film>.99) return mix(vec3(.15,.07,.33),mix(s.c,vec3(1),.35),pin(p,s,rim*1.1,${turn(0.5)},17.));
  float id=floor(s.seed*10.), bare=smoothstep(.45,.2,s.melt);
  if(id>.5&&bare>0.){ vec3 cloth=id==3.?mix(c,vec3(1.,.97,.9),.42):s.k==4?c*vec3(.95,.8,.74):c*vec3(.80,.66,.84);
    c=mix(c,cloth,bare*suit(s.uv,id,1./uCell.z)); }
  vec3 beam=light(p+n*.55); float lit=top(beam); vec3 hue=beam/max(lit,.02);
  float shade=clamp(dot(n,vec2(.5,.72))*1.05-.22,0.,1.), rimM=smoothstep(.45,.95,rim);
  if(shade>0.||rimM>0.){
    // The shaded side picks up the neighbor's color; contact darkens pressed skins.
    vec4 near=glow(p+n*.3); float close=smoothstep(.55,.95,near.a);
    if(shade>0.){ vec3 deep=s.k==4?vec3(.96,.66,.62):c*vec3(.74,.52,.74);
      deep=mix(deep,near.rgb/max(near.a,.05)*vec3(.82,.66,.84),.5*close);
      c=mix(c,deep,pin(p+.013,s,shade*.95,${turn(0.62)},15.)); }
    float press=.75*close*rimM;
    if(press>0.) c=mix(c,c*vec3(.52,.36,.62),pin(p+.03,s,press,${turn(1.1)},17.)); }
  float dark=uDusk*(1.-min(1.,lit*1.4));
  if(dark>0.){ c*=1.-dark*vec3(.24,.27,.06); c=mix(c,c*vec3(.46,.38,.74),pin(p+.05,s,dark*(.05+.6*rim+.35*max(0.,n.y)),${turn(0.95)},17.)); }
  float high=clamp(dot(n,vec2(-.52,-.72))*1.3-.72,0.,1.);
  if(high>0.) c=mix(c,vec3(1.,.97,.9),pin(p,s,high*1.2*(1.-.4*uDusk),${turn(0.2)},15.));
  return mix(c,mix(hue,vec3(1),.25),pin(p-.02,s,lit*(.05+1.7*rim*rim),${turn(0.4)},17.)*.9); }
float key(highp vec2 p, highp float t, float cov){ highp float w=.13+.015*sin(p.x*11.+2.*sin(p.y*7.))*sin(p.y*13.); return cov*smoothstep(w,w-.035,1.-t); }
void over(vec3 c, float a){ o=vec4(c*a,a)+o*(1.-a); }
void skin(inout Blob s, highp vec2 u, highp float own){
  highp vec2 e=uBox.zw*uGrid.x, d;
  if(s.k<4){ highp vec4 w=vec4(equal(ivec4(s.k),ivec4(0,1,2,3)));
    d=vec2(dot(w,texture(F0,u+vec2(e.x,0))-texture(F0,u-vec2(e.x,0))),dot(w,texture(F0,u+vec2(0,e.y))-texture(F0,u-vec2(0,e.y)))); }
  else { highp vec2 w=vec2(s.k==4,s.k==5);
    d=vec2(dot(w,texture(F1,u+vec2(e.x,0)).xw-texture(F1,u-vec2(e.x,0)).xw),dot(w,texture(F1,u+vec2(0,e.y)).xw-texture(F1,u-vec2(0,e.y)).xw)); }
  highp float f=pow(own,.4); s.g=d*.4*f/(own*2.*uGrid.x); s.f=f; s.cov=edge(f,s.g); }
void main(){ highp vec2 p=vP; o=vec4(0);
  bool inside=p.x>=${left}&&p.x<=${right}&&p.y>=uSpan.x&&p.y<=uSpan.y;
  float g=0., h=0.; bool near=false;
  highp vec2 u; highp vec4 a,b; highp float own=0.; Blob s; s.cov=0.; int under=0;
  if(inside){
    g=glow(p-vec2(.05,.10)).a; h=glow(p-vec2(.02,.035)).a; near=g>=.4||h>=.4;
    if(near){
      u=(p-uBox.xy)*uBox.zw; a=texture(F0,u); b=texture(F1,u);
      s.k=b.w>b.x?5:4; own=max(b.x,b.w);
      for(int k=0;k<4;k++) if(a[k]>own){ own=a[k]; s.k=k; }
      if(own>=.0493){
        // Where strangers overlap, one stands in front of the other, whole.
        under=s.k; highp float most=own;
        for(int k=0;k<under;k++){ highp float f=k<4?a[k]:b.x; if(f<${solid}) continue;
          s.k=k; own=f; skin(s,u,own); if(s.cov>0.) break; s.k=under; own=most; }
        if(s.cov==0.) skin(s,u,own); } } }
  // Opaque blob interior overwrites the background: skip room light, night and shadow.
  if(s.cov<1.){
    highp float d=box(p-3.5,vec2(3.61),.1);
    if(d<1.7){
      float room=smoothstep(.02,-.02,d), far=max(room,.55*smoothstep(1.7,0.,d));
      vec3 l=light(p); float bt=top(l);
      // Night is a flat ink plus a screen; light is dots of its own color, spilling a little past the walls.
      float dark=uDusk*(1.-min(1.,bt*1.5))*room;
      if(dark>0.) over(vec3(.09,.05,.24),dark*.3+.6*(1.-dark*.3)*dots(p,dark*.5,${turn(0.35)},14.));
      over(mix(l/max(bt,.02),vec3(1),.1),(dots(p+.05,bt*.8,${turn(0.9)},14.)*.55+bt*.14)*far); }
    if(near){
      over(ink,dots(p,smoothstep(.40,.62,g)*.85,${turn(0.7)},16.)*.6);
      if(h>.47) over(ink,smoothstep(.47,.6,h)*.45); } }
  if(s.cov>0.){
    if(s.k!=under) over(uPal[under],1.);
    finish(s,u,a,b,own); vec3 c=body(p,s), line=mix(ink,vec3(1.,.93,.6),s.film);
    vec2 v=p*uLamp.xy+uLamp.zw-.5;
    over(c*(.982+.026*hash(gl_FragCoord.xy))*(1.-.16*smoothstep(.4,.85,length(v*vec2(.8,1.)))),s.cov);
    // The key plate sits off register.
    highp float fo=s.f+dot(s.g,off); over(line,key(p,rise(fo),edge(fo,s.g))); over(line,s.seam*s.cov); } }`

const inks = families.flatMap(({ ink }) => [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16) / 255))
// Which suit, and a different start for the dots.
const suit = (b) => (look(b.kind, b.seed).skin + 0.2 + 0.6 * b.seed) / 10

export function createBlobs(gl) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('The house needs float render targets.')
  const field = compile(gl, fieldVS, fieldFS), map = compile(gl, quadVS, mapFS), soft = compile(gl, quadVS, blurFS), page = compile(gl, pageVS, pageFS)
  const rings = gl.createVertexArray(), empty = gl.createVertexArray(), data = new Float32Array(MAX * ROW * 4)
  const index = new Uint16Array(R * 9)
  for (let i = 0; i < R; i++) {
    const p = 1 + i, q = 1 + ((i + 1) % R)
    index.set([0, p, q, p, p + R, q, q, p + R, q + R], i * 9)
  }
  gl.bindVertexArray(rings)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  const texture = (format, w, h, filter) => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  const rows = texture(gl.RGBA32F, ROW, MAX, gl.NEAREST)
  const target = (w, h, n, format = gl.RGBA16F) => {
    const f = gl.createFramebuffer(), list = Array.from({ length: n }, () => texture(format, w, h, gl.LINEAR))
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    list.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0))
    gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    return { f, list, w, h }
  }
  const att3 = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2], att1 = [gl.COLOR_ATTACHMENT0]
  let tied = false
  const bind = (prog, list) => {
    gl.useProgram(prog.p)
    for (let i = 0; i < list.length; i++) gl.activeTexture(gl.TEXTURE0 + i), gl.bindTexture(gl.TEXTURE_2D, list[i])
  }
  const tie = () => {
    if (tied) return
    tied = true
    gl.useProgram(field.p); gl.uniform1i(field.u('B'), 0)
    gl.useProgram(map.p); gl.uniform1i(map.u('F0'), 0); gl.uniform1i(map.u('F1'), 1); gl.uniform3fv(map.u('uPal'), inks)
    gl.useProgram(soft.p); gl.uniform1i(soft.u('T'), 0)
    gl.useProgram(page.p)
    ;['F0', 'F1', 'F2', 'G', 'L'].forEach((n, i) => gl.uniform1i(page.u(n), i))
    gl.uniform3fv(page.u('uPal'), inks)
  }
  let big, small = [], grid = 0, roof = 0, box, span = [0, 0]
  const zero = new Float32Array(4)
  return {
    // cell: device pixels; top: the first visible row, in cells.
    resize(cell, top) {
      const g = Math.min(96, Math.max(24, Math.round(cell * 0.75))), t = Math.floor(Math.max(-9, top) * 2) / 2
      if (g === grid && t === roof) return
      for (const q of [big, ...small]) if (q) gl.deleteFramebuffer(q.f), q.list.forEach((x) => gl.deleteTexture(x))
      grid = g
      roof = t
      const w = Math.round((right - left) * g), h = Math.round((low - t) * g)
      big = target(w, h, 3, gl.RGBA16F)
      small = [0, 1].map(() => target(Math.ceil(w / 2), Math.ceil(h / 2), 1, gl.RGBA8))
      box = [left, t, 1 / (right - left), 1 / (low - t)]
    },
    // Everything that happens off the page.
    prepare(bodies) {
      tie()
      let from = 7, n = 0
      for (const b of bodies) {
        if (n === MAX) break
        const o = n++ * ROW * 4
        data.set(b.x, o)
        data[o + 48] = b.cx
        data[o + 49] = b.cy
        data[o + 50] = b.kind
        data[o + 51] = b.melt
        data[o + 52] = suit(b)
        data.set(b.q, o + 56)
        data[o + 54] = (Math.floor(b.hx) + Math.floor(b.hy)) & 1
        data[o + 53] = b.shock ? 2 : Math.min(1, b.stress)
        if (b.box[1] < from) from = b.box[1]
      }
      span = [Math.max(roof, from - 0.5), low]
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, rows)
      if (n) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, n, gl.RGBA, gl.FLOAT, data)
      const cut = (q, pad) => {
        const y = Math.max(0, Math.floor((span[0] - pad - roof) * box[3] * q.h))
        gl.viewport(0, 0, q.w, q.h)
        gl.scissor(0, y, q.w, q.h - y)
      }
      gl.enable(gl.SCISSOR_TEST)
      gl.bindFramebuffer(gl.FRAMEBUFFER, big.f)
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, att3)
      cut(big, 0.7)
      for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, zero)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      bind(field, [rows])
      const kx = 2 * box[2], ky = 2 * box[3]
      gl.uniform4f(field.u('uMap'), kx, ky, -left * kx - 1, -roof * ky - 1)
      gl.bindVertexArray(rings)
      gl.drawElementsInstanced(gl.TRIANGLES, R * 9, gl.UNSIGNED_SHORT, 0, n)
      gl.disable(gl.BLEND)
      gl.bindVertexArray(empty)
      gl.bindFramebuffer(gl.FRAMEBUFFER, small[0].f)
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, att1)
      cut(small[0], 0.7)
      bind(map, [big.list[0], big.list[1]])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      for (let i = 0; i < 2; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, small[1 - i].f)
        gl.invalidateFramebuffer(gl.FRAMEBUFFER, att1)
        if (i) cut(small[0], 0.25)
        bind(soft, [small[i].list[0]])
        gl.uniform2f(soft.u('uDir'), i ? 0 : (blur / 5) * box[2], i ? (blur / 5) * box[3] : 0)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.disable(gl.SCISSOR_TEST)
    },
    // cell and org in page pixels; light covers a page of w × h.
    draw(X, Y, { cell, org, w, h, light, dusk }) {
      tie()
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      bind(page, [big.list[0], big.list[1], big.list[2], small[0].list[0], light])
      gl.uniform3fv(page.u('uX'), X)
      gl.uniform3fv(page.u('uY'), Y)
      gl.uniform4f(page.u('uArea'), Math.max(-spill, -org[0] / cell), Math.max(-org[1] / cell, Math.min(-spill, span[0])), Math.min(7 + spill, (w - org[0]) / cell), 7 + spill)
      gl.uniform3f(page.u('uCell'), org[0], org[1], cell)
      gl.uniform4fv(page.u('uBox'), box)
      gl.uniform4f(page.u('uLamp'), cell / w, cell / h, org[0] / w, org[1] / h)
      gl.uniform2f(page.u('uGrid'), 1 / grid, grid)
      gl.uniform2f(page.u('uSpan'), span[0], span[1])
      gl.uniform1f(page.u('uDusk'), dusk)
      gl.bindVertexArray(empty)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
  }
}
