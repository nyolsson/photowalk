import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { crawlers } from './requests.mjs';
import { walkAreas } from './counts.mjs';

const request = (path, agent) => new Request('https://example.com' + path, {
  headers: { 'User-Agent': agent }
});

test('the published policy agrees with the collection filter', async () => {
  const policy = await (await worker.fetch(request('/robots.txt', 'GPTBot'))).text();
  assert.ok(policy.split('\n').includes('Sitemap: https://nathanolsson.com/sitemap.xml'));
  assert.match(policy, /User-agent: \*\nContent-Signal: search=yes, ai-train=no, ai-input=no\nAllow: \//);
  const denied = policy.split('\n\n')[0];
  assert.ok(denied.endsWith('Disallow: /'));
  assert.ok(denied.includes('User-agent: GPTBot\n'));
  assert.equal((await worker.fetch(request('/', 'GPTBot'))).status, 403);
  for (const agent of ['GPTBot', 'ChatGPT-User', 'Claude-User', 'Perplexity-User', 'meta-externalfetcher']) {
    assert.ok(crawlers.includes(agent));
    for (const path of ['/gallery/prints/30.js', '/3d/thumbs/beyond-the-parapet.webp', '/3d/parapet/assets/entry.js']) {
      assert.equal((await worker.fetch(request(path, agent + '/1.0'))).status, 403);
    }
  }
  assert.ok(policy.includes('Disallow: /gallery/prints/'));
  for (const agent of crawlers) {
    const response = await worker.fetch(request('/gallery/prints/30.js', 'Mozilla/5.0 (compatible; ' + agent.toLowerCase() + '/1.2)'));
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('visitors, normal search, and link previews reach static assets', async () => {
  const env = { ASSETS: { fetch: req => req } };
  for (const agent of ['Mozilla/5.0 (iPhone)', 'Googlebot', 'Bingbot', 'Applebot', 'facebookexternalhit', 'ChatGPT-User', 'OAI-SearchBot', 'Claude-SearchBot']) {
    const req = request('/', agent);
    assert.equal(await worker.fetch(req, env), req);
  }
});

test('search and social bots cannot fetch photos or films, but visitors can', async () => {
  const env = { ASSETS: { fetch: req => req } };
  const policy = await (await worker.fetch(request('/robots.txt', 'Googlebot'))).text();
  for (const path of ['/gallery/materials.js', '/gallery/wall-materials.js', '/gallery/wall-detail.json', '/gallery/light-afterlight.js', '/gallery/foyer-photos.js',
    '/gallery/foyer-art.js', '/gallery/mural-detail.json', '/gallery/splash/01.avif', '/gallery/motion/01.mp4', '/3d/pantheon/assets/cars.webp',
    '/gallery/prints/01.js', '/3d/parapet/textures.js', '/3d/keyhole/assets/entry.js', '/3d/thumbs/a.webp']) {
    assert.ok(policy.split('\n').some(line => line.startsWith('Disallow: /') && line.length > 11 &&
      new RegExp('^' + line.slice(10).replace('*', '[^/]+')).test(path)));
    for (const agent of ['Googlebot-Image', 'Googlebot-Video', 'Bingbot', 'facebookexternalhit', 'ChatGPT-User', 'ExampleSpider']) {
      assert.equal((await worker.fetch(request(path + '?v=1', agent), env)).status, 403);
    }
    const req = request(path, 'Mozilla/5.0');
    assert.equal(await worker.fetch(req, env), req);
  }
});

test('gallery editions get compact materials while Studio keeps the original source', async () => {
  const env = { ASSETS: { fetch: req => req } };
  const bare = new Request('https://example.com/gallery/materials.js');
  assert.equal(await worker.fetch(bare, env), bare);
  for (const query of ['?v=1', '?v=edition-73&rev=6', '?rev=7&v=edition-74']) {
    const req = request('/gallery/materials.js' + query, 'Mozilla/5.0');
    req.headers.set('If-None-Match', '"previous"');
    const asset = await worker.fetch(req, env);
    assert.equal(asset.url, 'https://example.com/gallery/wall-materials.js' + query);
    assert.equal(asset.headers.get('If-None-Match'), '"previous"');
  }
});

test('Studio service reads work while anonymous edge requests are denied', async () => {
  const env = { ASSETS: { fetch: req => req } };
  for (const path of ['/gallery/materials.js', '/gallery/prints/01.js', '/gallery/motion/01.mp4', '/gallery/foyer-photos.js', '/gallery/foyer-art.js']) {
    const req = new Request('https://nathanolsson.com' + path);
    assert.equal(await worker.fetch(req, env), req);
    const edge = new Request(req, {headers: {'CF-Connecting-IP': '192.0.2.1'}});
    assert.equal((await worker.fetch(edge, env)).status, 403);
  }
});

function filmRequest(range) {
  const req = request('/gallery/motion/01.mp4?v=2', 'Mozilla/5.0 (iPhone)');
  req.headers.set('CF-Connecting-IP', '192.0.2.10');
  req.headers.set('Range', range);
  return req;
}

test('Safari receives two bytes without reading the entire film or spending the print allowance', async () => {
  let reads = 0, cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      controller.enqueue(Uint8Array.of(0, 255, 1, 2));
      if (++reads === 100) controller.close();
    },
    cancel() { cancelled = true; }
  });
  const env = { ASSETS: { fetch: () => new Response(body, { headers: {
    'Content-Type': 'video/mp4', 'Content-Length': '400', ETag: '"film"'
  } }) } };
  const res = await worker.fetch(filmRequest('bytes=0-1'), env);
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('Content-Type'), 'video/mp4');
  assert.equal(res.headers.get('ETag'), '"film"');
  assert.equal(res.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(res.headers.get('Content-Range'), 'bytes 0-1/400');
  assert.equal(res.headers.get('Content-Length'), '2');
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), Uint8Array.of(0, 255));
  await new Promise(resolve => setImmediate(resolve)); // Upstream cancellation follows downstream completion.
  assert.ok(cancelled && reads < 100);
});

