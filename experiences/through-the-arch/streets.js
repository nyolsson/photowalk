'use strict'
// Distances in metres. Positive d goes down Via Filippeschi toward the fork.
// The stone parapet separates two independent gradients after the split.
window.orvietoPlan=(()=>{
 const {min,max}=Math
 const split=13.55,front=22.46
 const middle=d=>-.135-.086*(d-split)-.078*max(0,d-front)
 const west=d=>-3.244-.133*max(0,d-split)+.009*min(0,d-split)
 const east=d=>4.03+.225*max(0,d-split)+.036*min(0,d-split)
 const house=d=>2.90+.177*(d-front)
 const grade=(d,upper=false)=>-.088*min(d,split)+(upper?.09:-.162)*max(0,d-split)-(upper?.054:0)*max(d-35,0)
 const high=(x,d)=>x>=middle(d)
 const ground=(x,d)=>grade(d,high(x,d))
 const bin=[.413,14.77,.57], boxes=[[1.28,16.77,.70],[1.80,18.75,.72]]
 return {split,front,middle,west,east,house,grade,high,ground,bin,boxes}
})()

// Orvieto · Via della Cava / Via Malabranca. Nathan Olsson, 29 April 2025.
window.makeStreets=function({T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse}){
const plan=window.orvietoPlan
const {split,front,middle,west,east,house,grade,high,ground,bin,boxes}=plan
const {sin,cos,sqrt,pow,PI,min,max,abs,hypot}=Math,TAU=2*PI
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>min(b,max(a,x))
const X=(u,d)=>(u-CX)*d/F,H=(y,d)=>eye+(CY-y)*d/F,U=(x,d)=>CX+x*F/d,V=(h,d)=>CY+(eye-h)*F/d
const batch={},raining={value:0}
// Texture coordinates carried in homogeneous form keep the masonry, the
// paving and the projecting details registered along the same camera rays.
function v(x,h,d,u=0,y=0,l=1,q=1){return [x,h,d,u,y,l,q]}
function p(u,y,d,l=1,tx=u,ty=y){return v(X(u,d),H(y,d),d,tx,ty,l,d)}
function tri(k,...vs){
 const b=batch[k]??={position:[],uvq:[],light:[]}
 for(const [x,h,d,u,y,l,q] of vs){
  b.position.push(x,h-eye,-d)
  b.uvq.push(u*q,y*q,q)
  if(typeof l==='number')b.light.push(l,l,l);else b.light.push(...l)
 }
}
function quad(k,a,b,c,d){tri(k,a,b,c);tri(k,a,c,d)}
function grid(k,n,m,fn){
 let prev=[]
 for(let j=0;j<=m;j++){
  const row=[]
  for(let i=0;i<=n;i++){
   const q=fn(i/n,j/m,i,j)
   if(i&&j)quad(k,prev[i-1],prev[i],q,row[i-1])
   row.push(q)
  }
  prev=row
 }
}
const tint=(color,s)=>typeof color==='number'?color*s:color.map(c=>c*s)
function wall(k,x,d,X,D,lo,hi,shade=1,rect){
 let [u,y,a,b]=rect||[0,0,hypot(x-X,d-D),hi-lo]
 quad(k,v(x,hi,d,u,y,shade),v(X,hi,D,a,y,shade),v(X,lo,D,a,b,shade),v(x,lo,d,u,b,shade))
}
function plane(k,a,b,d,e,h,shade=1){
 quad(k,v(a,h,d,a,d,shade),v(b,h,d,b,d,shade),v(b,h,e,b,e,shade),v(a,h,e,a,e,shade))
}
function box(k,x,h,d,w,H,z,l=1){
 const a=x-w/2,b=x+w/2,c=d-z/2,e=d+z/2,top=h+H
 wall(k,a,c,b,c,h,top,l)
 wall(k,a,e,b,e,h,top,tint(l,.89))
 wall(k,a,c,a,e,h,top,tint(l,.8))
 wall(k,b,c,b,e,h,top,tint(l,.91))
 plane(k,a,b,c,e,top,tint(l,1.115));plane(k,a,b,c,e,h,tint(l,.58))
}
function bar(start,end,r,color,n=7,k='paint'){
 const [x,h,d]=start,[a,b,c]=end
 let dir=new T.Vector3(a-x,b-h,c-d).normalize()
 let u=new T.Vector3(abs(dir.y)>.95?1:0,abs(dir.y)>.95?0:1,0).cross(dir).normalize()
 let q=u.clone().cross(dir)
 grid(k,n,1,(s,t)=>{
  let angle=TAU*s,L=r*cos(angle),R=r*sin(angle),m=u.y*cos(angle)+q.y*sin(angle)
  return v(mix(x,a,t)+u.x*L+q.x*R,mix(h,b,t)+u.y*L+q.y*R,mix(d,c,t)+u.z*L+q.z*R,s,t,tint(color,.84+.16*m+.12*sin(angle+.7)))
 })
}
function lathe(k,x,d,profile,l=1,n=28){
 grid(k,n,profile.length-1,(s,t,i,j)=>{
  const a=s*TAU,[h,r,c=1]=profile[j]
  return v(x+sin(a)*r,h,d+cos(a)*r,s,h,tint(l,(.84+.13*cos(a+1.8)+.06*sin(4*a))*c))
 })
}
function shadow(x,d,rx,rz,h=0,amount=.52){
 grid('contact',18,1,(s,t)=>v(x+rx*t*cos(TAU*s),h+.008,d+rz*t*sin(TAU*s),t*cos(TAU*s),t*sin(TAU*s),amount))
}
let seed=2132
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const vertex=`
attribute vec3 uvq,light;
varying vec3 q,l,pt;
uniform float tm;
void main(){
 q=uvq;l=light;pt=position;
 #ifdef MAT_plant
  pt.x+=.009*sin(1.63*tm+position.z*3.8+position.x*5.)*uvq.y;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
}`
const fragment=`
uniform sampler2D base,frame,rocks,paving;
uniform float tm,rain;
varying vec3 q,l,pt;
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1329,.1433,.1527));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec2 fold(vec2 x){return abs(fract(x*.5)*2.-1.);}
vec3 shot(vec2 a){return texture2D(frame,vec2(a.x/734.,1.-a.y/1100.5)).rgb;}
vec3 rock(vec2 a){
 vec2 r=fold(a*vec2(.67,.48));
 vec2 b=vec2(.025+.58*r.x,.21+.63*r.y-.093*r.x);
 vec3 s=texture2D(rocks,vec2(b.x,1.-b.y)).rgb;
 return mix(pow(max(s,vec3(.01)),vec3(1.12))*vec3(.714,.65,.6),vec3(.52,.32,.212),.71);
}
vec3 blocks(vec2 p){
 p+=.015*noise(p*10.);float row=floor(p.y*3.85);
 vec2 j=vec2(p.x*2.19+fract(row*.617),p.y*3.85);
 vec2 u=abs(fract(j)-.5);
 float seam=min((.5-u.x)*1.7,.5-u.y);
 vec3 r=rock(p*.76)*(.805+.27*noise(p*2.6)+.14*noise(p*96.));
 float value=.726+noise(p*9.)*.116+noise(p*69.)*.15+hash(floor(j))*.179;
 float mortar=1.-smoothstep(.006,.035,seam+.028*(noise(36.*p)-.5));
 return mix(r*value,r*.78+vec3(.176,.149,.121),mortar);
}
vec3 pave(vec2 p){
 // Keep the drain cover in frame 2151 out of the tiling stone sample.
 vec2 u=fold(p*vec2(.39,.47)+.018*noise(p));
 vec2 a=vec2(.418+.316*u.x,.701+.164*u.y);
 vec3 s=texture2D(paving,vec2(a.x,1.-a.y)).rgb;
 float v=.76+.22*noise(p*.94)+.07*noise(12.*p);
 vec3 b=shot(vec2(405.+231.*fold(p*.36).x,954.+98.*fold(p*.64).y));
 return v*mix(pow(s,vec3(.88))*vec3(1.41,1.255,1.2),b,.36);
}
void main(){
 vec2 uv=q.xy/q.z;
 vec3 rgb=vec3(1.);
 float alpha=1.;
 vec3 world=vec3(pt.x,pt.y+1.65,-pt.z);
 vec2 st=world.xz+world.y*vec2(.28,.79);
 #ifdef MAT_photo
  rgb=shot(uv);
 #elif defined(MAT_ground)
  vec2 a=world.xz;
  float d=a.y,x=a.x;
  vec2 c=vec2(367.,592.)+1070.*vec2(x,1.65-world.y)/max(d,.1);
  vec3 cobbles=pave(a);
  float edge=-3.5+.82*(d-5.);
  float shaft=smoothstep(-.035,.035,x-edge);
  float fan=smoothstep(3.40,3.44,x-.07*d)*(1.-smoothstep(11.,11.06,d));
  float gate=smoothstep(11.1,11.2,d-.68*x)*(1.-smoothstep(21.3,21.42,d-.76*x));
  float lane=smoothstep(23.,23.08,d-1.16*x)*(1.-smoothstep(32.,32.22,d-1.66*x));
  float lower=x<-.13?max(.35*step(15.,d),.94*lane):0.;
  float upper=x>-.13?max(.81*gate,step(25.,d)*smoothstep(.3,.37,x-.268*d+1.8)):0.;
  float sun=max(max(shaft,fan),max(upper,lower));
  float local=1.-smoothstep(4.,5.,length(a-vec2(0.,9.2)));
  float wedge=1.-smoothstep(7.71,7.78,d+x*.424);
  wedge=max(wedge,smoothstep(11.92,12.05,d+.27*x)*smoothstep(-.5,-.41,x));
  sun=mix(sun,wedge,local);
  float fork=d-13.55;
  float wall=min(x+3.244+.133*max(0.,fork)-.009*min(0.,fork),
                 4.03+.225*max(0.,fork)+.036*min(0.,fork)-x);
  float divider=-.135-.086*fork-.078*max(0.,d-22.46);
  if(fork>0.)wall=min(wall,abs(x-divider));
  if(d>22.46&&x>divider)wall=min(wall,x-2.90-.177*(d-22.46));
  float occlusion=.7+.30*smoothstep(.0,.536,wall);
  float shadeBand=step(.525,fract((d+.347*x+.27*noise(a*1.13))/9.21));
  float eaves=.196*d-x-.24+.72*sin(.45*d)+.09*noise(a*2.);
  float lightStrip=smoothstep(-.038,.038,eaves)*(1.-smoothstep(43.,43.21,d-.72*x));
  sun=mix(sun,x<divider?.10+.79*shadeBand:.05+.88*lightStrip,smoothstep(17.,26.,d));
  sun=mix(sun,.14+.72*step(1.6,x+.433*d),1.-smoothstep(-.5,4.,d));
  rgb=cobbles*mix(vec3(.365,.46,.53),vec3(1.24,1.144,1.012),sun)*occlusion;
  rgb*=1.-.33*smoothstep(43.,55.,d);
  // Reproject the exposed paving but let visitors and vehicles fade with
  // the print, keeping a clean, continuous path on the two slopes.
  float clearSide=smoothstep(12.,70.,c.x)*(1.-smoothstep(635.,707.,c.x));
  float mask=smoothstep(883.,937.,c.y)*(1.-smoothstep(1055.,1098.,c.y));
  float safe=smoothstep(0.,67.,c.x-185.)*(1.-smoothstep(508.,550.,c.x))*smoothstep(806.,839.,c.y);
  mask=max(mask,safe*(1.-smoothstep(1055.,1098.,c.y)));
  mask*=clearSide*smoothstep(3.,4.,d);
  rgb=mix(rgb,shot(c),mask*.95);
  if(rain>.0){
    float puddle=smoothstep(.34,.72,noise(a*1.96)+noise(15.*a)*.23);
    rgb=rgb*(.68+.063*sin(d*52.))+puddle*vec3(.104,.172,.2);
  }
 #elif defined(MAT_tuff)
  rgb=blocks(uv)*(.879+.189*noise(uv*.69));
 #elif defined(MAT_lime)
  vec3 wash=shot(vec2(352.,362.)+fold(uv*.379)*vec2(116.,22.));
  rgb=vec3(.873,.729,.614)*(.79+.119*noise(uv*2.5)+.08*noise(uv*93.))+.095*wash;
 #elif defined(MAT_stone)
  rgb=mix(pave(st*1.43),vec3(.63,.534,.464),.58)*(.86+.21*noise(st*51.));
 #elif defined(MAT_tile)
  float m=fract(uv.x*5.52);
  float n=fract(uv.y*3.4);
  float s=.66+.37*sin(m*3.14159)+.224*hash(floor(uv*vec2(5.52,3.4)));
  rgb=vec3(.589,.272,.143)*s*(.69+.36*smoothstep(0.,.096,n))*(.79+.24*noise(st*106.));
 #elif defined(MAT_paint)
  rgb=vec3(.963+.062*noise(st*53.));
 #elif defined(MAT_plant)
  if(length(uv)>1.)discard;
  rgb=vec3(.84+.18*noise(uv*7.));
 #elif defined(MAT_contact)
  rgb=vec3(.046,.023,.024);alpha=l.x*(1.-smoothstep(.18,1.,length(uv)));
 #elif defined(MAT_vista) || defined(MAT_descent) || defined(MAT_returnLane)
  // Fade the last few metres of photographed paving onto the road. At the
  // rooftops let the same moving sky show through the pale, cool opening.
  rgb=texture2D(base,vec2(uv.x,1.-uv.y)).rgb;
  alpha=q.z;
  float sky=smoothstep(.65,.83,rgb.b)*smoothstep(-.025,.033,rgb.b-rgb.r);
  #if defined(MAT_vista)
   float above=1.-smoothstep(.494,.578,uv.y);
  #elif defined(MAT_descent)
   float above=1.-smoothstep(.325,.353,uv.y);
   sky=smoothstep(.78,.91,rgb.b);
  #else
   float above=1.-smoothstep(.38,.425,uv.y);
  #endif
  alpha*=1.-above*sky;
 #else
  rgb=texture2D(base,vec2(uv.x,1.-uv.y)).rgb;
  #ifdef MAT_fields
   // Retain the actual tree line where the far ridge meets the sky.
   if(uv.y<.36&&rgb.b>.64)discard;
   rgb=mix(pow(rgb,vec3(.84))*vec3(.93,1.08,1.),vec3(.66,.738,.815),.21);
  #endif
 #endif
 rgb*=l;
 #if defined(MAT_tuff) || defined(MAT_lime) || defined(MAT_stone)
  float b=world.z<=13.55?-.088*world.z:-1.1924+(world.x<-.135?-.162:.09)*(world.z-13.55);
  float shadow=mix(.615,1.,smoothstep(.05,1.536,world.y-b));
  float wear=noise(uv*.53)*.135+noise(uv*15.)*.059;
  rgb*=shadow*(.913+wear);
 #endif
 float haze=smoothstep(11.,91.,length(pt-cameraPosition));
 rgb=mix(rgb,vec3(.63,.76,.82),haze*.28);
 gl_FragColor=vec4(rgb,alpha);
}`
function finish(k,b){
 const geo=new T.BufferGeometry()
 for(const [attr,arr] of Object.entries(b))geo.setAttribute(attr,new T.Float32BufferAttribute(arr,3))
 const vista={vista:'lane',descent:'alley',returnLane:'angle'}[k]
 const transparent=k==='contact'||!!vista
 const base=tex[vista||k]||tex.print
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent,depthWrite:!transparent,
  uniforms:{tm:time,base:{value:base},frame:{value:tex.print},rocks:{value:tex.shutter},paving:{value:tex.lane},rain:raining},
  defines:{['MAT_'+k]:1},vertexShader:vertex,fragmentShader:fragment})
 scene.add(new T.Mesh(geo,mat))
}


