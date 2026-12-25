// Sample the visible room once a second, independently of the render loop.
// Only counters leave the page. No visitor key, exact position or event times.
(() => {
  'use strict';
  if (!['https://nathanolsson.com', 'https://www.nathanolsson.com'].includes(location.origin) ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  // Generated from the catalogue in permanent analytics area order.
  const walks = { pantheon: 42, 'spanish-steps': 18, 'around-the-bend': 22,
    'split-decision': 23, 'the-golden-path': 46, 'beyond-the-parapet': 30,
    'the-keyhole': 66, 'arches-after-dark': 2, 'colosseum-at-blue-hour': 41 };
  const slug = document.querySelector?.('meta[name="walk-id"]')?.content || location.pathname.split('/')[2];
  const direct = Object.hasOwn(walks, slug) ? walks[slug] : 0;
  // A mismatched or older page must never turn a walk into a viewer visit.
  const areas = new Map(Object.values(walks).map((number, i) => [number, 7 + i]));
  const walkArea = number => areas.get(number);
  const inputs = ['pointerdown', 'keydown', 'wheel', 'pointermove'];
  function listen(wake) {
    for (const event of inputs) document.addEventListener(event, e => {
      if (event !== 'pointermove' || e.buttons) wake();
    }, { passive: true, capture: true });
  }

  // A preloaded frame never starts a second timer. Its parent accounts for
  // the walk only after the first live frame, through the last visible one.
  if (parent !== window) {
    if (direct && location.hash === '#museum') {
      try {
        const host = parent.PortfolioActivity;
        if (host) {
          listen(host.wake);
          window.PortfolioActivity = { menu: kind => host.walkMenu(kind, direct) };
        }
      } catch { /* Unrelated frames have no access to the parent. */ }
    }
    return;
  }

  const pending = new Map();
  let lastInput = performance.now(), area, previous, held = 0, started = false;
  let inspect, identify;
  const wake = () => { lastInput = performance.now(); };
  listen(wake);

  function flush() {
    if (!pending.size) return;
    const body = JSON.stringify([...pending.values()]);
    pending.clear();
    // Best effort. Never wait for a reply during navigation or replay a batch.
    fetch('/counts', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', 'X-Portfolio': '1' }, body
    }).catch(() => {});
  }

  function add(kind, id, n = 1) {
    if (document.hidden || !Number.isInteger(id)) return;
    const key = kind + id;
    const row = pending.get(key);
    if (row) row[2] += n;
    else pending.set(key, [kind, id, n]);
    if (pending.size >= 80 || row?.[2] >= 25) flush();
  }

  // Keep every original 13-by-13 path. For each additional area k append
  // k incoming paths and k+1 outgoing paths, starting at k². See counts.mjs.
  function pathKey(from, to) {
    const k = Math.max(from, to);
    if (k < 13) return from * 13 + to;
    return k * k + (from < k ? from : k + to);
  }

  function enter(next) {
    if (document.hidden || next == null || next === area) return;
    if (!started) {
      add('visit', 0);
      started = true;
    }
    if (area != null) add('path', pathKey(area, next));
    add('area', next);
    area = next;
    previous = null;
    held = 0;
  }

  function tick() {
    if (document.hidden || performance.now() - lastInput > 60000) {
      previous = null;
      return;
    }
    const state = direct
      ? document.body.classList.contains('loaded') && !document.querySelector('dialog[open]') &&
        { area: walkArea(direct) }
      : inspect?.();
    if (!state || (state.walk && !areas.has(state.walk))) { previous = null; return; }
    enter(state.walk ? walkArea(state.walk) : state.area);
    add('time', area);
    if (state.read) add('read', state.read);
    if (state.x != null) {
      const cell = Math.floor(state.z / 400) * 24 + Math.floor(state.x / 400);
      const still = previous && Math.hypot(state.x - previous.x, state.z - previous.z) < 24;
      if (previous) add(still ? 'stop' : 'pass', cell);
      // Wait for the same unobstructed print on three consecutive samples.
      // Credit the first two seconds once it qualifies as a deliberate stop.
      held = still && state.frame && state.frame === previous.frame ? held + 1 : 0;
      if (held === 2) add('view', state.frame);
      if (held >= 2) add('focus', state.frame, held === 2 ? 2 : 1);
    } else held = 0;
    previous = state;
  }

  window.PortfolioActivity = {
    wake,
    museum(read, hit) { inspect = read; identify = hit; },
    photo(id, autoplay) {
      enter(6);
      add(autoplay ? 'auto' : 'open', id + 1);
    },
    zoom(id) { add('zoom', id + 1); },
    walk(number) { wake(); enter(walkArea(number)); },
    walkMenu(kind, number) { if (area != null && area === walkArea(number)) add(kind, number * 10 + 4); },
    menu(kind, target, x, y) {
      const item = direct ? direct * 10 + 4 : identify?.(target, x, y);
      if (item) add(kind, item);
    }
  };
  setInterval(tick, 1000);
  setInterval(flush, 20000);
  document.addEventListener('visibilitychange', () => {
    previous = null;
    if (document.hidden) flush();
    else wake();
  });
  window.addEventListener('pagehide', e => {
    // Mobile browsers sometimes suspend without a final pagehide.
    if (!e.persisted && area != null) pending.set('exit', ['exit', area, 1]);
    flush();
  });
})();
