import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

// Control map decoding to exercise closing the walk during its first load.
function mount() {
  const events={}, calls=[], maps=Promise.withResolvers();
  const resource=name=>({dispose(){calls.push(name);}});
  const noop=()=>{};
  const ctx={document:{documentElement:{classList:{toggle:noop}},currentScript:{dataset:{}},
    getElementById:()=>({querySelectorAll:()=>[]})},location:{hash:''},matchMedia:()=>({matches:false}),
    cancelAnimationFrame:noop,clearTimeout:noop,addEventListener(type,fn){events[type]=fn;},
    WalkMaps:{first:()=>maps.promise},
    THREE:{WebGLRenderer:class {setClearColor(){} dispose(){calls.push('renderer');}},
      Texture:class {constructor(){calls.push('upload');}}}};
  ctx.window=ctx.parent=ctx;
  for(const path of ['portals/inside.js','portals/walk.js'])runInNewContext(read(path),ctx);
  const player=new ctx.PhotoWalk();
  let begin;
  ctx.MuseumVisit.connect=fn=>{begin=fn;};
  player.bindControls=noop;
  const material=resource('material'), geometry=resource('geometry'), texture=resource('texture');
  player.mount({size:noop,tex:{one:texture,two:texture},dispose:resource('scene').dispose,
    scene:{traverse(visit){
      visit({geometry,material});
      visit({geometry,material:[material,resource('second')]});
    }}});
  return {player,begin,maps,calls,hide:persisted=>events.pagehide({persisted})};
}

test('Back/Forward cache keeps the scene alive, final close disposes each shared object once',()=>{
  const {player,hide,calls}=mount();
  player.ready=true;
  hide(true);
  assert.equal(player.ready,true);
  assert.deepEqual(calls,[]);
  hide(false);
  hide(false);
  assert.equal(player.ready,false);
  assert.deepEqual(calls.sort(),['geometry','material','scene','second','texture']);
});

test('an async map finishing after close cannot revive a walk',async()=>{
  const {player,hide,calls,begin,maps}=mount();
  const result=begin();
  hide(false);
  maps.resolve([['wall',{}]]);
  await result;
  assert.equal(player.ready,false);
  assert.deepEqual(calls.sort(),['geometry','material','renderer','scene','second','texture']);
});

test('Spark credits appear once on a rendered sort without polling paused walks',async()=>{
  // Use real Three objects with the two Spark constructors stubbed. The test
  // context has no animation scheduler, including while the layer is loading.
  const T=runInNewContext(read('vendor/three.min.js')+'\nTHREE');
  const credit={hidden:true},scene=new T.Scene(),cam=new T.Camera();
  let rendered=0;
  class SparkRenderer extends T.Object3D {
    onAfterRender(){rendered++;}
    dispose(){}
  }
  class SplatMesh extends T.Object3D {dispose(){}}
  const source=read('portals/splats/start.js').replace(/^import .*$/gm,'').replace('export async','async');
  const attach=runInNewContext(source+'\nattach',{T,SparkRenderer,SplatMesh,PackedSplats:class{},
    document:{getElementById:()=>credit}});
  const dispose=await attach('spanish-steps',scene,{},cam,()=>{});
  const spark=scene.children.find(o=>o instanceof SparkRenderer);
  spark.onAfterRender();
  assert.equal(credit.hidden,true);
  spark.activeSplats=42;
  spark.onAfterRender();
  assert.equal(credit.hidden,false);
  assert.match(credit.textContent,/42 Gaussian splats/);
  assert.equal(spark.onAfterRender,SparkRenderer.prototype.onAfterRender);
  assert.equal(rendered,2);
  dispose();
  assert.equal(scene.children.length,0);
});
