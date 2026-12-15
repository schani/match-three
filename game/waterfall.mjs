import { columns, rows } from './spillway.mjs'
import { gorgeMap } from './gorge.mjs'
import { slabVertex, slabFragment, slabIndices } from './slab.mjs'
import { W } from './physics.mjs'
import { sprayPass } from './spray.mjs'
import { glassPass } from './glass.mjs'
import { masonry } from './masonry.mjs'
import { gameCanvas, waterScale } from './timing.mjs'
import { resolution, rows as basinRows, spacing, cross, viewSlope } from './basin.mjs'

// A full-screen triangle. Coordinates start at the top of the stage.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  gl_Position = vec4(corner * 2. - 1., 0., 1.);
  uv = vec2(corner.x, 1. - corner.y);
}`
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D vista, froth, field, runoff, masonry, substrate, momentum, routes;
uniform float elapsed, top, height, span;
uniform highp sampler2D waterline, wakes;
uniform vec2 bounds;
float sat(float x) { return clamp(x,0.,1.); }
vec4 stoneAtUV(vec2 q) {
  vec4 ink = textureLod(masonry,q,0.);
  return vec4(ink.rgb/max(.001,ink.a),ink.a);
}
float swell(vec2 p) { return textureLod(froth,p,3.).g; }
float roll(vec2 p) { return textureLod(froth,p,5.).g; }
vec4 current(vec2 p) { return texture(field,vec2(p.x/span,(p.y+bounds.x)/bounds.y)); }
const vec3 ice = vec3(.83,.939,1.);
const vec3 shade = vec3(.085,.17,.223);

// Move the artwork in dam coordinates so cropping or changing the
// viewport aspect ratio cannot separate a current from its channel.
vec3 canyon(vec2 p, float t) {
  float scale = (top-96.)/425.;
  float face = (span+72.)/986.;
  float y = p.y < -96. ? (p.y+top)/scale : 425.+(p.y+96.)/face;
  vec2 q = vec2(uv.x*887.,y);
  vec4 path = texture(routes,q/vec2(888.,520.));
  vec3 base = textureLod(vista,uv,0.).rgb;
  float mask=path.b*smoothstep(.125,.49,base.g);
  if(mask<.002)return base;
  vec2 v = (path.rg*255.-vec2(128.,0.))/vec2(54.,100.);
  // Two overlapping exposures of each current, sampled along its tangent.
  float phase=t*1.26+.0027*q.x-.0017*q.y;
  float a=fract(phase), b=fract(phase+.5);
  vec2 drift=v*vec2(1./887.,(p.y < -96.?scale:face)/height);
  vec3 first=textureLod(vista,uv-(a-.5)*12.*drift,0.).rgb;
  vec3 second=textureLod(vista,uv-(b-.5)*12.*drift,0.).rgb;
  float k=abs(2.*a-1.);
  vec3 slide=mix(first,second,k);
  vec2 mean=vec2(0.,21.);
  vec2 u=(q-t*mean)/vec2(238.,363.);
  vec2 motion=(v*27.-mean)/vec2(300.,457.);
  float lace=mix(swell(u-(a-.5)*motion),swell(u-(b-.5)*motion+vec2(.52,.13)),k);
  float splash=mix(roll(1.2*u-(a-.5)*motion),roll(1.2*u-(b-.5)*motion+vec2(.27,.41)),k);
  vec3 moving=slide+ice*((lace-.56)*.36+(splash-.56)*.33+path.a*.045);
  return mix(base,moving,mask*.87);
}
// Advect the unresolved capillary detail by the local velocity. Crossfade
// two short trajectories so velocity gradients cannot stretch it forever.
float advect(vec2 p, vec2 velocity, float t, vec2 scale, float lod) {
  float a = fract(t*1.15), b = fract(t*1.15+.5);
  vec2 mean = vec2(0.,68.);
  p-=t*mean;
  vec2 travel = clamp(velocity-mean,vec2(-27.,-68.),vec2(27.,85.))/1.15;
  float x = textureLod(froth,(p - (a-.5)*travel)/scale,lod).g;
  float y = textureLod(froth,(p - (b-.5)*travel)/scale+vec2(.23,.42),lod).g;
  return mix(x,y,abs(2.*a-1.));
}
float fresnel(float cosine) {
  float m = 1.-sat(cosine), m2 = m*m;
  return .02037 + .97963*m2*m2*m;
}
// GGX distribution with Smith masking for an orthographic camera.
float glint(vec3 n, vec3 l, float a) {
  vec3 h = normalize(l+vec3(0.,0.,1.));
  float nh=sat(dot(n,h)), nl=sat(dot(n,l)), nv=max(.01,n.z);
  float a2=a*a, d=nh*nh*(a2-1.)+1.;
  float g=nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2);
  return a2*nl*fresnel(h.z)/max(1.e-6,6.283185*d*d*g);
}
vec3 reflection(vec3 n,vec2 p, float rough) {
  vec3 ray=reflect(vec3(0.,0.,-1.),n);
  vec2 horizon = vec2(.5,.58)+ray.xy*vec2(.49,.59)+vec2(p.x/span-.5,p.y/span)*.12;
  vec3 gorge = textureLod(vista,horizon*vec2(1.,(top-96.)/height),0.).rgb;
  float sky = smoothstep(.08,.83,-ray.y);
  vec3 light = vec3(.035,.053,.075) + gorge*gorge*(.9+sky*7.1) + ice*sky*3.2;
  return light*fresnel(n.z) + ice*(glint(n,normalize(vec3(-.28,-.84,.56)),rough)*10.8
       + 4.8*glint(n,normalize(vec3(.72,-.32,.52)),rough*1.33));
}
float surfaceHeight(vec2 p) {
  vec4 sampleAt = current(p);
  return 9.*sampleAt.r*sampleAt.a+4.*sampleAt.g;
}
// Follow the sightline from the front of the pool back to the wall.
// The first intersection occludes any folds behind it.
const int lastRow = ${basinRows - 1};
const float pitch = ${spacing}.;
const float viewSlope = ${viewSlope};
vec4 sliceAt(int i, float u, int j) {
  return mix(texelFetch(waterline,ivec2(i,j),0),texelFetch(waterline,ivec2(i+1,j),0),u);
}
vec4 freeSurface(vec2 p, float t, int i, float u, vec4 nearCell, float front) {
  vec4 prev = nearCell;
  float nearY = front;
  for(int j=lastRow-1;j>=0;j--) {
    vec4 cell = sliceAt(i,u,j);
    float y = cell.r + float(j)*pitch*viewSlope;
    if(y <= p.y+.55) {
      float blend = sat((p.y-y)/max(.01,nearY-y));
      vec4 data = mix(cell,prev,blend);
      float z = (float(j)+blend)*pitch;
      float dz = (prev.r-cell.r)/pitch;
      float air = sat(data.b + .0014*abs(data.a));
      vec2 pos = vec2(p.x,z);
      // Small capillary waves are transported outwards by the falling streams.
      vec2 flow = pos - t*vec2(7.,35.);
      float a = roll(flow/vec2(253.,215.))-.56;
      float b = roll((pos+t*vec2(21.,-17.))/vec2(192.,233.))-.56;
      float c = textureLod(froth,(flow+vec2(b,a)*9.)/vec2(116.,83.),2.1).g-.56;
      vec2 cap = vec2(a+.23*c,b+.12*c)*(.43+air*.41);
      vec3 n = normalize(vec3(data.g+cap.x,1.,dz+cap.y));
      vec3 eye = normalize(vec3(0.,viewSlope,1.));
      vec3 reflected = reflect(-eye,n);
      vec3 ray = refract(-eye,n,1./1.333);
      vec2 stoneAt = vec2(p.x,data.r);
      vec2 mirror = stoneAt + vec2(reflected.x,-reflected.y)*z/max(.26,-reflected.z);
      vec2 bed = stoneAt + vec2(ray.x,-ray.y)*z/max(.32,-ray.z);
      vec4 reflectedRock = stoneAtUV(mirror/span);
      vec4 through = stoneAtUV(bed/span);
      vec2 skyUV = vec2(.5+.37*reflected.x+.43*(uv.x-.5),.94-.84*reflected.y);
      vec3 sky = textureLod(vista,skyUV*vec2(1.,(top-96.)/height),2.).rgb;
      vec3 walls = mix(vec3(.06,.115,.14),reflectedRock.rgb,reflectedRock.a);
      float open = smoothstep(.11,.64,reflected.y);
      vec3 environment = mix(walls*walls,sky*sky*2.0+ice*.26,open);
      vec3 transmission = mix(vec3(.012,.039,.052),through.rgb*through.rgb,through.a*.68)
                        * exp(-vec3(.017,.009,.005)*z);
      float F = fresnel(sat(dot(n,eye)));
      vec3 lit = mix(transmission,environment,F);
      // An extended strip of skylight between the canyon walls.
      float window = smoothstep(.13,.77,reflected.y)*(1.-smoothstep(.18,.68,abs(reflected.x)));
      float glint = pow(sat(dot(reflected,normalize(vec3(-.18,.73,-.66)))),78.);
      lit += ice*(F*(window*1.72+glint*6.) + .025*window);
      float bubbles = smoothstep(.19,.87,air+.62*a+1.31*c);
      lit = mix(lit,ice*ice*(.61+.43*b+.54*c),bubbles*.95);
      return vec4(sqrt(max(lit,vec3(0.))),smoothstep(-.55,.55,p.y-y+float(j)*2.));
    }
    prev = cell;
    nearY = y;
  }
  return vec4(0.);
}
// Suspended flecks drift at different rates with distance from the camera.
float marineSnow(vec2 p) {
  vec3 seed = fract(floor(p).xyx*vec3(.1031,.11369,.13787));
  seed += dot(seed,seed.yzx+19.19);
  vec3 r = fract((seed.xxy+seed.yzz)*seed.zyx);
  vec2 offset = fract(p)-(.12+.76*r.xy);
  return r.z*r.z*exp(-dot(offset,offset)*mix(170.,700.,r.z));
}
// Trace a camera ray through the disturbed face of the rising pool.
// The short waves ride on the longer wakes from falling stones.
vec4 flood(vec2 p, float t, float depth, vec4 front) {
  vec2 q = p / span;
  vec2 dx = vec2(1./float(textureSize(wakes,0).x),0.);
  vec2 slope = vec2(texture(wakes,q+dx).r-texture(wakes,q-dx).r,
                    texture(wakes,q+dx.yx).r-texture(wakes,q-dx.yx).r)*1.35;
  vec3 phase = vec3(dot(p,vec2(.029,.019)),dot(p,vec2(-.018,.051)),dot(p,vec2(.048,-.036)))
               - vec3(1.67,2.09,2.21)*t;
  float large = roll((p-vec2(32.,12.)*t)/vec2(315.,223.))-.56;
  float small = swell((p+vec2(13.,-17.)*t)/vec2(183.,95.))-.56;
  vec3 wave = cos(phase+large*1.4);
  slope += vec2(dot(wave,vec3(.089,-.044,.057)),dot(wave,vec3(.058,.123,-.043)));
  float rim = exp(-abs(depth)*.082);
  slope += vec2(large,small)*(.31+.66*rim);
  slope += vec2(front.g*.74,-.32)*rim;
  vec3 normal = normalize(vec3(-slope,1.));
  vec3 ray = refract(vec3(0.,0.,-1.),normal,1./1.333);
  float d = max(0.,depth);
  float distance = 86.+min(41.,d*.14);
  vec2 bend = distance*ray.xy/max(.3,-ray.z);
  vec2 hit = p+bend;
  vec2 scene = (hit+vec2(0.,top))/vec2(span,height);
  vec3 wall = textureLod(vista,scene,0.).rgb;
  vec4 stone = stoneAtUV(hit/span);
  float solid = stone.a*(1.-step(span,hit.y));
  vec3 rock = mix(wall,stone.rgb,solid);
  // Use the long-wave curvature for the ray footprint. Fine capillary
  // detail scatters light within a pixel instead of producing sharp caustics.
  vec3 k = sin(phase+large*1.4)*(.25*distance);
  float xx = 1.-dot(k,vec3(.00258,.00079,.00274));
  float yy = 1.-dot(k,vec3(.00110,.00627,.00155));
  float xy = dot(k,vec3(.00169,-.00224,-.00205));
  float focus = clamp(1./abs(xx*yy-xy*xy),.53,1.8);
  vec3 transmittance = exp(-vec3(1.14,.62,.41)*(.22+d*.00113));
  vec3 ambient = vec3(.005,.072,.12)*(1.-.4*sat(d/640.));
  // Sunlight entering through the churning lip spreads into shafts below it.
  float beam = roll(vec2(p.x-.21*d+11.*large-12.*t,.18*d-6.*t)/vec2(235.,273.));
  float shafts = smoothstep(.47,.76,beam)*exp(-d*.0042);
  float light = .68+.31*(focus-1.)+.18*large+.4*shafts;
  vec3 through = rock*rock*transmittance*light + ambient*(1.-transmittance);
  through += vec3(.008,.025,.036)*(max(0.,focus-1.)*exp(-d*.0033)+.4*shafts);
  vec3 color = sqrt(max(vec3(0.),through));
  // Beyond the cliff, only scattered light reaches the eye. The shafts
  // spread out and lose contrast as they travel down from the surface.
  float openWater = smoothstep(span-80.,span-12.,hit.y)*(1.-solid);
  if(openWater>0.) {
    float below = max(0.,p.y-span);
    float sun = (p.x-.48*span)/(1.+below*.0016)-.23*below;
    float rays = roll(vec2(sun*.0024+.009*t,.24+.00022*below+.008*t));
    float veil = swell(vec2(sun*.0013-.011*t,.67+.00014*below));
    float scatter = smoothstep(.36,.76,.65*rays+.35*veil);
    float lightPath = exp(-.0038*below-.0016*d-.000009*sun*sun);
    vec3 sea = wall*(.63+.31*exp(-.002*d));
    sea += vec3(.035,.18,.225)*lightPath*(.25+scatter);
    vec2 drift = p+.16*bend;
    float flecks = marineSnow((drift-t*vec2(3.,5.))/33.)
      + .45*marineSnow((drift+vec2(41.,-2.*t))/19.);
    sea += ice*flecks*(.08+.47*lightPath*(.4+scatter));
    color = mix(color,sea,openWater);
  }
  // Entrained air remains visible just below breaking crests.
  float foam = smoothstep(.12,.76,front.b+.0016*abs(front.a)+small+.47*large);
  color *= 1.-.44*rim;
  color += ice*rim*(.064+.71*foam+.16*smoothstep(.06,.21,small+large));
  return vec4(color,1.);
}
void main(){
  vec2 p = uv*vec2(span,height)-vec2(0.,top);
  float t = elapsed;
  if(p.y < -23.){
    vec3 farWater=canyon(p,t);
    float haze=1.-smoothstep(-54.,-24.,p.y);
    color=vec4(farWater*haze,haze);
    return;
  }
  float x=uv.x*float(textureSize(waterline,0).x-1);
  int i=int(x);
  vec4 front=sliceAt(i,fract(x),lastRow);
  float frontY=front.r+float(lastRow)*pitch*viewSlope;
  float submerged=p.y-frontY;
  if(submerged>=0.) {
    color=flood(p,t,submerged,front);
    return;
  }
  vec4 basin=vec4(0.);
  if(submerged > -70.) {
    basin=freeSurface(p,t,i,fract(x),front,frontY);
    if(basin.a>=1.) {
      color=basin;
      return;
    }
  }
  vec2 st=vec2(p.x/span,(p.y+bounds.x)/bounds.y);
  vec4 f = texture(field,st);
  vec2 speed = (texture(momentum,st).rg*255.-vec2(128.,0.))/vec2(.22,.21);
  vec4 sheet = texture(runoff,st);
  vec2 slip = (sheet.ga*255.-vec2(128.,0.))/vec2(.25,.27);
  vec4 soaked = texture(substrate,st);

  // Aerated water between the blocks. The surface is reconstructed from
  // particle mass, with light scattered by air entrained at impacts.
  float fast=sat(length(speed)/375.);
  float plume=advect(p,speed*.62,t,vec2(183.,267.),3.6);
  float curl=advect(p,speed*.43,t,vec2(112.,154.),3.1);
  vec2 offset = (vec2(plume,curl)-.55)*vec2(8.,6.);
  vec4 bank = current(p+offset);
  float gap=mix(f.a,bank.a,.26);
  float bubble=sat(.72*bank.b+f.b*.48);
  float lip=mix(f.g,bank.g,.68);
  float volume = mix(f.r,bank.r,.7);
  float depth = volume*gap;
  float edge = sat(depth*1.35+lip*.83);
  vec2 stepX = vec2(2.,0.);
  vec2 center=p+offset;
  vec2 bankSlope=.25*vec2(surfaceHeight(center+stepX)-surfaceHeight(center-stepX),
                            surfaceHeight(center+stepX.yx)-surfaceHeight(center-stepX.yx));
  vec3 streamN = normalize(vec3(-bankSlope+edge*(vec2(plume,curl)-.55),1.));
  float scatter = sat(.21*bubble+.12*lip+.19*fast+.21*depth);
  float frothAmount = smoothstep(.04,1.09,scatter+(plume-.56)*1.32+(curl-.56)*.82);
  vec3 water = mix(shade,ice, .09 + .69*frothAmount);
  water += ice * (.35*pow(max(0.,dot(streamN,normalize(vec3(-.12,-.61,.84)))),21.)+.16*(1.-streamN.z));
  float cover = smoothstep(.08,.59,depth + (plume-.53)*edge*.36);
  float crest = smoothstep(.075,.84,lip + .23*bubble + (curl-.53)*.78)*sat(2.45*lip + gap*bubble);
  float fade = smoothstep(-8.,16.,p.y)*(1.-smoothstep(span+55.,span+213.,p.y));
  float alpha = fade*sat(max(cover,crest)*(.56+.18*scatter));

  // A clear film crossing the exposed face. Use only the local water
  // thickness and pore saturation to change the dry material.
  vec4 dry = stoneAtUV(p/span);
  float ripple = advect(p,slip*.79,t,vec2(151.,249.),4.2);
  float fine = advect(p,slip*.59,t,vec2(103.,125.),3.8);
  vec2 texel=1./vec2(span,bounds.y);
  vec2 u=vec2(1.3/span,0.);
  vec2 grain=.43*vec2(texture(masonry,p/span+u).g-texture(masonry,p/span-u).g,
                       texture(masonry,p/span+u.yx).g-texture(masonry,p/span-u.yx).g);
  // Perturb the free surface at sub-cell scales. Keep pore storage in
  // material coordinates so a damp patch cannot drift with the stream.
  vec2 capillary = vec2(ripple-.55,fine-.55);
  vec2 spot = st + (capillary*vec2(9.,5.)+grain*2.)*texel;
  float body = texture(runoff,spot).r;
  float trail = soaked.r;
  float coating = smoothstep(.036,.45,trail+body);
  float moisture = max(soaked.g,coating);
  float lens = max(trail*.72,body);
  float thickness = 2.1*trail + 4.6*body;
  // Central differences across the interpolated film replace discontinuous
  // derivatives at boundaries of the finite volumes.
  vec2 dx = vec2(2.6*texel.x,0.), dy=vec2(0.,2.6*texel.y);
  vec2 sx = texture(substrate,st+dx).rb-texture(substrate,st-dx).rb;
  vec2 sy = texture(substrate,st+dy).rb-texture(substrate,st-dy).rb;
  vec2 waterSlope = vec2(texture(runoff,spot+dx).r-texture(runoff,spot-dx).r,
                          texture(runoff,spot+dy).r-texture(runoff,spot-dy).r);
  vec2 stoneSlope = vec2(sx.y,sy.y)*2.1 + grain*1.53;
  vec2 slope = stoneSlope*(.76-.52*lens) + vec2(sx.x,sy.x)*.68 + waterSlope*1.02;
  slope += capillary*vec2(1.52,1.24)*body;
  vec3 n = normalize(vec3(-slope,1.));
  vec3 ray = refract(vec3(0.,0.,-1.),n,1./1.333);
  vec2 path = ray.xy * thickness / max(.2,-ray.z);
  vec4 bottom = stoneAtUV((p+path)/span);
  vec3 base = mix(dry.rgb,bottom.rgb,bottom.a*coating);
  vec3 transmission = base*base*mix(vec3(1.),vec3(.51,.56,.61),moisture);
  transmission *= exp(-vec3(.043,.017,.009)*thickness);
  float rough = mix(.42,.092,coating) + .055*sat(length(grain)*6.);
  vec3 spec = reflection(n,p,rough);
  // Reflected strip of sky between the canyon walls.
  vec3 windowLight = normalize(vec3(-.23,-.21,.96));
  spec += ice * glint(n,windowLight,rough*.89)*4.6*sat(1.8*lens);
  // The upper cataract and the bright walls are extended light sources.
  vec3 reflectionRay = reflect(vec3(0.,0.,-1.),n);
  float sky = smoothstep(.13,.75,-reflectionRay.y);
  float ridge = smoothstep(.16,.89,abs(reflectionRay.x));
  spec += ice*fresnel(n.z)*(sky*4.1 + ridge*2.7);
  float air = smoothstep(.34,.9,sheet.b+(ripple-.54)*.25)*body;
  vec3 radiance = transmission*(1.-fresnel(n.z)) + spec*sat(coating+.16*soaked.g);
  vec3 lit = sqrt(mix(radiance,ice*ice,.67*air));
  float painted = sat(moisture*3.);

  // A stream becomes a free sheet where a stone disappears. In the plunge
  // pool the suspended spray persists after the particle clears the surface.
  float sheetCover=smoothstep(.03,.61,body)*gap*fade;
  float veil=sheetCover*(.32+.39*sheet.b);
  vec3 glass = mix(shade,ice,.13+.35*ripple+.27*sheet.b) + spec*body;
  water=mix(water,glass,veil/max(.001,alpha+veil));
  alpha=max(alpha,veil);
  float mist = smoothstep(span-15.,span+121.,p.y) * (1.-smoothstep(span+120.,span+207.,p.y));
  water=mix(water,ice,mist*.67);
  alpha=mix(alpha, (.23+.39*curl)*max(volume,bubble),mist);
  vec4 backdrop=vec4(0.);
  if(p.y>span)backdrop=texture(vista,uv);
  else if(p.y>=0.)backdrop=vec4(mix(dry.rgb,lit,painted)*dry.a,dry.a);
  color=mix(backdrop,vec4(water,1.),alpha);
  color=mix(color,vec4(basin.rgb,1.),basin.a);
}`

