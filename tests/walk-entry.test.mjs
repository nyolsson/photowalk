import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function setup(motion=false) {
  const events={},nodes={},frames=[],links=[],timers=new Set();
  const location=new URL('https://museum.invalid/');
  const element=()=>({style:{},setAttribute(){},focus(){},remove(){this.removed=true;},
    classList:{add(){},remove(){}},contentWindow:{postMessage(){},focus(){}}});
  const document={baseURI:location.href,querySelector:()=>true,createElement:element,
    getElementById:id=>nodes[id]??=element()};
  document.getElementById('destination').append=f=>frames.push(f);
  document.getElementById('plaques').append=l=>links.push(l);
  document.getElementById('curtain').animate=()=>({cancel(){}});
  const window={addEventListener:(type,fn)=>events[type]=fn};
  const context={document,window,URL,URLSearchParams,location,performance,navigator:{},
    history:{pushState(){}},requestAnimationFrame:()=>1,
    setTimeout(fn,ms){fn.delay=ms;timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn),cancelAnimationFrame(){}};
  for(const file of ['3d/registry','portals/visit','portals/walls'])
    runInNewContext(readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8'),context);
  const visit=window.createMuseumVisit({stop(){},redraw(){},motionEnabled:()=>motion,joystick:()=>false,walkPercent:()=>50});
  const photos=window.exhibits.map(({photo},id)=>({title:photo,id}));
  window.createExhibitWalls({photos,visit});
  return {events,frames,links,nodes,timers,visit};
}

test('all seven museum signs wait for activation and blocked frames never retry',()=>{
  const {frames,links,nodes,timers,visit}=setup();
  assert.equal(links.length,7);
  for(const link of links) {
    link.onpointerenter?.(); link.onfocus?.(); link.onpointerdown?.();
  }
  assert.equal(frames.length,0);
  for(const [i,link] of links.entries()) {
    const click=()=>link.onclick({button:0,preventDefault(){},detail:1});
    click();click();
    assert.equal(frames.length,i+1);
    const frame=frames[i];
    frame.contentDocument={URL:frame.src,documentElement:{classList:{contains:()=>false}}};
    frame.onload();
    assert.equal(frame.removed,true);
    assert.equal(timers.size,0);
    assert.equal(nodes.waiting.hidden,false);
    nodes.cancelWalk.onclick();
    assert.equal(visit.active,false);
  }
});

test('a missing ready message or an unexpected navigation stops the walk',()=>{
  for(const navigate of [false,true]) {
    const {frames,links,timers,nodes}=setup();
    links[0].onclick({button:0,preventDefault(){},detail:1});
    const frame=frames[0];
    const load=()=>{
      frame.contentDocument={URL:frame.src,documentElement:{classList:{contains:()=>true}}};
      frame.onload();
    };
    load();
    assert.ok(!frame.removed);
    if(navigate) load();
    else [...timers].at(-1)();
    assert.equal(frame.removed,true);
    assert.equal(nodes.waiting.hidden,false);
    assert.equal(timers.size,0);
    assert.equal(frames.length,1);
  }
});

test('entry starts once and reveals even if all animation callbacks stall',()=>{
  const {events,frames,links,nodes,timers,visit}=setup(true);
  links[0].onclick({button:0,preventDefault(){},detail:1});
  const frame=frames[0], sent=[];
  frame.contentWindow.postMessage=data=>sent.push(data.museumVisit);
  const send=event=>events.message({source:frame.contentWindow,origin:'https://museum.invalid',
    data:{museumVisit:event}});
  const fire=ms=>[...timers].find(fn=>fn.delay===ms)();
  send('ready');
  fire(650);
  fire(400);
  send('ready');
  assert.deepEqual(sent,['start']);
  fire(1500);
  assert.equal(nodes.directWalk.href,links[0].href);
  assert.equal(nodes.directWalk.hidden,false);
  send('live');
  fire(350);
  assert.equal(visit.inside,true);
  assert.equal(nodes.waiting.hidden,true);
  assert.equal(timers.size,0);
});

test('direct links request the matching print and wait for Explore', async () => {
  const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
  for (const {id,print} of JSON.parse(read('content/catalog.json')).walks) {
    const html = read('3d/'+id+'/index.html');
    const number = html.match(/inside\.js[^>]*data-print="(\d+)"/)[1];
    assert.equal(Number(number),print);
    const nodes = {}, scripts = [];
    const window = {addEventListener(){},removeEventListener(){}};
    const document = {
      currentScript:{dataset:{print:number}},documentElement:{classList:{toggle(){}}},
      body:{classList:{remove(){}}}, head:{append(script){scripts.push(script)}},
      createElement:()=>({}), getElementById:key=>nodes[key]??={
        replaceChildren(){},cloneNode:()=>({childNodes:[]})
      }
    };
    runInNewContext(read('portals/inside.js'),{window,parent:window,document,
      location:new URL('https://museum.invalid/3d/'+id+'/'),matchMedia:()=>({matches:false})});
    let starts = 0;
    window.MuseumVisit.connect(()=>starts++);
    assert.equal(starts,0);
    assert.equal(scripts[0].src.split('?')[0],'../../gallery/prints/'+print+'.js');
    await nodes.enter.onclick();
    assert.equal(starts,1);
  }
});
