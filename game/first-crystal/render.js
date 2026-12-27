// WebGL2 view. It draws whatever scene description it is handed and knows nothing about the rules.
// Everything is lit by one winter sky, in linear light. A solid piece of ice is seen in two steps: first the faces that look away from us are
// noted down, then the front ones are shaded: the view ray bends into the ice, crosses it, and bends out again or is thrown back.
// Layers, from the back: deep ice and sky; the crystals; the sheet that closes over them; the shelf, the great crystal and what flies; broken ice.
// Units: the screen is 720 wide, y points down, z toward the viewer. The eye is EYE in front of the wall.
const WIDTH = 720, EYE = 800, CAST = '1024., 1700'
// Per color: light lost on the way through a crystal (red, green, blue), and the light its own clouds give back
const ICE = [
  { loss: [0.15, 6, 6.4], body: [0.86, 0.016, 0.012] },
  { loss: [0, 0.34, 6], body: [1.35, 0.8, 0.012] },
  { loss: [0.02, 3, 0.7], body: [1.15, 0.1, 0.66] },
  { loss: [6, 2, 0.02], body: [0.004, 0.13, 1.1] },
  { loss: [3, 0.02, 1.7], body: [0.06, 0.95, 0.26] },
]
const UBO = `layout(std140) uniform Common {
  vec2 uView; float uTime; float uTop;
  float uBoard; float uFloor; float uWind; float uDawn;
  vec3 uSun; float uCalm;
  vec3 uAmbient; float uFine;
  vec2 uShake; float uLeft; float uCell;
  vec2 uSheetY; vec2 uWallY;
  vec4 uCrop;
};
`
const COMMON = `#version 300 es
precision highp float; precision highp samplerCube;
${UBO}uniform sampler2D uNoise, uFrost, uBed, uScene, uBack, uCast; uniform samplerCube uEnv;
const float IOR = 1.31; // ice
const vec3 F0 = vec3(.018);
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 sky(vec3 d, float rough){ return textureLod(uEnv, d, rough * 5.).rgb; }
const vec3 SUN = vec3(-.5016, -.6219, .6019);
// Clouds pass in front of the sun
float clouds(vec2 p){ return mix(.5, 1.12, smoothstep(.34, .6, texture(uNoise, p * .00042 + vec2(uTime * .0052 + uWind * .02, uTime * .0021)).r * .7 + texture(uNoise, p * .0011 + vec2(uTime * .008 + uWind * .03, .4)).g * .3)); }
// What is left of the sun at p, colored by the ice it came through. The map lies on the wall, along the sun's rays; its alpha is how far out the ice that shades it is.
vec3 sunAt(vec3 p){ vec2 uv = (p.xy + vec2(.8333, 1.0333) * p.z) / vec2(${CAST}.); float out_ = textureLod(uCast, uv, 3.).a * 700.; vec4 c = textureLod(uCast, uv, clamp((out_ - p.z) * .016, .4, 3.4)); return mix(vec3(1.), c.rgb, smoothstep(p.z - 24., p.z + 14., c.a * 700. + 8.)); }
vec3 skylight(vec3 n){ return textureLod(uEnv, n, 5.).rgb * uAmbient; }
vec3 daylight(vec3 n, vec3 sun){ return skylight(n) + uSun * max(dot(n, SUN), 0.) * sun; }
// How much of the sky a rough surface mirrors at this angle (split-sum fit)
vec3 mirror(float nv, float rough){ vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); vec2 k = vec2(-1.04, 1.04) * (min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y) + r.zw; return F0 * k.x + k.y; }
float fresnel(float nv){ return F0.x + (1. - F0.x) * pow(1. - nv, 5.); }
vec2 onScreen(vec2 px){ return vec2(px.x, uView.y - px.y) / uView; }
vec3 toEye(vec3 p){ return normalize(vec3(${WIDTH / 2}., (uTop + uBoard) * .5, ${EYE}.) - p); }
`
const SCREEN_VS = `#version 300 es
in vec2 aCorner; out vec2 vS; void main(){ vS = vec2(aCorner.x, -aCorner.y) * .5 + .5; gl_Position = vec4(aCorner, 0., 1.); }`
// The sky, once for every roughness a surface can have
const SKY_FS = `#version 300 es
precision highp float; in vec2 vS; out vec4 o; uniform float uFace, uRough; uniform sampler2D uNoise;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 bare(vec3 d){
  float up = -d.y, n = texture(uNoise, d.xz / (.45 + abs(up)) * .19 + .3).r * .6 + texture(uNoise, d.xz / (.3 + abs(up)) * .5).g * .4;
  vec3 c = mix(vec3(.52, .66, .82), vec3(.1, .25, .52), smoothstep(.05, .95, up)); c = mix(c, vec3(1.25, 1.3, 1.35), smoothstep(.46, .66, n) * smoothstep(.12, .4, up));
  c += 13. * vec3(1., .95, .86) * smoothstep(.9, .97, dot(d, normalize(vec3(.72, -.4, .56)))) + 8. * vec3(.8, .92, 1.) * smoothstep(.93, .975, dot(d, normalize(vec3(-.86, .1, .5)))) + 7. * vec3(1., .97, .92) * smoothstep(.965, .985, dot(d, normalize(vec3(.1, -.62, .78))));
  // a ridge of dark forest on the horizon, snow below it
  float ridge = .1 + .13 * texture(uNoise, vec2(atan(d.x, d.z) * .32, .3)).b; c = mix(c, vec3(.018, .035, .06), smoothstep(ridge + .02, ridge - .02, up));
  return mix(c, vec3(.3, .4, .52) * (.7 + .6 * n), smoothstep(-.06, -.2, up));
}
void main(){
  vec2 q = vec2(vS.x, 1. - vS.y) * 2. - 1.; int f = int(uFace);
  vec3 n = normalize(f == 0 ? vec3(1., -q.y, -q.x) : f == 1 ? vec3(-1., -q.y, q.x) : f == 2 ? vec3(q.x, 1., q.y) : f == 3 ? vec3(q.x, -1., -q.y) : f == 4 ? vec3(q.x, -q.y, 1.) : vec3(-q.x, -q.y, -1.));
  float a = max(uRough * uRough, .001); vec3 u = normalize(cross(abs(n.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), n)), v = cross(n, u), sum = vec3(0.); float all = 0.;
  if (uRough < .01) { sum = bare(n); all = 1.; }
  else for (int i = 0; i < 160; i++) { // directions a surface of this roughness mirrors
    float x = (float(i) + .5) / 160., p = float(i) * 2.399963, c = sqrt((1. - x) / (1. + (a * a - 1.) * x)), s = sqrt(1. - c * c); vec3 h = (u * cos(p) + v * sin(p)) * s + n * c, l = 2. * dot(n, h) * h - n; float w = dot(n, l); if (w > 0.) { sum += bare(l) * w; all += w; } }
  float sharp = 1. / (.0016 + .55 * a * a); vec3 sun = normalize(vec3(-.5, -.62, .6));
  o = vec4(sum / all + vec3(1., .93, .82) * .62 * sharp / 6.283 * exp(sharp * (dot(n, sun) - 1.)) * 1.1 * smoothstep(1., .75, uRough), 1.);
}`
// The frozen sheet under the board, painted once: fractures, the walls they cut into the deep, bubbles, clouds
const BED_FS = `#version 300 es
precision highp float; in vec2 vS; out vec4 o; uniform sampler2D uNoise;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 dots(vec2 c){ return vec2(hash(c), hash(c + 41.7)); }
vec4 split(vec2 p){ // distance to the nearest fracture, the way across it, and which floe this is
  vec2 c = floor(p), f = p - c, best, at; float d = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), r = g + dots(c + g) - f; float l = dot(r, r); if (l < d) { d = l; best = r; at = g; } }
  float e = 9.; vec2 way = vec2(0.);
  for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) { vec2 g = at + vec2(x, y), r = g + dots(c + g) - f; if (dot(best - r, best - r) > 1e-4) { vec2 n = normalize(r - best); float l = dot(.5 * (best + r), n); if (l < e) { e = l; way = n; } } }
  return vec4(e, way, hash(c + at));
}
void main(){
  vec2 u = vec2(vS.x, vS.y * 2.); vec4 n = texture(uNoise, u * .37), m = texture(uNoise, u * 1.3), k = texture(uNoise, u * 4.1);
  vec2 bent = u + (n.rg - .5) * .16 + (m.rg - .5) * .035 + (k.rg - .5) * .012;
  float line = 0., wall = 0.;
  for (int i = 0; i < 3; i++) {
    float z = i == 0 ? 2.1 : i == 1 ? 4.6 : 11.; vec4 v = split(bent * z + float(i) * 7.3); float d = v.x / z, keep = i == 0 ? 1. : smoothstep(.42, .62, texture(uNoise, u * .8 + float(i) * .31).b);
    line += keep * (i == 0 ? .95 : i == 1 ? .7 : .4) * smoothstep(i == 0 ? .0023 : .0016, .0003, d * (.6 + 1.1 * k.b));
    wall += keep * (i == 0 ? .8 : .45) * exp(-d * (i == 0 ? 21. : 44.)) * smoothstep(-.1, .9, dot(v.yz, vec2(.45, .9))) * (.45 + .9 * m.b);
  }
  float air = 0.; for (int i = 0; i < 3; i++) { float z = 26. + 23. * float(i); vec2 q = u * z + float(i) * 3.7, c = floor(q); vec2 at = dots(c) * .6 + .2; float r = .06 + .2 * hash(c + 9.1), d = length(q - c - at); if (hash(c + 5.5) < .22 * smoothstep(.45, .7, n.b)) air += smoothstep(r, r * .7, d) * (.35 + .65 * smoothstep(r * .45, r, d)); }
  o = vec4(clamp(line, 0., 1.), clamp(wall, 0., 1.), clamp(air, 0., 1.), n.r * .55 + m.g * .3 + k.b * .15);
}`
// The deep ice behind the crystals: what the sun does down there after passing through them, and what froze in long ago
const DEEP_FS = COMMON + `
in vec2 vS; out vec4 o; uniform sampler2D uLamp, uRelics;
void main(){
  vec2 px = vS * uView, u = px / ${WIDTH}.; u.y *= .5;
  vec4 b = texture(uBed, u), deep = texture(uBed, u * .8 + vec2(.13, .21)); vec3 sun = max(textureLod(uLamp, onScreen(px), .6).rgb * .65 + textureLod(uLamp, onScreen(px), 2.4).rgb * .35, 0.);
  vec3 ice = mix(vec3(.01, .075, .17), vec3(.03, .19, .34), smoothstep(.3, .75, b.a)); ice = mix(ice, vec3(.045, .06, .24), .2 * uDawn);
  ice *= mix(1., .62, smoothstep(.55, .3, deep.a));
  vec2 r = (px - vec2(uLeft, uTop)) / (uBoard - uTop) + (vec2(b.a, deep.a) - .5) * .02; float rbias = 1.3 + log2(float(textureSize(uRelics, 0).x) / 1024.);
  vec4 old = r.x > 0. && r.y > 0. && r.x < 1. && r.y < 1. ? texture(uRelics, r, rbias) : vec4(0.); ice = mix(ice, old.rgb / max(old.a, .01) * vec3(.36, .62, .8) + ice * .4, old.a * .72);
  ice += vec3(.35, .75, 1.) * (deep.g * .02 + deep.r * .03 + b.g * .035 + b.r * .07 + b.b * .05);
  vec3 extra = max(sun - 1., 0.); o = vec4(ice * (.45 + .75 * min(sun, vec3(1.))) + extra * uSun * (.16 + .5 * b.g + .4 * b.r), 1.);
}`

