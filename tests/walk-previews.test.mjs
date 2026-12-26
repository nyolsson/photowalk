import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/catalog.mjs';

const arches = 'arches-after-dark', blue = 'colosseum-at-blue-hour';
const entry = id => '3d/'+id+'/assets/entry.js';

// Only supply the Rome thumbnails. Reading an unrelated texture pack or
// requiring Sharp for these two lossless copies must fail this fixture.
async function fixture(t) {
  const cwd = await mkdtemp(join(tmpdir(),'photowalk-previews-'));
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  const file = path => join(cwd,path);
  await mkdir(file('content'));
  await copyFile(join(root,'content/catalog.json'),file('content/catalog.json'));
  await mkdir(file('3d/thumbs'),{recursive:true});
  for (const id of [arches,blue]) {
    const thumb = '3d/thumbs/'+id+'.webp';
    await copyFile(join(root,thumb),file(thumb));
    await mkdir(file('3d/'+id+'/assets'),{recursive:true});
    await writeFile(file(entry(id)),'stale');
  }
  const run = (...ids) => spawnSync(process.execPath,[join(root,'.github/walk-previews.cjs'),...ids],{cwd,encoding:'utf8'});
  return {run,output:id=>file(entry(id))};
}

test('named previews preserve the exact paired thumbnails and skip identical outputs', async t => {
  const {run,output} = await fixture(t);
  const single = run(arches);
  assert.equal(single.status,0,single.stderr);
  assert((await readFile(output(blue),'utf8')) === 'stale','Unselected partner changed');
  const past = new Date('2001-01-01T00:00:00Z');
  await utimes(output(arches),past,past);
  const paired = run(arches,blue);
  assert.equal(paired.status,0,paired.stderr);
  assert.equal((await stat(output(arches))).mtimeMs,past.getTime());
  for (const id of [arches,blue]) {
    const expected = await readFile(join(root,entry(id)));
    assert((await readFile(output(id))).equals(expected),id+' entry differs from the approved pair');
  }
});

test('a bad selector after a valid ID stops the batch before any output changes', async t => {
  const {run,output} = await fixture(t);
  for (const invalid of ['','../outside','--all','unknown-fixture-walk','archesafterdark']) {
    const result = run(arches,invalid);
    assert.equal(result.status,1,result.stderr);
    assert.match(result.stderr,/Unknown walk ID/);
    assert((await readFile(output(arches),'utf8')) === 'stale','A valid target changed before all IDs were checked');
  }
});
