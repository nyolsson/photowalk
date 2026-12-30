import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const html = read('3d/beyond-the-parapet/index.html');
const surfaces = html.match(/<script>([^<]*window\.walkSurfaces[^<]*)<\/script>/)[1];
const maps = read('portals/maps.js');
const keys = ['print','fields','cliff','roof','casa'];
const pack = size => Object.fromEntries(keys.map(key => [key,size+'/'+key]));

function open(...failed) {
  const window = {walkEntry:pack('small'),addEventListener(){}};
  const requests = [], warnings = [], print = {};
  const document = {
    currentScript:{dataset:{pack:'textures.js'}},
    getElementById:() => print,
    createElement(){
      const canvas = {getContext:()=>({fillRect(){canvas.color = this.fillStyle;}})};
      return canvas;
    },
    head:{append(script){
      requests.push(script.src);
      window.walkTextures = pack('full');
      script.onload();
    }}
  };
  runInNewContext(surfaces,{window});
  runInNewContext(maps,{
    window, document, performance:{now:()=>0}, setTimeout(){},
    console:{warn(message,key){warnings.push(key);}},
    Image:class {async decode(){if (failed.includes(this.src)) throw Error(this.src);}}
  });
  return {loader:window.WalkMaps, requests, warnings, print};
}

test('one unavailable surface keeps ten peers and all five later upgrades',async () => {
  const {loader, requests, warnings} = open('assets/surfaces/asphalt_02_nor_gl.jpg');
  const images = Object.fromEntries(await loader.first());
  assert.equal(Object.keys(images).length,16);
  assert.equal(Object.values(images).filter(img=>img.src?.startsWith('assets/surfaces/')).length,10);
  assert.equal(images.asphalt_02_nor_gl.color,'#8080ff');
  assert.deepEqual(warnings,['asphalt_02_nor_gl']);
  assert.deepEqual(requests,[]);
  const tex = Object.fromEntries(Object.entries(images).map(([key,image])=>[key,{image,dispose(){}}]));
  await loader.detail(tex,()=>{},{preloadMs:500});
  for (const key of keys) assert.equal(tex[key].image.src,'full/'+key);
  assert.equal(tex.patina.image,images.patina);
  assert.equal(tex.asphalt_02_nor_gl.image,images.asphalt_02_nor_gl);
});

test('a failed preview loads the full pack without dropping any external surfaces',async () => {
  const {loader, requests, print} = open('small/cliff');
  const images = Object.fromEntries(await loader.first());
  assert.deepEqual(requests,['textures.js']);
  assert.equal(print.src,'full/print');
  for (const key of keys) assert.equal(images[key].src,'full/'+key);
  assert.equal(Object.values(images).filter(img=>img.src.startsWith('assets/surfaces/')).length,11);
});

test('an unusable required pack still reports the failure',async () => {
  await assert.rejects(open('small/cliff','full/cliff').loader.first(),/full\/cliff/);
});
