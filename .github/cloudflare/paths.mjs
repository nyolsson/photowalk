import { readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { walks } from './routes.mjs';

// Only transform the disposable Cloudflare staging tree, after packing terrain.
export async function publishPaths(root) {
  async function edit(file, transform) {
    const path = join(root,file);
    const original = await readFile(path,'utf8');
    const result = transform(original);
    if (result === original) throw new Error('Missing public path marker in ' + file);
    await writeFile(path,result);
  }
  for (const [id, slug] of Object.entries(walks)) {
    await rename(join(root,'3d',id),join(root,'3d',slug));
  }
  // Keep file://, Studio and static previews on their original paths.
  await edit('3d/registry.js', js => js + '\nwindow.walkPaths = ' + JSON.stringify(walks) + ';\n');
  for (const file of ['index.html','3d/index.html']) {
    await edit(file, html => html.replace(/(registry|visit)\.js\?v=([\d.]+)/g,'$1.js?v=$2&rev=paths1'));
  }
  for (const [id, slug] of Object.entries(walks)) {
    await edit('3d/'+slug+'/index.html', html => html.replace('</head>',
      '<meta name="walk-id" content="'+id+'">\n</head>')
      .replace('activity.js?v=', 'activity.js?rev=paths1&v='));
  }
  await edit('films/finding-puglia.html', html => html.replaceAll('../3d/around-the-bend/', '../3d/bend/')
    .replaceAll('href="finding-puglia.mp4"', 'href="findingpuglia.mp4"')
    .replaceAll('src="finding-puglia.mp4"', 'src="findingpuglia.mp4"')
    .replaceAll('https://nyolsson.github.io/photowalk/films/finding-puglia.jpg', 'https://nathanolsson.com/films/findingpuglia.jpg')
    .replaceAll('poster="finding-puglia.jpg"', 'poster="findingpuglia.jpg"'));
  for (const ext of ['html','mp4','jpg']) {
    await rename(join(root,'films/finding-puglia.'+ext),join(root,'films/findingpuglia.'+ext));
  }
}
