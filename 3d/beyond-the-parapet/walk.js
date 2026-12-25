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
const player=new PhotoWalk()
const {coarse,keys,info}=player
const stations={
 palace:[-2,2,1.04,.395],lancets:[5,9,.68,.81],
 gate:[12.17,-14,0,.15],inside:[12.17,-8,.17,.29],
 vault:[11.32,2.67,3.04,.38],vault2:[15.96,2.63,-2.75,.51],
 bend:[-39,3,1.51,.09],row:[10,-15.8,3.14,.31], street:[0,0,-1.57],chapel:[-6,5.6,1.57,.22],court:[6.6,-19,.478,.24],
 tower:[7.5,-19.3,.596,.478],facade:[12,-18.92,.135,.24],iron:[5,-18.8,.62,.15],hotel:[-4,2,-.74,.09],back:[0,2,-2.63,.31],
 stair:[-34.3,7.7,2.63,.19],shop:[-36.8,.84,3.14,.025],lane:[5.4,-3.2,3.14,.02],
 valley:[.2,12.03,.18,-.23],return:[-25,5,1.57,.13]
}
const originalPose=()=>{
 const [x,d,yaw,pitch=0]=Object.hasOwn(stations,location.hash.slice(1))?stations[location.hash.slice(1)]:[0,0,0]
 return {x,d,yaw,pitch,zoom:1,departure:0}
}
let state=originalPose(),walking=false,go=null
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
 if(location.hash||!player.ready||!walking||dismissed||!tip.hidden)return
 tip.querySelector('span').textContent=(coarse?'Double-tap':'Double-click')+' the wall to walk to the overlook.'
 tip.hidden=false
 tipTimer=setTimeout(hideTip,5600)
}
$('dismiss').onclick=hideTip

