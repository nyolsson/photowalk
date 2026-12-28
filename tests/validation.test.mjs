import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { catalogPath, printPath } from '../scripts/catalog-core.mjs';
import { read, root } from '../scripts/catalog.mjs';
import { checkGallery } from '../scripts/check-gallery.mjs';
import { checkPage, checkPrint, inventory, validate } from '../scripts/validate.mjs';

const catalog = JSON.parse(read(catalogPath));
const paths = inventory(root);
function replaceIn(path, before, after) {
  const source = read(path);
  assert(source.includes(before), 'Update the test fixture in '+path);
  return file => file === path ? source.replace(before,after) : read(file);
}

test('shared editorial defaults must be readable by both views', () => {
  const file = 'gallery/editorial.js';
  assert.throws(()=>checkGallery(catalog,replaceIn(file,'"captions":','captions:')),
    /Invalid JSON in gallery\/editorial/);
  assert.throws(()=>checkGallery(catalog,replaceIn(file,'"1": "Vatican','"0": "Vatican')),
    /Unknown editorial print 0/);
  assert.throws(()=>checkGallery(catalog,replaceIn(file,'"Vatican City 2025"','"<>"')),
    /Invalid default caption for print 1/);
  assert.throws(()=>checkGallery(catalog,replaceIn(file,'"story":"Follow the handrail','"story":false,"other":"Follow the rail')),
    /Invalid print notes for print 1/);
});

test('a broken dynamic thumbnail path fails even when the original files still exist', () => {
  const load = replaceIn('3d/index.html', "'thumbs/'+id", "'wrong/'+id");
  assert.throws(()=>checkGallery(catalog,load), /Walk thumbnail/);
});

test('a broken file-only walk route fails independently of the web route', () => {
  const load = replaceIn('3d/index.html', "disk?'index.html'", "disk?'missing.html'");
  assert.throws(()=>checkGallery(catalog,load), /Walk directory link/);
});

test('the opening camera must face the gear in the Study', () => {
  const load = replaceIn('gallery/museum.js','frameRoom(3);','frameRoom(3); yaw = Math.PI;');
  assert.throws(()=>checkGallery(catalog,load), /Opening sightline/);
});

test('each distributed walk shortcut must glide to its own print', () => {
  const load = replaceIn('gallery/museum.js','approach(p.slot, true);','approach(65, true);');
  assert.throws(()=>checkGallery(catalog,load), /Approach to print/);
});

test('the Index keeps the walk shortcuts in wall order', () => {
  const load = replaceIn('gallery/museum.js', 'for (const p of mainWalks)', 'for (const p of mainWalks.reverse())');
  assert.throws(()=>checkGallery(catalog,load), /Index walk order/);
});

test('the Index links to the full walk directory', () => {
  const load = replaceIn('index.html', 'href="3d/index.html"', 'href="index.html"');
  assert.throws(()=>checkGallery(catalog,load), /Index walk directory link/);
});

test('a map shortcut must arrive at the room named on its button', () => {
  const load = replaceIn('gallery/museum.js', 'mapRoom(id,east,farRight);', 'mapRoom(3,east,farRight);');
  assert.throws(()=>checkGallery(catalog,load), /Map destination/);
});

test('an Index click must open the same print that its button displays', () => {
  const load = replaceIn('gallery/museum.js', 'row.onclick = ()=>showPhoto(p.id)', 'row.onclick = ()=>showPhoto(0)');
  assert.throws(()=>checkGallery(catalog,load), /Index button/);
});

test('Pantheon requires the renderer import even with its module preloaded', () => {
  const page = '3d/pantheon/index.html';
  const missing = replaceIn(page, "import('./spark-walk.js", "import('./missing.js");
  assert.throws(()=>checkPage(page,missing(page),paths),/missing\.js/);
  const preloadOnly = replaceIn(page, "import('./spark-walk.js", "Promise.resolve('./spark-walk.js");
  assert.throws(()=>checkPage(page,preloadOnly(page),paths),/missing dynamic import/);
});

