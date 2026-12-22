import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalogPath, generatedFiles } from '../scripts/catalog-core.mjs';
import { read, root } from '../scripts/catalog.mjs';
import { planWalk } from '../scripts/new-walk.mjs';
import { inventory, validate } from '../scripts/validate.mjs';

const base = JSON.parse(read(catalogPath));
const photo = base.prints.find(p => !base.walks.some(w => w.print === p.id));
const thumb = readFileSync(join(root,'3d/thumbs/'+base.walks[0].id+'.webp'));
const input = {print:photo.id,id:'fixture-new-walk',thumb};

test('the starter adds a doorway without changing the number of prints or the room order', () => {
  const catalog = structuredClone(base);
  catalog.prints[photo.id-1].title = 'Walk <one> & "two"';
  const before = {...generatedFiles(catalog,read),[catalogPath]:JSON.stringify(catalog)};
  const output = planWalk({...input,load:file => before[file] ?? read(file)});
  const next = JSON.parse(output[catalogPath]);
  assert.deepEqual(next.walls,base.walls);
  assert.deepEqual(next.prints,catalog.prints);
  assert.deepEqual(next.walks.at(-1),{id:input.id,print:photo.id,area:7+base.walks.length});
  assert(output['portals/activity.js'].includes("'"+input.id+"': "+photo.id));
  assert(output['.github/cloudflare/counts.mjs'].includes(','+photo.id+'];'));
  for (const file of ['index.html', ...next.walks.map(w => '3d/'+w.id+'/index.html')]) {
    assert(output[file].includes('portals/activity.js?v=4.'+next.walks.length+'"'),file);
  }
  const files = inventory(root);
  for (const file of Object.keys(output)) if (file.startsWith('3d/')) files.add(file);
  const result = validate({files,
    load:file => output[file] ?? before[file] ?? read(file),
    binary:file => output[file] ?? readFileSync(join(root,file))
  });
  assert.equal(result.walks,base.walks.length+1);
  assert.equal(result.slides,base.prints.length);
  assert(result.warnings.some(s => s.includes(input.id) && s.includes('demonstration')));
});

test('the starter refuses a second walk on a linked print or a reused slug', () => {
  assert.throws(()=>planWalk({...input,print:base.walks[0].print}),/already has a walk/);
  assert.throws(()=>planWalk({...input,id:base.walks[0].id}),/already has a walk/);
});

test('the starter rejects path traversal, invalid thumbnails and stale data', () => {
  assert.throws(()=>planWalk({...input,id:'../outside'}),/slug/);
  assert.throws(()=>planWalk({...input,thumb:Buffer.from('invalid')}),/WebP/);
  assert.throws(()=>planWalk({...input,load:name=>name==='3d/registry.js'?'':read(name)}),/Reconcile/);
});
