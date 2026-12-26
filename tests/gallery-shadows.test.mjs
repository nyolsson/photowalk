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
  const document = {querySelector() {}};
  return runInNewContext([
    ...['3d/registry.js','gallery/frames.js','gallery/interactive.js','gallery/afterlight.js'].map(read),
    footprints,
    renderWalls(section('const { photoTitles,','const keys ='),catalog.walls),
    section('function architecture()', 'function createProgram('),
    section('const atlasWidth = 2048, atlasHeight','function sculptureGeometry('),
    '({model:architecture(),hallTour,interactive,changedWallLights,wallLightPixels,uploadSigns,document})'
  ].join('\n'),{window:{museumCollection:collection},document});
}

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

test('the complete lettering atlas fits the R5 sign, titles and placards in sans-serif small caps',()=>{
  const {model,document,uploadSigns} = gallery();
  const lines = [], positions = new Map();
  const css = read('gallery/type.css');
  const family = css.match(/--museum-type:\s*([^;]+);/)[1];
  assert.match(family, /,\s*sans-serif$/);
  assert.match(css, /font-variant-caps:\s*small-caps/);
  const brush = {
    save(){},restore(){},translate(){},fillRect(){},beginPath(){},lineTo(){},stroke(){},
    measureText(){return {width:150};},
    fillText(text,x,y){
      lines.push(text);
      positions.set(text,{x,y,size:parseFloat(this.font.match(/[\d.]+px/)[0])});
      assert.match(this.font,/^small-caps /);
      assert.ok(this.font.endsWith(family));
    }
  };
  document.createElement = ()=>({getContext:()=>brush});
  document.getElementById = id=>({textContent:id});
  document.defaultView = {getComputedStyle:()=>({getPropertyValue:key=>{
    assert.equal(key,'--museum-type');
    return family;
  }})};
  uploadSigns({pixelStorei(){}},()=>{},model);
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
    assert.deepEqual(lines.shift(),[centre?'BIG SUR':location.toUpperCase(),388,139,23,'9px']);
  }
  assert.equal(lines.length,0);
});
