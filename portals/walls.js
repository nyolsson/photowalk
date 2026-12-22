'use strict';
// World-space controls for the prints listed in 3d/registry.js.
// Each is a real link in the exact perspective of its caption card.
window.createExhibitWalls = function ({ photos, eye, visibleTo, visit, lookingAt, closeDistance }) {
  const entries = new Map();
  const folders = new Set();
  const signs = document.getElementById('plaques');
  const signWidth = 116, signHeight = 80, scale = 4;
  const rightEdge = 20, labelHeight = 48, gap = 14;
  for (const entry of window.exhibits) {
    const matches = photos.filter(p => p.title === entry.photo);
    if (matches.length !== 1 || entries.has(matches[0]?.id) || folders.has(entry.id)
        || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.id)) {
      console.warn('Check the folder name and unique photograph title for this experience.', entry);
      continue;
    }
    const p = matches[0];
    const button = document.createElement('a');
    button.href = visit.url(entry);
    button.draggable = false;
    button.hidden = true;
    button.className = 'portalSign';
    button.style.width = signWidth * scale + 'px';
    button.style.height = signHeight * scale + 'px';
    button.setAttribute('aria-label', 'Step inside the photo — ' + p.title);
    button.innerHTML = `
      <svg viewBox="0 0 108 21" aria-hidden="true" fill="none" stroke="currentColor"
           stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M1 5q4-4 8 0t8 0t8 0t8 0M1 10.5q4-4 8 0t8 0t8 0t8 0M1 16q4-4 8 0t8 0t8 0t8 0"/>
        <path d="M90 17 104 3M92 3h12v12" stroke-width="2.2"/>
      </svg>
      <span>Step inside<br>the photo</span>`;
    const item = { entry, p, button, inView: false };
    button.onpointerenter = button.onfocus = button.onpointerdown = () => visit.warm(item);
    button.onclick = event => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      visit.start(item, event.detail === 0);
    };
    button.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
      if (event.key === ' ') { event.preventDefault(); button.click(); }
    };
    signs.append(button);
    entries.set(p.id, item);
    folders.add(entry.id);
  }

  // Same camera basis and near clip as the vertex shader. Project the wall's
  // horizontal and vertical vectors as well as its origin, so oblique angles,
  // pitch, jumping and changes to the field of view all move the label correctly.
  function mount(item, v, dx, dz) {
    const { p, button } = item;
    const [nx, , nz] = p.n;
    const left = p.width / 2 + rightEdge;
    const top = -p.height / 2 + labelHeight + gap + signHeight;
    const vx = dx + 5 * nx + left * nz, vz = dz + 5 * nz - left * nx;
    const vy = eye - v.height + top;
    const ahead = vx * v.s - vz * v.c;
    const d = ahead * v.cp + vy * v.sp;
    const turn = nz * v.s + nx * v.c;
    const depthX = turn * v.cp, depthY = -v.sp;
    if (d + Math.min(0, depthX * signWidth) + Math.min(0, depthY * signHeight) <= 24) return false;
    const center = {
      dx: vx + nz * signWidth / 2, dy: vy - signHeight / 2, dz: vz - nx * signWidth / 2
    };
    if (!visibleTo(center, 1, .0001)) return false;
    const f = v.F / d, unit = f / scale;
    const matrix = [
      (nz * v.c - nx * v.s) * unit, turn * v.sp * unit, 0, depthX / (d * scale),
      0, v.cp * unit, 0, depthY / (d * scale),
      0, 0, 1, 0,
      (vx * v.c + vz * v.s) * f, (ahead * v.sp - vy * v.cp) * f, 0, 1
    ];
    button.style.transform = 'matrix3d(' + matrix.join(',') + ')';
    return true;
  }

  // Project the centre and height of the actual photograph, just as for
  // its sign. The transition can then move the last rendered gallery view
  // without asking the GPU for another gallery pass while WebGL starts.
  function approach(v, p, dx, dz) {
    const [nx, , nz] = p.n;
    dx += nx * 20;
    dz += nz * 20;
    const ahead = dx * v.s - dz * v.c, height = eye - v.height;
    const depth = ahead * v.cp + height * v.sp;
    if (depth < 24) return null;
    const f = v.F / depth;
    return {
      x: (dx * v.c + dz * v.s) * f,
      y: (ahead * v.sp - height * v.cp) * f,
      height: (p.height - 42) * f
    };
  }

  function update(v, prints) {
    const closePrints = [];
    let focused;
    let target;
    for (const [id, item] of entries) {
      const { p, button } = item;

      const [nx, , nz] = p.n;
      const dx = p.x - v.x, dz = p.z - v.z;
      const dist = Math.hypot(dx, dz);
      const front = -dx * nx - dz * nz;
      const canSeeWall = front > 24 && dist < 4500;
      // A separate frustum for the sign keeps it usable at the edge of a close-up.
      const anchor = p.width / 2 + rightEdge + signWidth / 2;
      const sign = { x: p.x + nz * anchor + 5 * nx, z: p.z - nx * anchor + 5 * nz,
        y: eye - p.height / 2 + labelHeight + gap + signHeight / 2,
        rx: Math.abs(nz) * signWidth / 2, ry: signHeight / 2, rz: Math.abs(nx) * signWidth / 2 };
      const facing = canSeeWall && front / dist > .28;
      item.inView = facing && v.visible(sign) && mount(item, v, dx, dz);
      button.hidden = !item.inView;
      if (item.inView) item.approach = approach(v, p, dx, dz);
      if (!canSeeWall) continue;
      const art = { x: p.x + 20 * nx, z: p.z + 20 * nz, y: eye,
        rx: Math.abs(nz) * (p.width / 2 - 21), ry: p.height / 2 - 21, rz: Math.abs(nx) * (p.width / 2 - 21) };
      const seen = v.visible(art) && [-.9, 0, .9].some(offset =>
        visibleTo({ dx: art.x - v.x + art.rx * offset, dy: eye - v.height,
          dz: art.z - v.z + art.rz * offset }, 1, .0001));
      // A tap-to-approach stops here even on a phone. Keep the existing
      // high-detail trigger for larger screens and oblique views as well.
      if (!seen || !facing || dist >= 1450) continue;
      if (!visit.active && (target ??= lookingAt()) === p.id) focused = item;
      if (dist > closeDistance(p) + 10 && !prints.requestsFull(v, p)) continue;
      closePrints.push(p.id);
    }
    if (focused && !signs.querySelector(':hover, :focus')) visit.warm(focused);
    return closePrints;
  }

  return {
    has: id => entries.has(id), update,
    warm(id) { if (entries.has(id)) visit.warm(entries.get(id)); }
  };
};
