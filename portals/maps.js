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
  // External surfaces have no counterpart in the full pack. Start them
  // alongside the previews and recover each one independently on entry.
  const surfaces = Object.entries(window.walkSurfaces || {}).map(([key, [src, color]]) => ({
    key, color, image: decode(src).catch(error => { console.warn('Using neutral surface', key, error); })
  }));

  function solid(color) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d');
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    return canvas;
  }

  async function first(sources) {
    const images = await prepared || await prepare(sources || await fullPack());
    if (!surfaces.length) return images;
    const result = images.slice();
    for (const {key, image, color} of surfaces) result.push([key, await image || solid(color)]);
    return result;
  }

  function fit(image, limit, width = limit) {
    if (!limit || image.naturalWidth <= limit) return image;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round(image.naturalHeight * width / image.naturalWidth);
    canvas.getContext('2d').drawImage(image, 0, 0, width, canvas.height);
    return canvas;
  }

  // Prefer pauses in actual input. A held button or walking into a wall
  // must never strand the preview maps. Even continuous input gets one
  // upload at a time, spaced out to keep the controls responsive.
  let quietAt = 0;
  const moving = () => { quietAt = performance.now() + 200; };
  window.addEventListener('keydown', moving, true);
  window.addEventListener('pointermove', e => {
    if (e.buttons || e.pointerType === 'touch') moving();
  }, true);
  window.addEventListener('wheel', moving, {capture:true, passive:true});
  async function quietFrame() {
    const deadline = performance.now() + 400;
    do {
      await new Promise(requestAnimationFrame);
    } while (!ended && performance.now() < Math.min(quietAt, deadline));
  }

  // Keep material bindings and sampler settings. Three needs new GPU storage
  // when a texture changes size. Spread large uploads across distinct frames.
  async function refine(textures, refresh, {sources, limit, width, print, preloadMs} = {}) {
    // During scene construction the cover hides uploads. If the pack is
    // late, wait for input pauses again as soon as that window closes.
    const until = preloadMs ? performance.now() + preloadMs : 0;
    if (!preloadMs) {
      if (!await prepared || ended) return;
      await quietFrame();
    }
    if (ended) return;
    const maps = sources || await fullPack();
    if (ended || (preloadMs && !await prepared)) return;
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
        if (performance.now() >= until) await quietFrame();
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

  function detail(textures, refresh, options) {
    const run = () => refine(textures, refresh, options).catch(error => console.warn('Keeping entry textures', error));
    if (options?.preloadMs) {
      const timeout = new Promise(resolve => setTimeout(resolve,options.preloadMs));
      return Promise.race([run(),timeout]);
    }
    setTimeout(run,420);
  }
  return {first, fit, detail, showPrint, decode};
})();
