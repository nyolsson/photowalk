'use strict'
// El Retiro, Madrid. The near lamp and each barrier foot are aligned
// to the final photograph. Other camera views fill in the canopy and verges.
window.makePark=function({T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse}){
const {sin,cos,sqrt,pow,PI,min,max,abs,hypot}=Math,TAU=2*PI
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>min(b,max(a,x))
const raining={value:0},obstacles=[]
function v(x,h,d,u=0,y=0,l=1,q=1){return [x,h,d,u,y,l,q]}
const row=(x,d)=>Math.floor(d/18)
const {tri,quad,grid,build}=window.walkGeometry(eye,{bark:row,foliage:row})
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
let seed=1754
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const vertex=`
attribute vec3 uvq,light;
varying vec3 q,l,pt;
uniform float tm;
void main(){
 q=uvq;l=light;pt=position;
 #ifdef MAT_foliage
  pt.x+=.022*sin(.81*tm+position.z*.85+position.x*.52)*uvq.y;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
}`

// Sky seen through the photographed leaves uses exactly the same light as
// the open sky. Apply the rain grade once, at the end of each shader.
const skyColor=`
vec3 skyColor(vec3 r){
    float h=smoothstep(-.016,.748,r.y);
    float a=distance(r,normalize(vec3(-.0496,.10735,-1.)));
    vec3 sky=mix(vec3(.951,.803,.677),vec3(.494,.612,.741),pow(h,.64));
    sky=mix(sky,vec3(.984,.726,.435),.81*exp(-a*3.21));
    sky+=exp(-a*8.)*vec3(.99,.69,.59);
    sky=mix(vec3(.221,.217,.19),sky,smoothstep(-.057,.021,r.y));
    return sky;
}
`
const fragment=`
${skyColor}
uniform sampler2D frame,wide,trees,emptyPath,leaves,fountain;
uniform float tm,rain;
varying vec3 q,l,pt;
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 t=fract(p),i=floor(p);
 t=t*t*(3.-2.*t);
 return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),
            mix(hash(i+vec2(0,1)),hash(i+vec2(1)),t.x),t.y);
}
vec2 fold(vec2 p){return 1.-abs(mod(p,2.)-1.);}
vec3 shot(vec2 p){return texture2D(frame,vec2(p.x/1140.,1.-p.y/760.1)).rgb;}
float shade(vec2 a){
 // Low sunlight is broken by the overhanging branches. Shadows stretch
 // back along the path from their casting objects.
 float w=a.x+.052*a.y;
 vec2 p=vec2(w*.83,a.y*.19);
 float tree=noise(p)+.48*noise(p*3.5)+.26*noise(p*10.);
 float outlying=smoothstep(.08,3.5,a.x)+smoothstep(6.,12.,-a.x);
 return mix(.16,1.,smoothstep(.365,1.06,tree+.27-.67*outlying))*(1.-.81*outlying);
}
void main(){
 vec2 uv=q.xy/q.z;
 vec2 a=vec2(pt.x,-pt.z);
 float x=a.x,d=a.y,h=pt.y+1.41;
 float len=distance(pt,cameraPosition);
 vec3 ray=(pt-cameraPosition)/max(.001,len);
 vec3 sun=normalize(vec3(-.0496,.10735,-1.));
 float angle=distance(ray,sun);
 float halo=exp(-angle*8.);
 vec3 c=l;
 #ifdef MAT_contact
  gl_FragColor=vec4(.046,.052,.069,l.r*(1.-smoothstep(.11,1.,length(uv)))*exp(-.029*len));return;
 #endif
 #ifdef MAT_floor
  vec2 warp=vec2(noise(a*.43),noise(a.yx*.64));
  vec2 t=a+.185*warp;
  vec3 textureA=shot(vec2(197.,545.)+vec2(302.,123.)*fold(t*vec2(.37,.237)+.03));
  vec3 textureB=texture2D(emptyPath,vec2(.018,.022)+vec2(.35,.17)*fold(vec2(dot(t,vec2(.53,.18)),dot(t,vec2(-.16,.36))))).rgb;
  float sand=dot(textureA,vec3(.38,.46,.16))*.56+dot(textureB,vec3(.3,.5,.2))*.44;
  sand*=1.+(noise(a*52.)-.51)*.29+(noise(a*153.)-.51)*.22;
  sand*=mix(.84,1.,smoothstep(-.33,-.051,ray.y));
  float patches=noise(a*.54)*.26+noise(a.yx*vec2(.124,.37))*.34;
  float clods=smoothstep(.68,.85,noise(a*8.)*.55+.45*noise(a*1.34));
  float sunlit=shade(a)*(1.-.29*clods);
  float rim=.46+.022*d;
  float edge=x-rim+(noise(a*21.)-.5)*.079+(noise(a*5.)-.5)*.104;
  float falloff=0.;
  float sep=16.85,behind=mod(11.08-d,sep);
  float key=11.08-d-behind;
  float projection=x-.317+.0038*key-.0496*behind;
  float width=.065+.077*(1.-smoothstep(0.,10.8,behind));
  falloff+=.79*(1.-smoothstep(width,width+.025+.007*behind,abs(projection)));
  // Shafts from lamps farther down, and shadows of the guard rails.
  falloff+=.63*(1.-smoothstep(.068,.198,abs(projection-.90)));
  float strip=abs(x+5.48-.26);
  falloff+=.61*(1.-smoothstep(.209,.326,strip));
  falloff+=.42*(1.-smoothstep(.014,.045,abs(fract((d-14.39-20.15*(x+5.48))/2.58)-.5)))*(1.-step(.54,strip));
  float sx=(x+.427)-.048*(21.8-d);
  falloff+=.66*(1.-smoothstep(.3,.53,abs(sx)))*smoothstep(17.5,18.2,d)*(1.-smoothstep(21.7,21.81,d));
  sunlit*=1.-clamp(falloff,0.,.94);
  float glint=pow(max(0.,dot(ray,reflect(sun,vec3(0.,1.,0.)))),18.);
  vec3 dusk=vec3(.411,.447,.514)*sand+.012;
  vec3 amber=vec3(1.18,.83,.633)*sand+vec3(.112,.071,.042)*(glint+.18);
  c=mix(dusk,amber,sunlit)*(.71+patches);
  if(x< -5.51)c=mix(c,vec3(.316,.297,.296)*(.39+1.32*sand+.22*warp.y),.51);
  if(edge>0.||x< -11.7){
   c=(.036+textureB*.27)*vec3(.67,.72,.81)*(.61+patches)+.48*sunlit*amber;
   if(edge<.502+.013*d&&x>0.){
    float slot=abs(fract(d*2.)-.5);
    c=mix(vec3(.21,.196,.202),vec3(.64,.585,.508),sunlit*.8)*(.51+sand+.04*noise(a*73.));
    c+=vec3(.52,.315,.142)*pow(glint,7.)*(.17+sunlit)*smoothstep(.33,.61,warp.x);
    c*=.69+.31*smoothstep(.0,.019,slot);
    c+=vec3(.62,.47,.21)*(1.-smoothstep(.025,.058,edge))*glint;
   }
  }
  // Recess beside the first lamp and the rectangular utility cover.
  vec2 cover=abs(a-vec2(-.289,10.005));
  float pit=max(cover.x-.596,cover.y-.406);
  c*=.48+.52*smoothstep(-.046,.04,pit+.09*noise(a*10.));
  vec2 lid=abs(a-vec2(-.048,9.905));
  if(max(lid.x-.301,lid.y-.225)<0.)c=(.47+sand)*vec3(.375,.33,.26)*(.76+.68*glint);
 #endif

 #ifdef MAT_bark
  vec2 v=vec2(uv.x*30.+d*.65,h*1.42);
  float ridge=noise(v+noise(v*.523)*2.)*.48+.34*noise(3.*v)+noise(13.*v)*.18;
  vec3 pat=texture2D(wide,vec2(.007,.554)+vec2(.206,.28)*fold(v*vec2(.039,.12))).rgb;
  c=l*(.231+ridge*1.22)+pat*.27;
  c+=vec3(.221,.096,.036)*smoothstep(.62,.79,noise(a*.52+h*.53)+.07*ridge)*.85;
  c*=.77+.23*smoothstep(0.,.38,h);
 #endif
 #ifdef MAT_foliage
  vec2 b=uv;
  float r=length((uv-.5)*vec2(1.13,1.13));
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  if(r>.603)discard;
  float rim=noise(uv*17.)+.44*noise(uv*51.);
  float tips=noise(uv*117.)+.42*noise(uv*231.)-.71;
  if(r>.474+.146*(rim-.65)+.061*tips||(r>.332&&rim+.38*tips<.36))discard;
  float k=l.b;
  vec3 leaf;
  if(k<.34){
   vec2 scale=vec2(.406,-.263);
   leaf=textureGrad(leaves,vec2(.59,.909)+scale*b,scale*dx,scale*dy).rgb;
  }else if(k<.67){
   vec2 scale=vec2(-.324,-.293);
   leaf=textureGrad(fountain,vec2(.999,.983)+scale*b,scale*dx,scale*dy).rgb;
  }else{
   vec2 scale=vec2(.313,-.315);
   leaf=textureGrad(wide,vec2(.682,.999)+scale*b,scale*dx,scale*dy).rgb;
  }
  if(leaf.b>.48+rim*.074)discard;
  float edge=smoothstep(.166,.62,r+rim*.085);
  float key=dot(leaf,vec3(.34,.54,.12));
  if(r>.332&&rim+.38*tips<.36+key*.52)discard;
  c=leaf*vec3(.308,.399,.36)*l.r+vec3(.041,.061,.057)*l.g;
  c+=vec3(.285,.116,.027)*pow(key,.72)*edge*l.r;
  c*=.8+.22*noise(a*.57+pt.y*.65);
 #endif
 #ifdef MAT_hedge
  // Break the exposed upper edge of the understory between trunks.
  if(h>3.){
   vec2 p=vec2((d+x)*.63,h);
   if(h>3.+3.1*noise(p*.48)+1.35*noise(p*3.8)+noise(p*12.))discard;
  }
  vec2 f=vec2(d+x*.67,h);
  // Use the shaded understory from the second exposure, above the
  // construction fence. Offset each section to break the repeated horizon.
  vec2 wood=fold(vec2(f.x*.069+.013*noise(f),h*.124));
  vec3 b=texture2D(trees,vec2(.826,.271)+wood*vec2(.162,.42)).rgb;
  float flake=noise(f*8.)*.55+noise(f*27.)*.45;
  c=l*(.22+.88*flake)*smoothstep(-.26,.92,h)+b*vec3(.51,.55,.39);
  if(h<1.3)c*=.84+.6*noise(f*68.);
 #endif
 #ifdef MAT_iron
  float k=uv.x*6.2832;
  float rim=pow(abs(sin(k+.094)),23.);
  c=l*(.89+.17*noise(a*91.+h*65.));
  c+=vec3(.286,.15,.064)*rim*(.19+.81*smoothstep(-.75,.6,cos(k)));
 #endif
 #ifdef MAT_glass
  vec2 r=vec2(uv.x*56.,uv.y*26.);
  float mesh=abs(cos(r.x+r.y)+cos(r.x-r.y));
  c=l*(.67+.23*smoothstep(.23,.49,mesh)+.19*noise(uv*32.));
 #endif
 #ifdef MAT_gold
  float light=pow(max(0.,sin(6.283*uv.x+.15)),4.);
  c=l*(.44+light*1.41)*(.93+.17*noise(a*31.+h*26.));
  c+=vec3(.652,.445,.235)*pow(light,4.)*(.21+.79*smoothstep(.88,1.16,h));
 #endif
 #ifdef MAT_stone
  float bed=fract((h-.001)/.095);
  c=l*(.81+.18*noise(uv*58.)+.16*noise(uv*24.));
  c*=.68+.32*smoothstep(.0,.13,bed);
  c*=.6+.44*smoothstep(0.,.31,h);
 #endif
 #ifdef MAT_boards
  c=l*(.54+.45*noise(uv*vec2(152.,1.7))+.27*noise(uv*vec2(61.,2.47)));
 #endif
 #ifdef MAT_leaf
  c=l*(.38+.75*shade(a))*(.56+.56*noise(a*37.));
 #endif
 #ifdef MAT_end
  vec3 view=shot(vec2(545.+uv.x*309.,197.+uv.y*167.));
  c=view;
 #endif
 #if defined(MAT_grove) || defined(MAT_basin)
  vec3 photo=texture2D(fountain,vec2(uv.x/1140.,1.-uv.y/1709.)).rgb;
  c=photo;
  #ifdef MAT_grove
   // The second exposure has an almost white sky. Recover fine leaf
   // coverage from blue, retaining highlights on the warm autumn leaves.
   float coverage=1.-smoothstep(.23,.965,photo.b);
   if(coverage<.008)discard;
   c=max(vec3(.012),photo-(1.-coverage)*vec3(.99,.989,.987))/max(.01,coverage);
   c*=l.r;
  #endif
 #endif
 // Extinction by distance and a second, much warmer, backlit haze.
 float scatter=1.-exp(-len*.018);
 vec3 ambient=mix(vec3(.145,.151,.14),vec3(.405,.358,.299),smoothstep(-.18,.06,ray.y));
 float across=abs(ray.x+.053-.282*(.107-ray.y));
 float beam=1.-smoothstep(.025,.181,across);
 float gold=exp(-angle*6.34)*(.126+.954*beam);
 float glow=1.-exp(-len*.037);
 vec3 fog=vec3(1.,.583,.218);
 #if defined(MAT_foliage) || defined(MAT_boards) || defined(MAT_bark) || defined(MAT_hedge)
  c=c*vec3(.646,.704,.778)+vec3(.011,.027,.035);
 #endif
 c=mix(c,ambient,scatter*.511);
 c=mix(c,fog,clamp(gold*glow*1.39,0.,.777));
 c+=vec3(.342,.174,.062)*halo*glow*(.173+.849*beam);
 #ifdef MAT_end
  // Let the sunlit end dissolve into the same atmosphere.
  float edge=min(uv.x,1.-uv.x);
  c=mix(skyColor(ray),mix(c,view,.68),smoothstep(0.,.16,min(edge,uv.y)));
 #endif
 #ifdef MAT_basin
  c=mix(c,photo,.27);
 #endif
 float flare=exp(-angle*36.)+exp(-angle*2.7)*.029;
 float filterLight=smoothstep(1.5,16.,len);
 #if defined(MAT_foliage) || defined(MAT_end)
  filterLight=mix(filterLight,1.,.76);
 #endif
 c+=filterLight*(vec3(.877,.484,.182)*flare+vec3(.879,.92,1.)*exp(-angle*54.));
 c=mix(c,vec3(.99,.993,.986),filterLight*(1.-smoothstep(.004,.009,angle)));
 c=mix(c,c*vec3(.68,.784,.91)+.023,rain*.76);
 float opacity=1.;
 #ifdef MAT_grove
  // See the next tree through the gaps in the near one.
  opacity=coverage*l.g;
 #endif
 #ifdef MAT_basin
  // Fade the shadowed understory behind people into the deeper trees.
  // Keep the narrow silhouette of the stone and falling water intact.
  float flank=smoothstep(89.,120.,abs(uv.x-640.));
  float width=mix(5.,96.,flank);
  float fringe=(noise(uv*.057)-.5)*flank;
  opacity=smoothstep(0.,1.,l.r/width*(1.+fringe));
  opacity*=smoothstep(0.,158.,min(uv.x,1140.-uv.x));
 #endif
 gl_FragColor=vec4(c,opacity);
}`

function material(k){
 const transparent=k==='contact'||k==='basin'||k==='grove'
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent,depthWrite:!transparent,
  uniforms:{tm:time,frame:{value:tex.print},wide:{value:tex.wide},trees:{value:tex.trees},emptyPath:{value:tex.clear},leaves:{value:tex.leaf},fountain:{value:tex.fountain},rain:raining},
  defines:{['MAT_'+k]:1},vertexShader:vertex,fragmentShader:fragment})
 return mat
}


