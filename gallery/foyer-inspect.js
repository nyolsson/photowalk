'use strict';
// The model stays on the museum canvas. The transparent dialog takes over
// input and lets the browser restore focus to the gallery on return.
window.createFoyerInspector = function (onChange) {
  const dialog = document.createElement('dialog');
  dialog.id = 'foyerInspect';
  dialog.setAttribute('aria-labelledby', 'gearName');
  dialog.setAttribute('aria-describedby', 'gearKeys');
  dialog.innerHTML = `
    <h2 id="gearName"></h2>
    <button class="round" type="button" autofocus aria-label="Return to museum" title="Return to museum">×</button>
    <p>Drag to rotate · <span>Scroll</span><span>Pinch</span> to zoom</p>
    <span id="gearKeys" hidden>Use the arrow keys to rotate, plus and minus to zoom, R to reset and Escape to return.</span>`;
  document.body.append(dialog);
  const title = dialog.querySelector('h2');
  const pointers = new Map();
  let current = null, settle;

  // Match the gallery's idle-only multisampling during an orbit or pinch.
  function moving() {
    clearTimeout(settle);
    current.moving = true;
    onChange();
    settle = setTimeout(() => {
      current.moving = false;
      onChange();
    }, 130);
  }

  function reset(display) {
    const camera = display.model === 'r5';
    clearTimeout(settle);
    current = { display, azimuth: camera ? -.32 : -.2, elevation: camera ? .21 : .44, zoom: 1 };
    onChange();
  }

  function open(display) {
    pointers.clear();
    title.textContent = display.name;
    if (!dialog.open) dialog.showModal();
    reset(display);
  }
  function close() {
    if (!current) return;
    clearTimeout(settle);
    pointers.clear();
    current = null;
    dialog.close();
    onChange();
  }
  dialog.querySelector('button').onclick = close;
  dialog.oncancel = e => {
    e.preventDefault();
    close();
  };

  function rotate(turn, tilt) {
    current.azimuth += turn;
    current.elevation = Math.max(-1.53, Math.min(1.53, current.elevation + tilt));
    moving();
  }
  function zoom(factor) {
    current.zoom = Math.max(.65, Math.min(2.8, current.zoom * factor));
    moving();
  }

  dialog.onpointerdown = e => {
    if (e.button !== 0 || e.target !== dialog || pointers.size >= 2) return;
    e.preventDefault();
    dialog.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  dialog.onpointermove = e => {
    const from = pointers.get(e.pointerId);
    if (!from) return;
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      const [a, b] = pointers.values();
      const other = a === e ? b : a;
      const span = p => Math.max(8, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY));
      zoom(span(e) / span(from));
    } else {
      // Orbit opposite the horizontal drag so the surface follows the hand.
      const scale = Math.PI / Math.min(innerWidth, innerHeight);
      rotate((from.clientX - e.clientX) * scale, (e.clientY - from.clientY) * scale);
    }
  };
  dialog.onpointerup = dialog.onpointercancel = dialog.onlostpointercapture = e => {
    pointers.delete(e.pointerId);
  };
  dialog.ondblclick = e => {
    if (e.target === dialog) reset(current.display);
  };
  dialog.onwheel = e => {
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    zoom(Math.exp(-pixels * (e.ctrlKey ? .01 : .0016)));
  };

  // Leave native button activation and tabbing intact, and keep all keyboard
  // events (including walking and help shortcuts) out of the museum.
  dialog.onkeyup = e => e.stopPropagation();
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft': rotate(-.12, 0); break;
      case 'ArrowRight': rotate(.12, 0); break;
      case 'ArrowUp': rotate(0, .09); break;
      case 'ArrowDown': rotate(0, -.09); break;
      case '+': case '=': zoom(1.12); break;
      case '-': case '−': zoom(1 / 1.12); break;
      case 'r': case 'R': reset(current.display); break;
      case 'Escape': close(); break;
      default: return;
    }
    e.preventDefault();
  };
  return { open, close, get current() { return current; } };
};
