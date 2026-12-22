// A thin bank of altocumulus below the high pink ripples. The horizontal
// axes follow the sun so that each light path stays in one vertical slice.
'use strict';
window.keyholeClouds=function(T,grain,mobile){
  const {slopeX,slopeY}=window.keyholeAperture;
  const size=mobile?96:128, layers=mobile?8:12, steps=mobile?4:7;
  const span=2720, thickness=94, base=1850;
  const data=new Uint8Array(size*size*layers*2);
  const {floor,min,max,round}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const curve=t=>t*t*(3-2*t);
  // Periodic, independent octaves from the existing deterministic grain.
  // Never advance the generator used for the stones and plants.
  function noise(x,y,w,h,channel){
    x*=w;y*=h;
    const a=floor(x),b=floor(y),tx=curve(x-a),ty=curve(y-b);
    const left=a%w,right=(a+1)%w,top=b%h*256,bottom=(b+1)%h*256;
    return mix(mix(grain[4*(top+left)+channel],grain[4*(top+right)+channel],tx),
      mix(grain[4*(bottom+left)+channel],grain[4*(bottom+right)+channel],tx),ty)/255-.5;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const curl=noise(u,v,5,7,0);
    const row=v+.034*curl+.012*noise(u,v,13,12,1)+1;
    const bank=noise(u,row,7,11,2);
    const tuft=noise(u,row,16,32,1);
    const edge=noise(u,row,38,59,3);
    const extent=.15+.44*bank+.39*tuft+.19*edge;
    const middle=.46+.21*curl+.17*tuft;
    for(let z=0;z<layers;z++){
      const h=(z+.5)/layers;
      // Billows broaden above a relatively level base and fray at the top.
      const wisp=noise(u+.025*h,row+.018*h,52,72,0);
      const side=(h-middle)*(h<middle?1.47:.92);
      const mass=extent+.14*wisp-Math.abs(side);
      const density=curve(min(1,max(0,mass*3.8)));
      data[2*(x+size*(y+size*z))]=round(255*density);
    }
  }
  // G stores sunward optical depth. Integrate once at load, following
  // the same grazing angle as the light through the rock. Interpolate
  // between heights so the low sun doesn't snap to a horizontal slice.
  const rise=slopeY/Math.hypot(1,slopeX)*span/size*layers/thickness;
  const slice=2*size*size;
  for(let z=0;z<layers;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=2*(x+size*(y+size*z));
    let sum=.5*data[i];
    for(let step=1;step<=size/8;step++){
      const h=z+rise*step,k=floor(h);
      if(k>=layers)break;
      const j=2*(x+size*((y+step)%size+size*k));
      sum+=mix(data[j],k+1<layers?data[j+slice]:0,h-k);
    }
    data[i+1]=min(255,round(sum*12/size));
  }
  const field=new T.Data3DTexture(data,size,size,layers);
  field.format=T.RGFormat;
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.magFilter=field.minFilter=T.LinearFilter;
  field.needsUpdate=true;

  const glsl=`
    uniform highp sampler3D cloudField;
    const vec2 wind=vec2(1.71,1.13);
    // The upper bank follows a gentler wind. Bound its excursion because
    // the registered sky has finite edges and rock immediately below it.
    vec3 highCloudRay(vec3 r){
      vec2 offset=cameraPosition.xz-wind*(96.*atan(clock/96.));
      return normalize(r+vec3(offset.x,0.,offset.y)*max(0.,r.y)/3100.);
    }
    // Restore some contrast in the fine bands where the panoramic
    // maps stretch around the coast. Keep the broad sunset grade.
    vec3 cloudPlate(sampler2D plate,vec2 uv){
      vec3 c=texture2D(plate,uv).rgb;
      vec3 broad=textureLod(plate,uv,2.6).rgb;
      return c+.46*clamp(c-broad,-.06,.06);
    }
    vec3 cloudLight(vec3 sky,vec3 r,float strength){
      if(strength<=.001)return sky;
      vec3 sun=sunRay();
      vec2 along=normalize(sun.xz);
      vec2 across=vec2(-along.y,along.x);
      vec2 slope=r.xz/max(.08,r.y);
      // Use the local colour of the photo-calibrated ceiling as a
      // coverage map. The violet windows between rows stay translucent.
      float cover=smoothstep(-.112,.178,sky.r-sky.b+.36*(sky.g-.645));
      float cosine=dot(sun,r);
      float forward=.31/(1.31-cosine);
      float optical=(.38+.73*cover)/(${steps}.*max(.39,r.y));
      vec2 origin=cameraPosition.xz+slope*(${base}.-cameraPosition.y)-wind*clock;
      vec2 uv=vec2(dot(origin,across),dot(origin,along))/${span}.;
      vec2 layer=vec2(dot(slope,across),dot(slope,along))*(${thickness}./${span}.);
      // One smaller octave, shared across the short vertical march.
      // Thin the broken edges without dissolving the denser cores.
      vec2 detail=textureLod(cloudField,vec3((uv+.45*layer)*4.37,.46),0.).rg;
      float erosion=.38*(.56-detail.r);
      float shadeDepth=.71+.54*detail.g;
      vec3 direct=vec3(.503,.297,.171)*(.91+.47*forward);
      vec3 scatter=vec3(0.);
      float visibility=1.;
      for(int i=0;i<${steps};i++){
        float h=(float(i)+.5)/${steps}.;
        vec2 cloud=textureLod(cloudField,vec3(uv+h*layer,h),0.).rg;
        float density=cloud.r*(1.-erosion*(1.-cloud.r));
        float transmit=exp(-optical*density);
        float light=exp(-2.63*cloud.g*shadeDepth);
        // Peach light along the exposed edge. Soft sky fill reaches
        // the underside even when the neighbouring tufts block the sun.
        vec3 shade=vec3(.545,.524,.686)+vec3(.10,.075,.052)*h;
        vec3 colour=shade+direct*(light+.14*sqrt(light));
        scatter+=visibility*(1.-transmit)*colour;
        visibility*=transmit;
      }
      return mix(sky,sky*visibility+scatter,strength);
    }
  `;
  return {field,glsl};
};
