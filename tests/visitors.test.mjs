import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readExhibition } from './exhibition.mjs';
import { createContext, runInContext } from 'node:vm';

function museum(saved={'photowalk.visitors':'on'}) {
  const read=name=>readExhibition('gallery/'+name+'.js');
  const src=read('museum');
  function part(start,end) {
    const a=src.indexOf(start), b=src.indexOf(end,a+1);
    assert(a>=0 && b>a);
    return src.slice(a,b);
  }
  const sprites=[], timers=new Set();
  const checkbox=checked=>({checked,addEventListener(type,listener){this[type]=listener;}});
  const switches={motionEffects:checkbox(true),simulatedVisitors:checkbox(false)};
  const brush=new Proxy({strokes:0,stroke(){this.strokes++;}}, {get:(obj,key)=>obj[key] ?? (()=>{})});
  const env=createContext({
    window:{}, document:{
      querySelector:()=>({after:el=>sprites.push(el)}),getElementById:id=>switches[id]??{},
      documentElement:{classList:{toggle(){}}},
      createElement:()=>({style:{},setAttribute(key,value){this[key]=value;},getContext:()=>brush})
    },
    localStorage:{getItem:key=>saved[key],setItem(key,value){saved[key]=value;}},
    matchMedia:()=>({matches:false}), schedule(){},
    render:{ready:()=>true}, innerWidth:1280,innerHeight:720,
    walls:{has:()=>true}, navigator:{connection:{saveData:true}},
    visit:{active:false},guide:{},viewer:{},index:{},
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn)
  });
  const run=code=>runInContext(code,env);
  for(const file of ['collection','../3d/registry','frames','lighting','editorial','interactive','afterlight'])run(read(file));
  run(part('const { photoTitles,','const keys =')+
    part('const blockers =','const angleDelta =')+
    part('function viewingSpot(', 'function approach(')+
    part('function roomStart()', 'function atDoor()')+
    part('function museumGuests()', 'function frame(now)').replace('return {update,stop}', 'return {update,stop,byRoom}'));
  run('x=photos[8].x; z=photos[8].z+2070; yaw=.48; pitch=-.075');
  function visible(now=5900){
    run('guests.update('+now+')');
    return sprites.filter(el=>!el.hidden);
  }
  run(part('function architecture()', 'function createProgram(')+'const model=architecture();'+
    part('  blockers.length = 0;', '  uploadSigns(gl, texture, model);'));
  return {env,run,visible,timers,brush,part,sprites,...switches};
}

test('visitors and their shadows require opt-in and stop immediately on opt-out',()=>{
  const saved={};
  const {simulatedVisitors,visible,timers,sprites}=museum(saved);
  assert.equal(simulatedVisitors.checked,false);
  assert.equal(visible().length,0);
  assert.equal(sprites.length,0);
  assert.equal(timers.size,0);
  simulatedVisitors.checked=true;
  simulatedVisitors.change();
  const party=visible();
  assert.equal(party.length,3);
  assert.equal(timers.size,1);
  assert.equal(museum(saved).visible().length,3);
  simulatedVisitors.checked=false;
  simulatedVisitors.change();
  assert(party.every(sprite=>sprite.hidden));
  assert.equal(timers.size,0);
  assert.equal(visible().length,0);
  assert.equal(museum(saved).visible().length,0);
});

test('visitors work without storage and respect the Motion effects switch',()=>{
  const {motionEffects,simulatedVisitors,visible,timers}=museum(null);
  assert.equal(visible().length,0);
  simulatedVisitors.checked=true;
  simulatedVisitors.change();
  assert.equal(visible().length,3);
  motionEffects.checked=false;
  motionEffects.change();
  assert(simulatedVisitors.disabled && simulatedVisitors.checked);
  assert.equal(visible().length,0);
  assert.equal(timers.size,0);
  motionEffects.checked=true;
  motionEffects.change();
  assert(!simulatedVisitors.disabled);
  assert.equal(visible().length,3);
});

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

