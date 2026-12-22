'use strict';
// The gallery owns one child at a time. Scripts can download on approach,
// but only a deliberate click starts the walk's WebGL context and intro.
window.createMuseumVisit = function ({ stop, savePose, focusPrint, restore, redraw, motionEnabled, joystick, walkPercent }) {
  const museum = document.getElementById('museum');
  const stage = document.getElementById('crossing');
  const target = document.getElementById('destination');
  const curtain = document.getElementById('curtain');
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
  const ease = t => t * t * (3 - 2 * t);
  let mode = 'gallery', item = null, child = null, ready = false;
  let progress = 0, pose, timer, deadline, animation;
  let preloaded = null, restoreButton = false;

  function clearTimers() {
    clearTimeout(timer);
    clearTimeout(deadline);
    cancelAnimationFrame(animation);
  }

  function unload() {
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

  function tween(ms, tick, done = () => {}) {
    const start = performance.now();
    function step(now) {
      const t = motionEnabled() ? Math.max(0, Math.min(1, (now - start) / ms)) : 1;
      tick(t);
      if (t < 1) animation = requestAnimationFrame(step);
      else done();
    }
    animation = requestAnimationFrame(step);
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
    pose = savePose();
    mode = 'entering';
    museum.inert = true;
    stage.hidden = false;
    load(next);
    // Start WebGL during the approach. The gallery stays on screen until
    // the child has actually drawn, even when the network is slow.
    deadline = setTimeout(fail, 45000);
    timer = setTimeout(() => {
      status.textContent = '';
      waiting.hidden = false;
    }, 4000);
    launch();
    if (motionEnabled() && item.entry.pushIn !== false) {
      tween(620, t => {
        progress = ease(t);
        focusPrint(pose, item.p, progress);
      });
    }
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
    const opacity = Number(curtain.style.opacity);
    tween(wasLive ? 400 : 130, t => {
      curtain.style.opacity = opacity + (1 - opacity) * ease(t);
    }, () => {
      target.classList.remove('live');
      waiting.hidden = true;
      unload();
      progress = 0;
      restore(pose);
      redraw();
      tween(460, t => {
        curtain.style.opacity = 1 - ease(t);
      }, () => {
        mode = 'gallery';
        stage.hidden = true;
        museum.inert = false;
        const focus = restoreButton && !item.button.hidden ? item.button : document.getElementById('view');
        focus.focus({ preventScroll: true });
        item = null;
        redraw();
      });
    });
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
      launch();
    } else if (message === 'live' && mode === 'starting') {
      clearTimers();
      waiting.hidden = true;
      target.classList.add('live');
      mode = 'inside';
      if (!onDisk && !preview) history.pushState({ photoWalk: item.entry.id }, '', url(item.entry));
      window.PortfolioActivity?.walk(item.p.id + 1);
      curtain.style.opacity = 0;
      child.inert = false;
      child.focus({ preventScroll: true });
      child.contentWindow.focus();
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
    get paused() { return mode === 'inside' || mode === 'error'; },
    get print() { return item?.p.id; },
    get progress() { return progress; }
  };
};
