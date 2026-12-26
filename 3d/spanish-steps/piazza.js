'use strict'
// Piazza di Spagna. Daylight reference 1528 supplies the returns behind the
// right flight. The wide exposure and the original print share a camera.
window.makePiazza=function({T,scene,tex,time,eye,F,CX,CY,FW,FH,mirrorTarget,reflectionSize}){
const {sin,cos,abs,sqrt,hypot,max,min,PI,pow}=Math, TAU=2*PI
const clamp=(x,a=0,b=1)=>min(b,max(x,a)),mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const X=(u,d)=>(u-CX)*d/F,H=(v,d)=>eye+(CY-v)*d/F
const V=(h,d)=>CY+(eye-h)*F/d
const pool={cx:-1.91,cz:9.83,c:cos(.132),s:sin(.132)}
const maps={
  print:[2048,1366],wide:[1024,683],night:[1024,683],south:[1024,683],steps:[1024,683],
  frontage:[1123,1110],flank:[2048,1366],column:[820,480],monument:[510,1260],condotti:[2098,750],north:[1942,809],west:[1860,845],
  stone:[1,1],motif:[1,1],iron:[1,1],light:[1,1],treads:[1,1],leaf:[1053,585],cypress:[2048,1366],church:[2048,1366]
}
const v=(x,h,d,u=0,w=0,l=1,q=1)=>[x,h,d,u,w,l,q]
const p=(u,w,d,tu=u,tw=w,l=1)=>v(X(u,d),H(w,d),d,tu,tw,l,d)
const {tri,quad,grid,build}=window.walkGeometry(eye,{},Object.fromEntries(Object.entries(maps).map(([k,size])=>[k,[0,0,...size]])))
function curve(rows,x,k=1){
 let i=0;while(i<rows.length-2&&rows[i+1][0]<x)i++
 let a=rows[i],b=rows[i+1]
 return mix(a[k],b[k],clamp((x-a[0])/(b[0]-a[0])))
}
function surface(k){
 const img=({treads:'relief',flank:'print',leaf:'azaleas',cypress:'print',church:'print',stone:'relief',motif:'relief',iron:'relief',light:'relief'})[k]||k
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{base:{value:tex[img]},wide:{value:tex.wide},night:{value:tex.night}},
 defines:{['MAP_'+k]:1},
 vertexShader:`attribute vec3 uvq,light; varying vec3 q,l,world;
 void main(){q=uvq;l=light;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 uniform sampler2D base,wide,night;varying vec3 q,l,world;
 vec3 warm(vec3 a){
  float lum=dot(a,vec3(.3,.55,.15));
  vec3 color=mix(vec3(lum),a,1.29)*vec3(1.19,.927,.855);
  return color+vec3(.025,.001,.018)*(1.-lum);
 }
 void main(){
  vec2 t=q.xy/q.z;
  vec3 rgb=texture2D(base,t).rgb;
  #if defined(MAP_print) || defined(MAP_church) || defined(MAP_flank)
    vec2 st=vec2(t.x,1.-t.y)*vec2(2048.,1366.);
    vec2 raw=(st-vec2(1050.,850.))*.403+vec2(512.,341.);
    vec3 extension=warm(texture2D(wide,vec2(raw.x/1024.,1.-raw.y/683.)).rgb);
    float blend=smoothstep(0.,45.,min(st.x,2048.-st.x))*smoothstep(-1.,12.,st.y);
    rgb=mix(extension,rgb,blend);
    #ifdef MAP_church
     // Mirror the clear half of the arch across the part hidden by the
     // obelisk. Sample before blending so the mip level stays continuous.
     float plinth=smoothstep(431.,471.,st.y);
     float axis=1446.+plinth*19.;
     float u=2.*axis-st.x;
     vec2 reflected=vec2(u,st.y-.173*(u-st.x));
     float cover=smoothstep(1390.,1411.,st.x+plinth*14.)*(1.-smoothstep(axis-2.,axis+2.,st.x));
     rgb=mix(rgb,texture2D(base,vec2(reflected.x/2048.,1.-reflected.y/1366.)).rgb,cover);
    #endif
    #ifdef MAP_flank
     // Continue the shutter behind the freestanding lantern.
     float cut=1.-smoothstep(.47,1.,length((st-vec2(797.,687.))/vec2(31.,41.)));
     vec3 shutter=texture2D(base,vec2((st.x-35.)/2048.,1.-(st.y-12.)/1366.)).rgb;
     rgb=mix(rgb,shutter+vec3(.1,.073,.021),cut*.94);
    #endif
  #elif defined(MAP_cypress)
    // Retain the branches without the church that was behind them.
    if(rgb.b-rgb.r>.12||(t.x<1620./2048.&&rgb.r>.48))discard;
  #elif defined(MAP_leaf)
    // Late April close view. Add fine clusters on the longer sides of each shrub.
    vec2 st=world.xy+world.z*vec2(.74,-.503);
    vec2 sheet=vec2(665.,444.)+vec2(55.,29.)*(abs(fract(st*.78)*2.-1.)-.5);
    vec3 detail=texture2D(base,vec2(sheet.x/1053.,1.-sheet.y/585.)).rgb;
    float leaf=smoothstep(.07,.22,rgb.r);
    vec3 petal=vec3(rgb.r*1.66,rgb.g*1.21,rgb.b*1.155)+vec3(.021,.009,.037);
    float hue=smoothstep(.067,.26,rgb.r-rgb.g);
    petal*=mix(vec3(.98,1.,.91),vec3(1.08,.896,.87),hue);
    float light=.69+.182*smoothstep(-.65,4.6,world.y)+.053*cos(world.x*2.83+world.z);
    rgb=mix(rgb*vec3(.72,.72,.75),petal,leaf)*(.72+1.26*detail.r)*light;
  #elif defined(MAP_treads)
    // Veining on top of the steps and grain on their darker vertical faces.
    vec2 st=vec2(world.x,world.y-world.z*.54);
    vec2 a=abs(fract(st*vec2(.277,.711))*2.-1.);
    vec3 m=texture2D(base,vec2(.513,.012)+.472*a).rgb;
    vec3 r=texture2D(base,.013+.472*abs(fract(st*.184)*2.-1.)).rgb;
    vec2 uv=vec2(624.,345.)+vec2(49.,6.)*abs(fract(st*vec2(.133,.35))*2.-1.);
    float stain=texture2D(night,vec2(uv.x/1024.,1.-uv.y/683.)).r;
    float aa=max(.001,.48*fwidth(t.x));
    float joint=(1.-smoothstep(.004-aa,.005+aa,abs(fract(t.x+.5)-.5)))*min(1.,.005/aa);
    rgb=(mix(m,r,.32)+stain*.34-.026)*vec3(.99,.80,.87)*(1.-.38*joint);
  #elif defined(MAP_night)
    rgb=warm(pow(max(rgb,vec3(.0)),vec3(.81))*vec3(1.74,1.43,1.38));
  #elif defined(MAP_wide)
    rgb=warm(rgb);
  #elif defined(MAP_frontage) || defined(MAP_south) || defined(MAP_column)
    rgb=warm(rgb)*vec3(1.06,.966,.955);
    #ifdef MAP_frontage
     rgb*=t.x<.55?vec3(1.04,1.135,1.04):vec3(1.,1.04,.99);
    #endif
  #elif defined(MAP_monument)
    // Amber light at the foot of the column gives way to blue-hour bronze.
    float bronze=smoothstep(17.9,21.5,world.y+1.54);
    rgb=mix(rgb*vec3(1.15,1.01,.94),rgb*vec3(1.02,1.06,1.14),bronze);
  #elif defined(MAP_steps)
    // The stair lamp is freestanding. Continue the neighbouring plaster
    // behind it instead of projecting a second lamp against the wall.
    vec2 local=t*vec2(2048.,-1366.)+vec2(-1300.,1366.);
    if(local.y>648.&&local.x>327.&&local.x<374.){
      float offset=local.x-322.-.107*(local.y-590.);
      float mask=smoothstep(.0,5.,offset)*(1.-smoothstep(25.,34.,offset));
      vec2 adjacent=t+vec2(112./2048.,33./1366.);
      rgb=mix(rgb,texture2D(base,adjacent).rgb,mask);
    }
    rgb=warm(rgb)*vec3(1.075,.902,.818);
    // Restore the pool of lamplight on the stair wall of the daytime view.
    vec2 lamp=(world.yz-vec2(4.8,-26.2))*vec2(.52,.43);
    rgb+=rgb*vec3(.62,.86,.45)*exp(-dot(lamp,lamp));
  #elif defined(MAP_condotti)
    rgb=rgb*vec3(.78,.707,.723)+vec3(.005,.003,.048);
    rgb+=smoothstep(.56,.99,rgb.r)*vec3(.3,.22,.15);
  #elif defined(MAP_stone)
    vec2 s=abs(fract(t*.5)*2.-1.);
    vec3 m=texture2D(base,.013+.472*s).rgb;
    vec3 dirt=texture2D(base,vec2(.51,.012)+.476*abs(fract(t*.23)*2.-1.)).rgb;
    rgb=mix(m,dirt,.37)*vec3(.986,.904,1.005);
    // Light flanking the square falls most strongly on exposed edges.
    float h=world.y+1.54;
    float light=.055*sin(world.x*1.7+world.z*.27)+.052*cos(8.6*world.z+world.x*4.);
    rgb=rgb*vec3(1.08+light,.97+light,.975+light)+vec3(.022,.012,.021);
    vec3 N=normalize(cross(dFdx(world),dFdy(world)));
    vec3 V=normalize(cameraPosition-world);
    vec3 L=normalize(vec3(-9.,5.,-20.)-world);
    float hot=smoothstep(-.12,.62,dot(N,L));
    float gleam=pow(max(0.,dot(normalize(V+L),N)),13.);
    rgb*=(.9+.3*hot)*(.6+.42*smoothstep(0.,.36,h));
    rgb+=vec3(.175,.113,.092)*gleam+vec3(.05,.054,.086)*max(0.,N.y);
  #elif defined(MAP_motif)
    rgb=rgb*vec3(.9,.91,1.04);
  #elif defined(MAP_iron)
    rgb=vec3(.096,.075,.084);
  #elif defined(MAP_light)
    rgb=vec3(1.);
  #endif
  gl_FragColor=vec4(rgb*l,1.);
 }`})
 return mat
}
function wall(k,x1,d1,x2,d2,a,b,top,bottom,h,shade=1,base=0){
 quad(k,v(x1,base,d1,a,bottom,shade),v(x2,base,d2,b,bottom,shade),v(x2,h,d2,b,top,shade),v(x1,h,d1,a,top,shade))
}
function silhouette(k,rows,z0,v0,l=1){
 grid(k,rows.length-1,1,(t,r,i)=>{
  let [x,y,d=z0,tu=x,ty=y]=rows[i]
  return p(x,mix(y,v0,r),d,tu,mix(ty,v0,r),l)
 })
}
function pillar(x,d,profile,k='stone',n=28,scale=1,light=1){
 grid(k,n,profile.length-1,(s,t,i,j)=>{
  let [h,r,m=1]=profile[j],a=s*TAU
  return v(x+r*sin(a),h,d+r*cos(a),a*scale,h*1.4,light*m*(.79+.16*sin(a+.9)))
 })
}
const lamps=window.piazzaLights(scene,`
 float star=.08*exp(-min(abs(st.x),abs(st.y))*93.);
 float falloff=(exp(-5.2*r)+star+.25*exp(-18.*r))*(1.-smoothstep(.52,1.,r));
`)
function glow(x,h,d,size,tint=[1,.53,.16],strength=.6){
 lamps.add(x,h-eye,d,size*.5,tint,strength)
}
// Trinità dei Monti. A single oblique plane defines the three bays. All
// architectural levels are horizontal, even where they slope in the print.
// u and h are measured from the left bell tower's sill. r goes into the wall.
function trinita(){
 const at=(u,h,r=0)=>[15.07+.042*u+.020*r,24.47+.047*h,69.55-.020*u+.042*r]
 const marble=(u,h,r,a,b,l=1)=>v(...at(u,h,r),1220+a,80+b,l)
 // A closed stone course, including the top, soffit and both end faces.
 function ledge(a,b,h,r,deep,thick,light){
  const point=(s,t,y)=>marble(mix(a,b,s),h+y*thick,mix(r,deep,t),295+18*s,
     284+8*(1-y),light*(.67+.33*y))
  for(let i of [0,1]){
   quad('church',point(i,0,0),point(i,1,0),point(i,1,1),point(i,0,1))
   quad('church',point(0,i,0),point(1,i,0),point(1,i,1),point(0,i,1))
   quad('church',point(0,0,i),point(0,1,i),point(1,1,i),point(1,0,i))
  }
 }
 const bays=[[-49,95,321,379],[40,165,306,364],[137,280,283,345],[231,363,267,328]]
 const levels=[0,-63,-86,-206,-303]
 grid('church',bays.length-1,levels.length-1,(s,t,i,j)=>{
  const [u,a,top,band]=bays[i]
  return marble(u,levels[j],0,a,[top,band,band+22,band+132,band+205][j])
 })
 for(const [u,a] of [[-49,98],[231,357]]){
  grid('church',1,3,(s,t)=>marble(u,-303*t,96*s,a+6*s,317+137*t,.72))
 }
 ledge(-51,233,-74,-7,6,6,1.04)
 ledge(-50,232,-67,-3,4,2,.95)
 ledge(-49,231,-4,-4,96,5,.97)
 // The low convent roof continues behind the cypress. The left flight
 // reveals this stretch of wall as the tree moves clear of the church.
 grid('print',1,1,(s,t)=>v(...at(mix(228,489,s),mix(-109,-312,t),35),
   970+240*s,535-37*s+156*t,1.06))
 ledge(230,489,-110,31,61,5,.45)
 // The centre parapet sits below the arched openings.
 for(let n=0;n<=19;n++){
  const x=45+4.8*n
  ledge(x-.55,x+.55,1,1,4,6,.94)
 }
 ledge(39,144,7,-1,6,1.3,1.06)
 function belfry(center,right){
  // The photographed opening reaches below the balustrade on the right.
  // Sample the uninterrupted marble separately for the solid sill.
  const source=right?320:128
  function face(x,h,r=0,l=1){
   const a=source+x*(right?.88:.79)
   const y=(right?252:302)-h*(right?.788:.87)-.19*(a-source)
   return marble(center+x,h,r,a,y,l)
  }
  const span=20,low=15,top=90,spring=52,depth=26
  grid('church',1,1,(s,t)=>marble(center+mix(-42,42,s),t*low,0,291+58*s,289-11*s-8*t,.94+.06*t))
  for(const side of [-1,1]){
   grid('church',1,1,(s,t)=>face(side*mix(span,42,s),mix(low,top,t)))
   grid('church',1,1,(s,t)=>marble(center+42*side,top*t,76*s,
     source+(25+7*s)*side,(right?236:287)-t*63,.74-.18*s))
   // Jambs turn into the recess. Use plain plaster from the pier.
   grid('church',1,1,(s,t)=>marble(center+span*side,mix(low,spring,t),s*depth,
     source+(24+7*s)*side,(right?231:280)-t*28,s?.36:.71))
  }
  const arch=s=>[-span*cos(s*PI),spring+span*sin(s*PI)]
  grid('church',20,1,(s,t)=>{
   const [x,h]=arch(s)
   return face(x,mix(h,top,t))
  })
  grid('church',20,1,(s,t)=>{
   const [x,h]=arch(s)
   return marble(center+x,h,depth*t,295+25*s,285+t*7,.64-.34*t)
  })
  // Close the recess with stone and put the bell in front of it. In the
  // photograph the right opening includes a slice of sky.
  grid('church',1,1,(s,t)=>marble(center+mix(-39,39,s),top*t,depth,
   291+46*s,292-11*t-9*s,(right?.35:.49)*(.67+.33*t)))
  const bell=[[25,0,.06],[25,11,.16],[27,11,.25],[29,9,.15],
   [38,7,.18],[42,4,.27],[43,2,.13],[54,2,.12]]
  grid('church',16,bell.length-1,(s,t,i,j)=>{
   const [h,r,l]=bell[j],angle=TAU*s
   return marble(center+r*sin(angle),h,13-r*cos(angle),295+12*t,287,
    l*(.7+.42*cos(angle+.92)))
  })
  ledge(center-20,center+20,51,11,15,3,.15)
  ledge(center-22,center+22,low-1,-1,depth,1.4,.7)
  for(let i=-4;i<=4;i++)ledge(center+i*4,center+i*4+1.25,low,-1,2,6,.92)
  ledge(center-span,center+span,low+6,-1,2,1.5,.98)
  ledge(center-46,center+46,top-4,-5,80,5,1.04)
  // Pediment, octagonal drum and domed roof. The projected width of the
  // stone changes with depth. Its texture follows the dome's own contour.
  const y=right?166:209
  for(const side of [-1,1]){
   const a=marble(center+48*side,top+1,-5,source+39*side,y-7*side)
   const b=marble(center,top+24,-5,source,y-20)
   const c=marble(center,top+1,-5,source,y)
   tri('church',a,b,c)
   grid('church',1,1,(s,t)=>marble(center+48*side*s,top+24-23*s,mix(-5,34,t),
    source+30*side*s,y-16+12*s,.85))
  }
  const roof=right?
   [[89,37,322,153,29],[114,37,321,131,33],[118,39,320,124,26],[122,35,319,117,20],
    [136,25,319,102,14],[145,10,319,95,7],[148,11,321,89,6],[155,4,321,82,3],[157,0,320,81,0]]:
   [[89,37,134,200,29],[114,37,134,176,32],[118,39,134,168,23],[122,35,134,161,19],
    [136,25,134,146,13],[145,10,134,138,6],[148,11,135,133,6],[155,4,135,126,2],[157,0,135,125,0]]
  grid('church',16,roof.length-1,(s,t,i,j)=>{
   const [h,r,a,b,w]=roof[j],theta=TAU*s
   return marble(center+r*sin(theta),h+.52*max(0,h-100),36-r*cos(theta),a+w*sin(theta),b,
    .91+.09*cos(theta))
  })
  const [cx,base,cz]=at(center,182,36)
  pillar(cx,cz,[[base,.076],[base+.29,.09],[base+.37,.043],[base+1.45,.043]],'iron',10)
  wall('iron',cx-.37,cz,cx+.37,cz,0,1,0,1,base+1.07,1,base+.99)
 }
 belfry(0,false)
 belfry(184,true)
}

