'use strict'
// The fountain is symmetric about both axes. A is along the keel, B across it.
// All distances are estimates from the two different views of the same rail.
window.barcaccia=function({T,scene,pool,eye,shared,reflected,v,quad,grid,pillar,glow,smooth,clamp,mix,curve,tex,time}){
const {sin,cos,sqrt,abs,PI,pow,max,min,hypot}=Math,TAU=2*PI
const {cx,cz,c,s}=pool
const L=(a,b,h,u=0,w=0,m=1)=>v(cx+a*c-b*s,h,cz+b*c+a*s,u,w,m)
function post(a,b,profile,k='stone',n=36,scale=.19,shade=1){
 const at=L(a,b,0)
 pillar(at[0],at[2],profile,k,n,scale,shade)
}
const A=7.57,B=3.04
// Extrude a moulding with a continuous elliptical plan, including ends.
function mould(x,z,profile,start=0,end=TAU,tone=.85,n=128){
 function at(f,i){
  const t=mix(start,end,f),[off,h,m]=profile[i]
  const l=tone*(.85+.125*cos(t-.86)+.11*cos(t*3.)+.034*cos(46*t))*m
  return L((x+off)*sin(t),(z+off)*cos(t),h,t*x*.63,h*1.64+off*.84,l)
 }
 grid('stone',n,profile.length-1,(f,r,i,j)=>at(f,j))
 if(end-start<TAU){
  for(let a of [start,end]){
   const face=([off,h])=>L((x+off)*sin(a),(z+off)*cos(a),h,off,h,.51+.28*h)
   for(let i=1;i<profile.length-1;i++)quad('stone',face(profile[0]),face(profile[i]),face(profile[i+1]),face(profile[0]))
  }
 }
}
mould(A-.23,B-.21,[[-.23,-.24,.25],[-.21,.056,.53],[-.19,.074,.93],[-.135,.082,1.08],[.124,.076,.98],[.14,.05,.78],[.143,-.04,.45]],0,TAU,.68)
mould(8.73,4.94,[[-.25,-.05,.41],[-.24,.056,.5],[-.235,.277,.83],[-.255,.297,.58],[-.26,.334,.91],[-.24,.354,1.14],[.234,.354,1.01],[.254,.342,.89],[.254,.311,.6],[.24,.295,.8],[.24,.027,.71],[.27,.013,.39],[.27,-.061,.35]],-1.57,1.57,.85)
for(let i=-14;i<14;i++){
 const a=PI*i/28
 grid('iron',1,1,(t,r)=>L((8.73+mix(-.234,.235,r))*sin(a+t*.0014),(4.94+mix(-.234,.235,r))*cos(a+t*.0014),.355,0,0,2.3))
}
// The two rail runs in the photographs have slightly different post spacing.
const joints=[.0,.40,.83,1.21,1.58,1.97,2.35,2.75,3.11,3.58,4.04,4.52,5.00,5.45,5.88,TAU]
for(let i=0;i<joints.length-1;i++){
 let a=joints[i]
 post(A*sin(a),B*cos(a),[[0,.22,.49],[.05,.224,.68],[.356,.208,.95],[.401,.208,1],[.422,.188,.93],[.435,.156,.87],[.526,.153,1],[.569,.139,1.08],[.588,.097,1.1],[.595,0,.97]],'stone',26,.14,.96)
 let b=(a+joints[i+1])*.5
 post(A*sin(b),B*cos(b),[[0,.029],[.274,.021]],'iron',10,.1,.83)
}
grid('iron',172,8,(t,r)=>L((A+.023*cos(TAU*r))*sin(t*TAU),(B+.023*cos(TAU*r))*cos(t*TAU),.285+.03*sin(TAU*r),0,0,.67+1.06*max(0,sin(TAU*r))))
// Low, open gunwales, dark water line, thick rolled travertine lip and
// shallow notches amidships where the bowl overflows.
const keel=[[0,1.47,.181],[.79,1.452,.197],[1.8,1.317,.238],[2.52,1.139,.29],[2.87,1.015,.332],[3.13,.925,.49],[3.38,.837,.545],[3.65,.69,.57],[3.97,.51,.415],[4.21,0,.28]]
const rail=[[-.22,.025,.32],[-.105,.08,.54],[-.031,.16,.78],[.0,.38,.93],[.044,.66,.89],[.041,.82,.89],[.032,.923,1.01],[.01,.969,1.08],[-.032,1,1.14],[-.102,.98,1.04],[-.128,.91,.87],[-.16,.63,.66],[-.205,.11,.38]]
for(let side of [-1,1]){
 grid('stone',110,rail.length-1,(t,r,i,j)=>{
   let a=mix(-4.2,4.2,t),z=curve(keel,abs(a),1),rise=curve(keel,abs(a),2),[off,f,light]=rail[j]
   const y=mix(-.086,rise,f),l=light*(.68+.104*sin(2*a+.5)+.059*side+.06*cos(4*a)+.06*cos(a*12))
   return L(a,side*(z+off),y,.65*a,y*1.42,l)
 })
}
// Central wet stone pedestal, oval dish and small spout.
post(0,0,[[0,.398,.48],[.198,.378,.72],[.243,.335,.86],[.25,.291,.9],[.304,.246,1],[.473,.204,.77],[.512,.226,.57],[.574,.341,.73],[.607,.562,.74]],'stone',44,.31,.98)
const cup=[[.24,.548,.56],[.52,.561,.69],[.735,.58,.86],[.86,.637,.91],[.94,.69,.96],[.965,.732,1.07],[.962,.758,1.14],[.928,.779,1.12],[.86,.765,.91],[.848,.69,.64],[0,.69,.66]]
grid('stone',76,cup.length-1,(t,r,i,j)=>{
 let [a,y,m]=cup[j],theta=t*TAU
 return L(a*sin(theta),a*.61*cos(theta),y,theta*.52,(y-.47)*2.5,m*(.71+.08*sin(theta*3)))
})
post(0,0,[[.683,.065],[.854,.043],[.867,.02]],'iron',14,.08,1.9)
function endcap(sign){
 // Profile of the stem and scroll, flaring outward from just above the
 // waterline. The inner sun and outer papal arms share its local axes.
 const sections=[[.04,3.22,3.52,.21],[.134,3.18,3.64,.47],[.35,3.03,3.76,.697],[.65,3.08,3.91,.792],[.896,3.28,4.051,.806],[1.05,3.53,4.165,.79],[1.23,3.707,4.324,.71],[1.39,4.1,4.52,.51],[1.505,4.41,4.72,.313],[1.558,4.62,4.72,.067],[1.564,4.714,4.715,.001]]
 const bow=(y,attr)=>curve(sections,y,attr)
 function shell(y,t){
  const a=bow(y,1),b=bow(y,2),w=bow(y,3)
  const ca=cos(t),sa=sin(t)
  return [mix(a,b,.5+.5*Math.sign(ca)*pow(abs(ca),.61)),w*Math.sign(sa)*pow(abs(sa),.74)]
 }
 grid('stone',56,40,(s,r)=>{
   let t=TAU*s,h=mix(.04,1.564,r),[x,z]=shell(h,t)
   return L(sign*x,z,h,t*.595,h*.97,(.676+.12*sin(t-.7)+.087*cos(h*7)+.08*cos(t*5)+.095*r)*(.58+.42*smooth(.04,.5,h)))
 })
 // Fluted prow edges and paired channels between the shell and the hull.
 for(let side of [-1,1]){
  grid('stone',40,12,(s,r)=>{
   let h=mix(.24,1.546,s),a=r*TAU
   let x=mix(bow(h,1),bow(h,2),.62),b=bow(h,3),w=.055+.025*sin(s*PI)
   return L(sign*(x+cos(a)*w),side*(b+sin(a)*w),h,h+.11*sin(a),a*.09,.79+.13*cos(a+1))
  })
  // Carved lateral scroll.
  grid('stone',72,10,(s,r)=>{
   let a=9.64*s+.38,k=r*TAU,R=.22*(1.-s*.93),h=.786+R*sin(a),x=3.584+R*cos(a),rad=.042
   return L(sign*(x+rad*cos(a)*sin(k)),side*(bow(h,3)+.028+.043*cos(k)),h+rad*sin(a)*sin(k),a*.11,k*.23,.72+.145*sin(k+a))
  })
  // Cannon spouts.
  grid('stone',28,6,(s,r,i,j)=>{
   let a=s*TAU,rad=[.117,.114,.103,.09,.072,.054,.052][j]
   return L(sign*(3.896+.186*sin(r*2.42)),side*(.47+rad*sin(a)),.674+rad*cos(a),s,r,j>=5?.22:.67+.14*cos(a))
  })
  // Small receiving bowl under each sun.
  grid('stone',40,9,(s,r,i,j)=>{
   let a=s*TAU,[x,h,m]=cup[j]
   return L(sign*(2.805+.438*x*cos(a)),side*(.593+.353*x*sin(a)),h*.963,s,r,.69*m)
  })
 }
 // Bevelled relief faces curve into the bow. Frame-local UVs keep the motifs
 // clear when viewed from either end of the pool.
 for(let inner of [false,true]){
  const w=inner?.397:.48,mid=inner?1.04:.928,ht=inner?.353:.513
  grid('motif',64,20,(s,r)=>{
   let a=s*TAU,q=r*cos(a),b=r*sin(a),y=mid+q*ht
   let seam=inner?1:2,delta=(inner?-1:1)*(.026+.16*(1.-r*r)+.025*cos(a*12)*r)
   let x=bow(y,seam)+delta+(inner?1:-1)*b*b*.106
   return L(sign*x,b*w,y,(inner?.75:.25)+.242*b*(inner?-sign:sign),.246-.24*q,.76+.10*q+.06*cos(a+.6))
  })
 }
 // Low travertine stepping stone at each end, just above the water.
 post(sign*5.632,0,[[-.22,.79,.34],[.072,.82,.56],[.115,.805,.78],[.139,.716,1]],'stone',72,.51,.78)
 grid('stone',64,3,(s,t)=>{
  let x=.716*t*cos(TAU*s),z=.716*t*sin(TAU*s)
  return L(sign*5.632+x,z,.144-.005*t,x,z,.73+.07*cos(x*7+z*2))
 })
}
endcap(1);endcap(-1)

// The pool, the low hull and the two smaller bowls have distinct water
// surfaces. The plane of the wet square also supplies reflected buildings.
function water(rx,rz,h,ox,oz,type){
 const g=new T.CircleGeometry(1,108)
 const a=g.attributes.position
 for(let i=0;i<a.count;i++){
  let x=rx*a.getX(i),z=rz*a.getY(i)
  if(type===1)z*=1.-.235*pow(abs(x)/rx,2.)
  let point=L(x+ox,z+oz,h)
  a.setXYZ(i,point[0],h-eye,-point[2])
 }
 const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:shared,
 uniforms:{...reflected,stone:{value:tex.basalt},type:{value:type}},
 fragmentShader:`varying vec3 pt;uniform sampler2D mirror,stone;uniform vec2 resolution;uniform float tm,type;
  float ripple(vec2 p){return sin(37.*length(p)-tm*7.)*exp(-length(p)*2.);}
  void main(){
   vec2 q=mat2(.9913,-.1316,.1316,.9913)*(vec2(pt.x,-pt.z)-vec2(-1.91,9.83));
   vec2 p=abs(q);
   vec3 view=normalize(cameraPosition-pt);
   float nearSide=1.-smoothstep(.77,1.,length(q/vec2(7.37,2.91)));
   float pool=1.-smoothstep(.25,1.,length(q/vec2(4.8,1.93)));
   float t=tm*.28;
   float g=texture2D(stone,vec2(.35,.6)+q*.17+vec2(t*.09,.08*t)).x;
   float r=type<.5?ripple(p-vec2(5.09,.49)):ripple(p-vec2(1.21,0.))+ripple(p-vec2(2.33,.574));
   vec2 n=.012*vec2(sin(q.y*23.+sin(q.x*5.)+t*3.),cos(q.x*14.-t*2.+sin(q.y*17.)))+.032*g+.013*r;
   vec3 col=mix(vec3(.053,.098,.107),vec3(.228,.224,.235),nearSide);
   col=mix(col,vec3(.054,.052,.064),pool*.74);
   if(type>.5)col=mix(vec3(.299,.257,.28),vec3(.571,.47,.467),1.-smoothstep(1.,3.7,p.x));
   col+=vec3(.32,.21,.18)*exp(-.84*(p.x-1.8)*(p.x-1.8))*max(.0,.74-p.y);
   float fres=pow(1.-max(view.y,0.),2.);
   vec2 screen=clamp(gl_FragCoord.xy/resolution+n,.002,.998);
   vec3 refl=textureLod(mirror,screen,2.1+g).rgb;
   col=mix(col,refl*vec3(1.13,.99,.88),.23+.32*fres);
   float hit=type<.5?length(p-vec2(5.09,.49)):min(length(p-vec2(1.21,0.)),length(p-vec2(2.33,.574)));
   col+=vec3(.43,.42,.4)*exp(-hit*6.5)*(.825+.34*r);
   col+=(r*.054+g*.071)+vec3(.53,.46,.44)*pow(max(0.,sin(218.*n.x)*cos(136.*n.y)),9.)*.28;
   gl_FragColor=vec4(col,1.);
 }`})
 scene.userData.surface.add(new T.Mesh(g,mat))
}
water(7.24,2.78,.035,0,0,0)
water(3.33,1.34,.171,0,0,1)
water(.84,.522,.734,0,0,2)
// Parabolic jets feed the pool from each end. Their mesh stays attached to
// the spouts even when the viewer passes around the back of the boat.
const jetMat=new T.ShaderMaterial({uniforms:{tm:time},transparent:true,depthWrite:false,
 side:T.DoubleSide,vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 st;uniform float tm;
 void main(){float wave=sin(st.x*26.-4.7*tm+sin(st.y*23.-tm*3.));
 float streak=pow(max(0.,cos(st.y*12.566+.61*wave)),9.);
 float spray=smoothstep(.8,1.,st.x);
 gl_FragColor=vec4(vec3(.93,.854,.795)+wave*.059+.13*streak,.18+.07*wave+.11*streak+.093*spray);}`})
const streams={position:[],uv:[],index:[]}
function jet(x,b,y,X,B,h,lift,rad){
 let path=[]
 for(let i=0;i<=28;i++){
  let t=i/28,q=L(mix(x,X,t),mix(b,B,t),mix(y,h,t)+lift*4*t*(1-t))
  path.push(new T.Vector3(q[0],q[1]-eye,-q[2]))
 }
 const tube=new T.TubeGeometry(new T.CatmullRomCurve3(path),28,rad,8,false)
 const start=streams.position.length/3
 streams.position.push(...tube.attributes.position.array)
 streams.uv.push(...tube.attributes.uv.array)
 for(const index of tube.index.array)streams.index.push(start+index)
}
for(const j of [-1,1]){
 for(const side of [-1,1]){
  jet(j*4.016,.47*side,.68,j*5.013,.52*side,.045,.175,.02)
  jet(j*2.412,.58*side,.707,j*2.33,.574*side,.171,.046,.019)
 }
 jet(j*3.183,0,1.037,j*2.813,0,.169,.137,.032)
 jet(j*.921,0,.766,j*1.21,0,.17,.082,.028)
}
for(let i=0;i<6;i++)jet(0,0,.8,.087*sin(TAU*i/6),.081*cos(TAU*i/6),.735,.385,.025)
// Keep the tube profiles intact but submit the whole spray in one draw.
const spray=new T.BufferGeometry()
spray.setAttribute('position',new T.Float32BufferAttribute(streams.position,3))
spray.setAttribute('uv',new T.Float32BufferAttribute(streams.uv,2))
spray.setIndex(streams.index)
scene.add(new T.Mesh(spray,jetMat))
}
