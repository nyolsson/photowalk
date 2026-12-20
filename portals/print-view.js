'use strict';

// Keep native menus on links, form fields and navigation controls.
(() => {
  const photos = '#big, #guidePrint, #cover, canvas.thumb, canvas#view';
  const notice = document.createElement('div');
  notice.className = 'print-notice';
  notice.setAttribute('role', 'status');
  let dismissTimer, holdTimer, press, heldPhoto;

  function explain(target) {
    const host = target.closest('dialog') || document.body;
    if (notice.parentNode !== host) host.append(notice);
    notice.textContent = 'Full-resolution downloads aren’t supported.';
    notice.hidden = false;
    clearTimeout(dismissTimer);
    dismissTimer = setTimeout(() => { notice.hidden = true; }, 3000);
  }

  function cancelHold() {
    clearTimeout(holdTimer);
    press = null;
  }

  document.addEventListener('contextmenu', event => {
    if (!event.target.closest(photos)) return;
    event.preventDefault();
    if (press) heldPhoto = event.target;
    cancelHold();
    explain(event.target);
  });
  document.addEventListener('dragstart', event => {
    if (event.target.closest(photos)) event.preventDefault();
  });

  // Safari can suppress the callout without dispatching contextmenu.
  // A moving finger, a second contact or an active walk cancels the hint.
  document.addEventListener('pointerdown', event => {
    heldPhoto = null;
    cancelHold();
    if (event.pointerType !== 'touch' || !event.isPrimary || !event.target.closest(photos)) return;
    press = event;
    holdTimer = setTimeout(() => {
      if (!document.querySelector('#stick:not([hidden])')) {
        heldPhoto = event.target;
        explain(event.target);
      }
      press = null;
    }, 650);
  }, { passive: true });
  // A release after a long press must not also zoom or switch prints.
  document.addEventListener('click', event => {
    if (event.detail && event.target === heldPhoto) {
      event.preventDefault();
      event.stopPropagation();
      heldPhoto = null;
    }
  }, true);
  document.addEventListener('pointermove', event => {
    if (press && Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 9) cancelHold();
  }, { passive: true });
  for (const type of ['pointerup', 'pointercancel', 'visibilitychange']) {
    document.addEventListener(type, cancelHold);
  }
})();
