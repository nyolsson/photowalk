'use strict';
// Create a single walk frame only on explicit entry. Hover, focus and camera
// movement must never load a document or consume a walk rate-limit slot.
window.createMuseumVisit = function ({ stop, redraw, land, motionEnabled, joystick, walkPercent }) {
  const museum = document.getElementById('museum');
  const stage = document.getElementById('crossing');
  const target = document.getElementById('destination');
  const curtain = document.getElementById('curtain');
  const waiting = document.getElementById('waiting');
  const status = document.getElementById('progress');
  const direct = document.getElementById('directWalk');
  const cancel = document.getElementById('cancelWalk');
  const onDisk = location.protocol === 'file:';
  const base = new URL('./', document.baseURI);
  const preview = base.pathname.includes('/preview/') || base.pathname.startsWith('/phone/');
  const slug = entry => window.walkPaths?.[entry.id] || entry.id;
  const url = entry => new URL('3d/' + slug(entry) + '/' + (onDisk || preview ? 'index.html' : ''), base).href;
  // Keep print requests relative to the gallery when the address bar shows a walk.
  if (!onDisk && !document.querySelector('base')) {
    const anchor = document.createElement('base');
    anchor.href = base.href;
    document.head.prepend(anchor);
  }
  let mode = 'gallery', item = null, child = null, ready = false;
  let timer, slowTimer, transition, deadline, handshake, clickedAt, firstPaint;
  let progress = 0, lastFrame, crossing = false;
  let fade, settleFrame, blackAt, drawnAt;
  // Retain the existing timing diagnostic for on-demand visits.
  const onDemand = new URLSearchParams(location.search).get('preload') === 'off';
  let destination = null;

  function clearTimers() {
    clearTimeout(timer);
    clearTimeout(slowTimer);
    clearTimeout(transition);
    clearTimeout(deadline);
    clearTimeout(handshake);
    cancelAnimationFrame(settleFrame);
  }

  function resetCurtain() {
    fade?.cancel();
    fade = null;
    curtain.style.opacity = '0';
  }

  function unload() {
    if (child) child.remove();
    child = null;
    ready = false;
  }

  function load(next) {
    const frame = document.createElement('iframe');
    frame.title = next.p.title;
    frame.allowFullscreen = true;
    frame.tabIndex = -1;
    frame.inert = true;
    frame.src = url(next.entry) + '#museum';
    // A blocked page can still fire load. A working walk marks its document
    // synchronously in inside.js, before sending the asynchronous ready event.
    let loadedDocument;
    if (!onDisk) frame.onload = () => {
      if (frame !== child || mode === 'leaving') return;
      const doc = frame.contentDocument;
      if (doc?.URL === 'about:blank') return;
      // An embedded walk never navigates. Detach a replacement document
      // instead of allowing an unexpected frame reload to repeat.
      if ((loadedDocument && loadedDocument !== doc) ||
          !doc?.documentElement.classList.contains('in-museum')) {
        if (mode === 'inside') return leave();
        return fail();
      }
      loadedDocument = doc;
      // A blocked script can leave a valid shell without a ready message.
      // Pantheon's module awaits calibration and maps after document load.
      // Import failures report directly. The overall deadline still applies.
      if (!ready && next.entry.id !== 'pantheon') handshake = setTimeout(() => {
        if (frame === child && !ready) fail();
      }, 2500);
    };
    child = frame;
    target.append(frame);
  }

  function showStatus(message) {
    status.textContent = message;
    direct.hidden = false;
    waiting.hidden = false;
    cancel.focus({ preventScroll: true });
  }

  function fail() {
    clearTimers();
    resetCurtain();
    target.classList.remove('live');
    mode = 'error';
    crossing = false;
    showStatus('Couldn’t open “' + item.p.title + '”. Return to the museum and try again in a moment.');
    unload();
  }

  function launch() {
    if (!ready || mode !== 'entering') return;
    if (!crossing) return beginWalk();
    if (progress < .54) return;
    clearTimeout(transition);
    // Keep the ripple visible during network waits. WebGL setup starts
    // once the curtain covers the gallery.
    mode = 'closing';
    curtain.style.opacity = '1';
    fade = curtain.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: 260, easing: 'ease-in-out' });
    // WebKit may suspend animation callbacks. Never depend on a paint
    // or an animation finish event to send the start message.
    const finish = () => {
      if (mode !== 'closing') return;
      clearTimeout(transition);
      blackAt = performance.now();
      crossing = false;
      beginWalk();
    };
    fade.onfinish = finish;
    transition = setTimeout(finish, 400);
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
    function finishReveal() {
      if (mode !== 'settling') return;
      clearTimeout(transition);
      cancelAnimationFrame(settleFrame);
      resetCurtain();
      fade = curtain.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: 320, easing: 'ease-in-out' });
      reveal();
    }
    transition = setTimeout(finishReveal, 350);
    function settle(now) {
      if (++frames < 2 || now - blackAt < 90) {
        settleFrame = requestAnimationFrame(settle);
        return;
      }
      finishReveal();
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

  function start(next) {
    if (mode !== 'gallery') return;
    clickedAt = performance.now();
    firstPaint = blackAt = null;
    stop();
    item = next;
    destination = next;
    mode = 'entering';
    museum.inert = true;
    stage.hidden = false;
    progress = 0;
    lastFrame = clickedAt;
    crossing = motionEnabled() && !!curtain.animate;
    direct.href = url(next.entry);
    direct.hidden = true;
    if (onDisk && next.entry.id === 'pantheon') {
      crossing = false;
      mode = 'error';
      showStatus('Pantheon at Dawn is available online. You can still view the photograph here.');
      return;
    }
    if (crossing) {
      redraw();
      transition = setTimeout(() => {
        if (mode !== 'entering') return;
        progress = Math.max(progress, .54);
        launch();
      }, 650);
    }
    if (onDemand) {
      const click = clickedAt;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (click === clickedAt) firstPaint = Math.round(performance.now() - click);
      }));
    }
    load(next);
    timer = setTimeout(() => {
      showStatus('Opening “' + item.p.title + '”…');
      // The waiting panel covers the ripple. Stop drawing it but keep
      // the curtain in place for the usual reveal when the walk arrives.
      if (crossing && mode === 'entering') {
        crossing = false;
        blackAt = performance.now();
        curtain.style.opacity = '1';
      }
    }, 1500);
    // A large scene can take longer than 20 seconds on a slow link.
    slowTimer = setTimeout(() => {
      status.textContent = 'Still loading “' + item.p.title + '”…';
    }, 20000);
    deadline = setTimeout(fail, 120000);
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
    // Keep the entry URL and history intact until popstate. Repaint the
    // destination underneath the live frame before the crossfade begins.
    if (wasLive && destination !== item) {
      // A standalone walk can leave a museum bookmark at the original wall.
      // Retarget that bookmark after Back without adding a history entry.
      const print = location.hash === '#print=' + (item.p.id + 1);
      const walk = location.hash === '#walk=' + item.entry.id || location.hash === '#walk=' + slug(item.entry);
      if (fromHistory && !onDisk && !preview && (print || walk)) {
        const wall = new URL(location.href);
        wall.hash = print ? 'print=' + (destination.p.id + 1) : 'walk=' + slug(destination.entry);
        history.replaceState(history.state, '', wall.href);
      }
      progress = 0;
      item = destination;
      land(item.p);
    }
    target.classList.remove('live');
    waiting.hidden = true;
    const finish = () => {
      resetCurtain();
      unload();
      progress = 0;
      mode = 'gallery';
      stage.hidden = true;
      museum.inert = false;
      document.getElementById('view').focus({ preventScroll: true });
      item = destination = null;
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
      clearTimeout(handshake);
      ready = true;
      launch();
    } else if (message === 'live' && mode === 'starting') {
      clearTimers();
      waiting.hidden = true;
      showWalk();

    } else if (message === 'failed' && ['entering','closing','starting'].includes(mode)) {
      fail();
    } else if (message === 'arrive' && mode === 'inside') {
      if (e.data.id === item.entry.id) destination = item;
      else if (item.partner && e.data.id === item.partner.entry.id) destination = item.partner;
    } else if (message === 'return' && mode === 'inside') {
      leave();
    }
  });
  return {
    start, url, advance,
    get active() { return mode !== 'gallery'; },
    get inside() { return mode === 'inside' && !child.contentDocument?.querySelector('dialog[open]'); },
    get print() { return item?.p.id; },
    get progress() { return progress; }
  };
};
