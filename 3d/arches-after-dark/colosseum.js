// The visible arc is fitted to the bay spacing and the four broken
// rooflines in the two prints. u counts piers from the end of tier three.
window.romeColosseum = function romeColosseum(T,scene,uniforms) {
  'use strict';
  const radius = 89.28, bay = 6.8;
  const positions = [], indices = [], tones = [], baySamples = [];
  const tiers = [
    {end:2,floor:-.42,cap:8.95,crown:7.49,inset:0},
    {end:1,floor:12.1,cap:21.33,crown:19.81,inset:0},
    {end:0,floor:24.48,cap:33.93,crown:32.14,inset:.55,upper:true}
  ];
  function point(u,y,depth=0) {
    const angle = u*bay/radius;
    return [(radius-depth)*Math.sin(angle),y,(radius-depth)*Math.cos(angle)-radius];
  }
  function quad(a,b,c,d,tone=1,recess=false) {
    const k = tones.length;
    // The Blue Hour print grazes the west curve. Repeat the four complete
    // bays from pier -5 to -1. Only the last two have clear upper arches.
    // Shift a whole face together so it never interpolates across a seam.
    const mid = (a[0]+b[0]+c[0]+d[0])/4;
    const y = (a[1]+b[1]+c[1]+d[1])/4;
    const tier = mid<0 && tiers.find(t => y>t.floor && y<t.cap);
    const span = tier?.upper ? 2 : 4;
    const shift = mid<0 ? span*Math.max(0,Math.floor((-1-mid)/span)) : -6;
    const open = recess && tier?.upper && mid< -2;
    for (const corner of [a,b,c,d]) {
      positions.push(...point(...corner));
      const [u,h,depth=0] = corner;
      // Project protruding columns onto the stone face to avoid catching
      // amber light from the adjacent opening. Keep the real relief above.
      const inset = tier ? Math.max(tier.inset,depth) : depth;
      const [x,,z] = point(u+shift,h,inset);
      baySamples.push(x,z,open ? 1 : 0);
    }
    tones.push(tone,tone,tone,tone);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  function course(l,r,y,h,inset,back,shade=1) {
    const n = Math.ceil((r-l)*3);
    for (let i=0;i<n;i++) {
      const u = l+i*(r-l)/n, v = l+(i+1)*(r-l)/n;
      quad([u,y,inset],[u,h,inset],[v,h,inset],[v,y,inset],shade);
      quad([u,h,inset],[u,h,back],[v,h,back],[v,h,inset],1.03);
      quad([u,y,inset],[u,y,back],[v,y,back],[v,y,inset],.76);
    }
    for (const u of [l,r]) quad([u,y,inset],[u,h,inset],[u,h,back],[u,y,back],.82);
  }
  function arcade(start,end,floor,cap,crown,inset,inner=false,ruin=false) {
    const depth = inset+(inner ? 2.15 : 2.45);
    const w = inner ? .301 : .308, spring = crown-2.16;
    for (let i=start;i<end;i++) {
      const mid = i+.5, l = mid-w, r = mid+w;
      // Intrados, jambs and recessed rear surface use the same calibrated
      // projection as the masonry. The recess separates as the eye moves.
      for (let j=0;j<20;j++) {
        const a = Math.PI*j/20, b = Math.PI*(j+1)/20;
        const u = mid-w*Math.cos(a), y = spring+2.16*Math.sin(a);
        const v = mid-w*Math.cos(b), h = spring+2.16*Math.sin(b);
        quad([u,y,inset],[u,cap,inset],[v,cap,inset],[v,h,inset]);
        quad([u,y,inset],[v,h,inset],[v,h,depth],[u,y,depth],.97);
        quad([u,floor,depth],[u,y,depth],[v,h,depth],[v,floor,depth],1,true);
      }
      for (const [u,v,jamb] of [[i,l,l],[r,i+1,r]]) {
        quad([u,floor,inset],[u,cap,inset],[v,cap,inset],[v,floor,inset]);
        quad([jamb,floor,inset],[jamb,spring,inset],[jamb,spring,depth],[jamb,floor,depth],.96);
      }
    }
    for (let i=start;i<=end;i++) {
      course(i-.175,i+.175,floor,cap,inset-.02,depth);
      if (ruin) continue;
      // Engaged columns and their plinths and capitals.
      const shaft = inset-.12;
      let prev;
      for (let j=0;j<=8;j++) {
        const t = Math.PI*(j/8-.5);
        const next = [i+.081*Math.sin(t),shaft-.43*Math.cos(t)];
        if (prev) quad([prev[0],floor,prev[1]],[prev[0],cap,prev[1]],
          [next[0],cap,next[1]],[next[0],floor,next[1]]);
        prev = next;
      }
      course(i-.112,i+.112,cap-.63,cap,inset-.73,inset+.04);
      course(i-.111,i+.111,floor,floor+.53,inset-.68,inset+.04);
    }
    const top = cap+(inner ? 2.65 : 3.15);
    course(start-.18,end+.18,cap,top,inset-.12,depth);
    for (const [off,h,lip] of [[0,.32,.6],[1.45,.29,.71],[1.74,.22,.99]]) {
      course(start-.21,end+.21,cap+off,cap+off+h,inset-lip,inset-.1);
    }
  }
  for (const {end,floor,cap,crown,inset} of tiers) arcade(-21,end,floor,cap,crown,inset);
  course(-21,-1,37.08,49.965,.28,3.9);
  course(-21,-1,48.9,49.965,-.21,.31);
  course(-21,-1,38.9,39.22,-.13,.31);
  for (let i=-21;i<=-1;i++) course(i-.107,i+.107,37.1,49.6,-.06,.3);
  // Staggered end of the outer wall, its brick buttresses and the
  // two shorter exposed arcades behind it.
  for (const [i,y,h,dr] of [[-1,37.08,49.965,.28],[0,24.48,37.08,.55],[1,12.1,24.48,0],[2,-.42,12.1,0]]) {
    // Only the arcades have an overhanging cornice past the last pier.
    // Run the attic buttress all the way back to the solid course.
    const l = i+(i===-1 ? 0 : .16), r = i+.86, back = dr+5.1;
    quad([l,y,dr],[l,h,dr],[r,y,dr],[r,y,dr]);
    quad([l,h,dr],[l,h,back],[r,y,back],[r,y,dr]);
    quad([l,y,dr],[l,h,dr],[l,h,back],[l,y,back]);
  }
  arcade(2,4,-.4,8.94,7.13,.02,true);
  arcade(1,3,11.58,21.8,19.24,5.75,true);
  arcade(2,23,-.45,8.8,6.75,11.72,true,true);
  arcade(2,23,11.45,21.52,19.17,11.72,true,true);
  course(2,23,24.17,30.40,11.79,15.2);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('baySample',new T.Float32BufferAttribute(baySamples,3));
  geo.setAttribute('tone',new T.Float32BufferAttribute(tones,1));
  geo.setIndex(indices);
  // Use the original clouds only inside the clear portion of each lens.
  // Everywhere else, sample a continuous, gently stratified sky in world
  // directions. It has neither an azimuth seam nor a pole at the zenith.
  const atmosphere = `
    uniform sampler2D printA, printB;
    uniform mat4 lensA, lensB;
    uniform float phase;
    float blueA(vec3 p){
      return smoothstep(.061,.097,p.b)*smoothstep(.025,.059,p.b-p.g)*
        (1.-smoothstep(.14,.31,p.r/max(p.b,.001)));
    }
    float blueB(vec3 p){
      return smoothstep(.19,.34,p.b)*smoothstep(.038,.115,p.b-p.g)*smoothstep(.06,.18,p.b-p.r);
    }
    // A tall screen sees past the top of the negative. Carry the colour
    // of the last clear strip up into the sky. Soften the grain as the
    // strip stretches. The roof in 02 nearly reaches the top edge.
    vec2 skyStrip(vec2 uv,float depth) {
      float over=max(0.,uv.y-1.);
      return vec2(uv.x+.1*over,min(1.,uv.y)-depth*over/(depth+over));
    }
    // A colour key at infinity cuts a second, stationary silhouette into
    // the clouds. Fade entirely within clear sky in the *sampled* UVs,
    // leaving room for filtering on both the entry and full-size prints.
    float clearNight(vec2 uv) {
      // 02 has a lamp on the left and only 4% sky above the highest pier.
      float side=smoothstep(.062,.121,min(uv.x,1.-uv.x));
      float left=(1.-smoothstep(.13,.224,uv.x))*smoothstep(.482,.585,uv.y);
      float right=smoothstep(.864,.925,uv.x)*smoothstep(.72,.82,uv.y);
      float high=.852+.14*smoothstep(.24,.64,uv.x);
      return side*max(max(left,right),smoothstep(high,high+.114,uv.y));
    }
    float clearDusk(vec2 uv) {
      // 41 has unobstructed cloud above v=.819 on the west and .494
      // over the lower galleries. Keep the open sky at both margins.
      float high=.65+.204*smoothstep(.04,.285,uv.x);
      float west=(1.-smoothstep(.0,.066,uv.x))*smoothstep(.33,.49,uv.y);
      float low=.525-.218*smoothstep(.791,.975,uv.x);
      float east=smoothstep(.389,.469,uv.x)*smoothstep(low,low+.14,uv.y);
      return max(max(west,east),smoothstep(high,high+.13,uv.y));
    }
    float lattice(vec3 p) {
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float field(vec3 p) {
      vec3 a=floor(p),t=fract(p);
      t=t*t*(3.-2.*t);
      // All eight corners share just two hash inputs along each axis.
      const vec3 k=vec3(.1031,.103,.0973);
      vec3 lo=fract(a*k),hi=fract((a+1.)*k);
      return mix(mix(mix(lattice(lo),lattice(vec3(hi.x,lo.yz)),t.x),
                     mix(lattice(vec3(lo.x,hi.y,lo.z)),lattice(vec3(hi.xy,lo.z)),t.x),t.y),
                 mix(mix(lattice(vec3(lo.xy,hi.z)),lattice(vec3(hi.x,lo.y,hi.z)),t.x),
                     mix(lattice(vec3(lo.x,hi.yz)),lattice(hi),t.x),t.y),t.z);
    }
    // Use the clear upper-right quarter of 41 for the thin broken layers
    // outside the two frames. Remove the exposure falloff across that
    // patch, tapering its contrast before each mirrored edge.
    float wisps(vec2 p) {
      vec2 t=abs(fract(.5*p)*2.-1.);
      vec2 edge=smoothstep(vec2(.0),vec2(.17),min(t,1.-t));
      vec3 sampleColor=texture2D(printB,vec2(.396,.531)+t*vec2(.584,.451)).rgb;
      return (sampleColor.g-(.119+.114*t.y+.032*t.x))*edge.x*edge.y;
    }
    vec3 clouds(vec3 dir) {
      float h=max(0.,dir.y);
      vec3 p=dir*vec3(3.5,11.,3.5)+vec3(19.,1.3,43.);
      float mist=.6*field(p)+.27*field(2.07*p)+.13*field(4.19*p);
      // A horizontal layer foreshortens into streaks at the horizon.
      // Both samples use the same world direction, including in the arches.
      vec2 layer=dir.xz/(.33+h);
      vec2 drift=.23*vec2(mist,field(p.zxy*.91));
      float detail=wisps(layer*.83+drift+vec2(.38,.59))
        +.67*wisps(mat2(1.14,.83,-.83,1.14)*layer-drift+vec2(.78,.31));
      float veil=(mist-.48)*.56+detail*mix(.72,2.15,smoothstep(.04,.34,h));
      float duskGlow=smoothstep(-.35,.92,dot(dir.xz,vec2(-.78,-.63)));
      float belt=exp(-h*10.)*(.32+.68*duskGlow);
      // Both projections are needed during the crossing. At either end
      // phase is uniform, so the unused sky can be skipped for the frame.
      float span=clamp(1.+1.7*veil,.65,1.38);
      vec3 dark=vec3(0.),blue=vec3(0.);
      if(phase<1.) {
        // In 02 the rose afterglow is already gone fifteen degrees up.
        // Match that falloff beyond the lens, including in cloud shadow.
        float glow=1.-smoothstep(.072,.266,h);
        dark=mix(vec3(.05,.068,.164),vec3(.001,.048,.156),smoothstep(.045,.177,h));
        dark=mix(dark,vec3(.002,.012,.048),smoothstep(.42,1.,h));
        dark=mix(dark,vec3(.39,.164,.139),belt*glow);
        dark*=1.+veil*.76;
        dark+=vec3(.18,.056,.048)*duskGlow*exp(-h*6.)*veil*glow;
        vec4 f=lensA*vec4(dir,0.);
        vec2 q=.5+.5*f.xy/max(.1,f.w);
        vec2 strip=skyStrip(q,.026);
        vec3 pa=texture2D(printA,strip,3.*smoothstep(1.,1.042,q.y)).rgb;
        float weight=step(.1,f.w)*(1.-smoothstep(.983,1.+.047*span,q.y));
        dark=mix(dark,pa,weight*clearNight(strip));
      }
      if(phase>0.) {
        blue=mix(vec3(.113,.151,.307),vec3(.115,.233,.481),smoothstep(.095,.68,h));
        blue=mix(blue,vec3(.065,.167,.39),smoothstep(.65,1.,h));
        blue=mix(blue,vec3(.427,.301,.346),belt);
        blue*=1.+veil*.9;
        vec4 g=lensB*vec4(dir,0.);
        vec2 r=.5+.5*g.xy/max(.1,g.w);
        // Keep the clouds on both sides of 41 fixed in the world, all
        // the way to the edge of the final print. Turn the outer strip
        // back into the lens and soften it as it leaves the photograph.
        vec2 strip=skyStrip(r,.13);
        float side=clamp(strip.x,0.,1.);
        float over=abs(strip.x-side);
        strip.x=side+(side-strip.x)*.035/(.035+over);
        float spill=length(vec2(over,max(0.,r.y-1.)));
        vec3 pb=texture2D(printB,strip,3.*smoothstep(0.,.091,spill)).rgb;
        float weight=step(.1,g.w)*(1.-smoothstep(0.,.153*span,spill));
        blue=mix(blue,pb,weight*clearDusk(strip));
      }
      return mix(dark,blue,phase);
    }
  `;
  const material = new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      uniform mat4 lensA, lensB;
      attribute vec3 baySample;
      attribute float tone;
      varying vec4 a, b;
      varying vec4 bay;
      varying vec3 world;
      varying float shade;
      void main(){
        world=position; shade=tone;
        a=lensA*vec4(position,1.); b=lensB*vec4(position,1.);
        bay=vec4((lensB*vec4(baySample.x,position.y,baySample.y,1.)).xyw,baySample.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${atmosphere}
      uniform float departure;
      varying vec4 a, b;
      varying vec4 bay;
      varying vec3 world;
      varying float shade;
      void main(){
        vec2 u=.5+.5*a.xy/a.w, v=.5+.5*b.xy/b.w;
        vec3 night=texture2D(printA,u).rgb, dusk=texture2D(printB,v).rgb;
        vec2 radial=normalize(world.xz+vec2(0.,89.28));
        float front=dot(radial,normalize(vec2(23.4668,37.5093)-world.xz));
        float useB=smoothstep(.22,.72,phase);
        // Near a tangent the projector sees mostly sky or the neighboring
        // street. Continue the travertine along whole bay intervals, keeping
        // the local column profile and the same height on each gallery.
        float theta=atan(radial.x,radial.y);
        float interval=6.8/89.28;
        float pier=theta/interval;
        vec3 neighbor=texture2D(printB,.5+.5*bay.xy/bay.z).rgb;
        float grazing=max(1.-smoothstep(-2.08,-1.91,pier),smoothstep(.83,.984,theta));
        dusk=mix(dusk,neighbor,grazing);
        float pastA=1.-smoothstep(-1.12,-.82,theta);
        // Behind the streetlight the blue-hour camera grazes the
        // silhouette. Sample the neighboring complete bays on the same
        // order for that narrow strip, keeping their perspective.
        float lamp=(1.-smoothstep(.047,.066,abs(u.x-.391)))*(1.-smoothstep(.57,.695,u.y));
        float pole=(1.-smoothstep(.006,.013,abs(u.x-.373)))*(1.-smoothstep(.33,.53,u.y));
        float cover=max(lamp*smoothstep(.42,.57,u.y),pole);
        float turn=3.*6.8/89.28;
        vec2 p=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*(world.xz+vec2(0.,89.28));
        vec4 peer=lensA*vec4(p.x,world.y,p.y-89.28,1.);
        vec3 other=texture2D(printA,.5+.5*peer.xy/peer.w).rgb;
        night=mix(night,other,cover);
        // The nearby stone column, street lamp, wall and trees belong
        // to the street. Where they occlude the stone, use the second view.
        float post=smoothstep(.762,.808,u.x)*(1.-smoothstep(.56,.61,u.y));
        float fence=smoothstep(.55,.79,u.x)*(1.-smoothstep(.25,.45,u.y));
        float hidden=max(post,fence);
        useB=max(useB,max(hidden,smoothstep(.91,.99,u.x)));
        useB*=max(grazing,smoothstep(-.025,.075,front)*smoothstep(.02,.055,v.x));
        useB=max(useB,pastA);
        float skyA=blueA(night)*smoothstep(15.,20.,world.y);
        // Only the rear of a clear upper arch looks through to the sky.
        float skyB=max(bay.w,blueB(dusk)*smoothstep(7.,10.,world.y));
        // Only the small apertures and damaged upper edge of the attic
        // meet the sky. Keep blue shadow detail out of the sky key.
        float intact=smoothstep(36.,37.,world.y)*(1.-smoothstep(46.8,48.1,world.y));
        // The sloping end of the next, lower arcade projects onto clear
        // sky at cornice height. Only protect stone up to the last pier.
        intact*=1.-smoothstep(-interval,0.,theta);
        float highWindow=smoothstep(40.,42.,world.y)*(1.-smoothstep(44.8,46.,world.y));
        float broken=smoothstep(45.,47.,world.y)*smoothstep(.027,.069,night.b)
          *smoothstep(.021,.048,night.b-night.g)*(1.-smoothstep(.08,.2,night.r/max(.001,night.b)));
        float skyMask=mix(max(skyA,broken),skyB,useB)*(1.-intact*(1.-highWindow));
        dusk*=mix(vec3(.21,.28,.45),vec3(1.),smoothstep(.0,.89,phase));
        // Preserve the hot travertine highlights along the galleries.
        dusk+=vec3(.33,.075,.0)*smoothstep(.105,.81,dusk.r)*(1.-phase);
        vec3 color=mix(night,dusk,useB);
        if(skyMask>.005) color=mix(color*shade,clouds(normalize(world-cameraPosition)),skyMask);
        else color*=shade;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const building = new T.Mesh(geo,material);
  building.name = 'Flavian Amphitheatre · three orders and inner galleries';
  scene.add(building);

  // Sample the cloud fields above the monuments. Extend over the piazza
  // using spherical bearings so clouds stay still during head turns.
  const sky = new T.Mesh(new T.SphereGeometry(510,48,22),new T.ShaderMaterial({
    side:T.BackSide,uniforms,depthTest:true,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      ${atmosphere}
      varying vec3 ray;
      void main(){
        gl_FragColor=vec4(clouds(normalize(ray)),1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  // Shade clouds only where the opaque street and buildings left sky.
  sky.renderOrder=9;
  scene.add(sky);

  // Project the fading print back onto a plane at the main arches. A
  // screen-fixed photo would leave a double image as soon as we turn.
  const exposure = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,transparent:true,
    vertexShader:`
      uniform mat4 lensA,lensB;
      uniform vec2 frame;
      varying vec3 printCoord;
      void main(){
        vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        vec3 ray=vec3((position.xy+projectionMatrix[2].xy)/focal,-1.);
        float depth=frame.y>0. ? 106. : 49.;
        vec4 world=vec4(cameraPosition+depth*(ray*mat3(viewMatrix)),1.);
        printCoord=(frame.y>0. ? lensA*world : lensB*world).xyw;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D printA,printB;
      uniform vec2 frame;
      uniform float widthRatio;
      varying vec3 printCoord;
      void main(){
        vec2 uv=.5+.5*printCoord.xy/printCoord.z;
        vec2 bounds=min(uv,1.-uv);
        float still=smoothstep(.9,1.,abs(frame.y));
        if(frame.x*widthRatio<=1.50001) bounds.x+=.045*still;
        if(frame.x<=1.00001) bounds.y+=.095*still;
        float border=smoothstep(.0,.045,bounds.x)*smoothstep(.0,uv.y<.5 ? .095 : .044,bounds.y);
        vec3 rgb=frame.y>0. ? texture2D(printA,uv).rgb : texture2D(printB,uv).rgb;
        gl_FragColor=vec4(rgb,border*abs(frame.y));
        #include <colorspace_fragment>
      }`
  }));
  exposure.name='Original exposure';
  exposure.renderOrder=10;
  exposure.frustumCulled=false;
  scene.add(exposure);
  return exposure;
};
