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
    showModal() { this.open = true; }, close() { this.open = false; },
    toDataURL:() => 'data:',
    removeAttribute(key) { delete this[key]; },
    focus() {}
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
    for (const name of ['3d/registry.js','3d/partners.js','portals/visit.js','portals/walls.js']) run(read(name),name);
    run(listing,'3d/index.html');
    run('window.createExhibitWalls({photos,visit:window.createMuseumVisit({})})','portals/walls.js');
    assert.equal(main.children.length,catalog.walks.length,'3d/index.html — walk count');
    assert.equal(plaques.children.length,catalog.walks.length,'Missing walk placard');
    if (protocol==='https:') run("document.querySelector('main').children.forEach(link=>link.onfocus())",'3d/index.html');
    for (const [i,{id,print}] of catalog.walks.entries()) {
      const link = main.children[i], [image,caption] = link.firstElementChild.children;
      const destination = id + '/' + (protocol==='file:'?'index.html':'');
      assert.equal(link.href,destination,'Walk directory link for '+id);
      const plaque = plaques.children[i];
      assert.equal(plaque.href,new URL('3d/'+destination,baseURI).href,'Placard link for '+id);
      assert.match(plaque.innerHTML,/>\s*Walk in 3D\s*</,'Placard text for '+id);
      assert.equal(plaque['aria-label'],'Walk in 3D — '+catalog.prints[print-1].title,'Placard label for '+id);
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
    window:{}, document:{querySelector:get, getElementById:get, createElement:element,
      createElementNS:(_,tag)=>element(tag), head:get('head')},
    guide:get('guide'), index:get('index'), schedule() {},
    sheet:{addEventListener() {}}, stage:get('stage'), viewer:get('viewer'), big:get('big'),
    stopInput() {}, clearTimeout() {}, setTimeout() {}, loadPrint() {},
    navigator:{connection:{saveData:true}}, innerWidth:1280, innerHeight:720,
    walls:{warm() {},has:id=>catalog.walks.some(w=>w.print===id+1)}, motionEnabled:()=>false
  });
  const run = (code,filename='gallery/museum.js') => runInContext(code,context,{filename,timeout:3000});
  for (const file of ['gallery/collection.js','3d/registry.js','3d/partners.js','gallery/frames.js','gallery/interactive.js','gallery/afterlight.js','gallery/art.js']) {
    run(read(file),file);
  }
  const museum = read('gallery/museum.js');
  run(section(museum, 'const { photoTitles,', 'const keys ='));
  // Run the production room buttons and position indicator in museum coordinates.
  const plan = get('#plan'), drawing = get('mapDrawing');
  plan.getBoundingClientRect = ()=>({left:20,width:43});
  get('openWalks').lastElementChild = element('span');
  run(section(museum,'const blockers =', '// One visitor preference') +
      section(museum,'function travel(', 'function selectPhoto(') +
      section(museum,'const angleDelta =','\n') + '\n' +
      section(museum,'function mapRoom(', 'function returnToHall(') +
      section(museum,'function createPlan()', 'function createProgram(') +
      'const model = architecture();' +
      section(museum, '  blockers.length = 0;', '  uploadSigns(gl, texture, model);') +
      'map();');
  assert.equal(get('mapLocation').textContent,'In Passing','Arrival gallery');
  assert(run('clear(x,z) && clearSegment({x:x-360,z},{x,z})'),'Obstructed entrance');
  assert(run(`(() => {
    const ray = rayAt(innerWidth/2,innerHeight/2);
    const distance = (interactive.x0-x)/ray.dx;
    return distance>0 && Number.isFinite(distance) && ray.dy===0 &&
      Math.abs(z+ray.dz*distance-interactive.z0)<1 &&
      clearSegment({x,z},{x:interactive.x0+80,z:interactive.z0});
  })()`),'Opening sightline must be level and centred on the doorway');
  const featured=catalog.walks.find(w=>w.featured);
  const centre=run('interactive.tour.filter(p=>mainSequence.includes(p)).map(p=>p.id+1)');
  if (featured && centre.includes(featured.print)) {
    assert.equal(run(`(() => {
      const p=photos[${featured.print-1}];
      const dx=p.x-x, dz=p.z-z;
      const side=(dx*Math.cos(yaw)+dz*Math.sin(yaw))/(dx*Math.sin(yaw)-dz*Math.cos(yaw));
      const screenX=innerWidth/2+side*focalLength();
      return screenX>0 && screenX<innerWidth && pickPhoto(rayAt(screenX,innerHeight/2))+1;
    })()`),featured.print,'Featured print visible through the doorway');
  }
  const names = ['Land and Tide','In Passing','Human Geometry','The Photographer’s Study','Through the Frame'];
  assert.equal(drawing.children.filter(node=>node.tag==='polygon').length, names.length);
  for (const node of drawing.children) {
    if (node.points) assert(node.points.split(/[ ,]/).every(v=>Number.isFinite(Number(v))), 'Invalid map coordinates');
  }
  const border = run('[width,depth+thick/2]+" "+[left*2,depth+thick/2]');
  assert(drawing.children.some(node=>node.tag==='polyline' && node.points.includes(border)),
    'Human Geometry needs a continuous outside wall beside the foyer');
  assert.equal(plan.children.length,names.length);
  for (const button of plan.children) {
    const id = Number(button.dataset.room);
    assert.equal(button['aria-label'],'Go to '+names[id]);
    for (const east of [false,true]) {
      button.onclick({detail:1, clientX:east?46:25});
      run('map()');
      assert.equal(get('mapLocation').textContent,names[id],'Map destination for '+names[id]);
      assert.equal(button['aria-current'],'location');
      assert.equal(plan.children.filter(b=>b['aria-current']).length,1);
      assert.equal(run('x'),id===4?6380:east&&id!==3?5100:1200,'Map aisle');
      assert.equal(run('z'),[3460,7900,12340,15350,6440][id],'Map position');
      for (const key of ['left','top']) {
        const pct=parseFloat(get('compass').style[key]);
        assert(pct>=0 && pct<=100,'Map heading outside plan');
      }
      run('galleryZoom=2');
      button.onclick({detail:2,clientX:east?46:25});
      assert.equal(run('galleryZoom'),2,'A double click must only jump once');
    }
  }
  const land = plan.children.find(b=>Number(b.dataset.room)===0);
  for (const [detail,clientX,aisle] of [[1,27,1200],[1,40,5100],[2,56,8400],[0,0,1200]]) {
    land.onclick({detail,clientX});
    assert.equal(run('x'),aisle,'Land and Tide bay');
    assert(run('clear(x,z)'),'Walkable Land and Tide landing');
    if (aisle===8400) assert(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))>=0'),
      'Right bay faces the display wall');
  }
  const entryButton = plan.children.find(b=>Number(b.dataset.room)===3);
  entryButton.onclick({detail:0});
  run('map()');
  assert.equal(get('mapLocation').textContent,'The Photographer’s Study','Keyboard map entry');
  const ids = catalog.prints.map(p => p.id);
  checkLinks(catalog,read,run('photos'));
  run('photos.forEach(p=>window.MuseumArt.url(p.id))');
  assert.deepEqual(get('head').children.map(script=>script.src.split('?')[0]),ids.map(printPath),'Full print loader URLs');
  const main = [...catalog.walls].sort((a,b) => b.row-a.row).flatMap(w => w.ids);
  const room = roomWalks(catalog).map(w => w.print);
  const route = [...main, ...room];
  const faces = Array.from(run('model.faces.filter(f => f.hanging).map(f => f.index+1)'));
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
  const shortcuts = main.filter(id => catalog.walks.some(w => !w.featured && w.print === id));
  const strip = [...room, ...shortcuts];
  assert.deepEqual(get('walkStrip').children.map(row => row.children[0].dataset.print), strip, 'Index walk order');
  assert.deepEqual(get('walkStrip').children.map(row => row.children[1].textContent),
    strip.map(id=>catalog.prints[id-1].title), 'Index walk titles');
  assert.equal(get('allWalks').textContent, 'All '+catalog.walks.length+' walks →', 'Index walk count');
  assert.match(read('index.html'), /<a\b[^>]*id="allWalks"[^>]*href="3d\/index\.html"/, 'Index walk directory link');
  assert.equal(get('featuredWalk').firstElementChild?.dataset.print, featured?.print, 'Featured shortcut');
  const tour = run('interactive.tour');
  assert.deepEqual(Array.from(tour,p=>p.id+1),
    [...room.slice(0,3),...centre,...room.slice(3)],'Arrow order around the arch');
  const headings = run('model.faces.filter(f=>f.text?.feature).map(f=>f.text)');
  assert.equal(headings.length,tour.length,'Through the Frame heading count');
  for (const p of tour) {
    const matches = headings.filter(h=>h.feature===p);
    assert.equal(matches.length,1,'Expected one wall heading for '+p.title);
    // The centre print uses the wall name. Each side bay needs its own location.
    if (room.includes(p.id+1)) assert(matches[0].location?.trim(),'Missing location for '+p.title);
  }

  // Exercise real Index approaches with the gallery's instant travel option.
  const links = get('walkStrip').children.map((button,i)=>[button,strip[i]]);
  if(featured)links.unshift([get('featuredWalk'),featured.print]);
  assert.equal(links.length, catalog.walks.length, 'Every walk needs an Index shortcut');
  for(const [w,h] of [[1280,720],[390,844],[844,390]]){
    context.innerWidth=w;
    context.innerHeight=h;
    for(const [button,id] of links){
      button.onclick();
      assert(run('route.length>0'), 'No clear route to print '+id);
      run('followPath(0)');
      assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))+1'),id,'Approach to print '+id);
    }
  }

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
  return { frames:faces.length, main:main.length, room:room.length, walkCards:links.length, slides:route.length };
}