// Solid ice: single crystals, the great one, and broken plates. uP[4..7] holds per-object optics; piece VS shares uP[0..3].
const solidFs = split => COMMON + `
in vec3 vP, vO, vE, vGrain, vN; in vec4 vWay; in float vFrost, vFade;
${split ? 'layout(location = 0) out vec4 o; layout(location = 1) out vec4 oA;' : 'out vec4 o;'}
uniform sampler2D uBackDepth; uniform vec4 uMat[2], uP[8];
vec4 readBack(vec2 uv){
  float d = texture(uBackDepth, uv).r; if (d <= 0.) return vec4(0.);
  vec3 b = texture(uBack, uv).rgb;
  return vec4(b.rg * vec2(mod(b.b + .5, 2.) >= 1. ? -1. : 1., b.b >= 1.5 ? -1. : 1.), (1. - d) * 1400. - 500., 1.);
}
void main(){
  float uRough = uMat[0].x, uStreak = uMat[0].y, uVein = uMat[0].z, uWorn = uMat[0].w, uPixel = uMat[1].x, uBase = uMat[1].y, uRime = uMat[1].z;
  vec3 uLoss = uP[4].rgb, uBody = uP[5].rgb; float uCloud = uP[4].w, uGlow = uP[5].w, uAlpha = uP[6].x, uFar = uP[6].y, uSoft = uP[6].z, uBright = uP[6].w, uWavy = uP[7].x, uHaze = uP[7].y, uUnit = uP[7].z;
  vec3 g = dot(vN, vN) > .25 ? vN : cross(dFdx(vP), dFdy(vP)), n = normalize((g.z < 0. ? -g : g) + vec3(0., 0., 1e-9)), v = toEye(vP);
  // vWay: this facet's own dice, how deep in a hollow, how pale it has gone, and whether it is a cut facet at all
  float frosted = vWay.w * max(smoothstep(.6, .72, vWay.x), .55 * smoothstep(.25, .7, vWay.y)), pale = vWay.z; vec3 loss = mix(uLoss, vec3(.5, .15, .05), pale), body = mix(uBody, vec3(.66, .84, 1.), pale);
  // hard edges are worn round
  vec2 worn = vec2(0.); float near = 0., small = 0.;
  for (int i = 0; i < 3; i++) { vec2 d = vec2(dFdx(vE[i]), -dFdy(vE[i])); float l = length(d); if (l < 1e-6) continue; float k = 1. - smoothstep(0., uPixel, vE[i] / l); worn -= d / l * k; near = max(near, k); small = max(small, l); }
  vec3 swell = texture(uNoise, vO.xy * .37 + vO.z * .5).rgb - .5, ripple = texture(uNoise, vO.yx * 1.3 + vO.z).rgb - .5;
  vec2 fu = vO.xy * .13 + vO.z * .3 + .3; float g0 = texture(uFrost, fu).r; vec2 grit = vec2(g0 - texture(uFrost, fu + vec2(.0012, 0.)).r, g0 - texture(uFrost, fu + vec2(0., .0012)).r);
  n = normalize(n + vec3(worn * uWorn + (swell.rg + ripple.rg * .35) * uWavy + grit * (.06 + .5 * vFrost + .55 * frosted), 0.));
  // growth left steps on the flat faces: six-sided, one inside the other
  if (vWay.w > .5) { vec2 q = vO.xy, a = abs(q), w = a.y * .866 + a.x * .5 > a.x ? vec2(.5, .866) * sign(q + 1e-6) : vec2(sign(q.x), 0.); float d = dot(q, w) * 15. + 1.5 * swell.b, s = fract(d); n = normalize(n + vec3(w * (smoothstep(.0, .06, s) * smoothstep(.2, .08, s)) * .32 * smoothstep(.6, .95, abs(vN.z)) * smoothstep(.5, .15, fwidth(d)), 0.)); }
  if (uStreak > 0.) { vec2 d = vec2(dFdx(vGrain.x), -dFdy(vGrain.x)); d /= length(d) + 1e-6; float s = texture(uNoise, vec2(vGrain.x * .055 + vGrain.z, vGrain.y * .0022)).r + .6 * texture(uNoise, vec2(vGrain.x * .17 + vGrain.z, vGrain.y * .006 + .3)).g - .8; n = normalize(n + vec3(d * s * uStreak, 0.)); }
  float nv = clamp(dot(n, v), .04, 1.), rough = clamp(uRough + .16 * near + .75 * vFrost + .34 * frosted + .4 * smoothstep(.12, .6, small), .03, 1.); // facets smaller than a few pixels don't flash
  vec3 sun = sunAt(vP) * clouds(vP.xy);
  // into the ice, and across to the face behind
  vec3 in_ = refract(-v, n, 1. / IOR); vec2 uv = onScreen(vP.xy); vec4 back = readBack(uv); float deep = back.a > 0. ? clamp((vP.z - back.z) / -in_.z, 0., uUnit * 1.6) : 0.;
  vec2 there = vP.xy + in_.xy * deep; vec4 again = readBack(onScreen(there)); if (again.a > 0.) { back = again; deep = clamp((vP.z - back.z) / -in_.z, 0., uUnit * 1.6); there = vP.xy + in_.xy * deep; }
  vec3 m = back.a > 0. ? normalize(vec3(back.xy, -sqrt(max(1e-3, 1. - dot(back.xy, back.xy))))) : vec3(0., 0., -1.);
  // out again. Past the critical angle the light is thrown back into the ice, and what we see is sky.
  vec3 out_ = refract(in_, -m, IOR), inner = reflect(in_, -m); bool caught = dot(out_, out_) < .5; float lost = caught ? 1. : fresnel(max(dot(out_, m), 0.));
  vec3 thrown = sky(refract(inner, vec3(0., 0., -1.) * sign(inner.z), IOR) + inner * 1e-3, clamp(rough + .1, 0., 1.)), seen = thrown;
  if (!caught) { vec2 bend = out_.xy / max(-out_.z, .3) * uFar; float lod = rough * 6.; // red bends least, blue most
    seen = vec3(textureLod(uScene, onScreen(there + bend * .97), lod).r, textureLod(uScene, onScreen(there + bend), lod).g, textureLod(uScene, onScreen(there + bend * 1.035), lod).b); }
  // white ice all around fills it with light from behind
  if (uBright > 0.) seen = mix(seen, vec3(.72, .9, 1.) * (uAmbient * .62 + uSun * .5) * (.45 + .55 * sun.g) * (1. - .3 * smoothstep(0., .45, deep / uUnit)), uBright * .85);
  vec4 flaw = texture(uBed, vO.xy * .184 + vO.z * vec2(.085, .05) + .2); float path = deep / uUnit;
  vec3 through = mix(seen, thrown, lost) * exp(-loss * (path * (1. + .5 * uBright) + uBase + uBright * (.1 + .26 * near)) * (caught ? 1.5 : 1.));
  // bubbles and flaws inside scatter daylight
  vec3 day = daylight(n, sun) * .8 + skylight(-v) * .2; day = mix(day, vec3(dot(day, vec3(.3, .5, .2))), .7 * uBase / .14) * (1. - .45 * vWay.y); float cloud = 1. - exp(-uCloud * (1. - .62 * uBright) * (1. + .5 * frosted) * (path + uBase) - uVein * (flaw.r * .9 + flaw.g * .35 + flaw.b * .5));
  vec3 col = mix(through, body * day * (1. + .35 * path), cloud);
  // rime on the upper edges, and what freezes on
  float rime = max(uRime * near * smoothstep(.1, .4, g0) * smoothstep(-.1, -.7, n.y), vFrost * (.12 + .5 * smoothstep(.1, .5, g0)));
  col = mix(col, vec3(.86, .93, 1.) * day, rime);
  // packed snow: white, dull, sparkling here and there
  float packed = smoothstep(1.1, 1.3, vFrost); if (packed > 0.) { float grain = texture(uNoise, vO.xy * 2.3 + vO.z * 1.7).r; vec3 m_ = normalize(n + vec3(texture(uNoise, vO.xy * 5. + vO.z * 3.).rg - .5, 0.) * .5); col = mix(col, vec3(.9, .95, 1.) * daylight(m_, sun) * (.6 + .45 * grain) + pow(max(texture(uNoise, vO.xy * 9. + v.xy * 3. + vO.z).b, 0.), 14.) * 9. * sun, packed); rough = mix(rough, 1., packed); }
  vec3 r = reflect(-v, n); float shut = smoothstep(-.35, .3, r.z);
  vec3 bright = sky(r, rough); bright = min(bright, mix(vec3(1.5), vec3(60.), sun.g)); // no glint where the sun doesn't reach
  col = col * (1. - fresnel(nv) * (1. - rough)) + bright * mirror(nv, rough) * mix(.3, 1., shut) * (1. - .6 * vWay.y) + body * uGlow;
  float k = uAlpha * vFade, far = uHaze * smoothstep(-30., -520., vP.z); vec4 back_ = textureLod(uScene, uv, 0.);
  if (far > 0.) col = mix(col, textureLod(uScene, uv, 6.).rgb * 1.12, far * .75); // air between us and the far arms
  // alpha: crystals mark where they are; for everything else, how far out of focus it is
  float backA = ${split ? '.5 * smoothstep(uTop - 110., uTop - 260., vP.y)' : 'back_.a'};
  float outA = uSoft < 0. ? k : mix(backA, clamp(uSoft + .8 * far + smoothstep(110., 420., vP.z), 0., 1.), k);
  ${split ? 'o = vec4(min(mix(back_.rgb, col, k), 9.), 1.); oA = vec4(outA, 0., 0., 0.);' : 'o = vec4(min(mix(back_.rgb, col, k), 9.), outA);'}
}`
// The faces that look away: normal encoded in unsigned RGB, depth stored in hardware depth texture
const BACK_FS = `#version 300 es
precision highp float; in vec3 vP; in float vFade; out vec4 o;
void main(){ if (vFade < .02) discard; vec3 g = normalize(cross(dFdx(vP), dFdy(vP)) + vec3(0., 0., 1e-9)); vec2 b = g.z > 0. ? -g.xy : g.xy; o = vec4(abs(b), (b.x < 0. ? 1. : 0.) + (b.y < 0. ? 2. : 0.), 1.); }`
const DEPTH = z => `(1. - 2. * (${z} + 500.) / 1400.)`
const PIECE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aEdgeSlot; layout(location = 2) in vec3 aNormal; layout(location = 3) in vec4 aMeta;
${UBO}uniform vec4 uP[8]; out vec3 vP, vO, vE, vGrain, vN; out vec4 vWay; out float vFrost, vFade;
void main(){
  vec3 pos = aPos * 2.; mat3 turn = mat3(uP[0].xyz, uP[1].xyz, uP[2].xyz); vec4 at = vec4(uP[0].w, uP[1].w, uP[2].w, uP[3].x);
  vO = pos * 1.3 + at.w; vE = aEdgeSlot.xyz; vGrain = vec3(0.); vFrost = aMeta.y * 1.5; vFade = 1.; vN = turn * aNormal; vWay = vec4(aMeta.x, aMeta.z, 0., 1.);
  vec3 p = turn * pos * uP[3].y; float w = 1. / (1. - p.z * uP[3].z); vP = vec3(p.xy * w + at.xy, p.z + at.z); vec2 s = vP.xy / uView; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., ${DEPTH('vP.z')}, 1.);
}`
// Broken ice. Where each piece is comes from a table: one row for each thing that broke.
const FLYING = `${UBO}uniform highp sampler2D uMoves; uniform vec3 uFly; out vec3 vP, vO, vE, vGrain, vN; out vec4 vWay; out float vFrost, vFade;
vec3 turned(vec3 p, vec4 q){ return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
// uFly.z 0: as it is. 1: as the shelf mirrors it (cropped to bottom uCrop.x of screen). 2: along the sun's rays, onto the wall.
void place(vec3 p, vec4 q, vec4 m, vec3 speed){
  vFrost = max(vFrost, fract(m.w) / .99); vWay.z = floor(m.w) / 100. * .85; vFade = 1.; vGrain = vec3(0.); p = turned(p, q); vN = turned(vN, q);
  float fast = length(speed); if (fast > 500.) p -= speed * .011 * smoothstep(0., -14., dot(p, speed) / fast); // what is fast is drawn out behind itself
  vec3 at = vec3(m.x, m.y + uTop, m.z) + p;
  if (uFly.z > 1.5) { vP = at; vec2 c = (at.xy + vec2(.8333, 1.0333) * at.z) / vec2(${CAST}.); gl_Position = vec4(c * 2. - 1., at.y > uFloor + 6. ? 2. : 0., 1.); return; }
  if (uFly.z > .5) { vFade = at.y < uFloor + 1. ? 1. : 0.; at.y = 2. * uFloor - at.y; vN.y = -vN.y; } vec2 eye = vec2(${WIDTH / 2}., (uTop + uBoard) * .5); float w = 1. / (1. - min(at.z, 640.) / ${EYE}.);
  vP = vec3(eye + (at.xy - eye) * w, at.z); vec2 s = vP.xy / uView;
  float py = uFly.z > .5 ? ((1. - s.y) / uCrop.x) * 2. - 1. : 1. - s.y * 2.;
  gl_Position = vec4(s.x * 2. - 1., py, ${DEPTH('at.z')}, 1.);
}
void fly(vec3 p, int slot){
  int row = int(uFly.x + .5);
  place(p, texelFetch(uMoves, ivec2(slot * 3, row), 0), texelFetch(uMoves, ivec2(slot * 3 + 1, row), 0), texelFetch(uMoves, ivec2(slot * 3 + 2, row), 0).xyz);
}`
const PLATE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aEdgeSlot; layout(location = 2) in float aDice; ${FLYING}
void main(){ vec3 p = vec3(aPos.xy * 128., aPos.z * 2. * uFly.y); vO = p * .05 + aDice * 9. + aEdgeSlot.w; vE = aEdgeSlot.xyz; vFrost = 0.; vN = vec3(0.); vWay = vec4(0.); fly(p, int(aEdgeSlot.w + .5)); }`
const CHUNK_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aEdgeSlot; layout(location = 2) in vec3 aNormal; layout(location = 3) in vec4 aMeta; uniform vec3 uMiddles[13]; ${FLYING}
void main(){ vec3 pos = aPos * 2.; int slot = int(aEdgeSlot.w + .5); vO = pos * 1.3; vE = aEdgeSlot.xyz; vFrost = aMeta.y * 1.5; vN = aNormal; vWay = vec4(aMeta.x, aMeta.z, 0., 1.); fly((pos - uMiddles[slot]) * uFly.y, slot); }`
// Splinters: one block, its corners knocked about differently for every copy
const SHARD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aEdge; layout(location = 4) in vec4 iTurn; layout(location = 5) in vec4 iAt; layout(location = 6) in vec4 iSpeed; layout(location = 7) in vec4 iSize; ${FLYING}
void main(){
  float seed = iSpeed.w; vec3 h = fract(sin(vec3(dot(aPos, vec3(12.99, 78.23, 37.72)), dot(aPos, vec3(39.35, 11.14, 83.16)), dot(aPos, vec3(73.16, 52.24, 9.15))) + seed * 91.7) * 4375.85), taper = fract(vec3(3.7, 7.9, 5.3) * seed);
  vec3 p = aPos * (1. - h * vec3(.5, .6, .5)); p.yz *= aPos.x > 0. ? mix(vec2(.08, .3), vec2(.8, 1.), taper.xy) : vec2(1.); p.x += p.y * (taper.z - .5); p *= iSize.xyz;
  vO = p * .05 + seed * 9.; vE = aEdge; vFrost = 0.; vN = vec3(0.); vWay = vec4(0.); place(p, iTurn, iAt, iSpeed.xyz);
}`
// The sheet as a pixel-aligned cropped map over the board band: ice, cracks, distance to crystal, and plate tip in a second target
const SHEET_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aSpot; layout(location = 1) in vec3 aWho; ${UBO}uniform vec4 uCells[${CELLS}]; out vec4 vSpot; out vec4 vCell; out float vDice, vFar;
void main(){ int i = int(aWho.x + .5); vCell = uCells[i]; vSpot = aSpot; vDice = aWho.y; vec2 home = vec2(uLeft + (float(i % ${N}) + .5) * uCell, (float(i / ${N}) + .5) * uCell); vFar = length(aSpot.xy - home - vCell.zw) / uCell; vec2 s = (aSpot.xy + vec2(0., uTop)) / uView; float sy = (1. - s.y - uSheetY.x) / uSheetY.y; gl_Position = vec4(s.x * 2. - 1., sy * 2. - 1., 0., 1.); }`
const SHEET_FS = `#version 300 es
precision highp float; in vec4 vSpot; in vec4 vCell; in float vDice, vFar; layout(location = 0) out vec4 o; layout(location = 1) out vec4 oTip;
void main(){ // a crack runs out from where it was struck
  float run = smoothstep(0., .16, vCell.y * 1.5 - vFar - vDice * .12), line = smoothstep(1.7, .2, vSpot.z) + .34 * exp(-vSpot.z * .16) * fract(vDice * 7.7), plate = floor(vDice * 63.) / 63.;
  o = vec4(vCell.x, min(line * run * .5, 1.), min(vSpot.w, 1.), 0.);
  oTip = vec4((vec2(fract(plate * 17.3), fract(plate * 41.9)) - .5) * run + .5, 0., 0.); }`
// The great crystal is thousands of copies of one blade. Each grows from its own birthday.
const BLADE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aShape; layout(location = 1) in vec3 aEdge; layout(location = 4) in vec4 aRoot; layout(location = 5) in vec4 aSize; layout(location = 6) in vec4 aLife;
${UBO}uniform vec4 uG[5]; out vec3 vP, vO, vE, vGrain, vN; out vec4 vWay; out float vFrost, vFade;
void main(){
  mat3 turn = mat3(uG[0].xyz, uG[1].xyz, uG[2].xyz); vec3 uAt = vec3(uG[0].w, uG[1].w, uG[2].w);
  float uUnit = uG[3].x, uLens = uG[3].y, uClock = uG[3].z, uReach = uG[3].w; vec2 uSink = uG[4].xy;
  float age = clamp((uClock - aLife.x) / aLife.y, 0., 1.), g = 1. - pow(1. - age, 2.2), broad = smoothstep(0., .9, age), l = aLife.z > .5 ? uReach * aSize.x : aSize.x * g, w = aSize.y * mix(.3, 1., broad), h = aSize.z * mix(.4, 1., broad);
  if (aLife.z > .5) { w *= smoothstep(0., 60., uReach) * .75 + .25; }
  float tip = max(l * .45, l - w * aSize.w), along = aShape.x < .5 ? 0. : aShape.x < 1.5 ? min(l * .5, tip * .8) : aShape.x < 2.5 ? tip : l;
  vec2 d = vec2(cos(aRoot.w), sin(aRoot.w)); vec3 p = vec3(aRoot.xy + d * along + vec2(-d.y, d.x) * aShape.y * w, aRoot.z + aShape.z * h + along * aLife.w);
  vO = p * .045; vE = aEdge; vFrost = 0.; vN = vec3(0.); vWay = vec4(0.); vGrain = vec3(aShape.y * w, along, fract(aLife.x * 7.13 + aRoot.x * 1.7 + aRoot.w));
  p = turn * p * uUnit; float q = 1. / (1. - p.z * uLens); vP = vec3(p.xy * q + uAt.xy, p.z + uAt.z); vec2 at = vP.xy;
  vFade = age <= 0. ? 0. : 1. - .97 * smoothstep(uSink.x, uSink.y, at.y); vec2 s = at / uView; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., ${DEPTH('vP.z')}, 1.);
}`
// The sheet, closing over the crystals. uScene (cropped to wall band uWallY) lies under it; uAlpha (or uScene.a) says where crystals are.
const coverFs = split => COMMON + `
in vec2 vS; out vec4 o; uniform sampler2D uSheet, uSheetTip, uLamp${split ? ', uAlpha' : ''}; uniform vec4 uRing[8];
vec3 air(vec2 p){
  float drift = uTime * .004, n = texture(uNoise, p * .0005 + vec2(drift * .3 + uWind * .012, drift)).r * .55 + texture(uNoise, p * .0013 + vec2(-drift * .5 + uWind * .02, drift * 1.7)).g * .3 + texture(uNoise, p * .0034 + vec2(drift, drift * 2.)).b * .15;
  vec2 lamp = (p - vec2(150., uTop * .1)) / vec2(330., 300.); float k = smoothstep(.26, .92, n * .8 + .55 * exp(-dot(lamp, lamp)) + .05);
  return mix(mix(vec3(.02, .085, .23), vec3(.27, .5, .8), k), mix(vec3(.07, .06, .27), vec3(.9, .56, .66), k), uDawn);
}
void main(){
  vec2 px = vS * uView, uv = vec2(vS.x, 1. - vS.y), one = 1. / uView, suv = vec2(uv.x, (uv.y - uSheetY.x) / uSheetY.y), sOne = vec2(one.x, one.y / uSheetY.y), wuv = vec2(uv.x, (uv.y - uWallY.x) / uWallY.y), fu = px / ${WIDTH}.; fu.y *= .5;
  vec4 sheet = texture(uSheet, suv), nz = texture(uNoise, px * .011), big = texture(uNoise, px * .0031), vein = texture(uBed, fu * 1.7 + .37);
  float land = smoothstep(uTop - 150., uTop + 6., px.y), feather = texture(uFrost, fu).r, fine = texture(uFrost, fu * 2.7 + .3).r, hoar = texture(uFrost, fu).g;
  // ice creeps in from the old ice around a crystal, feathers first. A crystal keeps the frost off itself.
  float crystal = ${split ? 'max(textureLod(uAlpha, uv, 0.).r, smoothstep(.05, .5, textureLod(uAlpha, uv, 3.2).r))' : 'max(textureLod(uScene, wuv, 0.).a, smoothstep(.05, .5, textureLod(uScene, wuv, 3.2).a))'};
  float lead = .2 + sheet.r * 1.25 - (.62 * (1. - smoothstep(.0, .62, sheet.b)) + .3 * nz.r + .3 * (1. - smoothstep(.05, .6, feather + .4 * fine))), ice = smoothstep(.0, .3, lead) * land;
  float quill = smoothstep(.04, .42, hoar) * .75 + .5 * smoothstep(.1, .5, texture(uFrost, fu * 2.3 + .21).g), brush = smoothstep(-.3, -.02, lead + .22 * quill) * (1. - smoothstep(.1, .7, lead)) * land * smoothstep(.0, .05, sheet.r);
  // its surface: slow swells, needles, the shoulder around a hole, and every cracked plate tipped its own way
  float up = textureLod(uSheet, suv + vec2(0., sOne.y * 5.), 1.5).r - textureLod(uSheet, suv - vec2(0., sOne.y * 5.), 1.5).r, across = textureLod(uSheet, suv + vec2(sOne.x * 5., 0.), 1.5).r - textureLod(uSheet, suv - vec2(sOne.x * 5., 0.), 1.5).r;
  vec2 tip = texture(uSheetTip, suv).rg - .5, need = vec2(feather - texture(uFrost, fu + vec2(.0018, 0.)).r, feather - texture(uFrost, fu + vec2(0., .0009)).r);
  vec2 lean = ((texture(uNoise, px * .0023).rg - .5) * .7 + (texture(uNoise, px.yx * .00193 + .4).gb - .5) * .6 + (nz.gb - .5) * .22 * (1. - .6 * crystal) + need * .35 * (1. - crystal) + tip * .5) * ice + vec2(-across, up) * .9 * (1. - .5 * crystal);
  vec3 n = normalize(vec3(lean, 1.)), v = toEye(vec3(px, 0.)), in_ = refract(-v, n, 1. / IOR); float nv = max(dot(n, v), .05);
  // clouds in the ice, frost on it
  float snow = smoothstep(.42, .75, big.r * .6 + nz.g * .4) * smoothstep(.55, 1., sheet.r);
  float cloud = ice * (vein.r * .5 + vein.b * .5 + vein.g * .22 + .2 * smoothstep(.12, .7, hoar) + .5 * snow + .3) * mix(1., .02, crystal), frost = brush * (.25 + 1.3 * quill) * mix(1., .02, crystal), white = 1. - exp(-1.05 * cloud - 1.5 * frost);
  float rough = clamp(.07 + .5 * white * (1. - crystal), 0., .7), thick = ice * (.35 + .65 * sheet.r);
  vec2 at = px + (in_.xy / -in_.z) * 26. * ice, auv = onScreen(at), awuv = vec2(auv.x, (auv.y - uWallY.x) / uWallY.y); vec4 under = textureLod(uScene, awuv, 0.); float underA = ${split ? 'textureLod(uAlpha, auv, 0.).r' : 'under.a'};
  vec3 col = mix(air(px), under.rgb, smoothstep(uTop - 170., uTop + 10., px.y)); white *= 1. - .95 * underA;
  // how much sky a spot sees: the ice around a hole takes some away. The rim on the sun's side shades it.
  float open = 1. - clamp((textureLod(uSheet, suv, 4.).r - sheet.r) * .9 + (textureLod(uSheet, suv, 2.5).r - sheet.r) * .5, 0., .7) * land, rim = 0.;
  for (int k = 1; k < 5; k++) rim = max(rim, (textureLod(uSheet, suv + vec2(-sOne.x * .8333, sOne.y * 1.0333) * float(k) * 6., 1.).r - sheet.r) - float(k) * .13);
  float shade = clouds(px); vec3 lit = sunAt(vec3(px, 0.)), sun = lit * (1. - .85 * smoothstep(.0, .3, rim) * land) * shade;
  vec3 dim = mix(vec3(1.), sun, .5) * mix(1., open, .75); col *= mix(vec3(1.), dim, land * mix(1., .45, underA));
  for (int i = 0; i < 8; i++) { vec4 r = uRing[i]; if (r.w <= 0.) continue; float d = length(px - r.xy) - r.z; col += exp(-d * d / 900.) * r.w * vec3(.4, .85, 1.) * (vein.r * .5 + vein.g * .2 + .05) * land * (1. - .7 * underA); }
  col *= exp(-vec3(.42, .08, .02) * thick * mix(1., .08, crystal));
  // light that came through the crystals wanders on in cloudy ice, and tints it
  vec3 wander = textureLod(uLamp, uv, 3.4).rgb * .5 + textureLod(uLamp, uv, 4.6).rgb * .5, tint = clamp(wander / max(dot(wander, vec3(.333)), .2), .25, 2.4);
  vec3 sky_ = skylight(n) * open, direct = uSun * max(dot(n, SUN), 0.) * sun, day = sky_ + direct; float occluded = open * (.4 + .6 * min(sun.g, 1.));
  col = mix(col, vec3(.52, .82, 1.) * (sky_ + direct * mix(vec3(1.), tint, .85)) * mix(vec3(1.), tint, .3) * 1.02, white);
  col = mix(col, vec3(.9, .96, 1.) * day * 1.25, clamp(sheet.g * 2. * smoothstep(.02, .25, sheet.r), 0., .92) * land * (1. - .45 * crystal));
  col += max(0., sheet.r - textureLod(uSheet, suv + vec2(-sOne.x, sOne.y) * 2.6, 0.).r) * uSun * 1.2 * shade * land;
  col = col * (1. - fresnel(nv) * ice) + min(sky(reflect(-v, n), rough), mix(vec3(1.5), vec3(60.), min(sun.g, 1.))) * mirror(nv, rough) * ice * occluded;
  // it runs into the shelf under a bank of blown snow
  float bank = smoothstep(60., -6., uFloor - px.y + 34. * (big.g - .5) + 16. * nz.r); col = mix(col, vec3(.78, .9, 1.) * day * (.68 + .45 * nz.g), bank * .75);
  o = vec4(col, .5 * smoothstep(uTop - 110., uTop - 260., px.y));
}`
// The shelf the wall stands on. uMarks remembers what fell: ice taken in, powder, cracks. uStain: its color.
const SHELF_VS = `#version 300 es
precision highp float; in vec2 aCorner; ${UBO}out vec3 vW;
void main(){ vW = vec3((aCorner.x * .5 + .5) * 1000. - 140., uFloor, (aCorner.y * .5 + .5) * ${SHELF}.); float w = 1. - vW.z / ${EYE}.; vec2 eye = vec2(${WIDTH / 2}., (uTop + uBoard) * .5), s = (eye * w + (vW.xy - eye)) / uView; gl_Position = vec4(s.x * 2. - w, w - s.y * 2., ${DEPTH('vW.z')} * w, w); }`
const shelfFs = split => COMMON + `
in vec3 vW; ${split ? 'layout(location = 0) out vec4 o; layout(location = 1) out vec4 oA;' : 'out vec4 o;'} uniform sampler2D uMarks, uStain, uTouch, uGlass;
float tall(vec2 p){ return 9. * texture(uNoise, p * .0021 + .2).r + 2.4 * texture(uNoise, p * .011).g; }
void main(){
  vec2 p = vW.xz, u = vec2(p.x / ${WIDTH}., p.y / ${SHELF}.), e = vec2(1. / 256., 1. / 110.); vec4 marks = texture(uMarks, u); vec3 v = toEye(vW);
  float feather = texture(uFrost, p * vec2(.0016, .0011)).r, hoar = texture(uFrost, p * vec2(.0016, .0011)).g, big = texture(uNoise, p * .0043 + .6).r, nz = texture(uNoise, p * .021).g;
  vec2 rise = vec2(texture(uMarks, u + vec2(e.x, 0.)).r - texture(uMarks, u - vec2(e.x, 0.)).r, texture(uMarks, u + vec2(0., e.y)).r - texture(uMarks, u - vec2(0., e.y)).r) * 1.6 + vec2(tall(p + vec2(3., 0.)) - tall(p - vec2(3., 0.)), tall(p + vec2(0., 3.)) - tall(p - vec2(0., 3.))) / 7. + (vec2(feather) - vec2(texture(uFrost, p * vec2(.0016, .0011) + vec2(.0015, 0.)).r, texture(uFrost, p * vec2(.0016, .0011) + vec2(0., .0015)).r)) * .25;
  vec3 n = normalize(vec3(-rise.x, -1., -rise.y)), in_ = refract(-v, n, 1. / IOR); float nv = max(dot(n, v), .05);
  float grain = texture(uNoise, p * .09).r, snow = clamp(smoothstep(75., 0., vW.z + 50. * (big - .5)) * .85 + smoothstep(.56, .78, big * .62 + nz * .22 + grain * .16 + .25 * (hoar - .3)) * .75 + .3 * hoar * smoothstep(.35, .6, big) + marks.g * (.35 + .7 * nz), 0., 1.), rough = clamp(.06 + .7 * snow, 0., 1.);
  // down through the ice, past the flaws at three depths
  vec3 deep = vec3(.018, .085, .17), sun = sunAt(vW) * clouds(vW.xy + vec2(0., vW.z)), day = daylight(n, sun);
  for (int i = 2; i >= 0; i--) { float d = i == 0 ? 7. : i == 1 ? 34. : 90.; vec2 q = p + in_.xz / max(in_.y, .2) * d; vec4 f = texture(uBed, q * vec2(.00105, .0008) * (1. + .35 * float(i)) + float(i) * .27); vec3 fade = exp(-vec3(.022, .006, .003) * d);
    float hurt = i == 0 ? texture(uBed, q * vec2(.0034, .0026)).r * smoothstep(.02, .5, texture(uMarks, vec2(q.x / ${WIDTH}., q.y / ${SHELF}.)).b) * 1.6 + f.r * .5 : f.r * .8;
    deep = mix(deep, vec3(.62, .86, 1.) * fade * day, clamp(hurt + f.g * .16 + f.b * .4, 0., .9)); if (i == 1) deep += texture(uStain, vec2(q.x / ${WIDTH}., q.y / ${SHELF}.)).rgb * day; }
  deep *= mix(vec3(1.), sun, .45);
  // it mirrors the wall above it
  vec3 r = reflect(-v, n), glass = sky(r, rough); if (r.z < -.02) { vec3 hit = vW + r * (vW.z / -r.z); glass = mix(glass, textureLod(uScene, onScreen(vec2(hit.x, max(hit.y, 0.))), max(rough * 6. + .012 * vW.z, uFine > .5 ? 0. : 1.)).rgb, smoothstep(-.02, -.12, r.z)); }
  vec2 guv = gl_FragCoord.xy / vec2(textureSize(uScene, 0)) + vec2(n.x, -n.z) * .05; guv.y /= uCrop.x;
  vec4 twin = textureLod(uGlass, guv, rough * 5.);
  float dark = texture(uTouch, u).r; vec3 col = mix(deep, vec3(.84, .92, 1.) * day, snow) * (1. - .7 * dark) * mix(.72, 1., smoothstep(0., 60., vW.z));
  col = col * (1. - fresnel(nv)) + glass * mirror(nv, rough) * (1. - .6 * dark) * (1. + 1.6 * (1. - snow)); // a film of melt makes it shinier than dry ice
  col = mix(col, twin.rgb / max(twin.a, .01), twin.a * (1. - snow) * min(.6, mirror(nv, rough).g * 7.));
  float outA = .55 * smoothstep(190., 340., vW.z);
  ${split ? 'o = vec4(col, 1.); oA = vec4(outA, 0., 0., 0.);' : 'o = vec4(col, outA);'}
}`
// Only what stands on or behind the shelf matters, not how it looks
const FLOOR_FS = `#version 300 es
precision highp float; layout(location = 0) out vec4 o; layout(location = 1) out vec4 oA; void main(){ o = oA = vec4(0.); }`
const copyFs = split => `#version 300 es
precision highp float; in vec2 vS; ${UBO}uniform sampler2D uScene${split ? ', uAlpha' : ''}; uniform float uKeep;
${split ? 'layout(location = 0) out vec4 o; layout(location = 1) out vec4 oA;' : 'out vec4 o;'}
void main(){ vec2 uv = vec2(vS.x, 1. - vS.y); ${split ? 'o = vec4(texture(uScene, uv).rgb, 1.); oA = vec4(uKeep < .5 ? 0. : uKeep < 1.5 ? .5 * smoothstep(uTop - 110., uTop - 260., vS.y * uView.y) : texture(uAlpha, uv).r, 0., 0., 0.);' : 'o = texture(uScene, uv) * vec4(1., 1., 1., min(uKeep, 1.));'} }`
const DECAY_FS = `#version 300 es
precision highp float; out vec4 o; void main(){ o = vec4(0.); }`
// The eye: shake, glow of the brightest glints, and a tone curve that leaves colors their hue (Khronos PBR Neutral)
const eyeFs = split => `#version 300 es
precision highp float; in vec2 vS; out vec4 o; ${UBO}uniform sampler2D uScene, uNoise${split ? ', uAlpha' : ''};
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 uv = vec2(vS.x, 1. - vS.y) + vec2(uShake.x, -uShake.y) / uView; vec4 at = texture(uScene, uv); vec3 c = at.rgb; vec2 px = vS * uView;
  // out of focus: far arms, small crystals drifting behind, the front of the shelf, and shards flying at us
  if (uFine > .5) { float a0 = ${split ? 'texture(uAlpha, uv).r' : 'at.a'}, blur = max(a0, ${split ? 'textureLod(uAlpha, uv, 3.).r' : 'textureLod(uScene, uv, 3.).a'} * .8); if (blur > .03) { float all = 1., lod = blur * 1.6; for (int k = 0; k < 12; k++) { float a = float(k) * 2.39996, r = sqrt((float(k) + .7) / 12.) * blur * 8.; vec2 p_ = uv + vec2(cos(a), sin(a)) * r / uView; vec4 t = textureLod(uScene, p_, lod); float ta = ${split ? 'textureLod(uAlpha, p_, lod).r' : 't.a'}; float w = clamp(ta * 12. + (1. - a0) * .15, .05, 1.); c += t.rgb * w; all += w; } c /= all; } }
  c += (max(textureLod(uScene, uv, 3.).rgb - .75, 0.) * .3 + max(textureLod(uScene, uv, 5.).rgb - .6, 0.) * .35);
  // shafts of sun in the cold air
  if (uFine > .5) { vec2 q = px - vec2(-90., -190.); float a = atan(q.x, q.y), ray = smoothstep(.42, .8, texture(uNoise, vec2(a * 1.15 + uTime * .0035 + uWind * .004, .37 + uTime * .0012)).r * .65 + texture(uNoise, vec2(a * 3.1 - uTime * .005, .71)).g * .35); c += ray * uSun * .34 * exp(-length(q) / 620.) * smoothstep(uTop + 60., uTop - 200., px.y); }
  for (int k = 0; k < 2; k++) { float z = float(k) + 1.; vec2 q = px / (74. * z) + vec2(sin(uTime * .3 + z) * .3 - uWind * (1.1 / z), -uTime * (.42 / z)), f = floor(q); float r = hash(f + z * 17.); vec2 at = vec2(hash(f + 3.1), hash(f + 7.7)) * .7 + .15; if (r > .74) c += .3 * smoothstep(1.4 * z + .8, 0., length(fract(q) - at) * 74. * z) * smoothstep(uTop + 60., uTop - 120., px.y); }
  // while the world stands still, only the board keeps its color
  if (uCalm > 0.) { float out_ = smoothstep(-20., 130., max(uTop - px.y, px.y - uBoard)); c = mix(c, dot(c, vec3(.25, .6, .15)) * vec3(.5, .74, 1.2), uCalm * mix(.12, .8, out_)); c *= 1. - .42 * uCalm * smoothstep(.45, 1.05, length((px - vec2(360., (uTop + uBoard) * .5)) / vec2(620., 900.))); }
  c *= 1.12; float low = min(c.r, min(c.g, c.b)), off = low < .08 ? low - 6.25 * low * low : .04; c -= off; float top = max(c.r, max(c.g, c.b));
  if (top > .76) { float d = .24, to = 1. - d * d / (top + d - .76); c *= to / top; c = mix(c, vec3(to), 1. - 1. / (.15 * (top - to) + 1.)); }
  o = vec4(mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)) + (hash(px) - .5) / 255., 1.);
}`
const DUST_VS = `#version 300 es
layout(location = 0) in vec4 aDot; layout(location = 1) in vec4 aInk; uniform vec4 uDust; out vec4 vInk; out float vSoft; void main(){ vInk = aInk; vSoft = aDot.w; vec2 s = aDot.xy / uDust.xy; gl_Position = vec4(s.x*2.-1., (1.-s.y*2.) * uDust.w, -1., 1.); gl_PointSize = aDot.z * uDust.z; }`
const DUST_FS = `#version 300 es
precision highp float; in vec4 vInk; in float vSoft; out vec4 o; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = length(p); if (vSoft > 1.5) { o = vInk * pow(max(0., 1. - d * d), 1.5); return; } float a = mix(smoothstep(.55, 0., d), pow(max(0., 1. - d), 1.6), vSoft) * vInk.a; o = vec4(vInk.rgb * a, a * .55); }`

// Light in the air: beams. kind 0 white-hot, 1 split into colors, 2 a shaft of sun, 3 a small rainbow, 4 a glint
const BEAM_VS = `#version 300 es
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aInk; uniform vec2 uSpan; out vec4 vInk; out vec2 vU; void main(){ vInk = aInk; vU = aAt.zw; vec2 s = aAt.xy / uSpan; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`
const BEAM_FS = `#version 300 es
precision highp float; in vec4 vInk; in vec2 vU; out vec4 o;
vec3 rainbow(float t){ return clamp(vec3(1.4 - abs(t - .1) * 4.2, 1.35 - abs(t - .45) * 4., 1.4 - abs(t - .85) * 3.6), 0., 1.3); }
void main(){
  float v = vU.y, u = fract(vU.x), kind = floor(vInk.a + .5), d = v * v; vec3 c;
  if (kind == 1.) { float t = v * .5 + .5; c = rainbow(t) * exp(-d * 3.2) * 1.5 + vec3(1., .98, .94) * exp(-d * 60.) * 1.6; }
  else if (kind == 2.) c = vInk.rgb * (1. - d) * (1. - d) * smoothstep(0., .5, u);
  else if (kind == 3.) c = rainbow(v * .5 + .5) * (1. - d) * smoothstep(1., .2, u) * smoothstep(0., .15, u);
  else if (kind == 4.) c = vInk.rgb * (1. - d) * pow(1. - abs(u * 2. - 1.), 3.);
  else c = vInk.rgb * (exp(-d * 5.) * .32 + exp(-d * 90.) * 2.2) * (1. - d);
  o = vec4(c * (kind == 0. || kind > 1.5 ? 1. : vInk.r), 0.);
}`

// Sunlight through the crystals in the wall, as it lands on the deep ice behind: first their shade, then every facet throws its own patch, bent toward the thick side
const GLOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 2) in vec3 aNormal; ${UBO}uniform vec4 uX[4]; out float vLit;
void main(){ mat3 turn = mat3(uX[0].xyz, uX[1].xyz, uX[2].xyz); vec3 p = turn * (aPos * 2.) * uX[2].w, n = turn * aNormal; vec2 at = p.xy + vec2(uX[0].w, uX[1].w) + vec2(.8333, 1.0333) * (p.z + 26.) - uX[3].w * n.xy / max(abs(n.z), .35) * 13.; vLit = max(n.z, 0.); vec2 s = at / uView; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`
const GLOW_FS = `#version 300 es
precision highp float; in float vLit; uniform vec4 uX[4]; out vec4 o; void main(){ o = vec4(uX[3].rgb * mix(1., vLit, uX[3].w), 1.); }`
// ... and through what flies: its color, and how far out it is
const CAST_FS = `#version 300 es
precision highp float; in vec3 vP, vO, vE, vGrain, vN; in vec4 vWay; in float vFrost, vFade; uniform vec3 uInk; out vec4 o; void main(){ o = vec4(mix(uInk, vec3(.6, .74, .84), vWay.z), clamp(vP.z / 700., 0., 1.)); }`
const PIECE_CAST_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; uniform vec4 uX[4]; out vec3 vP, vO, vE, vGrain, vN; out vec4 vWay; out float vFrost, vFade;
void main(){ vP = mat3(uX[0].xyz, uX[1].xyz, uX[2].xyz) * (aPos * 2.) * uX[3].y + vec3(uX[0].w, uX[1].w, uX[2].w); vO = vE = vGrain = vN = vec3(0.); vWay = vec4(0.); vFrost = vFade = 0.; vec2 c = (vP.xy + vec2(.8333, 1.0333) * vP.z) / vec2(${CAST}.); gl_Position = vec4(c * 2. - 1., 0., 1.); }`
// Pieces as the shelf mirrors them. Soft and small, so simple light will do.
const MIRROR_FS = COMMON + `
in vec3 vP, vO, vE, vGrain, vN; in vec4 vWay; in float vFrost, vFade; uniform vec3 uBody; out vec4 o;
void main(){ if (vFade < .99) discard; vec3 g = dot(vN, vN) > .25 ? vN : cross(dFdx(vP), dFdy(vP)), n = normalize((g.z < 0. ? -g : g) + vec3(0., 0., 1e-9)); o = vec4(mix(uBody, vec3(.66, .84, 1.), vWay.z) * daylight(n, vec3(1.)) + sky(reflect(-toEye(vP), n), .2) * .06, 1.); }`

for (const i of ICE) { const most = Math.max(...i.body); i.pass = i.body.map(c => 0.12 + 0.88 * (c / most) ** 0.6); i.pass0 = i.pass.map(c => c * 0.4); i.pass1 = i.pass.map(c => c * 0.55) }
// The colors of dust and stains
const TINTS = ICE.map(i => i.body)
// Column-major rotation: tilt around x, then y, then spin around z
function turnMatrix(x, y, z) {
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z)
  return [c * e, a * f + b * d * e, b * f - a * d * e, -c * f, a * e - b * d * f, b * e + a * d * f, d, -b * c, a * c]
}
// ... and that turned further, by `angle` around an axis lying in the screen in direction `way`
function asMatrix([x, y, z, w]) { return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)] }
function times(a, b) {
  return [
    a[0] * b[0] + a[3] * b[1] + a[6] * b[2], a[1] * b[0] + a[4] * b[1] + a[7] * b[2], a[2] * b[0] + a[5] * b[1] + a[8] * b[2],
    a[0] * b[3] + a[3] * b[4] + a[6] * b[5], a[1] * b[3] + a[4] * b[4] + a[7] * b[5], a[2] * b[3] + a[5] * b[4] + a[8] * b[5],
    a[0] * b[6] + a[3] * b[7] + a[6] * b[8], a[1] * b[6] + a[4] * b[7] + a[7] * b[8], a[2] * b[6] + a[5] * b[7] + a[8] * b[8],
  ]
}
function rolled(m, way, angle) {
  const x = Math.cos(way), y = Math.sin(way), c = Math.cos(angle), s = Math.sin(angle), k = 1 - c
  const r0 = c + x * x * k, r1 = x * y * k, r2 = -y * s, r4 = c + y * y * k, r5 = x * s, r6 = y * s, r7 = -x * s
  return [
    r0 * m[0] + r1 * m[1] + r6 * m[2], r1 * m[0] + r4 * m[1] + r7 * m[2], r2 * m[0] + r5 * m[1] + c * m[2],
    r0 * m[3] + r1 * m[4] + r6 * m[5], r1 * m[3] + r4 * m[4] + r7 * m[5], r2 * m[3] + r5 * m[4] + c * m[5],
    r0 * m[6] + r1 * m[7] + r6 * m[8], r1 * m[6] + r4 * m[7] + r7 * m[8], r2 * m[6] + r5 * m[7] + c * m[8],
  ]
}

