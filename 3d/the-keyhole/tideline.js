// Personal track, local to a visit. Each spatial cell stores the centre,
// signed orientation and remaining pressure of the nearest footfall.
window.makeTracks=function(T,uniforms,shore,surface,ground){
  const columns=256,rows=208;
  const footprints=[],cells=new Float32Array(columns*rows*4);
  const trail=new T.DataTexture(cells,columns,rows,T.RGBAFormat,T.FloatType);
  trail.needsUpdate=true;
  uniforms.trail={value:trail};
  // Sample the pressure plate in foot space, toes towards positive d.
  // The centre of the outer pad is above the heel on a right foot.
  // Shade from the depth gradient so no lighting turns with the visitor.
  const pressure=uniforms.imprint?.value.image;
  let samples;
  if(pressure){
    const c=document.createElement('canvas');c.width=144;c.height=288;
    const ctx=c.getContext('2d');
    ctx.drawImage(pressure,0,0,144,288);
    samples=ctx.getImageData(0,0,144,288).data;
  }
  function field(x,y){
    if(!samples)return 0;
    const i=Math.floor((.491+x/.158)*144),j=Math.floor((.504-y/.317)*288);
    if(i<0||i>=144||j<0||j>=288)return 0;
    const load=samples[4*(i+j*144)]/255;
    const hardness=.92+.22*Math.cos(23*y-2.56);
    return Math.min(1.2,Math.max(0,load-.018)*1.32*hardness);
  }
  const data=new Uint8Array(144*288*4);
  for(let j=0;j<288;j++)for(let i=0;i<144;i++){
    const x=(i+.5-72)/800,y=(j+.5-144)/800;
    const h=field(x,y),l=field(x-.006,y),r=field(x+.006,y),t=field(x,y+.006),b=field(x,y-.006);
    const n=4*(j*144+i);
    data[n]=205*h;data[n+1]=128+104*(r-l);data[n+2]=128+104*(t-b);
    data[n+3]=Math.min(255,(r+l+b+t)*98)*Math.max(0,1-2*h);
  }
  const sole=new T.DataTexture(data,144,288,T.RGBAFormat);
  sole.minFilter=T.LinearMipmapLinearFilter;sole.magFilter=T.LinearFilter;
  sole.generateMipmaps=true;sole.needsUpdate=true;uniforms.sole={value:sole};
  let side=1,travel=.22,wasMoving=false,settle=0,changed=false,lastWash=0;
  const strideLength=.648;
  function stride(x,d,dx,dd,facing=Math.atan2(dx,dd)){
    const distance=Math.hypot(dx,dd);
    if(distance<.00001)return;
    wasMoving=true;travel+=distance;
    if(travel<strideLength)return;
    // The heel travels backwards when backing up. It does not turn
    // around. Foot placement follows the path, toe direction follows
    // the body, and a diagonal step turns the foot slightly outward.
    const alongX=dx/distance,alongD=dd/distance;
    const lateral=alongX*Math.cos(facing)-alongD*Math.sin(facing);
    const yaw=facing+.21*lateral;
    const spacing=.104-.021*Math.abs(lateral);
    // Interpolate the contact along the segment, so step spacing is
    // independent of frame rate and the short substeps used for collision.
    while(travel>=strideLength){
      travel-=strideLength;
      const u=x+side*spacing*Math.cos(yaw)+(.126-travel)*alongX;
      const v=d-side*spacing*Math.sin(yaw)+(.126-travel)*alongD;
      const run=v-shore(u);
      if(run<2.3){
        footprints.push({x:u,d:v,yaw:yaw+side*.076,side,run,pressure:1});
        if(footprints.length>700)footprints.shift();
        changed=true;
      }
      side*=-1;
    }
  }
  function paint(){
    cells.fill(0);
    for(const {x,d,yaw,pressure,side} of footprints){
      const i=Math.floor((x+24)*5),j=Math.floor((d+14)*5);
      for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
        if(a<0||a>=columns||b<0||b>=rows)continue;
        const k=4*(a+columns*b),u=(a+.5)/5-24,v=(b+.5)/5-14;
        if(cells[k+3]!==0&&(u-cells[k])**2+(v-cells[k+1])**2<(u-x)**2+(v-d)**2)continue;
        cells[k]=x;cells[k+1]=d;cells[k+2]=yaw;cells[k+3]=side*pressure;
      }
    }
    trail.needsUpdate=true;changed=false;
  }
  function update(time,dt,run,motion){
    if(time-lastWash>.13){
      const delta=time-lastWash;lastWash=time;
      for(let i=footprints.length-1;i>=0;i--){
        const f=footprints[i];
        if(f.run<-7.9)continue;
        const cover=surface(f.x,f.d)-ground(f.x,f.d);
        if(cover<.006)continue;
        f.pressure-=delta*Math.min(1.64,.54+cover*8);changed=true;
        if(f.pressure<=0)footprints.splice(i,1);
      }
    }
    if(changed)paint();
    const amount=(.5+.5*Math.cos(Math.PI*2*travel/strideLength))*.023;
    const target=motion&&wasMoving?(.022+amount)*Math.min(1,Math.max(0,(run+15)/10)):0;
    settle+=(target-settle)*(1-Math.exp(-dt*12));wasMoving=false;
    return settle;
  }
  return {update,stride,dispose(){sole.dispose();trail.dispose()}};
};