// At the print eye use the photograph's off-centre principal point.
// Open the lens gradually with travel, keeping inspection views independent.
function cameraSetup(){
 const {x,d,yaw,pitch,zoom}=state
 const atWall=sm(D-3.3,D-.08,d)*(world?sm(world.casa.right,world.casa.right+1.65,x):1)
 const face=sm(.42,1,cos(yaw))*sm(.92,.15,abs(pitch))
 const lean=atWall*face
 const turn=abs(sin(yaw/2))*2+abs(pitch)
 const travel=max(hypot(x,d),turn*5,max(0,-Math.log(zoom))*4)
 // Finish opening the frame even if the visitor stops after one step.
 // Keep lens changes tied to actual movement.
 const now=performance.now()
 if(travel>.04&&!state.departure)state.departure=now
 const fade=state.departure?sm(0,560,now-state.departure):0
 if(state.departure&&fade<1)dirty=max(dirty,2)
 const release=sm(.03,3.8,travel)
 // Match the loading image crop on phones. A CSS clip
 // would also exclude those pixels from joystick and look hit testing.
 const fullView=coarse||vh>=vw
 const fit=fullView?max(vw/FW,vh/FH):min(vw/FW,vh/FH)
 const f=mix(F*fit,max(vh*.52,min(vw*.78,vh*1.095)),release)*zoom
 const o=vw*.5,top=vh*.5+(CY-FH*.5)*fit*(1-release)*zoom
 const crop=fullView?0:1-max(fade,release)
 const mask=crop>0?'inset('+max(0,vh-FH*fit*zoom)*crop*.5+'px '+max(0,vw-FW*fit*zoom)*crop*.5+'px)':'none'
 if(can.style.clipPath!==mask)can.style.clipPath=mask
 const q=.04/f
 camera.position.set(x,.14*atWall+(world?world.casa.elevation(x,d)+world.streetHeight(x):0),-d)
 camera.rotation.set(clamp(pitch-.192*lean-.047*release,-1.53,1.27),-yaw+.248*lean,0,'YXZ')
 camera.projectionMatrix.makePerspective(-o*q,(vw-o)*q,top*q,(top-vh)*q,.04,890)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
 if(world)world.update(camera,max(fade,sm(.04,1.7,travel)))
}
function size(){
 vw=innerWidth;vh=innerHeight
 checkOrientation()
 let maxpix=coarse?2120000:4160000
 density=min(devicePixelRatio,coarse?1.85:2,sqrt(maxpix/(vw*vh)))*quality
 player.renderer?.setSize(Math.round(vw*density),Math.round(vh*density),false)
 dirty=3;cameraSetup()
}
function clearMotion(){keys.clear();player.showKeys();vel=[0,0];player.navigation.reset();go=null;dirty=2}
function interrupt(){hideTip();if(go)vel=[0,0];go=null;player.message('');dirty=2}
function enter(){
 if(player.failed){player.showError();return}
 if(!player.ready){player.want='walk';return}
 if(walking)return
 clearMotion();player.toggleClean(false);walking=true;state=originalPose()
 body.classList.add('walk')
 size();draw();walkStart=performance.now();prevDraw=0
 can.focus({preventScroll:true})
}
window.addEventListener('hashchange',()=>{
 if(!walking)return
 clearMotion();state=originalPose();checkOrientation()
})
function home(){
 if(location.hash)history.replaceState(null,'',location.pathname)

 hideTip()
 if(info.open)info.close()
 player.want=false;walking=false;clearMotion();player.toggleClean(false);state=originalPose()
 body.classList.remove('walk','opening')
 checkOrientation()
 $('dist').textContent='Camera position'
 if(player.ready)draw()
}
// The walkable square wraps around the building and through the two
// outer arches. Project each step back to the nearest clear side.
function bounds(x,d){
 x=clamp(x,-42,16)
 d=clamp(d,-19.45,limit)
 const solids=world.casa.solids
 const valid=(u,z)=>!solids.some(([a,b,c,e])=>u>a&&u<b&&z>c&&z<e)
 if(valid(x,d))return [x,d]
 // A projection onto one face can be inside an adjoining building.
 // Test exposed faces and their intersections, including reentrant corners.
 const xs=[x],ds=[d]
 for(const [a,b,c,e] of solids){
  if(a>=-42&&a<=16)xs.push(a)
  if(b>=-42&&b<=16)xs.push(b)
  if(c>=-19.45&&c<=limit)ds.push(c)
  if(e>=-19.45&&e<=limit)ds.push(e)
 }
 let best=Infinity,result=[0,0]
 for(const u of xs)for(const z of ds){
  const distance=(u-x)**2+(z-d)**2
  if(distance<best&&valid(u,z)){result=[u,z];best=distance}
 }
 return result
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
 cameraSetup()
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
 player.navigation.step(dt,t);step(dt);time.value+=dt
 let moving=dirty>0
 if(!moving&&(!MuseumVisit.motionEnabled||t-prevDraw<44))return
 if(!MuseumVisit.motionEnabled)time.value=0
 if(moving&&t>walkStart+1800&&dt>0){
 dtAvg=mix(dtAvg||dt,dt,.045)
 if(dtAvg>.027&&quality>.68&&t-mp>3500){mp=t;quality*=.88;size();dtAvg=.018}}
 prevDraw=t;draw()
}
function target(x,y){
 if(!walking)return
 cameraSetup()
 const dir=new T.Vector3(x/vw*2-1,1-y/vh*2,.3).unproject(camera).sub(camera.position).normalize()
 // Intersect the flat square and the downhill road separately.
 const {grade,crest}=world
 const above=eye+camera.position.y
 let plane=dir.y<-.002?-above/dir.y:Infinity
 if(state.x+plane*dir.x < crest)plane=Infinity
 const slope=dir.y-grade*dir.x
 const road=(grade*(state.x-crest)-above)/slope
 if(slope<-.002&&road>0&&state.x+road*dir.x<=crest)plane=min(plane,road)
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

player.mount({
  id:'beyond-the-parapet', splats:false, scene,camera,tex,size,draw,animate,checkOrientation,enter,home,
  interrupt,target,clearMotion,
  get state(){return state},
  get walking(){return walking},
  stopArrival(){},
  refresh(frames=3){dirty=frames},
  disposeStandalone:true,
  dispose(){world?.dispose()},
  build(renderer){
    world=window.makeTerrace({renderer,T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse,D})
  }
})
})();
