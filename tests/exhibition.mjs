import assert from 'node:assert/strict';
import { catalogPath, collectionFor, collectionScript, renderWalls } from '../scripts/catalog-core.mjs';
import { read } from '../scripts/catalog.mjs';

// Preserve the sightlines, visitor paths and particular print pairings used
// by geometry regressions when Studio changes the hang. Keep the real wall
// dimensions and real print sizes. checkGallery tests the actual edition.
const groups = [
  [[1,3,20,19],[23],[5,4,6],[8,9,7],[10,12,11],[42],[30],[40,31,32]],
  [[2],[13,15,14],[18],[71],[41],[17],[16]],
  [[24,25],[26,27],[28],[29],[34,36,35,68,37],[38],[33],[21],[22],[69,70],[46],[39],[66]],
  [[43,45,44],[51,47],[48],[49,50],[64,65],[54],[52],[53,67],[55],[56],[57],[58,59,60],[61,62,63]]
];
export function exhibition() {
  const c=JSON.parse(read(catalogPath));
  delete c.offDisplay;
  delete c.splashExcluded;
  const layout=groups.flat();
  c.prints=c.prints.slice(0,layout.flat().length).map(({caption,...p})=>p);
  c.walls=c.walls.filter(w=>!w.s);
  assert.equal(c.walls.length,layout.length,'Update the reference hang for the new floor plan');
  for(const [i,w] of c.walls.entries()) {
    w.ids=[...layout[i]];
    w.scale=w.ids[0]===69 ? .85 : 1;
  }
  return c;
}

export function readExhibition(file) {
  if(file===catalogPath) return JSON.stringify(exhibition());
  if(file==='gallery/museum.js') return renderWalls(read(file),exhibition().walls);
  if(file==='gallery/collection.js') return collectionScript(collectionFor(exhibition()));
  return read(file);
}
