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
    motionEnabled:()=>true,reducedMotion:{matches:false},
    pathTo:p=>[p],clear:()=>true,rayAt:noop,pickPhoto:()=>-1};
  ctx.window=ctx;
  runInNewContext(read('portals/navigation.js'),ctx);
  const guiding=runInNewContext([
    "'use strict';",section('const width =','const rooms ='),
    section('let route = []'),section('const angleDelta ='),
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
