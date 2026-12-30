import { mkdir, copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { getWorkerAssetsDir, getWorkerBundleDir, getWorkerConfigPath, writeAssets, writeRootConfig, writeWorkerConfig } from '@cloudflare/build-output-utils';
import config from './cloudflare.config.ts';
import { checkPhotoPolicy } from './photo-policy.mjs';
import { walks } from './routes.mjs';
import { publishPaths, writeSitemap } from './paths.mjs';
import {packTerrain} from './terrain.mjs';
import {prepareSplash} from './splash.mjs';
import {releaseDirectory} from './directory.mjs';
import {read} from '../../scripts/catalog.mjs';
import {checkMaterials, packAtlas} from './atlas.mjs';
import {packStudy} from './study.mjs';

// Keep server modules separate from the public museum files.
const root = process.cwd();
const bundle = getWorkerBundleDir(root);
const mainModule = 'worker.mjs';
const modules = [mainModule, 'requests.mjs', 'counts.mjs', 'routes.mjs'];
await packTerrain(join(root, 'public'));
const packed = await packAtlas(join(root, 'public'));
await packStudy(join(root, 'public'));
await prepareSplash(join(root, 'public'));
const directory = releaseDirectory(read);
await writeFile(join(root, 'public/gallery/directory-data.js'), directory.script);
await writeFile(join(root, 'public/gallery/index.html'), directory.html);
await publishPaths(join(root, 'public'));
await writeSitemap(join(root, 'public'));
for (const id of Object.keys(walks)) {
  config.worker.assets.runWorkerFirst.push('/3d/'+id, '/3d/'+id+'/*');
}
// Protect the photos in each walk without invoking the Worker for scene code.
const visits = await readdir(join(root, 'public/3d'), { withFileTypes: true });
config.worker.assets.runWorkerFirst.push('/3d/', '/3d/index.html', '/3d/thumbs/*');
for (const visit of visits) {
  if (!visit.isDirectory() || visit.name === 'thumbs') continue;
  const base = '/3d/' + visit.name + '/';
  config.worker.assets.runWorkerFirst.push(base, base + 'index.html', base + 'assets/*');
  if (existsSync(join(root, 'public', base, 'textures.js'))) {
    config.worker.assets.runWorkerFirst.push(base + 'textures.js');
  }
}
await mkdir(bundle, { recursive: true });
for (const file of modules) await copyFile(file, join(bundle, file));
await writeAssets({ root, sourceDirectory: join(root, 'public') });
await writeWorkerConfig({
  root, config: config.worker,
  manifest: { type: 'complete', mainModule, modules: Object.fromEntries(modules.map(file => [file, { type: 'esm' }])) }
});
// Check what will ship, after URL rewrites and the final asset copy.
const { assets } = JSON.parse(await readFile(getWorkerConfigPath(root), 'utf8'));
const { default: handler } = await import(pathToFileURL(join(bundle, 'requests.mjs')));
await checkMaterials(getWorkerAssetsDir(root), handler, packed);
const checked = await checkPhotoPolicy(getWorkerAssetsDir(root), assets.runWorkerFirst, handler);
console.log('Checked photographic asset policy for', checked, 'files.');
await writeRootConfig({ root, buildContext: { isPreview: false } });
