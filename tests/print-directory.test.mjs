import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext, runInNewContext } from 'node:vm';
import { filmListScript } from '../scripts/films.mjs';
import { read } from '../scripts/catalog.mjs';
import { galleryPhotoPacks, walks as publicPaths } from '../.github/cloudflare/routes.mjs';

const catalog = JSON.parse(read('content/catalog.json'));
const sorted = ids => Array.from(ids).sort((a, b) => a - b);

// Run the actual page entry point. Leave the photos outside the viewport so
// no images are decoded, and inspect the navigation it renders for each set.
function directory(hash = '#index', host) {
  const node = {
    addEventListener() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {},
    querySelectorAll: () => [], querySelector: key => key === '.extra' ? {} : null
  };
  const museum = {...node, dataset: {}, getAttribute: () => null,
    href: read('gallery/index.html').match(/class="museum" href="([^"]+)"/)[1]};
  const listeners = {};
  const window = { addEventListener() {}, walkPaths: publicPaths, frameElement: {museumDirectory: host} };
  const context = createContext({
    window, innerWidth: 1280, innerHeight: 720, location: {hash, protocol: 'https:'}, history: {replaceState() {}},
    document: {...node, body: {}, querySelector: key => key === '.museum' ? museum : node,
      addEventListener(type, listener) { listeners[type] = listener; }},
    matchMedia: () => ({matches: false}),
    IntersectionObserver: class { disconnect() {} observe() {} unobserve() {} }, clearTimeout() {}, scrollTo() {}
  });
  for (const path of ['gallery/collection.js', '3d/registry.js', '3d/partners.js',
    'gallery/editorial.js', 'gallery/films.js', 'gallery/directory-data.js', 'gallery/directory.js']) {
    runInContext(read(path), context, {filename: path});
  }
  return {window, museum, listeners, html: node.innerHTML, run: code => runInContext(code, context)};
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

test('each Index selection offers its own print and optional walk without a comparison', () => {
  const {run, html} = directory();
  assert.doesNotMatch(read('gallery/index.html'), /id="pair"|compare exposures/i);
  assert.doesNotMatch(html, /data-act="pair"/);
  const box = {dataset: {}, setAttribute() {}, classList: {toggle() {}}};
  const figure = {querySelector: () => box, lastElementChild: {}};
  const preview = run('preview'), prints = run('P');
  for (const n of run('order')) {
    preview({querySelector: () => figure}, n, false);
    const caption = figure.lastElementChild.innerHTML;
    assert.equal(box.href, '#print-' + n);
    assert.ok(caption.includes('href="#print-' + n + '"'));
    assert.equal(caption.includes('data-walk='), !!prints[n].walk);
    assert.doesNotMatch(caption, /data-act="(?:pair|viewPair)"|Compare prints|3D route/i);
  }
});

test('walk markers and public addresses match the registry, and only reciprocal walks get a route', () => {
  const {html, run} = directory('#walks');
  assert.match(html, /<h1 class="reader">Photo walks<\/h1>/);
  assert.equal(run('document.title'), 'Photo walks · Nathan Olsson');
  assert.match(read('3d/index.html'), /<h1>Photo walks<\/h1>/);
  assert.match(read('gallery/index.html'), /href="#walks">Photo walks<\/a>/);
  assert.match(run("fromWalks=true; setMode('cinema'); home.innerHTML"), /Photo walks$/);
  assert.deepEqual(sorted(run('walks')), sorted(catalog.walks.map(w => w.print)));
  assert.equal(html.match(/class="mark"/g).length, catalog.walks.length);
  const routes = catalog.walks.filter(w => w.partner);
  assert.equal((html.match(/class="(?:first|last)Stop"/g) || []).length, routes.length);
  assert.doesNotMatch(html, /data-act="pair"|Walk between these prints/);
  const {P, roomLink} = run('({P,roomLink})');
  for (const {print, id, partner} of catalog.walks) {
    assert.equal(P[print].walk, id);
    assert.ok(roomLink(print).includes('href="../3d/' + (publicPaths[id] || id) + '/"'));
    assert.equal(P[print].partner, catalog.walks.find(w => w.id === partner)?.print);
  }
});

test('Museum goes directly to the highlighted print in the active collection', () => {
  const arrivals = [];
  const {run, museum, listeners} = directory('#index', {resume: (...args) => arrivals.push(args)});
  const first = run('selected[0]');
  assert.equal(museum.href, '../index.html#print=' + first);
  run('preview = () => {}; mast.getBoundingClientRect = () => ({bottom: 70}); mast.offsetHeight = 70');
  const section = {dataset: {set: '1'}, querySelector: () => ({setAttribute() {}})};
  const id = run('groups[1][1][1]');
  const row = {dataset: {act: 'choose', id}, closest: key => key === '.set' ? section : row,
    getAttribute: () => null, setAttribute() {}};
  listeners.click({target: row});
  assert.equal(run('location.hash'), '#index');
  assert.equal(museum.href, '../index.html#print=' + id);
  listeners.click({target: {closest: () => museum}, preventDefault() {}});
  assert.deepEqual(arrivals, [[id, false]]);
  const scrollToSet = run(`i => {
    document.elementFromPoint = () => ({closest: () => ({dataset: {set: i}})})
    followCollection()
  }`);
  scrollToSet(0);
  assert.equal(museum.href, '../index.html#print=' + first);
  scrollToSet(1);
  assert.equal(museum.href, '../index.html#print=' + id);
});

test('Museum follows each slide and keeps its highlight on return to either list', () => {
  for (const embedded of [false, true]) {
    const arrivals = [];
    const host = embedded ? {resume: (...args) => arrivals.push(args)} : undefined;
    const {run, museum, listeners} = directory('#index', host);
    // Exercise the real slide and click handlers without decoding images or starting a timer.
    run(`
      const part = {...pages, children: [], classList: {toggle() {}}, style: {setProperty() {}}, focus() {},
        querySelector() {return this}, scrollIntoView() {}, getBoundingClientRect: () => ({top: 10, bottom: 300})}
      pages.querySelector = () => part
      paint = play = () => {}
    `);
    for (const walksOnly of [false, true]) {
      run(`fromWalks = ${walksOnly}; setMode('cinema'); showFrame(sequence()[0])`);
      const ids = Array.from(run('sequence()'));
      const step = run('step');
      for (const [i, id] of ids.entries()) {
        if (i) step(1, i % 2 === 1);
        assert.equal(museum.href, '../index.html#print=' + id);
        let prevented = false;
        listeners.click({target: {closest: () => museum}, preventDefault() { prevented = true; }});
        assert.equal(prevented, embedded);
        if (embedded) assert.deepEqual(arrivals.pop(), [id, false]);
      }
      run('directory')(walksOnly, true);
      assert.equal(museum.href, '../index.html#print=' + ids.at(-1));
      assert.equal(museum.dataset.wall, String(ids.at(-1)));
    }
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
  const {P, groups} = run('collate')(collection, window.exhibits, window.printDirectoryData);
  assert.equal(P[second.print], undefined);
  assert.equal(P[first.print].partner, undefined);
  assert.ok(groups.every(([,ids]) => !ids.includes(second.print)));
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

test('the Index shares museum revisions, reuses pending prints and bounds its own cache', async () => {
  const version = read('index.html').match(/gallery\/(art\.js\?v=\d+)/)[1];
  assert.ok(read('gallery/index.html').includes('<script src="'+version+'" data-index>'));
  function loader(index) {
    const jobs = [];
    const document = {
      currentScript: {src:'https://museum.invalid/site/gallery/art.js?v=6',dataset: index ? {index:''} : {}},
      createElement: () => ({remove(){}}), head: {append: s => jobs.push(s)}
    };
    const window = {document};
    runInContext(read('gallery/art.js'), createContext({window,document,URL}));
    return {art: window.MuseumArt, jobs};
  }
  const museum = loader(false), page = loader(true);
  const frame = directory('#index', {available:museum.art.available});
  frame.window.MuseumArt = page.art;
  const request = frame.run('request');
  const pending = museum.art.url(1);
  assert.equal(request(2),pending);
  museum.art.store(2,'print-2');
  museum.jobs[0].onload();
  assert.equal(await request(2),'print-2');
  assert.equal(page.jobs.length,0);
  const own = request(1);
  assert.equal(page.jobs.length,1);
  assert.equal(museum.art.available(0),undefined);
  page.art.store(1,'print-1');
  page.jobs[0].onload();
  assert.equal(await own,'print-1');
  const wall = loader(false), standalone = loader(true);
  for (const {id} of catalog.prints) {
    for (const {art,jobs} of [wall,standalone]) {
      const pending = art.url(id-1);
      assert.equal(art.url(id-1), pending);
      assert.equal(art.available(id-1), pending);
      art.store(id,'print-'+id);
      jobs.at(-1).onload();
      assert.equal(await pending, 'print-'+id);
    }
    assert.equal(wall.jobs.at(-1).src, standalone.jobs.at(-1).src);
  }
  assert.equal(catalog.prints.filter(p=>standalone.art.cached(p.id-1)).length,8);
  assert.equal(wall.art.cached(0),'print-1');
  const failed = standalone.art.url(0);
  standalone.jobs.at(-1).onerror();
  await assert.rejects(failed,/Missing gallery print/);
  const retry = standalone.art.url(0);
  standalone.art.store(1,'again');
  standalone.jobs.at(-1).onload();
  assert.equal(await retry,'again');
});

test('the Index uses permanent numbers after renames and skips ambiguous legacy links', () => {
  const {window, run} = directory();
  const collection = structuredClone(window.museumCollection);
  collection.photoTitles[0] = collection.photoTitles[1] = 'Shared';
  const collate = entries => run('collate')(collection, entries, window.printDirectoryData).P;
  const numbered = collate([{id:'east', print:2, photo:'Old title'}]);
  assert.equal(numbered[2].walk, 'east');
  assert.equal(numbered[1].walk, undefined);
  const legacy = collate([{id:'east', photo:'Shared'}, {id:'west', photo:collection.photoTitles[2]}]);
  assert.equal(legacy[1].walk, undefined);
  assert.equal(legacy[2].walk, undefined);
  assert.equal(legacy[3].walk, 'west');
});

test('Studio captions override shared defaults without retaining stale place or year text', () => {
  const {window, run} = directory();
  const collection = structuredClone(window.museumCollection);
  collection.captions = {2:'Madrid 2026', 3:'Venice', 4:'2023', 72:'Oregon 2024'};
  const {P} = run('collate')(collection, window.exhibits, window.printDirectoryData);
  assert.equal(P[2].note, window.printEditorial.notes[2]);
  assert.equal(P[2].place, 'Madrid');
  assert.equal(P[2].year, '2026');
  assert.equal(P[3].year, '');
  assert.equal(P[3].place, 'Venice');
  assert.equal(P[4].place, '');
  assert.equal(P[4].year, '2023');
  assert.equal(P[72].place, 'Oregon');
});

test('the film list follows replacements and removals and rejects inconsistent pairings', () => {
  const {window, run} = directory();
  const template = body => '<template id="livingPrints">'+body+'</template>';
  const video = '<video data-print="2" src="gallery/motion/02-new.mp4"></video>';
  run(filmListScript(template(video)));
  assert.deepEqual({...window.printFilms}, {2:'gallery/motion/02-new.mp4'});
  run(filmListScript(template('')));
  assert.deepEqual({...window.printFilms}, {});
  assert.throws(() => filmListScript(template(video+video)), /print 2/);
  assert.throws(() => filmListScript(template(video.replace('02-', '03-'))), /print 2/);
  assert.throws(() => filmListScript(''), /Missing/);
});

test('embedded print holds reach the museum with the Index or viewer code',()=>{
  const museum=read('gallery/museum.js');
  const start=museum.indexOf('(target, clientX, clientY) => {');
  const end=museum.indexOf('\n});',start);
  assert(start>=0 && end>start);
  const hits=[],host={activity:{wake(){},menu(kind,target){hits.push([kind,identify(target)]);}}};
  const identify=runInNewContext(museum.slice(start,end+2),{index:{open:true},directory:host});
  const {window,run}=directory('#index',host);
  const target={dataset:{indexPrint:'66'}};
  window.PortfolioActivity.menu('hold',target);
  run("mode='cinema'");
  window.PortfolioActivity.menu('menu',target);
  assert.deepEqual(hits,[['hold',662],['menu',661]]);
});
