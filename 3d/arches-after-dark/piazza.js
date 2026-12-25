// Street coordinates are x to the right, d forward. The via descends
// gently into the level piazza before the path turns along the podium.
// Share this profile with the planting and retaining walls on both banks.
window.romeAvenue = function romeAvenue(T) {
  return new T.CatmullRomCurve3([
    [-21.5,0,72.4],[-24.2,.04,84],[-31.7,.15,107],[-43.6,.45,138],
    [-52,1,162],[-57.2,1.6,190],[-62.5,2.52,221],
    [-69.6,3.46,254],[-77,4.15,286],[-94,4.03,331]
  ].map(p=>new T.Vector3(...p))).getPoints(180);
};

window.romePiazza = function romePiazza(T,street,uniforms,ground,refresh) {
  'use strict';
  // Preserve the grove's original random sequence after retiring the tile canvas.
  let seed=679287160;
  const rand = () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Orthorectified, exposure-normalised R5 crops. Read them as scalar
  // fields (not sRGB) so seams, wear and highlights follow the same stone.
  const occlusion=document.createElement('canvas');
  occlusion.width=occlusion.height=1024;
  const shade=occlusion.getContext('2d');
  shade.fillStyle='#fff';
  shade.fillRect(0,0,1024,1024);
  shade.setTransform(4,0,0,-4,320,640);
  function shadow(x,d,w,l,opacity) {
    shade.save();
    shade.translate(x,d);
    shade.scale(w,l);
    const g=shade.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(0,0,0,'+opacity+')');
    g.addColorStop(.49,'rgba(0,0,0,'+opacity*.39+')');
    g.addColorStop(1,'rgba(0,0,0,0)');
    shade.fillStyle=g;
    shade.fillRect(-1,-1,2,2);
    shade.restore();
  }
  const streetMaps={...uniforms,loaded:{value:0},occlusion:{value:new T.CanvasTexture(occlusion)},
    basoli:{value:new T.Vector4(4.8,88.2,56.9,62.6)}};
  const loader=new T.TextureLoader();
  for(const key of ['setts','slabs','lane']) {
    const map=loader.load(window.romePavingMaps[key],()=>{
      streetMaps.loaded.value++;
      refresh?.();
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=6;
    streetMaps[key]={value:map};
  }
  const groundMat=new T.ShaderMaterial({
    uniforms:streetMaps,
    vertexShader:`
      uniform mat4 lensA;
      #ifdef BASALT
        attribute vec3 finish;
        varying vec3 stoneFinish,surfacePoint;
      #endif
      #ifdef AVENUE
        attribute vec3 finish;
        varying vec3 tint;
        varying vec2 laneLight;
      #endif
      varying vec4 clipA;
      varying vec2 p,eye,radial;
      void main(){
        #ifdef BASALT
          stoneFinish=finish;
          surfacePoint=position;
        #endif
        #ifdef AVENUE
          tint=finish;
          laneLight=uv;
        #endif
        vec4 world=modelMatrix*vec4(position,1.);
        clipA=lensA*world;
        p=vec2(position.x,-position.z);
        vec3 viewer=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
        eye=vec2(viewer.x,-viewer.z);
        radial=world.xz+vec2(0.,89.28);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 clipA;
      varying vec2 p,eye,radial;
      uniform sampler2D printA,setts,slabs,lane,occlusion;
      uniform vec4 basoli;
      #ifdef BASALT
        varying vec3 stoneFinish,surfacePoint;
      #endif
      #ifdef AVENUE
        varying vec3 tint;
        varying vec2 laneLight;
      #endif
      uniform float phase,departure,loaded;
      float pool(vec2 v){return exp(-dot(v,v));}
      float edge(vec2 centre,vec2 halfSize){
        return length(max(abs(p-centre)-halfSize,0.));
      }
      // Long, broken glints on polished high points. The reflected light
      // stays on the line from observer to fitting as the camera turns.
      float glint(vec2 source,float centre,float width){
        vec2 dir=source-eye;
        float span=max(1.,dot(dir,dir));
        float t=dot(p-eye,dir)/span;
        vec2 offset=p-eye-t*dir;
        float along=(t-centre)*4.;
        return exp(-along*along-dot(offset,offset)/(.024+width*t*t*span))*
          smoothstep(0.,.09,t)*(1.-smoothstep(.79,1.01,t));
      }
      float band(float x,float halfWidth,float aa){
        return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(x));
      }
      void main(){
        vec2 uv=.5+.5*clipA.xy/max(clipA.w,.1);
        vec3 original=texture2D(printA,uv).rgb;
        float ready=step(2.5,loaded);
        float grit=texture2D(lane,p*vec2(.79,.53)).r-.5;
        float chips=texture2D(lane,vec2(p.x+p.y,p.y-p.x)*.164).r-.5;
        float road=1.-smoothstep(-4.8,-4.66,p.x);
        float beyond=p.y-(61.+.025*(p.x-117.));
        road=max(road,smoothstep(129.,136.,p.x)*(1.-smoothstep(6.,6.15,abs(beyond))));
        float approach=abs(p.x-49.46)-2.51-(79.24-p.y)*.082;
        float endOfPath=abs(p.y-71.055)-8.185;
        float patchy=.5+.24*sin(.52*p.y-.29*p.x)+.26*cos(.46*p.x+.24*p.y);
        #ifdef BASALT
        vec3 N=normalize(cross(dFdx(surfacePoint),dFdy(surfacePoint)));
        // Include height in the coordinates over the vertical curb edges.
        vec2 face=p+surfacePoint.y*vec2(N.x,-N.z);
        float grain=texture2D(lane,vec2(face.y,-face.x)*1.68).r-.5;
        float pits=texture2D(lane,face*4.7).r-.5;
        float stone=stoneFinish.x*clamp(.93+.13*patchy+ready*
          ((grit*1.46+chips*1.23)*abs(N.y)+grain*1.2+pits*1.09),.36,1.75);
        float gloss=stoneFinish.y*max(0.,.97+grit*4.5+grain*2.6);
        #else
        // Keep the axes of the small paving stones straight. A second
        // offset exposure would double the grout lines at grazing angles.
        vec2 st=p/vec2(2.89,2.48);
        float rock=texture2D(setts,st).r;
        float joint=texture2D(slabs,vec2(p.x*.84,p.y*.327+fract(floor(p.x*.84)*.381))).r;
        float aa=min(.21,.007+.52*fwidth(p.y)),ax=min(.16,.006+.54*fwidth(p.x));
        float crossing=band(p.x-.93,2.37,ax)*band(p.y-20.4,5.48,aa);
        float walkway=1.-smoothstep(48.,50.,p.y);
        float flags=walkway*(1.-crossing);
        float grey=mix(.18+rock*1.64,1.+(joint-.5)*1.86,flags);
        // Setts run across the narrower approach between the return curbs.
        float path=1.-smoothstep(-.04,.04,max(approach,endOfPath));
        grey=mix(grey,.35+1.26*texture2D(setts,st.yx*1.22).r,path);
        grey=mix(grey,.73+chips*.57,road);
        float footway=band(p.x-46.5,41.7,ax)*band(p.y-53.56,2.81,aa);
        grey=mix(grey,.72+grit*.52+chips*.35,footway);
        float stone=mix(1.,max(.14,grey*(.93+.14*patchy+grit*.83+chips*.68)),ready);
        float gloss=ready*clamp(.76+3.8*grit+2.7*chips+.58*(grey-.93),0.,1.92);

        // The zebra crossing is laid in dark setts between two areas of
        // flagstone. Paint follows the projected edges in print 02.
        float stripe=band(mod(p.y-15.,1.36)-.68,.318,aa);
        float paint=crossing*stripe;
        float guidance=band(p.x-1.14,.36,ax)*band(p.y-23.,16.,aa)*(1.-crossing);
        float stripeRibs=band(mod(p.x,.065)-.0325,.017,min(.03,ax));
        paint+=guidance*(.31+.11*stripeRibs);
        float traffic=smoothstep(.05,.35,p.y)*(1.-smoothstep(62.,66.,p.y));
        float dash=band(mod(p.y,5.)-2.5,1.15,aa);
        float offset=p.x+12.+9.5*smoothstep(41.,74.,p.y);
        float divider=band(offset,.065,ax)*dash;
        float bend=max(0.,p.y-17.);
        float turn=band(p.x+6.04+.008*bend*bend,.088,ax);
        turn*=band(mod(p.y,2.15)-1.075,.47,aa)*band(p.y-27.,19.,aa);
        paint+=traffic*(divider+turn+.59*band(p.x+5.03,.082,ax));
        paint+=band(p.x+16.3,10.6,ax)*band(p.y-70.,2.32,aa)*
          band(mod(p.x,1.28)-.64,.31,ax);
        #ifdef AVENUE
          float width=min(.28,.008+.52*fwidth(laneLight.x));
          paint+=smoothstep(73.,78.,p.y)*(.88*band(laneLight.x,.074,width)*dash+
            .57*band(abs(laneLight.x)-4.56,.071,width));
        #endif
        stone+=min(1.,paint)*ready*clamp(.87+1.25*grit+.89*chips,.1,1.25)*max(.3,grey);
        if(p.x>basoli.x && p.x<basoli.y && p.y>basoli.z && p.y<basoli.w) discard;
        #endif

        // Cool sky and amber spill from the arcades and lamps. The local
        // street coordinates follow the actual grade and the arch footprint.
        vec3 light=mix(vec3(.047,.035,.042),vec3(.081,.081,.115),phase);
        vec2 lampA=vec2(-4.89,10.4),lampB=vec2(-5.74,45.);
        vec2 lampC=vec2(72.,49.4),lampD=vec2(94.,49.4);
        float lamps=pool((p-lampA)*.121)+pool((p-lampB)*.098)+
          pool((p-lampC)*.147)+pool((p-lampD)*.147)+pool((p-vec2(135.,50.6))*.139)+
          pool((p-vec2(135.,72.4))*.139)+
          pool((p-vec2(-27.,75.))*.111)+pool((p-vec2(-37.5,107.))*.115);
        light+=vec3(.144,.081,.036)*lamps;
        #ifdef AVENUE
          light+=vec3(.139,.081,.042)*max(0.,laneLight.y);
        #endif
        vec2 templeLamp=vec2(37.,52.04);
        light+=vec3(.145,.082,.038)*pool((p-templeLamp)*.112);
        light+=vec3(.069,.057,.048)*pool((p-vec2(18.,55.))*.14);
        light+=vec3(.08,.039,.015)*pool((p-vec2(63.,52.))*.28);
        light+=vec3(.095,.047,.016)*pool((p-vec2(4.,12.))*vec2(.23,.18));
        float facade=max(0.,length(radial)-89.28);
        float arch=edge(vec2(117.,61.),vec2(3.38,12.6));
        light+=vec3(.159,.064,.018)*exp(-facade*.089)*(.79+.21*cos(.92*radial.x));
        light+=vec3(.086,.042,.019)*exp(-arch*.129);
        vec2 greenA=vec2(-21.,65.),greenB=vec2(-16.5,74.);
        float signal=pool((p-greenA)*.34)+pool((p-greenB)*.34);
        light+=vec3(.003,.084,.066)*signal;
        vec3 col=light*stone;
        #ifdef BASALT
        // Shallow, uneven crowns pick up the cool sky and warm light
        // differently. Highlight directions follow the eye, not the mesh.
        vec3 V=normalize(vec3(eye.x-p.x,1.5,p.y-eye.y));
        vec3 H=normalize(V+normalize(vec3(templeLamp.x,8.2,-templeLamp.y)-surfacePoint));
        float reflection=pow(max(dot(N,H),0.),20.)*pool((p-templeLamp)*.075);
        col*=mix(vec3(.82,.91,1.01),vec3(1.44,1.27,.97),max(0.,stoneFinish.z));
        if(stoneFinish.z<0.) col*=vec3(1.91,1.62,1.23)*clamp(1.+7.*pits,.37,2.2);
        // Weathered limestone has a pitted lip and a dark strip along
        // the gutter. The adjacent footway stays nearly flush.
        if(stoneFinish.z>0.) {
          float lip=1.-smoothstep(.012,.154,abs(p.y-basoli.z));
          col*=clamp(1.+3.*pits-.18*lip,.32,1.65);
        }
        col*=.72+.28*max(0.,dot(N,normalize(vec3(-.68,1.,.47))));
        col+=gloss*(vec3(.16,.083,.032)*reflection+
          vec3(.022,.032,.054)*pow(1.-clamp(dot(V,N),0.,1.),3.));
        col*=1.-.54*exp(-max(0.,surfacePoint.y+.132)*29.);
        #endif
        float sheen=glint(lampA,.165,.024)+glint(lampB,.14,.022)+
          glint(lampC,.19,.025)+glint(lampD,.19,.025)+glint(templeLamp,.21,.015);
        col+=gloss*vec3(.085,.048,.019)*sheen;
        col+=gloss*mix(.14,1.,road)*vec3(.001,.132,.097)*
          (glint(greenA,.37,.0014)+glint(greenB,.31,.001));

        // Contact and soft penumbra under the retaining walls, marble shaft,
        // traffic island and all three garden curbs, independent of viewing side.
        float wall=edge(vec2(36.,28.),vec2(30.,22.5));
        float verge=min(edge(vec2(85.75,80.5),vec2(23.75,11.)),
                    min(edge(vec2(8.,79.),vec2(7.,9.5)),edge(vec2(82.,39.),vec2(13.5,12.))));
        float curb=edge(vec2(-4.6,40.),vec2(.12,36.8));
        float west=abs(p.x+21.+9.*smoothstep(10.,68.,p.y));
        float nearEdge=min(min(verge,curb),min(wall,arch));
        nearEdge=min(nearEdge,max(abs(approach)-.122,endOfPath));
        col*=1.-.58*exp(-nearEdge*5.8);
        col*=1.-.51*exp(-wall*.68)-.23*exp(-verge*1.3);
        col*=1.-.6*exp(-west*.52)*(1.-smoothstep(54.,68.,p.y));
        col*=1.-.64*exp(-facade*.94);
        col*=1.-.72*exp(-edge(vec2(4.134,12.32),vec2(.66,.595))*3.);
        col*=1.-.52*exp(-edge(vec2(5.15,8.64),vec2(.97,3.05))*3.5);
        float feet=min(min(distance(p,lampA),distance(p,lampB)),
                       min(distance(p,lampC),distance(p,lampD)));
        feet=min(feet,distance(p,vec2(-27.,75.)));
        col*=1.-.77*exp(-feet*feet*1.68);
        col*=1.-.72*max(pool((p-greenA)*3.),pool((p-greenB)*3.));

        // Keep the original at the first camera but let the real surface
        // take over at walking distance, with no ghost paint on the return.
        float edges=smoothstep(.02,.12,uv.x)*(1.-smoothstep(.9,.99,uv.x))*smoothstep(.005,.05,uv.y);
        float mask=edges*(1.-smoothstep(.14,.2,uv.y))*step(.1,clipA.w);
        mask*=(1.-smoothstep(23.,46.,p.y))*(1.-smoothstep(3.4,4.3,p.x));
        col=mix(col,original,mask*(1.-departure));
        col*=texture2D(occlusion,(p+vec2(80.,96.))/256.).r;
        col*=1.-.58*smoothstep(18.,50.,-p.x);
        float fog=smoothstep(100.,285.,distance(p,vec2(20.,46.)));
        #ifdef AVENUE
          // Match the crossing exactly at the join. Keep the lamp pools
          // and painted edges legible as the road turns into the haze.
          float uphill=smoothstep(72.4,105.,p.y);
          col*=mix(vec3(1.),tint,smoothstep(72.4,76.,p.y))*(1.+.81*uphill);
          if(laneLight.y<0.) col=tint*mix(.46,.65,phase);
          fog*=.58;
        #endif
        gl_FragColor=vec4(mix(col,vec3(.046,.052,.078),fog),1.);
        #include <colorspace_fragment>
      }`
  });
  const floor = new T.PlaneGeometry(680,680,1,170);
  floor.rotateX(-Math.PI/2);
  const pos = floor.attributes.position;
  for(let j=0;j<pos.count;j++) pos.setY(j,ground(-pos.getZ(j))-.01);
  const pavingMesh=new T.Mesh(floor,groundMat);
  pavingMesh.name='Sampietrini';
  street.add(pavingMesh);
  const basalt=new T.ShaderMaterial({uniforms:streetMaps,defines:{BASALT:1},
    vertexShader:groundMat.vertexShader,fragmentShader:groundMat.fragmentShader});
  window.romeBasoli(T,street,basalt,streetMaps.basoli.value);

  // Batch lamp posts and curbs by material.
  const batches = new Map(), cube=new T.BoxGeometry(), round=new T.CylinderGeometry(1,1,1,20);
  const transform=new T.Object3D();
  function shape(geom,x,y,d,w,h,l,color,kind='stone',rz=0,ry=0) {
    const key=kind+(geom===cube ? 'box' : 'round');
    if (!batches.has(key)) batches.set(key,{geom,kind,items:[]});
    transform.position.set(x,y,-d);
    transform.scale.set(w,h,l);
    transform.rotation.set(0,ry,rz);
    transform.updateMatrix();
    batches.get(key).items.push([transform.matrix.clone(),new T.Color(color)]);
  }
  const box=(x,y,d,w,h,l,color,kind,ry)=>shape(cube,x,y,d,w,h,l,color,kind,0,ry);
  const drum=(x,y,d,r,h,color,kind)=>shape(round,x,y,d,r,h,r,color,kind);
  const iron=0x25212a;
  const trees=[];
  for(const [x,d,h,k='pine'] of [
    [-35,-6,13],[-39,4,17],[-43,3,8,'cypress'],[-36,15,14],[-33,20,12],
    [-34,57,15],[-44,74,14],[-42,84,16,'cypress'],[-45,91,17,'cypress'],
    [-51,90,16],[-61,97,13],[-53,113,15],[-58,119,16,'cypress'],
    [-52,130,17,'cypress'],[-59,139,16,'cypress'],[-62,144,15,'broadleaf'],
    [-67,152,18,'cypress'],[-69,169,19,'cypress'],[-71,177,16,'cypress'],
    [-76,195,20.5,'cypress'],[-76,207,16,'cypress'],[-83,222,18,'cypress']
  ]) trees.push([x,ground(d)+(d<44?6:0),-d,h,k]);
  for(let i=0;i<27;i++){
    const row=-23+i*6.3;
    const d=row>52&&row<75 ? (row<63?row-10:row+11) : row;
    trees.push([142+rand()*14,0,-d,10+rand()*14,i%4?'pine':'cypress']);
  }
  for(const [x,d,h,kind] of [[54,17,20,'pine'],[56,22,16,'cypress'],[57,24,14,'cypress'],
    [57,38,12,'pine'],[7,77,10,'broadleaf'],[11,85,16,'cypress'],[9,84,13,'cypress'],
    [75,38,14,'pine'],[84,30,10,'pine'],[67,44,7,'pine'],[78,22,14,'cypress'],
    [96,98,15,'pine'],[103,98,17,'pine'],[112,94,16,'cypress'],[121,40,13,'pine'],
    [116,23,15,'pine'],[125,39,14,'cypress'],[-47,96,12,'broadleaf'],[-38,63,16,'cypress'],
    [112,139,16,'pine'],[117,134,13,'pine'],[124,127,18,'pine'],[130,120,11,'cypress'],
    [134,117,15,'pine'],[140,103,12,'pine'],[132,95,17,'pine'],[136,91,14,'pine'],[140,80,10,'cypress']]) {
    trees.push([x,ground(d),-d,h,kind]);
  }
  for(const [x,d,y,h] of [[120,137,3.5,10],[127,131,4.2,7],[134,121,3.5,12.5],
    [133,114,3,8],[151,106,4,9.3],[149,87,3.4,7.4],[141,85,2.1,5.1]]) {
    // Sink the trunk into the irregular bank under its canopy.
    trees.push([x,y-1.6,-d,h+1.6,'broadleaf']);
  }
  for(let i=0;i<9;i++) for(const side of [-1,1]) {
    const x=145+i*14, d=61+.025*(x-117)+side*(8.5+Math.cos(i));
    trees.push([x,0,-d,11.6+1.7*Math.sin(i*1.3+side),i%2?'broadleaf':'pine']);
  }
  window.romePines(T,street,trees);
  for(const [x,y,z,h] of trees) {
    shadow(x,-z,h*.53,h*.47,.73);
    shadow(x,-z,1.9,1.85,.96);
  }
  for(let x=5;x<=67;x+=4) shadow(x,50.4,5,1.8,.84);
  for(let d=4;d<=52;d+=4) shadow(5.5,d,1.4,5,.83);
  for(let d=-16;d<130;d+=3.5) {
    const x=d<11?-21:d<43?-21-(d-11)*.125:-25-(d-43)*.44;
    shadow(x,d,4.6,6.1,.85);
    if (d>7&&d<47) shadow(-21.25,d,1.8,4.2,.81);
  }
  shadow(117,61,9,19,.68);
  for(const d of [50.6,56,66,71.4]) shadow(117,d,5.6,3,.91);
  // Low iron barriers follow the building around the corner. Project
  // each post from the radial frame of the stonework back into street space.
  const c=Math.cos(.154), s=Math.sin(.154);
  function barrier(angle,r) {
    const x=15.9422+r*Math.sin(angle),z=r*Math.cos(angle)-193.586;
    return [x*c-s*z,-s*x-c*z];
  }
  for(let i=-46;i<55;i++) {
    if (i===-7||i===-6||i===1||i===2||i===12) continue;
    const a=i*.023, r=94-.5*T.MathUtils.smoothstep(i,4,9)-10.7*T.MathUtils.smoothstep(i,9,15);
    const [x,d]=barrier(a,r),[u,v]=barrier(a+.023,r);
    const len=Math.hypot(x-u,d-v),angle=Math.atan2(v-d,u-x);
    for(const y of [.13,1.34]) box((x+u)*.5,y,(d+v)*.5,len,.051,.044,0x1b1820,'stone',angle);
    for(let j=0;j<8;j++) {
      box(x+(u-x)*j/8,.7,d+(v-d)*j/8,j?.024:.066,j?1.18:1.45,.045,0x19171d);
    }
    shadow(x,d,1.7,.73,.84);
  }
  for(const [x,d] of [[-27,75],[-37.5,107],[-4.89,10.4],[-5.74,45],[72,49.4],[94,49.4]]) {
    shadow(x,d,1.55,1.72,.91);
  }

  // Cast-iron lampposts, curved arms and small pools of amber light.
  const glowCanvas=document.createElement('canvas');
  glowCanvas.width=glowCanvas.height=128;
  const ctx=glowCanvas.getContext('2d'), halo=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [r,color] of [[0,'#fffde8'],[.062,'#fff6d7ee'],[.19,'#ffc68569'],[.51,'#ffb86322'],[1,'#ee7f3700']]) halo.addColorStop(r,color);
  ctx.fillStyle=halo; ctx.fillRect(0,0,128,128);
  const glow=new T.SpriteMaterial({map:new T.CanvasTexture(glowCanvas),blending:T.AdditiveBlending,depthWrite:false,transparent:true});
  function lamp(x,d,height,y=ground(d),side=0) {
    if(side) box(x,y+height/2,d,.118,height,.118,iron);
    else drum(x,y+height/2,d,.102,height,iron);
    if(!side) for (const [j,h,r] of [[.12,.24,.34],[.84,1.24,.22],[1.55,.11,.27],[1.71,.18,.18],[height,.3,.145]]) {
      drum(x,y+j,d,r,h,iron);
    }
    const segments=side?8:12;
    for(const dir of side?[-side]:[-1,1]) {
      const lx=x+dir*1.15,ly=y+height-1.34;
      for(let j=0;j<segments;j++){
        const a=(j+.5)*Math.PI/segments;
        shape(side?cube:round,x+dir*(.575-.575*Math.cos(a)),ly+.42+.8*Math.sin(a),
          d,side?.071:.046,2.712/segments,side?.071:.046,iron,'stone',-dir*a);
      }
      // Distant arms face the carriageway. Batch the smaller bulbs and
      // haloes rather than creating another sprite for every fitting.
      if(side) {
        box(lx,ly+.28,d,.096,.36,.096,iron);
        box(lx,ly+.134,d,.48,.1,.35,iron);
        box(lx,ly,d,.38,.18,.28,0xffedce,'light');
        flare(lx,ly,d,1.94,0xffe5c3);
        continue;
      }
      drum(lx,ly+.31,d,.084,.37,iron);
      drum(lx,ly+.16,d,.315,.128,iron);
      drum(lx,ly,d,.233,.16,0xffedbe,'light');
      const light=new T.Sprite(glow);
      light.position.set(lx,ly,-d+.21);
      light.scale.setScalar(4.6);
      street.add(light);
    }
  }
  lamp(-5.74,45,13.28);
  lamp(-4.89,10.4,11.4);
  lamp(37,52.04,9.5);
  shadow(37,52.04,1.45,1.52,.9);
  // The shorter floodlight post and junction boxes on the temple pavement.
  drum(18,4.63,51.86,.076,9.3,iron);
  drum(18,.36,51.86,.135,.72,iron);
  for(const h of [4.92,7.75,8.16]) box(18,h,51.98,.28,.34,.19,0x46434a);
  for(const sign of [-1,1]) {
    shape(cube,18+sign*.24,9.25,51.86,.57,.053,.091,iron,'stone',sign*.39);
    shape(cube,18+sign*.54,9.39,51.86,.52,.093,.28,iron,'stone',sign*.39);
    shape(cube,18+sign*.54,9.34,51.86,.45,.035,.24,0xfff1de,'light',sign*.39);
  }
  shadow(18,51.86,1.08,1.28,.86);
  lamp(-27,75,8.6,.08);
  lamp(-37.5,107,9.3,.28);
  lamp(-49.5,138,9.7,.58);
  for (const x of [72,94]) lamp(x,49.4,8.7);

  // Beyond the zebra crossing, the road rises over the left shoulder
  // of the Colosseum. Keep the apron level and the grade outside the
  // walkable piazza. The curb, paint and light pools share one profile.
  const climb=window.romeAvenue(T);
  // Lateral distance, height above asphalt, diffuse gain. Let the
  // textured piazza material do the lighting and road paint throughout.
  const profile=[
    [-11,-.3,.12],[-7,.19,.24],[-6.83,.14,.69],[-5.35,.14,.82],
    [-5.35,.17,1.36],[-5,.17,1.61],[-5,0,.69],[-4.78,0,.49],
    [-4.43,0,1],[-2.4,0,.94],[0,0,1],[2.4,0,.94],[4.43,0,1],
    [4.78,0,.49],[5,0,.69],[5,.17,1.61],[5.35,.17,1.36],[5.35,.14,.82],
    [6.14,.14,.69],[6.24,.18,.24],[8.7,-.3,.12]
  ];
  const road=[],colors=[],indices=[],laneUV=[],p=profile.length;
  const lit=[],bulbs=[],hues=[],uv=[];
  function flare(x,y,d,size,hex) {
    const n=lit.length/3,tone=new T.Color(hex);
    for(const i of [-1,1]) for(const j of [-1,1]) {
      lit.push(x+size*i,y+size*j,.29-d);
      uv.push(.5+.5*i,.5+.5*j);
      hues.push(...tone.toArray());
    }
    bulbs.push(n,n+2,n+1,n+1,n+2,n+3);
  }
  climb.forEach(({x,y,z:d},i)=>{
    if(i%2===0 && d>74 && d<160) {
      shadow(x-7.4,d,1.65,2.8,.64);
      shadow(x+6.8,d,1.65,2.8,.64);
    }
    const distToLamp=((i+3)%18-9)/4.8;
    const lampPool=Math.exp(-distToLamp*distToLamp);
    const ramp=T.MathUtils.smoothstep(d,72.4,76);
    for(const [j,[dx,r,tone]] of profile.entries()) {
      const light=lampPool*(.45+.38*Math.abs(dx)/5)*(1-T.MathUtils.smoothstep(Math.abs(dx),4.7,6));
      const n=i*p+j;
      const turn=Math.sign(dx)*T.MathUtils.smoothstep(Math.abs(dx),2,5)*(1-ramp);
      road.push(x+dx+turn,r<0?r:y+r*ramp,-d);
      colors.push(tone,tone,tone);
      laneUV.push(dx,light*ramp);
      if(i && j) indices.push(n-p-1,n-p,n,n-p-1,n,n-1);
    }
    if(!i)return;
    if(i%3===1 && d>76 && d<190) {
      box(x-5.47,y+.66,d,.092,.97,.092,iron);
      box(x-5.47,y+1.08,d,.106,.08,.106,0x827464);
    }
    if(i%18===6 && d>80) for(const side of [-1,1]) {
      if(side<0 && d<149)continue;
      lamp(x+5.74*side,d,8.23+.42*Math.cos(i),y+.12,side);
    }
    if(i===51 || i===99) for(const side of [-1,1]) {
      const post=x+5.61*side;
      box(post,y+2.15,d,.095,4.3,.1,iron);
      box(post,y+4.3,d,.41,1.14,.39,0x15161c);
      box(post,y+4,d-.21,.26,.26,.044,0x71ffd4,'light');
      flare(post,y+4,d-.21,2.26,0x21ffdc);
    }
  });
  // Small silhouettes on the crest. Rake the glass, taper the roof and
  // align each body with the bend. Reuse the road's vertex-colour batch.
  for(const [i,lane,paint] of [[127,2.14,0x765052],[147,-2.18,0x484d59],[159,1.98,0x776d69]]) {
    const {x,y,z:d}=climb[i],a=Math.atan2(climb[i+1].x-x,climb[i+1].z-d);
    const c=Math.cos(a),s=Math.sin(a),base=road.length/3;
    const pos=(u,h,v)=>[x+lane+c*u+s*v,y+h,d+c*v-s*u];
    for(const [j,[h,w,rear,front,hex]] of [
      [.16,.72,-1.68,1.71,0x17151a],[.45,.86,-1.95,1.93,paint],
      [.84,.82,-1.84,1.78,paint],[.9,.78,-1.48,1.04,0x332f37],
      [1.33,.66,-.97,.38,0x656274],[1.4,.6,-.82,.26,paint]
    ].entries()) {
      for(const [k,[u,v]] of [[-w,rear],[w,rear],[w,front],[-w,front]].entries()) {
        const [px,py,pd]=pos(u,h,v);
        road.push(px,py,-pd);
        colors.push(...new T.Color(hex).toArray());
        laneUV.push(0,-1);
        if(j) {
          const n=base+j*4+k,m=base+j*4+(k+1)%4;
          indices.push(n-4,m-4,n,n,m-4,m);
        }
      }
    }
    indices.push(base+20,base+21,base+22,base+20,base+22,base+23);
    box(...pos(0,.49,-1.97),.44,.115,.053,0xccac8a,'light',-a);
    for(const side of [-1,1]) {
      for(const end of [-1,1])box(...pos(side*.75,.25,end*1.15),.22,.5,.52,0x11141a,'stone',-a);
      const tail=pos(side*.68,.74,-1.92);
      box(...tail,.32,.145,.09,0xff6244,'light',-a);
      flare(...tail,1.39,0xff4126);
    }
  }
  function ribbon(name,xyz,rgb,index,material,coords,attribute) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute(attribute,new T.Float32BufferAttribute(rgb,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
    geometry.setIndex(index);
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;
    street.add(mesh);
  }
  ribbon('Uphill avenue',road,colors,indices,new T.ShaderMaterial({
    uniforms:streetMaps,defines:{AVENUE:1},side:T.DoubleSide,
    vertexShader:groundMat.vertexShader,fragmentShader:groundMat.fragmentShader
  }),laneUV,'finish');
  ribbon('Avenue lamps',lit,hues,bulbs,new T.MeshBasicMaterial({
    vertexColors:true,map:glow.map,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,fog:false
  }),uv,'color');

  // The two points of light in 0887 sit behind the smaller arches.
  for(const d of [50.6,72.4]) {
    drum(135,3.76,d,.078,7.52,iron);
    drum(135,7.55,d,.18,.26,0xffebbb,'light');
    drum(135,7.74,d,.27,.13,iron);
    const light=new T.Sprite(glow);
    light.position.set(134.8,7.55,-d);
    light.scale.setScalar(4.5);
    street.add(light);
  }
  for(const [x,d] of [[178,65],[198,63],[211,67.3],[226,66]]) {
    for(const side of [-1,1]) box(x,.89,d+side*.73,.16,.19,.28,0xe96a52,'light');
  }
  // Slim, free-standing iron enclosure along the footprint of the arch.
  const angle=.065, ca=Math.cos(angle),sa=Math.sin(angle);
  for(const side of [-1,1]) {
    for(const [a,b,w,l,n] of [[side*6.2,-17,0,34,192],[-6.2,side*17,12.4,0,72]]) {
      const x=117+a*ca-b*sa,d=61+a*sa+b*ca;
      const dx=w*ca-l*sa, dd=w*sa+l*ca;
      for(const y of [.22,2.54,2.94]) {
        box(x+dx/2,y,d+dd/2,w||.055,.056,l||.055,0x282830,'stone',angle);
      }
      const inset=w?1:0; // The long sides own the corner posts.
      for(let j=inset;j<=n-inset;j++) {
        const r=j%12?.027:.079;
        box(x+dx*j/n,1.53,d+dd*j/n,r,3.08,r,0x282932);
      }
    }
  }

  // Cast-iron street baskets and the low lanes in front of the entry gates
  // are visible below the arches in print 41. Leave the crossing clear.
  for(const [x,d] of [[25.8,51.94],[58.1,51.84],[12.1,68.62],[43,83.1],[55.8,82.9],[61.9,84.2]]) {
    const y=ground(d);
    drum(x,y+.45,d,.244,.83,0x16151b);
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      box(x+.247*Math.cos(a),y+.46,d+.247*Math.sin(a),.034,.84,.043,0x423839,'stone',a);
    }
    for(const h of [.1,.73,.86,1.07]) drum(x,y+h,d,.287,.048,0x332c31);
    for(const s of [-1,1]) box(x+s*.229,y+.96,d,.042,.25,.056,iron);
    for(let i=0;i<4;i++) drum(x,y+1.11+.031*i,d,.26-.062*i,.035,iron);
    shadow(x,d,.91,.83,.96);
  }
  for(const d of [85,87.2,89.4]) {
    for(let i=0;i<=8;i++) {
      const x=29+2.03*i;
      drum(x,.51,d,.025,1.03,iron);
      drum(x,.047,d,.159,.094,iron);
      if(i) box(x-1.015,.94,d,2.03,.079,.022,0x261c24);
      shadow(x,d,.51,.56,.84);
    }
  }
  // Use each original printed face once, with real edges and feet so
  // the signs separate from the Colosseum when walking past them.
  const faces=new T.MeshBasicMaterial({map:uniforms.printB.value});
  for(const [x,u] of [[48.85,790],[52.07,867],[55.33,946]]) {
    const d=91.4;
    box(x,1.24,d,1.39,1.98,.108,iron);
    for(const side of [-1,1]) {
      box(x+side*.62,.18,d,.074,.38,.091,iron);
      box(x+side*.62,.046,d,.17,.09,.69,iron);
    }
    const face=new T.PlaneGeometry(1.32,1.93);
    const uv=face.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,(u+uv.getX(i)*31)/1500,.042+uv.getY(i)*.045);
    const sign=new T.Mesh(face,faces);
    sign.position.set(x,1.24,-d+.057);
    street.add(sign);
    shadow(x,d,1.7,.92,.97);
  }
  // The traffic lights seen beyond the crossing in Arches After Dark.
  const signalGlow=glow.clone();
  signalGlow.color.setHex(0x33ffdc);
  for(const [x,d,h] of [[-21,65,3.45],[-16.55,74,5.05],[-15.45,74,5.05]]) {
    drum(x,h/2,d,.071,h+.52,iron);
    box(x,h+.28,d,.41,1.18,.32,0x12171b);
    for (let j=0;j<3;j++) {
      box(x,h+.31*j+.145,d-.24,.34,.045,.21,iron);
      box(x,h+.31*j,d-.225,.21,.21,.09,j?0x27232a:0x5cfbc4,j?'stone':'light');
    }
    const light=new T.Sprite(signalGlow);
    light.position.set(x,h,-d+.39);
    light.scale.setScalar(4.4);
    street.add(light);
  }
  // Short stones at the end of the pedestrian island, leaving the
  // crossing open. The dark bands sit just below their rounded heads.
  for (let d=51;d<=68;d+=2.65) {
    drum(-4.6,.43,d,.115,.86,0x302b31);
    drum(-4.6,.72,d,.123,.1,0x99826d);
    drum(-4.6,.087,d,.195,.174,iron);
    shadow(-4.6,d,.6,.8,.98);
  }
  for(let i=0;i<23;i++) {
    const d=5+i*3.2;
    box(-4.6,ground(d)+.018,d,.24,.16,3.25,0x766566);
  }
  for (const {geom,kind,items} of batches.values()) {
    let mat;
    if(kind==='light') mat=new T.MeshBasicMaterial();
    else {
      mat=new T.MeshStandardMaterial({roughness:1});
    }
    const mesh=new T.InstancedMesh(geom,mat,items.length);
    items.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color);
    });
    street.add(mesh);
  }
};
