import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext, runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const THREE = runInNewContext(read('vendor/three.min.js') + '\nTHREE');
const noop = () => {};

// Build the public scenes at both detail levels without creating a WebGL context.
function build(id,coarse) {
  const dir = '3d/'+id+'/', html = read(dir+'index.html');
  let walk;
  const context = createContext({
    THREE, location:{hash:''}, innerWidth:1200, innerHeight:800,
    addEventListener:noop, document:{getElementById:() => ({})},
    PhotoWalk:class { coarse = coarse; mount(hooks) { walk = hooks; } }
  });
  context.window = context;
  const run = src => runInContext(src,context);
  run(read('portals/geometry.js'));
  run(read(dir+'textures.js'));
  run(read(dir+'assets/entry.js'));
  assert.deepEqual(Object.keys(context.walkEntry).sort(),Object.keys(context.walkTextures).sort());
  for (const [,extra] of html.matchAll(/<script>(Object.assign\(window.walkEntry.+?)<\/script>/g)) run(extra);
  for (const [,file] of html.matchAll(/<script src="([^/?"]+\.js)[?"]/g)) run(read(dir+file));
  context.casaLettering = () => new THREE.Texture();
  context.sunStudy = () => ({target:{dispose:noop}, n:1536});
  const keys = Object.keys(context.walkEntry);
  for (const key of keys) walk.tex[key] = new THREE.Texture();
  walk.build();
  return {walk,keys};
}

function getShader(material) {
  if (material.isShaderMaterial) return material;
  const shader = {...THREE.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  return shader;
}

for (const id of ['beyond-the-parapet','split-decision']) {
  test(id+' binds each preview and detail map to a scene material', () => {
    for (const coarse of [true,false]) {
      const {walk,keys} = build(id,coarse);
      const bound = new Set();
      walk.scene.traverse(mesh => {
        if (!mesh.material) return;
        const {uniforms} = getShader(mesh.material);
        for (const {value} of Object.values(uniforms)) {
          if (value?.isTexture) bound.add(value);
        }
      });
      assert.deepEqual(keys.filter(key => !bound.has(walk.tex[key])),[]);
      walk.dispose?.();
    }
  });
}
