import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { catalogPath, checkCatalog, collectionFor, formatCatalog, generatedFiles, printPath,
  studioEdition, verifyStudioBase } from '../scripts/catalog-core.mjs';
import { changes, read, root } from '../scripts/catalog.mjs';
import { checkGallery } from '../scripts/check-gallery.mjs';
import { checkPage, checkPrint, inventory, validate } from '../scripts/validate.mjs';
import frames from '../gallery/frames.js';

const base = JSON.parse(read(catalogPath));
const draft = () => structuredClone(base);
const onDisplay = c => c.walls.flatMap(w=>w.ids).length;
test('two entrances to one walk name each other and retain separate wall prints', () => {
  const c = draft();
  const a = c.walks.find(w => w.print === 2), b = c.walks.find(w => w.print === 41);
  assert.equal(a.partner,b.id);
  assert.equal(b.partner,a.id);
  const window = {};
  runInNewContext(read('3d/registry.js'),{window});
  const entries = window.exhibits;
  assert.ok(entries.every(e => !('partner' in e)), 'Keep the Studio registry format');
  runInNewContext(read('3d/partners.js'),{window});
  for (const w of [a,b]) assert.equal(entries.find(e => e.id === w.id).partner,w.partner);
  for (const id of [a.id,'unknown',undefined]) {
    a.partner = id;
    assert.throws(() => checkCatalog(c),/reciprocal/);
  }
});
const project = catalog => {
  const output = generatedFiles(catalog,read);
  return name => output[name] ?? read(name);
};

