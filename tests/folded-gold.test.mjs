import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readExhibition as read } from './exhibition.mjs';

const museum = read('gallery/museum.js');
function section(start,end) {
  const a=museum.indexOf(start), b=museum.indexOf(end,a+1);
  assert(a>=0 && b>a,'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}

// Build the actual furniture before asking for routes to the print viewing spots.
const gallery = runInNewContext([
  ...['gallery/collection.js','3d/registry.js','portals/walls.js','gallery/frames.js','gallery/lighting.js','gallery/editorial.js',
      'gallery/interactive.js','gallery/afterlight.js'].map(read),
  section('const { photoTitles,','const keys ='),
  section('function normalLens()', 'let walkOverview'),
  section('function visibleTo(', 'let route ='),
  section('function viewingSpot(', 'function approach('),
  section('function mapRoom(', 'function roomStart('),
  section('function architecture()', 'function createProgram('),
  'let galleryZoom,walkOverview,selectedPhoto,innerWidth,innerHeight; function stopInput(){} function schedule(){}',
  'const walls=window.createExhibitWalls({photos});',
  'const model=architecture(), blockers=[], overlayBlockers=[], jambs=[], cameraHeight=eye; let jambView;',
  section('  blockers.length = 0;', '  uploadSigns(gl, texture, model);'),
  '({faces:model.faces, furnishings, hangings, clear, clearSegment, width, run, thick, eye, pickPhoto,',
  '  field:window.foldedGold.field, fixture:window.foldedGold.fixture, pathTo, preparePrintView,',
  '  rest(){const pose=window.foldedGold.pause; ({x,z}=pose);return pose},',
  '  land(east,w,h){innerWidth=w;innerHeight=h;mapRoom(0,east);return {x,z}}})'
].join('\n'),{window:{},navigator:{connection:{saveData:true}},document:{querySelector(){}}});
const {faces,clear,clearSegment,width,run,thick}=gallery;
const plaster=21, limestone=22;

// Each interior edge should be shared, with opposite winding and identical
// endpoints in 3D. This catches cracks even if their floor projection is zero.
function checkMesh(type) {
  const open=new Set(), points=[];
  const alignment=[0,0,0];
  const reveal=type===plaster && faces.find(q=>q.type===plaster && !q.tri).c[1];
  let area=0;
  for(const {tri,roomId,vertexNormals} of faces.filter(q=>q.type===type && q.tri)){
    assert.equal(roomId,0);
    const [a,b,c]=tri, [x,y,z]=b.map((v,i)=>v-a[i]), [u,v,w]=c.map((v,i)=>v-a[i]);
    const normal=[y*w-z*v,z*u-x*w,x*v-y*u];
    const size=Math.hypot(...normal);
    assert(Number.isFinite(size) && size>0,'invalid triangle at '+a);
    assert(vertexNormals.every(n=>Math.abs(Math.hypot(...n)-1)<1e-6));
    if(type===plaster){
      assert(normal[1]<0,'upturned fold at '+a);
      // Compare shading with the area-weighted face normals. A flat or
      // uniformly tilted normal cancels over the level perimeter.
      for(const n of vertexNormals){
        assert(n[1]<0,'upward shading at '+a);
        for(const axis of [0,2])alignment[axis]+=normal[axis]*n[axis]/6;
      }
      area-=normal[1]/2;
    }
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      if(type===plaster && ((p[0]===q[0] && [280,9320].includes(p[0])) ||
                           (p[2]===q[2] && [260,3740].includes(p[2])))){
        assert(p[1]===reveal && q[1]===reveal,'fold detached from reveal at '+p);
        continue;
      }
      if(!open.delete(q+'|'+p))open.add(p+'|'+q);
    }
    if(type===limestone)points.push(...tri);
  }
  assert.equal(open.size,0,'unpaired edge '+open.values().next().value);
  return {area,points,alignment};
}

test('the folds meet the reveal and shade downwards along both slopes',()=>{
  const {area,alignment}=checkMesh(plaster);
  assert(Math.abs(area-9040*3480)<.001,'projected area '+area);
  assert(alignment[0]>.001*area,'shading follows the folds across the room');
  assert(alignment[2]>.001*area,'shading follows the folds along the room');
});

test('both stone seats are closed and block walking and gliding up to the visitor clearance',()=>{
  const {points}=checkMesh(limestone);
  const seats=gallery.furnishings.filter(o=>o.room===0 && o.z!==gallery.fixture.z);
  assert.equal(seats.length,2);
  assert(points.every(([x,,z])=>!clear(x,z)),'stone outside the collision boundary');
  // One seat per side of the room. Measure the cut stone, allowing 1 cm
  // of relief around the 100-unit visitor radius on the long faces.
  for(const {x,z,rx,rz} of seats){
    assert(rx<rz,'both seats face the central stone wall');
    assert(seats.some(s=>s.x===width-x && s.z===z),'equal space on either side');
    const world=(u,v)=>({x:x+u,z:z+v});
    const clearSide=u=>{const p=world(u,0); return clear(p.x,p.z);};
    const stone=points.filter(([X])=>(X<width/2)===(x<width/2));
    assert(stone.length,'missing seat at '+x);
    for(const s of [-1,1]){
      const side=Math.max(...stone.map(([X])=>s*(X-x)))+100;
      const tip=Math.max(...stone.map(([,,Z])=>s*(Z-z)))+100;
      assert(!clearSide(s*(side-2)) && clearSide(s*(side+2)),'seat side at '+x);
      const across=v=>clearSegment(world(-side-2,v),world(side+2,v));
      assert(!across(s*(tip-1)) && across(s*(tip+1)),'seat end at '+z);
    }
  }
});

test('the recessed print stays fully visible and hides the work behind its stone housing',()=>{
  const pose=gallery.rest();
  assert(clear(pose.x,pose.z));
  function hit(number,u=0,v=0){
    const p=gallery.hangings.find(p=>p.id+1===number);
    const dx=p.x+20*p.n[0]+u*(p.width/2-1)*p.n[2]-pose.x;
    const dy=p.y+v*(p.height/2-1)-gallery.eye;
    const dz=p.z+20*p.n[2]-u*(p.width/2-1)*p.n[0]-pose.z;
    const length=Math.hypot(dx,dy,dz);
    return gallery.pickPhoto({dx:dx/length,dy:dy/length,dz:dz/length});
  }
  assert.equal(hit(52),51);
  for(const u of [-1,1])for(const v of [-1,1])assert.equal(hit(52,u,v),51);
  assert.equal(hit(50),51,'the centre ray through the stone lands on Half Dome');
  for(const u of [-1,1])for(const v of [-1,1])assert.equal(hit(50,u,v),51);
  for(const number of [53,67])for(const u of [-1,0,1])for(const v of [-1,0,1]){
    assert.notEqual(hit(number,u,v),number-1,'cannot pick either reverse print through the stone');
  }
  assert.equal(hit(54),53,'Granite and Pine remains visible beside the fixture');
  assert.equal(hit(55),54,'One Tree, Many Wings remains visible beside the fixture');
  // The title belongs on the bronze head. Leave no target at the former side caption.
  const print=gallery.hangings.find(p=>p.id===51);
  const {x,z,rx,rz,half,head,sill,recess}=gallery.fixture;
  assert.equal(print.x,x);
  assert.equal(print.z,z+rz-recess);
  assert(print.z+20<z+rz && print.width<half*2 && print.width<rx*2);
  assert(print.y-print.height/2>sill && print.y+print.height/2<head);
  const heading=faces.find(q=>q.text?.inscription===print);
  assert(heading && heading.c[1]>head && heading.c[1]<gallery.fixture.height && heading.c[2]>z+rz);
  const up=heading.c[1]-gallery.eye,forward=heading.c[2]-pose.z,len=Math.hypot(up,forward);
  const ray={dx:0,dy:up/len,dz:forward/len};
  assert.equal(gallery.pickPhoto(ray),51);
  assert.equal(gallery.pickPhoto(ray,false),-1);
  const dx=print.x+print.width/2+78-pose.x,dy=-135,dz=print.z+2-pose.z;
  const distance=Math.hypot(dx,dy,dz);
  assert.equal(gallery.pickPhoto({dx:dx/distance,dy:dy/distance,dz:dz/distance}),-1);
});

test('visitors can circle Half Dome between the two benches and cross in front and behind',()=>{
  const f=gallery.fixture;
  const housing=gallery.furnishings.find(o=>o.room===0 && o.x===f.x && o.z===f.z);
  assert(housing && housing.rx===f.rx && housing.rz===f.rz);
  assert.equal(f.x,width/2);
  assert(Math.abs(f.z-run/2)<=100);
  assert(Math.min(f.z-f.rz,run-f.z-f.rz)>=1600,'at least eight metres on both faces');
  for (const x of [f.x-f.rx+2,f.x,f.x+f.rx-2]) {
    assert(!clear(x,f.z) && !clearSegment({x,z:650},{x,z:2610}));
  }
  const west=2600,east=width-west;
  for(const aisle of [west,3000,width-3000,east])assert(clearSegment({x:aisle,z:520},{x:aisle,z:3210}));
  for(const z of [520,1300,2500,3210])assert(clearSegment({x:west,z},{x:east,z}));
  assert(clearSegment({x:west,z:3210},{x:east,z:2500}),'diagonal approach');
});

test('both doorways, the central aisle and all 23 print approaches stay open',()=>{
  const prints=gallery.hangings.filter(p=>p.row===0);
  assert.equal(prints.length,23);
  for(const east of [false,true])for(const [w,h] of [[1280,720],[390,844]]){
    const start=gallery.land(east,w,h);
    assert(clear(start.x,start.z) && clearSegment(start,{x:start.x,z:run+2*thick}));
    const turn={x:width/2,z:start.z};
    assert(clearSegment(start,turn) && clearSegment(turn,{x:turn.x,z:2500}));
    for(const print of prints){
      const target=gallery.preparePrintView(print);
      if(print.id===51)assert.equal(target.x,print.x,'Half Dome stays centred at '+w+'px');
      const path=gallery.pathTo(target);
      assert.deepEqual(path.at(-1),target,'route to '+print.title+' at '+w+'px');
      let from=start;
      for(const point of path){
        assert(clear(point.x,point.z) && clearSegment(from,point));
        from=point;
      }
    }
  }
});

test('bounce and daylight fit inside the first hall’s share of the existing floor lightmap',()=>{
  const floor=faces.find(q=>q.type===7 && q.bake>0);
  const {w,h,pixels}=gallery.field();
  assert(w<=floor.w && h<=run/floor.bake);
  assert.equal(pixels.length,4*w*h);
  assert(pixels.some((v,i)=>i%4===0 && v!==pixels[i+1]),'separate illumination channels');
  for(const channel of [0,1]){
    const values=pixels.filter((_,i)=>i%4===channel);
    assert(values.some(v=>v>0) && values.some(v=>v===0));
    assert(!values.includes(255),'clipped floor light under overlapping coves');
  }
});
