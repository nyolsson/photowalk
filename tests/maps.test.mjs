import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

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
