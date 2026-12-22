// Visitor mode has no dependency on lil-gui or the column inspector.
const settings = {"spark":true,"strength":1,"wet":1,"lens":1,"speed":1}
export function mountLab({scene,camera,renderer,paper,cal,refresh}){
  scene.userData.surface.material.uniforms.wetGain.value=settings.wet
  let layer,disposed=false
  if(settings.spark&&settings.strength){
    MuseumVisit.afterEntry(async ()=>{
      if(disposed)return
      try{
        const {createSplats}=await import('./splats/layer.js')
        if(disposed)return
        const value=await createSplats(scene,renderer,camera,{image:paper,...cal})
        if(disposed){value.dispose();return}
        layer=value
        layer.setStrength(settings.strength)
        refresh()
      }catch(e){console.warn('Optional spray unavailable',e)}
    })
  }
  return {
    settings, paused:()=>false,
    beforeDraw:t=>layer?.update(t),
    afterDraw(){
      // Only report the effect after the renderer has an active splat buffer.
      const credit=document.getElementById('spark-credit')
      if(credit.hidden&&layer?.activeCount>0){
        credit.textContent='Spark.js renders the fountain spray and lamp glow with '+layer.activeCount+' Gaussian splats.'
        credit.hidden=false
      }
    },
    dispose(){disposed=true;layer?.dispose()}
  }
}
