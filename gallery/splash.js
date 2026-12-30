// Start one small photograph as soon as the catalogue is available.
window.museumSplash = (() => {
  'use strict';
  const image = document.getElementById('guidePrint');
  let slowTransfer = false;
  function constrained() {
    const link = window.navigator?.connection;
    return slowTransfer || !!link?.saveData || ['slow-2g','2g','3g'].includes(link?.effectiveType) ||
      (link?.downlink > 0 && link.downlink <= 3);
  }
  let selected;
  function photo() {
    if (selected !== undefined) return selected;
    const { photoTitles, displaySizes, offDisplay = [], splashExcluded = [] } = window.museumCollection;
    const excluded = new Set([...offDisplay, ...splashExcluded]);
    const pool = photoTitles.map((_, id) => id).filter(id => !excluded.has(id + 1));
    selected = pool[Math.floor(Math.random() * pool.length)];
    const [w, h] = displaySizes[selected];
    const scale = Math.min(1, 1440 / Math.max(w, h));
    image.width = Math.round(w * scale);
    image.height = Math.round(h * scale);
    image.alt = photoTitles[selected];
    image.src = 'gallery/splash/' + String(selected + 1).padStart(2, '0') + '.avif';
    return selected;
  }
  if (!location.hash) photo();

  async function loadGallery() {
    if (selected !== undefined) {
      // Give the photo a paint before the heavy scripts. A stalled or broken
      // image must never block gallery entry or its wall-sheet fallback.
      await new Promise(resolve => {
        // Frames pause in inactive tabs. Bound the entire wait, including paint.
        const timer = setTimeout(resolve, 1200);
        const done = () => { clearTimeout(timer); resolve(); };
        image.decode().then(() => requestAnimationFrame(() => requestAnimationFrame(done)), done);
      });
    }
    // Check the actual museum canvas before transferring the room assets.
    // Work browsers may disable WebGL even when the API exists.
    const gl = document.getElementById('view').getContext('webgl2', {
      alpha: false, antialias: false, depth: true
    });
    if (!gl) throw new DOMException('WebGL 2 unavailable', 'NotSupportedError');
    // Download in parallel and execute in template order, including on file:.
    // A failed materials request can still have mural scripts queued behind it.
    window.galleryMaterials = {};
    const scripts = document.getElementById('galleryAssets').content.querySelectorAll('script');
    await Promise.all(Array.from(scripts, source => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.async = false;
      script.src = source.getAttribute('src');
      script.onload = () => {
        // The same-origin entry sheet is large enough to estimate throughput
        // on browsers without connection hints. Ignore disk and cached reads.
        if (script.src.split('?')[0].endsWith('/materials.js')) {
          const timing = window.performance?.getEntriesByName?.(script.src).at(-1);
          if (timing?.transferSize > 0 && timing.encodedBodySize >= 100000) {
            slowTransfer = timing.encodedBodySize * 8 <= 3000 * (timing.responseEnd - timing.responseStart);
          }
        }
        resolve();
      };
      script.onerror = () => reject(new Error('Failed to load ' + script.src));
      document.head.append(script);
    })));
    await decodeTiles(window.galleryMaterials.atlasTiles);
    return gl;
  }

  async function decodeTiles(tiles) {
    if (tiles) await Promise.all(Object.entries(tiles).map(async ([number, url]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      tiles[number] = image;
    }));
  }

  // A slow or unavailable upgrade must never prevent entry or hide the first
  // sheet. Decode every update before handing the replacement to the renderer.
  async function loadDetail(url, mural = false) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(url, {priority:'low'});
        if (!response.ok) throw Error('Wall detail unavailable');
        const data = await response.json();
        if (mural) {
          const layers = {darkroom:data.darkroom, bath:data.bath};
          await decodeTiles(layers);
          return layers;
        }
        const {atlas, atlasTiles} = data;
        const sheet = new Image();
        sheet.src = atlas;
        await Promise.all([sheet.decode(), decodeTiles(atlasTiles)]);
        sheet.tiles = atlasTiles;
        return sheet;
      } catch {
        if (!attempt) await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }
    return null;
  }

  return { photo, loadGallery, loadDetail, constrained };
})();
