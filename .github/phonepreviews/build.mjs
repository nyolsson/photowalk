// Install the preview service independently of the museum deployment.
// Only these trusted modules run on the server. PRs supply public files.
import { copyFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { getWorkerBundleDir, writeRootConfig, writeWorkerConfig } from '@cloudflare/build-output-utils';

const root = import.meta.dirname;
const bundle = getWorkerBundleDir(root);
const mainModule = 'phonepreviews/worker.mjs';
const modules = {};
for (const file of [mainModule, 'cloudflare/requests.mjs', 'cloudflare/routes.mjs', 'cloudflare/counts.mjs']) {
  const target = join(bundle, file);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(join(root, '..', file), target);
  modules[file] = { type: 'esm' };
}
await writeWorkerConfig({
  root,
  config: { name: 'phonepreviews', compatibilityDate: '2026-12-20', workersDev: true },
  manifest: { type: 'complete', mainModule, modules }
});
await writeRootConfig({ root, buildContext: { isPreview: false } });