// Gravel, drain, grass beyond the two flanking footways.
plane('floor',-130,130,-144,151,0)
const iron=[.112,.123,.137],bronze=[.55,.325,.173]
function lamp(x,d){
 if(d>0&&d<44&&x>0)obstacles.push([x,d,.435])
 let n=d>46||d< -10||x< -6?8:18
 shadow(x,d,.465,.49,.003,.69)
 const profile=[
  [0,.18],[.028,.18],[.065,.164],[.102,.137],[.14,.136],[.16,.153],[.197,.153,1.18],[.21,.13],
  [.932,.106],[.945,.118],[.976,.118],[.991,.109],[1.011,.09],[1.064,.086],
  [1.116,.112],[1.151,.119],[1.193,.095],[1.209,.08],[1.23,.083],[1.251,.073],
  [3.56,.042],[3.603,.057],[3.615,.072],[3.68,.058],[3.735,.104],[3.81,.105],[3.85,.068],[3.911,.097],[3.921,.218],[3.962,.228]]
 lathe('iron',x,d,profile,iron,n)
 if(n>8){
  for(let j=0;j<12;j++){
   const a=j*TAU/12
   bar([x+.132*cos(a),.215,d+.132*sin(a)],[x+.106*cos(a),.926,d+.106*sin(a)],.0054,tint(iron,.72),4)
  }
 }
 lathe('glass',x,d,[[3.96,.216,.75],[4.25,.299,1],[4.402,.334,.47]],[.624,.538,.433],4)
 for(let j=0;j<4;j++){
  let a=TAU*j/4
  bar([x+.221*cos(a),3.957,d+.221*sin(a)],[x+.343*cos(a),4.407,d+.343*sin(a)],.0175,iron,5)
 }
 lathe('iron',x,d,[[4.375,.337],[4.421,.374],[4.453,.346],[4.475,.292],[4.672,.084],[4.674,.058],[4.702,.065],[4.72,.035],[4.78,.04],[4.856,0]],tint(iron,.94),4)
 if(n>8)lathe('iron',x,d,[[4.695,.068],[4.758,.07],[4.78,.033],[4.936,0]],iron,9)
}
for(let j=-3;j<7;j++){
 lamp(.317+.064*j,11.08+16.85*j)
 lamp(-11.5,9.67+16.85*j)
}
// The yellow crowd barriers are freestanding. The first foot visible
// in the print sits just under the left edge, 14.4 metres ahead.
function barrier(x,d){
 const distance=2.518,end=d+distance
 const rod=(a,h,b,y,r,c=1)=>bar([x,h,a],[x,y,b],r,tint(bronze,c),5,'gold')
 const rail=.024
 for(let side of [0,1]){
  const z=side?end:d,s=side?-1:1
  rod(z,.014,z,1.086,rail)
  rod(z,1.086,z+.022*s,1.143,rail)
  rod(z+.022*s,1.143,z+.071*s,1.17,rail,1.4)
  box('paint',x,.008,z,.495,.018,.051,tint(bronze,.69))
  if(d<48&&d>-12)shadow(x,z,.4,.082,.002,.54)
 }
 rod(d+.064,1.17,end-.064,1.17,rail,1.34)
 rod(d,.506,end,.506,.021,.94)
 for(let j=1;j<15;j++)rod(d+distance*j/15,.507,d+distance*j/15,1.169,.0094,.92)
 if(random()<.23)box('paint',x,.72,d+1.265,.018,.316,.444,[.365,.222,.121])
}
for(let j=-20;j<39;j++)barrier(-5.48+random()*.044,14.36+j*2.58)
function stack(x,d,m){
 if(d<43)obstacles.push([x,d,.713])
 shadow(x,d,.963,.787,.006,.66)
 for(let t=0;t<4;t++){
  const n=1+Math.floor(random()*m)
  for(let j=0;j<n;j++){
   const off=random()*.048-.02
   const stone=tint([.42,.383,.357],.73+random()*.34)
   box('stone',x-.24+(t%2)*.396+off,j*.095+.002,d-.18+.392*(t>>1)+off,.375,.093,.37,stone)
  }
 }
}
stack(-.43,21.8,5);stack(.02,50,7);stack(-.46,59.2,5);stack(-.742,69.4,4)
const steel=[.21,.188,.184]
for(let j=-8;j<=17;j++){
 const z=j*6.517
 const edge=t=>.969+.035*t
 bar([edge(z),.039,z],[edge(z+6.517),.039,z+6.517],.008,steel,5)
}
// A carpet of crisp, curled leaves. Each one has a raised midrib, two
// differently lit sides and its shadow on the gravel beneath.
function leaf(x,d,r){
 const a=TAU*random(),u=r*sin(a),w=r*cos(a),q=.18+random()*.39
 const c=tint(random()<.44?[.596,.303,.131]:[.467,.274,.124],.37+.96*random())
 const point=(f,g,y,b=1)=>v(x+u*f+q*g*w,.011+y*r,d+w*f-q*g*u,0,0,tint(c,b))
 const mid=point(0,0,.28,1.1),tip=point(1,0,.17),end=point(-1,0,.032),a1=point(.12,1,.08,.86),a2=point(-.28,-1,.024,.55)
 quad('leaf',end,a1,tip,mid);quad('leaf',end,mid,tip,a2)
 const sh=(f,g)=>v(x+u*f+q*g*w+.008,.0056,d+w*f-q*g*u-r*.19,0,0,[.11,.083,.069])
 quad('paint',sh(-1,0),sh(.12,1),sh(1,0),sh(-.28,-1))
}
for(let j=0;j<(coarse?1900:2760);j++){
 let d=-11+random()*69,x=random()*13.3-10.5
 if(j%3===1)x=.392+.022*d+random()**2*2.1-.226
 leaf(x,d,.019+random()*.059)
}

