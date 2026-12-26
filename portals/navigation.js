'use strict';
// The museum uses 200 units per metre. Walks are already in metres.
window.WalkPace = Object.freeze({
  percent(selected, sprint) {
    return sprint ? Math.min(200, Math.max(100, 2 * selected)) : selected;
  },
  metresPerSecond(percent) {
    return 3.275 * percent / 50;
  }
});

// The museum and walks use the same screen-space input. Each scene
// still owns its speed, pitch limits, collisions and tap destinations.
window.createNavigation = function (view, {
  active = () => true, joystick = () => true, reserveWalk = () => false,
  press, hover, release, change, rotate, tap, doubleTap,
  mouseInterval = 400, mouseRadius = 10
}) {
  const pad = document.getElementById('stick');
  const knob = pad.firstElementChild;
  const slop = 7, radius = 42;
  let stick = null, look = null, lastTap = null;
  let right = 0, forward = 0, lookX = 0, lookY = 0;

  function reset() {
    stick = look = lastTap = null;
    right = forward = lookX = lookY = 0;
    pad.hidden = true;
  }

  view.onpointerdown = e => {
    if (e.button !== 0 || !active()) return;
    const touch = e.pointerType === 'touch';
    // Choose once, so dragging across the center never changes the gesture.
    const walk = touch && joystick() && e.clientX < innerWidth / 2;
    const together = !!(stick || look);
    if (together) {
      if (stick) stick.canTap = false;
      if (look) look.canTap = false;
      lastTap = null;
    }
    if (walk ? stick : look) return;
    view.setPointerCapture(e.pointerId);
    const p = {
      id: e.pointerId, touch, startX: e.clientX, startY: e.clientY,
      x: e.clientX, y: e.clientY, started: e.timeStamp, moved: false,
      canTap: !together && !(walk && reserveWalk(e.clientX, e.clientY))
    };
    if (walk) {
      stick = p;
      pad.style.left = p.x + 'px';
      pad.style.top = p.y + 'px';
      knob.style.transform = '';
      pad.hidden = false;
    } else look = p;
    press?.(e);
  };

  function pointer(e) {
    return e.pointerId === look?.id ? look : e.pointerId === stick?.id ? stick : null;
  }

  view.onpointermove = e => {
    const p = pointer(e);
    if (!p) {
      if (e.pointerType === 'mouse') hover?.(e);
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y, r = Math.hypot(dx, dy);
    const threshold = p === stick && !p.canTap ? 3 : p.touch ? slop : 4;
    if (!p.moved && r < threshold) return;
    if (p === stick) {
      const scale = Math.max(radius, r);
      right = dx / scale;
      forward = -dy / scale;
      knob.style.transform = 'translate(' + right * 36 + 'px,' + -forward * 36 + 'px)';
    } else if (p.touch) {
      // Beyond the Parapet's drag. Spend the tap threshold once, then
      // filter small reversals without losing a slow deliberate turn.
      if (!p.moved) { p.x += dx * slop/r; p.y += dy * slop/r; }
      const x = Math.min(e.clientX + 1.5, Math.max(e.clientX - 1.5, p.x));
      const y = Math.min(e.clientY + 1.5, Math.max(e.clientY - 1.5, p.y));
      // Ignore a tiny roll immediately before the second thumb lifts.
      p.holdUntil = stick && !lookX && !lookY && r < 16 ? performance.now() + 24 : 0;
      lookX += x - p.x;
      lookY += y - p.y;
      p.x = x; p.y = y;
    } else {
      rotate(dx * .004, -dy * .002);
      p.x = e.clientX; p.y = e.clientY;
    }
    p.moved = true;
    lastTap = null;
    change(e, p === stick ? 'move' : 'look');
  };

  view.onpointerup = view.onpointercancel = view.onlostpointercapture = e => {
    const p = pointer(e);
    if (!p) return;
    const walk = p === stick;
    const now = performance.now();
    if (walk) {
      stick = null;
      right = forward = 0;
      pad.hidden = true;
    } else {
      look = null;
      if (e.type !== 'pointerup' || now < p.holdUntil) lookX = lookY = 0;
    }
    release?.(e);
    // Neither half of a two-thumb gesture can select a print or a destination.
    // Some phones deliver a final displacement only on pointerup.
    const x = e.clientX, y = e.clientY;
    if (!p.canTap || p.moved || e.type !== 'pointerup' || stick || look ||
        (p.touch && (e.timeStamp - p.started > 350 || Math.hypot(x - p.startX, y - p.startY) >= slop)) ||
        (walk && reserveWalk(x, y))) {
      lastTap = null;
      return;
    }
    if (lastTap && p.touch === lastTap.touch && now - lastTap.time < (p.touch ? 400 : mouseInterval) &&
        Math.hypot(x - lastTap.x, y - lastTap.y) < (p.touch ? 34 : mouseRadius)) {
      const first = lastTap.target;
      lastTap = null;
      doubleTap(x, y, first);
    } else {
      const target = tap(x, y);
      lastTap = target === false ? null : { x, y, target, time: now, touch: p.touch };
    }
  };

  // Consume only the pixels actually dragged, never a held turn rate.
  function step(dt, time) {
    if ((!lookX && !lookY) || time < look?.holdUntil) return;
    const f = Math.hypot(lookX, lookY) < .05 ? 1 : 1 - Math.exp(-dt * 24);
    rotate(lookX * f * .004, -lookY * f * .002);
    lookX *= 1 - f;
    lookY *= 1 - f;
  }
  return {
    step, reset,
    get right() { return right; },
    get forward() { return forward; },
    get looking() { return !!look; },
    get pending() { return !!(lookX || lookY); },
    // Mouse turns update the camera immediately. Once it settles, allow
    // sharp prints to load even while the button still holds the drag.
    get busy() { return !!(lookX || lookY || right || forward || (look?.touch && look.moved)); }
  };
};

// Keep the mobile welcome page and the in-photo guide in sync.
window.describeTouch = function (node, joystick, brief = false) {
  node.innerHTML = joystick ? `
    <div class="gestures">
      <div>
        <svg viewBox="0 0 96 56" aria-hidden="true">
          <circle cx="48" cy="34" r="20" stroke-opacity=".5" fill="#ffffff0c"/>
          <path d="M48 25V3m-5 5 5-5 5 5"/>
          <circle cx="48" cy="25" r="7" fill="currentColor"/>
        </svg>
        <strong>Walk</strong>${brief ? 'Slide on the left' : 'Touch the left side, then slide the joystick. Lift to stop.'}
      </div>
      <div>
        <svg viewBox="0 0 96 56" aria-hidden="true">
          <path d="M17 40C37 40 42 14 79 14" stroke-dasharray="2 5"/>
          <path d="m72 8 7 6-7 6"/>
          <circle cx="17" cy="40" r="6" fill="currentColor"/>
        </svg>
        <strong>Look around</strong>${brief ? 'Drag on the right' : 'Drag on the right to turn. The view stops when your thumb stops.'}
      </div>
    </div>` : `
    <div class="gestures"><div><strong>Look around</strong>${brief ? 'Drag anywhere' : 'Drag anywhere to turn. The walking joystick is off.'}</div></div>`;
};
