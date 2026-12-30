import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const museum = read('gallery/museum.js');
function section(from,to) {
  const a = museum.indexOf(from), b = museum.indexOf(to,a+1);
  assert(a>=0 && b>a, 'Update boundaries for '+from);
  return museum.slice(a,b);
}

// Exercise the real landing math and motion preferences with a fake decoder.
// Keep slots deliberately unrelated to the permanent catalogue numbers.
const meadow = {id:49,slot:2,n:[0,0,1],x:5845,y:330,z:0,width:574,height:397,labelBox:{x:401,y:-164.5,depth:3,w:196,h:96}};
const stars = {id:66,slot:5,n:[1,0,0],x:6470,y:330,z:2000,width:620,height:496,labelBox:{x:424,y:-214,depth:3,w:196,h:96}};
function setup(width=1280,height=720) {
  const timers = new Map(), films = [], shown = new Set();
  const wallFilm={hidden:true,style:{}};
  const caption={hidden:true,style:{setProperty(k,v){this[k]=v;}},setAttribute(k,v){this[k]=v;}};
  const title={}, place={}, detail={}, choices=[];
  const marker={offset:50,getBoundingClientRect(){return {top:parseFloat(caption.style.top)+this.offset};}};
  for (const line of [title,detail,place]) line.append=node=>{node.parentElement=line;};
  const plan={top:height-74,left:width-60,getBoundingClientRect(){return this;}};
  const entries = [meadow,stars].map(p=>({
    dataset:{print:String(p.id+1)}, getAttribute:()=>p.id+1+'.mp4'
  }));
  const ctx = {
    window:{}, document:{hidden:false,createElement(tag){
      if (tag==='span') return marker;
      assert.equal(tag,'video');
      const clip = {
        style:{}, setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];},
        play(){return new Promise((_,reject)=>{this.reject=reject;});},
        pause(){this.paused=true;}, load(){this.released=true;}, remove(){shown.delete(this);}
      };
      films.push(clip);
      return clip;
    }},
    $:id=>({landingCaption:caption,landingTitle:title,landingPlace:place,landingDetail:detail,plan,wallFilm})[id] ??
      {content:{querySelectorAll:()=>entries}},view:{after:v=>shown.add(v)},
    printCaption:p=>p.location || '',selectPhoto:slot=>choices.push(slot),
    setTimeout(fn,ms){const id=()=>fn();timers.set(id,ms);return id;},clearTimeout:id=>timers.delete(id),
    innerWidth:width,innerHeight:height,eye:330,x:0,z:0,yaw:0,pitch:0,end:15820,left:1200,clear:()=>true,
    route:[],travel(point,yaw){ctx.route=[{...point,yaw}];},photos:{[meadow.slot]:meadow,[stars.slot]:stars},
    interactive:{wall:{height:1080}},navigation:{},jumpStart:null,render:{ready:()=>true},selectedPhoto:-1,
    entrance:null, inspector:{}, visit:{}, guide:{}, index:{}, viewer:{},
    navigator:{connection:{}},MuseumArt:{url:async()=>{}},motionEnabled:()=>true,reducedMotion:{}
  };
  ctx.window.navigator=ctx.navigator;
  runInNewContext(read('gallery/splash.js'),{window:ctx.window,location:{hash:'#print=50'},document:{getElementById(){}}});
  const api = runInNewContext([
    read('gallery/living-prints.js'), section('function normalLens()', 'let walkOverview'),
    section('function overheadTitle(','for (const p of hangings)'),
    section('let walkOverview','let cameraHeight'),section('const angleDelta =','\n'),
    section('function viewingSpot(', 'function landAtPrint('),
    section('function printOpening(', "window.addEventListener('pagehide'"),
    section('const landingCaption =', 'function draw(eyeHeight)'),
    '({living,approach,updateCaption,refitPrint,land(p){({x,z,yaw}=preparePrintView(p));return selectedSpot;},zoom(k){galleryZoom=k;}})'
  ].join('\n'),ctx);
  function tick(delay) {
    assert.equal(timers.size,1);
    const [[fn,ms]] = timers;
    assert.equal(ms,delay);
    timers.delete(fn);
    fn();
  }
  return {ctx,films,shown,timers,tick,caption,title,place,detail,choices,marker,plan,wallFilm,...api,...api.living};
}

