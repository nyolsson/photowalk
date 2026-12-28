// Pure functions shared by the repository CLI and the two private Studio editors.
// This module is bundled into the hosted editor. Keep filesystem and Node APIs outside it.
export const catalogPath = 'content/catalog.json';
export const printPath = id => 'gallery/prints/' + String(id).padStart(2, '0') + '.js';
export const validSlug = id => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
  && !/^\d+$/.test(id) && id !== 'thumbs';
export const trackedWalks = catalog => [...catalog.walks].sort((a,b) => a.area - b.area);

function check(condition, message) {
  if (!condition) throw new Error(catalogPath + ' — ' + message);
}
const positive = n => Number.isSafeInteger(n) && n > 0;
const label = text => typeof text === 'string' && text.trim() && !/[\u0000-\u001f]/.test(text);
const list = (v, length) => Array.isArray(v) && v.length === length;
// Only the public place and year belong in an imported photograph's caption.
export const validCaption = text => typeof text === 'string' && text.length <= 64 &&
  /^(?:[\p{L}\p{M}][\p{L}\p{M} .’'(),&-]*?(?: (?:18|19|20)\d{2})?|(?:18|19|20)\d{2})$/u.test(text) && text.trim() === text;

// The public script also works on file: URLs. Studio reads the data without executing it.
export const editorialPath = 'gallery/editorial.js';
export function parseEditorial(source) {
  const match = source.match(/^(?:\s*\/\/[^\n]*\n)*\s*window\.printEditorial\s*=\s*(\{[\s\S]*\});\s*$/);
  if (!match) throw new Error('Check the print data assignment in '+editorialPath);
  try {
    const data = JSON.parse(match[1]);
    if ([data.captions, data.notes].every(v => v && typeof v === 'object' && !Array.isArray(v))) return data;
  } catch (error) {
    throw new Error('Invalid JSON in '+editorialPath, {cause:error});
  }
  throw new Error('Expected captions and notes in '+editorialPath);
}

// Use permanent, one-based print numbers. New prints join the rotation by default.
export function checkSplashExcluded(ids, count) {
  check(Array.isArray(ids) && ids.every(id => positive(id) && id <= count) &&
    new Set(ids).size === ids.length, 'Invalid or duplicate splash exclusion.');
  check(ids.length < count, 'Keep at least one photograph on the splash screen.');
}

// Off-display prints keep their permanent numbers, tiles and source exports.
// A missing wall placement alone must never silently retire a print.
export function checkOffDisplay(ids, count, walks, splash = []) {
  check(Array.isArray(ids) && ids.every(id => positive(id) && id <= count) &&
    new Set(ids).size === ids.length, 'Invalid or duplicate off-display print.');
  check(!ids.some(id => walks.includes(id)), 'Keep every walk on display.');
  check(new Set([...splash,...ids]).size < count, 'Keep at least one displayed photograph on the splash screen.');
}

export function checkCatalog(catalog) {
  const { version, atlas, prints, walls, walks } = catalog;
  check(version === 1 && Array.isArray(prints) && prints.length && Array.isArray(walls) &&
    Array.isArray(walks), 'Expected version 1 with prints, walls and walks.');
  check(positive(atlas?.width) && positive(atlas.height), 'Invalid preview atlas dimensions.');
  if (catalog.splashExcluded !== undefined) checkSplashExcluded(catalog.splashExcluded, prints.length);
  const titles = new Set(), placements = new Map(), slugs = new Set(), linked = new Set();
  function place(id, where) {
    check(positive(id) && id <= prints.length, 'Unknown print ' + id + ' on ' + where);
    check(!placements.has(id), 'Print ' + id + ' hangs twice (' + placements.get(id) + ' and ' + where + ').');
    placements.set(id, where);
  }
  for (const [i, p] of prints.entries()) {
    check(p.id === i + 1, 'Expected permanent print ' + (i + 1) + '. Move prints using walls.');
    check(p.asset === printPath(p.id), 'Print ' + p.id + ' must use ' + printPath(p.id) + ' for the gallery loader.');
    check(label(p.title) && p.title.length <= 100 && !titles.has(p.title.trim()), 'Missing, duplicate or invalid title for print ' + p.id);
    titles.add(p.title.trim());
    if (p.caption !== undefined) check(validCaption(p.caption), 'Invalid place or year on print ' + p.id);
    check(list(p.size, 2) && p.size.every(positive), 'Invalid display size for print ' + p.id);
    check(list(p.tile, 4) && p.tile.every(Number.isSafeInteger), 'Invalid tile for print ' + p.id);
    const [x,y,w,h] = p.tile;
    check(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= atlas.width && y+h <= atlas.height,
      'Tile outside the atlas for print ' + p.id);
    for (let j = 0; j < i; j++) {
      const [a,b,c,d] = prints[j].tile;
      check(x >= a+c || y >= b+d || a >= x+w || b >= y+h, 'Overlapping tiles for prints ' + (j+1) + ' and ' + p.id);
    }
  }
  const panels = new Set(), islands = [];
  for (const wall of walls) {
    const { row, name, ids, x, z, X, Z, w, h, scale, s } = wall;
    check([0,1,2,5].includes(row) && label(name) && name.length<=80 && [undefined,true].includes(wall.manualName) && Array.isArray(ids) && [x,z,w,h,scale].every(Number.isFinite) &&
      w > 0 && h > 0 && scale > 0, 'Invalid wall ' + name);
    if (wall.mount != null) {
      check(s == null && ['turn','reverse','camera','cutaway','niche','verso','clock'].includes(wall.mount), 'Invalid mount on ' + name);
      if (wall.mount === 'clock' || wall.mount === 'niche') {
        check(ids.length === 1, 'Expected one print for the ' + wall.mount + ' on ' + name);
      } else if (wall.mount === 'verso') {
        check(row===0 && x>X && z===Z, 'The reverse of the niche faces north');
      } else islands.push(wall);
    }
    if (s != null) {
      const key = [row,x,z,s].join('/');
      check((s === -1 || s === 1) && !panels.has(key), 'Invalid panel face on ' + name);
      panels.add(key);
    } else check([X,Z].every(Number.isFinite) && (X !== x || Z !== z), 'Invalid endpoints for ' + name);
    ids.forEach(id => place(id, name));
  }
  for (const key of panels) {
    const [row,x,z,s] = key.split('/');
    check(panels.has([row,x,z,-s].join('/')), 'Missing second face of panel ' + key);
  }
  // Opposite hanging planes run in reverse order, one wall depth apart.
  // Catch a displaced reverse before the renderer builds a second island.
  for (const back of islands.filter(w=>w.mount === 'reverse')) {
    const span = Math.hypot(back.X-back.x,back.Z-back.z);
    const dx = 120*(back.Z-back.z)/span, dz = 120*(back.x-back.X)/span;
    const matches = islands.filter(w=>w.mount === 'turn' && w.row === back.row &&
      Math.hypot(back.x+dx-w.X,back.z+dz-w.Z,back.X+dx-w.x,back.Z+dz-w.z)<.01);
    check(matches.length === 1, 'Unpaired reverse face on ' + back.name);
  }
  for (const { id, print, slot, area, featured, partner } of walks) {
    check(validSlug(id) && !slugs.has(id), 'Invalid or duplicate walk ID ' + id);
    check(positive(print) && print <= prints.length && !linked.has(print), 'Invalid or duplicate walk print ' + print + ' for ' + id);
    check(positive(area), 'Assign a permanent analytics area to ' + id);
    check(featured === undefined || typeof featured === 'boolean', 'Invalid featured flag for ' + id);
    if (partner !== undefined) {
      check(partner !== id && walks.some(w => w.id === partner && w.partner === id),
        'Walk partners must be reciprocal and distinct for ' + id);
    }
    check(slot === undefined, 'Hang walk '+id+' on a wall instead of a room slot.');
    slugs.add(id);
    linked.add(print);
  }
  check(walks.filter(w => w.featured).length <= 1, 'The Index supports one featured walk.');
  const chamber = walls.filter(w => w.row === 1 && w.x > 6300);
  check(chamber.length === 1 && chamber[0].ids.length === 1 && chamber[0].ids[0] === 66,
    'Through the Frame holds only The Keyhole (print 66).');
  check(trackedWalks(catalog).every((w,i) => w.area === i+7), 'Walk areas must be unique and consecutive from 7.');
  const { offDisplay = [] } = catalog;
  checkOffDisplay(offDisplay, prints.length, [...linked], catalog.splashExcluded);
  for (const id of offDisplay) place(id, 'off display');
  for (const { id } of prints) check(placements.has(id), 'Print ' + id + ' is not hung.');
}

// Keep one record per line so that a single edit produces a focused Git diff.
export function formatCatalog(catalog) {
  checkCatalog(catalog);
  const rows = values => values.map(value => '    ' + JSON.stringify(value)).join(',\n');
  return ['{', '  "version": 1,', '  "atlas": ' + JSON.stringify(catalog.atlas) + ',',
    ...(catalog.splashExcluded?.length ? ['  "splashExcluded": ' + JSON.stringify(catalog.splashExcluded) + ','] : []),
    ...(catalog.offDisplay?.length ? ['  "offDisplay": ' + JSON.stringify(catalog.offDisplay) + ','] : []),
    '  "prints": [', rows(catalog.prints), '  ],', '  "walls": [', rows(catalog.walls),
    '  ],', '  "walks": [', rows(catalog.walks), '  ]', '}', ''].join('\n');
}

export function collectionFor({ atlas, prints, splashExcluded, offDisplay }) {
  const captions = Object.fromEntries(prints.filter(p=>p.caption).map(p=>[p.id,p.caption]));
  return { photoTitles: prints.map(p => p.title), displaySizes: prints.map(p => p.size),
    previews: { ...atlas, tiles: prints.map(p => p.tile) },
    ...(splashExcluded?.length ? { splashExcluded: [...splashExcluded] } : {}),
    ...(offDisplay?.length ? { offDisplay: [...offDisplay] } : {}),
    ...(Object.keys(captions).length ? {captions} : {}) };
}
export const collectionScript = config => 'window.museumCollection = ' + JSON.stringify(config, null, 2) + ';\n';

function replaceOnce(source, expression, output, key) {
  const found = [...source.matchAll(expression)];
  if (found.length !== 1) throw new Error('Expected one ' + key + ' section. Check the source format.');
  return source.replace(expression, () => output);
}

export function renderWalls(museum, walls) {
  let block = '// Studio ' + JSON.stringify(walls) + '\n';
  // Enter The Moving City from Human Geometry, then continue north.
  const order = [2,5,1,0];
  for (let { row,name,ids,x,z,X,Z,s,w,h,scale,mount } of [...walls].sort((a,b) => order.indexOf(a.row)-order.indexOf(b.row))) {
    if (s) {
      if (s === -1) block += 'panels.push({row:'+row+',x:'+x+',z:'+z+',length:panelLength});\n';
      x += s*70;
      X = x;
      Z = z-s*750;
      z += s*750;
    }
    const args = [row,name,ids,x,z,X,Z,w*scale,h*scale];
    if (mount) args.push(mount);
    if (ids.length || mount) block += 'hang(' + JSON.stringify(args).slice(1,-1) + ');\n';
  }
  return replaceOnce(museum, /^\/\/ Studio .*\n(?:(?:hang\(|panels\.push\().*\n)*(?=const mainSequence=)/gm, block, 'Studio wall layout');
}

const quote = s => "'" + JSON.stringify(s).slice(1,-1).replaceAll("'", "\\'") + "'";
export function renderRegistry(catalog) {
  const entries = catalog.walks.map(({id,print,featured}) => JSON.stringify({
    id, print, photo:catalog.prints[print-1].title, ...(featured ? {featured:true} : {})
  }));
  return '// Generated from content/catalog.json. Join by permanent print number.\n' +
    '// The photo title is display text for the walk directory.\n' +
    'window.exhibits = [\n  ' + entries.join(',\n  ') + '\n];\n';
}

// Studio checks the registry byte for byte. Keep walk connections separate.
function renderPartners({walks}) {
  const pairs = walks.filter(w => w.partner).map(({id,partner}) => [id,partner]);
  return '// Generated from content/catalog.json. Load after registry.js.\n' +
    '{\n  const partners = new Map(' + JSON.stringify(pairs) + ');\n' +
    '  for (const entry of window.exhibits) {\n' +
    '    if (partners.has(entry.id)) entry.partner = partners.get(entry.id);\n  }\n}\n';
}

// Preserve the existing classic scripts and the hand-written code around data sections.
export function generatedFiles(catalog, read) {
  checkCatalog(catalog);
  const tracked = trackedWalks(catalog);
  const counters = tracked.map(({id,print}) => (id.includes('-') || /^\d/.test(id) ? quote(id) : id) + ': ' + print);
  const mapping = '  const walks = { ' + counters.map((s,i) => (i && i%3 === 0 ? '\n    ' : i ? ' ' : '') + s).join(',') + ' };';
  const worker = '.github/cloudflare/counts.mjs';
  const prints = 'export const walkPrints = ' + JSON.stringify(tracked.map(w => w.print)) + ';';
  return {
    'gallery/collection.js': collectionScript(collectionFor(catalog)),
    'gallery/museum.js': renderWalls(read('gallery/museum.js'), catalog.walls),
    '3d/registry.js': renderRegistry(catalog),
    '3d/partners.js': renderPartners(catalog),
    'portals/activity.js': replaceOnce(read('portals/activity.js'), /^  const walks = \{[^}]*\};/gm, mapping, 'walk counters'),
    [worker]: replaceOnce(read(worker), /^export const walkPrints = \[[^\]]*\];/gm, prints, 'report counters')
  };
}

// Merge only Studio-owned fields. Never reconstruct walk associations from display text.
export function studioEdition(base, config, walls) {
  checkCatalog(base);
  const { tiles, ...atlas } = config.previews;
  const prints = config.photoTitles.map((title,i) => ({
    ...base.prints[i], id:i+1, title, asset:printPath(i+1), size:config.displaySizes[i], tile:tiles[i]
  }));
  check(prints.length >= base.prints.length, 'Studio cannot remove existing print numbers.');
  for (const p of prints) {
    if (config.captions?.[p.id]) p.caption = config.captions[p.id];
    else delete p.caption;
  }
  for (const { print } of base.walks) {
    check(prints[print-1].title === base.prints[print-1].title, 'Restore the linked title for print ' + print);
  }
  const updated = { ...base, atlas, prints, walls };
  if (config.splashExcluded !== undefined) checkSplashExcluded(config.splashExcluded, prints.length);
  if (config.splashExcluded?.length) updated.splashExcluded = [...config.splashExcluded];
  else delete updated.splashExcluded;
  if (config.offDisplay !== undefined) checkOffDisplay(config.offDisplay, base.prints.length, base.walks.map(w=>w.print));
  if (config.offDisplay?.length) updated.offDisplay = [...config.offDisplay];
  else delete updated.offDisplay;
  checkCatalog(updated);
  return updated;
}

export function verifyStudioBase(base, { collection, museum, registry }) {
  checkCatalog(base);
  if (collectionScript(collectionFor(base)) !== collection || renderWalls(museum, base.walls) !== museum ||
      renderRegistry(base) !== registry) {
    throw new Error('Studio: Reconcile content/catalog.json with the gallery files before publishing.');
  }
}