// Break up the rows of plane trees with overhanging branches and
// several intersecting planes cut out of the photographed foliage.
function crown(x,h,d,w,H,angle,lean,light,kind=random()){
 const sx=cos(angle)*w,sz=sin(angle)*w
 const tint=[light,.54+.49*random(),kind]
 function corner(s,t){
  return v(x+sx*(s-.5)-sz/w*lean*(t-.5),h+H*(.5-t),d+sz*(s-.5)+sx/w*lean*(t-.5),s,t,tint)
 }
 quad('foliage',corner(0,0),corner(1,0),corner(1,1),corner(0,1))
}
function tree(x,d,r,front){
 const a=random()*.69-.34,b=random()*.93-.46,h=3.8+random()*2.6
 let sign=x>0?-1:1,c=tint([.128,.102,.081],.55+random()*.67),n=front?9:5
 const profile=[[0,1.37],[.27,1.07],[1.55,.96],[h*.73,.796],[h,.68],[h+2.795,.39],[h+5.8,.04]]
 const width=Array.from({length:n},()=>.813+random()*.372)
 grid('bark',n,profile.length-1,(s,t,i,j)=>{
  const [y,size]=profile[j],k=s*TAU,R=r*size*width[i%n]
  return v(x+a*y/h+R*sin(k),y,d+b*y/h+R*cos(k),s,y,tint(c,.86+.33*cos(k+.13)+.08*random()))
 })
 if(front){
  shadow(x,d,.65+r,.76+r,.011,.62)
  for(let i=0;i<5;i++){
   let phi=random()*TAU
   bar([x,.42,d],[x+r*2.28*cos(phi),.03,d+r*2.28*sin(phi)],r*.28,c,5,'bark')
  }
 }
 const count=front?5:3
 for(let j=0;j<count;j++){
  let ang=j*TAU/count+.28*random()
  let spread=2.046+random()*2.2
  let X=x+a+sign*cos(ang)*spread,D=d+b+sin(ang)*spread,Y=h+random()*2.81+.443
  const knot=[mix(x,X,.566),mix(h,Y,.71)+random()*.88-.3,mix(d,D,.55)]
  bar([x+a,h+random()*1.13-.22,d+b],knot,r*.367,c,5,'bark')
  bar(knot,[X,Y+.67,D],r*.171,c,4,'bark')
  if(front)bar(knot,[X+cos(ang+1.9)*1.9,Y+.54,D+1.8*sin(ang+1.9)],r*.108,c,4,'bark')
  const light=.527+random()*.62
  crown(X,Y+1.11,D,5.1+random()*3.44,4.6+random()*2.45,ang+.293,1.1,light)
  if(front){
   crown(X,Y+1.13,D,6.7,4.9,ang+1.82,-1.77,light*.81)
   crown(X,Y+1.25,D,7.04,1.54,ang+.877,7.43,light*.89)
  }
 }
 crown(x+a,h+5.22,d+b,11.6,8.785,random()*2.4,1.05,.58)
}
function protect(x,d,r){
 // Wooden sleeves lashed around the trees on the construction side.
 const wood=[.294,.197,.127],slant=random()*.427-.297
 for(let j=-3;j<=3;j++){
  const a=PI+j*.435,X=x+(r+.086)*cos(a),D=d+(r+.086)*sin(a),top=2.594+.56*random()
  const w=.066+.016*random(),t=tint(wood,.61+.47*random())
  const p=(s,h)=>v(X+w*s*sin(a)+slant*h,h*top,D-w*s*cos(a)-.09*h,w*s,h*top,t)
  quad('boards',p(-1,0),p(1,0),p(1,1),p(-1,1))
  if(j>-3){
   for(let y of [.28,.72])bar([X+cos(a)*.04+slant*y,y*top,D+sin(a)*.04-.09*y],[x+(r+.12)*cos(a-.435)+slant*y,y*top,d+(r+.12)*sin(a-.435)-.09*y],.009,steel,4)
  }
 }
}
for(let s of [1,-1]){
 const edge=s===1?2.53:-12.9
 for(let j=-10;j<22;j++){
  const d=j*5.64+random()*1.72+2.35,x=edge+s*random()*.977,r=.183+random()*.258
  const near=d>-17&&d<65
  tree(x,d,r,near)
  if(s===1&&near)protect(x,d,r)
  tree(x+s*(4+random()*7.28),d-1.7,r*.868,false)
  const f=x+s*4.16
  box('hedge',f,.021,d,1.77,.86+random()*.31,6.87,[.075,.114,.079])
  crown(f,.887,d,9.6,1.76,1.68,.73,.632,.983)
  // Deep wooded background, outside the second row.
  const back=x+s*13.34
  wall('hedge',back,d-5.6,back,d+5.6,0,7.21,[.083,.137,.095])
  crown(back,7.53,d,18.1,12.53,1.56,-2.,.801,.842)
 }
}
// The path continues past the walkable section, fading into the dust.
wall('end',-19.67,136,4.1,136,0,11.2,1,[0,0,1,1])
// Looking back toward the fountain, project the second exposure onto
// the rim, visitors, falling water and upper bowl at separate distances.
// Source coordinates are pixels in the 1140 x 1709 portrait. Preserve
// alignment at the original viewpoint as the path opens out behind it.
function fountainPoint(u,y,depth,margin){
 const scale=depth/78
 return v((17-u*36/1140)*scale,eye+((1016-y)*.0316-eye)*scale,-depth,u,y,margin)
}
const outline=[
 [0,731],[96,722],[215,761],[325,766],[465,748],[541,765],
 [548,794],[558,790],[584,786],[591,698],[604,692],[623,690],
 [630,658],[640,650],[650,664],[655,691],[673,694],[687,704],
 [695,787],[721,790],[730,798],[735,765],[845,726],[994,760],[1140,722]
]
grid('basin',outline.length-1,12,(s,t,i)=>{
 const [u,top]=outline[i],y=mix(top,1035,t)
 const lip=Math.sqrt(max(0,1-((u-640)/308)**2))
 const front=78-5.3*lip
 const depth=mix(78-1.4*lip,front,clamp((y-903)/54))
 return fountainPoint(u,y,depth,y-top)
})