function makeRenderer(canvas, frost, random) {
  const keepCanvas = /[?&]rec(?:=|&|$)/.test(location.search)
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: keepCanvas, powerPreference: 'high-performance' })
  if (!gl) throw Error('This browser has no WebGL 2')
  const hasFloat = !!gl.getExtension('EXT_color_buffer_float')
  if (!hasFloat && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('This device can’t draw the ice')
  gl.getExtension('KHR_parallel_shader_compile')

  // Check whether R11F_G11F_B10F is renderable and multisampled with MRT R8 + D16
  let useR11F = false
  if (hasFloat) {
    const samples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)
    if (samples && samples.length && samples[0] >= 2) {
      const n = Math.min(4, samples[0]), f = gl.createFramebuffer(), c0 = gl.createRenderbuffer(), c1 = gl.createRenderbuffer(), dp = gl.createRenderbuffer(), t = gl.createTexture(), f2 = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, f)
      gl.bindRenderbuffer(gl.RENDERBUFFER, c0); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.R11F_G11F_B10F, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c0)
      gl.bindRenderbuffer(gl.RENDERBUFFER, c1); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.R8, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.RENDERBUFFER, c1)
      gl.bindRenderbuffer(gl.RENDERBUFFER, dp); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT16, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dp)
      const ok1 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, 4, 4, 0, gl.RGB, gl.HALF_FLOAT, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      const ok2 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
      useR11F = ok1 && ok2
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null)
      gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteRenderbuffer(c0); gl.deleteRenderbuffer(c1); gl.deleteRenderbuffer(dp); gl.deleteTexture(t)
    }
  }
  const HDR_FMT = useR11F ? gl.R11F_G11F_B10F : gl.RGBA16F
  const HDR_SRC = useR11F ? gl.RGB : gl.RGBA

  // Texture units: uMarks/uSheetTip share 8, uRelics/uAlpha share 13, uBackDepth uses 15
  const samplers = { uNoise: 0, uFrost: 1, uBed: 2, uScene: 3, uBack: 4, uEnv: 5, uSheet: 6, uCast: 7, uMarks: 8, uSheetTip: 8, uStain: 9, uTouch: 10, uMoves: 11, uLamp: 12, uRelics: 13, uAlpha: 13, uGlass: 14, uBackDepth: 15 }, SPARE = 15

  // Start all unique shader compiles and program links up front without querying status yet
  const shaderCache = new Map()
  const compile = (type, src) => {
    let s = shaderCache.get(src)
    if (!s) { s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); shaderCache.set(src, s) }
    return s
  }
  const programs = []
  const link = (vsSrc, fsSrc, names = []) => {
    const p = gl.createProgram(), vs = compile(gl.VERTEX_SHADER, vsSrc), fs = compile(gl.FRAGMENT_SHADER, fsSrc)
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.bindAttribLocation(p, 0, 'aCorner'); gl.linkProgram(p)
    const prog = { p, vs, fs, names, ready: false, mat: null }; programs.push(prog); return prog
  }
  const bedProg = link(SCREEN_VS, BED_FS)
  const skyProg = link(SCREEN_VS, SKY_FS, ['uFace', 'uRough'])
  const SOLID_FS = solidFs(useR11F), COVER_FS = coverFs(useR11F), SHELF_FS = shelfFs(useR11F), COPY_FS = copyFs(useR11F), EYE_FS = eyeFs(useR11F)
  const deepProgram = link(SCREEN_VS, DEEP_FS)
  const glow = link(GLOW_VS, GLOW_FS, ['uX'])
  const sheetProgram = link(SHEET_VS, SHEET_FS, ['uCells'])
  const cover = link(SCREEN_VS, COVER_FS, ['uRing'])
  const shelf = link(SHELF_VS, SHELF_FS)
  const floorOnly = link(SHELF_VS, FLOOR_FS)
  const copy = link(SCREEN_VS, COPY_FS, ['uKeep'])
  const decayProg = link(SCREEN_VS, DECAY_FS)
  const eye = link(SCREEN_VS, EYE_FS)
  const dust = link(DUST_VS, DUST_FS, ['uDust'])
  const beam = link(BEAM_VS, BEAM_FS, ['uSpan'])
  const pair = (vs, flies, vn, sharedP) => ({
    front: link(vs, SOLID_FS, sharedP ? ['uMat', 'uP[0]'] : [...vn, 'uMat', 'uP[4]']),
    back: link(vs, BACK_FS, sharedP ? ['uP[0]'] : vn),
    ...(flies && { cast: link(vs, CAST_FS, [...vn, 'uInk']), mirror: link(vs, MIRROR_FS, [...vn, 'uBody']) }),
  })
  const piece = pair(PIECE_VS, false, null, true)
  const blade = pair(BLADE_VS, false, ['uG'])
  const plate = pair(PLATE_VS, true, ['uFly'])
  const chunk = pair(CHUNK_VS, true, ['uFly', 'uMiddles'])
  const shard = pair(SHARD_VS, true, ['uFly'])
  const pieceCast = link(PIECE_CAST_VS, CAST_FS, ['uX', 'uInk'])

  // Tracked GL state to eliminate redundant calls
  let curProg = null, curVAO = null, curFBO = null, activeSlot = -1, vpW = 0, vpH = 0
  let depthOn = false, cullOn = false, blendOn = false, frontFaceMode = gl.CCW, depthFn = gl.LESS, cullFaceMode = gl.BACK
  let blendSrc = gl.ONE, blendDst = gl.ZERO, blendEq = gl.FUNC_ADD
  const boundTex = new Array(16).fill(undefined)
  const select = slot => { if (activeSlot !== slot) { gl.activeTexture(gl.TEXTURE0 + slot); activeSlot = slot } }
  const bind = (slot, t, kind = gl.TEXTURE_2D) => {
    if (kind === gl.TEXTURE_2D && boundTex[slot] === t) return
    select(slot); gl.bindTexture(kind, t)
    if (kind === gl.TEXTURE_2D) boundTex[slot] = t
  }
  const bindVAO = v => { if (curVAO !== v) { gl.bindVertexArray(v); curVAO = v } }
  const bindFBO = f => { if (curFBO !== f) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); curFBO = f } }
  const viewport = (w, h) => { if (vpW !== w || vpH !== h) { gl.viewport(0, 0, w, h); vpW = w; vpH = h } }
  const setDepth = on => { if (depthOn !== on) { on ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST); depthOn = on } }
  const setCull = on => { if (cullOn !== on) { on ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE); cullOn = on } }
  const setBlend = on => { if (blendOn !== on) { on ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); blendOn = on } }
  const setFront = m => { if (frontFaceMode !== m) { gl.frontFace(m); frontFaceMode = m } }
  const setDepthFn = fn => { if (depthFn !== fn) { gl.depthFunc(fn); depthFn = fn } }
  const setCullMode = m => { if (cullFaceMode !== m) { gl.cullFace(m); cullFaceMode = m } }
  const setBlendFunc = (s, d) => { if (blendSrc !== s || blendDst !== d) { gl.blendFunc(s, d); blendSrc = s; blendDst = d } }
  const setBlendEq = e => { if (blendEq !== e) { gl.blendEquation(e); blendEq = e } }

  const finishProg = prog => {
    if (prog.ready) return
    if (!gl.getProgramParameter(prog.p, gl.LINK_STATUS)) {
      for (const s of [prog.vs, prog.fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
      throw Error(gl.getProgramInfoLog(prog.p))
    }
    const bi = gl.getUniformBlockIndex(prog.p, 'Common')
    if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(prog.p, bi, 0)
    gl.useProgram(prog.p); curProg = prog
    for (const n in samplers) { const loc = gl.getUniformLocation(prog.p, n); if (loc !== null) gl.uniform1i(loc, samplers[n]) }
    for (const n of prog.names) prog[n === 'uP[0]' ? 'uP0' : n === 'uP[4]' ? 'uOpt' : n] = gl.getUniformLocation(prog.p, n)
    prog.ready = true
  }
  const useProg = prog => {
    if (!prog.ready) finishProg(prog)
    else if (curProg !== prog) { gl.useProgram(prog.p); curProg = prog }
  }

  // Common UBO (112 bytes, std140)
  const commonData = new Float32Array(28), commonUBO = gl.createBuffer()
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, commonUBO)
  gl.bufferData(gl.UNIFORM_BUFFER, commonData.byteLength, gl.DYNAMIC_DRAW)

  const texture = (slot, wrapS, min = gl.LINEAR, mag = gl.LINEAR, wrapT = wrapS) => {
    const t = gl.createTexture(); bind(slot, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag)
    return t
  }
  const MIPS = gl.LINEAR_MIPMAP_LINEAR
  // Every level of a chain is a pass of its own, many times a frame: none is made that no shader reads.
  const deepest = (t, level) => { bind(SPARE, t); select(SPARE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, level); return t }
  // Sampler object for uBack (slot 4) so scene textures can be read as NEAREST + CLAMP_TO_EDGE
  const backSampler = gl.createSampler()
  gl.samplerParameteri(backSampler, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.samplerParameteri(backSampler, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.samplerParameteri(backSampler, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.samplerParameteri(backSampler, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.bindSampler(4, backSampler)

  // Noise texture: draw the exact same 64*64*4 random numbers in the exact same order, then filter in a flat loop
  texture(0, gl.REPEAT)
  {
    const s = 64, small = new Float32Array(s * s * 4), n = new Uint8Array(s * s * 4)
    for (let i = 0; i < small.length; i++) small[i] = random()
    const ix16 = new Int32Array(s), ix16n = new Int32Array(s), fx16 = new Float32Array(s)
    const ix8 = new Int32Array(s), ix8n = new Int32Array(s), fx8 = new Float32Array(s)
    const ix4 = new Int32Array(s), ix4n = new Int32Array(s), fx4 = new Float32Array(s)
    const prep = (step, ia, ib, f) => { const m = s / step; for (let i = 0; i < s; i++) { const v = i / step, a = v | 0, t = v - a; ia[i] = (a % m) * step * 4; ib[i] = ((a + 1) % m) * step * 4; f[i] = t * t * (3 - 2 * t) } }
    prep(16, ix16, ix16n, fx16); prep(8, ix8, ix8n, fx8); prep(4, ix4, ix4n, fx4)
    for (let y = 0; y < s; y++) {
      const r16a = ix16[y] * s, r16b = ix16n[y] * s, g16 = fx16[y]
      const r8a = ix8[y] * s, r8b = ix8n[y] * s, g8 = fx8[y]
      const r4a = ix4[y] * s, r4b = ix4n[y] * s, g4 = fx4[y]
      for (let x = 0; x < s; x++) {
        const x16a = ix16[x], x16b = ix16n[x], f16 = fx16[x]
        const x8a = ix8[x], x8b = ix8n[x], f8 = fx8[x]
        const x4a = ix4[x], x4b = ix4n[x], f4 = fx4[x]
        const dst = (y * s + x) * 4
        for (let c = 0; c < 4; c++) {
          const v16a = small[r16a + x16a + c], v16b = small[r16a + x16b + c], v16c = small[r16b + x16a + c], v16d = small[r16b + x16b + c]
          const v8a = small[r8a + x8a + c], v8b = small[r8a + x8b + c], v8c = small[r8b + x8a + c], v8d = small[r8b + x8b + c]
          const v4a = small[r4a + x4a + c], v4b = small[r4a + x4b + c], v4c = small[r4b + x4a + c], v4d = small[r4b + x4b + c]
          const s16 = (v16a + (v16b - v16a) * f16) * (1 - g16) + (v16c + (v16d - v16c) * f16) * g16
          const s8 = (v8a + (v8b - v8a) * f8) * (1 - g8) + (v8c + (v8d - v8c) * f8) * g8
          const s4 = (v4a + (v4b - v4a) * f4) * (1 - g4) + (v4c + (v4d - v4c) * f4) * g4
          n[dst + c] = (0.55 * s16 + 0.3 * s8 + 0.15 * s4) * 255
        }
      }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, s, s, 0, gl.RGBA, gl.UNSIGNED_BYTE, n)
  }

  // Upload frost as RG8 (only .r and .g are read) and GPU-downsample to 1024x2048
  const frostTex = texture(1, gl.MIRRORED_REPEAT, MIPS)
  {
    const fw = 1024, fh = 2048
    if (frost.width > fw || frost.height > fh) {
      const tmp = texture(SPARE, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, frost)
      bind(1, frostTex); select(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, fw, fh, 0, gl.RG, gl.UNSIGNED_BYTE, null)
      const f0 = gl.createFramebuffer(), f1 = gl.createFramebuffer()
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f0); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tmp, 0)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f1); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, frostTex, 0)
      gl.blitFramebuffer(0, 0, frost.width, frost.height, 0, 0, fw, fh, gl.COLOR_BUFFER_BIT, gl.LINEAR)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); curFBO = null
      gl.deleteFramebuffer(f0); gl.deleteFramebuffer(f1); bind(SPARE, null); gl.deleteTexture(tmp)
      bind(1, frostTex); select(1); gl.generateMipmap(gl.TEXTURE_2D)
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, frost); gl.generateMipmap(gl.TEXTURE_2D)
    }
  }

  const screenArray = gl.createVertexArray(); bindVAO(screenArray); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const fill = () => { bindVAO(screenArray); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
  const layout = (stride, parts) => { let o = 0; for (const [slot, n, each] of parts) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, n, gl.FLOAT, false, stride * 4, o * 4); if (each) gl.vertexAttribDivisor(slot, 1); o += n } }
  const dustArray = gl.createVertexArray(), dustBuffer = gl.createBuffer(); let dustCap = 4096
  bindVAO(dustArray); gl.bindBuffer(gl.ARRAY_BUFFER, dustBuffer); gl.bufferData(gl.ARRAY_BUFFER, dustCap * 4, gl.STREAM_DRAW); layout(8, [[0, 4], [1, 4]])
  const frameOf = (t, kind = gl.TEXTURE_2D, level = 0) => { const f = gl.createFramebuffer(); bindFBO(f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, kind, t, level); return f }

  // Small maps: sun cast (RGBA8), glow (R11F), mirror glass (cropped RGBA16F), marks/stain (RGBA16F for smooth decay), touch (R8)
  const Z4 = new Float32Array([0, 0, 0, 0]), Z1 = new Float32Array([0]), O1 = new Float32Array([1]), O4 = new Float32Array([1, 1, 1, 1])
  const CAST_CLR = new Float32Array([1, 1, 1, 0]), SHEET_CLR = new Float32Array([1, 0, 0.9, 0]), TIP_CLR = new Float32Array([0.5, 0.5, 0, 0])
  const map = (w, h, min, ifmt = gl.RGBA8, fmt = gl.RGBA, type = gl.UNSIGNED_BYTE) => {
    const t = texture(SPARE, gl.CLAMP_TO_EDGE, min); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null)
    const frame = frameOf(t); gl.clearBufferfv(gl.COLOR, 0, Z4); return { t, frame, w, h }
  }
  const GLASS_H = 260, GLASS_FRAC = GLASS_H / 780
  const castMap = map(512, 850, MIPS, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE)
  const glowMap = map(360, 780, MIPS, HDR_FMT, HDR_SRC, gl.HALF_FLOAT)
  const glassMap = map(360, GLASS_H, MIPS, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)
  const marks = map(512, 242, gl.LINEAR, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)
  const stain = map(256, 121, gl.LINEAR, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)
  const touch = map(512, 242, gl.LINEAR, gl.R8, gl.RED, gl.UNSIGNED_BYTE)
  deepest(castMap.t, 4); deepest(glowMap.t, 5); deepest(glassMap.t, 5)
  const glassDepth = gl.createRenderbuffer(); bindFBO(glassMap.frame); gl.bindRenderbuffer(gl.RENDERBUFFER, glassDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, glassMap.w, glassMap.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, glassDepth)
  const relics = texture(SPARE, gl.CLAMP_TO_EDGE, MIPS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  const moves = texture(SPARE, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, SLOTS * 3, ROWS)

  // Bake bed (720x1440 RGBA8) and sky env cubemap (128x128x6 RGBA16F) while the runtime programs compile in parallel
  {
    const w = 720, h = 1440, bed = texture(SPARE, gl.MIRRORED_REPEAT, MIPS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    const f = frameOf(bed); viewport(w, h); useProg(bedProg); fill(); bindFBO(null); gl.deleteFramebuffer(f); gl.generateMipmap(gl.TEXTURE_2D); bind(SPARE, null); bind(2, bed)
    gl.deleteProgram(bedProg.p); gl.deleteShader(bedProg.fs)
  }
  {
    const size = 128, levels = 6, env = gl.createTexture(); bind(SPARE, env, gl.TEXTURE_CUBE_MAP); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, levels, gl.RGBA16F, size, size); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, MIPS)
    useProg(skyProg); const f = gl.createFramebuffer(); bindFBO(f)
    for (let l = 0; l < levels; l++) for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, env, l); viewport(size >> l, size >> l); gl.uniform1f(skyProg.uFace, i); gl.uniform1f(skyProg.uRough, l / (levels - 1)); fill() }
    bindFBO(null); gl.deleteFramebuffer(f); bind(SPARE, null, gl.TEXTURE_CUBE_MAP); bind(5, env, gl.TEXTURE_CUBE_MAP)
    gl.deleteProgram(skyProg.p); gl.deleteShader(skyProg.fs)
  }

  // Scene targets: scenes[0..1] full-screen with mips, scenes[2] + wallAlpha pixel-aligned cropped to visible wall band
  const scenes = [texture(SPARE, gl.MIRRORED_REPEAT, MIPS), texture(SPARE, gl.MIRRORED_REPEAT, MIPS), texture(SPARE, gl.MIRRORED_REPEAT, useR11F ? gl.LINEAR : MIPS, gl.LINEAR, gl.CLAMP_TO_EDGE)]
  const wallAlpha = useR11F ? texture(SPARE, gl.MIRRORED_REPEAT, MIPS) : null
  const dofAlpha = useR11F ? texture(SPARE, gl.MIRRORED_REPEAT, MIPS) : null
  const backDepthTex = texture(SPARE, gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST)
  const sheetTexture = texture(SPARE, gl.CLAMP_TO_EDGE, MIPS)
  const sheetTip = texture(SPARE, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR)
  deepest(scenes[0], 6); deepest(scenes[1], 6); deepest(sheetTexture, 4); if (useR11F) { deepest(wallAlpha, 4); deepest(dofAlpha, 3) } else deepest(scenes[2], 4)
  const sceneFrames = scenes.map(() => gl.createFramebuffer())
  const wallAlphaFrame = useR11F ? gl.createFramebuffer() : null
  const dofAlphaFrame = useR11F ? gl.createFramebuffer() : null
  const backFrames = [gl.createFramebuffer(), gl.createFramebuffer()]
  const sheetFrame = gl.createFramebuffer()
  const layerFrame = gl.createFramebuffer(), layerColor = gl.createRenderbuffer(), layerAlpha = useR11F ? gl.createRenderbuffer() : null, layerDepth = gl.createRenderbuffer()
  bind(SPARE, null); bind(6, sheetTexture); bind(7, castMap.t); bind(8, marks.t); bind(9, stain.t); bind(10, touch.t); bind(11, moves); bind(12, glowMap.t); bind(13, relics); bind(14, glassMap.t)

  let height = 1560, scale = 1, before = 0, wide = 4
  let sheetPy0 = -1, sheetPy1 = -1, sheetW = 1, sheetH = 1, wallPy0 = -1, wallPy1 = -1, wallH = 1
  let wallValid = false, glowValid = false, sheetValid = false, castClean = false, glassClean = false, touchEmpty = true, marksLive = 0, stainLive = 0
  // fine 2: everything. 1: the lean way for phones, with one layer less: broken ice bends only what it is seen against, as if it were thin,
  // splinters cast no shadow, nothing is out of focus, and what changes slowly is repainted less often.
  const api = { fine: 2, painted: 0 }

  // Finishes every program, so that none holds up the game when it is first needed
  api.warm = () => programs.forEach(finishProg)
  // Things frozen deep in the wall, downsampled 2x to 512x512 on GPU (DEEP_FS samples with +1.3 LOD bias)
  api.bury = picture => {
    const rw = picture.width > 512 ? picture.width >> 1 : picture.width, rh = picture.height > 512 ? picture.height >> 1 : picture.height
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    if (rw < picture.width) {
      const tmp = texture(SPARE, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      bind(13, relics); select(13); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      const f0 = gl.createFramebuffer(), f1 = gl.createFramebuffer()
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f0); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tmp, 0)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f1); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, relics, 0)
      gl.blitFramebuffer(0, 0, picture.width, picture.height, 0, 0, rw, rh, gl.COLOR_BUFFER_BIT, gl.LINEAR)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); curFBO = null
      gl.deleteFramebuffer(f0); gl.deleteFramebuffer(f1); bind(SPARE, null); gl.deleteTexture(tmp)
      bind(13, relics); select(13); gl.generateMipmap(gl.TEXTURE_2D)
    } else {
      bind(13, relics); select(13); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D)
    }
    wallValid = false
  }

  // All crystal meshes live in one shared VAO + growable VBO (20 bytes/vertex), cutting bindVertexArray to once per batch
  const CRYSTAL_STRIDE = 20
  const crystalVAO = gl.createVertexArray(); let crystalVBO = gl.createBuffer(), crystalCap = 340000, crystalTop = 0
  const freeBlocks = []
  const bindCrystalLayout = buf => {
    bindVAO(crystalVAO); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, CRYSTAL_STRIDE, 0)
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.SHORT, true, CRYSTAL_STRIDE, 6)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, CRYSTAL_STRIDE, 12)
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, CRYSTAL_STRIDE, 16)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, crystalVBO); gl.bufferData(gl.ARRAY_BUFFER, crystalCap * CRYSTAL_STRIDE, gl.STATIC_DRAW)
  bindCrystalLayout(crystalVBO)
  const allocVerts = count => {
    let best = -1
    for (let i = 0; i < freeBlocks.length; i++) if (freeBlocks[i].cap >= count && (best < 0 || freeBlocks[i].cap < freeBlocks[best].cap)) best = i
    if (best >= 0) {
      const b = freeBlocks[best], first = b.first
      if (b.cap - count >= 64) { b.first += count; b.cap -= count; return { first, cap: count } }
      freeBlocks.splice(best, 1); return { first, cap: b.cap }
    }
    const first = crystalTop, need = first + count
    if (need > crystalCap) {
      let next = crystalCap; while (next < need) next += 32768
      const nb = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, next * CRYSTAL_STRIDE, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, null)
      if (crystalTop) { gl.bindBuffer(gl.COPY_WRITE_BUFFER, nb); gl.bindBuffer(gl.COPY_READ_BUFFER, crystalVBO); gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, crystalTop * CRYSTAL_STRIDE); gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null) }
      gl.deleteBuffer(crystalVBO); crystalVBO = nb; crystalCap = next
      bindCrystalLayout(nb)
    }
    crystalTop = need; return { first, cap: count }
  }
  let packBuf = new ArrayBuffer(32768 * CRYSTAL_STRIDE), packI16 = new Int16Array(packBuf), packU8 = new Uint8Array(packBuf)
  const ensurePack = bytes => { if (bytes > packBuf.byteLength) { packBuf = new ArrayBuffer(bytes); packI16 = new Int16Array(packBuf); packU8 = new Uint8Array(packBuf) } }
  api.load = ({ mesh: data, few, least = few, pieces }) => {
    const count = data.length / FLOATS, bytes = count * CRYSTAL_STRIDE; ensurePack(bytes)
    let pnx = 9, pny = 9, pnz = 9, pdice = -1, pfacet = 0
    for (let i = 0, o = 0, b = 0; i < count; i++, o += FLOATS, b += CRYSTAL_STRIDE) {
      const i16 = b >> 1
      const px = data[o] * 16383.5, py = data[o + 1] * 16383.5, pz = data[o + 2] * 16383.5
      packI16[i16] = px > 32767 ? 32767 : px < -32767 ? -32767 : Math.round(px)
      packI16[i16 + 1] = py > 32767 ? 32767 : py < -32767 ? -32767 : Math.round(py)
      packI16[i16 + 2] = pz > 32767 ? 32767 : pz < -32767 ? -32767 : Math.round(pz)
      const nx = data[o + 6], ny = data[o + 7], nz = data[o + 8], dice = data[o + 10]
      packI16[i16 + 3] = Math.round(nx * 32767); packI16[i16 + 4] = Math.round(ny * 32767); packI16[i16 + 5] = Math.round(nz * 32767)
      packU8[b + 12] = data[o + 3] + 0.5; packU8[b + 13] = data[o + 4] + 0.5; packU8[b + 14] = data[o + 5] + 0.5; packU8[b + 15] = data[o + 9] + 0.5
      if (nx !== pnx || ny !== pny || nz !== pnz || dice !== pdice) {
        pnx = nx; pny = ny; pnz = nz; pdice = dice
        const dn = Math.floor(nx * 5 + 0.5) * 12.99 + Math.floor(ny * 5 + 0.5) * 78.23 + Math.floor(nz * 5 + 0.5) * 37.72 + dice * 0.4
        const fc = Math.sin(dn) * 4375.85; pfacet = (fc - Math.floor(fc)) * 255 + 0.5
      }
      const fr = data[o + 11] / 3, ov = data[o + 12]
      packU8[b + 16] = pfacet
      packU8[b + 17] = (fr > 1 ? 1 : fr < 0 ? 0 : fr) * 255 + 0.5
      packU8[b + 18] = (ov > 1 ? 1 : ov < 0 ? 0 : ov) * 255 + 0.5
      packU8[b + 19] = 0
    }
    const { first, cap } = allocVerts(count)
    gl.bindBuffer(gl.ARRAY_BUFFER, crystalVBO); gl.bufferSubData(gl.ARRAY_BUFFER, first * CRYSTAL_STRIDE, packU8, 0, bytes)
    const middles = new Float32Array(39); pieces.forEach(p => middles.set(p.c, p.slot * 3))
    return { first, cap, count, few, least, pieces, middles }
  }
  api.free = m => {
    let first = m.first, cap = m.cap
    for (let i = freeBlocks.length - 1; i >= 0; i--) {
      const b = freeBlocks[i]
      if (b.first + b.cap === first) { first = b.first; cap += b.cap; freeBlocks.splice(i, 1) }
      else if (first + cap === b.first) { cap += b.cap; freeBlocks.splice(i, 1) }
    }
    if (first + cap === crystalTop) crystalTop = first
    else freeBlocks.push({ first, cap })
  }

  // Groves grow on demand via GPU-to-GPU copyBufferSubData up to 9000 instances
  const instanceSize = 12, maxRoom = 9000, bladeMesh = unitBlade(), bladeBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, bladeBuffer); gl.bufferData(gl.ARRAY_BUFFER, bladeMesh, gl.STATIC_DRAW)
  const bindGroveLayout = (array, buffer) => {
    bindVAO(array); gl.bindBuffer(gl.ARRAY_BUFFER, bladeBuffer); layout(7, [[0, 4], [1, 3]])
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); layout(instanceSize, [[4, 4, 1], [5, 4, 1], [6, 4, 1]])
  }
  api.grove = () => {
    const array = gl.createVertexArray(), buffer = gl.createBuffer(), cap = 64
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, cap * instanceSize * 4, gl.DYNAMIC_DRAW)
    bindGroveLayout(array, buffer)
    return { array, buffer, count: 0, cap }
  }
  let plantScratch = new Float32Array(1024)
  api.plant = (grove, data) => {
    const n = Math.min((data.length / instanceSize) | 0, maxRoom - grove.count); if (n <= 0) return
    const need = grove.count + n
    if (need > grove.cap) {
      let next = grove.cap; while (next < need) next = Math.min(maxRoom, next * 2)
      const nb = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, next * instanceSize * 4, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, null)
      if (grove.count) { gl.bindBuffer(gl.COPY_WRITE_BUFFER, nb); gl.bindBuffer(gl.COPY_READ_BUFFER, grove.buffer); gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, grove.count * instanceSize * 4); gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null) }
      gl.deleteBuffer(grove.buffer); grove.buffer = nb; grove.cap = next
      bindGroveLayout(grove.array, nb)
    }
    const floats = n * instanceSize
    if (data instanceof Float32Array) { gl.bindBuffer(gl.ARRAY_BUFFER, grove.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, grove.count * instanceSize * 4, data, 0, floats) }
    else {
      if (floats > plantScratch.length) plantScratch = new Float32Array(floats * 2)
      for (let i = 0; i < floats; i++) plantScratch[i] = data[i]
      gl.bindBuffer(gl.ARRAY_BUFFER, grove.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, grove.count * instanceSize * 4, plantScratch, 0, floats)
    }
    grove.count += n
  }
  api.clear = grove => { grove.count = 0 }

  // The splinters: one list for each color, and one for plain ice
  const block = []
  for (const [a, u, v] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) { const at = (i, j) => { const p = [0, 0, 0]; p[a] = s; p[u] = i * s; p[v] = j; return p }, q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]; for (const [i, j, k, e] of [[0, 1, 2, [[0, 9, 1], [0, 9, 0], [1, 9, 0]]], [0, 2, 3, [[1, 0, 9], [0, 0, 9], [0, 1, 9]]]]) [i, j, k].forEach((n, m) => block.push(...q[n], ...e[m])) }
  const blockBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, blockBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(block), gl.STATIC_DRAW)
  const splinters = Array.from({ length: ICE.length + 1 }, () => { const array = gl.createVertexArray(), buffer = gl.createBuffer(); bindVAO(array); gl.bindBuffer(gl.ARRAY_BUFFER, blockBuffer); layout(6, [[0, 3], [1, 3]]); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, SHARDS * SPLINTER * 4, gl.DYNAMIC_DRAW); layout(SPLINTER, [[4, 4, 1], [5, 4, 1], [6, 4, 1], [7, 4, 1]]); return { array, buffer, count: 0 } })

  // The sheet: `flat` for the map, all 49 `solid` cells, then their `plain` twins, packed to 12 bytes/vertex in one shared VBO + VAO
  let flatIce, solidArray, solidSlices
  api.freeze = sheet => {
    const array = gl.createVertexArray(); bindVAO(array); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, sheet.flat, gl.STATIC_DRAW); layout(FLAT_FLOATS, [[0, 4], [1, 3]])
    flatIce = { array, count: sheet.flat.length / FLAT_FLOATS }
    const all = [...sheet.solid, ...sheet.plain]; let total = 0; for (const d of all) total += d.length / PLATE_FLOATS
    const buf = new ArrayBuffer(total * 12), i16 = new Int16Array(buf), u8 = new Uint8Array(buf), u16 = new Uint16Array(buf)
    solidSlices = []; let cursor = 0
    for (const d of all) {
      const count = d.length / PLATE_FLOATS; solidSlices.push({ first: cursor, count })
      for (let i = 0, o = 0; i < count; i++, o += PLATE_FLOATS, cursor++) {
        const b = cursor * 12, k16 = b >> 1
        const px = d[o] * 255.9921875, py = d[o + 1] * 255.9921875, pz = d[o + 2] * 16383.5
        i16[k16] = px > 32767 ? 32767 : px < -32767 ? -32767 : Math.round(px)
        i16[k16 + 1] = py > 32767 ? 32767 : py < -32767 ? -32767 : Math.round(py)
        i16[k16 + 2] = pz > 32767 ? 32767 : pz < -32767 ? -32767 : Math.round(pz)
        u8[b + 6] = d[o + 3] + 0.5; u8[b + 7] = d[o + 4] + 0.5; u8[b + 8] = d[o + 5] + 0.5; u8[b + 9] = d[o + 6] + 0.5
        u16[k16 + 5] = Math.round(d[o + 7] * 65535)
      }
    }
    solidArray = gl.createVertexArray(); bindVAO(solidArray); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, u8, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 12, 6)
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_SHORT, true, 12, 10)
  }

  const DRAW_BOTH = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1], DRAW_ONE = [gl.COLOR_ATTACHMENT0]
  const INV_LAYER_ALL = useR11F ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT] : [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]
  const INV_LAYER_COL = useR11F ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0]
  const INV_C0 = [gl.COLOR_ATTACHMENT0], INV_DEPTH = [gl.DEPTH_ATTACHMENT]

  const allocTex = (t, frame, ifmt, fmt, type, tw, th) => {
    bind(SPARE, t); select(SPARE); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, tw, th, 0, fmt, type, null)
    if (frame) { bindFBO(frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0) }
  }
  const syncBands = (top, board, floor) => {
    const w = canvas.width, h = canvas.height
    const s0 = Math.max(0, Math.floor(((height - (board + 35)) * scale) / 16) * 16), s1 = Math.min(h, Math.ceil(((height - (top - 45)) * scale) / 16) * 16)
    if (s0 !== sheetPy0 || s1 !== sheetPy1 || sheetW !== w) {
      sheetPy0 = s0; sheetPy1 = s1; sheetW = w; sheetH = Math.max(16, s1 - s0); sheetValid = false
      allocTex(sheetTexture, sheetFrame, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, sheetW, sheetH)
      bind(SPARE, sheetTip); select(SPARE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, sheetW, sheetH, 0, gl.RG, gl.UNSIGNED_BYTE, null)
      bindFBO(sheetFrame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, sheetTip, 0); gl.drawBuffers(DRAW_BOTH)
      bind(SPARE, null)
    }
    const w0 = Math.max(0, Math.floor(((height - (floor + 35)) * scale) / 16) * 16), w1 = Math.min(h, Math.ceil(((height - (top - 200)) * scale) / 16) * 16)
    if (w0 !== wallPy0 || w1 !== wallPy1) {
      wallPy0 = w0; wallPy1 = w1; wallH = Math.max(16, w1 - w0); wallValid = false
      allocTex(scenes[2], sceneFrames[2], HDR_FMT, HDR_SRC, gl.HALF_FLOAT, w, wallH)
      bind(SPARE, null)
    }
  }

  api.resize = (w, h) => {
    canvas.width = w; canvas.height = h; scale = w / WIDTH; height = h / scale
    sheetPy0 = sheetPy1 = wallPy0 = wallPy1 = -1
    wallValid = glowValid = sheetValid = castClean = glassClean = false
    allocTex(scenes[0], sceneFrames[0], HDR_FMT, HDR_SRC, gl.HALF_FLOAT, w, h)
    allocTex(scenes[1], sceneFrames[1], HDR_FMT, HDR_SRC, gl.HALF_FLOAT, w, h)
    if (useR11F) {
      allocTex(wallAlpha, wallAlphaFrame, gl.R8, gl.RED, gl.UNSIGNED_BYTE, w, h)
      allocTex(dofAlpha, dofAlphaFrame, gl.R8, gl.RED, gl.UNSIGNED_BYTE, w, h)
    }
    bind(SPARE, backDepthTex); select(SPARE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null)
    for (let i = 0; i < 2; i++) {
      bindFBO(backFrames[i])
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scenes[i], 0)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, backDepthTex, 0)
    }
    bind(SPARE, null)

    const most = Math.min(wide = api.fine > 1 ? 4 : 2, gl.getInternalformatParameter(gl.RENDERBUFFER, HDR_FMT, gl.SAMPLES)[0] ?? 0)
    bindFBO(layerFrame)
    gl.bindRenderbuffer(gl.RENDERBUFFER, layerColor); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, HDR_FMT, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, layerColor)
    if (useR11F) { gl.bindRenderbuffer(gl.RENDERBUFFER, layerAlpha); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, gl.R8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.RENDERBUFFER, layerAlpha); gl.drawBuffers(DRAW_BOTH) }
    gl.bindRenderbuffer(gl.RENDERBUFFER, layerDepth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, layerDepth)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('This device can’t draw the ice')
    bindFBO(null); viewport(w, h)
    return height
  }

  // ---- helpers for mipmaps and layers
  const see = i => { bind(3, i == null ? null : scenes[i]) }
  const softenTex = (t, slot = 3) => { bind(slot, t); select(slot); gl.generateMipmap(gl.TEXTURE_2D) }
  const resolveLayer = to => {
    const w = canvas.width, h = canvas.height, isWall = to === 2
    if (boundTex[4] === scenes[isWall ? 1 : to]) bind(4, null)
    if (boundTex[3] === scenes[isWall ? 1 : to]) bind(3, null)
    if (useR11F && boundTex[13] === (isWall ? wallAlpha : dofAlpha)) bind(13, null)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, layerFrame)
    gl.readBuffer(gl.COLOR_ATTACHMENT0)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneFrames[isWall ? 1 : to])
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    if (useR11F && (isWall || api.fine > 1)) {
      gl.readBuffer(gl.COLOR_ATTACHMENT1)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, isWall ? wallAlphaFrame : dofAlphaFrame)
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    }
    // Without the flush, Apple's chips under Linux lose whole tiles when there are many triangles.
    gl.flush(); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, INV_LAYER_ALL)
    if (isWall) {
      if (boundTex[3] === scenes[2]) bind(3, null)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sceneFrames[1])
      gl.readBuffer(gl.COLOR_ATTACHMENT0)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneFrames[2])
      gl.blitFramebuffer(0, wallPy0, w, wallPy1, 0, 0, w, wallH, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    }
    curFBO = undefined
  }
  const beginLayer = (from, to, drawBack, first, drawFront) => {
    // Wall layer (to === 2) uses full-screen backFrames[1] (scenes[1] is dead during wall repaint)
    const backIdx = to === 2 ? 1 : to
    setDepth(true); setCull(true); setFront(gl.CW)
    if (boundTex[4] === scenes[backIdx]) bind(4, null)
    if (boundTex[3] === scenes[backIdx]) bind(3, null)
    if (boundTex[15] === backDepthTex) bind(15, null)
    bindFBO(backFrames[backIdx]); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV_C0); gl.clearBufferfv(gl.DEPTH, 0, Z1); setDepthFn(gl.GREATER); setCullMode(gl.FRONT); drawBack()
    bindFBO(layerFrame); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV_LAYER_COL); gl.clearBufferfv(gl.DEPTH, 0, O1); setDepthFn(gl.LEQUAL); setCullMode(gl.BACK)
    bind(4, scenes[backIdx]); bind(15, backDepthTex); see(from)
    if (useR11F && to === 0) bind(13, dofAlpha)
    setDepth(false); setCull(false); useProg(copy); gl.uniform1f(copy.uKeep, to === 2 ? 0 : to === 1 ? 1 : 2); fill()
    setDepth(true); if (first) first(); setCull(true); drawFront(); setDepth(false); setCull(false)
  }

  // Reusable scratch buffer for dots and beams (zero per-frame allocation)
  let scratch = new Float32Array(8192)
  const ensureScratch = n => { if (n > scratch.length) { let k = scratch.length; while (k < n) k *= 2; scratch = new Float32Array(k) } }
  const uploadDust = (src, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, dustBuffer)
    if (n > dustCap) { while (dustCap < n) dustCap *= 2; gl.bufferData(gl.ARRAY_BUFFER, dustCap * 4, gl.STREAM_DRAW) }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, src, 0, n)
  }
  const splat = (data, sx, sy, k, flip = 1) => {
    const n = data.length; if (!n) return
    useProg(dust); gl.uniform4f(dust.uDust, sx, sy, k, flip); bindVAO(dustArray)
    if (data instanceof Float32Array) uploadDust(data, n)
    else { ensureScratch(n); for (let i = 0; i < n; i++) scratch[i] = data[i]; uploadDust(scratch, n) }
    gl.drawArrays(gl.POINTS, 0, n >> 3)
  }
  const shine_ = (beams, sx, sy) => {
    const m = beams.length; if (!m) return
    const n = m * 48; ensureScratch(n); let o = 0
    for (let i = 0; i < m; i++) {
      const b = beams[i], x0 = b[0], y0 = b[1], x1 = b[2], y1 = b[3], wide_ = b[4], r = b[5], g = b[6], bl = b[7], kind = b[8]
      const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ox = (-dy / l) * wide_, oy = (dx / l) * wide_
      const ax = x0 + ox, ay = y0 + oy, bx = x0 - ox, by = y0 - oy, cx = x1 + ox, cy = y1 + oy, ex = x1 - ox, ey = y1 - oy
      scratch[o++] = ax; scratch[o++] = ay; scratch[o++] = 0.001; scratch[o++] = 1; scratch[o++] = r; scratch[o++] = g; scratch[o++] = bl; scratch[o++] = kind
      scratch[o++] = bx; scratch[o++] = by; scratch[o++] = 0.001; scratch[o++] = -1; scratch[o++] = r; scratch[o++] = g; scratch[o++] = bl; scratch[o++] = kind
      scratch[o++] = cx; scratch[o++] = cy; scratch[o++] = 0.999; scratch[o++] = 1; scratch[o++] = r; scratch[o++] = g; scratch[o++] = bl; scratch[o++] = kind
      scratch[o++] = cx; scratch[o++] = cy; scratch[o++] = 0.999; scratch[o++] = 1; scratch[o++] = r; scratch[o++] = g; scratch[o++] = bl; scratch[o++] = kind
      scratch[o++] = bx; scratch[o++] = by; scratch[o++] = 0.001; scratch[o++] = -1; scratch[o++] = r; scratch[o++] = g; scratch[o++] = bl; scratch[o++] = kind
      scratch[o++] = ex; scratch[o++] = ey; scratch[o++] = 0.999; scratch[o++] = -1; scratch[o++] = r; scratch[o++] = g; scratch[o++] = bl; scratch[o++] = kind
    }
    useProg(beam); gl.uniform2f(beam.uSpan, sx, sy)
    bindVAO(dustArray); uploadDust(scratch, n); setBlendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, n >> 3)
  }

  // Packed uniform scratch buffers (zero allocation)
  const matBuf = new Float32Array(8), pBuf = new Float32Array(32), optBuf = new Float32Array(16), xBuf = new Float32Array(16), gBuf = new Float32Array(20), ringData = new Float32Array(32)
  const setMat = (prog, rough, streak, vein, worn, pixel, base, rime) => {
    const c = prog.mat
    if (c && c[0] === rough && c[1] === streak && c[2] === vein && c[3] === worn && c[4] === pixel && c[5] === base && c[6] === rime) return
    matBuf[0] = rough; matBuf[1] = streak; matBuf[2] = vein; matBuf[3] = worn; matBuf[4] = pixel; matBuf[5] = base; matBuf[6] = rime; matBuf[7] = 0
    gl.uniform4fv(prog.uMat, matBuf)
    if (!prog.mat) prog.mat = new Float32Array(8)
    prog.mat.set(matBuf)
  }
  const CLEAR = { loss: [0.34, 0.1, 0.03], body: [0.8, 0.92, 1], cloud: 0.05 }
  const TINTED = ICE.map(i => ({ loss: i.loss.map(c => 0.45 * c + 0.4), body: i.body.map((c, k) => 0.5 * mix(c, CLEAR.body[k], 0.12)), cloud: 1 }))
  const PLATE_INK = new Float32Array([0.62, 0.76, 0.86]), PLATE_BODY_F = new Float32Array([0.72, 0.88, 1])
  const ICE_PASS_F = ICE.map(i => new Float32Array(i.pass)), ICE_BODY_F = ICE.map(i => new Float32Array(i.body))
  const PLATE_OPT = new Float32Array([0.8, 0.2, 0.06, 0.1, 0.72, 0.88, 1, 0, 1, 40, 0, 0, 0.22, 0, 1, 0])

  const drawPieces = (pieces, which, soft = 0) => {
    const n = pieces.length; if (!n) return
    const prog = piece[which], front = which === 'front', fine = api.fine > 1
    useProg(prog); bindVAO(crystalVAO)
    if (front) setMat(prog, 0.05, 0, 0.12, 0.75, 1.7 * scale, 0.14, 0.2)
    for (let i = 0; i < n; i++) {
      const q = pieces[i], t = q.turn, m = q.mesh
      pBuf[0] = t[0]; pBuf[1] = t[1]; pBuf[2] = t[2]; pBuf[3] = q.x
      pBuf[4] = t[3]; pBuf[5] = t[4]; pBuf[6] = t[5]; pBuf[7] = q.y
      pBuf[8] = t[6]; pBuf[9] = t[7]; pBuf[10] = t[8]; pBuf[11] = q.z ?? 0
      pBuf[12] = q.id ?? 0; pBuf[13] = q.size; pBuf[14] = q.lens ?? 0.0022; pBuf[15] = 0
      if (front) {
        const to = ICE[q.kind] ?? CLEAR
        if (q.was != null && q.dye < 1) {
          const from = ICE[q.was], f = q.dye
          pBuf[16] = from.loss[0] + (to.loss[0] - from.loss[0]) * f; pBuf[17] = from.loss[1] + (to.loss[1] - from.loss[1]) * f; pBuf[18] = from.loss[2] + (to.loss[2] - from.loss[2]) * f
          pBuf[20] = from.body[0] + (to.body[0] - from.body[0]) * f; pBuf[21] = from.body[1] + (to.body[1] - from.body[1]) * f; pBuf[22] = from.body[2] + (to.body[2] - from.body[2]) * f
        } else {
          pBuf[16] = to.loss[0]; pBuf[17] = to.loss[1]; pBuf[18] = to.loss[2]
          pBuf[20] = to.body[0]; pBuf[21] = to.body[1]; pBuf[22] = to.body[2]
        }
        pBuf[19] = to.cloud ?? 1.15; pBuf[23] = q.glow ?? 0
        pBuf[24] = q.alpha ?? 1; pBuf[25] = q.far ?? 16; pBuf[26] = q.soft ?? soft; pBuf[27] = q.bright ?? 0
        pBuf[28] = 0.2; pBuf[29] = 0; pBuf[30] = q.size; pBuf[31] = 0
        gl.uniform4fv(prog.uP0, pBuf)
      } else {
        gl.uniform4fv(prog.uP0, pBuf, 0, 16)
      }
      gl.drawArrays(gl.TRIANGLES, m.first, front && fine ? m.count : m.few)
    }
  }

  const bladeVerts = bladeMesh.length / 7
  const drawGroves = (groves, which) => {
    const n = groves.length; if (!n) return
    const prog = blade[which], front = which === 'front'
    useProg(prog)
    if (front) setMat(prog, 0.05, 0.35, 0.03, 0.9, 2.4 * scale, 0, 0.25)
    for (let i = 0; i < n; i++) {
      const g = groves[i]; if (!g.grove.count) continue
      const t = g.turn
      gBuf[0] = t[0]; gBuf[1] = t[1]; gBuf[2] = t[2]; gBuf[3] = g.x
      gBuf[4] = t[3]; gBuf[5] = t[4]; gBuf[6] = t[5]; gBuf[7] = g.y
      gBuf[8] = t[6]; gBuf[9] = t[7]; gBuf[10] = t[8]; gBuf[11] = g.z ?? 0
      gBuf[12] = g.scale; gBuf[13] = g.lens ?? 0.0009; gBuf[14] = g.clock; gBuf[15] = g.reach
      gBuf[16] = g.sink[0]; gBuf[17] = g.sink[1]; gBuf[18] = 0; gBuf[19] = 0
      bindVAO(g.grove.array); gl.uniform4fv(prog.uG, gBuf)
      if (front) {
        const clear = g.kind == null, src = clear ? CLEAR : TINTED[g.kind]
        optBuf[0] = src.loss[0]; optBuf[1] = src.loss[1]; optBuf[2] = src.loss[2]; optBuf[3] = src.cloud
        optBuf[4] = src.body[0]; optBuf[5] = src.body[1]; optBuf[6] = src.body[2]; optBuf[7] = g.glow ?? 0
        optBuf[8] = g.alpha ?? 1; optBuf[9] = clear ? 130 : 26; optBuf[10] = g.soft ?? 0; optBuf[11] = 0
        optBuf[12] = clear ? 0.1 : 0.5; optBuf[13] = clear ? 1 : 0; optBuf[14] = g.scale; optBuf[15] = 0
        gl.uniform4fv(prog.uOpt, optBuf)
      }
      gl.drawArraysInstanced(gl.TRIANGLES, 0, bladeVerts, g.grove.count)
    }
  }

  const FLIP = { back: 0, front: 0, mirror: 1, cast: 2 }
  const drawBroken = (broken, which, hasShards) => {
    const flip = FLIP[which], front = which === 'front', cast = which === 'cast', mirror = which === 'mirror', fine = api.fine > 1
    let hasPlate = false, hasChunk = false
    for (let i = 0; i < broken.length; i++) { const r = broken[i]; if (r.cell != null) hasPlate = true; if (r.crystal) hasChunk = true }
    if (hasPlate) {
      const prog = plate[which]; useProg(prog); bindVAO(solidArray)
      if (front) setMat(prog, 0.06, 0, 0.22, 0.8, 1.5 * scale, 0.05, 0.3)
      else if (cast) gl.uniform3fv(prog.uInk, PLATE_INK)
      else if (mirror) gl.uniform3fv(prog.uBody, PLATE_BODY_F)
      let lastThick = -1
      for (let i = 0; i < broken.length; i++) {
        const r = broken[i]; if (r.cell == null) continue
        if (front && r.thick !== lastThick) { PLATE_OPT[14] = lastThick = r.thick; gl.uniform4fv(prog.uOpt, PLATE_OPT) }
        gl.uniform3f(prog.uFly, r.row, r.thick, flip)
        const s = solidSlices[fine ? r.cell : r.cell + CELLS]; gl.drawArrays(gl.TRIANGLES, s.first, s.count)
      }
    }
    if (hasChunk) {
      const prog = chunk[which]; useProg(prog); bindVAO(crystalVAO)
      if (front) setMat(prog, 0.05, 0, 0.12, 0.75, 1.6 * scale, 0.14, 0.2)
      let lastKind = -1, lastUnit = -1
      for (let i = 0; i < broken.length; i++) {
        const r = broken[i]; if (!r.crystal) continue
        const k = r.crystal.kind, m = r.crystal.mesh
        gl.uniform3f(prog.uFly, r.row, r.unit, flip); gl.uniform3fv(prog.uMiddles, m.middles)
        if (front && (k !== lastKind || r.unit !== lastUnit)) {
          lastKind = k; lastUnit = r.unit; const ice = ICE[k]
          optBuf[0] = ice.loss[0]; optBuf[1] = ice.loss[1]; optBuf[2] = ice.loss[2]; optBuf[3] = 1.15
          optBuf[4] = ice.body[0]; optBuf[5] = ice.body[1]; optBuf[6] = ice.body[2]; optBuf[7] = 0
          optBuf[8] = 1; optBuf[9] = 30; optBuf[10] = 0; optBuf[11] = 0
          optBuf[12] = 0.2; optBuf[13] = 0; optBuf[14] = r.unit; optBuf[15] = 0
          gl.uniform4fv(prog.uOpt, optBuf)
        } else if (cast && k !== lastKind) { lastKind = k; gl.uniform3fv(prog.uInk, ICE_PASS_F[k]) }
        else if (mirror && k !== lastKind) { lastKind = k; gl.uniform3fv(prog.uBody, ICE_BODY_F[k]) }
        gl.drawArrays(gl.TRIANGLES, m.first, !fine ? m.least : front ? m.count : m.few)
      }
    }
    if (!hasShards || (cast && !fine)) return
    const prog = shard[which]; useProg(prog); gl.uniform3f(prog.uFly, 0, 12, flip)
    if (front) setMat(prog, 0.05, 0, 0.12, 0.75, 1.3 * scale, 0.14, 0.2)
    for (let i = 0; i < splinters.length; i++) {
      const s = splinters[i]; if (!s.count) continue
      const ice = ICE[i]; bindVAO(s.array)
      if (front) {
        if (ice) { optBuf[0] = ice.loss[0]; optBuf[1] = ice.loss[1]; optBuf[2] = ice.loss[2]; optBuf[3] = 0.8; optBuf[4] = ice.body[0]; optBuf[5] = ice.body[1]; optBuf[6] = ice.body[2] }
        else { optBuf[0] = 0.8; optBuf[1] = 0.2; optBuf[2] = 0.06; optBuf[3] = 0.22; optBuf[4] = 0.72; optBuf[5] = 0.88; optBuf[6] = 1 }
        optBuf[7] = 0; optBuf[8] = 1; optBuf[9] = 24; optBuf[10] = 0; optBuf[11] = 0; optBuf[12] = 0.2; optBuf[13] = 0; optBuf[14] = 12; optBuf[15] = 0
        gl.uniform4fv(prog.uOpt, optBuf)
      } else if (cast) gl.uniform3fv(prog.uInk, ice ? ICE_PASS_F[i] : PLATE_INK)
      else if (mirror) gl.uniform3fv(prog.uBody, ice ? ICE_BODY_F[i] : PLATE_BODY_F)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, s.count)
    }
  }

  // What the sun does to the crystals in the wall, on the deep ice behind them
  const paintGlow = under => {
    if (boundTex[12] === glowMap.t) bind(12, null)
    bindFBO(glowMap.frame); viewport(glowMap.w, glowMap.h); gl.clearBufferfv(gl.COLOR, 0, O4); setBlend(true); useProg(glow); bindVAO(crystalVAO)
    setBlendFunc(gl.ONE, gl.ONE)
    for (let thrown = 0; thrown < 2; thrown++) {
      setBlendEq(thrown ? gl.FUNC_ADD : gl.MIN)
      for (let i = 0; i < under.length; i++) {
        const q = under[i], t = q.turn, m = q.mesh, ink = thrown ? ICE[q.kind].pass1 : ICE[q.kind].pass0
        xBuf[0] = t[0]; xBuf[1] = t[1]; xBuf[2] = t[2]; xBuf[3] = q.x
        xBuf[4] = t[3]; xBuf[5] = t[4]; xBuf[6] = t[5]; xBuf[7] = q.y
        xBuf[8] = t[6]; xBuf[9] = t[7]; xBuf[10] = t[8]; xBuf[11] = q.size
        xBuf[12] = ink[0]; xBuf[13] = ink[1]; xBuf[14] = ink[2]; xBuf[15] = thrown
        gl.uniform4fv(glow.uX, xBuf); gl.drawArrays(gl.TRIANGLES, m.first, api.fine > 1 ? m.few : m.least)
      }
    }
    setBlendEq(gl.FUNC_ADD); setBlend(false); softenTex(glowMap.t, 12); viewport(canvas.width, canvas.height)
  }

  const paintCast = (top, over, broken, hasShards) => {
    let anyOver = false
    for (let i = 0; i < over.length; i++) { const q = over[i]; if (q.kind != null && q.y > top - 60) { anyOver = true; break } }
    const hasAny = anyOver || broken.length > 0 || hasShards
    if (!hasAny) {
      if (castClean) return
      if (boundTex[7] === castMap.t) bind(7, null)
      bindFBO(castMap.frame); viewport(castMap.w, castMap.h); gl.clearBufferfv(gl.COLOR, 0, CAST_CLR); softenTex(castMap.t, 7); castClean = true
      return
    }
    castClean = false
    if (boundTex[7] === castMap.t) bind(7, null)
    bindFBO(castMap.frame); viewport(castMap.w, castMap.h); gl.clearBufferfv(gl.COLOR, 0, CAST_CLR); setBlend(true); gl.blendEquationSeparate(gl.MIN, gl.MAX); blendEq = -1
    if (anyOver) {
      useProg(pieceCast); bindVAO(crystalVAO); let lastKind = -1
      for (let i = 0; i < over.length; i++) {
        const q = over[i]; if (q.kind == null || q.y <= top - 60) continue
        const t = q.turn, m = q.mesh
        xBuf[0] = t[0]; xBuf[1] = t[1]; xBuf[2] = t[2]; xBuf[3] = q.x
        xBuf[4] = t[3]; xBuf[5] = t[4]; xBuf[6] = t[5]; xBuf[7] = q.y
        xBuf[8] = t[6]; xBuf[9] = t[7]; xBuf[10] = t[8]; xBuf[11] = q.z ?? 0
        xBuf[12] = 0; xBuf[13] = q.size; xBuf[14] = 0; xBuf[15] = 0
        gl.uniform4fv(pieceCast.uX, xBuf)
        if (q.kind !== lastKind) { lastKind = q.kind; gl.uniform3fv(pieceCast.uInk, ICE_PASS_F[q.kind]) }
        gl.drawArrays(gl.TRIANGLES, m.first, m.few)
      }
    }
    if (broken.length || hasShards) drawBroken(broken, 'cast', hasShards)
    setBlendEq(gl.FUNC_ADD); setBlend(false); softenTex(castMap.t, 7)
  }

  const paintGlass = (broken, hasShards) => {
    const hasAny = api.fine > 1 && (broken.length > 0 || hasShards)
    if (!hasAny) {
      if (glassClean) return
      if (boundTex[14] === glassMap.t) bind(14, null)
      bindFBO(glassMap.frame); viewport(glassMap.w, glassMap.h); gl.clearBufferfv(gl.COLOR, 0, Z4); softenTex(glassMap.t, 14); glassClean = true
      return
    }
    glassClean = false
    if (boundTex[14] === glassMap.t) bind(14, null)
    bindFBO(glassMap.frame); viewport(glassMap.w, glassMap.h); gl.clearBufferfv(gl.COLOR, 0, Z4)
    setDepth(true); gl.clearBufferfv(gl.DEPTH, 0, O1); setDepthFn(gl.LEQUAL); setCull(true); setFront(gl.CCW); setCullMode(gl.BACK)
    drawBroken(broken, 'mirror', hasShards)
    setCull(false); setDepth(false); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV_DEPTH); softenTex(glassMap.t, 14)
  }

  // Zero-allocation dirty keys for wall, glow, and sheet
  const wallKey = new Int32Array(512), glowKey = new Int32Array(512), prevCells = new Float32Array(CELLS * 4)
  let glowLate = false, glowAge = 0, slowLate = false, wallAge = 0, wallKeyLen = -1, glowKeyLen = -1, prevCell = -1, prevLeft = -1, prevTop = -1

  // cells: ice, cracks, and where the cracks start (x, y), for each cell. under, over: pieces {mesh, kind, x, y, z, size, turn, glow, alpha, id}
  // broken: {row, cell, thick} or {row, crystal, unit}, with `table` saying where the parts are. groves: {grove, x, y, scale, turn, clock, reach, sink, alpha}
  // beams: light in the air. calm: how still the world stands, 0 to 1. sun, ambient: colors of the light. wind: how far it has blown so far. touches, scars, stains: dots on the shelf, as x, z, size, 2, and four values.
  api.draw = ({ time, dawn, top, cell, left, floor, rings, shine, shake, cells, under, over, broken, table, groves, dots, beams, calm, sun, ambient, wind, touches, scars, stains, shards }) => {
    const board = top + cell * N, dt = clamp(time - before, 0, 1); before = time
    syncBands(top, board, floor)
    const ch = canvas.height
    // Upload Common UBO once per frame
    commonData[0] = WIDTH; commonData[1] = height; commonData[2] = time; commonData[3] = top
    commonData[4] = board; commonData[5] = floor; commonData[6] = wind; commonData[7] = dawn
    commonData[8] = sun[0]; commonData[9] = sun[1]; commonData[10] = sun[2]; commonData[11] = calm
    commonData[12] = ambient[0]; commonData[13] = ambient[1]; commonData[14] = ambient[2]; commonData[15] = api.fine > 1 ? 1 : 0
    commonData[16] = shake[0]; commonData[17] = shake[1]; commonData[18] = left; commonData[19] = cell
    commonData[20] = sheetPy0 / ch; commonData[21] = sheetH / ch; commonData[22] = wallPy0 / ch; commonData[23] = wallH / ch
    commonData[24] = GLASS_FRAC; commonData[25] = 0; commonData[26] = 0; commonData[27] = 0
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, commonData)

    setDepth(false); setCull(false); setBlend(false)
    let maxRow = -1
    for (let i = 0; i < broken.length; i++) if (broken[i].row > maxRow) maxRow = broken[i].row
    if (maxRow >= 0) { bind(11, moves); select(11); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SLOTS * 3, maxRow + 1, gl.RGBA, gl.FLOAT, table) }
    let hasShards = false
    for (let i = 0; i < splinters.length; i++) {
      const s = splinters[i], cnt = shards[i].count; s.count = cnt
      if (cnt) { hasShards = true; gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, shards[i].data, 0, cnt * SPLINTER) }
    }

    // ---- small maps (skip empty or fully decayed maps)
    if (touches.length || !touchEmpty) {
      if (boundTex[10] === touch.t) bind(10, null)
      bindFBO(touch.frame); viewport(touch.w, touch.h); gl.clearBufferfv(gl.COLOR, 0, Z4)
      if (touches.length) { setBlend(true); setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); splat(touches, WIDTH, SHELF, touch.w / WIDTH, -1); touchEmpty = false }
      else touchEmpty = true
    }
    if (scars.length) marksLive = 15
    else if (marksLive > 0) marksLive = Math.max(0, marksLive - dt)
    if (marksLive > 0 || scars.length) {
      if (boundTex[8] === marks.t) bind(8, null)
      bindFBO(marks.frame); viewport(marks.w, marks.h); setBlend(true)
      setBlendFunc(gl.ZERO, gl.CONSTANT_COLOR); gl.blendColor(Math.exp(-dt / 2.2), Math.exp(-dt / 1.1), Math.exp(-dt / 0.8), 1); useProg(decayProg); fill()
      if (scars.length) { setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); splat(scars, WIDTH, SHELF, marks.w / WIDTH, -1) }
    }
    if (stains.length) stainLive = 13
    else if (stainLive > 0) stainLive = Math.max(0, stainLive - dt)
    if (stainLive > 0 || stains.length) {
      if (boundTex[9] === stain.t) bind(9, null)
      bindFBO(stain.frame); viewport(stain.w, stain.h); setBlend(true)
      const k = Math.exp(-dt / 1.8); setBlendFunc(gl.ZERO, gl.CONSTANT_COLOR); gl.blendColor(k, k, k, 1); useProg(decayProg); fill()
      if (stains.length) { setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); splat(stains, WIDTH, SHELF, stain.w / WIDTH, -1) }
    }
    setBlend(false)
    paintCast(top, over, broken, hasShards); paintGlass(broken, hasShards)

    // ---- sheet map (skip when cells, cell, left, and top are unchanged)
    let sheetDirty = !sheetValid || cell !== prevCell || left !== prevLeft || top !== prevTop
    if (!sheetDirty) for (let i = 0; i < cells.length; i++) if (cells[i] !== prevCells[i]) { sheetDirty = true; break }
    if (sheetDirty) {
      prevCells.set(cells); prevCell = cell; prevLeft = left; prevTop = top; sheetValid = true
      if (boundTex[6] === sheetTexture) bind(6, null)
      if (boundTex[8] === sheetTip) bind(8, null)
      bindFBO(sheetFrame); viewport(sheetW, sheetH)
      gl.clearBufferfv(gl.COLOR, 0, SHEET_CLR); gl.clearBufferfv(gl.COLOR, 1, TIP_CLR)
      useProg(sheetProgram); gl.uniform4fv(sheetProgram.uCells, cells); bindVAO(flatIce.array); gl.drawArrays(gl.TRIANGLES, 0, flatIce.count)
      softenTex(sheetTexture, 6)
    }
    viewport(canvas.width, canvas.height)

    // ---- the wall: deep ice and the crystals in it. Repainted only when something in it changes; glow map repainted only when crystal poses change.
    const lean = api.fine < 2
    let wk = 0, gk = 0, wallDirty = !wallValid, glowDirty = !glowValid || glowLate, slowDirty = slowLate
    const putW = v => { if (wallKey[wk] !== v) { wallKey[wk] = v; wallDirty = true } wk++ }
    const putS = v => { if (wallKey[wk] !== v) { wallKey[wk] = v; slowDirty = true } wk++ }
    const putG = v => { if (glowKey[gk] !== v) { glowKey[gk] = v; glowDirty = true } gk++ }
    const topI = top * 16 | 0
    putW(topI); putS(dawn * 48 | 0)
    putS(ambient[0] * 40 | 0); putS(ambient[1] * 40 | 0); putS(ambient[2] * 40 | 0)
    putS(sun[0] * 40 | 0); putS(sun[1] * 40 | 0); putS(sun[2] * 40 | 0)
    putG(topI)
    for (let i = 0; i < under.length; i++) {
      const q = under[i], idI = q.id * 1024 | 0, xI = q.x * 8 | 0, yI = q.y * 8 | 0, t1 = q.turn[1] * 200 | 0, t5 = q.turn[5] * 200 | 0
      putW(idI); putW(q.kind); putW(xI); putW(yI); putW(q.glow * 50 | 0); putW(q.alpha * 30 | 0); putS(q.bright * 24 | 0); putW((q.dye ?? 1) * 20 | 0); putW(t1); putW(t5)
      putG(idI); putG(q.kind); putG(q.x * 2 | 0); putG(q.y * 2 | 0); putG(q.size * 64 | 0); putG(q.turn[1] * 60 | 0); putG(q.turn[5] * 60 | 0)
    }
    if (wk !== wallKeyLen) { wallKeyLen = wk; wallDirty = true }
    if (gk !== glowKeyLen) { glowKeyLen = gk; glowDirty = true }
    glowAge++; wallAge++
    if (glowDirty && (!lean || !glowValid || glowAge > 3)) wallDirty = true
    if (slowDirty && (!lean || wallAge > 7)) wallDirty = true
    glowLate = glowDirty; slowLate = slowDirty

    if (wallDirty) {
      wallValid = true; api.painted++; slowLate = false; wallAge = 0
      if (glowDirty && (!lean || !glowValid || glowAge > 3)) { glowValid = true; glowLate = false; glowAge = 0; paintGlow(under) }
      if (boundTex[3] === scenes[0]) bind(3, null)
      if (boundTex[4] === scenes[0]) bind(4, null)
      bind(13, relics); bindFBO(sceneFrames[0]); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV_C0); useProg(deepProgram); fill(); softenTex(scenes[0], 3)
      beginLayer(0, 2, () => drawPieces(under, 'back', -1), null, () => drawPieces(under, 'front', -1))
      resolveLayer(2)
      if (useR11F) softenTex(wallAlpha, 13); else softenTex(scenes[2], 3)
    }

    // ---- the sheet
    ringData.fill(0)
    const rStart = rings.length > 8 ? rings.length - 8 : 0
    for (let i = rStart, j = 0; i < rings.length; i++, j += 4) { const r = rings[i]; ringData[j] = r.x; ringData[j + 1] = r.y; ringData[j + 2] = r.radius; ringData[j + 3] = r.light }
    see(2); bind(6, sheetTexture); bind(8, sheetTip); if (useR11F) bind(13, wallAlpha)
    if (boundTex[4] === scenes[0]) bind(4, null)
    bindFBO(sceneFrames[0]); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV_C0); useProg(cover); gl.uniform4fv(cover.uRing, ringData); fill()
    bind(8, marks.t); bind(9, stain.t); bind(10, touch.t); bind(14, glassMap.t)
    // the shelf lies in the same picture at once, mirroring the last one
    if (lean) { see(1); useProg(shelf); fill() }
    softenTex(scenes[0], 3)

    // ---- the shelf, the great crystal, and crystals on the move
    const anyBroken = broken.length > 0 || hasShards
    const standOnShelf = () => { gl.colorMask(false, false, false, false); useProg(floorOnly); fill(); gl.colorMask(true, true, true, true) }
    const dusty = () => {
      if (!dots.length && !beams.length) return
      setBlend(true); setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      if (useR11F) gl.drawBuffers(DRAW_ONE); else gl.colorMask(true, true, true, false)
      splat(dots, WIDTH, height, scale); shine_(beams, WIDTH, height)
      if (useR11F) gl.drawBuffers(DRAW_BOTH); else gl.colorMask(true, true, true, true)
      setBlend(false)
    }
    beginLayer(0, 1,
      () => { drawGroves(groves, 'back'); drawPieces(over, 'back') },
      lean ? standOnShelf : () => { useProg(shelf); fill() },
      () => { drawGroves(groves, 'front'); drawPieces(over, 'front'); if (lean && anyBroken) drawBroken(broken, 'front', hasShards) }
    )
    let end = 1
    if (lean || !anyBroken) { dusty(); resolveLayer(1) }
    else { // ---- broken ice
      resolveLayer(1); softenTex(scenes[1], 3); end = 0
      beginLayer(1, 0,
        () => drawBroken(broken, 'back', hasShards),
        standOnShelf,
        () => drawBroken(broken, 'front', hasShards)
      )
      dusty(); resolveLayer(0)
    }
    softenTex(scenes[end], 3); if (useR11F && !lean) softenTex(dofAlpha, 13)
    bindFBO(null); useProg(eye); fill()
  }
  return api
}
