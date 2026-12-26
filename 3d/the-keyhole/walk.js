(() => {
  'use strict';
  const $=id=>document.getElementById(id), body=document.body, view=$('view');
  const lifetime=new AbortController(), {signal}=lifetime;
  const T=THREE, camera=new T.PerspectiveCamera(44,1,.045,1050), tex={};
  const mobile=matchMedia('(pointer:coarse)').matches, keys=new Set(), info=$('info');
  const {min,max,sin,cos,hypot,exp,atan2}=Math, clamp=(x,a,b)=>min(b,max(a,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  let coast,renderer,ready=false,active=false,clean=false,dismissed=false;
  let state,glide=null,goal=null,raf,last=0,seconds=0,dirty=1,quality=1,slow=0,fast=0,tipTimer,hintTimer;
  let sink=0,tripod=false;
  // Fit the complete 31 mm photograph, including in a tall panel. The
  // registered screenshot crop is an optional camera, never the entry.
  const fullFrame={x:690,y:456.85,width:1380,height:913.7};
  const crop={x:719.4372,y:605.5865,width:926.178,height:495.268};
  let printWindow=fullFrame;
  const baseLens=aspect=>1.313*clamp(aspect/1.44,.641,1);
  const frameZoom=aspect=>1200*min(aspect/printWindow.width,1/printWindow.height)/baseLens(aspect);
  const origin=()=>({x:0,d:0,yaw:printWindow===crop?.024340:0,
    pitch:printWindow===crop?.007716:coast.tilt,zoom:frameZoom(innerWidth/innerHeight),lift:0});
  let framed=false;
  const caps=[...$('instructions').querySelectorAll('kbd')];
  function showKeys(){
    for(const el of caps) el.classList.toggle('pressed',el.textContent==='Shift'?
      keys.has('ShiftLeft')||keys.has('ShiftRight'):keys.has('Key'+el.textContent));
  }
  function resolution(){
    const w=innerWidth,h=innerHeight;
    const scale=min(mobile?1.8:2,devicePixelRatio,Math.sqrt((mobile?1960000:3650000)/(w*h)))*quality;
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    dirty=2;slow=fast=0;
  }
  function size(){
    if(!renderer||signal.aborted)return;
    const w=innerWidth,h=innerHeight;
    resolution();
    camera.aspect=w/h;
    if(framed&&state)state.zoom=frameZoom(camera.aspect);
    clearTimeout(tipTimer);
    $('orientation').hidden=dismissed||w>h||!active;
    if(!$('orientation').hidden)tipTimer=setTimeout(()=>$('orientation').hidden=true,6500);
  }
  function frame(){
    const {x,d,yaw,pitch,zoom,lift}=state;
    camera.position.set(x,coast.ground(x,d)+coast.eye+lift-sink,-d);
    // Retain the lens shift at the original tripod, gradually centre
    // the projection while walking. Motion stays tied to the centre ray.
    const shift=exp(-.028*(x*x+d*d)-3.6*(1.-cos(yaw-.02434))-4.*(pitch-.007716)**2);
    const dx=shift*(printWindow.x-690)/1200,dy=shift*(456.85-printWindow.y)/1200;
    const f=baseLens(camera.aspect);
    const opticalPitch=pitch-Math.atan(dy);
    const yawOffset=atan2(dx,cos(opticalPitch)-dy*sin(opticalPitch));
    camera.rotation.set(opticalPitch,-yaw+yawOffset,0,'YXZ');
    camera.fov=2*Math.atan(.5/(f*zoom))*180/Math.PI;
    camera.updateProjectionMatrix();
    const m=camera.projectionMatrix.elements;
    m[8]=dx*m[0];m[9]=dy*m[5];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    coast.render(seconds);dirty--;
  }
  function hint(text){
    clearTimeout(hintTimer);$('hint').textContent=text;$('hint').classList.add('visible');
    hintTimer=setTimeout(()=>$('hint').classList.remove('visible'),2200);
  }
  function controls(hide=!clean){body.classList.toggle('clean',clean=hide)}
  function cancel(){
    goal=null;glide=null;dirty=2;
    $('glide').setAttribute('aria-pressed','false');
  }
  function clear(){keys.clear();showKeys();navigation.reset();goal=null}
  function enter(intro=false){
    if(!ready||active)return;
    printWindow=intro&&!MuseumVisit.embedded&&location.hash==='#composition'?crop:fullFrame;
    active=true;clear();controls(false);state=origin();sink=0;
    body.classList.add('walk');
    // Direct links can start looking inland. Museum entries and the
    // original frame control always use the photographed composition.
    const start=intro&&!MuseumVisit.embedded&&({
      '#cliff':{yaw:-1.01,pitch:.061},'#inland':{yaw:2.98},'#coast':{yaw:1.41},
      '#cove':{yaw:-1.45,pitch:.047},'#channel':{yaw:-.545,pitch:.053},
      '#left':{x:-14.5,d:17.9,yaw:.65,pitch:.067},
      '#detail':{x:-.16,d:16.38,yaw:.009,pitch:-.041,zoom:2.8},
      '#shelf':{x:0,d:-8,yaw:2.65,pitch:.15},
      '#bank':{yaw:3.487,pitch:.116},
      '#north':{yaw:1.928,pitch:.116},
      '#headland':{x:-4,d:13,yaw:1.71,pitch:.064},
      '#right':{x:7.9,d:13.4,yaw:-.265,pitch:.018,zoom:1.82},
      '#wash':{x:-5.4,d:13.4,yaw:1.06,pitch:-.284}
    })[location.hash];
    tripod=!!start&&location.hash==='#detail';
    framed=!start;
    if(start){
      Object.assign(state,{zoom:1,pitch:coast.tilt},start);
      // The close reference places the horizon just below the lip. Step
      // away from the higher tripod to return to ordinary walking height.
      if(tripod)state.lift=2.79-coast.eye-coast.ground(state.x,state.d);
    }
    size();frame();view.focus({preventScroll:true});
  }
  function home(){
    cancel();clear();controls(false);active=false;
    if(info.open)info.close();
    body.classList.remove('walk','opening');
    $('orientation').hidden=true;
    printWindow=fullFrame;
    if(coast)state=origin();
  }
  function tour(){
    if(!active)return;
    tripod=false;
    if(glide){cancel();return}
    framed=false;
    cancel();clear();
    const keys=[state,{x:8.7,d:4.4,yaw:.38,pitch:.046,zoom:.81,lift:.23},
      {x:10.2,d:10.6,yaw:-.243,pitch:.061,zoom:.91,lift:-.31},
      {x:2.1,d:13.8,yaw:-.061,pitch:.041,zoom:1.23,lift:-.52},
      {x:-3.9,d:14.5,yaw:.164,pitch:.055,zoom:1.34,lift:-.26},
      {x:-8.4,d:8.1,yaw:.184,pitch:.129,zoom:.83,lift:.21},origin()];
    const delta=state.yaw-atan2(sin(state.yaw),cos(state.yaw));
    for(const k of keys.slice(1))k.yaw+=delta;
    glide={keys,elapsed:0};
    $('glide').setAttribute('aria-pressed','true');
    view.focus({preventScroll:true});
  }
  // A tangent-continuous track. Every frame becomes the next walking pose
  // if the visitor takes over. No reset or crossfade on interrupt.
  function advance(dt){
    const g=glide;
    g.elapsed+=dt;dirty=2;
    const list=g.keys,s=min(list.length-1,g.elapsed/6.4);
    const i=Math.floor(s),t=s-i,t2=t*t,t3=t*t2;
    if(i===list.length-1){state=origin();framed=true;cancel();return}
    const a=list[max(i-1,0)],b=list[i],c=list[i+1],d=list[min(i+2,list.length-1)];
    const pose={};
    for(const k in b)pose[k]=mix(b[k],c[k],3*t2-2*t3)+
      (i?.5:0)*(c[k]-a[k])*(t3-2*t2+t)+(i+2<list.length?.5:0)*(d[k]-b[k])*(t3-t2);
    state=pose;
  }
  function bounds(x,d){
    x=clamp(x,-16,21);
    d=clamp(d,-11,coast.shore(x)+4.8);
    return [x,d];
  }
  function move(dx,dd){
    let [x,d]=bounds(state.x+dx,state.d+dd);
    for(const [u,v,r] of coast.obstacles){
      const gap=hypot(x-u,d-v);
      if(gap<r&&gap>0){x=u+(x-u)*r/gap;d=v+(d-v)*r/gap}
    }
    [x,d]=bounds(x,d);
    const travel=hypot(x-state.x,d-state.d);
    if(travel>.0001)tripod=false;
    coast.tracks.stride(x,d,x-state.x,d-state.d,state.yaw);
    state.x=x;state.d=d;dirty=2;
    return travel;
  }
  function walkTo(x,y){
    if(!active)return;
    cancel();
    const ray=new T.Vector3(x/innerWidth*2-1,1-y/innerHeight*2,.4).unproject(camera).sub(camera.position).normalize();
    if(ray.y>-.024){hint('Choose a spot on the sand or at the water’s edge.');return}
    let a=0,b=70;
    for(let i=0;i<16;i++){
      const t=(a+b)*.5;
      const h=max(0,coast.ground(state.x+ray.x*t,state.d-ray.z*t));
      if(camera.position.y+t*ray.y>h)a=t;else b=t;
    }
    goal=bounds(state.x+ray.x*b,state.d-ray.z*b);
  }
  const navigation=MuseumVisit.controls(view,{
    active:()=>active&&!info.open,change:cancel,
    rotate(dx,dy){
      state.yaw+=dx;state.pitch=clamp(state.pitch+dy,-1.54,1.04);dirty=2;
    },
    tap(){if(clean){controls(false);return false}},target:walkTo
  });
  function step(dt,t){
    navigation.step(dt,t);
    if(glide){advance(dt);return}
    if(goal){
      const dx=goal[0]-state.x,dd=goal[1]-state.d,r=hypot(dx,dd),speed=dt*min(3.8,3.6*r);
      if(r<.07||move(dx*speed/r,dd*speed/r)<.001)goal=null;
    }else MuseumVisit.walk(dt,keys,navigation,state.yaw,move);
    if(!tripod&&Math.abs(state.lift)>.001){state.lift*=exp(-dt*2.5);dirty=2}
    const turn=keys.has('KeyE')-keys.has('KeyQ'),tilt=keys.has('PageUp')-keys.has('PageDown');
    if(turn||tilt){
      state.yaw+=turn*dt*1.16;state.pitch=clamp(state.pitch+tilt*dt,-1.54,1.03);dirty=2;
    }
  }
  function tick(t){
    raf=requestAnimationFrame(tick);
    const dt=clamp((t-last)*.001,0,.06);last=t;
    if(!ready||!active||document.hidden||info.open)return;
    step(dt,t);
    if(MuseumVisit.motionEnabled){seconds+=dt;coast.advanceSurf(dt)}
    sink=coast.tracks.update(seconds,dt,state.d-coast.shore(state.x),MuseumVisit.motionEnabled);
    // Undo a temporary resolution drop after the GPU catches up. Count
    // rendered frames only, with separate thresholds to avoid oscillation.
    // A new pixel budget never moves the lens or restarts the rotate tip.
    if(MuseumVisit.motionEnabled||dirty>0){
      slow=dt>.036?slow+1:max(0,slow-1);
      fast=dt<.022?fast+1:max(0,fast-4);
      if(slow>=80&&quality>.76){quality*=.875;resolution()}
      else if(fast>=156&&quality<1){quality=min(1,quality/.875);resolution()}
    }
    if(dirty>0||MuseumVisit.motionEnabled)frame();
  }
  function help(){
    if(info.open){info.close();return}
    clear();
    // The photograph and its controls are available before Explore creates the coast.
    const metres=active?hypot(state.x,state.d):0;
    $('dist').textContent=metres<.1?'Camera position':metres.toFixed(1)+' m from the original viewpoint';
    info.showModal();
  }
  async function full(){
    try{
      if(document.fullscreenElement||document.webkitFullscreenElement)
        await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
      else await (body.requestFullscreen||body.webkitRequestFullscreen).call(body);
    }catch{hint('Full screen is unavailable.')}
  }
  $('fs').hidden=!(body.requestFullscreen||body.webkitRequestFullscreen);
  $('fs').onclick=full;$('glide').onclick=tour;$('home').onclick=home;
  $('enter').onclick=()=>enter();$('clean').onclick=()=>controls();
  $('help').onclick=$('close').onclick=help;$('cover').onclick=()=>controls();
  $('dismiss').onclick=()=>{$('orientation').hidden=dismissed=true};
  info.onclick=e=>{if(e.target===info){
    const r=info.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)info.close();
  }};
  view.addEventListener('pointerdown',()=>{if(active&&glide)cancel()});
  view.onwheel=e=>{
    if(!active||e.ctrlKey)return;
    const px=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    e.preventDefault();cancel();framed=false;
    state.zoom=clamp(state.zoom*exp(-px*.0012),min(.67,frameZoom(camera.aspect)),2.8);
  };
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||info.open)return;
    const k=e.code;
    if(k==='Slash'&&!e.repeat)return help();
    if(!ready)return;
    if(/^(Key[WASDQE]|Arrow(Left|Right|Up|Down)|Page(Up|Down)|Shift(Left|Right))$/.test(k)){
      if(!active&&k.startsWith('Shift'))return;
      e.preventDefault();enter();cancel();keys.add(k);showKeys();return;
    }
    if(e.repeat)return;
    if(k==='KeyG'&&active)tour();
    if(k==='KeyH')controls();
    if(k==='KeyR'&&active){
      cancel();clear();
      framed=false;
      tripod=true; // Preserve the current height if a tour was interrupted.
      state.pitch=0;state.zoom=1;
    }
    if(k==='KeyF')full();
    if(k==='Escape'&&clean)controls(false);
    if(k==='Enter'&&!active&&e.target.tagName!=='BUTTON')enter();
  });
  window.addEventListener('keyup',e=>{if(keys.delete(e.code))showKeys()});
  window.addEventListener('resize',size);
  window.addEventListener('blur',clear);
  document.addEventListener('fullscreenchange',()=>{body.classList.toggle('fullscreen',!!document.fullscreenElement);size()});
  async function load(){
    if(signal.aborted)return;
    try{
      if (MuseumVisit.embedded) {
        const original=document.createElement('script');
        original.src='../../gallery/prints/66.js?v=2';
        original.fetchPriority='low';
        original.onload=async()=>{
          if(signal.aborted)return;
          const src=await MuseumArt.url(65);
          if(!signal.aborted)WalkMaps.showPrint(src);
        };
        document.head.append(original);
      }
      const images=await WalkMaps.first();
      if(signal.aborted)return;
      renderer=new T.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'});
      const limit=min(mobile?2900:4300,renderer.capabilities.maxTextureSize);
      // The high-resolution original is reserved for the print control.
      // Only low-frequency differences in sunset exposure are needed by
      // the materials. Decode them without browser image colour conversion.
      for(const [key,{width,height,delta}] of Object.entries(window.coastLighting)){
        const rgb=atob(delta),rgba=new Uint8Array(width*height*4);
        for(let i=0,j=0;i<rgb.length;i+=3,j+=4){
          rgba[j]=rgb.charCodeAt(i);rgba[j+1]=rgb.charCodeAt(i+1);
          rgba[j+2]=rgb.charCodeAt(i+2);rgba[j+3]=255;
        }
        const map=tex[key]=new T.DataTexture(rgba,width,height,T.RGBAFormat);
        map.minFilter=map.magFilter=T.LinearFilter;
        map.needsUpdate=true;
      }
      for(const [key,img] of images){
        const source=WalkMaps.fit(img,limit);
        const map=tex[key]=new T.Texture(source);map.flipY=false;
        map.anisotropy=mobile?2:Math.min(8,renderer.capabilities.getMaxAnisotropy?.()||4);
        if(['stone','grit','sage','strata','bluff'].includes(key))
          map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
        if(key==='joint'||key==='spindrift')map.wrapS=map.wrapT=T.RepeatWrapping;
        map.needsUpdate=true;
      }
      coast=await createCoast(renderer,camera,tex,mobile,()=>{dirty=2},signal);
      if(signal.aborted){coast.dispose();return}
      await MuseumVisit.standby(()=>{framed=true;state=origin();size();frame()});
      if(signal.aborted)return;
      ready=true;enter(true);
      body.classList.add('loaded');body.classList.remove('opening');
      raf=requestAnimationFrame(tick);
      WalkMaps.detail(tex,()=>{dirty=2},{limit});
    }catch(error){
      if(signal.aborted)return;
      ready=false;
      if(MuseumVisit.embedded)throw error;
      console.error(error);home();
      $('notice').textContent='Couldn’t start the beach walk. Check WebGL and reload the page.';
      $('notice').style.display='block';
    }
  }
  view.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;home()});
  view.addEventListener('webglcontextrestored',()=>{ready=!!coast&&!signal.aborted;if(ready)enter()});
  MuseumVisit.connect(load);
  window.addEventListener('pagehide',e=>{
    if(e.persisted||signal.aborted)return;
    ready=active=false;
    lifetime.abort();
    clearTimeout(tipTimer);clearTimeout(hintTimer);
    cancelAnimationFrame(raf);coast?.dispose();
    Object.values(tex).forEach(map=>map.dispose());renderer?.dispose();
  });
})();
