import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const T=runInNewContext(read('vendor/three.min.js')+'\nTHREE');
const noop=()=>{};

// Pause a single stage of the actual loader, then close or cache the page.
function mount(hold) {
  const calls=[], events={}, paused=Promise.withResolvers(), resume=Promise.withResolvers();
  const pause=stage=>{if(stage===hold){paused.resolve();return resume.promise;}};
  const element={classList:{add:noop,remove:noop,toggle:noop},focus:noop,querySelectorAll:()=>[],
    addEventListener:noop,setAttribute:noop};
  const nodes={info:{open:false,showModal(){this.open=true;},close(){this.open=false;}}};
  const getElementById=id=>nodes[id]??={...element};
  let begin, printSignal;
  const ctx={
    AbortController,innerWidth:800,innerHeight:500,devicePixelRatio:1,location:{hash:''},
    document:{body:element,head:{append:noop},createElement:()=>element,getElementById,addEventListener:noop},
    matchMedia:()=>({matches:false}),addEventListener(type,fn){events[type]=fn;},
    requestAnimationFrame(){calls.push('frame');},cancelAnimationFrame:noop,clearTimeout:noop,
    coastLighting:{},THREE:{...T,WebGLRenderer:class {
      constructor(){calls.push('renderer');this.capabilities={maxTextureSize:4096};}
      setSize(){} dispose(){calls.push('release renderer');}
    }},
    WalkMaps:{async first(){await pause('maps');return [['stone',{}]];},fit:x=>x,detail(){calls.push('detail');}},
    MuseumVisit:{embedded:true,controls:()=>({reset:noop}),connect:fn=>{begin=fn;},
      showPrint({signal,priority}){assert.equal(priority,'low');printSignal=signal;},
      standby(draw){draw();return pause('standby');}},
    async createCoast(renderer,camera,tex){
      tex.stone.addEventListener('dispose',()=>calls.push('release map'));
      await pause('coast');
      return {eye:1,ground:()=>0,tilt:0,render(){calls.push('draw');},dispose(){calls.push('release coast');}};
    }
  };
  ctx.window=ctx;
  runInNewContext(read('3d/the-keyhole/walk.js'),ctx);
  const done=hold==='print'?undefined:begin();
  return {calls,done,nodes,events,printSignal,paused:paused.promise,resume:resume.resolve,hide:persisted=>events.pagehide({persisted})};
}

test('Keyhole help opens from the photograph without starting the coast renderer',()=>{
  const {nodes,events,calls}=mount('print');
  nodes.help.onclick();
  assert.equal(nodes.info.open,true);
  assert.equal(nodes.dist.textContent,'Camera position');
  nodes.close.onclick();
  assert.equal(nodes.info.open,false);
  events.keydown({code:'Slash',metaKey:true});
  events.keydown({code:'Slash',repeat:true});
  assert.equal(nodes.info.open,false);
  events.keydown({code:'Slash',shiftKey:true});
  assert.equal(nodes.info.open,true);
  assert.deepEqual(calls,[]);
});

for(const stage of ['maps','coast','standby'])test('Keyhole cannot restart after closing during '+stage,async()=>{
  const visit=mount(stage);
  await visit.paused;
  visit.hide(false);
  assert.equal(visit.printSignal.aborted,true);
  visit.resume();
  await visit.done;
  visit.hide(false);
  const expected=stage==='maps'?[]:['renderer','release renderer','release map','release coast'];
  if(stage==='standby')expected.push('draw');
  assert.deepEqual(visit.calls.sort(),expected.sort());
});

test('Keyhole keeps a cached visit alive until final close',async()=>{
  const visit=mount('standby');
  await visit.paused;
  visit.hide(true);
  assert.equal(visit.printSignal.aborted,false);
  visit.resume();
  await visit.done;
  assert.deepEqual(visit.calls,['renderer','draw','draw','frame','detail']);
  visit.hide(false);
  assert.deepEqual(visit.calls.slice(5),['release coast','release map','release renderer']);
});

// Use the same cooperative yield as terrain and water construction while
// avoiding the full arch and shoreline geometry in this lifecycle test.
for(const step of [1,2,3])test('closing the Keyhole during tide setup at yield '+step,async()=>{
  const lifetime=new AbortController(), calls=[];
  let steps=0,now=0;
  const window={scheduler:{async yield(){await Promise.resolve();if(++steps===step)lifetime.abort();}}};
  const src=read('3d/the-keyhole/coast.js');
  const code=src.slice(src.indexOf('let sliceStart='),src.indexOf('const T=THREE'));
  const checkpoint=runInNewContext(code+'checkpoint',{window,signal:lifetime.signal,performance:{now:()=>now+=10}});
  const surf={texture:{image:{data:new Uint8Array(4),width:1,height:1}},advance:noop,dispose(){calls.push('surf');}};
  const ocean={advance(){calls.push('advance');},dispose(){calls.push('ocean');}};
  const fish={dispose(){calls.push('fish');}};
  runInNewContext(read('3d/the-keyhole/tide.js'),{window,makeSurf:()=>surf,createKeyholeOcean:()=>ocean,makeShoal:()=>fish});
  const uniforms={};
  const result=window.createTide({T,uniforms,stones:[],shadows:[],waterline:[],shore:()=>0,ground:()=>0,
    signal:lifetime.signal,checkpoint,shader:noop,grid:checkpoint});
  uniforms.contacts.value.addEventListener('dispose',()=>calls.push('rocks'));
  await assert.rejects(result,{name:'AbortError'});
  const expected=['rocks'];
  if(step>=2)expected.push('surf','ocean');
  if(step===3)expected.push('advance','fish');
  assert.deepEqual(calls.sort(),expected.sort());
});
