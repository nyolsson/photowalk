import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const museum = read('gallery/museum.js');
function section(start,end) {
  const a=museum.indexOf(start), b=museum.indexOf(end,a+1);
  assert(a>=0 && b>a,'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}

// Build the actual furniture before asking for routes to the print viewing spots.
const gallery = runInNewContext([
  ...['gallery/collection.js','3d/registry.js','portals/walls.js','gallery/frames.js',
      'gallery/interactive.js','gallery/afterlight.js'].map(read),
  section('const { photoTitles,','const keys ='),
  section('function normalLens()', 'let walkOverview'),
  section('function clearSegment(', 'let route ='),
  section('function viewingSpot(', 'function approach('),
  section('function mapRoom(', 'function roomStart('),
  section('function architecture()', 'function createProgram('),
  'let galleryZoom,walkOverview,selectedPhoto,innerWidth,innerHeight; function stopInput(){} function schedule(){}',
  'const walls=window.createExhibitWalls({photos,visit:{url(){}}});',
  '({faces:architecture().faces, furnishings, hangings, clear, clearSegment, width, run, thick,',
  '  field:window.foldedGold.field, pathTo, preparePrintView,',
  '  land(east,w,h){innerWidth=w;innerHeight=h;mapRoom(0,east);return {x,z}}})'
].join('\n'),{window:{},navigator:{connection:{saveData:true}},document:{
  querySelector(){},getElementById(){return {append(){}}},createElement(){return {style:{},setAttribute(){}}}
}});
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
  const seats=gallery.furnishings.filter(o=>o.room===0);
  assert.equal(seats.length,2);
  assert(points.every(([x,,z])=>!clear(x,z)),'stone outside the collision boundary');
  // One seat per side of the room. Measure the cut stone, allowing 1 cm
  // of relief around the 100-unit visitor radius on the long faces.
  for(const {x,z} of seats){
    const stone=points.filter(([X])=>(X<width/2)===(x<width/2));
    assert(stone.length,'missing seat at '+x);
    for(const s of [-1,1]){
      const side=Math.max(...stone.map(([X])=>s*(X-x)))+100;
      const tip=Math.max(...stone.map(([,,Z])=>s*(Z-z)))+100;
      assert(!clear(x+s*(side-2),z) && clear(x+s*(side+2),z),'seat side at '+x);
      const across=Z=>clearSegment({x:x-side-2,z:Z},{x:x+side+2,z:Z});
      assert(!across(z+s*(tip-1)) && across(z+s*(tip+1)),'seat end at '+z);
    }
  }
});

test('both doorways, the central aisle and all 23 print approaches stay open',()=>{
  const prints=gallery.hangings.filter(p=>p.row===0);
  assert.equal(prints.length,23);
  for(const east of [false,true])for(const [w,h] of [[1280,720],[390,844]]){
    const start=gallery.land(east,w,h);
    assert(clear(start.x,start.z) && clearSegment(start,{x:start.x,z:run+2*thick}));
    const turn={x:width/2,z:start.z};
    assert(clearSegment(start,turn) && clearSegment(turn,{x:turn.x,z:run/2}));
    for(const print of prints){
      const target=gallery.preparePrintView(print);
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
