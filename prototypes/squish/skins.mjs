// Five materials over the same fields. Board coordinates run right and down, one unit per cell.
const rgb = (...list) => list.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))

export const prelude = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D F0,F1,F2,G;
uniform vec2 uRes,uOrg; uniform float uCell,uTime; uniform vec3 uPal[5]; uniform vec4 uBlast[8];
out vec4 o;
struct Blob{ int k; float f,t,h,melt,stress,r2,seed,cov,nz; vec2 g,n,uv; vec3 c; };
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash2(vec2 p){ return vec2(hash(p),hash(p+71.7)); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec2 place(vec2 px){ return (vec2(px.x,uRes.y-px.y)-uOrg)/uCell; }
vec4 glow(vec2 p){ vec2 q=p*uCell+uOrg; return texture(G,vec2(q.x,uRes.y-q.y)/uRes); }
float at(vec4 a, float b, int k){ return pow(k<4?a[k]:b,.4); }
Blob read(vec2 off){
  ivec2 c=ivec2(gl_FragCoord.xy+vec2(off.x,-off.y)*uCell);
  vec4 a=texelFetch(F0,c,0), b=texelFetch(F1,c,0);
  Blob s; s.k=4; s.f=b.x;
  for(int k=0;k<4;k++) if(a[k]>s.f){ s.f=a[k]; s.k=k; }
  s.f=pow(s.f,.4); s.cov=0.; if(s.f<.3) return s;
  int k=s.k; ivec2 e=ivec2(1,0);
  vec2 d=vec2(at(texelFetch(F0,c+e,0),texelFetch(F1,c+e,0).x,k)-at(texelFetch(F0,c-e,0),texelFetch(F1,c-e,0).x,k),
              at(texelFetch(F0,c-e.yx,0),texelFetch(F1,c-e.yx,0).x,k)-at(texelFetch(F0,c+e.yx,0),texelFetch(F1,c+e.yx,0).x,k))/2.;
  s.cov=clamp((s.f-.5)/max(length(d),.004)+.5,0.,1.);
  s.g=d*uCell;
  // A lone dome levels off near t = .37. Overlapping equals keep rising smoothly.
  s.t=min(1.,exp(1.-2.*s.f)); s.h=min(1.15,sqrt((1.-s.t)/.64));
  s.n=-s.g*.47*pow(s.t,.8); float l=length(s.n); s.n*=min(1.,.985/max(l,1e-4)); s.nz=sqrt(1.-dot(s.n,s.n));
  vec4 u=texelFetch(F2,c,0)/max(b.w,1e-3);
  s.uv=u.xy; s.r2=u.z; s.seed=u.w; s.melt=b.y/max(b.w,1e-3); s.stress=b.z/max(b.w,1e-3); s.c=uPal[k];
  return s; }
// A dark-to-light wave crossing the board after each burst.
float wave(vec2 p, float speed, float width){ float s=0.;
  for(int i=0;i<8;i++){ vec4 b=uBlast[i]; if(b.w<=0.) continue; float x=length(p-b.xy)-speed*b.z;
    s+=b.w*sin(x*6.2832/width)*exp(-x*x/(width*width)-b.z*2.6); } return s; }
float inside(vec2 p){ return step(0.,min(min(p.x,p.y),min(7.-p.x,7.-p.y))); }
`
const main = `
void main(){ vec2 p=place(gl_FragCoord.xy); vec3 c=ground(p); Blob s=read(vec2(0));
  if(s.cov>0.) c=mix(c,body(p,s),s.cov); o=vec4(finish(c,p),1); }`

const lightbox = {
  id: 'lightbox',
  name: 'Lightbox',
  palette: rgb('#f52a48', '#ffd51f', '#22a2ff', '#6ad12f', '#a347ea'),
  blur: 0.5,
  spray: { n: 11, g: 34, drag: 1.2, life: 0.8, size: 1 },
  voice: { wave: 'sine', base: 230, rise: 2.4, ring: 0.11, wet: 0.9, room: 0.1 },
  main,
  glsl: `
vec3 table(vec2 p){ float v=length((p-vec2(3.5,3.2))/vec2(6.,9.)); return mix(vec3(1.0,.985,.955),vec3(.93,.875,.82),smoothstep(.35,1.25,v)); }
vec3 ground(vec2 p){
  p+=.02*wave(p,7.,1.2);
  vec3 b=table(p);
  if(inside(p)>.5){ vec2 c=fract(p)-.5; float d=box(c,vec2(.475),.2);
    b*=1.-.045*smoothstep(.02,-.05,d)-.05*smoothstep(.05,0.,abs(d+.02))*(.5-c.y); b+=.05*smoothstep(.03,0.,abs(d-.005))*smoothstep(-.1,.5,c.y); }
  vec4 s=glow(p-vec2(.05,.12)), w=glow(p-vec2(.02,.05));
  vec3 tint=s.rgb/max(s.a,.01);
  b*=mix(vec3(1),tint*.8+.12,min(1.,s.a*.95)); b*=1.-.22*w.a*w.a;
  b+=tint*pow(s.a,2.5)*.32;
  return b; }
float pane(vec2 r, vec2 c, vec2 s){ vec2 q=r-c; q=mat2(.93,-.36,.36,.93)*q; return smoothstep(.09,-.07,box(q,s,.1)); }
vec3 body(vec2 p, Blob s){
  vec2 n=s.n; vec3 L=table(p-n*.4*s.h);
  float far=max(dot(n,vec2(.52,.78)),0.), nearer=max(dot(n,vec2(-.5,-.75)),0.);
  // Lit from below: the gel gathers light on one side and goes deep at the other.
  float m=clamp(1.12-.86*length(n-vec2(.30,.40)),0.,1.); m=m*m*(3.-2.*m);
  vec3 deep=pow(s.c+.02,vec3(1.7))*.86, clear=mix(s.c,vec3(1),.16+.22*m)*1.08;
  vec3 c=L*mix(deep,clear,m); c+=mix(s.c,vec3(1),.5)*.55*pow(far,2.5)*s.t;
  c*=1.+.05*(noise(s.uv*26.+s.seed*90.)-.5);
  // The tray shows through, bent by the dome.
  vec2 under=p-n*.22*s.h, w=abs(fract(under+.5)-.5); c*=1.-.16*smoothstep(.05,.0,min(w.x,w.y))*(1.-s.t*.7);
  // Bubbles set into the gel.
  vec2 q=s.uv*7.5+s.seed*50., i=floor(q); vec2 j=hash2(i)*.6+.2; float R=.05+.13*hash(i+9.);
  if(hash(i+3.)>.74&&s.r2<.75){ vec2 e=(fract(q)-j)/R; float l=length(e); c*=1.-.22*smoothstep(1.,.75,l)*smoothstep(.3,.95,l); c+=.35*s.c*smoothstep(.6,0.,length(e-vec2(.35,.4))); }
  vec4 near=glow(p+n*.5); c=mix(c,c*.55+near.rgb*.6,.3*(1.-s.nz)*near.a);
  vec2 r=2.*s.nz*n;
  float k=pane(r,vec2(-.42,-.62),vec2(.27,.15)); c=mix(c,vec3(1),k*.93);
  c+=.36*pane(r,vec2(.5,.66),vec2(.16,.05))*(s.c*.5+.5);
  c+=vec3(1)*.5*pow(1.-s.nz,4.)*(.35+.65*nearer);
  return c; }
vec3 finish(vec3 c, vec2 p){ c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.06); return clamp(c,0.,1.); }`,
}

const culture = {
  id: 'culture',
  name: 'Culture',
  palette: rgb('#ff3d7f', '#ffb52e', '#3f8cff', '#3dff8f', '#d9dcff'),
  blur: 1.1,
  spray: { n: 16, g: 0, drag: 4.2, life: 1.5, size: 0.72 },
  voice: { wave: 'sine', base: 130, rise: 1.9, ring: 0.22, wet: 0.5, room: 0.65 },
  main: `
