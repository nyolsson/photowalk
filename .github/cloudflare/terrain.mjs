import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// A worker fetching its own chain of scripts adds network round trips after
// the click. Package the same local sources together during publication.
export async function packTerrain(root) {
  const beach = join(root,'3d/the-keyhole');
  const read = name => readFile(join(beach,name),'utf8');
  const [three,terrain,back,north,west,worker] = await Promise.all([
    readFile(join(root,'vendor/three.min.js'),'utf8'),read('terrain.js'),
    read('backshore.js'),read('northshore.js'),read('headland.js'),read('bank-worker.js')
  ]);
  const program = [three,'self.window=self;',terrain,back,north,west,worker].join('\n;\n');
  await writeFile(join(beach,'terrain.js'),terrain+'\nwindow.bankProgram='+JSON.stringify(program)+';\n');
}
