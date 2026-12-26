import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { walks } from '../.github/cloudflare/routes.mjs';

function setup(motion=false, exhibits, href='https://museum.invalid/', blockers, walkPaths) {
  const events={},nodes={},frames=[],links=[],timers=new Set();
  const location=new URL(href), timeline=[];
  const history={backs:0,pushState(state){this.state=state;},back(){this.backs++;}};
  const element=()=>({style:{},setAttribute(key,value){this[key]=value;},focus(){this.focused=true;},remove(){this.removed=true;},
    classList:{add(){},remove(name){if(name==='live') timeline.push('reveal');}},
    contentWindow:{postMessage(){},focus(){}}});
  const document={baseURI:location.href,querySelector:()=>true,createElement:element,
    getElementById:id=>nodes[id]??=element()};
  document.getElementById('destination').append=f=>frames.push(f);
  document.getElementById('plaques').append=l=>links.push(l);
  document.getElementById('curtain').animate=()=>({cancel(){}});
  const window={walkPaths,addEventListener:(type,fn)=>events[type]=fn};
  const context={document,window,URL,URLSearchParams,location,performance,navigator:{},
    history,requestAnimationFrame:()=>1,
    setTimeout(fn,ms){fn.delay=ms;timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn),cancelAnimationFrame(){}};
  for(const file of ['3d/registry','3d/partners','portals/visit','portals/walls'])
    runInNewContext(readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8'),context);
  if (exhibits) window.exhibits=exhibits;
  const visit=window.createMuseumVisit({stop(){},redraw(){},motionEnabled:()=>motion,joystick:()=>false,walkPercent:()=>50,
    land(p){timeline.push(p.title);links[p.id].hidden=false;}});
  const photos=window.exhibits.map(({photo},id)=>({title:photo,id,
    x:id*5000,z:0,n:[0,0,1],width:500,height:400}));
  const walls=window.createExhibitWalls({photos,visit,blockers,eye:330,visibleTo:()=>true,closeDistance:()=>900});
  return {events,frames,links,nodes,timers,visit,walls,history,timeline,photos};
}

test('opening Pantheon from disk offers its photograph without starting a walk or timeout',()=>{
  const {visit,walls,frames,nodes,timers}=setup(true,undefined,'file:///museum/index.html');
  const wall=walls.bySlug('pantheon');
  visit.start(wall,true);
  assert.equal(frames.length,0);
  assert.equal(timers.size,0);
  assert.match(nodes.progress.textContent,/available online/);
  assert.equal(nodes.directWalk.href,'file:///museum/3d/pantheon/index.html');
  assert.equal(nodes.directWalk.hidden,false);
  nodes.cancelWalk.onclick();
  assert.equal(visit.active,false);
  assert.equal(nodes.museum.inert,false);
});

test('foreground walls and narrow posts clip every walk sign in its own plane',()=>{
  const blockers=[],{walls,links,photos}=setup(false,undefined,undefined,blockers);
  const v={x:0,z:1005,height:330,s:0,c:1,sp:0,cp:1,F:700,visible:()=>true};
  const cut=(lo,hi)=>({c:[(lo+hi)/4,400,505],r:[(hi-lo)/2,0,0],d:[0,-800,0]});
  function update(...faces) {
    blockers.splice(0,blockers.length,...faces);
    walls.update(v,{requestsFull:()=>false},0);
    return links[0].hidden ? null : links[0].style.clipPath;
  }
  assert.equal(update(),'');
  assert.equal(update({...cut(0,500),c:[300,400,-10]}),'');
  assert.equal(update(cut(350,410)),'path("M-40 -40H320V368H-40Z")');
  assert.equal(update(cut(310,330)).match(/M/g).length,2);
  assert.equal(update(cut(320,390),cut(240,325)),null);
  assert.equal(update(),'');
  Object.assign(v,{x:1005,z:0,s:-1,c:0});
  photos[0].n=[1,0,0];
  assert.equal(update({c:[505,400,-190],r:[0,0,-30],d:[0,-800,0]}),'path("M-40 -40H320V368H-40Z")');
});

test('the walk button follows the centered print and opens the same walk as its placard',()=>{
  const label='Step inside this photo in 3D';
  const button=readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/<button id="enterWalk"[^>]*>([\s\S]*?)<\/button>/)[1];
  assert.equal(button.replace(/<[^>]+>/g,'').trim(),label);
  const {walls,photos,links,frames,nodes,visit}=setup();
  const {enterWalk,cancelWalk}=nodes;
  const view={height:330,s:0,c:1,sp:0,cp:1,F:700,visible:()=>true};
  const look=(x,z,id)=>walls.update({...view,x,z},{requestsFull:()=>false},id);
  for(const {id,x,title} of photos) {
    const close=look(x,900,id);
    assert.deepEqual([...close],[id]);
    assert.equal(links[id].hidden,false);
    assert.equal(enterWalk.hidden,false);
    assert.equal(enterWalk['aria-label'],label+' — '+title);
    enterWalk.onclick({detail:1});
    assert.equal(visit.print,id);
    assert.equal(frames.at(-1).src,links[id].href+'#museum');
    cancelWalk.onclick();
  }
  assert.equal(frames.length,photos.length);
  // Lose focus, step behind the wall or back away while still facing it.
  for(const [z,centered] of [[900,undefined],[-900,0],[1800,0]]) {
    look(0,900,0);
    assert.equal(enterWalk.hidden,false);
    look(0,z,centered);
    assert.equal(enterWalk.hidden,true);
    enterWalk.onclick({detail:1});
    assert.equal(visit.active,false,'Hidden button retained a previous walk');
  }
});

