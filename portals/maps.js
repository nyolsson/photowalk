// Decode small maps on approach. The parent still decides when to create WebGL.
window.WalkMaps = (() => {
  'use strict';
  const pack = document.currentScript.dataset.pack;
  const paper = document.getElementById('print');
  const wash = document.getElementById('wash');
  const entry = window.walkEntry;
  let ended = false, original;
  window.addEventListener('pagehide', e => { if (!e.persisted) ended = true; }, {capture:true});

  function fullPack() {
    return original ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = pack;
      script.onload = () => resolve(window.walkTextures || window.coastTextures);
      script.onerror = () => reject(new Error('Unable to load ' + pack));
      document.head.append(script);
    });
  }

  async function decode(src) {
    const image = new Image();
    image.decoding = 'async';
    image.src = src;
    await image.decode();
    return image;
  }

  function showPrint(src) {
    paper.src = wash.src = src;
  }

  async function prepare(maps) {
    if (maps.print) showPrint(maps.print);
    return Promise.all(Object.entries(maps).map(async ([key, src]) => [key, await decode(src)]));
  }
  // A failed preview request falls back to the original assets on entry.
  const prepared = entry && prepare(entry).catch(() => null);
  async function first(sources) {
    return await prepared || prepare(sources || await fullPack());
  }

  function fit(image, limit, width = limit) {
    if (!limit || image.naturalWidth <= limit) return image;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round(image.naturalHeight * width / image.naturalWidth);
    canvas.getContext('2d').drawImage(image, 0, 0, width, canvas.height);
    return canvas;
  }

  // Do not compete with dragging, zooming or held movement keys.
  const held = new Set(), pointers = new Set();
  let quietAt = 0;
  const moving = () => { quietAt = performance.now() + 200; };
  window.addEventListener('keydown', e => { held.add(e.code); moving(); }, true);
  window.addEventListener('keyup', e => { held.delete(e.code); moving(); }, true);
  window.addEventListener('pointerdown', e => { pointers.add(e.pointerId); moving(); }, true);
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, e => { pointers.delete(e.pointerId); moving(); }, true);
  }
  window.addEventListener('blur', () => { held.clear(); pointers.clear(); });
  window.addEventListener('wheel', moving, {capture:true, passive:true});
  async function quietFrame() {
    do {
      await new Promise(requestAnimationFrame);
    } while (!ended && (held.size || pointers.size || performance.now() < quietAt));
  }

  // Keep material bindings and sampler settings. Three needs new GPU storage
  // when a texture changes size. Spread large uploads across distinct frames.
  async function refine(textures, refresh, {sources, limit, width, print} = {}) {
    if (!await prepared || ended) return;
    await quietFrame();
    if (ended) return;
    const maps = sources || await fullPack();
    const queue = Object.entries(maps).filter(([key, src]) => textures[key] && src !== entry[key]);
    queue.sort(([a], [b]) => Number(b === 'print') - Number(a === 'print'));
    // Keep remote maps in flight together. For a local pack the bytes are
    // already available, so decode just one at a time to limit peak memory.
    const pending = [];
    while (queue.length || pending.length) {
      if (ended) return;
      while (queue.length && pending.length < (sources ? 3 : 1)) {
        const [key, src] = queue.shift();
        pending.push(decode(src).then(image => ({key, src, image}), error => ({key, error})));
      }
      const {key, src, image, error} = await pending.shift();
      if (error) {
        console.warn('Keeping entry texture', key, error);
        continue;
      }
      try {
        await quietFrame();
        if (ended) return;
        const map = textures[key];
        const bitmap = fit(image, limit, width);
        map.dispose();
        map.image = bitmap;
        map.needsUpdate = true;
        if (key === 'print' && (!print || print === src)) showPrint(src);
        refresh();
      } catch (error) {
        console.warn('Keeping entry texture', key, error);
      }
    }
  }

  function detail(...args) {
    setTimeout(() => {
      refine(...args).catch(error => console.warn('Keeping entry textures', error));
    }, 420);
  }
  return {first, fit, detail, showPrint};
})();