test('looking down a side wall through the doorway keeps distant visitors in view',()=>{
  const {run,visible}=museum();
  run('x=left; z=run+thick/2; yaw=Math.PI; pitch=-.045');
  visible();
  const pair=run('guests.byRoom[1].find(g=>g.from.id===28).people');
  const before=pair.map(p=>p.canvas.style.opacity);
  // Aim through the doorway at the centre of On Stilts after rehanging.
  run(`const stilt=photos[26];
    yaw=Math.atan2(stilt.x-x,z-stilt.z);
    pitch=Math.atan2(stilt.y-eye,Math.hypot(stilt.x-x,stilt.z-z));`);
  assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))'),26);
  for (const offset of [-220,0,110,220]) {
    run('z=run+thick/2+'+offset);
    visible();
    assert(pair.every((p,i)=>!p.canvas.hidden && p.canvas.style.opacity===before[i]));
  }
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
  run('motionEffects.checked=false');
  assert.equal(visible().length,0);
  assert.equal(timers.size,0);
  run('motionEffects.checked=true');
  run('x=left;z=foyer.back-470; yaw=Math.PI');
  assert.equal(visible().length,0);
  assert.equal(timers.size,0);
});

test('the entrance, centre aisle and Keyhole approach remain quiet with simulated visitors on',()=>{
  const {env,run,visible}=museum();
  assert(!run('guests.byRoom[4]'));
  for (const [w,h] of [[1280,720],[375,812]]) {
    env.innerWidth=w;
    env.innerHeight=h;
    for (const from of ['middleWidth-1750','roomStart()','interactive.lensX']) {
      run('x='+from+'; z=interactive.z0; yaw=Math.PI/2; pitch=.102; walkOverview=true');
      for (const time of [5900,9600,12200]) assert.equal(visible(time).length,0);
    }
    run('walkOverview=false; pitch=0; ({x,z,yaw}=preparePrintView(photos[65]))');
    assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))'),65);
    for (const time of [5900,9600,12200]) assert.equal(visible(time).length,0);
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

test('parties stay clear of furniture in the four public halls and leave the chamber empty',()=>{
  const {run}=museum();
  const clear=run('clear'), halls=run('guests.byRoom');
  assert.deepEqual(Object.keys(halls),['0','1','2','5']);
  assert.deepEqual(Object.values(halls).map(h=>h.reduce((n,g)=>n+g.people.length,0)),[6,8,11,2]);
  for (const [row,hall] of Object.entries(halls)) {
    assert.equal(hall.length,row==='5'?1:4);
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

test('each connecting doorway shows the same guest across the threshold and blocks them behind plaster',()=>{
  const {run,visible}=museum();
  const rooms=run('guests.byRoom');
  for (const groups of Object.values(rooms)) for (const g of groups) g.people.splice(1);
  const guest=rooms[1][0].people[0];
  for (const groups of Object.values(rooms)) for (const g of groups) g.people.length=0;
  for (const [edge,row,sign] of [['run',1,1],['run',0,-1],['run+M',2,1],['run+M',1,-1],['depth',2,-1]]) {
    for (const doorX of edge==='depth'?['left']:['left','right']) {
      const party=rooms[row][0];
      party.people.push(guest);
      const centre=run(edge+'+thick/2');
      Object.assign(guest,{x:run(doorX),z:centre+sign*1500,dx:0,dz:0});
      run('x='+doorX+'; yaw='+(sign===1?'Math.PI':'0'));
      let sprite;
      for (const offset of [-600,-1,1,400]) {
        run('z='+(centre+sign*offset));
        const shown=visible();
        assert.equal(shown.length,1,edge+' '+doorX+' '+offset);
        sprite??=shown[0];
        assert.equal(shown[0],sprite);
      }
      guest.x+=850;
      run('x+=850; z='+(centre-sign*600));
      assert.equal(visible().length,0);
      party.people.pop();
    }
  }
});

test('the sloped edge of the folded foyer clips the family as the sightline changes',()=>{
  const {env,run,visible}=museum();
  const family=run('guests.byRoom[2].find(g=>g.id===10).people');
  function look(X,time=23000) {
    env.X=X;
    run('x=X; z=foyer.fold.lip+100; yaw=-.51; pitch=-.04');
    assert(run('clear(x,z)'));
    visible(time);
  }
  look(1610);
  assert(family.every(p=>!p.canvas.hidden && !p.canvas.style.clipPath));
  // The family now stands farther along the wall at Double Helix.
  look(1680);
  assert.match(family[0].canvas.style.clipPath,/^path\(/);
  look(1700);
  env.familyAnchor=family[0];
  assert(!run('visibleTo({dx:familyAnchor.x-x,dy:familyAnchor.height/2-cameraHeight,dz:familyAnchor.z-z},1,.0001)'));
  assert(family[1].canvas.hidden && family[2].canvas.hidden);
  assert(!family[0].canvas.hidden && family[0].canvas.style.clipPath);
  look(1700,11000);
  assert(family.every(p=>p.canvas.hidden));
  look(1610);
  assert(family.every(p=>!p.canvas.hidden && !p.canvas.style.clipPath));
});

test('a straight jamb masks part of a visitor before the centre crosses it',()=>{
  const {run,visible}=museum();
  const guest=run('guests.byRoom[1][0].people[0]');
  Object.assign(guest,{x:run('left+door-10'),z:run('run+1800'),dx:0,dz:0});
  run('x=left+door-10; z=run-600; yaw=Math.PI; pitch=0');
  visible();
  assert(!guest.canvas.hidden);
  assert.match(guest.canvas.style.clipPath,/^path\(/);
  run('x=left');
  visible();
  assert(!guest.canvas.hidden && !guest.canvas.style.clipPath);
});

test('a visitor can enter at the edge of a stationary sideways view from the foyer',()=>{
  const {run,visible,timers,env}=museum();
  run('x=left+300; z=depth+70; yaw=-1.31; pitch=-.04');
  assert(run('clear(x,z)'));
  assert.equal(visible(10000).length,0);
  assert.equal(timers.size,1);
  env.performance={now:()=>23000};
  const [wake]=timers;
  timers.delete(wake);
  wake();
  const family=run('guests.byRoom[2].find(g=>g.id===10).people');
  assert(family.every(p=>p.canvas && !p.canvas.hidden));
});

test('a family across the foyer cannot paint over the foreground telephoto lens',()=>{
  const {run,visible,part}=museum();
  run(part('function pickGear(', 'function inspectGear('));
  // Look across the actual lens table at the family through the doorway.
  run(`const lens=foyer.displays.find(d=>d.model==='rf70');
    const guest=guests.byRoom[2].find(g=>g.id===10).people[1];
    z=foyer.back-radius; x=lens.x+(lens.x-guest.x)*(z-lens.z)/(lens.z-guest.z);
    galleryZoom=normalLens()/focalLength();
    yaw=Math.atan2(lens.x-x,z-lens.z); pitch=-.04;`);
  assert(run('clear(x,z)'));
  visible(23000);
  const adult=run('guest.canvas');
  assert(adult && !adult.hidden,'head visible over the display');
  const {transform,clipPath}=adult.style;
  const [ox,oy,scale]=transform.match(/translate3d\(([^p]+)px,([^p]+)px,0\) scale\(([^)]+)\)/).slice(1).map(Number);
  // Check the actual CSS polygons in screen coordinates at the same
  // pixel as the lens hit test. Each remaining polygon is convex.
  function exposed(x,y) {
    if(!clipPath)return true;
    return [...clipPath.matchAll(/M([^Z]+)Z/g)].some(([,path])=>{
      const polygon=path.split('L').map(pair=>pair.split(' ').map(Number));
      const u=(x-ox)/scale,v=(y-oy)/scale;
      return polygon.every(([a,b],i)=>{
        const [c,d]=polygon[(i+1)%polygon.length];
        return (c-a)*(v-b)>=(d-b)*(u-a);
      });
    });
  }
  assert(exposed(638,341),'head visible');
  assert(exposed(638,387),'leg visible just above the lens');
  for(const y of [392,395,398,401]) {
    assert(y<oy+adult.height*scale,'pixel inside the visitor canvas');
    assert.equal(run('pickGear(rayAt(638,'+y+'))?.model'),'rf70');
    assert(!exposed(638,y),'guest hidden by display at y='+y);
  }
});
