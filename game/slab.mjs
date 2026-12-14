import { columns, rows, pitch, rim } from './spillway.mjs'

// The top grid rolls over a bevel and continues down the wall. The two
// extra columns close the half-cell at each bank. Depth resolves folds
// in the free surface seen at a grazing angle.
const width = columns + 2,
  height = rows + 72
export function slabIndices() {
  const indices = new Uint16Array(6 * (width - 1) * (height - 1))
  let k = 0
  for (let j = 0; j < height - 1; j++)
    for (let i = 0; i < width - 1; i++) {
      const a = j * width + i,
        b = a + width
      indices[k++] = a
      indices[k++] = b
      indices[k++] = a + 1
      indices[k++] = a + 1
      indices[k++] = b
      indices[k++] = b + 1
    }
  return indices
}

export const slabVertex = `#version 300 es
uniform highp sampler2D surface;
uniform float top, height, span;
out vec3 pos, normal;
out vec2 extent, velocity;
out float water;
const int last=${rows - 1};
const float stepSize=${pitch}.;
const float rim=${rim}.;
vec4 cell(ivec2 ij){
  return texelFetch(surface,clamp(ij,ivec2(0),ivec2(${columns - 1},last)),0);
}
vec3 position(ivec2 ij,vec4 liquid){
  float x=(float(ij.x)+.5)*stepSize;
  float lip=liquid.x + liquid.y;
  if(ij.y<0)return vec3(x,lip+12.,-113.);
  if(ij.y<=last)return vec3(x,lip,float(ij.y-last)*stepSize);
  float d=float(ij.y-last);
  float arc=min(1.,d/3.)*1.5707963;
  float drop=max(0.,d-3.)*12.;
  float grain=sin(.13*x+.041*drop)+.6*cos(.268*x-.017*drop);
  float wall=smoothstep(0.,55.,drop);
  float z=sin(arc)*(5.+liquid.y*.77*(1.-wall))+grain*min(1.,drop/12.)*(1.+wall*2.);
  return vec3(x,lip-liquid.y*wall-6.*(1.-cos(arc))-drop,z);
}
void main(){
  ivec2 ij=ivec2(gl_VertexID%${width}-1,gl_VertexID/${width}-1);
  vec4 data=cell(ij);
  pos=position(ij,data);
  ivec2 i=ivec2(1,0),j=ivec2(0,1);
  vec3 dx=position(ij+i,cell(ij+i))-position(ij-i,cell(ij-i));
  vec3 dz=position(ij+j,cell(ij+j))-position(ij-j,cell(ij-j));
  normal=normalize(cross(dz,dx));
  water=data.g;
  velocity=data.ba;
  float run=float(ij.y-last);
  extent=vec2(pos.x,min(0.,run)*stepSize+min(3.,max(run,0.))*3.+max(0.,run-3.)*12.);
  float y=top+rim-pos.y+.34*pos.z;
  gl_Position=vec4(2.*pos.x/span-1.,1.-2.*y/height,-(pos.z+.34*pos.y)/512.,1.);
}`

