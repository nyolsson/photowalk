import { galleryPhotoPacks, materials, visitorMaterials, redirectPath } from './routes.mjs';
import { collect } from './counts.mjs';

// All named agents are denied photographic assets. Search tools may read layout.
export const crawlers = [
  'GPTBot', 'OAI-SearchBot', 'Google-Extended', 'Applebot-Extended',
  'ChatGPT-User', 'Claude-User', 'Perplexity-User', 'meta-externalfetcher',
  'MistralAI-User', 'MistralAI-Index', 'AmazonBuyForMe', 'Amzn-SearchBot',
  'Google-CloudVertexBot', 'GoogleOther', 'GoogleOther-Image', 'GoogleOther-Video',
  'DuckAssistBot', 'YouBot', 'cohere-training-data-crawler',
  'AI2Bot-Dolma', 'Timpibot', 'omgili', 'omgilibot', 'FriendlyCrawler',
  'QualifiedBot', 'PanguBot', 'GrokBot',
  'ClaudeBot', 'Claude-SearchBot', 'Claude-Web', 'anthropic-ai',
  'CCBot', 'Bytespider', 'Amazonbot', 'meta-externalagent', 'FacebookBot',
  'PerplexityBot', 'cohere-ai', 'Diffbot', 'ImagesiftBot', 'AI2Bot',
  'DataForSeoBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot',
  'PetalBot', 'BLEXBot', 'Scrapy', 'HTTrack'
];

const blocked = new RegExp('\\b(' + crawlers.join('|') + ')\\b', 'i');
const training = ['GPTBot', 'Google-Extended', 'Applebot-Extended', 'ClaudeBot', 'CCBot',
  'Bytespider', 'meta-externalagent', 'cohere-training-data-crawler', 'AI2Bot', 'AI2Bot-Dolma'];
const trainer = new RegExp('\\b(' + training.join('|') + ')\\b', 'i');
const automated = /bot|crawler|spider|slurp|facebookexternalhit|preview|scraper|headlesschrome|python-requests|curl\/|wget\//i;
const photos = ['/gallery/prints/', '/gallery/splash/', '/gallery/motion/', ...galleryPhotoPacks,
  '/3d/thumbs/', '/3d/*/textures.js', '/3d/*/assets/'];
const photoPaths = photos.map(path => new RegExp('^' + path.replaceAll('.', '\\.').replace('*', '[^/]+'), 'i'));
const robots = [
  '# Photographs copyright Nathan Olsson. All rights reserved.',
  '# No permission for AI collection, storage, archiving, training, fine-tuning,',
  '# dataset creation or use as input to AI systems.',
  ...training.map(name => 'User-agent: ' + name),
  'Disallow: /', '',
  'User-agent: *', 'Content-Signal: search=yes, ai-train=no, ai-input=no', 'Allow: /',
  ...photos.map(path => 'Disallow: ' + path), '',
  'Sitemap: https://nathanolsson.com/sitemap.xml', ''
].join('\n');

// Workers Static Assets sends the full MP4 even for Safari's two-byte probe.
// Stop reading at the requested boundary and keep long seeks off the JS heap.
function filmSlice(body, start, end) {
  let offset = 0;
  const slice = body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      const from = Math.max(0, start - offset);
      const to = Math.min(chunk.byteLength, end + 1 - offset);
      if (from < to) controller.enqueue(chunk.subarray(from, to));
      offset += chunk.byteLength;
      if (offset > end) controller.terminate();
    }
  }));
  // Workers derives Content-Length from the stream itself. Node uses the header.
  return typeof FixedLengthStream === 'undefined' ? slice :
    slice.pipeThrough(new FixedLengthStream(end - start + 1));
}

async function filmRange(request, response, range) {
  if (response.status !== 200 || !response.body) return response;
  const headers = new Headers(response.headers);
  const validator = request.headers.get('If-Range');
  if (validator && (validator.startsWith('W/') ||
      (validator !== headers.get('ETag') && validator !== headers.get('Last-Modified')))) return response;

  // Fall back to measuring the file only if the binding omits its length.
  let size = Number(headers.get('Content-Length') ?? NaN), bytes;
  if (!Number.isSafeInteger(size) || size < 0) {
    bytes = new Uint8Array(await response.arrayBuffer());
    size = bytes.byteLength;
  }
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end) {
    if (!bytes) await response.body.cancel();
    return new Response(null, { status: 416, headers: {
      'Accept-Ranges': 'bytes', 'Content-Range': 'bytes */' + size
    } });
  }
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', end - start + 1);
  const body = bytes ? bytes.subarray(start, end + 1) : filmSlice(response.body, start, end);
  return new Response(body, { status: 206, headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname === '/robots.txt') {
      return new Response(robots, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
      });
    }
    const agent = request.headers.get('User-Agent') || '';
    let asset;
    try { asset = decodeURIComponent(pathname).replace(/\/{2,}/g, '/'); }
    catch { return new Response('Invalid path', { status: 400 }); }
    // Studio uses a service binding with neither a browser UA nor a client IP.
    const anonymousClient = !agent && request.headers.has('CF-Connecting-IP');
    if (trainer.test(agent) || (photoPaths.some(pattern => pattern.test(asset)) &&
        (anonymousClient || blocked.test(agent) || automated.test(agent)))) {
      return new Response('Automated collection is not supported.', {
        status: 403, headers: { 'Cache-Control': 'no-store' }
      });
    }
    if (/^\/films\/finding-?puglia(?:\.(?:html|mp4|jpg))?\/?$/i.test(pathname)) {
      return new Response('Gone', {status: 410});
    }
    const destination = redirectPath(pathname);
    if (destination) {
      url.pathname = destination;
      return Response.redirect(url.href, 308);
    }
    if (pathname === '/counts') return collect(request, env, ctx);
    // The Studio service binding always requests the bare path. Keep the
    // edition and cache revision intact when selecting the visitor bundle.
    if (pathname === materials && url.searchParams.has('v')) {
      url.pathname = visitorMaterials;
      return env.ASSETS.fetch(new Request(url.href, request));
    }
    // The viewer requests a single file per print. Keep the burst limit off
    // the gallery, previews, film range requests and walks.
    if (request.method === 'GET' && pathname.startsWith('/gallery/prints/')) {
      const address = request.headers.get('CF-Connecting-IP');
      if (address) {
        const key = 'prints:' + address + '/' + agent.slice(0, 160);
        const { success } = await env.PRINT_BURST.limit({ key });
        if (!success) {
          return new Response('Please wait a moment before opening another photo.', {
            status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '10' }
          });
        }
      }
    }
    if (request.method === 'GET' && asset.startsWith('/gallery/motion/') && asset.endsWith('.mp4')) {
      const range = request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/i);
      if (range && (range[1] || range[2])) return filmRange(request, await env.ASSETS.fetch(request), range);
    }
    return env.ASSETS.fetch(request);
  }
};
