// Shared experience side of the gallery handoff. Each walk calls
// MuseumVisit.connect(start) once, when its scripts are ready.
// start returns a promise resolving just after the scene's first draw.
window.MuseumVisit = (() => {
  'use strict';
  const embedded = parent !== window && location.hash === '#museum';
  document.documentElement.classList.toggle('in-museum', embedded);
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  const send = (event, detail) => parent.postMessage({ museumVisit: event, ...detail }, origin);
  let started = false, motion = true, joystick = true;

  // After a museum walk is reloaded as a standalone page, Back can
  // restore the museum path while keeping this document alive.
  if (!embedded && location.protocol !== 'file:' && window.history?.state?.photoWalk) {
    const walkPath = location.pathname;
    const route = walkPath.match(/^(.*\/)3d\/([\w-]+)\/(?:index\.html)?$/);
    window.addEventListener('popstate', () => {
      if (location.pathname === walkPath) return;
      // An Index visit can start at the plain museum URL. On a second
      // Back the original camera is gone. Reopen its wall, not the welcome.
      if (route && !location.hash &&
          (location.pathname === route[1] || location.pathname === route[1] + 'index.html')) {
        window.history.replaceState(window.history.state, '', '#walk=' + route[2]);
      }
      location.reload();
    });
  }

  let walkPercent = 50, activate;
  const active = embedded ? new Promise(resolve => { activate = resolve; }) : Promise.resolve();

  // Compile the first view once while the visitor is stopped at the print.
  // No animation, focus change or input capture until a real activation.
  async function standby(draw) {
    if (!embedded || started) return;
    draw();
    await active;
  }

  // At the photographed position use exactly the CSS object-fit: contain
  // rectangle. Only translation releases the lens, never a pan or a zoom.
  function frameLens(width, height, fw, fh, scale, center, distance) {
    const fit = Math.min(width/fw, height/fh);
    // Allow more travel for telephoto prints and narrow screens. Interpolate
    // focal length in stops so the rate of magnification stays even.
    const stops = Math.log2(scale/fit);
    const t = Math.min(1, distance / (2 + 3*Math.abs(stops)));
    const free = t*t*(3-2*t);
    return {
      scale: fit * 2**(stops*free),
      center: fw/2 + (center-fw/2)*free,
      free
    };
  }

  function walkSpeed(sprint) {
    return WalkPace.metresPerSecond(WalkPace.percent(walkPercent, sprint));
  }

  // Ease only the component heading into a scene edge. Sidestepping and
  // stepping away stay immediate, and the last few centimetres are reachable.
  function approachEdge(from, to, low, high, margin) {
    const gap = to < from ? from - low : high - from;
    const t = Math.max(0, Math.min(1, gap / margin));
    const speed = .2 + .8 * t*t*(3-2*t);
    return Math.max(low, Math.min(high, from + (to-from) * speed));
  }

  // Match the museum's immediate start and stop. Subdivide long strides
  // so even a 200% sprint still checks narrow posts and wall edges.
  function walk(dt, keys, pad, yaw, navigate) {
    const right = keys.has('KeyD') - keys.has('KeyA') + keys.has('ArrowRight') - keys.has('ArrowLeft') + pad.right;
    const forward = keys.has('KeyW') - keys.has('KeyS') + keys.has('ArrowUp') - keys.has('ArrowDown') + pad.forward;
    if (!right && !forward) return;
    const speed = walkSpeed(keys.has('ShiftLeft') || keys.has('ShiftRight'));
    const steps = Math.max(1, Math.ceil(speed * dt / .12));
    const distance = speed * dt / (steps * Math.max(1, Math.hypot(right, forward)));
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < steps; i++) {
      navigate(distance * (c * right + s * forward), distance * (c * forward - s * right));
    }
  }

  function controls(view, { active, change, rotate, tap, target }) {
    return createNavigation(view, {
      active, change, rotate, tap, doubleTap: target,
      joystick: () => joystick,
      mouseInterval: 345, mouseRadius: 26
    });
  }

  function showControls() {
    const mobile = matchMedia('(pointer: coarse)').matches;
    const desktop = document.getElementById('desktopHelp');
    desktop.hidden = mobile;
    if (!mobile) {
      const legend = document.getElementById('instructions');
      desktop.replaceChildren(...legend.cloneNode(true).childNodes);
    }
    document.getElementById('mobileHelp').hidden = !mobile;
    if (mobile) describeTouch(document.getElementById('touchGuide'), joystick);
  }

  // The last camera reached determines the way out, even midway back.
  // Ordinary standalone walks never opt into a museum return control.
  let arrival;
  function arrive(id) {
    const slug = document.querySelector('meta[name="walk-id"]')?.content;
    const source = window.exhibits?.find(entry => entry.id === slug);
    const stop = window.exhibits?.find(entry => entry.id === id);
    if (!source || !stop || (source !== stop &&
        (source.partner !== stop.id || stop.partner !== source.id))) return false;
    if (arrival === id) return true;
    if (embedded) send('arrive', { id });
    else if (!arrival) addReturnControl();
    arrival = id;
    return true;
  }

  function leave() {
    if (embedded) send('return');
    else if (arrival) location.assign('../../index.html#walk=' + encodeURIComponent(window.walkPaths?.[arrival] || arrival));
  }

  const printNumber = Number(document.currentScript.dataset.print);
  // The walk page owns the print number. Keep the preview if loading fails.
  async function showPrint({signal, priority} = {}) {
    if (!printNumber || signal?.aborted) return;
    let src;
    try { src = await window.MuseumArt.url(printNumber - 1, priority); }
    catch { return; }
    if (!signal?.aborted) WalkMaps.showPrint(src);
  }

  // Once per tab, on the still or the embedded walk's first camera pose.
  // A hidden museum preload must never spend the hint or start its timer.
  function offerOrientation() {
    const portrait = matchMedia('(orientation: portrait)');
    const dock = document.getElementById('dock');
    if (!portrait.matches || !dock?.hasAttribute('data-orientation')) return;
    const key = 'photoWalks.orientationSeen';
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { /* File URLs and private browsing can disable storage. */ }

    const tip = document.createElement('div');
    tip.id = 'orientationTip';
    tip.innerHTML = `<span role="status">Turn sideways for a wider view.</span>
      <button type="button" aria-label="Dismiss orientation tip">×</button>`;
    dock.prepend(tip);
    const controller = new AbortController();
    const options = {capture:true, passive:true, signal:controller.signal};
    const timer = setTimeout(dismiss, 6000);
    function dismiss() {
      clearTimeout(timer);
      controller.abort();
      tip.remove();
    }
    // Leave the controls anchored and the original input free to continue.
    window.addEventListener('pointerdown', e => {
      if (!dock.contains(e.target)) dismiss();
    }, options);
    window.addEventListener('keydown', e => {
      if (!e.altKey && !e.ctrlKey && !e.metaKey &&
          /^(Key[WASDQEOHGR]|Arrow(Up|Down|Left|Right)|Page(Up|Down)|Enter|Escape)$/.test(e.code)) dismiss();
    }, options);
    for (const name of ['click','wheel','pagehide']) window.addEventListener(name, dismiss, options);
    portrait.addEventListener('change', dismiss, options);
  }

  function directEntry(start) {
    showControls();
    const button = document.getElementById('enter');
    const label = document.getElementById('enterText');
    const originalClick = button.onclick;
    document.body.classList.remove('opening');

    showPrint();
    offerOrientation();

    function keyboard(event) {
      if (event.key !== 'Enter' || event.repeat || event.altKey || event.metaKey || event.ctrlKey ||
          event.target.closest?.('button,a,input,summary') || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      button.click();
    }
    window.addEventListener('keydown', keyboard, true);
    button.onclick = async () => {
      window.removeEventListener('keydown', keyboard, true);
      button.disabled = true;
      label.textContent = 'Loading…';
      try {
        await start();
      } finally {
        button.onclick = originalClick;
        label.textContent = 'Explore';
        button.disabled = false;
      }
    };
  }

  function addReturnControl() {
    const button = document.createElement('button');
    button.id = 'returnToMuseum';
    button.type = 'button';
    button.title = 'Back to museum (Esc)';
    button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 12H4m7-7-7 7 7 7"/></svg>Back to museum`;
    button.onclick = leave;
    document.body.append(button);
    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat ||
          document.fullscreenElement || document.webkitFullscreenElement || document.querySelector('dialog[open]') ||
          document.body.classList.contains('clean')) return;
      event.preventDefault();
      leave();
    }, true);
  }

  function connect(start) {
    if (!embedded) { return directEntry(start); }
    addReturnControl();
    let loading;
    function begin() {
      loading = Promise.resolve().then(start).catch(error => {
        console.error(error);
        send('failed');
        return false;
      });
    }
    window.addEventListener('message', async event => {
      if (event.source !== parent || (location.protocol !== 'file:' && event.origin !== location.origin) || started) return;
      if (event.data?.museumVisit === 'prepare' && !loading) begin();
      if (event.data?.museumVisit !== 'start') return;
      started = true;
      // Read this at entry because the guide may have changed since preload.
      motion = event.data.motion !== false;
      joystick = event.data.joystick !== false;
      const selected = event.data.walkPercent;
      if (Number.isFinite(selected) && selected >= 10 && selected <= 100) walkPercent = selected;
      showControls();
      document.documentElement.classList.toggle('motion-off', !motion);
      activate();
      if (!loading) begin();
      if (await loading !== false) {
        send('live');
        offerOrientation();
      }
    });
    send('ready');
  }
  // Leave the first paint and camera transition free of Spark compilation.
  function afterEntry(task) {
    active.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      const schedule = () => {
        if (window.requestIdleCallback) window.requestIdleCallback(task, {timeout: 800});
        else task();
      };
      setTimeout(schedule, motion ? 650 : 0);
    })));
  }

  // Scene-specific targets and effects are released by their owners first.
  function release(scene, textures, renderer) {
    const owned = new Set(Object.values(textures));
    scene.traverse(({geometry, material}) => {
      if (geometry) owned.add(geometry);
      if (Array.isArray(material)) material.forEach(m => owned.add(m));
      else if (material) owned.add(material);
    });
    for (const resource of owned) resource.dispose();
    renderer?.dispose();
  }

  // Called only after a visitor enters. Keep the normal walk usable from disk.
  function addSplats(id, scene, renderer, camera, refresh) {
    if (location.protocol === 'file:' || !HTMLScriptElement.supports?.('importmap')) return;
    const layer = id === 'spanish-steps' || id === 'split-decision' ? () => import('./splats/night.js')
      : id === 'the-keyhole' || id === 'the-golden-path' ? () => import('./splats/nature.js')
      : id === 'around-the-bend' ? () => import('./splats/vista.js?v=2') : null;
    if (!layer) return;
    let ended = false, dispose;
    window.addEventListener('pagehide', e => {
      if (!e.persisted && !ended) { ended = true; dispose?.(); }
    }, { capture: true });
    afterEntry(async () => {
      if (ended) return;
      try {
        const [{attach}, {default:scenes}] = await Promise.all([import('./splats/start.js?v=3'), layer()]);
        if (ended) return;
        // A finished sort must wake a still frame, including after the last input.
        const wake = motion ? undefined : () => { if (!ended) refresh?.(2); };
        dispose = await attach(id, scene, renderer, camera, scenes[id], wake);
        if (ended) dispose();
        else wake?.();
      } catch (error) {
        console.warn('Optional Spark layer unavailable', error);
      }
    });
  }
  return { standby, afterEntry, addSplats, release, connect, showPrint, arrive, leave, controls, walk, approachEdge, frameLens, embedded, get motionEnabled() { return motion; } };
})();
