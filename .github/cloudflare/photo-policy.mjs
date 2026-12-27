import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Identity icons and the studio illustration are the only non-photo rasters.
const graphics = new Set(['gallery/no-512.png', 'gallery/no-icon.png', 'gallery/no-touch.png', 'gallery/foyer-studio.js']);
// The first 32 unpadded characters represent at least 24 bytes of image data.
const inline = /data:image\/(?:avif|webp|jpe?g|png|gif);base64,[a-z0-9+/]{32}/i;

function containsPhoto(root, file) {
  if (graphics.has(file)) return false;
  if (/\.(avif|webp|jpe?g|png|gif|mp4)$/i.test(file)) return true;
  return /\.(m?js|html|css|json|svg|xml|txt)$/i.test(file) && inline.test(readFileSync(join(root, file), 'utf8'));
}

export async function checkPhotoPolicy(root, rules, handler) {
  assert(rules.every(r => /^\/[^*]*\*?$/.test(r)), 'Review Worker routing syntax');
  const routed = path => rules.some(r => r.endsWith('*') ? path.startsWith(r.slice(0,-1)) : path === r);
  const env = { ASSETS: { fetch: request => request } };
  const request = (path, agent) => new Request('https://museum.invalid' + path, { headers: { 'User-Agent': agent } });
  // Training agents are denied everywhere, so use an ordinary image crawler.
  const crawl = path => handler.fetch(request(path, 'Googlebot-Image'), env);
  assert(routed('/robots.txt'), 'Worker must serve /robots.txt');
  const robots = await crawl('/robots.txt');
  assert.equal(robots.status, 200, 'Worker must return /robots.txt');
  const groups = (await robots.text()).split(/^User-agent:[ \t]*\*[ \t]*$/im);
  const group = groups[1]?.split(/^User-agent:/im)[0];
  assert(groups.length === 2 && group && !/^Allow:[ \t]*\/\S/im.test(group), 'Review universal robots group');
  const denied = [...group.matchAll(/^Disallow:[ \t]*(\/\S+)/gim)].map(([, rule]) =>
    new RegExp('^' + rule.split('*').map(RegExp.escape).join('.*')));

  let checked = 0;
  for (const file of readdirSync(root, { recursive: true })) {
    if (!containsPhoto(root, file)) continue;
    const path = '/' + file;
    assert(routed(path), path + ' missing from runWorkerFirst');
    assert(denied.some(rule => rule.test(path)), path + ' missing from universal robots exclusions');
    const visitor = request(path, 'Mozilla/5.0');
    assert(await handler.fetch(visitor, env) === visitor, path + ' unavailable to visitors');
    assert.equal((await crawl(path)).status, 403, path + ' available to image crawlers');
    checked++;
  }
  assert(checked, 'No photographic assets found');
  return checked;
}
