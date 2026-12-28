'use strict';

// One wall texture cache per WebGL context. The museum owns camera and UI
// state. The shared art loader owns source files. This module owns resizing,
// visibility priorities, upload limits, crossfades and cancellation.
window.createPrintDetail = function ({
  gl, texture, mobile, art, displaySizes, busy, moved, currentRoom, visibleTo, allowDetail, schedule
}) {
  const cache = new Map(), retryAfter = new Map();
  const standardSize = 1560;
  const closeSize = mobile ? 2048 : 4300;
  const limit = mobile ? 3 : 8, budget = (mobile ? 27 : 102) * 1048576;
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const pause = mobile ? 240 : 100, fade = 185;
  let queue = [], keep = new Set(), loading = false, disposed = false;
  let epoch = 0, timer = 0, quietAfter = 0, planned = false, dirty = false;
  function cancel() {
    epoch++;
    queue.length = 0;
    planned = false;
    if (timer) clearTimeout(timer);
    timer = 0;
  }

  function releasePrior(slot) {
    if (!slot.prior) return;
    gl.deleteTexture(slot.prior);
    slot.prior = null;
    slot.priorBytes = 0;
  }

  // Reserve space before uploading. Keep both tiers only during a live fade.
  function reserve(bytes, now, id) {
    let total = bytes;
    for (const slot of cache.values()) {
      if (now - slot.start >= fade) releasePrior(slot);
      total += slot.bytes + slot.priorBytes;
    }
    if (total <= budget) return;
    const oldest = [...cache.values()].sort((a, b)=>a.used - b.used);
    for (const slot of oldest) {
      if (keep.has(slot.id)) continue;
      total -= slot.bytes + slot.priorBytes;
      releasePrior(slot);
      gl.deleteTexture(slot.tex);
      cache.delete(slot.id);
      if (total <= budget) return;
    }
    for (const slot of oldest) {
      total -= slot.priorBytes;
      releasePrior(slot);
      if (total <= budget) return;
    }
    const old = cache.get(id);
    if (old) {
      gl.deleteTexture(old.tex);
      cache.delete(id);
    }
  }

  async function decodeNext(v) {
    if (loading || !queue.length || disposed || busy()) return;
    const { id, w, h, size, bytes } = queue.shift(), job = epoch;
    const stale = ()=>disposed || job !== epoch || busy() || gl.isContextLost() ||
      moved(v);
    loading = true;
    let bitmap, small;
    try {
      const blob = await art.blob(id);
      if (stale()) return;
      if (typeof createImageBitmap === 'function') {
        try {
          bitmap = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
        } catch {}
      }
      if (stale()) return;
      if (!bitmap) {
        const url = URL.createObjectURL(blob);
        try {
          bitmap = new Image();
          bitmap.src = url;
          await bitmap.decode();
        } finally { URL.revokeObjectURL(url); }
      }
      if (stale()) return;
      if (bitmap.width !== w || bitmap.height !== h) {
        small = document.createElement('canvas');
        small.width = w;
        small.height = h;
        const ctx = small.getContext('2d', { alpha: false });
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, w, h);
      }
      reserve(bytes, performance.now(), id);
      const tex = texture(1, small || bitmap);
      const old = cache.get(id);
      if (old) releasePrior(old);
      const now = performance.now();
      // Wait for the first detail texture to replace the atlas. An upgrade
      // from 1,560 px to a larger texture can keep an existing ripple running.
      const readyAt = old?.readyAt ?? now + fade;
      cache.set(id, { id, tex, size, readyAt, bytes, prior: old?.tex, priorBytes: old?.bytes || 0, start: now, used: now });
      dirty = true;
    } catch (err) {
      if (!stale()) {
        // A dropped request must not leave the preview on the wall for the
        // rest of this visit. Retry at the next stop after a short cooldown.
        retryAfter.set(id, performance.now() + 5000);
        console.warn('Using cached preview for photograph', id + 1, err);
      }
    } finally {
      bitmap?.close?.();
      if (small) small.width = small.height = 1;
      loading = false;
      if (!disposed && !document.hidden) schedule();
    }
  }

  // Measure the print in actual drawing-buffer pixels for texture selection.
  function projectedLength(v, p, facing, ahead) {
    const pixels = v.pixels;
    const depth = Math.max(24, ahead * v.cp + (p.y - v.height) * v.sp);
    return pixels * Math.max(p.height - 42, (p.width - 42) * Math.min(1, facing / depth)) / depth;
  }

  const highDetail = projected => allowDetail() && projected > standardSize;

  function requestsFull(v, p) {
    const dx = p.x + p.n[0] * 20 - v.x, dz = p.z + p.n[2] * 20 - v.z;
    const facing = -dx * p.n[0] - dz * p.n[2];
    return !mobile && highDetail(projectedLength(v, p, facing, dx * v.s - dz * v.c));
  }

  function loadVisible(v, now) {
    const wanted = [];
    const room = currentRoom();
    for (const hall of v.halls) for (const g of hall.prints) {
      const { p } = g;
      const dx = g.x - v.x, dz = g.z - v.z;
      const facing = -dx * p.n[0] - dz * p.n[2];
      if (facing <= 0 || now < (retryAfter.get(p.id) || 0) || !v.visible(g)) continue;
      const dist = Math.hypot(dx, dz);
      if (dist > (mobile ? 2850 : 4350)) continue;
      const ahead = dx * v.s - dz * v.c;
      const projected = projectedLength(v, p, facing, ahead);
      const atExhibit = v.closePrints.includes(p.id);
      if (!atExhibit && projected < 445 && !(dist < 975 && projected > 210)) continue;
      // Use the real door jambs, both ends of each divider and the foyer wings.
      // An edge may be visible through a passage even if the center is hidden.
      const clear = [0, -.96, .96].some(k=>{
        const ray = { dx: (dx + k * p.n[2] * p.width/2) / dist, dy: (g.y - v.height) / dist, dz: (dz - k * p.n[0] * p.width/2) / dist };
        return visibleTo(ray, dist);
      });
      if (!clear) continue;
      const angle = Math.abs(Math.atan2(dx * v.c + dz * v.s, ahead));
      const score = angle + dist / 2400 + (p.row === room ? 0 : .4) - Math.min(projected, 4300) / 12000;
      wanted.push({ p, projected, score, atExhibit });
    }
    wanted.sort((a, b)=>b.atExhibit - a.atExhibit || a.score - b.score);
    keep = new Set();
    let remaining = budget;
    for (const { p, projected } of wanted) {
      if (keep.has(p.id)) continue;
      if (keep.size >= limit) break;
      const [sw, sh] = displaySizes[p.id], source = Math.max(sw, sh);
      const full = highDetail(projected);
      let size = Math.min(maxSize, source, full ? closeSize : standardSize);
      const old = cache.get(p.id);
      const job = ()=>{
        const w = Math.round(sw * size / source), h = Math.round(sh * size / source);
        return { id: p.id, size, w, h, bytes: Math.ceil(w * h * 5.34) };
      };
      let next = job();
      if (next.bytes > remaining && size > standardSize) {
        size = standardSize;
        next = job();
      }
      const cached = old && old.size >= size;
      const cost = cached ? old.bytes : next.bytes;
      if (cost > remaining) continue;
      remaining -= cost;
      keep.add(p.id);
      if (old) old.used = now;
      if (!cached) queue.push(next);
    }
  }

  // One timer wakes the renderer after motion stops. No polling while idle.
  function update(v, changed, now) {
    if (changed || busy()) {
      cancel();
      quietAfter = now + pause;
    }
    if (busy()) return false;
    if (now < quietAfter) {
      if (!timer) timer = setTimeout(()=>{
        timer = 0;
        if (!disposed && !document.hidden) schedule();
      }, Math.ceil(quietAfter - now));
    } else {
      if (!planned) {
        loadVisible(v, now);
        planned = true;
      }
      decodeNext(v);
    }
    const redraw = dirty;
    dirty = false;
    return redraw;
  }

  function blend(slot, now) {
    const t = Math.min(1, Math.max(0, (now - slot.start) / fade));
    if (t < 1) {
      dirty = true;
      schedule();
    } else releasePrior(slot);
    return t * t * (3 - 2 * t);
  }
  return {
    update, cache, blend, requestsFull,
    get quiet() { return planned && !busy(); },
    get settled() { return planned && !loading && !queue.length && !dirty; },
    dispose: ()=>{ disposed = true; cancel(); cache.clear(); }
  };
};
