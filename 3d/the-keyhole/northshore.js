// North arm of the cove. Surveyed bearings are from the print's tripod.
// The ground and swash use d towards the sea, Three.js uses z = -d.
'use strict';
window.makeNorthshore=async function({checkpoint,T,grid,shader,sample,line,survey,ground,tex,mobile,smooth,contour,detailGLSL,shoulderJoin}){
  const {sin,cos,min,max,floor,abs,pow,PI}=Math,rad=PI/180;
  const mix=(a,b,v)=>a+(b-a)*v;
  const stones=[],contacts=[];
  let seed=43131;
  const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const field=Float32Array.from({length:16384},()=>roll()-.5);
  function noise(x,y){
    const i=floor(x),j=floor(y),a=(i&127)+128*(j&127),b=((i+1)&127)+128*(j&127);
    return mix(mix(field[a],field[b],x-i),mix(field[(a+128)&16383],field[(b+128)&16383],x-i),y-j);
  }
  const vertex=`
    varying vec3 slope;
    void main(){
      P=position;st=uv;slope=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`;
  // Across the far inlet. Keep the photographed bearings and channel,
  // then map the open water, crest and rock feet as separate surfaces.
  const farPlan=[[0,239],[.124,208],[.285,198],[.451,189],[.574,196],[.71,165],
    [.804,149],[.949,139],[1.124,153],[1.43,181]];
  const distant=shader(`
    uniform sampler2D watershed,scrub;
    varying vec3 slope;
    void main(){
      vec3 N=normalize(slope);
      vec3 c=texture2D(watershed,st).rgb;
      float sky=smoothstep(.17,.25,c.b-c.r)*smoothstep(.58,.76,c.b);
      vec3 brush=texture2D(scrub,vec2(.395+.0063*P.z,.785-.017*P.y)).rgb;
      c=mix(c,brush,max(sky,smoothstep(.943,.999,st.x)));
      float sun=sat(dot(N,normalize(vec3(-.35,.26,-.94))));
      c=c*vec3(.865,.747,.83)*(.94+.074*sun)+vec3(.039,.024,.041);
      c*=.84+.16*smoothstep(.19,2.3,P.y);
      float fog=.143+.167*smoothstep(102.,270.,distance(cameraPosition,P));
      fog+=.113*exp(-.17*max(0.,P.y));
      gl_FragColor=vec4(mix(c,vec3(.803,.586,.614),fog),1.);
    }`,vertex);
  const horizon=contour(tex.watershed);
  function distantPoint(u,t){
    const a=(59.42+26.31*u)*rad;
    // Leave room for a distinct, small windswept tree on the ridge.
    const mask=smooth(.933,.95,u)*smooth(1.018,.987,u);
    const profile=mix(sample(survey.ridge,u*1599)/341.33,.077-.28*(u-.963),mask);
    const edge=u<1?profile:.069+.107*smooth(1,1.161,u);
    const q=107*(u+.463*t);
    const folds=7.1*noise(.091*q,1.72*t)+4.83*noise(.195*q,3.42*t);
    const gully=9.2*Math.exp(-(((u+.256*t-.54)/.052)**2));
    const r=line(farPlan,u)+24*(1-t)+folds+gully+1.65*noise(.61*q,9.55*t);
    const high=2.17+r*Math.tan(.203*(.942-edge));
    const y=mix(high*smooth(1.43,1.171,u)*smooth(-.015,.038,u),-2.8,t);
    const v=mix(horizon.top(min(.999,u)),.974,t);
    return [r*sin(a),y,r*cos(a),u,v];
  }
  const ridge=(await grid(mobile?291:485,mobile?48:78,(s,t)=>distantPoint(s*1.434,t),distant)).geometry;
  ridge.computeVertexNormals();
  const tree=shader(`uniform sampler2D cypress;
    void main(){
      vec4 twig=texture2D(cypress,st);
      if(twig.a<.4)discard;
      gl_FragColor=vec4(twig.rgb*vec3(.438,.362,.391)+vec3(.202,.148,.17),1.);
    }`);
  const [tx,ty,td]=distantPoint(.976,0);
  await grid(11,8,(s,t)=>[tx+(s-.15)*.63,ty+2.57-3.04*t,td+(s-.17)*3.67+.45*sin(t*2.8),s,t],tree);

  // The following slope rises left to right across the valley. At the
  // right edge of the panorama continue over the watershed before turning
  // down into the existing inland scrub. Its folds run downhill to the sea.
  // Map fine detail in metres on the hillside. The broad exposure comes
  // from the survey. A closer photograph supplies the grain between its
  // resolved features, without stamping another large shadow over it.
  const hills=detailGLSL+`
    uniform sampler2D sage,strata;
    varying float undergrowth;
    vec2 terrainUV(){
      vec2 p=vec2(dot(P.xz,vec2(-.454,.891)),-.91*P.y-.41*dot(P.xz,vec2(.891,.454)));
      return p+vec2(n(p*.37),n(p.yx*.43))*vec2(.54,.41);
    }
  `;
  const foliage=`varying vec3 slope;varying float undergrowth;attribute float canopy;
    void main(){
      P=position;st=uv;slope=normal;undergrowth=canopy;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`;
  const spur=shader(hills+`
    uniform sampler2D scrub,joint;
    varying vec3 slope;
    void main(){
      vec3 N=normalize(slope);
      if(dot(N,cameraPosition-P)<0.)N=-N;
      vec3 brush=texture2D(scrub,st,-.32).rgb;
      vec2 uv=terrainUV();
      vec3 fern=texture2D(sage,uv*vec2(.058,.087)).rgb;
      vec3 jointing=texture2D(joint,vec2(.046*P.z-.021*P.x,.011*P.z-.065*P.y)).rgb;
      float sun=sat(dot(N,normalize(vec3(-.396,.31,-.94))));
      float shade=sat(.72+.49*N.y);
      vec3 fine=details(sage,uv*vec2(.091,.139));
      vec3 c=mix(brush,fern,.20)*vec3(.78,.742,.747);
      c+=.048*(jointing-.273)+.74*fine;
      c*=(.709+.109*shade+.211*sun)*(1.-.35*undergrowth);
      c+=vec3(.049,.019,.009)*sun;
      float fog=.121+.194*smoothstep(54.,143.,distance(cameraPosition,P));
      fog+=.083*exp(-.155*max(0.,P.y));
      gl_FragColor=vec4(mix(c,vec3(.861,.621,.654),fog),1.);
    }`,foliage);
  const midPlan=[[70,135],[74,119],[78,111],[82,97],[86,90],[89.5,82],[93,87],
    [97.1,77],[102,68],[105,72],[109.3,63],[116,61],[121.7,68],[132,80]];
  const highPass=[[70,-.81],[73,.43],[76,1.43],[79.4,3.04],[84,5.83],[88,8.89],
    [90.36,9.64],[109,19.67],[113.41,20.12],[115.8,19.51],[117.1,19.88],
    [119,18.77],[122.4,17.5],[125.91,15.12],[129,7.44],[132,-2.7]];
  const spurCols=mobile?257:416,spurRows=mobile?62:104;
  const spurGeo=(await grid(spurCols,spurRows,(s,t)=>{
    const angle=70+62*s,a=angle*rad;
    const u=mix(.599,.998,(angle-90.36)/18.64);
    const st=u<.599 ? .599+.42*(.599-u) : u>.998 ? max(.605,1.996-u) : u;
    const edge=sample(survey.bluff,st*2047)/379.4;
    const high=angle<90.36||angle>109?line(highPass,angle):16.47*(1.242-edge);
    const q=angle+t*(13.59-4.51*s)+.68*noise(16*s,6*t);
    const wash=5.2*noise(.263*q,2.3*t)+2.48*noise(.816*q,5.6*t)+.92*noise(2.17*q,28*t);
    // Smooth the measured bend across its full radius. An abrupt change
    // of tangent makes an implausible vertical shadow across the hill.
    const bend=angle+.73*t+1.2*noise(s*7,t*3);
    const radius=.25*line(midPlan,bend-2.25)+.25*line(midPlan,bend+2.25)+
      .25*line(midPlan,bend-.65)+.25*line(midPlan,bend+.65);
    const r=radius+(1-t)*(16+5.8*sin(11*s))+.82*wash;
    const rough=.86*noise(64*s,12*t)+.43*noise(166*s,51*t)+.12*noise(310*s,74*t);
    const x=r*sin(a),d=r*cos(a);
    const y=mix(2.17+r*Math.tan(high*rad),ground(x,d)-2.63,t)+
      rough*(.61+.66*t)-6.26*smooth(74,70,angle)-6.13*smooth(128,132,angle);
    return [x,y,d,.979-.96*s,.022+.956*t];
  },spur)).geometry;
  spurGeo.computeVertexNormals();

  // A long, sloping bank, with three exposed ribs and an intervening
  // gully. The outer skyline, crest of the rock and foot have separate
  // ranges. Preserve the diagonal sweep of the geological beds.
  const terrain=[];
  function finish(geo,kind,shade){
    geo.computeVertexNormals();
    const p=geo.attributes.position,attr=new Float32Array(p.count*4);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),d=-p.getZ(i),h=p.getY(i)-ground(x,d);
      attr[4*i]=kind;attr[4*i+1]=shade(i);attr[4*i+2]=h;attr[4*i+3]=1;
    }
    geo.setAttribute('weather',new T.BufferAttribute(attr,4));
    terrain.push(geo);
  }
  const face=shader(hills+shoulderJoin.bankLight+`
    uniform sampler2D scarp;
    varying vec3 slope;
    varying vec4 bed;
    void main(){
      vec3 c=texture2D(scarp,st,-.28).rgb;
      vec3 N=normalize(slope);
      if(dot(N,cameraPosition-P)<0.)N=-N;
      float exposure=sat(dot(N,normalize(vec3(-.34,.27,-.94))));
      float sky=sat(.49+.51*N.y);
      float sun=exposure*(.33+.67*bed.w);
      vec3 detail=texture2D(joint,vec2(.151*P.z-.042*P.x,-.145*P.y)).rgb;
      float edge=smoothstep(.64,.99,1.-dot(N,normalize(cameraPosition-P)));
      float blue=smoothstep(.14,.24,c.b-c.r)*smoothstep(.59,.76,c.b);
      c=mix(c,detail,blue);
      float plants=(1.-smoothstep(.037,.141,c.r-c.g))*smoothstep(.01,.132,c.g-c.b);
      float brush=mix(plants,1.-smoothstep(.31,.541,st.y),.26);
      vec2 uv=terrainUV();
      vec3 sediment=details(strata,uv*vec2(.100,.15));
      vec3 leaves=details(sage,uv*vec2(.113,.1695));
      c=mix(c,vec3(dot(c,vec3(.28,.57,.15))),.14);
      c+=mix(.66*sediment,.75*leaves,brush)*(.59+.53*smoothstep(.12,.56,c.r));
      c*=vec3(.846,.786,.816)*(.84+.112*sky+.142*sun);
      c+=(detail-.31)*(.049+.127*edge)*smoothstep(.39,.73,st.y);
      c+=vec3(.029,.023,.046)+vec3(.066,.029,.006)*sun;
      c*=(.72+.28*smoothstep(.03,1.66,bed.z))*(1.-.44*undergrowth);
      float fog=.017+.146*smoothstep(21.,113.,length(cameraPosition-P));
      c=mix(c,vec3(.836,.595,.638),fog);
      // Both exposures follow the contours across the gully. Vary the
      // transition with the strata so the boundary never cuts a straight line.
      if(bed.x>.018){
        float blend=smoothstep(.045,.161,bed.x+.019*(n(P.xy*.83+P.z*.14)-.5)+.018*(detail.g-.3));
        c=mix(c,bankColor(bed.xy,N)*(1.-.38*undergrowth),blend);
      }
      gl_FragColor=vec4(c,1.);
    }`,`attribute vec4 weather;varying vec3 slope;varying vec4 bed;
    attribute float canopy;varying float undergrowth;
    void main(){
      P=position;st=uv;slope=normal;bed=weather;undergrowth=canopy;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`);
  const {top,relief,vegetation}=contour(tex.scarp);
  const point=[[0,106],[.12,82],[.247,63],[.308,53],[.37,52],[.454,46],
    [.525,47],[.59,44.3],[.66,43.8],[.737,42.1],[.802,43.3],[.884,46.5],[1,60]];
  const sections=[[.204,.02,.042,1.3],[.292,.121,.046,1.6],[.521,.318,.06,3.84],
    [.583,.47,.036,2.96],[.68,.548,.045,3.62],[.837,.78,.042,2.87],[.953,.884,.034,2.14]];
  const bell=x=>Math.exp(-x*x);
  function bankAt(s,t){
    const a=(70+81*s)*rad,u=.003+.994*s;
    const lip=top(u);
    const q=72*s;
    const cap=smooth(.0,.183,s)*smooth(.99,.787,s);
    const trim=(.951-lip)*cap;
    const v=.951-trim*(1-t);
    const y=mix(trim*21.8,-.51,t);
    let delta=0;
    for(const [upper,lower,width,height] of sections){
      const center=mix(upper,lower,smooth(.322,.95,v));
      delta+=height*bell((s-center)/width);
    }
    const chasm=3.1*bell((s-.598+.19*(v-.45))/.032);
    const crag=smooth(.31,.65,v);
    const ridge=q-.42*y;
    const flake=noise(.37*ridge,.31*y)+.47*noise(1.23*ridge,.62*y)+.14*noise(4.41*ridge,2.74*y);
    const r=line(point,s)+y*.665+4.85*smooth(.53,0,t)+chasm+7.6*smooth(.822,.982,s)-
      delta*(.44+.56*crag)+flake*(.4+.62*crag)-relief(u,v)*1.34;
    const x=r*sin(a),d=r*cos(a),sand=max(0,ground(x,d));
    return [x,y+sand,d,u,v];
  }
  // Weld the actual terrain instead of overlapping two vertical walls.
  // Each bearing samples a cross-section of both surveys at the same
  // fraction of the descent from the crest to the sand.
  const {edgeU,rows:wallRows,shape}=shoulderJoin;
  const end=(123+109*edgeU-70)/81,columns=Math.round((mobile?358:606)*end);
  const mapped=new Float32Array(2*(columns+1)*(wallRows+1));
  function shoulder(s,t,i,j){
    const a=s*end,p=bankAt(a,t),u=(70+81*a-123)/109;
    if(u<=.018)return p;
    const q=shape(i===columns?edgeU:u,t),blend=smooth(.055,.173,u);
    if(i!==undefined){
      const off=2*(j*(columns+1)+i);
      mapped[off]=q[3];mapped[off+1]=q[4];
    }
    for(let k=0;k<3;k++)p[k]=mix(p[k],q[k],blend);
    return p;
  }
  const cliff=(await grid(columns,wallRows,shoulder,face)).geometry;
  finish(cliff,0,()=>0);
  const {normal,weather}=cliff.attributes,other=shoulderJoin.normal;
  for(let i=0;i<weather.count;i++)weather.setXY(i,mapped[2*i],mapped[2*i+1]);
  for(let j=0;j<=wallRows;j++){
    const a=j*(columns+1)+columns,b=j*(shoulderJoin.columns+1);
    const N=new T.Vector3().fromBufferAttribute(normal,a)
      .add(new T.Vector3().fromBufferAttribute(other,b)).normalize();
    normal.setXYZ(a,N.x,N.y,N.z);other.setXYZ(b,N.x,N.y,N.z);
  }
  for(let i=0;i<=237;i++){
    const s=.055+.916*i/237,a=(70+81*s)*rad;
    const [x,,d]=s>=end?shape((70+81*s-123)/109,.968):shoulder(s/end,.968);
    contacts.push([x,d,1.04]);
    const shelf=bell((s-.543)/.074)+.62*bell((s-.782)/.039)+.48*bell((s-.274)/.05);
    if(roll()>.24+.59*shelf)continue;
    const radius=.068+pow(roll(),2.14)*(.41+.79*shelf);
    const span=.41+roll()**2*(1.97+3.1*shelf);
    stones.push([x-span*sin(a),d-span*cos(a),radius,radius*(.61+.73*roll()),true]);
  }
  // Individual sea stacks and the jagged little reef at the end of the
  // beach. Position, length and width radii, height, strike and lean.
  const slabs=[
    [176,111,1.96,1.77,1.21,.64,.07],[173,108.8,1.83,1.47,2.02,.43,-.22],
    [165,99.1,2.27,2.22,1.64,.62,.14],[153,89.5,2.35,2.06,2.71,.95,-.14],
    [114,54.72,2.24,1.83,1.32,.31,.16],[111,53.4,1.52,1.43,1.73,-.74,.16],
    [86,38.9,2.53,1.26,.73,.71,.12],[79,34.62,2.76,1.57,2.74,.27,-.21],
    [77.61,33.2,1.67,1.84,1.47,.77,.06],[73.3,32.2,2.64,1.94,1.19,.51,-.31],
    [69.5,29.7,2.79,2.31,3.88,.49,-.16],[65.4,30.7,2.36,1.92,2.07,.62,-.26],
    [61.8,29.1,1.91,1.03,1.21,-.17,.14],[52.6,25.7,2.52,1.55,2.13,.18,-.29],
    [43.46,23.55,2.24,1.58,1.36,.74,.26],[42.37,22.6,1.44,1.38,1.94,.47,-.18],
    [39.36,18.04,2.43,2.14,2.44,.31,.25],[37.86,19.2,1.58,.94,1.54,.17,-.27],
    [39.39,11.2,2.31,1.34,2.79,.43,.22],[42.27,10.27,2.94,1.93,2.02,.09,.18],
    [40.6,5.81,2.81,2.49,3.88,1.21,.21],[39.02,3.43,3.43,1.42,2.29,.81,-.35],
    [36.41,-7.37,2.32,1.33,2.31,.51,.28],[35.28,-11.53,2.79,2.13,3.16,.42,-.22],
    [30.41,-17.79,2.62,1.96,3.07,.73,.27],[29.72,-16.71,1.49,1.41,1.66,-.7,-.23]
  ];
  for(const [x,d,w,b,h,angle] of slabs){
    if(x<92)contacts.push([x+.084*h,d-.25*h,1.14*b]);
    const count=x>95?1:x>50?3:6;
    for(let j=0;j<count;j++){
      const u=(roll()-.5)*2.86*w,v=(roll()-.5)*3.5*b;
      const X=x+u*cos(angle)-v*sin(angle),D=d+u*sin(angle)+v*cos(angle);
      const s=.098+.54*roll()**2;
      stones.push([X,D,s,s*(.46+.66*roll()),true]);
    }
  }
  // Cross the tidal rocks along their principal fracture instead of
  // revolving one radial outline under every crest. Each section travels
  // from the seaward face, over its crown and into the opposite flank.
  const profiles=[1,4,2,0,5,2,3,2,1,3,0,4,5,2,1,4,2,3,4,5,0,2,3,1,4,2];
  const reefMat=shader(`
    uniform sampler2D blocks,joint,stone;
    varying vec3 slope;
    varying vec4 bed;
    void main(){
      vec3 N=normalize(slope),plane=normalize(cross(dFdx(P),dFdy(P)));
      vec3 w=pow(abs(N),vec3(3.));w/=max(.001,w.x+w.y+w.z);
      vec3 p=P*.296;
      vec3 skin=texture2D(stone,p.zy).rgb*w.x+texture2D(stone,p.xz).rgb*w.y+
        texture2D(stone,p.xy).rgb*w.z;
      vec3 q=P*vec3(.149,-.162,.149);q.y+=.073*P.z;
      vec3 cracks=texture2D(joint,q.zy).rgb*w.x+texture2D(joint,q.xz).rgb*w.y+
        texture2D(joint,q.xy).rgb*w.z;
      vec3 plate=texture2D(blocks,st).rgb;
      float lum=dot(plate,vec3(.37,.47,.16));
      float face=smoothstep(.019,.325,abs(bed.y))*(1.-smoothstep(.701,.893,lum));
      vec3 c=mix(.723*skin+.672*cracks,mix(plate,vec3(lum),.19),face);
      c+=.146*(skin-.212)+.12*(cracks-.262);
      c*=.81+.32*smoothstep(.072,.253,cracks.g);
      N=normalize(mix(N,plane,.327));
      float sun=pow(sat(dot(N,normalize(vec3(-.34,.246,-.9404)))),.674);
      float light=sun*(.065+.935*bed.w);
      float sky=sat(.51+.54*N.y);
      vec3 bronze=vec3(.114,.068,.026)+vec3(.65,.518,.311)*c;
      c=vec3(.036,.033,.052)+c*(.509+.321*sky)*vec3(1.,.904,.955)+bronze*light;
      float splash=1.-smoothstep(.07,.86,P.y);
      float fresnel=pow(1.-sat(dot(N,normalize(cameraPosition-P))),3.);
      c*=.61+.39*smoothstep(.0,.237,bed.z);
      c*=.923-.207*splash;
      c+=vec3(.082,.081,.127)*splash*fresnel;
      float fog=.044+.151*smoothstep(46.,161.,distance(P,cameraPosition));
      gl_FragColor=vec4(mix(c,vec3(.802,.613,.652),fog),1.);
    }`,`
    attribute vec4 weather;
    varying vec3 slope;
    varying vec4 bed;
    void main(){
      P=position;st=uv;slope=normal;bed=weather;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`);
  const sides=mobile?24:48,rows=mobile?11:18;
  const reef=(await grid(sides,rows*slabs.length-1,(s,t,i,j)=>{
    const k=floor(j/rows),[x,d,w,b,h,strike,lean]=slabs[k];
    const [cx,cy,width,height,profile]=window.blockProfiles[profiles[k]];
    const a=-s*2*PI,v=(j%rows)*PI/(rows-1);
    const radius=profile[(sides-i)%sides*144/sides]*sin(v);
    const dx=radius*cos(a),dy=radius*sin(a);
    const U=2*dx/width,V=.4-dy/height;
    const joint=U-.42*V+.251*sin(k*7.81);
    const flake=noise(14*U+9*k,8*V)+.53*noise(25*U+11*k,17*V);
    const cleft=pow(max(0,1-abs(joint)*5.38),2);
    const dip=.22*noise(4.32*joint,1.8*V+k)+.079*flake-.238*cleft;
    const slope=lean*.63+.058*sin(8.28*k);
    const basic=V+slope*U+dip*.66;
    const split=smooth(.63,.18,V);
    const spread=.823+.141*sin(1.91*k)+.217*split;
    const side=(U*spread+.094*flake+.195*V*(k%2?1:-1))*w;
    const deep=b*cos(v)*(.942+dip+.13*split-.308*cleft);
    const bearing=Math.atan2(x,d)+.48*strike-.238;
    const X=x+side*cos(bearing)-deep*sin(bearing);
    const D=d-side*sin(bearing)-deep*cos(bearing);
    const bed=max(0,ground(x,d)),sink=max(0,bed-ground(X,D));
    const high=x<53 ? .398+.097*sin(1.71*k) : .776;
    const y=bed+h*high*(basic-.055)-(.278+sink)*smooth(.194,-.056,basic);
    return [X,y,D,(cx+dx)/1536,(cy+dy)/1024];
  },reefMat)).geometry;
  for(let i=1;i<slabs.length;i++){
    reef.index.array.fill(0,(i*rows-1)*6*sides,i*rows*6*sides);
  }
  finish(reef,1,i=>cos((floor(i/(sides+1))%rows)*PI/(rows-1)));
  // Cast the rock feet onto the same sand field as the shore. Follow
  // the exposed perimeter around a ledge so it stays grounded from either side.
  const root=reef.attributes.position,base=reef.attributes.weather;
  const occupied=new Set();
  for(let i=0;i<root.count;i++){
    const x=root.getX(i),d=-root.getZ(i),y=base.getZ(i);
    if(x>79||y<-.063||y>.31)continue;
    const key=floor(x*2)*512+floor(d*2);
    if(occupied.has(key))continue;
    occupied.add(key);
    contacts.push([x+.12,d-.227,.22]);
  }
  // Orthographic depth from the low evening sun. Bake it once into
  // the terrain vertices so overlapping outcrops shade one another
  // identically from the beach, the inlet and the mirrored camera.
  function bake(){
    const scale=mobile?5:8,W=98*scale,H=57*scale;
    const light=new Float32Array(W*H).fill(-1e3);
    const projected=[];
    for(const geo of terrain){
      const p=geo.attributes.position;
      const buf=new Float32Array(p.count*3), ix=geo.index.array;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),d=-.34*x-.9404*z;
        buf[3*i]=(.9404*x-.34*z-13)*scale;
        buf[3*i+1]=(p.getY(i)-.246*d+12)*scale;
        buf[3*i+2]=d;
      }
      projected.push(buf);
      for(let k=0;k<ix.length;k+=3){
        const i=ix[k]*3,j=ix[k+1]*3,l=ix[k+2]*3;
        const d0=buf[i+2],d1=buf[j+2],d2=buf[l+2];
        const x0=buf[i],x1=buf[j],x2=buf[l],y0=buf[i+1],y1=buf[j+1],y2=buf[l+1];
        const det=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
        if(abs(det)<.00001)continue;
        const left=max(0,Math.ceil(min(x0,x1,x2))),right=min(W-1,max(x0,x1,x2));
        const top=max(0,Math.ceil(min(y0,y1,y2))),bottom=min(H-1,max(y0,y1,y2));
        const ax=(y1-y2)/det,ay=(x2-x1)/det,bx=(y2-y0)/det,by=(x0-x2)/det;
        for(let y=top;y<=bottom;y++){
          let a=ax*(left-x2)+ay*(y-y2),b=bx*(left-x2)+by*(y-y2);
          for(let x=left;x<=right;x++,a+=ax,b+=bx){
            if(a<0||b<0||a+b>1)continue;
            const m=y*W+x;
            light[m]=max(light[m],a*d0+b*d1+(1-a-b)*d2);
          }
        }
      }
    }
    terrain.forEach((geo,g)=>{
      const w=geo.attributes.weather,buf=projected[g];
      for(let i=0;i<w.count;i++){
        const x=Math.round(buf[i*3]),y=Math.round(buf[i*3+1]),d=buf[i*3+2];
        if(x<2||y<2||x>=W-2||y>=H-2)continue;
        let occlusion=0;
        for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
          const dist=light[x+k+W*(y+j)]-d;
          occlusion+=smooth(.092,.47,dist)*((j?1:2)*(k?1:2));
        }
        w.setW(i,1-occlusion/16);
      }
    });
  }
  await checkpoint();
  bake();
  await checkpoint();
  // Root the plants in the actual triangles, with a separate seed from
  // the beach stones. A few project past the ridgeline at the saddle.
  async function plantHills(){
    const clumps=[];
    const cover=(geo,nx,ny,far,bank=false)=>{
      const {position:p,uv,weather:light}=geo.attributes;
      const shadows=new Float32Array(p.count),stride=nx+1;
      const count=far?1740:bank?1310:2180;
      for(let i=0;i<count;i++){
        const u=far?.18+.79*roll():bank?.007+roll()*(i<640?.178:.926):.107+.884*roll();
        const v=i<53?0:pow(roll(),bank?2.02:1.36)*(far?.48:bank&&i>639?.072:.874);
        const a=Math.round(u*nx),b=Math.round(v*ny),k=a+b*stride;
        const x=p.getX(k),y=p.getY(k),d=-p.getZ(k);
        let density=far?.84:bank?shoulderJoin.vegetation(uv.getX(k),uv.getY(k)):
          vegetation(uv.getX(k),uv.getY(k));
        if(!far){
          // On the seam, use the same mix of the two surveys as the rock.
          if(light&&light.getX(k)>.045){
            const s=light.getX(k);
            density=mix(density,shoulderJoin.vegetation(s,light.getY(k)),smooth(.045,.161,s));
          }
          if(bank||u>.72){
            const lip=smooth(.036,0,v)*smooth(-.2,.34,noise(.4*x+.15*d,.07*y));
            density=max(density,.71*lip);
          }
        }
        if(y-ground(x,d)<.54||density<.26||shadows[k]>.28||roll()>density)continue;
        const size=(far?.39:.27)+(far?1.14:.89)*pow(roll(),1.57);
        const w=size*(.67+.33*smooth(0,3,b)),h=w*(.34+.25*roll());
        const r=Math.atan2(x,d),angle=r+.46*(roll()-.5);
        // Estimate the slope across the whole root ball, including the
        // change in apparent height caused by a receding ridgeline.
        const span=(far?62:bank?109*(1-edgeU):81*end)*rad/nx*Math.hypot(x,d);
        const half=min(a,nx-a,max(1,Math.round(.47*w/span))),l=k-half,m=k+half;
        if(!half)continue;
        const delta=(p.getX(m)-p.getX(l))*sin(r)-(p.getZ(m)-p.getZ(l))*cos(r);
        const rise=p.getY(m)-p.getY(l)-delta*(y-2.17)/Math.hypot(x,d);
        const slope=max(-1.03,min(1.03,rise/(2*half*span)));
        const sun=light?.getW(k)??.81;
        const tone=(.77+.29*roll())*(.62+.38*sun);
        const id=far?floor(3*roll()):floor(6*roll());
        clumps.push({x,y,d,w,h,angle,id,tone,slope,lean:roll()*.23-.121});
        // Shade the surface under the leaves. The shadow stays fixed to
        // the plant when seen from a different bearing or in the tide.
        for(let j=max(0,b-6);j<=min(ny,b+8);j++)for(let l=a-7;l<=a+7;l++){
          if(l<0||l>nx)continue;
          const q=j*stride+l,dx=p.getX(q)-x,dz=p.getZ(q)+d;
          const dy=p.getY(q)-y+.075*w;
          const falloff=(dx*dx+dz*dz+2.1*dy*dy)/(w*w);
          shadows[q]=max(shadows[q],Math.exp(-4.9*falloff));
        }
      }
      geo.setAttribute('canopy',new T.BufferAttribute(shadows,1));
    };
    cover(spurGeo,spurCols,spurRows,true);
    cover(cliff,columns,wallRows,false);
    cover(shoulderJoin.hillside,shoulderJoin.columns,wallRows,false,true);
    if(!clumps.length)return;
    const mat=shader(`uniform sampler2D shrubs;varying vec2 light;
      void main(){
        vec4 leaf=texture2D(shrubs,st,-.32);
        float edge=max(.08,.66*fwidth(leaf.a));
        float alpha=smoothstep(.39-edge,.39+edge,leaf.a);
        if(alpha<.16)discard;
        vec3 c=leaf.rgb*vec3(.757,.693,.636)*light.x;
        c=c*(.71+.34*light.y)+vec3(.049,.032,.055);
        float mist=.043+.214*smoothstep(43.,115.,length(P-cameraPosition));
        gl_FragColor=vec4(mix(c,vec3(.85,.61,.64),mist),alpha);
      }`,`attribute vec2 tint;varying vec2 light;
      void main(){
        P=position;st=uv;light=tint;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,{alphaToCoverage:true});
    // Curved, fixed to the slope. At grazing angles the near fronds
    // hide the sheltered centre. No part rotates to follow the eye.
    const cols=4,levels=3,shade=[];
    const g=(await grid(cols,clumps.length*levels-1,(u,v,i,j)=>{
      const {x,y,d,w,h,angle,id,tone,lean,slope}=clumps[floor(j/levels)];
      const t=(j%levels)/(levels-1);
      const dx=(u-.5+lean*(1-t))*w;
      const out=w*((.091+.13*(1-t))*sin(u*PI)-.06);
      const root=y+dx*slope*(.61+.33*t)-w*.19*Math.abs(u-.5);
      shade.push(tone,.98-.85*t);
      return [x+dx*cos(angle)-out*sin(angle),root+(.678-t)*h,
        d-dx*sin(angle)-out*cos(angle),(id%3+.012+.976*u)/3,(floor(id/3)+.201+.624*t)/2];
    },mat)).geometry;
    for(let i=1;i<clumps.length;i++)g.index.array.fill(0,(i*levels-1)*6*cols,i*levels*6*cols);
    g.setAttribute('tint',new T.Float32BufferAttribute(shade,2));
  }
  await plantHills();
  return {stones,contacts};
};
