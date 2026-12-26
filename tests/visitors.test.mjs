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
    visit:{active:false},guide:{},viewer:{},index:{},motionEnabled:()=>true,
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn)
  });
  const run=code=>runInContext(code,env);
  for(const file of ['collection','../3d/registry','frames','interactive','afterlight'])run(read(file));
  run(part('const { photoTitles,','const keys =')+
    part('const blockers =','// One visitor preference')+
    part('function museumGuests()', 'function frame(now)').replace('return {update,stop}', 'return {update,stop,byRoom}'));
  run('x=photos[8].x; z=photos[8].z+2070; yaw=.48; pitch=-.075');
  function visible(){
    run('guests.update(5900)');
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
  run('x=middleWidth+500;z=interactive.z0');
  assert.equal(visible().length,0);
  assert.equal(timers.size,0);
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

test('four small parties per hall have separate, unobstructed routes',()=>{
  const {run,build}=museum();
  build();
  const clear=run('clear'), halls=run('guests.byRoom');
  assert.deepEqual(Array.from(halls,h=>h.reduce((n,g)=>n+g.people.length,0)),[6,8,10]);
  for (const hall of halls) {
    assert.equal(hall.length,4);
    const prior=[];
    for (const group of hall) {
      const {from,dx,dz,nx,nz,people,standOff}=group;
      assert(people.length<=3);
      const path=[];
      for (const p of people) for(let i=0;i<=32;i++) {
        const gap=standOff+(p.height<260?-105:p.i*42);
        const X=from.x+dx*i/32+nx*gap+nz*p.offset;
        const Z=from.z+dz*i/32+nz*gap-nx*p.offset;
        assert(clear(X,Z),'blocked near print '+(from.id+1));
        assert(prior.every(([a,b])=>Math.hypot(X-a,Z-b)>500),'crowded near print '+(from.id+1));
        path.push([X,Z]);
      }
      prior.push(...path);
    }
  }
});
