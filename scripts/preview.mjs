// Local walkthrough. Serve the same five paths as the public build, without analytics.
import {createReadStream, realpathSync, statSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, resolve} from 'node:path';

const root = realpathSync(resolve(import.meta.dirname, '..'));
const host = '127.0.0.1', port = 4350;
const origin = 'http://' + host + ':' + port;
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.avif':'image/avif', '.png':'image/png', '.jpg':'image/jpeg',
  '.json':'application/json', '.txt':'text/plain', '.mp4':'video/mp4', '.bin':'application/octet-stream'
};

export function preview(req, res, localPort = port) {
  const finish = status => { res.writeHead(status); res.end(); };
  if (req.headers.host !== host+':'+localPort) return finish(400);
  if (req.url === '/counts') return finish(204);
  if (!['GET','HEAD'].includes(req.method)) return finish(405);
  try {
    const localOrigin = 'http://' + host + ':' + localPort;
    const url = new URL(req.url, localOrigin);
    const path = decodeURIComponent(url.pathname);
    if (url.origin !== localOrigin || path.split('/').some(p=>p.startsWith('.') || p.includes('\\'))) return finish(404);
    if (!/^\/(?:index\.html|(?:3d|gallery|portals|vendor)\/.*)?$/.test(path)) return finish(404);
    let file = resolve(root, '.'+path);
    if (realpathSync(file) !== file) return finish(404);
    if (statSync(file).isDirectory()) {
      if (!path.endsWith('/')) {
        res.setHeader('Location',url.pathname+'/'+url.search);
        return finish(301);
      }
      file = join(file, 'index.html');
      if (realpathSync(file) !== file) return finish(404);
    }
    const st = statSync(file), type = types[extname(file)];
    if (!st.isFile() || !type) return finish(404);

    // Safari and Chromium request individual portions of the moving prints.
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Math.min(st.size-1,Number(range[2])) : st.size-1;
    res.setHeader('Content-Type',type);
    res.setHeader('Cache-Control','no-cache');
    res.setHeader('Accept-Ranges','bytes');
    if (range) {
      if (start > end) {
        res.setHeader('Content-Range','bytes */'+st.size);
        return finish(416);
      }
      res.statusCode = 206;
      res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+st.size);
    }
    res.setHeader('Content-Length',end-start+1);
    if (req.method==='HEAD' || !st.size) return res.end();
    const stream = createReadStream(file,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy()).pipe(res);
  } catch {
    finish(404);
  }
}

// import.meta.main first shipped in Node 22.18. Keep the existing launcher
// working on earlier 22.x installations too.
if (import.meta.main ?? (process.argv[1] && resolve(process.argv[1]) === import.meta.filename)) {
  createServer(preview).on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? 'Port 4350 is in use. If the museum is already open, return to '+origin+'/'
      : error.message);
    process.exitCode = 1;
  }).listen(port, host, () => {
    console.log('\n  Step Inside the Photo\n\n  '+origin+'/\n\n  Keep this window open during the tour. Press Control-C to stop.\n');
  });
}
