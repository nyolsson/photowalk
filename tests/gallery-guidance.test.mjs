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

// Drive the gallery frame loop and the shared pointer handlers on a clear floor.
function setup() {
  const noop=()=>{}, view={style:{},setPointerCapture:noop};
  const pad={style:{},firstElementChild:{style:{}}};
  const ctx={view,innerWidth:1000,performance,document:{getElementById:()=>pad},$:()=>pad,
    mouseHint:{classList:{add:noop,remove:noop}},keyHints:new Map(),keys:new Set(),
    showPressedKey:noop,shortcuts:()=>false,updatePace:noop,updateWalkControls:noop,
    x:0,z:0,yaw:0,pitch:0,eye:330,then:0,walkSpeed:500,jumpOffset:()=>0,
    turned:false,raf:0,jumpStart:null,cameraHeight:330,
    visit:{},guests:{update:noop},edgePhone:false,entrance:null,draw:noop,schedule:noop,
    createFoyerInspector:()=>({current:null}),
    motionEnabled:()=>true,pathTo:p=>[p],clear:()=>true,rayAt:noop,pickPhoto:()=>-1};
  ctx.window=ctx;
  runInNewContext(read('portals/navigation.js'),ctx);
  const guiding=runInNewContext([
    "'use strict';",section('let route = []'),section('const angleDelta ='),
    section('function travel(', 'function viewingSpot('),
    section('function frame(now)', 'window.onblur = stopInput;'),
    '()=>route.length>0'
  ].join('\n'),ctx);
  let time=0;
  function advance(n) {
    for(let i=0;i<n;i++) ctx.frame(time+=20);
  }
  function drag(pointerType,clientX) {
    const e={button:0,pointerId:1,pointerType,clientX,clientY:300,timeStamp:time};
    view.onpointerdown(e);
    e.clientX-=220;
    e.clientY+=60;
    view.onpointermove(e);
    return ()=>view.onpointerup({...e,type:'pointerup'});
  }
  ctx.travel({x:0,z:-3000},1);
  advance(8);
  assert(guiding() && ctx.z<0 && ctx.yaw>0);
  return {ctx,guiding,advance,drag};
}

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
