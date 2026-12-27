import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { walks as aliases } from '../.github/cloudflare/routes.mjs';
import { catalogPath } from '../scripts/catalog-core.mjs';
import { read } from '../scripts/catalog.mjs';

const { walks } = JSON.parse(read(catalogPath));
const pages = [
  ['index.html', '/'],
  ['3d/index.html', '/3d/'],
  ...walks.map(({ id }) => ['3d/'+id+'/index.html', '/3d/'+(aliases[id] ?? id)+'/']),
  ['templates/walk/index.html', '/3d/{{id}}/']
];

function single(html, pattern, file) {
  const found = [...html.matchAll(pattern)];
  assert.equal(found.length, 1, file+' — expected one '+pattern);
  assert.ok(found[0][1].trim(), file+' — empty '+pattern);
  return found[0][1];
}

test('visitor pages have distinct descriptions, one heading and the public canonical URL', () => {
  const descriptions = new Set();
  for (const [file, path] of pages) {
    const html = read(file);
    const head = html.split('</head>')[0];
    const description = single(head, /<meta name="description" content="([^"]*)"/g, file);
    assert.ok(!descriptions.has(description), file+' — repeated description');
    descriptions.add(description);
    const url = single(head, /<link rel="canonical" href="([^"]*)"/g, file);
    assert.equal(url, 'https://nathanolsson.com'+path, file);
    single(html, /<h1\b[^>]*>([^<]*)<\/h1>/g, file);
  }
});

test('visitor pages permit zoom and walk help buttons identify their dialogs', () => {
  for (const [file] of pages) {
    const html = read(file);
    const viewport = single(html, /<meta name="viewport" content="([^"]*)"/g, file);
    assert.doesNotMatch(viewport, /maximum-scale|user-scalable\s*=\s*(no|0)/i, file);
    if (file === 'index.html' || file === '3d/index.html') continue;
    assert.match(html, /<button id="help"[^>]*aria-haspopup="dialog"[^>]*aria-controls="info"/, file);
    assert.match(html, /<dialog id="info"/, file);
    assert.match(html, /href="walk\.css[^"]*"[^>]*>[\s\S]*href="\.\.\/\.\.\/portals\/inside\.css/, file);
  }
});

test('both Rome help dialogs already show the capture details used on entry and arrival', () => {
  const THREE = runInNewContext(read('vendor/three.min.js')+'\nTHREE');
  const passage = read('3d/arches-after-dark/passage.js');
  const noop = () => {};
  const arches = 'arches-after-dark', blue = 'colosseum-at-blue-hour';
  for (const [id, partner] of [[arches,blue],[blue,arches]]) {
    const window = {}, nodes = {};
    const element = key => key === 'returnToMuseum' ? null :
      nodes[key] ??= { setAttribute:noop, querySelector:() => element('h1') };
    const document = { getElementById:element, body:{classList:{add:noop}} };
    runInNewContext(passage, {window, document, THREE, MuseumVisit:{arrive:noop, motionEnabled:false}});
    const walk = window.romePassage({
      ready:true, canvas:{focus:noop}, renderer:{render:noop}, keys:new Set(),
      navigation:{reset:noop}, showKeys:noop
    }, {id});
    function checkHelp(stop) {
      const file = '3d/'+stop+'/index.html';
      const dialog = single(read(file), /<dialog id="info" aria-labelledby="aboutTitle">([\s\S]*?)<\/dialog>/g, file);
      assert.match(dialog,/April 24, 2025/);
      assert.equal(nodes.time.textContent,stop===arches?'5:55 am':'6:01 am');
      for (const field of ['aboutTitle','time','lens','settings']) {
        const initial = single(dialog, new RegExp('id="'+field+'">([^<]*)<','g'), file);
        assert.equal(initial, nodes[field].textContent, file+' — '+field);
      }
    }
    walk.enter();
    checkHelp(id);
    nodes.path.onclick();
    checkHelp(partner);
  }
});
