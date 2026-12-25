'use strict'
// Three r188. Share metre-scale albedo functions with the photo renderer.
// The PBR pass works in linear light. Only the sun receives the depth mask.
window.parapetPBR=function(T,scene,renderer,fragment,coarse,tex){
 const finish={towerStone:[.852,0],road:[.86,0],ashlar:[.84,0],rubble:[.91,0],plaster:[.83,0],cut:[.72,0],timber:[.62,0],outcrop:[.94,0],wrought:[.49,.59],bronze:[.39,.82]}
 const hemi=new T.HemisphereLight(0xddeaff,0xf9ccac,1.94)
 const key=new T.DirectionalLight(0xfff3e4,2.17)
 key.position.set(-.825,1,.355)
 let probe
 function install(){
  scene.add(hemi,key)
  if(!renderer)return
  // Overhead sky, limestone bounce and a narrow bright western sky.
  const data=new Float32Array(128*64*4)
  for(let j=0;j<64;j++)for(let i=0;i<128;i++){
   const y=Math.sin(Math.PI*((j+.5)/64-.5)),u=(i+.5)/128
   const sky=Math.max(0,y),rim=Math.exp(-Math.abs(y)*10)
   const light=2.6*Math.exp(-75*((u-.93)**2+(y-.44)**2))
   data.set([.34-.18*sky+.35*rim+light,.27+.11*sky+.32*rim+light,.23+.51*sky+.28*rim+light,1],4*(j*128+i))
  }
  const src=new T.DataTexture(data,128,64,T.RGBAFormat,T.FloatType)
  src.mapping=T.EquirectangularReflectionMapping;src.needsUpdate=true
  const generator=new T.PMREMGenerator(renderer)
  try{probe=generator.fromEquirectangular(src);scene.environment=probe.texture;scene.environmentIntensity=.42}
  finally{generator.dispose();src.dispose()}
 }
 const end=fragment.indexOf(' rgb*=l;')
 const source=fragment.slice(0,end).replace('void main(){','vec3 surfaceColour(){')+'return rgb*l;}'
 function make(name,uniforms){
  if(!finish[name])return null
  const [roughness,metalness]=finish[name]
  const m=new T.MeshStandardMaterial({roughness,metalness,flatShading:true,side:T.DoubleSide})
  m.defines={...m.defines,['MAT_'+name]:1}
  m.customProgramCacheKey=()=>name+'-porous3'
  const scan={rubble:'castle_wall_varriation',outcrop:'castle_wall_slates',road:'asphalt_02'}[name]
  // Reuse the fine aggregate scan at short wavelengths only. Suppress
  // the broad road pattern so stone beds and limewash retain their own tone.
  const mineral=['ashlar','cut','plaster','towerStone'].includes(name)
  if(mineral)m.defines.MINERAL_GRAIN=1
  if(scan||mineral)for(const suffix of ['diff','nor_gl','arm']){
   const map=tex[(scan||'asphalt_02')+'_'+suffix]
   if(map){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=coarse?2:4;map.needsUpdate=true}
  }
  m.onBeforeCompile=s=>{
   if(mineral)Object.assign(s.uniforms,{scanColour:{value:tex.asphalt_02_diff},scanNormal:{value:tex.asphalt_02_nor_gl},scanArm:{value:tex.asphalt_02_arm}})
   if(scan)Object.assign(s.uniforms,{scanColour:{value:tex[scan+'_diff']},scanNormal:{value:tex[scan+'_nor_gl']},scanArm:{value:tex[scan+'_arm']}})
   Object.assign(s.uniforms,uniforms)
   s.vertexShader='attribute vec3 uvq,light; varying vec3 q,l,pt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n q=uvq;l=light;pt=position;')
   s.fragmentShader='uniform sampler2D scanColour,scanNormal,scanArm;\n'+source+'\n'+s.fragmentShader
    .replace('#include <map_fragment>',`
     vec3 albedo=surfaceColour();

     vec3 Nw=normalize(cross(dFdx(pt),dFdy(pt)));
     #if defined(MAT_road) || defined(MAT_rubble) || defined(MAT_outcrop)
      vec3 span=abs(Nw.y)>.74?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw));
      vec3 rise=cross(Nw,span);
      float extent=3.68;
      float strength=1.;
      #ifdef MAT_road
       extent=5.2;
       strength=smoothstep(16.,20.,-pt.x)*(1.-smoothstep(5.32,5.49,abs(-pt.z-3.45)));
      #endif
      vec2 st=vec2(dot(pt,span),dot(pt,rise))/extent;
      vec3 arm=texture2D(scanArm,st).rgb;
      vec3 micro=texture2D(scanNormal,st).rgb*2.-1.;
      float lum=dot(texture2D(scanColour,st).rgb,vec3(.29,.58,.13));
      #ifdef MAT_road
       float value=clamp(.52+1.37*lum,.38,1.14);
      #else
       float value=clamp(.48+lum,.55,1.22);
      #endif
      albedo*=mix(1.,value*(.66+.34*arm.r),strength);
     #endif
     #ifdef MINERAL_GRAIN
      vec3 axis=abs(Nw.y)>.75?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw));
      vec3 upFace=cross(Nw,axis);
      vec2 coords=vec2(dot(pt,axis),dot(pt,upFace));
      vec2 grainUV=coords*.82;
      vec3 sampled=texture2D(scanColour,grainUV).rgb;
      vec3 blurred=texture2D(scanColour,grainUV,2.5).rgb;
      float grit=dot(sampled-blurred,vec3(.3,.56,.14));
      vec3 poreN=texture2D(scanNormal,grainUV).xyz*2.-1.;
      vec3 poreARM=texture2D(scanArm,grainUV).rgb;
      float poreScale=.46;
      #ifdef MAT_cut
       poreScale=.34;
      #elif defined(MAT_plaster)
       poreScale=.39;
      #endif
      albedo*=1.+poreScale*(1.56*grit-.42*(1.-poreARM.r));
     #endif
     diffuseColor.rgb=pow(max(albedo,vec3(.001)),vec3(2.2));
     vec3 scSun=(lightMatrix*vec4(pt+Nw*(1.24*texel*63.),1.)).xyz*.5+.5;
     float visibility=1.;
     if(all(lessThan(abs(scSun.xy-.5),vec2(.498)))){
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
       float zSun=texture2D(sunMap,scSun.xy+vec2(float(i),float(j))*texel*.89).r;
       visibility-=smoothstep(.00008,.00031,scSun.z-zSun)/9.;
      }
     }
    `)
    .replace('#include <normal_fragment_maps>',`
     #if defined(MAT_road) || defined(MAT_rubble) || defined(MAT_outcrop)
      normal=normalize(normal+mat3(viewMatrix)*(span*micro.x+rise*micro.y)*.67*strength);
      roughnessFactor=mix(roughnessFactor,arm.g,strength*.81);
     #endif
     #ifdef MINERAL_GRAIN
      normal=normalize(normal+mat3(viewMatrix)*(axis*poreN.x+upFace*poreN.y)*poreScale);
      roughnessFactor+=.26*(poreARM.g-.72)-.32*grit;
     #elif defined(MAT_timber) || defined(MAT_wrought) || defined(MAT_bronze)
      roughnessFactor+=.28*(noise(vec2(pt.x-pt.z,pt.y)*34.)-.5);
     #endif
     float heightMM=dot(albedo,vec3(.23,.63,.14));
     vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
     vec3 grad=normalize(dpdx)*dFdx(heightMM)/max(.003,length(dpdx))+normalize(dpdy)*dFdy(heightMM)/max(.003,length(dpdy));
     normal=normalize(normal-.012*grad);
     roughnessFactor=clamp(roughnessFactor+.14*(heightMM-.6),.28,.99);
    `)
    .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,','directLight.color *= visibility; RE_Direct( directLight,'))
   // Register the return with the same print as the roof below it.
   // Blend after output conversion since photo() returns display RGB.
   if(name==='plaster'||name==='cut')s.fragmentShader=s.fragmentShader.replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
    if(away<1. && pt.x>7. && pt.z<-18.85){
     vec2 px=vec2(800.,594.)+vec2(pt.x,-pt.y)*2490./(-pt.z);
     float edge=min(1600.-px.x,px.y);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,photo(px),(1.-away)*smoothstep(-1.,1.+120.*sqrt(away),edge));
    }`)
  }
  return m
 }
 return {make,install,dispose(){if(probe){scene.environment=null;probe.dispose()}scene.remove(key,hemi)}}
}