void main(){ vec2 p=place(gl_FragCoord.xy); vec3 c=ground(p); Blob s=read(vec2(0));
  if(s.cov>0.) c=c*(1.-.55*s.cov)+body(p,s)*s.cov;
  // Lens fringe.
  Blob w=read(vec2(.03,.012)); if(w.cov>0.){ float e=exp(-pow((1.-w.t)*7.,2.)); c+=vec3(.02,.12,.3)*e; }
  o=vec4(finish(c,p),1); }`,
  glsl: `
float line(float x, float w){ return smoothstep(w,0.,abs(x)); }
vec3 ground(vec2 p){
  p+=.035*wave(p,5.5,1.4);
  vec3 b=vec3(.004,.014,.022);
  float f=fbm(p*1.3+vec2(uTime*.02,0)); float n=1.-abs(2.*fbm(p*2.1+f*2.2)-1.); b+=vec3(.01,.05,.06)*pow(n,7.);
  b+=vec3(.012,.04,.05)*f*f;
  // Counting-chamber rulings.
  float w=2./uCell+.006; vec2 g=abs(fract(p+.5)-.5); float in7=step(-.03,min(min(p.x,p.y),min(7.-p.x,7.-p.y)));
  b+=vec3(.05,.13,.15)*in7*(line(g.x,w)+line(g.y,w))*(.6+.5*noise(p*7.));
  vec2 i=floor(p*2.3+vec2(0,uTime*.05)), q=fract(p*2.3+vec2(0,uTime*.05))-hash2(i); b+=vec3(.2,.35,.38)*step(.8,hash(i+5.))*smoothstep(.035,0.,length(q))*.6;
  vec4 a=glow(p); b+=a.rgb*(.10+.22*a.a);
  return b; }
