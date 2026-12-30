import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { checkTransfer, compactAtlas, splitAtlas } from './atlas.mjs';
import { packStudy } from './study.mjs';

const sharp = createRequire(import.meta.url)('sharp');
const width = 1008, row = 504;
const first = {id:71, tile:[12,12,480,320]};
const portrait = {id:72, tile:[516,12,320,480]};
const landscape = {id:73, tile:[12,516,480,320]};
const url = image => 'data:image/webp;base64,' + image.toString('base64');
const script = image => JSON.stringify({atlas:url(image), finish:'unchanged'}, null, 2);
const bytes = data => Buffer.from(data.split(',')[1], 'base64');

// Give the initial WebP enough detail to reproduce the growth caused by
// encoding previously compressed previews a second time in lossless mode.
const pixels = Buffer.alloc(width*row*3, 34);
for (let y=12; y<332; y++) for (let x=12; x<492; x++) {
  const at = (y*width+x)*3;
  pixels[at] = x*y;
  pixels[at+1] = x+y;
  pixels[at+2] = x^y;
}
const base = await sharp(pixels, {raw:{width,height:row,channels:3}}).webp({quality:75}).toBuffer();
function append(sheet, {tile:[left,top,w,h]}, extra = 0) {
  const image = sharp(sheet);
  if (extra) image.extend({bottom:extra,background:'#222'});
  const create = {width:w,height:h,channels:3,background:extra?'#379681':'#d98032'};
  return image.composite([{input:{create},left,top}]).webp({lossless:true,effort:2}).toBuffer();
}

test('Study previews keep Studio proportions, version changes and both original mural layers', async t => {
  const root=await mkdtemp(join(tmpdir(),'study-pack-'));
  t.after(()=>rm(root,{recursive:true}));
  const original={darkroom:url(base),bath:url(await append(base,portrait))};
  const mural=Object.entries(original).map(([key,value])=>"window.galleryMaterials."+key+" = '"+value+"';").join('\n');
  const photos=Array(15).fill(original.darkroom);
  const index='<script src="gallery/foyer-art.js?v=1"></script>';
  const stage=async name=>{
    const dir=join(root,name);
    await mkdir(join(dir,'gallery'),{recursive:true});
    const album='window.foyerPhotos = '+JSON.stringify(photos)+';\n';
    await writeFile(join(dir,'index.html'),index);
    await writeFile(join(dir,'gallery/foyer-photos.js'),album);
    await writeFile(join(dir,'gallery/foyer-art.js'),mural);
    await packStudy(dir);
    assert.equal(await readFile(join(dir,'gallery/foyer-photos.js'),'utf8'),album);
    const window={galleryMaterials:{atlas:'preserved'}};
    runInNewContext(await readFile(join(dir,'gallery/foyer-art.js'),'utf8'),{window});
    const entry=window.galleryMaterials;
    assert.equal(entry.atlas,'preserved');
    assert.equal(entry.studies.length,15);
    assert.equal(entry.studies[0].ratio,width/row);
    assert.equal((await sharp(bytes(entry.studies[0].src)).metadata()).width,144);
    assert.notEqual(entry.darkroom,original.darkroom);
    assert.notEqual(entry.bath,original.bath);
    assert.deepEqual(JSON.parse(await readFile(join(dir,entry.muralDetail.split('?')[0]),'utf8')),original);
    return readFile(join(dir,'index.html'),'utf8');
  };
  const initial=await stage('initial');
  assert.notEqual(initial,index);
  photos[0]=original.bath;
  assert.notEqual(await stage('replacement'),initial);
  photos.pop();
  await assert.rejects(stage('incomplete'),/fifteen Study photographs/);
});

test('successive Studio imports preserve the previous print and extend the sheet pixel for pixel', async () => {
  let sheet = base;
  const prints = [first];
  for (const [print,extra] of [[portrait,0],[landscape,row]]) {
    prints.push(print);
    sheet = await append(sheet, print, extra);
    const catalog = {atlas:{width,height:row+extra},prints};
    const source = script(sheet);
    const compact = await compactAtlas(source, base, catalog);
    assert(checkTransfer(compact) < checkTransfer(source));
    const pack = JSON.parse(compact);
    assert.equal(pack.finish, 'unchanged');
    assert.ok(bytes(pack.atlas).equals(base));
    assert.deepEqual(Object.keys(pack.atlasTiles), prints.slice(1).map(p=>String(p.id)));
    const result = sharp(bytes(pack.atlas));
    if (extra) result.extend({bottom:extra,background:'#222'});
    result.composite(prints.slice(1).map(({id,tile:[left,top]}) =>
      ({input:bytes(pack.atlasTiles[id]),left,top})));
    const rgb = await result.removeAlpha().raw().toBuffer();
    assert(rgb.equals(await sharp(sheet).raw().toBuffer()));
  }
});

test('a stale editor, changed gutters or an invalid layout stop publication', async () => {
  const catalog = {atlas:{width,height:row},prints:[first,portrait]};
  await assert.rejects(compactAtlas(script(base), base, catalog), /Missing preview for print 72/);
  const sheet = await append(base, portrait);
  const gutter = await append(sheet, {tile:[0,0,1,1]});
  await assert.rejects(compactAtlas(script(gutter), base, catalog), /outside the known tiles/);
  await assert.rejects(compactAtlas(script(sheet), base, {...catalog,atlas:{width,height:row*2}}), /does not match/);
  const compact = await compactAtlas(script(sheet), base, catalog);
  await assert.rejects(compactAtlas(compact, base, catalog), /complete wall sheet/);
});

test('the first view includes new Studio rows and the detail request retains the exact base and patches', async () => {
  const sheet = await append(await append(base, portrait), landscape, row);
  const catalog = {atlas:{width,height:row*2},prints:[first,portrait,landscape]};
  const source = 'window.galleryMaterials = ' + script(sheet) + ';';
  const compact = await compactAtlas(source, base, catalog);
  const {entry, detail} = await splitAtlas(source, compact);
  const initial = JSON.parse(entry.split(' = ')[1].trim().slice(0,-1));
  assert.equal(initial.finish, 'unchanged');
  assert.equal(initial.atlasTiles, undefined);
  assert.match(initial.detail, /^gallery\/wall-detail\.json\?v=[a-f0-9]{16}$/);
  const preview = sharp(bytes(initial.atlas));
  const {width:w, height:h} = await preview.metadata();
  assert.equal(w/h, width/(row*2));
  const [r,g,b] = await preview.extract({left:125,top:650,width:1,height:1}).raw().toBuffer();
  assert(g > r+60 && b > r+60, 'the newly added green print must be visible before the upgrade');
  const full = JSON.parse(detail);
  assert(bytes(full.atlas).equals(base));
  assert.deepEqual(full.atlasTiles, JSON.parse(compact.split(' = ')[1].slice(0,-1)).atlasTiles);
});

test('the entry and total budgets are enforced separately on compressed bytes', () => {
  assert(checkTransfer(Buffer.alloc(5_000_000)) < 10_000);
  assert.throws(() => checkTransfer(randomBytes(4_100_000)), /limit 4000000/);
  assert.throws(() => checkTransfer(randomBytes(700_000), '{}'), /limit 650000/);
  assert.throws(() => checkTransfer(randomBytes(500_000), randomBytes(3_600_000)), /limit 4000000/);
});
