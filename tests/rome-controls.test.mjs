import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const THREE = runInNewContext(read('vendor/three.min.js') + '\nTHREE');
const scripts = ['portals/navigation.js','portals/inside.js','portals/walk.js',
  '3d/arches-after-dark/passage.js'].map(read);
const arches = 'arches-after-dark', blue = 'colosseum-at-blue-hour';
const noop = () => {};

// Drive the same pointer handlers, keyboard events, pace and spline as the
// embedded walks. Only drawing to WebGL and the museum window are stubbed.
function setup(id) {
  const nodes = {}, events = {}, arrivals = [];
  const classList = {add:noop, remove:noop, toggle:noop, contains:() => true};
  const el = key => nodes[key] ??= {style:{}, classList, firstElementChild:{style:{}},
    setPointerCapture:noop, focus:noop, setAttribute:noop, addEventListener:noop,
    querySelector:() => el('heading'), querySelectorAll:() => []};
  const ctx = {THREE, innerWidth:1000, innerHeight:700, performance,
    location:{protocol:'file:'}, matchMedia:() => ({matches:false}),
    requestAnimationFrame:noop, addEventListener:(type, fn) => events[type]=fn,
    document:{currentScript:{dataset:{print:id===arches?'2':'41'}},getElementById:el, body:el('body'), documentElement:el('html'), addEventListener:noop}};
  ctx.window = ctx.parent = ctx;
  for (const script of scripts) runInNewContext(script,ctx);
  ctx.MuseumVisit.arrive = stop => arrivals.push(stop);
  const player = new ctx.PhotoWalk();
  player.ready = true;
  player.renderer = {render:noop};
  const walk = ctx.romePassage(player,{id,step(dt,yaw,move) {
    ctx.MuseumVisit.walk(dt,player.keys,player.navigation,yaw,move);
  }});
  player.bindControls(walk);
  walk.enter();
  let time = 0;
  function advance(n) {
    for (let j=0;j<n;j++) walk.animate(time+=100);
  }
  function drag(pointerType,x,y,dx,dy) {
    const event = {button:0,pointerId:1,pointerType,clientX:x,clientY:y,timeStamp:time};
    player.canvas.onpointerdown(event);
    event.clientX+=dx;
    event.clientY+=dy;
    player.canvas.onpointermove(event);
    return () => player.canvas.onpointerup({...event,type:'pointerup'});
  }
  const {state} = walk;
  el('path').onclick();
  advance(28);
  return {advance,drag,events,arrivals,canvas:player.canvas,action:el('action'),
    pause:el('path').onclick, position:() => [state.x,state.d],
    view:() => [state.yaw,state.pitch,state.zoom]};
}

const angle = d => Math.atan2(Math.sin(d),Math.cos(d));
// At 100 ms per frame, the unmodified guide lands on frames 166 and 167.
for (const [from,to,device,frames] of [[arches,blue,'mouse',166],[blue,arches,'touch',167]]) {
  test(device+' look keeps the route and eases back to the original frame at '+to, () => {
    const guided=setup(from), free=setup(from);
    const before=free.view();
    // Start a mouse drag on the left, or cross the midpoint with the right thumb.
    free.drag(device,device==='mouse'?300:950,320,device==='mouse'?-225:-650,60)();
    free.canvas.onwheel({deltaY:-100,preventDefault:noop});
    free.advance(6);
    guided.advance(6);
    const view=free.view();
    assert.ok(view[0]<before[0]-.7 && view[1]<before[1]-.08 && view[2]>1);
    assert.equal(free.action.textContent,'Pause walk');
    let turned=0;
    for (let frame=35;frame<=frames;frame++) {
      const last=free.view();
      free.advance(1);
      guided.advance(1);
      assert.deepEqual(free.position(),guided.position());
      if (frame<=120) assert.deepEqual(free.view(),view);
      const step=Math.abs(angle(free.view()[0]-last[0]));
      assert.ok(step<.12);
      turned+=step;
      if (frame<frames) assert.deepEqual(free.arrivals,[from]);
    }
    assert.ok(Math.abs(turned-Math.abs(angle(view[0]-guided.view()[0])))<1e-9);
    assert.deepEqual(free.view(),guided.view());
    assert.deepEqual(free.arrivals,[from,to]);
    assert.deepEqual(guided.arrivals,free.arrivals);
    assert.equal(free.action.textContent,'Walk to');
  });

  test(device+' regrab during centering keeps the visitor in control through '+to, () => {
    const trip=setup(from);
    trip.drag(device,650,320,-225,60)();
    trip.advance(6);
    const released=trip.view();
    trip.advance(frames-34-12);
    assert.notDeepEqual(trip.view(),released);
    const lift=trip.drag(device,650,320,140,-100);
    trip.advance(6);
    const held=trip.view();
    trip.advance(10);
    assert.deepEqual(trip.arrivals,[from,to]);
    assert.deepEqual(trip.view(),held);
    lift();
    trip.advance(30);
    assert.deepEqual(trip.view(),held);
  });

  test(device+' release one frame before '+to+' finishes smoothly at the tripod', () => {
    const guided=setup(from), trip=setup(from);
    guided.advance(frames-28);
    trip.advance(frames-28-1);
    trip.drag(device,650,320,-300,120)();
    trip.advance(1);
    assert.deepEqual(trip.arrivals,[from,to]);
    assert.deepEqual(trip.position(),guided.position());
    assert.ok(Math.abs(angle(trip.view()[0]-guided.view()[0]))>1);
    for (let frame=0;frame<25;frame++) {
      const last=trip.view();
      trip.advance(1);
      assert.ok(Math.abs(angle(trip.view()[0]-last[0]))<.26);
      assert.deepEqual(trip.position(),guided.position());
    }
    assert.deepEqual(trip.view(),guided.view());
    assert.deepEqual(trip.arrivals,[from,to]);
  });
}

test('fresh input at the tripod cancels the remainder of a late turn', () => {
  const trip=setup(arches);
  trip.advance(166-28-1);
  trip.drag('mouse',650,320,-300,120)();
  trip.advance(2);
  assert.deepEqual(trip.arrivals,[arches,blue]);
  trip.drag('mouse',650,320,130,60)();
  const view=trip.view();
  trip.advance(25);
  assert.deepEqual(trip.view(),view);
});

test('zoom preserves the trip and each movement control takes over immediately', () => {
  for (const code of ['KeyW','KeyA','KeyS','KeyD','stick','pause']) {
    const trip=setup(arches);
    trip.canvas.onwheel({deltaY:-100,preventDefault:noop});
    trip.advance(2);
    assert.ok(trip.view()[2]>1);
    assert.equal(trip.action.textContent,'Pause walk');
    const before=trip.position();
    let release=noop;
    if (code==='stick') release=trip.drag('touch',200,300,0,-40);
    else if (code==='pause') trip.pause();
    else {
      trip.events.keydown({code,preventDefault:noop});
      release=() => trip.events.keyup({code});
    }
    assert.equal(trip.action.textContent,'Walk to');
    trip.advance(1);
    release();
    const after=trip.position();
    if (code==='pause') assert.deepEqual(after,before);
    else assert.notDeepEqual(after,before);
    trip.advance(180);
    assert.deepEqual(trip.position(),after);
    assert.deepEqual(trip.arrivals,[arches]);
  }
});
