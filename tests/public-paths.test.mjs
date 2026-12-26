import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { publishPaths, writeSitemap } from '../.github/cloudflare/paths.mjs';
import { walks } from '../.github/cloudflare/routes.mjs';

test('both Rome entrances share scripts, maps and styles at their published paths', async t => {
  // Stage the real entry pages and styles, without copying any image packs.
  const root = await mkdtemp(join(tmpdir(),'photowalk-paths-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const stage = file => copyFile(new URL('../'+file,import.meta.url),join(root,file));
  const read = file => readFile(join(root,file),'utf8');
  for (const id of Object.keys(walks)) {
    await mkdir(join(root,'3d',id),{recursive:true});
    await stage('3d/'+id+'/index.html');
    await stage('3d/'+id+'/walk.css');
  }
  for (const file of ['index.html','3d/index.html','3d/registry.js']) await stage(file);
  await publishPaths(root);
  await writeSitemap(root);
  const sitemap = await read('sitemap.xml');
  const window = {};
  runInNewContext(await read('3d/registry.js'),{window});
  for (const id of ['arches-after-dark','colosseum-at-blue-hour']) {
    const slug = id.replaceAll('-','');
    assert.equal(window.walkPaths[id],slug);
    assert.ok(window.exhibits.some(entry=>entry.id===id));
    assert.ok(sitemap.includes('/3d/'+slug+'/</loc>'));
    assert.ok(!sitemap.includes('/3d/'+id+'/'));
    const html = await read('3d/'+slug+'/index.html');
    assert.deepEqual([...html.matchAll(/<meta name="walk-id" content="([^"]+)"/g)].map(m=>m[1]),[id]);
    assert.match(html,/registry\.js\?v=[\d.]+&rev=paths2/);
    assert.ok(html.includes('../thumbs/'+id+'.webp'));
    assert.ok(html.includes('../archesafterdark/assets/arch-maps.js?'));
    assert.ok(html.includes('../archesafterdark/passage.js?'));
    assert.doesNotMatch(html,/\.\.\/(arches-after-dark|colosseum-at-blue-hour)\//);
    assert.ok((await read('3d/'+slug+'/walk.css')).includes('../archesafterdark/passage.css?'));
  }
});
