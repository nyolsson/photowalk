import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { crawlers } from './requests.mjs';

const request = (path, agent) => new Request('https://example.com' + path, {
  headers: { 'User-Agent': agent }
});

test('the published policy agrees with the collection filter', async () => {
  const policy = await (await worker.fetch(request('/robots.txt', 'GPTBot'))).text();
  for (const agent of crawlers) {
    assert.ok(policy.includes('User-agent: ' + agent + '\n'));
    const response = await worker.fetch(request('/gallery/prints/30.js', 'Mozilla/5.0 (compatible; ' + agent.toLowerCase() + '/1.2)'));
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('visitors, normal search, link previews and ChatGPT users reach static assets', async () => {
  const env = { ASSETS: { fetch: req => req } };
  for (const agent of ['Mozilla/5.0 (iPhone)', 'Googlebot', 'Bingbot', 'Applebot', 'facebookexternalhit', 'ChatGPT-User/1.0']) {
    const req = request('/experiences/pantheon/textures.js?v=1', agent);
    assert.equal(await worker.fetch(req, env), req);
  }
});

test('a burst of print requests leaves navigation and previews available', async () => {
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
  assert.equal((await open('/experiences/pantheon/textures.js')).status, 200);
});
