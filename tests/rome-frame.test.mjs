import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {read} from '../scripts/catalog.mjs';

const THREE = runInNewContext(read('vendor/three.min.js') + '\nTHREE');
const passage = read('3d/arches-after-dark/passage.js');
const noop = () => {};

// Project the four corners of each real print through its calibrated
// projector and the live camera. Compare them with CSS object-fit: contain.
test('both Rome prints stay registered on Explore, resize and guided arrival', async () => {
  const nodes = {}, element = key => nodes[key] ??= {querySelector:() => element('h1'), setAttribute:noop};
  const classList = {add:noop,remove:noop,contains:() => true};
  element('returnToMuseum').classList = classList;
  let maps;
  const ctx = {
    THREE, devicePixelRatio:1, document:{getElementById:element, body:{classList}},
    MuseumVisit:{motionEnabled:false,arrive:noop},
    window:{
      romeColosseum(T,scene,uniforms) { maps = uniforms; },
      romePiazza:noop, romePerimeter:noop, romeVia:noop, romeGardens:noop,
      romePodium:() => ({children:[{material:{}}]}), buildConstantine:() => new THREE.Group()
    }
  };
  runInNewContext(passage,ctx);
  const renderer = {
    render:noop, setPixelRatio:noop, setSize:noop,
    getScissor:rect => rect, getScissorTest:() => false, setScissor:noop, setScissorTest:noop
  };
  const walk = ctx.window.romePassage({
    ready:true, canvas:{focus:noop}, keys:new Set(), navigation:{reset:noop}, showKeys:noop,
    message:noop, renderer
  },{id:'arches-after-dark'});
  await walk.build(renderer);
  for (const [lens,height] of [[maps.lensA,2868],[maps.lensB,2867]]) {
    if (lens===maps.lensB) nodes.path.onclick();
    for (const [w,h] of [[1280,720],[390,844],[2560,1080],[900,650]]) {
      ctx.innerWidth=w; ctx.innerHeight=h;
      walk.size();
      for (const reset of [false,true]) {
        if (reset) walk.home();
        if (!walk.walking) walk.enter();
        walk.draw();
        const scale = Math.min(w/4300,h/height);
        for (const x of [-1,1]) for (const y of [-1,1]) {
          const p = new THREE.Vector3(x,y,0).applyMatrix4(lens.value.clone().invert()).project(walk.camera);
          assert.ok(Math.abs(p.x*w-x*4300*scale)<.01);
          assert.ok(Math.abs(p.y*h-y*height*scale)<.01);
        }
      }
    }
  }
});
