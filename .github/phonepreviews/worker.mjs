// A read-only window into one open PR. Never forward visitor credentials or
// execute server-side code from the branch. No production bindings.
import { crawlers, filmRange } from '../cloudflare/requests.mjs';
import { walks } from '../cloudflare/routes.mjs';

const repo = 'nyolsson/photowalk';
const folders = new Map(Object.entries(walks).map(([folder, slug]) => [slug, folder]));
const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript',
  css: 'text/css', json: 'application/json', bin: 'application/octet-stream',
  avif: 'image/avif', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  svg: 'image/svg+xml', mp4: 'video/mp4', txt: 'text/plain'
};
const bot = new RegExp(['bot', 'crawler', 'spider', 'scraper', 'curl/', 'wget/', 'python-requests',
  'headlesschrome', 'facebookexternalhit', ...crawlers].join('|'), 'i');
const policy = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive, noimageindex',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store'
};
const message = (status, body) => new Response(body, { status, headers: policy });

// Cache the authorized SHA for the burst of requests when the gallery opens.
// A new push gets a different URL and can be previewed immediately.
async function revision(origin, number, prefix, cache, send) {
  const key = origin + '/revision/' + number + '/' + prefix;
  const cached = await cache.match(key);
  if (cached) return cached.text();
  const res = await send('https://api.github.com/repos/' + repo + '/pulls/' + number, {
    headers: { 'User-Agent': 'PhotowalkPhonePreviews', Accept: 'application/vnd.github+json' },
    redirect: 'manual'
  });
  if (res.status === 404) return null;
  if (!res.ok) throw Error('GitHub lookup failed');
  const { state, head, base } = await res.json();
  if (state !== 'open' || base.ref !== 'main' || head.repo?.full_name !== repo ||
      !/^(feature|fix|optimizations)\/[a-z0-9]+$/.test(head.ref) || !/^[a-f0-9]{40}$/.test(head.sha)) return null;
  if (head.sha.startsWith(prefix)) {
    await cache.put(key, new Response(head.sha, { headers: { 'Cache-Control': 'public, max-age=120' } }));
  }
  return head.sha;
}

export async function preview(request, cache, send) {
  const { origin, pathname } = new URL(request.url);
  if (!['GET', 'HEAD'].includes(request.method)) return message(405, 'Read only');
  if (pathname === '/robots.txt') return message(200, 'User-agent: *\nDisallow: /\n');
  const agent = request.headers.get('User-Agent');
  if (!agent || bot.test(agent) || request.headers.has('Service-Worker')) return message(403, 'Unavailable');
  const route = pathname.match(/^\/([1-9]\d{0,8})\/([a-f0-9]{10})\/(.*)$/);
  if (!route) return message(404, 'Open the preview link in your pull request.');
  const [, number, prefix, path] = route;
  let file = !path || path.endsWith('/') ? path + 'index.html' : path;
  const ext = file.split('.').at(-1);
  if (!Object.hasOwn(types, ext) || (file !== 'index.html' &&
      !/^(3d|gallery|portals|vendor)\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)+$/.test(file))) {
    return message(404, 'Unknown file');
  }
  const sha = await revision(origin, number, prefix, cache, send);
  if (!sha) return message(404, 'This preview is unavailable or closed.');
  if (!sha.startsWith(prefix)) return message(409, 'Open the latest preview link in the pull request.');

  // Mirror the clean walk URLs from the museum build, keeping relative asset links valid.
  file = file.replace(/^3d\/([^/]+)\//, (part, slug) => folders.has(slug) ? '3d/' + folders.get(slug) + '/' : part);
  const headers = { 'User-Agent': 'PhotowalkPhonePreviews' };
  const range = ext === 'mp4' && request.method === 'GET' &&
    request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/i);
  if (range && (range[1] || range[2])) headers.Range = range[0];
  const asset = await send('https://raw.githubusercontent.com/' + repo + '/' + sha + '/' + file, {
    method: request.method, headers, redirect: 'manual'
  });
  const out = new Headers({ ...policy, 'Content-Type': types[ext], 'X-Photowalk-Revision': sha });
  if (asset.status === 416 && headers.Range) {
    out.set('Accept-Ranges', 'bytes');
    if (asset.headers.has('Content-Range')) out.set('Content-Range', asset.headers.get('Content-Range'));
    return new Response(null, { status: 416, headers: out });
  }
  if (!asset.ok) return message(asset.status === 404 ? 404 : 502, 'Preview file unavailable');
  if (ext !== 'html') out.set('Cache-Control', 'private, max-age=3600');
  if (file === '3d/registry.js') {
    const body = request.method === 'HEAD' ? null : await asset.text() + '\nwindow.walkPaths = ' + JSON.stringify(walks) + ';\n';
    return new Response(body, { headers: out });
  }
  for (const key of ['Content-Range', 'Accept-Ranges', 'Content-Length']) {
    if (asset.headers.has(key) && !asset.headers.has('Content-Encoding')) out.set(key, asset.headers.get(key));
  }
  const response = new Response(asset.body, { status: asset.status, headers: out });
  return headers.Range && asset.status === 200 ? filmRange(request, response, range) : response;
}

export default {
  async fetch(request) {
    try { return await preview(request, caches.default, (url, options) => fetch(url, options)); }
    catch { return message(503, 'GitHub is temporarily unavailable. Try the preview again shortly.'); }
  }
};
