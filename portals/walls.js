'use strict';
// World-space controls for the prints listed in 3d/registry.js.
// Each is a real link in the exact perspective of its caption card.
window.createExhibitWalls = function ({ photos, eye, visibleTo, visit, blockers, clipJambs, closeDistance }) {
  const entries = new Map();
  const folders = new Map();
  const signs = document.getElementById('plaques');
  const enterWalk = document.getElementById('enterWalk');
  let focused;
  enterWalk.onclick = event => {
    if (focused) visit.start(focused, event.detail === 0);
  };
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
    button.setAttribute('aria-label', 'Walk in 3D — ' + p.title);
    button.innerHTML = `
      <svg viewBox="0 0 84 24" aria-hidden="true" fill="none" stroke="currentColor"
           stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <use href="#walkCube"/>
        <path d="M63 12h18m-7-7 7 7-7 7"/>
      </svg>
      <span>Walk in 3D</span>`;
    const item = { entry, p, button, inView: false };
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
    folders.set(entry.id, item);
  }

  // A shared walk can only exit through its own two registered placards.
  for (const item of folders.values()) {
    const other = folders.get(item.entry.partner);
    if (other?.entry.partner === item.entry.id) item.partner = other;
  }

  // Project upright wall segments onto the sign in its own coordinates.
  // The CSS clip follows the perspective transform and limits hit testing too.
  function clipSign(button, v, vx, vy, vz, nx, nz) {
    if (!blockers) return visibleTo({dx:vx+nz*signWidth/2,dy:vy-signHeight/2,dz:vz-nx*signWidth/2},1,.0001);
    const depth = -vx*nx-vz*nz, origin = vx*nz-vz*nx;
    const low = Math.min(v.height,v.height+vy-signHeight), high = Math.max(v.height,v.height+vy);
    const cuts = [];
    for (const q of blockers) {
      if (q.c[1]+q.d[1]/2 > low || q.c[1]-q.d[1]/2 < high) continue;
      const x=q.c[0]-v.x, z=q.c[2]-v.z;
      const d=-x*nx-z*nz, step=-(q.r[0]*nx+q.r[2]*nz);
      // Clip the segment between the camera and the plane of the sign.
      if (d+Math.abs(step)/2<=0 || d-Math.abs(step)/2>=depth) continue;
      let a=-.5,b=.5;
      if (Math.abs(step)>1e-8) {
        const near=(.00001-d)/step, far=(depth-d)/step;
        a=Math.max(a,Math.min(near,far));
        b=Math.min(b,Math.max(near,far));
        if (a>=b) continue;
      }
      const u=x*nz-z*nx, span=q.r[0]*nz-q.r[2]*nx;
      const l=(u+a*span)*depth/(d+a*step)-origin;
      const r=(u+b*span)*depth/(d+b*step)-origin;
      if (Math.max(l,r)>-10 && Math.min(l,r)<signWidth+10)
        cuts.push([Math.min(l,r),Math.max(l,r)]);
    }
    let path='', start=-10;
    // Intersect each surviving strip with the sloped foyer opening in
    // sign pixels, so the same path restricts both painting and taps.
    function expose(end) {
      const l=Math.max(start,0), r=Math.min(end,signWidth);
      if (r-l<=.01) return;
      const clip=clipJambs?.([vx+l*nz,vy,vz-l*nx],[nz/scale,0,-nx/scale],[0,-1/scale,0],
        (r-l)*scale,signHeight*scale,l*scale);
      if (clip===null) return false;
      if (clip) path+=clip;
      else if (cuts.length) path+='M'+start*scale+' -40H'+end*scale+'V'+(signHeight*scale+48)+'H'+start*scale+'Z';
      return true;
    }
    if (cuts.length) {
      for (const [left,right] of cuts.sort((a,b)=>a[0]-b[0])) {
        expose(left);
        start=Math.max(start,right);
      }
      expose(signWidth+10);
      if (!path) return false;
    } else if (clipJambs && !expose(signWidth+10)) return false;
    button.style.clipPath=path ? 'path("'+path+'")' : '';
    return true;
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
    const vy = (p.y ?? eye) - v.height + top;
    const ahead = vx * v.s - vz * v.c;
    const d = ahead * v.cp + vy * v.sp;
    const turn = nz * v.s + nx * v.c;
    const depthX = turn * v.cp, depthY = -v.sp;
    if (d + Math.min(0, depthX * signWidth) + Math.min(0, depthY * signHeight) <= 24) return false;
    if (!clipSign(button,v,vx,vy,vz,nx,nz)) return false;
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

  function update(v, prints, centeredId) {
    const closePrints = [];
    let next;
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
        y: (p.y ?? eye) - p.height / 2 + labelHeight + gap + signHeight / 2,
        rx: Math.abs(nz) * signWidth / 2, ry: signHeight / 2, rz: Math.abs(nx) * signWidth / 2 };
      const facing = canSeeWall && front / dist > .28;
      item.inView = facing && v.visible(sign) && mount(item, v, dx, dz);
      button.hidden = !item.inView;
      if (!canSeeWall) continue;
      const art = { x: p.x + 20 * nx, z: p.z + 20 * nz, y: p.y ?? eye,
        rx: Math.abs(nz) * (p.width / 2 - 21), ry: p.height / 2 - 21, rz: Math.abs(nx) * (p.width / 2 - 21) };
      const seen = v.visible(art) && [-.9, 0, .9].some(offset =>
        visibleTo({ dx: art.x - v.x + art.rx * offset, dy: art.y - v.height,
          dz: art.z - v.z + art.rz * offset }, 1, .0001));
      // A tap-to-approach stops here even on a phone. Keep the existing
      // high-detail trigger for larger screens and oblique views as well.
      if (!seen || !facing || dist >= 1450) continue;
      if (id === centeredId) next = item;
      if (dist > closeDistance(p) + 10 && !prints.requestsFull(v, p)) continue;
      closePrints.push(p.id);
    }
    if (next !== focused) {
      focused = next;
      enterWalk.hidden = !next;
      if (next) enterWalk.setAttribute('aria-label', 'Step inside this photo in 3D — ' + next.p.title);
    }
    return closePrints;
  }

  return {
    has: id => entries.has(id), bySlug: slug => folders.get(slug) ||
      (slug && folders.get(Object.keys(window.walkPaths || {}).find(id=>window.walkPaths[id] === slug))), update
  };
};
