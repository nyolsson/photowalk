;(function(){
'use strict'
const $=id=>document.getElementById(id),T=THREE,can=$('view'),paper=$('print'),body=document.body
const PI=Math.PI,TWO=2*PI,{min,max,cos,sin,atan2,hypot,abs,pow,sqrt}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// The 56 mm print fills a 1600 px wide frame. The stone courses and
// the traveler's height put the viewpoint about 12 m from the wall.
const F=2490,CX=800,CY=594,FW=1600,FH=3200/3,eye=1.62
const D=12.34,limit=D-.24
const tex={},scene=new T.Scene(),camera=new T.PerspectiveCamera(),time={value:0}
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
 vec3 where=p+o;
 if(where.x<${world.casa.right}&&-where.z>${world.casa.front}&&where.y<${world.casa.H-eye})alpha=0.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p+o,1.);}`,
 fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.75,.81,.93,alpha);}`}))
 rain.frustumCulled=false;rain.visible=false;scene.add(rain);scene.userData.rain=rain
}


const player=new PhotoWalk()
const {coarse,keys,info}=player
const originalPose=()=>({x:0,d:0,yaw:0,pitch:0,zoom:1})
let state=originalPose(),walking=false,entrance=null,go=null
let vel=[0,0],dtAvg=0,prevDraw=0,walkStart=0,clock=0,quality=1,dirty=1,mp=0
let vw=innerWidth,vh=innerHeight,density=1
const tip=$('orientation')
let dismissed=false,tipTimer
function hideTip(){
 if(tip.hidden||dismissed)return
 dismissed=true
 clearTimeout(tipTimer);tip.classList.add('closing')
 setTimeout(()=>{tip.hidden=true},360)
}
function checkOrientation(){
 if(!player.ready||!walking||entrance||dismissed||!tip.hidden)return
 tip.querySelector('span').textContent=(coarse?'Double-tap':'Double-click')+' the wall to walk to the overlook.'
 tip.hidden=false
 tipTimer=setTimeout(hideTip,5600)
}
$('dismiss').onclick=hideTip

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
// Keep the walking lens and horizon fixed from the first frame.
// Lean over the coping only as the visitor reaches the overlook.
function cameraSetup(remaining=0){
 const {x,d,yaw,pitch,zoom}=state
 const atWall=sm(D-3.3,D-.08,d)*(world?sm(world.casa.right,world.casa.right+1.65,x):1)
 const face=sm(.42,1,cos(yaw))*sm(.92,.15,abs(pitch))
 const lean=atWall*face
 const f=max(vh*.52,min(vw*.78,vh*1.095))*zoom
 const o=vw*.5,top=vh*.5
 const q=.04/f
 camera.position.set(x,.14*atWall+(world?.casa.elevation(x,d)||0),-d+remaining*2.7)
 camera.rotation.set(clamp(pitch-.192*lean-.047,-1.53,1.27),-yaw+.248*lean,0,'YXZ')
 camera.projectionMatrix.makePerspective(-o*q,(vw-o)*q,top*q,(top-vh)*q,.04,890)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
 // Distance and turning only fade the traveler and her shadow.
 if(world){
  const turn=abs(sin(yaw/2))*2+abs(pitch)
  world.update(camera,sm(.05,1.65,max(hypot(x,d),turn*5)))
 }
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
function interrupt(){hideTip();if(go)vel=[0,0];go=null;player.message('');dirty=2}
function enter(initial=false){
 if(player.failed){player.showError();return}
 if(!player.ready){player.want='walk';return}
 if(walking)return
 clearMotion();player.toggleClean(false);walking=true;state=originalPose()
 entrance=initial&&!MuseumVisit.embedded&&MuseumVisit.motionEnabled?{start:null,remaining:1}:null
 body.classList.toggle('arriving',!!entrance)
 body.classList.add('walk')
 size();draw();walkStart=performance.now();prevDraw=0
 can.focus({preventScroll:true})
}
function home(){
 hideTip()
 if(info.open)info.close()
 if(player.ready&&scene.userData.rain.visible)rain()
 player.want=false;walking=false;clearMotion();player.toggleClean(false);state=originalPose()
 body.classList.remove('walk','opening')
 finishEntrance()
 $('dist').textContent='Camera position'
 if(player.ready)draw()
}
// The walkable square wraps around the building and through the two
// outer arches. Project each step back to the nearest clear side.
function bounds(x,d){
 x=clamp(x,world.casa.left+.56,7.48)
 d=clamp(d,-4.44,limit)
 for(const [a,b,c,e] of world.casa.solids){
  if(x<=a||x>=b||d<=c||d>=e)continue
  const nearest=min(x-a,b-x,d-c,e-d)
  if(nearest===x-a)x=a
  else if(nearest===b-x)x=b
  else if(nearest===d-c)d=c
  else d=e
 }
 return [x,d]
}
function constrain(x,d){
 ;[x,d]=bounds(x,d)
 for(const [u,w,r] of world.obstacles){
  let a=x-u,b=d-w,m=hypot(a,b)
  if(m<r){if(m<1e-5){a=1;b=0;m=1}x=u+a*r/m;d=w+b*r/m}
 }
 return bounds(x,d)
}
function navigate(dx,dz){
 let [x,d]=constrain(state.x+dx,state.d+dz)
 const delta=hypot(x-state.x,d-state.d)
 state.x=x;state.d=d;dirty=2
 return delta
}
// Find a short unobstructed route past the pillars and planters.
// Manual movement uses the same footprints and interrupts the route.
function pathTo(x,d){
 const start=[state.x,state.d],end=constrain(x,d)
 const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
 function clear(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  for(const [l,r,f,g] of world.casa.solids){
   // Intersect the segment with both slabs. Travel along a face is valid.
   const x0=(l+.001-a[0])/(dx||1e-9),x1=(r-.001-a[0])/(dx||1e-9)
   const z0=(f+.001-a[1])/(dz||1e-9),z1=(g-.001-a[1])/(dz||1e-9)
   if(max(0,min(x0,x1),min(z0,z1))<min(1,max(x0,x1),max(z0,z1)))return false
  }
  for(let [u,w,r] of world.obstacles){
   let l=clamp(((u-a[0])*dx+(w-a[1])*dz)/max(.00001,dx*dx+dz*dz))
   if(hypot(a[0]+l*dx-u,a[1]+l*dz-w)<r-.003)return false
  }
  return true
 }
 if(clear(start,end))return [end]
 const nodes=[start,end,...world.casa.corners]
 for(const [u,v,r] of world.obstacles){
  for(let i=0;i<16;i++){
   const a=TWO*i/16
   nodes.push(constrain(u+(r+.19)*cos(a),v+(r+.19)*sin(a)))
  }
 }
 const score=nodes.map(()=>Infinity),prev=[],used=new Set()
 score[0]=0
 while(true){
  let i=-1
  for(let j=0;j<nodes.length;j++)if(!used.has(j)&&score[j]<(score[i]??Infinity))i=j
  if(i<0)return null
  if(i===1)break
  used.add(i)
  for(let j=1;j<nodes.length;j++)if(!used.has(j)){
   let l=score[i]+dist(nodes[i],nodes[j])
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
  if(r<(go.length>1?.13:.032)){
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
 const where=world.casa.inside(state.x,state.d)?'Casa del Pellegrino · ':state.d>limit-.24?'At the parapet · ':''
 let text=distance<.06?'Camera position':where+distance.toFixed(1)+' m from camera'
 if($('dist').textContent!==text)$('dist').textContent=text
}
function animate(t){
 player.frame=requestAnimationFrame(animate)
 let dt=clamp((t-clock)*.001,0,.06);clock=t
 if(!player.ready||!walking||info.open||document.hidden)return
 stepEntrance(t);player.navigation.step(dt,t);step(dt);time.value+=dt
 let moving=dirty>0||scene.userData.rain.visible
 if(!moving&&(!MuseumVisit.motionEnabled||t-prevDraw<44))return
 if(!MuseumVisit.motionEnabled&&!scene.userData.rain.visible)time.value=0
 if(moving&&t>walkStart+1800&&dt>0){
 dtAvg=mix(dtAvg||dt,dt,.045)
 if(dtAvg>.027&&quality>.68&&t-mp>3500){mp=t;quality*=.88;size();dtAvg=.018}}
 prevDraw=t;draw()
}
function target(x,y){
 if(!walking)return
 if(entrance)finishEntrance()
 cameraSetup()
 const dir=new T.Vector3(x/vw*2-1,1-y/vh*2,.3).unproject(camera).sub(camera.position).normalize()
 const plane=dir.y<-.002?-(eye+camera.position.y)/dir.y:Infinity
 const rim=dir.z<-.001?(D-state.d)/-dir.z:Infinity
 const {casa}=world
 if(dir.z<-.001&&state.d<casa.front){
  const ahead=(casa.front-state.d)/-dir.z
  const hit=state.x+dir.x*ahead,h=eye+camera.position.y+dir.y*ahead
  if(ahead<=plane&&hit>=casa.left&&hit<=casa.right&&h<casa.H){
   const bay=casa.openings.find(([a,b])=>hit>a&&hit<b&&h<2.91)
   interrupt()
   go=bay?pathTo((bay[0]+bay[1])/2,casa.front+1.5):pathTo(hit,casa.front-3.4)
   return
  }
 }
 if(dir.x<-.001&&state.x>casa.right){
  const side=(casa.right-state.x)/dir.x
  const depth=state.d-dir.z*side
  if(side<=plane&&depth>=casa.front&&depth<=D&&eye+camera.position.y+dir.y*side<casa.H){
   interrupt();go=pathTo(casa.right+.92,depth)
   return
  }
 }
 let length=min(plane,rim)
 if(!Number.isFinite(length)||dir.y>.22){player.message('Choose the parapet or the paving.',1900);return}
 length=min(length,36)
 interrupt();go=pathTo(state.x+dir.x*length,state.d-dir.z*length)
}
function rain(){
 if(!player.ready)return
 let r=scene.userData.rain;r.visible=!r.visible
 $('rain').setAttribute('aria-pressed',r.visible);world.raining.value=+r.visible;dirty=2}

player.mount({
  id:'beyond-the-parapet', scene,camera,tex,size,draw,animate,checkOrientation,enter,home,rain,
  interrupt,target,clearMotion,
  get state(){return state},
  get walking(){return walking},
  stopArrival(){if(entrance)finishEntrance()},
  refresh(frames=3){dirty=frames},
  disposeStandalone:true,
  build(){
    world=window.makeTerrace({T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse,D})
    makeRain()
  }
})
})();