// A small school swims below the moving surface. A separate colour pass
// lets the water refract the fish and obscure them with the breaking foam.
window.makeShoal=function(T,renderer,camera,uniforms,shore,mobile){
  const target=new T.WebGLRenderTarget(mobile?560:864,mobile?384:576);
  uniforms.shoal={value:target.texture};
  const scene=new T.Scene(),groups=[],clear=new T.Color();
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      varying vec3 detail;
      uniform float clock;
      void main(){
        vec3 p=position;
        float yaw=clock*16.+modelMatrix[3].x*3.;
        float wave=sin(yaw-p.z*25.);
        p.x+=wave*.019*smoothstep(-.026,.102,p.z);
        detail=vec3(position.y,position.z,normal.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 detail;
      uniform sampler2D silver;
      void main(){
        float side=1.-abs(detail.z);
        float u=.012+.976*(detail.y+.094)/.199;
        float v=.487-clamp(detail.x*7.8,-.204,.187);
        vec3 scale=texture2D(silver,vec2(u,v)).rgb;
        vec3 c=mix(vec3(.052,.123,.15),vec3(.46,.62,.67),side);
        c=mix(c,c*(.28+.94*scale),.78);
        float sparkle=exp(-pow(abs(side-.49)*6.,2.));
        c+=vec3(.18,.19,.155)*sparkle;
        if(detail.y>.064)c*=.69;
        float eye=length(vec2(detail.x-.003,detail.y+.079));
        c=mix(c,vec3(.021,.032,.04),1.-smoothstep(.0019,.0039,eye));
        gl_FragColor=vec4(c,1.);
      }`});
  const geo=new T.BufferGeometry(),pos=[],uv=[],idx=[];
  // head to forked tail, with the caudal fin carried vertically
  const sections=[[-.094,.003,.004],[-.078,.013,.015],[-.049,.017,.025],[-.012,.016,.024],[.042,.009,.012],[.067,.004,.006],[.083,.003,.019],[.105,.001,.032]];
  sections.forEach(([z,x,y],j)=>{
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      pos.push(x*Math.cos(a),y*Math.sin(a),z+(j===7?.019*(Math.abs(Math.sin(a))-1):0));
      uv.push(i/12,j/7);
      const k=12*j+i,l=12*j+(i+1)%12;
      if(j)idx.push(k-12,k,l,l,l-12,k-12);
    }
  });
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  for(let i=0;i<9;i++)for(let j=0;j<5;j++){
    const fish=new T.Mesh(geo,mat);
    fish.scale.setScalar(.81+.39*Math.sin(i*19+j*4)**2);
    scene.add(fish);groups.push({fish,i,j});
  }
  // Prepare the shoal program before a pan first reveals the fish.
  // Its normal pass clears this texture before any surf draw.
  const priorTarget=renderer.getRenderTarget()
  const sample=groups[0].fish
  try{
    sample.frustumCulled=false
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
  }finally{
    sample.frustumCulled=true
    renderer.setRenderTarget(priorTarget)
  }
  function draw(){
    const t=uniforms.clock.value;
    let anyVisible=false;
    for(const {fish,i,j} of groups){
      const a=t*.54+i*4.2+.26*j, b=t*.91+i*2.3+j*.58;
      const x=-18.1+i*4.6+1.46*Math.sin(a)+.13*Math.sin(b*2)+.14*j;
      const run=3.49+.45*Math.cos(a)+.57*Math.sin(b)+.48*Math.sin(j*16);
      const d=shore(x)+run;
      // The bottom slopes away under the run-up. Keep fish just over
      // the bottom in a trough. The swash shader hides them in thin water.
      const y=-.045*run+Math.min(.087,.016*run+.011+.008*Math.sin(b));
      fish.position.set(x,y,-d);
      const vx=.7884*Math.cos(a)+.2366*Math.cos(2*b);
      const vd=-.243*Math.sin(a)+.5187*Math.cos(b)+vx*(shore(x+.01)-shore(x-.01))*50;
      fish.rotation.y=-Math.atan2(vx,vd);
      fish.rotation.z=.26*Math.sin(t*4.2+i);
      fish.visible=fish.position.distanceToSquared(camera.position)<81;
      if(fish.visible)anyVisible=true;
    }
    const alpha=renderer.getClearAlpha();renderer.getClearColor(clear);
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(target);
    if(anyVisible)renderer.render(scene,camera);
    else renderer.clear();
    renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha);
  }
  return {draw,dispose(){geo.dispose();mat.dispose();target.dispose()}};
};