// Terrace, raised landing and retaining wall. The photographs supply
// the surface finish. All the receding steps and coping are solid meshes.
const ink=[.093,.08,.079],bronze=[.219,.148,.107],moss=[.064,.197,.157],clay=[.676,.303,.184]
function panel(k,a,b,c,d,rect,light=1){
 const [u,y,U,Y]=rect
 quad(k,v(...a,u,y,light),v(...b,U,y,light),v(...c,U,Y,light),v(...d,u,Y,light))
}
function patch(u,y,a,b,d,light=1,r=[u,y,a,b]){
 const [x,z,X,Z]=r
 quad('photo',p(u,y,d,light,x,z),p(a,y,d,light,X,z),p(a,b,d,light,X,Z),p(u,b,d,light,x,Z))
}
function paving(){
 // Both slopes share the fork. Follow each outer wall independently as the
 // streets diverge, with exact rows at the turn and the change of grade.
 grid('ground',10,6,(t,s)=>{const d=mix(-40,split,s);return v(mix(-16,16,t),grade(d),d)})
 for(const right of [false,true]){
  for(const [a,b] of [[split,front],[front,35],[35,74]])grid('ground',7,Math.ceil((b-a)/.65),(t,s)=>{
   const d=mix(a,b,s)
   const outer=right?max(16,east(d)+1.25):min(-16,west(d)-1.25)
   const x=mix(middle(d),outer,t)
   return v(x,grade(d,right),d)
  })
 }
 // Short side streets on the camera side of the fork.
 for(let [d,x] of [[6.71,-5.04],[7.76,5.3],[16.52,3.36],[25.46,-4.05],[-1.8,-1.32]]){
  const up=high(x,d)
  const h=grade(d,up)+.015,slope=d<split?.088:up?-.09:.162
  for(let [w,b,col] of [[.315,.301,[.176,.139,.127]],[.275,.265,[.29,.259,.229]]]){
   grid('paint',1,1,(u,y)=>v(x+(u-.5)*w*2,h+(w<.29?.002:0)+(.5-y)*b*2*slope,d+(y-.5)*b*2,0,0,col))
  }
  for(let i=-4;i<=4;i++)bar([x+i*.052,h+.005+.185*slope,d-.185],[x+i*.052,h+.005-.185*slope,d+.185],.012,ink,4)
 }
 // Downhill roofs reveal the valley above the lower lane.
 for(const [xx,dd,a,b] of [[-64,69,51,86],[56,-65,-62,-60]]){
  grid('fields',90,2,(s,t)=>{
   const x=mix(xx,a,s),d=mix(dd,b,s)
   return v(x,mix(4.36+.58*sin(7*s)+.14*sin(38*s),-26,t),d,.03+.94*s,mix(.28,.94,t),1)
  })
 }
 // Hard edge on the low side. Its height grows as the two lanes diverge.
 const parapet=d=>grade(d,true)+.935
 const toe=split+.01,end=front+.12
 for(let j=0;j<39;j++){
  const P=mix(toe,end,j/39),Q=mix(toe,end,(j+1)/39)
  const G=(d,t)=>mix(grade(d)-.06,parapet(d),t)
  for(let off of [0,.262]){
   grid('tuff',1,1,(u,t)=>{
    const d=mix(P,Q,u)
    return v(middle(d)+off,G(d,t),d,d,G(d,t),off?.958:.74)
   })
  }
  grid('stone',1,1,(u,t)=>{
   const d=mix(P,Q,u)
   return v(middle(d)-.029+.32*t,parapet(d)+.021,d,d,t,1.12)
  })
  for(let off of [-.029,.29])grid('stone',1,1,(u,t)=>{
   const d=mix(P,Q,u)
   return v(middle(d)+off,parapet(d)+.023-t*.135,d,d,t,.94)
  })
 }
 box('tuff',middle(toe)+.126,grade(toe)-.04,toe,.27,.99,.071,.43)
 box('stone',middle(toe)+.13,parapet(toe)-.129,toe,.317,.162,.102,.82)
 // Arched recesses along the downhill side.
 for(const d of [16.2,18.97,21.48]){
  const x=middle(d)-.018,base=grade(d)-.054,height=parapet(d)-base-.155
  const point=(u,h,offset)=>[middle(d+u)-offset,base+h,d+u]
  grid('paint',22,1,(s,t)=>{
   const a=(s-.5)*2
   return v(...point(a*.681,t*(height-.636+.635*sqrt(max(0,1-a*a))),.016),0,0,ink)
  })
  grid('tuff',21,1,(s,t)=>{
   const a=PI*s,r=.68+.132*t
   return v(...point(cos(a)*r,height-.636+sin(a)*r,.058),a*r,t*.14,.88)
  })
  for(const side of [-1,1]){
   box('stone',middle(d+.71*side)-.047,base,d+.71*side,.107,height-.561,.121,.709)
  }
  for(let i=-4;i<=4;i++)bar(point(i*.145,.01,.032),point(i*.145,height-.71,.032),.012,bronze,4)
 }
}

