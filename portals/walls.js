'use strict';
// Match registered walks to prints, including reciprocal exits and old bookmarks.
window.createExhibitWalls = function ({ photos, eye, visibleTo, closeDistance }) {
  const entries = new Map();
  const folders = new Map();
  for (const entry of window.exhibits) {
    const matches = photos.filter(p => entry.print === undefined ? p.title === entry.photo : p.id + 1 === entry.print);
    if (matches.length !== 1 || entries.has(matches[0]?.id) || folders.has(entry.id)
        || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.id)) {
      console.warn('Check the folder name and permanent print number for this experience.', entry);
      continue;
    }
    const p = matches[0];
    const item = { entry, p };
    p.walk = entry.id;
    entries.set(p.id, item);
    folders.set(entry.id, item);
  }

  // A shared walk can only exit through its own two registered photos.
  for (const item of folders.values()) {
    const other = folders.get(item.entry.partner);
    if (other?.entry.partner === item.entry.id) item.partner = other;
  }

  // Limit the moving print effect to nearby photographs visible from this room.
  function update(v, prints) {
    const closePrints = [];
    for (const { p } of entries.values()) {
      const [nx, , nz] = p.n;
      const dx = p.x - v.x, dz = p.z - v.z;
      const dist = Math.hypot(dx, dz);
      const front = -dx * nx - dz * nz;
      if (front <= 24 || dist >= 1450 || front / dist <= .28) continue;
      const art = { x: p.x + 20 * nx, z: p.z + 20 * nz, y: p.y ?? eye,
        rx: Math.abs(nz) * (p.width / 2 - 21), ry: p.height / 2 - 21, rz: Math.abs(nx) * (p.width / 2 - 21) };
      const seen = v.visible(art) && [-.9, 0, .9].some(offset =>
        visibleTo({ dx: art.x - v.x + nz * (p.width/2-21) * offset, dy: art.y - v.height,
          dz: art.z - v.z - nx * (p.width/2-21) * offset }, 1, .0001));
      if (!seen || (dist > closeDistance(p) + 10 && !prints.requestsFull(v, p))) continue;
      closePrints.push(p.id);
    }
    return closePrints;
  }

  return {
    has: id => entries.has(id),
    byPrint: id => entries.get(id),
    bySlug: slug => folders.get(slug) ||
      (slug && folders.get(Object.keys(window.walkPaths || {}).find(id=>window.walkPaths[id] === slug))),
    update
  };
};
