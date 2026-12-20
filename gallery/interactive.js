'use strict';
// Local u is right as you enter from In Passing, d is depth into the room.
// The same outline drives construction, clearance and the visitor map.
window.createInteractiveGallery = function (photos, exhibits, x0, z0) {
  const cut = 470, top = 710, height = 986;
  const path = [
    [-1240, 0], [-1240, 1470], [-1170, 2330], [-761, 2990],
    [0, 2990], [761, 2990], [1170, 2330], [1240, 1470], [1240, 0]
  ];
  const pos = (u, h, d) => [x0 + d, h, z0 + u];
  const segments = path.slice(1).map(([u1, d1], i) => {
    const [u, d] = path[i], length = Math.hypot(u1 - u, d1 - d);
    const n = [(u - u1) / length, 0, (d1 - d) / length];
    return { u: (u + u1) / 2, d: (d + d1) / 2, length, n };
  });
  const sequence = ['around-the-bend', 'beyond-the-parapet', 'pantheon',
    'spanish-steps', 'through-the-arch', 'the-golden-path'];
  // A second placement shares its original photo number and texture.
  const prints = [];
  for (const [i, key] of sequence.entries()) {
    const exhibit = exhibits.find(item => item.id === key);
    const photo = photos.find(p => p.title === exhibit?.photo);
    if (!photo) continue;
    const segment = segments[i + 1], { n, d, u } = segment;
    const scale = photo.height > photo.width ? 1.27 : 1.14;
    const frame = {
      ...photo, row: 4, n, x: x0 + d - 58 * n[2], z: z0 + u + 58 * n[0],
      width: (photo.width - 42) * scale + 42, height: (photo.height - 42) * scale + 42
    };
    prints.push(frame);
    segment.frame = frame;
  }
  const byId = new Map(prints.map(p => [p.id, p]));
  function contains(x, z, r = 0) {
    return x >= x0 && segments.every(({ d, u, n }) =>
      (x - x0 - d) * n[0] + (z - z0 - u) * n[2] >= r);
  }
  function clear(x, z, r) {
    if (Math.abs(x - x0) <= r + 30 && Math.abs(z - z0) > cut - r - 20) return false;
    return x < x0 || contains(x, z, r + 12);
  }
  function paintPlan(c) {
    c.beginPath();
    for (const [u, d] of path) c.lineTo(x0 + d, z0 + u);
    c.fillStyle = '#46676a';
    c.fill();
    c.strokeStyle = '#f7f7fb';
    c.lineWidth = 120;
    c.stroke();
    c.fillStyle = '#e5e5e6';
    c.fillRect(x0 - 72, z0 - cut, 144, cut * 2);
    c.lineWidth = 74;
    c.strokeStyle = '#f1d09c';
    for (const p of prints) {
      const [nx, , nz] = p.n;
      c.beginPath();
      for (const s of [-1, 1]) c.lineTo(p.x + nx * 155 + s * nz * 223, p.z + nz * 155 - s * nx * 223);
      c.stroke();
    }
    c.font = '600 676px Arial';
    c.fillStyle = '#fff2d7';
    c.fillText('Walks', x0 + 400, z0 + 220);
  }

  function build({ face, flat, block, lamp, picture, letters, add, rt, east, west, vert, eye }) {
    const bronze = '#99784b', graphite = '#222528', ivory = '#f2eee5';
    const trim = (center, normal, width, h, depth, color, type = 12) =>
      block(center, width, h, depth, color, type, 0, normal);
    // The public side is the plum wall of In Passing. The return has
    // two dark panels and a direction sign above the exit.
    for (const s of [-1, 1]) {
      const middle = s * (1240 + cut) / 2;
      trim(pos(s * cut, top / 2, -9), west, 36, top, 72, graphite);
      face(pos(s * (cut - 13), top / 2, -46), west, 5, top, '#ffe3ad', 5);
      face(pos(middle, height / 2, 18), east, 1240 - cut, height, '#354e51', 1);
    }
    face(pos(0, (height + top) / 2, 18), east, cut * 2, height - top, '#354e51', 1);
    trim(pos(0, top, -9), west, 2 * cut + 36, 36, 72, graphite);
    face(pos(0, top - 12, -46), west, 2 * cut - 21, 5, '#ffe3ad', 5);
    trim(pos(0, 843, -21), west, 2 * cut + 36, 234, 26, '#203236', 0);
    letters(pos(0, 840, -35), west, 917, 170, { gallerySign: true });
    letters(pos(0, 840, 21), east, 668, 180, { guideSign: true });

    // Reflective stone, bronze threshold and a recessed glazed ceiling.
    flat(pos(0, 0, 1495), 2990, 2480, true, '#cfc5b6', 7, 0, 1);
    for (const d of [4, 29]) flat(pos(0, 1.05, d), 5, cut * 2, true, bronze, 13);
    flat(pos(0, height, 1495), 2990, 2480, false, '#e2ded6', 1);
    trim(pos(0, height - 7, 1570), west, 1050, 14, 2280, graphite);
    flat(pos(0, height - 15, 1570), 2240, 1014, false, '#fff8e8', 6);
    for (const s of [-1, 1]) {
      trim(pos(s * 509, height - 20, 1570), west, 6, 11, 2251, bronze);
      trim(pos(s * 834, height - 10, 1490), west, 17, 19, 2310, graphite);
    }
    for (let j = -2; j <= 2; j++) {
      trim(pos(0, height - 35, 1570 + j * 376), west, 1040, 38, 20, ivory, 18);
    }
    trim(pos(0, height - 10, 2636), west, 1684, 19, 17, graphite);

    // Fluted oak reveals and six planes turning toward a pair of Rome prints.
    for (const [i, segment] of segments.entries()) {
      const { u, d, n, length, frame } = segment;
      const at = (y, offset) => add(pos(u, y, d), n, offset);
      const central = i === 3 || i === 4;
      const color = central ? '#1f353f' : frame ? '#354e51' : '#352e26';
      face(at(height / 2, 0), n, length, height, color, 1, 0, frame ? (central ? 2 : 1) : 0);
      trim(at(14, 4), n, length, 28, 8, graphite);
      face(at(29, 8), n, length, 3, '#dfb676', 5);
      trim(at(height - 26, 6), n, length + 2, 52, 12, graphite);
      face(at(height - 53, 12), n, length + 1, 5, '#ffdc98', 5);
      if (!frame) {
        for (let j = 0; j < 49; j++) {
          const mid = pos(u, height / 2 - 12, 15 + j * 30);
          trim(add(mid, n, 9), n, 19, height - 87, 17, j % 5 ? '#886344' : '#795638', 0);
          face(add(add(mid, n, 18), rt(n), 7.8), n, 2, height - 87, '#bd9365');
        }
        continue;
      }
      const c = [frame.x, eye, frame.z];
      picture(frame, frame.id);
      const offset = central ? 354 : 371, mount = add(c, n, offset);
      lamp(c, n, offset, height);
      if (!central) {
        const end = z0 + Math.sign(u) * 834;
        trim([mount[0], height - 10, (end + mount[2]) / 2], west,
          Math.abs(end - mount[2]) + 17, 19, 17, graphite);
      }
      for (const s of [-1, 1]) {
        face(add(add(c, n, 20.35), vert, s * (frame.height / 2 - 1.8)), n, frame.width - 1, 1.7, bronze);
        face(add(add(c, n, 20.35), rt(n), s * (frame.width / 2 - 1.8)), n, 1.7, frame.height - 1, bronze);
      }
    }
    letters(pos(0, 707, 2986), west, 1340, 248, { gallerySign: true });
  }
  return { prints, byId, x0, z0, cut, top, far: x0 + 2990, clear, contains, paintPlan, build };
};