float mark(vec2 q, int k){
  if(k==0) return abs(length(q)-.105)-.038;
  if(k==1) return min(min(length(q-vec2(0,-.1)),length(q-vec2(.095,.065))),length(q-vec2(-.095,.065)))-.066;
  if(k==2) return box(mat2(.707,.707,-.707,.707)*q,vec2(.1),.035);
  if(k==3){ float a=atan(q.y,q.x); return length(q)-.12-.04*cos(5.*a+1.57); }
  return min(box(q-vec2(-.075,0),vec2(.042,.14),.042),box(q-vec2(.075,0),vec2(.042,.14),.042)); }
vec3 body(vec2 p, Blob s){
  vec2 u=s.uv; float sd=s.seed*60.;
  vec2 q=u*7.+sd; q+=.7*vec2(noise(q*.7+uTime*.35),noise(q*.7+9.-uTime*.3));
  float gran=noise(q*4.2)*noise(q*2.1+4.);
  float net=pow(1.-abs(2.*noise(q*1.5)-1.),9.);
  float edge=1.-s.t;
  vec3 c=s.c*(.05+.20*(1.-s.h*.55)+.34*gran);
  c+=s.c*.42*net*smoothstep(.02,.3,edge)*smoothstep(.22,.45,s.r2);
  c+=(s.c*.8+.25)*exp(-pow((edge-.035)*15.,2.))*1.15;
  c+=s.c*exp(-edge*5.)*.42;
  vec2 v=q*1.9, i=floor(v); float e=length(fract(v)-.25-.5*hash2(i)); if(hash(i+2.)>.7) c+=(s.c*.6+.35)*smoothstep(.17,.08,e)*.8*smoothstep(.1,.3,edge);
  float live=1.-smoothstep(.55,.9,s.r2), wob=.012*(noise(u*16.+uTime*.7+sd)-.5);
  float m=mark(u/1.12,s.k)+wob; float inn=smoothstep(.012,-.012,m)*live;
  float chroma=noise(u*30.+sd)*.7+.55;
  c=mix(c,(s.c*.85+.3)*chroma*1.25,inn); c+=s.c*.5*exp(-max(m,0.)*18.)*live;
  c*=1.+.9*s.melt*s.melt+.25*sin(uTime*1.3+sd)*.3;
  return c; }
