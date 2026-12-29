import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readExhibition as read } from './exhibition.mjs';

const museum = read('gallery/museum.js');
function section(start,end) {
  const a = museum.indexOf(start), b = museum.indexOf(end,a+1);
  assert(a>=0 && b>a,'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}

// Build the real scene first so the pathfinder sees its furniture.
const gallery = runInNewContext([
  ...['gallery/collection.js','3d/registry.js','gallery/frames.js','gallery/lighting.js','gallery/editorial.js','gallery/interactive.js','gallery/afterlight.js'].map(read),
  section('const { photoTitles,','const keys ='),
  section('const blockers =', 'let route ='),
  section('function viewingSpot(', 'function preparePrintView('),
  section('function roomStart()', 'function schedule()'),
  section('function architecture()', 'function createProgram('),
  section('function gallerySun(', 'function makeInterior('),
  'let selectedPhoto; function stopInput(){} function schedule(){}',
  'const model=architecture(); visitGallery(); const start={x,z}; returnToHall();',
  section('  blockers.length = 0;', '  uploadSigns(gl, texture, model);'),
  '({faces:model.faces,entrance:start,back:{x,z},interactive,city,hangings,bands,left,right,door,thick,eye,clear,clearSegment,gallerySun,',
  '  landing(p,w,h,guided){innerWidth=w;innerHeight=h;return {...viewingSpot(p,guided),lens:normalLens()};},',
  '  face(p,guided){({x,z,yaw}=printPosition(p)); hiddenLabels=guided ? croppedLabels(p) : null; return {x,z};},',
  '  pickPhoto,',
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
  assert.equal(glass,12,'three suspension points for each of four glass sheets');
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

test('Around the Bend and the paired portraits face the open approaches under the central skylight',()=>{
  const {hangings,bands,left,right,clearSegment}=gallery;
  const south=bands[1], north=bands[0]+gallery.thick;
  for(const [number,x,z] of [[22,left,south],[69,right,north],[70,right,north]]){
    const p=hangings.find(p=>p.id+1===number);
    const dx=x-p.x, dz=z-p.z;
    assert((dx*p.n[0]+dz*p.n[2])/Math.hypot(dx,dz)>.85,'see the face of '+p.title);
    if(number===22) assert(p.width>720 && p.height>490,'retain the full-size street scene');
  }
  const [a,b]=[69,70].map(number=>hangings.find(p=>p.id+1===number));
  assert.equal(a.mount,'reverse');
  assert.deepEqual(a.n,b.n);
  assert.equal(a.y,b.y);
  assert.equal(a.width,b.width);
  assert.equal(a.height,b.height);
  const panel=JSON.parse(read('content/catalog.json')).walls.find(w=>w.ids.includes(69));
  assert.equal(panel.scale,.85);
  assert.equal(a.height,105*2+42,'a 105 cm portrait plus the frame and mat');
  assert.equal(a.y,300);
  const end=p=>p.labelBox.x+p.labelBox.w/2;
  const space=[
    Math.hypot(a.x-panel.x,a.z-panel.z)-a.width/2,
    Math.hypot(a.x-b.x,a.z-b.z)-end(a)-b.width/2,
    Math.hypot(b.x-panel.X,b.z-panel.Z)-end(b)
  ];
  assert(Math.min(...space)>60 && Math.max(...space)-Math.min(...space)<.01,'balanced margins around both captions');
  // Visitors can turn either way before reaching the island and pass behind it.
  for(const x of [left,right]){
    assert(clearSegment({x,z:south},{x:3150,z:south-660}),'open diagonal from '+x);
  }
  assert(clearSegment({x:left,z:south-660},{x:right,z:south-660}));
});

for (const number of [22,39,42,70,71]) test(`the landscape caption for print ${number} stays on the panel`,()=>{
  const p=gallery.hangings.find(p=>p.id+1===number);
  const panel=JSON.parse(read('content/catalog.json')).walls.find(w=>w.ids.includes(number));
  const end=Math.hypot(panel.X-p.x,panel.Z-p.z);
  for(const [w,h] of [[568,320],[844,390],[932,430]]){
    const {sideX,sideWidth,offset,distance,lens}=gallery.landing(p,w,h);
    if(h===320 && [22,42].includes(number)) assert.equal(sideX,undefined,'keep the painted caption when space is tight');
    else assert(sideX+sideWidth < w/2+(end-offset)*lens/distance,'leave space before the edge');
  }
});

test('wide guided stops retain the scale of details, portraits, landscapes and walks',()=>{
  const bands=[[[33,8,59],27,30],[[37,68,5,6],30,35],[[35,4,9],36,41],
    [[58,28],43,45],[[39,48,56],49,53],[[18,22,23,30,42,46],58,62]];
  for(const [numbers,min,max] of bands) for(const number of numbers) {
    const p=gallery.hangings.find(p=>p.id+1===number);
    for(const [w,h] of [[1440,900],[1920,1080]]) {
      const {distance,lens,offset}=gallery.landing(p,w,h);
      const percent=p.height*lens/(distance-20)/h*100;
      assert(percent>=min-.001 && percent<=max+.001,p.title+' at '+percent+'%');
      const [nx,,nz]=p.n;
      assert(gallery.clear(p.x+distance*nx+offset*nz,p.z+distance*nz-offset*nx),p.title);
    }
  }
});

test('the wide Keyhole approach preserves the title and both light wells at 55–58% frame height',()=>{
  const {wall,tour:[p]}=gallery.interactive;
  const glass=gallery.faces.filter(q=>q.type===43);
  assert.equal(glass.length,2);
  for(const [w,h] of [[800,640],[1024,768],[1080,720],[1005,628],[1440,900],[1920,1080]]){
    const {distance,lens,offset}=gallery.landing(p,w,h);
    const percent=100*p.height*lens/(distance-20)/h;
    assert(percent>=55-.001 && percent<=58+.001,`${w}×${h} at ${percent}%`);
    assert.equal(offset,0);
    assert(gallery.clear(p.x-distance,p.z));
    const top=p.y+p.overhead.y+p.overhead.h/2-gallery.eye;
    assert(top*lens/(distance-p.overhead.depth)<=.48*h,'heading clears the top edge');
    // Project the front trim and the glass at their different depths.
    const edge=(wall.rz+6)*lens/(wall.x-wall.rx-6-p.x+distance);
    for(const side of [-1,1]){
      const {c,r}=glass.find(q=>side*(q.c[2]-p.z)>0);
      const scale=lens/(c[0]-p.x+distance), centre=Math.abs(c[2]-p.z)*scale;
      const half=Math.abs(r[2])*scale/2;
      assert(Math.min(w/2,centre+half)-Math.max(edge,centre-half)>.01*h,`light ${side} at ${w}×${h}`);
    }
    const manual=gallery.landing(p,w,h,false);
    const original=(p.y+p.height/2+194-gallery.eye)*lens/(h/2-76)-8;
    assert(Math.abs(manual.distance-original)<.001,'unchanged ripple distance on foot');
  }
});

test('Stay has a clickable caption with the portrait group and none in the margin of A Patch of Sun',()=>{
  const print=n=>gallery.hangings.find(p=>p.id+1===n);
  const stay=print(68);
  function captionFrom(number,guided) {
    const p=print(number);
    const {lens,distance,offset}=gallery.landing(p,1440,900);
    const {x,z}=gallery.face(p,guided);
    const box=stay.labelBox;
    const dx=stay.x+box.x-x, dy=stay.y+box.y-gallery.eye, dz=stay.z+box.depth-z;
    assert(Math.abs(dx*lens/dz)<720,'caption centre is on screen');
    if(number===37) assert((p.x+offset-stay.x-stay.width/2)*lens/distance>720,'adjacent frame clears the edge');
    const length=Math.hypot(dx,dy,dz);
    return gallery.pickPhoto({dx:dx/length,dy:dy/length,dz:dz/length});
  }
  assert.equal(captionFrom(35,true),stay.slot);
  assert.equal(captionFrom(37,true),-1);
  assert.equal(captionFrom(37,false),stay.slot);
});

test('landscape labels in every room clear the print and stop before the end of its wall',()=>{
  const walls=JSON.parse(read('content/catalog.json')).walls;
  for(const p of gallery.hangings){
    const number=p.id+1;
    const wall=walls.find(w=>w.ids.includes(number));
    const end=Math.hypot(wall.X-p.x,wall.Z-p.z);
    for(const [w,h] of [[568,240],[568,280],[480,300],[568,320],[667,375],[844,390],[932,430],
        [1024,512],[605,541],[720,720],[1024,600]]){
      const {sideX,sideWidth,offset,distance,lens}=gallery.landing(p,w,h);
      const scale=lens/(distance-20);
      const top=h/2-(p.y-gallery.eye+p.height/2)*scale;
      const bottom=top+p.height*scale;
      const menu=h<280 ? 56 : w>760 ? 69 : 63;
      const controls=h<280 ? 54 : h<=340 ? 67 : 77;
      assert(top>=menu && bottom<=h-controls,`frame ${number} at ${w}×${h}`);
      const [nx,,nz]=p.n;
      assert(gallery.clear(p.x+distance*nx+offset*nz,p.z+distance*nz-offset*nx),`landing ${number} at ${w}×${h}`);
      if(h>540 && w<=760 && !p.overhead){
        const right=p.labelBox.x+p.labelBox.w/2;
        const mapGap=w/2-(right-offset)*lens/(distance-p.labelBox.depth);
        assert(mapGap>=77,`painted caption ${number} at ${w}×${h} clears the map`);
      }
      if(sideX==null) continue; // The original wall lettering remains visible.
      const edge=w/2+(p.width/2-offset)*scale;
      const limit=w/2+(end-offset)*lens/distance;
      assert(sideX>=edge+5 && sideX+sideWidth<=limit-5,`print ${number} at ${w}×${h}`);
    }
  }
});

test('the three Street and Circumstance frames leave equal clear wall between their edges',()=>{
  const frames=gallery.hangings.filter(p=>p.wall==='Street and Circumstance').sort((a,b)=>a.x-b.x);
  assert.deepEqual(Array.from(frames,p=>p.id+1),[13,15,14]);
  assert.deepEqual(Array.from(frames,p=>(p.height-42)/2),[150,100,130]);
  const gaps=frames.slice(1).map((p,i)=>p.x-frames[i].x-(frames[i].width+p.width)/2);
  assert(Math.abs(gaps[0]-gaps[1])<.01);
  const [left,right]=gallery.city.doors;
  for (const [i,p] of frames.entries()) {
    assert.equal(p.z,gallery.city.front);
    assert.equal(p.y,frames[0].y);
    const next=frames[i+1];
    const end=next ? next.x-next.width/2 : right-gallery.door;
    assert(p.x-p.width/2>left+gallery.door && p.x+p.labelBox.x+p.labelBox.w/2<end);
  }
});

test('Beyond the Parapet fills the middle bay between the two Moving City doors',()=>{
  const {hangings,bands,city,clearSegment}=gallery;
  const p=hangings.find(p=>p.id+1===30);
  assert.equal(p.row,2);
  assert.equal(p.z,bands[2]);
  assert.equal(p.x,(city.doors[0]+city.doors[1])/2);
  assert.equal(p.n[2],-1);
  assert(p.width>785 && p.y-p.height/2>50);
  assert(clearSegment({x:p.x,z:p.z-1190},{x:p.x,z:p.z-280}),'unobstructed approach from the gallery');
});

test('the former pedestal, Through the Frame and both pairs of hall doors remain reachable',()=>{
  const {entrance,back,interactive,bands,left,right,thick,clear,clearSegment,route}=gallery;
  const hallStart={x:interactive.x0-1600,z:interactive.z0+500};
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
  for (const door of [left,right]) for (const dx of [-300,0,300]) {
    const x=door+dx;
    assert(clearSegment({x,z:bands[0]-thick},{x,z:bands[1]+2*thick}),'clear aisle at '+x);
  }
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
