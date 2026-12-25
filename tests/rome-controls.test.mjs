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

for (const [from,to,device] of [[arches,blue,'mouse'],[blue,arches,'touch']]) {
  test(device+' look changes only the view, including through arrival at '+to, () => {
    const guided=setup(from), free=setup(from);
    const before=free.view();
    // Start a mouse drag on the left, or cross the midpoint with the right thumb.
    free.drag(device,device==='mouse'?300:650,320,-225,60)();
    free.advance(6);
    guided.advance(6);
    const view=free.view();
    assert.ok(view[0]<before[0]-.7 && view[1]<before[1]-.08);
    assert.equal(free.action.textContent,'Pause walk');
    for (let i=0;i<160;i++) {
      free.advance(1);
      guided.advance(1);
      assert.deepEqual(free.position(),guided.position());
      assert.deepEqual(free.view(),view);
    }
    assert.deepEqual(free.arrivals,[from,to]);
    assert.equal(free.action.textContent,'Walk to');
  });
}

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
