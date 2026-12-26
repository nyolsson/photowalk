'use strict';
// One travelling crest drives the water, wet rock line and detached spray.
window.keyholeSwell=`
  float phase(vec2 p){
    return .638*(p.y+.202*p.x)+clock*1.046+.48*sin(.69*p.x+.24*clock)+.22*sin(1.5*p.x+.57*p.y);
  }
  float impact(vec2 p){
    float a=phase(p)+.46*sin(.32*p.y-.25*p.x+.54*clock);
    return pow(sat(.5+.5*sin(a)),3.);
  }
  float channel(vec2 p){
    return smoothstep(34.,41.,p.y)*(1.-smoothstep(51.,60.,p.y))*
      (1.-smoothstep(1.51,3.85,abs(p.x-.43)));
  }
  // The exposed cliff takes the breaker first. Inside the slot it splits
  // into shorter reflected ripples and runs partway up the wet rock.
  float runup(vec2 p){
    float a=phase(p);
    float ripples=.06*sin(2.18*a+3.17*p.x)+.027*sin(7.1*p.y-4.83*p.x-2.65*clock);
    return (.087+.48*impact(p))*(1.-.42*channel(p))+ripples;
  }
`;
window.keyholeWash=window.keyholeSwell+`
  uniform sampler2D spindrift;
  vec3 washOverRock(vec3 rock){
    if(P.y>1.38)return rock;
    vec2 p=vec2(P.x,-P.z);
    float hit=impact(p);
    float edge=n(p*vec2(5.,2.)+clock*.31);
    vec2 uv=vec2(.51*P.x-.28*P.z,.93*P.y-.25*clock);
    vec2 spray=texture2D(grain,uv*.014).rg-.5;
    float froth=texture2D(spindrift,uv+.096*spray).r;
    float swell=runup(p)+.19*(edge-.5)+.071*sin(2.*phase(p)+3.*edge);
    float wet=1.-smoothstep(.0,.30,P.y-swell);
    float foam=1.-smoothstep(-.11,.38,P.y-swell+.32*(.51-froth));
    float lit=exp(-sq((p.x-.15)/2.56));
    vec3 c=mix(vec3(.55,.57,.72),vec3(1.,.739,.445),lit);
    c*=.77+.58*froth;
    rock=mix(rock,rock*.71+vec3(.09,.087,.12),wet);
    float surge=channel(p);
    c=mix(c,vec3(1.,.741,.33)*(.68+.58*froth),surge);
    return mix(rock,c,sat(foam*(.26+.25*hit+.62*froth+.17*surge)));
  }
`;
// The beach is one indexed grid, including the water out to the horizon.
// Cull blocks of cells, keeping shared edges and the original draw order.
function beachVisibility(T,geometry,nx,ny){
  const {position,uv}=geometry.attributes;
  const size=16, blocks=[], point=new T.Vector3();
  for(let y=0;y<ny;y+=size){
    const end=Math.min(ny,y+size);
    for(let x=0;x<nx;x+=size){
      const right=Math.min(nx,x+size),box=new T.Box3();
      let run=-Infinity;
      for(let j=y;j<=end;j++)for(let i=x;i<=right;i++){
        const k=j*(nx+1)+i;
        point.fromBufferAttribute(position,k);
        point.y=Math.max(0,point.y);
        box.expandByPoint(point);
        run=Math.max(run,uv.getX(k));
      }
      // Include horizontal chop, the breaking lip and vertical run-up.
      // Through run=8 the longest swell has zero weight. Offshore the
      // largest band peaks below 5 m over the 300 s loop on both grids.
      // Recheck these margins if the spectrum or displacement changes.
      box.expandByScalar(run<=8?4:10);
      blocks.push({box,first:y*nx+x,last:(end-1)*nx+right});
    }
  }
  // Trim only the ends of the row-major mesh. One contiguous range lets
  // the GPU keep the original index buffer through every camera turn.
  return function update(frustum){
    let first=nx*ny,last=0;
    for(const block of blocks)if(frustum.intersectsBox(block.box)){
      first=Math.min(first,block.first);
      last=Math.max(last,block.last);
    }
    geometry.setDrawRange(first*6,Math.max(0,last-first)*6);
  };
}
// Project a second view from below sea level into the moving swash.
// The same local depth field drives water, returning foam and footfalls.
window.createTide=async function({checkpoint,signal,T,scene,renderer,camera,uniforms,shader,grid,ground,shore,mobile,stones,shadows,waterline,detailGLSL}){
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(mobile?640:960,mobile?360:540);
  const reflection=new T.Matrix4();
  uniforms.reflection={value:reflection};
  uniforms.reflected={value:target.texture};
  // A compact distance map for the eddies and shadows at the foot of
  // each intertidal stone. It never follows the viewer or the incoming swell.
  const size=768, contacts=new Uint8Array(size*size*4).fill(255);
  for(const [x,d,w,h] of stones){
    const cx=(x+48)*8,cy=(d+36)*8,r=(w+1.25)*8;
    for(let j=Math.max(0,Math.floor(cy-r));j<=Math.min(size-1,cy+r);j++)
      for(let i=Math.max(0,Math.floor(cx-r));i<=Math.min(size-1,cx+r);i++){
        const dist=Math.hypot(i+.5-cx,(j+.5-cy)*1.2)/8-w;
        const k=(i+size*j)*4;
        contacts[k]=Math.min(contacts[k],Math.max(0,dist*226/Math.min(1,.075+2.1*w)+35));
      }
    // Soft cast shadow in the fourth channel. Project each exposed
    // height inland. Distinct from the circular contact under the stone.
    if(w<.037||ground(x,d)<.03)continue;
    const reach=Math.min(2.4,2.08*h)*8,span=w*9.2+reach+2;
    for(let j=Math.max(0,Math.floor(cy-span));j<=Math.min(size-1,cy+span);j++)
      for(let i=Math.max(0,Math.floor(cx-span));i<=Math.min(size-1,cx+span);i++){
        const dx=i+.5-cx,dd=j+.5-cy;
        const u=Math.max(0,Math.min(reach,-.319*dx-.948*dd));
        const distance=Math.hypot(dx+.319*u,dd+.948*u);
        const outline=distance/(w*7.86+.6+.18*u);
        const shadow=Math.min(1,Math.max(0,1.65-outline*1.4))*(1-.67*u/reach)*Math.min(1,w*7);
        const k=4*(i+size*j)+3;
        contacts[k]=Math.min(contacts[k],255*(1-shadow));
      }
  }
  // The second channel covers 192 m to include the cliffs and rubble.
  for(const [x,d,r] of shadows){
    const cx=(x+96)*4,cy=(d+96)*4,span=4*r+4;
    for(let j=Math.max(0,Math.floor(cy-span));j<=Math.min(size-1,cy+span);j++)
      for(let i=Math.max(0,Math.floor(cx-span));i<=Math.min(size-1,cx+span);i++){
        const k=4*(i+size*j)+1;
        const a=Math.hypot(i+.5-cx,j+.5-cy)/span;
        contacts[k]=Math.min(contacts[k],a*a*255);
      }
  }
  // Distance to the actual piers, the walls inside the opening and the
  // hidden spur. Foam wraps around their bases even in an oblique view.
  for(const [x,,d] of waterline){
    const cx=(x+48)*8,cy=(d+36)*8;
    for(let j=Math.max(0,Math.floor(cy-30));j<=Math.min(size-1,cy+30);j++)
      for(let i=Math.max(0,Math.floor(cx-30));i<=Math.min(size-1,cx+30);i++){
        const k=4*(i+size*j)+2;
        const r2=(i+.5-cx)**2+(j+.5-cy)**2;
        contacts[k]=Math.min(contacts[k],255*r2/900);
      }
  }
  const rocks=new T.DataTexture(contacts,size,size,T.RGBAFormat);
  rocks.minFilter=rocks.magFilter=T.LinearFilter;rocks.needsUpdate=true;
  uniforms.contacts={value:rocks};
  // A close can arrive while the ocean owns render targets but the coast
  // is still yielding between rows of the water grid.
  let surf,ocean,film,debris,fish,disposed=false;
  function dispose(){
    if(disposed)return;
    disposed=true;
    signal?.removeEventListener('abort',dispose);
    target.dispose();rocks.dispose();ocean?.dispose();fish?.dispose();surf?.dispose();film?.dispose();debris?.dispose();
  }
  signal?.addEventListener('abort',dispose,{once:true});
  await checkpoint();
  surf=makeSurf({T,shore,ground,stones,mobile});
  ocean=createKeyholeOcean(renderer,uniforms,mobile);
  uniforms.surfState={value:surf.texture};
  // Swash leaves three distinct traces. The leading foam breaks apart
  // within a second, the smooth film drains, then wet sand slowly dries.
  const {data,width,height}=surf.texture.image;
  const stains=new Uint8Array(data.length);
  const bed=new Float32Array(width*Math.round(height*.55));
  for(let k=0;k<bed.length;k++){
    const x=(k%width+.5)*64/width-32;
    bed[k]=ground(x,shore(x)+(Math.floor(k/width)+.5)*24/height-8);
  }
  film=new T.DataTexture(stains,width,height,T.RGBAFormat);
  film.minFilter=film.magFilter=T.LinearFilter;
  uniforms.residue={value:film};
  let pending=.12,seaTime=0;
  await checkpoint();
  ocean.advance(0);
  function advance(dt){
    seaTime+=dt;
    surf.advance(dt);pending+=dt;
    if(pending<.049)return;
    for(let k=0;k<bed.length;k++){
      const p=4*k, depth=data[p]/127.5-1-bed[k];
      const wet=depth>.003;
      const rush=Math.min(1,Math.max(0,(128-data[p+3])*.042));
      const front=wet&&depth<.054&&rush>.04;
      stains[p]=wet?255:Math.max(0,stains[p]-pending*9);
      stains[p+1]=Math.max(0,stains[p+1]-pending*172,wet?data[p+1]:0);
      stains[p+2]=wet?255:Math.max(0,stains[p+2]-pending*65);
      stains[p+3]=Math.max(0,stains[p+3]-pending*159,front?244*rush:0);
    }
    film.needsUpdate=true;pending=0;
  }
  advance(0);
  // Anchor the small strands of kelp and bleached wood to the sand itself.
  // One lookup per patch keeps them in place as the wet line moves over it.
  function tideLine(){
    const cols=288,rows=224,field=new Float32Array(cols*rows*4);
    let seed=350360;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    function leave(x,d,kind,length,heading){
      const u=(x+36)*4,v=(d+36)*4,r=3*length;
      const x0=Math.floor(u-r),x1=Math.floor(u+r),y0=Math.floor(v-r),y1=Math.floor(v+r);
      if(x0<0||x1>=cols||y0<0||y1>=rows||d>shore(x)-3.8)return;
      for(let y=y0;y<=y1;y++)for(let i=x0;i<=x1;i++)
        if(field[4*(i+y*cols)+3])return;
      const item=[x,d,heading,kind+length];
      for(let y=y0;y<=y1;y++)for(let i=x0;i<=x1;i++)
        field.set(item,4*(i+y*cols));
    }
    leave(.7,9.1,2,.221,.094);leave(-3.47,10.8,4,.177,-.21);
    leave(2.6,7,1,.173,-.4);leave(-.21,7.53,5,.145,.052);
    // The last long surge forms an interrupted line with short, tangled
    // groups. A handful of pieces catch on the inland stones.
    for(let k=0;k<51;k++){
      const cx=62*random()-30,cd=shore(cx)-6.9+.59*Math.sin(cx*.67);
      for(let i=0;i<1+k%4;i++){
        const x=cx+2.6*(random()-.5),d=cd+1.47*(random()-.5);
        leave(x,d,Math.floor(6*random()),.086+(.145+.23*Math.min(1,Math.abs(x)*.088))*random()**2,
          -.25+(random()-.5)*1.8+Math.PI*(i%2));
      }
    }
    for(let i=0;i<121;i++){
      const x=62*random()-29,d=7-31*random();
      if(Math.hypot(x,d)>3.1)leave(x,d,Math.floor(6*random()),.112+.263*random()**3,6.28*random());
    }
    for(const [x,d,w] of stones){
      if(w<.27||d>shore(x)-5||Math.abs(x)<6)continue;
      const a=6.28*random(),r=w+.19+.51*random();
      leave(x+Math.sin(a)*r,d+Math.cos(a)*r,Math.floor(6*random()),.195+.34*random(),a);
    }
    const map=new T.DataTexture(field,cols,rows,T.RGBAFormat,T.FloatType);
    map.needsUpdate=true;
    return map;
  }
  debris=tideLine();
  uniforms.debris={value:debris};
  fish=makeShoal(T,renderer,camera,uniforms,shore,mobile);
  const common=window.keyholeSwell+`
    varying float depth,crest,run,fold;
    varying vec2 seaUV;
    varying vec3 baseWave;
    uniform float spectral,oceanSize;
    vec2 oceanUV(vec2 q,float band){
      return vec2(q.x,.25*(band+(fract(q.y)*oceanSize+8.)/(oceanSize+16.)));
    }
    varying vec4 mirrorCoord,screen;
    uniform mat4 reflection;
    uniform sampler2D surfState;
    uniform sampler2D contacts;
    vec3 wetContacts(vec2 p){
      vec2 uv=(p+vec2(48.,36.))/96.;
      vec2 edge=min(uv,1.-uv);
      return mix(vec3(1.),texture2D(contacts,uv).rgb,smoothstep(.0,.017,min(edge.x,edge.y)));
    }
    vec2 surfUV(float x,float r){return (vec2(x,r)+vec2(32.,8.))/vec2(64.,24.);}
    float simulated(float x,float r){
      return (1.-smoothstep(27.,31.8,abs(x)))*smoothstep(-8.,-7.,r)*(1.-smoothstep(11.,16.,r));
    }
  `;
  const vertex=common+`
    uniform sampler2D waves;
    // The long swell meets the finite-volume grid at run=16 m. Integrate
    // 1/sqrt(g h) over the outer beach slope to slow it as it comes in.
    float offshore(vec2 p,float r){
      float t=clock+4.2+3.01016*(sqrt(max(1.,r))-4.);
      float a=.677*t+.063*p.x+.35*sin(.19*p.x-.33*t);
      float train=.219*cos(a)+.105*cos(.407*t-.117*p.x)+.054*cos(2.*a+.22);
      return (-.033+train*(1.-.19*min(1.,abs(p.x)/24.)))*(1.-smoothstep(18.,38.,r));
    }
    void main(){
      vec2 p=vec2(position.x,-position.z);
      run=uv.x;
      float phaseA=phase(p);
      float amp=smoothstep(.1,7.1,run);
      float local=simulated(p.x,run);
      vec4 solution=texture2D(surfState,surfUV(p.x,run));
      float water=solution.r*2.-1.;
      crest=solution.g;
      float surfZone=smoothstep(13.,20.,run)*(1.-smoothstep(24.,41.,run));
      float breaker=0.;
      if(local<1.){
      float bend=.46*sin(.32*p.y-.25*p.x+.54*clock);
      float a=phaseA+bend;
      float group=.76+.26*sin(.203*p.x+.377*clock+.16*run);
      breaker=pow(sat(.5+.5*sin(a)),4.)*group;
      float height=sin(a)+.47*sin(1.51*phaseA-.83*p.x+clock*.5)+.23*sin(4.17*phaseA+.22*p.x);
      float wash=.10*sin(clock*1.046+.24*p.x+.21*run)+.056*sin(.57*clock-.23*p.x)+.014*sin(p.x*2.3+clock*.74);
      float extension=offshore(p,run);
      float lift=(.085*height+.187*breaker)*mix(1.,.19+.81*surfZone,spectral);
      water=mix(wash,extension+lift,amp);
      water=max(water,.45*position.y-.008);
      water=mix(water,solution.r*2.-1.,local);
      crest=mix(breaker,solution.g,local);}
      float ledge=wetContacts(p).b;
      float swell=(1.-smoothstep(.0,.42,ledge))*(.88+.12*sin(p.x*6.+p.y*3.));
      float slot=channel(p);
      water+=swell*(.057+.24*crest+.061*sin(2.13*phaseA+p.x*3.2));
      water=mix(water,water*.44+runup(p)*.49,slot);
      // Attenuate the largest components first. Inside the solver only
      // residual chop rides on the free surface. Never displace dry sand.
      float distant=1.-smoothstep(92.,265.,length(p));
      water*=distant;
      float wet=smoothstep(.018,.17,water-position.y);
      seaUV=position.xz;
      baseWave=vec3(p.x,water,-p.y);
      vec4 swell0=texture2D(waves,oceanUV(seaUV/600.,0.));
      vec4 swell1=texture2D(waves,oceanUV(seaUV/85.,1.));
      vec4 swell2=texture2D(waves,oceanUV(seaUV/12.,2.));
      float outer=smoothstep(8.,24.,run);
      vec3 motion=swell0.xyz*outer*(.22+.6*smoothstep(22.,69.,run))+
        swell1.xyz*(.065+.72*outer)+swell2.xyz*(.35+.51*amp);
      motion*=wet*distant*spectral*(1.-.43*slot);
      fold=spectral*sat(1.06-min(swell0.w,min(swell1.w,swell2.w)))*wet;
      // Push the foaming lip ahead of the crest, then let it slump.
      motion.z+=.18*surfZone*breaker*wet;
      depth=water+motion.y-position.y;
      P=vec3(p.x+motion.x,max(position.y,water+motion.y),-p.y+motion.z);
      if(run< -10.){
        float loose=(1.-smoothstep(-25.,-10.,run))*(1.-smoothstep(26.,38.,length(p)));
        float swell=.084*(n(p*.94)-.5)+.049*(n(p*1.81)-.5)+.026*(n(p*3.76)-.5);
        P.y+=swell*loose;
      }
      mirrorCoord=reflection*vec4(P.x,0.,P.z,1.);
      st=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);screen=gl_Position;
    }`;
  const fragment=common+detailGLSL+`
    uniform sampler2D spindrift,reflected,grit,trail,sole,shoal,residue;
    uniform sampler2D slopes,debris,wrack;
    vec3 tideLine(vec2 p,vec3 sandColor,float dist,float pixel){
      if(dist>=31.||run>=-3.||abs(p.x)>36.||p.y< -36.||p.y>20.)return sandColor;
      vec4 piece=texture2D(debris,(p+36.)/vec2(72.,56.));
      if(piece.w<.001)return sandColor;
      float kind=floor(piece.w),width=fract(piece.w);
      vec2 axis=vec2(cos(piece.z),sin(piece.z));
      mat2 rotate=mat2(axis.x,-axis.y,axis.y,axis.x);
      vec2 q=rotate*(p-piece.xy)/width;
      float rim=max(abs(q.x),abs(q.y));
      if(rim>.5)return sandColor;
      vec2 atlas=vec2(mod(kind,3.),floor(kind/3.))+.5;
      vec2 uv=(atlas+clamp(q,-.474,.474))/vec2(3.,2.);
      float mip=clamp(log2(384.*pixel/width),.0,4.5);
      vec4 strand=textureLod(wrack,uv,mip);
      vec2 lee=(atlas+clamp(q+rotate*vec2(.009,.027),-.461,.461))/vec2(3.,2.);
      float shade=textureLod(wrack,lee,min(mip+.9,4.8)).a;
      float fade=(1.-smoothstep(.44,.5,rim))*(1.-smoothstep(21.,31.,dist));
      vec3 color=strand.rgb*vec3(.53,.453,.437)+vec3(.028,.019,.029);
      return mix(sandColor*(1.-.42*shade*fade),color,.93*strand.a*fade);
    }
    vec4 waveSlope(vec2 q,float band){
      vec2 dx=dFdx(q),dy=dFdy(q);
      float span=max(length(dx),length(dy))*oceanSize;
      vec2 scale=vec2(1.,.25*oceanSize/(oceanSize+16.))*min(1.,5./max(.001,span));
      vec4 g=textureGrad(slopes,oceanUV(q,band),dx*scale,dy*scale);
      g.xy*=1.-smoothstep(6.,24.,span);
      return g;
    }
    // Mean and second moments of a filtered band. Sub-pixel waves
    // broaden the sun glint instead of vanishing or becoming sparkles.
    vec3 gradientMoments(vec4 g,float strength){
      vec2 variance=max(vec2(0.),g.zw-g.xy*g.xy);
      return vec3(g.xy*strength,(variance.x+variance.y)*strength*strength);
    }
    // Following threejs-water, compare the footprint of the same bundle
    // of rays on the seabed before/after refraction. Use signed areas to
    // retain shear, then bound the focus at a caustic fold.
    float area(vec2 q){
      vec2 u=dFdx(q),v=dFdy(q);
      return abs(u.x*v.y-u.y*v.x);
    }
    float focusing(vec3 normal,float h){
      vec3 flatRay=refract(-sunRay(),vec3(0.,1.,0.),.75019);
      vec3 bentRay=refract(-sunRay(),normal,.75019);
      vec2 refPoint=P.xz+flatRay.xz*(h/max(.33,-flatRay.y));
      vec2 samplePoint=P.xz+bentRay.xz*(h/max(.33,-bentRay.y));
      float a=area(refPoint),b=area(samplePoint);
      return min(4.5,(a+1e-9)/(b+1e-9));
    }
    void main(){
      vec2 p=vec2(P.x,-P.z);
      vec3 ray=normalize(P-cameraPosition);
      float dist=length(cameraPosition-P);
      float beachPixel=max(length(dFdx(p)),length(dFdy(p)));
      float farSea=smoothstep(42.,147.,dist);
      vec3 contact=wetContacts(p);
      float nearRock=1.-contact.r;
      float local=simulated(p.x,run);
      vec2 cell=surfUV(p.x,run);
      vec4 flowState=local>0.?texture2D(surfState,cell):vec4(0.);
      vec2 current=(flowState.ba*8.-4.016)*local;
      vec4 trace=local>0.?texture2D(residue,cell)*local:vec4(0.);
      float beach=n(p*1.53)+.35*n(p*6.3)+.21*n(p*12.);
      float draining=smoothstep(-.11,.59,current.y+.22*current.x);
      float laceNoise=n(p*4.5+clock*vec2(.27,-.51));
      float edge=depth+(beach-.77)*.017+.006*(laceNoise-.5);
      float wet=max(trace.r,smoothstep(-5.9,-1.3,run+.76*beach)*.55);
      float polish=smoothstep(.04,.96,trace.b);
      float caustic=sunlit(P);
      float bloom=exp(-sq((p.x-beamX(p.y))/1.82));
      vec3 light=vec3(1.,.446,.082);
      vec3 glow=light*(.92*caustic+.111*bloom)*smoothstep(-5.,12.,p.y);
      vec3 earth=vec3(0.);
      vec2 uv=mirrorCoord.xy/(2.*max(.01,mirrorCoord.w))+.5;
      if(edge<.154){
        // Wind-scoured ridges, grain and smooth tidal sand share one
        // texture. Only the loose upper beach holds large hollows.
        float dry=1.-smoothstep(-27.,-8.,run);
        vec2 g=p+vec2(.26*n(p*.5),.18*n(p.yx*.44));
        vec2 windswept=vec2(.72*p.x-.69*p.y,.69*p.x+.72*p.y);
        float scuffs=texture2D(grit,g*.29).g-.566;
        float ridge=texture2D(grit,windswept*.146+.011*beach).g-.566;
        float sand1=texture2D(grit,g*.47).b-.497;
        float sand2=texture2D(grit,vec2(.86*p.x-.52*p.y,.52*p.x+.86*p.y)*.861).b-.497;
        float speckle=texture2D(grain,p*1.14).b-.5;
        float grainy=(.318*scuffs+.29*sand1+.284*ridge)*dry+.43*sand2+.052*speckle;
        if(run< -7.){
          vec2 groundUV=vec2(.939*g.x-.343*g.y,-.343*g.x-.939*g.y);
          vec3 drifts=details(grit,groundUV*.371,vec3(.448,.566,.497));
          float hollow=1.-smoothstep(-22.,-8.6,run+1.6*(beach-.74));
          float loose=.35+.71*n(p*.53)+.26*n(p*.89)+.12*drifts.g;
          grainy+=hollow*loose*(.786*drifts.r+.082*drifts.g);
        }
        float skyView=smoothstep(-.6,.48,ray.y);
        float scatter=.51+.29*sin(.172*p.y+.066*p.x)+.19*(n(p*.21)-.4);
        earth=mix(vec3(.207,.161,.176),vec3(.62,.51,.49),skyView+.182*scatter+.42*dry);
        earth+=vec3(.043,.03,.025)*(beach-.8)+grainy*(1.-.59*wet-.19*polish);
        earth*=.89+.11*smoothstep(1.,10.,p.y);
        earth+=vec3(.151,.091,.067)*smoothstep(6.,29.,abs(p.x));
        earth=tideLine(p,earth,dist,beachPixel);
        earth*=mix(vec3(1.),vec3(.738,.702,.733),wet);
        earth=softLight(earth,glow*(.86+.12*grainy));
        float castShade=1.-texture2D(contacts,(p+vec2(48.,36.))/96.).a;
        castShade*=smoothstep(-36.,-34.,p.y)*(1.-smoothstep(45.,48.,abs(p.x)));
        earth*=1.-.34*nearRock*nearRock-.364*castShade;
        float bankShade=smoothstep(34.,56.,length(p)+3.*beach);
        float shade=1.-texture2D(contacts,(p+96.)/192.).g;
        float slope=dot(normalize(cross(dFdx(P),dFdy(P))),normalize(vec3(.38,.24,-1.)));
        float backshore=smoothstep(2.,21.,-p.y+.18*p.x);
        float drift=texture2D(grain,(p*vec2(.156,.29)+.56*beach)/256.).b;
        earth*=1.-bankShade*.15-shade*.41;
        earth+=backshore*(.064+.084*drift+.085*(slope-.23))*vec3(1.,.71,.57);
        earth+=dry*(.083*drift-.048);
        earth+=vec3(.043,.032,.023)*bankShade*(scuffs+grainy);
        float fleck=texture2D(grain,g*.28).a;
        earth*=1.-.49*smoothstep(.865,.985,fleck)*smoothstep(.3,.87,beach);
        // Shade each depression after the grazing reflection so prints in
        // wet sand still read when the visitor turns back toward the light.
        if(wet>0.){
          vec2 rill=vec2(p.x+.18*p.y+.13*n(p*.65),p.y-.53*clock);
          float thread=n(rill*vec2(31.,4.7))-.5;
          vec3 sheen=texture2D(reflected,uv+vec2(sand1,scuffs)*.018+.006*thread*polish).rgb;
          float fresnel=sat(1.+ray.y);
          float coating=sat(.13*wet+polish*(.81+thread*.14));
          earth=mix(earth,sheen*.85+.034,coating*(.12+.84*fresnel));
          earth+=vec3(.071,.05,.043)*polish*(1.-fresnel)*(.76+.42*thread);
          float bubbles=texture2D(spindrift,p*.67+.038*scuffs).r;
          earth=mix(earth,vec3(.924,.891,.888),(.45*trace.g+.39*trace.a)*smoothstep(.34,.87,bubbles));
        }
        if(dist<22.){
          vec4 mark=texture2D(trail,(p+vec2(24.,14.))*5./vec2(256.,208.));
          if(abs(mark.w)>.0){
            vec2 right=vec2(cos(mark.z),-sin(mark.z))*sign(mark.w);
            vec2 fore=vec2(sin(mark.z),cos(mark.z));
            mat2 rot=mat2(right.x,fore.x,right.y,fore.y);
            vec2 stepUV=rot*(p-mark.xy)/vec2(.189,.367)+.5;
            stepUV+=vec2(sand2,sand1)*.021;
            vec4 printDepth=texture2D(sole,stepUV);
            stepUV+=rot*vec2(ray.x,-ray.z)*printDepth.r*.039;
            printDepth=texture2D(sole,stepUV);
            float pressure=abs(mark.w)*(1.-smoothstep(16.,22.,dist))*(1.-smoothstep(-.015,.02,edge));
            vec2 gradient=(printDepth.gb-.502)*pressure;
            float shade=dot(gradient,rot*vec2(.28,.94));
            earth*=1.-(.37+.058*wet)*pressure*printDepth.r;
            earth+=shade*vec3(.53,.425,.362)+printDepth.a*pressure*.085;
            earth+=printDepth.r*pressure*wet*vec3(.027,.032,.045);
          }
        }
      }
      if(edge<-.014){gl_FragColor=vec4(earth,1.);return;}
      // Advect the fine ripples obliquely over the larger shoreward waves.
      float t=clock;
      float a=phase(p);
      float roll=sin(a+.57*sin(.31*p.y-.26*p.x+.5*t));
      vec2 q=p+vec2(.08*sin(.47*p.y+t*.45),.25*sin(a-.3));
      vec2 chop=texture2D(grain,q*.032+vec2(.01,.013)*t).rg-.5;
      vec2 flow=p+vec2(.11*sin(.44*t+q.y*1.4),.145*sin(a+.23*t))+.026*chop;
      flow+=vec2(.083*t,.21*t+.24*roll)*(1.-local);
      // Two overlapping advections avoid resetting the foam when the
      // current reverses or sheets of water separate around a rock.
      float f0=fract(t*.61), f1=fract(t*.61+.5);
      vec2 advect0=flow-current*(f0-.5)*1.57,advect1=flow-current*(f1-.5)*1.57;
      float weight=abs(2.*f0-1.);
      float spirals=mix(texture2D(spindrift,advect0*.38).r,texture2D(spindrift,advect1*.38).r,weight);
      mat2 rotation=mat2(.55,-.82,.82,.55);
      float filaments=mix(texture2D(spindrift,rotation*advect0*.71).r,texture2D(spindrift,rotation*advect1*.71).r,weight);
      float detail=1.-smoothstep(1.6,9.,dist);
      float w=smoothstep(-.4,5.,run);
      float outer=smoothstep(8.,24.,run);
      float noiseV=texture2D(grain,flow*.049).b-.5;
      // Evaluate the spectra at the undisturbed patch coordinates, so
      // highlights turn over on the same face that displaced the mesh.
      vec2 micro=seaUV-vec2(current.x,-current.y)*.036;
      vec3 slope=gradientMoments(waveSlope(seaUV/600.,0.),outer*(.22+.6*smoothstep(22.,69.,run)));
      slope+=gradientMoments(waveSlope(seaUV/85.,1.),.065+.72*outer);
      slope+=gradientMoments(waveSlope(seaUV/12.,2.),.35+.51*w);
      slope+=gradientMoments(waveSlope(micro/2.1,3.),.46+.36*w);
      float wetEdge=smoothstep(.001,.10,edge);
      vec3 resolved=cross(dFdx(baseWave),dFdy(baseWave));
      vec2 baseSlope=-resolved.xz*sign(resolved.y)/max(abs(resolved.y),1e-8);
      vec2 weak=vec2(.082*sin(4.76*q.x+.61*q.y+3.52*t),.061*sin(5.81*q.y-.47*q.x+4.3*t))+.072*chop;
      vec2 grad=mix(weak,slope.xy,spectral)+clamp(baseSlope,vec2(-.35),vec2(.35));
      grad=grad*(.23+.77*wetEdge)+(.004+.018*nearRock+.015*crest)*chop;
      grad=clamp(grad,vec2(-.68),vec2(.68));
      vec3 normal=normalize(vec3(-grad.x,1.,-grad.y));
      vec3 view=-ray;
      float facing=sat(dot(normal,view));
      // A grazing ray cannot see the back of the next crest. Limit
      // flipped microfacets without flattening the steep front itself.
      normal=normalize(normal+max(.0,.017-dot(view,normal))*view);
      vec3 specularRay=reflect(ray,normal);
      vec3 transmittedRay=refract(ray,normal,.75019);
      float variance=min(.092,slope.z)*wetEdge;
      float raking=1.-sat(-ray.y*3.4);
      float fresnel=.02037+.97963*pow(1.-facing,5.);
      fresnel*=1.-.41*sqrt(variance);
      // Project the reflected direction into the mirrored view. At the
      // screen boundary blend to a sky/sea approximation instead of
      // stretching a row of edge pixels across a wave face.
      vec4 heading=reflection*vec4(specularRay,0.);
      vec2 bounce=heading.xy/max(.05,heading.w)*.5+.5;
      vec2 ripple=(bounce-uv);
      ripple=ripple/(1.+length(ripple)*2.8);
      vec2 reflectedUV=uv+ripple*(.25+.53*wetEdge)*(1.-.5*farSea);
      float outside=max(abs(reflectedUV.x-.5),abs(reflectedUV.y-.5));
      float visible=1.-smoothstep(.41,.525,outside);
      vec3 horizon=mix(vec3(.636,.584,.672),vec3(.974,.719,.618),.5-.5*specularRay.z);
      vec3 sky=mix(horizon,vec3(.491,.523,.651),smoothstep(.02,.59,specularRay.y));
      vec3 reflectionColor=texture2D(reflected,clamp(reflectedUV,.002,.998)).rgb;
      float horizonClip=smoothstep(-.085,.057,specularRay.y);
      vec3 reflectedLight=mix(sky,reflectionColor,visible);
      reflectedLight*=.59+.41*horizonClip;
      float roughness=(.52*spirals+.31*filaments+.22*noiseV-.36);
      // Subsurface colour changes with the distance the eye ray travels
      // through the water. Sunlit crests transmit green and warm light.
      float thickness=max(.0,edge)/max(.31,-transmittedRay.y);
      vec3 transmittance=exp(-vec3(3.67,2.36,2.12)*thickness);
      float back=sat(dot(ray,sunRay()));
      float curl=sat(.32*fold+.63*crest+.48*max(0.,-grad.y));
      vec3 deep=mix(vec3(.068,.156,.197),vec3(.202,.313,.387),.34+.62*raking);
      deep+=vec3(.024,.097,.084)*curl*(.48+.62*back);
      deep+=vec3(.085,.064,.027)*curl*caustic;
      vec3 seaColor=deep;
      float shallows=(1.-smoothstep(.36,.89,thickness))*smoothstep(.055,.54,-ray.y);
      if(shallows>.0){
        vec2 bottom=(P.xz+transmittedRay.xz*thickness)*vec2(1.,-1.);
        vec3 bed=vec3(.351,.35,.334)+.74*(texture2D(grit,bottom*.47).bbb-.497);
        bed+=vec3(.079,.067,.054)*(texture2D(grit,bottom*.29).g-.566);
        vec3 lightNormal=normalize(mix(vec3(0.,1.,0.),normal,.58));
        float focus=focusing(lightNormal,min(thickness,.52));
        float sparkle=(focus-.86)*smoothstep(.027,.16,thickness)*(.21+.79*caustic);
        bed+=vec3(.132,.112,.078)*sparkle;
        bed*=1.-nearRock*.58;
        seaColor=mix(deep,bed,transmittance*shallows);
      }
      // Blend the transmitted floor with a directional planar reflection.
      // Maps are display-referred. Blend energy, not sRGB code values.
      float reflectedWeight=mix(fresnel,.16+.61*fresnel,.41+.39*raking);
      seaColor=sqrt(max(vec3(.0),mix(seaColor*seaColor,reflectedLight*reflectedLight,reflectedWeight)));
      float glintWidth=.00046+.38*variance;
      float sunDist=1.-sat(dot(specularRay,sunRay()));
      float glint=exp(-sunDist/glintWidth)*(.0018/(.0018+glintWidth))*
        (.028+.972*caustic)*smoothstep(.0,.055,specularRay.y);
      seaColor+=glint*vec3(1.62,1.19,.62);
      // Foam first forms at the steepest folds of the surface. The
      // Jacobian in the FFT carries its recovery into the following trough.
      float surf=smoothstep(.19,3.32,run)*(1.-smoothstep(23.,44.,run));
      float scum=smoothstep(.27,.81,.38*beach+.39*spirals+.36*filaments);
      float breaker=smoothstep(.2,.79,crest+.26*fold+.22*roughness+.16*chop.x);
      float front=1.-smoothstep(.005,.108,edge);
      float laceField=smoothstep(.16,.78,spirals*.86+filaments*.44);
      float curlFoam=smoothstep(.44,.91,fold+.14*roughness);
      float swirls=laceField*mix(.39,1.,scum);
      float band=sat(.16+.58*breaker+.46*curlFoam+.44*nearRock+.14*beach+.12*roll);
      float f=sat(mix(.02,.31,breaker)*surf+swirls*(surf+.42*curlFoam+.53*nearRock)*band+
        .63*breaker*surf+.41*curlFoam);
      f*=1.-.67*farSea;
      float skylight=sat(.21+.84*reflectedLight.r+.46*caustic);
      vec3 pale=mix(vec3(.548,.58,.69),vec3(.934,.888,.886),skylight);
      pale+=.19*roughness+.084*breaker+.032*scum-.036;
      float bore=flowState.g;
      // On the way up, a fine rim leads a transparent sheet. On the
      // return the bubbles separate into streaks, exposing sand below.
      float sheet=local*(1.-smoothstep(.022,.152,edge));
      float trailAir=smoothstep(.14,.76,spirals+.34*filaments+.16*roll-.074);
      float remnants=sat(surf*(.36+.62*scum)*trailAir);
      f=max(f,remnants*.67);
      if(local>0.){
      float air=sat(.075+1.06*bore+.17*length(current)+.39*nearRock+.14*front);
      float suds=sat(.37*bore+air*(.14+laceField*.99+roughness*.24));
      float line=1.-smoothstep(.001,.012+.004*laceNoise,abs(edge-.003));
      float forward=smoothstep(.05,.96,-current.y);
      float tendrils=texture2D(spindrift,vec2(advect0.x*.99+advect0.y*.21,advect0.y*.32)).r;
      float strings=smoothstep(.32,.83,tendrils+.23*filaments);
      float frothLine=line*(.23+.6*forward+.24*trace.a+.17*laceNoise);
      float veil=(.46*laceField+.38*strings)*(.28*trace.g+.42*trace.a+.36*bore);
      float thinning=mix(1.,.31,draining);
      float sheetFoam=sat(frothLine+veil*thinning+.38*strings*trace.g*draining);
      suds=mix(suds,sheetFoam,sheet);
      // Broken fans stretch and separate for several seconds behind
      // each front. Leave streaks in the darker trough between sets.
      float froth=sat(surf*swirls*(.56+.64*bore+.33*nearRock+.45*breaker)+.31*surf*bore);
      froth=max(froth,surf*(.22+.66*trailAir)*(.21+.69*scum+.33*nearRock));
      f=mix(f,max(suds,froth*(1.-sheet)),local);}
      // Air remains after a breaker collapses. Stretch the bubbles with
      // the return current, retaining the thin transparent leading sheet.
      float broken=surf*sat(.09+.32*trailAir+.38*laceField+.24*nearRock+.21*breaker);
      f=max(f,broken*(1.-sheet)*(.68+.32*local));
      seaColor=mix(seaColor,mix(earth,reflectedLight,.18+.24*raking),sheet*.94);
      seaColor*=1.-.32*nearRock;
      pale=mix(pale,vec3(.69,.732,.803)+vec3(.15,.11,.09)*spirals+glint*.13,detail*.57);
      pale=mix(pale,vec3(.72,.721,.827)+.126*swirls,.32*surf*(1.-caustic));
      f*=1.-shallows*.45*smoothstep(.024,.11,edge);
      if(dist<9.&&run>.75&&run<6.5){
        vec2 screenUV=.5+.5*screen.xy/screen.w;
        vec4 minnow=texture2D(shoal,screenUV+ripple*.081);
        float shadow=texture2D(shoal,screenUV+ripple*.082+vec2(.006,.012)).a;
        float clarity=smoothstep(.05,.12,edge)*smoothstep(.16,.54,-ray.y);
        seaColor*=1.-.26*clarity*shadow;
        seaColor=mix(seaColor,minnow.rgb,clarity*minnow.a*.98);
      }
      seaColor=mix(seaColor,pale,f);
      float whitewater=1.-smoothstep(.0,.21+.31*crest+.22*spirals,contact.b);
      float churn=sat(.1+.74*laceField+.24*scum+.21*crest+.16*roughness);
      vec3 aerated=mix(vec3(.56,.6,.742),vec3(.96,.886,.916),sat(.68*churn+.49*crest));
      seaColor=mix(seaColor,aerated+roughness*.28,whitewater*churn);
      seaColor+=glint*vec3(.13,.122,.093);
      seaColor=softLight(seaColor,glow*(.51+roughness)*(1.-smoothstep(41.,57.,p.y)));
      vec3 haze=mix(horizon,vec3(1.,.844,.591),pow(back,6.));
      seaColor=mix(seaColor,haze,.67*farSea);
      gl_FragColor=vec4(mix(earth,seaColor,smoothstep(-.014,.02,edge)),1.);
    }`;
  const mat=shader(fragment,vertex);
  // More vertices where waves break. Extend the mesh to the horizon without
  // paying for the same tessellation under the distant cliffs.
  const spread=(x,centre)=>centre*x+Math.sign(x)*Math.pow(Math.max(0,Math.abs(x)-.74)/.26,3)*410;
  // Reserve the finest cells for the crests crossing the bright aperture.
  const refine=(t,r)=>t*(1-.52*Math.exp(-((t/r)**2)));
  const nx=mobile?230:364,ny=mobile?224:344;
  const surface=await grid(nx,ny,(u,v)=>{
    const x=refine(spread(2*u-1,52),6),d=40+refine(spread(2*v-1,57)-26,5.5);
    return [x,ground(x,d),d,d-shore(x),0];
  },mat);
  surface.renderOrder=3;
  const updateBeach=beachVisibility(T,surface.geometry,nx,ny);
  // Break the curved shoreline into conservative bounds, including the
  // highest run-up and the reflective film left behind it. Looking inland,
  // avoid a full second rendering of the cliffs and the open-ocean FFT.
  // Keep advancing the nearshore simulation so footprints still erode.
  const frustum=new T.Frustum(),project=new T.Matrix4(),waterBounds=[];
  for(let x=-480;x<480;x+=12){
    let edge=Infinity;
    for(let i=x;i<=x+12;i++)edge=Math.min(edge,shore(i)-10);
    waterBounds.push(new T.Box3(new T.Vector3(x-1,-4,-500),new T.Vector3(x+13,4,-edge)));
  }
  const previous=new T.Matrix4();
  let seesWater;
  let mirrorKey='';
  const lastMirror=new T.Matrix4();
  function draw(){
    project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(seesWater===undefined||!project.equals(previous)){
      previous.copy(project);
      frustum.setFromProjectionMatrix(project);
      updateBeach(frustum);
      seesWater=waterBounds.some(box=>frustum.intersectsBox(box));
    }
    if(!seesWater)return;
    ocean.advance(seaTime);seaTime=0;
    fish.draw();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrix.elements[9]*=-1;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    mirror.position.copy(camera.position);mirror.position.y*=-1;
    mirror.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ');
    mirror.updateMatrixWorld();
    reflection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    // Every reflection lookup starts on y=0, viewed from below.
    // The largest possible vertical deflection is .78/2.8 UV units.
    // Keep extra texels for filtering and never trim the final row.
    const m=mirror.projectionMatrix.elements
    const tilt=mirror.rotation.x
    const horizon=.5-.5*(m[9]+m[5]*Math.tan(tilt))
    const trim=mirror.position.y<-.1 && Math.abs(tilt)<1.4 && Math.abs(m[9])<.01
      ? Math.max(0,Math.min(target.height-4,Math.floor((horizon-.78/2.8)*target.height)-4)) : 0
    target.scissor.set(0,trim,target.width,target.height-trim)
    target.scissorTest=trim>0
    surface.visible=false;
    // Only retain opaque depth. Animated shading and transparent passes stay live.
    const key=[target.width,target.height,...Object.values(uniforms).map(u=>u.value?.isTexture&&!u.value.isRenderTargetTexture&&!u.value.isDataTexture?u.value.id+'@'+u.value.version:'')].join('/');
    const reuse=key===mirrorKey&&lastMirror.equals(reflection);
    mirrorKey=key;lastMirror.copy(reflection);
    const clearDepth=renderer.autoClearDepth;
    renderer.setRenderTarget(target);
    renderer.autoClearDepth=!reuse;
    try{renderer.render(scene,mirror)}finally{renderer.autoClearDepth=clearDepth}
    renderer.setRenderTarget(null);
    surface.visible=true;
  }
  return {draw,advance,height:surf.height,dispose};
};
