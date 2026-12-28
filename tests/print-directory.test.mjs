import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';
import { galleryPhotoPacks, walks as publicPaths } from '../.github/cloudflare/routes.mjs';

const catalog = JSON.parse(read('content/catalog.json'));
const sorted = ids => Array.from(ids).sort((a, b) => a - b);

// Run the actual page entry point. Leave the photos outside the viewport so
// no images are decoded, and inspect the navigation it renders for each set.
function directory(hash = '#index') {
  const node = {
    addEventListener() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {},
    querySelectorAll: () => [], querySelector: () => null
  };
  const window = { addEventListener() {}, walkPaths: publicPaths };
  const context = createContext({
    window, location: {hash, protocol: 'https:'}, history: {replaceState() {}},
    document: {...node, body: {}, querySelector: () => node}, matchMedia: () => ({matches: false}),
    IntersectionObserver: class { disconnect() {} }, clearTimeout() {}, scrollTo() {}
  });
  for (const path of ['gallery/collection.js', '3d/registry.js', '3d/partners.js',
    'gallery/directory-data.js', 'gallery/directory.js']) {
    runInContext(read(path), context, {filename: path});
  }
  return {window, html: node.innerHTML, run: code => runInContext(code, context)};
}

test('the Index sequences each displayed print once and keeps its films', () => {
  const {run, html} = directory();
  const ids = Array.from(html.matchAll(/data-act="choose"[^>]+data-id="(\d+)"/g), m => +m[1]);
  assert.deepEqual(sorted(ids), sorted(catalog.walls.flatMap(wall => wall.ids)));
  assert.deepEqual(ids, Array.from(run('order')));
  const films = Object.fromEntries(Array.from(read('index.html').matchAll(/<video data-print="(\d+)" src="([^"]+)"/g),
    ([, id, src]) => [id, src]));
  const prints = run('P');
  assert.deepEqual(Object.fromEntries(ids.filter(n => prints[n].film).map(n => [n, prints[n].film])), films);
});

test('walk markers and public addresses match the registry, and only reciprocal walks get a route', () => {
  const {html, run} = directory('#walks');
  assert.deepEqual(sorted(run('walks')), sorted(catalog.walks.map(w => w.print)));
  assert.equal(html.match(/class="mark"/g).length, catalog.walks.length);
  const routes = catalog.walks.filter(w => w.partner);
  assert.equal(html.match(/class="routeHint"/g).length, routes.length / 2);
  const {P, roomLink, other} = run('({P,roomLink,other})');
  for (const {print, id, partner} of catalog.walks) {
    assert.equal(P[print].walk, id);
    assert.ok(roomLink(print).includes('href="../3d/' + (publicPaths[id] || id) + '/"'));
    assert.equal(P[print].partner, catalog.walks.find(w => w.id === partner)?.print);
    if (partner) assert.equal(other(print), P[print].partner);
  }
});

test('manual and automatic navigation stop at the ends of both sequences', () => {
  const {run} = directory();
  const travel = run(`(onlyWalks, direction, auto) => {
    mode = 'cinema'
    fromWalks = onlyWalks
    const seq = sequence()
    current = seq.at(direction < 0 ? -1 : 0)
    const trace = [current]
    showFrame = n => { current = n; trace.push(n) }
    for (let i = 0; i < seq.length + 3; i++) step(direction, auto)
    return trace
  }`);
  for (const onlyWalks of [false, true]) {
    const order = Array.from(run(onlyWalks ? 'walks' : 'order'));
    assert.deepEqual(Array.from(travel(onlyWalks, 1, true)), order);
    assert.deepEqual(Array.from(travel(onlyWalks, 1, false)), order);
    assert.deepEqual(Array.from(travel(onlyWalks, -1, false)), order.reverse());
  }
});

test('new prints appear automatically and withdrawing a partner removes the connection', () => {
  const {window, run} = directory();
  const collection = structuredClone(window.museumCollection);
  const first = catalog.walks.find(w => w.partner);
  const second = catalog.walks.find(w => w.id === first.partner);
  collection.offDisplay = [...(collection.offDisplay || []), second.print];
  const added = collection.photoTitles.push('Additional print');
  collection.displaySizes.push([1440, 960]);
  const {P, groups, pairs} = run('collate')(collection, window.exhibits, window.printDirectoryData);
  assert.equal(P[second.print], undefined);
  assert.equal(P[first.print].partner, undefined);
  assert.ok(pairs.every(pair => !pair.ids.includes(second.print)));
  assert.deepEqual(Array.from(groups.at(-1)[1]), [added]);
});

test('the lightweight page defers the protected thumbnail pack and omits the renderer', () => {
  assert.doesNotMatch(read('gallery/index.html'), /(?:filmstrip|museum|three|visit)\.js|gallery\/prints\//);
  assert.ok(galleryPhotoPacks.includes('/gallery/filmstrip.js'));
  const {run, window} = directory();
  run(read('gallery/filmstrip.js'));
  for (const [, ids] of window.printDirectoryData.groups) {
    for (const id of ids) assert.match(window.printThumbnails[id], /^data:image\/webp;base64,UklGR/);
  }
});
