import assert from 'node:assert/strict';
import test from 'node:test';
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
