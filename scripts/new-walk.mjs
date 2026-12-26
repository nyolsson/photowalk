import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { catalogPath, formatCatalog, printPath, validSlug } from './catalog-core.mjs';
import { changes, read, root } from './catalog.mjs';
import { checkPrint, checkWalkPaths, webpSize } from './validate.mjs';

const escapeHTML = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const usage = 'Usage: node scripts/new-walk.mjs PRINT SLUG THUMB.webp [--write]';

// Generate a walk on an existing main wall. Room swaps are a separate layout
// decision. The thumbnail is an approved display export supplied by the author.
export function planWalk({print,id,thumb,load=read}) {
  const catalog = JSON.parse(load(catalogPath));
  assert(validSlug(id),'Use a lowercase walk slug with words separated by single hyphens.');
  checkWalkPaths([...catalog.walks,{id}]);
  assert(!changes(catalog,load).length,'Reconcile generated files before adding a walk.');
  const photo = catalog.prints[print-1];
  assert(photo && photo.id === print, 'Choose an existing print number.');
  assert(!catalog.walks.some(w=>w.print === print || w.id === id),'Print or slug already has a walk.');
  const path = '3d/'+id+'/';
  const [width,height] = webpSize(thumb);
  assert(width && height,'Use a nonempty WebP thumbnail.');
  const printFile = load(printPath(print));
  checkPrint(photo,printFile);
  const original = printFile.match(/"(data:image\/avif;base64,[^"]+)"/)[1];
  const preview = 'data:image/webp;base64,'+thumb.toString('base64');
  const revision = load('vendor/three-bridge.mjs').match(/REVISION!=="(\d+)"/)?.[1];
  assert(revision,'Check the Three.js bridge version.');
  const fields = {id,print,title:escapeHTML(photo.title),revision,aspect:photo.size.join('/')};
  const output = {};
  for (const name of ['index.html','walk.js','walk.css']) {
    output[path+name] = load('templates/walk/'+name).replace(/\{\{(\w+)\}\}/g,(_,key)=>{
      assert(Object.hasOwn(fields,key),'Unknown template field '+key);
      return fields[key];
    });
  }
  output[path+'textures.js'] = 'window.walkTextures='+JSON.stringify({print:original})+';\n';
  output[path+'assets/entry.js'] = 'window.walkEntry='+JSON.stringify({print:preview})+';\n';
  output['3d/thumbs/'+id+'.webp'] = thumb;
  catalog.walks.push({id,print,area:7+catalog.walks.length});
  output[catalogPath] = formatCatalog(catalog);
  for (const [file, value] of changes(catalog, file => output[file] ?? load(file))) output[file] = value;
  return output;
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    const write = args.at(-1) === '--write';
    if (write) args.pop();
    assert(args.length === 3 && /^[0-9]+$/.test(args[0]),usage);
    const [number,id,file] = args;
    const output = planWalk({print:Number(number),id,thumb:readFileSync(file)});
    const dir = join(root,'3d',id);
    assert(!existsSync(dir),'Walk directory already exists: '+dir);
    const update = new Set([catalogPath,'3d/registry.js','portals/activity.js','.github/cloudflare/counts.mjs',
      'index.html', ...JSON.parse(read(catalogPath)).walks.map(w => '3d/'+w.id+'/index.html')]);
    for (const name of Object.keys(output)) {
      if (!update.has(name)) assert(!existsSync(join(root,name)),'Refusing to overwrite '+name);
      console.log((update.has(name) ? 'Update ' : 'Create ') + name);
    }
    if (write) {
      mkdirSync(dir);
      mkdirSync(join(dir,'assets'));
      for (const [name,value] of Object.entries(output)) {
        writeFileSync(join(root,name),value,{flag:update.has(name)?'w':'wx'});
      }
      console.log('Starter created. Run node scripts/validate.mjs and follow docs/adding-walks.md.');
    } else console.log('Dry run. Append --write to create the starter.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
