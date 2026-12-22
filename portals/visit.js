'use strict';
// The gallery owns one child at a time. Scripts can download on approach,
// and a stopped visitor can warm one frame before starting the walk.
window.createMuseumVisit = function ({ stop, canPrepare, redraw, motionEnabled, joystick, walkPercent }) {
  const museum = document.getElementById('museum');
  const stage = document.getElementById('crossing');
  const target = document.getElementById('destination');
  const waiting = document.getElementById('waiting');
  const status = document.getElementById('progress');
  const cancel = document.getElementById('cancelWalk');
  const onDisk = location.protocol === 'file:';
  const base = new URL('./', document.baseURI);
  const preview = base.pathname.includes('/preview/') || base.pathname.startsWith('/phone/');
  const url = entry => new URL('3d/' + entry.id + '/' + (onDisk || preview ? 'index.html' : ''), base).href;
  // Keep print requests relative to the gallery when the address bar shows a walk.
  if (!onDisk && !document.querySelector('base')) {
    const anchor = document.createElement('base');
    anchor.href = base.href;
    document.head.prepend(anchor);
  }
  let mode = 'gallery', item = null, child = null, ready = false;
  let timer, deadline, prepareTimer;
  let preloaded = null, restoreButton = false;

  function clearTimers() {
    clearTimeout(timer);
    clearTimeout(deadline);
    clearTimeout(prepareTimer);
  }

  function unload() {
    clearTimeout(prepareTimer);
    if (child) child.remove();
    child = null;
    preloaded = null;
    ready = false;
  }

  function warm(next) {
    if (mode !== 'gallery' || preloaded === next || navigator.connection?.saveData) return;
    load(next);
  }

  function load(next) {
    if (preloaded === next) return;
    unload();
    const frame = document.createElement('iframe');
    frame.title = next.p.title;
    frame.allowFullscreen = true;
    frame.tabIndex = -1;
    frame.inert = true;
    frame.src = url(next.entry) + '#museum';
    preloaded = next;
    child = frame;
    target.append(frame);
  }

  function prepare() {
    if (!child || mode !== 'gallery' || navigator.connection?.saveData) return;
    if (preloaded.button.hidden || !canPrepare()) {
      prepareTimer = setTimeout(prepare, 240);
      return;
    }
    child.contentWindow.postMessage({ museumVisit: 'prepare' }, onDisk ? '*' : location.origin);
  }

  function showStatus(message) {
    status.textContent = message;
    waiting.hidden = false;
    cancel.focus({ preventScroll: true });
  }

  function fail() {
    clearTimers();
    mode = 'error';
    showStatus('Couldn’t open “' + item.p.title + '”. Check that the walk folder is available, then try again.');
    unload();
  }

  function launch() {
    if (!ready || mode !== 'entering') return;
    mode = 'starting';
    child.contentWindow.postMessage({
      museumVisit: 'start', motion: motionEnabled(),
      joystick: joystick(), walkPercent: walkPercent()
    }, onDisk ? '*' : location.origin);
  }

  function start(next, keyboard) {
    if (mode !== 'gallery') return;
    stop();
    item = next;
    restoreButton = keyboard;
    clearTimeout(prepareTimer);
    mode = 'entering';
    museum.inert = true;
    stage.hidden = false;
    load(next);
    // Keep the last gallery frame in place until the walk has drawn.
    deadline = setTimeout(fail, 45000);
    timer = setTimeout(() => {
      status.textContent = '';
      waiting.hidden = false;
    }, 4000);
    launch();
  }

  function leave(fromHistory = false) {
    if (mode === 'gallery' || mode === 'leaving') return;
    if (!fromHistory && mode === 'inside' && history.state?.photoWalk === item.entry.id) {
      history.back();
      return;
    }
    clearTimers();
    const wasLive = mode === 'inside';
    mode = 'leaving';
    if (child) child.inert = true;
    // Reverse the same blend. Release the scene only after it is invisible.
    target.classList.remove('live');
    waiting.hidden = true;
    const finish = () => {
      unload();
      mode = 'gallery';
      stage.hidden = true;
      museum.inert = false;
      const focus = restoreButton && !item.button.hidden ? item.button : document.getElementById('view');
      focus.focus({ preventScroll: true });
      item = null;
      redraw();
    };
    if (wasLive && motionEnabled()) setTimeout(finish, 360);
    else finish();
  }

  window.addEventListener('popstate', event => {
    if (event.state?.photoWalk) {
      // Forward after returning to the museum opens the bookmarked walk.
      if (mode !== 'inside') location.reload();
    } else if (mode === 'inside') leave(true);
  });
  cancel.onclick = () => leave();
  window.addEventListener('keydown', e => {
    if (mode !== 'gallery' && e.key === 'Escape') {
      e.preventDefault();
      leave();
    }
  });

  window.addEventListener('message', e => {
    // file:// pages have opaque origins. Always require our exact child window.
    if (!child || e.source !== child.contentWindow || (!onDisk && e.origin !== location.origin)) return;
    const message = e.data?.museumVisit;
    if (message === 'ready') {
      ready = true;
      if (mode === 'gallery') prepareTimer = setTimeout(prepare, 220);
      else launch();
    } else if (message === 'live' && mode === 'starting') {
      clearTimers();
      waiting.hidden = true;
      target.classList.add('live');
      mode = 'inside';
      if (!onDisk && !preview) history.pushState({ photoWalk: item.entry.id }, '', url(item.entry));
      window.PortfolioActivity?.walk(item.p.id + 1);
      child.inert = false;
      child.focus({ preventScroll: true });
      child.contentWindow.focus();
    } else if (message === 'failed' && mode === 'gallery') {
      unload();
    } else if (message === 'failed' && (mode === 'entering' || mode === 'starting')) {
      fail();
    } else if (message === 'return' && mode === 'inside') {
      leave();
    }
  });
  return {
    warm, start, url,
    get active() { return mode !== 'gallery'; },
    get inside() { return mode === 'inside' && !child.contentDocument?.querySelector('dialog[open]'); },
    get paused() { return mode !== 'gallery'; },
    get print() { return item?.p.id; },
    get progress() { return 0; }
  };
};