vec3 finish(vec3 c, vec2 p){
  float r=length((gl_FragCoord.xy-.5*uRes)/uRes.y); c*=1.-.6*smoothstep(.28,.62,r);
  c=1.-exp(-c*1.55); c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.035; return max(c,0.); }`,
}

const quicksilver = {
  id: 'quicksilver',
  name: 'Quicksilver',
  palette: rgb('#ff5a4d', '#ffcf4a', '#3d7bff', '#1fc99a', '#e6e9f2'),
  blur: 0.6,
  spray: { n: 15, g: 52, drag: 0.3, life: 0.9, size: 0.85 },
  voice: { wave: 'triangle', base: 410, rise: 1.7, ring: 0.3, wet: 0.35, room: 0.35 },
  main,
  glsl: `
vec3 sky(vec2 p){ float y=(p.y+4.)/14.; y+=.05*sin(p.x*.6+1.);
  vec3 c=mix(vec3(1.,.80,.66),vec3(.96,.72,.80),smoothstep(.0,.45,y)); return mix(c,vec3(.62,.62,.86),smoothstep(.4,1.05,y)); }
vec3 ground(vec2 p){
  float w=wave(p,6.5,1.1); vec3 b=sky(p+vec2(0,2.4*w)); b+=.2*w;
  float d=box(p-3.5,vec2(3.56),.52); b*=1.-.07*smoothstep(.02,-.02,d); b+=.13*smoothstep(.03,0.,abs(d-.012))*smoothstep(2.,7.,p.y); b-=.09*smoothstep(.06,0.,abs(d+.03))*smoothstep(5.,0.,p.y);
  vec4 s=glow(p-vec2(.0,.16)), a=glow(p); b*=1.-.42*s.a; b=mix(b,b*.5+a.rgb*.45,.42*a.a);
  return b; }
// A studio: warm ceiling, dark horizon, two strip lights and a round one.
vec3 room(vec3 r){
  float y=-r.y+.07*sin(r.x*3.+1.3);
  vec3 c=mix(vec3(.13,.10,.19),vec3(.86,.70,.72),smoothstep(-.05,.16,y));
  c=mix(c,vec3(1.18,1.05,1.0),smoothstep(.12,.75,y));
  c=mix(c,mix(vec3(.30,.25,.42),vec3(.92,.74,.8),smoothstep(-.18,-.85,y)),smoothstep(-.03,-.30,y));
  vec2 q=r.xy; c+=2.1*smoothstep(.05,-.02,box(mat2(.96,-.28,.28,.96)*(q-vec2(-.5,-.5)),vec2(.07,.30),.06));
  c+=1.5*smoothstep(.04,-.02,box(q-vec2(.62,-.28),vec2(.035,.26),.03)); c+=1.1*smoothstep(.05,-.02,length(q-vec2(.3,.68))-.07);
  return c; }
vec3 body(vec2 p, Blob s){
  float flat_=mix(1.,.72,s.h); vec2 n=s.n*flat_; n+=.02*vec2(noise(p*3.+uTime*.3)-.5,noise(p*3.+7.-uTime*.3)-.5); float nz=sqrt(max(.02,1.-dot(n,n)));
  vec3 r=vec3(2.*nz*n,2.*nz*nz-1.); r.xy+=.045*(p-3.5)*vec2(1,.7); r.y+=.12*s.stress;
  vec3 e=room(r); float fres=pow(1.-nz,5.);
  vec3 f0=mix(s.c,s.c*s.c,.35);
  vec3 c=e*mix(f0,vec3(1),fres*.8);
  vec4 near=glow(p+n*.72); float side=smoothstep(.45,1.,length(n)); c=mix(c,near.rgb*mix(f0,vec3(1),.35)*1.15,.6*side*near.a*(1.-fres*.4));
  c*=.62+.38*smoothstep(0.,.35,1.-s.t);
  return c; }
