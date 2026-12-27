import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkPhotoPolicy } from '../.github/cloudflare/photo-policy.mjs';
import worker from '../.github/cloudflare/requests.mjs';

const pack = '/gallery/foyer-photos.js';
const routes = ['/robots.txt', pack, '/3d/example/assets/*'];
const image = 'data:image/avif;base64,' + 'A'.repeat(32);

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'photowalk-policy-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'gallery'));
  writeFileSync(join(root, pack), image);
  return root;
}

test('checks direct and embedded photos, including wildcard routes, but skips graphics and tiny samples', async t => {
  const root = fixture(t);
  mkdirSync(join(root, '3d/example/assets'), { recursive: true });
  writeFileSync(join(root, '3d/example/assets/print.jpg'), '');
  writeFileSync(join(root, '3d/example/assets/scene.js'), image);
  writeFileSync(join(root, 'gallery/no-icon.png'), '');
  writeFileSync(join(root, 'gallery/foyer-studio.js'), image);
  writeFileSync(join(root, 'index.html'), image.slice(0, -1) + '=');
  assert.equal(await checkPhotoPolicy(root, routes, worker), 3);
});

test('display films require a protected Worker route', async t => {
  const root = fixture(t);
  mkdirSync(join(root, 'gallery/motion'));
  writeFileSync(join(root, 'gallery/motion/01.mp4'), '');
  await assert.rejects(checkPhotoPolicy(root, routes, worker), /01\.mp4 missing from runWorkerFirst/);
  assert.equal(await checkPhotoPolicy(root, [...routes, '/gallery/motion/*'], worker), 2);
});

test('a new pack needs both a Worker route and a universal robots exclusion', async t => {
  const root = fixture(t);
  const file = '/gallery/future.mjs';
  writeFileSync(join(root, file), image);
  await assert.rejects(checkPhotoPolicy(root, routes, worker), /future\.mjs missing from runWorkerFirst/);
  await assert.rejects(checkPhotoPolicy(root, [...routes, file], worker), /future\.mjs missing from universal robots/);
});

test('a routed pack with a robots exclusion must still reach visitors and deny image crawlers', async t => {
  const root = fixture(t);
  const override = fetch => ({
    fetch: (req, env) => new URL(req.url).pathname === pack ? fetch(req, env) : worker.fetch(req, env)
  });
  const denyAll = override(() => new Response(null, { status: 403 }));
  const allowAll = override((req, env) => env.ASSETS.fetch(req));
  await assert.rejects(checkPhotoPolicy(root, routes, denyAll), /foyer-photos\.js unavailable to visitors/);
  await assert.rejects(checkPhotoPolicy(root, routes, allowAll), /foyer-photos\.js available to image crawlers/);
});