function greens(x,h,d,w,r,bloom=false){
 for(let i=0,n=coarse?89:150;i<n;i++){
  const a=i*2.399,s=sqrt(random()),z=sin(a)*r*s,u=cos(a)*w*s,Y=h+(.25+.78*random())*w
  const l=.72+.62*random(),c=tint(bloom&&i%6===0?[.845,.129,.207]:random()<.47?[.159,.251,.132]:[.237,.294,.12],l)
  const q=.027+random()*.057,b=q*.72
  const tip=v(x+u,Y+q,d+z,0,1,c),bottom=v(x+.8*u,Y-q,d+.8*z,0,-1,c)
  const A=v(x+u+b*sin(a),Y,d+z+b*cos(a),-1,0,tint(c,.91)),B=v(x+u-b*sin(a),Y,d+z-b*cos(a),1,0,c)
  quad('plant',bottom,A,tip,B)
  if(i%4===0)bar([x,h,d],[x+u,Y,d+z],.0036,[.215,.175,.08],3)
 }
}
function pot(x,h,d,r,H,l=1){
 const points=[[0,.658,.67],[.08,.743,.92],[.126,.726,1],[.766,.953,.93],[.804,1,.98],[.947,1.033,1.06],[1,.941,1],[.98,.858,.7],[.836,.849,.489],[.812,0,.25]]
 lathe('paint',x,d,points.map(([y,w,s])=>[h+y*H,w*r,s]),tint(clay,l),20)
}
function hero(){
 const D=front,b=grade(D,true),a=X(325,D),c=X(505,D)
 const top=H(357,D)
 // Whitewashed house at the fork. The arched entry is recessed behind its surround.
 wall('lime',a,D+.04,c,D+.04,b-.27,top,.84)
 patch(325,358,505,542,D)
 patch(325,542,374,679,D)
 patch(456,542,505,677,D)
 patch(374,542,456,559,D)
 patch(374,558,456,651,D+.014)
 box('stone',(a+c)/2,top-.12,D,c-a+.31,.151,.304,[1.14,.978,.877])
 patch(317,352,511,363,D-.17,1)
 // Entrance details come from the 70 mm frame taken five seconds earlier.
 const doorLo=H(652,D),doorHi=H(558,D),u=X(374,D),w=X(456,D)
 wall('angle',u,D-.035,w,D-.035,doorLo,doorHi,[1.43,1.34,1.27],[.718,.403,.939,.578])
 for(const j of [u,w-.126]){
  box('tuff',j+.063,doorLo,D-.063,.126,doorHi-doorLo,.173,.544)
 }
 grid('tuff',20,1,(s,t)=>{
  const j=s*2-1
  return v(mix(u,w,s),doorHi+.202*(1-j*j)-.133*t,D-.152,s*1.68,t*.127,.521)
 })
 for(let i=0;i<4;i++){
  const h=doorLo+.018-i*.154
  box('stone',1.04,h-.32,D-.172-.36*i,2.822,.32,.39,.444+.1*i)
  box('stone',1.04,h-.055,D-.358-.36*i,2.864,.062,.063,.955)
 }
 for(const x of [.12,1.99])pot(x,doorLo+.019,D-.185,.158,.31,.73)
 // The deep balcony has its own deck, wrought ironwork, awning and planting.
 const ledge=H(506,D-.78),d=D-.871,ax=X(338,d),bx=X(493,d)
 box('stone',(ax+bx)/2,ledge-.205,D-.403,bx-ax+.11,.202,.903,.47)
 patch(337,504,494,515,d-.018)
 for(let i=0;i<=33;i++){
  const x=mix(ax,bx,i/33)
  bar([x,ledge,d],[x,ledge+.884,d],i%11===0?.019:.009,ink,5)
 }
 for(const h of [.09,.794,.884]){
  bar([ax,ledge+h,d],[bx,ledge+h,d],.019,bronze)
  for(let x of [ax,bx])bar([x,ledge+h,d],[x,ledge+h,D],.017,bronze)
 }
 for(let x of [ax,bx])for(let i=1;i<9;i++)bar([x,ledge,d+i*.092],[x,ledge+.875,d+i*.092],.011,ink,5)
 for(let i=0;i<10;i++){
  const x=mix(ax+.117,bx-.117,i/9),h=ledge
  pot(x,h,d+.164,.129,.204,.702)
  greens(x,h+.159,d+.164,.158,.159,i%3===1)
  if(i===0||i===9||i===5){
   bar([x,h,d+.26],[x,h+1.71,d+.26],.021,bronze)
   for(let j=0;j<5;j++)greens(x+(random()-.5)*.44,h+1.39+random()*.468,d+.183+random()*.39,.282,.23)
  }
 }
 for(let x of [ax+.38,bx-.38]){
  box('tuff',x,ledge-.55,D-.307,.125,.458,.621,.535)
  bar([x,ledge-.583,D-.111],[x,ledge-.114,d+.026],.035,ink)
 }
 // Terracotta rain hood above the recessed door.
 grid('tile',8,1,(s,t)=>v(mix(ax,bx,s),ledge-.291-t*.241,D-t*.592,s*3.31,t*.62,.87))
 for(let i=0;i<=25;i++){
  const x=mix(ax,bx,i/25)
  bar([x,ledge-.298,D],[x,ledge-.528,D-.622],.054,tint(clay,.62+.29*random()),7)
 }
 for(const x of [a+.111,c-.12])bar([x,b,D-.035],[x,top,D-.035],.026,bronze)
 // Two travertine planters and a fluted litter basket on the high side.
 for(let [x,d] of boxes){
  let h=grade(d,true)
  box('stone',x,h-.075,d,.426,.394,.949,1.32)
  box('paint',x,h+.323,d,.372,.001,.864,[.218,.172,.089])
  for(let i=-1;i<=1;i++)greens(x,h+.313,d+i*.271,.163,.194)
  shade(x,d,.536,.773,true,.53)
 }
 const [xb,db]=bin,h=grade(db,true)
 const prof=[[0,.183],[.076,.192],[.117,.172],[.154,.181],[.618,.208],[.653,.22],[.69,.219],[.69,.166],[.704,.166],[.778,.166],[.84,.195],[.876,.221],[.895,.221],[.914,.041],[.915,0]]
 lathe('paint',xb,db,prof.map(([y,r])=>[y+h,r]),[.16,.145,.114],32)
 for(let i=0;i<16;i++){
  const a=TAU*i/16
  bar([xb+.18*cos(a),h+.137,db+.18*sin(a)],[xb+.209*cos(a),h+.68,db+.209*sin(a)],.006,ink,4)
 }
 shade(xb,db,.391,.401,true,.69)
}
function shade(x,d,r,t,up,s=.53){
 grid('contact',24,1,(u,j)=>{
  const a=TAU*u,D=d+sin(a)*t*j
  return v(x+r*cos(a)*j,grade(D,up)+.011,D,cos(a)*j,sin(a)*j,s)
 })
}