export const slabFragment = `#version 300 es
precision highp float;
uniform sampler2D froth,vista;
uniform float elapsed,top,height,span;
in vec3 pos,normal;
in vec2 extent,velocity;
in float water;
out vec4 color;
const vec3 sky=vec3(.84,.945,1.);
float sat(float v){return clamp(v,0.,1.);}
float noise(vec2 p,float lod){return textureLod(froth,p,lod).g;}
// Advect foam and capillary ripples in surface coordinates. The two
// paths straddle a phase reset and follow the local discharge.
float eddies(vec2 p,vec2 v,float t,float lod){
  float a=fract(t), b=fract(t+.5);
  return mix(noise(p-(a-.5)*v,lod),noise(p-(b-.5)*v+vec2(.41,.23),lod),abs(2.*a-1.));
}
void main(){
  float front=smoothstep(-5.,8.,extent.y);
  vec2 p=extent;
  float x=p.x/span;
  vec2 uv=vec2(.88+.089*sin(x*16.+p.y*.004),.73+.18*sin(.024*p.y+.007*p.x));
  vec3 stone=textureLod(vista,uv*vec2(1.,(top-96.)/height),0.).rgb;
  float grit=noise(p/vec2(474.,675.),1.35);
  float cut=noise(p/vec2(182.,249.),2.26);
  float light=sat(dot(normalize(normal),normalize(vec3(-.38,.84,.36)))+.82*(cut-.57));
  float bright=pow(sat(normal.y+.93*(grit-.56)),6.);
  vec3 rock=(.64+.81*light)*mix(stone,vec3(.16,.19,.21),.42)*(.06+1.67*grit)+sky*bright*.25;
  rock+=sky*smoothstep(.61,.97,cut+.14*(grit-.55))*(.1+.33*light);
  float boardY=${rim}.-pos.y+.34*pos.z;
  vec2 screen=vec2(x,(top+boardY)/height);
  vec3 baseRock=textureLod(vista,screen,0.).rgb;
  vec3 wall=mix(rock,baseRock,.76+.24*smoothstep(span-98.,span,boardY));
  if(boardY>66.){
    color=vec4(wall,1.);
    return;
  }
  float time=elapsed;
  vec2 v=velocity;
  v.y=mix(v.y,sqrt(v.y*v.y+2.*1150.*max(0.,p.y)),front);
  float speed=length(v);
  // Break up the contact line with the same granite grain as the dry shelf.
  float depth=max(0.,water+(grit+cut-1.12)*min(2.1,water*2.));
  float wet=smoothstep(.08,2.15+front*1.32,depth);
  vec2 scale=vec2(599.,693.);
  vec2 base=vec2(0.,78.);
  vec2 drift=(p+vec2((grit-.56)*7.,0.)-time*base)/scale;
  vec2 delta=clamp(v-base,vec2(-42.,-63.),vec2(42.,64.))/scale;
  float a=eddies(drift,delta*.38,time*2.63,2.25-front*.89);
  float b=eddies(drift*1.49+vec2(.35,.66),delta*.63,time*2.36,2.77-front*1.02);
  float fine=eddies(drift*2.08+vec2(.13,.41),delta*.78,time*2.67,3.01-front*1.17);
  float lens=mix(a,b,.34);
  vec3 n=normalize(normal+vec3((b-.57)*1.15,(a-.57)*front,.73*(a-.57)*(1.-front))
                   +(fine-.57)*vec3(.45,.11,.48));
  vec3 eye=normalize(vec3(0.,.34,1.));
  vec3 ray=reflect(-eye,n);
  vec2 scene=vec2(.5+ray.x*.51+(x-.5)*.16,.61-.48*ray.y);
  vec3 gorge=textureLod(vista,scene*vec2(1.,(top-96.)/height),4.5).rgb;
  float F=.02037+.97963*pow(1.-sat(dot(n,eye)),5.);
  float highlight=pow(sat(dot(ray,normalize(vec3(-.24,.73,-.71)))),45.);
  vec3 reflected=gorge*gorge*1.38+sky*(.13+.42*sat(ray.y)+1.35*highlight);
  vec3 bed=mix(rock*rock,vec3(.018,.061,.086),sat(depth*.14));
  vec3 clearWater=mix(bed,reflected,min(.62,F))+.16*sky*pow(sat(dot(ray,normalize(vec3(.14,.6,.89)))),22.);
  float strike=(1.-smoothstep(-94.,-48.,p.y))*smoothstep(.8,5.5,depth);
  float crest=smoothstep(43.,156.,speed)*smoothstep(-43.,-4.,p.y);
  float foam=smoothstep(.38,1.05,lens+.35*(fine-.56)+.18*strike+.07*crest);
  float aeration=(.05+.12*strike+.79*foam)*mix(.68,1.,sat(depth*.23));
  vec3 waterLight=sqrt(mix(clearWater,sky*sky,sat(aeration)));
  float glints=smoothstep(.74,.95,b+.4*(a-.56)+.4*(fine-.56));
  waterLight+=sky*(smoothstep(.66,.97,max(a,b))*.13+glints*.14);
  vec3 excess=max(waterLight-.82,vec3(0.));
  waterLight+=excess/(1.+4.4*excess)-excess;
  float bank=smoothstep(.10,.37,x)*(1.-smoothstep(.57,.90,x));
  float shade=mix(.38,1.,bank)+.28*smoothstep(-25.,-4.,pos.z)*(1.-bank);
  vec3 lit=mix(rock,waterLight,wet);
  float blend=smoothstep(6.,61.,boardY+16.*(grit-.56));
  color=vec4(mix(lit*mix(shade,1.,front),wall,blend),1.);
}`