// A curved stand of trees behind the fountain. Use full treetops from
// the left of the exposure, mirrored around the grove rather than
// projecting the cropped upper-right corner against the sky.
function grove(x0,x1,depth,bow,u0,u1,height,light){
 grid('grove',24,6,(s,t)=>{
  const x=mix(x0,x1,s),z=depth+bow*sin(PI*s)
  const h=height*(1-t)*(1+.055*sin(x*.71)+.041*sin(x*.37))
  const fade=depth<90?clamp(min(-x-5.5,28+x)/4):1
  return v(x,h,-z,mix(u0,u1,s),mix(394,888,t),[light,fade,1])
 })
}
grove(53,18,103,6,505,135,25,.96)
grove(18,-8,103,9,135,533,25,.96)
grove(-8,-39,103,-4,533,117,25,.96)
grove(-39,-56,103,8,117,490,25,.96)
// A closer crown on the right. Both halves meet at the tallest
// branches so every exposed edge follows a photographed leaf contour.
grove(-5.5,-15.4,82,2,349,130,22,.76)
grove(-15.4,-28,82,-4,130,465,22,.76)
// Preserve the original random sequence for the hedges along the path.
const avenueSeed=seed
for(const sign of [-1,1]){
 for(let i=0;i<6;i++){
  const x=sign*(16+i*4.7),d=-66-i*4.1
  tree(x,d,.32+random()*.18,false)
  crown(x,10+2.7*random(),d,13,10.7,random()*.86,1.2,.84,.48)
 }
}

