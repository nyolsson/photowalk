import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { catalogPath, collectionFor, renderWalls, roomWalks } from '../scripts/catalog-core.mjs';
import { read } from '../scripts/catalog.mjs';

const museum = read('gallery/museum.js');
const footprints = read('gallery/light-afterlight.js').split('window.galleryMaterials')[0];
function section(start,end) {
  const a = museum.indexOf(start), b = museum.indexOf(end,a+1);
  assert(a >= 0 && b > a, 'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}

// Use the real wall packing and only the footprint header of the lightmap.
function gallery(addPanels = false, catalog = JSON.parse(read(catalogPath))) {
  const collection = collectionFor(catalog);
  if (addPanels) {
    // A future edition may already use these panels. Keep all its prints in
    // the test scene and reserve both panels for the three new test prints.
    const existing = catalog.walls.filter(w=>w.row===2 && w.s);
    catalog.walls = catalog.walls.filter(w=>!existing.includes(w));
    catalog.walls.find(w=>w.row===2).ids.push(...existing.flatMap(w=>w.ids));
    for (const x of [3200,6400]) for (const s of [-1,1]) {
      const ids = [];
      if (x === 3200 || s < 0) {
        collection.photoTitles.push('Panel '+x+' '+s);
        ids.push(collection.photoTitles.length);
        collection.displaySizes.push(s < 0 ? [3000,2000] : [2000,3000]);
      }
      catalog.walls.push({row:2,name:'Panel',x,z:10880,s,ids,w:705,h:455,scale:1});
    }
  }
  const document = {querySelector() {},getElementById(id){return {textContent:id};}};
  return runInNewContext([
    ...['3d/registry.js','gallery/frames.js','gallery/interactive.js','gallery/afterlight.js'].map(read),
    footprints,
    renderWalls(section('const { photoTitles,','const keys ='),catalog.walls),
    section('function clearSegment(', '// Most clicks'),
    section('function normalLens()', 'let walkOverview'),
    section('function mapRoom(', 'function roomStart('),
    'let galleryZoom,walkOverview,selectedPhoto; function stopInput(){} function schedule(){}',
    'let innerWidth,innerHeight;',
    'function landing(room,w=1280,h=720){innerWidth=w;innerHeight=h;mapRoom(room,false);return {x,z,f:normalLens()};}',
    'function muralView(w,h){innerWidth=w;innerHeight=h;return {eye,d:darkroomDistance(),f:normalLens()};}',
    section('function architecture()', 'function createProgram('),
    section('const atlasWidth = 2048, atlasHeight','function sculptureGeometry('),
    '({model:architecture(),hallTour,interactive,canopyPlanes,changedWallLights,wallLightPixels,uploadSigns,document,',
    '  foyer,previews,landing,muralView,clear,clearSegment,depth,left,end,door,museumLettering})'
  ].join('\n'),{window:{museumCollection:collection},document});
}

test('ceiling contact follows the full-height walls, returns and jambs, clear of dividers and skylights',()=>{
  const {model:{faces},interactive,foyer}=gallery(true);
  for(const [id,count] of [3,6,5].entries()){
    const plaster=faces.filter(q=>q.roomId===id && q.type===1);
    const tall=plaster.filter(q=>q.d[1]<0 && q.c[1]-q.d[1]/2===1400);
    assert.equal(tall.length,count);
    for(const q of plaster)assert.equal(q.param,tall.includes(q)?1400:0);
  }
  const salon=faces.filter(q=>q.roomId===3 && q.type===1 && q.studies);
  assert.equal(salon.length,2);
  for(const q of salon)assert.equal(q.param,foyer.height);
  for(const [id,h] of [[3,740],[4,interactive.top]]){
    const opening=faces.filter(q=>q.roomId===id && [0,17,18].includes(q.type) && q.param===h);
    assert.equal(opening.filter(q=>q.d[1]===-h).length,2);
    assert.equal(opening.filter(q=>q.d[1]===0 && q.c[1]===h).length,1);
  }
});

test('the gear entrance surrounds the clear opening and keeps its plaque on the right',()=>{
  const {model:{faces},left,depth,door,foyer:{plaque,trim,jambTop,lampOffset}}=gallery();
  const frame=faces.filter(q=>q.type===51);
  assert.equal(frame.length,3);
  for (const q of frame) {
    assert.equal(q.roomId,2);
    assert(q.c[2]<depth && q.r[0]<0);
    if(q.c[0]===left) {
      assert.equal(q.c[1]+q.d[1]/2,jambTop);
      assert.equal(-q.r[0],2*(door+trim));
    } else {
      assert.equal(Math.abs(q.c[0]-left)+q.r[0]/2,door);
      assert.equal(-q.d[1],jambTop);
      assert.equal(q.c[1],jambTop/2);
    }
  }
  for(const s of [-1,1]){
    assert(faces.some(q=>q.type===15&&q.roomId===2&&Math.abs(q.c[0]-left-s*lampOffset)<16&&q.c[1]>1300));
  }
  const sign=faces.filter(q=>q.type===50);
  assert.equal(sign.length,1);
  assert.deepEqual([...sign[0].c],[plaque.x,plaque.y,plaque.z]);
  assert.equal(sign[0].r[0],-plaque.w);
  assert.equal(sign[0].d[1],-plaque.h);
  assert(plaque.x>plaque.w/2 && plaque.x+plaque.w/2<left-door-trim);
});

test('Bixby glass spans the gear entrance above the lettering and the RF24 stays on its stand',()=>{
  const {model:{faces},left,depth,foyer:{bixby,displays}}=gallery();
  assert.equal(bixby.print,52,'zero-based index for print 53');
  assert.deepEqual([bixby.x,bixby.y,bixby.z],[left,1156,depth-20]);
  assert.deepEqual([bixby.rx,bixby.ry,bixby.rz],[631,181,6]);
  assert(bixby.y-bixby.ry>877+80,'clear the top of the gear room lettering');
  const glass=faces.filter(q=>q.type===52).sort((a,b)=>a.c[0]-b.c[0]);
  assert.equal(glass.length,45);
  for(const [i,q] of glass.entries()){
    assert.equal(q.roomId,2);
    assert.deepEqual([...q.c],[left+(i-22)*28,1156,depth-25.5]);
    assert.equal(q.r[0],-27.45);
    assert.equal(q.d[1],-360);
    assert(!q.hanging,'glass is separate from the numbered print');
  }
  const lenses=displays.filter(d=>d.model==='rf24');
  assert.equal(lenses.length,1);
  assert(!lenses[0].study);
});

test('Bixby changes with the viewpoint even when motion effects are off',()=>{
  const print=section('if(type==52){','float seam=min(UV.x');
  assert.match(print,/mix\(side,1\.,closeUp\)/);
  assert.doesNotMatch(print,/\bglassMotion\b/);
  assert.match(section('float seam=min(UV.x','if(type==50){'),/\bglassMotion\b/);
});

test('the curved ceiling shadow stays within 1 cm of both mirrored runs of plaster',()=>{
  const {model:{faces},interactive:{rail,ceiling},canopyPlanes}=gallery();
  const fascia=faces.filter(q=>q.roomId===4 && q.type===0 && q.param===ceiling);
  assert.equal(fascia.length,2*(rail.length-1)+1);
  const planes=canopyPlanes(rail);
  const gap=(u,d)=>Math.min(d,...planes.map(([x,z,b])=>x*d-z*Math.abs(u)+b));
  for(const [u,d] of rail)assert(Math.abs(gap(u,d))<2);
  assert(gap(0,1420)>1000,'the open centre stays clear');
});

test('the foyer map landing has a clear route to Human Geometry past all four gear displays',()=>{
  const {model,foyer,landing,clear,clearSegment} = gallery();
  const galleryLabels = model.faces.filter(q=>q.text?.gear);
  const start = landing(3), hall = landing(2);
  assert.equal(start.x,hall.x);
  assert(start.z>foyer.front && hall.z<foyer.front);
  assert(clearSegment(start,hall),'automatic route through the doorway');
  for (let z=start.z;z>=hall.z;z--) assert(clear(start.x,z),'walking at z='+z);

  // At both breakpoints every deck centre and the full nameplate must be visible.
  for (const [width,height] of [[1280,720],[390,844]]) {
    const eye = landing(3,width,height);
    assert(clear(eye.x,eye.z) && clearSegment(eye,hall));
    for (const d of foyer.displays) {
      const plaque = galleryLabels.find(q=>q.text.gear===d.name && q.c[2]>d.z);
      assert(plaque);
      const edge = Math.abs(plaque.c[0]-eye.x)+plaque.r[0]/2;
      assert(edge*eye.f/(eye.z-plaque.c[2])<width/2,d.name+' at '+width);
    }
  }
  assert.equal(foyer.displays.length,4);
  assert.equal(new Set(foyer.displays.map(d=>d.name)).size,4);
  assert.equal(foyer.runners.length,2);
  const offsets=[];
  for (const rug of foyer.runners) {
    // Keep a full cross aisle between the folded doorway and the display.
    assert(rug.z-rug.rz-foyer.fold.lip>=500,'clear stone before both runners');
    const z=rug.z-rug.rz;
    assert(clearSegment({x:start.x,z},{x:rug.x+rug.side*rug.rx,z}),'walk across the front of the runner');
    const pair=foyer.displays.filter(d=>Math.abs(d.x-rug.x)+d.rx<rug.rx && Math.abs(d.z-rug.z)+d.rz<rug.rz);
    assert.equal(pair.length,2);
    assert.equal(pair[0].x+pair[1].x,2*rug.x);
    assert.equal(pair[0].z+pair[1].z,2*rug.z);
    const near=pair.find(d=>d.near), far=pair.find(d=>!d.near);
    assert(far.x<near.x && far.z<near.z,'each pair runs from back left to front right');
    offsets.push([near.x-rug.x,near.z-rug.z]);
    for (const [offset,radius] of [[near.x-rug.x,rug.rx],[near.z-rug.z,rug.rz]]) {
      assert(offset>radius/3 && offset<radius/2,'pillars sit in from the corners');
    }
    assert(clear(rug.x,rug.z),'open path between stands');
  }
  assert.deepEqual(offsets[0],offsets[1],'both runners have the same stagger');
  for (const base of foyer.displays) {
    const {x,z,rx,rz,name} = base;
    assert(!clearSegment({x:start.x,z},base),'automatic route into '+name);
    for (const dx of [-rx,0,rx]) for (const dz of [-rz,0,rz]) {
      assert(!clear(x+dx,z+dz),'walking onto '+name);
    }
  }
});

test('each existing gear stand has a single sloped glass placard facing the landing',()=>{
  const {model,foyer,document,uploadSigns} = gallery();
  const brush = {
    roundRect(){},fill(){},createLinearGradient(){return {addColorStop(){}};},
    save(){},restore(){},translate(){},fillRect(){},fillText(){},
    beginPath(){},lineTo(){},stroke(){},measureText(){return {width:300};}
  };
  document.createElement = ()=>({getContext:()=>brush});
  let width,height;
  uploadSigns({pixelStorei(){}},(_,atlas)=>{({width,height}=atlas);},model);
  const tiles = new Set();
  for (const q of model.faces.filter(q=>q.text)) {
    if (tiles.has(q.letter)) continue;
    const [x,y,w,h] = q.letter;
    assert(x>=4 && y>=4 && x+w+4<=width && y+h+4<=height);
    for (const [a,b,c,d] of tiles) {
      assert(x+w+8<=a || a+c+8<=x || y+h+8<=b || b+d+8<=y,'overlapping labels');
    }
    tiles.add(q.letter);
  }
  const labels = model.faces.filter(q=>q.text?.gear);
  assert.equal(labels.length,4);
  for (const d of foyer.displays) {
    const glass=labels.find(q=>q.text.gear===d.name);
    const {width,base}=foyer.placard, {sign}=d;
    assert.equal(glass.c[0],d.x);
    assert.equal(glass.c[2],sign.z);
    assert.equal(glass.r[0],width);
    assert.equal(glass.d[2],sign.run);
    assert.equal(glass.d[1],-sign.rise);
    assert.equal(glass.c[1],d.top+base+sign.rise/2);
    assert(glass.c[1]+sign.rise/2<d.top+16);
    assert(sign.z-sign.run/2<d.z+d.rz);
    assert(sign.z-sign.run/2>d.z+40);
    assert.match(glass.text.year,/^20[0-9]{2}$/);
    assert(glass.text.kind && glass.text.fact.length);
    const [, ,w,h] = glass.letter;
    assert(Math.abs(Math.hypot(...glass.r)/Math.hypot(...glass.d)-w/h)<1e-6);
  }
});

test('the darkroom covers the entire rear wall without painted corner overlays',()=>{
  const {model,foyer,left,end} = gallery();
  const walls = model.faces.filter(q=>q.roomId===3 && q.type===14);
  assert.equal(walls.length,1);
  const [rear] = walls;
  assert(rear.occludes);
  assert.deepEqual([...rear.c],[left,foyer.height/2,end]);
  assert.equal(rear.r[0],-2*left);
  assert.equal(-rear.d[1],foyer.height);
  assert(!model.faces.some(q=>q.roomId===3 && q.type===3 && q.tri));
});

test('the staggered gear portraits and dials fit the opposing foyer walls',()=>{
  const {model,foyer:{front,height,dial,portraits},left,end} = gallery();
  const sides = model.faces.filter(q=>q.roomId===3 && q.type===3 && q.param);
  assert.equal(sides.length,2);
  assert.equal(portraits.length,2);
  const {y,r,offset} = dial, mid = (front+end)/2;
  assert(r>0 && y-r>0 && y+r<height);
  assert(offset>r,'the dials sit on opposite sides of the foyer midpoint');
  for (const side of [-1,1]) {
    const z = mid+side*offset;
    assert(z-r>front && z+r<end);
    const wall = sides.find(q=>q.param===side);
    const p = portraits.find(p=>p.display.side===side);
    assert(wall?.occludes && p);
    assert.deepEqual([...wall.c],[left+side*left,height/2,mid]);
    assert.equal(wall.r[2],side*(end-front));
    assert.equal(-wall.d[1],height);
    assert(p.rx>0 && p.rx<left);
    assert.equal(p.x+side*p.rx,wall.c[0]);
    assert.deepEqual([p.y,p.z,p.ry,p.rz],[y,z,r,r]);
  }
});

test('the darkroom view fits the full mural below the controls with no title or byline',()=>{
  const {model,muralView,foyer} = gallery();
  const wall = model.faces.find(q=>q.type===14 && q.roomId===3);
  assert(!model.faces.some(q=>q.text?.sign),'no separate title over the photographic mural');
  for(const [w,h] of [[1440,900],[390,844],[844,390],[667,320]]){
    const {eye,d,f} = muralView(w,h);
    assert(wall.c[2]-d>foyer.front);
    assert(Math.abs(wall.r[0])*f/d<=w+.01);
    const top = wall.c[1]-wall.d[1]/2;
    assert(h/2-(top-eye)*f/d>68);
  }
});

test('foyer studies use their own album, fit their walls and cast separate shadows',()=>{
  const {model,foyer,changedWallLights,wallLightPixels,landing,muralView} = gallery();
  const album = JSON.parse(read('gallery/foyer-photos.js').trim().slice('window.foyerPhotos = '.length,-1));
  assert.equal(album.length,15);
  assert.ok(album.every(url=>/^data:image\/avif;base64,[A-Za-z0-9+/]+=*$/.test(url)));
  assert.match(read('index.html'),/<template id="foyerAlbum"><script src="gallery\/foyer-photos\.js\?v=[\w-]+"><\/script><\/template>/);
  const prints = model.faces.filter(f=>f.roomId===3 && f.type===8);
  assert.deepEqual(Array.from(prints,p=>p.param),album.map((_,i)=>i+1));
  // From both map landings each frame must clear the gear in front of it.
  for (const [width,height] of [[1280,720],[390,844]]) {
    const camera=landing(3,width,height), {eye}=muralView(width,height);
    for (const p of prints) {
      const distance=camera.z-p.c[2], centre=(p.c[0]-camera.x)/distance;
      const half=p.r[0]/(2*distance), bottom=(p.c[1]+p.d[1]/2-eye)/distance;
      assert((Math.abs(centre)+half)*camera.f<width/2,'frame '+p.param+' fits at '+width);
      for (const d of foyer.displays) {
        const near=camera.z-d.z;
        if (Math.abs(centre-(d.x-camera.x)/near)>half+d.rx/near) continue;
        assert(bottom>(d.top+d.height*d.scale-eye)/(near+d.rz),
          'frame '+p.param+' clears '+d.name+' at '+width);
      }
    }
  }
  const salon = changedWallLights(model.faces).filter(({q})=>q.studies);
  assert.equal(salon.length,2);
  assert.deepEqual(Array.from(salon,t=>t.frames.length),[8,7]);
  assert.equal(prints.length,salon.flatMap(t=>t.frames).length);
  for (const tile of salon) {
    const {q,frames} = tile;
    assert(frames.length>0);
    const lit = wallLightPixels(tile);
    const bare = wallLightPixels({...tile,q:{...q,studies:[]},frames:[]});
    assert.equal(lit.length,q.w*q.h*4);
    assert(q.x>=0 && q.y>=0 && q.x+q.w<=model.width && q.y+q.h<=model.height);
    for (const f of frames) {
      const {x,y,w,h} = f;
      const print = prints.find(p=>p.c[0]===x && p.c[1]===y);
      assert(print && print.r[0]===w && -print.d[1]===h,'shadow matches its frame');
      assert(album[print.param-1],'foyer slot '+print.param);
      assert(!print.hanging,'study is separate from the numbered exhibits');
      assert(Math.abs(x-q.c[0])+w/2<=q.r[0]/2 && y>=h/2 && y+h/2<=foyer.height);
      assert(!frames.some(g=>g!==f && Math.abs(x-g.x)<(w+g.w)/2 &&
        Math.abs(y-g.y)<(h+g.h)/2),'overlap at preview '+print.param);

      const i = Math.round(((x-q.c[0])/q.r[0]+.5)*(q.w-1));
      const j = Math.round(((y-q.c[1])/q.d[1]+.5)*(q.h-1));
      const pixel = 4*(j*q.w+i);
      assert(bare[pixel]>bare[0],'lamp illuminates the wall behind the print');
      assert(lit[pixel]<bare[pixel],'contact shadow for preview '+print.param);
    }
  }
});

test('the bake follows physical positions, independent of traversal order or print identity',()=>{
  const {model,hallTour,changedWallLights} = gallery();
  // Last Light runs right to left. Recreate its original four footprints in
  // reverse tour order, independent of later catalogue moves.
  const wall = model.faces.find(q=>q.x===677 && q.y===1607);
  const prints = [[2099,542,375],[2922,503,388],[3744,542,375],[4452,273,388]];
  hallTour.length = 0;
  for (const [x,width,height] of prints) hallTour.push({id:hallTour.length,row:1,n:[0,0,-1],x,z:8440,width,height});
  const changed = ()=>changedWallLights([wall]);
  assert.equal(changed().length,0);
  hallTour.reverse();
  hallTour[0].id = 50;
  assert.equal(changed().length,0);
  for (const key of ['width','height','x']) {
    hallTour[0][key] += 30;
    const tiles = changed();
    assert.equal(tiles.length,1,key);
    assert.equal(tiles[0].frames.length,4);
    hallTour[0][key] -= 30;
  }
  [hallTour[0].x,hallTour[1].x] = [hallTour[1].x,hallTour[0].x];
  assert.deepEqual(Array.from(changed()[0].frames,f=>f.width),[542,273,503,542]);
});

test('moving the last print clears its old shadow and lights the formerly empty wall',()=>{
  const {model,hallTour,changedWallLights,wallLightPixels} = gallery();
  const from = model.faces.find(q=>q.x===1442 && q.y===1607);
  const to = model.faces.find(q=>q.x===1624 && q.y===1607);
  const print = {row:1,n:[0,0,1],x:332,z:4440,width:482,height:336};
  hallTour.splice(0,hallTour.length,print);
  assert.equal(changedWallLights([from,to]).length,0);
  Object.assign(print,{n:[0,0,-1],x:448,z:8440});
  const [empty,filled] = changedWallLights([from,to]);
  assert.equal(empty.frames.length,0);
  assert.equal(filled.frames[0].centre,332);
  const blank = wallLightPixels(empty), lit = wallLightPixels(filled);
  assert.equal(blank.length,from.w*from.h*4);
  // A bare wall has no residual beam or contact shadow at any height.
  const stride = from.w*4;
  for (let i=stride;i<blank.length;i+=stride) assert.deepEqual(blank.subarray(i,i+stride),blank.subarray(0,stride));
  const sample = (x,y)=>lit[4*(Math.round((1-y/795)*(to.h-1))*to.w+Math.round(x/780*(to.w-1)))];
  assert(sample(332,580)>sample(50,580),'spotlight over the new centre');
  assert(sample(574,330)<sample(606,330),'contact shadow at the right edge');
});

test('both faces of optional Human Geometry panels get separate tiles without displacing the bake',()=>{
  const {model,changedWallLights} = gallery(true);
  const tiles = model.faces.filter(q=>q.w);
  const original = scene=>Array.from(scene.faces.filter(q=>q.bake>0),q=>[q.x,q.y,q.w,q.h]);
  assert.deepEqual(original(model),original(gallery().model));
  const panels = changedWallLights(model.faces).filter(({q})=>q.newPanel);
  assert.equal(panels.length,4);
  for (const {q,frames} of panels) {
    assert(q.x>=0 && q.y>=0 && q.x+q.w<=model.width && q.y+q.h<=model.height);
    assert(!tiles.some(t=>t!==q && t.x<q.x+q.w && q.x<t.x+t.w && t.y<q.y+q.h && q.y<t.y+t.h));
    if (q.c[0]===6470) assert.equal(frames.length,0);
    else {
      assert.equal(frames.length,1);
      assert.equal(frames[0].centre,692);
      assert.equal(frames[0].width>frames[0].height,q.n[0]<0);
    }
  }
});

test('every gallery sign, including the entrance and four gear plaques, uses the shared sans serif small caps',()=>{
  const {model,document,uploadSigns,museumLettering} = gallery();
  const lines = [], positions = new Map();
  const gear = new Set(model.faces.filter(q=>q.text?.gear).map(q=>q.text.gear));
  const css = read('gallery/type.css');
  const family = css.match(/--museum-type:\s*([^;]+);/)[1];
  const caps = css.match(/--museum-caps:\s*([^;]+);/)[1];
  assert.equal(family.replace(/\s*,\s*/g,','), '-apple-system,BlinkMacSystemFont,system-ui,"Helvetica Neue",Arial,sans-serif');
  assert.equal(caps,'small-caps');
  assert.match(css,/font-family:\s*var\(--museum-type\)\s*!important/);
  assert.match(css,/font-variant-caps:\s*var\(--museum-caps\)\s*!important/);
  assert.match(css,/text-transform:\s*none\s*!important/);
  const properties = new Map([['--museum-type',family],['--museum-caps',caps]]);
  const requested = new Set();
  const brush = {
    roundRect(){},fill(){},createLinearGradient(){return {addColorStop(){}};},
    save(){},restore(){},translate(){},fillRect(){},beginPath(){},lineTo(){},stroke(){},
    measureText(){return {width:150};},
    fillText(text,x,y,maxWidth){
      lines.push(text);
      const size=parseFloat(this.font.match(/[\d.]+px/)[0]);
      const style=[this.fillStyle,this.font.split(' ')[1]];
      positions.set(text,{x,y,size,style,maxWidth,align:this.textAlign});
      assert.equal(this.font.match(/^small-caps \d+ [\d.]+px (.+)$/)?.[1],family,text);
    }
  };
  document.createElement = ()=>({getContext:()=>brush});
  document.getElementById = id=>({textContent:id});
  document.defaultView = {getComputedStyle:()=>({getPropertyValue:key=>{
    requested.add(key);
    return properties.get(key);
  }})};
  uploadSigns({pixelStorei(){}},()=>{},model);
  const wall = {}, doorwayStart = lines.length;
  runInNewContext(read('gallery/foyer-blueprint.js'),{window:wall,Path2D:class {}});
  wall.drawFoyerBlueprint(brush,museumLettering());
  assert.deepEqual(lines.slice(doorwayStart),[
    'Take a','closer look','Click or tap any lens','to rotate it in 3D.',
    'See every','angle','Click or tap the camera','to rotate it in 3D.',
    'Explore the gear','behind these photos',
    'Click or tap the gear.','Drag to rotate.','Scroll or pinch','to zoom.'
  ]);
  const heading=positions.get('Explore the gear'), subline=positions.get('behind these photos');
  assert.deepEqual(heading.style,positions.get('Take a').style);
  assert.deepEqual(subline.style,positions.get('Click or tap the camera').style);
  assert.ok(heading.size>subline.size && heading.y<subline.y);
  for(const line of [heading,subline]){
    assert.equal(line.align,'center');
    assert.equal(line.x,1552);
    assert.equal(line.maxWidth,undefined,'keep natural letter proportions');
    assert.ok(Math.abs(line.y-1544)+line.size*.42<78,'keep type inside the doorway stencil');
  }
  assert.deepEqual(requested,new Set(properties.keys()));
  assert.equal(gear.size,4);
  for (const name of gear) {
    assert.equal(lines.filter(text=>text===name).length,1);
    assert.equal(positions.get(name).size,32);
    assert.equal(positions.get(name).maxWidth,435);
  }
  assert.equal(lines.filter(text=>text==='A 3D experience with the Canon R5').length,1);
  assert.equal(lines.filter(text=>text==='Step inside the photos').length,1);
  const title = positions.get('A 3D experience with the Canon R5');
  const caption = positions.get('Step inside the photos');
  assert.equal(title.x,caption.x);
  assert.ok(caption.y>title.y && caption.size<title.size);
  assert.ok(!lines.includes('Main galleries'));
  assert.ok(model.faces.filter(q=>q.text).every(q=>q.letter));
});

test('Through the Frame raises all seven prints and spaces their facing edges evenly',()=>{
  // Keep the original formats in slot order even after Studio swaps photographs.
  const catalog = JSON.parse(read(catalogPath));
  const sizes = [[4300,2868],[4300,2867],[3200,2134],[4000,2667],[2048,1366],[4300,2867]];
  for (const {print,slot} of roomWalks(catalog)) catalog.prints[print-1].size = sizes[slot-1];
  const centre = catalog.walls.find(w=>w.row===1 && w.x>6300);
  Object.assign(centre,{w:962,h:640,scale:1});
  catalog.prints[centre.ids[0]-1].size = [4300,2847];

  const {model,interactive} = gallery(false,catalog);
  const faces = model.faces.filter(q=>q.hanging);
  const prints = interactive.tour.map(p=>faces.find(q=>q.hanging===p));
  assert.equal(prints.length,7);
  assert.equal(faces.filter(q=>q.roomId===4).length,7);
  for (const q of prints) {
    assert.equal(q.hanging.y,426,q.hanging.title);
    assert.equal(q.c[1],426,q.hanging.title);
  }
  for (const q of faces) if (q.roomId!==4) assert.equal(q.c[1],330,q.hanging.title);

  // Measure between the rendered corners in plan, including the frame depth.
  const edge = ({c,r},side)=>[c[0]+side*r[0]/2,c[2]+side*r[2]/2];
  const gaps = prints.slice(1).map((q,i)=>{
    const [x,z] = edge(prints[i],1), [X,Z] = edge(q,-1);
    return Math.hypot(X-x,Z-z);
  });
  assert.ok(Math.max(...gaps)-Math.min(...gaps)<1,'edge gaps: '+gaps.join(', '));
});

test('Through the Frame shrinks fitted side titles by 25% and keeps the centre and location lines',()=>{
  const {model,document,uploadSigns} = gallery();
  const faces = model.faces.filter(q=>q.text?.feature);
  assert.equal(faces.length,7);
  const keyhole = faces.find(q=>q.text.feature.title==='The Keyhole');
  assert(keyhole);
  const longTitle = faces.find(q=>q!==keyhole).text.feature.title;
  const lines = [];
  const brush = {
    roundRect(){},fill(){},createLinearGradient(){return {addColorStop(){}};},
    save(){},restore(){},translate(){},fillRect(){},
    measureText(text){return {width:text===longTitle ? 776*.94*2 : 300};},
    fillText(text,x,y){lines.push([text,x,y,parseFloat(this.font.match(/[\d.]+px/)[0]),this.letterSpacing]);}
  };
  document.createElement = ()=>({getContext:()=>brush});
  uploadSigns({pixelStorei(){}},()=>{},{faces});
  for (const {text:{feature,location}} of faces) {
    const centre = feature===keyhole.text.feature;
    const scale = centre ? 1 : feature.title===longTitle ? .375 : .75;
    assert.deepEqual(lines.shift(),[feature.title,388,70,68*scale,2*scale+'px']);
    assert.deepEqual(lines.shift(),[centre?'Big Sur':location,388,139,23,'9px']);
  }
  assert.equal(lines.length,0);
});

test('a cached wall sheet yields before upload and respects disposal and context loss', () => {
  const loader = section('function loadMaterials(', 'const atlasWidth =');
  for (const end of ['complete','dispose','lost']) {
    let draws = 0, uploads = 0, lost = false;
    const sheet = {complete:true, naturalWidth:3528, width:3528, height:3984};
    const jobs = [];
    const gl = {
      getExtension(){}, createTexture(){return {};}, activeTexture(){}, bindTexture(){},
      texParameteri(){}, generateMipmap(){}, pixelStorei(){}, getParameter(){return 4096;},
      texImage2D(...args){if (args.at(-1)===sheet) uploads++;},
      isContextLost(){return lost;}
    };
    const loaded = runInNewContext(loader+'\nloadMaterials(gl, [])',{
      gl, sheet, asset:id=>id, museumLettering(){}, window:{drawCameraStencils:()=>({sheet:{}})},
      Image:class {
        addEventListener(event,fn){if (event==='load') this.upload=fn;}
        set src(value){this.upload();}
      },
      schedule(){draws++;}, setTimeout(fn){jobs.push(fn);}
    });
    assert.equal(uploads,0);
    assert.equal(loaded.ready(),false);
    assert.equal(jobs.length,1);
    if (end==='dispose') loaded.dispose();
    if (end==='lost') lost=true;
    jobs[0]();
    assert.equal(uploads,end==='complete'?1:0);
    assert.equal(draws,uploads);
    assert.equal(loaded.ready(),end==='complete');
  }
});