vec3 finish(vec3 c, vec2 p){ c=c/(1.+.18*c)*1.12; return c+(hash(gl_FragCoord.xy)-.5)*.012; }`,
}

const tenants = {
  id: 'tenants',
  name: 'The Tenants',
  palette: rgb('#ff4b33', '#ffc629', '#2f57e0', '#1fae78', '#fff3df'),
  blur: 0.4,
  faces: true,
  spray: { n: 8, g: 40, drag: 0.6, life: 0.8, size: 1.25 },
  voice: { wave: 'triangle', base: 300, rise: 0.55, ring: 0.13, wet: 0.7, room: 0.05 },
  main,
  glsl: `
const vec3 ink=vec3(.13,.09,.22);
float dots(vec2 p, float tone, float a, float n){ vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p*n; vec2 c=fract(q)-.5; float r=sqrt(clamp(tone,0.,1.))*.62, w=n/uCell; return smoothstep(r+w,r-w,length(c)); }
vec3 ground(vec2 p){
  p+=.03*wave(p,7.,1.);
  vec3 wall=vec3(.98,.62,.70); vec3 b=wall;
  // Brick courses.
  float row=floor(p.y*4.); vec2 q=vec2(fract(p.x*1.6+.5*mod(row,2.)),fract(p.y*4.)); float br=step(q.x,.022)+step(q.y,.07); b=mix(b,vec3(.93,.50,.61),min(1.,br)*.8);
  b=mix(b,vec3(.90,.42,.56),.55*dots(p,smoothstep(3.,-5.,p.y)*.55+smoothstep(5.,10.,p.y)*.6,.4,11.));
  float d=box(p-3.5,vec2(3.62),.2); b=mix(b,ink,smoothstep(.02,-.0,box(p-3.5-vec2(.09,.11),vec2(3.62),.2)));
  b=mix(b,vec3(.55,.24,.46),smoothstep(.01,-.01,d));
  if(inside(p)>.5){ vec2 i=floor(p), c=fract(p)-.5; float w=box(c,vec2(.468),.13), a=1.5/uCell;
    vec3 room=hash(i+2.)>.5?vec3(.36,.20,.44):vec3(.31,.17,.40); room=mix(room,vec3(.44,.25,.5),.8*dots(p,.5*smoothstep(-.5,.5,-c.y),.8,13.));
    b=mix(b,room,smoothstep(a,-a,w)); }
  vec4 s=glow(p-vec2(.05,.09)); b=mix(b,b*vec3(.55,.42,.62),smoothstep(.45,.62,s.a)*.8);
  return b; }
vec3 body(vec2 p, Blob s){
  vec3 c=s.c; vec2 n=s.n;
  float shade=clamp(dot(n,vec2(.5,.72))*1.05-.22,0.,1.); vec3 deep=s.k==4?vec3(.96,.66,.62):s.c*vec3(.74,.52,.74);
  c=mix(c,deep,dots(p+.013,shade*.95,.62,15.));
  float lit=clamp(dot(n,vec2(-.52,-.72))*1.3-.72,0.,1.); c=mix(c,vec3(1.,.97,.9),dots(p,lit*1.2,.2,15.));
  // The key plate sits slightly off register.
  Blob k=read(vec2(-.016,-.012)); float e=(k.cov>0.&&k.k==s.k)?1.-k.t:0.;
  float w=.115+.03*noise(p*5.); c=mix(c,ink,smoothstep(w,w-.035,e));
  return c; }
