import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const museum=read('gallery/museum.js');
function section(start,end){
  const a=museum.indexOf(start), b=museum.indexOf(end,a+1);
  assert(a>=0 && b>a,'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}

// Build the same furniture, walls and print targets used in the walk.
const window={galleryMaterials:{}};
const gallery=runInNewContext([
  ...['gallery/collection.js','3d/registry.js','portals/walls.js','gallery/frames.js',
      'gallery/interactive.js','gallery/afterlight.js','gallery/sails.js','gallery/light-afterlight.js'].map(read),
  section('const { photoTitles,','const keys ='),
  section('function normalLens()', 'let walkOverview'),
  section('function clearSegment(', 'let route ='),
  section('function viewingSpot(', 'function approach('),
  section('function mapRoom(', 'function roomStart('),
  section('function architecture()', 'function createProgram('),
  section('function sculptureGeometry(', 'function adaptivePrints('),
  'let galleryZoom,walkOverview,selectedPhoto,innerWidth,innerHeight; function stopInput(){} function schedule(){}',
  'const walls=window.createExhibitWalls({photos,visit:{url(){}}});',
  '({model:architecture(),furnishings,hangings,clear,clearSegment,pathTo,preparePrintView,',
  '  sculptureGeometry,uploadGeometry,look(X,Z,yaw=0,bottom=0,top=1){x=X;z=Z;innerWidth=1280;innerHeight=720;return camera(640,330,yaw,0,bottom,top)},',
  '  land(east,w,h){innerWidth=w;innerHeight=h;mapRoom(2,east);return {x,z}}})'
].join('\n'),{window,atob,navigator:{connection:{saveData:true}},document:{
  querySelector(){},getElementById(){return {append(){}}},createElement(){return {style:{},setAttribute(){}}}
}});
const {model:{faces},clear,clearSegment}=gallery;
const {roof,seats,rim,axis,leaves}=window.humanGeometry;

test('the bronze reveal joins the ceiling and upper glazing on the projected aperture',()=>{
  const lining=faces.filter(q=>q.type===61);
  assert(lining.length && lining.every(q=>q.roomId===2));
  const edges=level=>new Set(faces.filter(q=>q.type===level && q.tri).flatMap(q=>q.tri.map(String)));
  const ceiling=edges(60), sky=edges(62);
  for(const {tri} of lining)for(const p of tri){
    const [x,y,z]=p, h=(y-roof.height)/roof.rise;
    assert(h===0 || h===1);
    assert((h ? sky : ceiling).has(String(p)),'unjoined edge at '+p);
    assert(Math.abs(Math.abs(z-axis(x))-rim(x,h))<1e-6);
  }
  assert(!faces.some(q=>q.roomId===2 && [5,6,19,20].includes(q.type)));
});

test('the two walnut seats block walking and gliding while the former plinth and doors stay clear',()=>{
  const benches=gallery.furnishings.filter(o=>o.room===2);
  assert.equal(benches.length,2);
  for(const [x,z] of seats.centres){
    assert(benches.some(o=>o.x===x && o.z===z && o.rx===seats.rx && o.rz===seats.rz));
    assert(!clear(x,z));
    const across=d=>clearSegment({x:x-800,z:z+d},{x:x+800,z:z+d});
    assert(!across(0) && !across(seats.rz+99) && across(seats.rz+101));
  }
  assert(clearSegment({x:4100,z:10880},{x:5500,z:10880}));
  assert(clearSegment({x:4800,z:10180},{x:4800,z:11580}));
  for(const [x,z] of [[1200,8440],[5100,8440],[1200,12880]]){
    assert(clearSegment({x,z:z-220},{x,z:z+700}));
  }
});

test('all Human Geometry prints are approachable from both landings on desktop and portrait',()=>{
  const prints=gallery.hangings.filter(p=>p.row===2);
  assert.equal(prints.length,19);
  for(const east of [false,true])for(const [w,h] of [[1280,720],[390,844]]){
    const start=gallery.land(east,w,h);
    assert(clear(start.x,start.z));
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

test('glass stays overhead, uses two indexed passes and copies only a visible main view',()=>{
  let vertices,indices,blits=0,draws=0;
  const gl=new Proxy({
    bufferData(target,data){if(data.BYTES_PER_ELEMENT===4)vertices=data;else indices=data;},
    blitFramebuffer(){blits++;},
    drawElements(mode,count,type,start){
      assert(count>0 && count%3===0 && start/2+count<=indices.length);
      draws++;
    }
  },{get:(o,k)=>o[k]??(()=>{})});
  const glass=gallery.sculptureGeometry(gl,{},()=>{},(w,h)=>h);
  const stride=11;
  assert(vertices.length/stride<65536 && vertices.every(Number.isFinite));
  assert(indices.every(i=>i<vertices.length/stride));
  for(let i=0;i<vertices.length;i+=stride){
    assert(vertices[i+1]>490 && vertices[i+1]<roof.height);
    assert(Math.abs(Math.hypot(vertices[i+3],vertices[i+4],vertices[i+5])-1)<1e-5);
  }
  let visible=0;
  const view={visible(){visible++;return true}};
  glass.draw(view,1,800,400,0,null,false);
  assert.equal(visible,leaves.length);
  assert.deepEqual([draws,blits],[2,1]);
  glass.draw(view,-1,800,400,0,null,false);
  glass.draw({visible:()=>false},1,800,400,0,null,false);
  assert.deepEqual([draws,blits],[4,1]);
  // From the middle of the aisle, neither doorway is directly ahead.
  // The top of the glass should still be visible over the divider.
  glass.draw(gallery.look(3150,4620,Math.PI),1,800,400,0,null,false);
  assert.deepEqual([draws,blits],[6,2]);
  glass.dispose();
});

test('retired light wells preserve baked tile addresses and the old vertex bake stays inactive',()=>{
  assert.equal(gallery.model.height,1960);
  for(const [c,x,y] of [[[4800,0,6440],3,3],[[0,700,2110],488,1291],[[0,700,10770],1410,1291]]){
    const q=faces.find(q=>q.bake>0 && String(q.c)===String(c));
    assert.deepEqual([q.x,q.y],[x,y]);
  }
  const baked=atob(window.galleryMaterials.furnitureShade).length;
  const headings=faces.filter(q=>q.text?.location).length*6;
  const stream=faces.reduce((n,q)=>n+(q.tri?3:6),0);
  assert(baked>0 && stream!==baked && stream!==baked+headings,'review the vertex order before reusing furnitureShade');
});

test('the Built for Speed divider ends at the stone cap with open space above both doors',()=>{
  const fronts=faces.filter(q=>!q.tri && q.c[2]===8880 && q.type===1 && q.d[1]===-795);
  assert.equal(fronts.length,3);
  const caps=faces.filter(q=>q.c[2]===8660 && q.c[1]===795 && q.type===2 && q.d[2]===440);
  assert.equal(caps.length,3);
  const filler=faces.filter(q=>!q.tri && q.c[2]>=8440 && q.c[2]<=8880 &&
    q.c[0]-Math.abs(q.r[0])/2<6300 && Math.abs(q.r[0])>0 &&
    q.c[1]+Math.abs(q.d[1])/2>795 && q.c[1]-Math.abs(q.d[1])/2<1400);
  assert.equal(filler.length,0,'no plaster or backing panel between the low wall and the ceiling');
});

test('room partitions preserve partial sightlines, reflected views and the gap above low walls',()=>{
  const box={x:3100,y:330,z:8000,rx:35,ry:30,rz:20};
  const solid=gallery.look(3100,10400);
  assert(!solid.visible(box));
  assert(!solid.visible(box,-1));
  assert(solid.visible({...box,y:40},-1),'the reflected ray crosses the divider below floor level');
  assert(solid.visible({...box,z:8880}),'do not clip a section straddling the wall itself');

  assert(solid.visible({...box,y:1150}),'over the car prints toward In Passing');
  const reverse=gallery.look(3100,6720,Math.PI);
  assert(!reverse.visible({...box,z:9400}));
  assert(reverse.visible({...box,z:9400,y:1150}),'over the wall toward Human Geometry');
  for(const x of [1200,5100]){
    const v=gallery.look(x,10400);
    assert(v.visible({...box,x}));
    assert(v.visible({...box,x:x+680}),'part of the section shows through the door');
    assert(!v.visible({...box,x:x+800}));
    const farther=gallery.look(x,10900);
    assert(farther.visible({...box,x,y:1150}),'open all the way up above the door');
    assert(farther.visible({...box,x,y:1150},-1),'the reflection stays visible through the door');
  }
  const low=gallery.look(3100,5960);
  assert(!low.visible({...box,z:3560}));
  assert(low.visible({...box,z:3560,y:1150}),'the Land and Tide ceiling clears the low wall');
  const side=gallery.look(4800,6440,Math.PI/2);
  const chamber={...box,x:7200,z:6440};
  assert(side.visible(chamber));
  assert(!side.visible({...chamber,z:7800}));
  assert(!side.visible({...chamber,y:1170}));
});

test('still strips meet at the horizon and retain sections crossing their shared edge',()=>{
  const bottom=gallery.look(3100,11400,0,0,.5), top=gallery.look(3100,11400,0,.5,1);
  const box={x:3100,y:330,z:10000,rx:32,ry:32,rz:32};
  assert(bottom.visible(box) && top.visible(box));
  const ceiling={...box,y:680}, floor={...box,y:40};
  assert(top.visible(ceiling) && !bottom.visible(ceiling));
  assert(bottom.visible(floor) && !top.visible(floor));
});

test('smooth world-space finishes share corners without flattening authored texture seams',()=>{
  const buffers=[];
  const gl=new Proxy({bufferData(target,data){buffers.push(data)}},{get:(o,k)=>o[k]??(()=>{})});
  const triangle=faces.find(q=>q.vertexNormals && q.type===33);
  const [a,b,c]=triangle.tri, [na,nb,nc]=triangle.vertexNormals;
  const adjacent={...triangle,tri:[b,c,a],vertexNormals:[nb,nc,na]};
  const textured={...triangle,uv:[[.25,.75],[.5,1],[1,.5]]};
  gallery.uploadGeometry(gl,{faces:[triangle,adjacent,textured]});
  const [indices,vertices]=buffers;
  assert.deepEqual(Array.from(indices),[0,1,2,1,2,0,3,4,5]);
  const corner=indices[6]*17;
  assert.deepEqual(Array.from(vertices.slice(corner+9,corner+13)),[.25,.75,-1,-1]);
  assert.deepEqual(Array.from(vertices.slice(corner+3,corner+6)),Array.from(na,Math.fround));
});