test('film seeks span chunks, handle suffixes and work when the asset has no length header', async () => {
  for (const headers of [{ 'Content-Length': '10' }, {}]) {
    const env = { ASSETS: { fetch: () => new Response(new ReadableStream({
      start(controller) {
        for (const text of ['012', '345', '6789']) controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      }
    }), { headers }) } };
    for (const [range, expected, text] of [
      ['0-', '0-9', '0123456789'], ['2-7', '2-7', '234567'], ['8-99', '8-9', '89'],
      ['4-', '4-9', '456789'], ['-3', '7-9', '789'], ['-20', '0-9', '0123456789']
    ]) {
      const res = await worker.fetch(filmRequest('bytes=' + range), env);
      assert.equal(res.status, 206);
      assert.equal(res.headers.get('Content-Range'), 'bytes ' + expected + '/10');
      assert.equal(res.headers.get('Content-Length'), String(text.length));
      assert.equal(await res.text(), text);
    }
    for (const range of ['10-', '9-2', '-0']) {
      const res = await worker.fetch(filmRequest('bytes=' + range), env);
      assert.equal(res.status, 416);
      assert.equal(res.headers.get('Content-Range'), 'bytes */10');
      assert.equal(res.body, null);
    }
  }
});

test('film ranges respect crawler rules, upstream responses and If-Range validators', async () => {
  const blocked = filmRequest('bytes=0-1');
  blocked.headers.set('User-Agent', 'Googlebot-Video');
  assert.equal((await worker.fetch(blocked)).status, 403);
  const req = filmRequest('bytes=0-1');
  const full = new Response('film', { headers: { ETag: '"v2"' } });
  const env = { ASSETS: { fetch: () => full } };
  const other = new Request('https://example.com/gallery/collection.js', req);
  for (const skipped of [other, new Request(req, { method: 'HEAD' }), filmRequest('bytes=0-1,3-4'),
    filmRequest('bytes=-'), filmRequest('invalid')]) {
    assert.equal(await worker.fetch(skipped, env), full);
  }
  for (const response of [new Response('fi', { status: 206 }), new Response(null, { status: 404 })]) {
    assert.equal(await worker.fetch(req, { ASSETS: { fetch: () => response } }), response);
  }
  req.headers.set('If-Range', '"v1"');
  assert.equal(await worker.fetch(req, env), full);
  req.headers.set('If-Range', '"v2"');
  assert.equal(await (await worker.fetch(req, env)).text(), 'fi');
});

