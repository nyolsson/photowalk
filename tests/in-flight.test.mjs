import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const museum = read('gallery/museum.js');
function section(start,end) {
  const a = museum.indexOf(start), b = museum.indexOf(end,a+1);
  assert(a>=0 && b>a,'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}

// Build the real scene first so the pathfinder sees its furniture.
const gallery = runInNewContext([
  ...['gallery/collection.js','3d/registry.js','gallery/frames.js','gallery/interactive.js','gallery/afterlight.js'].map(read),
  section('const { photoTitles,','const keys ='),
  section('function clearSegment(','let route ='),
  section('function roomStart()', 'function schedule()'),
  section('function architecture()', 'function createProgram('),
  section('function gallerySun(', 'function makeInterior('),
  'let galleryZoom,walkOverview,selectedPhoto; function stopInput(){} function schedule(){}',
  'const {faces}=architecture(); visitGallery(); const entrance={x,z}; returnToHall();',
  '({faces,hallStart,entrance,back:{x,z},interactive,hangings,bands,left,right,thick,clear,clearSegment,gallerySun,',
  '  route(start,end){({x,z}=start);return pathTo(end)}})'
].join('\n'),{window:{},guide:{},index:{},document:{querySelector(){return {focus(){}}},getElementById(){return {textContent:''}}}});

const sky=32, plaster=33, porcelain=34, rim=35, suspension=36, oak=38, upholstery=39;
const flight = gallery.faces.filter(q=>q.type>=sky && q.type<=upholstery);

// Count connected surfaces by shared vertices, independent of tessellation or draw order.
function pieces(...types) {
  const links = new Map(), groups = [];
  for (const {type,tri} of flight) if (types.includes(type)) for (const p of tri) {
    if (!links.has(String(p))) links.set(String(p),[]);
    links.get(String(p)).push(...tri);
  }
  for (const seed of links.values()) {
    const group = [], pending = [...seed];
    while (pending.length) {
      const p = pending.pop(), key = String(p);
      if (!links.has(key)) continue;
      pending.push(...links.get(key));
      links.delete(key);
      group.push(p);
    }
    groups.push(group);
  }
  return groups;
}

test('In Passing alone has three skylights and four suspended shells clear of the prints',()=>{
  assert(flight.every(q=>q.roomId===1));
  assert.equal(pieces(sky).length,3);
  const wings = pieces(porcelain,rim);
  assert.equal(wings.length,4);
  const top = Math.max(...gallery.hangings.filter(p=>p.row===1).map(p=>p.y+p.height/2));
  const ceiling = Math.min(...flight.filter(q=>q.type===plaster).flatMap(q=>q.tri.map(p=>p[1])));
  const pins = flight.filter(q=>q.type===suspension && q.tri).map(q=>q.c);
  for (const wing of wings) {
    assert(wing.every(([,y])=>top<y && y<ceiling));
    assert(pins.some(([x,y,z])=>y>=ceiling && wing.some(p=>p[0]===x && p[2]===z)),'overhead anchor');
  }
});

test('suspension cables reach plaster or bronze and never terminate in the sky',()=>{
  // Only the thin wire end caps, excluding the larger buttons and collars.
  const wires=gallery.faces.filter(q=>q.tri && [suspension,65].includes(q.type) && Math.hypot(...q.d)<2);
  const ends=new Map(wires.filter(q=>q.norm[1]>0).map(q=>[String(q.c),q]));
  const roof=gallery.faces.filter(q=>[plaster,60,61].includes(q.type));
  // Check the actual ceiling mesh at the fixing, independent of the
  // equations that generated the rolled plaster and the bronze sides.
  function supported([x,y,z]) {
    return roof.some(({tri,c,r,d})=>{
      if(!tri)return Math.abs(y-c[1])<1 && Math.abs(x-c[0])<=Math.abs(r[0])/2 &&
        Math.abs(z-c[2])<=Math.abs(d[2])/2;
      const [[X,Y,Z],[a,b,k],[u,v,w]]=tri;
      const det=(a-X)*(w-Z)-(u-X)*(k-Z);
      if(!det)return false;
      const s=((x-X)*(w-Z)-(z-Z)*(u-X))/det;
      const t=((z-Z)*(a-X)-(x-X)*(k-Z))/det;
      return s>=0 && t>=0 && s+t<=1 && Math.abs(Y+s*(b-Y)+t*(v-Y)-y)<1;
    });
  }
  let forks=0,glass=0;
  for(const {type,c} of ends.values()){
    if(type===65)glass++;
    if(supported(c))continue;
    // The only intermediate connections are Y-junctions under the wells.
    const stays=wires.filter(q=>q.type===suspension && q.norm[1]<0 &&
      q.c.every((v,i)=>Math.abs(v-c[i])<1e-6));
    assert(type===suspension && stays.some(q=>q.norm[2]<0) && stays.some(q=>q.norm[2]>0),
      'unsupported cable at '+c);
    forks++;
  }
  assert.equal(forks,3);
  assert.equal(glass,35);
});

test('curved reveals and porcelain have smooth unit normals and no collapsed triangles',()=>{
  for (const {type,tri,vertexNormals} of flight) {
    if (type!==plaster && type!==porcelain) continue;
    assert.equal(vertexNormals.length,3);
    assert(vertexNormals.every(n=>Math.abs(Math.hypot(...n)-1)<1e-6));
    const [a,b,c]=tri, [x,y,z]=b.map((v,i)=>v-a[i]), [u,v,w]=c.map((v,i)=>v-a[i]);
    const area = Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2;
    assert(Number.isFinite(area) && area>0,'triangle at '+a);
  }
});

test('walking and gliding respect each oak bench along the straight run and both round tips',()=>{
  const {clear,clearSegment}=gallery, benches=pieces(oak);
  assert.equal(benches.length,2);
  for (const bench of benches) {
    const xs=bench.map(p=>p[0]), zs=bench.map(p=>p[2]);
    const x=(Math.max(...xs)+Math.min(...xs))/2, z=(Math.max(...zs)+Math.min(...zs))/2;
    const radius=Math.max(...zs)-z, half=Math.max(...xs)-x-radius;
    const reach=radius+100; // visitor radius from clear()
    for (const s of [-1,0,1]) {
      const X=x+s*(half+reach-1);
      const a={x:X,z:z-reach-1}, b={x:X,z:z+reach+1};
      assert(clear(X,a.z) && clear(X,b.z));
      assert(!clear(X,z) && !clearSegment(a,b),'crossing bench at x='+X);
      if (s) {
        const beyond=X+2*s;
        assert(clear(beyond,z) && clearSegment({x:beyond,z:a.z},{x:beyond,z:b.z}),'past the tip');
        assert(clear(x+s*(half+.8*reach),z+.8*reach),'rounded corner');
      }
    }
  }
});

test('the former pedestal, Through the Frame and both pairs of hall doors remain reachable',()=>{
  const {hallStart,entrance,back,interactive,bands,left,right,thick,clear,clearSegment,route}=gallery;
  function check(start,end) {
    const path=route(start,end);
    assert.deepEqual(path.at(-1),end,'path to '+JSON.stringify(end));
    let from=start;
    for (const point of path) {
      assert(clear(point.x,point.z) && clearSegment(from,point));
      from=point;
    }
  }
  const z=interactive.z0;
  assert(clear(interactive.x0/2,z) && clearSegment({x:left,z},back),'walk across the old pedestal');
  assert(clearSegment(hallStart,entrance) && clearSegment(entrance,back));
  check(hallStart,entrance);
  check(entrance,interactive.arrival);
  check(interactive.arrival,back);
  for (const x of [left,right]) for (const z of [bands[0]-thick,bands[1]+2*thick]) {
    check(hallStart,{x,z});
    check({x,z},back);
  }
});

test('local sunlight changes direction, peaks at noon and fades out at night',()=>{
  const {gallerySun}=gallery;
  const morning=gallerySun(9), noon=gallerySun(12), afternoon=gallerySun(16);
  assert(morning[0]<noon[0] && noon[0]<afternoon[0]);
  for (const [,altitude,light] of [morning,afternoon]) {
    assert(altitude>0 && light>0 && light<noon[2]);
  }
  for (const hour of [0,4,21]) assert.equal(gallerySun(hour)[2],0);
});
