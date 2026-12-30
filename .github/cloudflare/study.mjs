import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { muralDetail } from './routes.mjs';

const revision = text => createHash('sha256').update(text).digest('hex').slice(0,16);

// Only the disposable publication tree gets previews. Preserve both original
// WebPs verbatim for the reverse view and leave the Studio album untouched.
export async function packStudy(root) {
  const mural = join(root,'gallery/foyer-art.js');
  const html = join(root,'index.html');
  const source = await readFile(mural,'utf8');
  const album = await readFile(join(root,'gallery/foyer-photos.js'),'utf8');
  const layers = Object.fromEntries([...source.matchAll(
    /^window\.galleryMaterials\.(darkroom|bath) = '(data:image\/webp;base64,[\w+/=]+)';$/gm
  )].map(([,key,url])=>[key,url]));
  assert(layers.darkroom && layers.bath, 'Expected both R5 mural layers');
  const photos = JSON.parse(album.match(/^window\.foyerPhotos = (\[.*\]);\s*$/)?.[1] ?? 'null');
  assert(Array.isArray(photos) && photos.length===15, 'Expected fifteen Study photographs');
  const detail = JSON.stringify(layers);
  const entry = {muralDetail:muralDetail.slice(1)+'?v='+revision(detail), studies:[]};
  async function preview(url, size) {
    assert.match(url, /^data:image\/(avif|webp);base64,[\w+/=]+$/);
    const image = sharp(Buffer.from(url.split(',')[1],'base64'));
    const {width,height} = await image.metadata();
    const small = await image.resize(size,size,{fit:'inside',withoutEnlargement:true})
      .webp({quality:72}).toBuffer();
    return {src:'data:image/webp;base64,'+small.toString('base64'), ratio:width/height};
  }
  entry.darkroom = (await preview(layers.darkroom, 576)).src;
  entry.bath = (await preview(layers.bath, 768)).src;
  for (const photo of photos) entry.studies.push(await preview(photo, 144));
  const script = 'Object.assign(window.galleryMaterials,'+JSON.stringify(entry)+');\n';
  const bytes = gzipSync(script).length;
  assert(bytes <= 100_000, 'Study previews exceed 100 KB gzip');
  const index = await readFile(html,'utf8');
  const versioned = index.replace(/gallery\/foyer-art\.js\?v=[\w-]+"/,
    'gallery/foyer-art.js?v='+revision(script)+'"');
  assert.notEqual(versioned,index,'Missing R5 mural version');
  await writeFile(join(root,muralDetail), detail, {flag:'wx'});
  await writeFile(mural,script);
  await writeFile(html,versioned);
  console.log('Study previews gzip bytes',bytes,'· original mural gzip bytes',gzipSync(detail).length);
}
