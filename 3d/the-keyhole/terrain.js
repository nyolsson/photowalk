// Shared by the scene and its terrain workers. Mesh coordinates, samples
// and material parameters use one implementation, including offline.
'use strict';
function keyholeTerrain(T,mesh,checkpoint) {
  const {min,max,floor,round,sin,cos,abs,sqrt,exp,PI}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x)), mix=(x,y,f)=>x+(y-x)*f;
  function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
  function sample(a,t) {
    t=clamp(t,0,a.length-1.001);
    const i=floor(t);return mix(a[i],a[i+1],t-i);
  }
  function line(points,x) {
    let i=1;
    while(i<points.length-1&&x>points[i][0]) i++;
    const [a,b]=points[i-1],[c,d]=points[i];
    return mix(b,d,clamp((x-a)/(c-a)));
  }
  // Follow the contours in the clean plates. Estimate fine relief on the
  // solid side only, keeping the sky and surf out of the displacement.
  function pixels(map){
    if(map.data)return map;
    const canvas=document.createElement('canvas');
    const width=canvas.width=map.image.width,height=canvas.height=map.image.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(map.image,0,0);
    return {width,height,data:ctx.getImageData(0,0,width,height).data};
  }
  function contour(map){
    const {width:w,height:h,data:p}=pixels(map);
    const edge=new Float32Array(w),values=new Float32Array(w*h);
    for(let x=0;x<w;x++){
      let first=h;
      for(let y=0;y<h;y++){
        const k=x+w*y,i=4*k;
        const sky=p[i+2]>155&&p[i+2]>p[i]+14&&p[i+2]>p[i+1]+7;
        if(!sky&&first===h)first=y;
        values[k]=(.27*p[i]+.61*p[i+1]+.12*p[i+2])/255;
      }
      edge[x]=min(first+4,h*.949)/h;
    }
    function at(x,y){
      x=max(0,min(w-1,x));
      return values[x+w*min(round(.953*h),max(round(edge[x]*h),y))];
    }
    function relief(u,v){
      const x=round(u*(w-1)),y=round(v*(h-1));
      const avg=n=>.25*(at(x-n,y)+at(x+n,y)+at(x,y-n)+at(x,y+n));
      const a=avg(4),b=avg(17);
      return .21*(at(x,y)-a)+.52*(a-b)+.91*(b-avg(49));
    }
    // Keep shrubs on the brush in the survey, away from bare rock,
    // trail cuts and sky. Average over the footprint of a small plant.
    function vegetation(u,v){
      const x=clamp(round(u*(w-1)),4,w-5),y=clamp(round(v*(h-1)),4,h-5);
      let green=0;
      for(let j=-4;j<=4;j+=4)for(let i=-4;i<=4;i+=4){
        const k=4*((y+j)*w+x+i);
        green+=smooth(33,7,p[k]-p[k+1])*smooth(2,24,p[k+1]-p[k+2]);
      }
      return green/9;
    }
    return {top:u=>sample(edge,u*(w-1)),relief,vegetation};
  }
  // A patch takes a 3D surface and its own UV parametrisation. Neighbouring
  // patches share endpoints at the keystone and the two spring lines.
  async function grid(nx,ny,point,mat){
    const l=(nx+1)*(ny+1), pos=new Float32Array(l*3), uv=new Float32Array(l*2);
    const indices=l>65535?new Uint32Array(nx*ny*6):new Uint16Array(nx*ny*6);
    let i=0,k=0;
    for(let j=0;j<=ny;j++){
      if((j&7)===0)await checkpoint();
      for(let h=0;h<=nx;h++){
        const [x,y,d,u=h/nx,v=j/ny]=point(h/nx,j/ny,h,j);
        pos[3*i]=x;pos[3*i+1]=y;pos[3*i+2]=-d;uv[2*i]=u;uv[2*i+1]=v;
        if(h&&j){
          indices[k++]=i-nx-2;indices[k++]=i-1;indices[k++]=i;
          indices[k++]=i;indices[k++]=i-nx-1;indices[k++]=i-nx-2;
        }
        i++;
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setIndex(new T.BufferAttribute(indices,1));
    return mesh(g,mat);
  }
  // The beach turns back into the pocket west of the tripod. There is
  // open water on BOTH sides of the lower stack in IMG_2440 and IMG_7393.
  // Positive run is seaward. The bed, swash and walking limits share it.
  function shore(x){
    if(x< -6){
      const t=-x-6;
      // Match the tangent at the turn. A low spit remains in front of
      // the mainland, with a deeper channel directly under the sea stack.
      return 18.735+.347*t-1.313*(t-4.3*(1-exp(-t/4.3)))+
        smooth(0,9,t)*(.51*sin(.29*t)-.42*sin(.117*t))+7.1*smooth(27,61,t);
    }
    x=min(x,52);
    return 17.6-.25*x+.0026*x*x+.008*max(x-7,0)**2+.50*sin(x*.33);
  }
  const ground=(x,d)=>{
    const run=d-shore(x);
    // Shallow drainage channels bend the waterline, then guide the
    // last few millimetres seaward as the next wave approaches.
    const level=-.045*max(-68,run);
    if(run>=5)return level;
    if(run>=-9){
      const channel=x+.17*run+.28*sin(.69*x+.59*run);
      const low=smooth(-9,-5,run)*smooth(5,1,run);
      const rills=.011*sin(channel*2.3)+.006*sin(channel*4.66+.24*d)+.004*cos(channel*7.92);
      return level+low*rills;
    }
    const dry=smooth(-9,-31,run);
    const bank=.068*sin(.38*x+.41*d)+.053*sin(.31*x-.26*d)+.009*min(42,-run-13);
    // Sand drifts higher beneath the banks and falls into a shallow
    // saddle at the canyon. The walking surface and cliff bases share it.
    const crest=d+21+3.1*sin(.17*x)+.6*sin(.58*x);
    const drift=.57*exp(-((crest*.178)**2))*(.87+.35*sin(.31*x))+
      .41*exp(-(((x-36+.21*d)*.182)**2))+.18*sin(.158*x+.09*d)*smooth(-12,-23,d);
    return level+dry*(bank+drift);
  };
  // Register grain to the actual surface. The same sediment runs through
  // the ridge, the inland saddle and the loose stone at its foot.
  const detailGLSL=`
    // Crossfade three overlapping pieces without reversing the strike
    // of a rock bed. Explicit gradients keep the mip stable at cell edges.
    vec3 patchDetail(sampler2D surface,vec2 cell,vec2 from,vec2 dx,vec2 dy,vec3 average){
      vec3 mix3=fract(cell.xyx*vec3(.1341,.1792,.1921));
      mix3+=dot(mix3,mix3.yzx+41.572);
      vec2 seed=fract((mix3.xx+mix3.yz)*mix3.zy);
      if(average.x>0.){
        // The loose sand is isotropic. Vary the strike of each patch
        // independently, including the sampling footprint.
        float angle=(fract((mix3.x+mix3.z)*mix3.y)-.5)*2.74;
        float co=cos(angle),si=sin(angle);
        mat2 turn=mat2(co,si,-si,co)*(.183+.04*seed.y);
        vec2 uv=.32+.36*seed+turn*from;
        return textureGrad(surface,uv,turn*dx*2.38,turn*dy*2.38).rgb-average;
      }
      vec2 uv=.408+.184*seed+.382*from;
      vec3 a=textureGrad(surface,uv,dx*.82,dy*.82).rgb;
      float radius=max(6.8,.009/max(.000001,max(length(dx),length(dy))));
      vec3 b=textureGrad(surface,uv,dx*radius,dy*radius).rgb;
      return a-b;
    }
    vec3 details(sampler2D surface,vec2 q,vec3 average){
      vec2 dx=dFdx(q),dy=dFdy(q);
      vec2 p=q/.382,c=floor(p),f=fract(p);
      float h=step(1.,f.x+f.y);
      vec3 w=vec3(abs(1.-f.x-f.y),mix(f,1.-f.yx,h));
      w=w*w*(3.-2.*w);
      w/=max(.001,length(w));
      return patchDetail(surface,c+h,f-h,dx,dy,average)*w.x+
             patchDetail(surface,c+vec2(1,0),f-vec2(1,0),dx,dy,average)*w.y+
             patchDetail(surface,c+vec2(0,1),f-vec2(0,1),dx,dy,average)*w.z;
    }
    vec3 details(sampler2D surface,vec2 q){
      return details(surface,q,vec3(0.));
    }`;
  return {clamp,mix,smooth,sample,line,pixels,contour,grid,shore,ground,detailGLSL};
}

async function buildBank(side, tools) {
  if(side==='west')return {west:await makeHeadland(tools)};
  const {shoulderJoin,...inland}=await makeBackshore(tools);
  const north=await makeNorthshore({...tools,shoulderJoin});
  return {inland,north};
}

function startBanks(terrain,tex,survey,mobile) {
  if(location.protocol==='file:'||typeof Worker==='undefined'||navigator.hardwareConcurrency<4)return {};
  function start(side,keys) {
    return new Promise((resolve,reject)=>{
      const src=window.bankProgram
        ? URL.createObjectURL(new Blob([window.bankProgram],{type:'text/javascript'}))
        : 'bank-worker.js?v=2';
      let worker;
      try{worker=new Worker(src)}
      finally{if(window.bankProgram)URL.revokeObjectURL(src)}
      const timer=setTimeout(()=>{stop();resolve(null)},1800);
      function stop(event){
        if(event?.persisted)return;
        clearTimeout(timer);
        worker.terminate();
        window.removeEventListener('pagehide',stop);
      }
      window.addEventListener('pagehide',stop);
      worker.onmessage=({data})=>{
        stop();
        if(data.error)reject(new Error(data.error));
        else resolve(data);
      };
      worker.onerror=e=>{stop();reject(new Error(e.message))};
      worker.onmessageerror=()=>{stop();reject(new Error('Terrain transfer failed'))};
      try{
        const images=Object.fromEntries(keys.map(key=>[key,terrain.pixels(tex[key])]));
        worker.postMessage({side,images,survey,mobile,profiles:window.blockProfiles,wash:window.keyholeWash},
          keys.map(key=>images[key].data.buffer));
      }catch(e){stop();reject(e)}
    }).catch(error=>{
      console.warn('Building '+side+' terrain locally',error);
      return null;
    });
  }
  return {north:start('north',['bank','watershed','scarp']),west:start('west',['point','west','stack'])};
}

async function finishBanks(jobs,tools,mesh) {
  const {T,shader}=tools;
  async function finish(side) {
    const packet=await jobs[side];
    if(!packet)return buildBank(side,tools);
    const materials=new Map();
    for(const {attributes,index,material} of packet.patches){
      const geometry=new T.BufferGeometry();
      for(const [key,{array,itemSize,normalized}] of Object.entries(attributes)){
        geometry.setAttribute(key,new T.BufferAttribute(array,itemSize,normalized));
      }
      geometry.setIndex(new T.BufferAttribute(index,1));
      if(!materials.has(material))materials.set(material,shader(...material));
      mesh(geometry,materials.get(material));
    }
    return packet.contacts;
  }
  // Preserve original draw order, even if the headland finishes first.
  return {...await finish('north'),...await finish('west')};
}
