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
const bat=Object.create(null)
const maps={
  print:[2048,1366],wide:[1024,683],night:[1024,683],south:[1024,683],steps:[1024,683],
  flank:[2048,1366],column:[820,480],monument:[510,1260],condotti:[2098,750],north:[1942,809],west:[1860,845],
  stone:[1,1],motif:[1,1],iron:[1,1],light:[1,1],treads:[1,1],leaf:[1053,585],church:[2048,1366],shops:[2048,1366]
}
const v=(x,h,d,u=0,w=0,l=1,q=1)=>[x,h,d,u,w,l,q]
const p=(u,w,d,tu=u,tw=w,l=1)=>v(X(u,d),H(w,d),d,tu,tw,l,d)
function tri(k,...points){
 const b=bat[k]??={pos:[],uvq:[],shade:[]}, [width,height]=maps[k]
 for(const [x,h,d,u,w,shade,q] of points){
   b.pos.push(x,h-eye,-d)
   b.uvq.push(q*u/width,q*(1-w/height),q)
   if(typeof shade==='number') b.shade.push(shade,shade,shade)
   else b.shade.push(...shade)
 }
}
function quad(k,a,b,c,d){tri(k,a,b,c);tri(k,a,c,d)}
function grid(k,n,m,fn){
 let prev=[]
 for(let j=0;j<=m;j++){
  const row=[]
  for(let i=0;i<=n;i++){
   const a=fn(i/n,j/m,i,j)
   if(i&&j)quad(k,prev[i-1],prev[i],a,row[i-1])
   row.push(a)
  }
  prev=row
 }
}
function curve(rows,x,k=1){
 let i=0;while(i<rows.length-2&&rows[i+1][0]<x)i++
 let a=rows[i],b=rows[i+1]
 return mix(a[k],b[k],clamp((x-a[0])/(b[0]-a[0])))
}
function surface(k,buf){
 let geo=new T.BufferGeometry()
 for(const a of ['pos','uvq','shade'])geo.setAttribute(a==='pos'?'position':a,new T.Float32BufferAttribute(buf[a],3))
 const img=({treads:'relief',flank:'print',leaf:'azaleas',church:'print',shops:'print',stone:'relief',motif:'relief',iron:'relief',light:'relief'})[k]||k
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{base:{value:tex[img]},wide:{value:tex.wide},night:{value:tex.night}},
 defines:{['MAP_'+k]:1},
 vertexShader:`attribute vec3 uvq,shade; varying vec3 q,l,world;
 void main(){q=uvq;l=shade;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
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
  #if defined(MAP_print) || defined(MAP_church) || defined(MAP_shops) || defined(MAP_flank)
    vec2 st=vec2(t.x,1.-t.y)*vec2(2048.,1366.);
    vec2 raw=(st-vec2(1050.,850.))*.403+vec2(512.,341.);
    vec3 extension=warm(texture2D(wide,vec2(raw.x/1024.,1.-raw.y/683.)).rgb);
    float blend=smoothstep(0.,45.,min(st.x,2048.-st.x))*smoothstep(-1.,12.,st.y);
    rgb=mix(extension,rgb,blend);
    #ifdef MAP_church
     // Restore the plaster occluded by the freestanding obelisk.
     if(st.x>1412.&&st.x<1453.&&st.y<566.){
      float u=1461.+(1453.-st.x)*.83;
      rgb=texture2D(base,vec2(u/2048.,1.-(st.y-.13*(u-st.x))/1366.)).rgb;
     }
    #endif
    #ifdef MAP_flank
     // Continue the shutter behind the freestanding lantern.
     float cut=1.-smoothstep(.47,1.,length((st-vec2(797.,687.))/vec2(31.,41.)));
     vec3 shutter=texture2D(base,vec2((st.x-35.)/2048.,1.-(st.y-12.)/1366.)).rgb;
     rgb=mix(rgb,shutter+vec3(.1,.073,.021),cut*.94);
    #endif
    #ifdef MAP_shops
     // Behind the boat the earlier exposure sees this portion of the facade.
     if(st.y>867.&&st.x>86.&&st.x<385.){
       vec2 pos=vec2(157.+st.x*.306,359.+(st.y-956.)*.326);
       vec3 b=texture2D(night,vec2(pos.x/1024.,1.-pos.y/683.)).rgb;
       rgb=mix(rgb,warm(pow(b,vec3(.85))*1.23),smoothstep(867.,896.,st.y));
     }
    #endif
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
    float joint=1.-smoothstep(.001,.008,abs(fract(t.x+.5)-.5));
    rgb=(mix(m,r,.32)+stain*.34-.026)*vec3(.99,.80,.87)*(1.-.38*joint);
  #elif defined(MAP_night)
    rgb=warm(pow(max(rgb,vec3(.0)),vec3(.81))*vec3(1.74,1.43,1.38));
  #elif defined(MAP_wide)
    rgb=warm(rgb);
  #elif defined(MAP_south) || defined(MAP_column)
    rgb=warm(rgb)*vec3(1.06,.966,.955);
  #elif defined(MAP_monument)
    // Amber light at the foot of the column gives way to blue-hour bronze.
    float bronze=smoothstep(17.9,21.5,world.y+1.54);
    rgb=mix(rgb*vec3(1.15,1.01,.94),rgb*vec3(1.02,1.06,1.14),bronze);
  #elif defined(MAP_steps)
    rgb=warm(rgb)*vec3(1.075,.902,.818);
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
 scene.add(new T.Mesh(geo,mat))
}
function wall(k,x1,d1,x2,d2,a,b,top,bottom,h,shade=1,base=0){
 quad(k,v(x1,base,d1,a,bottom,shade),v(x2,base,d2,b,bottom,shade),v(x2,h,d2,b,top,shade),v(x1,h,d1,a,top,shade))
}
// Vertical strips have independent rooflines, corners and distance from the
// tripod. Drop the last few centimetres below the paving to seal the join.
function elevation(rows,k='print'){
 grid(k,rows.length-1,3,(s,t,i,j)=>{
  const [u,y,d,end=950,tu=u,shade=1]=rows[i]
  if(j===3)return v(X(u,d),-.12,d,tu,end,shade,d)
  const low=min(end,V(0,d)-3),a=mix(y,low,j*.5)
  return p(u,a,d,tu,mix(y,end,j*.5),shade)
 })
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
function glow(x,h,d,size,tint=[1,.53,.16],strength=.6){
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 uniforms:{tint:{value:new T.Vector3(...tint)},alpha:{value:strength}},
 vertexShader:`varying vec2 st;void main(){st=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy;gl_Position=projectionMatrix*c;}`,
 fragmentShader:`varying vec2 st;uniform vec3 tint;uniform float alpha;void main(){float r=length(st);float star=.08*exp(-min(abs(st.x),abs(st.y))*93.);gl_FragColor=vec4(tint,alpha*(exp(-5.2*r)+star+.25*exp(-18.*r))*(1.-smoothstep(.52,1.,r)));}`})
 const mesh=new T.Mesh(new T.PlaneGeometry(size,size),m)
 mesh.position.set(x,h-eye,-d);scene.add(mesh)
}

function scalinata(){
 // Recessed convent, the two belfries and the central bay of Trinità dei Monti.
 silhouette('print',[[848,550,62,961,533],[980,531,63],[1160,503,66],[1163,482,66],[1169,480,66],[1172,501,66],[1240,489,67],[1240,478,67],[1256,475,67],[1257,485,67],[1305,475,68],[1332,476,68,1297,479]],67,720)
 silhouette('church',[[1297,462],[1310,460],[1306,395],[1391,373],[1462,363],[1543,353],[1596,349],[1599,417],[1611,449],[1690,535,73,1661,534],[1832,504,73,1740,504]],72,704)
 const towers=[
  [[1309,398],[1300,293],[1310,282],[1327,245],[1340,228],[1351,218],[1354,202],[1360,201],[1365,219],[1386,232],[1401,251],[1411,305],[1400,317],[1399,395]],
  [[1493,375],[1488,251],[1498,240],[1494,222],[1509,192],[1536,171],[1537,157],[1545,155],[1550,168],[1579,182],[1599,256],[1591,267],[1596,360]]
 ]
 for(let [index,rows] of towers.entries()){
  let z=70.1+index*1.8
  const center=index?1543:1356
  for(let i=0;i<rows.length-1;i++)tri('print',p(center,311,z),p(...rows[i],z),p(...rows[i+1],z))
  tri('print',p(center,311,z),p(...rows.at(-1),z),p(...rows[0],z))
  for(let sign of [-1,1]){
   const a=index?(sign<0?1493:1591):(sign<0?1309:1399)
   const b=index?260:304
   const side=(h,d)=>v(X(a,z),H(h,z),d,a-14*sign,h,.63)
   quad('print',side(b,z),side(390,z),side(390,z+1.35),side(b,z+1.35))
  }
  const ht=H(index?122:172,z)
  pillar(X(center,z),z,[[ht-2.1,.07],[ht,.06]],'iron',10)
  wall('iron',X(center,z)-.36,z,X(center,z)+.36,z,0,1,0,1,ht-.38,1,ht-.48)
 }
 const spire=[[564,1393,1467],[502,1390,1467],[491,1405,1459],[478,1417,1451],[450,1416,1451],[439,1422,1443],[256,1421,1438],[239,1430,1433]]
 grid('print',4,spire.length-1,(s,t,i,j)=>{
  const [y,l,r]=spire[j]
  return p(mix(l,r,s),y,58.9+.5*abs(s-.5),mix(l+1,r-1,s),y,.86+.14*sin(PI*s))
 })
 pillar(X(1430,59),59,[[H(254,59),.19],[H(235,59),.14],[H(226,59),.2],[H(221,59),.055],[H(188,59),.055]],'iron')
 wall('iron',X(1419,59),59,X(1441,59),59,0,1,0,1,H(196,59),1,H(200,59))
 // Cypress silhouette and houses beyond the Keats-Shelley house.
 silhouette('church',[[1568,520],[1586,463],[1615,455],[1628,433],[1648,450],[1681,472],[1698,510],[1747,501],[1775,491]],53,656)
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

function streets(){
 // Babington's corner. These stitched elevations retain the full 0573 frame
 // beyond the crop in the print. The return into the stairs has its own depth.
 elevation([[-203,290,27.9,949,-193],[-200,272,27.9,951,-195],[-5,213,27,953],[78,151,26.7,950],[289,256,23.9,951],[593,177,21.68,948]],'shops')
 elevation([[-208,389,28,959,-191],[63,313,26.4,955],[594,177,21.35,951]],'shops')
 // Carry masonry into the foot of the stairs without dragging the flower beds down.
 const flank=[[594,177,21.35,847],[819,308,27.4,764],[847,303,27.84,763],[886,332,29,741],[948,417,32.5,700]]
 grid('flank',flank.length-1,8,(s,t,i)=>{
  const [u,y,d,b]=flank[i],a=mix(y,V(-.2,d),t)
  return p(u,a,d,u,a>b?b+8*(a-b)/(V(-.2,d)-b):a,a<b?1:.69)
 })
 silhouette('print',[[559,202,22.1],[579,151,22.2],[587,140,22.3],[595,156,22.4],[640,137,23],[708,153,24.8],[800,236,27.4],[844,275,29.2],[832,292,29.2],[829,326,29.2]],23.2,420)
 wall('print',X(948,32.5),32.5,-1.88,42,859,942,443,690,11.82,.74)
 wall('print',-1.88,42,2,44,940,874,436,724,8.6,.74)
 // Keats-Shelley House, with a continuous side return and squared corner.
 // The 20 mm exposure provides extra windows beyond the right edge.
 const east=[[1774,392,36,606],[1801,360,34,611],[1810,275,33,670],[1858,69,30.4,692],[1928,59,28.4,716],[1972,-27,27.3,741],[2115,-100,24.2,792],[2277,-142,21.62,815]]
 grid('print',east.length-1,12,(s,t,i)=>{
   const [u,y,d,b]=east[i]
   const f=t<.84?t*1.2:1
   return p(u,mix(y,b,f)+max(0.,t*6.-5.)*(V(-.12,d)-b),d,u,mix(y,b,f)-max(0.,t*6.-5.)*19,1.-.41*max(0.,t*6.-5.))
 })
 // Far houses on the hill appear through the gap to the right of the church.
 wall('steps',18.45,36,21.25,51.5,617,670,215,318,11.5,.88)
 wall('steps',18.45,36,17.89,33.1,673,661,202,349,11.48,.81)
 wall('steps',21.25,51.5,36,51.5,462,565,245,315,13.41,.87)
 wall('steps',25.7,54,37.5,54,459,562,246,317,17.1,.71)
 wall('steps',18.48,36,18.91,21.62,690,785,271,378,10.4,.74)

 wall('night',X(2277,21.62),21.62,25.6,21.45,942,1023,51,356,16.95,.84)
  // Stone courses at the feet of the flanking houses. The original views
 // of these lower walls were occluded by the balustrades and azaleas.
 for(const [x1,d1,x2,d2,h,light] of [[-6.88,21.38,-3.72,28.9,2.76,.68],[-3.72,28.9,-2.23,32.4,2.76,.68],[18.61,21.58,17.76,28.28,3.41,1.15]]){
  const n=Math.round(h/.364)
  for(let j=0;j<n;j++){
   const a=mix(0,h,j/n),b=mix(0,h,(j+1)/n)
   const dx=x1<0?.09:-.09
   wall('treads',x1+dx,d1,x2+dx,d2,j*.51,j*.51+5,0,.3,b,light*(.7+.04*cos(j*31)),a)
   wall('treads',x1+dx*1.1,d1,x2+dx*1.1,d2,j*.51,j*.51+5,0,.02,b,light*.414,b-.015)
  }
 }
 // Small recessed porch and iron sign at the teahouse.
 for(let [a,b,top,bottom] of [[365,416,804,920],[488,551,790,921],[266,312,801,932],[180,222,810,912]]){
  grid('print',4,4,(s,t,i,j)=>{
   let u=mix(a,b,s),w=mix(top,bottom,t)
   let d=1/mix(1/26.4,1/21.35,(u-63)/531)
   return p(u,w,d-.055-.27*max(abs(s-.5),abs(t-.5))*2)
  })
 }
 glow(X(424,21),H(457,21),20.32,3.6,[1,.53,.19],.44)
 glow(X(1936,25),H(590,25),24.5,3.25,[1,.54,.2],.52)
 // Wider exposure looking along the left side of the square.
 const facade=(k,columns)=>{
  grid(k,columns.length-1,3,(s,t,i,j)=>{
   let [x,d,u,w,b,y,ex=1,q=1]=columns[i]
   return v(x,mix(y,-.12,t),d,u,mix(w,b,t),ex*(j===3?.89:1),q)
  })
 }
 facade('night',[[-40,28.7,4,139,359,15.5,.85],[-32,28.7,68,137,358,16.3,.87],[-31.9,28.6,80,122,359,17.3,.88],[-22,27.8,175,111,360,17.25,.88],[-20.6,27.8,187,161,357,12,.9]])
 wall('night',-40,28.55,-40,13,174,87,119,357,15.55,.78)
  // Narrow lane leaving the north end. Each side of the lane extends beyond
 // the corner so that turning the camera does not expose a flat backdrop.
 wall('north',-56,-23,-56,40,9,1920,177,767,20.3,1.22)
 wall('west',-39,10,-51,10,14,508,160,793,16.7,1.2)
 wall('condotti',-39,28.3,-39,11,1596,2090,54,710,18.9,.85)
 wall('condotti',-41,13,-40,-16,22,626,25,706,17.1,.73)
 wall('west',-40,3,-39,-18,1061,1837,111,794,17.7,1.01)
 wall('north',-42,-15,-19,-13.6,351,1133,184,757,18.4,1.28)
 // Piazza Mignanelli and the column from frames 0576 and 0572.
 facade('south',[[24.7,21.6,418,361,484,13.7,.98],[25.4,21.5,478,362,484,14.1,1.04],[25.7,21.4,484,334,487,17.6,.96],[35,21.7,518,350,487,17.5,1.04],[44,21.9,550,372,482,16.7,1.09],[58.25,22,578,389,481,15.9,1.07]])
 facade('south',[[53,-14,747,270,505,18.1,1.1],[43,-14,794,203,518,19.8,1.16],[34,-12.6,837,151,520,20.3,1.22],[26,-12.6,909,85,533,20.3,1.16],[18,-12.5,982,56,540,19.9,1.17],[15,-12.6,1015,62,547,20,1.16]])
 mignanelli(facade)
 // West side of the piazza. The gap between the short palazzo and the
 // rounded balcony is open all the way down Via dei Condotti.
 const rear=(a,b,x,z,X,Z,y,top,br=1)=>wall('condotti',x,z,X,Z,a,b,top,707,y,br)
 rear(0,646,19,-12.12,2.85,-12.8,18.45,28,.94)
 rear(649,978,2.94,-12.75,-6.45,-13.25,15.42,96,.98)
 rear(1118,1599,-14.77,-13.22,-26.67,-14.08,17.25,36,.94)
 rear(1602,2095,-26.66,-14.08,-39.65,-14.5,17.87,42,.91)
 // Rounded corner with three carved balconies and a projecting cornice.
 grid('condotti',24,20,(s,t)=>{
  const a=s*PI/2,u=1191-74*sin(a),w=mix(33,707,t)
  let bal=0
  for(let y of [194,338,488])bal=max(bal,.46*smooth(y-19,y-11,w)*(1-smooth(y+14,y+26,w)))
  let r=2.17+bal
  return v(-14.8+sin(a)*r,17.38*(1-t),-15.4+cos(a)*r,u,w,.91)
 })
 // Street returns and cornices at the rear. Recess window glass behind the
 // architraves to keep the bright display bays distinct on oblique views.
 for(const [l,r,x1,x2,z1,z2,h,top] of [[0,646,19,2.85,-12.12,-12.8,18.45,28],[649,978,2.94,-6.45,-12.75,-13.25,15.42,96],[1120,1599,-14.77,-26.67,-13.22,-14.08,17.25,36],[1602,2095,-26.66,-39.65,-14.08,-14.5,17.87,42]]){
  let base=(u,w,dist,s=1)=>v(mix(x1,x2,(u-l)/(r-l)),h*(707-w)/(707-top),mix(z1,z2,(u-l)/(r-l))+dist,u,w,s)
  for(let w of [top+19,533,696]){
   let b=w===top+19?.41:.093
   quad('condotti',base(l,w-6,b),base(r,w-6,b),base(r,w+6,b),base(l,w+6,b))
   quad('condotti',base(l,w+6,b,.64),base(r,w+6,b,.64),base(r,w+8,0,.48),base(l,w+8,0,.48))
  }
  for(let [a,b] of [[58,143],[220,314],[391,463],[531,609],[678,738],[772,838],[870,934],[1163,1221],[1293,1357],[1401,1466],[1506,1573],[1683,1740],[1822,1883],[1954,2016]]){
   if(a<l||b>r)continue
   for(let u of [a,b]){
    const e=u===a?-7:7
    quad('condotti',base(u,564,.115),base(u+e,564,.117),base(u+e,705,.117),base(u,705,.115))
    quad('condotti',base(u,564,.115,.59),base(u,564,0,.58),base(u,705,0,.55),base(u,705,.115,.71))
   }
  }
 }
 wall('south',-6.46,-13.22,-6.7,-35.8,918,759,175,508,15.5,1.17)
 wall('south',-6.7,-35.8,-7.2,-58,773,740,252,509,16.3,1.1)
 wall('condotti',-12.6,-15,-12.2,-32.6,2,646,32,708,17.2,.85)
 wall('west',-12.2,-32.6,-12.3,-58,310,1130,148,794,18,1.08)
 wall('north',-18,-57,-4,-57,680,1211,220,762,16,1.13)
 wall('north',-60,-62,72,-62,15,1928,201,760,16.2,1.09)
 for(const [x,z] of [[3.11,-12.32],[-18.74,-13],[-6.9,-16.2],[-12.1,-24]]){
  glow(x,6.6,z,4.26,[1,.52,.15],.53)
 }
 // Stone kerb and cornice at the foot of the shops.
 for(const [a,b,d,e] of [[-38,-13,-14.42,-13.06],[-6.5,18.8,-13.04,-12]]){
  for(let i=0;i<24;i++){
   let x1=mix(a,b,i/24),x2=mix(a,b,(i+1)/24)-.012,z1=mix(d,e,i/24),z2=mix(d,e,(i+1)/24)
   quad('stone',v(x1,.036,z1+1.12,0,0,.51),v(x2,.036,z2+1.12,1,0,.51),v(x2,.036,z2-.45,1,1,.36),v(x1,.036,z1-.45,0,1,.36))
   wall('stone',x1,z1+1.12,x2,z2+1.12,0,1,0,.1,.036,.28)
  }
 }
}

const shared=`varying vec3 pt;
 void main(){pt=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`
const reflected={mirror:{value:mirrorTarget.texture},resolution:{value:reflectionSize},raining:{value:0},tm:time}
function environment(){
 const sky=new T.Mesh(new T.SphereGeometry(244,48,26),new T.ShaderMaterial({
  side:T.DoubleSide,depthWrite:false,vertexShader:shared,uniforms:{plate:{value:tex.print}},
  fragmentShader:`varying vec3 pt;uniform sampler2D plate;
  void main(){
   vec3 r=normalize(pt-cameraPosition);
   float h=max(0.,r.y);
   float w=.5+.5*sin(7.*r.x+2.*sin(3.*r.z+h*16.));
   float y=.032+.198*(1.-smoothstep(.12,.61,h))+.042*sin(7.*r.z-13.*h+1.9*cos(r.x*7.));
   vec3 cloud=textureLod(plate,vec2(.484+.124*w,1.-clamp(y,.02,.3)),3.2).rgb;
   vec3 bg=mix(cloud*vec3(1.,.81,.94),vec3(.014,.166,.337),smoothstep(.35,1.,h));
   vec2 st=(vec2(1050.,864.)+r.xy*vec2(1410.,-1410.)/max(.001,-r.z));
   // Use a clear region of the sky, avoiding any baked roof silhouettes.
   float x=1045.+180.*(.5+.5*sin(st.x*.0065+1.49));
   y=clamp(st.y*.93+sin(st.x*.003+2.)*39.,13.,422.);
   vec3 c=textureLod(plate,vec2(x/2048.,1.-y/1366.),3.).rgb;
   vec3 crown=textureLod(plate,vec2(clamp(st.x,9.,1790.)/2048.,1.-clamp(st.y,5.,87.)/1366.),2.).rgb;
   c=mix(c,crown,(1.-smoothstep(51.,127.,st.y))*smoothstep(-80.,0.,st.x)*(1.-smoothstep(1750.,1870.,st.x)));
   float m=smoothstep(-.3,.36,-r.z)*smoothstep(-160.,95.,st.y)*(1.-smoothstep(422.,790.,st.y));
   gl_FragColor=vec4(mix(bg,c,m),1.);
  }`}))
 sky.renderOrder=-3;scene.add(sky)
 const geo=new T.PlaneGeometry(192,190);geo.rotateX(-PI/2);geo.translate(0,-eye,0)
 const floor=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms:{...reflected,basalt:{value:tex.basalt},stones:{value:tex.stones},wide:{value:tex.wide},plate:{value:tex.print}},
  vertexShader:shared,
  fragmentShader:`varying vec3 pt;uniform sampler2D mirror,basalt,stones,wide,plate;
  uniform vec2 resolution;uniform float tm,raining;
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
   float drop=raining*.023*sin(p.x*29.+tm*16.)*cos(p.y*24.-tm*8.);
   vec3 n=normalize(vec3(clamp((h-a)*1.6,-.47,.47)+drop,1.,clamp((c-h)*1.52,-.47,.47)-drop));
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
  if(scene.userData.rain)scene.userData.rain.renderOrder=20
 }
}
const update=environment()
streets()
scalinata()
window.barcaccia({T,scene,pool,eye,shared,reflected,v,quad,grid,pillar,glow,smooth,clamp,mix,curve,tex,time})
for(const k in bat)surface(k,bat[k])
return {pool,update}
}
