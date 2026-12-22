// The high-water side of the cove. Positive d points towards the arch.
'use strict';
window.makeBackshore=async function({T,grid,shader,line,ground,tex,mobile,smooth,contour,detailGLSL}){
  const {PI,sin,cos,pow,min,max,abs,floor}=Math;
  const mix=(a,b,t)=>a+(b-a)*t,rad=PI/180;
  const contacts=[];
  let seed=10031;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const field=Float32Array.from({length:65536},()=>random()-.5);
  function noise(x,y){
    const i=floor(x),j=floor(y);
    const a=(i&255)+256*(j&255),b=((i+1)&255)+256*(j&255);
    return mix(mix(field[a],field[b],x-i),mix(field[(a+256)&65535],field[(b+256)&65535],x-i),y-j);
  }
  // The sweep behind the tripod in the inland view. The shoulder
  // and the sand fan belong to the bluff itself, including at its foot.
  const {top,relief,vegetation}=contour(tex.bank);
  const plan=[[0,66],[.109,58],[.184,52],[.218,51.6],[.254,48.9],[.306,48.2],
    [.351,46],[.407,45.4],[.462,45.9],[.488,49.5],[.562,49.2],[.62,49.3],
    [.681,48.4],[.732,47.1],[.79,45.9],[.85,46.6],[.89,48.2],[.946,51.1],[1,63.5]];
  const bell=(a,b=0)=>Math.exp(-a*a-b*b);
  const angle=u=>(123+109*u)*rad;
  // Vertical cuts terminate where they meet the resistant horizontal bed.
  const joints=[[.212,.227,.004,1.06],[.244,.252,.005,.92],[.264,.288,.008,1.28],
    [.295,.32,.005,1.01],[.332,.352,.005,1.54],[.363,.383,.004,1.32],
    [.392,.398,.003,.97],[.408,.419,.005,1.03],[.428,.436,.004,.79],[.467,.484,.006,2.16]];
  // Sand and fallen sandstone collect beneath the vertical joints and
  // the two ends of the ledge. Keep the central washout mostly clear.
  const falls=[[.145,.018,1.35],[.236,.027,2.05],[.296,.018,1.24],[.385,.013,.98],
    [.481,.025,2.29],[.627,.046,.73],[.768,.024,1.34],[.849,.051,2.06],[.92,.022,.96]];
  function scree(u){
    let depth=0;
    for(const [q,span,size] of falls)depth+=size*bell((u-q)/span);
    return depth;
  }
  function shape(u,t){
    const a=angle(u),q=83*u,lip=top(u);
    const cap=smooth(.0,.148,u)*smooth(.999,.884,u);
    const v=mix(.963-(.963-lip)*cap,.963,t);
    const h=mix((.958-lip)*19.23*cap,-.32,t);
    const e=noise(q*.48,h*.32)+.43*noise(q*1.45,h*1.17)+.133*noise(q*4.14,h*3.24);
    const shrub=1-smooth(.14,.251,u);
    let cut=0;
    for(const [start,end,w,depth] of joints){
      const centre=mix(start,end,smooth(.167,.588,v))+.00074*e;
      cut+=depth*bell((u-centre)/w,(v-.38)/.203);
    }
    const seam=v+max(0,u-.681)*.147+.014*e;
    const stepped=.73*bell((seam-.503)/.018)+.59*bell((seam-.587)/.01)+
      .92*bell((seam-.71)/.023)+1.1*bell((seam-.831)/.028);
    const shelf=smooth(.62,.789,u)*smooth(.938,.862,u);
    const flutes=smooth(.19,.253,u)*smooth(.485,.431,u);
    // A steep bank of loose sediment radiates out from beneath the shelf.
    // Its width increases toward the shore. The base projects over eight
    // metres beyond the strata above it and disappears into the beach.
    const run=max(0,(v-.482)*2.08),spread=.034+.158*run;
    const channel=(u-.551-.04*run)/spread,fan=bell(channel);
    const furrows=.43*noise(channel*14,run*2.3)+.18*noise(channel*37,run*7.2);
    const spill=run*fan*(8.78+furrows);
    const apron=smooth(.715,.98,v)*(1.27+noise(q*.198,0)+3.61*smooth(.83,.949,u));
    const loose=smooth(.807,.995,v);
    const pile=loose*(.51+scree(u)+.43*noise(2.3*q,h*.4)+.63*noise(.57*q,h*.2));
    const setback=shrub*(h*.392+4.32*smooth(.39,.0,t)+1.58*noise(.173*q,.13*h))+
      4.1*smooth(.84,.977,u)*smooth(.86,.05,t);
    const r=line(plan,u)+.077*h+setback+.51*e+cut+shelf*stepped-
      flutes*.59*bell((v-.463)/.132)-relief(u,v)*.96-spill-apron-pile;
    const x=r*sin(a),d=r*cos(a);
    return [x,ground(x,d)+h,d,u,v];
  }
  // The bluff and the north bank share an edge. Use one material
  // calculation on both sides of it, even from the end of the beach.
  const bankLight=`
    uniform sampler2D bank,grit,joint,bluff;
    vec3 bankColor(vec2 uv,vec3 N){
      vec3 V=normalize(cameraPosition-P);
      if(dot(V,N)<0.)N=-N;
      vec3 base=texture2D(bank,uv,-.38).rgb;
      vec3 bed=texture2D(joint,vec2(.124*P.x+.038*P.z,-.168*P.y)).rgb;
      float sky=smoothstep(.19,.28,base.b-base.r)*smoothstep(.6,.74,base.b);
      base=mix(base,bed,sky);
      float sand=texture2D(grit,P.xz*.212).g-.566;
      float sun=sat(dot(N,normalize(vec3(.39,.34,-1.))));
      float edge=smoothstep(.35,.9,1.-dot(V,N));
      float grain=dot(base,vec3(.29,.61,.1));
      vec3 c=mix(base,vec3(grain),.19)*vec3(.781,.737,.726);
      // Map talus by distance along the arc of the bluff, with a small
      // dip into the draws. Keep the outcrop's colour and broad shadows.
      float r=length(P.xz);
      vec2 q=vec2(89.*uv.x+.14*r,-P.y-.33*r+1.3*uv.x);
      q+=vec2(n(q*.37),n(q.yx*.59))*vec2(.35,.21);
      vec3 gritLayer=details(bluff,q*vec2(.135,.2025));
      float talus=smoothstep(.486,.881,uv.y)*(1.-smoothstep(.05,.26,abs(uv.x-.565)));
      c+=gritLayer*(.51+.36*smoothstep(.12,.68,grain))*(1.-.36*talus);
      c+=.117*(base-texture2D(bank,uv,1.9).rgb);
      c+=.073*sand+(.034+.133*edge)*(bed-.32);
      c*=.829+.178*sun+.038*sat(N.y);
      c+=vec3(.026,.016,.041)+sun*vec3(.05,.019,.006);
      float foot=smoothstep(.821,.97,uv.y+.054*(n(P.xz*1.2)-.5)+.08*gritLayer.r);
      c=mix(c,vec3(.514,.412,.389)+.41*(grain-.62)+.38*sand+.25*gritLayer,.78*foot);
      float fog=.024+.093*smoothstep(23.,102.,length(cameraPosition-P));
      return mix(c,vec3(.843,.612,.664),fog);
    }`;
  const faces=shader(detailGLSL+bankLight+`
    varying vec3 facet;
    varying float shadow;
    void main(){
      gl_FragColor=vec4(bankColor(st,normalize(facet))*(1.-.38*shadow),1.);
    }`,`varying vec3 facet;
    attribute float canopy;varying float shadow;
    void main(){
      st=uv;P=position;facet=normal;shadow=canopy;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`);
  const columns=mobile?529:847,rows=mobile?101:171;
  const first=Math.round(.176*columns),edgeU=first/columns;
  const wall=await grid(columns-first,rows,(s,t,i)=>shape((first+i)/columns,t),faces);
  wall.geometry.computeVertexNormals();
  const shoulderJoin={shape,bankLight,rows,edgeU,columns:columns-first,normal:wall.geometry.attributes.normal,
    hillside:wall.geometry,vegetation};
  const rubble=[];
  for(let i=0;i<=308;i++){
    const u=.09+.904*i/308;
    const [x,,d]=shape(u,.983);
    contacts.push([x,d,.49]);
    const chips=.56*bell((u-.856)/.081)+.43*bell((u-.253)/.062);
    if(random()>.16+chips)continue;
    const w=.039+random()**2*(.18+chips);
    const a=angle(u),r=.13+random()**2*2.74;
    rubble.push([x-r*sin(a),d-r*cos(a),w,w*(.41+.56*random()),true]);
  }
  const talus=[];
  for(const [centre,span,mass] of falls){
    const n=Math.round(10+14*mass);
    for(let i=0;i<n;i++){
      const scatter=(random()+random()-1)*1.98;
      const u=centre+span*scatter,a=angle(u);
      const w=i<2?mass*(.32+.24*random()):.06+mass*pow(random(),3)*.34;
      const [x,,d]=shape(u,.98);
      const reach=.1+.28*w+random()**2*mass*1.89;
      const px=x-reach*sin(a),pd=d-reach*cos(a);
      const h=w*(.64+.85*random());
      talus.push([px,pd,w,h,true]);
      if(w>.19)contacts.push([px,pd,.55*w]);
    }
  }
  // The cypress is rooted on the saddle. A tapered trunk, fork, crown
  // and rear boughs occupy separate depths. No part of the tree adopts
  // the aspect ratio of the panorama or the relief of the wall below it.
  async function cypress(){
    const s=.189,[x,h,d]=shape(s,0),a=angle(s),sa=sin(a),ca=cos(a);
    const root=(u,y,z)=>[x+u*ca+(z+.4)*sa,h+y-.38,d-u*sa+(z+.4)*ca];
    const bark=shader(`uniform sampler2D cypress;
      void main(){
        vec3 b=texture2D(cypress,st).rgb;
        gl_FragColor=vec4(vec3(.08,.048,.052)+b*vec3(.418,.37,.361),1.);
      }`);
    async function limb(track){
      const side=track.map(([y,u])=>[y,u]),thickness=track.map(([y,u,r])=>[y,r]);
      const last=track[track.length-1][0];
      await grid(12,18,(s,t)=>{
        const y=last*t,r=line(thickness,y),q=2*PI*s;
        const u=line(side,y)+r*cos(q);
        return [...root(u,y,.033+r*sin(q)),.174+.046*cos(q)+.079*t,.957-.303*t];
      },bark);
    }
    await limb([[0,0,.297],[.6,.29,.24],[1.18,.49,.218],[1.96,.961,.162],[3.2,1.315,.079]]);
    await limb([[0,.09,.147],[.56,.373,.145],[1.21,.79,.133],[1.56,1.32,.084],[2.24,2.44,.048]]);
    const crown=shader(`uniform sampler2D cypress;
      varying float depth;
      void main(){
        vec4 b=texture2D(cypress,st);
        if(b.a<.461)discard;
        vec3 c=b.rgb*vec3(.687,.583,.572)*depth;
        c+=vec3(.098,.066,.084);
        gl_FragColor=vec4(c,1.);
      }`,`attribute float shade;varying float depth;
      void main(){
        P=position;st=uv;depth=shade;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`);
    // Let light through between the crowns. The back layer is smaller,
    // angled and set into the rear fork, so its tips show in profile.
    for(const back of [true,false]){
      const g=(await grid(92,54,(s,t)=>{
        const u=back?1.72-(s-.39)*5.07:(s-.153)*6.21;
        const y=back?1.43+(1-t)*2.656:(1-t)*4.22;
        const canopy=smooth(.605,.28,t);
        const puffs=.54*bell((s-.246)/.16,(t-.326)/.13)+.39*bell((s-.61)/.27,(t-.31)/.114);
        const z=(back?.91+.51*s:-.13)-puffs+.15*noise(s*9,t*6)*canopy;
        return [...root(u,y,z),s,t];
      },crown)).geometry;
      const light=new Float32Array(g.attributes.position.count).fill(back?.637:1);
      g.setAttribute('shade',new T.BufferAttribute(light,1));
    }
  }
  await cypress();

  const far=shader(`
    uniform sampler2D coastline;
    varying vec3 slope;
    void main(){
      vec3 c=texture2D(coastline,st).rgb;
      if(st.y<.85 && c.b>.59 && c.b>c.g*.945 && c.r>.72)discard;
      vec3 N=normalize(slope);
      c=mix(c,vec3(dot(c,vec3(.25,.58,.17))),.18);
      float sun=sat(dot(N,normalize(vec3(.34,.26,-1.))));
      c*=vec3(.879,.786,.868)*(.79+.29*sun+.1*sat(N.y));
      float haze=.098+.116*smoothstep(81.,174.,distance(P,cameraPosition))+.066*smoothstep(.75,.91,st.y);
      gl_FragColor=vec4(mix(c,vec3(.86,.612,.628),haze),1.);
    }`,`
    varying vec3 slope;
    void main(){P=position;st=uv;slope=normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}
  `);
  const heights=[[0,164],[.18,139],[.29,114],[.362,137],[.53,116],[.61,95],
    [.702,119],[.751,97],[.82,98],[.89,121],[1,102]];
  const ridge=(await grid(mobile?265:409,mobile?51:77,(u,t)=>{
    const a=(194+71*u)*rad,v=t*.963,h=(.884-v)*57;
    const q=171*u+.55*h;
    const R=line(heights,u)+1.21*h+7.8*noise(q*.066,h*.058)+
      2.06*noise(q*.232,h*.16)+.93*noise(q*.53,h*.47);
    const x=R*sin(a),d=R*cos(a);
    // Fall away behind the sunlit mainland point, leaving open sky
    // and ocean visible through the gap to the freestanding stack.
    const z=h-53*(1-smooth(0,.134,u)*smooth(1,.72,u));
    return [x,ground(x,d)+z,d,u,.878-abs(.878-v)];
  },far)).geometry;
  ridge.computeVertexNormals();
  // The two lower ridges sit between the sand and the high watershed.
  // The brush texture runs along the slopes, with bare seams in gullies.
  const scrub=shader(`
    uniform sampler2D coastline,joint,scrub;
    varying vec3 slope;
    void main(){
      vec3 N=normalize(slope);
      float patchiness=n(P.xz*.56)+.38*n(P.xz*2.29);
      vec2 q=st+.001*vec2(patchiness,n(P.xy*.97));
      vec3 brush=texture2D(coastline,q).rgb;
      vec3 seam=texture2D(scrub,vec2(.069+.853*st.x,.724-.021*P.y+.002*patchiness)).rgb;
      vec3 strata=texture2D(joint,vec2(.083*(P.z-P.x),-.104*P.y+.025*P.x)).rgb;
      float cliff=smoothstep(.31,.88,1.-N.y+.16*patchiness);
      float transition=smoothstep(.386,.556,st.x)*step(0.,P.x);
      vec3 c=mix(brush,seam,.27+cliff*.25+transition*.22)+.26*(strata-.31);
      float warm=sat(dot(N,normalize(vec3(.28,.36,-1.))));
      c=mix(c,vec3(dot(c,vec3(.32,.54,.14))),.33)*vec3(.893,.868,.861);
      c*=.71+.28*warm+.12*patchiness;
      c+=vec3(.048,.035,.062)+warm*vec3(.041,.017,.004);
      c+=transition*(vec3(.082,.035,.029)+.11*(strata-.31));
      float fog=.108+.13*smoothstep(48.,100.,length(cameraPosition-P));
      gl_FragColor=vec4(mix(c,vec3(.904,.668,.696),fog),1.);
    }`,`
    varying vec3 slope;
    void main(){P=position;st=uv;slope=-normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}
  `);
  async function shoulder(start,end,near,span,high,offset){
    const n=mobile?152:264,m=mobile?39:67;
    const slope=(await grid(n,m,(s,t,i,j)=>{
      const a=(start+(end-start)*s)*rad;
      const phase=58*s+offset;
      const fold=sin(.21*phase+.86*t)+.56*cos(.68*phase+3.5*t)+.23*sin(1.08*phase-4.92*t);
      const toe=near+1.71*fold+1.34*noise(phase*.34,t*4.38);
      const R=toe+t*span;
      const x=R*sin(a),d=R*cos(a);
      const crest=high*(.91+.042*fold+.068*sin(phase*.27-.52));
      const apron=start<130?smooth(0,.77,s)*smooth(1,.79,s):smooth(0,.28,s)*smooth(1,.63,s);
      const bed=pow(sin(PI*t),1.12)*apron;
      const brush=noise(phase*1.53,41*t)+.44*noise(phase*4.8,56*t);
      const h=bed*(crest+.56*brush+.46*noise(phase*.68,13*t))-.84;
      if(j===6&&i%3===0&&h>-.6)contacts.push([x,d,1.12]);
      return [x,ground(x,d)+h,d,.168+.53*s+.013*t+.002*offset,.863-.281*t-.0078*h];
    },scrub)).geometry;
    slope.computeVertexNormals();
  }
  await shoulder(73,135,54,42,16.7,2);
  await shoulder(197,252,54,32,9.36,24);
  return {contacts,rubble,talus,shoulderJoin};
};