test('portrait phones centre a moving print, use one caption and restore the wall on departure',()=>{
  const s=setup(390,844), p={...stars,title:'Headlights Under Stars',location:'Big Sur 2025'};
  const {stacked,offset}=s.land(p);
  assert(stacked && offset===0);
  s.updateCaption(p);
  assert(!s.caption.hidden);
  assert.equal(s.title.textContent,p.title);
  assert.equal(s.place.textContent,p.location);
  assert.equal(s.caption['aria-label'],'View photograph, Headlights Under Stars, Big Sur 2025');
  s.update(p);
  s.tick(1400);
  const [film]=s.films;
  assert(Math.abs(2*parseFloat(film.style.left)+parseFloat(film.style.width)-390)<.001);
  assert(parseFloat(s.caption.style.top)+52<parseFloat(film.style.top));
  s.caption.onclick();
  s.ctx.x++;
  s.updateCaption(p);
  assert(s.caption.hidden);
  s.caption.onclick();
  assert.deepEqual(s.choices,[p.slot]);
  const walk={...meadow,title:'Around the Bend',location:'Monte Sant’Angelo 2025',walk:{}};
  s.land(walk);
  s.updateCaption(walk);
  assert.equal(s.place.textContent,'Explore in 3D');
  assert.equal(s.detail.textContent,walk.location);
  assert.equal(s.caption['aria-label'],'Explore in 3D, Around the Bend, Monte Sant’Angelo 2025');
  s.caption.onclick();
  assert.deepEqual(s.choices,[p.slot,walk.slot]);
  s.ctx.visit.active=true;
  s.updateCaption(walk);
  assert(s.caption.hidden);
});

test('low panels keep the title and date on plaster without covering the photograph',()=>{
  const p={...meadow,slot:21,id:21,width:755,height:518,y:370,panelTop:732,panelEnd:653,
    walk:{},title:'Around the Bend',location:'Monte Sant’Angelo 2025'};
  for (const [w,h] of [[320,460],[390,844]]) {
    const s=setup(w,h);
    const {distance:d,stacked}=s.land(p);
    s.updateCaption(p);
    assert(stacked && !s.caption.hidden);
    assert.equal(s.caption.className,'split');
    const title=parseFloat(s.caption.style.top);
    const info=title+parseFloat(s.caption.style['--info-offset']);
    const lens=w*.92;
    const cap=h/2-(p.panelTop-330)*lens/d;
    const frame=h/2-(p.y+p.height/2-330)*lens/(d-20);
    const bottom=h/2+(330-p.y+p.height/2)*lens/(d-20);
    const base=h/2+(330-22)*lens/d;
    assert(title-7>cap && title+7<frame);
    assert(info-6>bottom && info+6<base);
    assert.equal(s.detail.textContent,p.location);
    assert.equal(s.place.textContent,'Explore in 3D');
    s.caption.onclick();
    assert.deepEqual(s.choices,[p.slot]);
    Object.assign(s.ctx,{innerWidth:844,innerHeight:390});
    s.refitPrint(p);
    s.updateCaption(p);
    assert(s.caption.className.startsWith('side') && !s.caption.hidden);
    Object.assign(s.ctx,{innerWidth:w,innerHeight:h});
    s.land(stars);
    s.updateCaption(stars);
    assert(!s.caption.className && !s.caption.hidden);
  }
});

test('dark lettering waits for a visible wall and measures it only once per landing',()=>{
  const s=setup(390,844), p={...meadow,darkInk:true,title:'Beyond the Parapet',location:'Rome 2025'};
  let calls=0;
  s.caption.getBoundingClientRect=()=>({left:75,top:218,width:calls++ ? 240 : 0,height:46});
  s.land(p);
  s.updateCaption(p);
  assert(s.caption.hidden);
  s.updateCaption(p);
  assert(!s.caption.hidden);
  assert.equal(s.caption['data-ink'],'dark');
  s.updateCaption(p);
  assert.equal(calls,2);
});

