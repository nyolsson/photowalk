import { mkdir, copyFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { getWorkerBundleDir, writeAssets, writeRootConfig, writeWorkerConfig } from '@cloudflare/build-output-utils';
import config from './cloudflare.config.ts';

// Keep server modules separate from the public museum files.
const root = process.cwd();
const bundle = getWorkerBundleDir(root);
const mainModule = 'worker.mjs';
const modules = [mainModule, 'requests.mjs', 'counts.mjs'];
// Protect the photos in each walk without invoking the Worker for scene code.
const visits = await readdir(join(root, 'public/experiences'), { withFileTypes: true });
for (const visit of visits) {
  if (!visit.isDirectory()) continue;
  const base = '/experiences/' + visit.name + '/';
  config.worker.assets.runWorkerFirst.push(base, base + 'index.html', base + 'textures.js');
  // The online Pantheon uses separate Sharp maps. Keep the same crawler policy as the offline pack.
  if (visit.name === 'pantheon') config.worker.assets.runWorkerFirst.push(base + 'assets/*');
}
await mkdir(bundle, { recursive: true });
for (const file of modules) await copyFile(file, join(bundle, file));
await writeAssets({ root, sourceDirectory: join(root, 'public') });
await writeWorkerConfig({
  root, config: config.worker,
  manifest: { type: 'complete', mainModule, modules: Object.fromEntries(modules.map(file => [file, { type: 'esm' }])) }
});
await writeRootConfig({ root, buildContext: { isPreview: false } });