test('catalogue round trip and clean generated sections', () => {
  assert.deepEqual(JSON.parse(formatCatalog(base)),base);
  assert.deepEqual(changes(base),[]);
  for (const path of Object.keys(generatedFiles(base,read))) {
    const load = name => name === path ? read(name).replace(/(hang\(\d,|const partners = new Map|const sequence = \[|const walks = \{|export const walkPrints = \[|window.exhibits = \[|"photoTitles": \[)/,'$1 ') : read(name);
    assert.deepEqual(changes(base,load).map(([file]) => file),[path]);
  }
});

test('adjacent hanging groups leave room for frames, captions and shadows', () => {
  const sizes = base.prints.map(p=>p.size), runs = new Map();
  for (const wall of base.walls) {
    const {row,x,z,X,Z,w,h,scale,s,ids} = wall;
    const length = s ? 1500 : Math.hypot(X-x,Z-z);
    // Studio offers the same wall as several groups when print sizes vary.
    // Check their actual intervals even if the current artwork is small.
    if (!s) {
      const horizontal = Z===z, key = [row,horizontal,horizontal?z:x].join('/');
      const low = horizontal ? Math.min(x,X) : Math.min(z,Z);
      const others = runs.get(key) ?? [];
      assert(others.every(([a,b])=>low>=b || low+length<=a), 'Overlapping group at '+wall.name);
      others.push([low,low+length]);
      runs.set(key,others);
    }
    assert(ids.length*420<=length, 'Studio hanging capacity at '+wall.name);
    let right = 0;
    for (const {number,centre,width,height} of frames.arrange(ids,sizes,length,w*scale,h*scale)) {
      assert(centre-width/2>=right, 'Frame crosses previous caption at print '+number);
      right = centre+width/2+136;
      assert(right<=length,'Caption outside group at print '+number);
      if (row===1 && x>6300) continue; // The arch has its own lighting and higher centre.
      const shadow = (dx,dy)=>frames.shadow(dx,dy,width,height);
      assert(Math.max(shadow(centre,0),shadow(length-centre,0),shadow(0,-330),
        shadow(0,(s?690:795)-330))<=.01,'Clipped shadow at print '+number);
    }
  }
});

test('Studio splash choices round trip by print number and can be cleared without changing the walls', () => {
  const config = collectionFor(base);
  const ids = base.splashExcluded?.includes(1) ? [2] : [1];
  const next = studioEdition(base,{...config,splashExcluded:ids},base.walls);
  assert.deepEqual(JSON.parse(formatCatalog(next)).splashExcluded,ids);
  assert.deepEqual(collectionFor(next).splashExcluded,ids);
  assert.deepEqual(changes(next).map(([file]) => file),['gallery/collection.js']);
  delete config.splashExcluded;
  const reset = studioEdition(next,config,base.walls);
  assert.ok(!('splashExcluded' in reset));
  assert.deepEqual(collectionFor(reset),config);
  assert.deepEqual(reset.walls,base.walls);
  for (const invalid of [null,0,'1',[1,1],[0],[1.5],[base.prints.length+1],base.prints.map(p=>p.id)]) {
    assert.throws(()=>checkCatalog({...base,splashExcluded:invalid}),/splash/);
  }
});

test('the welcome photo gets one 1440px request, with the same print and caption in Help', () => {
  const museum = read('gallery/museum.js');
  const source = museum.match(/function previewSource\(id\)[\s\S]*?\n\}/)[0] + '\n' +
    museum.match(/let guidePhoto;[\s\S]*?(?=\/\/ The index only needs small thumbnails)/)[0];
  const photos = base.prints.map(({title},id) => ({title,id}));
  for (const [draw, expected, hash] of [[0, 2, ''],[0.99999, photos.length-2, '#foyer']]) {
    let load, drawn, choices = 0;
    const nodes = {}, config = collectionFor(base), sheet = {addEventListener:(_,fn)=>{load=fn}};
    config.offDisplay = [2];
    config.splashExcluded = [1,photos.length];
    const $=key=>nodes[key]??={};
    const context = {
      window:{museumCollection:config}, ...config, photos, location:{hash}, sheet,
      Math:Object.assign(Object.create(Math), {random:()=>{choices++;return draw}}),
      $, guide:{style:{setProperty(key,value){this[key]=value;}},classList:{toggle(){}}}, printCaption:p=>'Place '+p.id,
      document:{getElementById:$,createElement:()=>({getContext:()=>({drawImage(...args){drawn=args;}}),toDataURL:()=>'preview'})}
    };
    runInNewContext(read('gallery/splash.js'), context);
    assert.equal(choices,hash ? 0 : 1);
    runInNewContext(source + '\nprepareGuidePhoto()', context);
    assert.equal(context.window.museumSplash.photo(),expected);
    assert.equal(choices,1);
    assert.equal(nodes.guidePrint.src,'gallery/splash/'+String(expected+1).padStart(2,'0')+'.avif');
    assert.equal(Math.max(nodes.guidePrint.width,nodes.guidePrint.height),1440);
    assert.equal(nodes.guidePrint.alt,photos[expected].title);
    const [width,height]=config.displaySizes[expected];
    assert.equal(context.guide.style['--plate-ratio'],width/height);
    assert.equal(nodes.plateName.textContent,photos[expected].title);
    assert.equal(nodes.plateRoom.textContent,'Place '+expected);
    assert.equal(load,undefined,'A working splash never waits on the wall sheet');
    if (hash) {
      sheet.naturalWidth = config.previews.width;
      sheet.tiles = {[expected+1]:{patched:true}};
    }
    nodes.guidePrint.onerror();
    if (!hash) load();
    assert.equal(nodes.guidePrint.src,'preview');
    const tile = config.previews.tiles[expected];
    assert.deepEqual(drawn,[...(hash ? [sheet.tiles[expected+1]] : [sheet,...tile]),0,0,...tile.slice(2)]);
  }
});

test('cropping follows the small entry sheet, original sheet and separately patched tiles',()=>{
  const source=read('gallery/museum.js').match(/function previewSource\(id\)[\s\S]*?\n\}/)[0];
  const sheet={naturalWidth:1764,naturalHeight:2244}, tile=[32,3996,480,320];
  const preview=runInNewContext(source+'\npreviewSource',{sheet,previews:{width:3528,height:4488,tiles:[tile]}});
  assert.deepEqual(Array.from(preview(0)[1]),[16,1998,240,160]);
  sheet.naturalWidth=3528;
  sheet.naturalHeight=3984;
  assert.equal(preview(0)[1],tile,'extended catalogues use original coordinates on the base');
  sheet.tiles={1:{}};
  assert.equal(preview(0)[0],sheet.tiles[1]);
  assert.equal(preview(0)[1].length,0);
});

test('wall detail is optional, low priority and replaces the preview only after every image decodes',async()=>{
  for (const mode of ['ok','retry','failed','corrupt']) {
    const window={},requests=[],delays=[];
    runInNewContext(read('gallery/splash.js'),{
      window, location:{hash:'#through'}, document:{getElementById(){}},
      Image:class {async decode(){if (mode==='corrupt' && this.src==='patch') throw Error();this.done=true;}},
      setTimeout(fn,delay){delays.push(delay);fn();},
      async fetch(url,opts){
        requests.push([url,opts.priority]);
        return {ok:mode!=='failed' && (mode!=='retry'||requests.length===2),
          json:async()=>({atlas:'base',atlasTiles:{72:'patch'}})};
      }
    });
    assert.equal(requests.length,0);
    const result=await window.museumSplash.loadDetail('walls');
    assert.deepEqual(delays,mode==='ok'?[]:[3000]);
    assert.deepEqual(requests,Array(mode==='ok'?1:2).fill(['walls','low']));
    if (mode==='failed'||mode==='corrupt') assert.equal(result,null);
    else {
      assert(result.done && result.tiles[72].done);
      assert.equal(result.tiles[72].src,'patch');
    }
  }
});

test('a partial mural upgrade leaves both previews in place',async()=>{
  for (const broken of [false,true]) {
    const window={}, attempts=[];
    runInNewContext(read('gallery/splash.js'),{
      window, location:{hash:'#darkroom'}, document:{getElementById(){}},
      Image:class {async decode(){if (broken && this.src==='wet') throw Error();this.done=true;}},
      setTimeout(fn){fn();},
      async fetch(url,opts){
        attempts.push([url,opts.priority]);
        return {ok:true,json:async()=>({darkroom:'silver',bath:'wet'})};
      }
    });
    const result=await window.museumSplash.loadDetail('mural',true);
    assert.deepEqual(attempts,Array(broken?2:1).fill(['mural','low']));
    if (broken) assert.equal(result,null);
    else assert(result.darkroom.done && result.bath.done);
  }
});

test('entry speed uses the actual transfer when available and ignores cached or tiny responses',async()=>{
  const timing={transferSize:500300,encodedBodySize:500000,responseStart:100,responseEnd:2100};
  for (const [entry,slow] of [
    [timing,true],[{...timing,responseEnd:500},false],[{...timing,transferSize:0},false],
    [{...timing,encodedBodySize:5000},false],[undefined,false]
  ]) {
    const window={performance:{getEntriesByName:src=>src.endsWith('/materials.js?v=4')?[entry]:[]}};
    const assets={content:{querySelectorAll:()=>[{getAttribute:()=>'gallery/materials.js?v=4'}]}};
    runInNewContext(read('gallery/splash.js'),{
      window, location:{hash:'#city'},document:{head:{append:s=>s.onload()},createElement:()=>({}),
        getElementById:id=>id==='view'?{getContext:()=>({})}:assets}
    });
    assert.equal(window.museumSplash.constrained(),false);
    await window.museumSplash.loadGallery();
    assert.equal(window.museumSplash.constrained(),slow);
  }
});

test('the gallery starts after the splash has a frame, skips the wait on deep links and survives a stalled image', async () => {
  for (const mode of ['splash','direct','stalled','failed','tiles','disabled']) {
    const frames = [], scripts = [];
    let timeout;
    const photo = {decode:()=>mode==='stalled' ? new Promise(()=>{}) : Promise.resolve()};
    const sources = ['walls.js?v=1','mural.js?v=2'].map(src=>({getAttribute:()=>src}));
    const assets = {content:{querySelectorAll:()=>sources}};
    const window = {museumCollection:collectionFor(base)};
    const gl = {}, view = {getContext(type) {
      assert.equal(type,'webgl2');
      return mode==='disabled' ? null : gl;
    }};
    class Tile {
      async decode(){this.decoded=this.src;}
    }
    runInNewContext(read('gallery/splash.js'), {
      window, DOMException, Image:Tile, location:{hash:mode==='direct' ? '#foyer' : ''},
      requestAnimationFrame:fn=>frames.push(fn), setTimeout:fn=>{timeout=fn}, clearTimeout:()=>{},
      document:{getElementById:id=>id==='guidePrint' ? photo : id==='view' ? view : assets, createElement:()=>({}),
        head:{append:s=>scripts.push(s)}}
    });
    const loading = window.museumSplash.loadGallery();
    if (mode==='direct') {
      assert.equal(photo.src,undefined);
      assert.equal(timeout,undefined);
    } else {
      await Promise.resolve();
      assert.equal(scripts.length,0);
      if (mode==='stalled') timeout();
      else {
        frames.shift()();
        await Promise.resolve();
        assert.equal(scripts.length,0);
        frames.shift()();
      }
      await Promise.resolve();
    }
    if (mode==='disabled') {
      await assert.rejects(loading,{name:'NotSupportedError'});
      assert.equal(scripts.length,0);
      continue;
    }
    assert.deepEqual(scripts.map(s=>[s.src,s.async]),[['walls.js?v=1',false],['mural.js?v=2',false]]);
    if (mode==='failed') {
      scripts[0].onerror();
      await assert.rejects(loading,/walls\.js/);
    } else {
      if (mode==='tiles') window.galleryMaterials.atlasTiles={2:'second',72:'last'};
      scripts.forEach(s=>s.onload());
      assert.equal(await loading,gl);
      if (mode==='tiles') {
        const tiles=window.galleryMaterials.atlasTiles;
        assert.equal(tiles[2].decoded,'second');
        assert.equal(tiles[72].decoded,'last');
      }
    }
  }
});

test('Studio takes prints off display without reusing IDs or breaking the gallery, pairs or slideshow', () => {
  const c = draft(), config = collectionFor(c);
  config.offDisplay = [...new Set([...(c.offDisplay ?? []),1,16,53,71])];
  for (const wall of c.walls) wall.ids = wall.ids.filter(id=>!config.offDisplay.includes(id));
  const next = studioEdition(base,config,c.walls);
  assert.deepEqual(JSON.parse(formatCatalog(next)),next);
  assert.deepEqual(next.prints,base.prints);
  assert.deepEqual(collectionFor(next),config);
  assert.equal(checkGallery(next,project(next)).slides,base.prints.length-config.offDisplay.length);
  assert.deepEqual(studioEdition(next,collectionFor(base),base.walls),base);
  for(const offDisplay of [[0],[1,1],[2],[base.prints.length+1],null]) {
    assert.throws(()=>checkCatalog({...next,offDisplay}),/off-display|walk on display/);
  }
  assert.throws(()=>checkCatalog({...next,splashExcluded:base.prints.map(p=>p.id).slice(1)}),/splash/);
  assert.throws(()=>checkCatalog({...next,offDisplay:[...next.offDisplay,18]}),/walk on display/);
});

test('Studio adds the next print and keeps the registry, wall order and metadata in sync', () => {
  const config = collectionFor(draft()), walls = draft().walls;
  const id = base.prints.length+1;
  config.photoTitles.push("Studio's test print");
  config.displaySizes.push([1600,1200]);
  config.previews.tiles.push([12,config.previews.height+12,480,360]);
  config.previews.height += 504;
  walls[0].ids.reverse();
  walls[0].ids.push(id);
  const next = studioEdition(base,config,walls);
  const load = project(next);
  assert.deepEqual(collectionFor(next),config);
  assert.deepEqual(next.walks,base.walks);
  assert.equal(checkGallery(next,load).slides,onDisplay(base)+1);
  const edition = {collection:load('gallery/collection.js'),museum:load('gallery/museum.js'),registry:load('3d/registry.js')};
  verifyStudioBase(next,edition);
  assert.throws(() => verifyStudioBase(base,edition),/Reconcile/);
  const linked = base.walks[0].print;
  config.photoTitles[linked-1] += ' edited';
  assert.throws(() => studioEdition(base,config,walls),/linked title/);
});

test('a new main-wall walk keeps its one placement and resolves escaped titles', () => {
  const c = draft();
  const photo = c.prints.find(p => !c.offDisplay?.includes(p.id) && !c.walks.some(w => w.print === p.id));
  photo.title = 'Test "walk" at King\'s Road';
  c.walks.push({id:'test-new-walk',print:photo.id,area:7+c.walks.length});
  const load = project(c);
  const entries = runInNewContext(load('3d/registry.js'),{window:{}});
  assert.equal(entries.at(-1).print,photo.id);
  assert.equal(entries.at(-1).photo,photo.title);
  assert.equal(checkGallery(c,load).frames,onDisplay(c));
});

test('exchanging diagonal faces changes the Index and route while preserving the chamber', () => {
  const c = draft(), [a,b] = c.walls.filter(w=>w.row===1 && ['turn','reverse'].includes(w.mount));
  [a.ids,b.ids] = [b.ids,a.ids];
  const load = project(c);
  assert.notEqual(load('gallery/museum.js'),read('gallery/museum.js'));
  assert.equal(checkGallery(c,load).room,1);
});

for (const [name, damage, error] of [
  ['renumbered print', c=>c.prints[0].id=100, /permanent print/],
  ['wrong print asset', c=>c.prints[0].asset=printPath(2), /gallery loader/],
  ['duplicate title', c=>c.prints[1].title=c.prints[0].title, /duplicate.*title/],
  ['missing placement', c=>c.walls[0].ids.pop(), /not hung/],
  ['double placement', c=>c.walls[0].ids.push(c.walks[0].print), /twice/],
  ['outside atlas', c=>c.prints[0].tile[0]=c.atlas.width, /outside/],
  ['overlapping tiles', c=>c.prints[0].tile=c.prints[1].tile, /Overlapping/],
  ['displaced reverse', c=>c.walls.find(w=>w.mount==='reverse').x++, /Unpaired reverse/],
  ['vacant niche', c=>c.walls.find(w=>w.mount==='niche').ids.pop(), /one print for the niche/],
  ['crowded clock', c=>c.walls.find(w=>w.mount==='clock').ids.push(c.walls[0].ids.pop()), /one print for the clock/],
  ['old room slot', c=>c.walks[0].slot=2, /room slot/],
  ['a second work in the Keyhole chamber', c=>c.walls.find(w=>w.ids.includes(66)).ids.push(c.walls[0].ids.pop()), /only The Keyhole/],
  ['duplicate slug', c=>c.walks[0].id=c.walks[1].id, /walk ID/],
  ['bad walk link', c=>c.walks[0].print=99999, /walk print/],
  ['duplicate area', c=>c.walks[0].area=c.walks[1].area, /areas/],
  ['unassigned area', c=>c.walks[0].area=null, /analytics area/],
  ['implicit tracking gap', c=>delete c.walks[0].area, /analytics area/]
]) test('rejects '+name, () => {
  const c = draft();
  damage(c);
  assert.throws(() => checkCatalog(c),error);
});

test('detects wrong payloads, missing images and case-sensitive links', () => {
  assert.throws(()=>checkPrint(base.prints[0],read(printPath(2))),/MuseumArt/);
  assert.throws(()=>checkPrint({...base.prints[0],size:[1,2]},read(printPath(1))),/dimensions/);
  const files = inventory(root);
  const page = '3d/index.html';
  checkPage(page,read(page),files);
  assert.throws(()=>checkPage(page,'<img src="thumbs/Wrong.webp">',files),/Wrong.webp/);
  files.delete(printPath(1));
  assert.throws(()=>validate({files}),/01.js/);
});

test('distribution validates every walk including dynamically selected thumbnails', () => {
  const result = validate();
  assert.equal(result.walks,base.walks.length);
  assert.equal(result.main,onDisplay(base));
  assert.equal(result.room,1);
  assert.equal(result.tracked,base.walks.length);
  const files = inventory(root), id = base.walks[0].id;
  files.delete('3d/thumbs/'+id+'.webp');
  assert.throws(()=>validate({files}),/thumbs/);
});

test('walks use one Three.js build and its matching module bridge', () => {
  const context = {window:{},self:{}};
  runInNewContext(read('vendor/three.min.js'),context,{timeout:3000});
  const {REVISION} = context.THREE;
  const bridge = read('vendor/three-bridge.mjs');
  assert(bridge.includes('REVISION!=="'+REVISION+'"'));
  const names = bridge.match(/export const \{([^}]+)\}/s)[1].split(',').map(s=>s.trim()).filter(Boolean);
  assert.deepEqual(names.sort(),Object.keys(context.THREE).sort());
  for (const {id} of base.walks) {
    const html = read('3d/'+id+'/index.html');
    assert.equal(html.split('src="../../vendor/three.min.js?v='+REVISION+'"').length,2,id);
    if (html.includes('type="importmap"')) assert(html.includes('"three":"../../vendor/three-bridge.mjs"'),id);
  }
});
