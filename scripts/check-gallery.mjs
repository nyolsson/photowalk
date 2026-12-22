// Exercise the real, synchronous parts of the classic gallery scripts. There is
// no WebGL, browser, fetch, storage or timer here. Never use this as a sandbox
// for third-party code. Surface changed entry points instead of skipping checks.
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { printPath, roomWalks } from './catalog-core.mjs';

function section(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a+1);
  assert(a >= 0 && b > a, 'Gallery smoke test needs updated boundaries at ' + start);
  return source.slice(a,b);
}

function element(tag) {
  return {
    tag, dataset:{}, style:{}, children:[], classList:{ toggle() {}, contains:() => false },
    append(...items) { this.children.push(...items); },
    prepend(...items) { this.children.unshift(...items); },
    get firstElementChild() { return this.children[0]; },
    querySelector(key) { return this[key] ??= element(key); },
    setAttribute(key,value) { this[key] = value; },
    showModal() { this.open = true; },
    toDataURL:() => 'data:',
    getContext() {
      const draw = (...args) => assert(args.every(Number.isFinite), 'Invalid map coordinates');
      return { canvas:this, setTransform:draw, clearRect:draw, fillRect:draw, strokeRect:draw,
        arc:draw, beginPath:draw, closePath:draw, lineTo:draw, moveTo:draw, stroke:draw, fill:draw,
        translate:draw, scale:draw, save:draw, restore:draw, fillText() {},
        createLinearGradient:() => ({addColorStop() {}}) };
    }
  };
}

// Exercise the links people actually follow, including the JavaScript-generated
// thumbnail and entry URLs that a static markup scan cannot resolve.
function checkLinks(catalog, read, photos) {
  const listing = section(read('3d/index.html'),'<script>','</script>').slice('<script>'.length);
  for (const protocol of ['https:', 'file:']) {
    const main = element('main'), head = element('head'), plaques = element('div');
    const baseURI = protocol === 'file:' ? 'file:///site/index.html' : 'https://example.invalid/';
    const context = createContext({
      window:{addEventListener(){}}, location:new URL(baseURI), navigator:{}, URL, URLSearchParams,
      document:{ baseURI, head, createElement:element, querySelector:s=>s==='main'?main:element(s),
        getElementById:id=>id==='plaques'?plaques:element(id) },
      Image:class {}, photos
    });
    const run = (code,filename) => runInContext(code,context,{filename,timeout:3000});
    for (const name of ['3d/registry.js','portals/visit.js','portals/walls.js']) run(read(name),name);
    run(listing,'3d/index.html');
    run('window.createExhibitWalls({photos,visit:window.createMuseumVisit({})})','portals/walls.js');
    assert.equal(main.children.length,catalog.walks.length,'3d/index.html — walk count');
    assert.equal(plaques.children.length,catalog.walks.length,'Missing walk placard');
    if (protocol==='https:') run("document.querySelector('main').children.forEach(link=>link.onfocus())",'3d/index.html');
    for (const [i,{id,print}] of catalog.walks.entries()) {
      const link = main.children[i], [image,caption] = link.firstElementChild.children;
      const destination = id + '/' + (protocol==='file:'?'index.html':'');
      assert.equal(link.href,destination,'Walk directory link for '+id);
      assert.equal(plaques.children[i].href,new URL('3d/'+destination,baseURI).href,'Placard link for '+id);
      assert.equal(image.src.split('?')[0],'thumbs/'+id+'.webp','Walk thumbnail for '+id);
      assert.equal(caption.children[0],catalog.prints[print-1].title,'Walk caption for '+id);
      if (protocol==='https:') assert.equal(head.children[i]?.href.split('?')[0],id+'/assets/entry.js','Walk prefetch for '+id);
    }
  }
}

export function checkGallery(catalog, read) {
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, element(id));
    return nodes.get(id);
  };
  const context = createContext({
    window:{}, document:{querySelector:get, getElementById:get, createElement:element, head:get('head')},
    sheet:{addEventListener() {}}, stage:get('stage'), viewer:get('viewer'), big:get('big'),
    stopInput() {}, visitGallery() {}, clearTimeout() {}, setTimeout() {}, loadPrint() {}
  });
  const run = (code,filename='gallery/museum.js') => runInContext(code,context,{filename,timeout:3000});
  for (const file of ['gallery/collection.js','3d/registry.js','gallery/interactive.js','gallery/afterlight.js','gallery/art.js']) {
    run(read(file),file);
  }
  const museum = read('gallery/museum.js');
  run(section(museum, 'const { photoTitles,', 'let x = left,'));
  run(section(museum, 'function paintPlan()', 'function createProgram('));
  get('#plan').width = 650;
  get('#plan').height = 980;
  run('paintPlan()');
  const ids = catalog.prints.map(p => p.id);
  checkLinks(catalog,read,run('photos'));
  run('photos.forEach(p=>window.MuseumArt.url(p.id))');
  assert.deepEqual(get('head').children.map(script=>script.src.split('?')[0]),ids.map(printPath),'Full print loader URLs');
  const main = [...catalog.walls].sort((a,b) => b.row-a.row).flatMap(w => w.ids);
  const room = roomWalks(catalog).map(w => w.print);
  const route = [...main, ...room];
  const faces = Array.from(run('architecture().faces.filter(f => f.hanging).map(f => f.index+1)'));
  assert.deepEqual(faces.sort((a,b) => a-b), ids, 'Expected exactly one 3D frame per print');
  assert.deepEqual(Array.from(run('routeOrder.map(p=>p.id+1)')), route, 'Slideshow route differs from the wall order');

  run(section(museum,'let current = 0,','\n') + '\n' +
    section(museum,'const number = (i)', 'function openList()') +
    section(museum,"$('slideshow').onclick", 'function loadPrint(') +
    section(museum,'function stepPhoto(', "$('left').onclick"));
  run('buildList(); buildList()');
  const rows = get('list').children.filter(x => x.tag === 'button');
  assert.deepEqual(rows.map(row => Number(row.children[0].textContent)), main, 'Numbered Index rows');
  assert.deepEqual(rows.map(row => row.children[1].dataset.print), main, 'Index thumbnails');
  assert.deepEqual(rows.map(row => row.children[2].textContent), main.map(id=>catalog.prints[id-1].title), 'Index titles');
  assert.deepEqual(Array.from(run("$('list').children.filter(row=>row.tag==='button').map(row=>{row.onclick();return current+1})")),
    main, 'Each Index button must open the corresponding photograph');
  assert.deepEqual(get('walkStrip').children.map(row => row.children[0].dataset.print), room, 'Through the Frame strip');
  assert.equal(get('featuredWalk').firstElementChild?.dataset.print, catalog.walks.find(w => w.featured)?.print, 'Featured shortcut');

  // Play starts at print 01, even when an editor moves it to another wall.
  run("$('slideshow').onclick()");
  const first = route.indexOf(1);
  for (const direction of [1,-1]) {
    for (let i=0; i<route.length; i++) {
      const expected = route[(first + direction*i + route.length) % route.length];
      assert.equal(run('current+1'), expected, 'Unexpected slide at step ' + i);
      assert.equal(get('caption').textContent, catalog.prints[expected-1].title);
      assert.equal(Number(get('res').textContent.split('/')[1]), ids.length, 'Slideshow total');
      run('stepPhoto('+direction+',true)');
    }
    assert.equal(run('current+1'), 1, 'Slideshow must wrap back to its first print');
  }
  return { frames:faces.length, main:main.length, room:room.length, slides:route.length };
}
