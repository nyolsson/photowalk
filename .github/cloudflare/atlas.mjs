import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Studio keeps a complete, losslessly updated sheet. For delivery, reuse the
// original 71-print WebP and send only tiles that differ from its decoded RGB.
// Never re-encode the base or assume a print is unchanged based on its ID.
export async function compactAtlas(source, base, { atlas, prints }) {
  const sharp = createRequire(import.meta.url)('sharp');
  const match = source.match(/"atlas": "data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
  if (!match) throw new Error('Missing wall sheet');
  const full = Buffer.from(match[1], 'base64');
  if (full.length <= base.length) return source;
  const {width, height} = atlas;
  const original = await sharp(base).metadata();
  if (original.width !== width || original.height > height || original.channels !== 3) return source;
  const {data: pixels, info} = await sharp(full).raw().toBuffer({resolveWithObject:true});
  if (info.width !== width || info.height !== height || info.channels !== 3) return source;
  const raw = {width, height, channels:3};
  // Studio fills newly appended rows with #222 before drawing the photos.
  const restored = Buffer.alloc(pixels.length, 34);
  (await sharp(base).raw().toBuffer()).copy(restored);
  const tiles = {};
  let bytes = base.length;
  for (const {id, tile:[x,y,w,h]} of prints) {
    const offset = row => ((y+row)*width+x)*3;
    let row = 0;
    for (; row < h; row++) {
      const at = offset(row), end = at+w*3;
      if (!pixels.subarray(at,end).equals(restored.subarray(at,end))) break;
    }
    if (row === h) continue;
    const tile = await sharp(pixels,{raw}).extract({left:x, top:y, width:w, height:h})
      .webp({lossless:true}).toBuffer();
    bytes += tile.length;
    if (bytes >= full.length) return source;
    tiles[id] = 'data:image/webp;base64,' + tile.toString('base64');
    const decoded = await sharp(tile).raw().toBuffer();
    for (let r=0; r<h; r++) decoded.copy(restored,offset(r),r*w*3,(r+1)*w*3);
  }
  // A different layout, colour conversion or unaccounted-for change in the
  // gutters must never silently ship different pixels.
  if (!restored.equals(pixels)) return source;
  const packed = source.replace(match[0], '"atlas": "data:image/webp;base64,' +
    base.toString('base64') + '",\n  "atlasTiles": ' + JSON.stringify(tiles));
  return packed.length < source.length ? packed : source;
}

export async function packAtlas(root) {
  const path = join(root, 'gallery/materials.js');
  const source = await readFile(path, 'utf8');
  const content = new URL('../../content/', import.meta.url);
  const base = await readFile(new URL('wall-base.webp', content));
  const catalog = JSON.parse(await readFile(new URL('catalog.json', content), 'utf8'));
  const packed = await compactAtlas(source, base, catalog);
  if (packed === source) console.warn('Keeping the complete Studio wall sheet');
  else await writeFile(path, packed);
  console.log('Gallery materials (bytes)', source.length, '->', packed.length);
}
