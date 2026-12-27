// Use the same classic builders and script revisions as the gallery.
'use strict';
self.window=self;
self.onmessage=({data:{scripts,models}})=>{
  importScripts(...scripts);
  for(const model of models){
    const mesh=self.foyerMeshes([{model}],true);
    mesh.sheet=mesh.sheet.transferToImageBitmap();
    self.postMessage(mesh,[mesh.vertices.buffer,mesh.indices.buffer,mesh.sheet]);
  }
  self.close();
};