test('living prints use existing, unique print numbers and canonical film paths outside walks', () => {
  const collection = {prints:[{id:1},{id:2},{id:3}],walks:[{print:2}]};
  const film = 'gallery/motion/01-first-light.mp4', other = 'gallery/motion/03-fog.mp4';
  const player = 'gallery/living-prints.js', museum = 'gallery/museum.js';
  const script = path => '<script src="'+path+'?v=1"></script>';
  const scripts = script(player)+script(museum);
  const video = (id,src) => '<video data-print="'+id+'" src="'+src+'"></video>';
  const template = entries => '<template id="livingPrints">'+entries+'</template>';
  const check = (html,assets) => checkPage('index.html',html,new Set([player,museum,...assets]),collection);
  const entry = video(1,film);
  check(template('')+scripts,[]);
  check(template(entry+video(3,other))+scripts,[film,other]);
  assert.throws(()=>check(scripts,[]),/one #livingPrints template/);
  assert.throws(()=>check(template('')+template('')+scripts,[]),/one #livingPrints template/);
  assert.throws(()=>check(template(entry+entry)+scripts,[film]),/Duplicate living print/);
  assert.throws(()=>check(template(video(4,film))+scripts,[film]),/Unknown living print/);
  assert.throws(()=>check(template(video(2,film))+scripts,[film]),/already has a walk/);
  for (const path of [other,'/'+film,'./'+film,film+'?v=2','gallery/motion/01-bad--slug.mp4']) {
    assert.throws(()=>check(template(video(1,path))+scripts,[path.split('?')[0],film]),/Invalid film path/);
  }
  assert.throws(()=>check(template(entry)+scripts,[]),/missing or incorrect capitalization/);
  assert.throws(()=>check(template('<!--'+entry+'-->')+scripts,[film]),/Orphan film/);
  assert.throws(()=>check(scripts+template(entry),[film]),/loading order/);
  assert.throws(()=>check(template(entry)+script(museum)+script(player),[film]),/loading order/);
  assert.throws(()=>check(template(entry)+script(museum),[film]),/living-prints\.js/);
});

test('Pantheon disk branch requests print 42 and offers the online walk without starting a renderer', async () => {
  const html = read('3d/pantheon/index.html');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(([,body])=>body.includes('spark-walk.js'))[1];
  const requests = [], print = catalog.walks.find(w=>w.id==='pantheon').print;
  let link, displayed;
  const nodes = {dock:{replaceChildren:a=>link=a},cover:{style:{}}};
  const document = {body:{classList:{remove(){}}},head:{append:tag=>requests.push(tag)},
    getElementById:id=>nodes[id],createElement:tag=>({tag,style:{},remove(){}}),
    documentElement:{classList:{toggle(){}}},
    currentScript:{src:'file:///museum/gallery/art.js',dataset:{print:html.match(/data-print="(\d+)"/)[1]}}};
  const window = {document,addEventListener(){}};
  const context = {window,parent:window,document,URL,location:{protocol:'file:'},WalkMaps:{showPrint:value=>displayed=value}};
  runInNewContext(read('gallery/art.js'),context);
  runInNewContext(read('portals/inside.js'),context);
  runInNewContext(script,{...context,MuseumVisit:window.MuseumVisit});
  assert.equal(link.tag,'a');
  assert.equal(link.href,'https://nathanolsson.com/3d/pantheon/');
  assert.deepEqual(requests.map(tag=>tag.src),['file:///museum/'+printPath(print)]);
  window.MuseumArt.store(print,'pantheon');
  requests[0].onload();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(displayed,'pantheon');
});

test('the public tree excludes retired Pantheon packs and preserves the shared Three.js license', () => {
  for (const name of ['walk.js','textures.js','vehicles.js']) {
    const files = new Set(paths).add('3d/pantheon/'+name);
    assert.throws(()=>validate({files}),/Retired Pantheon offline asset/);
  }
  const files = new Set(paths);
  assert(files.delete('vendor/THREE-LICENSE.txt'));
  assert.throws(()=>validate({files}),/THREE-LICENSE\.txt/);
});

test('walk entry and background scripts resolve the active scene modules', () => {
  for (const path of ['3d/the-keyhole/bank-worker.js','3d/pantheon/splats/layer.js','3d/pantheon/vehicles-scene.js','portals/splats/vista.js']) {
    const files = new Set(paths);
    assert(files.delete(path));
    assert.throws(()=>validate({files}),error=>error.message.includes(path));
  }
});

test('a truncated AVIF with valid base64 and dimensions fails', () => {
  const source = read(printPath(1));
  const truncated = source.replace(/(base64,[A-Za-z0-9+/]+)[A-Za-z0-9+/=]{4}"/,'$1"');
  assert.notEqual(source,truncated);
  assert.throws(()=>checkPrint(catalog.prints[0],truncated), /incomplete AVIF/);
});
