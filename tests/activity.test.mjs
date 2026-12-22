import assert from 'node:assert/strict';
import test from 'node:test';
import { Script } from 'node:vm';
import { pathAreas, validBatch, walkAreas } from '../.github/cloudflare/counts.mjs';
import { catalogPath, generatedFiles, trackedWalks } from '../scripts/catalog-core.mjs';
import { read } from '../scripts/catalog.mjs';

const catalog = JSON.parse(read(catalogPath));
const script = new Script(read('portals/activity.js'));

// Drive the real classic script with a clock and an in-memory /counts sink.
function page({slug, host, navigator={}, origin='https://nathanolsson.com', source=script}={}) {
  const rows=[], timers={}, events={};
  let now=0, state=null, loaded=false, dialog=false;
  const on=(name, fn)=>{events[name]=fn};
  const window={addEventListener:on};
  const document={addEventListener:on, hidden:false, querySelector:()=>dialog,
    body:{classList:{contains:key=>key==='loaded'&&loaded}}};
  source.runInNewContext({
    window, parent:host??window, document, navigator, performance:{now:()=>now},
    location:{origin,pathname:slug?'/3d/'+slug+'/':'/',hash:host?'#museum':''},
    setInterval(fn,ms){timers[ms]=fn},
    fetch(url, options){
      assert.equal(url,'/counts');
      assert.equal(options.credentials,'omit');
      const batch=JSON.parse(options.body);
      assert(validBatch(batch), options.body);
      rows.push(...batch);
      return Promise.resolve();
    }
  });
  const api=window.PortfolioActivity;
  if (!slug) api?.museum(()=>state);
  return {window,api,document,rows,timers,
    ready(){loaded=true}, help(value){dialog=value},
    tick(next=state, elapsed=1000){state=next; now+=elapsed; timers[1000]()},
    end(){events.pagehide({persisted:false})},
    count(kind,id){return rows.reduce((n,[k,i,v])=>n+(kind===k && id===i?v:0),0)}
  };
}

test('permanent walk areas survive directory and room reordering', () => {
  const original=[['pantheon',42],['spanish-steps',18],['around-the-bend',22],['split-decision',23],
    ['the-golden-path',46],['beyond-the-parapet',30],['the-keyhole',66]];
  const walks=trackedWalks(catalog);
  assert.deepEqual(walks.slice(0,original.length).map(w=>[w.id,w.print]),original);
  assert.deepEqual(walkAreas,walks.map(({area,print})=>({area,print})));
  const next=structuredClone(catalog);
  next.walks.reverse();
  for(const walk of next.walks)if(walk.slot)walk.slot=7-walk.slot;
  const generated=generatedFiles(next,read);
  for(const file of ['portals/activity.js','.github/cloudflare/counts.mjs'])assert.equal(generated[file],read(file));
});

test('direct walk entries, viewing time, menus and exits reach the right print for every walk', () => {
  for(const {id,area,print} of catalog.walks){
    const p=page({slug:id});
    p.tick();
    p.ready();
    p.tick();p.tick();
    p.api.menu('menu');
    p.help(true);p.tick();p.help(false);
    p.document.hidden=true;p.tick();p.document.hidden=false;
    p.tick(null,61000);
    p.api.wake();p.tick();
    p.end();
    assert.deepEqual(p.rows,[['visit',0,1],['area',area,1],['time',area,3],
      ['menu',print*10+4,1],['exit',area,1]],id);
  }
});

test('preloading The Keyhole is silent and a live gallery visit uses just the parent timer', () => {
  const p=page(), child=page({slug:'the-keyhole',host:p.window});
  assert.deepEqual(child.timers,{});
  p.tick({area:3});
  child.api.menu('hold');
  p.tick(null);
  p.api.walk(66);
  p.tick({walk:66});
  child.api.menu('hold');
  p.tick();
  p.tick(null);
  p.tick({area:3});
  p.end();
  assert.deepEqual(p.rows,[['visit',0,1],['area',3,2],['time',3,2],['path',172,1],['area',13,1],
    ['time',13,2],['hold',664,1],['path',185,1],['exit',3,1]]);
  assert.equal(child.rows.length,0);
});

test('the still, a real walk and an unknown walk keep separate attribution', () => {
  const p=page();
  p.api.photo(65,false);
  p.tick({area:6,read:66});
  p.api.walk(999);
  p.tick({walk:999});
  p.api.walk(66);
  p.tick({walk:66});p.end();
  assert.equal(p.count('open',66),1);
  assert.equal(p.count('read',66),1);
  assert.equal(p.count('time',6),1);
  assert.equal(p.count('time',13),1);
  assert.equal(p.count('exit',13),1);
  assert.equal(p.count('path',175),1);
});

test('all original paths keep their exact keys, including under future catalogue growth', () => {
  // Exercise the actual encoder, including the diagonal which enter() skips.
  const start=read('portals/activity.js').replace('function enter(next) {',
    'window.key = pathKey; function enter(next) {');
  const {key}=page({source:new Script(start)}).window;
  const seen=new Set();
  for(let from=0;from<48;from++)for(let to=0;to<48;to++){
    const id=key(from,to), k=Math.max(from,to);
    if(k<13)assert.equal(id,13*from+to);
    else assert(id>=k*k && id<(k+1)**2);
    assert.deepEqual(pathAreas(id),{from,to});
    assert.equal(validBatch([['path',id,1]]),k<7+catalog.walks.length);
    seen.add(id);
  }
  assert.equal(seen.size,48*48);
});

test('local previews, Studio, privacy controls and Do Not Track never start counters', () => {
  for(const options of [{origin:'null'},{origin:'http://127.0.0.1:8000'},{origin:'https://studio.nathanolsson.com'},
    {navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'1'}}]){
    const p=page({...options,slug:'the-keyhole'});
    assert.equal(p.api,undefined);
    assert.deepEqual(p.timers,{});
  }
});
