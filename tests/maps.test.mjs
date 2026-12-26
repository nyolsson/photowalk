import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

for (const persisted of [false,true]) {
  test('late pack after pagehide ' + (persisted ? 'can refine a cached page' : 'skips retired textures'), async () => {
    const events = {}, decoded = [];
    let request, refreshes = 0, reads = 0;
    const window = {walkEntry:{wall:'preview'},addEventListener(type, fn){events[type]=fn;}};
    const document = {
      currentScript:{dataset:{pack:'textures.js'}},getElementById(){},
      createElement(){return {};},head:{append(script){request=script;}}
    };
    runInNewContext(readFileSync(new URL('../portals/maps.js',import.meta.url),'utf8'), {
      window, document, Image:class {async decode(){decoded.push(this.src);}},
      performance:{now:()=>0}, requestAnimationFrame:fn=>fn(), setTimeout(){}
    });
    const wall = {dispose(){}};
    const detail = window.WalkMaps.detail({wall},()=>refreshes++,{preloadMs:500});
    assert.equal(request.src,'textures.js');
    events.pagehide({persisted});
    window.walkTextures = {get wall(){reads++;return 'full';}};
    request.onload();
    await detail;
    assert.deepEqual(decoded,persisted?['preview','full']:['preview']);
    assert.equal(reads,persisted?1:0);
    assert.equal(refreshes,persisted?1:0);
  });
}

for (const continuous of [false,true]) {
  test('wall texture upgrades before release during ' + (continuous ? 'continuous movement' : 'a stationary hold'), async () => {
    const events = {}, frames = [];
    let now = 0;
    const window = {
      walkEntry: {wall:'small'},
      addEventListener(type, fn) { events[type] = fn; }
    };
    runInNewContext(readFileSync(new URL('../portals/maps.js', import.meta.url),'utf8'), {
      window, document:{currentScript:{dataset:{}}, getElementById(){}},
      Image:class {async decode(){}}, performance:{now:()=>now},
      requestAnimationFrame:fn=>frames.push(fn), setTimeout:fn=>fn()
    });
    const wall = {dispose(){}};
    let refreshed = 0;
    events.pointerdown?.({pointerId:1});
    const drag = () => events.pointermove?.({buttons:1,pointerType:'mouse'});
    drag();
    window.WalkMaps.detail({wall},()=>refreshed++,{sources:{wall:'large'}});
    for (let i=0;i<12 && !refreshed;i++) {
      await new Promise(setImmediate);
      now += 100;
      if (continuous) { drag(); events.keydown({code:'KeyW'}); }
      frames.shift()?.(now);
    }
    assert.equal(refreshed,1);
    assert.equal(wall.image.src,'large');
    assert.equal(wall.needsUpdate,true);
  });
}

for (const late of [false,true]) {
  test('covered print upgrade ' + (late ? 'falls back to a quiet frame after the deadline' : 'finishes before entry'), async () => {
    const frames = [], pack = Promise.withResolvers();
    const window = {walkEntry:{wall:'preview'}, addEventListener(){}};
    let now = 0, timeout, refreshed = 0;
    runInNewContext(readFileSync(new URL('../portals/maps.js',import.meta.url),'utf8'), {
      window, document:{currentScript:{dataset:{}},getElementById(){}},
      Image:class {async decode(){if (this.src==='full') await pack.promise;}},
      performance:{now:()=>now}, requestAnimationFrame:fn=>frames.push(fn),
      setTimeout(fn,ms){timeout=()=>{now=ms;fn();};}
    });
    const wall = {image:{src:'preview'},dispose(){}};
    const entry = window.WalkMaps.detail({wall},()=>refreshed++,{sources:{wall:'full'},preloadMs:500});
    if (late) {
      timeout();
      await entry;
      assert.equal(wall.image.src,'preview');
      pack.resolve();
      await new Promise(setImmediate);
      assert.equal(refreshed,0);
      frames.shift()();
    } else {
      pack.resolve();
      await entry;
      assert.equal(frames.length,0);
    }
    await new Promise(setImmediate);
    assert.equal(wall.image.src,'full');
    assert.equal(refreshed,1);
  });
}
