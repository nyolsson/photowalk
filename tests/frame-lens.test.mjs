import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const THREE = runInNewContext(read('vendor/three.min.js') + '\nTHREE');
const catalog = JSON.parse(read('content/catalog.json'));
const scripts = ['portals/inside.js','portals/walk.js'].map(read);
const noop = () => {};

test('the museum and every walk keep the photograph free of narrative overlays',()=>{
  for(const page of ['index.html',...catalog.walks.map(w=>'3d/'+w.id+'/index.html')]){
    assert.doesNotMatch(read(page),/id=["']?moment\b|the moment belongs to the photograph|the place remains/i,page);
  }
  assert.doesNotMatch(read('portals/walk.js'),/captionTimer|\$\('moment'\)/);
});

// Run the actual buttons and scene cameras. Replace asset loading and GPU
// drawing, taking the calibrated rays from the same inputs as the geometry.
function setup(id,innerWidth,innerHeight,motion=true,{embedded=false,reduced=false}={}) {
  let walk,grid,target,departure,focused;
  let submitted=0;
  const nodes = {},events = {},timers = new Map();
  const el = key => nodes[key] ??= {hidden:true,style:{},focus(){focused=key},click(){this.onclick()},
    addEventListener:noop,querySelector:el,querySelectorAll:()=>[],
    classList:{items:new Set(),add(name){this.items.add(name)},
      remove(...names){for (const name of names) this.items.delete(name)},
      toggle(name,on){on?this.add(name):this.remove(name)}}};
  el('home').ariaKeyShortcuts=read('3d/'+id+'/index.html').match(/aria-keyshortcuts="(O)"/)?.[1];
  const build = params => {
    grid=params;
    return {update:(_,weight)=>{departure=weight},streetHeight:()=>0,
      casa:{inside:()=>false,elevation:()=>0,right:0}};
  };
  const ctx = {THREE,innerWidth,innerHeight,performance,devicePixelRatio:1,location:{hash:''},
    document:{currentScript:{dataset:{}},getElementById:el,body:el('body'),documentElement:el('html'),addEventListener:noop},
    setTimeout(fn,ms){timers.set(ms,fn);return ms},clearTimeout(ms){timers.delete(ms)},
    addEventListener(type,fn){events[type]=fn},matchMedia:q=>({matches:reduced&&q.includes('reduced-motion')}),
    requestAnimationFrame:noop,createNavigation:()=>({reset:noop,step:noop}),piazzaReflection:()=>({reflect:noop}),
    makePiazza:build,makePark:build,makeTerrace:build,makeCourt:build};
  ctx.window=ctx;
  ctx.parent=embedded?{}:ctx;
  if (embedded) ctx.location.hash='#museum';
  for (const source of scripts) runInNewContext(source,ctx);
  if (!motion) Object.defineProperty(ctx.MuseumVisit,'motionEnabled',{value:false});
  if (id==='split-decision') {
    runInNewContext(read('3d/split-decision/streets.js'),ctx);
    ctx.makeStreets=build;
  }
  const {frameLens}=ctx.MuseumVisit;
  ctx.MuseumVisit.frameLens=(w,h,fw,fh,scale,center,distance)=>{
    target={scale,center};
    return frameLens(w,h,fw,fh,scale,center,distance);
  };
  ctx.PhotoWalk.prototype.mount=function(hooks) {
    walk=hooks;
    this.bindControls(hooks);
    this.renderer={render(){submitted++},setSize:noop,getContext:()=>({getContextAttributes:()=>({})})};
    hooks.build(this.renderer);
    this.ready=true;
  };
  runInNewContext(read('3d/'+id+'/walk.js'),ctx);
  if (embedded) walk.enter(true);
  else {
    nodes.enter.onclick();
    Object.assign(walk.state,{x:2,d:5,yaw:.3,pitch:-.15,zoom:1.4});
    walk.draw();
    nodes.home.onclick();
    assert(!walk.walking);
    nodes.enter.onclick();
  }
  assert(walk.walking);
  return {walk,grid,target,nodes,events,timers,get focused(){return focused},
    get departure(){return departure},get submitted(){return submitted}};
}

for (const id of ['the-golden-path','beyond-the-parapet']) {
  test(id+' holds the print, releases on movement and returns on O', () => {
    for (const [motion,reduced] of [[true,false],[false,false],[true,true]]) {
      const fixture=setup(id,390,844,motion,{embedded:true,reduced});
      const {walk,nodes,events,timers}=fixture;
      const flags=nodes.body.classList.items;
      assert(flags.has('exposure'));
      assert(!flags.has('departed'));
      assert.equal(walk.camera.position.length(),0);
      if (motion&&!reduced) {
        timers.get(2200)();
        assert(!flags.has('exposure'));
        assert.equal(fixture.departure,0);
      }
      walk.state.d=.15;
      walk.refresh();
      walk.animate(performance.now()+40);
      assert(flags.has('departed'));
      assert(!flags.has('exposure'));
      if (motion&&!reduced) assert(fixture.departure>0&&fixture.departure<1);
      else {
        assert.equal(fixture.departure,1);
        assert.equal(fixture.grid.time.value,0);
      }
      events.keydown({code:'KeyO'});
      assert(!walk.walking);
      assert.equal(fixture.focused,'enter');
      assert(!flags.has('departed'));
      assert(!timers.has(3800));
      nodes.enter.onclick();
      assert(walk.walking);
      assert(!flags.has('exposure'));
      assert.equal(fixture.departure,0);
    }
  });
}

test('Spanish Steps restores the photo after walking back to the camera', () => {
  const fixture=setup('spanish-steps',1280,720);
  const {walk}=fixture;
  let t=performance.now();
  function settle(d) {
    walk.state.d=d;
    for(let i=0;i<9;i++) walk.animate(t+=40);
  }
  settle(1);
  assert.equal(fixture.departure,1);
  settle(.03);
  assert.equal(fixture.departure,0);
  settle(.25);
  assert.equal(fixture.departure,1);
});

test('Beyond the Parapet holds a partial lens opening when doubling back', () => {
  const {walk,nodes,events}=setup('beyond-the-parapet',1280,720,false,{embedded:true});
  const {camera,state}=walk;
  state.d=2;
  walk.draw();
  const partial=camera.projectionMatrix.clone(), pitch=camera.rotation.x;
  for (const d of [1,.1,0,-.1,-1,-2]) {
    state.d=d;
    walk.draw();
    assert(camera.projectionMatrix.equals(partial), 'lens changed at '+d+' m');
    assert.equal(camera.rotation.x,pitch);
  }
  nodes.view.onwheel({deltaY:-100,preventDefault:noop});
  walk.draw();
  assert(camera.projectionMatrix.elements[0]>partial.elements[0]);
  events.keydown({code:'KeyR'});
  walk.draw();
  assert(camera.projectionMatrix.equals(partial));
  state.d=-3;
  walk.draw();
  assert(camera.projectionMatrix.elements[0]<partial.elements[0]);
});

for (const id of ['spanish-steps','around-the-bend','the-golden-path','split-decision','beyond-the-parapet']) {
  test(id+' rests with motion off and refreshes for late assets', () => {
    const fixture=setup(id,1280,720,false);
    let t=performance.now();
    const frames=n=>{for(let i=0;i<n;i++)fixture.walk.animate(t+=50);};
    frames(10);
    const count=fixture.submitted;
    frames(15);
    assert.equal(fixture.submitted,count);
    assert.equal(fixture.grid.time.value,0);
    fixture.walk.refresh(2);
    frames(10);
    assert.equal(fixture.submitted,count+2);
  });
  const {print}=catalog.walks.find(w=>w.id===id);
  const [w,h]=catalog.prints.find(p=>p.id===print).size;
  for (const [vw,vh] of [[1280,720],[390,844],[2560,960]]) {
    test(`${id} Original Frame to Explore and walking lens at ${vw}×${vh}`, () => {
      const {walk,grid:{F,CX,CY,FW,FH},target,events,nodes}=setup(id,vw,vh);
      const {camera,state}=walk;
      const fit=Math.min(vw/w,vh/h);
      for (const [u,v,d] of [[0,0,6],[0,1,22],[1,0,40],[1,1,12],[.5,.5,18]]) {
        const point=new THREE.Vector3((u*FW-CX)*d/F,(CY-v*FH)*d/F,-d).project(camera);
        const dx=point.x*vw/2-(u-.5)*w*fit, dy=-point.y*vh/2-(v-.5)*h*fit;
        assert(Math.hypot(dx,dy)<.1, `print point ${u},${v} drifted by ${dx},${dy}px`);
      }

      // Pan at the tripod, then walk. Measure focal length and optical centre
      // directly in the projection matrix, independent of the easing formula.
      const original=camera.projectionMatrix.clone();
      state.yaw=.3;
      walk.draw();
      assert(camera.projectionMatrix.equals(original));
      state.yaw=0;
      const scale0=fit*w/FW, center0=FW/2;
      let previous=0;
      for (const d of [.05,1,2,4,8]) {
        state.d=d;
        walk.draw();
        const m=camera.projectionMatrix.elements;
        const scale=m[0]*vw/(2*F), center=CX+m[8]*vw/(2*scale);
        if (Math.abs(target.scale-scale0)>1e-8) {
          const progress=(scale-scale0)/(target.scale-scale0);
          assert(progress>=previous-1e-8 && progress<=1+1e-8);
          if (d===.05) assert(progress>0 && progress<.01);
          if (d===1) assert(progress>.01 && progress<1);
          previous=progress;
        }
        if (d===1 && target.center!==center0) assert((center-center0)*(target.center-center)>0);
        if (d===8) {
          assert(Math.abs(scale-target.scale)<1e-8 && Math.abs(center-target.center)<1e-8);
          if (id==='beyond-the-parapet') {
            assert(Math.abs(m[9])<1e-8);
            assert(Math.abs(camera.rotation.x+.047)<1e-8);
          }
        }
      }
      const walking=camera.projectionMatrix.clone();
      state.d=0;
      state.x=-8;
      walk.draw();
      assert(camera.projectionMatrix.equals(walking));
      state.x=0;
      walk.draw();
      if (id==='beyond-the-parapet') {
        assert(camera.projectionMatrix.equals(walking));
        assert(Math.abs(camera.rotation.x+.047)<1e-8);
        events.keydown({code:'KeyO'});
        nodes.enter.onclick();
      }
      assert(camera.projectionMatrix.equals(original));
    });
  }
}
