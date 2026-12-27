'use strict'
// Piazza di Spagna. Daylight reference 1528 supplies the returns behind the
// right flight. The wide exposure and the original print share a camera.
window.makePiazza=function({T,scene,tex,time,eye,F,CX,CY,FW,FH,mirrorTarget,reflectionSize}){
const {sin,cos,abs,sqrt,hypot,max,min,PI,pow}=Math, TAU=2*PI
const clamp=(x,a=0,b=1)=>min(b,max(x,a)),mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const X=(u,d)=>(u-CX)*d/F,H=(v,d)=>eye+(CY-v)*d/F
const pool={cx:-1.91,cz:9.83,c:cos(.132),s:sin(.132)}
const maps={
  print:[2048,1366],wide:[1024,683],tea:[3800,2535],teaSign:[805,640],scalinata:[941,1672],
  night:[1024,683],south:[1024,683],steps:[1024,683],
  frontage:[1123,1110],flank:[2048,1366],column:[820,480],monument:[510,1260],condotti:[2098,750],north:[1942,809],west:[1860,845],teaRoof:[2144,1600],
  stone:[1,1],motif:[1,1],iron:[1,1],light:[1,1],treads:[1,1],leaf:[1053,585],
  cypress:[2048,1366],facade:[1024,1536],obelisk:[724,2172]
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
 const img=({tea:'palazzo',treads:'relief',flank:'palazzo',leaf:'azaleas',cypress:'print',stone:'relief',motif:'relief',iron:'relief',light:'relief'})[k]||k
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{
  base:{value:tex[img]},wide:{value:tex.wide},night:{value:tex.night},
  plaster:{value:tex.intonaco}},
 defines:{['MAP_'+k]:1},
 vertexShader:`attribute vec3 uvq,light; varying vec3 q,l,world;
 void main(){q=uvq;l=light;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 uniform sampler2D base,wide,night,plaster;varying vec3 q,l,world;
 vec3 warm(vec3 a){
  float lum=dot(a,vec3(.3,.55,.15));
  vec3 color=mix(vec3(lum),a,1.29)*vec3(1.19,.927,.855);
  return color+vec3(.025,.001,.018)*(1.-lum);
 }
 // Register the wider exposure of 0573 in print pixels.
 vec2 wideUV(vec2 st){
  vec2 px=vec2(1906.765,519.977)+(st-vec2(1050.,350.))*vec2(1.489455,1.486241);
  return vec2(px.x/3800.,1.-px.y/2535.);
 }
 void main(){
  vec2 t=q.xy/q.z;
  // Frame 0573 at native resolution, cropped to sensor rows 448–3071.
  #ifdef MAP_flank
    t=wideUV(vec2(t.x,1.-t.y)*vec2(2048.,1366.));
  #endif
  #if defined(MAP_flank) || defined(MAP_tea)
    t=(t*vec2(8192.,5464.)-vec2(0.,2392.))/vec2(3872.,2624.);
  #endif
  vec3 rgb=texture2D(base,t).rgb;
  #if defined(MAP_flank)
    rgb=rgb*vec3(1.19,1.038,1.012)+vec3(.022,.006,.005);
  #elif defined(MAP_teaSign)
    // Lift the short exposure without clipping the illuminated sign.
    rgb=pow(max(rgb,vec3(0.)),vec3(.71))*vec3(1.15,1.018,.94)+vec3(.035,.008,.004);
  #elif defined(MAP_scalinata)
    rgb=rgb*vec3(.79,.744,.78)+vec3(.006,.001,.008);
    vec2 lamp=world.yz-vec2(3.33,-26.38);
    float r2=dot(lamp,lamp);
    rgb+=vec3(1.,.54,.15)*(.13*exp(-.32*r2)+.29*exp(-2.9*r2));
  #elif defined(MAP_print)
    vec2 st=vec2(t.x,1.-t.y)*vec2(2048.,1366.);
    vec2 raw=(st-vec2(1050.,850.))*.403+vec2(512.,341.);
    vec3 extension=warm(texture2D(wide,vec2(raw.x/1024.,1.-raw.y/683.)).rgb);
    float blend=smoothstep(0.,45.,min(st.x,2048.-st.x))*smoothstep(-1.,12.,st.y);
    rgb=mix(extension,rgb,blend);
    // Transfer fine luminance detail to the walls, preserving the print grade.
    vec2 uv=wideUV(st);
    vec3 detail=texture2D(wide,uv).rgb-texture2D(wide,uv,1.7).rgb;
    float gain=smoothstep(900.,2250.,float(textureSize(wide,0).x))*(1.-smoothstep(530.,700.,st.y));
    rgb+=gain*blend*clamp(dot(detail,vec3(.26,.55,.09)),-.095,.095);
  #elif defined(MAP_facade)
    // Warm uplight and cool skylight on the upper stonework.
    float light=smoothstep(13.,32.,world.y);
    rgb=rgb*vec3(1.05,1.01,.98)+mix(vec3(.054,.032,.018),vec3(.016,.022,.045),light);
  #elif defined(MAP_obelisk)
    // 0573 records the front of the shaft. The close view on the upper
    // terrace supplies the inscription in the floodlit pedestal below it.
    float y=(1.-t.y)*2172.;
    float plinth=smoothstep(1495.,1518.,y)*(1.-smoothstep(1619.,1634.,y));
    rgb=mix(rgb,rgb*vec3(.69,.71,.69)+vec3(.064,.05,.062),plinth);
  #elif defined(MAP_cypress)
    // Separate the dark canopy from both the warm church and the blue
    // sky by luminance. The wide exposure resolves the finer branches.
    vec2 st=vec2(t.x,1.-t.y)*vec2(2048.,1366.);
    vec3 leaf=texture2D(wide,wideUV(st)).rgb;
    float resolved=smoothstep(900.,2250.,float(textureSize(wide,0).x));
    float edge=mix(max(rgb.r,rgb.g),max(leaf.r,leaf.g),resolved);
    if(edge>.43&&(st.y<501.||st.x<1620.))discard;
    rgb=mix(rgb,vec3(.093,.085,.111)+.25*leaf,resolved*.84*(1.-smoothstep(490.,522.,st.y)));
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
  #elif defined(MAP_tea)
    rgb=rgb*vec3(1.18,1.025,1.008)+vec3(.025,.006,.003);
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
  #elif defined(MAP_teaRoof)
    // The daylight attic catches cool skylight above the amber shopfront.
    float y=dot(rgb,vec3(.29,.59,.12));
    rgb=mix(rgb,vec3(y),.22)*vec3(.352,.302,.434);
  #elif defined(MAP_motif)
    rgb=rgb*vec3(.9,.91,1.04);
  #elif defined(MAP_iron)
    rgb=vec3(.096,.075,.084);
  #elif defined(MAP_light)
    rgb=vec3(1.);
  #endif
  #if defined(MAP_steps) || defined(MAP_flank) || defined(MAP_print)
    // Project limewash at building scale, across the joints between storeys.
    // Suppress it on glass, dark shutters, the stair flights and lanterns.
    vec2 wall=vec2(world.x+.81*world.z,world.y);
    #ifdef MAP_flank
      // Keep the plaster grain at the same scale around the corner.
      wall.x=world.x< -6.9?dot(world.xz,vec2(.913,.408)):dot(world.xz,vec2(.37,-.93));
    #endif
    float grain=texture2D(plaster,abs(fract(wall*.091)*2.-1.)).g-.475;
    float paint=smoothstep(.055,.17,rgb.r-rgb.b)*smoothstep(.17,.40,rgb.r)*(1.-smoothstep(.7,.92,rgb.g));
    float side=1.-smoothstep(32.,36.,-world.z);
    rgb*=1.+grain*paint*side*smoothstep(2.,6.,world.y)*1.12;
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
// Trinità dei Monti. The two sill positions in the print determine a common
// oblique elevation. u and h start at the left sill, r goes into the wall.
// The facade atlas rectifies the three bays of 0564/0565 individually.
// Cut the openings out of the stone so the sky, bell, rails and obelisk
// move independently. The dimensions below refer to the full-size atlas.
function trinita(){
 const at=(u,h,r=0)=>[14.699+.041248*u+.029416*r,24.921+.047*h,69.55-.029416*u+.041248*r]
 const marble=(u,h,r,a,b,l=1)=>v(...at(u,h,r),a,b,l)
 // Closed mouldings with a darker soffit. Sample continuous stone from the
 // entrance pier unless the course has its own carved frieze.
 function ledge(a,b,h,r,deep,thick,light,uv=[727,1124,764,1141]){
  const [x,y,X,Y]=uv
  const point=(s,t,z)=>marble(mix(a,b,s),h+z*thick,mix(r,deep,t),
   mix(x,X,s),mix(Y,y,z),light*(.74+.26*z))
  for(let i of [0,1]){
   quad('facade',point(i,0,0),point(i,1,0),point(i,1,1),point(i,0,1))
   quad('facade',point(0,i,0),point(1,i,0),point(1,i,1),point(0,i,1))
   quad('facade',point(0,0,i),point(0,1,i),point(1,1,i),point(1,0,i))
  }
 }
 // Set the thermal window and entrance back between the piers. The pairs
 // at identical u coordinates are the narrow returns of the pilasters.
 const bays=[[-46,44,-1.7],[-32,90,-1.7],[-32,91,0],[27,254,0],[27,255,-2],[42,304,-2],
  [42,306,0],[142,718,0],[142,720,-2],[157,769,-2],[157,770,0],[216,933,0],[216,934,-1.7],[230,980,-1.7]]
 const levels=[[0,704],[-64,937],[-80,1000],[-92,1040],[-193,1528],[-303,1528]]
 grid('facade',bays.length-1,levels.length-1,(s,t,i,j)=>{
  const [u,a,r]=bays[i],[h,b]=levels[j]
  return marble(u,h,r,a,b,j>4?.58:1)
 })
 for(const u of [-46,230]){
  grid('facade',1,1,(s,t)=>marble(u,-303*t,mix(-1.7,96,s),727+35*s,1110+301*t,.74-.16*s))
 }
 ledge(-51,235,-79,-7,7,15,1.05,[31,942,992,994])
 ledge(-50,234,-64,-6,5,1.7,1.02)
 ledge(-48,232,-6,-4,96,6,1.1,[39,705,985,727])
 // Convent roof, revealed behind the cypress on the left flight.
 grid('print',1,1,(s,t)=>v(...at(mix(228,489,s),mix(-109,-312,t),35),
   970+240*s,535-37*s+156*t,1.06))
 ledge(230,489,-110,31,61,5,.45)
 function balustrade(a,b,h,n){
  const step=(b-a)/n
  for(let i=0;i<n;i++){
   const x=a+(i+.5)*step
   ledge(x-.67,x+.67,h,-1,1.4,8,.97,[316,670,322,692])
  }
  ledge(a,b,h+8,-1.7,2,2.1,1.02,[340,660,694,665])
 }
 balustrade(41,143,0,24)
 function belfry(center,right){
  const source=right?846:178,span=15,low=11,spring=55,top=96,depth=60
  const face=(x,h,r=0,l=1)=>marble(center+x,h,r,source+x*3.08,658-(h-low)*3.65,l)
  grid('facade',1,1,(s,t)=>marble(center+mix(-42,42,s),t*low,0,source+mix(-124,124,s),697-37*t))
  // Front and back of the arch, with a continuous barrel vault between.
  const arch=s=>[-span*cos(s*PI),spring+span*sin(s*PI)]
  for(const side of [-1,1]){
   grid('facade',1,1,(s,t)=>marble(center+42*side,top*t,depth*s,
     source+side*(93+24*s),686-280*t,.83-.18*s))
   grid('facade',1,1,(s,t)=>marble(center+span*side,mix(low,spring,t),s*depth,
     source+side*(57+16*s),643-t*133,.29+.42*(1-s)))
  }
  for(const r of [0,depth]){
   const light=r?.38:1
   for(const side of [-1,1])grid('facade',1,1,(s,t)=>face(side*mix(span,42,s),mix(low,top,t),r,light))
   grid('facade',24,1,(s,t)=>{
    const [x,h]=arch(s)
    return face(x,mix(h,top,t),r,light)
   })
  }
  grid('facade',24,1,(s,t)=>{
   const [x,h]=arch(s)
   return marble(center+x,h,depth*t,810+68*s,469+25*t,.54+.28*cos(s*PI)-.24*t)
  })
  // Central bell in the left tower. The right arch looks through to sky.
  if(!right){
   const bell=[[22,0,605],[22,10.8,600],[24,10.8,591],[27,9,580],
    [38,6.5,552],[41,5,541],[42,2,539],[49,2,508]]
   grid('facade',20,bell.length-1,(s,t,i,j)=>{
    const [h,r,y]=bell[j],angle=TAU*s
    return marble(center+r*sin(angle),h,15-r*cos(angle),180+r*2.38*sin(angle),y,
     .85+.28*cos(angle+.92))
   })
   ledge(center-span,center+span,47,10,19,5,.21)
   for(const side of [-1,1])ledge(center+side*12-1,center+side*12+1,low,10,18,39,.19)
  }
  ledge(center-span,center+span,low-1.2,-1,depth,1.4,.7)
  balustrade(center-span,center+span,low,7)
  ledge(center-45,center+45,top-5,-5,depth+4,6,1.09,[36,343,317,366])
  // Projecting pediment and its sloping top. Stay inside the generated
  // edges to keep the blue backing off the silhouette at small mip levels.
  for(const side of [-1,1]){
   const a=marble(center+46*side,top+1,-5,source+133*side,339)
   const b=marble(center,top+26,-5,source,261)
   const c=marble(center,top+1,-5,source,339)
   tri('facade',a,b,c)
   grid('facade',1,1,(s,t)=>marble(center+46*side*s,top+26-25*s,mix(-5,31,t),
    source+122*side*s,269+64*s+6*t,.73))
  }
  // The two circular openings above each pediment are on adjacent
  // faces of the octagon. The daylight view 1528 resolves one full bay.
  const axis=center-8,mid=right?836:187
  for(let i=0;i<8;i++)grid('facade',1,2,(s,t)=>{
   const a=(i+s)*PI/4
   return marble(axis+37*sin(a),95+46*t,36-37*cos(a),405+s*181,287-max(0,t-.5)*210,
    .71+.17*cos((i+.9)*PI/4)+.12*t)
  })
  // Map each narrowing course separately, from the drum to the finial.
  const roof=[[140,37,239,73],[141,39,239,73],[147,34,230,74],
   [158,29,209,81],[173,23,181,66],[183,12,155,33],[185,10,150,26],
   [193,10,129,25],[195,10,122,24],[201,4,109,7],[206,0,100,0]]
  grid('facade',24,roof.length-1,(s,t,i,j)=>{
   const [h,r,y,w]=roof[j],theta=TAU*s
   return marble(axis+r*sin(theta),h,36-r*cos(theta),mid+w*sin(theta),y,.92+.1*cos(theta))
  })
  const [cx,base,cz]=at(axis,204,36)
  pillar(cx,cz,[[base,.07],[base+.15,.135],[base+.26,.115],[base+.33,.036],[base+1.74,.036]],'iron',10)
  wall('iron',cx-.4,cz,cx+.4,cz,0,1,0,1,base+1.32,1,base+1.25)
 }
 belfry(0,false)
 belfry(184,true)
}
function terraceLamp(x,d,base,height,halo=4.1){
 const h=base+height
 // Cast foot, tapered shaft, collars and the cup beneath the glass.
 pillar(x,d,[[base-.035,.156],[base+.046,.156,1.6],[base+.073,.124],
  [base+.24,.088],[base+.267,.104,1.65],[base+.295,.104],[base+.35,.059],
  [h-.57,.039],[h-.553,.067,1.8],[h-.503,.067],[h-.47,.046],
  [h-.343,.046],[h-.301,.082,2.1],[h-.272,.059],[h-.227,.132,2.3],
  [h-.196,.132,3.1]],'iron',12)
 // Six panes with honey-coloured edges and a hot centre. The corner
 // stiles lean out with the glass and meet the overhanging metal roof.
 for(let i=0;i<6;i++){
  const a=i*PI/3,b=(i+1)*PI/3
  grid('light',2,4,(s,t)=>{
   const r=mix(.115,.172,t),hot=sin(PI*t)*(.66+.34*sin(PI*s))
   return v(x+r*mix(sin(a),sin(b),s),h-.196+.392*t,d+r*mix(cos(a),cos(b),s),
    s,t,[1,.609+.376*hot,.24+.56*hot])
  })
  grid('iron',5,1,(s,t)=>{
   const r=mix(.115,.172,t)
   return v(x+r*sin(a)+.011*sin(s*TAU),h-.196+.392*t,d+r*cos(a)+.011*cos(s*TAU),
    s,t,[3.4,2.35,1.58])
  })
 }
 pillar(x,d,[[h+.196,.172,3.6],[h+.196,.207,2.6],[h+.221,.207,1.85],
  [h+.309,.078],[h+.337,.062,1.75],[h+.35,.025],[h+.389,.042,1.6],
  [h+.423,.024],[h+.462,0]],'iron',6)
 glow(x,h,d-.21,halo,[1,.56,.19],.84)
}
function obelisk(){
 const x=X(1430,59)
 // Stone courses from the terrace to the pyramidion. Match the radius
 // of each course to the usable half-width of the granite texture.
 const tiers=[[582,23,139,2140],[569,23,139,2099],[567,21,131,2090],
  [564,22,132,2052],[560,20,114,2015],[502,20,114,1680],
  [499,21,116,1655],[495,23,132,1628],[494,18,116,1624],
  [482,17,109,1593],[478,19,117,1580],[475,19,117,1565],
  [467,15,91,1546],[445,15,91,1519],[440,10,72,1511],
  [257,7,38,110],[238,0,0,19]]
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
 for(let i=0;i<4;i++){
  grid('obelisk',1,tiers.length-1,(s,t,k,j)=>{
   const [y,r,w,b]=tiers[j],[u,d]=corners[(i+k)%4],radius=r*59/F
   return v(x+(.94*u+.34*d)*radius,H(y,59),59+(.94*d-.34*u)*radius,
     361+(2*s-1)*w,b,[1,.73,.7,.86][i]*(y<=257?.52:1))
  })
 }
 // The star and the curled finial show in profile in 1515 and face-on
 // in 1528. Keep the fine silhouette separate from the sky texture.
 pillar(x,59,[[H(239,59),.15],[H(236,59),.094],[H(233,59),.085],
  [H(232,59),.14],[H(230,59),.086],[H(224,59),.133],[H(221,59),.053],[H(188,59),.044]],'iron')
 const metal=(u,y)=>v(x+u*59/F,H(y,59),59)
 for(let i=0;i<12;i++){
  const a=TAU*i/12,r=i%2?4.8:6.45
  tri('iron',metal(2*cos(a-.8),210+2*sin(a-.8)),metal(r*cos(a),210+r*sin(a)),
   metal(2*cos(a+.8),210+2*sin(a+.8)))
 }
 for(const sign of [-1,1])grid('iron',12,1,(s,t)=>{
  const a=s*PI*1.27,r=3.8-1.5*t
  return metal(sign*(4.5-r*cos(a)),226-r*sin(a)-1.85*s)
 })
 wall('iron',x-.39,59,x+.39,59,0,1,0,1,H(196,59),1,H(198,59))
}
function convent(){
 // Intersect the print rays with one vertical wall. A level eave gives
 // inverse depth across the elevation and a common scale for each storey.
 const rise=u=>CY-533+.168*(u-950),depth=u=>74*rise(1310)/rise(u)
 const y=(u,h)=>CY-rise(u)*(1-h/350)
 const bays=[813,839,866,893,921,949,977,1005,1036,1068,1102,1137,1173,1208,1248,1286,1325,1365]
 // Continue whole bays behind the tea rooms and the church pier.
 const src=[1036,1005,980,1005,1036,1005,980,1005,1036,1068,1102,1137,1173,1208,1248,1286,1248,1208]
 const wash=[[977,103,100,133],[1036,127,109,138],[1102,155,123,139],
  [1173,178,137,137],[1248,190,145,138],[1286,232,172,144],[1365,220,155,131]]
 const tint=(u,a)=>[1,2,3].map(k=>curve(wash,u,k)/curve(wash,a,k))
 for(let i=0;i<bays.length-1;i++){
  function panel(top,bottom,left,right,from=top,to=bottom,light=1){
   grid('print',1,1,(s,t,j)=>{
    const u=bays[i+j],a=j?right:left
    return p(u,y(u,mix(top,bottom,t)),depth(u),a,y(a,mix(from,to,t)),tint(u,a).map(c=>c*light))
   })
  }
  // The bottom row is hidden by street lights in the print. Borrow the
  // clear arch between them, retaining the blue-to-amber wash of the wall.
  const a=src[i],b=src[i+1],end=min(a,b)>=1208
  const sill=end?(min(a,b)===1208?98:81):69
  if(a===1068||a===1102){
   panel(3,39,a,b)
   panel(39,sill,a===1068?1137:1173,a===1068?1173:1137)
  }else panel(3,sill,a,b)
  if(!end)panel(sill,109,i%2?1142:1169,i%2?1169:1142,69,105)
  panel(end?sill:109,128,1248,1258,62,80,.95)
  panel(128,195,a,b,8,64,.81)
  // A continuous projecting cornice with a shaded underside.
  grid('print',1,2,(s,t,j,k)=>{
   const u=bays[i+j],d=depth(u),a=mix(1060,1140,s)
   return v(X(u,d),H(y(u,k?4:0),d),d-(k===2?0:.14),a,y(a,[2,5,8][k]),[.76,.88,.54][k])
  })
 }
 // Stack and coping profiles sit behind the ridge, independent of the
 // windows below them. Sample inside the masonry to avoid a cyan fringe.
 for(const [u,rows] of [[1166,[[480,1],[483,4],[485,4],[485,3],[501,3]]],
  [1248,[[472,7],[475,7],[475,5.5],[488,5.5]]]]){
  const d=depth(u)+.6
  grid('print',1,rows.length-1,(s,t,i,j)=>{
   const [h,w]=rows[j],x=u+(2*s-1)*w
   return p(x,h-.168*(x-u),d,u+(x-u)*.55,u===1166?486+t*9:476+t*5,.88)
  })
 }
}
// The lower flight divides at the landing. 1528 shows the openings through
// both balustrades, 0573 gives the bends and lamp positions in the square.
// Keep the walls vertical and the coping horizontal through each turn.
function terraces(landing,depth,azalea){
 const walk=landing+12*.167,upper=13.36
 function flight(l,r,d,b,n){
  for(let i=0;i<n;i++){
   const h=b+i*.167,z=d+.378*i
   const profile=[[h,z,.26],[h+.125,z,.39],[h+.14,z-.023,.44],
    [h+.164,z-.023,.77],[h+.167,z,.65],[h+.167,z+.378,.4]]
   grid('treads',4,profile.length-1,(s,t,k,j)=>{
    const [y,p,m]=profile[j],x=mix(l,r,s)
    return v(x,y,p,x/1.2+i*.37,t,m*(.66+.14*cos(2.7*x+i*.52)))
   })
  }
  // Close each exposed side down to its landing and cap the sloping cheek.
  for(const x of [l,r]){
   const profile=[[-.135,null,.37],[-.135,-.12,.64],[-.17,-.105,.48],
    [-.17,-.025,.85],[-.15,0,1.1],[.15,0,1.1],[.17,-.025,.83],
    [.17,-.105,.51],[.135,-.12,.7],[.135,null,.36]]
   grid('treads',1,profile.length-1,(s,t,i,j)=>{
    const [w,h,m]=profile[j],z=d+n*.378*s
    return v(x+w,h===null?b-.04:b+.42+s*n*.167+h,z,z*.68,t,m*.81)
   })
   for(const i of [0,1]){
    const z=d+n*.378*i
    grid('treads',1,1,(s,t)=>v(x+.27*s-.135,mix(b-.04,b+.42+i*n*.167,t),z,s*.22,t,.53))
   }
  }
 }
 const run=depth+.54,back=run+12*.378
 flight(-2.36,1.72,run,landing,12)
 flight(15.42,19.4,run,landing,12)
 grid('treads',1,1,(s,t)=>v(mix(-3,20,s),walk,mix(back,56,t),s*17,t,.46))
 // Small side flights continue up behind the lower parapet.
 for(const [l,r] of [[.55,4.3],[14.1,18.3]]){
  flight(l,r,back+1,walk,16)
  const end=back+1+16*.378,level=walk+16*.167
  grid('treads',1,1,(s,t)=>v(mix(l,r,s),level,mix(end,56,t),s*3,t,.46))
  for(const x of [l,r])wall('treads',x,end,x,56,0,6,0,1,level,.38,walk)
 }
 const stone=[.97,1.06,1.18],rose=[.79,.626,.558]
 function span(a,b,foot,h,bays,posts,lit){
  const {width,pos}=shopfront(a,b)
  const tone=(color,m)=>color.map(c=>c*m*lit)
  // Solid travertine courses. Close the returns at each change of direction.
  function block(l,r,y,H,front,rear,c=stone){
   const face=(i,j,k,m)=>v(...pos(i?r:l,j?H:y,k?rear:front),
     (i?r:l)*.61+.37*y+k*.2,(j?H:y)+k*.13,tone(c,m))
   for(const side of [0,1]){
    const at=(i,j,k)=>face(i,j,k,side?.54:.86)
    quad('treads',at(0,0,side),at(1,0,side),at(1,1,side),at(0,1,side))
    quad('treads',at(side,0,0),at(side,0,1),at(side,1,1),at(side,1,0))
    const plane=(i,k)=>face(i,side,k,side?1.38:.39)
    quad('treads',plane(0,0),plane(1,0),plane(1,1),plane(0,1))
   }
  }
  block(0,width,foot,h,0,-.41)
  // Recessed terracotta panels separated by ashlar pilasters.
  const pitch=width/bays
  for(let j=0;j<bays;j++){
   const l=j*pitch,r=l+pitch
   block(l+.19,r-.19,foot+.1,h-.32,.012,-.01,rose)
   block(l+.15,r-.15,h-.34,h-.28,.056,-.02)
   block(l-.14,l+.14,foot,h-.12,.083,-.09)
  }
  block(width-.14,width+.14,foot,h-.12,.083,-.09)
  block(-.04,width+.04,h-.19,h-.105,.119,-.39)
  block(-.06,width+.06,h-.105,h,.181,-.46)
  if(!posts)return
  block(-.03,width+.03,h,h+.146,.08,-.33)
  block(-.04,width+.04,h+.894,h+.946,.087,-.32)
  block(-.05,width+.05,h+.946,h+1.04,.128,-.376)
  // Turned balusters stand clear of the next flight. Real gaps let the
  // stair treads, recessed panels and church move independently behind them.
  const profile=[[h+.14,.101],[h+.205,.103],[h+.232,.068],[h+.32,.046],
   [h+.39,.061],[h+.475,.087],[h+.537,.089],[h+.64,.059],
   [h+.813,.041],[h+.839,.093],[h+.904,.094]]
  for(let j=0;j<posts;j++){
   const x=width*j/posts,n=Math.max(2,Math.round((width/posts-.36)/.238))
   block(x-.165,x+.165,h-.028,h+.966,.109,-.38)
   for(let i=0;i<n;i++){
    const [px,,d]=pos(x+.18+(i+.5)*(width/posts-.36)/n,0,-.114)
    pillar(px,d,profile,'stone',7,.15,.8*lit)
   }
  }
  block(width-.165,width+.165,h-.028,h+.966,.109,-.38)
 }
 // Terrace in front of the church. The two ends step down behind the tree
 // and the convent, with a broad intermediate landing beneath the obelisk.
 const upperWall=[[-4,55.4],[4.5,55.1],[10,54.3],[16,53.4],[22,52.8],[30,54.9]]
 // Bring each deck to the back of its coping. Close the exposed end
 // below the obelisk where the neighbouring terrace drops a course.
 for(let i=1;i<upperWall.length;i++){
  const [x0,z0]=upperWall[i-1],[x1,z1]=upperWall[i]
  const floor=[10.25,11.52,12.43,upper,upper][i-1]
  span(upperWall[i-1],upperWall[i],walk-.1,floor,2,i>=4?2:0,.91)
  grid('treads',1,1,(s,t)=>v(mix(x0,x1,s),floor,mix(mix(z0,z1,s)+.36,67,t),s*5,t,.57))
  if(i>1)wall('treads',x0,z0,x0,67,0,10,0,1,floor,.52,walk)
 }
 grid('treads',1,1,(s,t)=>v(mix(14.5,16,s),upper,mix(56,67,t),s,t,.57))
 wall('treads',14.5,56,16,56,0,1,0,1,upper,.68,12.43)
 wall('treads',14.5,56,14.5,67,0,9,0,1,upper,.48,12.43)
 // The projecting ends are deep enough to see the returns from either
 // side of the fountain. Keep the landing open to the two side flights.
 const lower=[[1.7,back],[1.7,40.1],[4.32,40.58],[4.9,40.1],
  [8.6,39.72],[12.42,39.12],[12.98,39.42],[15.49,38.93],[15.49,back]]
 for(let i=1;i<lower.length;i++){
  const plain=i===1||i===8
  span(lower[i-1],lower[i],landing-.18,walk,1,plain?0:1,plain?.76:.91)
 }
 // Lamp plinths and real pots, all fixed to their own landings.
 for(const [x,z,h,rise] of [[1.02,39.4,landing+1.43,2.5],[4.64,39.62,landing+1.28,2.48],
   [12.71,38.58,landing+1.16,2.48],[15.95,38.2,landing+1.06,2.43]]){
  pillar(x,z,[[landing-.04,.32],[h-.14,.315],[h-.12,.358],[h-.03,.36],[h,.324],[h,0]],'stone',8,.24,.85)
  terraceLamp(x,z,h,rise)
 }
 for(const [x,d,y] of [[-.38,42,walk],[1.29,41.65,walk],[4.79,43.3,walk],
  [11.56,54.25,12.43],[18.02,54.2,upper],[22.45,54.4,upper]])terraceLamp(x,d,y,2.83)
 for(const [x,d,h,k] of [[1.7,40.1,walk,6],[4.32,40.58,walk,3],[8.6,39.72,walk,12],
  [12.42,39.12,walk,5],[15.49,38.93,walk,9],[3.64,55.13,10.25,10],[9.1,54.43,11.52,1],
  [16,53.4,upper,14],[22,52.8,upper,6]]){
  const rail=h===walk||h===upper
  azalea(x,d+.12,h+(rail?1.04:0),k,.58,.43)
 }
 for(let i=0;i<13;i++){
  const x=2.11+1.075*i
  azalea(x,37.82+.33*sin(i*3),landing,(7*i+4)%22,.67+.13*cos(4*i),.6)
 }
}
function scalinata(){
 // Recessed convent, the two belfries and the central bay of Trinità dei Monti.
 // The last window belongs behind the left pier. Keep the ridge behind
 // that corner, with a short plaster return instead of stretching the sash.
 convent()
 trinita()
 obelisk()
 // Cypress silhouette and houses beyond the Keats-Shelley house.
 silhouette('cypress',[[1558,520],[1577,454],[1602,435],[1625,406],[1653,436],[1687,458],[1698,510],[1747,501],[1775,491]],53,656)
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
 wall('treads',-6,35,20,35,0,18,1,0,top-.79,.27)
 for(let side of [-1,1]){
  grid('treads',rows+1,1,(s,r,i)=>{
   const j=min(i,rows)
   let x=side<0?leftEdge(j)-.09:rightEdge(j)+.09
   return v(x,mix(-.12,height(min(rows,j+1)),r),i>rows?41:depth(j)+apron(x,j),s*18,r,.27)
  })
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
 // Centre the west lamp on the coping. Its close halo clears the shutters,
 // with the wider pool of light following the actual wall in the shader.
 terraceLamp(-4.6,26.38,2.735,H(686,26.38)-2.735,1.68)
 terraceLamp(X(1935,26.17),26.17,2.898,H(589,26.17)-2.898)
 // Separate pots and azaleas rising along the side flights and the three
 // central banks. Sample different parts of the original flowers for each.
 const flowers=[[155,88,22,14],[205,220,29,23],[177,157,29,17],[256,66,33,16],[198,46,23,12],[376,112,32,18],[433,53,45,12],[547,189,22,22],[469,135,35,12],[510,157,29,8],[563,111,36,15],[599,168,28,12],[688,120,27,12],[703,145,24,17],[665,209,41,18],[748,149,25,15],[985,173,24,15],[664,241,19,17],[942,192,24,24],[870,174,29,14],[397,72,32,14],[444,61,40,10],[216,228,28,17]]
 let seed=576
 function rand(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 function azalea(x,d,b,k,r=.55,h=.54){
  const pot=[[b,.171,.22],[b+.023,.181,.38],[b+.047,.184,.58],[b+h*.79,.278,.81],[b+h*.8,.30,.69],[b+h*.86,.316,.99],[b+h,.306,.89],[b+h,.016,.27]]
  grid('stone',12,pot.length-1,(s,t,i,j)=>{
   const a=TAU*s,[y,rad,m]=pot[j],l=(.69+.16*cos(a-.31))*m
   return v(x+rad*sin(a),y,d+rad*cos(a),s,t,[.79*l,.395*l,.285*l])
  })
  const [u,cy,rx,ry]=flowers[k],w=cy+239,tilt=rand()*.58-.29,phase=rand()*6.28,tint=rand()*.24,fall=rand()*.18
  // Alternate spreading and upright crowns. The flower trusses follow
  // the same lean as the foliage, leaving the pots seated on each tread.
  const span=r*(.93+.16*cos(phase)),rise=r*(.95-.17*cos(phase)),lean=r*.72*tilt
  const crown=(sx,sy,sz,tx,ty,light)=>v(x+span*sx+lean*(sy+.45),b+h+r*.23+rise*sy,d+r*sz,tx,ty,light)
  grid('leaf',16,8,(s,t)=>{
   let a=s*TAU+tilt,e=t*PI
   let m=.958+.046*sin(5*a+phase+2*e)+.045*cos(9*a+5*e+phase)+.041*sin(e*11+3*a)
   const sx=sin(e)*sin(a),y=cos(e),z=-cos(a)*sin(e)
   const l=.88+.39*y-.02*z+.061*sin(a*6+e*3)
   return crown(sx*m,.69*y*m,z*.91*m,u+rx*(sx+.3*z),w-ry*(y+.14*z),[l,l*(.83+tint),l*(.87+fall)])
  })
  // Irregular protruding flower trusses, shaded underneath the leaves.
  for(let i=0;i<32;i++){
    let a=i*2.39996+phase,e=.27+1.72*rand(),r1=.112+.19*rand()
    const sx=cos(a)*sin(e),sy=cos(e),sz=sin(a)*sin(e)
    const px=sx*.9,py=sy*.669,pd=sz*.839
    let l=.97+sy*.32-rand()*.14,ax=u+(rand()-.5)*rx*.51,ay=w+(rand()-.5)*ry*.51
    let point=(c,y,z)=>crown(px+c*r1,py+y*r1*.79,pd+z*r1,ax+rx*.58*(c+.24*z),ay-ry*.62*(y+.31*z),[l*(1+.24*y),l*(.87+tint+.2*y),l*(.93+.2*y)])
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
   // Each riser ends at height(j+1). Centre the foot on its own tread.
   azalea(x,depth(j)+.19,height(j+1),k,.51+rand()*.16,.48+.17*rand())
   if(offset===6||offset===12||offset===3&&i>=6){
    azalea(x+(offset===12?-.95:1.02),depth(j+1)+.19,height(j+2),(k+3)%flowers.length,.45+.16*rand(),.46+.17*rand())
   }
  }
 }
 for(const [x,d,y,k,r] of [[-7.78,21.05,.336,20,.48],[-4.45,24.48,.604,2,.46],[12.52,24.48,.604,17,.68],[16.38,24.48,.604,16,.55],[8.1,36.65,top,10,.84],[7,36.69,top,0,.87],[2.54,36.6,top,5,.87]]){
  azalea(x,d,y,k,r)
 }
 terraces(top,end,azalea)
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
  if(k==='print'||k==='flank'){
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
  [7.22,313,613,632,529],[3.96,321,739,653,683],[2.75,326,773,665,744]
 ],1.06,[8.36,7.22])
 // Continue the plaster courses hidden by the flight. These coordinates
 // are from the clear strip between the shutters of the 2240px exposure.
 frontage('steps',inset,face,[
  [2.75,1860,716,1940,698],[-.14,1860,832,1940,819]
 ].map(([h,x,y,X,Y])=>[h,x*1024/2240,y*683/1494,X*1024/2240,Y*683/1494]),1.06,[],{roof:false})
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
 pink.pier(2.21,2.61,0,2.84)
 pink.bay(2.61,3.72,0,2.79,'north',[1291,646,1366,759],.84,.26)
 pink.pier(3.72,w-2.29,0,2.84)
 pink.bay(w-2.29,w-.71,.31,2.46,'condotti',[548,570,604,695],.89)
 pink.pier(w-.71,w,0,2.84)

 // Turn at the tea rooms. Preserve the shop entrance and illuminated sign
 // as a single view above the three stone steps.
 const tea=shopfront(join,corner,2.92,[.69,.443,.342])
 const u=x=>tea.width*(x-59)/(592-59)
 tea.pier(0,u(79),0,2.92)
 tea.bay(u(79),u(117),.6,2.32,'night',[223,307,234,336],.62)
 tea.pier(u(117),u(183),0,2.92)
 tea.bay(u(183),u(223),.6,2.32,'flank',[186,816,218,892],.83)
 tea.pier(u(223),u(258),0,2.92)
 tea.bay(u(258),u(321),0,2.71,'west',[1248,681,1303,784],.77,.23)
 tea.pier(u(321),u(339),0,2.92)
 tea.lintel(0,u(341),2.896,.057,.072)
 tea.lintel(u(244),u(334),2.714,.146,.19)
 tea.lintel(u(241),u(337),2.863,.065,.24)
 // Map 0573 at its native resolution. Continue the wood and plaster
 // behind the projecting canopy and the freestanding flower pot.
 const sx=x=>mix(u(339),u(562),(x-849)/327),sy=y=>mix(2.92,.336,(y-1150)/225)
 const piece=(l,r,top,bottom,rect=[l,top,r,bottom],light=1)=>
  tea.panel('tea',sx(l),sx(r),sy(bottom),sy(top),0,rect,light)
 // Align the landing with the angled threshold so the steps meet the
 // jambs and the planter sits outside the door on the top tread.
 const a=u(335),b=u(586)
 for(let i=0;i<3;i++){
  const z=1.5-i*.28,h=.112*(i+1)
  tea.panel('treads',a,b,0,h,z,[0,0,4,h],.45)
  grid('treads',6,1,(s,t)=>v(...tea.pos(mix(a,b,s),h,mix(z,i===2?0:z-.28,t)),4*s,t,.64))
  for(const x of [a,b])grid('treads',1,1,(s,t)=>
   v(...tea.pos(x,h*t,mix(z,i===2?0:z-.28,s)),s,t,.45))
 }
 tea.pier(u(339),u(562),0,.336)
 tea.pier(u(562),tea.width,0,2.92)
 tea.lintel(u(562),tea.width,2.83,.09,.065)
 // At 1/500s, 0574 resolves the sign and display that clipped in 0573.
 const insert=(l,r,top,bottom,rect)=>tea.panel('teaSign',sx(l),sx(r),sy(bottom),sy(top),0,rect)
 piece(849,1054,1150,1243)
 piece(849,891,1243,1328)
 insert(891,957,1243,1328,[17,333,246,621])
 piece(957,969,1243,1328,[958,1243,967,1276])
 piece(969,1054,1243,1312)
 // Keep the longer exposure's cast shadow and light on the wall.
 // Register the silhouette of the enamel sign to the original moulding.
 // Each row pairs the two outer edges in 0573 (relative to the shop)
 // with the edges of the same feature in the upright 0574 close-up.
 const sign=[
  [391,416,76,527,568,72],[384,424,90,511,593,82],
  [347,462,109,418,673,116],[349,458,130,432,663,151],
  [336,468,137,401,694,159],[336,468,167,401,694,208],
  [339,464,172,411,683,215],[337,460,332,409,682,493]
 ]
 grid('teaSign',1,sign.length-1,(s,t,i,j)=>{
  const [l,r,y,L,R,Y]=sign[j],x=mix(l,r,s)
  return v(...tea.pos(sx((1790+x)*3800/8192),sy((2440+y-4*s)*2535/5464),.017),mix(L,R,s),Y,1.025)
 })
 // Continue the brass sill and stone under the display past the menu
 // board, bin and bollards in the long exposure.
 piece(849,880,1328,1375,[849,1270,880,1328],.76)
 piece(880,969,1328,1375,[916,1328,940,1374],.82)
 tea.lintel(sx(882),sx(963),sy(1328)-.048,.048,.067)
 piece(969,1011,1312,1375,[1061,1312,1027,1375])
 piece(1011,1054,1312,1375,[1027,1312,1061,1375])
 piece(1054,1176,1150,1225)
 piece(1054,1160,1225,1245,[1054,1246,1160,1259],.92)
 piece(1054,1160,1245,1300)
 piece(1054,1092,1300,1375)
 piece(1160,1176,1225,1375,[1092,1247,1076,1375],.89)
 // The real planter covers the right door leaf. Keep the unobstructed
 // bevel and turn it back on itself to finish both lower panels.
 for(const x of [1092,1126]){
  piece(x,x+17,1300,1375,[1092,1300,1104,1375])
  piece(x+17,x+34,1300,1375,[1104,1300,1092,1375])
  tea.panel('tea',sx(x),sx(x+34),sy(1307),sy(1298),.009,[1094,1306,1106,1313],.95)
 }
 const awning=(x,z)=>v(...tea.pos(sx(x),sy(1226)-z*.18,z),mix(1099,1140,(x-1081)/76),1231+z*8,.91)
 quad('tea',awning(1081,0),awning(1157,0),awning(1157,.71),awning(1081,.71))
 tea.panel('iron',sx(1081),sx(1157),sy(1226)-.169,sy(1226)-.127,.71,[0,0,1,1],1.6)
 for(const x of [1083,1155]){
  grid('iron',1,1,(s,t)=>v(...tea.pos(sx(x),sy(1226)-mix(.44,.13,s)+t*.022,.7*s),s,t,1.35))
 }
 // Brass stanchions and the low sweep of each velvet rope.
 const n=4,spacing=(w-.62)/n
 for(let i=0;i<=n;i++){
  const [x,,d]=pink.pos(.31+i*spacing,0,1.26)
  pillar(x,d,[[0,.143],[.035,.143],[.075,.025],[.863,.022],[.889,.06],[.962,.047],[.973,0]],'stone',8,.16,.63)
  if(i===n)break
  grid('iron',10,1,(s,t)=>v(...pink.pos(.31+(i+s)*spacing,.873-.21*sin(PI*s)+.043*t,1.26),s,t,[4.34,1.32,1.6]))
 }
}

// The two oblique frames show only slivers of each shutter. Use a
// straight-on reconstruction for the stair wall, with the actual street
// plaque from 0573. Each ledge, reveal and shutter has a closed return.
function stairFacade(A,B){
 const {pos,width}=shopfront(A,B,2.92,[.59,.392,.32])
 const levels=[[106,10.69],[376,9.35],[566,7.98],[839,6.39],[1006,5.61],
  [1060,5.32],[1266,3.94],[1450,2.35],[1672,-.12]]
 function point(u,y,z,light){
  const s=u/941,h=y===0?mix(H(185,A[1]),H(321,B[1]),s):curve(levels,y)
  return v(...pos(s*width,h,z),u,y,light)
 }
 function panel(left,right,top,bottom,z=0,light=1){
  const face=(d,l)=>[[left,top],[right,top],[right,bottom],[left,bottom]].map(([u,y])=>point(u,y,d,l))
  const outer=face(z,light)
  quad('scalinata',...outer)
  if(!z)return
  const rim=face(0,.5)
  for(let k=0;k<4;k++){
   const n=(k+1)%4
   quad('scalinata',rim[k],rim[n],outer[n],outer[k])
  }
 }
 function strip(top,bottom,sections){
  let x=0
  for(const [end,z,light] of sections){
   panel(x,end,top,bottom,z,light)
   x=end
  }
  if(x<941)panel(x,941,top,bottom)
 }
 panel(0,941,0,106)
 strip(106,376,[[100],[157,.05],[277,-.115,.93],[335,.05],[620],[678,.05],[796,-.115,.93],[855,.05]])
 panel(0,941,376,415,.075)
 panel(0,941,415,566)
 strip(566,839,[[151],[289,-.042],[612],[675,.052],[795,-.125,.93],[864,.052]])
 panel(0,941,839,884,.106)
 panel(0,941,884,966)
 panel(0,941,966,1006,.082)
 panel(0,941,1006,1060)
 strip(1060,1266,[[89],[148,.048],[278,-.13,.93],[339,.048],[617],[676,.048],[796,-.13,.93],[864,.048]])
 panel(0,941,1266,1450)
 panel(0,142,1450,1672)
 panel(142,278,1450,1672,-.083,.93)
 panel(278,941,1450,1466)
 panel(278,684,1466,1559)
 panel(684,813,1466,1559,-.077,.84)
 panel(813,941,1466,1559)
 panel(278,941,1559,1672)
 const plaque=(u,y,px,py)=>{
  const [x,h,d]=point(u,y,.032)
  return v(x,h,d,px*3800/8192,py*2535/5464,1.04)
 }
 quad('tea',plaque(392,1016,3000,2008),plaque(546,1016,3117,2039),
  plaque(546,1098,3117,2124),plaque(392,1098,3000,2096))
}

// Rectify one storey at a time. The side view in the print foreshortens
// the two windows differently. Lay out their jambs in metres first, then
// sample the photographed heads and sills along those same verticals.
// Rows are [height, left pixel y, right pixel y] from the eaves down.
// Each bay has four cuts, the two outer shutters and the two inner jambs.
function teaFacade(A,B,centres,columns,rows,light=1){
 const {width,pos,lintel}=shopfront(A,B,2.92,[.59,.392,.32].map(c=>c*light))
 const xs=[0,...centres.flatMap(t=>[-.75,-.405,.405,.75].map(dx=>width*t+dx)),width]
 const last=columns.length-1
 const levels=rows.map(([h,left,right])=>columns.map((u,i)=>{
  const x=xs[i],d=pos(x,0)[2]
  const y=mix(left,right,(u-columns[0])/(columns[last]-columns[0]))
  return [x,h??mix(H(left,A[1]),H(right,B[1]),x/width),u,y,d]
 }))
 for(let j=1;j<levels.length;j++)for(let i=1;i<xs.length;i++){
  const opening=j===2||j===4||j===6
  const recess=opening&&i%4===3
  const shutter=opening&&i%2===0
  const corners=[levels[j-1][i-1],levels[j-1][i],levels[j][i],levels[j][i-1]]
  const points=(z,l)=>corners.map(([x,h,u,y,d])=>v(...pos(x,h,z),u,y,l*light,d))
  if(!recess&&!shutter){quad('flank',...points(0,1));continue}
  const depth=recess?-.14:.046
  quad('flank',...points(depth,recess?.92:1))
  // Closed returns shade the reveals when the camera moves past the corner.
  const rim=points(0,.62),inside=points(depth,recess?.37:.79)
  for(let k=0;k<4;k++){
   const n=(k+1)%4
   quad('flank',rim[k],rim[n],inside[n],inside[k])
  }
  const sill=rows[j][0]
  if(recess)lintel(xs[i-1]-.08,xs[i]+.08,sill-.049,.049,.088)
 }
 lintel(0,width,6.245,.07,.068)
 lintel(0,width,5.735,.038,.042)
 const base=rows.at(-1)[0]
 if(base>3)teaBase(A,B,base,light)
}

function teaBase(A,B,base,light){
 // Continue the courses hidden by the steps and flower pots to the
 // pavement with the same joint spacing as the opposite retaining wall.
 const {width,pos,lintel}=shopfront(A,B,base,[.59,.465,.38])
 const count=Math.round(base/.36)
 for(let j=0;j<count;j++){
  const top=base*(j+1)/count
  const lum=light*(.48+.24*smooth(0,base,top)+.034*cos(j*31))
  grid('treads',1,2,(s,t,i,k)=>{
   const y=k===2?top:k===1?top-.014:base*j/count
   const l=k===2?lum*.72:lum
   return v(...pos(s*width,y),s*width*.94+.5*j,y,[l,l*.85,l*.72])
  })
 }
 lintel(0,width,base-.081,.081,.094)
}

function babington(){
 // The pink palazzo is visible in both 0561 and the uncropped 0573.
 // Trace it once, following the balcony ledges all the way to the corner.
 const left=[-24.6,27.8],join=[-18.42,26.5],corner=[X(594,21.35),21.35]
 frontage('flank',left,join,[
  [13.24,-178,283,83,199],[10.82,-184,389,73,325],
  [8.74,-192,511,71,454],[6.29,-199,634,65,602],
  [3.26,-203,786,60,766],[2.84,-203,798,60,787]
 ],1,[10.82,6.29],{roof:false})
 balustrade([-24.49,27.82],[-18.47,26.62],13.21,3)
 // The party wall sits behind the lower eaves of the teahouse.
 wall('wide',...join,X(312,28.65),28.65,132,161,94,116,13.65,.87,10.12)
 teaFacade(join,corner,[.095,.3,.5,.7,.9],
  [66,78,92,119,135,178,197,224,241,264,282,313,329,
   362,381,416,433,489,506,546,565,593],[
   [null,326,185],[10.69,365,244],[9.35,447,338],[7.98,519,432],
   [6.39,598,532],[5.32,677,613],[3.34,779,739],[2.92,794,774]
  ])
 teaRooms(left,join,corner)
 glow(X(424,21),H(457,21),20.32,3.6,[1,.53,.19],.44)

 const start=CX+join[0]*F/join[1]
 const flank=[[594,185,21.35],[819,321,27.4],[847,313,27.84],[948,404,32.5]]
 const [,drain,step,end]=flank.map(([u,,d])=>[X(u,d),d])
 stairFacade(corner,drain)
 // Both edges of this narrow return meet the sloped gutter.
 quad('flank',p(819,321,27.4),p(847,313,27.84),
  v(step[0],9.35,step[1],847,438,1,step[1]),v(drain[0],9.35,drain[1],819,445,1,drain[1]))
 frontage('flank',drain,step,[
  [9.35,819,445,847,438],[6.39,819,602,847,595],[3.58,819,755,847,748]
 ],.9,[6.29,5.75],{roof:false})
 teaBase(drain,step,3.58,1)
 pillar(drain[0]+.072,drain[1]-.04,[[.05,.054],[H(321,drain[1]),.054]],'iron',10,.13,1.4)
 const upper=[847,863,871,887,896,911,917,931,939,946]
 const storeys=[[null,313,404],[10.69,358,455],[9.35,438,516],[7.98,520,583],
  [6.39,595,646],[5.32,665,700],[3.94,746,759]]
 teaFacade(step,end,[.275,.74],upper,storeys)
 // Beyond the last drainpipe, give each pair of windows its own span.
 const turn=[-1.88,42],mid=[mix(end[0],turn[0],.5),mix(end[1],turn[1],.5)]
 const rear=[[H(404,32.5),313,404],...storeys.slice(1)]
 teaFacade(end,mid,[.26,.74],upper,rear,.81)
 teaFacade(mid,turn,[.26,.74],upper,rear,.74)
 frontage('flank',turn,[2,44],[
  [8.6,945,516,854,461],[5.21,945,640,853,604],[-.12,945,703,852,760]
 ],.67)
 // Frame 0607 looks down onto the same tiled roof from the steps.
 // Follow the gutter around the corner, including its shaded underside.
 const roof='teaRoof'
 const seats=[[start,326,join[1]],...flank,[948,436,32.5]]
 const lip=[[71,312],[595,168],[820,307],[855,296],[960,400],[985,426]]
 const eaves=lip.map(([a,b],i)=>{
  const [u,y,d]=seats[i],f=i===lip.length-1?.5:1
  return [p(a,b,d-.26),p(a,b+2*f,d-.26),p(a,b+6*f,d-.26),p(u,y,d)]
 })
 for(let i=1;i<lip.length;i++){
  // Divide long runs without stretching the individual clay tiles.
  const len=hypot(lip[i][0]-lip[i-1][0],lip[i][1]-lip[i-1][1]),n=Math.ceil(len/178)
  function point(t,j,s){
   const a=eaves[i-1][j],b=eaves[i][j],u=s*len*7.25/n
   return v(mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),
    788+u,[1320,1358,1397,1454][j]+.011*u,[.49,.71,1,.87][j])
  }
  for(let k=0;k<n;k++)grid(roof,1,3,(s,t,m,j)=>point((k+s)/n,j,s))
  for(const s of [0,1])if(i-1+s===0||i-1+s===lip.length-1)
   quad(roof,point(s,0,0),point(s,1,0),point(s,2,.3),point(s,3,1))
 }
 // Two open bays on each face. Turn the piers into the recess, keeping
 // the white sky visible through the daytime openings out of the UVs.
 function loggia(A,B,columns,side){
  const tone=side?[1.04,.62,.47]:[1,.98,1]
  function pt(i,j,depth=0,beam=false){
   const [s,u,a,b]=columns[i]
   const x=mix(A[0],B[0],s),d=1/mix(1/A[1],1/B[1],s)
   const top=mix(A[2],B[2],s),sill=mix(A[3],B[3],s)
   const y=[top,top+9,sill,sill+52][j]
   const light=depth?.34:1
   return v(X(x,d)-(side?depth:0),H(y,d),d+(side?0:depth),
    beam?1140+194*s:u,beam?(j===1?408:462):[a,a+(side?25:64),b,1072][j],
    tone.map(c=>c*light),d)
  }
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
   if(j!==1||i%2===0){
    quad(roof,pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1))
    continue
   }
   const front=[pt(i,1),pt(i+1,1),pt(i+1,2),pt(i,2)]
   const back=[pt(i,1,.32,true),pt(i+1,1,.32,true),pt(i+1,2,.32,true),pt(i,2,.32,true)]
   quad(roof,...back)
   const reveal=(a,s,t)=>v(a[0],a[1],a[2],307+70*t,561+172*s,
    tone.map(c=>c*(t?.14:.52)))
   for(let k=0;k<4;k++){
    const m=(k+1)%4
    quad(roof,reveal(front[k],0,0),reveal(front[m],1,0),
     reveal(back[m],1,1),reveal(back[k],0,1))
   }
  }
 }
 const near=[604,25,166,224],bend=[704,24.55,157,213],far=[829,28.4,261,299]
 loggia(near,bend,[[0,1028,282,699],[.24,1116,295,702],[.46,1418,302,713],
  [.62,1535,313,724],[.81,1840,327,741],[1,1957,334,754]],false)
 loggia(bend,far,[[0,967,372,702],[.115,920,378,710],[.397,611,427,752],
  [.51,549,442,760],[.82,280,488,803],[1,214,498,815]],true)
 const peak=p(640,138,24.8,1490,77),right=p(704,157,24.55,1957,334)
 tri(roof,p(604,166,25,1028,282),peak,right)
 tri(roof,peak,right,p(719,159,24.35,1990,341))
 quad(roof,right,p(719,159,24.35,1988,338),p(848,275,28.6,2035,387),p(829,261,28.4,1955,369))
 quad(roof,p(640,138,24.8,1444,74,.57),p(719,159,24.35,812,330,.51),
  p(848,275,28.6,147,483,.43),p(775,234,29,665,264,.5))
 quad(roof,p(719,159,24.35,824,331),p(848,275,28.6,211,480),
  p(848,278,28.6,211,496),p(719,166,24.35,824,357))
 // One stack has a tiled cap and vents. Its neighbour has a stone pyramid.
 function chimney(x,y,w,d,tile){
  const corners=[[0,0],[.82,0],[.82,.5],[0,.5]]
  function point(i,t,u,b,l){
   const [a,z]=corners[i%4]
   return v(X(x+w*a,d),H(y+w*t,d),d+w*z*d/F,u,b,l)
  }
  for(let i=0;i<4;i++){
   const [left,right]=tile?(i%2?[315,359]:[378,685]):[77,236]
   const shade=i?.61:.86
   const rim=tile?.27:.35
   const under=tile?1304:1266
   quad(roof,point(i,rim,left,under,shade),point(i+1,rim,right,under,shade),
    point(i+1,1.42,right,1479,shade),point(i,1.42,left,1479,shade))
   const apex=d+w*.25*d/F
   if(!tile){
    tri(roof,point(i,rim,89,1248,shade),point(i+1,rim,230,1248,shade),
     p(x+w*.43,y,apex,163,1158,.83))
   }else if(i%2){
    tri(roof,point(i,rim,313,1286,.64),point(i+1,rim,365,1286,.64),
     p(x+w*(i===1?.95:.23),y+w*(i===1?.21:0),apex,335,1237,.74))
   }else{
    const ridge=s=>p(x+w*(.23+.72*s),y+w*.21*s,apex,374+310*s,1196,.74)
    quad(roof,ridge(i/2),ridge(1-i/2),point(i+1,rim,right,1298,.62),point(i,rim,left,1298,.62))
   }
  }
 }
 chimney(319,225,34,24,true)
 chimney(462,183,36,23,true)
 chimney(574,149,28,22.2,false)
 chimney(869,300,30,29.6,false)
}

function streets(){
 northEnd()
 babington()
 keatsHouse()
 // Far houses on the hill appear through the gap to the right of the church.
 frontage('steps',[21.25,51.5],[18.57,36],[
  [11.5,506,243,581,261],[8.45,506,267,581,277],[-.12,506,313,581,311]
 ],.88,[8.45])
 wall('steps',21.25,51.5,36,51.5,462,565,245,315,13.41,.87)
 // Continue the small shuttered windows in the gap behind the cypress.
 frontage('print',[25.7,54],[37.5,54],[
  [16.6,1021,531,1256,491],[13.9,1021,563,1256,524],[-.12,1021,633,1256,591]
 ],.81,[13.9],{stepStart:true})
 wall('steps',18.57,36,25,36,684,724,203,326,17.65,.68)

 // Retaining wall below the right flight.
 {
  const [x1,d1,x2,d2,h,light]=[18.98,21.63,18.98,29.45,1.52,.92]
  const n=Math.round(h/.364)
  for(let j=0;j<n;j++){
   const a=mix(0,h,j/n),b=mix(0,h,(j+1)/n)
   const dx=-.09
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
  side:T.DoubleSide,depthWrite:false,uniforms:{clouds:{value:tex.sky}},
  vertexShader:`varying vec3 pt;
  void main(){
   vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
   vec3 ray=vec3((position.xy+projectionMatrix[2].xy)/focal,-1.);
   pt=transpose(mat3(viewMatrix))*ray;
   gl_Position=vec4(position.xy,1.,1.);
  }`,
  fragmentShader:`varying vec3 pt;uniform sampler2D clouds;
  void main(){
   vec3 r=normalize(pt);
   float h=max(0.,r.y);
   // A fixed horizon for both camera passes. Crossfade the ends of the
   // cloud plate over the side streets and converge to one colour overhead.
   float angle=atan(r.x,-r.z);
   float u=fract(.54+angle*.47746483);
   float v=clamp(1.66*h*h+.024*sin(5.*angle)+.054*(1.+r.z),.003,.997);
   vec3 a=textureLod(clouds,vec2(.86*u,v),0.).rgb;
   vec3 b=textureLod(clouds,vec2(.86*u+.86,v),0.).rgb;
   vec3 sky=mix(b,a,smoothstep(0.,.16,u));
   sky=sky*vec3(.58,1.,.98)+vec3(.002,.041,.017);
   sky=mix(sky,vec3(.016,.14,.32),smoothstep(.59,.82,h));
   gl_FragColor=vec4(sky,1.);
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
   float depth=dot(p-vec2(-24.6,27.8),vec2(-.206,-.979));
   if(p.x> -24.6)row=abs(depth);
   if(p.x> -18.42)row=abs(dot(p-vec2(-18.42,26.5),vec2(-.408,-.913)));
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
     // Panning left or up exposes the darker corner of the photographed sky.
     // Let the continuous sky show through the blue, keeping the roof,
     // finial and aerial opaque. Leave the straight-ahead print untouched.
     float turn=smoothstep(0.,.28,max(viewMatrix[0].z,-viewMatrix[1].z));
     float corner=(1.-smoothstep(75.,580.,p.x))*(1.-smoothstep(250.,320.,p.y));
     float blue=smoothstep(.35,.58,col.b-col.r)*smoothstep(.18,.365,col.g-col.r);
     a*=1.-turn*corner*blue;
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