test('short portrait labels clear the menu and frame, and a blocked step back keeps the safe approach',()=>{
  const s=setup(320,520);
  const spot=s.land(stars);
  s.updateCaption(stars);
  const top=parseFloat(s.caption.style.top);
  assert(spot.stacked && top>=68);
  const edge=260-(stars.height/2)*320*.92/(spot.distance-20);
  assert(top+46<=edge-7);
  s.ctx.clear=()=>false;
  const fallback=s.land(stars);
  assert(!fallback.stacked && fallback.offset>0);
});

test('Keyhole uses its painted action on the narrow wall and restores the heading in portrait',()=>{
  const s=setup(390,844);
  const p={...meadow,slot:65,row:4,title:'The Keyhole',location:'Big Sur 2025',walk:{},width:1004,height:679,y:450.5,
    panelEnd:680};
  p.labelBox=p.overhead=s.ctx.overheadTitle(p);
  const {distance,stacked}=s.land(p);
  assert(stacked);
  s.updateCaption(p);
  assert.equal(s.title.textContent,p.title);
  assert.equal(s.place.textContent,'Explore in 3D');
  assert.equal(s.detail.textContent,'Big Sur 2025');
  assert(!s.place.hidden && !s.detail.hidden && !s.caption.hidden);
  const top=422+(330-p.y-p.height/2)*390*.92/(distance-20);
  assert(Math.abs(parseFloat(s.caption.style.top)+72+12-top)<=.5);
  s.caption.onclick();
  assert.deepEqual(s.choices,[p.slot]);
  Object.assign(s.ctx,{innerWidth:844,innerHeight:390});
  s.refitPrint(p);
  s.updateCaption(p);
  assert(s.caption.hidden);
  assert.equal(s.caption['data-short-stop'],'true');
  Object.assign(s.ctx,{innerWidth:390,innerHeight:844});
  s.refitPrint(p);
  s.updateCaption(p);
  assert.equal(s.title.textContent,p.title);
  assert(!s.place.hidden && !s.caption.hidden);
  assert.equal(s.caption['data-short-stop'],'false');
  s.land(stars);
  s.updateCaption(stars);
  assert(!s.place.hidden);
  assert(!setup().land(p).stacked);
});

test('portrait retains the Rome date and time between the title and 3D action',()=>{
  const s=setup(768,1024);
  s.ctx.printNotes={2:{place:'Rome',date:'24 April 2025',capture:'5:55 am · 46 mm'}};
  const rome={...meadow,id:1,title:'Arches After Dark',location:'Rome 2025',mount:'clock',walk:{},overhead:{y:360,h:185,depth:2}};
  assert(s.land(rome).stacked);
  s.updateCaption(rome);
  assert.equal(s.title.textContent,rome.title);
  assert.equal(s.detail.textContent,'Rome 2025 · 5:55 am');
  assert(!s.detail.hidden);
  assert.equal(s.place.textContent,'Explore in 3D');
  s.land(stars);
  s.updateCaption(stars);
  assert(s.detail.hidden);
});

test('rotation refits the completed landing, with a side label in landscape, but leaves manual views alone',()=>{
  const s=setup(390,844);
  const {x,z}=s.land(stars);
  function resize(w,h) {
    Object.assign(s.ctx,{innerWidth:w,innerHeight:h});
    s.refitPrint(stars);
    s.updateCaption(stars);
  }
  resize(844,390);
  assert(!s.caption.hidden && s.caption.className==='side');
  assert(parseFloat(s.caption.style.left)>422 && parseFloat(s.caption.style.left)<844-140);
  assert.equal(s.caption.style.maxWidth,'202px');
  assert.notEqual(s.ctx.x,x);
  resize(390,844);
  assert(!s.caption.hidden && !s.caption.className);
  assert.equal(s.caption.style.maxWidth,'');
  assert.equal(s.ctx.x,x);
  assert.equal(s.ctx.z,z);
  s.ctx.yaw+=.1;
  resize(844,390);
  assert.equal(s.ctx.x,x);
  assert(s.caption.hidden);
});

