import { mkdir, copyFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { getWorkerBundleDir, writeAssets, writeRootConfig, writeWorkerConfig } from '@cloudflare/build-output-utils';
import config from './cloudflare.config.ts';

// Package the single ES module separately from the public museum files.
const root = process.cwd();
const bundle = getWorkerBundleDir(root);
const mainModule = 'requests.mjs';
// Protect the photos in each walk without invoking the Worker for scene code.
const visits = await readdir(join(root, 'public/experiences'), { withFileTypes: true });
for (const visit of visits) {
  if (!visit.isDirectory()) continue;
  const base = '/experiences/' + visit.name + '/';
  config.worker.assets.runWorkerFirst.push(base, base + 'index.html', base + 'textures.js');
}
await mkdir(bundle, { recursive: true });
await copyFile(mainModule, join(bundle, mainModule));
await writeAssets({ root, sourceDirectory: join(root, 'public') });
await writeWorkerConfig({
  root, config: config.worker,
  manifest: { type: 'complete', mainModule, modules: { [mainModule]: { type: 'esm' } } }
});
await writeRootConfig({ root, buildContext: { isPreview: false } });
