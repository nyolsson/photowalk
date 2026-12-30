import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { catalogPath, collectionFor, renderWalls } from '../scripts/catalog-core.mjs';
import { read } from '../scripts/catalog.mjs';
import { releaseDirectory } from '../.github/cloudflare/directory.mjs';
import { exhibition } from './exhibition.mjs';
import galleryFrames from '../gallery/frames.js';

const museum = read('gallery/museum.js');
const footprints = read('gallery/light-afterlight.js');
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
    ...['3d/registry.js','portals/walls.js','gallery/frames.js','gallery/lighting.js','gallery/editorial.js','gallery/interactive.js','gallery/afterlight.js'].map(read),
    footprints,
    renderWalls(section('const { photoTitles,','const keys ='),catalog.walls),
    'window.createExhibitWalls({photos});',
    section('const primaryTouch =', '\n'),
    section('function clearSegment(', '// Most clicks'),
    section('function normalLens()', 'function rayAt('),
    section('function mapRoom(', 'function roomStart('),
    'let selectedPhoto; function stopInput(){} function schedule(){}',
    'let innerWidth,innerHeight;',
    'function landing(room,w=1280,h=720){innerWidth=w;innerHeight=h;mapRoom(room,false);return {x,z,yaw,pitch,f:focalLength()};}',
    'function muralView(w,h){innerWidth=w;innerHeight=h;return {eye,z:foyer.front+radius,f:normalLens()};}',
    section('function architecture()', 'function createProgram('),
    section('const atlasWidth = 2048, atlasHeight','function sculptureGeometry('),
    section('function uploadGeometry(', 'function camera('),
    '({model:architecture(),hallTour,interactive,city,hangings,roomName,changedWallLights,wallLightPixels,uploadSigns,uploadGeometry,document,printCaption,',
    '  foyer,previews,landing,muralView,clear,clearSegment,depth,left,right,radius,door,run,thick,partitionHeight,museumLettering})'
  ].join('\n'),{window:{museumCollection:collection},document,atob,matchMedia:()=>({matches:false})});
}

