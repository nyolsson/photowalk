;(function(){
'use strict'
const $=id=>document.getElementById(id),T=THREE,can=$('view'),paper=$('print'),body=document.body
const PI=Math.PI,TWO=2*PI,{min,max,cos,sin,atan2,hypot,abs,pow,sqrt}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// Ground-level portrait, corrected to a 734 by 1100 reference image.
const F=1070,CX=367,CY=592,FW=734,FH=734*3300/2201,eye=1.65
const tex={},scene=new T.Scene(),camera=new T.PerspectiveCamera(),time={value:0}
const plan=window.orvietoPlan,streetHeight=plan.ground
let world
function makeRain(){
 let lines=[],seed=973
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<3600;i++){
 let x=rand()*26-13,y=rand()*12,z=rand()*26-13
 lines.push(x,y,z,x+.013,y-.11-rand()*.09,z)}
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(lines,3))
 const rain=new T.LineSegments(geom,new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 uniforms:{tm:time},vertexShader:`uniform float tm;varying float alpha;
 void main(){vec3 p=position;vec3 o=cameraPosition;
 p.xz=mod(p.xz-o.xz+vec2(tm*.45,0.)+13.,26.)-13.;
 p.y=mod(p.y-tm*6.,12.)-2.;
 float r=length(p);
 alpha=.124*smoothstep(.6,2.,r)*(1.-smoothstep(5.,12.,r))*smoothstep(-1.5,-.4,p.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(p+o,1.);}`,
 fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.75,.81,.93,alpha);}`}))
 rain.frustumCulled=false;rain.visible=false;scene.add(rain);scene.userData.rain=rain
}


const player=new PhotoWalk()
const {coarse,keys,info}=player
const originalPose=()=>({x:0,d:0,yaw:0,pitch:0,zoom:1})
let departure=0,state=originalPose(),walking=false,entrance=null,go=null
let vel=[0,0],dtAvg=0,prevDraw=0,walkStart=0,clock=0,quality=1,dirty=1,mp=0
let vw=innerWidth,vh=innerHeight,density=1
const tip=$('orientation')
let portrait=false,dismissed=false,tipTimer,hideTimer
function hideTip(){
 clearTimeout(tipTimer);tip.classList.add('closing')
 hideTimer=setTimeout(()=>{tip.hidden=true},360)
}
function checkOrientation(){
 const next=vh>vw
 if(!player.ready||entrance||next===portrait)return
 portrait=next
 clearTimeout(tipTimer);clearTimeout(hideTimer)
 if(!portrait||dismissed){tip.hidden=true;return}
 tip.classList.remove('closing');tip.hidden=false
 tipTimer=setTimeout(hideTip,8500)
}
$('dismiss').onclick=()=>{dismissed=true;hideTip()}

// Keep the shared 1.65 second arrival. Approach along Via Filippeschi.
function finishEntrance(){
 entrance=null
 body.classList.remove('arriving')
 dirty=3
 checkOrientation()
}
function stepEntrance(now){
 if(!entrance)return
 entrance.start??=now
 const t=clamp((now-entrance.start)/1650)
 if(t>=1){finishEntrance();return}
 entrance.remaining=t<.9?1-t*t/.9:10*(1-t)**2
 dirty=2
}
function lens(){
 const s=vw/vh
 return {scale:vh/FH*mix(.941,1.198,sm(.56,1.36,s)),center:367}
}
function cameraSetup(remaining=0){
 let {x,d,yaw,pitch,zoom}=state
 d-=3.78*remaining
 zoom*=1-.107*remaining
 camera.position.set(x,streetHeight(x,d),-d);camera.rotation.set(pitch,-yaw,0,'YXZ')
 const {scale,center}=lens(),f=F*scale*zoom
 let o=vw*.5-(center-CX)*f/F,top=vh*.5+(CY-FH/2)*f/F
 const q=.047/f
 camera.projectionMatrix.makePerspective(-o*q,(vw-o)*q,top*q,(top-vh)*q,.047,330)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix);camera.projectionMatrixInverse.invert()
 camera.updateMatrixWorld()
 if(world)world.update(camera,departure)
}
function size(){
 vw=innerWidth;vh=innerHeight
 checkOrientation()
 let maxpix=coarse?2120000:4160000
 density=min(devicePixelRatio,coarse?1.85:2,sqrt(maxpix/(vw*vh)))*quality
 player.renderer?.setSize(Math.round(vw*density),Math.round(vh*density),false)
 dirty=3;cameraSetup(entrance?.remaining)
}
function clearMotion(){keys.clear();player.showKeys();vel=[0,0];player.navigation.reset();go=null;dirty=2}
function interrupt(){if(go)vel=[0,0];go=null;player.message('');dirty=2}
function enter(initial=false){
 if(player.failed){player.showError();return}
 if(!player.ready){player.want='walk';return}
 if(walking)return
 clearMotion();player.toggleClean(false);walking=true;state=originalPose();departure=0
 entrance=initial&&!MuseumVisit.embedded&&MuseumVisit.motionEnabled?{start:null,remaining:1}:null
 body.classList.toggle('arriving',!!entrance)
 body.classList.add('walk')
 size();draw();walkStart=performance.now();prevDraw=0
 can.focus({preventScroll:true})
}
function home(){
 if(info.open)info.close()
 if(player.ready&&scene.userData.rain.visible)rain()
 player.want=false;walking=false;clearMotion();player.toggleClean(false);state=originalPose();departure=0
 body.classList.remove('walk','opening')
 finishEntrance()
 $('dist').textContent='Camera position'
 if(player.ready)draw()
}
// Camera clearances include the curved parapet, planters and steps.
const {split,front,middle,west,east,house,bin,boxes}=plan
const obstacles=[bin,...boxes]
function inner(d){
 if(d>front-2.26)return house(max(front,d))+.416
 return middle(d)+.762
}
const lowEdge=d=>middle(d)-.43
function constrain(x,d,side){
 d=clamp(d,-5.1,34.6)
 const lo=west(d)+.49,hi=east(d)-.53
 x=clamp(x,lo,hi)
 if(d>split-.35){
  const lower=side===undefined?x<middle(d):side<0
  if(lower)x=min(x,lowEdge(d))
  else{
   x=max(x,inner(d))
   for(const [u,z,r] of obstacles){
    const a=x-u,b=d-z,length=hypot(a,b)
    if(length<r){x=u+(length<1e-6?1:a/length)*r;d=z+b/max(1e-6,length)*r}
   }
   x=clamp(x,inner(d),east(d)-.53)
  }
 }
 return [x,d]
}
function navigate(dx,dz){
 let {x,d}=state
 let side=x<middle(d)?-1:1
 let q=constrain(x+dx,d+dz,d>split-.35?side:undefined)
 // Keep a short stick movement from jumping sideways at the end of the wall.
 if(hypot(q[0]-x,q[1]-d)>hypot(dx,dz)+.011){
  if(d<=split-.35)q=constrain(x+dx,min(d+dz,split-.35))
  else if(d<=front-2.26&&side>0&&x<house(front)+.416)
    q=constrain(x+dx,min(d+dz,front-2.26),side)
  else q=constrain(x+dx,d,side)
 }
 state.x=q[0];state.d=q[1];dirty=2
 return hypot(q[0]-x,q[1]-d)
}
// The same boundaries drive the joystick and double-tap navigation.
// Route between streets via the accessible tip of the fork, never through a wall.
function pathTo(x,d){
 const start=[state.x,state.d],end=constrain(x,d)
 const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
 function clear(a,b){
  const n=Math.ceil(dist(a,b)*13)
  for(let i=1;i<n;i++){
   const q=[mix(a[0],b[0],i/n),mix(a[1],b[1],i/n)]
   if(dist(q,constrain(...q))>.001)return false
  }
  return true
 }
 if(clear(start,end))return [end]
 const nodes=[start,end,[-1,12.56],[.28,12.63],[1.62,12.55],[2.84,14.7],[3.31,18.85],[3.66,19.84],[3.61,20.77],[-1.91,16.5],[-2.53,21.25],[-3.26,25], [4.23,23.75],[5.28,28.3]]
 for(const [u,z,r] of obstacles){
  for(let i=0;i<10;i++){
   const a=TWO*i/10,q=[u+(r+.14)*cos(a),z+(r+.14)*sin(a)]
   if(dist(q,constrain(...q))<.001)nodes.push(q)
  }
 }
 const score=nodes.map(()=>Infinity),prev=[],used=new Set()
 score[0]=0
 while(true){
  let i=-1
  for(let j=0;j<nodes.length;j++)if(!used.has(j)&&score[j]<(score[i]??Infinity))i=j
  if(i<0)return []
  if(i===1)break
  used.add(i)
  for(let j=1;j<nodes.length;j++)if(!used.has(j)){
   const l=score[i]+dist(nodes[i],nodes[j])
   if(l<score[j]&&clear(nodes[i],nodes[j])){score[j]=l;prev[j]=i}
  }
 }
 const out=[]
 for(let i=1;i>0;i=prev[i])out.unshift(nodes[i])
 return out
}
function step(dt){
 const key=s=>keys.has(s)?1:0
 if(!go){
  MuseumVisit.walk(dt,keys,player.navigation,state.yaw,navigate)
 }else{
  // Double-tap travel has its own eased approach, like the museum.
  let vx=0,vz=0
  let a=go[0][0]-state.x,b=go[0][1]-state.d,r=hypot(a,b)
  if(r<(go.length>1?.24:.1)){
   go.shift()
   if(!go.length)go=null
  }else{
   let rate=3.85*(go.length>1?1:min(1,r))
   vx=rate*a/r;vz=rate*b/r
  }
  const f=1-Math.exp(-dt*12)
  vel=[mix(vel[0],vx,f),mix(vel[1],vz,f)]
  if(hypot(...vel)>.003&&navigate(vel[0]*dt,vel[1]*dt)<dt*.06)go=null
  if(!go)vel=[0,0]
 }
 let turn=key('KeyE')-key('KeyQ'),up=key('PageUp')-key('PageDown')
 if(turn||up){state.yaw+=turn*dt*1.16;state.pitch=clamp(state.pitch+up*dt,-1.54,1.03);dirty=2}
}
function draw(){
 cameraSetup(entrance?.remaining)
 player.renderer.render(scene,camera);dirty--
 const distance=hypot(state.x,state.d)
 const lane=state.d>split?(state.x<middle(state.d)?'Via della Cava':'Via Malabranca'):'Via Filippeschi'
 let text=distance<.06?'Camera position':lane+' · '+distance.toFixed(1)+' m from camera'
 if($('dist').textContent!==text)$('dist').textContent=text
}
function animate(t){
 player.frame=requestAnimationFrame(animate)
 let dt=clamp((t-clock)*.001,0,.06);clock=t
 if(!player.ready||!walking||info.open||document.hidden)return
 stepEntrance(t);player.navigation.step(dt,t);step(dt);time.value+=dt
 // Finish the handoff even after a short tap. Stopping mid-pace should
 // never leave the print half visible over the model.
 if(departure<1&&(departure>0||hypot(state.x,state.d)>.01)){
  departure=MuseumVisit.motionEnabled?min(1,departure+dt/.205):1
  dirty=2
 }
 let moving=dirty>0||scene.userData.rain.visible
 if(!moving&&t-prevDraw<(MuseumVisit.motionEnabled?33:95))return
 if(!MuseumVisit.motionEnabled&&!scene.userData.rain.visible)time.value=0
 if(moving&&t>walkStart+1800&&dt>0){
 dtAvg=mix(dtAvg||dt,dt,.045)
 if(dtAvg>.027&&quality>.68&&t-mp>3500){mp=t;quality*=.88;size();dtAvg=.018}}
 prevDraw=t;draw()
}
function target(x,y){
 if(!walking)return
 cameraSetup(entrance?.remaining)
 let dir=new T.Vector3(x/vw*2-1,1-y/vh*2,.3).unproject(camera).sub(camera.position).normalize()
 let angle=dir.y
 if(angle>.11){player.message('Choose a spot on the paving.',1900);return}
 let lo=0,hi=39
 for(let i=0;i<14;i++){
  const r=(lo+hi)*.5,d=-camera.position.z-dir.z*r
  if(camera.position.y+eye+dir.y*r>streetHeight(camera.position.x+dir.x*r,d))lo=r;else hi=r
 }
 let u=(lo+hi)*.5
 interrupt();go=pathTo(camera.position.x+dir.x*u,-camera.position.z-dir.z*u)
}
function rain(){
 if(!player.ready)return
 let r=scene.userData.rain;r.visible=!r.visible
 $('rain').setAttribute('aria-pressed',r.visible);world.raining.value=+r.visible;dirty=2}

player.mount({
  id:'split-decision', scene,camera,tex,size,draw,animate,checkOrientation,enter,home,rain,
  interrupt,target,clearMotion,
  get state(){return state},
  get walking(){return walking},
  stopArrival(){if(entrance)finishEntrance()},
  refresh(frames=3){dirty=frames},
  build(){
    world=window.makeStreets({T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse})
    makeRain()
  }
})
})();
