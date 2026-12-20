'use strict'

// Points carry world coordinates, photo coordinates, light and a projective
// weight. Share a vertex only when the builder reused the same point. Two
// coincident edges can have different lighting or come from different photos.
window.walkGeometry = function walkGeometry(eye, sections = {}, atlas = null) {
  const batches = new Map();

  function vertex(part, point) {
    if (point.part === part) return point.index;
    const [x, h, d, u, v, light = 1, q = 1] = point;
    point.part = part;
    point.index = part.position.length / 3;
    part.position.push(x, h - eye, -d);
    if (atlas) {
      const [left, top, width, height] = atlas[part.name];
      part.uvq.push(q * (u - left) / width, q * (1 - (v - top) / height), q);
    } else {
      part.uvq.push(u * q, v * q, q);
    }
    if (typeof light === 'number') part.light.push(light, light, light);
    else part.light.push(...light);
    return point.index;
  }

  function tri(name, a, b, c) {
    let parts = batches.get(name);
    if (!parts) batches.set(name, parts = new Map());
    // Bound dense runs of street furniture separately. Bounds come from the
    // complete triangles, including branches that extend past a section.
    const key = sections[name] ? sections[name](a[0], a[2]) : 0;
    let part = parts.get(key);
    if (!part) {
      part = { name, position: [], uvq: [], light: [], indices: [] };
      parts.set(key, part);
    }
    part.indices.push(vertex(part, a), vertex(part, b), vertex(part, c));
  }

  function quad(name, a, b, c, d) {
    tri(name, a, b, c);
    tri(name, a, c, d);
  }

  function grid(name, columns, rows, sample) {
    let previous;
    for (let j = 0; j <= rows; j++) {
      const row = [];
      for (let i = 0; i <= columns; i++) {
        row.push(sample(i / columns, j / rows, i, j));
        if (i && j) quad(name, previous[i-1], previous[i], row[i], row[i-1]);
      }
      previous = row;
    }
  }

  function build(scene, makeMaterial) {
    for (const [name, parts] of batches) {
      const material = makeMaterial(name);
      for (const part of parts.values()) {
        const geometry = new THREE.BufferGeometry();
        for (const attr of ['position', 'uvq', 'light']) {
          geometry.setAttribute(attr, new THREE.Float32BufferAttribute(part[attr], 3));
        }
        geometry.setIndex(part.indices);
        geometry.computeBoundingSphere();
        geometry.boundingSphere.radius += .05; // Allow for wind in the vertex shader.
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        scene.add(mesh);
      }
    }
    batches.clear();
  }
  return { tri, quad, grid, build };
};
