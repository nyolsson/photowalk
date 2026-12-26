import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

function museum() {
  const read=name=>readFileSync(new URL('../gallery/'+name+'.js',import.meta.url),'utf8');
  const src=read('museum');
  function part(start,end) {
    const a=src.indexOf(start), b=src.indexOf(end,a+1);
    assert(a>=0 && b>a);
    return src.slice(a,b);
  }
  const sprites=[], timers=new Set();
  const brush=new Proxy({strokes:0,stroke(){this.strokes++;}}, {get:(obj,key)=>obj[key] ?? (()=>{})});
  const env=createContext({
    window:{}, document:{
      querySelector:()=>({after:el=>sprites.push(el)}),getElementById:()=>({}),
      createElement:()=>({style:{},setAttribute(){},getContext:()=>brush})
    },
    render:{ready:()=>true}, innerWidth:1280,innerHeight:720,
    walls:{has:()=>true}, navigator:{connection:{saveData:true}},
    visit:{active:false},guide:{},viewer:{},index:{},motionEnabled:()=>true,
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn)
  });
  const run=code=>runInContext(code,env);
  for(const file of ['collection','../3d/registry','frames','interactive','afterlight'])run(read(file));
  run(part('const { photoTitles,','const keys =')+
    part('const blockers =','// One visitor preference')+
    part('function viewingSpot(', 'function approach(')+
    part('function roomStart()', 'function atDoor()')+
    part('function museumGuests()', 'function frame(now)').replace('return {update,stop}', 'return {update,stop,byRoom}'));
  run('x=photos[8].x; z=photos[8].z+2070; yaw=.48; pitch=-.075');
  function visible(now=5900){
    run('guests.update('+now+')');
    return sprites.filter(el=>!el.hidden);
  }
  return {env,run,visible,timers,brush,build:()=>run(part('function architecture()', 'function createProgram(')+'architecture();')};
}

test('museum parties stay visible in front of a focused photograph and allow passing through',()=>{
  const {run,visible}=museum();
  const family=visible();
  assert.equal(family.length,3);
  for (const el of family) assert.match(el.style.cssText,/pointer-events:none/);
  const opacity=family.map(el=>el.style.opacity);
  run('yaw=0');
  assert.deepEqual(visible().map(el=>el.style.opacity),opacity);
  run('galleryZoom=2');
  assert.equal(visible().length,0);
  run('galleryZoom=1; z=photos[8].z+1480');
  assert.equal(visible().length,0);
  run('yaw=.48');
  assert.equal(visible().length,3);
  run('z=photos[8].z+495');
  assert(run('clear(x,z)'));
  assert.equal(visible().length,0);
});

test('guest clock is independent of rendering and stops outside active museum viewing',()=>{
  const {env,visible,timers,run}=museum();
  for(const target of [env.visit,env.guide,env.index,env.viewer,env.document]) {
    const key=target===env.visit?'active':target===env.document?'hidden':'open';
    assert.equal(visible().length,3);
    assert.equal(timers.size,1);
    target[key]=true;
    assert.equal(visible().length,0);
    assert.equal(timers.size,0);
    target[key]=false;
  }
  env.motionEnabled=()=>false;
  assert.equal(visible().length,0);
  assert.equal(timers.size,0);
  env.motionEnabled=()=>true;
  run('x=left;z=end-470');
  assert.equal(visible().length,0);
  assert.equal(timers.size,0);
});

test('Through the Frame has one moving trio left of the centre print that clears on approach and exit',()=>{
  const {env,run,visible,timers,build}=museum();
  const model=build();
  run('blockers').push(...model.faces.filter(q=>[1,2,17].includes(q.type) && q.d[1]<0));
  run('x=roomStart(); z=interactive.z0; yaw=Math.PI/2; pitch=.102; walkOverview=true');
  const trio=visible();
  assert.equal(trio.length,3);
  assert.equal(timers.size,1);
  const first=trio.map(el=>el.style.transform);
  visible(12200);
  assert(trio.every((el,i)=>el.style.transform!==first[i]));
  for (const [w,h] of [[1280,720],[375,812]]) {
    env.innerWidth=w;
    env.innerHeight=h;
    for (const time of [5900,9600,12200]) {
      const figures=visible(time);
      assert.equal(figures.length,3);
      for (const el of figures) {
        const [,left,scale]=el.style.transform.match(/translate3d\(([^p]+)px,.*scale\(([^)]+)\)/);
        const centre=Number(left)+el.width*Number(scale)/2;
        assert(centre>0 && centre<w*.4,'stay in view and left of the centre print');
        assert.match(el.style.cssText,/pointer-events:none/);
      }
    }
  }
  env.motionEnabled=()=>false;
  assert.equal(visible().length,0);
  assert.equal(timers.size,0);
  env.motionEnabled=()=>true;
  assert.equal(visible().length,3);
  const opacity=trio.map(el=>Number(el.style.opacity));
  run('x=middleWidth-thick/2; walkOverview=false; pitch=0');
  visible();
  for (const [i,el] of trio.entries()) {
    assert(!el.hidden && el.style.opacity>0 && el.style.opacity<opacity[i]);
  }
  run('x=middleWidth-1750; pitch=.08');
  visible();
  assert(trio.every(el=>el.hidden));
  for (const [w,h] of [[1280,720],[375,812]]) {
    env.innerWidth=w;
    env.innerHeight=h;
    for (const p of run('interactive.tour')) {
      env.print=p;
      run('({x,z,yaw}=preparePrintView(print))');
      assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))'),p.slot);
      for (const time of [5900,9600,12200]) assert.equal(visible(time).length,0,p.title);
    }
  }
});

test('after a single camera frame the guest timer animates poses and walking by itself',()=>{
  const {env,visible,timers,brush}=museum();
  const family=visible(), before=family.map(el=>el.style.transform);
  const strokes=brush.strokes;
  // The mock scene has no frame scheduler, WebGL draw, or network API.
  function tick(time) {
    assert.equal(timers.size,1);
    env.performance={now:()=>time};
    const [wake]=timers;
    timers.delete(wake);
    wake();
  }
  tick(8600);
  assert(brush.strokes>strokes,'the resting pose should change');
  tick(15500);
  assert.notDeepEqual(family.map(el=>el.style.transform),before);
  env.visit.active=true;
  tick(15600);
  assert.equal(timers.size,0);
  assert(family.every(el=>el.hidden));
});

test('four parties per main hall and one in Through the Frame have unobstructed routes',()=>{
  const {run,build}=museum();
  build();
  const clear=run('clear'), halls=run('guests.byRoom');
  assert.deepEqual(Object.values(halls).map(h=>h.reduce((n,g)=>n+g.people.length,0)),[6,8,10,3]);
  for (const [row,hall] of Object.entries(halls)) {
    assert.equal(hall.length,row==='4'?1:4);
    const prior=[];
    for (const group of hall) {
      const {from,people}=group;
      assert(people.length<=3);
      const path=[];
      for (const p of people) for(let i=0;i<=32;i++) {
        const X=p.x+p.dx*i/32, Z=p.z+p.dz*i/32;
        assert(clear(X,Z),'blocked near print '+(from.id+1));
        assert(prior.every(([a,b])=>Math.hypot(X-a,Z-b)>500),'crowded near print '+(from.id+1));
        path.push([X,Z]);
      }
      prior.push(...path);
    }
  }
});
