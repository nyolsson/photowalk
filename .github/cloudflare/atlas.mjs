import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { materials, visitorMaterials, wallDetail } from './routes.mjs';

// Bound both the entry wait and the total transfer across Studio editions.
const entryGzip = 650_000;
const maxGzip = 4_000_000;
const basePrints = 71;

export function checkTransfer(script, detail) {
  const bytes = gzipSync(script).length;
  if (detail) assert(bytes <= entryGzip, `Gallery entry materials need ${bytes} bytes gzip (limit ${entryGzip}).`);
  const total = bytes + (detail ? gzipSync(detail).length : 0);
  assert(total <= maxGzip,
    `Gallery materials would download ${total} bytes gzip (limit ${maxGzip}). Check the preview sheet and its changed tiles before publishing.`);
  if (total >= 3_500_000) console.warn('::warning::Gallery materials are approaching the 4 MB compressed limit. Review delivery before adding more photos.');
  return total;
}

// Studio keeps a complete, losslessly updated sheet. For delivery, reuse the
// original 71-print WebP and send only tiles that differ from its decoded RGB.
// Never re-encode the base or assume a print is unchanged based on its ID.
export async function compactAtlas(source, base, { atlas, prints }) {
  const sharp = createRequire(import.meta.url)('sharp');
  assert(!source.includes('"atlasTiles"'), 'Studio must start from a complete wall sheet');
  const match = source.match(/"atlas": "data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
  if (!match) throw new Error('Missing wall sheet');
  const full = Buffer.from(match[1], 'base64');
  const {width, height} = atlas;
  const original = await sharp(base).metadata();
  assert(original.width === width && original.height <= height && original.channels === 3,
    'The original wall sheet no longer fits the Studio layout');
  const {data: pixels, info} = await sharp(full).raw().toBuffer({resolveWithObject:true});
  assert(info.width === width && info.height === height && info.channels === 3,
    'Studio wall sheet does not match the catalogue');
  const raw = {width, height, channels:3};
  // Studio fills newly appended rows with #222 before drawing the photos.
  const restored = Buffer.alloc(pixels.length, 34);
  (await sharp(base).raw().toBuffer()).copy(restored);
  const tiles = {};
  for (const {id, tile:[x,y,w,h]} of prints) {
    const offset = row => ((y+row)*width+x)*3;
    let row = 0;
    for (; row < h; row++) {
      const at = offset(row), end = at+w*3;
      if (!pixels.subarray(at,end).equals(restored.subarray(at,end))) break;
    }
    if (row === h) {
      // An editor left open on the old compact sheet can drop a prior import.
      assert(id <= basePrints, `Missing preview for print ${id}. Reload Studio and rebuild the sheet.`);
      continue;
    }
    const tile = await sharp(pixels,{raw}).extract({left:x, top:y, width:w, height:h})
      .webp({lossless:true}).toBuffer();
    tiles[id] = 'data:image/webp;base64,' + tile.toString('base64');
    const decoded = await sharp(tile).raw().toBuffer();
    for (let r=0; r<h; r++) decoded.copy(restored,offset(r),r*w*3,(r+1)*w*3);
  }
  // A different layout, colour conversion or unaccounted-for change in the
  // gutters must never silently ship different pixels.
  assert(restored.equals(pixels), 'The wall sheet changed outside the known tiles. Check the Studio layout and gutters.');
  const packed = source.replace(match[0], '"atlas": "data:image/webp;base64,' +
    base.toString('base64') + '",\n  "atlasTiles": ' + JSON.stringify(tiles));
  return packed.length < source.length ? packed : source;
}

// Build a small first view from the complete Studio image, including the
// newest prints. Only the later request carries the pixel-verified originals.
export async function splitAtlas(source, packed) {
  const sharp = createRequire(import.meta.url)('sharp');
  const data = script => JSON.parse(script.slice(script.indexOf('{'), script.lastIndexOf('}') + 1));
  const {atlas, atlasTiles, ...finishes} = data(packed);
  const full = Buffer.from(data(source).atlas.split(',')[1], 'base64');
  const preview = await sharp(full).resize({width:1764, withoutEnlargement:true})
    .avif({quality:45, effort:5}).toBuffer();
  const detail = JSON.stringify({atlas, atlasTiles});
  const version = createHash('sha256').update(detail).digest('hex').slice(0,16);
  const entry = 'window.galleryMaterials = ' + JSON.stringify({
    ...finishes, atlas:'data:image/avif;base64,' + preview.toString('base64'),
    detail:wallDetail.slice(1) + '?v=' + version
  }) + ';\n';
  return {entry, detail};
}

export async function packAtlas(root) {
  const source = await readFile(join(root, materials), 'utf8');
  const content = new URL('../../content/', import.meta.url);
  const base = await readFile(new URL('wall-base.webp', content));
  const catalog = JSON.parse(await readFile(new URL('catalog.json', content), 'utf8'));
  const packed = await compactAtlas(source, base, catalog);
  const split = await splitAtlas(source, packed);
  await writeFile(join(root, visitorMaterials), split.entry, {flag:'wx'});
  await writeFile(join(root, wallDetail), split.detail, {flag:'wx'});
  return split;
}

// Exercise the shipped Worker and the actual URL from the gallery. Checking
// just the compact file would miss a route change that ships the full sheet.
export async function checkMaterials(root, handler, packed) {
  const html = await readFile(join(root, 'index.html'), 'utf8');
  const template = html.match(/<template id="galleryAssets">([\s\S]*?)<\/template>/)?.[1];
  const scripts = [...(template ?? '').matchAll(/<script src="(gallery\/materials\.js[^"]*)"/g)];
  assert.equal(scripts.length, 1, 'Expected one gallery materials request');
  const url = new URL(scripts[0][1].replaceAll('&amp;', '&'), 'https://museum.invalid/');
  assert(url.searchParams.get('v'), 'The gallery must version its materials request');
  const env = {ASSETS:{fetch: request => new URL(request.url).pathname}};
  const visitor = new Request(url, {headers:{'User-Agent':'Mozilla/5.0'}});
  const studio = new Request(new URL(materials, url));
  const publicPath = await handler.fetch(visitor, env);
  assert.equal(publicPath, visitorMaterials, 'Visitor request must select the compact wall sheet');
  assert.equal(await handler.fetch(studio, env), materials, 'Studio must receive the complete sheet');
  const original = await readFile(new URL('../..' + materials, import.meta.url));
  const editor = await readFile(join(root, materials));
  assert(editor.equals(original), 'Studio materials must match the Git source byte for byte');
  const delivered = await readFile(join(root, publicPath), 'utf8');
  assert(delivered === packed.entry, 'Published entry materials differ from the preview pack');
  const detailPath = JSON.parse(delivered.slice(delivered.indexOf('{'), delivered.lastIndexOf('}')+1)).detail;
  const request = new Request(new URL(detailPath, new URL('/', url)), visitor);
  assert.equal(await handler.fetch(request, env), wallDetail, 'Visitor must be able to retrieve the full wall sheet');
  const detail = await readFile(join(root, wallDetail), 'utf8');
  assert(detail === packed.detail, 'Published wall detail differs from the pixel-verified pack');
  const bytes = checkTransfer(delivered, detail);
  console.log('Gallery materials verified. Studio bytes', editor.length, '· entry gzip bytes', gzipSync(delivered).length, '· total gzip bytes', bytes, 'of', maxGzip);
}
