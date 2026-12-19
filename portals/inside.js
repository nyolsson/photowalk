// Shared experience side of the gallery handoff. Each walk calls
// MuseumVisit.connect(start) once, when its scripts are ready.
// start returns a promise resolving just after the scene's first draw.
window.MuseumVisit = (() => {
  'use strict';
  const embedded = parent !== window && location.hash === '#museum';
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  const send = event => parent.postMessage({ museumVisit: event }, origin);
  let started = false, motion = true;

  function leave() {
    if (embedded) send('return');
  }

  function connect(start) {
    if (!embedded) { start(); return; }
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
          document.fullscreenElement || document.querySelector('dialog[open]') ||
          document.body.classList.contains('clean')) return;
      event.preventDefault();
      leave();
    }, true);
    window.addEventListener('message', async event => {
      if (event.source !== parent || (location.protocol !== 'file:' && event.origin !== location.origin) ||
          event.data?.museumVisit !== 'start' || started) return;
      started = true;
      // Read this at entry because the guide may have changed since preload.
      motion = event.data.motion !== false;
      document.documentElement.classList.toggle('motion-off', !motion);
      try {
        await start();
        send('live');
      } catch (error) {
        console.error(error);
        send('failed');
      }
    });
    send('ready');
  }
  return { connect, leave, embedded, get motionEnabled() { return motion; } };
})();