test('the keyboard guide compacts only at a low landing and returns when the visitor moves',()=>{
  const s=setup(1024,600);
  const p={...meadow,y:290,height:358,width:592,labelBox:{x:410,y:-145,depth:3,w:196,h:96}};
  s.land(p);
  s.updateCaption(p);
  assert.equal(s.caption['data-short-stop'],'true');
  assert(s.caption.hidden,'leave the painted title and date on the wall');
  s.ctx.x++;
  s.updateCaption(p);
  assert.equal(s.caption['data-short-stop'],'false');
  s.ctx.x--;
  s.updateCaption(p);
  assert.equal(s.caption['data-short-stop'],'true');
  Object.assign(s.ctx,{innerWidth:1440,innerHeight:1000});
  s.refitPrint(p);
  s.updateCaption(p);
  assert.equal(s.caption['data-short-stop'],'false');
});

test('the temporary room name clears the invitation even when the frame fits',()=>{
  const s=setup(605,541);
  const p={...meadow,width:795,height:544,y:383,walk:{},labelBox:{x:511.5,y:-238,w:196,h:96,depth:3}};
  const spot=s.land(p);
  assert(541/2-219*541*.9/(spot.distance-20)>148);
  s.updateCaption(p);
  assert.equal(s.caption['data-short-stop'],'true');
  assert(s.caption.hidden);
});

test('landscape dates align to the bottom rail even with wrapping or a separate walk invitation',()=>{
  for(const [w,h] of [[844,390],[568,320]]) {
    const s=setup(w,h);
    for(const [title,offset,walk] of [['Ears Up',46.25],['Sit for the Camera',63.5],['Around the Bend',83.25,{}]]) {
      const p={...meadow,title,walk,location:walk?'Monte Sant’Angelo 2025':'California 2026',width:277,height:394,y:308};
      s.marker.offset=offset;
      s.caption.offsetHeight=offset+(walk?34:13);
      const spot=s.land(p);
      s.updateCaption(p);
      const desktop=h/2+(330-111)*h*.9/(spot.distance-20);
      assert(!s.caption.hidden && s.caption.className.startsWith('side'));
      assert.equal(s.marker.parentElement,walk?s.detail:s.place);
      assert.equal(s.marker.parentElement.textContent,p.location);
      assert(Math.abs(s.marker.getBoundingClientRect().top-desktop)<.01);
    }
  }
});

test('a map in the caption area narrows the label without shifting the date up the wall',()=>{
  const s=setup(568,320);
  const p={...meadow,location:'California 2026',width:277,height:394,y:308};
  const spot=s.land(p);
  const rail=160+(330-111)*288/(spot.distance-20);
  s.plan.left=spot.sideX+96;
  s.plan.top=rail-6;
  Object.assign(s.caption,{offsetHeight:64,offsetWidth:spot.sideWidth});
  s.updateCaption(p);
  assert(!s.caption.hidden && spot.sideWidth>96);
  assert.equal(s.caption.style.maxWidth,'90px');
  assert(Math.abs(s.marker.getBoundingClientRect().top-rail)<.01);
});

test('landscape captions stay clear of the frame to the right after a rehang',()=>{
  const s=setup(844,390);
  const p={...meadow,nextGap:212};
  const spot=s.land(p);
  s.updateCaption(p);
  assert.equal(s.caption.className,'side compact');
  assert.equal(s.caption.style.maxWidth,spot.sideWidth+'px');
  assert(spot.sideWidth>=86 && spot.sideWidth<175);
  const scale=(spot.sideX-422)/(p.width/2-spot.offset);
  assert(spot.sideWidth<p.nextGap*scale);
});

