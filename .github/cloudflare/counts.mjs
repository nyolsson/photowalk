// Only totals leave the browser. Keys are bounded integers for known prints,
// rooms, walk entrances and cells in the museum plan.
// Generated from content/catalog.json in permanent analytics area order.
export const walkPrints = [42,18,22,23,46,30,66,2,41];
export const walkAreas = walkPrints.map((print, i) => ({ area: i + 7, print }));

// Inverse of portals/activity.js pathKey. Original paths stay in 0..168.
// Each new area k owns exactly the keys from k² through (k+1)² - 1.
export function pathAreas(item) {
  if (item < 169) return { from: Math.floor(item / 13), to: item % 13 };
  const k = Math.floor(Math.sqrt(item)), offset = item - k * k;
  return offset < k ? { from: offset, to: k } : { from: k, to: offset - k };
}

export function limits(walkCount) {
  const areas = 7 + walkCount;
  return {
    visit: [0, 0, 1], area: [0, areas - 1, 30], exit: [0, areas - 1, 1],
    path: [0, areas * areas - 1, 30], time: [0, areas - 1, 120],
    stop: [0, 959, 120], pass: [0, 959, 120],
    view: [1, 999, 40], focus: [1, 999, 120],
    open: [1, 999, 100], read: [1, 999, 120], auto: [1, 999, 40], zoom: [1, 999, 60],
    menu: [10, 9994, 60], hold: [10, 9994, 60]
  };
}
const bounds = limits(walkPrints.length);

export function validBatch(rows, allowed = bounds) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 96) return false;
  const keys = new Set();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 3) return false;
    const [kind, id, n] = row;
    if (typeof kind !== 'string' || !Object.hasOwn(allowed, kind)) return false;
    const [lo, hi, max] = allowed[kind];
    if (!Number.isInteger(id) || id < lo || id > hi || !Number.isInteger(n) || n < 1 || n > max) return false;
    if ((kind === 'menu' || kind === 'hold') && id % 10 > 4) return false;
    const key = kind + id;
    if (keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}

export async function collect(request, env, ctx) {
  const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  const { origin } = new URL(request.url);
  const h = request.headers;
  if (request.method !== 'POST') return reply(405);
  if (!['https://nathanolsson.com', 'https://www.nathanolsson.com'].includes(origin) ||
      h.get('Origin') !== origin || h.get('X-Portfolio') !== '1' ||
      h.get('Content-Type') !== 'application/json') return reply(403);
  if (h.get('Sec-GPC') === '1' || h.get('DNT') === '1' || /bot|spider|crawler|headless|preview/i.test(h.get('User-Agent'))) return reply(204);
  if (!request.body || Number(h.get('Content-Length')) > 4096) return reply(413);
  // The network address is used only at the edge for burst limiting.
  const { success } = await env.COUNT_BURST.limit({ key: h.get('CF-Connecting-IP') || 'unknown' });
  if (!success) return reply(429);
  let body = '', bytes = 0;
  const decoder = new TextDecoder();
  for await (const chunk of request.body) {
    bytes += chunk.length;
    if (bytes > 4096) return reply(413);
    body += decoder.decode(chunk, { stream: true });
  }
  let rows;
  try { rows = JSON.parse(body + decoder.decode()); } catch { return reply(400); }
  if (!validBatch(rows)) return reply(400);
  await ctx.exports.GalleryCounts.getByName('portfolio').add(rows);
  return reply(204);
}
