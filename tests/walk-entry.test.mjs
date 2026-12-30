import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { walks } from '../.github/cloudflare/routes.mjs';

function setup(motion=false, exhibits, href='https://museum.invalid/', walkPaths) {
  const events={},nodes={},frames=[],timers=new Set();
  const location=new URL(href), timeline=[];
  const history={backs:0,pushState(state){this.state=state;},back(){this.backs++;}};
  const element=()=>({style:{},focus(){this.focused=true;},remove(){this.removed=true;},
    classList:{add(){},remove(name){if(name==='live') timeline.push('reveal');}},
    contentWindow:{postMessage(){},focus(){}}});
  const document={baseURI:location.href,querySelector:()=>true,createElement:element,
    getElementById:id=>nodes[id]??=element()};
  document.getElementById('destination').append=f=>frames.push(f);
  document.getElementById('curtain').animate=()=>({cancel(){}});
  const window={walkPaths,addEventListener:(type,fn)=>events[type]=fn};
  const context={document,window,URL,URLSearchParams,location,performance,navigator:{},
    history,requestAnimationFrame:()=>1,
    setTimeout(fn,ms){fn.delay=ms;timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn),cancelAnimationFrame(){}};
  for(const file of ['3d/registry','3d/partners','portals/visit','portals/walls'])
    runInNewContext(readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8'),context);
  if (exhibits) window.exhibits=exhibits;
  const visit=window.createMuseumVisit({stop(){},redraw(){},motionEnabled:()=>motion,joystick:()=>false,walkPercent:()=>50,
    land(p){timeline.push(p.title);}});
  const photos=window.exhibits.map(({photo,print},id)=>({title:photo,id:print===undefined?id:print-1,
    x:id*5000,z:0,n:[0,0,1],width:500,height:400}));
  const walls=window.createExhibitWalls({photos,eye:330,visibleTo:()=>true,closeDistance:()=>900});
  const fire=ms=>{
    const fn=[...timers].find(timer=>timer.delay===ms);
    assert.ok(fn,'missing '+ms+' ms timer');
    timers.delete(fn);
    fn();
  };
  const send=museumVisit=>events.message({
    source:frames.at(-1).contentWindow,origin:location.origin,data:{museumVisit}});
  return {events,frames,nodes,timers,fire,send,visit,walls,history,timeline,photos};
}

test('opening Pantheon from disk offers its photograph without starting a walk or timeout',()=>{
  const {visit,walls,frames,nodes,timers}=setup(true,undefined,'file:///museum/index.html');
  const wall=walls.bySlug('pantheon');
  visit.start(wall);
  assert.equal(frames.length,0);
  assert.equal(timers.size,0);
  assert.match(nodes.progress.textContent,/available online/);
  assert.equal(nodes.directWalk.href,'file:///museum/3d/pantheon/index.html');
  assert.equal(nodes.directWalk.hidden,false);
  nodes.cancelWalk.onclick();
  assert.equal(visit.active,false);
  assert.equal(nodes.museum.inert,false);
});

test('approaching a visible walk photograph requests detail without opening a walk',()=>{
  const {walls,photos,frames,visit}=setup();
  const look=(x,z,visible=true,full=false)=>[...walls.update(
    {height:330,x,z,visible:()=>visible},{requestsFull:()=>full})];
  for(const {id,x} of photos) {
    assert.deepEqual(look(x,900),[id]);
    assert.deepEqual(look(x,900,false),[]);
    assert.deepEqual(look(x,-900),[]);
    assert.deepEqual(look(x,1100),[]);
    assert.deepEqual(look(x,1100,true,true),[id]);
    assert.deepEqual(look(x,1800),[]);
  }
  assert.equal(visit.active,false);
  assert.equal(frames.length,0);
});

test('each photograph starts its registered walk once and blocked frames never retry',()=>{
  const {frames,walls,nodes,timers,visit,photos}=setup();
  assert.equal(frames.length,0);
  for(const [i,p] of photos.entries()) {
    const wall=walls.byPrint(p.id);
    assert.equal(wall.p,p);
    visit.start(wall);
    visit.start(wall);
    assert.equal(visit.print,p.id);
    assert.equal(frames.length,i+1);
    const frame=frames[i];
    assert.equal(frame.src,visit.url(wall.entry)+'#museum');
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
    const {frames,walls,visit,timers,nodes,fire}=setup();
    visit.start(walls.bySlug(navigate?'pantheon':'arches-after-dark'));
    const frame=frames[0];
    const load=()=>{
      frame.contentDocument={URL:frame.src,documentElement:{classList:{contains:()=>true}}};
      frame.onload();
    };
    load();
    assert.ok(!frame.removed);
    if(navigate) load();
    else fire(2500);
    assert.equal(frame.removed,true);
    assert.equal(nodes.waiting.hidden,false);
    assert.equal(timers.size,0);
    assert.equal(frames.length,1);
  }
});

test('Pantheon may connect after load while its module and maps arrive',()=>{
  for(const outcome of ['ready','failed','timeout']) {
    const {visit,walls,frames,timers,fire,send,nodes}=setup();
    visit.start(walls.bySlug('pantheon'));
    const frame=frames[0];
    frame.contentDocument={URL:frame.src,documentElement:{classList:{contains:()=>true}},querySelector:()=>null};
    frame.onload();
    assert.ok(![...timers].some(t=>t.delay===2500));
    fire(1500);
    fire(20000);
    assert.ok(!frame.removed);
    if(outcome==='ready') {
      send('ready');
      send('live');
      assert.equal(visit.inside,true);
    } else {
      if(outcome==='failed') send('failed');
      else fire(120000);
      assert.equal(frame.removed,true);
      assert.match(nodes.progress.textContent,/Couldn’t open/);
    }
    assert.equal(timers.size,0);
  }
});

test('Pantheon import failure restores the standalone print or reports a failed visit',async()=>{
  const html=readFileSync(new URL('../3d/pantheon/index.html',import.meta.url),'utf8');
  const script=html.split('<script>').at(-1).split('</script>')[0].replace('import(','load(');
  const location=new URL('https://museum.invalid/3d/pantheon/');
  for(const embedded of [false,true]) {
    const calls=[];
    const document={
      body:{classList:{remove:name=>calls.push(name)}},
      createElement:()=>({style:{}}),
      getElementById:()=>({style:{},replaceChildren:link=>calls.push(link.href)})
    };
    await runInNewContext(script,{document,location,console:{error(){}},
      load:async()=>{throw Error('offline');},
      MuseumVisit:{embedded,showPrint:()=>calls.push('still')},
      parent:{postMessage:data=>calls.push(data.museumVisit)}});
    assert.deepEqual(calls,embedded?['failed']:['opening',location.href,'still']);
  }
});

test('entry starts once and reveals even if all animation callbacks stall',()=>{
  const {frames,walls,nodes,timers,fire,send,visit}=setup(true);
  const wall=walls.bySlug('pantheon');
  visit.start(wall);
  const frame=frames[0], sent=[];
  frame.contentWindow.postMessage=data=>sent.push(data.museumVisit);
  send('ready');
  fire(650);
  fire(400);
  send('ready');
  assert.deepEqual(sent,['start']);
  fire(1500);
  assert.equal(nodes.directWalk.href,visit.url(wall.entry));
  assert.equal(nodes.directWalk.hidden,false);
  send('live');
  fire(350);
  assert.equal(visit.inside,true);
  assert.equal(nodes.waiting.hidden,true);
  assert.equal(timers.size,0);
});

test('a slow walk can finish after 20 seconds without drawing the hidden gallery or retrying',()=>{
  for(const lateReady of [true,false]) {
    const {frames,walls,nodes,timers,fire,send,visit,history}=setup(true);
    const wall=walls.bySlug('arches-after-dark');
    visit.start(wall);
    const frame=frames[0], sent=[];
    frame.contentWindow.postMessage=data=>sent.push(data.museumVisit);
    fire(650);
    if(!lateReady) {
      send('ready');
      fire(400);
    }
    fire(1500);
    visit.advance(performance.now());
    assert.equal(visit.advance(performance.now()),false);
    assert.equal(visit.progress,0);
    fire(20000);
    assert.equal(nodes.waiting.hidden,false);
    assert.match(nodes.progress.textContent,/Still loading/);
    assert.equal(nodes.directWalk.href,visit.url(wall.entry));
    assert.equal(nodes.directWalk.hidden,false);
    assert.equal(nodes.cancelWalk.focused,true);
    assert.ok(!frame.removed);
    assert.equal(history.state,undefined);
    if(lateReady) send('ready');
    assert.deepEqual(sent,['start']);
    send('live');
    fire(350);
    assert.equal(visit.inside,true);
    assert.equal(history.state.photoWalk,wall.entry.id);
    assert.equal(frames.length,1);
    assert.equal(timers.size,0);
  }
});

test('Back, Escape, failure and the final timeout each release a pending walk',()=>{
  for(const end of ['back','escape','failed','timeout']) {
    const {events,frames,walls,nodes,timers,fire,send,visit}=setup();
    visit.start(walls.bySlug('arches-after-dark'));
    const frame=frames[0];
    send('ready');
    fire(1500);
    fire(20000);
    assert.ok(!frame.removed);
    if(end==='back') nodes.cancelWalk.onclick();
    else if(end==='escape') events.keydown({key:'Escape',preventDefault(){}});
    else if(end==='failed') send('failed');
    else fire(120000);
    assert.equal(frame.removed,true);
    assert.equal(timers.size,0);
    send('live');
    assert.equal(visit.inside,false);
    if(end==='failed' || end==='timeout') {
      assert.match(nodes.progress.textContent,/Couldn’t open/);
      nodes.cancelWalk.onclick();
    }
    assert.equal(visit.active,false);
    assert.equal(nodes.museum.inert,false);
  }
});

test('numbered walks distinguish photographs with the same title',()=>{
  const {walls,photos}=setup(false,[{id:'west',photo:'Shared',print:42},{id:'east',photo:'Shared',print:2}]);
  assert.equal(walls.byPrint(41).p,photos[0]);
  assert.equal(walls.bySlug('east').p,photos[1]);
  assert.equal(walls.byPrint(1).entry.id,'east');
});

const doors=[
  {id:'west',photo:'West',partner:'east'},
  {id:'east',photo:'East',partner:'west'},
  {id:'north',photo:'North',partner:'west'}
];

function openDoor(env, index) {
  env.visit.start(env.walls.byPrint(index));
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
    const {events,frames,history,nodes,timeline,visit,walls}=env;
    const other=doors[1-index];
    assert.equal(walls.bySlug(other.id),walls.byPrint(1-index));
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
    assert.equal(nodes.view.focused,true);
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
      const env=setup(false,undefined,page+'#walk='+slug,walks);
      const wall=env.walls.bySlug(slug);
      assert.equal(wall,env.walls.bySlug(start));
      const url='https://museum.invalid/3d/'+walks[start]+'/';
      assert.equal(env.visit.url(wall.entry),url);
      const edits=[];
      env.history.replaceState=(_,title,url)=>edits.push(url);
      const send=openDoor(env,wall.p.id);
      assert.equal(env.frames[0].src,url+'#museum');
      send('arrive',end);
      env.events.popstate({state:null});
      assert.deepEqual(edits,[page+'#walk='+walks[end]]);
      assert.equal(env.timeline[0],env.walls.bySlug(end).p.title);
    }
  }
});

