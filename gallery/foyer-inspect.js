'use strict';
// The model stays on the museum canvas. The transparent dialog takes over
// input and lets the browser restore focus to the gallery on return.
window.createFoyerInspector = function (onChange, setupPrint) {
  const dialog = document.createElement('dialog');
  dialog.id = 'foyerInspect';
  dialog.setAttribute('aria-labelledby', 'gearName');
  dialog.setAttribute('aria-describedby', 'gearKeys');
  dialog.innerHTML = `
    <h2 id="gearName"></h2>
    <div class="gearActions">
      <button class="pill" type="button" hidden aria-controls="gearPlate" aria-expanded="false">
        <svg viewBox="0 0 20 18" width="18" height="17" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
          <rect x="1" y="2" width="18" height="14" rx="2"/><path d="M12 2v14"/>
        </svg>
        <span>Lens details</span>
      </button>
      <button class="round" type="button" autofocus aria-label="Return to museum" title="Return to museum">×</button>
    </div>
    <section id="gearPlate" hidden tabindex="0" aria-label="Specifications"></section>
    <button id="gearPrint" type="button" aria-haspopup="dialog" hidden></button>
    <p>Drag to rotate · <span>Scroll</span><span>Pinch</span> to zoom</p>
    <span id="gearKeys" hidden>Use the arrow keys to rotate, plus and minus to zoom, R to reset and Escape to return.</span>`;
  document.body.append(dialog);
  const title = dialog.querySelector('h2');
  const toggle = dialog.querySelector('.pill');
  const plate = dialog.querySelector('#gearPlate');
  const pointers = new Map();
  let current = null, settle, magnification, fitScale, details;

  // The canvas retains its native pixel density. CSS slides its centre into
  // the free area. Fit the same field of view there, preserving manual zoom.
  function fit() {
    if (!current) return;
    fitScale = 1;
    if (!plate.hidden) {
      const w = dialog.clientWidth, h = dialog.clientHeight;
      // Match the two fields of view in foyer-gl's inspect().
      const [width, height] = current.display.model === 'r5' ? [185,170] : [128,211];
      const available = plate.offsetWidth < w ? (w-plate.offsetWidth)/width
        : (h-plate.offsetHeight-toggle.offsetTop-toggle.offsetHeight)/height;
      fitScale = Math.min(1, available/Math.min(w/width,h/height));
    }
    current.zoom = magnification*fitScale;
    onChange();
  }
  function showDetails(show) {
    plate.hidden = !show;
    title.hidden = show;
    toggle.setAttribute('aria-expanded', String(show));
    toggle.querySelector('span').textContent = show ? 'Hide details' : details?.label;
    if (show) plate.scrollTop = 0;
    fit();
  }
  toggle.onclick = () => showDetails(plate.hidden);
  plate.onclick = e => {
    const key = e.target.closest('[data-part]');
    if (!key) return;
    const selected = key.getAttribute('aria-pressed') !== 'true';
    for (const button of plate.querySelectorAll('[data-part]')) {
      button.setAttribute('aria-pressed', String(selected && key === button));
    }
    const art = plate.querySelector('.opticalDrawing');
    art.classList.toggle('isolated', selected);
    for (const piece of art.querySelectorAll('path, rect, circle')) {
      piece.classList.toggle('highlight', selected && piece.classList.contains(key.dataset.part));
    }
    plate.querySelector('figcaption').textContent = selected ? key.dataset.note : details.caption;
  };
  window.addEventListener('resize', fit);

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
    magnification = 1;
    current = { display, azimuth: camera ? -.32 : -.2, elevation: camera ? .21 : .44 };
    fit();
  }

  function open(display) {
    pointers.clear();
    details = window.foyerGearInfo?.(display.model);
    title.textContent = display.name;
    toggle.hidden = !details;
    plate.innerHTML = details?.html || '';
    setupPrint?.(dialog.querySelector('#gearPrint'),display);
    details?.draw?.(plate.querySelector('canvas'));
    if (!dialog.open) dialog.showModal();
    showDetails(false);
    reset(display);
  }
  function close() {
    if (!current) return;
    clearTimeout(settle);
    pointers.clear();
    current = null;
    details = null;
    dialog.close();
    plate.hidden = true;
    plate.replaceChildren();
    onChange();
  }
  dialog.querySelector('.round').onclick = close;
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
    magnification = Math.max(.65, Math.min(2.8, magnification * factor));
    current.zoom = magnification*fitScale;
    moving();
  }

  dialog.onpointerdown = e => {
    if (e.button !== 0 || e.target !== dialog || pointers.size >= 2) return;
    e.preventDefault();
    if (plate.contains(document.activeElement)) toggle.focus({ preventScroll: true });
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
    if (plate.contains(e.target)) return;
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
    if (plate.contains(e.target) && e.key !== 'Escape') return;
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
