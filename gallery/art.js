// Load a full print only for a close view or the slideshow. A classic script
// can supply its data URL even when Safari/Chrome opens the gallery from disk.
// The Index keeps only eight full prints. Its previews use the smaller splash files.
window.MuseumArt = (() => {
  'use strict';
  // Resolve relative to this script on the museum, Index and walk pages,
  // including local files and sites mounted below a path prefix.
  const source = window.document?.currentScript;
  const index = source?.dataset.index !== undefined;
  const folder = source?.src ? new URL('prints/', source.src).href : 'gallery/prints/';
  const cache = new Map();
  const loading = new Map();
  const revisions = { 2: 2, 41: 2, 66: 2, 69: 2, 70: 2 };

  function store(number, data) {
    cache.set(number - 1, data);
    if (index && cache.size > 8) cache.delete(cache.keys().next().value);
  }

  function url(id, priority = 'auto') {
    if (cache.has(id)) return Promise.resolve(cache.get(id));
    if (!loading.has(id)) {
      const request = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.fetchPriority = priority;
        const revision = revisions[id + 1];
        script.src = folder + String(id + 1).padStart(2, '0') + '.js' +
          (revision ? '?v=' + revision : '');
        script.onload = script.onerror = () => {
          script.remove();
          loading.delete(id);
          if (cache.has(id)) resolve(cache.get(id));
          else reject(new Error('Missing gallery print ' + (id + 1)));
        };
        document.head.append(script);
      });
      loading.set(id, request);
    }
    return loading.get(id);
  }

  async function blob(id) {
    const raw = await url(id);
    const data = raw.slice(raw.indexOf(',') + 1);
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(data)
      : Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
    return new Blob([bytes], { type: 'image/avif' });
  }

  // Help can show an already loaded wall print without starting a download.
  // A child Index may borrow an existing request without filling the room cache.
  return { store, url, blob, cached: id => cache.get(id),
    available: id => cache.get(id) ?? loading.get(id) };
})();