test('a Rome crossing retargets only the matching numbered print on Back',()=>{
  for(const [from,to] of [[2,41],[41,2]]) {
    const page='https://museum.invalid/?preload=off';
    for(const n of [from,42]) {
      const env=setup(false,undefined,page+'#print='+n,walks);
      const edits=[];
      env.history.replaceState=(state,_,url)=>edits.push([state,url]);
      const send=openDoor(env,from-1);
      send('arrive',env.walls.byPrint(to-1).entry.id);
      send('return');
      assert.deepEqual(edits,[]);
      env.history.state={room:1};
      env.events.popstate({state:env.history.state});
      assert.deepEqual(edits,n===from?[[{room:1},page+'#print='+to]]:[]);
      assert.equal(env.timeline[0],env.walls.byPrint(to-1).p.title);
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
    window.document=document;
    document.currentScript.src = new URL(html.match(/src="([^"]*gallery\/art\.js[^"]*)"/)[1],
      'https://museum.invalid/local/3d/'+id+'/').href;
    runInNewContext(read('gallery/art.js'),{window,document,URL});
    runInNewContext(read('portals/inside.js'),{window,parent:window,document,
      location:new URL('https://museum.invalid/3d/'+id+'/'),matchMedia:()=>({matches:false})});
    let starts = 0;
    window.MuseumVisit.connect(()=>starts++);
    assert.equal(starts,0);
    assert.equal(scripts.length,1);
    assert.equal(scripts[0].src.split('?')[0],'https://museum.invalid/local/gallery/prints/'+String(print).padStart(2,'0')+'.js');
    assert.equal(new URL(scripts[0].src).search,[2,41,66,69,70].includes(print)?'?v=2':'');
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

test('portrait advice belongs to the first visible frame, once per tab across direct and embedded walks', async () => {
  const source = readFileSync(new URL('../portals/inside.js',import.meta.url),'utf8');
  const storage = new Map();
  const sessionStorage = { getItem:key=>storage.get(key), setItem:(key,value)=>storage.set(key,value) };
  function open({embedded=false,portrait=true}={}) {
    const events = new Map(), tips = [], messages = [];
    const listen = (name,fn,options) => {
      if (!events.has(name)) events.set(name,new Set());
      const handlers = events.get(name);
      handlers.add(fn);
      options?.signal?.addEventListener('abort',()=>handlers.delete(fn));
    };
    const window = { addEventListener:listen, removeEventListener:(name,fn)=>events.get(name)?.delete(fn) };
    const parent = embedded ? {postMessage:m=>messages.push(m.museumVisit)} : window;
    const location = new URL('https://museum.invalid/3d/bend/'+(embedded?'#museum':''));
    const dock = { hasAttribute:key=>key==='data-orientation', prepend:tip=>tips.push(tip), contains:()=>false };
    const node = {replaceChildren(){},cloneNode:()=>({childNodes:[]}),classList:{toggle(){},remove(){}}};
    const document = {
      currentScript:{dataset:{}},body:{...node,append(){}},documentElement:node,
      getElementById:id=>id==='dock'?dock:node,
      createElement:()=>({remove(){tips.pop()}})
    };
    const media = {matches:portrait,addEventListener:listen};
    runInNewContext(source,{window,parent,document,location,sessionStorage,AbortController,
      matchMedia:q=>q.includes('portrait')?media:{matches:false},
      setTimeout:fn=>listen('timeout',fn),clearTimeout:()=>events.delete('timeout')});
    window.MuseumVisit.connect(()=>true);
    return {tips,messages,fire:(type,e={})=>{for (const fn of events.get(type)??[]) fn(e)},
      visit:action=>[...events.get('message')][0]({source:parent,origin:location.origin,data:{museumVisit:action}})};
  }
  assert.equal(open({portrait:false}).tips.length,0);
  const embedded = open({embedded:true});
  await embedded.visit('prepare');
  assert.equal(storage.size,0);
  assert.equal(embedded.tips.length,0);
  await embedded.visit('start');
  assert.deepEqual(embedded.messages,['ready','live']);
  assert.equal(embedded.tips.length,1);
  embedded.fire('pointerdown');
  assert.equal(embedded.tips.length,0);
  assert.equal(open().tips.length,0);
  for (const [event,detail] of [['keydown',{code:'KeyW'}],['wheel'],['change'],['click'],['timeout']]) {
    storage.clear();
    const direct = open();
    assert.equal(direct.tips.length,1);
    direct.fire(event,detail);
    assert.equal(direct.tips.length,0,event);
    assert.equal(open().tips.length,0,event+' cannot rearm the advice');
  }
});
