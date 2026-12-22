;(function(){
'use strict'
const $=id=>document.getElementById(id),T=THREE,can=$('view'),paper=$('print'),body=document.body
const PI=Math.PI,TWO=2*PI,{min,max,cos,sin,atan2,hypot,abs,pow,sqrt}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// Coordinates are in metres, looking along -Z. The photograph is cropped
// slightly off centre and includes considerably more sky than paving.
const F=1410,CX=1050,CY=864,FW=2048,FH=1366,eye=1.54,slope=0
const tex={},scene=new T.Scene(),camera=new T.PerspectiveCamera(),time={value:0}
const streetHeight=()=>-eye
let world
const {mirrorTarget,reflectionSize,reflect}=window.piazzaReflection(scene,camera,eye,slope)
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

// Keep the museum timing while crossing eight metres of the piazza. The dolly offsets only the rendered camera,
// leaving the visitor's movement and look controls live during the reveal.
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
 const s=clamp(vw/vh,.7,2.05)
 let scale=vh/FH*min(1,1.86/s)*mix(.74,1,sm(.53,1.40,s))
 if(vw/vh>2.05)scale*=min(1.26,Math.sqrt(vw/vh/2.05))
 return {scale,center:mix(1240,1024,sm(.55,1.27,s))}
}
function cameraSetup(remaining=0){
 let {x,d,yaw,pitch,zoom}=state
 d-=8*remaining
 zoom*=1-.19*remaining
 camera.position.set(x,streetHeight(x,d)+eye,-d);camera.rotation.set(pitch,-yaw,0,'YXZ')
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
// The raised rim is longer and wider on the staircase side. Resolve contact
// along the outward normal so walking diagonally slides along the stone.
function navigate(dx,dz){
 let x=clamp(state.x+dx,-15,14.8),z=clamp(state.d+dz,-8.55,19.85)
 const {cx,cz,c,s}=world.pool
 let a=(x-cx)*c+(z-cz)*s,b=(z-cz)*c-(x-cx)*s
 const A=9.27,B=b>0?5.83:4.22
 const r=hypot(a/A,b/B)
 if(r<1){
   let nx=a/(A*A),nz=b/(B*B),m=(1-r)*r/max(.00001,nx*nx+nz*nz)
   a+=nx*m;b+=nz*m
   x=cx+a*c-b*s;z=cz+b*c+a*s
 }
 z=min(z,19.85-3.3*sm(5.4,10,-x))
 x=max(x,-15+2.1*sm(10,17,z))
 let delta=hypot(state.x-x,state.d-z)
 state.x=x;state.d=z;dirty=2
 return delta
}
// Plan a path on the paving once per double-tap. The ring is a little
// outside the collision boundary so a visitor can round either prow.
function pathTo(x,d){
 const {cx,cz,c,s}=world.pool
 function local(u,v){
  return [(u-cx)*c+(v-cz)*s,(v-cz)*c-(u-cx)*s]
 }
 const xy=(a,b)=>[cx+a*c-b*s,cz+b*c+a*s]
 const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
 const radial=([a,b])=>hypot(a/9.27,b/(b>0?5.83:4.22))
 const start=local(state.x,state.d)
 x=clamp(x,-15,14.8);d=clamp(d,-8.55,19.85-3.3*sm(5.4,10,-x))
 x=max(x,-15+2.1*sm(10,17,d))
 let end=local(x,d)
 function clear(a,b){
  let n=Math.ceil(dist(a,b)*4)
  for(let i=1;i<n;i++){
   const u=mix(a[0],b[0],i/n),v=mix(a[1],b[1],i/n)
   if(radial([u,v])<.9999)return false
  }
  return true
 }
 if(radial(end)<1){
  // Taps on water stop at the near rail.
  let lo=0,hi=1
  for(let i=0;i<14;i++){
   const f=(lo+hi)*.5
   if(radial([mix(start[0],end[0],f),mix(start[1],end[1],f)])<1.035)hi=f
   else lo=f
  }
  end=[mix(start[0],end[0],lo),mix(start[1],end[1],lo)]
 }
 if(clear(start,end))return [xy(...end)]
 const ring=Array.from({length:48},(_,i)=>{
  const t=TWO*i/48
  return [9.78*cos(t),(sin(t)>0?6.31:4.7)*sin(t)]
 })
 let best=Infinity,path
 for(let i=0;i<ring.length;i++){
  if(!clear(start,ring[i]))continue
  for(const dir of [-1,1]){
   let a=i,len=dist(start,ring[a]),points=[ring[a]]
   while(points.length<=ring.length&&len<best){
    const score=len+dist(ring[a],end)
    if(score<best&&clear(ring[a],end)){
     best=score;path=[...points,end]
     break
    }
    const next=(a+dir+ring.length)%ring.length
    len+=dist(ring[a],ring[next]);a=next;points.push(ring[a])
   }
  }
 }
 return (path||[end]).map(v=>xy(...v))
}
function step(dt){
 const key=s=>keys.has(s)?1:0
 if(!go){
  MuseumVisit.walk(dt,keys,player.navigation,state.yaw,navigate)
 }else{
  // Double-tap travel has its own eased approach, like the museum.
  let vx=0,vz=0
  let a=go[0][0]-state.x,b=go[0][1]-state.d,r=hypot(a,b)
  if(r<(go.length>1?.42:.12)){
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
 if(dirty>0)reflect(player.renderer);player.renderer.render(scene,camera);dirty--
 const distance=hypot(state.x,state.d)
 let text=distance<.06?'Camera position':distance.toFixed(1)+' m from camera'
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
 let angle=dir.y-slope*dir.z
 if(angle>-.035){player.message('Choose a spot on the paving.',1900);return}
 let u=min(35,-eye/angle)
 interrupt();go=pathTo(camera.position.x+dir.x*u,-camera.position.z-dir.z*u)
}
function rain(){
 if(!player.ready)return
 let r=scene.userData.rain;r.visible=!r.visible
 $('rain').setAttribute('aria-pressed',r.visible);scene.userData.surface.material.uniforms.raining.value=+r.visible;dirty=2}

player.mount({
  id:'spanish-steps', scene,camera,tex,size,draw,animate,checkOrientation,enter,home,rain,
  interrupt,target,clearMotion,
  get state(){return state},
  get walking(){return walking},
  stopArrival(){if(entrance)finishEntrance()},
  refresh(frames=3){dirty=frames},
  dispose(){mirrorTarget.dispose()},
  configureMap(key,map){
    if(key==='basalt'||key==='stones'){map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.anisotropy=4}
    else map.anisotropy=coarse?2:4
  },
  build(){
    world=window.makePiazza({T,scene,tex,time,eye,F,CX,CY,FW,FH,mirrorTarget,reflectionSize})
    makeRain()
  }
})
})();