test('a burst of print requests leaves navigation, previews and films available', async () => {
  const counts = new Map();
  const env = {
    ASSETS: { fetch: () => new Response('ok') },
    PRINT_BURST: { async limit({ key }) {
      counts.set(key, (counts.get(key) || 0) + 1);
      return { success: counts.get(key) <= 1 };
    } }
  };
  function open(path, address = '192.0.2.10') {
    const req = request(path, 'Mozilla/5.0 (iPhone)');
    req.headers.set('CF-Connecting-IP', address);
    return worker.fetch(req, env);
  }
  assert.equal((await open('/gallery/prints/01.js')).status, 200);
  const throttled = await open('/gallery/prints/02.js?v=4');
  assert.equal(throttled.status, 429);
  assert.equal(throttled.headers.get('Retry-After'), '10');
  assert.equal((await open('/gallery/prints/02.js', '192.0.2.11')).status, 200);
  assert.equal((await open('/')).status, 200);
  assert.equal((await open('/gallery/collection.js')).status, 200);
  assert.equal((await open('/gallery/motion/01.mp4')).status, 200);
  assert.equal((await open('/gallery/splash/01.avif')).status, 200);
  assert.equal((await open('/gallery/foyer-photos.js?v=4')).status, 200);
  assert.equal((await open('/gallery/foyer-art.js?v=2')).status, 200);
  assert.equal((await open('/3d/pantheon/assets/print.jpg')).status, 200);
});

test('counts are write-only, same-origin, limited to aggregate counters', async () => {
  const received = [];
  const env = {COUNT_BURST:{limit:async () => ({ success: true })}};
  const ctx = {exports:{GalleryCounts:{getByName(name) {
    assert.equal(name, 'portfolio');
    return {add(rows) { received.push(rows); }};
  }}}};
  const site = 'https://nathanolsson.com';
  const batch = [['view', 18, 1], ['stop', 850, 3], ['menu', 180, 1], ['hold', 183, 2], ['path', 34, 3],
    ['area',13,1], ['time',13,19], ['exit',13,1], ['path',172,1], ['path',185,1], ['menu',664,1]];
  function send(rows, headers = {}, host = site) {
    return worker.fetch(new Request(host + '/counts', {
      method:'POST', body:JSON.stringify(rows),
      headers:{ Origin:host, 'Content-Type':'application/json', 'X-Portfolio':'1', ...headers }
    }), env, ctx).then(r => r.status);
  }
  assert.equal((await worker.fetch(new Request(site + '/counts'), env, ctx)).status, 405);
  assert.equal(await send(batch), 204);
  assert.equal(await send(batch, {Origin:'https://other.example'}), 403);
  assert.equal(await send(batch, {}, 'https://studio.nathanolsson.com'), 403);
  assert.equal(await send(batch, {'X-Portfolio':''}), 403);
  assert.equal(await send(batch, {'Sec-GPC':'1'}), 204);
  assert.equal(await send(batch, {DNT:'1'}), 204);
  assert.equal(await send(batch, {'User-Agent':'OtherBot'}), 204);
  const count = 7 + walkAreas.length;
  for (const bad of [[], null, [['address','person',1]], [['area',count,1]], [['stop',960,1]],
    [['time',count,1]], [['exit',count,1]], [['path',count*count,1]], [['path',-1,1]],
    [['menu',189,1]], [['view',1,1,'extra']], [['open',1,-1]], [...batch,...batch]]) {
    assert.equal(await send(bad), 400);
  }
  assert.equal(await send('x'.repeat(4200)), 413);
  env.COUNT_BURST.limit = async () => ({ success: false });
  assert.equal(await send(batch), 429);
  assert.deepEqual(received, [batch]);
});

test('old addresses redirect once and keep queries and asset paths', async () => {
  const env = {ASSETS:{fetch:req=>req}};
  for (const [old, current] of [
    ['3d/the-keyhole','3d/keyhole/'], ['3d/beyond-the-parapet/','3d/parapet/'],
    ['3d/spanish-steps/index.html','3d/spanishsteps/'], ['3d/around-the-bend/','3d/bend/'],
    ['3d/the-golden-path/','3d/goldenpath/'], ['3d/split-decision/','3d/splitdecision/'],
    ['3d/the-keyhole/assets/entry.js','3d/keyhole/assets/entry.js'],
    ['3d/arches-after-dark/','3d/archesafterdark/'],
    ['3d/arches-after-dark/assets/arch-maps.js','3d/archesafterdark/assets/arch-maps.js'],
    ['3d/colosseum-at-blue-hour','3d/colosseumatbluehour/'],
    ['3d/colosseum-at-blue-hour/index.html','3d/colosseumatbluehour/'],
    ['3d/colosseum-at-blue-hour/walk.js','3d/colosseumatbluehour/walk.js'],
  ]) {
    const res = await worker.fetch(request('/'+old+'?v=1','Mozilla'),env);
    assert.equal(res.status,308);
    const next = request('/'+current+'?v=1','Mozilla');
    assert.equal(res.headers.get('location'),next.url);
    assert.equal(await worker.fetch(next,env),next);
  }
});
