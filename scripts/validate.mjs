import assert from 'node:assert/strict';
import { readdirSync, lstatSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { Script } from 'node:vm';
import { limits, pathAreas, validBatch } from '../.github/cloudflare/counts.mjs';
import { walks as publicPaths } from '../.github/cloudflare/routes.mjs';
import { catalogPath, checkCatalog, printPath, trackedWalks, validSlug } from './catalog-core.mjs';
import { changes, read, root } from './catalog.mjs';
import { checkGallery } from './check-gallery.mjs';

const publicRoots = ['index.html','3d','gallery','portals','vendor'];

// The release build renames walk directories. A short public URL must stay
// available even though it has no directory in the local working tree.
export function checkWalkPaths(walks) {
  const paths = new Set(walks.map(w => w.id));
  // The published directory looks up window.walkPaths[id] on a plain object.
  for (const id of paths) assert(!Object.hasOwn(Object.prototype,id), 'Reserved public walk path: '+id);
  for (const [id,slug] of Object.entries(publicPaths)) {
    assert(walks.some(w => w.id === id), 'Public path refers to an unknown walk: '+id);
    assert(validSlug(slug) && !paths.has(slug), 'Reserved public walk path: '+slug+' for '+id);
    paths.add(slug);
  }
}

export function inventory(base) {
  const paths = new Set();
  function visit(path) {
    const full = join(base,path);
    const stat = lstatSync(full);
    assert(!stat.isSymbolicLink(), 'Symlink in public files: ' + path);
    if (stat.isDirectory()) {
      for (const name of readdirSync(full)) {
        if (name !== '.DS_Store' && !name.startsWith('._')) visit(path + '/' + name);
      }
      return;
    }
    assert(stat.isFile() && stat.size && stat.size < 25*1024*1024, 'Empty, oversized or irregular public file: ' + path);
    assert(!/(?:^|\/)\.|\.(?:cr3|xmp|lrcat)$/i.test(path), 'Private file in public assets: ' + path);
    paths.add(path);
  }
  publicRoots.forEach(visit);
  return paths;
}

function expectFile(paths, path, origin) {
  assert(paths.has(path), origin + ' — missing or incorrect capitalization: ' + path);
}

const unescapeHTML = value => value.replaceAll('&quot;','"').replaceAll('&#39;',"'")
  .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');

// Inspect markup, not assignments such as image.src='thumbs/'+id+'.webp'.
// Dynamic references are checked against the catalogue below.
export function checkPage(page, html, paths, catalog) {
  const references = [];
  const imports = new Set();
  function local(ref) {
    if (!ref || /^(?:#|\/\/|[a-z][\w+.-]*:)/i.test(ref)) return;
    const raw = decodeURIComponent(unescapeHTML(ref).split(/[?#]/)[0]);
    let path = posix.join(raw.startsWith('/') ? '.' : posix.dirname(page), raw);
    if (path.endsWith('/')) path = posix.join(path,'index.html');
    expectFile(paths,path,page);
    references.push(path);
    return path;
  }
  const markup = html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi,
    (_,tag,attrs,body) => {
      if (/\btype=["']importmap["']/.test(attrs)) Object.values(JSON.parse(body).imports).forEach(local);
      // A preload alone does not execute the renderer.
      if (tag === 'script') {
        for (const [,ref] of body.matchAll(/['"](assets\/surfaces\/[\w.-]+\.jpg)['"]/g)) local(ref);
        for (const [,kind,ref] of body.matchAll(/\b(load|import)\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) {
          const path = local(ref);
          if (kind === 'import') imports.add(path);
        }
      }
      return '<'+tag+attrs+'>';
    });
  for (const [tag] of markup.matchAll(/<[a-z][^>]*>/gi)) {
    for (const [, ,ref] of tag.matchAll(/\s(?:src|href|poster|data-pack)\s*=\s*(["'])(.*?)\1/gi)) local(ref);
  }
  if (page === 'index.html' && catalog) checkLivingPrints(markup, paths, references, catalog);
  if (page === '3d/pantheon/index.html') {
    assert(imports.has('3d/pantheon/spark-walk.js'), page+' — missing dynamic import of spark-walk.js');
  }
  return references;
}

function ordered(refs, names, file) {
  let previous = -1;
  for (const path of names) {
    const i = refs.indexOf(path);
    assert(i > previous && refs.lastIndexOf(path) === i, file + ' — check presence and loading order of ' + path);
    previous = i;
  }
}

// The player reads an inert template at startup, even in an edition with
// no films. Registrations follow permanent print numbers, not wall order.
function checkLivingPrints(markup, paths, refs, catalog) {
  const templates = [...markup.matchAll(/<template\b[^>]*\sid\s*=\s*["']livingPrints["'][^>]*>([\s\S]*?)<\/template\s*>/g)];
  assert.equal(templates.length, 1, 'index.html — expected one #livingPrints template');
  const ids = new Set(), films = new Set();
  const rest = templates[0][1].replace(/<video\b([^>]*)>\s*<\/video\s*>/g, (_,attrs) => {
    const number = attrs.match(/\sdata-print\s*=\s*["']([1-9]\d*)["']/)?.[1];
    const src = attrs.match(/\ssrc\s*=\s*["']([^"']+)["']/)?.[1] ?? '';
    const id = Number(number);
    assert(catalog.prints[id-1]?.id === id, 'Unknown living print: '+(number ?? src));
    assert(!ids.has(id), 'Duplicate living print: '+id);
    assert(!catalog.walks.some(w => w.print === id), 'Living print '+id+' already has a walk');
    const [,prefix,slug] = src.match(/^gallery\/motion\/(\d+)-([^/]+)\.mp4$/) ?? [];
    assert(prefix === number.padStart(2,'0') && validSlug(slug), 'Invalid film path for print '+id+': '+src);
    ids.add(id);
    films.add(src);
    return '';
  });
  assert(!rest.trim(), 'index.html — expected video entries in #livingPrints');
  for (const path of paths) {
    if (path.startsWith('gallery/motion/')) assert(films.has(path), 'Orphan film: '+path);
  }
  ordered(refs,[...films,'gallery/living-prints.js','gallery/museum.js'],'index.html');
}

export function webpSize(bytes) {
  assert.equal(bytes.toString('ascii',0,4),'RIFF','Expected a WebP image');
  assert.equal(bytes.toString('ascii',8,12),'WEBP','Expected a WebP image');
  assert.equal(bytes.readUInt32LE(4)+8,bytes.length,'Truncated WebP file');
  switch (bytes.toString('ascii',12,16)) {
    case 'VP8 ': return [bytes.readUInt16LE(26)&16383,bytes.readUInt16LE(28)&16383];
    case 'VP8L': return [1+(bytes.readUInt32LE(21)&16383),1+((bytes.readUInt32LE(21)>>>14)&16383)];
    case 'VP8X': return [1+bytes.readUIntLE(24,3),1+bytes.readUIntLE(27,3)];
    default: throw new Error('Unknown WebP header');
  }
}

export function checkPrint({id,size,tile}, source) {
  const path = printPath(id);
  const match = source.match(/^window\.MuseumArt\.store\((\d+), "data:image\/avif;base64,([A-Za-z0-9+/]+=*)"\);\s*$/);
  assert(match && Number(match[1]) === id, path + ' — expected MuseumArt.store(' + id + ', …) with an AVIF payload');
  const bytes = Buffer.from(match[2],'base64');
  assert(bytes.toString('base64') === match[2], path + ' — invalid AVIF base64');
  checkAVIF(path, bytes, size);
  assert(Math.abs(size[0]*tile[3]-size[1]*tile[2]) <= Math.max(...size)*2, path + ' — preview aspect ratio differs');
}

function checkAVIF(path, bytes, size) {
  assert(bytes.toString('ascii',4,12) === 'ftypavif', path + ' — invalid AVIF header');
  // A truncated file can still have a valid header and display dimensions.
  let media = false;
  for (let start=0; start<bytes.length;) {
    const size = start+8 <= bytes.length && bytes.readUInt32BE(start);
    assert(size >= 8 && start+size <= bytes.length, path+' — incomplete AVIF box');
    if (bytes.toString('ascii',start+4,start+8) === 'mdat' && size>8) media = true;
    start += size;
  }
  assert(media, path+' — missing AVIF image data');
  // AVIF grid tiles can have their own spatial extents as well as the display image.
  let found = false;
  for (let i=bytes.indexOf('ispe'); i>=0 && i+16<=bytes.length; i=bytes.indexOf('ispe',i+1)) {
    if (bytes.readUInt32BE(i+8) === size[0] && bytes.readUInt32BE(i+12) === size[1]) found = true;
  }
  assert(found, path + ' — AVIF dimensions differ from ' + size.join('×'));
}

function mapKeys(source, file) {
  const global = file.endsWith('/entry.js') ? 'walkEntry' : file.includes('/the-keyhole/') ? 'coastTextures' : 'walkTextures';
  const start = source.indexOf('{'), end = source.indexOf('};');
  assert(start >= 0 && end > start, 'Missing texture pack in ' + file);
  assert(source.slice(0,start).replace(/\s/g,'').endsWith('window.'+global+'='),file+' — expected window.'+global);
  const data = JSON.parse(source.slice(start,end+1));
  const keys = Object.keys(data);
  assert(keys.length && keys.every(k => /^data:image\/[\w+.-]+;base64,./.test(data[k])), 'Invalid map in ' + file);
  return keys.sort();
}

function checkWalk(walk, catalog, files, refs, load, binary) {
  const {id,print} = walk;
  const dir = '3d/'+id+'/', page = dir+'index.html', thumb = '3d/thumbs/'+id+'.webp';
  const script = id === 'pantheon' ? 'spark-walk.js' : 'walk.js';
  const exists = name => expectFile(files,dir+name,id);
  for (const name of ['index.html',script,'walk.css','assets/entry.js']) exists(name);
  expectFile(files,thumb,'3d/index.html');
  webpSize(binary(thumb));
  const html = load(page).replace(/<!--[\s\S]*?-->/g,'');
  assert.equal(unescapeHTML(html.match(/<h1>([^<]*)<\/h1>/)?.[1] ?? ''), catalog.prints[print-1].title, page + ' — walk heading');
  const ids = new Set();
  for (const [,key] of html.matchAll(/<[a-z][^>]*?\sid\s*=\s*["']([^"']+)["']/gi)) {
    assert(!ids.has(key), page+' — duplicate #'+key);
    ids.add(key);
  }
  for (const key of ['print','wash','view','cover','notice','hint','enter','enterText','home','fs','clean',
    'help','close','info','instructions','desktopHelp','mobileHelp','touchGuide','stick']) {
    assert(ids.has(key), page + ' — missing #'+key);
  }
  const bridge = html.match(/<script\b[^>]*\ssrc\s*=\s*["'][^"']*\/portals\/inside\.js(?:\?[^"']*)?["'][^>]*>/i)?.[0];
  assert.equal(bridge?.match(/\sdata-print\s*=\s*["'](\d+)["']/i)?.[1], String(print), page+' — check the direct print on inside.js');
  assert(refs.filter(path => path === thumb).length === 2 && refs.includes('portals/inside.css') && refs.includes(dir+'walk.css'), page + ' — check both thumbnail images and styles');
  if (walk.partner) ordered(refs,['3d/registry.js','3d/partners.js','portals/inside.js'],page);
  ordered(refs,['gallery/art.js','portals/inside.js'],page);
  ordered(refs,['portals/activity.js','portals/print-view.js','portals/navigation.js','portals/inside.js',dir+'assets/entry.js','portals/maps.js'],page);
  const entry = mapKeys(load(dir+'assets/entry.js'),dir+'assets/entry.js');
  if (id === 'pantheon') {
    for (const name of ['camera/calibration.json','blender/columns.bin','assets/maps.json','vehicles-scene.js']) exists(name);
    assert(refs.includes('vendor/three.min.js') && refs.includes('vendor/three-bridge.mjs'), page+' — check shared Three.js');
    const {maps} = JSON.parse(load(dir+'assets/maps.json'));
    for (const map of Object.values(maps)) {
      exists(map.src);
      if (map.mobile) exists(map.mobile);
    }
    assert.deepEqual(entry,Object.keys(maps).sort(),id + ' — rebuild entry maps');
  } else {
    exists('textures.js');
    const full = mapKeys(load(dir+'textures.js'),dir+'textures.js');
    ordered(refs,['vendor/three.min.js',dir+'assets/entry.js','portals/maps.js',dir+'walk.js'],page);
    assert(refs.includes(dir+'textures.js'),page+' — missing texture pack');
    assert.deepEqual(entry,full,id + ' — rebuild entry maps');
  }
  const code = load(dir+script);
  const shared = code.includes('new PhotoWalk(');
  if (shared) {
    ordered(refs,['portals/maps.js','portals/walk.js',dir+script],page);
    assert(code.includes('player.mount(') && code.includes("id:'"+id+"'"),dir+script+' — check player ID and registration');
  }
  const lifecycle = shared ? code+'\n'+load('portals/walk.js') : code;
  for (const method of ['standby','connect','controls','walk']) {
    assert(lifecycle.includes('MuseumVisit.'+method+'('),dir+script+' — missing MuseumVisit.'+method);
  }
  for (const [,n] of code.matchAll(/gallery\/prints\/(\d+)\.js/g)) {
    assert.equal(Number(n),print,dir+script+' — wrong direct print');
  }
  for (const [,n] of code.matchAll(/MuseumArt\.url\((\d+)\)/g)) {
    assert.equal(Number(n)+1,print,dir+script+' — wrong zero-based print ID');
  }
  if (code.startsWith('// Starter scene.')) {
    return id+' still uses the demonstration scene. Finish the geometry and camera before publishing.';
  }
}

// Check complete local asset literals in scene sources, including lazy module
// imports, worker scripts and calibration data. Skip vendored code and payloads.
function checkSource(path, source, files) {
  if (!/^\s*(?:export\b|import\s|.*\bimport\.meta\b)/m.test(source)) new Script(source,{filename:path});
  for (const [,ref] of source.matchAll(/['"]([\w./-]+\.(?:m?js|webp|json|bin|jpg))(?:\?[^'"\s]*)?['"]/g)) {
    expectFile(files,posix.join(posix.dirname(path),ref),path);
  }
}

export function validate({load=read, binary=path=>readFileSync(join(root,path)), files=inventory(root)}={}) {
  const catalog = JSON.parse(load(catalogPath));
  checkCatalog(catalog);
  checkWalkPaths(catalog.walks);
  const stale = changes(catalog,load).map(([path]) => path);
  assert(!stale.length, 'Generated data differs in '+stale.join(', ')+'. Check the diff and run node scripts/catalog.mjs --write.');
  expectFile(files,'vendor/THREE-LICENSE.txt','Shared Three.js distribution');
  // The deploy copies the entire public directory, including unreferenced packs.
  for (const name of ['walk.js','textures.js','vehicles.js']) {
    const path = '3d/pantheon/'+name;
    assert(!files.has(path), 'Retired Pantheon offline asset: '+path);
  }
  const pages = new Map();
  for (const path of files) {
    if (path.endsWith('.html')) pages.set(path,checkPage(path,load(path),files,catalog));
    if (path.endsWith('.js') && !/(^|\/)(vendor\/|prints\/|entry\.js|textures\.js|materials\.js|light-afterlight\.js)/.test(path)) {
      checkSource(path,load(path),files);
    }
    if (path.startsWith('gallery/prints/')) {
      const n = Number(path.slice('gallery/prints/'.length,-3));
      assert(path === printPath(n) && catalog.prints[n-1], 'Orphan print: ' + path);
    }
    // Studio imports may still need the publish step to create their first splash.
    if (path.startsWith('gallery/splash/')) {
      const n = Number(path.slice('gallery/splash/'.length,-5));
      const print = catalog.prints[n-1];
      assert(print && path === 'gallery/splash/'+String(n).padStart(2,'0')+'.avif', 'Orphan splash: '+path);
      const scale = Math.min(1, 1440 / Math.max(...print.size));
      checkAVIF(path, binary(path), print.size.map(d=>Math.round(d*scale)));
    }
    const folder = path.match(/^3d\/([^/]+)\//)?.[1];
    if (folder && folder !== 'thumbs') assert(catalog.walks.some(w=>w.id===folder),'Unregistered walk folder: '+folder);
  }
  ordered(pages.get('index.html'),['gallery/collection.js','gallery/splash.js','3d/registry.js','3d/partners.js','portals/walls.js','portals/visit.js','gallery/art.js','gallery/afterlight.js','gallery/materials.js','gallery/foyer-art.js','gallery/light-afterlight.js','gallery/print-detail.js','gallery/frames.js','gallery/lighting.js','gallery/editorial.js','gallery/interactive.js','portals/navigation.js','gallery/museum.js'],'index.html');
  ordered(pages.get('gallery/index.html'),['gallery/collection.js','3d/registry.js','gallery/editorial.js','gallery/films.js','gallery/directory-data.js','gallery/directory.js'],'gallery/index.html');
  ordered(pages.get('3d/index.html'),['3d/registry.js','3d/partners.js'],'3d/index.html');
  for (const p of catalog.prints) {
    expectFile(files,p.asset,catalogPath);
    checkPrint(p,load(p.asset));
  }
  const data = load('gallery/materials.js').match(/"atlas": "data:image\/webp;base64,([^"]+)"/);
  assert(data,'Missing preview atlas in gallery/materials.js');
  assert.deepEqual(webpSize(Buffer.from(data[1],'base64')),[catalog.atlas.width,catalog.atlas.height],'Preview atlas dimensions');
  const warnings = [];
  for (const w of catalog.walks) {
    const warning = checkWalk(w,catalog,files,pages.get('3d/'+w.id+'/index.html'),load,binary);
    if (warning) warnings.push(warning);
  }
  const tracked = trackedWalks(catalog);
  const allowed = limits(tracked.length);
  for (const {area,id,print} of tracked) {
    const last = area < 13 ? area*13+area : (area+1)**2-1;
    assert.deepEqual(pathAreas(last),{from:area,to:area});
    assert(validBatch([['area',area,1],['exit',area,1],['time',area,1],['path',last,1],['menu',print*10+4,1]],allowed),
      'Analytics backend cannot accept area '+area+' for '+id+'. Check area and print limits.');
  }
  const gallery = checkGallery(catalog,load);
  return {...gallery, walks:catalog.walks.length, tracked:tracked.length, pages:pages.size, warnings};
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    assert(args.length === 0 || (args.length === 1 && args[0] === '--strict'), 'Usage: node scripts/validate.mjs [--strict]');
    const r = validate();
    console.log(r.frames+' prints and 3D frames · '+r.main+' Index rows + '+r.walkCards+' walk cards · '+r.slides+' slides verified both ways');
    console.log(r.walks+' walks · '+r.tracked+' walk analytics areas · '+r.pages+' pages checked');
    for (const warning of r.warnings) console.warn('WARNING: '+warning);
    if (args.length && r.warnings.length) throw new Error('Strict mode treats warnings as errors.');
    console.log('Validation passed.');
  } catch (error) {
    console.error('Validation failed: '+error.message);
    process.exitCode = 1;
  }
}