test('all museum signs wait for activation and blocked frames never retry',()=>{
  const {frames,links,nodes,timers,visit,photos}=setup();
  assert.equal(links.length,photos.length);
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

const doors=[
  {id:'west',photo:'West',partner:'east'},
  {id:'east',photo:'East',partner:'west'},
  {id:'north',photo:'North',partner:'west'}
];

function openDoor(env, index) {
  env.links[index].onclick({button:0,preventDefault(){},detail:0});
  const frame=env.frames.at(-1);
  const send=(museumVisit,id,override)=>env.events.message({
    source:frame.contentWindow,origin:'https://museum.invalid',data:{museumVisit,id},...override});
  send('ready');
  send('live');
  assert.equal(env.visit.inside,true);
  return send;
}

test('either end can return through its partner, with one iframe and one history entry',()=>{
  for(const index of [0,1]) {
    const env=setup(false,doors);
    const {events,frames,history,links,timeline,visit,walls}=env;
    const other=doors[1-index];
    assert.equal(walls.bySlug(other.id).button,links[1-index]);
    assert.equal(walls.bySlug('../unknown'),undefined);
    assert.equal(frames.length,0);
    const send=openDoor(env,index);
    send('arrive',other.id);
    send('arrive','north');
    send('arrive','missing');
    assert.equal(visit.print,index);
    assert.equal(history.state.photoWalk,doors[index].id);
    assert.equal(frames.length,1);
    if (!index) {
      send('return');
      assert.equal(history.backs,1);
    }
    // The other direction uses the browser's own Back button.
    assert.deepEqual(timeline,[]);
    events.popstate({state:null});
    assert.deepEqual(timeline,[other.photo,'reveal']);
    assert.equal(links[1-index].focused,true);
    assert.equal(frames[0].removed,true);
    assert.equal(visit.active,false);
  }
});

test('a linked return updates an existing wall bookmark only after Back and preserves the query',()=>{
  for (const [start,end] of [[0,1],[1,0]]) {
    const page='https://museum.invalid/?preload=off';
    for (const hash of ['#walk='+doors[start].id,'#index','']) {
      const env=setup(false,doors,page+hash);
      const edits=[];
      env.history.replaceState=(state,title,url)=>edits.push([state,url]);
      const send=openDoor(env,start);
      send('arrive',doors[end].id);
      send('return');
      assert.equal(env.history.backs,1);
      assert.deepEqual(edits,[]);
      env.history.state=null;
      env.events.popstate({state:null});
      assert.deepEqual(edits,hash.startsWith('#walk=') ? [[null,page+'#walk='+doors[end].id]] : []);
    }
  }
});

test('old and short Rome bookmarks open the same walk and return to the short partner bookmark',()=>{
  const page='https://museum.invalid/?preload=off';
  const rome=['arches-after-dark','colosseum-at-blue-hour'];
  for (const start of rome) {
    const end=rome.find(id=>id!==start);
    for (const slug of [start,walks[start]]) {
      const env=setup(false,undefined,page+'#walk='+slug,undefined,walks);
      const wall=env.walls.bySlug(slug);
      assert.equal(wall,env.walls.bySlug(start));
      assert.equal(wall.button.href,'https://museum.invalid/3d/'+walks[start]+'/');
      const edits=[];
      env.history.replaceState=(_,title,url)=>edits.push(url);
      const send=openDoor(env,wall.p.id);
      assert.equal(env.frames[0].src,wall.button.href+'#museum');
      send('arrive',end);
      env.events.popstate({state:null});
      assert.deepEqual(edits,[page+'#walk='+walks[end]]);
      assert.equal(env.timeline[0],env.walls.bySlug(end).p.title);
    }
  }
});

test('reject unrelated or one-way partners and stale frames, and preserve the original camera on a round trip',()=>{
  const env=setup(false,doors,'file:///museum/index.html');
  const {frames,history,timeline}=env;
  const first=openDoor(env,0);
  assert.equal(frames[0].src,'file:///museum/3d/west/index.html#museum');
  first('arrive','east');
  first('arrive','west');
  first('return');
  const second=openDoor(env,0);
  first('arrive','east');
  second('arrive','north');
  second('return');
  const third=openDoor(env,2);
  third('arrive','west');
  third('return');
  assert.deepEqual(timeline,['reveal','reveal','reveal']);
  assert.equal(history.backs,0);
  assert.equal(history.state,undefined);
  const web=setup(false,doors);
  const send=openDoor(web,0);
  send('arrive','east',{origin:'https://elsewhere.invalid'});
  web.events.popstate({state:null});
  assert.deepEqual(web.timeline,['reveal']);
});

test('standalone return and Escape require a registered stop and reuse one control',()=>{
  const events={}, buttons=[], urls=[];
  const window={exhibits:doors,addEventListener:(name,fn)=>events[name]=fn};
  const location={protocol:'file:',assign:url=>urls.push(url)};
  const document={currentScript:{dataset:{print:'2'}},documentElement:{classList:{toggle(){}}},
    body:{append:b=>buttons.push(b),classList:{contains:()=>false}},
    querySelector:s=>s==='meta[name="walk-id"]'?{content:'west'}:null,
    createElement:()=>({})};
  runInNewContext(readFileSync(new URL('../portals/inside.js',import.meta.url),'utf8'),
    {window,parent:window,location,document});
  const api=window.MuseumVisit;
  assert.equal(api.arrive('north'),false);
  api.leave();
  assert.deepEqual(urls,[]);
  assert.equal(buttons.length,0);
  assert.equal(api.arrive('west'),true);
  assert.equal(api.arrive('east'),true);
  assert.equal(api.arrive('../unknown'),false);
  assert.equal(buttons.length,1);
  buttons[0].onclick();
  api.arrive('west');
  events.keydown({key:'Escape',repeat:true});
  events.keydown({key:'Escape',preventDefault(){}});
  assert.deepEqual(urls,['../../index.html#walk=east','../../index.html#walk=west']);
  window.walkPaths={west:'publicwest',east:'publiceast'};
  api.arrive('east');
  api.leave();
  assert.equal(urls.at(-1),'../../index.html#walk=publiceast');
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
    assert.equal(scripts[0].src.split('?')[0],'../../gallery/prints/'+String(print).padStart(2,'0')+'.js');
    await nodes.enter.onclick();
    assert.equal(starts,1);
  }
});

test('Back from a reloaded museum walk restores the other path only on a path change',()=>{
  const source=readFileSync(new URL('../portals/inside.js',import.meta.url),'utf8');
  for (const {id} of JSON.parse(readFileSync(new URL('../content/catalog.json',import.meta.url))).walks) {
    for (const mode of ['restored','direct','embedded','disk']) {
      const path='/gallery/3d/'+(walks[id] || id)+'/';
      const calls=[],events={};
      const state=mode==='direct' ? null : {photoWalk:id};
      const window={history:{state},addEventListener:(type,f)=>events[type]=f};
      const parent=mode==='embedded' ? {} : window;
      const document={documentElement:{classList:{toggle(){}}},currentScript:{dataset:{}}};
      const location={pathname:path,hash:mode==='embedded'?'#museum':'',
        protocol:mode==='disk'?'file:':'https:',reload(){calls.push(this.pathname);}};
      runInNewContext(source,{window,parent,document,location});
      location.hash='#controls';
      events.popstate?.({state});
      assert.deepEqual(calls,[],id+' '+mode+' in-page move');
      location.pathname='/gallery/';
      location.hash='#walk='+(walks[id] || id);
      window.history.state=null;
      events.popstate?.({state:null});
      assert.deepEqual(calls,mode==='restored'?['/gallery/']:[],id+' '+mode+' Back');
    }
  }
});

test('a second Back to an unmarked museum opens the wall without changing other destinations',()=>{
  const source=readFileSync(new URL('../portals/inside.js',import.meta.url),'utf8');
  for (const {id} of JSON.parse(readFileSync(new URL('../content/catalog.json',import.meta.url))).walks) {
    const slug=walks[id] || id;
    for (const [target,restore] of [['',true],['index.html',true],['#foyer',false],
      ['#walk=keyhole',false],['3d/',false],['elsewhere/',false]]) {
      const calls=[],events={};
      const location=new URL('https://museum.invalid/gallery/3d/'+slug+'/');
      location.reload=()=>calls.push(location.href);
      const history={state:{photoWalk:id},replaceState(state,_,url){
        assert.equal(state,this.state);
        location.href=new URL(url,location.href).href;
      }};
      const window={history,addEventListener:(type,f)=>events[type]=f};
      const document={documentElement:{classList:{toggle(){}}},currentScript:{dataset:{}}};
      runInNewContext(source,{window,parent:window,document,location});
      const dest=new URL('https://museum.invalid/gallery/'+target);
      dest.search='?preload=off';
      location.href=dest.href;
      history.state={room:2};
      events.popstate({state:history.state});
      if (restore) dest.hash='walk='+slug;
      assert.deepEqual(calls,[dest.href]);
    }
  }
});
