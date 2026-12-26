import test from 'node:test';
import assert from 'node:assert/strict';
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

test('a broken dynamic thumbnail path fails even when the original files still exist', () => {
  const load = replaceIn('3d/index.html', "'thumbs/'+id", "'wrong/'+id");
  assert.throws(()=>checkGallery(catalog,load), /Walk thumbnail/);
});

test('a broken file-only walk route fails independently of the web route', () => {
  const load = replaceIn('3d/index.html', "disk?'index.html'", "disk?'missing.html'");
  assert.throws(()=>checkGallery(catalog,load), /Walk directory link/);
});

test('the opening camera must face the doorway from In Passing', () => {
  const load = replaceIn('gallery/museum.js','yaw = Math.atan2(interactive.x0-x,z-interactive.z0)','yaw = 0');
  assert.throws(()=>checkGallery(catalog,load), /Opening sightline/);
});

test('a side-bay shortcut must glide to its own print', () => {
  const load = replaceIn('gallery/museum.js','if (inGallery()) approach(p.slot, true)',
    'if (inGallery()) approach(interactive.prints[0].slot, true)');
  assert.throws(()=>checkGallery(catalog,load), /Approach to print/);
});

test('the Index keeps the main-wall walk shortcuts after the six side bays in wall order', () => {
  const load = replaceIn('gallery/museum.js', '...interactive.prints, ...mainWalks', '...interactive.prints');
  assert.throws(()=>checkGallery(catalog,load), /Index walk order/);
});

test('the Index links to the full walk directory', () => {
  const load = replaceIn('index.html', 'href="3d/index.html"', 'href="index.html"');
  assert.throws(()=>checkGallery(catalog,load), /Index walk directory link/);
});

test('a map shortcut must arrive at the room named on its button', () => {
  const load = replaceIn('gallery/museum.js', 'mapRoom(id,east);', 'mapRoom(3,east);');
  assert.throws(()=>checkGallery(catalog,load), /Map destination/);
});

test('an Index click must open the same print that its button displays', () => {
  const load = replaceIn('gallery/museum.js', 'row.onclick = ()=>showPhoto(p.id)', 'row.onclick = ()=>showPhoto(0)');
  assert.throws(()=>checkGallery(catalog,load), /Index button/);
});

test('walk entry and background scripts resolve local modules and fallback files', () => {
  const page = '3d/pantheon/index.html';
  const fallback = replaceIn(page, 'vehicles.js?v=', 'missing.js?v=');
  assert.throws(()=>checkPage(page,fallback(page),paths),/missing\.js/);
  for (const path of ['3d/the-keyhole/bank-worker.js','3d/pantheon/splats/layer.js','portals/splats/vista.js']) {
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
