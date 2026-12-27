// Local authoring only. The visitor preview and the deployed museum receive
// the unmodified renderer. The editor adds its controls in memory on port 4351.
import {createServer} from 'node:http';
import {closeSync, openSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {preview} from './preview.mjs';

const host = '127.0.0.1', port = 4351, origin = 'http://' + host + ':' + port;
const museumFile = resolve(import.meta.dirname, '../gallery/museum.js');
const html = resolve(import.meta.dirname, 'keyhole-editor.html');
const isHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function paintSlot(source) {
  const kits = [...source.matchAll(/^const finishKit = \{[^{}]*\};/gm)];
  if (kits.length !== 1) throw Error('Check the museum finish kit.');
  const [kit] = kits;
  const slot = /\bwalk:'(#[0-9a-fA-F]{6})'/.exec(kit[0]);
  if (!slot || kit[0].match(/\bwalk\s*:/g).length !== 1) throw Error('Check the Keyhole finish.');
  return {offset: kit.index + slot.index + "walk:'".length, color: slot[1]};
}

function replaceOnce(source, anchor, replacement) {
  if (!source.includes(anchor) || source.indexOf(anchor) !== source.lastIndexOf(anchor)) {
    throw Error('Check the Keyhole preview against the current renderer.');
  }
  return source.replace(anchor, () => replacement);
}

export function previewRenderer(source) {
  paintSlot(source);
  // The centre wall, surrounding plaster and lintel all use type 1, parameter -2.
  // Apply the tint before lighting in both the mirror and the main pass.
  source = replaceOnce(source, 'out vec3 P,N,C;', 'uniform vec3 wallPaint;\nout vec3 P,N,C;');
  source = replaceOnce(source, 'C=tint;', 'C=(style.x==1. && style.y==-2.) ? wallPaint : tint;');
  return replaceOnce(source, 'render.resume = invalidateView;', `render.resume = invalidateView;
  const paintLocation = gl.getUniformLocation(program, 'wallPaint');
  window.keyhole = {
    saved: finishKit.walk,
    current: window.keyhole?.current ?? finishKit.walk,
    paint(hex) {
      this.current = hex;
      gl.useProgram(program);
      gl.uniform3fv(paintLocation, [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
      invalidateView();
    },
    reframe(close) {
      if (visit.active || inspector.current || document.querySelector('dialog[open]')) return false;
      if (close) landAtPrint(interactive.tour[0]);
      else visitGallery();
      return true;
    }
  };
  window.keyhole.paint(window.keyhole.current);`);
}

function readMuseum(file) {
  if (realpathSync(file) !== file) throw Error('Unexpected museum path.');
  return readFileSync(file, 'utf8');
}

// No path or replacement text comes from the browser. Reread before every
// save to preserve unrelated changes and reject stale tabs.
function savePaint(file, saved, color) {
  const source = readMuseum(file);
  const slot = paintSlot(source);
  if (slot.color !== saved) return false;
  if (saved === color) return true;
  const next = source.slice(0, slot.offset) + color + source.slice(slot.offset + 7);
  const temp = file + '.' + process.pid + '.tmp';
  const fd = openSync(temp, 'wx', statSync(file).mode);
  let committed = false;
  try {
    try { writeFileSync(fd, next); } finally { closeSync(fd); }
    if (readMuseum(file) !== source) return false;
    renameSync(temp, file);
    committed = true;
    return true;
  } finally {
    if (!committed) unlinkSync(temp);
  }
}

export function editor(file = museumFile) {
  return async (req, res) => {
    function reply(status, body = '', type = 'text/plain') {
      res.writeHead(status, {'Content-Type': type + '; charset=utf-8', 'Cache-Control':'no-store'});
      res.end(req.method === 'HEAD' ? '' : body);
    }
    if (req.headers.host !== host + ':' + port) return reply(400);
    const path = req.url.split('?')[0];
    try {
      if (path === '/paint') {
        if (req.method !== 'POST') return reply(405);
        if (req.headers.origin !== origin) return reply(403);
        if (req.headers['content-type'] !== 'application/json') return reply(415);
        let data = '';
        for await (const chunk of req) {
          data += chunk;
          if (data.length > 128) return reply(413);
        }
        let change;
        try { change = JSON.parse(data); } catch { return reply(400); }
        if (!isHex(change?.saved) || !isHex(change?.color) || Object.keys(change).length !== 2) return reply(400);
        return reply(savePaint(file, change.saved, change.color.toLowerCase()) ? 204 : 409);
      }
      if (path !== '/' && path !== '/editor' && path !== '/gallery/museum.js') return preview(req, res, port);
      if (!['GET','HEAD'].includes(req.method)) return reply(405);
      if (path === '/gallery/museum.js') {
        return reply(200, previewRenderer(readMuseum(file)), 'text/javascript');
      }
      res.setHeader('X-Frame-Options', 'DENY');
      return reply(200, readFileSync(html, 'utf8'), 'text/html');
    } catch (error) {
      console.error(error.message);
      reply(500);
    }
  };
}

if (import.meta.main ?? (process.argv[1] && resolve(process.argv[1]) === import.meta.filename)) {
  createServer(editor()).on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Port 4351 is in use. Check ' + origin + '/' : error.message);
    process.exitCode = 1;
  }).listen(port, host, () => {
    console.log('\n  The Keyhole · Wall paint\n\n  ' + origin + '/\n\n  Keep this window open while editing. Press Control-C to stop.\n');
  });
}
