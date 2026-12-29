// Start one small photograph as soon as the catalogue is available.
window.museumSplash = (() => {
  'use strict';
  const image = document.getElementById('guidePrint');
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
      script.onload = resolve;
      script.onerror = () => reject(new Error('Failed to load ' + script.src));
      document.head.append(script);
    })));
    // The published pack adds lossless updates to the original preview sheet.
    // Decode them before any consumer can see the sheet, including Help.
    const tiles = window.galleryMaterials.atlasTiles;
    if (tiles) await Promise.all(Object.entries(tiles).map(async ([number, url]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      tiles[number] = image;
    }));
    return gl;
  }

  return { photo, loadGallery };
})();
