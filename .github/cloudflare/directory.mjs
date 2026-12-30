import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { galleryLocations } from '../../scripts/check-gallery.mjs';

// Keep the editorial sequence and color choices. Studio may have moved
// prints or added new ones since the offline labels were written.
export function releaseDirectory(read) {
  const window = {};
  runInNewContext(read('gallery/directory-data.js'), {window}, {timeout:3000});
  const data = window.printDirectoryData;
  for (const [id, room, wall] of galleryLocations(read)) {
    data.labels[id] = {...data.labels[id], room, wall};
  }
  const script = 'window.printDirectoryData = ' + JSON.stringify(data) + ';\n';
  const revision = createHash('sha256').update(script).digest('hex').slice(0,12);
  const page = read('gallery/index.html');
  const html = page.replace(/directory-data\.js\?v=\d+(?=")/, src => src + '&amp;rev=' + revision);
  assert.notEqual(html, page, 'Missing Index data script');
  return {script, html};
}
