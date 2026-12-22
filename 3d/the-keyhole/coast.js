// The Keyhole • metres, x to the right, d toward the arch (Three.js z = -d).
// Camera rays are calibrated to the 31 mm frame, including its upward pitch.
window.createCoast = async function (renderer, camera, tex, mobile) {
  'use strict';
  // Let input and the museum transition run between batches of survey rows.
  // A hidden, prewarmed iframe may not receive animation frames.
  let sliceStart=performance.now();
  async function checkpoint(){
    if(performance.now()-sliceStart<8)return;
    if(window.scheduler?.yield)await window.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    sliceStart=performance.now();
  }
  const T=THREE, survey=window.keyholeSurvey, scene=new T.Scene();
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
  function contour(map){
    const canvas=document.createElement('canvas');
    const w=canvas.width=map.image.width,h=canvas.height=map.image.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(map.image,0,0);
    const p=ctx.getImageData(0,0,w,h).data;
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
  let seed=5382;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const grain=new Uint8Array(256*256*4);
  for(let i=0;i<grain.length;i++) grain[i]=rand()*256;
  const noise=new T.DataTexture(grain,256,256,T.RGBAFormat);
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;noise.needsUpdate=true;
  const uniforms={clock:{value:0},grain:{value:noise},alignLight:{value:1}};
  for(const [key,map] of Object.entries(tex)) uniforms[key]={value:map};
  // All reference maps are display-referred and use top-left photo coordinates.
  const header=`
    varying vec2 st;
    varying vec3 P;
    uniform float clock,alignLight;
    uniform sampler2D grain,massif,skyGrade;
    float sat(float x){return clamp(x,0.,1.);}
    float sq(float x){return x*x;}
    float n(vec2 q){return texture2D(grain,(q+.5)/256.).r;}
    vec3 lightDelta(vec3 encoded){return 2.*(encoded-128./255.);}
    vec3 sceneColor(vec2 q){
      vec2 uv=q/vec2(1380.,913.7);
      vec3 delta=lightDelta(texture2D(skyGrade,uv).rgb);
      vec3 rock=texture2D(massif,uv).rgb;
      return clamp(rock+delta,0.,1.);
    }
    vec2 projectPrint(vec3 ray){
      float z=-ray.z*.99144+ray.y*.13057;
      return vec2(690.,456.85)+1200.*vec2(ray.x,-ray.y*.99144-ray.z*.13057)/max(.001,z);
    }
    ${window.keyholeAperture.glsl}
    vec3 softLight(vec3 c,vec3 light){return 1.-(1.-c)*exp(-light);}
  `;
  const basic=`void main(){
    st=uv;P=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`;
  function shader(fragment,vertex=basic,{passage=false,stone=false,...extra}={}) {
    if(!extra.transparent){
      // Apply the same optical path to the ocean, rocks, sky and hills,
      // even if the individual surface shader returns early.
      const point=fragment.includes('uniform sampler2D profile;')?'cameraPosition+P':'P';
      const lit='scatterLight(gl_FragColor.rgb,'+point+')';
      const output=passage||stone?'stoneLight('+lit+')':lit;
      fragment=(passage?'#define PASSAGE\n':'')+window.keyholeLight+fragment.replace('void main()', 'void surfaceColour()')+
        '\nvoid main(){surfaceColour();gl_FragColor.rgb='+output+';}';
    }
    return new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:header+vertex,
      fragmentShader:header+fragment,...extra});
  }
  function mesh(g,mat){
    const obj=new T.Mesh(g,mat);scene.add(obj);return obj;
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
  const F=1200,H=2.17,tilt=Math.atan((615-456.85)/F), C=cos(tilt), S=sin(tilt);
  function ray(u,v,d) {
    const t=(456.85-v)/F;
    return [(u-690)*d/F/(C-t*S), H+(S+t*C)*d/(C-t*S),d,u,v];
  }
  function depth(u,v) {
    const x=clamp(u/5,0,275.999),y=clamp((v-160)/5,0,107.999);
    const i=floor(y)*277+x;
    return mix(sample(survey.depth,i),sample(survey.depth,i+277),y-floor(y))*.01;
  }
  // Meet the clouds above the formation at the edge of the original
  // field of view, then unwrap the opposite sky by bearing and elevation.
  const altocumulus=window.keyholeClouds(T,grain,mobile);
  uniforms.cloudField={value:altocumulus.field};
  // Rotate the dome with the view in both passes. Only the cloud heights
  // should produce parallax, never the radius of the enclosing sphere.
  const skyVertex=`void main(){
    st=uv;P=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*P,1.);
  }`;
  const sky=mesh(new T.SphereGeometry(730,72,40),shader(`
    uniform sampler2D profile;
    uniform sampler2D afterglow,pacific,zenith,inlandSky;
    ${altocumulus.glsl}
    void main(){
      vec3 r=normalize(P);
      float el=asin(clamp(r.y,-1.,1.)),a=atan(r.x,-r.z);
      float f=exp(-abs(a)*.97);
      vec2 uv=vec2(.48+.409*r.x+.077*r.z,.97-.89*r.y-.067*r.x);
      uv+=vec2(.012*sin(3.4*r.z+.026*clock),.035*r.z);
      vec3 clouds=texture2D(afterglow,vec2(.972-.954*uv.x,.19+.711*uv.y)).rgb;
      float tone=clamp((clouds.g-.377)*2.39,.0,1.);
      float h=smoothstep(-.015,.35,el);
      vec3 horizon=mix(vec3(.85,.676,.69),vec3(1.,.714,.297),f);
      vec3 dusk=mix(vec3(.42,.409,.61),vec3(.73,.52,.64),f);
      vec3 c=mix(horizon,mix(vec3(.65,.574,.69),dusk,h),smoothstep(-.07,.21,el));
      c=mix(c,vec3(1.,.843,.78),tone*(.45+.51*f)*smoothstep(.01,.20,el));
      c+=(tone-.5)*vec3(.154,.155,.15);
      c+=vec3(.145,.095,.095)*exp(-sq((el-.112)/.087));
      c+=vec3(.13,.118,.0)*exp(-sq(el/.046))*f;
      c=mix(c,vec3(.34,.39,.54)+.1*tone,smoothstep(.43,1.5,el));
      vec3 upper=highCloudRay(r);
      vec2 q=projectPrint(upper);
      float line=texture2D(profile,vec2(q.x/1380.,.5)).r*914.;
      float glow=exp(-sq((el-.32)/.34)-sq((a-.2)/.47));
      c=mix(c,vec3(1.,.796,.738),glow*.42);
      // Carry the sunset out past the original 31 mm frame. The broken
      // rows on the right recede towards the bright water, while the
      // larger overhead clouds use a polar cap, independent of yaw.
      float altitude=asin(clamp(upper.y,0.,1.));
      float bearing=atan(upper.x,-upper.z);
      float sea=.992-1.49*altitude+.291*altitude*altitude;
      vec2 westUV=vec2(.5+.462*atan(1.72*bearing),sea);
      vec3 west=cloudPlate(pacific,westUV);
      west+=vec3(.026,.019,.031)*smoothstep(.07,.49,altitude);
      west+=vec3(.053,.04,.023)*exp(-sq((el-.032)/.044))*(.57+f);
      float east=atan(upper.x,upper.z);
      vec2 wrapUV=vec2(.5-.195*east,.995-1.231*altitude);
      vec3 opposite=cloudPlate(inlandSky,wrapUV);
      opposite+=vec3(.115,.042,.006)*exp(-sq((el-.036)/.182))*(.62+f);
      opposite*=vec3(.957,.908,.907)+f*vec3(.108,.075,.062);
      float land=smoothstep(.673,1.032,abs(bearing));
      vec3 air=mix(west,opposite,land);
      vec2 highUV=.5+.539*vec2(upper.x,-upper.z)/(.826+.3*max(0.,upper.y));
      vec3 high=cloudPlate(zenith,highUV);
      high+=vec3(.041,.024,.035)*(1.-land)*(1.-smoothstep(.686,.968,altitude));
      float cover=mix(smoothstep(.495,.76,altitude),smoothstep(.464,.795,altitude),land);
      air=mix(air,high,cover);
      // Keep the approved light through the actual passage, including
      // the narrow halo on the water seen from either side of its jambs.
      float slot=(1.-smoothstep(.162,.355,abs(a)))*(1.-smoothstep(.076,.167,el));
      c=mix(air,c,slot);
      // Preserve the cloud registration and measured pinks of the print
      // right down to the skyline. Only sky may crossfade into the dome.
      float margin=min(min(q.x,1380.-q.x),q.y);
      float paper=smoothstep(0.,100.,margin)*(1.-smoothstep(line-86.,line-5.,q.y))*smoothstep(.5,.8,-upper.z);
      paper*=1.-smoothstep(289.,440.,q.y);
      c=mix(c,sceneColor(q),paper);
      float strength=smoothstep(.097,.29,el)*(1.-slot)*mix(.64,.24,paper);
      c=cloudLight(c,r,strength);
      gl_FragColor=vec4(c,1.);
    }`,skyVertex));
  // Guard against the stone bleeding into the clouds in a side view.
  // The small skerry in the print at the extreme left has its own limit.
  const skyLimit=new Uint8Array(690);
  for(let i=0;i<skyLimit.length;i++){
    let h=557+56*smooth(11,25,i);
    for(let j=-20;j<=20;j++)h=min(h,sample(survey.top,i*4+j*2)-7+j*j*.063);
    skyLimit[i]=h*255/914;
  }
  const lineTex=new T.DataTexture(skyLimit,skyLimit.length,1,T.RedFormat);
  lineTex.minFilter=lineTex.magFilter=T.LinearFilter;lineTex.needsUpdate=true;
  uniforms.profile={value:lineTex};
  sky.renderOrder=5;
  // Register the two generated surfaces in the camera coordinates of
  // print 66. Their separate corrections account for the broad glow
  // of the exposure while leaving the pores, cracks and edges intact.
  const fissures=`
    uniform sampler2D joint,portal,portalGrade;
    vec3 warmth(vec2 uv){return lightDelta(texture2D(portalGrade,uv).rgb);}
    vec3 recorded(vec2 q){
      vec2 uv=(q-vec2(580.76055,518.16779))/vec2(232.5793,194.083);
      vec2 edge=min(uv,1.-uv);
      float f=smoothstep(.001,.087,min(edge.x,edge.y));
      vec3 detail=texture2D(portal,uv).rgb+warmth(uv);
      return mix(sceneColor(q),clamp(detail,0.,1.),f);
    }
    vec3 schist(vec3 p,vec3 N) {
      vec3 w=pow(abs(N),vec3(3.));
      w/=max(.001,w.x+w.y+w.z);
      p*=vec3(.19,-.21,.19);
      p.y+=.052*sin(10.*p.z+4.*p.x);
      return texture2D(joint,p.zy).rgb*w.x+texture2D(joint,p.xz).rgb*w.y+
             texture2D(joint,p.xy).rgb*w.z;
    }
  `;
  const rind=fissures+window.keyholeWash+`
    // Carry the measured colour of the long exposure over the real folds.
    // Sample the broad glow separately from the grain. This correction
    // belongs to the stone, so it cannot mask the sea, spray or sky.
    vec3 stoneLight(vec3 c){
      vec2 q=projectPrint(P-vec3(0.,2.17,0.));
      vec2 eye=cameraPosition.xy-vec2(0.,2.17);
      float d=-cameraPosition.z;
      float match=exp(-sq(eye.x/(6.3-.115*d))-.036*sq(eye.y)-.00093*sq(d));
      float region=smoothstep(536.,584.,q.x)*(1.-smoothstep(767.,828.,q.x))*
        smoothstep(502.,548.,q.y)*(1.-smoothstep(662.,682.,q.y));
      vec2 uv=(q-vec2(580.76055,518.16779))/vec2(232.5793,194.083);
      vec3 envelope=clamp(textureLod(portal,uv,3.18).rgb+warmth(uv),0.,1.);
      vec3 ink=recorded(q);
      float hot=smoothstep(.39,.91,envelope.r);
      vec3 grade=mix(ink,envelope,.13+.51*hot);
      float outer=smoothstep(.46,.96,grade.r);
      // Let each moving wave shade the bottom of the jamb. The registered
      // amber tone belongs to the dry wall above the moving wash.
      vec2 waterPoint=vec2(P.x,-P.z);
      float damp=P.y<1.27?1.-smoothstep(-.22,.72,P.y-runup(waterPoint)):0.;
      float a=region*match*(1.-.86*damp);
      // Even the occluded return catches warm diffuse light from the sea.
      // Reduce the contrast of the facets just within the rim.
      float wrap=smoothstep(643.,694.,q.x)*(1.-smoothstep(732.,753.,q.x))*
        smoothstep(564.,594.,q.y)*(1.-smoothstep(661.,687.,q.y));
      c=max(c,vec3(.32,.15,.064)*wrap*alignLight);
      return mix(c,grade,a*mix(.88,.935,outer));
    }
    vec3 outsideStone(vec2 coord){
      vec3 c=recorded(coord);
      vec3 g=normalize(cross(dFdx(P),dFdy(P)));
      // The photograph includes suspended spray: retain its sandstone
      // colour but remove baked light where the live volume will replace it.
      float hot=smoothstep(.28,.74,c.r-c.b)*smoothstep(.41,.85,c.r);
      float cloud=hot*smoothstep(576.,615.,coord.y)*smoothstep(295.,520.,coord.x)
        *(1.-smoothstep(732.,755.,coord.x));
      vec3 vein=schist(P,g);
      vec3 dark=vein*vec3(.67,.47,.4)+vec3(.094,.046,.031);
      c=mix(c,dark,cloud);
      float side=1.-alignLight;
      vec3 cracks=texture2D(joint,P.xy*vec2(.076,-.083)+P.z*.026).rgb;
      vec3 cut=texture2D(joint,P.zy*vec2(.103,-.097)+P.x*.025).rgb;
      vec3 strata=mix(cracks,cut,smoothstep(.34,.89,abs(g.x)));
      c=c*(1.-.26*side)+strata*vec3(.29,.244,.225)*side;
      return c+(strata-.29)*side*.25;
    }`;
  const face=shader(rind+`
    void main(){
      gl_FragColor=vec4(washOverRock(outsideStone(st)),1.);
    }`,basic,{stone:true});
  // The lip, flake underneath it and scallop on the right are traced
  // separately from the dark buttress visible through them in print 66.
  const crown=[[668,588.7],[672,587.8],[676,587.5],[680,587.8],[685.6,587.6],
    [687.7,590.1],[689,590.7],[690.4,590.2],[692,590.6],[695.7,589.4],
    [696.2,587.13],[697.6,587.4],[699.5,589.8],[704.2,591.14],[706.3,591.07],
    [708.6,592.16],[713.3,591.85],[717,592.4],[717.4,591.41],[719.6,593.62],
    [724.2,595.2],[725.4,596.75],[726.5,601.2],[727.7,601.4],[729.8,601.2],
    [730.7,599.62],[733,600.25],[735,602.5]];
  // Trace the nearest edge of the overhang separately from the silhouette
  // against the sea. The recess above the bright opening is open volume.
  const eave=[[657,562],[661,561],[662,559],[666,559.3],[671,554.6],[679,552.8],
    [682,553.9],[689,551],[696,553.3],[699,554],[701,552],[708,555.2],
    [718,554.9],[720,553.7],[723,556.4],[730,556.5],[735,558.9],
    [736.7,564.1],[741.2,565.4],[746,565.6],[746.5,571.4],[749,576]];
  const lwall=[[562,657],[569,656.14],[571,657],[576,654.6],[581,654.84],
    [588,652.8],[596,651.32],[601,651.9],[605,651.64],[607,649.17],
    [612,647.03],[616,647.9],[618,646.41],[625,646.78],[631,643.94],
    [641,643.5],[648,644.2],[659,643.2],[664,644.66],[679,644.3]];
  const rwall=[[576,749],[584,748.35],[588,749.4],[591,747.88],[596,747.6],
    [600,749.1],[604,747.2],[607,748.55],[613,747.64],[620,748.96],
    [627,749.7],[631,751.34],[635,750.46],[638,748.62],[642,746.56],
    [646,747.14],[649,747.10],[654,745.44],[656,744],[659,743.6],[664,744.32],
    [669,743.65],[672,742.6],[687,741]];
  const base=[[0,656],[107,658],[218,658],[297,658],[410,666],[560,676],[710,678],[804,684],[915,686],[1050,674],[1130,673],[1230,677],[1369,667]];
  function cliff(u,v,drop=0){
    const b=line(base,u),sky=sample(survey.top,u*2);
    v=max(sky,min(b,v));
    // A few isolated stereo samples lie on the far side of the summit.
    // Keep those depth jumps from pulling thin triangles off the crest.
    const edge=smooth(123,0,v-sky);
    const D=depth(u,v),avg=.5*D+.25*(depth(u-29,v)+depth(u+29,v));
    const ridge=56.3+5.1*smooth(550,195,u)-5.84*smooth(420,1020,u);
    // A stepped eave projects beyond the inner roof. Move the surface
    // along camera rays so that the print stays registered at the tripod.
    const mouth=smooth(570,659,u)*smooth(797,738,u)*smooth(493,568,v);
    const slab=.75*smooth(530,548,v)*smooth(594,572,v)*(.74+.26*cos(.138*u));
    const ledge=.18*sin(.133*u-.22*v)+.079*sin(.69*v+.23*u)+.045*cos(.73*u-.56*v);
    const notch=smooth(552,586,v)*smooth(636,602,v);
    const p=ray(u,v,mix(D,mix(avg,ridge,.75*edge),edge)+mouth*(.49*notch-slab+ledge));
    p[1]-=drop;
    if(drop>0)p[4]=max(sky,v-drop*13);
    return p;
  }
  // A fine cap keeps the serrated silhouette intact even above the coarser
  // interior. The two piers continue below the trough of the waves.
  function across(s,side){
    return side<0?1-(1-s)**1.42:side>0?s**1.42:s;
  }
  async function facePanel(u0,u1,N,stop,side=0) {
    function sampleAt(u,t) {
      const a=sample(survey.top,u*2),b=max(a,stop(u));
      return cliff(u,mix(a,b,t));
    }
    // Seat the last fine row on the straight segments of the coarse
    // row below it. Subsampling the curved surface left pinholes of sky.
    const coarse=i=>sampleAt(mix(u0,u1,across(i/N,side)),.045);
    await grid(N*4,3,(s,t,i,j)=>{
      if(j!==3||i%4===0)return sampleAt(mix(u0,u1,across(s,side)),.045*t);
      const a=floor(i/4),b=coarse(a+1);
      return coarse(a).map((p,k)=>mix(p,b[k],i%4*.25));
    },face);
    await grid(N,96,(s,t)=>sampleAt(mix(u0,u1,across(s,side)),.045+.955*t),face);
  }
  // Single continuous parameter across all panels avoids T-junctions.
  const ceiling=u=>line(crown,u)+sin((u-668)*PI/67)*(.24*sin(2.52*u)+.15*sin(6.82*u));
  const soffit=u=>line(eave,u)+sin((u-657)*PI/92)*(.34*cos(1.71*u)+.12*sin(3.81*u));
  const roof=u=>u<=657?min(line(base,u),562):u>=749?min(line(base,u),576):soffit(u);
  const capN=mobile?101:174,wallN=mobile?84:140;
  await facePanel(1,657,200,roof,-1);
  await facePanel(657,749,capN,roof);
  await facePanel(749,1368,190,roof,1);
  function pier(side,s,t){
    const a=side<0?562:576;
    const v=mix(a,side<0?677:682,min(t,1));
    const x=line(side<0?lwall:rwall,v)+sin(t*PI)*(.19*sin(v*1.42)+.092*cos(v*3.74));
    const u=side<0?mix(1,x,across(s,side)):mix(x,1368,across(s,side));
    const b=line(base,u);
    return cliff(u,mix(max(sample(survey.top,u*2),min(b,a)),b,min(t,1)),max(t-1,0)*66);
  }
  for(const side of [-1,1]){
    await grid(side<0?200:190,wallN+5,(s,t,i,j)=>pier(side,s,j/wallN),face);
  }
  // Three connected sections along the left wall: lip, dark projecting
  // pier and the much brighter rib visible behind it in the close view.
  const inside=shader(rind+`
    varying vec3 facet;
    uniform sampler2D stone;
    void main(){
      vec3 view=normalize(cameraPosition-P);
      vec3 planar=normalize(cross(dFdx(P),dFdy(P)));
      vec3 N=normalize(mix(normalize(facet),planar,.32));
      if(dot(N,view)<0.)N=-N;
      float r=st.x,d=-P.z;
      bool roof=st.y>=0.&&st.y<=1.;
      float y=clamp((3.09-P.y)/3.13,0.,1.);
      vec3 vein=schist(P,N);
      vec3 weights=pow(abs(N),vec3(3.));
      weights/=max(.01,weights.x+weights.y+weights.z);
      vec3 grit=texture2D(stone,P.zy*.84).rgb*weights.x+
        texture2D(stone,P.xz*.84).rgb*weights.y+texture2D(stone,P.xy*.84).rgb*weights.z;
      vec2 wallUV=vec2(.396+.034*sin(.83*r-.63*y)-.041*y,.341+.429*y);
      if(st.y>1.)wallUV=vec2(.871+.064*sin(.55*r-1.7)-.074*y,.348+.42*y);
      vec3 wall=texture2D(portal,wallUV).rgb;
      vec3 under=texture2D(portal,vec2(.395+.222*st.y,.277+.043*sin(.85*r-.64))).rgb;
      vec3 stoneColor=roof?under:wall;
      float tone=dot(vein,vec3(.26,.58,.16));
      float fleck=dot(grit,vec3(.33,.53,.14));
      float patina=sat(.39+.94*tone+.47*fleck);
      float wet=1.-smoothstep(.23,1.75,P.y);
      vec3 rock=stoneColor*vec3(.5,.48,.56)+vein*vec3(.193,.214,.264);
      rock=rock*(.65+.49*patina)+vec3(.066,.071,.089)*(fleck-.29);
      // Each bay receives cool skylight and a sliver of gold along its
      // seaward edge. Warm spray is strongest beyond the second return.
      float edge=pow(1.-sat(dot(N,view)),2.);
      float high=smoothstep(2.45,3.35,P.y);
      float dark=1.-.48*wet-.32*high;
      float cavity=1.-.52*exp(-sq((r-2.29)/.57))-.45*exp(-sq((r-5.61)/1.2));
      rock*=cavity*dark;
      rock+=vec3(.068,.026,.012)*high;
      float top=roof?1.:0.;
      vec4 mask=apertureSample(lightPlane(P),.027);
      float exposure=smoothstep(-.185,.04,d-(35.+22.*mask.w));
      float direct=sat(dot(N,sunRay()))*exposure;
      float breakage=sat((tone-.17)*3.27+.32*fleck);
      float shoulder=exp(-sq((r-1.45)/.34));
      float blade=exp(-sq((r-4.22)/.49));
      float rim=exp(-sq((r-11.49)/.62));
      float stepBack=smoothstep(6.05,8.64,r);
      float bounce=(.014+.053*shoulder+.061*blade+.035*rim+.182*stepBack);
      float facets=sat(.46*edge+.69*max(.0,N.x*.79-N.z*.55)+.72*breakage);
      float gold=(.29*shoulder+.42*blade+.29*rim)*(.15+.85*facets);
      float glint=wet*pow(sat(dot(reflect(-view,N),sunRay())),20.);
      float split=(.21+.53*breakage+.32*fleck+.34*edge);
      float light=(bounce*split+gold*split*split+direct*(.64+.64*edge)*split+.39*glint);
      float shadow=1.-.75*high;
      light*=mix(shadow, .23+.37*smoothstep(2.5,5.5,r),top);
      rock+=vec3(1.078,.596,.203)*light;
      rock+=vec3(.26,.23,.137)*smoothstep(.47,1.28,light);
      rock+=.028*wet*edge*vec3(.64,.72,.94);
      float flash=(.36+.69*breakage+.47*fleck)*pow(sat(1.12-dot(N,view)),3.);
      float lips=shoulder+blade+rim;
      rock+=vec3(.98,.72,.34)*flash*(.07+.93*lips)*(.14+.86*shadow)*(1.-.89*alignLight);
      // Carry the registered outer stone around the edge, then hand off
      // to the depth-mapped interior at different rates on each crag.
      vec2 q=projectPrint(P-vec3(0.,2.17,0.));
      float fade=smoothstep(.034,.78+.42*tone,r);
      vec3 ref=recorded(q);
      float roofGrade=(1.-smoothstep(.53,.858,ref.r))*(1.-smoothstep(585.,605.,q.y));
      float rightGrade=smoothstep(731.,744.,q.x)*(1.-smoothstep(.54,.78,ref.r));
      float grade=max(roofGrade,rightGrade)*alignLight;
      rock=mix(rock,ref+.083*(vein-.31),grade*.956);
      if(fade<1.)rock=mix(outsideStone(q),rock,fade);
      gl_FragColor=vec4(washOverRock(rock),1.);
    }`,`varying vec3 facet;
      void main(){
        st=uv;P=position;facet=normal*(uv.y>1.?-1.:1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,{passage:true});
  // Trace the three visible edges in the same 31 mm coordinates as
  // the rest of the stack. Each lives on a different shelf in depth.
  const nearEdge=[[587,685.5],[593,687.8],[599,689.4],[604,689.65],[609,689.2],
    [615,690.7],[626,689.8],[632,691.1],[638,690.2],[648,689.8],[659,690.1],[672,689.5]];
  const farEdge=[[589,718.2],[595,717.76],[602,717.13],[608,716.9],[619,716.3],
    [625,716.64],[629,717.53],[635,718.16],[648,717.76],[665,716.8]];
  const innerRight=[[595,733.8],[602.3,735.35],[606,734.8],[616,735.26],[626,735.7],
    [632,737],[635.7,737.1],[640.3,735.16],[644.2,733.8],[654,734.65],[658.6,734.5],
    [663,732.7],[669,731.1],[677,734.1]];
  // The portal turns as it recedes. A near return, a recessed bay and
  // the narrow far pier must overlap even when viewed along the passage.
  const westReturn=[[0,-1.14],[.41,-1.07],[.68,-1.11],[1.06,-.95],[1.47,-.99],
    [1.83,-.88],[2.16,-.82],[2.34,-.85],[2.71,-.74],[2.95,-.7],[3.58,-.56]];
  const eastReturn=[[0,1.29],[.33,1.31],[.49,1.45],[.69,1.59],[.8,1.54],[1.08,1.62],
    [1.4,1.72],[1.61,1.77],[1.85,1.72],[2.17,1.7],[2.32,1.67],[2.76,1.49],[3.54,1.43]];
  const capProfile=Array.from({length:capN+1},(_,i)=>{
    const s=i/capN,u=mix(657,749,s),lip=cliff(u,soffit(u));
    return {lip,slope:ray(690,ceiling(mix(668,735,s)),1)[1]-H};
  });
  function inset(p,t,cross){
    const [u,v,d]=p,r=t*15;
    if(!t)return [u,v,d];
    const z=mix(d,55.6+.54*sin(2.13*u+v),t)+sin(PI*t)*(.086*sin(2.63*v+5.4*u)+.036*sin(8.4*v));
    const cap=capProfile[Math.round(cross*capN)];
    const high=cap.lip[1],top=H+cap.slope*z;
    const arch=sin(PI*cross);
    // Three offset rock shelves. The trailing one is the actual dark line
    // against the water. The first two expose their undersides to the eye.
    const k=r+smooth(0,.84,r)*(.21*sin(8.6*cross)+.093*sin(23.*cross));
    const toe=smooth(.15,1.34,k)*.28+smooth(1.82,2.58,k)*.31+smooth(3.27,4.72,k)*.41;
    const carving=.087*cos(5.1*r+2.3*u)+.058*sin(3.25*r-9.1*u)+
      .032*cos(13.8*r-7.4*u)+.013*sin(27.7*u-19.6*r)+.007*cos(64.2*u+36.*r);
    const cut=toe*(top-high)+.135*smooth(4.86,6.2,r)+.74*smooth(5.36,14.,r);
    const rim=smooth(-.35,high,v)**1.43;
    let y=v+rim*cut+smooth(0,.8,r)*(.046*sin(4.14*r-.88*v)+carving*(.29+.55*rim+.23*arch));
    const scale=(z*C+S*(y-H))/F;
    const row=456.85+(z*S-C*(y-H))/scale;
    const first=(line(nearEdge,row)-690)*scale;
    const last=(line(farEdge,row)-690)*scale;
    const right=(line(innerRight,row)-690)*scale;
    const seam=.18*sin(3.7*y+.4)+.068*cos(7.7*y-.36)+.028*sin(21.*y+1.1);
    const q=r+.77*seam*smooth(0,.69,r);
    let west=mix(u,line(westReturn,y),smooth(.06,1.48,q));
    west-=.29*smooth(1.53,2.11,q);
    west=mix(west,first-.33,smooth(2.09,3.29,q));
    west=mix(west,first,smooth(3.54,4.2,q))-.87*smooth(4.27,5.22,q);
    west=mix(west,last-.314,smooth(6.93,9.04,q));
    west=mix(west,last,smooth(9.77,11.7,q))-.24*smooth(12.02,14.8,q);
    // Keep the front of the right pier outside the rear profile. Facing
    // the camera, its enormous outer shoulder hides a smaller wet foot.
    const notch=.136*smooth(.0,.26,y)*smooth(1.5,.6,y);
    let east=mix(u,line(eastReturn,y)+.17-notch,smooth(.2,1.88,q));
    east+=.26*smooth(1.91,2.53,q);
    east=mix(east,line(eastReturn,y),smooth(2.61,4.11,q));
    east+=.163*max(0,r-4.31)+.61*smooth(4.37,5.08,r);
    east+=.115*sin(2.55*r+1.72*y)*smooth(4.3,6.1,r);
    const chip=.031*sin(y*8.8+6.9*r)+.019*cos(21.24*y+9.3*r)+
      .009*sin(24.2*r+43.*y)+.006*sin(31.6*r-58.*y);
    const flutes=.133*sin(3.27*r-2.23*y)+.061*sin(6.42*r-2.42*y)+.059*cos(4.3*y+.7*r);
    const edge1=smooth(3.14,3.94,q)*smooth(5.19,4.38,q),edge2=smooth(9.1,11.4,q);
    const rough=(chip+flutes+seam*.243)*smooth(0,.69,r);
    west+=rough*(1.-.92*max(edge1,edge2));
    east=mix(east+rough,right+rough*.069,smooth(2.8,3.94,q)*smooth(5.54,4.34,q));
    east=mix(east,max(east,right+chip*.17),smooth(.04,1.1,r));
    const x=mix(west,east,cross);
    // A continuous recessed lip. Keep the seaward vault above its
    // silhouette so it never prints as a second dark zigzag on the sky.
    const col=clamp(690+x/scale,668,735);
    const target=ray(690,ceiling(col),z)[1];
    const rise=.19*min(2,abs(r-4.56))+.024*carving;
    const edge=smooth(2.84,4.46,r)*smooth(6.71,4.72,r);
    y+=smooth(.67,1,rim)*smooth(1.94,3.38,r)*(mix(max(y,target+rise),target+rise,edge)-y);
    return [x,y,z];
  }
  const tunnelN=mobile?124:198;
  const vault=await grid(capN,tunnelN,(s,t,i)=>[
    ...inset(capProfile[i].lip,t,s),15*t,s],inside);
  vault.geometry.computeVertexNormals();
  for(const side of [-1,1]){
    const edge=Array.from({length:wallN+6},(_,j)=>pier(side,side<0?1:0,j/wallN));
    const jamb=await grid(tunnelN,wallN+5,(t,s,i,j)=>[
      ...inset(edge[j],t,side<0?0:1),15*t,side<0?-1:2],inside);
    jamb.geometry.computeVertexNormals();
  }
  const waterline=[];
  for(const side of [-1,1]){
    for(let i=0;i<=246;i++)waterline.push(pier(side,i/246,1));
    for(let i=0;i<=94;i++)waterline.push(inset(pier(side,side<0?1:0,1),i/94,side<0?0:1));
  }
  await checkpoint();
  const aperture=window.keyholeAperture.bake(T,scene.children.filter(o=>o.material===face||o.material===inside),mobile);
  uniforms.aperture={value:aperture};

  // The sweep to the right of the Keyhole. The offshore stack, distant
  // watershed and nearest headland occupy separate depth ranges.
  async function offshoreStack(){
    const {top,relief}=contour(tex.stack);
    const mat=shader(`uniform sampler2D stack,joint;
      varying vec3 slope;
      void main(){
        vec3 c=texture2D(stack,st).rgb;
        vec3 N=normalize(slope);
        float light=sat(dot(N,normalize(vec3(.17,.41,-.82))));
        float fog=.09+.13*exp(-max(0.,P.y)*.66)
           +.109*smoothstep(81.,237.,length(cameraPosition-P));
        c=c*vec3(.874,.804,.931)+vec3(.019,.018,.032);
        float escarpment=1.-smoothstep(1.3,9.5,P.y);
        vec3 cracks=texture2D(joint,P.zy*vec2(.057,-.093)+P.x*.023).rgb;
        c+=.28*(cracks-.31)*escarpment;
        c*=.89+.129*light+.05*sat(N.y);
        c+=vec3(.038,.014,.006)*light;
        c=mix(c,vec3(.92,.61,.61),fog);
        gl_FragColor=vec4(c,1.);
      }`,`varying vec3 slope;
      void main(){
        P=position;st=uv;slope=-normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`);
    const geom=(await grid(mobile?363:680,39,(s,t)=>{
      const phi=mix(40.7,54.4,s)*PI/180;
      const u=.004+.992*s,edge=top(u),v=mix(edge,.967,t);
      const observed=.043*max(0,247.35-sample(survey.stack,s*1700));
      const taper=smooth(1,.977,s)*smooth(.0,.013,s);
      const y=mix(mix(observed,(.968-edge)*11.5,.29)*taper,-1.64,t);
      const q=s-.166*(1-t);
      const channel=q+.019*sin(11*s+2*t)+.011*sin(22*s-3*t);
      const flutes=.54*cos(18*channel-1.7*t)+.33*sin(35*channel+1.83*t)+.065*cos(97*channel+.52*sin(13*t));
      const beds=.089*sin(177*s+t*14)+.046*sin(286*s+t*30)+.012*cos(713*s+t*92);
      const r=151+7*sin(7*s)+5*sin(17*s)+.72*y+1.73*flutes*(1.-.37*t)+beds-relief(u,v);
      return [r*sin(phi),y,r*cos(phi),u,v];
    },mat)).geometry;
    geom.computeVertexNormals();
  }
  await checkpoint();
  await offshoreStack();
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
  const stones=[], obstacles=[];
  // Position individual tide rocks by their contact point in the print.
  function outcrop(u,v,w,h) {
    const [a,b]=ray(u,v,1);
    const d=H/(H-b), x=a*d;
    stones.push([x,d,w*.5*d/F,h*d/F]);
  }
  [[29,739,53,17],[62,736,34,17],[93,734,28,11],[126,742,48,9],
    [148,738,62,17],[190,706,45,9],[223,746,45,15],[250,743,30,9],
    [284,748,28,11],[316,735,38,16],[343,737,39,11],[358,732,31,24],
    [382,730,24,13],[386,712,53,28],[407,750,21,8],[451,743,20,11],
    [485,750,19,9],[518,752,40,16],[513,720,34,18],[530,719,31,9],
    [616,754,25,8],[627,733,24,11],[651,748,20,10],[686,710,29,10],
    [782,761,36,17],[805,761,34,12],[778,705,20,10],[811,708,17,9],
    [833,713,22,8],[842,758,29,13],[891,762,25,8],[904,722,62,17],
    [925,732,44,12],[948,723,35,15],[955,794,92,8],[994,741,44,12],
    [1025,726,26,9],[1068,687,44,25],[1126,750,41,9],[1195,765,36,13]]
    .forEach(row=>outcrop(...row));
  // Cluster the larger boulders against the back of the sand. A sparse
  // scatter of smaller, partly buried stones leads back out to the swash.
  const piles=[[31,-8,1.12],[26,-12,.84],[21,-17,1.23],[15,-21,.95],
    [7,-23,.55],[-26,-7,.66],[-27,4,.87],[-29,11,.74],[37,2,.91],[34,11,.48]];
  for(const [x,d,w] of piles){
    for(let i=0;i<11;i++){
      const s=i===0?w:w*(.1+.68*rand()**2);
      stones.push([x+(rand()-.5)*6*w,d+(rand()-.5)*4*w,s,s*(.61+rand()*.85)]);
    }
  }
  for(const [x,d,w,h] of [[12,-7,.52,.39],[12.7,-7.2,.29,.21],[13,-6.86,.14,.082],
    [-11.8,-4,.36,.21],[-12.1,-4.42,.16,.092],[-16.7,6.9,.39,.26],
    [17.16,3,.64,.53],[18.09,3.27,.45,.36],[17.34,3.78,.21,.09],[16.63,3.62,.139,.087],
    [10.46,11,.32,.19],[10.2,10.74,.16,.09],[-13,18,.25,.135],[11.2,14.57,.37,.22]]){
    stones.push([x,d,w,h]);
  }
  for(let i=0;i<45;i++){
    const x=rand()*49-24;
    if(abs(x)<8)continue;
    const w=.025+.101*rand()**2;
    stones.push([x,shore(x)-rand()*20,w,w*(.27+.44*rand())]);
  }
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
  const inland=await makeBackshore({T,grid,shader,line,ground,tex,mobile,smooth,contour,detailGLSL});
  const north=await makeNorthshore({checkpoint,T,grid,shader,sample,line,survey,ground,tex,mobile,smooth,contour,detailGLSL,
    shoulderJoin:inland.shoulderJoin});
  const west=await makeHeadland({T,grid,shader,sample,line,survey,ground,tex,mobile,contour});
  waterline.push(...west.waterline);
  stones.push(...west.stones,...inland.rubble,...north.stones);
  // A few pockets of dark gravel collect on the lee side of sand drifts.
  // Keep the path to the arch open and preserve the main stone profiles.
  const rockSeed=seed;
  for(const [x,d] of [[-14,-9],[-16,-14],[-5,-16],[-2,-6],[5,-14],[16,-16],[16,-9],[23,-2],[-18,1]]){
    const phi=rand()*2*PI;
    for(let i=0;i<19;i++){
      const dist=rand()**2*3.4, a=phi+.63*(rand()-.5);
      const w=.016+.072*rand()**4;
      stones.push([x+dist*cos(a),d+dist*sin(a),w,w*(.19+.41*rand()),true]);
    }
  }
  seed=rockSeed;
  const startOfTalus=stones.length;
  stones.push(...inland.talus);
  // The six profiles came from radial measurements of the rock atlas.
  // Each ring sweeps around 3D stone, then recedes onto the opposite face.
  // Reproject the front over the ridge and use world-space grain on the flanks.
  const rockMat=shader(detailGLSL+`
    uniform sampler2D blocks,stone,cobbles,strata,joint,bluff;
    varying vec3 smoothNormal;
    varying vec2 properties;
    void main(){
      vec3 norm=normalize(smoothNormal),dir=normalize(cameraPosition-P);
      vec3 weight=pow(abs(norm),vec3(4.));weight/=dot(weight,vec3(1.));
      vec3 q=P*1.18;
      vec3 fine=texture2D(stone,q.yz).rgb*weight.x+texture2D(stone,q.xz).rgb*weight.y+
        texture2D(stone,q.xy).rgb*weight.z;
      float talus=step(7.5,properties.y);
      float split=step(4.5,properties.y)-talus;
      float sandStone=step(1.5,properties.y)-split-talus;
      float height=properties.y-3.*sandStone-6.*split-9.*talus;
      vec3 base=mix(texture2D(blocks,st,-.32).rgb,texture2D(cobbles,st,-.25).rgb,sandStone);
      float neutral=dot(base,vec3(.35,.45,.20));
      base=mix(base,vec3(neutral),.34);
      float atlas=smoothstep(.083,.51,abs(properties.x))*(1.-smoothstep(.73,.912,neutral));
      vec3 rock=mix(fine*1.29,base,atlas);
      float sun=max(0.,dot(norm,normalize(vec3(.48,.27,-.79))));
      float sky=sat(norm.y*.5+.5);
      float rim=pow(1.-sat(dot(norm,dir)),3.);
      float light=exp(-sq((P.x-beamX(-P.z))/2.34))*smoothstep(-4.,10.,-P.z);
      float wet=1.-smoothstep(.03,.72,P.y);
      float gloss=pow(sat(dot(reflect(-dir,norm),normalize(vec3(.23,.33,-1.)))),21.);
      rock=rock*vec3(.91,.81,.864)*(.61+.3*sky+.29*sun)*mix(1.,.56,wet)+.18*(fine-.25);
      rock*=.56+.44*smoothstep(.0,.32,height);
      rock+=vec3(.017,.013,.028)+vec3(.124,.054,.027)*sun;
      rock+=wet*((.16*rim+.101*pow(sky,6.))*vec3(.72,.73,.95)+gloss*vec3(.36,.24,.19));
      vec3 matte=mix(base,fine*vec3(1.25,1.04,.92),.12+.43*(1.-atlas));
      matte*=vec3(.965,.82,.77)*(.6+.32*sky+.12*sun);
      matte+=vec3(.055,.032,.047)+.13*(fine-.25);
      matte*=.54+.46*smoothstep(.0,.31,height);
      rock=mix(rock,matte,sandStone);
      // Chipped quartz and slate show through the worn rinds of the
      // larger northern boulders. Keep their own colour in the shadows.
      if(split>.5){
        // Use all three planes for the crown. The cross-section alone
        // collapses to stripes when looking down on an exposed slab.
        vec3 a=vec3(.419*P.x,-.527*P.y,.419*P.z);
        vec3 layer=texture2D(joint,a.zy).rgb*weight.x+texture2D(joint,a.xz).rgb*weight.y+
          texture2D(joint,a.xy).rgb*weight.z;
        vec3 leaf=details(strata,vec2(a.z*.76-a.x*.65,a.y+.25*a.x+.16*a.z));
        float facing=abs(dot(norm,vec3(.711,.211,.671)));
        float face=atlas*smoothstep(.09,.46,facing);
        vec3 mineral=vec3(.393,.327,.291)+vec3(.68,.601,.525)*(neutral-.33)*atlas;
        mineral+=.46*leaf*face+.48*(fine-.24)+(.94-.51*face)*(layer-.303);
        mineral*=.60+.26*sky+.25*sun;
        mineral*=.47+.53*smoothstep(.0,.34,height);
        rock=mix(rock,mineral,.88-.24*face);
      }
      if(talus>.5){
        vec3 a=P*vec3(.274,-.372,.274);
        vec3 layer=texture2D(bluff,a.zy).rgb*weight.x+texture2D(bluff,a.xz).rgb*weight.y+
          texture2D(bluff,a.xy).rgb*weight.z;
        vec3 sand=layer*vec3(.554,.508,.517)+vec3(.081,.086,.101);
        sand+=.18*(fine-.24)+.24*(neutral-.343)*atlas;
        sand*=.61+.32*sky+.39*sun;
        sand*=.53+.47*smoothstep(.0,.29,height);
        rock=mix(rock,sand,.61);
      }
      float inland=smoothstep(18.,28.,P.z);
      rock=mix(rock,rock*vec3(1.09,1.02,.992)+vec3(.039,.017,.008),inland);
      rock=mix(rock,vec3(.64,.44,.47),smoothstep(16.,73.,length(P-cameraPosition))*.18);
      rock=softLight(rock,vec3(1.76,.60,.061)*light*(.072+.9*sun+gloss+.32*rim));
      gl_FragColor=vec4(rock,1.);
    }`,`attribute vec2 relief;varying vec2 properties;varying vec3 smoothNormal;
    void main(){
      st=uv;P=position;smoothNormal=normal;properties=relief;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`);
  // Allocate each buffer once, in the same order as the seeded rock profiles.
  function segments(x,d,w,remote){
    return !remote&&w>.18&&abs(x)<24&&d> -22?(mobile?48:72):w>.47?36:18;
  }
  const bands=n=>n===72?23:n===48?16:n===36?12:7;
  let vertices=0,indices=0;
  for(const [x,d,w,,remote] of stones){
    const n=segments(x,d,w,remote),m=bands(n);
    vertices+=n*(m+1);indices+=n*m*6;
  }
  const pos=new Float32Array(3*vertices),uvs=new Float32Array(2*vertices);
  const properties=new Float32Array(2*vertices),idx=new Uint32Array(indices);
  let offset=0,cursor=0;
  for(const [index,[x,d,w,h,remote]] of stones.entries()){
    if((index&15)===0)await checkpoint();
    const talus=index>=startOfTalus;
    const bed=ground(x,d),y=max(bed-h*.085,-.066);
    const root=max(0,y-bed+h*.085);
    if(w>.23&&h>.20&&d<shore(x)+5.1)obstacles.push([x,d,w+.18]);
    const phase=rand()*6.28,angle=Math.atan2(x,d)+(rand()-.5)*1.46;
    const N=segments(x,d,w,remote),M=bands(N);
    const land=bed>.065;
    const facet=.5+.5*sin(13.27*x+45.68*d+2.89*w);
    const rounded=!talus&&land&&(x< -6?facet<.76:facet<.204);
    const split=rounded&&x>6&&w>.26;
    const profileIndex=floor(6*rand());
    const [cx,cy,wide,high,profile]=talus?window.blockProfiles[[1,0,4,2,0,5][profileIndex]]:
      split?window.blockProfiles[[0,1,5,2,1,0][profileIndex]]:
      (rounded?window.cobbleProfiles:window.blockProfiles)[profileIndex];
    const fat=.47+.43*rand(),slope=rand()*.33-.165;
    const sink=land?.18+.199*(.5+.5*sin(x*9.1-d*8.41)):.085;
    for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
      const k=offset+j*N+i,l=offset+j*N+(i+1)%N;
      const theta=i/N*2*PI,b=j/M*PI;
      const r=profile[i*144/N]*sin(b);
      const du=r*cos(theta),dv=r*sin(theta);
      const u=2*du/wide,v=.4-dv/high;
      const chip=rounded&&!split?.952+.036*sin(4*u+2*v+phase):
        .91+.084*sin(7*u+3*v+phase)+.077*sin(8*v-3*u+phase)+.029*sin(u*17+v*5);
      // The feet of the drowned stones flare into shelves. Keep the
      // textured crown above the root even at the bottom of a trough.
      const shelf=smooth(.74,.05,v)*smooth(.08,.28,root);
      const buried=land?smooth(.55,.06,v):0;
      const skirt=1.+shelf*(.42+.19*sin(5*theta+phase))+buried*(.21+.119*sin(4*theta+phase));
      const bevel=split||talus?.074*sin(5*u+phase+3*v)+.046*sin(9*v-4*cos(b)+phase):0;
      const a=(u+bevel)*w*skirt,bz=fat*w*cos(b)*chip*skirt;
      const px=x+a*cos(angle)-bz*sin(angle),pd=d-a*sin(angle)-bz*cos(angle);
      const fracture=split||talus?.104*exp(-(((u-.36*v+.23-.16*cos(b))/.091)**2))+.28*bevel:0;
      const height=h*(v+slope*u-.042*shelf-fracture)-root*smooth(.14,-.14,v);
      // Conform the buried half to the local bed. Sink low edges below
      // the terrain triangles even where the sand slopes away rapidly.
      const foot=land?(buried?(ground(px,pd)-bed)*buried:0)-(sink-.085)*h-.018*buried:0;
      pos[3*k]=px;pos[3*k+1]=y+height+foot;pos[3*k+2]=-pd;
      uvs[2*k]=(cx+du)/1536;uvs[2*k+1]=(cy+dv)/1024;
      properties[2*k]=cos(b);properties[2*k+1]=v+(talus?9:split?6:rounded?3:0)-(sink-.085);
      if(j){
        idx[cursor++]=k-N;idx[cursor++]=l;idx[cursor++]=k;
        idx[cursor++]=l;idx[cursor++]=k-N;idx[cursor++]=l-N;
      }
    }
    offset+=N*(M+1);
  }
  await checkpoint();
  const rocks=new T.BufferGeometry();
  rocks.setAttribute('position',new T.BufferAttribute(pos,3));
  rocks.setAttribute('uv',new T.BufferAttribute(uvs,2));
  rocks.setAttribute('relief',new T.BufferAttribute(properties,2));
  rocks.setIndex(new T.BufferAttribute(idx,1));rocks.computeVertexNormals();mesh(rocks,rockMat);
  // Sun glints on suspended spray. The brightest points stay near the
  // impact zone and settle back into the white water with gravity.
  const drops=new T.BufferGeometry(),seeds=[];
  for(let i=0;i<1350;i++)seeds.push(rand(),rand(),rand());
  drops.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  const glitter=new T.Points(drops,shader(`
    varying float opacity;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.87,.59,opacity*(1.-smoothstep(.03,.5,r)));
    }`,`
    varying float opacity;
    void main(){
      float t=fract(clock*(.44+position.z*.47)+position.x*9.);
      float swell=.54+.44*sin(clock*1.046+position.y*2.);
      float d=38.-position.y*6.-t*.81;
      float y=.08+4.*t*(1.-t)*(.39+2.4*position.z*position.z)*swell;
      P=vec3(beamX(d)+(position.x-.5)*3.4-t*.28,y,-d);
      vec4 pos=viewMatrix*vec4(P,1.);
      gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp(49.*position.z/max(1.,-pos.z),1.,3.);
      opacity=sin(t*3.14159)*(.32+.36*alignLight)*swell;
    }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  glitter.frustumCulled=false;glitter.renderOrder=9;scene.add(glitter);
  // Plumes leave the rock in short bursts. Spawn at the sampled waterline
  // and give the droplets an initial shoreward velocity and a ballistic arc.
  const jets=new T.BufferGeometry(),emitters=[],flight=[];
  for(let i=0;i<(mobile?2500:5700);i++){
    const [x,,d]=waterline[floor(rand()*waterline.length)];
    const throat=i%3===0;
    emitters.push(throat?1.31-.57*rand():x,rand(),throat?40.23+1.93*rand():d);
    flight.push(rand(),rand(),rand());
  }
  jets.setAttribute('position',new T.Float32BufferAttribute(emitters,3));
  jets.setAttribute('launch',new T.Float32BufferAttribute(flight,3));
  const spray=new T.Points(jets,shader(`
    varying vec4 tint;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.06,.5,r)));
    }`,window.keyholeSwell+`
    attribute vec3 launch;
    varying vec4 tint;
    void main(){
      vec2 origin=position.xz;
      float time=fract(clock*(.72+.28*launch.z)+position.y);
      float hit=impact(origin);
      float lit=exp(-sq((origin.x-.23)/2.05));
      float speed=(1.11+3.78*launch.y)*(.36+.57*hit+.17*lit);
      float dt=time*2.*speed/9.81;
      float y=.14+.23*hit+speed*dt-4.905*dt*dt;
      float x=origin.x+dt*((launch.x-.5)*1.73-.92*lit);
      float d=origin.y-.21-dt*(.58+1.38*launch.z);
      P=vec3(x,y,-d);
      vec4 pos=viewMatrix*vec4(P,1.);
      gl_Position=projectionMatrix*pos;
      float fog=smoothstep(.82,.99,launch.z);
      gl_PointSize=clamp((13.+149.*fog)*projectionMatrix[1][1]/max(1.,-pos.z),1.,3.2+18.*fog);
      float strength=sin(3.14159*time)*(.079+.35*hit)*(.57+.43*launch.y);
      vec3 color=mix(vec3(.77,.748,.81),vec3(1.,.68,.24),lit);
      tint=vec4(color,strength*exp(-5.1*fog));
    }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  spray.frustumCulled=false;spray.renderOrder=8;scene.add(spray);
  const tide=await window.createTide({checkpoint,T,scene,renderer,camera,uniforms,shader,grid,ground,shore,mobile,detailGLSL,
    stones,shadows:west.contacts.concat(inland.contacts,north.contacts),waterline});
  await checkpoint();
  const tracks=makeTracks(T,uniforms,shore,tide.height,ground);
  window.MuseumVisit?.addSplats?.('the-keyhole',scene,renderer,camera);
  function render(t) {
    uniforms.clock.value=t;
    const x=camera.position.x, d=-camera.position.z;
    // Align sightline to the inner jamb. Side views gradually lose the sun.
    uniforms.alignLight.value=exp(-Math.pow(abs((x+.017*d)/(9.1-.12*d)),1.63));
    sky.position.copy(camera.position);
    tide.draw();
    renderer.render(scene,camera);
  }
  function dispose(){
    tide.dispose();tracks.dispose();noise.dispose();lineTex.dispose();aperture.dispose();
    altocumulus.field.dispose();
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
  }
  const eye=H-ground(0,0);
  return {render,dispose,ground,shore,eye,tilt,obstacles,tracks,advanceSurf:tide.advance};
};