vec3 finish(vec3 c, vec2 p){ float g=noise(gl_FragCoord.xy*.55)*.6+noise(p*90.)*.4; return clamp(c*(.93+.1*g)+.02,0.,1.); }`,
}

export const faces = `#version 300 es
precision highp float; in vec2 q; flat in vec4 mood; flat in vec2 more; flat in int kind; out vec4 o;
const vec3 ink=vec3(.13,.09,.22); vec4 acc=vec4(0);
void put(vec3 c, float d){ float w=max(fwidth(d),.002), a=smoothstep(w,-w,d); acc=vec4(c*a,a)+acc*(1.-a); }
float oval(vec2 p, vec2 r){ float k=length(p/r); return (k-1.)*min(r.x,r.y); }
float arc(vec2 p, float w, float bend, float th){ p.y-=bend*(1.-p.x*p.x/(w*w)); vec2 e=vec2(max(abs(p.x)-w,0.),p.y); return length(e)-th; }
void eye(vec2 c, vec2 r, float lid){
  float bliss=more.x, scare=mood.w;
  if(bliss>.5){ put(ink,arc(q-c,r.x*.8,-r.y*.7,.021)); return; }
  float open=(1.-mood.z)*(1.-lid*(1.-scare)); r*=1.+.2*scare; vec2 s=vec2(r.x,max(.012,r.y*open)); c.y+=r.y*(1.-open)*.45;
  put(ink,oval(q-c,s+.022)); if(open<.2) return; put(vec3(1.,.98,.93),oval(q-c,s));
  vec2 l=mood.xy*(r-.45*r)*vec2(.8,.8*open); float pr=min(r.x,r.y)*mix(.58,.36,scare);
  float d=max(length(q-c-l)-pr,oval(q-c,s)+.004); put(ink,d); put(vec3(1),max(length(q-c-l+pr*.36)-pr*.27,oval(q-c,s))); }
void mouth(vec2 c, float w, float bend){
  if(mood.w>.35&&more.x<.5){ float a=mood.w; vec2 r=vec2(.05+.02*a,.03+.06*a); put(ink,oval(q-c-vec2(0,.02),r)); put(vec3(1.,.42,.46),max(oval(q-c-vec2(0,.02),r-.014),-(q.y-c.y-.045))); return; }
  put(ink,arc(q-c,w,more.x>.5?max(bend,.06):bend,.019)); }
void main(){
  if(kind==0){ eye(vec2(0,-.06),vec2(.17,.165),0.); mouth(vec2(0,.21),.075,.035); }
  else if(kind==1){ eye(vec2(0,-.20),vec2(.072),0.); eye(vec2(-.105,-.015),vec2(.082),0.); eye(vec2(.105,-.015),vec2(.082),0.); mouth(vec2(0,.17),.10,.05); }
  else if(kind==2){ eye(vec2(-.145,-.03),vec2(.088,.095),.28); eye(vec2(.145,-.03),vec2(.088,.095),.28); if(more.x<.5&&mood.w<.4) put(ink,arc(q-vec2(0,-.175),.23,.035,.025)); mouth(vec2(0,.20),.10,-.03); }
  else if(kind==3){ eye(vec2(-.105,-.07),vec2(.125),0.); eye(vec2(.135,-.03),vec2(.078),0.); if(mood.w<.35||more.x>.5){ vec2 c=q-vec2(.01,.13); float d=max(oval(c,vec2(.13,.125)),-c.y); put(ink,d-.012); put(vec3(1.,.42,.46),d+.012); put(vec3(1),max(box_(c-vec2(-.03,.02),vec2(.028,.03)),d+.012)); } else mouth(vec2(0,.16),.1,.05); }
  else { eye(vec2(-.10,-.13),vec2(.08,.115),.5); eye(vec2(.10,-.13),vec2(.08,.115),.5); mouth(vec2(.02,.14),.06,.012); }
  o=acc; }`.replace('void mouth', 'float box_(vec2 p, vec2 b){ vec2 q=abs(p)-b; return max(q.x,q.y); }\nvoid mouth')

const isobar = {
  id: 'isobar',
  name: 'Isobar',
  palette: rgb('#c8321f', '#c98a00', '#1d4e9e', '#1f7a4d', '#4a3440'),
  blur: 0.95,
  spray: { n: 9, g: 0, drag: 5, life: 1.1, size: 0.9 },
  voice: { wave: 'sine', base: 520, rise: 0.8, ring: 0.42, wet: 0.18, room: 0.3 },
  main,
  glsl: `
