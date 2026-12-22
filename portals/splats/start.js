// All three pairs are authored in the existing walkers' eye-relative world coordinates.
import * as T from 'three'
import { PackedSplats, SparkRenderer, SplatMesh } from '@sparkjsdev/spark'
import night from './night.js'
import nature from './nature.js'
import vista from './vista.js'
const scenes={...night,...nature,...vista}
export async function attach(id,scene,renderer,camera){
  const data=new PackedSplats()
  const center=new T.Vector3(),size=new T.Vector3(),rotation=new T.Quaternion(),color=new T.Color()
  scenes[id]((p,s,c,a)=>data.pushSplat(center.fromArray(p),size.fromArray(s),rotation,a,color.fromArray(c)),T)
  const mesh=new SplatMesh({packedSplats:data,editable:false,raycastable:false})
  await mesh.initialized
  const spark=new SparkRenderer({renderer,enableLod:false,minSortIntervalMs:50,depthTest:true,depthWrite:false})
  // Layer 29 is visible only to the visitor, not the paving or tide reflection.
  const layer=29
  mesh.layers.set(layer)
  spark.layers.set(layer)
  spark.renderOrder=6
  camera.layers.enable(layer)
  scene.add(mesh,spark)
  const credit=document.getElementById('spark-credit')
  let handle
  function showCredit(){
    if(spark.activeSplats>0){
      credit.textContent='Spark.js renders '+spark.activeSplats.toLocaleString()+' Gaussian splats in this scene.'
      credit.hidden=false
    }else handle=requestAnimationFrame(showCredit)
  }
  if(credit)showCredit()
  return ()=>{
    cancelAnimationFrame(handle)
    camera.layers.disable(layer)
    scene.remove(mesh,spark)
    spark.dispose()
    mesh.dispose()
  }
}
