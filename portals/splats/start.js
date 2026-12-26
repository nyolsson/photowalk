// The walk supplies its own layer in eye-relative world coordinates.
import * as T from 'three'
import { PackedSplats, SparkRenderer, SplatMesh } from '@sparkjsdev/spark'
export async function attach(id,scene,renderer,camera,populate,onDirty){
  const data=new PackedSplats()
  const center=new T.Vector3(),size=new T.Vector3(),rotation=new T.Quaternion(),color=new T.Color()
  populate((p,s,c,a)=>data.pushSplat(center.fromArray(p),size.fromArray(s),rotation,a,color.fromArray(c)),T)
  const mesh=new SplatMesh({packedSplats:data,editable:false,raycastable:false})
  await mesh.initialized
  const spark=new SparkRenderer({renderer,onDirty,enableLod:false,minSortIntervalMs:50,depthTest:true,depthWrite:false})
  // Static Keyhole mist sorts by distance to the eye. Rotating the
  // camera changes projection, but cannot reorder radial distances.
  if(id==='the-keyhole' && spark.sortRadial){
    // This scene has one rigid, unedited, identity-transformed mist
    // layer. The packed centres are already available on the CPU.
    // Supply the same radial metric to Spark's existing ordering worker.
    const centres=[]
    data.forEachSplat((i,p)=>{centres[i]=p.clone()})
    const originalDepth=spark.readbackDepth
    const identity=new T.Matrix4()
    spark.readbackDepth=async function(args){
      const {current,numSplats,readback}=args
      const map=current.mapping
      if(!this.sortRadial || map?.length!==1 || map[0].node!==mesh ||
         map[0].base!==0 || numSplats!==centres.length ||
         !mesh.matrixWorld.equals(identity) || !(readback instanceof Uint32Array)){
        return originalDepth.call(this,args)
      }
      const depth=new Float32Array(readback.buffer,readback.byteOffset,numSplats)
      for(let i=0;i<numSplats;i++)depth[i]=centres[i].distanceTo(current.viewOrigin)
      return readback
    }
    const before=spark.onBeforeRender
    const eye=new T.Vector3()
    spark.onBeforeRender=function(renderer,scene,view,...args){
      const automatic=this.autoUpdate
      view.getWorldPosition(eye)
      if(this.activeSplats && this.sortedCenter && !renderer.xr.isPresenting &&
         eye.distanceToSquared(this.sortedCenter)<=1e-6) this.autoUpdate=false
      try{return before.call(this,renderer,scene,view,...args)}
      finally{this.autoUpdate=automatic}
    }
  }
  // Layer 29 is visible only to the visitor, not the paving or tide reflection.
  const layer=29
  mesh.layers.set(layer)
  spark.layers.set(layer)
  spark.renderOrder=6
  camera.layers.enable(layer)
  scene.add(mesh,spark)
  const credit=document.getElementById('spark-credit')
  // A paused walk may wait indefinitely for its first sort. No polling needed.
  const after=spark.onAfterRender
  if(credit)spark.onAfterRender=function(...args){
    after.apply(this,args)
    if(!(spark.activeSplats>0))return
    credit.textContent='Spark.js renders '+spark.activeSplats.toLocaleString()+' Gaussian splats in this scene.'
    credit.hidden=false
    spark.onAfterRender=after
  }
  return ()=>{
    spark.onAfterRender=after
    camera.layers.disable(layer)
    scene.remove(mesh,spark)
    spark.dispose()
    mesh.dispose()
  }
}
