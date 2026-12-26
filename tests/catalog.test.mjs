import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { catalogPath, checkCatalog, collectionFor, formatCatalog, generatedFiles, printPath,
  roomWalks, studioEdition, verifyStudioBase } from '../scripts/catalog-core.mjs';
import { changes, read, root } from '../scripts/catalog.mjs';
import { checkGallery } from '../scripts/check-gallery.mjs';
import { checkPage, checkPrint, inventory, validate } from '../scripts/validate.mjs';

const base = JSON.parse(read(catalogPath));
const draft = () => structuredClone(base);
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

test('the welcome image and captions follow the eligible print, even if the wall sheet loads last', async () => {
  const source = read('gallery/museum.js').match(/let guidePhoto;[\s\S]*?(?=\/\/ The index only needs small thumbnails)/)[0];
  const photos = base.prints.map(({title},id) => ({title,id}));
  for (const [draw, expected] of [[0, 1],[0.99999, photos.length-2]]) {
    const nodes = {}, config = collectionFor(base), sheet = {addEventListener:(_,fn)=>{load=fn}};
    config.splashExcluded = [1,photos.length];
    let load;
    runInNewContext(source + '\nprepareGuidePhoto()', {
      window:{museumCollection:config}, ...config, photos, Math:{floor:Math.floor, random:()=>draw},
      $:key=>nodes[key]??={}, guide:{classList:{toggle(){}}}, roomName:p=>'Room '+p.id,
      navigator:{}, sheet,
      MuseumArt:{url:id=>Promise.resolve('photo-'+id)},
      document:{createElement:()=>({getContext:()=>({drawImage(){}}),toDataURL:()=>'preview'})}
    });
    await Promise.resolve();
    sheet.naturalWidth = config.previews.width;
    load();
    assert.equal(nodes.guidePrint.src,'photo-'+expected);
    assert.equal(nodes.guidePrint.alt,photos[expected].title);
    assert.equal(nodes.plateName.textContent,photos[expected].title);
    assert.equal(nodes.plateRoom.textContent,'Room '+expected);
    nodes.guidePrint.onerror();
    assert.equal(nodes.guidePrint.src,'preview');
  }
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
  assert.equal(checkGallery(next,load).slides,id);
  const edition = {collection:load('gallery/collection.js'),museum:load('gallery/museum.js'),registry:load('3d/registry.js')};
  verifyStudioBase(next,edition);
  assert.throws(() => verifyStudioBase(base,edition),/Reconcile/);
  const linked = base.walks[0].print;
  config.photoTitles[linked-1] += ' edited';
  assert.throws(() => studioEdition(base,config,walls),/linked title/);
});

test('a new main-wall walk keeps its one placement and resolves escaped titles', () => {
  const c = draft();
  const photo = c.prints.find(p => !c.walks.some(w => w.print === p.id));
  photo.title = 'Test "walk" at King\'s Road';
  c.walks.push({id:'test-new-walk',print:photo.id,area:7+c.walks.length});
  const load = project(c);
  const entries = runInNewContext(load('3d/registry.js'),{window:{}});
  assert.equal(entries.at(-1).photo,photo.title);
  assert.equal(checkGallery(c,load).frames,c.prints.length);
});

test('swapping room slots changes the Index and route together', () => {
  const c = draft(), [a,b] = roomWalks(c);
  [a.slot,b.slot] = [b.slot,a.slot];
  const load = project(c);
  assert.notEqual(load('gallery/interactive.js'),read('gallery/interactive.js'));
  assert.equal(checkGallery(c,load).room,roomWalks(c).length);
});

for (const [name, damage, error] of [
  ['renumbered print', c=>c.prints[0].id=100, /permanent print/],
  ['wrong print asset', c=>c.prints[0].asset=printPath(2), /gallery loader/],
  ['duplicate title', c=>c.prints[1].title=c.prints[0].title, /duplicate.*title/],
  ['missing placement', c=>c.walls[0].ids.pop(), /not hung/],
  ['double placement', c=>c.walls[0].ids.push(roomWalks(c)[0].print), /twice/],
  ['outside atlas', c=>c.prints[0].tile[0]=c.atlas.width, /outside/],
  ['overlapping tiles', c=>c.prints[0].tile=c.prints[1].tile, /Overlapping/],
  ['wrong room capacity', c=>roomWalks(c)[0].slot=2, /geometry/],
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
  assert.equal(result.main+result.room,base.prints.length);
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
