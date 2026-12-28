import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const site = resolve(import.meta.dirname, '../..');
const sharp = createRequire(import.meta.url)('sharp');

// Print numbers are permanent. A new Studio publication can introduce a
// print without a local derivative, so fill gaps in the staged site too.
export async function prepareSplash(root) {
  const { prints, offDisplay = [], splashExcluded = [] } =
    JSON.parse(await readFile(join(site, 'content/catalog.json'), 'utf8'));
  const skip = new Set([...offDisplay, ...splashExcluded]);
  const dir = join(root, 'gallery/splash');
  await mkdir(dir, { recursive: true });
  let created = 0;
  for (const { id, asset, size } of prints) {
    if (skip.has(id)) continue;
    const path = join(dir, String(id).padStart(2, '0') + '.avif');
    if (!existsSync(path)) {
      const script = await readFile(join(root, asset), 'utf8');
      const data = script.match(/"data:image\/avif;base64,([a-zA-Z0-9+/=]+)"/);
      assert(data, 'Missing AVIF in ' + asset);
      const image = await sharp(Buffer.from(data[1], 'base64'))
        .resize(1440, 1440, { fit: 'inside', withoutEnlargement: true })
        .avif({ quality: 57, effort: 5 }).toBuffer();
      await writeFile(path, image, { flag: 'wx' });
      created++;
    }
    const { width, height, exif, xmp } = await sharp(path).metadata();
    const scale = Math.min(1, 1440 / Math.max(...size));
    assert.deepEqual([width, height], size.map(n => Math.round(n * scale)), path);
    assert(!exif && !xmp, 'Private metadata in ' + path);
  }
  console.log('Checked splash photos. Created', created);
}

if (import.meta.main) await prepareSplash(site);
