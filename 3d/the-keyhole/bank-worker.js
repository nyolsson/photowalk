// Geometry only. The main thread owns all GPU objects and lighting uniforms.
'use strict';
if(!self.THREE)importScripts('../../vendor/three.min.js?v=188','terrain.js?v=2');
self.window=self;
self.onmessage=async ({data})=>{
  try{
    const {side,images:tex,survey,mobile,profiles,wash}=data;
    if(!self.makeNorthshore){
      if(side==='north')importScripts('backshore.js?v=51','northshore.js?v=51');
      else importScripts('headland.js?v=41');
    }
    self.keyholeWash=wash;
    self.blockProfiles=profiles;
    const patches=[];
    function mesh(geometry,material){
      const patch={geometry,material};
      patches.push(patch);
      return patch;
    }
    const checkpoint=async()=>{};
    const terrain=keyholeTerrain(THREE,mesh,checkpoint);
    const contacts=await buildBank(side,{...terrain,T:THREE,checkpoint,shader:(...args)=>args,tex,survey,mobile});
    const buffers=new Set();
    const result=patches.map(({geometry,material})=>{
      const attributes={},index=geometry.index.array;
      buffers.add(index.buffer);
      for(const [key,{array,itemSize,normalized}] of Object.entries(geometry.attributes)){
        attributes[key]={array,itemSize,normalized};
        buffers.add(array.buffer);
      }
      return {attributes,index,material};
    });
    self.postMessage({patches:result,contacts},[...buffers]);
  }catch(error){
    self.postMessage({error:String(error)});
  }
};
