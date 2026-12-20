'use strict'
// Beyond the Parapet. Units are metres, with positive d toward the ridge.
// All atlas coordinates refer to Nathan's print or his other photographs.
window.makeTerrace=function({T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse,D}){
const {sin,cos,sqrt,pow,PI,min,max,abs,hypot}=Math,TAU=2*PI
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>min(b,max(a,x))
const X=(u,d)=>(u-CX)*d/F,H=(y,d)=>eye+(CY-y)*d/F,U=(x,d)=>CX+x*F/d,V=(h,d)=>CY+(eye-h)*F/d
const batch={},raining={value:0},obstacles=[]
// Texture coordinates carried in homogeneous form keep the masonry, the
// paving and the projecting details registered along the same camera rays.
function v(x,h,d,u=0,y=0,l=1,q=1){return [x,h,d,u,y,l,q]}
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
let seed=1760
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const away={value:0},t=1.30
const casa=window.addCasa({v,quad,wall,plane,box,bar,lathe,shadow,tint,D,obstacles})
const vertex=`
attribute vec3 uvq,light;
varying vec3 q,l,pt;
uniform float tm;
void main(){
 q=uvq;l=light;pt=position;
 #if defined(MAT_leaf)
  pt.xy+=vec2(.012,.005)*sin(tm*1.84+position.x*4.+position.z*2.)*uvq.y;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
}`
const fragment=`
uniform sampler2D photoMap,base,cliff,roof;
uniform float tm,rain,away;
varying vec3 q,l,pt;
const vec2 corner=vec2(${casa.right},${casa.front});
const vec2 passage=vec2(${casa.aisle},${casa.end});
const float rear=${casa.back};
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1329,.1433,.1527));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fold(float p){return abs(fract(.5*p)*2.-1.);}
vec2 fold(vec2 p){return abs(fract(.5*p)*2.-1.);}
vec2 inv(vec2 p){return vec2(p.x,1.-p.y);}
vec3 photo(vec2 p){return texture2D(photoMap,inv(p/vec2(1600.,1066.6667))).rgb;}
vec3 chip(vec2 uv){
 // Unshadowed areas of limestone in the original facing.
 vec2 p=vec2(486.,753.)+fold(uv*vec2(2.05,4.65))*vec2(99.,42.);
 vec3 grain=photo(p);
 vec2 sub=vec2(177.,807.)+fold(uv*vec2(.92,3.28))*vec2(171.,45.);
 return .66*grain+.34*photo(sub);
}
vec3 stone(vec2 p,vec2 size,float mortar){
 float row=floor(p.y/size.y);
 vec2 st=p/size+vec2(hash(vec2(row,49.))*1.78,0.);
 vec2 seed=floor(st),f=fract(st);
 vec2 joint=(.5-abs(f-.5))*size;
 vec2 off=vec2(hash(seed),hash(seed+8.));
 vec3 c=chip(f*size+off*7.62);
 c*=.958+.066*off.x+.04*(noise(p*2.3)-.5);
 c+=vec3(.04,.016,-.013)*(off.y-.43);
 float a=min(joint.x,joint.y)+.0016*(noise(87.*p)-.5);
 float aa=clamp(max(fwidth(p.x),fwidth(p.y))*.39,.0004,.009);
 float seam=1.-smoothstep(.0018-aa,.0026+aa,a);
 float bevel=1.-smoothstep(.004-aa,.005+aa,a);
 float side=joint.x<joint.y?step(.5,f.x):step(.5,f.y);
 c*=1.+(side-.4)*.092*bevel;
 return mix(c,c*mortar,seam);
}
vec3 wallSurface(vec2 p){
 vec3 c=stone(p,vec2(.677,.304),1.085);
 float wear=noise(p*3.3)*.47+noise(p*17.)*.36+noise(p*78.)*.17;
 c-=(1.-smoothstep(.03,.16,p.y))*vec3(.15,.146,.123)*wear;
 return c*(.97+.05*wear);
}
vec3 ground(vec2 p){
 vec2 pos=p+vec2(.09,0.);
 float band=abs(pos.x-4.*floor(pos.x/4.+.5));
 vec3 c=stone(vec2(p.x-.8,p.y),vec2(.718,.344),.81)*vec3(1.045,1.047,1.06);
 if(band<.074)c=stone(pos.yx,vec2(.46,.148),.88)*vec3(.876,.89,.92);
 else if(band>1.888)c=stone(pos.yx,vec2(.445,.224),.85)*vec3(.928,.933,.95);
 float dust=(noise(p*6.)-.45)*.024+(noise(p*121.)-.4)*.024;
 c+=dust;
 float edge=min(min(12.34-p.y,8.19-p.x),min(p.x-(${casa.left}),p.y+7.2));
 edge=min(edge,length(max((p-corner)*vec2(1.,-1.),0.)));
 c*=.88+.12*smoothstep(-.015,.34,edge);
 float wing=min(p.x+20.3,1.82-p.y);
 float gable=min(wing,-9.3-p.x+.71*p.y);
 float light=smoothstep(-.09,.09,min(p.y+4.9,min(p.y+.36*p.x+9.6,-gable)));
 c*=mix(vec3(.62,.69,.8),vec3(1.),light);
 // The loggia casts a short shadow across its own return.
 vec2 delta=p-corner;
 if(delta.x>-.005&&delta.y>-.005){
  float sun=smoothstep(-.024,.024,delta.x-delta.y*.71);
  c*=mix(vec3(.69,.686,.722),vec3(1.),sun);
 }
 return c;
}
vec3 clouds(vec2 p){
 float a=p.x,alt=p.y;
 float s=.5+asin(sin(a*4.0))/3.14159265;
 float drift=tm*.00061;
 float u=.044+.886*fold(.041+s+drift);
 float offset=.029+.015*sin(a*7.);
 float y=492.-(alt-offset)*2030.;
 float edge=1.-smoothstep(461.,512.,y);
 vec3 c=photo(vec2(1510.*u,clamp(y,12.,514.)));
 c=mix(vec3(.605,.705,.789)+.05*noise(vec2(a*16.,alt*67.)),c,edge);
 float up=smoothstep(.15,.44,alt);
 vec3 zenith=mix(vec3(.014,.442,.623),vec3(.019,.245,.46),smoothstep(.28,1.36,alt));
 c=mix(c,zenith,up);
 c=mix(c,vec3(.62,.728,.797),1.-smoothstep(-.075,.02,alt));
 #if defined(MAT_sky)
  // The cloud bank above Casa stays at infinity as you approach the arches.
  // Fade inside the clear sky above its sloping roofline.
  float cx=(a+1.69)/1.59+drift*.36;
  float cy=468.-alt*865.;
  float crest=396.-87.*cx;
  float fade=smoothstep(.02,.21,cx)*(1.-smoothstep(.77,.99,cx))
             *smoothstep(4.,106.,cy)*(1.-smoothstep(crest-72.,crest,cy));
  if(fade>0.){
   vec3 bank=texture2D(base,inv(vec2(cx,cy/853.))).rgb;
   c=mix(c,bank,fade*.94);
  }
 #endif
 return c+vec3(.36,.29,.18)*pow(max(0.,dot(normalize(pt),normalize(vec3(-.86,1.,.54)))),7.);
}
void main(){
 vec2 uv=q.xy/q.z;
 vec3 world=vec3(pt.x,pt.y+1.62,-pt.z);
 vec2 p=world.xz+world.y*vec2(.38,.93);
 float alpha=1.;
 vec3 rgb;
 #if defined(MAT_sky)
  rgb=clouds(uv);
  if(uv.y<.002){
   float u=fold(uv.x*.77+.54);
   float b=max(0.,-uv.y);
   vec3 back=texture2D(cliff,inv(vec2(.02+.96*u,.212+min(b,1.)*.65))).rgb;
   rgb=mix(rgb,back,smoothstep(.014,.11,b));
  }
 #elif defined(MAT_fields)
  rgb=texture2D(base,inv(uv)).rgb;
  if(uv.y>.865){
   vec2 b=vec2(.025+.95*uv.x,.46+(uv.y-.865)*1.9);
   vec3 strata=texture2D(cliff,inv(b)).rgb;
   rgb=mix(rgb,strata*vec3(.91,1.,1.12),smoothstep(.865,1.,uv.y));
  }
  float haze=.15*(1.-smoothstep(.35,.71,uv.y));
  rgb=mix(rgb,vec3(.39,.52,.63),haze);
 #elif defined(MAT_gorge)
  rgb=texture2D(cliff,inv(uv)).rgb;
  rgb=mix(rgb*vec3(.94,.965,1.),vec3(.46,.612,.722),.25*(1.-smoothstep(.16,.61,uv.y)));
 #elif defined(MAT_belfry)
  rgb=texture2D(base,inv(uv)).rgb;
  if(rgb.b-rgb.r>.115)discard;
 #elif defined(MAT_casa)
  // Perspective-correct samples of the entrance, in the supplied frame's pixels.
  vec2 st=inv(uv/vec2(1280.,853.));
  rgb=texture2D(base,st).rgb;
  vec2 dx=vec2(.82/1280.,0.),dy=vec2(0.,.82/853.);
  vec3 soft=(texture2D(base,st+dx).rgb+texture2D(base,st-dx).rgb+
             texture2D(base,st+dy).rgb+texture2D(base,st-dy).rgb)*.25;
  rgb+=.47*(rgb-soft)+.033*(noise(p*152.)-.5)+.011*(noise(p*46.)-.5);
 #elif defined(MAT_ledge)
  rgb=wallSurface(vec2(world.x,world.y-.002));
  rgb*=mix(vec3(.72,.719,.772),vec3(1.),smoothstep(1.566,1.638,world.x-corner.x));
 #elif defined(MAT_cap)
  rgb=stone(uv,vec2(.771,.402),.85)*vec3(1.065,1.064,1.061);
  rgb*=mix(vec3(.72,.719,.772),vec3(1.),smoothstep(-.036,.036,world.x-corner.x-(world.z-corner.y)*.71));
 #elif defined(MAT_ground)
  rgb=ground(uv);
  if(rain>.1)rgb=mix(rgb,vec3(.54,.61,.68),.22+.06*sin(4.*tm+noise(p*106.)*6.));
 #elif defined(MAT_lime)
  if(world.x<corner.x+.03){
   // Fine plaster grain on the shaded walls. Using the elevation for
   // both texture axes here would stretch a diagonal streak up each pier.
   vec2 grain=vec2(world.x+.69*world.z,world.y+.138*world.z);
   rgb=vec3(.934,.863,.82)+.042*(noise(grain*2.1)-.5)+.028*(noise(grain*136.)-.5);
  }else rgb=chip(p*.84)*(1.008+.074*(noise(p*1.86)-.47)+.025*noise(p*61.));
  rgb*=.981+.04*noise(p*19.)+.044*(noise(p*.71)-.55);
  if(world.z>19.){
    float side=world.x*.948+world.z*.319-9.507;
    float shadow=smoothstep(-.082,.067,side*.71-world.z*.61+world.y+16.);
    rgb*=mix(vec3(.56,.602,.69),vec3(.941,.96,.99),shadow);
  }
 #elif defined(MAT_paint)
  rgb=vec3(.968+.052*noise(p*11.)+.026*noise(p*105.));
 #elif defined(MAT_leaf)
  rgb=vec3(.88+.22*uv.y);
 #elif defined(MAT_canopy)
  // Break the outlines with leaf clusters sampled from the scrub below the town.
  vec2 st=vec2(pt.x+.12*pt.y,pt.z+.21*pt.y);
  float n=noise(st*11.)*.53+noise(st*28.)*.47;
  float rim=length(uv);
  if(rim>.55+.62*n)discard;
  vec2 b=vec2(.538,.744)+vec2(.374,.179)*fold(st*vec2(.58,.96)+.085*n);
  vec3 c=texture2D(cliff,inv(b)).rgb;
  rgb=c*vec3(.75,.795,.57)+vec3(.041,.052,.046);
  rgb*=.54+n*.88;
 #elif defined(MAT_tile)
  float tile=fract(uv.x*8.3);
  rgb=vec3(.71,.418,.283)*(.74+.36*sin(3.14159*tile)+.22*hash(vec2(floor(uv.x*8.3),floor(uv.y*2.5))));
 #elif defined(MAT_contact)
  gl_FragColor=vec4(.16,.124,.15,l.x*pow(max(0.,1.-dot(uv,uv)),1.55));return;
 #elif defined(MAT_shadow)
  gl_FragColor=vec4(.182,.196,.275,l.x);return;
 #elif defined(MAT_head)
  if(away>=1.)discard;
  rgb=photo(uv);
  alpha=(1.-away)*smoothstep(0.,13.,min(uv.x-704.,875.-uv.x))*smoothstep(558.,592.,uv.y);
  gl_FragColor=vec4(rgb,alpha);return;
 #else
  rgb=texture2D(base,inv(uv)).rgb;
 #endif
 rgb*=l;
 #if defined(MAT_lime) || defined(MAT_casa) || defined(MAT_paint)
  // Falloff in the arcade, with daylight reaching the two open ends.
  vec2 bay=world.xz-corner;
  if(world.x>=passage.x-.01&&world.x<=passage.y+.01&&bay.y>0.){
   float endWall=min(world.x-passage.x,passage.y-world.x);
   float depth=smoothstep(.1,1.64,bay.y);
   float edge=min(min(endWall,rear-world.z),4.06-world.y);
   float spill=1.-smoothstep(.24,.36,abs(world.x+6.82-.68*bay.y)-.73);
   float daylight=(1.-smoothstep(.55,1.45,bay.y))*spill;
   float occlusion=.8+.2*smoothstep(-.06,.55,edge);
   rgb*=mix(vec3(1.),vec3(.89,.846,.82)*occlusion,depth);
   rgb*=1.-.22*(1.-smoothstep(.04,.48,world.y))*smoothstep(.24,.55,bay.y);
   rgb+=vec3(.19,.163,.136)*daylight*(1.-smoothstep(.12,.42,world.y));
  }
  if(world.x>corner.x-.02&&world.x<corner.x+.025&&bay.y>.001){
   rgb*=.81+.19*smoothstep(0.,.6,world.y);
  }
 #endif
 // Project the finished print along its original camera rays. The
 // return to the photograph is exact, independent of viewport ratio.
 if(away<1. && world.z>1.){
  vec2 a=vec2(800.,594.)+vec2(pt.x,-pt.y)*2490./world.z;
  float blend=smoothstep(0.,38.,min(a.x,1600.-a.x))*smoothstep(0.,55.,min(a.y,1066.67-a.y));
  #if defined(MAT_sky) || defined(MAT_fields) || defined(MAT_gorge)
   blend*=1.-smoothstep(654.,660.,a.y);
   if(a.x>723.&&a.x<845.&&a.y>590.)blend=0.;


  #endif
  rgb=mix(rgb,photo(a),blend*(1.-away));
 }
 if(rain>0.){
  float lum=dot(rgb,vec3(.27,.6,.13));
  rgb=mix(rgb,mix(rgb*.77,lum*vec3(.71,.78,.9),.54),rain);
  rgb=mix(rgb,vec3(.53,.59,.657),rain*smoothstep(8.,210.,length(pt-cameraPosition))*.68);
 }
 gl_FragColor=vec4(rgb,alpha);
}
`

// The sky envelops several relief surfaces. Depth decreases from ridge
// to foreground, so the valley and the terrace separate as you walk.
grid('sky',116,54,(s,u)=>{
 const a=(s-.5)*TAU,b=(u-.5)*PI
 return v(sin(a)*cos(b)*640,eye+sin(b)*640,cos(a)*cos(b)*640,a,b)
})
function interpolate(samples,u){
 let i=0
 while(i+2<samples.length&&samples[i+1][0]<u)i++
 const [x,y]=samples[i],[x2,y2]=samples[i+1]
 return mix(y,y2,clamp((u-x)/(x2-x)))
}
const skyline=[[0,255],[72,242],[123,236],[174,219],[233,217],[269,216],[316,226],[336,229],[450,221],[503,221],[577,216],[675,210],[702,212],[753,219],[781,221],[854,238],[900,233]]
function hillside(k,start,end,steps,coordinate){
 grid(k,steps,32,(s,b)=>{
  const a=mix(start,end,s)
  let [u,y,h,r,gain]=coordinate(s,b,a)
  return v(sin(a)*r,eye+h*r,cos(a)*r,u,y,gain)
 })
}
hillside('gorge',-PI,PI,288,(s,b,a)=>{
 const u=foldAngle(s*6+.33),y=.207+.78*b
 return [u,y,-.022+.011*sin(a*13)+.002*sin(a*95)-.97*b,280-212*b+.61*sin(a*43)*b,.96]
})
function foldAngle(s){return Math.abs((s+2)%2-1)}
// Run the ridge behind both buildings. Ease the left end of the photograph
// around the corner without changing the forward view or exposing a cut edge.
hillside('fields',-1.87,1.62,360,(s,b,a)=>{
 const u=foldAngle((a+1.36+.57*clamp((-a-.72)/1.15)**2)/1.86+1)
 const start=(interpolate(skyline,u*900)+.85)/600
 const y=mix(start,1.13,b)
 const h=(.393-y)*1.035-.013*(1+sin(6*a))+.00072*sin(155*a)+.0013*sin(a*47.)
 const r=222-175*b+8*sin(4*a)*(1-b)
 return [u,y,h,r,1]
})
// Edge of the limestone square. Each coping slab has a bevel and a
// separate return at the back. The line of paving meets the print.
plane('ground',casa.left-.04,8.26,-7.1,D+.01,0)
wall('ledge',casa.join,D,8.22,D,-.02,t-.093)
wall('ledge',casa.join,D+.376,8.22,D+.376,-19,t-.08,.74)
function coping(x,d,X,Z){
 const w=hypot(X-x,Z-d),c=(X-x)/w,s=(Z-d)/w
 const slab=(a,b,h)=>v(x+c*a-s*b,h,d+s*a+c*b,a,b+.01)
 const profile=[[-.002,t-.096],[-.01,t-.091],[-.01,t-.009],[-.003,t],[.373,t],[.38,t-.008],[.38,t-.088],[.369,t-.096]]
 for(let j=1;j<profile.length;j++){
  const [a,b]=profile[j-1],[m,n]=profile[j]
  quad(j===4?'cap':'lime',slab(0,a,b),slab(w,a,b),slab(w,m,n),slab(0,m,n))
 }
}
coping(casa.join,D,8.22,D)
// The traveler's head projects above the coping. Keep this portion at
// the same depth as the wall until the viewer takes their place.
wall('head',X(704,D-.02),D-.02,X(875,D-.02),D-.02,H(664,D-.02),H(558,D-.02),1,[704,558,875,664])


// The lower roof, from NR5_1774. An orthogonal plan is rotated relative
// to the camera. Recessed rails, eaves, pipes and windows have real depth.
function roofWalk(){
 const angle=.325,c=cos(angle),s=sin(angle),W=12.72,L=7.65,h=-1.51
 const loc=(a,b)=>[2.62+c*a-s*b,22+s*a+c*b]
 function point(a,b,y){const [x,z]=loc(a,b);return [x,y,z]}
 function side(k,a,b,A,B,lo,hi,gain,rect){
  wall(k,...loc(a,b),...loc(A,B),lo,hi,gain,rect)
 }
 function flat(k,a,b,A,B,y,gain=1){
  const P=(x,z)=>v(...point(x,z,y),x,z,gain)
  quad(k,P(a,b),P(A,b),P(A,B),P(a,B))
 }
 function block(a,b,A,B,y,z,l){
  side('lime',a,b,A,b,y,z,tint(l,.753))
  side('lime',a,b,a,B,y,z,l)
  side('lime',A,B,a,B,y,z,l)
  side('lime',A,b,A,B,y,z,tint(l,.58))
  flat('lime',a,b,A,B,z,tint(l,1.04))
 }
 block(0,0,W,L,-19,h,[.935,.93,.93])
 flat('tile',-.095,-.095,W+.095,L+.095,h+.008)
 flat('lime',.11,.12,W-.12,L-.12,h+.018,[.86,.84,.79])
 // Cornices, terracotta courses and piers under the roof deck.
 for(let j=0;j<4;j++){
  let y=h-j*3.74
  block(-.089,-.086,W+.086,L+.086,y-.179,y-.025,[.94,.93,.93])
  side('tile',-.09,-.09,W+.09,-.09,y-.078,y+.012,.75)
  side('tile',-.09,-.09,-.09,L+.09,y-.078,y+.012,1)
  for(let i=0;i<4;i++){
   const u=.86+3.14*i,b=u+1.35
   block(u-.062,-.052,b+.062,-.015,y-2.92,y-.88,[1,.963,.932])
   side('street',u,-.055,b,-.055,y-2.84,y-.958,.746,[.46,.48,.565,.57])
   block(u-.124,-.157,b+.124,-.037,y-2.95,y-2.85,[.94,.9,.86])
  }
  for(let i=0;i<3;i++){
   const a=.5+2.64*i
   side('roof',-.024,a,-.024,a+1.12,y-2.848,y-.884,1.07,[.29,.824,.245,.957])
   block(-.136,a-.08,-.02,a+1.22,y-2.99,y-2.834,[.64,.654,.69])
  }
 }
 for(let a of [.57,7.01,12.32])bar(point(a,-.135,h),point(a,-.135,h-15),.065,[.458,.426,.424],10)
 const dark=[.148,.141,.146]
 function border(a,b,du,dv,N,len){
  const P=(offset,y,across=0)=>point(a+du*offset-dv*across,b+dv*offset+du*across,h+y)
  const slab=(u,z,lo,hi,pad=0)=>{
   let x=a+du*u+dv*pad,y=b+dv*u-du*pad,X=a+du*z-dv*(.222+pad),Y=b+dv*z+du*(.222+pad)
   block(min(x,X),min(y,Y),max(x,X),max(y,Y),h+lo,h+hi,[.946,.914,.876])
  }
  const span=len/N,slot=.895
  for(let j=0;j<=N;j++){
   const start=j*span,end=start+span
   let x=j===0?0:start-span*.5+slot*.5,z=j===N?len:end-span*.5-slot*.5
   slab(x,z,.018,1.014)
   slab(x-.027,z+.027,1.014,1.086,.035)
   for(const across of [-.034,.257]){
    const U=(i,y)=>v(...P(i,y,across),i,y,.96)
    quad('tile',U(x,.966),U(z,.966),U(z,1.016),U(x,1.016))
   }
   if(j===N)break
   const left=z,step=slot/6
   for(let y of [.153,.814,.934])bar(P(left-.015,y,.1),P(left+slot+.015,y,.1),y>.9?.024:.014,dark,6)
   for(let i=0;i<=6;i++)bar(P(left+i*step,.15,.1),P(left+i*step,.94,.1),.012,dark,6)
   for(let i=0;i<6;i++){
    let u=left+(i+.5)*step
    for(const s of [-1,1]){
     const A=P(u,.232,.098),B=P(u+s*.061,.539,.098),C=P(u,.807,.098)
     bar(A,B,.009,dark,4);bar(B,C,.009,dark,4)
    }
   }
  }
 }
 border(0,0,1,0,4,W);border(W,L,-1,0,4,W)
 border(0,L,0,-1,2,L);border(W,0,0,1,2,L)
 // The shallow service room at the right edge of the photograph.
 const z=27.66
 wall('roof',4.47,z,7.06,z-.46,h,2.27,1,[.867,.419,.998,.699])
 wall('lime',7.06,z-.46,12.63,29.3,h,2.27,[.742,.66,.614])
 box('lime',5.85,2.253,27.645,2.824,.089,1.532,[.929,.917,.89])
 block(W-.54,0,W,3.3,h,1.33,[.93,.914,.87])
 box('lime',7.12,-1.50,27.964,.21,3.712,1.75,.87)
 box('lime',7.24,2.14,28.19,.42,.11,2.36,.96)
 bar([7.11,-1.5,27.046],[7.11,2.26,27.046],.028,[.62,.618,.601],9)
 side('lime',W-.41,1.05,W-.41,4.17,h,1.3,.77)
}
roofWalk()
window.addVillage({v,quad,tri,grid,wall,plane,box,bar,lathe,shadow,obstacles,tint,random,coarse,casa})
// Batch per surface. All materials share clocks and the original camera.
for(const [name,b] of Object.entries(batch)){
 const geom=new T.BufferGeometry()
 for(const [attr,values] of Object.entries(b))geom.setAttribute(attr,new T.Float32BufferAttribute(values,3))
 const overlay=['contact','shadow','head'].includes(name)
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:overlay,depthWrite:!overlay,
  defines:{['MAT_'+name]:1},
  uniforms:{photoMap:{value:tex.print},base:{value:tex[name]||(name==='sky'?tex.casa:name==='belfry'?tex.bell:tex.print)},cliff:{value:tex.cliff},roof:{value:tex.roof},tm:time,rain:raining,away},
  vertexShader:vertex,fragmentShader:fragment
 })
 const mesh=new T.Mesh(geom,mat)
 mesh.renderOrder=name==='sky'?6:overlay?4:0
 mesh.name=name
 scene.add(mesh)
}
return {raining,obstacles,casa,update(camera,travel){away.value=travel}}
}
