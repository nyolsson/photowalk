import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {read} from '../scripts/catalog.mjs';

const press = {code:'KeyR',key:'r',target:{}};
const noop = () => {};
test('R levels the museum camera in place and cancels a pending glide', () => {
  const src = read('gallery/museum.js');
  let cleared = false;
  const ctx = {window:{}, visit:{}, shortcuts:()=>false, showPressedKey:noop, clearHover(){ cleared = true; },
    navigation:{reset:noop}, schedule:noop, x:4300,z:6200,yaw:1.12,pitch:.3,galleryZoom:2,route:[{}]};
  runInNewContext(src.slice(src.indexOf('window.onkeydown ='),src.indexOf('window.onkeyup =')),ctx);
  ctx.window.onkeydown(press);
  assert(cleared,'resetting the camera must clear the old hover target');
  assert.deepEqual([ctx.x,ctx.z,ctx.yaw,ctx.pitch,ctx.galleryZoom,ctx.route.length],[4300,6200,1.12,0,1,0]);
});

for (const file of ['portals/walk.js','3d/pantheon/spark-walk.js','3d/the-keyhole/walk.js']) {
  test(file+' levels the view without leaving the walk or changing position or heading', () => {
    const src=read(file);
    const start=src.indexOf("window.addEventListener('keydown'");
    const end=src.indexOf("window.addEventListener('keyup'",start);
    assert(start>=0 && end>start);
    const state={x:2.1,d:8.3,lift:.5,yaw:-.9,pitch:.31,zoom:1.4};
    const ctx={window:{addEventListener:(_,handler)=>handler(press)},info:{open:false},
      movement:new Set(),ready:true,walking:true,active:true,state,hooks:{state,walking:true},
      clearMotion:noop,clear:noop,cancel:noop,refresh:noop,framed:true,tripod:false,
      home:()=>assert.fail('R returned to the original photograph')};
    runInNewContext(src.slice(start,end),ctx);
    assert.deepEqual(state,{x:2.1,d:8.3,lift:.5,yaw:-.9,pitch:0,zoom:1});
    assert(ctx.walking && ctx.active && ctx.hooks.walking);
  });
}
