// Load a full print only for a close view or the slideshow. A classic script
// can supply its data URL even when Safari/Chrome opens the gallery from disk.
// Both consumers share in-flight requests. Failed requests can be retried.
window.MuseumArt = (() => {
  'use strict';
  const cache = new Map();
  const loading = new Map();
  const revisions = { 2: 2, 41: 2, 66: 2, 69: 2, 70: 2 };

  function store(number, data) {
    cache.set(number - 1, data);
  }

  function url(id) {
    if (cache.has(id)) return Promise.resolve(cache.get(id));
    if (!loading.has(id)) {
      const request = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const revision = revisions[id + 1];
        script.src = 'gallery/prints/' + String(id + 1).padStart(2, '0') + '.js' +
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
  return { store, url, blob, cached: id => cache.get(id) };
})();