function obelisk(){
 const x=X(1430,59)
 // Four stone faces meeting at the same arrises. The shaft's photograph
 // narrows to just a few pixels at the top, so give each tier its own UVs.
 const tiers=[[575,39,209,32],[502,39,209,32],[490,30,210,22],[479,18,212,11],
  [451,18,211,13],[440,12,212,8],[428,10,212,6],[257,8,208,4],[243,4,208,1],[237,0,208,0]]
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
 for(let i=0;i<4;i++){
  grid('print',1,tiers.length-1,(s,t,k,j)=>{
   const [y,r,a,w]=tiers[j],[u,d]=corners[(i+k)%4],radius=r*59/F
   return v(x+u*radius,H(y,59),59+d*radius,1220+a+(2*s-1)*w,y,[1,.73,.7,.88][i])
  })
 }
 pillar(x,59,[[H(243,59),.15],[H(231,59),.104],[H(226,59),.17],[H(221,59),.055],[H(188,59),.055]],'iron')
 wall('iron',x-.44,59,x+.44,59,0,1,0,1,H(196,59),1,H(199,59))
}

function scalinata(){
 // Recessed convent, the two belfries and the central bay of Trinità dei Monti.
 silhouette('print',[[848,550,62,961,533],[980,531,63],[1160,503,66],[1163,482,66],[1169,480,66],[1172,501,66],[1240,489,67],[1240,478,67],[1256,475,67],[1257,485,67],[1305,475,68],[1332,476,68,1297,479]],67,720)
 trinita()
 obelisk()
 // Cypress silhouette and houses beyond the Keats-Shelley house.
 silhouette('cypress',[[1558,520],[1577,454],[1602,435],[1625,406],[1653,436],[1687,458],[1698,510],[1747,501],[1775,491]],53,656)
 // The upper parapet, iron lamps and retreats to the side flights.
 grid('print',48,6,(s,t)=>{
   let u=906+s*977
   let top=curve([[906,615],[1046,638],[1174,614],[1264,595],[1450,565],[1630,555],[1810,560],[1883,601]],u)
   return p(u,mix(top,723,t),mix(48,36,t)+2*cos(5*s))
 })
 for(let [u,w,z] of [[1044,637,39],[1081,596,43],[1097,589,43],[1111,608,43],[1188,592,42],[1248,629,39],[1351,526,49],[1502,563,40],[1528,508,50],[1602,592,43],[1645,553,43],[1734,524,46]]){
   let low=w+105,r=12

   grid('print',4,6,(s,t,i,j)=>{
    let wid=[.12,.86,1,.65,.19,.16,.43][j]*r
    return p(u+wid*(s*2-1),mix(w-r*1.2,low,[0,.1,.21,.31,.36,.91,1][j]),z)
   })
   glow(X(u,z),H(w,z),z-.26,z*.101,[1,.49,.11],.35)
 }
 // Each flight has its own rise and run. Lower nosings bow into the plaza.
 const first=22.55,landing=24.95,rows=34
 const height=i=>i<4?i*.151:.604+(i-4)*.167
 const depth=i=>i<4?first+i*.38:landing+(i-4)*.379
 const leftEdge=i=>-7.43+5.25*clamp((i-3)/31)
 const rightEdge=i=>18.9-.65*i/rows
 const shadow=(x,i)=>{
  let w=clamp(i/rows)
  let left=leftEdge(i),right=rightEdge(i)
  let q=min(abs(x-mix(-3.72,1.54,w)),abs(x-mix(1.9,5.2,w)),abs(x-mix(11.2,9.3,w)),abs(x-left),abs(right-x),abs(x-mix(16.7,12.8,w)))
  return (.59+.41*smooth(.38,1.53,q)*smooth(1,5,i)+.36*(1.-smooth(3,5,i)))*(.96+.1*cos(.27*x-i*.16))
 }
 function apron(x,j){
  if(j>3)return 0
  const arc=(x,c,r)=>sqrt(max(0,1-((x-c)/r)**2))
  return .75-.59*max(arc(x,4,10.61),.84*arc(x,15.94,3.24),.78*arc(x,-7,1.1))
 }
 for(let j=0;j<rows;j++){
  const h=height(j),up=height(j+1),d=depth(j),end=depth(j+1)
  const levels=[[h,d,.31],[up-.054,d,.51],[up-.036,d-.016,.44],[up-.026,d-.023,.65],[up-.006,d-.021,.81],[up,d,.724],[up,end,.457]]
  grid('treads',63,levels.length-1,(s,r,i,k)=>{
   const [y,z,m]=levels[k]
   let j2=k===levels.length-1?j+1:j
   let x=mix(leftEdge(j2)-.25,rightEdge(j2)+.24,s)
   let warm=(.6+.21*smooth(9,34,j)+.301*(1-smooth(2,5,j)))*(.93+.11*sin(x*.5+.4)+.073*cos(j*.46)+.052*sin(x*1.32))
   return v(x,y,z+apron(x,j2),x/(j<4?1.68:1.38)+.357*j,r,m*warm*shadow(x,j))
  })
 }
 // Top landing, masonry under the terrace, and a short apron to the left.
 const top=height(rows),end=depth(rows)
 grid('treads',20,1,(s,r)=>v(mix(-4.8,20,s),top,mix(end,43,r),s*16,r,.39))
 wall('treads',-6,41,20,41,0,17,1,0,top+.8,.32)
 wall('treads',-6,35,20,35,0,18,1,0,top-.79,.27)
 for(let side of [-1,1]){
  grid('treads',rows+1,1,(s,r,i)=>{
   const j=min(i,rows)
   let x=side<0?leftEdge(j)-.09:rightEdge(j)+.09
   return v(x,mix(-.12,height(min(rows,j+1)),r),i>rows?41:depth(j)+apron(x,j),s*18,r,.27)
  })
 }
 for(let i=0;i<3;i++){
  let z=21.48+i*.28,h=.112*(i+1)
  wall('treads',-11.95,z,-7.1,z,0,4,0,.1,h,.45)
  grid('treads',6,1,(s,r)=>v(mix(-11.95,-7.1,s),h,z+r*(i===2?2:.28),s*4,r,.6))
 }
 // Ramped stone parapets and carved piers.
 function rail(points){
  const profile=[[-.25,-2.32,.31],[-.25,-.18,.72],[-.29,-.16,.51],[-.31,-.07,.99],[-.3,0,1.12],[.3,0,1.1],[.31,-.07,.94],[.28,-.16,.61],[.25,-.17,.79],[.25,-2.32,.39]]
  grid('treads',points.length-1,profile.length-1,(s,t,i,j)=>{
   const [x,y,d]=points[i],[w,h,l]=profile[j]
   return v(x+w,y+h,d,d*.63,t,l*.68)
  })
 }
 rail([[-7.28,1.65,22.3],[-4.68,2.68,26.2],[-3.92,3.21,27.9],[-2.62,4.47,31.6],[-1.67,5.53,34.9],[-1.51,5.55,35.6]])
 rail([[18.54,1.61,22.5],[16.72,2.56,25.2],[15.84,3.44,27.7],[15.12,4.45,30.45],[14.65,5.57,33.1],[14.06,6.32,36.6]])
 function pier(x,d,b,h,scale=1){
  const profile=[[b,.45,.54],[b+.11,.45,.68],[b+.2,.391,.76],[h-.27,.38,.91],[h-.24,.46,1],[h-.15,.48,1.13],[h-.09,.35,.9],[h,.194,.86],[h+.061,.146,.67]]
  for(let i=0;i<=10;i++){
   const a=i*PI/10
   profile.push([h+.061+.26*scale*(1-cos(a)),.26*sin(a),.95-.16*cos(a)])
  }
  pillar(x,d,profile.map(([y,r,l])=>[y,r*scale,l]),'stone',24,.3,.83)
 }
 pier(-7.32,22.14,0,2.04)
 pier(-3.81,24.92,.604,2.36,1.22)
 pier(11.77,24.94,.604,3.18,1.32)
 pier(18.3,22.29,0,1.97)
 for(let [u,w,z,base] of [[797,686,26.38,2.87],[1935,589,26.17,2.95]]){
  let x=X(u,z),y=H(w,z)
  pillar(x,z,[[base-.3,.175],[base,.21],[base+.12,.13],[base+.23,.115],[base+.29,.064],[y-.43,.052],[y-.33,.13],[y-.17,.071]],'iron',18,.26,1.11)
  grid('print',20,5,(s,t,i,j)=>{
   const a=TAU*s,r=[3,15,18,16,11,4][j]
   return p(u+r*sin(a),w-23+47*t,z-r*z/F*cos(a))
  })
  glow(x,y,z-.32,3.4,[1,.54,.19],.57)
 }

 // Separate pots and azaleas rising along the side flights and the three
 // central banks. Sample different parts of the original flowers for each.
 const flowers=[[155,88,22,14],[205,220,29,23],[177,157,29,17],[256,66,33,16],[198,46,23,12],[376,112,32,18],[433,53,45,12],[547,189,22,22],[469,135,35,12],[510,157,29,8],[563,111,36,15],[599,168,28,12],[688,120,27,12],[703,145,24,17],[665,209,41,18],[748,149,25,15],[985,173,24,15],[664,241,19,17],[942,192,24,24],[870,174,29,14],[397,72,32,14],[444,61,40,10],[216,228,28,17]]
 let seed=576
 function rand(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 function azalea(x,d,b,k,r=.55,h=.54){
  const pot=[[b,.199,.48],[b+.032,.206,.65],[b+h*.79,.278,.81],[b+h*.8,.30,.69],[b+h*.86,.316,.99],[b+h,.306,.89],[b+h,.016,.27]]
  grid('stone',12,pot.length-1,(s,t,i,j)=>{
   const a=TAU*s,[y,rad,m]=pot[j],l=(.69+.16*cos(a-.31))*m
   return v(x+rad*sin(a),y,d+rad*cos(a),s,t,[.79*l,.395*l,.285*l])
  })
  const [u,cy,rx,ry]=flowers[k],w=cy+239,tilt=rand()*.58-.29,phase=rand()*6.28,tint=rand()*.24,fall=rand()*.18
  grid('leaf',16,8,(s,t)=>{
   let a=s*TAU+tilt,e=t*PI
   let m=.958+.046*sin(5*a+phase+2*e)+.045*cos(9*a+5*e+phase)+.041*sin(e*11+3*a)
   const sx=sin(e)*sin(a),y=cos(e),z=-cos(a)*sin(e)
   const l=.88+.39*y-.02*z+.061*sin(a*6+e*3)
   return v(x+sx*r*m,b+h+r*(.23+.69*y*m),d+z*r*.91*m,u+rx*(sx+.3*z),w-ry*(y+.14*z),[l,l*(.83+tint),l*(.87+fall)])
  })
  // Irregular protruding flower trusses, shaded underneath the leaves.
  for(let i=0;i<32;i++){
    let a=i*2.39996+phase,e=.27+1.72*rand(),r1=r*(.112+.19*rand())
    const sx=cos(a)*sin(e),sy=cos(e),sz=sin(a)*sin(e)
    const px=x+r*sx*.9,py=b+h+r*(.23+sy*.669),pd=d+r*sz*.839
    let l=.97+sy*.32-rand()*.14,ax=u+(rand()-.5)*rx*.51,ay=w+(rand()-.5)*ry*.51
    let point=(c,y,z)=>v(px+c*r1,py+y*r1*.79,pd+z*r1,ax+rx*.58*(c+.24*z),ay-ry*.62*(y+.31*z),[l*(1+.24*y),l*(.87+tint+.2*y),l*(.93+.2*y)])
    const face=point(0,.21,-.82),back=point(0,-.13,.85)
    for(let j=0;j<5;j++){
     let f=j*TAU/5+a,g=f+TAU/5
     const q=point(sin(f),cos(f),0),w=point(sin(g),cos(g),0)
     tri('leaf',face,q,w);tri('leaf',back,w,q)
    }
  }
 }
 for(let [start,finish,lo,count,offset] of [[-5.94,-.39,4,12,0],[-2.7,1.95,5,12,3],[2.23,5.21,4,12,6],[10.14,9.5,6,11,12],[16.23,12.8,9,10,15]]){
  for(let i=0;i<count;i++){
   let f=i/(count-1),j=lo+Math.round((32-lo)*f),x=mix(start,finish,f)+.29*(rand()-.5)
   if(offset===15)x-=1.43-1.51*f
   if(offset===0)x=mix(-4.84,-.95,f)+.14*sin(i)
   let k=(i*7+offset+1)%flowers.length
   if((i+offset)%4===0&&j<22)k=[0,14,18,12][(i+offset)%3]
   azalea(x,depth(j)+.16,height(j),k,.51+rand()*.16,.58+.19*rand())
   if(offset===6||offset===12||offset===3&&i>=6){
    azalea(x+(offset===12?-.95:1.02),depth(j+1)+.11,height(j+1),(k+3)%flowers.length,.45+.16*rand(),.55+.21*rand())
   }
  }
 }
 for(const [x,d,y,k,r] of [[-7.84,21.5,.336,20,.51],[-4.45,24,.604,2,.46],[12.52,24.08,.604,17,.68],[16.38,24.12,.604,16,.55],[8.1,36.28,top,10,.84],[7,36.31,top,0,.87],[2.54,36,top,5,.87]]){
  azalea(x,d,y,k,r)
 }
 for(let [x,d] of [[-6.52,21.66],[14.7,21.67],[-11.85,21.32]]){
  pillar(x,d,[[0,.349,.56],[.06,.358,.72],[1.1,.324,.87],[1.19,.32,.91],[1.29,.26,.99],[1.36,.24,1],[1.45,.211,1.04],[1.48,.01,1.07]],'stone',28,.35,.85)
 }
}

function mignanelli(facade){
 // Frame 0572. Separate the shop corner, the lane behind it and the
 // palazzo. Each roof and cornice now has its own depth and perspective.
 facade('column',[
  [58.2,22.1,181,79,471,17.5,1.15],[63.2,20.2,228,121,469,17.3,1.21],
  [67.5,19.8,246,143,459,17.1,1.26],[75,19.7,286,219,443,16.5,1.17]
 ])
 wall('column',75,19.7,86,19.6,268,294,239,437,15.8,1.02)
 wall('north',87,26,87,-19,679,1478,207,764,15.6,.83)
 const front=[[435,207,448,16.7],[510,200,453,10.43],[600,192,446,2.92],[672,184,444,-3.1]]
 facade('column',front.map(([u,y,b,d])=>[75.6,d,u,y,b,17.25,1.05]))
 facade('column',[[75.6,-3.08,673,186,444,17.25,.94],[80,-9.4,731,231,430,16.77,1.05],[84,-15,783,268,420,16.47,1.07]])
 wall('column',75.6,16.7,81.5,17,397,430,221,267,16.92,.88)
 wall('column',76.35,14,76.35,2.45,464,607,171,211,19.58,1.08,16.9)
 wall('column',76.35,2.46,78.9,1.18,606,622,180,193,19.58,.66,16.89)
 wall('column',76.6,8.5,76.6,7.85,534,539,154,188,20.06,.9,19.15)
 for(const [y,height,depth] of [[.04,17.25,.42],[.29,12.96,.12],[.65,5.89,.2]]){
  grid('column',front.length-1,3,(s,t,i,j)=>{
   const [u,a,b,d]=front[i]
   const x=75.6-(j===1||j===2?depth:0)
   return v(x,height-[0,0,.18,.24][j],d,u,mix(a,b,y)+j*1.2,[1,1.1,.88,.53][j])
  })
 }
 // Turn the shopfront around the corner where a banner hides the facade.
 wall('condotti',61,-4.85,52.85,-14.12,648,979,99,707,18.17,.8,-.08)
 wall('condotti',78,-5.01,61,-4.85,1118,1596,35,710,18.17,.71,-.08)
 for(const [h,u,a] of [[18.12,99,.4],[13.68,251,.1],[5.13,535,.21],[.39,694,.12]]){
  grid('condotti',1,3,(s,t,i,j)=>{
   const e=j===1||j===2?a:0
   return v(mix(61,52.85,s)-e,h-.23*t,mix(-4.85,-14.12,s)+e,mix(648,979,s),u+t*8,[.84,.98,.72,.43][j])
  })
 }
 glow(75.1,6.33,2.6,4.8,[1,.63,.29],.57)
 glow(61,8.4,19.8,3.3,[1,.64,.31],.38)
 glow(59.4,4.45,-5.63,3.4,[1,.57,.17],.33)
 immacolata()
}

function immacolata(){
 // Frame 0566. The centre of the shaft drifts across this upward-looking
 // photograph. Use the measured edges at each height, inset from the sky.
 const x=55.4,d=6.5,unit=.0173,Y=y=>(1252-y)*.0199
 function turn(rows,segments=32){
  grid('monument',segments,rows.length-1,(s,t,i,j)=>{
   const [y,left,right,offset=0,depth=1]=rows[j],r=(right-left)*.5
   const a=TAU*s,u=(left+right)*.5+max(0,r-2)*sin(a)
   return v(x-unit*r*depth*cos(a),Y(y),d-unit*(offset+r*sin(a)),u,y,
            1.01+.073*cos(a)-.048*sin(a))
  })
 }
 // Robes, wreath, globe and Corinthian capital.
 turn([[40,300,304,5],[43,295,308,4],[53,298,312,5],[60,301,313,5],
  [65,290,319,4],[80,284,326,3],[95,280,324,0],[122,278,319,0],
  [138,282,319,1],[144,279,320,0],[153,272,314,-2],[174,271,321,0],
  [190,273,319,0],[197,277,316],[205,273,320],[215,274,318],[227,280,314],
  [237,258,319],[242,235,326,-4],[250,237,332,-4],[266,247,350,0],
  [282,264,338],[300,269,321],[305,266,318],[311,265,320],[318,268,317]])
 turn([[64,277,284,-18],[74,267,289,-24],[84,263,283,-27],[96,263,278,-27],[100,271,274,-26]],14)
 // Marble and gilt lattice. Ring pairs preserve the ridges at the collars.
 turn([[316,268,317],[357,267,316],[578,256,314],[586,257,315],
  [593,252,318],[601,253,317],[608,256,314],[616,251,318],[623,252,316],
  [631,254,314],[751,249,312],[759,247,313],[773,243,316],[788,239,319],
  [800,232,323],[807,217,328],[815,212,342],[829,206,348],[840,197,355],[850,204,349],[855,206,348]])
 // The stone pedestal has broad flat faces and chamfers. Each row follows
 // a different moulding. The sculpted figures stand proud of its sides.
 const base=[[847,205,350],[857,204,349],[960,202,346],[973,197,349],
  [982,195,352],[1022,195,355],[1029,184,361],[1036,104,397],[1045,98,436],
  [1058,106,425],[1109,102,432],[1116,96,439],[1125,86,445],[1135,82,448],
  [1171,81,450]]
 const ring=[[-1,.52],[-.83,.9],[-.53,1],[.53,1],[.83,.9],[1,.52],[1,-.5],[.78,-.9],[-.78,-.9],[-1,-.5],[-1,.52]]
 grid('monument',ring.length-1,base.length-1,(s,t,i,j)=>{
  const [y,a,b]=base[j],r=(b-a)*.5,[u,f]=ring[i]
  return v(x-unit*r*f,Y(y),d-unit*r*u,(a+b)*.5+(r-3)*u,y,.86+.18*f)
 })
 // Recess the steps between the corner stones. Sample their clean faces
 // separately so the street furniture in front stays off the marble.
 const tiers=[[1168,188],[1173,202],[1219,202],[1226,225],[1255,225]]
 grid('monument',ring.length-1,tiers.length-1,(s,t,i,j)=>{
  const [y,r]=tiers[j],[u,f]=ring[i]
  const face=[72,119,162,208,217,259,265,279,230,118,72]
  const a=y>=1226?172+110*s:face[i]
  return v(x-unit*r*f,Y(y),d-unit*r*u,a,y,.83+.16*f)
 })
 turn([[899,149,155,-121],[920,144,162,-123],[944,125,176,-125],[968,123,186,-124],
  [985,114,190,-126],[1005,111,190,-126],[1026,110,194,-124],[1043,111,193,-120]],16)
 turn([[912,391,399,121],[924,378,404,117],[952,363,398,114],[970,358,408,116],
  [996,356,415,120],[1028,354,421,122],[1046,356,421,122]],16)
 // Low stone posts set the scale and anchor the foot to the wet paving.
 for(const [dx,dz] of [[-4.55,-3.8],[-4.55,-1.45],[-4.55,1.45],[-4.55,3.8],[-2,-4.52],[-2,4.52],[.7,-4.52],[.7,4.52]]){
  pillar(x+dx,d+dz,[[0,.135],[.07,.15],[.68,.115],[.76,.11],[.818,.065],[.83,0]],'stone',12,1,.7)
 }
 glow(51.54,3.31,d,6.5,[1,.66,.34],.26)
}

// These elevations use measured sill and cornice lines, in pairs of image
// points from left to right. Give each floor one real height. Perspective is
// applied to the texture coordinates only, so the walls stay plumb.
function frontage(k,A,B,rows,exposure,belts=[],ends={}){
 const {roof=true,miterStart=false,miterEnd=false,stepStart=false,stepEnd=false}=ends
 const [x,d]=A,dx=B[0]-x,dz=B[1]-d,len=hypot(dx,dz)
 const pos=(s,h,r=0)=>[x+dx*s+dz*r/len,h,d+dz*s-dx*r/len]
 const h=rows[0][0]
 // Intersect the diagonals of each photographed quadrilateral to recover
 // the homogeneous weights. A straight jamb stays straight across both
 // triangles, even in the oblique view down the street.
 for(let i=1;i<rows.length;i++){
  const [yt,x0,y0,x1,y1]=rows[i-1], [yb,x3,y3,x2,y2]=rows[i]
  if(k==='print'){
   // Both wall panels were photographed from the origin. Share the exact
   // camera depths at each floor line to keep the projective UVs continuous.
   quad(k,v(...pos(0,yt),x0,y0,exposure,d),v(...pos(1,yt),x1,y1,exposure,B[1]),
          v(...pos(1,yb),x2,y2,exposure,B[1]),v(...pos(0,yb),x3,y3,exposure,d))
   continue
  }
  const ax=x2-x0,ay=y2-y0,bx=x3-x1,by=y3-y1
  const det=ax*by-bx*ay
  const s=((x1-x0)*by-(y1-y0)*bx)/det,t=((x1-x0)*ay-(y1-y0)*ax)/det
  const l=yb<=0?exposure*.86:exposure
  quad(k,v(...pos(0,yt),x0,y0,exposure,1-s),v(...pos(1,yt),x1,y1,exposure,1-t),
         v(...pos(1,yb),x2,y2,l,s),v(...pos(0,yb),x3,y3,l,t))
 }
 // Continuous ledges with a shaded underside and closed ends.
 function course(profile,color){
  // Extend the moulding to a 45-degree mitre on exposed right angles.
  // Both faces then meet along the same edge, including the underside.
  const vertices=profile.map(([y,r,l])=>[0,1].map(s=>{
   const miter=s?miterEnd:miterStart
   const inset=miter?-max(0,r)/len:r<0?.035/len:0
   return v(...pos(mix(inset,1-inset,s),y,r),s*len,y,color.map(c=>c*l))
  }))
  for(let i=1;i<profile.length;i++){
   const [a,b]=vertices[i-1],[c,d]=vertices[i]
   quad('treads',a,b,d,c)
   if(i>1)for(const side of [0,1]){
    if(side?miterEnd:miterStart)continue
    tri('treads',vertices[0][side],vertices[i-1][side],vertices[i][side])
   }
  }
 }
 const stone=[.76,.67,.65]
 for(const y of belts)course([[y-.069,0,.27],[y-.035,.061,.65],[y,.069,.86],[y+.032,0,.63]],stone)
 if(roof){
  course([[h-.32,0,.43],[h-.24,.15,.72],[h-.19,.145,.54],[h-.14,.36,.44],
   [h-.075,.38,1.12],[h,.38,.76],[h+.035,-.22,.39]],[.91,.74,.68])
  course([[h,.41,.35],[h+.105,.41,.68],[h+.48,-1.18,.7],[h+.48,-2.3,.47],[h,-2.3,.32]],[.57,.34,.31])
  // Only the taller wall needs an exposed return above its neighbour.
  for(const s of [0,1]){
   if(!(s?stepEnd:stepStart))continue
   grid('treads',1,1,(a,b)=>v(...pos(s,mix(h-4.6,h,b),-a*2.32),a,b,[.58,.37,.33]))
  }
 }
}

function keatsHouse(){
 // The daylight frame includes the whole eave and both bays on the stairs.
 // Trace the four outer jambs and the recessed joint at the drainpipe.
 const back=[18.57,36],corner=[18.57,29.45],inset=[19,29.45],face=[19,21.62],door=[23.48,21.62]
 const turns=new Set([corner,face])
 const day=(a,b,rows,light,bands)=>frontage('steps',a,b,rows.map(([h,u,y,U,Y])=>
   [h,(1300+u)/2,y/2,(1300+U)/2,Y/2]),light,bands,{miterStart:turns.has(a),miterEnd:turns.has(b)})
 day(back,corner,[
  [17.65,48,416,242,292],[14.01,54,504,253,411],[8.36,60,649,273,583],
  [7.22,61,678,277,619],[4.0,69,746,286,748],[-.14,75,756,295,763]
 ],1.01,[8.36,7.22])
 day(corner,inset,[[17.65,242,292,278,292],[14.01,253,411,285,407],[8.36,273,583,302,578],
  [7.22,277,619,304,612],[-.14,295,763,317,787]],.79,[8.36,7.22])
 day(inset,face,[
  [17.65,281,288,576,136],[14.01,294,406,594,277],[8.36,308,578,624,490],
  [7.22,313,613,632,529],[3.96,321,739,653,683],[2.75,326,773,665,744],[-.14,327,782,668,768]
 ],1.06,[8.36,7.22])
 // Keep the illuminated entrance from 0561. Its crop ends mid-window.
 // Complete the upper storey with the return from 1528 at the same height.
 day(face,door,[[17.65,576,134,707,157],[14.01,597,271,721,291]],1.05,[14.01])
 frontage('night',face,door,[
  [14.01,932,56,1023,49],[9.38,934,160,1023,151],[8.36,935,181,1023,172],
  [5.03,938,259,1023,254],[-.12,940,359,1023,359]
 ],.83,[9.38,8.36],{roof:false,miterStart:true})
 // The cap meets the side wall instead of ending in the middle of a shutter.
 pillar(18.91,29.26,[[0,.056],[17.3,.056]],'iron',10)
 pillar(23.48,21.52,[[0,.053],[17.35,.053]],'iron',10)
 glow(23.4,11.7,21.1,6.1,[1,.59,.27],.34)
}

function piazzaFronts(){
 // Frame 0576. The two streets occupy separate regions of one texture.
 // Split each long wall at its real change of plane. All neighbours share
 // the same corner from the paving up to the lower of the two eaves.
 const along=(a,b,rows,light,bands,ends)=>frontage('frontage',a,b,
  rows.map(([h,u,y,U,Y])=>[h,618+u,y,618+U,Y]),light,bands,ends)
 const a=[23.48,21.62],b=[28.72,21.62],c=[35.91,21.71],d=[43.3,21.8],e=[50.62,21.93],f=[58.25,22]
 along(a,b,[[17.65,51,227,146,246],[14,50,322,146,351],[9.38,48,461,146,477],
  [8.36,48,493,146,504],[5.03,46,581,146,590],[-.12,45,724,146,722]],1.12,[9.38,8.36])
 along(b,c,[[19.94,146,159,244,198],[16.16,146,264,244,292],[12.79,146,354,244,385],
  [8.35,146,494,243,501],[5.03,146,590,243,600],[-.12,146,725,242,717]],1.16,[16.16,5.03],{stepStart:true})
 along(c,d,[[19.94,245,205,336,236],[16.16,245,301,336,319],[12.79,245,388,336,400],
  [8.35,244,510,336,520],[5.03,244,595,336,601],[-.12,243,709,335,717]],1.12,[16.16,8.35,5.03],{stepEnd:true})
 along(d,e,[[18.99,337,249,408,284],[15.62,337,330,407,350],[12.45,337,404,407,417],
  [8.35,337,518,407,534],[5.03,337,608,407,615],[-.12,336,720,409,728]],1.13,[15.62,8.35,5.03],{stepEnd:true})
 along(e,f,[[16.72,410,313,462,335],[12.45,410,432,463,445],[8.35,410,529,463,542],
  [5.03,410,605,464,617],[-.12,410,729,464,730]],1.1,[12.45,8.35,5.03])
 // Facing the shops, the shutter jambs lean substantially in the wide lens.
 // Control both ends of each course, including the shop thresholds.
 const far=[53,-14],join=[39.6,-13.11],near=[19,-12.12]
 frontage('frontage',far,join,[[18.11,32,572,119,462],[-.12,67,1021,170,1043]],1.14,[5.07])
 frontage('frontage',join,near,[[18.45,118,461,414,119],[-.12,171,1044,533,1094]],1.23,[7.92],{stepStart:true})
}

// Whole bays cut from the existing evening elevations. Keep the cornice
// inside the photographed masonry so no patch of night sky moves with a wall.
function house(k,a,b,h,left,right,top,bottom,light,bands=[],ends={}){
 frontage(k,a,b,[[h,left,top,right,top],[-.12,left,bottom,right,bottom]],light,
  bands.map(y=>mix(h,-.12,(y-top)/(bottom-top))),ends)
}

// The terrace parapets have open ironwork. Posts and finials interrupt the
// skyline, with the same silhouette in the reflection on the paving.
function balustrade(a,b,h,count){
 const span=hypot(a[0]-b[0],a[1]-b[1])
 for(const y of [.14,.87,.96])wall('iron',...a,...b,0,1,0,1,h+y,1.25,h+y-.042)
 const n=count*Math.ceil(span/count/.175)
 for(let i=0;i<=n;i++){
  const t=i/n,x=mix(a[0],b[0],t),d=mix(a[1],b[1],t)
  if(i%(n/count)===0){
   pillar(x,d,[[h-.04,.19],[h+.98,.18],[h+1.02,.23],[h+1.1,.23],[h+1.12,.07],
    [h+1.27,.18],[h+1.33,.15],[h+1.38,0]],'stone',8,1,.54)
  }else{
   const u=.016/span
   wall('iron',mix(a[0],b[0],t-u),mix(a[1],b[1],t-u),mix(a[0],b[0],t+u),mix(a[1],b[1],t+u),0,1,0,1,h+.93,1.08,h+.13)
  }
 }
}

function northEnd(){
 // Looking north across the square, from Via dei Condotti toward the
 // teahouse. Each pair shares a common edge, including the lane returns.
 const corner=[-39.65,-14.5],rust=[-39.65,-6.83],lamp=[-39.65,1.37],left=[-39.65,9.54]
 house('west',corner,rust,14.64,1794,1507,246,787,1.08,[523],{miterStart:true})
 house('west',rust,lamp,18.87,1500,1208,91,787,1.11,[481],{stepStart:true,stepEnd:true})
 house('west',lamp,left,15.65,1201,891,209,787,1.05,[546],{miterEnd:true})
 balustrade([-39.9,-6.68],[-39.9,1.24],19.03,3)
 glow(-39.15,7.48,-2.77,5.6,[1,.56,.25],.49)

 // Leave a real opening down the side street. The short distant elevation
 // is only visible between its two returns, never through the houses.
 const right=[-37.9,15.35],bend=[-37.9,27.8],end=[-30.84,27.8]
 const farLeft=[-61,10.28],farRight=[-61,15.78]
 house('west',left,farLeft,15.65,1200,533,238,787,.80,[],{miterStart:true})
 house('north',farLeft,farRight,15.3,977,1203,252,761,.83)
 const mid=[-49.45,15.565]
 house('west',farRight,mid,16.37,891,1200,216,787,.75)
 house('west',mid,right,16.37,179,517,173,787,.84,[],{miterEnd:true})
 house('north',right,bend,16.37,629,973,185,755,1.12,[377],{miterStart:true})
 house('north',bend,end,14.83,984,1200,251,759,1.13,[561])
 house('north',end,[-24.6,27.8],17.35,1213,1430,118,761,1.12,[193],{stepStart:true,stepEnd:true})
 balustrade([-30.65,28.08],[-24.8,28.08],17.51,3)
 glow(-29.45,7.98,27.43,5.7,[1,.58,.25],.46)
 for(const [x,d,h] of [[-39.57,-6.77,14.4],[-39.56,1.42,15.43],[-37.81,27.69,14.51],[-30.87,27.68,14.48]]){
  pillar(x,d,[[0,.067],[h,.067]],'iron',8)
 }
}

// The lower bays sit behind the boat and the café furniture in 0573.
// Set the glass and doors behind real jambs. Use the unobstructed light
// boxes and lettering from the two exposures at their own scale.
function shopfront(a,b,height,tint){
 const dx=b[0]-a[0],dz=b[1]-a[1],width=hypot(dx,dz)
 const pos=(x,y,z=0)=>[a[0]+(dx*x+dz*z)/width,y,a[1]+(dz*x-dx*z)/width]
 function panel(k,l,r,lo,hi,z,rect,light=1){
  const [u,w,U,W]=rect
  quad(k,v(...pos(l,lo,z),u,W,light),v(...pos(r,lo,z),U,W,light),
   v(...pos(r,hi,z),U,w,light),v(...pos(l,hi,z),u,w,light))
 }
 function pier(l,r,lo,hi){
  if(r<=l||hi<=lo)return
  const n=Math.ceil((hi-lo)/.35)
  grid('treads',1,n*2,(s,t,i,j)=>{
   const x=mix(l,r,s),y=mix(lo,hi,Math.floor(j/2)/n)
   const shadow=(.71+.29*smooth(0,.48,y))*(1-.27*smooth(height-.24,height,y))
   return v(...pos(x,j%2?y+.011:y),.66*x,y,tint.map(c=>c*shadow*(j%2?.93:1)))
  })
 }
 function lintel(l,r,y,h,overhang){
  const color=tint.map(c=>1.24*c)
  panel('treads',l,r,y,y+h,overhang,[.1,0,r-l,.1],color)
  for(const [a,m] of [[y,.32],[y+h,1.1]]){
   const pt=(x,z)=>v(...pos(x,a,z),x,z,tint.map(c=>c*m))
   quad('treads',pt(l,0),pt(l,overhang),pt(r,overhang),pt(r,0))
  }
  for(const x of [l,r]){
   const pt=(a,z)=>v(...pos(x,a,z),a,z,tint)
   quad('treads',pt(y,0),pt(y,overhang),pt(y+h,overhang),pt(y+h,0))
  }
 }
 function bay(l,r,lo,hi,k,rect,light,depth=.14){
  pier(l,r,0,lo)
  pier(l,r,hi,height)
  panel(k,l,r,lo,hi,-depth,rect,light)
  const frame=(x,y,z,m)=>v(...pos(x,y,z),x,y,tint.map(c=>c*m))
  for(const x of [l,r]){
   const e=x===l?-.083:.083
   quad('treads',frame(x,lo,0,.58),frame(x,hi,0,.76),frame(x,hi,-depth,.31),frame(x,lo,-depth,.37))
   panel('treads',x,x+e,lo,hi,.012,[.4,0,.45,1],tint.map(c=>c*1.26))
  }
  if(lo>0){
   // The transom separates the lit display from the narrow upper pane.
   panel('iron',l,r,hi-.406,hi-.368,-depth+.02,[0,0,1,1],1.62)
   for(const x of [l,r])panel('iron',x-.025,x+.025,lo,hi,-.009,[0,0,1,1],1.63)
   lintel(l-.14,r+.14,hi,.076,.09)
  }
  for(const y of [lo,hi]){
   const m=y===hi?.48:1.36
   quad('treads',frame(l,y,-depth,m*.7),frame(r,y,-depth,m*.7),frame(r,y,.057,m),frame(l,y,.057,m))
   panel('treads',l-.1,r+.1,y-.047,y,.057,[0,0,r-l,.08],tint)
  }
 }
 return {panel,pier,bay,lintel,width,pos}
}

function teaRooms(left,join,corner){
 const pink=shopfront(left,join,2.84,[.68,.502,.53])
 const w=pink.width
 pink.lintel(0,w,2.83,.105,.12)
 pink.pier(0,.6,0,2.84)
 pink.bay(.6,2.21,.31,2.46,'condotti',[145,575,61,700],.93)
 pink.pier(2.21,3.35,0,2.84)
 pink.bay(3.35,5.02,0,2.79,'north',[1291,646,1366,759],.84,.26)
 pink.pier(5.02,w-2.29,0,2.84)
 pink.bay(w-2.29,w-.71,.31,2.46,'condotti',[548,570,604,695],.89)
 pink.pier(w-.71,w,0,2.84)

 // Turn at the tea rooms. Preserve the shop entrance and illuminated sign
 // as a single view above the three stone steps.
 const tea=shopfront(join,corner,2.92,[.69,.443,.342])
 const u=x=>tea.width*(x-59)/(592-59)
 tea.pier(0,u(79),0,2.92)
 tea.bay(u(79),u(117),.6,2.32,'night',[223,307,234,336],.62)
 tea.pier(u(117),u(183),0,2.92)
 tea.bay(u(183),u(223),.6,2.32,'print',[186,816,218,892],.83)
 tea.pier(u(223),u(258),0,2.92)
 tea.bay(u(258),u(321),0,2.71,'west',[1248,681,1303,784],.77,.23)
 tea.pier(u(321),u(339),0,2.92)
 tea.lintel(0,u(341),2.896,.057,.072)
 tea.lintel(u(244),u(334),2.714,.146,.19)
 tea.lintel(u(241),u(337),2.863,.065,.24)
 tea.panel('print',u(339),tea.width,0,2.92,0,[339,775,591,934])
 tea.panel('print',u(430),u(473),1.24,2.69,.075,[430,783,473,865])
 // Little canopy above the entrance.
 const awning=(x,z)=>v(...tea.pos(u(x),2.04-.13*z,z),x,824+11*z,.92)
 quad('print',awning(481,0),awning(549,0),awning(549,.62),awning(481,.62))
 // Brass stanchions and the low sweep of each velvet rope.
 const n=5
 for(let i=0;i<=n;i++){
  const [x,,d]=pink.pos(.31+i*1.93,0,1.26)
  pillar(x,d,[[0,.143],[.035,.143],[.075,.025],[.863,.022],[.889,.06],[.962,.047],[.973,0]],'stone',8,.16,.63)
  if(i===n)break
  grid('iron',10,1,(s,t)=>v(...pink.pos(.31+(i+s)*1.93,.873-.21*sin(PI*s)+.043*t,1.26),s,t,[4.34,1.32,1.6]))
 }
}

function babington(){
 // The pink palazzo is visible in both 0561 and the uncropped 0573.
 // Trace it once, following the balcony ledges all the way to the corner.
 const left=[-24.6,27.8],join=[-16.65,23.95],corner=[X(594,21.35),21.35]
 frontage('print',left,join,[
  [13.24,-178,283,83,199],[10.82,-184,389,73,325],
  [8.74,-192,511,71,454],[6.29,-199,634,65,602],
  [3.26,-203,786,60,766],[2.84,-203,798,60,787]
 ],1,[10.82,6.29],{roof:false})
 balustrade([-24.49,27.82],[-16.7,24.07],13.21,3)
 // The party wall sits behind the lower eaves of the teahouse.
 wall('wide',...join,-16.65,31.7,132,161,94,116,13.25,.87,10.12)
 frontage('print',join,corner,[
  [11.94,78,319,593,177],[8.75,70,444,593,350],
  [6.08,64,613,593,538],[3.24,58,774,592,748],[2.92,58,794,592,774]
 ],1,[6.29],{miterEnd:true})
 teaRooms(left,join,corner)
 glow(X(424,21),H(457,21),20.32,3.6,[1,.53,.19],.44)
}

function streets(){
 northEnd()
 babington()
 // Carry masonry into the foot of the stairs without dragging the flower beds down.
 const flank=[[594,177,21.35,847],[819,308,27.4,764],[847,303,27.84,763],[886,332,29,741],[948,417,32.5,700]]
 grid('flank',flank.length-1,8,(s,t,i)=>{
  const [u,y,d,b]=flank[i],a=mix(y,V(-.2,d),t)
  return p(u,a,d,min(u,944),a>b?b+8*(a-b)/(V(-.2,d)-b):a,a<b?1:.69)
 })
 silhouette('print',[[562,191,22.1],[576,173,22.2],[579,158,22.2],[587,149,22.3],
  [602,170,22.4],[642,142,23],[712,162,24.8],[800,246,27.4],[824,268,28.1]],23.2,420)
 // Turn up the stairs at the last drainpipe. Both shutter heads and sills
 // recede sharply in the exposure, so trace the two ends independently.
 const turn=[-1.88,42]
 frontage('flank',[X(948,32.5),32.5],turn,[
  [11.82,857,316,945,417],[8.6,856,460,945,515],
  [5.21,853,604,945,640],[-.12,852,760,945,703]
 ],.81,[8.6],{stepEnd:true})
 frontage('flank',turn,[2,44],[
  [8.6,945,516,854,461],[5.21,945,640,853,604],[-.12,945,703,852,760]
 ],.67)
 keatsHouse()
 // Far houses on the hill appear through the gap to the right of the church.
 frontage('steps',[21.25,51.5],[18.57,36],[
  [11.5,506,243,581,261],[8.45,506,267,581,277],[-.12,506,313,581,311]
 ],.88,[8.45])
 wall('steps',21.25,51.5,36,51.5,462,565,245,315,13.41,.87)
 frontage('steps',[25.7,54],[37.5,54],[
  [17.1,459,249,499,228],[13.9,459,263,499,244],[-.12,459,304,499,306]
 ],.71,[13.9],{stepStart:true})
 wall('steps',18.57,36,25,36,684,724,203,326,17.65,.68)

 // Stone courses at the feet of the flanking houses. The original views
 // of these lower walls were occluded by the balustrades and azaleas.
 for(const [x1,d1,x2,d2,h,light] of [[-6.88,21.38,-3.72,28.9,2.76,.68],[-3.72,28.9,-2.23,32.4,2.76,.68],[18.98,21.63,18.98,29.45,1.52,.92]]){
  const n=Math.round(h/.364)
  for(let j=0;j<n;j++){
   const a=mix(0,h,j/n),b=mix(0,h,(j+1)/n)
   const dx=x1<0?.09:-.09
   wall('treads',x1+dx,d1,x2+dx,d2,j*.51,j*.51+5,0,.3,b,light*(.7+.04*cos(j*31)),a)
   wall('treads',x1+dx*1.42,d1,x2+dx*1.42,d2,j*.51,j*.51+5,0,.02,b,light*.414,b-.015)
  }
 }
 const facade=(k,columns)=>{
  grid(k,columns.length-1,3,(s,t,i,j)=>{
   let [x,d,u,w,b,y,ex=1,q=1]=columns[i]
   return v(x,mix(y,-.12,t),d,u,mix(w,b,t),ex*(j===3?.89:1),q)
  })
 }
 // Piazza Mignanelli and the column from frames 0576 and 0572.
 piazzaFronts()
 mignanelli(facade)
 condotti()
}

// Via dei Condotti. The three balconies wrap a quarter cylinder. Each
// projecting slab returns to the wall at either end of the arc.
function condotti(){
 const a=[19,-12.12],b=[2.85,-12.8],c=[-6.45,-13.25]
 const round=[-14.8,-13.23],turn=[-12.63,-15.4],joint=[-26.67,-14.08]
 house('condotti',a,b,18.45,15,645,39,707,.94,[304,164],{stepEnd:true})
 house('condotti',b,c,15.42,650,978,106,707,.98,[379,252],{miterEnd:true})
 house('condotti',round,joint,17.25,1264,1594,49,707,.94,[511])
 house('condotti',joint,[-39.65,-14.5],17.87,1606,2090,46,707,.91,[521,328,188],{miterEnd:true})

 const levels=[[707,0]]
 for(const y of [484,333,193]){
  levels.push([y+62,0],[y+41,.12],[y+33,.42],[y+24,.45],[y-14,.45],[y-15,0])
 }
 levels.push([80,0],[70,.1],[62,.36],[49,.38],[48,0])
 const arc=(s,w,r)=>{
  const angle=s*PI/2
  return v(-14.8+sin(angle)*(2.17+r),17.25*(707-w)/658,-15.4+cos(angle)*(2.17+r),1264-s*128,w,.94-.13*s)
 }
 grid('condotti',20,levels.length-1,(s,t,i,j)=>arc(s,...levels[j]))
 for(let j=1;j<levels.length;j++){
  const [y0,r0]=levels[j-1],[y1,r1]=levels[j]
  if(!r0&&!r1)continue
  for(const s of [0,1]){
   const pt=(y,r)=>{const [x,h,d]=arc(s,y,r);return v(x,h,d,r,h,.53)}
   quad('treads',pt(y0,0),pt(y0,r0),pt(y1,r1),pt(y1,0))
  }
 }

 // A separate return follows the perspective of the shutters in 0576.
 const shop=[-6.7,-35.8],side=[-12.2,-32.6]
 frontage('south',c,shop,[
  [15.42,917,125,766,236],[10.92,932,235,776,316],
  [6.8,948,346,789,392],[4.15,958,417,795,441],[-.12,973,545,801,519]
 ],1.18,[6.8],{miterStart:true})
 house('west',shop,[-7.2,-58],16.3,664,1198,217,788,.93,[546])
 house('condotti',side,turn,17.25,644,14,49,707,.82,[304,164])
 house('west',[-12.3,-58],side,18,177,811,241,786,.94,[572])
 house('north',[-7.18,-57],[-12.31,-57],14.6,629,974,193,755,1)
 for(const [x,z] of [[3.11,-12.32],[-15.26,-13],[-6.9,-16.2],[-12.1,-24]]){
  glow(x,6.6,z,4.26,[1,.52,.15],.53)
 }
 // Continuous stone kerbs leave a gap across the mouth of the street.
 for(const [start,finish] of [[a,b],[b,c],[round,joint],[joint,[-39.65,-14.5]]]){
  const n=Math.ceil(hypot(start[0]-finish[0],start[1]-finish[1])/1.08)
  for(let i=0;i<n;i++){
   const x=mix(start[0],finish[0],i/n),d=mix(start[1],finish[1],i/n)
   const X=mix(start[0],finish[0],(i+1)/n)+.008,D=mix(start[1],finish[1],(i+1)/n)
   quad('stone',v(x,.036,d+1.12,0,0,.51),v(X,.036,D+1.12,1,0,.51),v(X,.036,D,1,1,.36),v(x,.036,d,0,1,.36))
   wall('stone',x,d+1.12,X,D+1.12,0,1,0,.1,.036,.28)
  }
 }
}

const shared=`varying vec3 pt;
 void main(){pt=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`
const reflected={mirror:{value:mirrorTarget.texture},resolution:{value:reflectionSize},tm:time}
function environment(){
 // Cover the entire viewport, including at maximum portrait zoom. Recover
 // the ray from the off-axis lens for both the eye and the mirrored view.
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  side:T.DoubleSide,depthWrite:false,uniforms:{plate:{value:tex.print}},
  vertexShader:`varying vec3 pt;
  void main(){
   vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
   vec3 ray=vec3((position.xy+projectionMatrix[2].xy)/focal,-1.);
   pt=transpose(mat3(viewMatrix))*ray;
   gl_Position=vec4(position.xy,1.,1.);
  }`,
  fragmentShader:`varying vec3 pt;uniform sampler2D plate;
  void main(){
   vec3 r=normalize(pt);
   float h=max(0.,r.y);
   // Extend the dusk colours from clean sky between the roofs. Direction
   // stays continuous across the side views, behind the eye and overhead.
   vec2 uv=vec2(1135.+104.*r.x,36.+350.*(1.-smoothstep(.09,.59,h))+24.*r.z);
   vec3 cloud=textureLod(plate,vec2(uv.x/2048.,1.-uv.y/1366.),3.).rgb;
   vec3 bg=mix(cloud,vec3(.014,.166,.337),smoothstep(.42,1.,h));
   // Keep the original clouds on the tripod rays. Feather around the
   // rooftops, crosses and palm so none can reappear behind the geometry.
   vec2 st=vec2(1050.,864.)+r.xy*vec2(1410.,-1410.)/max(.15,-r.z);
   float crown=smoothstep(216.,340.,st.x)*(1.-smoothstep(1660.,1790.,st.x))
              *(1.-smoothstep(45.,105.,st.y));
   float left=760.+.56*clamp(st.y,0.,420.);
   float middle=smoothstep(left,left+52.,st.x)*(1.-smoothstep(1245.,1295.,st.x))
               *(1.-smoothstep(397.,455.,st.y));
   float m=max(crown,middle)*smoothstep(0.,52.,st.y)*smoothstep(.4,.68,-r.z);
   vec3 c=textureLod(plate,clamp(vec2(st.x/2048.,1.-st.y/1366.),0.,1.),.8).rgb;
   // The luminous break beside the bell tower is narrow. Let its colour
   // fall off gradually when a sideways step uncovers more of the sky.
   vec2 gap=st-vec2(1662.,346.);
   float glow=1.-smoothstep(.26,1.,length(gap/vec2(172.,228.)));
   vec2 cloudUV=vec2(1662.,346.)+gap*inversesqrt(1.+gap*gap/vec2(2916.,2916.));
   vec3 cyan=textureLod(plate,vec2(cloudUV.x/2048.,1.-cloudUV.y/1366.),1.2).rgb;
   gl_FragColor=vec4(mix(mix(bg,c,m),cyan,glow),1.);
  }`}))
 sky.frustumCulled=false;sky.renderOrder=10;scene.add(sky)
 const geo=new T.PlaneGeometry(192,190);geo.rotateX(-PI/2);geo.translate(0,-eye,0)
 const floor=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms:{...reflected,basalt:{value:tex.basalt},stones:{value:tex.stones},wide:{value:tex.wide},plate:{value:tex.print}},
  vertexShader:shared,
  fragmentShader:`varying vec3 pt;uniform sampler2D mirror,basalt,stones,wide,plate;
  uniform vec2 resolution;uniform float tm;
  float sq(float a){return a*a;}
  float bulb(vec3 lamp,vec3 V,vec3 N,float width){
   vec3 toLight=lamp-pt;
   vec3 H=normalize(V+normalize(toLight));
   return min(1.,17./length(toLight))/sq(1.+(1.-sq(max(0.,dot(N,H))))/width);
  }
  void main(){
   vec2 p=vec2(pt.x,-pt.z),dp=p-vec2(-1.91,9.83),b=mat2(.9913,-.1316,.1316,.9913)*dp;
   vec3 view=normalize(cameraPosition-pt);
   vec2 uv=mat2(.801,.598,-.598,.801)*p/2.71;
   vec3 stone=texture2D(basalt,uv).rgb;
   float h=stone.r;
   float a=texture2D(basalt,uv+vec2(.002,0.)).r;
   float c=texture2D(basalt,uv+vec2(0.,.002)).r;
   float g=texture2D(basalt,p/16.).r;
   vec3 granite=texture2D(stones,p*.27).rgb;
   float wet=clamp((h-.064)*4.7,.025,1.)*(.82+g*.9);
   vec3 n=normalize(vec3(clamp((h-a)*1.6,-.47,.47),1.,clamp((c-h)*1.52,-.47,.47)));
   vec3 base=(vec3(.085,.060,.065)+granite*.64)*(.3+2.4*h+g*.44);
   float edge=length(b/vec2(7.22,3.06));
   float rim=length(b/vec2(8.73,5.03));
   base*=.43+.57*smoothstep(.97,1.2,edge);
   base*=1.-.47*exp(-30.*abs(rim-1.))*smoothstep(-.4,.1,b.y);
   base*=.6+.4*smoothstep(.0,2.2,min(22.5-p.y,p.y+12.));
   base*=1.-.68*exp(-sq((edge-1.04)*12.));
   vec2 uvScreen=gl_FragCoord.xy/resolution;
   vec2 wobble=vec2(n.x*.102,n.z*.182)+vec2(h-.217,g-.231)*.051;
   vec3 ref=textureLod(mirror,clamp(uvScreen+wobble,.003,.997),1.25+1.86*(1.-wet)).rgb;
   float fade=smoothstep(0.,.09,min(min(uvScreen.x,1.-uvScreen.x),min(uvScreen.y,1.-uvScreen.y)));
   float fres=pow(1.-clamp(dot(n,view),0.,1.),1.7);
   float hot=.85*bulb(vec3(-9.5,4.,-20.9),view,n,.045)+.61*bulb(vec3(15.,3.8,-21.),view,n,.032)
            +.33*bulb(vec3(-5.,2.,-25.8),view,n,.026)+.43*bulb(vec3(7.2,5.,-33.),view,n,.038)
            +.84*bulb(vec3(3.,4.5,12.),view,n,.035)+.69*bulb(vec3(-18.3,4.8,12.9),view,n,.04)
            +.45*bulb(vec3(-20.,4.7,-25.),view,n,.034)+.42*bulb(vec3(27.,3.5,-5.),view,n,.029);
   float shade=.37+.63*smoothstep(1.,1.46,edge);
   vec3 glow=(ref*ref*(.18+.62*fres)*fade+vec3(1.,.63,.33)*hot*shade)*wet;
   // Occlusion under the north shopfronts. Leave the side lane open.
   float edgeX=abs(p.x+39.65);
   if(p.y>9.54)edgeX=p.y<15.35?5.:abs(p.x+37.9);
   float row=min(edgeX,abs(p.y-27.8));
   float depth=dot(p-vec2(-24.6,27.8),vec2(-.436,-.9));
   if(p.x> -24.6)row=abs(depth);
   if(p.x> -16.65)row=abs(dot(p-vec2(-16.65,23.95),vec2(-.258,-.966)));
   if(p.x< -6.89&&p.x> -40.)base*=.47+.53*smoothstep(.0,.88,row);
   vec3 col=base+glow+vec3(.02,.015,.041)*wet;
   // Reproject the paving revealed by 0573 outside the museum crop.
   vec2 st=vec2(1050.,864.)+vec2(1410.*p.x,2171.4)/max(.01,p.y);
   vec2 raw=(st-vec2(1050.,850.))*.403+vec2(512.,341.);
   vec3 orig=texture2D(wide,vec2(raw.x/1024.,1.-raw.y/683.)).rgb*vec3(1.15,.90,.83);
   float mask=smoothstep(7.,126.,min(raw.x,1024.-raw.x))*smoothstep(1196.,1227.,st.y)*(1.-smoothstep(558.,677.,raw.y));
   float nearOrigin=1.-smoothstep(.38,6.,length(cameraPosition.xz));
   float visible=smoothstep(1.,4.,length(cameraPosition-pt));
   col=mix(col,orig+.22*glow,mask*(.2+.72*nearOrigin)*visible);
   vec2 foot=abs(p-vec2(55.4,6.5));
   col*=.48+.52*smoothstep(3.56,5.05,max(foot.x,foot.y));
   gl_FragColor=vec4(col,1.);
  }`}))
 scene.userData.surface=new T.Group()
 scene.userData.surface.material=floor.material
 scene.userData.surface.add(floor);scene.add(scene.userData.surface)

 // At the tripod the photograph is the exact optical source, including its
 // five-second motion trails. This pass is locked to the original rays,
 // feathered outside the print, and gone after the first pace.
 const opacity={value:0}
 const registration=new T.Mesh(new T.SphereGeometry(172,32,16),new T.ShaderMaterial({
   side:T.BackSide,uniforms:{original:{value:tex.print},weight:opacity,tm:time},transparent:true,
   vertexShader:shared,depthWrite:false,depthTest:false,
   fragmentShader:`varying vec3 pt;uniform sampler2D original;uniform float weight,tm;
   void main(){
     vec3 ray=normalize(pt-cameraPosition);
     if(ray.z>-.18)discard;
     vec2 p=vec2(1050.,864.)+vec2(1410.,-1410.)*ray.xy/-ray.z;
     // A small translation must move nearby water faster than the church.
     float wall=mix(60.,24.,smoothstep(410.,858.,p.y));
     wall=mix(wall,22.,1.-smoothstep(0.,500.,min(p.x,2048.-p.x)));
     float ground=clamp(2171.4/max(1.,p.y-864.),3.,24.);
     float boat=smoothstep(830.,965.,p.y)*(1.-smoothstep(1152.,1207.,p.y));
     float d=mix(mix(wall,ground,smoothstep(932.,991.,p.y)),mix(10.,7.2,smoothstep(993.,1189.,p.y)),boat);
     p+=(cameraPosition.xy*1410.+cameraPosition.z*(p-vec2(1050.,864.)))/d;
     vec2 diff=min(p,vec2(2048.,1366.)-p);
     float a=smoothstep(.0,54.,min(diff.x,diff.y));
     float sky=1.-smoothstep(10.,220.,p.y);
     a*=mix(1.,smoothstep(4.,130.,min(diff.x,diff.y)),sky);
     // The five-second exposure stays legible while subtle glints move
     // inside the boat. Keep the rail and the stonework stationary.
     vec2 pool=(p-vec2(805.,1082.))/vec2(425.,30.);
     float lake=(1.-smoothstep(.58,1.,length(pool)))*smoothstep(.0,.28,abs(pool.x));
     float wave=.6*sin(p.x*.068+p.y*.61+tm*2.1)+.45*sin(p.x*.027-p.y*.49+tm*2.63);
     p.y+=lake*wave;
     vec3 col=texture2D(original,vec2(p.x/2048.,1.-p.y/1366.)).rgb;
     gl_FragColor=vec4(col+lake*wave*.027,weight*a);
   }`
 }))
 registration.renderOrder=15;scene.add(registration)
 return (camera,departure)=>{
  opacity.value=(1-smooth(0,1,departure))*(1-smooth(.014,.79,hypot(camera.position.x,camera.position.z)))
  registration.visible=opacity.value>0
 }
}
const update=environment()
streets()
scalinata()
window.barcaccia({T,scene,pool,eye,shared,reflected,v,quad,grid,pillar,glow,smooth,clamp,mix,curve,tex,time})
lamps.build()
build(scene,surface)
return {pool,update}
}