test('landscape measures long words once per stop and retains painted text if they cannot fit',()=>{
  const s=setup(844,390), p={...meadow,title:'Roughhousing',nextGap:212};
  Object.assign(s.caption,{clientWidth:92,offsetHeight:70});
  let measurements=0;
  Object.defineProperty(s.caption,'scrollWidth',{get(){
    measurements++;
    return this.className.endsWith('tight') ? 92 : 104;
  }});
  s.land(p);
  s.updateCaption(p);
  assert.equal(s.caption.className,'side compact tight');
  assert(!s.caption.hidden);
  const count=measurements;
  s.updateCaption(p);
  assert.equal(measurements,count);
  s.caption.clientWidth=88;
  s.land(p);
  s.updateCaption(p);
  assert(s.caption.hidden);
  s.caption.onclick();
  assert.deepEqual(s.choices,[]);
  s.ctx.x++;
  s.updateCaption(p);
  assert.equal(s.caption['data-short-stop'],'false');
});

test('the first tap starts either film and reveals it from zero on arrival, with or without system Reduce Motion',()=>{
  for (const p of [stars,meadow]) for (const reduced of [false,true]) {
    const s=setup(390,844);
    s.ctx.reducedMotion.matches=reduced;
    s.approach(p.slot);
    const [v]=s.films;
    assert(v, 'first tap should prepare the film');
    assert.equal(v.src,(p.id+1)+'.mp4');
    assert(v.muted && v.playsInline);
    v.onplaying();
    s.update(p,true);
    s.approach(p.slot,true); // double tap accelerates the original approach
    assert(!v.released && v.loop);
    Object.assign(s.ctx,s.ctx.route.pop());
    s.update(p);
    s.update(p);
    assert.equal(v.style.opacity,undefined);
    v.currentTime=3;
    v.readyState=4;
    s.tick(1400);
    assert.equal(v.currentTime,0);
    assert.equal(v.style.opacity,'1');
    assert(parseFloat(v.style.width)>250 && !v.loop && s.wallFilm.hidden);
    assert.equal(s.films.length,1);
    s.ctx.x++;
    s.update(p);
    assert(v.released && !s.shown.size && !s.timers.size);
  }
});

test('leaving the route or switching films releases the hidden decoder and cancels the reveal',()=>{
  const s=setup(844,390);
  s.approach(stars.slot);
  s.ctx.route=[];
  s.update(stars);
  assert(s.films[0].released && !s.timers.size);
  s.approach(stars.slot);
  Object.assign(s.ctx,s.ctx.route.pop());
  s.update(stars);
  s.approach(meadow.slot);
  assert(s.films[1].released && s.shown.size===1);
  s.ctx.viewer.open=true;
  s.update(meadow,true);
  assert(s.films[2].released && !s.timers.size && s.wallFilm.hidden);
});

test('direct links start only after an uninterrupted head-on selection, then dissolve once',()=>{
  const s=setup();
  s.land(meadow);
  s.update({id:2});
  assert.equal(s.timers.size,0);
  s.ctx.route.push({});
  s.update(meadow);
  assert.equal(s.timers.size,0);
  s.ctx.route=[];
  s.update(meadow);
  assert.equal(s.films.length,0);
  s.ctx.yaw+=.01;
  s.update(meadow);
  assert.equal(s.timers.size,0);
  const {offset}=s.land(meadow);
  s.update(meadow);
  s.update(meadow);
  s.tick(1400);
  const [v]=s.films;
  assert.equal(v.src,'50.mp4');
  assert(v.muted && v.defaultMuted && v.playsInline);
  assert.equal(v.style.opacity,undefined);
  v.onplaying();
  assert.equal(v.style.opacity,'1');
  assert.equal(s.timers.size,0);
  const w=parseFloat(v.style.width);
  assert(Math.abs(parseFloat(v.style.left)+w/2+offset*w/(meadow.width-42)-640)<.001);
  s.zoom(1.5);
  s.update(meadow);
  assert(Math.abs(parseFloat(v.style.width)-w*1.5)<.001);
  v.onended();
  assert.equal(v.style.opacity,'0');
  s.tick(1500);
  s.update(meadow);
  assert(v.paused && v.released && !v.src);
  assert.equal(s.timers.size+s.shown.size,0);
});