function compile(gl, vertex, fragment) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return null
  }
  return program
}

function pipeline(gl) {
  const program = compile(gl, vertex, fragment)
  const slab = compile(gl, slabVertex, slabFragment)
  if (!slab || !program) return null
  const slabUniform = (name) => gl.getUniformLocation(slab, name)
  const slabTime = slabUniform('elapsed')
  const indices = slabIndices()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  gl.useProgram(slab)
  gl.uniform1i(slabUniform('vista'), 0)
  gl.uniform1i(slabUniform('froth'), 1)
  gl.uniform1i(slabUniform('surface'), 8)
  gl.uniform1f(slabUniform('span'), W)
  gl.activeTexture(gl.TEXTURE8)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, columns, rows, 0, gl.RGBA, gl.FLOAT, null)
  gl.useProgram(program)
  const location = (name) => gl.getUniformLocation(program, name)
  const [time, top, height, bounds] = ['elapsed', 'top', 'height', 'bounds'].map(location)
  gl.uniform1f(location('span'), W)
  gl.uniform1i(location('wakes'), 10)
  gl.activeTexture(gl.TEXTURE10)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, resolution, resolution, 0, gl.RED, gl.UNSIGNED_BYTE, null)
  gl.uniform1i(location('waterline'), 9)
  gl.activeTexture(gl.TEXTURE9)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cross, basinRows, 0, gl.RGBA, gl.FLOAT, null)
  const slots = ['vista', 'froth', 'field', 'runoff', 'masonry', 'substrate', 'momentum', 'routes'].map(
    (name, i) => {
      const texture = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      const wrap = i === 1 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i < 2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
      gl.uniform1i(location(name), i)
      return texture
    },
  )
  const routes = gorgeMap()
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    routes.width,
    routes.height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    routes.data,
  )
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const board = masonry(gl, compile, slots[4])
  const spray = sprayPass(gl, compile)
  const glass = glassPass(gl, compile)
  if (!board || !spray || !glass) return null
  let uploaded
  return {
    board,
    spray,
    glass,
    setup(vista, texture, map, y, h) {
      uploaded = null
      gl.useProgram(slab)
      gl.uniform1f(slabUniform('top'), y)
      gl.uniform1f(slabUniform('height'), h)
      gl.useProgram(program)
      gl.uniform1f(top, y)
      gl.uniform1f(height, h)
      gl.uniform2f(bounds, map.start, map.height * map.pitch)
      ;[vista, texture].forEach((image, i) => {
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, slots[i])
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.generateMipmap(gl.TEXTURE_2D)
      })
      for (const unit of [gl.TEXTURE2, gl.TEXTURE3, gl.TEXTURE5]) {
        gl.activeTexture(unit)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, map.width, map.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      }
      gl.activeTexture(gl.TEXTURE6)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, map.width, map.height, 0, gl.RG, gl.UNSIGNED_BYTE, null)
    },
    draw(map, t, view, surface, { sample, ripples }) {
      // Upload before drawing so the two water passes can share the same render target.
      if (uploaded !== map) {
        uploaded = map
        gl.activeTexture(gl.TEXTURE8)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RGBA, gl.FLOAT, surface)
        gl.activeTexture(gl.TEXTURE2)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, map.width, map.height, gl.RGBA, gl.UNSIGNED_BYTE, map.pixels)
        gl.activeTexture(gl.TEXTURE3)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, map.width, map.height, gl.RGBA, gl.UNSIGNED_BYTE, map.film)
        gl.activeTexture(gl.TEXTURE5)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, map.width, map.height, gl.RGBA, gl.UNSIGNED_BYTE, map.coat)
        gl.activeTexture(gl.TEXTURE6)
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, map.width, map.height, gl.RG, gl.UNSIGNED_BYTE, map.motion)
      }
      gl.activeTexture(gl.TEXTURE9)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cross, basinRows, gl.RGBA, gl.FLOAT, sample())
      gl.activeTexture(gl.TEXTURE10)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, resolution, resolution, gl.RED, gl.UNSIGNED_BYTE, ripples)
      board.render(view)
      gl.useProgram(slab)
      gl.uniform1f(slabTime, t)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.useProgram(program)
      gl.uniform1f(time, t)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}