test('ceiling contact follows the full-height walls, returns and jambs, clear of dividers and skylights',()=>{
  const {model:{faces},interactive,foyer}=gallery(true);
  for(const [id,count] of [3,6,9].entries()){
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

test('both openings on each side of a divider give directions on a clear stretch of wall',()=>{
  const {model:{faces},left,right,door,run,thick,partitionHeight}=gallery();
  const signs=faces.filter(q=>q.text?.destination);
  const rooms=['Land and Tide','In Passing','Human Geometry'];
  for(const row of [0,1]) for(const normal of [-1,1]){
    const from=normal===1 ? row+1 : row;
    const z=from*(run+thick)+(normal===1 ? 0 : run);
    const pair=signs.filter(q=>q.roomId===from && q.r[0]*normal>0);
    assert.equal(pair.length,2);
    for(const [i,q] of pair.sort((a,b)=>a.c[0]-b.c[0]).entries()){
      const [x,y,Z]=q.c;
      assert.equal(q.text.destination,rooms[from-normal]);
      assert((Z-z)*normal>0 && Math.abs(Z-z)<5,'on the approach face');
      const offset=[left,right][i]-x;
      assert(Math.abs(offset)-Math.abs(q.r[0])/2>door,'outside the passage');
      assert(q.text.arrow*q.r[0]*offset>0,'arrow points at the opening');
      assert(y-q.d[1]/2<partitionHeight,'below the stone cap');
      for(const {hanging:p} of faces.filter(f=>f.hanging?.z===z)){
        const edge=p.width/2, caption=p.labelBox.x+p.labelBox.w/2;
        const available=normal*(x-p.x);
        assert(available<-edge-Math.abs(q.r[0])/2 || available>caption+Math.abs(q.r[0])/2,
          'no sign over the frame or caption of '+p.title);
      }
    }
  }
  assert(!signs.some(q=>q.roomId===3 && q.text.destination==='Human Geometry'),
    'keep the Study exit clear of the Human Geometry label');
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

test('the engraved R5 sensor keeps its angle shift under Reduce Motion while the Bixby glint stays still',()=>{
  const update=section('const motion=motionEnabled();','if (lifted?.darkInk');
  for (const enabled of [true,false]) for (const reduced of [true,false]) {
    const values={};
    runInNewContext(update,{
      motionEnabled:()=>enabled,reducedMotion:{matches:reduced},x:0,z:0,
      u:{lightPhase:'lightPhase',glassMotion:'glassMotion',sensorMotion:'sensorMotion'},
      gl:{uniform1f(name,value){values[name]=value;}}
    });
    assert.equal(values.sensorMotion,Number(enabled));
    assert.equal(values.glassMotion,Number(enabled && !reduced));
  }
  const engraving=section('vec3 engraving(', 'vec3 sunsetGlass(');
  assert.match(engraving,/sensorCoating\(p,sensorMotion\*\(1\.-theta\)\)/);
  assert.doesNotMatch(engraving,/\bglassMotion\b/);
});

test('The Keyhole has open approaches on both sides and no path behind the centre wall',()=>{
  const {interactive,clear,clearSegment}=gallery();
  const {x0,z0,start,far,halfSpan,wall}=interactive;
  const front={x:(start+wall.x-wall.rx)/2,z:z0};
  const rear={x:far,z:z0};
  assert.equal(wall.x+wall.rx,far);
  const aisle=(wall.rz+halfSpan)/2;
  assert(clearSegment({x:x0+80,z:z0},front),'walk in from Through the Frame');
  assert(!clear(wall.x,wall.z),'the wall is solid');
  assert(!clearSegment(front,rear),'no straight route through the photograph');
  assert(!clearSegment({x:wall.x,z:z0-aisle},{x:wall.x,z:z0+aisle}),'no shortcut between aisles');
  for(const side of [-1,1]){
    assert(!clear(wall.x+side*wall.rx,z0),'both faces stop the visitor');
    assert(!clear(wall.x,z0+side*wall.rz),'both ends stop the visitor');
    const z=z0+side*aisle;
    const path=[front,{x:front.x,z},{x:wall.x,z},{x:far-120,z}];
    assert(!clear(far,z) && !clear(far+200,z),'light well stops at the back wall');
    for(const p of path)assert(clear(p.x,p.z),'clear walking space at '+p.x+','+p.z);
    for(let i=1;i<path.length;i++)assert(clearSegment(path[i-1],path[i]),'open side aisle '+side);
    assert(!clear(wall.x,z0+side*halfSpan),'the perimeter stops the visitor');
  }
});

test('the Study stops at its own back wall while The Moving City remains full depth',()=>{
  const {foyer,city,radius,left,right,clear,clearSegment}=gallery();
  assert.equal(foyer.back-foyer.front,1680);
  assert.equal(city.back-city.front,2400);
  const rear=foyer.back-radius;
  assert(clear(left,rear));
  assert(!clear(left,rear+1));
  assert(!clearSegment({x:left,z:rear},{x:left,z:foyer.back+100}));
  assert(clear(right,city.back-radius));
  assert(clearSegment({x:right,z:rear},{x:right,z:city.back-radius}));
  assert(!clear(right,city.back-radius+1));
});

test('the Study tables are centred around a straight aisle with walking space on all sides',()=>{
  const {model,foyer,landing,muralView,clear,clearSegment,left,depth} = gallery();
  const galleryLabels = model.faces.filter(q=>q.text?.gear);
  const start = landing(3), hall = landing(2);
  assert.equal(start.x,left);
  const doorway={x:left,z:depth};
  assert(clearSegment(doorway,{x:left,z:hall.z}),'west aisle stays open');
  assert(clearSegment(doorway,hall),'unobstructed turn toward Split Decision');
  assert(start.z>foyer.front && hall.z<foyer.front);
  assert(clearSegment(start,doorway),'no furniture between the landing and doorway');
  for(const offset of [-200,0,200]){
    const x=left+offset;
    assert(clearSegment({x,z:start.z},{x,z:depth-200}),'walk directly into Human Geometry');
  }
  const [camera,lenses]=foyer.tables;
  for(const key of ['z','rx','rz','leg','top'])assert.equal(camera[key],lenses[key]);
  assert.equal(camera.x+lenses.x,2*left);
  assert.equal(camera.z-foyer.front,foyer.back-camera.z);
  const front=foyer.front+200, back=foyer.back-200;
  for (const x of [left-900,left+900]) {
    assert(clearSegment({x,z:front},{x,z:back}),'walk between a table and its side wall');
    for(const z of [front,back])assert(clearSegment({x,z},{x:left,z}),'walk around either end');
  }
  const [r5]=foyer.displays;
  assert.equal(r5.x,camera.x);
  assert.equal(r5.z,camera.z);
  assert.deepEqual(Array.from(foyer.displays,d=>d.table===camera),[true,false,false,false]);
  // Facing straight down the aisle, a wide view still fits both tables.
  for (const [width,height] of [[1280,720],[1024,768],[390,844]]) {
    const eye = landing(3,width,height);
    assert.equal(eye.f,muralView(width,height).f,'Study uses the normal walking lens');
    assert(clear(eye.x,eye.z));
    for (const d of foyer.displays) {
      const plaque = galleryLabels.find(q=>q.text.gear===d.name);
      assert(plaque);
      const edge = Math.abs(plaque.c[0]-eye.x)+Math.abs(plaque.d[0])/2;
      if(width>=height)assert(edge*eye.f/(eye.z-plaque.c[2]-Math.abs(plaque.r[2])/2)<width/2,d.name+' at '+width);
    }
  }
  assert.equal(foyer.displays.length,4);
  assert.equal(new Set(foyer.displays.map(d=>d.name)).size,4);
  const tops=model.faces.filter(q=>q.roomId===3 && q.type===9);
  assert.equal(tops.length,2);
  for(const table of foyer.tables){
    const top=tops.find(q=>q.c[0]===table.x);
    assert.deepEqual([...top.c],[table.x,table.top,table.z]);
    assert.equal(Math.abs(top.r[0]),2*table.rx);
    assert.equal(Math.abs(top.d[2]),2*table.rz);
  }
  for(const d of foyer.displays) {
    const {table}=d;
    assert(Math.abs(d.x-table.x)+d.rx<=table.rx);
    assert(Math.abs(d.z-table.z)+d.rz<=table.rz);
    assert.equal(d.top,table.top);
    assert(clearSegment({x:left,z:d.z},{x:table.x+table.side*(table.rx+110),z:d.z}));
  }
  for (const base of foyer.displays) {
    const {x,z,rx,rz,name} = base;
    assert(!clearSegment({x:start.x,z},base),'automatic route into '+name);
    for (const dx of [-rx,0,rx]) for (const dz of [-rz,0,rz]) {
      assert(!clear(x+dx,z+dz),'walking onto '+name);
    }
  }
});

test('each object has a flat glass placard parallel to the oak, with a fine metal bevel',()=>{
  const {model,foyer,document,uploadSigns} = gallery();
  const brush = {
    scale(){},roundRect(){},fill(){},createLinearGradient(){return {addColorStop(){}};},
    save(){},restore(){},translate(){},fillRect(){},fillText(){},
    beginPath(){},moveTo(){},lineTo(){},stroke(){},measureText(){return {width:300};}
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
    const {width,base,bevel}=foyer.placard, {sign}=d;
    assert.equal(glass.c[0],sign.x);
    assert.equal(glass.c[2],sign.z);
    const {table}=d;
    assert.deepEqual([...glass.r],[0,0,-table.side*(width-2*bevel)]);
    assert.deepEqual([...glass.d],[table.side*(sign.run-2*bevel),0,0]);
    assert.equal(glass.c[1],table.top+base);
    assert(bevel>0 && bevel<base && base<=3);
    assert(Math.abs(sign.z-table.z)+width/2<=table.rz-20,'leave oak at both ends');
    assert(Math.abs((sign.x-table.x)*table.side+sign.run/2-(table.rx-18))<.001);
    assert.equal(glass.letter[2],990,'retain sharp lettering up close');
    for (const gear of foyer.displays) assert(Math.abs(sign.x-gear.x)>gear.rx+sign.run/2,'separate glass and gear');
    assert.deepEqual([glass.text.kind,glass.text.year,...glass.text.fact],[d.kind,d.year,...d.fact]);
    const [, ,w,h] = glass.letter;
    const sightline=Math.atan2(330-glass.c[1],table.rx+100-Math.abs(sign.x-table.x));
    const projected=Math.abs(glass.d[0]*Math.sin(sightline)/glass.r[2]);
    assert(Math.abs(projected/(h/w)-1)<.1,'preserve type proportions from the table edge');
  }
});

test('photo titles and 3D prompts get extra detail on 4K sheets and fit the 2048-pixel fallback',()=>{
  const {model,document,uploadSigns}=gallery(true);
  const brush = {
    scale(){},roundRect(){},fill(){},createLinearGradient(){return {addColorStop(){}};},
    save(){},restore(){},translate(){},fillRect(){},fillText(){},
    beginPath(){},moveTo(){},lineTo(){},stroke(){},measureText(){return {width:300};}
  };
  document.createElement=()=>({getContext:()=>brush});
  const sizes=[];
  for (const limit of [4096,2048]) {
    uploadSigns({pixelStorei(){},getParameter:()=>limit},(unit,{width,height})=>{
      assert.equal(unit,5);
      assert(width<=limit && height<=limit);
      assert.equal(model.letterWidth,limit);
      assert(Math.abs(width/height - model.letterWidth/model.letterHeight)<.001);
      if (limit===4096) assert.equal(height,model.letterHeight);
      sizes.push({width,height});
    },model);
    const labels=model.faces.filter(q=>q.text?.label!=null);
    assert.equal(new Set(labels.map(q=>q.letter)).size,labels.length);
    const lines=new Map(model.faces.filter(q=>q.hanging).map(q=>[q.hanging.id,q.hanging.captionLines.length]));
    for(const {text,letter:[x,y,w,h],r,d} of model.faces.filter(q=>q.text)) {
      assert(x>=4 && y>=4 && x+w+4<=model.letterWidth && y+h+4<=model.letterHeight);
      if (text.feature) assert.equal(w,limit===4096 ? 1940 : 776);
      if (text.label!=null) {
        const density=limit===4096?1.5:1;
        assert.equal(h,(lines.get(text.label)===2?176:142)*density);
        assert(Math.abs(w-h*Math.hypot(...r)/Math.hypot(...d))<=2*density,
          'match the physical dimensions of caption '+(text.label+1));
      }
      if (text.walkPrompt!=null) assert(Math.abs(w/Math.hypot(...r)-(limit===4096 ? 3 : 2))<.001);
    }
  }
  assert.equal(sizes[1].height,2048);
});

test('each wall title and its walk prompt occupy one uninterrupted lettering range',()=>{
  const {model,uploadGeometry}=gallery();
  const gl=new Proxy({}, {get:()=>()=>{}});
  const {halls,captions}=uploadGeometry(gl,model);
  for (const hall of halls) {
    const signs=model.faces.filter(q=>q.roomId===hall.id && q.type===11);
    assert.equal(hall.text.count,6*signs.length);
    for(const {p} of hall.prints) {
      const {first,end,prompt}=captions.get(p.id);
      const labels=signs.slice((first-hall.text.first)/6,(end-hall.text.first)/6);
      assert.equal(labels.length,1+Number(!!p.walk),p.title);
      const {label,feature,inscription}=labels[0].text;
      assert.equal(label ?? feature?.id ?? inscription?.id,p.id,p.title);
      if (p.walk) {
        assert.equal(prompt,end-6);
        assert.equal(labels.at(-1).text.walkPrompt,p.id,p.title);
      }
    }
  }
});

test('the R5 darkroom mural hangs alone on the rear plaster and the Study sides stay clear',()=>{
  const {model,foyer,left}=gallery();
  const walls=model.faces.filter(q=>q.roomId===3);
  assert(!walls.some(q=>[10,16,70,71,72].includes(q.type) || q.hanging || q.index!=null),
    'no numbered prints, side diptychs or solar reliefs');
  const rear=walls.find(q=>q.type===3 && q.c[2]===foyer.back);
  const prints=walls.filter(q=>q.type===14);
  assert.equal(prints.length,1);
  const [print]=prints;
  assert(rear.occludes && print.c[2]<foyer.back);
  assert.equal(print.c[0],left);
  assert(print.r[0]<0 && Math.abs(print.r[0])<left*1.25);
  assert(print.c[1]+print.d[1]/2>100);
  assert(print.c[1]-print.d[1]/2<foyer.height-100);
});

test('the darkroom view keeps the mounted print below the controls and clears the table',()=>{
  const {model,muralView,landing,foyer,clear,left} = gallery();
  const wall = model.faces.find(q=>q.type===14 && q.roomId===3);
  assert(wall,'the Study has a darkroom mural');
  assert(!model.faces.some(q=>q.roomId===3 && q.text?.sign),'no separate title over the photographic mural');
  for(const [w,h] of [[1440,900],[390,844],[844,390],[667,320]]){
    const {eye,z,f}=muralView(w,h), arrival=landing(3,w,h);
    assert(clear(left,z) && clear(arrival.x,arrival.z));
    assert(z>foyer.front);
    const distance=wall.c[2]-z;
    assert(Math.abs(wall.r[0])*f/distance<=w+.01);
    const top = wall.c[1]-wall.d[1]/2;
    assert(h/2-(top-eye)*f/distance>68);
  }
});

test('foyer studies use their own album, fit their walls and cast separate shadows',()=>{
  const {model,foyer,left,changedWallLights,wallLightPixels,landing,muralView} = gallery();
  const album = JSON.parse(read('gallery/foyer-photos.js').trim().slice('window.foyerPhotos = '.length,-1));
  assert.equal(album.length,15);
  assert.ok(album.every(url=>/^data:image\/avif;base64,[A-Za-z0-9+/]+=*$/.test(url)));
  assert.match(read('index.html'),/<template id="foyerAlbum"><script src="gallery\/foyer-photos\.js\?v=[\w-]+"><\/script><\/template>/);
  const prints = model.faces.filter(f=>f.roomId===3 && f.type===8);
  assert.deepEqual(Array.from(prints,p=>p.param),album.map((_,i)=>i+1));
  for (const p of prints) {
    const side=p.param<=8?-1:1;
    assert((p.c[0]-left)*side-p.r[0]/2>foyer.fold.outer,'frame '+p.param+' clears the folded doorway');
    assert(p.c[2]>foyer.front && p.c[2]<foyer.fold.lip,'frame '+p.param+' is on the entrance wall');
  }
  // The eight prints above the R5 fit at arrival. Turn to see the opposite group.
  for (const [width,height] of [[1280,720],[1024,768],[390,844]]) {
    const camera=landing(3,width,height), {eye}=muralView(width,height);
    for (const p of prints) {
      const distance=camera.z-p.c[2], centre=(p.c[0]-camera.x)/distance;
      const half=p.r[0]/(2*distance), bottom=(p.c[1]+p.d[1]/2-eye)/distance;
      const turn=p.param<=8 ? camera.yaw : Math.atan2((left+foyer.fold.outer)/2,distance);
      for(const edge of [centre-half,centre+half]) {
        const forward=Math.cos(turn)+edge*Math.sin(turn), side=edge*Math.cos(turn)-Math.sin(turn);
        for(const y of [bottom,bottom-p.d[1]/distance]) {
          const depth=forward*Math.cos(camera.pitch)+y*Math.sin(camera.pitch);
          const up=y*Math.cos(camera.pitch)-forward*Math.sin(camera.pitch);
          assert(Math.abs(side)*camera.f<width/2*depth && Math.abs(up)*camera.f<height/2*depth,
            'frame '+p.param+' fits at '+width);
        }
      }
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

test('the camera and lens occupy the full backs of two free islands in Human Geometry',()=>{
  const {model,clear,clearSegment}=gallery(false,exhibition());
  for(const [type,number] of [[57,23],[54,42]]){
    const plates=model.faces.filter(q=>q.type===type);
    assert.equal(plates.length,1);
    const [q]=plates, print=model.faces.find(f=>f.hanging?.id===number-1).hanging;
    assert.equal(q.roomId,2);
    assert(Math.hypot(...q.r)>1000 && -q.d[1]>720);
    const [x,,z]=q.c, [nx,,nz]=print.n;
    assert(Math.abs((x-print.x)*nx+(z-print.z)*nz+120)<.01);
    assert(Math.abs(q.r[2]*nx-q.r[0]*nz-Math.hypot(...q.r))<.01);
    const eye={x:x-1100*nx,z:z-1100*nz};
    assert(clear(eye.x,eye.z) && clearSegment(eye,{x:x-120*nx,z:z-120*nz}));
  }
});

test('the bake follows physical positions, independent of traversal order or print identity',()=>{
  const {model,hallTour,changedWallLights,wallLightPixels} = gallery();
  // Last Light runs right to left. Recreate its original four footprints in
  // reverse tour order, independent of later catalogue moves.
  const wall = model.faces.find(q=>q.x===677 && q.y===1607);
  const prints = [[2099,542,375],[2922,503,388],[3744,542,375],[4452,273,388]];
  hallTour.length = 0;
  for (const [x,width,height] of prints) hallTour.push({id:hallTour.length,row:1,n:[0,0,-1],x,y:330,z:8440,width,height});
  const changed = ()=>changedWallLights([wall]);
  assert.equal(changed().length,1,'replace the old cones even when the hanging still matches');
  const original=wallLightPixels(changed()[0]);
  hallTour.reverse();
  hallTour[0].id = 50;
  assert.deepEqual(wallLightPixels(changed()[0]),original);
  for (const key of ['width','height','x','y']) {
    hallTour[0][key] += 30;
    const tiles = changed();
    assert.equal(tiles.length,1,key);
    assert.equal(tiles[0].frames.length,4);
    assert.notDeepEqual(wallLightPixels(tiles[0]),original,key);
    hallTour[0][key] -= 30;
  }
  [hallTour[0].x,hallTour[1].x] = [hallTour[1].x,hallTour[0].x];
  assert.deepEqual(Array.from(changed()[0].frames,f=>f.width),[542,273,503,542]);
});

test('moving the last print clears its old shadow and lights the formerly empty wall',()=>{
  const {model,hallTour,changedWallLights,wallLightPixels} = gallery();
  const from = model.faces.find(q=>q.x===1442 && q.y===1607);
  const to = model.faces.find(q=>q.x===1624 && q.y===1607);
  const print = {row:1,n:[0,0,1],x:332,y:330,z:4440,width:482,height:336};
  hallTour.splice(0,hallTour.length,print);
  assert.deepEqual(Array.from(changedWallLights([from,to]),tile=>tile.q),[from]);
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
  assert(sample(332,580)>sample(50,580),'wash over the new centre');
  assert(sample(574,330)<sample(606,330),'contact shadow at the right edge');
});

test('the Study title and all three other lintels carry continuous light across the plaster joints',()=>{
  const {model,changedWallLights,wallLightPixels,foyer,left} = gallery();
  const panels = changedWallLights(model.faces).filter(({q})=>q.reveal);
  const heads = panels.filter(({q})=>q.c[1]+q.d[1]/2 > 0);
  assert.equal(heads.length,4);
  const wash = new Map(panels.map(tile=>[tile.q,wallLightPixels(tile)]));
  const sample = (q,u,y)=>{
    const axis = q.reveal.axis;
    const i = Math.round(((u-q.c[axis])/q.r[axis]+.5)*(q.w-1));
    const j = Math.round(((y-q.c[1])/q.d[1]+.5)*(q.h-1));
    const at = 4*(j*q.w+i);
    return wash.get(q).slice(at,at+3);
  };
  for (const {q} of heads) {
    const {axis,half} = q.reveal;
    const centre = q.c[axis];
    const study = q.roomId===2 && centre===left;
    const top = study ? foyer.jambTop : q.reveal.top;
    if (!study) {
      const [r,g,b] = sample(q,centre,top+150);
      assert(r>g && g>b && r>65,'soft amber light above the opening');
    }
    for (const u of [centre-half,centre+half]) {
      const side = panels.find(({q:p})=>p!==q && p.reveal===q.reveal &&
        Math.abs(u-p.c[axis])===Math.abs(p.r[axis])/2);
      assert(side,'a wall abuts each end of the lintel');
      for (const y of [top+10,study ? 877 : top+150,top+300]) {
        const head = sample(q,u,y), wall = sample(side.q,u,y);
        assert(head.every((v,i)=>Math.abs(v-wall[i])<=2),'continuous light across the plaster seam at '+u+', '+y);
      }
    }
  }
});

test('adjacent washers overlap below a quiet upper wall with contact shadows in both light channels',()=>{
  const {wallLightPixels} = gallery();
  // A pair of vertical prints centred on the 330-unit sightline.
  const q={w:241,h:141,c:[0,700,0],d:[0,-1400,0],roomId:2};
  const frames=[600,1800].map(centre=>({centre,y:330,width:320,height:440}));
  const pixels=wallLightPixels({q,length:2400,frames});
  const sample=(x,y,channel=0)=>pixels[4*((140-y/10)*q.w+x/10)+channel];
  assert(sample(1200,630)>.7*sample(600,630),'no dark valley in the wash between prints');
  assert(sample(600,1100)<.6*sample(600,630),'high plaster is secondary');
  assert(Math.abs(sample(1200,1100)-sample(600,1100))<5,'no bright individual scallops overhead');
  assert(sample(600,630)>sample(600,630,1) && sample(600,630,1)>sample(600,630,2),'warm white spill');
  assert(sample(770,330)<sample(840,330),'frame edge blocks the track light');
  assert(sample(770,330,3)<sample(840,330,3),'the same edge occludes daylight');
  assert(sample(600,100,3)<sample(600,560,3),'the shadow falls below the frame');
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

test('walks retain their full Studio slots while stills keep the whole photograph and mat',()=>{
  const catalog=exhibition();
  const {model:{faces}}=gallery(false,catalog);
  const prints=new Map(faces.filter(q=>q.hanging).map(q=>[q.hanging.id+1,q.hanging]));
  const sizes=catalog.prints.map(p=>p.size);
  const walks=new Set(catalog.walks.map(w=>w.print));
  for(const {ids,w,h,scale,x,z,X,Z} of catalog.walls) {
    const length=Math.hypot(X-x,Z-z);
    let edge=0;
    for(const slot of galleryFrames.arrange(ids,sizes,length,w*scale,h*scale)) {
      const p=prints.get(slot.number), [sw,sh]=sizes[slot.number-1];
      const centre=Math.hypot(p.x-x,p.z-z);
      assert(Math.abs((p.width-42)/(p.height-42)-sw/sh)<1e-6,p.title);
      assert(centre-p.width/2>=edge,p.title+' has clear wall before the frame');
      edge=centre+(p.overhead?p.width/2:p.labelBox.x+p.labelBox.w/2);
      assert(edge<=length,p.title+' fits the wall');
      // The reference hang includes the retired print 57, which has no custom size.
      if(walks.has(slot.number) || slot.number===57){
        assert.equal(p.width,slot.width,p.title);
        assert.equal(p.height,slot.height,p.title);
        assert(Math.abs(centre-slot.centre)<.001,p.title);
        assert.equal(p.y,111+p.height/2,p.title);
      }else{
        assert(p.width<slot.width && p.height<slot.height,p.title+' is smaller than its slot');
        assert(p.y>=290 && p.y<=365,p.title+' centre height');
      }
    }
  }
  const edge=n=>Math.max(prints.get(n).width,prints.get(n).height)-42;
  assert(edge(33)<edge(38),'resting cat and running dogs');
  assert(edge(8)<edge(9),'switch and garage');
  assert(edge(59)<edge(58) && edge(59)<edge(60),'bucket between larger coastal views');
  assert(edge(51)<edge(48),'a glimpse of light and the wide valley');
});

test('each place and year baseline follows the lower edge of its own frame',()=>{
  const {model:{faces},document,uploadSigns,printCaption}=gallery();
  const frames=faces.filter(q=>q.hanging);
  const labels=faces.filter(q=>q.text?.label!=null);
  const catalog=JSON.parse(read(catalogPath));
  assert.equal(frames.length,catalog.prints.length-(catalog.offDisplay?.length??0));
  assert.equal(labels.length,frames.length-4);
  const baselines=new Map();
  const brush={
    save(){},restore(){},scale(s){this.density=s;},
    translate(x,y){this.tile=x+','+y;this.density=1;},
    measureText(){return {width:300};},
    fillText(text,x,y){
      if(this.textBaseline==='alphabetic') baselines.set(this.tile,y*this.density);
    }
  };
  document.createElement=()=>({getContext:()=>brush});
  uploadSigns({pixelStorei(){}},()=>{},{faces:labels});
  for (const frame of frames) {
    const p=frame.hanging;
    const bottom=frame.c[1]+frame.d[1]/2;
    assert(bottom>=111-.001,p.title);
    const caption=catalog.prints[p.id].caption;
    if(caption || p.id>=71) assert.equal(printCaption(p),caption??'',p.title);
    else assert.match(printCaption(p),/^.+ (?:19|20)\d{2}$/,p.title);
    if(p.overhead) continue;
    assert.equal(p.captionLines.join(' '),printCaption(p));
    const label=labels.find(q=>q.text.label===p.id);
    const [x,y,,height]=label.letter;
    const baseline=baselines.get(x+','+y);
    assert(Math.abs(label.c[1]+(baseline/height-.5)*label.d[1]-bottom)<.001,p.title);
  }
});

test('all wall lettering, guided captions and gear labels use the global sans-serif small caps',()=>{
  const {model,document,uploadSigns,museumLettering} = gallery();
  const lines = [], positions = new Map(), arrows = [];
  const gear = new Set(model.faces.filter(q=>q.text?.gear).map(q=>q.text.gear));
  const css = read('gallery/type.css');
  const family = css.match(/--museum-type:\s*([^;]+);/)[1];
  assert.doesNotMatch(read('gallery/museum.css'),/--(?:museum-type|museum-caps|wall-type)\s*:/);
  const caps = css.match(/--museum-caps:\s*([^;]+);/)[1];
  assert.equal(family.replace(/\s*,\s*/g,','), '-apple-system,BlinkMacSystemFont,system-ui,"Helvetica Neue",Arial,sans-serif');
  assert.equal(caps,'small-caps');
  assert.match(css,/font-family:\s*var\(--museum-type\)\s*!important/);
  assert.match(css,/font-variant-caps:\s*var\(--museum-caps\)\s*!important/);
  assert.match(css,/text-transform:\s*none\s*!important/);
  const properties = new Map([['--museum-type',family],['--museum-caps',caps]]);
  const requested = new Set();
  const brush = {
    scale(){},roundRect(){},fill(){},createLinearGradient(){return {addColorStop(){}};},
    save(){},restore(){},translate(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},
    stroke(){if(lines.at(-1)==='In Passing') arrows.push(this.strokeStyle);},
    measureText(){return {width:150};},
    fillText(text,x,y,maxWidth){
      lines.push(text);
      assert(!this.shadowBlur,'no halo around '+text);
      if(text==='In Passing') assert.equal(this.fillStyle,'#fffdf7','light lettering on unlit plaster');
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
  const approaches=model.faces.filter(q=>q.text?.destination==='In Passing' && q.text.arrow);
  assert.equal(approaches.length,4);
  assert.deepEqual(arrows,Array(2).fill('#edc889'),'one gold arrow for each direction');
  for (const sign of approaches) for (const other of approaches)
    assert.equal(sign.letter===other.letter,sign.text.arrow===other.text.arrow);
  const wall = {}, doorwayStart = lines.length;
  runInNewContext(read('gallery/foyer-blueprint.js'),{window:wall,Path2D:class {}});
  wall.drawFoyerBlueprint(brush,museumLettering());
  assert.deepEqual(lines.slice(doorwayStart),[
    'The Photographer’s Study',
    'Camera and lenses','Select the camera or a lens','to see it up close.'
  ]);
  const heading=positions.get('The Photographer’s Study');
  assert.equal(heading.align,'center');
  assert.equal(heading.x,1552);
  assert.equal(heading.maxWidth,undefined,'keep natural letter proportions');
  assert.ok(Math.abs(heading.y-1544)+heading.size*.42<78,'keep type inside the doorway stencil');
  assert.deepEqual(requested,new Set(properties.keys()));
  assert.equal(gear.size,4);
  for (const name of gear) {
    assert.equal(lines.filter(text=>text===name).length,1);
    assert.equal(positions.get(name).align,'left');
    assert.equal(positions.get(name).size,32);
  }
  assert(!lines.includes('A 3D experience with the Canon R5'));
  assert(!lines.includes('Step inside the photos'));
  assert.equal(lines.filter(text=>text==='Step Through the Frame').length,1);
  const entrance = positions.get('Step Through the Frame');
  const [, , signWidth, signHeight] = model.faces.find(q=>q.text?.gallerySign).letter;
  assert.deepEqual([entrance.x,entrance.y],[signWidth/2,signHeight/2],'centre the doorway title');
  assert.equal(model.faces.filter(q=>q.text?.destination==='The Moving City').length,2);
  assert.equal(lines.filter(text=>text==='The Moving City').length,1); // Shared portal sign only.
  // Identically sized instructions can share a tile when the inks match.
  const prompts=model.faces.filter(q=>q.text?.walkPrompt!=null);
  assert.equal(prompts.length,9);
  const shapes=new Set(prompts.map(q=>[...q.letter.slice(2),q.param===-2].join('x')));
  assert.equal(new Set(prompts.map(q=>q.letter)).size,shapes.size);
  assert.equal(lines.filter(text=>text==='Click the photo to explore in 3D').length,2);
  assert.equal(lines.filter(text=>text==='Click the photo').length,shapes.size-2);
  assert.equal(lines.filter(text=>text==='to explore in 3D').length,shapes.size-2);
  assert.ok(lines.includes('Rome 2025'));
  const castle=lines.indexOf('Neuschwanstein');
  assert.ok(castle>=0);
  assert.equal(lines[castle+1],'Castle 2013');
  assert.equal(positions.get('Castle 2013').y-positions.get('Neuschwanstein').y,34);
  assert.equal(positions.get('Beyond the Parapet').style[0],'#151d22');
  assert.equal(positions.get('Neuschwanstein').style[0],'#502907');
  for (const title of ['Ears Up','Sit for the Camera']) {
    assert.deepEqual(positions.get(title),positions.get('The Piano Cat'));
    assert.equal(positions.get(title).maxWidth,undefined,'never squeeze the title horizontally');
  }
  const pantheon=model.faces.find(q=>q.text?.label===41);
  const prompt=model.faces.find(q=>q.text?.walkPrompt===41);
  assert.equal(pantheon.letter[3],213);
  assert.equal(pantheon.c[1]+pantheon.d[1]/2,prompt.c[1]-prompt.d[1]/2);
  assert.ok(!lines.includes('Main galleries'));
  assert.ok(model.faces.filter(q=>q.text).every(q=>q.letter));
});

test('pale Human Geometry walls and panels use the dark palette for labels and prompts',()=>{
  const {model:{faces}}=gallery();
  const byId=new Map(faces.filter(q=>q.hanging).map(q=>[q.hanging.id,q.hanging]));
  for (const q of faces.filter(q=>q.text?.label!=null || q.text?.walkPrompt!=null)) {
    const p=byId.get(q.text.label ?? q.text.walkPrompt);
    assert.equal(q.param===-2,p.row===2,p.title);
  }
});

test('The Moving City keeps the vault and skirting aligned with their contact shadows',()=>{
  const {model:{faces},city,door}=gallery();
  const room=faces.filter(q=>q.roomId===5);
  const span=(city.back-city.front)/2, centre=city.front+span;
  const vault=room.filter(q=>q.type===56 && q.param===0);
  for(const sign of [-1,1]){
    const panels=vault.filter(q=>(q.c[2]-centre)*sign>0).sort((a,b)=>sign*(a.c[2]-b.c[2]));
    let edge=city.slit;
    for(const {c,r,d} of panels){
      assert.equal(r[0],city.east-city.west);
      const offset=Math.abs(c[2]-centre);
      assert(Math.abs(offset-Math.abs(d[2])/2-edge)<1e-6,'no gap at the skylight or between panels');
      for(const k of [-.5,0,.5]){
        const t=(c[2]+k*d[2]-centre)/span;
        const height=city.ceiling-city.vaultDrop*t*t;
        assert(Math.abs(c[1]+k*d[1]-height)<.15,'plaster follows the shadow around the arch');
      }
      edge=offset+Math.abs(d[2])/2;
    }
    assert(Math.abs(edge-span)<1e-6,'vault reaches the wall');
  }
  const base=room.filter(q=>q.type===55 && q.param===2);
  assert(base.every(q=>q.c[1]===city.skirting/2 && -q.d[1]===city.skirting));
  const front=base.filter(q=>q.c[2]===city.front+1);
  assert.equal(front.length,3);
  for(const x of city.doors)for(const s of [-1,1]){
    assert(front.some(q=>q.c[0]-s*Math.abs(q.r[0])/2===x+s*door),'skirting stops at the jamb');
  }
});

test('The Moving City lines the vault ribs and skylight bars up with both doorways',()=>{
  const {model:{faces},city}=gallery();
  const room=faces.filter(q=>q.roomId===5);
  const ribs=room.filter(q=>q.type===56 && q.param===2);
  const stations=[...new Set(ribs.map(q=>q.c[0]))].sort((a,b)=>a-b);
  assert.equal(stations.length,city.ribs);
  assert.equal(stations[0],city.doors[0]);
  assert.equal(stations.at(-1),city.doors[1]);
  for(const x of stations){
    assert(room.some(q=>q.type===27 && q.c[0]===x && q.c[1]===city.ceiling &&
      Math.abs(q.d[2])===2*city.slit),'skylight bar bridges the rib at '+x);
    for(const z of [city.front,city.back]){
      assert(ribs.some(q=>q.c[0]===x && Math.abs(Math.abs(q.c[2]-z)-Math.abs(q.d[2])/2)<1e-6),
        'each rib runs all the way to both walls');
    }
  }
  assert(!room.some(q=>[5,27].includes(q.type) && Math.abs(q.r[0])===city.east-city.west &&
    q.c[1]>city.top && q.c[1]<city.ceiling-city.vaultDrop),'no separate band above the doors');
});

test('sunset trim stays at The Keyhole and both entrances to The Moving City retain brass',()=>{
  const {model:{faces},interactive,city,depth,door}=gallery();
  const {x0,top,z0,cut}=interactive;
  const glass=faces.filter(q=>q.type===44);
  assert.equal(glass.length,3,'one inlay, with no duplicate stripes on the returns');
  assert(glass.every(q=>q.roomId===4 && q.c[0]>x0-11 && q.c[0]<x0 &&
    Math.abs(q.c[2]-z0)<=cut+12),'tinted glass sits inside the Keyhole casing');
  const head=glass.find(q=>q.c[1]>top && q.c[2]===z0);
  assert(head && -head.d[1]===6 && Math.abs(head.r[2])>2*cut,'narrow glass head');
  for(const s of [-1,1]){
    const jamb=glass.find(q=>s*(q.c[2]-z0)>cut);
    assert(jamb && Math.abs(jamb.r[2])===6 && jamb.c[1]===-jamb.d[1]/2);
    assert.equal(-jamb.d[1],head.c[1]+head.d[1]/2,'inlay meets the head');
    assert.equal(s*(jamb.c[2]-z0)+3,Math.abs(head.r[2])/2);
    assert(faces.some(q=>q.type===26 && q.c[0]<jamb.c[0] && q.c[1]<top &&
      s*(q.c[2]-z0)===cut+20),'satin outer lip projects past the glass');
  }
  const brass=faces.filter(q=>q.type===27 && q.param===1);
  for(const x of city.doors){
    assert(!faces.some(q=>q.roomId===5 && q.text?.destination && q.c[0]===x),
      'the narrow space above the exit stays clear of lettering');
    for(const [wall,sign] of [[depth,-1],[city.front,1]]){
      const z=wall+sign*city.casingDepth;
      const head=brass.find(q=>q.c[0]===x && q.c[2]===z);
      assert(head && head.c[1]===city.top+city.casing/2 && -head.d[1]===city.casing &&
        Math.abs(head.r[0])===2*(door+city.casing),'brass head on both sides of '+x);
      const edges=faces.filter(q=>q.type===27 && q.c[2]===(z+wall)/2);
      assert(edges.some(q=>q.c[0]===x && q.c[1]===city.top && Math.abs(q.d[2])===city.casingDepth),
        'the head ends flush with the soffit');
      for(const s of [-1,1]){
        const jamb=brass.find(q=>q.c[0]===x+s*(door+city.casing/2) && q.c[2]===z);
        assert(jamb && Math.abs(jamb.r[0])===city.casing && jamb.c[1]===city.top/2 &&
          -jamb.d[1]===city.top,'brass jamb meets the head and floor on both sides of '+x);
        assert(edges.some(q=>q.c[0]===x+s*door && -q.d[1]===city.top && Math.abs(q.r[2])===city.casingDepth),
          'the jamb ends flush with the plaster inside the passage');
      }
    }
  }
});

test('The Keyhole hangs alone on a projecting wall under one uninterrupted ceiling',()=>{
  const {model,interactive}=gallery();
  const {start,far,z0,halfSpan,outline,wall}=interactive;
  const interior=model.faces.filter(q=>q.roomId===4);
  assert.deepEqual(Array.from(interactive.tour,p=>p.id+1),[66]);
  assert.deepEqual(interior.filter(q=>q.hanging).map(q=>q.hanging.id+1).join(','),'66');
  const frame=interior.find(q=>q.hanging);
  assert.equal(frame.c[0],interactive.front-20);
  assert(Math.abs(frame.c[1]+frame.d[1]/2-111)<.001);
  assert.equal(frame.c[2],z0);
  assert.equal(wall.z,z0);
  assert.equal(wall.x-wall.rx,interactive.front+12);
  assert.equal(interactive.front-start,798);
  assert.equal(far-start,1358); // 35% shorter than 2090, with an integral light centre
  assert(interactive.arrival.x>=interactive.x0);
  assert.deepEqual([wall.rx,wall.rz,wall.height],[274,760,1080]);
  assert.equal(halfSpan,1700);
  assert.equal(Math.min(...outline.map(([x])=>x)),start);
  assert.equal(Math.max(...outline.map(([x])=>x)),far);
  const surfaces=interior.filter(q=>q.type===1 && q.param===-2 && -q.d[1]===wall.height);
  assert(surfaces.some(q=>q.c[0]===wall.x-wall.rx && q.c[2]===z0 && Math.abs(q.r[2])===2*wall.rz));
  assert(interior.some(q=>q.type===1 && q.c[0]===far && Math.abs(q.r[2])===2*halfSpan));
  for(const side of [-1,1]){
    assert.equal(Math.max(...outline.map(([,z])=>side*(z-z0))),halfSpan);
    assert(outline.some(([x,z])=>x===wall.x-wall.rx && z===z0+side*wall.rz),'map follows the projecting wall');
    assert(surfaces.some(q=>q.c[2]===z0+side*wall.rz && q.c[0]===wall.x &&
      Math.abs(q.r[0])===2*wall.rx),'solid end returns');
  }
  const ceiling=interior.filter(q=>q.type===41);
  assert.equal(ceiling.length,1);
  assert.equal(interactive.ceiling,1400);
  assert.deepEqual(Array.from(ceiling[0].c),[(start+far)/2,interactive.ceiling,z0]);
  assert.equal(ceiling[0].r[0],far-start);
  assert.equal(-ceiling[0].d[2],2*halfSpan);
  assert(!ceiling[0].tri && interior.every(q=>q.type!==42 && q.type!==49));
  assert(interior.every(q=>q.type!==54 && q.type!==57));
});

test('Spanish Steps and Trevi share the diagonal between the two Colosseum prints',()=>{
  const {model}=gallery(false,exhibition());
  const city=model.faces.filter(q=>q.roomId===5);
  const works=city.filter(q=>q.hanging).map(q=>q.hanging);
  assert.deepEqual(Array.from(works,p=>p.id+1).sort((a,b)=>a-b),[2,13,14,15,16,17,18,41,71]);
  const [a,b,c,trevi]=[2,41,18,71].map(id=>works.find(p=>p.id===id-1));
  assert.equal(trevi.mount,'reverse');
  assert.deepEqual(Array.from(trevi.captionLines),['Rome 2025']);
  assert(Math.hypot(c.n[0]+trevi.n[0],c.n[2]+trevi.n[2])<.001);
  const depth=(c.x-trevi.x)*c.n[0]+(c.z-trevi.z)*c.n[2];
  assert(Math.abs(depth-120)<.01,'the prints sit on opposite faces of one panel');
  assert.equal(a.z,b.z);
  assert(a.x<c.x && c.x<b.x && a.n[0]===1 && b.n[0]===-1);
  assert(Math.abs(c.z-a.z)<100 && c.n[0] && c.n[2]);
  assert.ok(Math.abs(a.width-b.width)<1);
  for(const p of [a,b]) assert.equal(city.find(q=>q.text?.feature===p).text.location,'Rome 2025');
  assert(city.some(q=>q.type===56 && q.c[1]>1200));
});

test('the 3D invitations have space above and below on both Rome walls and in The Keyhole',()=>{
  const {model:{faces}}=gallery(false,exhibition());
  for(const number of [2,41,66]) {
    const frame=faces.find(q=>q.hanging?.id===number-1);
    const prompt=faces.find(q=>q.text?.walkPrompt===number-1);
    const trim=faces.find(q=>q.roomId===frame.roomId && q.type===27 && q.c[1]===(number===66 ? 39 : 35));
    const top=trim.c[1]-trim.d[1]/2, bottom=frame.c[1]+frame.d[1]/2;
    assert(Math.abs(bottom-111)<.001);
    assert(Math.abs(prompt.c[1]-(top+bottom)/2)<.001);
    assert(prompt.c[1]+prompt.d[1]/2>=top+12 && prompt.c[1]-prompt.d[1]/2<=bottom-12,frame.hanging.title);
  }
});

test('the three overhead titles fit their walls and both Rome exposure times are printed',()=>{
  const {model,document,uploadSigns} = gallery(false,exhibition());
  const faces = model.faces.filter(q=>q.text?.feature);
  assert.equal(faces.length,3);
  const keyhole = faces.find(q=>q.text.feature.title==='The Keyhole');
  assert(keyhole);
  const longTitle = faces.find(q=>q!==keyhole).text.feature.title;
  const tiles = new Map();
  let tile;
  const brush = {
    scale(x,y){assert.equal(x,2.5);assert.equal(y,x);},
    save(){},restore(){},
    translate(x,y){
      const face=faces.find(q=>q.letter[0]===x && q.letter[1]===y);
      tiles.set(face,tile={lines:[],rules:[]});
    },
    fillRect(...rect){tile.rules.push(rect);},
    measureText(text){return {width:text===longTitle ? 776*.94*2 : 300};},
    fillText(text,x,y){tile.lines.push([text,x,y,parseFloat(this.font.match(/[\d.]+px/)[0]),this.letterSpacing,this.fillStyle]);}
  };
  document.createElement = ()=>({getContext:()=>brush});
  uploadSigns({pixelStorei(){}},()=>{},{faces});
  assert.deepEqual(tiles.get(keyhole),{
    lines:[['The Keyhole',388,32,50,'2px','#ded0bd'],['Big Sur 2025',388,88,28,'7px','#e2bd92']],
    rules:[[350,62,76,1.6]]
  });
  for (const face of faces.filter(q=>q!==keyhole)) {
    const {feature,location}=face.text;
    const scale = feature.title===longTitle ? .5 : 1;
    const time = ({2:'5:55 am',41:'6:01 am'})[feature.id+1];
    assert.deepEqual(tiles.get(face).lines,[
      [feature.title,388,36,68*scale,2*scale+'px','#fff4dd'],
      [location,388,94,27,'8px','#f6cf95'],
      [time,388,140,26,'1.5px','#fff0d7']
    ]);
    assert.equal(tiles.get(face).rules.length,2);
  }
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

test('the full wall sheet replaces the preview once filtered without blocking gallery entry again', () => {
  const loader = section('function loadMaterials(', 'const atlasWidth =');
  for (const end of ['complete','dispose','lost']) {
    const preview = {complete:true,naturalWidth:1764,width:1764,height:1992};
    const full = {complete:true,naturalWidth:3528,width:3528,height:3984,tiles:{1:{}}};
    let lost = false, unit, texture, first;
    const calls = [];
    const gl = {
      TEXTURE0:0, activeTexture(n){unit=n;}, createTexture(){return {};},
      bindTexture(target, tex){texture=tex;}, isContextLost(){return lost;},
      getExtension(){}, getParameter(){return 4096;}, texParameteri(){}, pixelStorei(){},
      texImage2D(...args){
        if (unit!==4) return;
        if (args.at(-1)===preview) first=texture;
        calls.push(args.at(-1)===full?'full':'preview');
      },
      texSubImage2D(){calls.push('patch');},
      generateMipmap(){if (unit===4) calls.push('filter');},
      deleteTexture(tex){assert.equal(tex,first); calls.push('release');}
    };
    const context = {
      gl, sheet:preview, previews:{width:3528,height:3984,tiles:[[12,12,480,320]]},
      asset:id=>id, museumLettering(){}, window:{drawCameraStencils:()=>({sheet:{}})},
      setTimeout:fn=>fn(), schedule(){calls.push('ready');},
      Image:class {
        addEventListener(event,fn){if (event==='load') this.upload=fn;}
        set src(value){this.upload();}
      }
    };
    const loaded = runInNewContext(loader+'\nloadMaterials(gl, [])',context);
    assert(loaded.ready());
    assert.deepEqual(calls,['preview','filter','ready']);
    calls.length=0;
    if (end==='dispose') loaded.dispose();
    if (end==='lost') lost=true;
    context.sheet=full;
    loaded.refreshWall();
    assert(loaded.ready());
    assert.deepEqual(calls,end==='complete'?['full','patch','filter','release']:[]);
  }
});

test('the published wall sheet applies changed prints before filtering, including the smaller GPU fallback', () => {
  const loader = section('function loadMaterials(', 'const atlasWidth =');
  for (const mode of ['base','small','extended']) {
    const tile = {}, sheet = {complete:true,naturalWidth:3528,width:3528,height:3984,tiles:{2:tile}};
    const y = mode==='extended' ? 3996 : 3492;
    const previews = {width:3528,height:mode==='extended' ? 4488 : 3984,tiles:[[12,12,480,320],[2028,y,480,320]]};
    const calls = [];
    const canvas = {getContext:()=>({
      scale(...args){calls.push(['scale',...args]);}, fillRect(){},
      drawImage(img,...args){calls.push([img===sheet?'base':'tile',...args]);}
    })};
    let unit;
    const gl = {
      TEXTURE0:0, activeTexture(n){unit=n;}, getExtension(){}, createTexture(){return {};}, bindTexture(){},
      getParameter(){return mode==='small'?2048:8192;}, texParameteri(){}, pixelStorei(){}, isContextLost(){return false;},
      texImage2D(...args){
        if (unit===4) calls.push([args.at(-1)===sheet?'upload base':'upload canvas']);
      },
      texSubImage2D(target,level,x,y,format,type,img){assert.equal(img,tile);calls.push(['patch',unit,level,x,y]);},
      generateMipmap(){if (unit===4) calls.push(['filter']);}
    };
    const loaded = runInNewContext(loader+'\nloadMaterials(gl, [])',{
      gl, sheet, previews, asset:id=>id, museumLettering(){}, window:{drawCameraStencils:()=>({sheet:{}})},
      document:{createElement:()=>canvas}, setTimeout:fn=>fn(), schedule(){},
      Image:class {
        addEventListener(event,fn){if (event==='load') this.upload=fn;}
        set src(value){this.upload();}
      }
    });
    assert(loaded.ready());
    if (mode==='base') {
      assert.deepEqual(calls,[['upload base'],['patch',4,0,2028,y],['filter']]);
    } else {
      const scale=mode==='small' ? .5 : 1;
      assert.equal(canvas.width,previews.width*scale);
      assert.equal(canvas.height,previews.height*scale);
      assert.deepEqual(calls,[['scale',scale,scale],['base',0,0],['tile',2028,y],['upload canvas'],['filter']]);
    }
  }
});

test('published Index room and wall labels agree with the actual hanging',()=>{
  const {hangings,roomName}=gallery(),window={};
  const {script,html}=releaseDirectory(read);
  runInNewContext(script,{window});
  assert.match(html,/directory-data\.js\?v=\d+&amp;rev=[0-9a-f]{12}"/);
  for(const p of hangings){
    const label=window.printDirectoryData.labels[p.id+1];
    assert.ok(label,'Missing location for print '+(p.id+1));
    assert.equal(label.room,roomName(p),'Room for print '+(p.id+1));
    assert.equal(label.wall,p.wall,'Wall for print '+(p.id+1));
  }
});

test('publishing replaces stale labels and supplies missing ones without changing editorial choices',()=>{
  const released=releaseDirectory(read),before={},after={};
  runInNewContext(released.script,{window:before});
  const [a,b]=gallery().hangings.map(p=>p.id+1).filter(id=>before.printDirectoryData.labels[id].tone);
  const changed=releaseDirectory(path=>{
    if(path==='gallery/directory-data.js')return read(path)+
      '\nwindow.printDirectoryData.labels['+a+'].room="Old room";'+
      '\ndelete window.printDirectoryData.labels['+b+'];';
    return read(path);
  });
  runInNewContext(changed.script,{window:after});
  const original=before.printDirectoryData,updated=after.printDirectoryData;
  assert.equal(JSON.stringify(updated.groups),JSON.stringify(original.groups));
  assert.equal(JSON.stringify(updated.labels[a]),JSON.stringify(original.labels[a]));
  assert.equal(updated.labels[b].room,original.labels[b].room);
  assert.equal(updated.labels[b].wall,original.labels[b].wall);
  assert.notEqual(changed.html,released.html);
});