test('an offset print on a side wall stays registered through a resize and stops on departure',()=>{
  const s=setup(680,650);
  const {offset}=s.land(stars);
  assert(offset>0);
  s.update(stars);
  s.tick(1400);
  const [v]=s.films;
  assert.equal(v.src,'67.mp4');
  for (const [width,height] of [[390,844],[844,390]]) {
    Object.assign(s.ctx,{innerWidth:width,innerHeight:height});
    s.update(stars);
    const scale=parseFloat(v.style.width)/(stars.width-42);
    assert(Math.abs(parseFloat(v.style.left)+parseFloat(v.style.width)/2+offset*scale-width/2)<.001);
    assert(Math.abs(parseFloat(v.style.top)+parseFloat(v.style.height)/2-height/2)<.001);
  }
  s.ctx.x++;
  s.update(stars);
  assert.equal(s.shown.size+s.timers.size,0);
});

test('gallery motion off, slow links, data saver, hidden views, overlays and jumps suppress automatic requests',()=>{
  for(const block of [
    c=>c.motionEnabled=()=>false,c=>c.navigator.connection.saveData=true,c=>c.navigator.connection.downlink=2,
    c=>c.document.hidden=true,c=>c.viewer.open=true,c=>c.index.open=true,c=>c.guide.open=true,
    c=>c.jumpStart=0,c=>c.visit.active=true,c=>c.inspector.current={},c=>c.render.ready=()=>false
  ]) {
    const s=setup();
    s.land(meadow);
    s.update(meadow);
    block(s.ctx);
    s.tick(1400); // settings changed between renders
    s.update(meadow);
    assert.equal(s.films.length+s.timers.size,0,String(block));
  }
});

test('a stale autoplay rejection cannot interrupt an explicit film and a stall releases it',async()=>{
  const s=setup();
  s.land(meadow);
  s.update(meadow);
  s.tick(1400);
  s.ctx.viewer.open=true;
  let error;
  s.playInViewer(stars.id,{append:v=>s.shown.add(v)},failed=>{error=failed;});
  const [old,v]=s.films;
  old.reject(new Error('interrupted'));
  await Promise.resolve();
  s.update(meadow);
  assert(old.released && s.shown.has(v) && s.shown.size===1);
  assert.equal(old.onprogress,null);
  v.onplaying();
  assert.equal(v.onprogress,null);
  v.onwaiting();
  const [firstDeadline]=s.timers.keys();
  v.onprogress();
  assert(!s.timers.has(firstDeadline),'new data extends a slow download');
  s.tick(10000);
  assert(error && v.released && !s.shown.size);
  assert.equal(v.onprogress,null);
});

test('blocked autoplay keeps the still and offers a direct wall retry until departure',async()=>{
  const s=setup();
  s.land(stars);
  s.update(stars);
  s.tick(1400);
  s.films[0].reject(new Error('autoplay denied'));
  await Promise.resolve();
  s.update(stars);
  assert.equal(s.shown.size+s.timers.size,0);
  assert(!s.wallFilm.hidden);
  s.wallFilm.onclick();
  assert(s.wallFilm.hidden && s.shown.has(s.films[1]));
  s.films[1].onerror();
  assert(!s.wallFilm.hidden);
  s.update(undefined);
  assert(s.wallFilm.hidden);
  s.land(stars);
  s.update(stars);
  s.tick(1400);
  assert.equal(s.films.length,3);
});

test('gallery motion off, slow links and data saver still allow explicit play with system Reduce Motion',()=>{
  for (const block of [c=>c.motionEnabled=()=>false,c=>c.navigator.connection.saveData=true,
    c=>c.navigator.connection.effectiveType='3g']) {
    const s=setup(390,844);
    s.ctx.reducedMotion.matches=true;
    block(s.ctx);
    s.approach(meadow.slot);
    Object.assign(s.ctx,s.ctx.route.pop());
    s.update(meadow);
    assert(!s.films.length && !s.timers.size && !s.wallFilm.hidden);
    s.wallFilm.onclick();
    s.films[0].onplaying();
    s.update(meadow);
    assert(s.wallFilm.hidden && s.shown.size===1);
    s.update(undefined);
    assert(!s.shown.size && s.wallFilm.hidden);
  }
});