export function waterfall(element, vista, view) {
  const canvas = gameCanvas(element)
  const gl = canvas.getContext('webgl2', { antialias: false, depth: true })
  let gpu = gl && pipeline(gl),
    ready = false, interior
  // Leave the simulation, stone detail and UI alone when fill rate is limited.
  const resolutionScale = waterScale()
  function size(h, gap) {
    const scale = resolutionScale(ready ? gap : 0)
    const width = Math.round(Math.min(1050, vista.width) * scale)
    if (ready && canvas.width === width) return
    canvas.width = width
    canvas.height = Math.round((width * h) / W)
    gl.viewport(0, 0, width, canvas.height)
  }
  function attach() {
    if (gpu && interior) gpu.board.reset(interior)
    view.setPainter(interior && gpu?.board)
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    gpu = null
    attach()
    element.hidden = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    gpu = pipeline(gl)
    attach()
    ready = false
  })
  return {
    get hardware() {
      return !!gpu
    },
    get independent() {
      return !!gpu && canvas !== element
    },
    setBoard(texture) {
      interior = texture
      attach()
      element.hidden = true
      ready = false
    },
    resize() {
      element.hidden = true
      ready = false
    },
    render(map, texture, t, top, h, surface, pool, elapsed, foam, drops, effects) {
      if (!gpu) return false
      size(h, elapsed)
      if (!ready) {
        gpu.setup(vista, texture, map, top, h)
        ready = true
      }
      if (element.hidden) element.hidden = false
      gpu.draw(map, t, view, surface, pool)
      gpu.spray(top, h, t, map.beads, foam, pool, view.stones, effects)
      gpu.glass(drops, top, h)
      return true
    },
  }
}
