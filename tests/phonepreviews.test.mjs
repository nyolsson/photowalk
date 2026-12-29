import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { preview } from '../.github/phonepreviews/worker.mjs';
import { walks } from '../.github/cloudflare/routes.mjs';

const sha = '1234567890'.repeat(4);
const repo = 'nyolsson/photowalk';
const origin = 'https://phonepreviews.nyolsson.workers.dev';
const url = origin + '/12/' + sha.slice(0, 10) + '/';

function setup(ref = 'feature/phonepreviews', video) {
  const pr = { state: 'open', base: { ref: 'main' }, head: { sha, ref, repo: { full_name: repo } } };
  const hits = [], entries = new Map();
  const cache = {
    match: key => entries.get(key)?.clone(),
    put: (key, value) => entries.set(key, value)
  };
  const send = async (target, options) => {
    hits.push({ target, options });
    assert.equal(options.redirect, 'manual');
    if (target === 'https://api.github.com/repos/' + repo + '/pulls/12') return Response.json(pr);
    assert(target.startsWith('https://raw.githubusercontent.com/' + repo + '/' + pr.head.sha + '/'));
    if (options.headers.Range && video) return video();
    if (options.headers.Range) return new Response('xx', {status:206, headers:{'Content-Range':'bytes 0-1/500'}});
    return new Response(options.method === 'HEAD' ? null : 'content', {headers: {'Content-Length':'7'}});
  };
  const get = (path, headers = {}, method = 'GET') => preview(new Request(new URL(path, url), {
    method, headers: { 'User-Agent': 'Mobile Safari', ...headers }
  }), cache, send);
  return { pr, hits, get, entries };
}

test('preview uses the open PR head, isolates pushes and expires with the PR', async () => {
  const { get, hits, entries, pr } = setup();
  const res = await get('./?test=1', { Authorization: 'private', Cookie: 'private' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('X-Photowalk-Revision'), sha);
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/);
  assert.equal(hits[1].target, 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/index.html');
  for (const {options} of hits) assert(!JSON.stringify(options).includes('private'));
  assert.equal((await get('gallery/museum.js?v=1')).headers.get('Content-Type'), 'text/javascript');
  assert.equal(hits.length, 3);
  assert.equal([...entries.values()][0].headers.get('Cache-Control'), 'public, max-age=120');
  pr.head.sha = 'b'.repeat(40);
  assert.equal((await get('/12/bbbbbbbbbb/')).status, 200);
  entries.clear();
  assert.equal((await get('./')).status, 409);
  pr.state = 'closed';
  assert.equal((await get('/12/bbbbbbbbbb/')).status, 404);
});

test('rejects forks, unrelated branches, other bases and stale revisions', async () => {
  for (const ref of ['fix/menu', 'optimizations/fps', 'feature/phonepreviews']) {
    assert.equal((await setup(ref).get('./')).status, 200);
  }
  for (const ref of ['main', 'other/release', 'feature/wrong-name']) {
    assert.equal((await setup(ref).get('./')).status, 404);
  }
  const {get, pr} = setup();
  pr.head.repo.full_name = 'someone/photowalk';
  assert.equal((await get('./')).status, 404);
  pr.head.repo.full_name = repo;
  pr.base.ref = 'other';
  assert.equal((await get('./')).status, 404);
});

test('preview refuses authoring files, source photos, counters and crawlers before any fetch', async () => {
  const {get, hits} = setup();
  for (const path of ['counts', 'content/catalog.json', 'tests/test.js', 'gallery/.env', 'gallery/raw.CR3',
    'gallery/sidecar.XMP', '3d/.git/config', '3d/%2e%2e/.github/worker.js', '3d/%2fsecret.js', 'vendor/file.exe']) {
    assert.equal((await get(path)).status, 404, path);
  }
  assert.equal((await get('./', {}, 'POST')).status, 405);
  assert.equal((await get('gallery/prints/01.js', {'User-Agent':'GPTBot'})).status, 403);
  assert.equal((await get('gallery/museum.js', {'Service-Worker':'script'})).status, 403);
  assert.match(await (await get('/robots.txt')).text(), /Disallow: \//);
  assert.equal(hits.length, 0);
});

test('serve current public files, short walk links, registry, and mobile video ranges', async () => {
  const { get, hits } = setup();
  for (const folder of ['3d', 'gallery', 'portals', 'vendor']) {
    for (const file of readdirSync(folder, {recursive:true, withFileTypes:true})) {
      if (!file.isFile() || file.name.startsWith('.')) continue;
      const path = file.parentPath + '/' + file.name;
      assert.equal((await get(path, {}, 'HEAD')).status, 200, path);
      assert(hits.at(-1).target.endsWith('/' + path), path);
    }
  }
  const js = await (await get('3d/registry.js')).text();
  for (const [folder, slug] of Object.entries(walks)) {
    assert(js.includes(JSON.stringify(slug)));
    assert.equal((await get('3d/' + slug + '/')).status, 200);
    assert(hits.at(-1).target.endsWith('/3d/' + folder + '/index.html'));
  }
  const movie = await get('gallery/motion/50-meadow.mp4', {Range:'bytes=0-1'});
  assert.equal(movie.status, 206);
  assert.equal(movie.headers.get('Content-Range'), 'bytes 0-1/500');
  assert(readFileSync('portals/activity.js', 'utf8').includes('includes(location.origin)'));
});

test('Safari can probe and seek even if the preview source sends the entire film', async () => {
  const path = 'gallery/motion/50-meadow.mp4';
  const {get} = setup('fix/video', () => new Response('123456789', {headers:{'Content-Length':'9'}}));
  const first = await get(path, {Range:'bytes=0-1'});
  assert.equal(first.status, 206);
  assert.equal(first.headers.get('Content-Range'), 'bytes 0-1/9');
  assert.equal(await first.text(), '12');
  assert.equal(await (await get(path, {Range:'bytes=-3'})).text(), '789');
  const invalid = setup('fix/video', () => new Response(null, {status:416, headers:{'Content-Range':'bytes */9'}}));
  const outside = await invalid.get(path, {Range:'bytes=10-'});
  assert.equal(outside.status, 416);
  assert.equal(outside.headers.get('Content-Range'), 'bytes */9');
  const registry = await get('3d/registry.js', {}, 'HEAD');
  assert.equal(registry.headers.get('Content-Length'), null);
  assert.equal(registry.body, null);
});
