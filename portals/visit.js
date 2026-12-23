'use strict';
// The gallery owns one child at a time. Scripts can download on approach,
// and a stopped visitor can warm one frame before starting the walk.
window.createMuseumVisit = function ({ stop, canPrepare, redraw, motionEnabled, joystick, walkPercent }) {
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
  const url = entry => new URL('3d/' + (window.walkPaths?.[entry.id] || entry.id) + '/' + (onDisk || preview ? 'index.html' : ''), base).href;
  // Keep print requests relative to the gallery when the address bar shows a walk.
  if (!onDisk && !document.querySelector('base')) {
    const anchor = document.createElement('base');
    anchor.href = base.href;
    document.head.prepend(anchor);
  }
  let mode = 'gallery', item = null, child = null, ready = false;
  let timer, deadline, prepareTimer, clickedAt, firstPaint;
  let progress = 0, lastFrame, crossing = false;
  let fade, settleFrame, blackAt, drawnAt;
  // Opt out of all speculative scene work for a repeatable on-demand visit.
  const onDemand = new URLSearchParams(location.search).get('preload') === 'off';
  let preloaded = null, restoreButton = false;

  function clearTimers() {
    clearTimeout(timer);
    clearTimeout(deadline);
    clearTimeout(prepareTimer);
    cancelAnimationFrame(settleFrame);
  }

  function resetCurtain() {
    fade?.cancel();
    fade = null;
    curtain.style.opacity = '0';
  }

  function unload() {
    clearTimeout(prepareTimer);
    if (child) child.remove();
    child = null;
    preloaded = null;
    ready = false;
  }

  function warm(next) {
    if (mode !== 'gallery' || preloaded === next || onDemand || navigator.connection?.saveData) return;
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
    resetCurtain();
    mode = 'error';
    crossing = false;
    showStatus('Couldn’t open “' + item.p.title + '”. Check that the walk folder is available, then try again.');
    unload();
  }

  function launch() {
    if (!ready || mode !== 'entering') return;
    if (!crossing) return beginWalk();
    if (progress < .54) return;
    // Keep the ripple visible during network waits. A cold scene's WebGL
    // setup and the switch from a prepared scene both happen under black.
    mode = 'closing';
    curtain.style.opacity = '1';
    fade = curtain.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: 260, easing: 'ease-in-out' });
    fade.onfinish = () => {
      if (mode !== 'closing') return;
      blackAt = performance.now();
      crossing = false;
      beginWalk();
    };
  }

  function beginWalk() {
    mode = 'starting';
    child.contentWindow.postMessage({
      museumVisit: 'start', motion: motionEnabled(),
      joystick: joystick(), walkPercent: walkPercent()
    }, onDisk ? '*' : location.origin);
  }

  function showWalk() {
    drawnAt = performance.now();
    target.classList.add('live');
    if (!blackAt) return reveal();
    // A 'live' message means WebGL submitted its draw. Give the browser
    // time to present it before lifting the curtain, even on a warm entry.
    mode = 'settling';
    let frames = 0;
    function settle(now) {
      if (++frames < 2 || now - blackAt < 90) {
        settleFrame = requestAnimationFrame(settle);
        return;
      }
      resetCurtain();
      fade = curtain.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: 320, easing: 'ease-in-out' });
      reveal();
    }
    settleFrame = requestAnimationFrame(settle);
  }

  function reveal() {
    if (onDemand) {
      const ms = time => Math.round(time - clickedAt);
      console.info('Walk timing', item.entry.id, 'second frame', firstPaint, 'ms, black',
        blackAt ? ms(blackAt) : 'off', 'ms, 3D ready', ms(drawnAt), 'ms, reveal', ms(performance.now()), 'ms');
    }
    mode = 'inside';
    if (!onDisk && !preview) history.pushState({ photoWalk: item.entry.id }, '', url(item.entry));
    window.PortfolioActivity?.walk(item.p.id + 1);
    child.inert = false;
    child.focus({ preventScroll: true });
    child.contentWindow.focus();
  }

  // Keep the surface moving until the curtain covers the gallery, then
  // restore the untouched visitor camera out of sight for the return.
  function advance(now) {
    if (!crossing) {
      const restore = progress > 0;
      progress = 0;
      return restore;
    }
    const dt = Math.min(40, Math.max(0, now - lastFrame));
    lastFrame = now;
    progress = Math.min(1, progress + dt / 840);
    launch();
    return true;
  }

  function start(next, keyboard) {
    if (mode !== 'gallery') return;
    clickedAt = performance.now();
    firstPaint = blackAt = null;
    stop();
    item = next;
    restoreButton = keyboard;
    clearTimeout(prepareTimer);
    mode = 'entering';
    museum.inert = true;
    stage.hidden = false;
    progress = 0;
    lastFrame = clickedAt;
    crossing = motionEnabled() && !!curtain.animate;
    if (crossing) redraw();
    if (onDemand) {
      const click = clickedAt;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (click === clickedAt) firstPaint = Math.round(performance.now() - click);
      }));
    }
    load(next);
    // Keep a way back if an asset fails to arrive.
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
    if (!wasLive) resetCurtain();
    if (child) child.inert = true;
    crossing = false;
    target.classList.remove('live');
    waiting.hidden = true;
    const finish = () => {
      resetCurtain();
      unload();
      progress = 0;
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
      showWalk();
    } else if (message === 'failed' && mode === 'gallery') {
      unload();
    } else if (message === 'failed' && ['entering','closing','starting'].includes(mode)) {
      fail();
    } else if (message === 'return' && mode === 'inside') {
      leave();
    }
  });
  return {
    warm, start, url, advance,
    get active() { return mode !== 'gallery'; },
    get inside() { return mode === 'inside' && !child.contentDocument?.querySelector('dialog[open]'); },
    get print() { return item?.p.id; },
    get progress() { return progress; }
  };
};
