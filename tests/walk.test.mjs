import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { walks as publicPaths } from '../.github/cloudflare/routes.mjs';
import { catalogPath, generatedFiles } from '../scripts/catalog-core.mjs';
import { read, root } from '../scripts/catalog.mjs';
import { planWalk } from '../scripts/new-walk.mjs';
import { inventory, validate } from '../scripts/validate.mjs';

const base = JSON.parse(read(catalogPath));
// Live Photos already have a video action and cannot host a second experience.
const films = new Set([...read('index.html').matchAll(/<video\b[^>]*\bdata-print\s*=\s*["'](\d+)["']/g)].map(m => Number(m[1])));
const photo = base.prints.find(p => !base.offDisplay?.includes(p.id) && !films.has(p.id) && !base.walks.some(w => w.print === p.id));
const thumb = readFileSync(join(root,'3d/thumbs/'+base.walks[0].id+'.webp'));
const input = {print:photo.id,id:'fixture-new-walk',thumb};

test('the starter adds a doorway without changing the number of prints or the room order', () => {
  const catalog = structuredClone(base);
  catalog.prints[photo.id-1].title = 'Walk <one> & "two"';
  const before = {...generatedFiles(catalog,read),[catalogPath]:JSON.stringify(catalog)};
  const output = planWalk({...input,load:file => before[file] ?? read(file)});
  const next = JSON.parse(output[catalogPath]);
  assert.deepEqual(next.walls,base.walls);
  assert.deepEqual(next.prints,catalog.prints);
  assert.deepEqual(next.walks.at(-1),{id:input.id,print:photo.id,area:7+base.walks.length});
  assert(output['portals/activity.js'].includes("'"+input.id+"': "+photo.id));
  assert(output['.github/cloudflare/counts.mjs'].includes(','+photo.id+'];'));
  for (const file of ['index.html','gallery/index.html','templates/walk/index.html', ...next.walks.map(w => '3d/'+w.id+'/index.html')]) {
    assert(output[file].includes('portals/activity.js?v=4.'+next.walks.length+'"'),file);
  }
  for (const file of ['index.html','gallery/index.html','3d/index.html','3d/arches-after-dark/index.html','3d/colosseum-at-blue-hour/index.html']) {
    for (const script of ['registry','partners']) {
      assert(output[file].includes(script+'.js?v='),file);
      assert.equal(output[file].split(script+'.js?v=')[1].split(/[&"]/)[0].split('.').at(-1),String(next.walks.length),file);
    }
  }
  const files = inventory(root);
  for (const file of Object.keys(output)) if (file.startsWith('3d/')) files.add(file);
  const result = validate({files,
    load:file => output[file] ?? before[file] ?? read(file),
    binary:file => output[file] ?? readFileSync(join(root,file))
  });
  assert.equal(result.walks,base.walks.length+1);
  assert.equal(result.slides,base.walls.flatMap(w=>w.ids).length);
  assert(result.warnings.some(s => s.includes(input.id) && s.includes('demonstration')));
});

test('the starter refuses a second walk on a linked print or a reused slug', () => {
  assert.throws(()=>planWalk({...input,print:base.walks[0].print}),/already has a walk/);
  assert.throws(()=>planWalk({...input,id:base.walks[0].id}),/already has a walk/);
});

test('the starter and validator reserve short URLs and inherited route names', () => {
  for (const id of [...Object.values(publicPaths),'constructor']) {
    assert.throws(()=>planWalk({...input,id}), /Reserved public walk path/, id);
    const walk = {id,print:photo.id,area:7+base.walks.length};
    const catalog = JSON.stringify({...base,walks:[...base.walks,walk]});
    assert.throws(()=>validate({files:new Set(),load:file=>file===catalogPath?catalog:read(file)}),
      /Reserved public walk path/, id);
  }
});

// Run the generated scene and its shared controls with only the elements the
// starter supplies. A permissive getElementById hides missing controls.
for (const mobile of [false,true]) test('standalone starter on '+(mobile?'touch':'desktop')+' shows the photograph and waits for Explore', async () => {
  const output = planWalk(input), dir = '3d/'+input.id+'/';
  const html = output[dir+'index.html'];
  const noop = () => {}, nodes = {}, requests = [], classes = new Set();
  const classList = {add:name=>classes.add(name),remove:name=>classes.delete(name),
    toggle:(name,on)=>on?classes.add(name):classes.delete(name)};
  for (const [,id] of html.matchAll(/\sid="([^"]+)"/g)) {
    assert(!nodes[id], 'Duplicate #'+id);
    nodes[id] = {style:{},classList,addEventListener:noop,focus:noop,setPointerCapture:noop};
  }
  const enter = html.match(/<button\b[^>]*\sid="enter"[^>]*>([\s\S]*?)<\/button>/)[1];
  assert.match(enter, /\sid="enterText"[^>]*>\s*Explore\s*</);
  const legend = html.match(/<div id="instructions"[^>]*>([\s\S]*?)<\/div>/)[1];
  assert.doesNotMatch(legend, /\sid=/, 'Cloning the movement legend must not duplicate help panel IDs');
  nodes.instructions.querySelectorAll = () => [];
  nodes.instructions.cloneNode = () => ({childNodes:[legend]});
  nodes.desktopHelp.replaceChildren = text => nodes.desktopHelp.textContent = text;
  assert.match(html, /\sid="stick"[^>]*>\s*<span\b/);
  nodes.stick.firstElementChild = {style:{}};
  nodes.info.showModal = () => nodes.info.open = true;
  nodes.info.close = () => nodes.info.open = false;
  const document = {documentElement:{classList},body:{classList},head:{append:script=>requests.push(script)},
    getElementById:id=>nodes[id] ?? null,createElement:()=>({remove(){}}),addEventListener:noop};
  let draws = 0;
  const ctx = {document,URL,location:new URL('file:///'+dir+'index.html'),matchMedia:()=>({matches:mobile}),
    innerWidth:900,innerHeight:600,devicePixelRatio:1,performance,Image:class {async decode(){}},
    addEventListener:noop,removeEventListener:noop,setTimeout:noop,clearTimeout:noop,requestAnimationFrame:noop,
    THREE:{...runInNewContext(read('vendor/three.min.js')+'\nTHREE'),
      WebGLRenderer:class {setClearColor(){} setPixelRatio(){} setSize(){} render(){draws++;}}}};
  ctx.window = ctx.parent = ctx;
  for (const [tag,src] of html.matchAll(/<script\b[^>]*\ssrc="([^"?]+)[^"]*"[^>]*>/g)) {
    const path = join(dir,src);
    if (!/(?:^|\/)(navigation|art|inside|entry|maps|walk)\.js$/.test(path)) continue;
    document.currentScript = {src:new URL(src,ctx.location).href,dataset:Object.fromEntries([...tag.matchAll(/\sdata-([\w-]+)="([^"]+)"/g)].map(([,k,v])=>[k,v]))};
    runInNewContext(output[path] ?? read(path),ctx,{filename:path});
  }
  assert.equal(requests[0].src.split('?')[0],new URL('../../'+photo.asset,ctx.location).href);
  runInNewContext(read(photo.asset),ctx);
  requests[0].onload();
  await new Promise(resolve=>setImmediate(resolve));
  assert(nodes.print.src.startsWith('data:image/avif;base64,'));
  assert(nodes.print.src === nodes.wash.src);
  assert.equal(nodes.desktopHelp.hidden,mobile);
  assert.equal(nodes.mobileHelp.hidden,!mobile);
  if (mobile) assert(nodes.touchGuide.innerHTML);
  else assert.equal(nodes.desktopHelp.textContent,legend);
  assert.equal(draws,0);
  const entering = nodes.enter.onclick();
  assert.equal(nodes.enter.disabled,true);
  assert.equal(nodes.enterText.textContent,'Loading…');
  await entering;
  assert(draws > 0 && classes.has('walk'));
  assert.equal(nodes.enterText.textContent,'Explore');
  assert.equal(nodes.enter.disabled,false);
  if (mobile) {
    const touch = {pointerType:'touch',pointerId:1,button:0,clientX:80,clientY:400,timeStamp:0};
    nodes.view.onpointerdown(touch);
    assert.equal(nodes.stick.hidden,false);
    nodes.view.onpointermove({...touch,clientY:350});
    assert(nodes.stick.firstElementChild.style.transform);
    nodes.view.onpointerup({...touch,type:'pointerup'});
    assert.equal(nodes.stick.hidden,true);
  }
  nodes.help.onclick();
  assert(nodes.info.open);
  nodes.close.onclick();
  assert(!nodes.info.open);
  nodes.clean.onclick();
  assert(classes.has('clean'));
  nodes.home.onclick();
  assert(!classes.has('clean') && !classes.has('walk'));
  nodes.enter.onclick();
  assert(classes.has('walk'));
});

test('the starter rejects path traversal, invalid thumbnails and stale data', () => {
  assert.throws(()=>planWalk({...input,id:'../outside'}),/slug/);
  assert.throws(()=>planWalk({...input,thumb:Buffer.from('invalid')}),/WebP/);
  assert.throws(()=>planWalk({...input,load:name=>name==='3d/registry.js'?'':read(name)}),/Reconcile/);
});
