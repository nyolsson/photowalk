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
  'let galleryZoom,walkOverview,selectedPhoto,innerWidth,innerHeight; function stopInput(){} function schedule(){}',
  'const walls=window.createExhibitWalls({photos,visit:{url(){}}});',
  '({model:architecture(),furnishings,hangings,clear,clearSegment,pathTo,preparePrintView,',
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
  const glass=window.createSails(gl,{},()=>{},(w,h)=>h,()=>true);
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
