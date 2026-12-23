import { redirectPath } from './routes.mjs';
import { collect } from './counts.mjs';

// Google-Extended and Applebot-Extended are opt-out tokens. Their ordinary
// search crawlers, social previews and user-requested ChatGPT visits remain open.
export const crawlers = [
  'GPTBot', 'OAI-SearchBot', 'Google-Extended', 'Applebot-Extended',
  'ClaudeBot', 'Claude-SearchBot', 'Claude-Web', 'anthropic-ai',
  'CCBot', 'Bytespider', 'Amazonbot', 'meta-externalagent', 'FacebookBot',
  'PerplexityBot', 'cohere-ai', 'Diffbot', 'ImagesiftBot', 'AI2Bot',
  'DataForSeoBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot',
  'PetalBot', 'BLEXBot', 'Scrapy', 'HTTrack'
];

const blocked = new RegExp('\\b(' + crawlers.join('|') + ')\\b', 'i');
const robots = [
  ...crawlers.map(name => 'User-agent: ' + name),
  'Disallow: /', '',
  'User-agent: *', 'Allow: /', '',
  'Sitemap: https://nathanolsson.com/sitemap.xml', ''
].join('\n');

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
    if (blocked.test(agent)) {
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
    // The viewer requests a single file per print. Keep the burst limit off
    // the gallery, previews and walks, even when the visitor has hit it.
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
    return env.ASSETS.fetch(request);
  }
};