const vec3 paper=vec3(.957,.929,.862);
// Constant-width lines wherever a height crosses a whole number.
float rule(float e, float slope, float px){ float d=abs(fract(e+.5)-.5)/max(slope,1e-3)*uCell; return smoothstep(px+.7,px-.7,d); }
float land(vec2 p){ vec4 a=glow(p); return 7.*fbm(p*.33+vec2(.0,uTime*.012))+2.6*a.a+1.5*wave(p,4.2,1.5); }
vec3 ground(vec2 p){
  float x=.012, e=land(p), dx=land(p+vec2(x,0))-e, dy=land(p+vec2(0,x))-e; vec2 g=vec2(dx,dy)/x; float s=length(g);
  vec3 c=paper*(1.-.03*fbm(p*3.)); c*=1.+.018*dot(g,vec2(-.5,-.7));
  float px=uCell/54.; e*=2.; s*=2.;
  c=mix(c,vec3(.48,.40,.32),.42*rule(e,s,.32*px)); c=mix(c,vec3(.40,.31,.24),.6*rule(e/5.,s/5.,.7*px));
  // Survey ticks at the corners of every cell.
  vec2 q=abs(fract(p+.5)-.5); if(min(p.x,p.y)>-.2&&max(p.x,p.y)<7.2) c=mix(c,vec3(.3,.22,.2),.6*step(min(q.x,q.y),.55*px/uCell)*step(max(q.x,q.y),.055));
  return c; }
float mark(vec2 q, int k){
  if(k==0) return max(length(q)-.055,-(length(q)-.032));
  if(k==1){ q.y-=.012; return max(abs(q.x)*.866+q.y*.5,-q.y)-.035; }
  if(k==2) return max(abs(q.x)+abs(q.y)-.07,-(abs(q.x)+abs(q.y)-.038));
  if(k==3) return min(box(q,vec2(.065,.011),0.),box(q,vec2(.011,.065),0.));
  return min(box(q-vec2(-.022,0),vec2(.010,.055),0.),box(q-vec2(.022,0),vec2(.010,.055),0.)); }
vec3 body(vec2 p, Blob s){
  float px=uCell/54., rise=1.-s.t; float lines=10.;
  float drift=s.melt*s.melt*uTime*2.2;
  float e=rise*lines-drift, k=2.*length(s.g)*s.t*lines;
  float relief=dot(s.n,vec2(-.5,-.72));
  vec3 wash=mix(paper,s.c,.10+.24*rise+.22*s.stress); wash*=1.+.13*relief;
  vec3 c=wash; vec3 pen=s.c*.92;
  c=mix(c,pen,.92*rule(e,k,(.42+.34*max(0.,-relief))*px));
  float edge=rise/max(2.*length(s.g),.4)*uCell; c=mix(c,pen,smoothstep(1.9*px+.5,1.9*px-.7,edge));
  float live=1.-smoothstep(.35,.6,s.r2), m=mark(s.uv,s.k), a=1./uCell; float halo=smoothstep(.055+a,.055-a,m)*live;
  c=mix(c,mix(paper,s.c,.36),halo*(1.-s.melt)); c=mix(c,pen*.75,smoothstep(a,-a,m)*live);
  return c; }
vec3 finish(vec3 c, vec2 p){ float g=noise(gl_FragCoord.xy*.7); c*=.975+.04*g; float v=length((gl_FragCoord.xy/uRes-.5)*vec2(.8,1.)); return c*(1.-.16*smoothstep(.4,.85,v)); }`,
}

export const skins = [lightbox, culture, quicksilver, tenants, isobar]