function horizon(){
 const sky=new T.Mesh(new T.SphereGeometry(208,64,40),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{frame:{value:tex.print},tm:time},
  vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D frame;uniform float tm;varying vec3 dir;
   void main(){
    vec3 r=normalize(dir-cameraPosition);
    float h=smoothstep(-.04,.70,r.y);
    vec3 sky=mix(vec3(.869,.9,.912),vec3(.103,.514,.723),pow(h,.67));
    vec2 x=vec2(367.,592.)+vec2(1070.,-1070.)*r.xy/max(.01,-r.z);
    float wave=sin(tm*.015);
    vec2 wisps=vec2(368.+189.*sin(r.x*6.8+wave*.06+r.y*.69),151.+147.*sin(2.*r.z+12.*r.y));
    sky=mix(sky,texture2D(frame,vec2(wisps.x/734.,1.-wisps.y/1100.)).rgb,.61*smoothstep(.02,.26,r.y));
    float top=550.-218.*smoothstep(184.,298.,x.x);
    float m=smoothstep(137.,228.,x.x)*(1.-smoothstep(469.,598.,x.x))*smoothstep(0.,136.,x.y)*(1.-smoothstep(top-134.,top,x.y));
    sky=mix(sky,texture2D(frame,vec2((x.x+wave)/734.,1.-x.y/1100.)).rgb,m);
    gl_FragColor=vec4(sky,1.);
   }`
 }))
 sky.renderOrder=-5;scene.add(sky)
 const opacity={value:0}
 const overlay=new T.Mesh(new T.SphereGeometry(112,30,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,depthTest:false,transparent:true,
   uniforms:{frame:{value:tex.print},amount:opacity},
   vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D frame;uniform float amount;varying vec3 dir;
   void main(){
    vec3 r=normalize(dir-cameraPosition);
    if(r.z>-.17)discard;
    vec2 p=vec2(367.,592.)+vec2(1070.,-1070.)*r.xy/(-r.z);
    vec2 dif=min(p,vec2(734.,1100.5)-p);
    float f=smoothstep(0.,39.,min(dif.x,dif.y));
    gl_FragColor=vec4(texture2D(frame,vec2(p.x/734.,1.-p.y/1100.5)).rgb,amount*f);
   }`
 }))
 overlay.renderOrder=15;scene.add(overlay)
 return (camera,departure)=>{
  const f=clamp(hypot(camera.position.x,camera.position.z)/1.46)
  opacity.value=(1-f*f*(3-2*f))*(1-departure*departure*(3-2*departure))
  overlay.visible=opacity.value>.001
  if(scene.userData.rain)scene.userData.rain.renderOrder=21
 }
}

paving()
hero()
window.orvietoBuildings({v,p,tri,quad,grid,tint,box,bar,lathe,wall,plane,X,H,U,V,panel,patch,greens,pot,shade,random,clay,ink,bronze,moss,plan,coarse})
const update=horizon()
for(const [k,b] of Object.entries(batch))finish(k,b)
return {update,raining}
}
