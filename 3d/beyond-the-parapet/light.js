'use strict'
// One orthographic depth pass for the fixed afternoon sun. No repeated
// shadow rendering during a walk. The print, sky and distant relief stay out.
window.sunStudy=function(T,renderer,scene,coarse){
 const n=coarse?1536:3072
 const target=new T.WebGLRenderTarget(n,n)
 target.depthTexture=new T.DepthTexture(n,n,T.UnsignedIntType)
 const sun=new T.OrthographicCamera(-35,35,28,-28,.1,145)
 const aim=new T.Vector3(-11,2,2)
 sun.position.copy(aim).add(new T.Vector3(-.825,1,.355).normalize().multiplyScalar(70))
 sun.lookAt(aim);sun.updateMatrixWorld()
 const material=new T.MeshDepthMaterial({side:T.DoubleSide})
 const previous=renderer.getRenderTarget()
 const hidden=scene.children.filter(m=>m.material.transparent||['sky','gorge','fields'].includes(m.name))
 for(const m of hidden)m.visible=false
 scene.overrideMaterial=material
 try{
  renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,sun)
 }finally{
  renderer.setRenderTarget(previous);scene.overrideMaterial=null
  for(const m of hidden)m.visible=true
  material.dispose()
 }
 const matrix=new T.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
 return {target,matrix,n}
}