seed=avenueSeed
wall('hedge',-46,138,48,138,0,5.8,[.096,.122,.106])
wall('hedge',54,-124,-55,-124,0,6.1,[.078,.11,.094])
for(let side of [-1,1]){
 const X=side>0?16.33:-25.32
 wall('hedge',X,-83,X,143,0,7.5,[.1,.156,.113])
 for(let i=0;i<48;i++){
  const off=side>0?6.21:-16.17
  let z=i*1.88-17
  crown(off,1.014,z,3.4,1.683,.82+random()*1.7,1.3,.528,.971)
  crown(off,.65,z,2.61,1.88,1.55+random()*.72,.41,.585,.092)
 }
}
function horizon(){
 const sky=new T.Mesh(new T.SphereGeometry(202,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{frame:{value:tex.print},rain:raining},
  vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`${skyColor}
   uniform float rain;varying vec3 dir;
   void main(){
    vec3 sky=skyColor(normalize(dir-cameraPosition));
    sky=mix(sky,sky*vec3(.68,.784,.91)+.023,rain*.76);
    gl_FragColor=vec4(sky,1.);
   }`
 }))
 sky.renderOrder=10;scene.add(sky)
 // The full print is available through Original frame. Place only the
 // passerby at the depth of her feet so she stays behind the barrier
 // as the camera approaches. A wide view would show the print's edges.
 const opacity={value:0},depth=F*eye/(472-CY)
 const overlay=new T.Mesh(new T.PlaneGeometry(308*depth/F,368*depth/F),new T.ShaderMaterial({
   depthWrite:false,transparent:true,
   uniforms:{frame:{value:tex.print},amount:opacity},
   vertexShader:`varying vec2 st;void main(){
    st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`uniform sampler2D frame;uniform float amount;varying vec2 st;
   void main(){
    vec2 p=vec2(194.,374.)+(st-.5)*vec2(308.,-368.);
    vec2 border=abs(st-.5);
    float mask=(1.-smoothstep(.14,.48,border.x))*(1.-smoothstep(.275,.49,border.y));
    gl_FragColor=vec4(texture2D(frame,vec2(p.x/1140.,1.-p.y/760.1)).rgb,amount*mask);
   }`
 }))
 overlay.position.set((194-CX)*depth/F,(CY-374)*depth/F,-depth)
 overlay.renderOrder=15;scene.add(overlay)
 return (camera,departure)=>{
  const f=clamp(hypot(camera.position.x,camera.position.z)/1.46)
  opacity.value=(1-f*f*(3-2*f))*(1-departure*departure*(3-2*departure))
  overlay.visible=opacity.value>.001
  if(scene.userData.rain)scene.userData.rain.renderOrder=21
 }
}

build(scene,material)
const update=horizon()
return {update,raining,obstacles}
}
