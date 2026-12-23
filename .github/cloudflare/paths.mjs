import { glob, readFile, writeFile, rename } from 'node:fs/promises';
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
}

// Discover pages after public renames so redirects and unpublished files stay out.
export async function writeSitemap(root) {
  const paths = [];
  for await (const file of glob('**/*.html', { cwd: root })) {
    const path = file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
    paths.push('/' + path.split('/').map(encodeURIComponent).join('/'));
  }
  if (!paths.includes('/')) throw new Error('Missing sitemap homepage');
  await writeFile(join(root, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.sort().map(path => '  <url><loc>https://nathanolsson.com' + path + '</loc></url>'),
    '</urlset>', ''
  ].join('\n'));
}
