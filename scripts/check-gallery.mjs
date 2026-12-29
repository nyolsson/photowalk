// Exercise the real, synchronous parts of the classic gallery scripts. There is
// no WebGL, browser, fetch, storage or timer here. Never use this as a sandbox
// for third-party code. Surface changed entry points instead of skipping checks.
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { printPath, validCaption, editorialPath, parseEditorial } from './catalog-core.mjs';

function section(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a+1);
  assert(a >= 0 && b > a, 'Gallery smoke test needs updated boundaries at ' + start);
  return source.slice(a,b);
}

function element(tag) {
  return {
    tag, dataset:{}, style:{}, children:[], classList:{ toggle() {}, add() {}, remove() {}, contains:() => false },
    replaceChildren(...items) { this.children = items; },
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
function checkLinks(catalog, read, walls) {
  const listing = section(read('3d/index.html'),'<script>','</script>').slice('<script>'.length);
  for (const protocol of ['https:', 'file:']) {
    const main = element('main'), head = element('head');
    const baseURI = protocol === 'file:' ? 'file:///site/index.html' : 'https://example.invalid/';
    const context = createContext({
      window:{addEventListener(){}}, location:new URL(baseURI), navigator:{}, URL, URLSearchParams,
      document:{ baseURI, head, createElement:element, querySelector:s=>s==='main'?main:element(s),
        getElementById:element },
      Image:class {}
    });
    const run = (code,filename) => runInContext(code,context,{filename,timeout:3000});
    for (const name of ['3d/registry.js','3d/partners.js','portals/visit.js']) run(read(name),name);
    run(listing,'3d/index.html');
    const visit = run('window.createMuseumVisit({})','portals/visit.js');
    assert.equal(main.children.length,catalog.walks.length,'3d/index.html — walk count');
    if (protocol==='https:') run("document.querySelector('main').children.forEach(link=>link.onfocus())",'3d/index.html');
    const first = catalog.walks.find(w=>w.print===2), second = catalog.walks.find(w=>w.print===41);
    const pair = first && second && first.partner===second.id && second.partner===first.id ? [first,second] : [];
    const order = [...pair,...catalog.walks.filter(w=>!pair.includes(w))];
    for (const [i,{id,print}] of order.entries()) {
      const link = main.children[i], [image,caption] = link.firstElementChild.children;
      const destination = id + '/' + (protocol==='file:'?'index.html':'');
      assert.equal(link.href,destination,'Walk directory link for '+id);
      if (i<pair.length) {
        assert.equal(link.className,'paired');
        assert.equal(caption.children[1].textContent,i===0?'5:55 AM':'6:01 AM');
      }
      const wall = walls.bySlug(id);
      assert.equal(wall?.p.id,print-1,'Return photograph for '+id);
      assert.equal(walls.byPrint(print-1),wall,'Walk registration for '+id);
      assert.equal(visit.url(wall.entry),new URL('3d/'+destination,baseURI).href,'Museum walk URL for '+id);
      assert.equal(image.src.split('?')[0],'thumbs/'+id+'.webp','Walk thumbnail for '+id);
      assert.equal(caption.children[0],catalog.prints[print-1].title,'Walk caption for '+id);
      if (protocol==='https:') assert.equal(head.children[i]?.href.split('?')[0],id+'/assets/entry.js','Walk prefetch for '+id);
    }
  }
}

export function checkGallery(catalog, read) {
  const nodes = new Map();
  const entered = [];
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, element(id));
    return nodes.get(id);
  };
  const context = createContext({
    window:{}, document:{querySelector:get, getElementById:get, createElement:element,
      createElementNS:(_,tag)=>element(tag), head:get('head')},
    guide:get('guide'), index:get('index'), schedule() {},
    location:{hash:''}, URLSearchParams, describeControls() {}, primaryTouch:()=>false, updateScreenControl() {},
    showGuide(welcome) { get('guide').welcome=welcome; },
    sheet:{addEventListener() {}}, stage:get('stage'), viewer:get('viewer'), big:get('big'),
    stopInput() {}, clearTimeout() {}, setTimeout() {}, loadPrint() {}, draw() {},
    living:{has:()=>false, stop() {}},
    navigator:{connection:{saveData:true}}, innerWidth:1280, innerHeight:720,
    visit:{start:item=>entered.push(item)}, motionEnabled:()=>false
  });
  const run = (code,filename='gallery/museum.js') => runInContext(code,context,{filename,timeout:3000});
  for (const file of ['gallery/collection.js','3d/registry.js','3d/partners.js','portals/walls.js','gallery/frames.js','gallery/lighting.js','gallery/editorial.js','gallery/interactive.js','gallery/afterlight.js','gallery/art.js']) {
    run(read(file),file);
  }
  const museum = read('gallery/museum.js');
  run(section(museum, 'const { photoTitles,', 'const keys =') + 'const walls = window.createExhibitWalls({photos});');
  // Run the production room buttons and position indicator in museum coordinates.
  const plan = get('#plan'), drawing = get('mapDrawing');
  plan.getBoundingClientRect = ()=>({left:20,width:43});
  run(section(museum,'const blockers =', '// One visitor preference') +
      section(museum,'function travel(', 'function walkToFloor(') +
      section(museum,'const angleDelta =','\n') + '\n' +
      section(museum,'function mapRoom(', 'function schedule(') +
      section(museum,'function pickGear(', 'function inspectGear(') +
      section(museum,'function createPlan()', 'function createProgram(') +
      'const model = architecture();' +
      section(museum, '  blockers.length = 0;', '  uploadSigns(gl, texture, model);') +
      section(museum,'const entryParams =', '\nschedule();') +
      'map();');
  assert.equal(get('guide').welcome,true,'Fresh visits show the welcome screen');
  assert.equal(get('mapLocation').textContent,'The Photographer’s Study','Arrival gallery');
  const studyArrival=run('foyer.back-radius');
  for (const [w,h] of [[1280,720],[1024,768],[390,844],[844,390]]) {
    context.innerWidth=w;
    context.innerHeight=h;
    run('refitRoom()');
    assert(run('clear(x,z) && clearSegment({x:x-360,z},{x,z})'),'Obstructed entrance');
    assert(run(`x===left && yaw===0 && pitch===0 && foyer.tables.every(t=>z>t.z+t.rz) &&
      foyer.displays.every(d=>{
        const turn=innerWidth<innerHeight;
        if(turn) yaw=Math.atan2(d.x-x,z-d.z);
        const scale=focalLength()/(turn?Math.hypot(d.x-x,z-d.z):z-d.z);
        const X=innerWidth/2+(turn?0:(d.x-x)*scale);
        const Y=innerHeight/2+(eye-d.top-d.height*d.scale/2)*scale;
        const visible=X>0 && X<innerWidth && Y>0 && Y<innerHeight && pickGear(rayAt(X,Y))===d;
        yaw=0;
        return visible;
      })`),'Opening sightline must reach all four instruments at '+w+'×'+h);
  }
  context.innerWidth=1280;
  context.innerHeight=720;
  run('refitRoom()');
  assert(run('clearSegment({x,z},{x:left,z:depth})'),'Direct route through the Study to Human Geometry');
  const backToHall = get('backToHall');
  assert.equal(backToHall.hidden,true,'No room shortcut in the Study header');
  run('visitGallery(); map()');
  assert.equal(backToHall.hidden,false,'In Passing exit available at The Keyhole');
  run('pitch=-.3; galleryZoom=1.5');
  backToHall.onclick();
  run('map()');
  assert(run('pitch===0 && galleryZoom===1'),'Return to the hall with a level, unzoomed view');
  assert.equal(backToHall.hidden,true,'Hide the exit after returning to the hall');
  assert.equal(get('mapLocation').textContent,'In Passing','Return from Through the Frame');
  assert(run(`(() => {
    const ray = rayAt(innerWidth/2,innerHeight/2);
    const distance = (interactive.x0-x)/ray.dx;
    return distance>0 && Number.isFinite(distance) &&
      Math.abs(z+ray.dz*distance-interactive.z0)<1 &&
      clearSegment({x,z},{x:interactive.x0+80,z:interactive.z0});
  })()`),'Return view must be centred on the doorway');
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
  const names = ['Land and Tide','In Passing','Human Geometry','The Photographer’s Study','Through the Frame','The Moving City'];
  function selectRoom(button,detail,clientX) {
    const name=names[button.dataset.room];
    run('pitch=.4; galleryZoom=2');
    button.onclick({detail,clientX});
    assert(run('pitch===0 && galleryZoom===1'),'Level, unzoomed map view in '+name);
    // A rapid repeat must also restore the same position and heading after manual input.
    const pose=run('[x,z,yaw]');
    run('x+=20; z-=10; yaw+=.3; pitch=-.25; galleryZoom=.8');
    button.onclick({detail:detail ? detail+1 : 0,clientX});
    assert.deepEqual(run('[x,z,yaw]'),pose,'Repeat map arrival in '+name);
    assert(run('pitch===0 && galleryZoom===1'),'Repeat map reset in '+name);
  }
  const floors=drawing.children.filter(node=>node.tag==='polygon');
  assert.equal(floors.length,names.length);
  assert.equal(drawing.viewBox,'0 0 9600 15720','Full depth of The Moving City');
  assert.equal(floors[3].points,'0,13100 2400,13100 2400,15060 0,15060','Shorter Study footprint');
  assert.equal(floors[5].points,'4600,13100 9000,13100 9000,15720 4600,15720','City footprint');
  for (const node of drawing.children) {
    if (node.points) assert(node.points.split(/[ ,]/).every(v=>Number.isFinite(Number(v))), 'Invalid map coordinates');
  }
  for (const [lo,hi] of run('lastSpans')) {
    const border = [lo ? lo+80 : lo,13100]+' '+[hi===9600 ? hi : hi-80,13100];
    assert(drawing.children.some(node=>node.tag==='polyline' && node.points===border),
      'Map must show all three doorways at Human Geometry');
  }
  assert.equal(plan.children.length,names.length);
  // The map aims at a physical face. Studio can change which print hangs there.
  const openingPrint = (room,mount,x,z) => {
    const distance = w => Math.hypot((w.x+w.X)/2-x,(w.z+w.Z)/2-z);
    const face = catalog.walls.filter(w=>w.row===room && w.mount===mount)
      .sort((a,b)=>distance(a)-distance(b))[0];
    assert(face,'Missing '+mount+' display in '+names[room]);
    return face.ids.length===1 ? face.ids[0] : undefined;
  };
  for (const button of plan.children) {
    const id = Number(button.dataset.room);
    assert.equal(button['aria-label'],'Go to '+names[id]);
    for (const east of [false,true]) {
      const clientX=id===5?(east?58:43):(east?46:25);
      selectRoom(button,1,clientX);
      run('map()');
      assert.equal(get('mapLocation').textContent,names[id],'Map destination for '+names[id]);
      assert.equal(backToHall.hidden,id!==4,'Show the return button only in Through the Frame');
      assert.equal(button['aria-current'],'location');
      assert.equal(plan.children.filter(b=>b['aria-current']).length,1);
      if(id===5){
        const visible = (u) => run('pickPhoto(rayAt('+u+'*innerWidth,innerHeight/2))+1');
        const panel = openingPrint(5,east?'reverse':'turn',6750,14500) ?? 0, colosseum = east ? 2 : 41;
        assert.equal(visible(.6),panel,'City map faces the selected side of the diagonal');
        assert.equal(visible(.2),colosseum,'City overview includes the opposite Colosseum print');
        context.innerWidth=390;
        context.innerHeight=844;
        run('refitRoom()');
        assert(run('clear(x,z)'),'Obstructed portrait landing');
        assert.equal(visible(.5),panel,'City portrait view');
        context.innerWidth=1280;
        context.innerHeight=720;
        run('refitRoom()');
        assert.equal(visible(.6),panel,'Return to the selected side of the diagonal');
        assert.equal(visible(.2),colosseum,'Return to the wide city view');
      } else {
        const [X,Z,mount] = (east ?
          [[4800,3660,'niche'],[5100,4640,'reverse'],[4840,11570],[1200,studyArrival],[6380,6440]] :
          [[1200,3460],[1200,8340,'turn'],[1880,9520,'camera'],[1200,studyArrival],[6380,6440]])[id];
        const focus = mount ? openingPrint(id,mount,X,Z) : id===4 ? 66 : undefined;
        assert.equal(run('x'),X,'Map aisle');
        assert.equal(run('z'),Z,'Map position');
        if (focus) assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))+1'),focus,
          'Opening view at '+names[id]);
      }
      assert(run('clear(x,z)'),'Obstructed map landing at '+names[id]);
      for (const key of ['left','top']) {
        const pct=parseFloat(get('compass').style[key]);
        assert(pct>=0 && pct<=100,'Map heading outside plan');
      }
    }
  }
  const land = plan.children.find(b=>Number(b.dataset.room)===0);
  for (const [detail,clientX,aisle] of [[1,27,1200],[1,40,4800],[2,56,8400],[0,0,4800]]) {
    selectRoom(land,detail,clientX);
    assert.equal(run('x'),aisle,'Land and Tide bay');
    assert(run('clear(x,z)'),'Walkable Land and Tide landing');
    if(aisle===4800) {
      context.innerWidth=407;
      context.innerHeight=1158;
      run('refitRoom()');
      assert(run('z===3320 && clear(x,z)'),'Half Dome fits the narrow review panel');
      context.innerWidth=1280;
      context.innerHeight=720;
      run('refitRoom()');
      assert.equal(run('z'),3660,'Wide view includes both ridgelines');
    }
    if (aisle===8400) assert(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))>=0'),
      'Right bay faces the display wall');
  }
  const passing = plan.children.find(b=>Number(b.dataset.room)===1);
  const passingPanel = openingPrint(1,'turn',3993,5818);
  // In Passing stops at the doorway to Through the Frame, short of the full plan width.
  selectRoom(passing,1,35);
  for (const [w,h] of [[1280,720],[390,844],[844,390]]) {
    context.innerWidth=w;
    context.innerHeight=h;
    run('refitRoom()');
    assert(run('currentRoom()===1 && clear(x,z)'),'Walkable centre of In Passing');
    assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))+1'),passingPanel,
      'Middle of In Passing faces the inner side of the eastern panel');
  }
  context.innerWidth=1280;
  context.innerHeight=720;
  const human = plan.children.find(b=>Number(b.dataset.room)===2);
  for (const [detail,clientX,aisle] of [[1,42,4840],[2,58,7820],[1,27,1880]]) {
    selectRoom(human,detail,clientX);
    run('map()');
    assert.equal(run('x'),aisle,'Human Geometry bay');
    assert.equal(get('mapLocation').textContent,names[2]);
    assert(run('clear(x,z)'),'Walkable Human Geometry landing');
    if (aisle===7820) assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))+1'),
      openingPrint(2,'cutaway',aisle,run('z')),'Right bay faces the eastern display');
  }
  const entryButton = plan.children.find(b=>Number(b.dataset.room)===3);
  selectRoom(entryButton,0,0);
  run('map()');
  assert.equal(get('mapLocation').textContent,'The Photographer’s Study','Keyboard map entry');
  context.innerWidth=390;
  context.innerHeight=844;
  run('refitRoom()');
  assert(run('z===foyer.back-radius && clear(x,z)'),'Study opens on the centre aisle in portrait');
  context.innerWidth=1280;
  context.innerHeight=720;
  run('yaw+=.1;refitRoom()');
  assert(run('yaw===.1 && z===foyer.back-radius'),'Resizing preserves a manual view');
  run('yaw=0; galleryZoom=1.1; refitRoom()');
  assert(run('galleryZoom===1.1 && z===foyer.back-radius'),'Resizing preserves a zoomed view');
  run('galleryZoom=1;refitRoom()');
  assert.equal(run('z'),studyArrival,'Return to the wide Study view');
  const ids = catalog.prints.map(p => p.id).filter(id => !catalog.offDisplay?.includes(id));
  const walls = run('walls');
  checkLinks(catalog,read,walls);
  run('hangings.forEach(p=>window.MuseumArt.url(p.id))');
  assert.deepEqual(get('head').children.map(script=>script.src.split('?')[0]),ids.map(printPath),'Full print loader URLs');
  const main = [2,5,1,0].flatMap(row=>catalog.walls.filter(w=>w.row===row).flatMap(w=>w.ids));
  const room = Array.from(centre);
  assert.deepEqual(room,[66],'The chamber must contain only The Keyhole');
  const route = main;
  const overhead = [...room,...catalog.walls.filter(w=>w.mount==='clock').flatMap(w=>w.ids)];
  const faces = Array.from(run('model.faces.filter(f => f.hanging).map(f => f.index+1)'));
  assert.deepEqual(faces.sort((a,b) => a-b), ids, 'Expected exactly one 3D frame per print');
  const labels = Array.from(run('model.faces.filter(f=>f.text?.label!=null).map(f=>f.text.label+1)'));
  const captioned = catalog.walls.filter(w=>w.mount!=='niche').flatMap(w=>w.ids).filter(id=>!overhead.includes(id));
  assert.deepEqual(labels.sort((a,b)=>a-b),captioned.sort((a,b)=>a-b),
    'Side captions must match the wall layout outside the niche and overhead headings');
  const inscriptions=Array.from(run('model.faces.filter(f=>f.text?.inscription).map(f=>f.text.inscription.id+1)'));
  assert.deepEqual(inscriptions,catalog.walls.filter(w=>w.mount==='niche').flatMap(w=>w.ids),
    'The recessed photograph needs one title on its outer face');
  const prompts = Array.from(run('model.faces.filter(f=>f.text?.walkPrompt!=null).map(f=>f.text.walkPrompt+1)'));
  assert.deepEqual(prompts.sort((a,b)=>a-b),catalog.walks.map(w=>w.print).sort((a,b)=>a-b),
    'Only prints with a 3D walk should have a wall instruction');
  assert.deepEqual(Array.from(run('routeOrder.map(p=>p.id+1)')), route, 'Slideshow route differs from the wall order');

  run(section(museum,'let current = 0,','\n') + '\n' +
    section(museum,'const number = (i)', 'function openList()') +
    section(museum,"$('slideshow').onclick", 'function loadPrint(') +
    section(museum,'function stepPhoto(', "$('left').onclick") +
    section(museum,'function shortcuts(', '// Room order follows'));
  run('buildList(); buildList()');
  const rows = get('list').children.filter(x => x.tag === 'button');
  assert.deepEqual(rows.map(row => Number(row.children[0].textContent)), main, 'Numbered Index rows');
  assert.deepEqual(rows.map(row => row.children[1].dataset.print), main, 'Index thumbnails');
  assert.deepEqual(rows.map(row => row.children[2].textContent), main.map(id=>catalog.prints[id-1].title), 'Index titles');
  const editorial = parseEditorial(read(editorialPath));
  assert.deepEqual(JSON.parse(run('JSON.stringify(window.printEditorial)')), editorial, 'Studio and the museum must read identical labels');
  for (const id of [...Object.keys(editorial.captions), ...Object.keys(editorial.notes)]) {
    assert(/^[1-9]\d*$/.test(id) && +id <= catalog.prints.length, 'Unknown editorial print '+id);
  }
  for (const [id, caption] of Object.entries(editorial.captions)) {
    assert(validCaption(caption), 'Invalid default caption for print '+id);
  }
  for (const [id, note] of Object.entries(editorial.notes)) {
    assert(note && Object.keys(note).length && Object.values(note).every(t=>typeof t==='string' && t.trim()),
      'Invalid print notes for print '+id);
  }
  const captions=run('photos.map(printCaption)');
  assert.deepEqual(rows.map(row=>row.children[2].children[0].textContent),
    main.map(id=>captions[id-1]), 'Index places and years');
  assert.deepEqual(Array.from(run("$('list').children.filter(row=>row.tag==='button').map(row=>{row.onclick();return current+1})")),
    main, 'Each Index button must open the corresponding photograph');
  const strip = main.filter(id => catalog.walks.some(w => !w.featured && w.print === id));
  assert.deepEqual(get('walkStrip').children.map(row => row.children[0].dataset.print), strip, 'Index walk order');
  assert.deepEqual(get('walkStrip').children.map(row => row.children[1].textContent),
    strip.map(id=>catalog.prints[id-1].title), 'Index walk titles');
  assert.equal(get('walkCount').textContent, 'View all '+catalog.walks.length+' →', 'Index walk count');
  assert.match(read('index.html'), /<a\b[^>]*id="allWalks"[^>]*href="3d\/index\.html"><span>Photo walks<\/span>/, 'Index walk directory link');
  assert.equal(get('featuredWalk').firstElementChild?.dataset.print, featured?.print, 'Featured shortcut');
  assert.deepEqual(get('walkStrip').children.map(row=>row.children[2].textContent),
    strip.map(id=>captions[id-1]),'Index walk locations');
  const headings = run('model.faces.filter(f=>f.text?.feature).map(f=>f.text)');
  assert.equal(headings.length,overhead.length,'Overhead heading count');
  for (const id of overhead) {
    const matches = headings.filter(h=>h.feature.id+1===id);
    assert.equal(matches.length,1,'Expected one wall heading for '+id);
    assert.equal(matches[0].location,captions[id-1],'Missing location for '+id);
  }

  // Exercise real Index approaches with the gallery's instant travel option.
  const links = get('walkStrip').children.map((button,i)=>[button,strip[i]]);
  if(featured)links.unshift([get('featuredWalk'),featured.print]);
  assert.equal(links.length, catalog.walks.length, 'Every walk needs an Index shortcut');
  get('viewer').close();
  function checkApproach(id) {
    assert(run('route.length>0'), 'No clear route to print '+id);
    run('followPath(0)');
    assert.equal(run('pitch'),0,'Level view at print '+id);
    const slot = run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))');
    assert.equal(slot+1,id,'Approach to print '+id);
    if (overhead.includes(id)) {
      assert(run(`(() => {
        const panel = model.faces.find(f=>f.text?.feature===photos[${slot}]);
        const [X,Y,Z] = panel.c;
        const top = Y + Math.abs(panel.d[1])/2 - 10;
        const distance=Math.hypot(X-x,Y-cameraHeight,Z-z);
        const hit=pickPhoto({dx:(X-x)/distance,dy:(Y-cameraHeight)/distance,dz:(Z-z)/distance});
        return hit===${slot} && (top-cameraHeight)*focalLength()/Math.hypot(X-x,Z-z) < innerHeight/2;
      })()`),'Overhead title fits and selects print '+id);
    }
    assert.equal(run(`(() => {
      const [X,Y,Z] = model.faces.find(f=>f.text?.walkPrompt===${slot}).c;
      return pickPhoto({dx:X-x,dy:Y-cameraHeight,dz:Z-z});
    })()`),slot,'Wall instruction selects print '+id);
    assert.equal(entered.length,0,'Approach must wait for a second selection');
    run('selectPhoto('+slot+')');
    assert.equal(entered.length,1,'Open walk at print '+id);
    assert.equal(entered.pop(),walls.byPrint(id-1),'Wrong walk at print '+id);
    assert(!get('viewer').open,'Walk must leave the still viewer closed');

    // Back away from the selected print and tilt up. A still print should
    // bring us back to a level view, even with the previous selection.
    run(`x+=90*photos[${slot}].n[0]; z+=90*photos[${slot}].n[2]; pitch=.3; selectPhoto(${slot})`);
    assert.equal(entered.length,0,'No walk before returning to print '+id);
    assert(run('route.length>0'),'Re-approach to print '+id);
    run('followPath(0)');
    assert.equal(run('pitch'),0,'Re-approach must level the view at print '+id);

    // A visitor can walk up by hand, turn or zoom without selecting the print.
    run(`selectedPhoto=-1; yaw+=.9; pitch=-.1; galleryZoom=1.3; ripplingPrints.add(${id-1})`);
    const pose = run('[x,z,yaw,pitch,galleryZoom]');
    run(`selectPhoto(${slot}); ripplingPrints.clear()`);
    assert.equal(entered.pop(),walls.byPrint(id-1),'Direct entry from ripple at print '+id);
    assert.equal(run('route.length'),0,'No automatic approach before walk '+id);
    assert.deepEqual(run('[x,z,yaw,pitch,galleryZoom]'),pose,'Keep the visitor view at print '+id);
  }
  // Check projection as well as occlusion. A ray can hit a frame or caption
  // that extends past the edge of a narrow screen.
  run(`function visiblePrint(p) {
    const [nx,,nz]=p.n;
    function hit(u,v,d) {
      const dx=p.x+d*nx+u*nz-x, dy=p.y+v-cameraHeight, dz=p.z+d*nz-u*nx-z;
      const scale=focalLength()/(selectedSpot.distance-d);
      if(Math.abs(dx*nz-dz*nx)*scale>innerWidth/2 || Math.abs(dy)*scale>innerHeight/2)return false;
      const r=Math.hypot(dx,dy,dz);
      return pickPhoto({dx:dx/r,dy:dy/r,dz:dz/r})===p.slot;
    }
    for(const u of [-1,0,1])for(const v of [-1,0,1]){
      if(!hit(u*(p.width/2-1),v*(p.height/2-1),20))return false;
    }
    const readable=box=>[-.49,0,.49].every(u=>[-.49,0,.49].every(v=>
      hit(box.x+u*box.w,box.y+v*box.h,box.depth)));
    if(selectedSpot.labelsBelow) {
      const centre=innerWidth/2+((p.x-x)*nz-(p.z-z)*nx)*focalLength()/(selectedSpot.distance-20);
      return centre>=60 && centre<=innerWidth-60 && frameBottomY(p,selectedSpot)+44<=innerHeight &&
        croppedLabels(p,true).has(p.id);
    }
    if(selectedSpot.stacked) {
      const top=captionTop(p,selectedSpot.distance);
      const {height,gap}=captionSpace(p);
      const scale=focalLength()/(selectedSpot.distance-20);
      const mid=innerHeight/2+(cameraHeight-p.y)*scale,half=p.height/2*scale;
      const above=top+height<=mid-half-gap+.51;
      return selectedSpot.offset===0 && top!=null && above && top>=68 && (hasCaption(p) || p.walk);
    }
    if(innerHeight>innerWidth && innerHeight>=460 && (hasCaption(p) || p.walk))return false;
    if(selectedSpot.sideX) {
      const {sideX,sideWidth,distance,offset}=selectedSpot;
      const edge=innerWidth/2+(p.width/2-offset)*focalLength()/(distance-20);
      if(sideX<edge+5 || sideWidth<86 || sideX+sideWidth>innerWidth-14) return false;
      const wallEnd=innerWidth/2+(p.panelEnd-offset)*focalLength()/distance;
      if(!(sideX+sideWidth<=wallEnd-5)) return false;
      // Independently project the next frame. Even a title with multiple
      // lines must stay inside the strip of clear wall between the works.
      for(const q of photos) {
        if(q===p || q.row!==p.row || q.n[0]!==nx || q.n[2]!==nz) continue;
        const dx=q.x-x,dz=q.z-z,depth=-dx*nx-dz*nz;
        if(Math.abs(depth-distance)>1)continue;
        const left=innerWidth/2+(dx*nz-dz*nx-q.width/2)*focalLength()/(depth-20);
        if(left>edge && left<sideX+sideWidth+5)return false;
      }
    }
    return readable(p.labelBox) && (!p.walk || readable(walkLettering(p)));
  }`);
  for(const [w,h] of [[1280,720],[390,844],[844,390],[568,320],[320,520],[440,460],[768,1024],
      [1024,768],[1440,900],[1920,1080]]){
    context.innerWidth=w;
    context.innerHeight=h;
    run('visitGallery()');
    assert(run('atDoor() && clear(x,z) && pickPhoto(rayAt(innerWidth/2,innerHeight/2))===65'),
      'Through the Frame must face The Keyhole');
    run('visitRome()');
    assert(run('currentRoom()===5 && clear(x,z) && pickPhoto(rayAt(innerWidth/2,innerHeight/2))===1'),
      'Rome bookmark must face the first Colosseum print');
    for (const id of main) {
      run('landAtPrint(photos['+(id-1)+'],false)');
      assert(run('clear(x,z)'), 'Obstructed landing at print '+id+' on '+w+'×'+h);
      assert.equal(run('pickPhoto(rayAt(innerWidth/2,innerHeight/2))')+1,id,
        'Centre of print '+id+' must be visible on '+w+'×'+h);
      assert(run('visiblePrint(photos['+(id-1)+'])'), 'Blocked edge or lettering at print '+id+' on '+w+'×'+h);
    }
    // Either link must arrive at the same gap or show a matched portrait.
    // Choosing either frame then takes the visitor to its individual stop.
    for (const [first,second] of [[53,67],[69,70]]) {
      const pair='[photos['+(first-1)+'],photos['+(second-1)+']]';
      if (!catalog.walls.some(w=>w.ids.length===2 && w.ids[0]===first && w.ids[1]===second)) continue;
      const where=first+' + '+second+' on '+w+'×'+h;
      for (const id of [first,second]) {
        run('landAtPrint(photos['+(id-1)+'])');
        assert(run('selectedSpot.paired && clear(x,z)'), 'Missing joint arrival at '+where);
        if (w<h) {
          assert(run('selectedSpot.stacked && visiblePrint(photos[selectedPhoto])'),'Missing matched portrait at '+where);
        } else {
          assert.equal(run('!!selectedSpot.labelsBelow'),first===69,'Keep portrait lettering outside the gap at '+where);
          assert(run(pair+'.every(visiblePrint)'), 'Blocked pair or lettering at '+where);
          assert(run(`(([a,b])=>{
            const [nx,,nz]=a.n;
            const side=p=>(p.x-x)*nz-(p.z-z)*nx;
            return Math.abs(side(a)+a.width/2+side(b)-b.width/2)<.001;
          })(${pair})`),'Off-centre gap at '+where);
        }
        const distance=run('selectedSpot.distance');
        if (first===53 && w===1440) {
          const [coverage,height]=run(`(([a,b])=>{
            const f=focalLength(), d=selectedSpot.distance;
            const gap=Math.hypot(a.x-b.x,a.z-b.z);
            return [(gap+a.width/2+b.labelBox.x+b.labelBox.w/2)*f/(d-20)/innerWidth,
              a.height*f/(d-20)/innerHeight];
          })(${pair})`);
          assert(Math.abs(coverage-.86)<.02 && Math.abs(height-1/3)<.02,'Big Sur wall scale');
        }
        run('selectPhoto(selectedPhoto); followPath(0)');
        assert(!get('viewer').open && run('!selectedSpot.paired && visiblePrint(photos[selectedPhoto])'),
          'Choosing the current print should approach it first at '+where);
        const other=id===first ? second : first;
        run('landAtPrint(photos['+(other-1)+'])');
        assert.equal(run('selectedSpot.distance'),distance,'Unequal scale at '+where);
        run('selectPhoto('+(id-1)+'); followPath(0)');
        assert(run(`!selectedSpot.paired && visiblePrint(photos[selectedPhoto]) &&
          pickPhoto(rayAt(innerWidth/2,innerHeight/2))===${id-1}`), 'Individual approach from '+where);
        assert(run('selectedSpot.distance')<distance,'Choosing a print should move closer at '+where);
      }
    }
    for(const [button,id] of links){
      button.onclick();
      checkApproach(id);
    }
  }

  // Old links go to the wall, even when Studio has taken one print off display.
  assert.doesNotMatch(read('index.html'),/id="(?:pairIndex|pairs|returnPair)"|View pair|gallery\/pairs\.js|Between Two Exposures/i);
  for (const [place,numbers] of Object.entries({rome:[2,41],monte:[22,30],'big-sur':[53,67],cities:[17,16]})) {
    const expected=numbers.find(id=>ids.includes(id));
    if (!expected) continue;
    context.location.hash='#pair='+place;
    run('{'+section(museum,'const entryParams =', '\nschedule();')+'}');
    assert.equal(run('photos[selectedPhoto].id+1'),expected,'Bookmark for '+place);
    assert(!get('index').open && !get('viewer').open && !entered.length,'Bookmark should stay on the wall');
  }
  context.location.hash='';

  // Regular photographs still approach on the first selection and open on the second.
  const still = run('mainSequence.find(p=>!walls.has(p.id))');
  if (still) {
    run('mapRoom('+still.row+'); selectPhoto('+still.slot+'); followPath(0)');
    assert(!get('viewer').open,'First selection should only approach the photograph');
    run('selectPhoto('+still.slot+')');
    assert(get('viewer').open && run('current')===still.id,'Second selection should open the still photograph');
    assert.equal(entered.length,0,'A regular photograph must not start a walk');
  }

  // Play starts at print 01, even when an editor moves it to another wall.
  run("$('slideshow').onclick()");
  run('showNotes(true)');
  assert.equal(run('playing'),false,'Reading a print note must pause the slideshow');
  assert.equal(get('notesButton')['aria-expanded'],'true');
  run('showNotes(false)');
  const first = Math.max(0, route.indexOf(1));
  const shortcuts=run('shortcuts');
  for (const [key,offset] of [['a',-1],['d',0],['D',1],['A',0],['ArrowRight',1],['ArrowLeft',0]]) {
    let prevented=false;
    run('autoplay(true)');
    assert(shortcuts({key,preventDefault(){prevented=true;}}) && prevented,'Handle slideshow key '+key);
    assert.equal(run('current+1'),route[(first+offset+route.length)%route.length],'Slideshow direction for '+key);
    assert(!run('playing'),'Manual navigation pauses the slideshow');
  }
  for (const direction of [1,-1]) {
    for (let i=0; i<route.length; i++) {
      const expected = route[(first + direction*i + route.length) % route.length];
      assert.equal(run('current+1'), expected, 'Unexpected slide at step ' + i);
      assert.equal(get('caption').textContent, catalog.prints[expected-1].title);
      assert.equal(Number(get('res').textContent.split('/')[0]), route.indexOf(expected)+1, 'Slideshow position');
      assert.equal(get('noteNumber').textContent,'Print '+String(expected).padStart(2,'0'), 'Notes retain permanent print number');
      assert.equal(Number(get('res').textContent.split('/')[1]), ids.length, 'Slideshow total');
      run('stepPhoto('+direction+',true)');
    }
    assert.equal(run('current+1'), route[first], 'Slideshow must wrap back to its first print');
  }
  return { frames:faces.length, main:main.length, room:room.length, walkCards:links.length, slides:route.length };
}
