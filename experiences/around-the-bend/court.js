'use strict'
// Monte Sant’Angelo, 26 April 2025. Measurements are an estimate based on
// the paving intersections, the front doors and the corrected 24 mm frame.
window.makeCourt=function({T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse,msaa}){
const {sin,cos,sqrt,pow,PI,min,max,abs,hypot}=Math,TAU=2*PI
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>min(b,max(a,x))
const X=(u,d)=>(u-CX)*d/F,H=(y,d)=>eye+(CY-y)*d/F,U=(x,d)=>CX+x*F/d,V=(h,d)=>CY+(eye-h)*F/d
const atGround=(u,y,h=0)=>{let d=F*(eye-h)/(y-CY);return [X(u,d),d]}
const batch={},raining={value:0},obstacles=[]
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
uniform sampler2D base,shadeView,sunView;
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
vec3 photo(vec2 x){return texture2D(base,vec2(x.x/1180.,1.-x.y/786.9125)).rgb;}
// Cubic fits from corresponding edges in the finished print and two
// 8,192-pixel previews. Frame 1756 retains detail in direct sunlight.
vec2 firstView(vec2 p){
 vec2 a=(p-vec2(590.,393.))/590.;
 float x=a.x,y=a.y;
 return vec2(591.7553+581.1994*x-1.6704*y-0.5775*x*x+25.2517*x*y-0.1712*y*y-17.5097*x*x*x-0.6942*x*x*y-17.1861*x*y*y-0.0816*y*y*y,
381.2330+2.7707*x+583.0506*y+0.0394*x*x-0.5369*x*y+25.9822*y*y-0.4758*x*x*x-18.9224*x*x*y-0.7629*x*y*y-21.2335*y*y*y)/vec2(1180.,787.);
}
vec2 secondView(vec2 p){
 vec2 a=(p-vec2(590.,393.))/590.;
 float x=a.x,y=a.y;
 return vec2(591.7541+579.1707*x+11.8220*y+32.2755*x*x+15.1072*x*y+2.4374*y*y+1.3356*x*x*x+4.6860*x*x*y-11.8263*x*y*y+10.0980*y*y*y,
384.5408-23.3435*x+602.8391*y+20.2397*x*x-14.6537*x*y+50.6068*y*y-8.7838*x*x*x+32.2843*x*x*y-24.0527*x*y*y-3.0008*y*y*y)/vec2(1180.,787.);
}
// Limit sharpening to frequencies that survive minification. A fixed
// mip for the detail layer can put aliasing back onto oblique walls.
float detailWeight(sampler2D map,vec2 uv){
 vec2 footprint=fwidth(uv)*vec2(textureSize(map,0));
 return 1.-smoothstep(1.35,3.45,max(footprint.x,footprint.y));
}
vec3 registered(vec2 a){
 vec3 b=photo(a);
 vec2 uv=firstView(a);uv.y=1.-uv.y;
 vec3 c=texture2D(shadeView,uv).rgb;
 vec3 low=textureLod(shadeView,uv,1.46).rgb;
 float nearView=1.-smoothstep(3.,17.,length(pt-cameraPosition));
 b+=(c-low)*nearView*.77*detailWeight(shadeView,uv);
 if(a.x>788.){
  vec2 s=secondView(a);s.y=1.-s.y;
  vec3 sun=texture2D(sunView,s).rgb;
  vec3 sunLow=textureLod(sunView,s,1.85).rgb;
  float white=smoothstep(.84,1.,b.g)*smoothstep(788.,842.,a.x)*(1.-smoothstep(1150.,1180.,a.x));
  b+=white*(sun-sunLow)*.37*detailWeight(sunView,s);
 }
 return b;
}
// Fade sub-pixel grain before it can flash as the camera moves.
float grain(vec2 p){
 vec2 width=fwidth(p);
 return mix(noise(p),.5,smoothstep(.43,1.5,max(width.x,width.y)));
}
vec3 limestone(vec2 p){
 vec3 c=photo(vec2(448.,646.)+fold(p*vec2(.86,1.32))*vec2(86.,59.));
 return c*(.89+.17*noise(p*3.)+.065*grain(p*80.));
}
// Sample in metres along the face instead of shearing vertical material
// up the wall. A second scale breaks up the repeated stone grain.
vec2 surface(vec3 p){
 vec3 n=abs(cross(dFdx(p),dFdy(p)));
 if(n.y>max(n.x,n.z))return p.xz;
 return n.x>n.z?p.zy:p.xy;
}
vec3 travertine(vec2 p){
 float stain=noise(p*2.64+.33*noise(p*9.));
 float grainy=grain(p*73.);
 vec3 rock=photo(vec2(449.,646.)+fold(p*vec2(.67,1.11)+.08*stain)*vec2(81.,57.));
 vec3 base=mix(vec3(.702,.661,.601),rock*vec3(1.32,1.29,1.245),.44);
 float scale=.821+.181*stain+.12*grain(p*17.)+.14*grainy;
 float pits=smoothstep(.69,.93,grain(p*51.))*.086;
 return base*(scale-pits);
}
float joint(float dist,float w,float aa){
 return 1.-smoothstep(max(0.,w-aa),w+aa,dist);
}
void main(){
 vec2 uv=q.xy/q.z;
 vec3 rgb=vec3(1.);
 float alpha=1.;
 vec3 world=vec3(pt.x,pt.y+2.48,-pt.z);
 vec2 st=world.xz+world.y*vec2(.28,.79);
 #ifdef MAT_photo
  rgb=registered(uv);
 #elif defined(MAT_upper)
  rgb=registered(uv);
  float bottom=251.+uv.x*.24;
  if(uv.y>bottom)rgb=photo(vec2(139.,275.)+fold(uv*.016)*vec2(33.,21.))*.94;
 #elif defined(MAT_retaining)
  vec2 a=uv;
  float y=745.-.456*a.x;
  float cut=smoothstep(236.,269.,a.x)*smoothstep(y-47.,y-25.,a.y);
  cut=max(cut,smoothstep(352.,377.,a.x)*(1.-smoothstep(403.,425.,a.x))*smoothstep(447.,477.,a.y));
  rgb=mix(registered(a),photo(vec2(92.,443.)+fold(a*.007)*vec2(43.,87.))*.986,cut);
 #elif defined(MAT_east)
  vec2 a=uv;
  rgb=registered(a);
  float k=clamp((a.x-980.)/200.,0.,1.);
  vec3 lime=vec3(.992,.961,.95)+.036*noise(a*.17);
  vec3 color=lime*(1.-.042*noise(a*.13));
  // Continue the back wall behind the two balconies. The fronts,
  // railings and shutters are separate geometry in front of this wall.
  if(a.x>978.&&a.y>212.-114.*k&&a.y<365.-64.*k){
   rgb=a.x>1106.?photo(vec2(a.x,87.)):color;
  }
  if(a.x>796.&&a.x<898.&&a.y>339.-.5*(a.x-789.)&&a.y<418.-.18*(a.x-799.)){
   rgb=a.x>850.&&a.x<869.?vec3(.419,.368,.336):color;
  }
  if(a.x>842.&&a.x<901.&&a.y>351.&&a.y<410.)rgb=mix(rgb,color*.886,1.-smoothstep(.71,1.,length((a-vec2(871.,383.))/vec2(31.,32.))));
  if(a.x>1021.&&a.x<1080.&&a.y>124.&&a.y<222.)rgb=mix(rgb,color,1.-smoothstep(.65,1.,length((a-vec2(1051.,168.))/vec2(34.,58.))));
  // This narrow strip of the print contains the *rear* door and pots.
  // Continue the side plaster and its shadow around the real corner.
  float sunlit=smoothstep(2.01,2.10,world.y+.026*(world.z-15.));
  vec3 plaster=mix(vec3(.545,.55,.605),color,sunlit);
  plaster*=.829+.134*smoothstep(.05,.55,world.y)+.037*noise(world.zy*1.51)+.036*grain(world.zy*59.);
  float corner=smoothstep(785.,802.,a.x);
  float contact=smoothstep(14.5,16.47,world.z);
  rgb=mix(plaster*(1.-.074*contact*contact),rgb,corner);
 #elif defined(MAT_ground)
  vec2 a=world.xz;
  float d=max(.3,a.y);
  vec2 p=vec2(590.,423.)+vec2(a.x*814.,2018.72)/d;
  // Avoid painting the original pots a second time on the paving.
  float vis=smoothstep(551.,574.,p.y)*(1.-smoothstep(684.,720.,p.y));
  vis*=smoothstep(4.,34.,min(p.x,1180.-p.x));
  vis*=smoothstep(.07,.37,abs(a.x+.412)+abs(a.y-9.82));
  vis*=smoothstep(.92,1.15,length((p-vec2(551.,601.))/vec2(44.,34.)));
  vis*=smoothstep(245.,282.,p.x-(630.-p.y)*2.24);
  vis*=1.-smoothstep(666.,723.,p.x-.58*(p.y-589.));
  vec2 slab=vec2((a.x+.412)*.822,a.y*.985);
  float seam=min(abs(fract(slab.x+.5)-.5),abs(fract(slab.y+.5)-.5));
  vec3 c=limestone(a*vec2(.68,.64))+vec3(.029,.012,.011);
  c*=.819+.182*smoothstep(.0,.015,seam)+.094*hash(floor(slab+.5));
  c*=1.-.315*smoothstep(.8,1.,abs(a.x)/(5.12-.104*a.y));
  c*=.84+.16*smoothstep(0.,1.28,17.25-a.y);
  c*=.87+.13*smoothstep(0.,.84,abs(a.x-(3.55-.1*a.y)));
  rgb=mix(c,registered(p),vis*.94);
  rgb*=1.-.15*rain;
 #elif defined(MAT_stone)
  rgb=travertine(surface(world));
 #elif defined(MAT_step)
  vec2 p=vec2(world.x,world.z+uv.y*.52);
  float u=uv.x*.927;
  float aa=max(.001,fwidth(u)*.59);
  float gap=abs(fract(u+.5)-.5);
  float seam=joint(gap,.0037,aa)*min(1.,.006/aa);
  float worn=grain(p*32.);
  float edge=smoothstep(.125,.161,fract(uv.y))*(1.-smoothstep(.164,.198,fract(uv.y)));
  vec3 stone=travertine(p+vec2(0.,floor(uv.y)*.34));
  stone*=.898+.119*hash(vec2(floor(u+.5),floor(uv.y)))+.078*worn;
  stone*=1.-seam*.49-.092*(1.-smoothstep(.0,.04,gap))*worn;
  // Runoff collects under the nose and in the two outside corners.
  float end=min(world.x+.93,2.23-world.x);
  float dirt=(1.-smoothstep(.015,.294,end))*step(world.z,-5.);
  float damp=1.-smoothstep(.0,.075,fract(uv.y));
  float wash=noise(vec2(world.x*9.,world.y*1.72)+.46*worn);
  stone*=1.-(.21*dirt+.135*damp)*(.42+wash);
  rgb=stone*(1.+edge*(worn-.37)*.21);
 #elif defined(MAT_paving) || defined(MAT_ashlar) || defined(MAT_old)
  vec2 p=surface(world);
  #ifdef MAT_paving
   vec2 tile=p*vec2(.832,1.68);
  #else
   vec2 tile=p*vec2(1.245,2.68);
  #endif
  vec2 aa=max(vec2(.001),fwidth(tile)*.56);
  tile.y+=.02*noise(p*12.);
  tile.x+=hash(vec2(floor(tile.y),2.34))*.64;
  vec2 diff=abs(fract(tile)-.5);
  float lines=max(joint(.5-diff.x,.005,aa.x)*min(1.,.009/aa.x),
                  joint(.5-diff.y,.009,aa.y)*min(1.,.015/aa.y));
  float aged=noise(p*2.8+.36*noise(p*11.));
  rgb=travertine(p)*(.81+.21*hash(floor(tile))+.144*aged-.234*lines);
  #ifdef MAT_old
   rgb=mix(rgb,vec3(.679,.571,.492),.39);
   float wash=grain(p*vec2(3.56,.85))+.26*grain(p*18.);
   rgb*=.99-.52*smoothstep(.658,.995,wash)+.14*grain(p*48.);
  #endif
  #ifdef MAT_paving
   // Contact at the bottom of the stairs and along the street walls.
   float dist=min(world.z+5.11,min(world.x+5.29-.126*world.z,4.59-world.x));
   rgb*=.65+.35*smoothstep(.0,.32,dist);
  #else
   float base=smoothstep(.87,1.31,world.y+.17*(aged-.5));
   rgb*=.65+.35*base;
   #ifdef MAT_ashlar
    float stain=smoothstep(.477,.938,grain(p*vec2(4.7,1.4))+.21*grain(p*22.));
    rgb*=1.-.19*stain-.18*smoothstep(1.81,2.025,world.y)*(1.-step(2.026,world.y));
   #endif
  #endif
 #elif defined(MAT_bark)
  // A strip of bark from the leaning trunk in frame 1753, wrapped in
  // metres, with ridges along the grain and pale patches of lichen.
  vec2 b=fold(uv*vec2(2.35,.72));
  vec2 sampleUV=vec2(.209+.072*b.x+.083*b.y,.035+.203*b.y);
  vec3 bark=texture2D(base,sampleUV).rgb;
  float grainY=grain(uv*vec2(33.,4.8)+.42*noise(uv*6.));
  float g=grain(uv*vec2(73.,12.));
  float moss=smoothstep(.84,1.26,grain(uv*9.)+.38*g+.28*grain(uv*36.));
  rgb=mix(vec3(.197,.153,.119),min(bark,vec3(.34)),.34)*(.42+.58*grainY+.51*g);
  rgb+=vec3(.117,.144,.105)*moss;
  rgb*=.68+.32*smoothstep(2.18,2.66,world.y);
 #elif defined(MAT_chalk)
  rgb=photo(vec2(557.,265.)+fold(surface(world)*.61)*vec2(25.,29.));
  rgb*=1.05+.039*grain(uv*33.);
 #elif defined(MAT_brick)
  vec2 p=surface(world);
  vec2 brick=p*vec2(4.23,12.26);
  vec2 aa=max(fwidth(brick)*.55,vec2(.001));
  brick.y+=.049*grain(p*27.);
  brick.x+=.5*mod(floor(brick.y),2.);
  vec2 g=abs(fract(brick)-.5);
  float mortar=max(joint(.5-g.x,.022,aa.x),joint(.5-g.y,.067,aa.y));
  vec3 clay=mix(vec3(.48,.25,.157),vec3(.74,.418,.279),hash(floor(brick)));
  rgb=mix(clay,vec3(.669,.60,.536),mortar)*(.82+.2*grain(p*18.)+.156*grain(p*80.));
 #elif defined(MAT_paint)
  rgb=vec3(.98+.085*grain(st*58.));
 #elif defined(MAT_clay)
  rgb=vec3(.506,.231,.126)*(.88+.18*noise(st*8.)+.084*grain(st*92.));
 #elif defined(MAT_contact)
  rgb=vec3(.037,.021,.033);
  alpha=l.x*(1.-smoothstep(.28,1.,length(uv)));
 #elif defined(MAT_plant)
  float t=length(uv);
  if(t>1.)discard;
  rgb=vec3((1.16-.43*t)*(.82+.29*grain(uv*7.)));
 #elif defined(MAT_spray)
  vec4 leaf=texture2D(base,uv);
  // Alpha-to-coverage on multisampled targets, with a cutout fallback
  // on devices which declined antialiasing. No sorted transparent faces.
  #ifdef LEAF_MSAA
   alpha=smoothstep(.085,.855,leaf.a);
  #else
   if(leaf.a<.275)discard;
  #endif
  rgb=leaf.rgb/max(leaf.a,.015);
 #elif defined(MAT_town) || defined(MAT_ridge) || defined(MAT_coast)
  rgb=texture2D(base,vec2(uv.x,1.-uv.y)).rgb;
   #ifdef MAT_town
    if(rgb.b-rgb.r>.088&&uv.y<.6)discard;
    rgb=pow(rgb,vec3(.788))*vec3(1.20,1.13,1.077);
   #endif
   #ifdef MAT_ridge
    rgb=mix(rgb,vec3(.58,.78,.9),.235);
   #endif
   #ifdef MAT_coast
    if(uv.y<.34&&uv.x>.38)discard;
   #endif
 #endif
 #if defined(MAT_chalk) || defined(MAT_stone) || defined(MAT_old) || defined(MAT_paint) || defined(MAT_step) || defined(MAT_ashlar) || defined(MAT_paving) || defined(MAT_brick)
   vec2 sun=world.xz+world.y*vec2(.46,-.32);
   float leaves=noise(sun*1.08)+noise(sun*2.94)*.47+noise(sun*7.4)*.31+grain(sun*22.)*.2;
   float shade=(1.-smoothstep(-5.,3.,world.z))*smoothstep(.851,1.13,leaves);
   rgb*=mix(vec3(1.),vec3(.54,.573,.638),shade);
   if(world.z<4.7&&world.y<1.05)rgb*=.879+.124*noise(st*1.34);
  #endif
  gl_FragColor=vec4(rgb*l,alpha);
}`
function finish(k,b){
 const geo=new T.BufferGeometry()
 for(const [attr,arr] of Object.entries(b))geo.setAttribute(attr,new T.Float32BufferAttribute(arr,3))
 const transparent=k==='contact',alphaToCoverage=k==='spray'&&msaa
 // Cull the grass separately from the thousands of flowers behind us.
 const defines={['MAT_'+(k==='grass'?'plant':k)]:1}
 if(alphaToCoverage)defines.LEAF_MSAA=1
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent,depthWrite:!transparent,alphaToCoverage,
  uniforms:{tm:time,base:{value:k==='bark'?tex.park:tex[k]||tex.print},shadeView:{value:tex.shadeView},sunView:{value:tex.sunView},rain:raining},
  defines,vertexShader:vertex,fragmentShader:fragment})
 scene.add(new T.Mesh(geo,mat))
}

// Wall equations in the original view. The walls converge by just over
// two metres from the wide entry to the houses at the back of the court.
const right=d=>(4350-98*d)/F,left=d=>(103*d-4300)/F
const R=u=>4350/(u-492),L=u=>4300/(693-u)
const rear=17.27
const dark=[.145,.13,.124],steel=[.284,.292,.304],green=[.049,.324,.268]
function patch(u,a,w,b,depth,lo=1,tx=u,ty=a,x2=w,y2=b){
 const z=t=>typeof depth==='number'?depth:depth(t)
 quad('photo',p(u,a,z(u),lo,tx,ty),p(w,a,z(w),lo,x2,ty),
      p(w,b,z(w),lo,x2,y2),p(u,b,z(u),lo,tx,y2))
}
function facade(rows,at,fn,cols=1){
 grid('photo',rows.length-1,cols,(s,t,i)=>{
  const [u,top]=rows[i],d=at(u),y=mix(top,V(-.07,d),t)
  return p(u,y,d,1,...fn(u,y))
 })
}
function aerial(x,d,h){
 bar([x,h,d],[x-.03,h+1.68,d],.016,steel)
 for(let i=0;i<4;i++)bar([x-.33,h+1.02+i*.2,d-.04],[x+.32,h+1.02+i*.2,d+.04],.009,steel,5)
}
function dish(x,d,h,r,angle){
 const a=cos(angle),b=sin(angle)
 const point=(u,z,y)=>[x+a*u-b*z,h+y,d+a*z+b*u]
 grid('paint',36,6,(s,t)=>{
  const q=TAU*s
  return v(...point(r*t*cos(q),r*(.195*(1-t*t)+.44*t*sin(q)),r*t*sin(q)),s,t,[.899-.07*sin(q)*t,.89-.07*sin(q)*t,.881-.07*sin(q)*t])
 })
 bar(point(0,.15,-r*.95),point(0,-.42,-r*.2),.021,steel)
 bar(point(0,-.42,-r*.2),point(0,-.5,-r*.23),.039,[.46,.4,.36])
 bar(point(0,0,-r*.91),point(0,.29,-r-.25),.033,steel)
}
function houses(){
 const roof=[[367,242],[401,222],[409,217],[455,195],[540,163],[658,208],[777,251],[789,268],[793,321]]
 facade(roof,()=>rear,(u,y)=>[u,min(y,536.5)],4)
 // The lower threshold sits behind the planters.
 box('stone',-.63,-.02,16.835,4.84,.105,.87,1.13)
 // Recesses, shutters, awning, sill, rail and the little pomp of wiring.
 for(let [u,y,w,b] of [[506,410,550,524],[694,466,736,537],[589,456,613,491],[502,267,557,364],[709,266,743,326],[444,501,470,537]]){
  const d=rear-.115
  patch(u,y,w,b,d)
  for(const i of [u,w])wall('chalk',X(i,d),d,X(i,rear),rear,H(b,d),H(y,d),i===u?.71:.56)
  box('chalk',X((u+w)*.5,d),H(b,d)-.066,d,X(w-u+CX,d),.074,.17,.89)
 }
 for(const [a,b,z] of [[508,549,411],[695,734,467]]){
  for(let u=a;u<b;u+=5.58){
   const d=16.99
   bar([X(u,d),H(a===508?519:535,d),d],[X(u,d),H(z,d),d],.012,[.72,.71,.705],5)
  }
 }
 patch(565,390,601,420,16.84)
 box('chalk',X(583,17),H(420,17),17.055,.734,.62,.385,.8)
 for(let u of [565,601])wall('chalk',X(u,16.84),16.84,X(u,rear),rear,H(420,17),H(390,17),.84)
 grid('chalk',11,1,(s,t)=>{
  let x=X(688+58*t,16.51)
  return v(x,2.018+.157*cos(s*PI*.6),17.28-.77*s,t,s,.88)
 })
 for(let d of [16.67,16.74])bar([X(688,d),2.04,d],[X(746,d),2.04,d],.017,dark)
 for(let x of [-2.05,-.47])box('chalk',x,3.26,16.94,.16,.27,.53,1)
 box('chalk',-1.205,3.39,16.79,1.844,.203,.93,.95)
 patch(480,362,576,374,16.287)
 for(let h of [3.59,4.566])box('paint',-1.205,h,16.286,1.865,.021,.026,dark)
 for(let i=0;i<=14;i++)box('paint',-2.129+i*.132,3.58,16.286,.013,.996,.015,dark)
 for(let x of [-2.136,-.274]){
   bar([x,4.578,16.286],[x,4.578,17.27],.015,dark)
   for(let d of [16.5,16.72,16.94,17.16])bar([x,3.56,d],[x,4.57,d],.009,dark,5)
 }
 // Rooftop stack, satellite dish, and conduit returning to the wall.
 const sx=X(653,rear)
 box('chalk',sx,6.68,17.45,.247,.56,.32,.79)
 for(let i=0;i<4;i++)box('stone',sx,7.02+.105*i,17.45,.312,.071,.36,1.04)
 dish(X(437,17.08),17.08,H(201,17.08),.308,.53)
 for(let [u,lo,hi] of [[406,244,442],[645,242,375],[757,378,534]]){
  bar([X(u,17.17),H(lo,17.17),17.17],[X(u,17.17),H(hi,17.17),17.17],.034,[.605,.599,.586])
 }
 // A narrow glimpse through the side of the house.
 wall('photo',3.38,19,7.46,19,-.06,5.67,.91,[437,218,611,534])
 // Residential side. Use the exact vanishing line and separate the
 // door leaves, balcony fronts, slabs and access steps from the facade.
 const east=[[756,390],[772,380],[801,372],[803,189],[916,39],[956,-12],[1182,-12]]
 grid('east',east.length-1,8,(s,t,i)=>{
  const [u,top]=east[i],d=R(u),y=mix(top,V(-.09,d),t)
  return p(u,y,d,1,min(1178,u),max(3,y))
 })
 // The return ends at the first projected column. Extending either face
 // past this joint puts both materials at exactly the same depth.
 const join=R(east[0][0])
 wall('chalk',right(rear),rear,right(join),join,-.09,H(east[0][1],join),.89)
 for(let [a,b,y,z] of [[1085,1179,394,692],[933,975,410,597],[841,882,420,583]]){
   let pos=u=>R(u)-.064
   grid('photo',4,2,(s,t)=>{
    const u=mix(a,b,s),top=y-(u-a)*.083,low=min(V(.083,R(u)),z+.44*(u-a))
    return p(u,mix(top,low,t),pos(u))
   })
 }
 const xd=right(9.63)
 for(let [i,lo] of [0,.153,.306].entries()){
   const wid=.72-i*.235
   box('stone',xd-wid/2+.05,.085+lo,9.59,wid,.15,1.34,1.025+i*.12)
   box('stone',xd-wid/2+.027,.207+lo,9.59,wid+.044,.038,1.367,1.32)
 }
 for(let [a,b] of [[980,1181],[800,884]]){
  const near=a===980,amount=near?.567:.435
  const A=R(a)*(1-amount/5.34),B=R(b)*(1-amount/5.34)
  const rD=s=>mix(A,B,s),rX=s=>right(rD(s))-amount
  const h=H(near?326:386,A)
  const c=near?[.135,.205,.252]:[.32,.25,.223]
  grid('stone',1,1,(s,t)=>v(rX(s)+t*amount,h,rD(s),s,t,1.45))
  grid('chalk',1,1,(s,t)=>v(rX(s)+t*amount,h-.144,rD(s),s,t,.88))
  wall('stone',rX(0),A,rX(1),B,h-.15,h,1.47)
  for(let s of [0,1]){
   wall('stone',rX(s),rD(s),right(rD(s)),rD(s),h-.15,h,1.35)
   bar([rX(s),h+.9,rD(s)],[right(rD(s)),h+.9,rD(s)],.016,c)
   for(let j=0;j<6;j++){
    let x=rX(s)+amount*j/6
    bar([x,h,rD(s)],[x,h+.9,rD(s)],.011,c)
   }
  }
  for(let j=0;j<=16;j++){
   let s=j/16
   bar([rX(s),h,rD(s)],[rX(s),h+.9,rD(s)],.01,c,5)
  }
  for(let t of [.032,.827,.904])bar([rX(0),h+t,A],[rX(1),h+t,B],.015,c)
 }
 // Dark drainpipes with elbows, antenna dishes, brackets and laundry lines.
 for(const [u,y,w] of [[871,382,20],[773,418,14]]){
  let d=R(u)-.59
  dish(X(u,d),d,H(y,d),w*d/F,-.58)
 }
 for(let [u,y,w] of [[987,422,1018],[1028,155,1069]]){
  const a=R(u),z=R(w),x=right(z)-.052,h=H(y,z)
  bar([x,h,z],[X(u,a)-.217,h,z+.14],.038,dark)
  bar([X(u,a)-.217,h,z+.12],[X(u,a)-.217,h-.26,z+.12],.044,dark)
 }
 for(let z of [7.85,9.25]){
  bar([right(z),4.63,z],[right(z)-.93,4.63,z],.015,steel)
  for(let i=0;i<4;i++){
   let x=right(z)-.3-.17*i
   bar([x,4.63,z],[x+.18,4.63,z-2.27],.0042,steel,4)
  }
 }
 // The sunny upper facade continues above the top of the photograph.
 wall('chalk',right(6.24)+.08,6.24,right(9.45)+.08,9.45,5.42,7.1,1.366)
 wall('stone',right(6.33)+.061,6.33,right(9.23)+.061,9.23,7.04,7.17,1.32)
 box('stone',right(10.7),7.04,10.71,.37,.71,.32,1.19)
 // The higher street beyond the green railing.
 const upper=[[0,-15],[100,1],[178,50],[235,93],[304,153],[349,198],[390,226],[405,251]]
 const zm=u=>7020/(589-u)
 grid('upper',upper.length-1,4,(s,t,i)=>{
  let [u,top]=upper[i],d=zm(u),bottom=366+.08*u
  return p(u,mix(top,bottom,t),d,1,u,mix(max(2,top),bottom,t))
 })
 wall('chalk',-8.74,11.94,-8.74,39,1.93,6.21,.88)
 wall('chalk',-8.6,33,-3.8,33,1,6.46,.93)
 quad('stone',v(-8.85,2.771,-6),v(left(-6)-.08,2.771,-6),v(left(17)-.08,2.771,17),v(-8.85,2.771,17))
 // Hand-set brick piers and the two continuous green tubes.
 function post(d){
  let x=left(d)-.195,h=2.925-.009*d
  box('brick',x,h-.069,d,.344,1.072,.404,1)
  box('stone',x,h+.993,d,.408,.076,.443,1)
  box('stone',x,h-.069,d,.384,.1,.441,.78)
 }
 grid('retaining',48,4,(s,t)=>{
  let u=mix(0,435,s),d=L(u),y=mix(370+.088*u,V(-.05,d),t)
  return p(u,y,d)
 })
 for(let q of [-4.39,-1.67,1.08,3.88,6.77,9.53,12.06,14.19,15.63,16.43])post(q)
 for(let y of [.285,.803])bar([left(-4.4)-.18,2.953+y,-4.4],[left(16.6)-.18,2.775+y,16.6],.042,green,12)
 for(let x of [-8.14,-7.08]){
  bar([x,7.38,15.28],[x+.04,5.73,15.28],.015,steel)
 }
 for(let i=0;i<3;i++){
  let p1=[-8.26,6.04-i*.08,14.33],p2=[1.17,6.15-i*.06,17.05]
  for(let j=0;j<16;j++){
   const at=t=>[mix(p1[0],p2[0],t),mix(p1[1],p2[1],t)-.115*sin(PI*t),mix(p1[2],p2[2],t)]
   bar(at(j/16),at((j+1)/16),.008,dark,4)
  }
 }
}

// Continue the houses and plaster over the part hidden behind the tripod.
function extensions(){
 const R0=R(1180),L0=L(0)
 const x=right(R0)
 wall('chalk',x,R0,x,-5.37,0,4.699,1.02)
 wall('chalk',x,R0,x,-5.37,4.7,7.11,1.339)
 for(let i=0;i<3;i++)wall('stone',x-.07,R0,x-.07,-5.42,6.85+i*.1,6.902+i*.1,1.37)
 // West and return elevations are built from the same shutters and stone.
 function bay(x,d,h,width,height,tx,ty,w,y,l,awning){
  const face=x>0?-1:1
  wall('photo',x+.035*face,d-width/2,x+.035*face,d+width/2,h,h+height,l,[tx,ty,w,y])
  for(let z of [d-width/2-.04,d+width/2+.04])box('chalk',x+face*.044,h-.045,z,.144,height+.1,.085,.78*l)
  for(let a of [h-.092,h+height])box('stone',x+.047*face,a,d,.17,.092,width+.16,1.22*l)
  if(awning){
   const z=width+.75,front=x+face*.833
   box('stone',x+.41*face,h-.152,d,.87,.15,z,1.13*l)
   for(let i=0;i<=16;i++){
     let dz=d+z*(i/16-.5)
     bar([front,h,dz],[front,h+.917,dz],.014,dark,5)
   }
   for(let a of [.02,.81,.91])bar([front,h+a,d-z/2],[front,h+a,d+z/2],.018,dark,6)
   for(let s of [-1,1]){
     let dz=d+s*z/2
     for(let j=1;j<=6;j++){
      let w=x+face*.13*j
      bar([w,h,dz],[w,h+.91,dz],.013,dark,6)
     }
     bar([front,h+.91,dz],[x,h+.91,dz],.018,dark,6)
    }
  }
 }
 bay(x,5.817,.094,.984,2.498,1174,404,1094,666,.86)
 bay(x,1.28,.53,1.09,2.11,690,462,742,537,.95)
 for(let i=0;i<3;i++)box('stone',x-.34+i*.1,.1+i*.137,1.28,.76-i*.21,.147,1.4,1.016)
 bay(x,-2.2,.86,.633,1.07,588,456,613,490,.95)
 bay(x,1.28,3.66,1.15,2.28,504,269,556,361,1.125,true)
 bay(x,-2.15,4.22,.72,1.47,711,271,741,326,1.23)
 bay(x,5.9,3.71,.786,2.31,1174,34,1115,256,1.06,false)
 for(let z of [3.5,-3.85]){
   bar([x-.089,.0,z],[x-.089,7.075,z],.042,[.57,.563,.56],10)
   for(let h=.5;h<7;h+=1.66)box('paint',x-.077,h,z,.147,.049,.11,steel)
 }
 for(let k=0;k<3;k++){
  const h=3.17-.026*k
  bar([x-.08,h,-5.32],[x-.08,h,R0],.012,steel,5)
 }
 // Upper neighbours above the long wall.
 wall('chalk',-8.606,12.1,-8.606,-6.26,2.54,8.34,.91)
 for(let i=0;i<5;i++){
  const d=10.85-i*3.86
  bay(-8.606,d,2.831,1.18,2.306,691,463,738,538,.86)
  bay(-8.606,d,5.84,1.126,2.09,502,270,554,364,.88,i%2===0)
 }
 wall('stone',-8.56,12.14,-8.56,-6.37,8.25,8.36,.91)
 aerial(-8.52,5.1,8.34)
 // Weathered return to the planted terrace. Keep the coping level with
 // the top of the wall at the edge of the photo.
 const pts=[-6,-3,0,3,L0+.016]
 for(let j=0;j<pts.length-1;j++){
  let d=pts[j],e=pts[j+1]
  wall('old',left(d),d,left(e),e,-.1,2.807,.94,[.1,.036,1.03,1.115])
  wall('stone',left(d)+.018,d,left(e)+.018,e,2.78,2.925-.009*e,.837)
 }
 // The lower flight ends exactly where the courtyard begins.
 plane('ground',-6,5.21,3.945,18,0)
 // Kerb joints are gaps between adjacent slabs, with no decals on top.
 for(let j=0;j<17;j++){
  const z=4.57+j*.76,d=z+.751,lip=u=>3.893-.119*u
  quad('stone',v(lip(z),.082,z),v(lip(d),.082,d),v(right(d)+.25,.082,d),v(right(z)+.25,.082,z))
  wall('stone',lip(z),z,lip(d),d,0,.082,.599)
  wall('stone',lip(z),z,right(z),z,0,.082,.56)
  wall('stone',lip(d),d,right(d),d,0,.082,.56)
 }
 for(let z of [7.815,12.82,15.66]){
  const x=right(z)-.968
  box('paint',x,.082,z,.371,.013,.42,[.195,.179,.177])
  for(let i=-4;i<=4;i++)box('paint',x+i*.039,.096,z,.015,.004,.382,[.258,.252,.26])
 }
}
function air(){
 const sky=new T.Mesh(new T.SphereGeometry(208,42,30),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{base:{value:tex.print},tm:time},
  vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D base;uniform float tm;varying vec3 dir;
   void main(){
    vec3 r=normalize(dir-cameraPosition);
    float h=smoothstep(-.15,.704,r.y);
    vec3 sky=mix(vec3(.649,.877,.965),vec3(.005,.464,.64),pow(h,.636));
    vec2 st=vec2(590.,423.)+vec2(814.,-814.)*r.xy/max(.01,-r.z);
    float u=st.x+1.45*sin(tm*.08);
    float edge=124.+.19*clamp(abs(u-556.),0.,298.)-65.*smoothstep(780.,895.,u);
    float f=smoothstep(123.,374.,u)*(1.-smoothstep(780.,888.,u))*(1.-smoothstep(edge-48.,edge,st.y))*smoothstep(2.,39.,st.y);
    vec2 q=vec2(clamp(u,270.,818.),clamp(st.y,3.,edge));
    float cloud=max(0.,sin(5.*r.x+tm*.006))*smoothstep(.1,.42,r.y)*(1.-smoothstep(.37,.68,r.y));
    vec2 uv=vec2(727.+96.*sin(r.x*5.+r.z+tm*.004),56.+53.*sin(4.*r.z+11.*r.y));
    vec3 wisps=textureLod(base,vec2(uv.x/1180.,1.-uv.y/787.),2.7).rgb;
    sky=mix(sky,wisps,.45*cloud);
    gl_FragColor=vec4(mix(sky,texture2D(base,vec2(q.x/1180.,1.-q.y/787.)).rgb,f),1.);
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
    vec2 p=vec2(590.,423.)+vec2(814.,-814.)*r.xy/(-r.z);
    vec2 dif=min(p,vec2(1180.,786.9125)-p);
    float f=smoothstep(0.,24.,min(dif.x,dif.y));
    gl_FragColor=vec4(texture2D(frame,vec2(p.x/1180.,1.-p.y/786.9125)).rgb,amount*f);
   }`
 }))
 overlay.renderOrder=15;scene.add(overlay)
 return (camera,departure)=>{
  const f=clamp(hypot(camera.position.x,camera.position.z)/.49)
  opacity.value=(1-f*f*(3-2*f))*(1-departure*departure*(3-2*departure))
  overlay.visible=opacity.value>.001
  if(scene.userData.rain)scene.userData.rain.renderOrder=21
 }
}
const update=air()
houses()
extensions()
window.addGarden({T,tex,v,p,grid,quad,tri,plane,lathe,box,wall,bar,shadow,tint,atGround,X,H,U,V,left,right,green,steel,dark,obstacles,coarse})
for(const k of Object.keys(batch)){
 finish(k,batch[k])
 delete batch[k]
}
return {update,obstacles,raining}
}
