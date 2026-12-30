import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import pairs from './splash-pairs.json' with { type: 'json' };

const site = resolve(import.meta.dirname, '../..');
const staging = join(import.meta.dirname, 'public');

// Match git hash-object on the archived bytes, even on a shallow checkout.
function blob(bytes) {
  return createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
}

// Only reuse matching pairs in production. Local generation just fills gaps.
export function splashAction(root, source, image, pair) {
  if (!image) return 'create';
  if (resolve(root) !== staging) return 'keep';
  return pair && blob(source) === pair[0] && blob(image) === pair[1] ? 'keep' : 'refresh';
}

export async function prepareSplash(root) {
  const sharp = createRequire(import.meta.url)('sharp');
  const { prints, offDisplay = [] } =
    JSON.parse(await readFile(join(site, 'content/catalog.json'), 'utf8'));
  // A welcome exclusion still needs its preview in the Photo Index.
  const skip = new Set(offDisplay);
  const dir = join(root, 'gallery/splash');
  await mkdir(dir, { recursive: true });
  let created = 0, refreshed = 0;
  for (const { id, asset, size } of prints) {
    if (skip.has(id)) continue;
    const number = String(id).padStart(2, '0');
    const path = join(dir, number + '.avif');
    const source = await readFile(join(root, asset));
    const preview = existsSync(path) ? await readFile(path) : null;
    const action = splashAction(root, source, preview, pairs[number]);
    if (action !== 'keep') {
      const data = source.toString('utf8').match(/"data:image\/avif;base64,([a-zA-Z0-9+/=]+)"/);
      assert(data, 'Missing AVIF in ' + asset);
      const image = await sharp(Buffer.from(data[1], 'base64'))
        .resize(1440, 1440, { fit: 'inside', withoutEnlargement: true })
        .avif({ quality: 57, effort: 5 }).toBuffer();
      await writeFile(path, image, { flag: action === 'create' ? 'wx' : 'w' });
      if (action === 'create') created++;
      else refreshed++;
    }
    const { width, height, exif, xmp } = await sharp(path).metadata();
    const scale = Math.min(1, 1440 / Math.max(...size));
    assert.deepEqual([width, height], size.map(n => Math.round(n * scale)), path);
    assert(!exif && !xmp, 'Private metadata in ' + path);
  }
  console.log('Checked splash photos. Created', created, 'refreshed', refreshed);
}

if (import.meta.main) await prepareSplash(site);
