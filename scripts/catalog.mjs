import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { filmListPath, filmListScript } from './films.mjs';
import { catalogPath, generatedFiles } from './catalog-core.mjs';

export const root = resolve(import.meta.dirname, '..');
export const read = path => readFileSync(resolve(root, path), 'utf8');

// Every entry point, including the walk starter, must use the same
// shared scripts. Preserve deployment-specific parameters after the version.
export const scriptPages = catalog => ['index.html','gallery/index.html','3d/index.html',
  'templates/walk/index.html', ...catalog.walks.map(w => '3d/'+w.id+'/index.html')];

function versionScripts(html, page, count) {
  const versions = {
    'portals/activity': '4.'+count, 'portals/maps': '6', 'portals/walk': '7',
    'portals/print-view': '3', registry: '16.'+count, partners: '2.'+count
  };
  const activity = /portals\/activity\.js\?v=[\d.]+(?=")/g;
  if (page !== '3d/index.html' && html.match(activity)?.length !== 1) {
    throw new Error('Check the activity script in ' + page);
  }
  return html.replace(/(portals\/(?:activity|maps|walk|print-view)|\bregistry|\bpartners)\.js\?v=[\d.]+/g,
    (_,key) => key+'.js?v='+versions[key]);
}

export function changes(catalog, load = read) {
  const files = generatedFiles(catalog, load);
  files[filmListPath] = filmListScript(load('index.html'));
  for (const page of scriptPages(catalog)) {
    files[page] = versionScripts(load(page), page, catalog.walks.length);
  }
  return Object.entries(files).filter(([file, next]) => load(file) !== next);
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length && !['--write','--check'].includes(args[0]))) {
      throw new Error('Usage: node scripts/catalog.mjs [--check | --write]');
    }
    const catalog = JSON.parse(read(catalogPath));
    const diff = changes(catalog);
    if (!diff.length) {
      console.log('Catalogue matches the gallery, wall layout, room, walk registry and analytics mapping.');
    } else if (args[0] === '--write') {
      for (const [file, content] of diff) {
        writeFileSync(resolve(root,file), content);
        console.log('Updated ' + file);
      }
      console.log('Review the diff and run node scripts/validate.mjs.');
    } else {
      throw new Error('Stale generated data in ' + diff.map(([file]) => file).join(', ') +
        '. Review any manual changes before running node scripts/catalog.mjs --write.');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
