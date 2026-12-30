import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const museum = read('gallery/museum.js');
function section(start,end='\n') {
  const a=museum.indexOf(start), b=museum.indexOf(end,a+1);
  assert(a>=0 && b>a,'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}

test('Auto ignores idle time and isolated hitches, then restores full detail between slow turns',()=>{
  let pending, wakes=0, now=0;
  const sample=runInNewContext(section('function motionSampling()', 'function makeInterior()')+'motionSampling()',{
    setTimeout(fn,ms){pending={fn,ms};return 1;},clearTimeout(){pending=null;},schedule(){wakes++;}
  });
  const move=ms=>sample.update(now+=ms,true);
  assert.equal(move(0),1);
  for (const ms of [16,16,86,16,16,16,500,33,33,33,16,16,16]) assert.equal(move(ms),1);
  for (let i=0;i<5;i++) assert.equal(move(34),1);
  assert.equal(move(34),2/3);
  assert.equal(sample.update(now+30,false),2/3);
  assert.equal(pending.ms,120);
  assert.equal(move(45),2/3);
  assert.equal(pending,null,'a new turn cancels the still redraw');
  assert.equal(sample.update(now+40,false),2/3);
  pending.fn();
  assert.equal(wakes,1);
  assert.equal(sample.update(now+150,false),1);
  assert.equal(move(550),2/3,'remember the motion budget across a short stop');
  assert.equal(move(5500),1,'probe fresh after inactivity');
  for (let i=0;i<6;i++) move(23);
  assert.equal(sample.update(now+10,false),.84);
  sample.reset();
  assert.equal(pending,null);
  assert.equal(move(10),1);
});

test('a fast stretch of movement recovers supersampling without toggling every few frames',()=>{
  const sample=runInNewContext(section('function motionSampling()', 'function makeInterior()')+'motionSampling()');
  let now=0;
  for (let i=0;i<=6;i++) sample.update(now+=24,true);
  for (let i=0;i<95;i++) assert.equal(sample.update(now+=10,true),.84);
  assert.equal(sample.update(now+=10,true),1);
});

test('Auto measures refresh independently of movement and targets up to 75 frames per second',()=>{
  for(const hz of [30,60,75,120,144]){
    let pending, serial=0, now=0;
    const document={hidden:false};
    const sample=runInNewContext(section('function motionSampling()', 'const floorLightStep')+'motionSampling()',{
      document, clearTimeout(){},
      requestAnimationFrame(fn){assert(!pending);pending=fn;return ++serial;},
      cancelAnimationFrame(id){assert.equal(id,serial);pending=null;}
    });
    sample.measure();
    sample.measure();
    for(let i=0;i<=12;i++){
      const tick=pending;
      pending=null;
      tick(now);
      now+=i===2 ? 100 : 1000/hz;
    }
    assert(!pending,'the probe must stop scheduling callbacks');
    const move=ms=>sample.update(now+=ms,true);
    const period=1000/Math.min(75,hz);
    assert.equal(move(0),1);
    for(let i=0;i<12;i++)assert.equal(move(period),1);
    // One bad window and normal timestamp jitter should not lower detail.
    for(const d of [2,1,1,2,1,1,1.12,.88,1,1.12,.88,1])assert.equal(move(d*period),1);
    for(let i=0;i<5;i++)assert.equal(move(1000/60),1);
    assert.equal(move(1000/60),hz>=75 ? .84 : 1);
    sample.reset();
    move(0);
    for(let i=0;i<11;i++)assert.equal(move((i%3===0 ? 2 : 1)*period),1);
    assert.equal(move(period),.84,'two repeated windows of missed frames');
    for(let i=0;i<102;i++)assert.equal(move(period),.84,'avoid oscillation at vsync');
    sample.measure();
    sample.reset();
    assert(!pending,'disposal cancels calibration');
  }
});

test('the motion light cache follows local time and falls back to full shading on unsupported GPUs',()=>{
  const make=runInNewContext(section('const floorLightStep', 'function makeInterior()')+'floorLighting',{
    width:9600,foyer:{back:15060}
  });
  for(const mode of ['normal','no extension','allocation failed','incomplete']){
    const light={}, neutral={}, surface={}, u={mirror:{}};
    let target=null, active, draws=0, allocations=0, deleted=false;
    const gl={
      isContextLost:()=>false, getExtension:()=>mode!=='no extension',
      createFramebuffer:()=>surface, bindFramebuffer(_,f){target=f;},
      texStorage2D(_,levels,format,w,h){
        assert.equal(active,light);
        assert.deepEqual([levels,w,h],[1,800,1255]);
        allocations++;
      },
      getTexParameter:()=>mode!=='allocation failed',
      framebufferTexture2D(){assert.equal(target,surface);},
      FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>mode==='incomplete' ? 0 : 1,
      viewport(){},uniform1f(loc,value){assert.equal(loc,u.mirror);assert.equal(value,0);},
      drawArrays(_,first,count){
        assert.equal(target,surface);
        assert.equal(active,neutral,'avoid reading the active render target');
        assert.deepEqual([first,count],[0,3]);
        draws++;
      },
      deleteTexture(tex){assert.equal(tex,light);deleted=true;},
      deleteFramebuffer(f){if(f)assert.equal(f,surface);}
    };
    const cache=make(gl,u,()=>light,(unit,tex)=>{assert.equal(unit,11);active=tex;},neutral);
    assert(!cache.current(10));
    cache.bake(10);
    cache.bake(10);
    assert.equal(cache.current(10),mode==='normal');
    assert(!cache.current(11));
    cache.bake(11);
    assert(!cache.current(10));
    assert.equal(cache.current(11),mode==='normal');
    assert.equal(target,null);
    assert.equal(allocations,mode==='no extension' ? 0 : 1);
    assert.equal(draws,mode==='normal' ? 2 : 0);
    if(draws)assert.equal(active,light);
    cache.dispose();
    assert(deleted);
  }
});

test('dialogs start on static titles and the welcome shortcut leaves controls to the browser',()=>{
  const html=read('index.html');
  for (const id of ['guideTitle','indexHeading','caption']) {
    const title=html.match(new RegExp('<(?:h2|span) id="'+id+'"[^>]*>'))[0];
    assert.match(title,/tabindex="-1"/);
    assert.match(title,/\bautofocus\b/);
  }
  const guideTitle={}, otherButton={};
  let clicks=0;
  const done={click(){clicks++;}};
  const shortcuts=runInNewContext(section('function shortcuts(', '// Room order follows')+'\nshortcuts',{
    viewer:{},index:{},guide:{open:true},$:id=>({guideTitle,done})[id]
  });
  for (const key of ['Enter',' ']) {
    let prevented=false;
    shortcuts({key,target:guideTitle,preventDefault(){prevented=true;}});
    assert(prevented);
    shortcuts({key,target:guideTitle,repeat:true,preventDefault:assert.fail});
    shortcuts({key,target:otherButton,preventDefault:assert.fail});
  }
  assert.equal(clicks,2);
});

test('an early choice runs once after the first complete frame, including with reduced motion',()=>{
  const noop=()=>{};
  for (const choice of ['enter','escape','delayed','retry']) {
    const events=[], nodes={}, $=id=>nodes[id]??={};
    let ready=false, timeout;
    const guide={classList:{contains:()=>true},close:()=>events.push('close')};
    const render=()=>events.push('frame');
    render.ready=()=>ready;
    const {draw}=runInNewContext([
      section('function draw(eyeHeight)', 'window.onresize ='),
      section('let pendingEntry =', 'function describeControls('),
      section("$('done').onclick =", 'guide.onclose ='),
      '({draw})'
    ].join('\n'),{$,guide,render,primaryTouch:()=>false,motionEnabled:()=>false,
      setTimeout(fn,ms){assert.equal(ms,15000);timeout=fn;return 1;},
      clearTimeout(){timeout=null;},location:{reload:()=>events.push('reload')},
      photos:[],selectedPhoto:-1,guideView:false,
      refitPrint:noop,map:noop,updateCaption:noop,living:{update:noop}});
    $('done').onclick({});
    assert.equal($('guideAction').textContent,'Loading gallery…');
    if (choice==='escape') guide.oncancel({preventDefault:noop});
    draw();
    assert.deepEqual(events,['frame']);
    if (choice==='delayed' || choice==='retry') {
      timeout();
      assert.equal($('guideAction').textContent,'Retry gallery');
      if (choice==='retry') {
        $('done').onclick({});
        assert.deepEqual(events,['frame','reload']);
        continue;
      }
    }
    ready=true;
    draw();
    draw();
    assert.deepEqual(events,['frame','frame','close','frame']);
    assert.equal($('guideAction').textContent,'Enter gallery');
    assert.equal(timeout,null);
  }
});

test('help offers the facing print, then a room landmark, even after a rehang',()=>{
  const first={row:0,id:10}, dome={row:0,id:51}, rome={row:2,id:41};
  const hangings=[first,dome,rome];
  const pick=runInNewContext(section('function guideLandmark(', 'function showGuideImage(')+'guideLandmark',{hangings});
  assert.equal(pick(0,first),first);
  assert.equal(pick(0),dome);
  assert.equal(pick(3),rome);
  dome.row=1;
  assert.equal(pick(0,rome),first);
  hangings.splice(2,1);
  assert.equal(pick(3),first);
});

test('the photo in help lands at a wall and only opens a still or walk when already there',()=>{
  const print={id:51,slot:51,row:0,title:'Half Dome in Violet'};
  const calls=[], nodes={mapLocation:{textContent:'Land and Tide'}};
  const context={
    $:id=>nodes[id]??={}, map(){}, currentRoom:()=>0, photos:[print], selectedPhoto:-1,
    innerWidth:1024, innerHeight:720, rayAt:(x,y)=>[x,y], pickPhoto:()=>0,
    guideLandmark:(_,facing)=>facing, printOpening:p=>p===print, printCaption:()=>'Yosemite',
    showGuideImage:p=>assert.equal(p,print), resumeGallery:()=>calls.push('close'),
    landAtPrint:p=>calls.push(p), selectPhoto:slot=>calls.push(slot)
  };
  const prepare=runInNewContext(section('function prepareDestination(', 'function moveGuideMap(')+'prepareDestination',context);
  prepare();
  assert.equal(nodes.guideRoom.textContent,'Land and Tide');
  assert.equal(nodes.destinationAction.textContent,'Take me there');
  nodes.guideDestination.onclick();
  context.selectedPhoto=0;
  prepare();
  assert.equal(nodes.destinationAction.textContent,'Open photo');
  nodes.guideDestination.onclick();
  print.walk=true;
  prepare();
  assert.equal(nodes.destinationAction.textContent,'Explore in 3D');
  nodes.guideDestination.onclick();
  assert.deepEqual(calls,['close',print,'close',51,'close',51]);
});

test('the guide returns the live plan, keyboard order and focus on Back',()=>{
  const buttons=Array.from({length:6},()=>({removeAttribute(key){if(key==='tabindex') delete this.tabIndex;}}));
  const holder=()=>({append(node){node.parentElement=this;}});
  const planHome=holder(), plan={parentElement:planHome,querySelectorAll:()=>buttons};
  const guide={dataset:{},open:true,classList:{remove(){},contains:()=>false},setAttribute(){},removeAttribute(){}};
  let focus;
  const nodes={guideMap:holder(),guidePace:holder()};
  const $=id=>nodes[id]??={focus:()=>{focus=id;}};
  runInNewContext(section('function moveGuideMap(', 'function showGuide('),{guide,$,plan,planHome});
  nodes.chooseRoom.onclick();
  assert.equal(plan.parentElement,nodes.guideMap);
  assert(buttons.every(b=>b.tabIndex===-1));
  assert.equal(focus,'guideTitle');
  nodes.guideBack.onclick();
  assert.equal(focus,'chooseRoom');
  assert.equal(plan.parentElement,planHome);
  assert(buttons.every(b=>!('tabIndex' in b)));
  nodes.openSettings.onclick();
  assert.equal(nodes.guideTitle.textContent,'Options');
  assert.equal(guide.dataset.page,'controls');
  nodes.guideBack.onclick();
  assert.equal(focus,'openSettings');
});

test('splash and in-gallery Options share the same page, settings and speed control',()=>{
  for (const touch of [true,false]) {
    const classes=new Set(),nodes={},noop=()=>{};
    let focus;
    const $=id=>nodes[id]??={
      focus(){focus=id;},append(child){child.parentElement=this;},setAttribute:noop,removeAttribute:noop,
      after:noop,prepend:noop,querySelector:()=>({}),click(){this.onclick({});}
    };
    const guide={
      dataset:{},classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k),
        toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
      setAttribute:noop,removeAttribute:noop,showModal(){this.open=true;},close(){this.open=false;this.onclose();}
    };
    const radios=['auto','high','light'].map(value=>({value}));
    $('viewModes').querySelectorAll=()=>radios;
    $('quality').value='auto';
    $('quality').dispatchEvent=e=>assert.equal(e.type,'change');
    const planHome={},walkControls=$('walkControls');
    const showGuide=runInNewContext([
      section('let pendingEntry =','// Request fullscreen'),
      section('function moveGuideMap(', '// Anchor the shrinking splash'),
      section("$('closeGuide').onclick =", "$('moreGuide').ontoggle ="),
      'showGuide'
    ].join('\n'),{
      $,guide,planHome,plan:{parentElement:planHome},walkControls,location:{protocol:'https:'},
      stopInput:noop,guidePhoto:{},prepareDestination:noop,describeTouch:noop,updateScreenControl:noop,
      welcomeTitle:'Nathan Olsson',joystickEnabled:true,controlsToggle:{},motionEnabled:()=>false,
      simulatedVisitors:{checked:false},Event,render:{ready:()=>true},primaryTouch:()=>touch,
      enterScreen:noop,finishEntrance:noop,makeScrollRoom:noop,schedule:noop,edgePhone:false,clearTimeout:noop
    });
    showGuide(true,touch);
    for(const back of ['guideBack','closeGuide','escape']){
      $('showControls').click();
      assert.equal(guide.dataset.page,'controls');
      assert(!classes.has('cover') && classes.has('welcome'));
      assert.equal($('guideTitle').textContent,'Options');
      assert.equal($('guideBackLabel').textContent,'Back to welcome');
      assert.equal($('guideAction').textContent,'Enter gallery');
      assert.equal($('guideKeys').hidden,touch);
      assert.equal($('stickSetting').hidden,!touch);
      assert.equal($('pace').parentElement,$('guidePace'));
      assert.equal(focus,'guideTitle');
      if(back==='escape')guide.oncancel({preventDefault:noop});
      else $(back).click();
      assert(guide.open && classes.has('cover'));
      assert.equal(guide.dataset.page,undefined);
      assert.equal($('guideTitle').textContent,'Nathan Olsson');
      assert.equal($('pace').parentElement,walkControls);
      assert.equal(focus,'showControls');
    }
    $('showControls').click();
    $('viewModes').onchange({target:radios[2]});
    $('controlDetails').onchange();
    assert.match($('viewHint').textContent,/smoother/);
    $('done').click();
    assert(!guide.open);
    assert.equal($('pace').parentElement,walkControls);
    showGuide(false,touch);
    $('openSettings').click();
    assert.equal(guide.dataset.page,'controls');
    assert.equal($('guideBackLabel').textContent,'Back to guide');
    assert.equal($('guideAction').textContent,'Resume visit');
    assert.equal($('pace').parentElement,$('guidePace'));
    assert(radios[2].checked);
  }
});

test('help follows the active input and joystick',()=>{
  const nodes={}, context={window:{},guide:{classList:{contains:()=>false}},joystickEnabled:true,
    controlsToggle:{hidden:true},stopInput(){},
    $:id=>nodes[id]??={setAttribute(name,value){this[name]=value;}}, describeTouch(){}};
  const steps = ['Open a photo','Walk','Look around'];
  const moveOpen = (step, index)=>{
    assert.equal(step,nodes.guideOpenStep);
    const [open]=steps.splice(steps.indexOf('Open a photo'),1);
    steps.splice(index,0,open);
  };
  nodes.guideBasics = {prepend:step=>moveOpen(step,0)};
  nodes.guideLookStep = {after:step=>moveOpen(step,2)};
  const checkTouch = ()=>{
    assert.deepEqual(steps,['Walk','Look around','Open a photo']);
    assert.equal(nodes.guideOpenTip.textContent,'Tap to get closer. Tap again for full screen.');
  };
  const describe=runInNewContext([
    section('function describeControls(', '// Request fullscreen'),
    section("$('stickSetting').onclick =", '// Reuse the early welcome'),
    'describeControls'
  ].join('\n'),context);
  const cue=()=>['guideWalkKeys','guideJoystick','guideFloor'].filter(id=>!nodes[id].hidden);
  describe(false);
  assert(context.controlsToggle.hidden);
  assert(!nodes.guideKeys.hidden && nodes.guideTouchTips.hidden);
  assert.deepEqual(cue(),['guideWalkKeys']);
  assert.match(nodes.guideWalkTip.textContent,/Double-click.*WASD/);
  assert.match(nodes.view['aria-label'],/WASD/);
  describe(true);
  assert(!context.controlsToggle.hidden);
  assert.equal(nodes.stickSetting['aria-pressed'],'true');
  assert(nodes.guideKeys.hidden && !nodes.guideTouchTips.hidden);
  assert.deepEqual(cue(),['guideJoystick']);
  assert.match(nodes.guideWalkTip.textContent,/left.*double-tap/);
  assert.doesNotMatch(nodes.view['aria-label'],/WASD/);
  checkTouch();
  nodes.stickSetting.onclick();
  assert.equal(context.joystickEnabled,false);
  assert.equal(nodes.stickSetting['aria-pressed'],'false');
  assert.equal(nodes.lookGesture.textContent,'Drag anywhere');
  assert.deepEqual(cue(),['guideFloor']);
  checkTouch();
  assert.match(nodes.guideLookTip.textContent,/anywhere/);
  assert.match(nodes.guideWalkTip.textContent,/Double-tap/);
  assert.doesNotMatch(nodes.guideWalkTip.textContent,/joystick|WASD/);
  assert.doesNotMatch(nodes.view['aria-label'],/joystick|WASD/);
  describe(false);
  assert(!context.controlsToggle.hidden,'A hybrid device keeps the restore button after keyboard help');
  assert.deepEqual(steps,['Open a photo','Walk','Look around']);
  assert.equal(nodes.guideOpenTip.textContent,'Click a photo to get closer. Click again to open it.');
  assert.deepEqual(cue(),['guideWalkKeys']);
  assert.match(nodes.guideWalkTip.textContent,/WASD/);
});

test('looking up sharper guide plates never starts a print request',()=>{
  const art=runInNewContext(read('gallery/art.js')+'\nwindow.MuseumArt',{window:{}});
  assert.equal(art.cached(51),undefined);
  art.store(52,'resident');
  assert.equal(art.cached(51),'resident');
});

// Drive the gallery frame loop and the shared pointer handlers on a clear floor.
function setup({glide=true,touch=false}={}) {
  const noop=()=>{}, view={style:{},dataset:{},matches:()=>false,setPointerCapture:noop};
  const label={hidden:true,style:{},offsetWidth:104,offsetHeight:20};
  const pad={style:{},firstElementChild:{style:{}}};
  const controls=new Set(), timers=new Map();
  let time=0;
  function tick(ms) {
    time+=ms;
    for (const [fn,due] of timers) if (due<=time) {
      timers.delete(fn);
      fn();
    }
  }
  const toggle={hidden:true,setAttribute(name,value){this[name]=value;}};
  const panel={inert:false,classList:{
    add:name=>controls.add(name),contains:name=>controls.has(name),
    toggle:(name,on)=>on?controls.add(name):controls.delete(name)
  }};
  const ctx={view,speed:{},innerWidth:1000,innerHeight:720,performance,document:{getElementById:()=>pad},
    $:id=>({walkControls:panel,controlsToggle:toggle,cursorLabel:label})[id]??pad,matchMedia:()=>({matches:touch}),
    setTimeout(fn,delay){timers.set(fn,time+delay);return fn;},clearTimeout:fn=>timers.delete(fn),
    mouseHint:{classList:{add:noop,remove:noop}},keyHints:new Map(),keys:new Set(),
    showPressedKey:noop,shortcuts:()=>false,updatePace:noop,
    x:0,z:0,yaw:0,pitch:0,eye:330,then:0,walkSpeed:500,jumpOffset:()=>0,
    raf:0,jumpStart:null,cameraHeight:330,
    visit:{},guests:{update:noop},edgePhone:false,entrance:null,draw:noop,schedule:noop,
    createFoyerInspector:()=>({current:null}),
    motionEnabled:()=>true,reducedMotion:{matches:false},
    displays:[],photos:[],pathTo:p=>[p],clear:()=>true,rayAt:()=>({}),pickPhoto:()=>-1};
  ctx.window=ctx;
  runInNewContext(read('portals/navigation.js'),ctx);
  const guiding=runInNewContext([
    "'use strict';",read('gallery/lighting.js')+'\n'+section('const width =','const rooms ='),
    section('let route = []'),section('const angleDelta ='),
    section('function travel(', 'function viewingSpot('),
    section('const walkControls =', '// Small transparent sprites'),
    section('function moveBy(', 'window.onblur = stopInput;'),
    '()=>route.length>0'
  ].join('\n'),ctx);
  function advance(n, ms=20) {
    for(let i=0;i<n;i++) {
      tick(ms);
      ctx.frame(time);
    }
  }
  function drag(pointerType,clientX) {
    const e={button:0,pointerId:1,pointerType,clientX,clientY:300,timeStamp:time};
    view.onpointerdown(e);
    e.clientX-=220;
    e.clientY+=60;
    view.onpointermove(e);
    return ()=>view.onpointerup({...e,type:'pointerup'});
  }
  if (glide) {
    ctx.travel({x:0,z:-3000},1);
    advance(8);
    assert(guiding() && ctx.z<0 && ctx.yaw>0);
  }
  return {ctx,guiding,advance,drag,controls,timers,tick,label,panel,toggle};
}

test('walking and guided approaches keep their pace when frames take 50–200 ms',()=>{
  for (const fps of [60,20,15,10,8,5]) {
    const {ctx,advance}=setup({glide:false});
    ctx.onkeydown({key:'w'});
    advance(1);
    const start=ctx.z;
    let draws=0;
    ctx.draw=()=>draws++;
    advance(fps,1000/fps);
    assert(Math.abs(ctx.z-start+500)<1e-6, 'walk at '+fps+' fps');
    assert.equal(draws,fps);
    const guide=setup();
    const from=guide.ctx.z;
    guide.advance(fps,1000/fps);
    assert(Math.abs(guide.ctx.z-from+1850)<1e-6, 'guide at '+fps+' fps');
  }
});

test('slow frames still check obstacles and a resumed tab never replays the pause',()=>{
  const {ctx,advance}=setup({glide:false});
  ctx.walkSpeed=2620;
  ctx.clear=(_,z)=>z>=-180 || z<=-380;
  ctx.onkeydown({key:'w'});
  advance(1);
  advance(1,200);
  assert(ctx.z>=-180 && ctx.z<-100);
  ctx.stopInput();
  ctx.clear=()=>true;
  const start=ctx.z;
  ctx.onkeydown({key:'w'});
  advance(1,180);
  advance(1,3000);
  assert(start-ctx.z<100);
});

test('gallery mouse labels wait once per exhibit, track the pointer and avoid screen edges',()=>{
  const {ctx,timers,tick,label}=setup({glide:false});
  const {view}=ctx;
  ctx.photos=[{id:51},{id:65,walk:'the-keyhole'}];
  let slot=0;
  ctx.pickPhoto=()=>slot;
  const move=(clientX,clientY)=>view.onpointermove({pointerType:'mouse',clientX,clientY});
  function reveal(){
    assert.equal(timers.size,1);
    tick(200);
    assert.equal(label.hidden,false);
  }
  move(440,310);
  const [first]=timers.keys();
  assert.equal(view.dataset.cursor,'photo');
  assert(label.hidden);
  move(460,320);
  assert(timers.has(first));
  reveal();
  assert.equal(label.textContent,'View photograph');
  assert.equal(label.style.transform,'translate(473px,310px)');
  move(990,718);
  assert.equal(label.style.transform,'translate(873px,692px)');
  slot=1;
  move(550,5);
  assert.equal(view.dataset.cursor,'walk');
  assert(label.hidden);
  reveal();
  assert.equal(label.textContent,'Step inside');
  assert.equal(label.style.transform,'translate(563px,8px)');
  const gear={model:'r5'};
  ctx.pickGear=()=>gear;
  move(570,450);
  assert.equal(view.dataset.cursor,'inspect');
  reveal();
  assert.equal(label.textContent,'Inspect');
  view.onpointerleave();
  assert.equal(view.dataset.cursor,undefined);
  assert(label.hidden);
  move(570,450);
  view.onpointerleave();
  assert.equal(timers.size,0);
});

test('dragging, walking and touch never leave a stale gallery action behind',()=>{
  const {ctx,timers,label,drag,advance,tick}=setup({glide:false});
  const {view}=ctx;
  ctx.photos=[{id:51}];
  ctx.pickPhoto=()=>0;
  const mouse={pointerType:'mouse',clientX:450,clientY:320};
  view.onpointermove(mouse);
  const release=drag('mouse',450);
  assert.equal(timers.size,0);
  assert.equal(view.dataset.cursor,'drag');
  assert(label.hidden);
  release();
  assert.equal(view.dataset.cursor,undefined);
  view.onpointermove(mouse);
  ctx.onkeydown({key:'w'});
  advance(1);
  assert.equal(view.dataset.cursor,undefined);
  tick(200);
  assert(label.hidden);
  ctx.onkeyup({key:'w'});
  advance(1);
  assert.equal(view.dataset.cursor,'photo');
  ctx.stopInput();
  view.onpointermove({...mouse,pointerType:'touch'});
  assert.equal(view.dataset.cursor,undefined);
  assert.equal(timers.size,0);
});

test('arrival, a quick turn, blocked input and short steps keep the legend visible',()=>{
  const {ctx,advance,drag,controls,timers}=setup({glide:false});
  ctx.entrance={};
  ctx.stepEntrance=()=>{ctx.x+=90;ctx.entrance=null;};
  advance(1);
  drag('mouse',300)();
  advance(2);
  ctx.clear=()=>false;
  ctx.onkeydown({key:'w'});
  advance(50);
  assert.equal(controls.size,0);
  ctx.clear=()=>true;
  const start=[ctx.x,ctx.z];
  advance(4);
  assert.notDeepEqual([ctx.x,ctx.z],start);
  assert.equal(controls.size,0);
  ctx.onkeyup({key:'w'});
  advance(100);
  assert.equal(controls.size,0);
  assert.equal(timers.size,0);
});

test('a short floor glide or instant move keeps the legend visible',()=>{
  for (const motion of [true,false]) {
    const {ctx,advance,controls,timers}=setup({glide:false});
    ctx.motionEnabled=()=>motion;
    ctx.travel({x:80,z:0},0,true);
    advance(1);
    assert.equal(controls.size,0);
    advance(100);
    assert.equal(ctx.x,80);
    assert.equal(controls.size,0);
    assert.equal(timers.size,0);
  }
});

test('a long glide hides the legend and stopping the glide brings it back',()=>{
  const {ctx,advance,controls,tick}=setup();
  advance(40);
  assert(controls.has('moving'));
  ctx.stopInput();
  tick(799);
  assert(controls.has('moving'));
  tick(1);
  assert(!controls.has('moving'));
});

test('walking after a speed adjustment returns focus to the gallery',()=>{
  const {ctx}=setup({glide:false});
  let focused=false;
  ctx.view.focus=()=>{focused=true;};
  ctx.onkeydown({key:'w',target:ctx.speed});
  assert(focused);
});

test('hiding the touch panel leaves joystick movement and speed alone through stops and restarts',()=>{
  const {ctx,panel,toggle,controls,advance,drag,timers}=setup({glide:false,touch:true});
  ctx.speed.valueAsNumber=100;
  const stop=drag('touch',300);
  assert(!toggle.hidden);
  advance(10);
  assert.equal(timers.size,1);
  toggle.onclick();
  assert.equal(timers.size,0);
  assert(panel.inert);
  assert.equal(toggle['aria-expanded'],'false');
  assert.equal(toggle['aria-label'],'Show walking controls');
  const start=ctx.x;
  advance(55);
  assert(ctx.x<start,'A held joystick keeps walking when the panel disappears');
  stop();
  advance(55);
  const again=drag('touch',300);
  advance(55);
  again();
  advance(55);
  assert.equal(ctx.yaw,0,'The left thumb still walks instead of turning');
  assert(panel.inert);
  assert(!controls.has('moving'));
  toggle.onclick();
  assert(!panel.inert);
  assert.equal(toggle['aria-expanded'],'true');
  assert.equal(toggle['aria-label'],'Hide walking controls');
  assert.equal(ctx.speed.valueAsNumber,100);
});

test('the eye restores a faded panel immediately and rapid taps cancel pending reveals',()=>{
  const {panel,toggle,controls,advance,drag,tick}=setup({glide:false,touch:true});
  const stop=drag('touch',300);
  advance(45);
  assert(controls.has('moving'));
  assert(!panel.inert);
  assert.equal(toggle['aria-expanded'],'false');
  stop();
  advance(1);
  toggle.onclick();
  assert(!controls.has('moving'));
  assert.equal(toggle['aria-expanded'],'true');
  toggle.onclick();
  toggle.onclick();
  toggle.onclick();
  tick(1000);
  assert(panel.inert);
  assert.equal(toggle['aria-expanded'],'false');
  toggle.onclick();
  const nextStop=drag('touch',300);
  advance(45);
  assert(controls.has('moving'),'Auto-hide resumes on the next walk');
  nextStop();
  advance(45);
  assert.equal(toggle['aria-expanded'],'true');
});

for(const touch of [false,true]) {
  test((touch?'Touch':'Desktop')+' legend waits 800 ms for sustained movement and rest',()=>{
    const {ctx,advance,controls,tick,drag}=setup({glide:false,touch});
    function walk(){
      if (touch) return drag('touch',300);
      ctx.onkeydown({key:'w'});
      return ()=>ctx.onkeyup({key:'w'});
    }
    const stop=walk();
    advance(40); // First moving frame starts the timer.
    tick(19);
    assert(!controls.has('moving'));
    tick(1);
    assert(controls.has('moving'));
    stop();
    advance(30);
    const stopAgain=walk();
    advance(20);
    assert(controls.has('moving'),'brief pause must not reveal controls');
    stopAgain();
    advance(1);
    tick(799);
    assert(controls.has('moving'));
    tick(1);
    assert(!controls.has('moving'));
  });
}

function towardGear(){
  const walk=setup();
  const {ctx}=walk;
  ctx.onkeydown({key:'w'});
  Object.assign(ctx,{x:1200,z:12880-2100,yaw:Math.PI,pitch:.1});
  return walk;
}

test('walking up to the gear room, stopping and backing up keep the chosen view',()=>{
  const {ctx,advance}=towardGear();
  const {yaw,pitch,z}=ctx;
  function steady(frames) {
    for(let i=0;i<frames;i++) {
      advance(1);
      assert.equal(ctx.pitch,pitch);
      assert.equal(ctx.yaw,yaw);
    }
  }
  steady(75);
  assert.equal(ctx.z,z+750);
  ctx.onkeyup({key:'w'});
  steady(40);
  assert.equal(ctx.z,z+750);
  ctx.onkeydown({key:'s'});
  steady(75);
  assert.equal(ctx.z,z);
  ctx.onkeyup({key:'s'});
  ctx.onkeydown({key:'w'});
  steady(220);
  assert(ctx.z>12880);
});

test('a floor glide under the foyer print keeps the visitor’s pitch',()=>{
  const {ctx,advance,guiding}=towardGear();
  const {x,yaw,pitch}=ctx;
  ctx.travel({x,z:12880},yaw,true);
  advance(6);
  assert(guiding() && ctx.z>12880-1600);
  assert.equal(ctx.pitch,pitch);
  advance(40);
  assert(!guiding());
  assert.equal(ctx.pitch,pitch);
});

test('the entrance respects manual look, off-axis movement and motion preferences',()=>{
  for(const state of [{reducedMotion:{matches:true}},{motionEnabled:()=>false},{x:1800}]){
    const {ctx,advance}=towardGear();
    Object.assign(ctx,state);
    advance(75);
    assert.equal(ctx.pitch,.1);
  }
  const {ctx,advance,drag}=towardGear();
  advance(30);
  drag('mouse',300)();
  const manual=ctx.pitch;
  assert.notEqual(manual,.1);
  advance(40);
  assert.equal(ctx.pitch,manual);
});

for(const [device,start] of [['mouse',300],['touch',650]]) {
  test(device+' look keeps the destination and releases the camera until the next glide',()=>{
    const {ctx,guiding,advance,drag}=setup();
    const before=ctx.yaw;
    drag(device,start)();
    advance(24); // Let the touch filter consume the drag before checking the final view.
    const {yaw,pitch}=ctx;
    assert(guiding() && yaw<before-.7 && pitch<-.08);
    advance(200);
    assert(!guiding());
    assert.deepEqual([ctx.x,ctx.z,ctx.yaw,ctx.pitch],[0,-3000,yaw,pitch]);
    ctx.travel({x:900,z:-3000},1.5);
    advance(200);
    assert.deepEqual([ctx.x,ctx.z,ctx.yaw],[900,-3000,1.5]);
  });
}

test('the left thumb and each movement key interrupt a glide immediately',()=>{
  for(const key of ['stick','w','a','s','d']) {
    const {ctx,guiding,advance,drag}=setup();
    const before=[ctx.x,ctx.z];
    if(key==='stick') drag('touch',300);
    else ctx.onkeydown({key});
    assert(!guiding(),key);
    advance(2);
    assert.notDeepEqual([ctx.x,ctx.z],before,key);
  }
});

test('the welcome Index opens immediately without a rendered frame',()=>{
  for (const [protocol,url] of [['https:','gallery/'],['file:','gallery/index.html']]) {
    const calls=[],button={};
    runInNewContext(section('function openList()', "$('openIndex').onclick ="),{
      $:id=>{assert.equal(id,'guideIndex');return button;},
      location:{protocol,assign:s=>calls.push(s)},
      guide:{open:true,classList:{contains:name=>name==='welcome'}}
    });
    button.onclick();
    assert.deepEqual(calls,[url]);
  }
});

test('direct links offer a retry and still accept late arrivals, clearing the timer on every exit',async()=>{
  for (const result of ['fast','slow','failure']) {
    let timer,reloads=0;
    const button={},delay={
      open:false,showModal(){this.open=true;},close(){this.open=false;},
      querySelector:()=>button
    };
    const pending=Promise.withResolvers();
    const visit=runInNewContext(section('async function loadLinkedGallery()', 'const { photoTitles,')+'loadLinkedGallery()',{
      window:{museumSplash:{loadGallery:()=>pending.promise}},
      setTimeout(fn,ms){assert.equal(ms,15000);timer=fn;return 1;},
      clearTimeout(){timer=null;},location:{reload(){reloads++;}},
      document:{getElementById:id=>{assert.equal(id,'linkDelay');return delay;}}
    });
    assert.equal(delay.open,false);
    if(result!=='fast'){
      timer();
      assert.equal(delay.open,true);
      button.onclick();
      assert.equal(reloads,1);
    }
    if(result==='failure'){
      pending.reject(new Error('offline'));
      await assert.rejects(visit,/offline/);
    }else{
      pending.resolve('ready');
      assert.equal(await visit,'ready');
    }
    assert.equal(timer,null);
    assert.equal(delay.open,false);
  }
});
