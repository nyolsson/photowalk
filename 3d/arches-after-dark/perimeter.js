// Non-walkable surroundings. Work in street coordinates, using the natural
// skyline, tree cover and retaining walls in 0900, 0915 and print 41.
window.romePerimeter = function romePerimeter(T,street,uniforms,ground,refresh,podiumMap) {
  'use strict';
  const parts = () => ({p:[],uv:[],rgb:[],idx:[]});
  const ridge=parts(), block=parts(), grove=parts();
  function panel(b,a,c,u0,u1,y0,y1,shade,base=.64) {
    const n=b.p.length/3;
    for (const [end,u] of [[a,u0],[c,u1]]) {
      const [x,d,h,l] = end;
      b.p.push(x,h,-d,x,l,-d);
      b.uv.push(u,1-y0,u,1-y1);
      b.rgb.push(...shade,...shade.map(v=>v*base));
    }
    b.idx.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  // Use the masonry and planted slope in 0900. The tree at the right
  // border is incomplete, so keep the sampling inside the garden wall.
  const perimeter=[[-188,-178],[-187,-54],[-168,94],[-135,179],[-42,193],
    [78,197],[184,176],[191,64],[187,-39],[162,-147],[65,-192],[-55,-190],[-188,-178]];
  const scale=[.42,.68,1.09,1.23,.89,.77,.78,.73,.94,.83,.34,.32,.42];
  for (let i=1;i<perimeter.length;i++) {
    const [x,d]=perimeter[i-1], [u,v]=perimeter[i];
    const hill=t=>{
      const y=Math.sin((i+t)*4.7);
      const px=x+(u-x)*t,pd=d+(v-d)*t;
      // The road through the centre opening of Constantine continues
      // between the two banks of trees in 0887.
      // Open the opposite bank too. The avenue in print 02 climbs
      // past the west side of the Colosseum at x=-60, d=190.
      const bank=px>175 ? T.MathUtils.smoothstep(Math.abs(pd-65),8,30)
        : pd>165 ? T.MathUtils.smoothstep(Math.abs(px+60),17,38) : 1;
      return [px,pd,(35*(scale[i-1]*(1-t)+scale[i]*t)+y+1)*bank-1,-2.4];
    };
    const uv=t=>.05+.73*(i%2?t:1-t);
    const steps=(x>175&&u>175)||(d>165&&v>165)?36:10;
    for(let j=0;j<steps;j++){
      const t=j/steps,r=(j+1)/steps;
      panel(ridge,hill(t),hill(r),uv(t),uv(r),.146,1,[2.2,2.55,3.3],.51);
    }
  }

  // Solid clusters with separate lobes. Wrap only the interior of the
  // foliage from the blue-hour print around them, clear of the props
  // underneath the tree and the silhouette against the sky.
  let seed=7100;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function foliage(x,d,y,w,h,k,sides=12,rows=7) {
    const angle=rand()*6.28;
    for (let i=0;i<=rows;i++) {
      const t=i/rows, a=Math.PI*t;
      for(let j=0;j<sides;j++) {
        const b=angle+j*2*Math.PI/sides;
        const r=Math.sin(a)*w*(.83+.27*rand()+.106*Math.cos(b*3));
        const z=h*(Math.cos(a)+.21*(rand()-.5)*Math.sin(a));
        const n=grove.p.length/3;
        grove.p.push(x+r*Math.cos(b),y+z,-d+r*Math.sin(b));
        grove.uv.push(.958+.031*Math.cos(b),.18+.021*Math.sin(b)+.033*z/h);
        const f=(.69+.43*rand())*(.48+.38*z/h)*k;
        grove.rgb.push(.9*f,1.07*f,1.08*f);
        if (i<rows) {
          const l=j===sides-1?n-j:n+1;
          grove.idx.push(n,l,n+sides,l,l+sides,n+sides);
        }
      }
    }
  }
  function copse(x,d,u,v,lo,hi,base=-.64,avenue=false) {
    const count=Math.ceil(Math.hypot(x-u,d-v)/7.6), dx=(u-x)/count, dd=(v-d)/count;
    for(let i=0;i<count;i++) {
      const q=rand()*.55-.27;
      let a=x+dx*i-dd*q, depth=d+dd*i+dx*q;
      // Turn the end of the grove up the left bank. Keep the seeded
      // sequence identical for the other groves and the city behind.
      if(avenue && a>-75 && a<-32) {
        depth+=1.74*(a+75);
        a=-75-.18*(depth-176)+q*4;
      }
      const h=lo+(hi-lo)*rand(), w=5.3+rand()*2.4;
      const c=.95+rand()*.73;
      foliage(a,depth,base+.27*h,w,.68*h,c);
      for(let j=0;j<5;j++) {
        const t=j*1.257;
        foliage(a+w*.56*Math.cos(t),depth+w*.56*Math.sin(t),base+h*(.48+.24*rand()),
          w*(.3+rand()*.41),h*(.21+rand()*.23),c*(.61+rand()*.64));
      }
    }
  }
  // Leave air below the umbrella pines across the piazza. The denser
  // vegetation sits beyond the rising lawn, behind the first two rows.
  copse(93,181,161,117,4,8);
  copse(161,117,162,75,3,6);
  copse(162,51,163,6,3,6);
  copse(159,22,98,-54,9,16);
  copse(98,-54,56,-87,10,18);
  copse(88,8,66,-46,5,9);
  copse(-41,-113,-43,-24,2.2,4.2,.69);
  copse(-139,-43,-71,-39,4,8,.08);
  copse(-36,-8,-34,15,3,6,6.4);
  copse(-42,64,-64,90,6,13);
  copse(-70,98,-100,181,11,19);
  copse(-100,181,94,160,9,17,-.64,true);
  copse(-150,-72,-147,54,7,12);
  copse(47,-90,119,-97,7,12);

  // The raised, wedge-shaped block opposite the temple in the aerial.
  // Fold the end elevation around the corner at the head of the ramp.
  // Individual bays in 0915 provide undisturbed windows on each floor.
  // Reuse those to avoid baking cars, road signs and poles into the walls.
  const masonry=parts(),lights=parts();
  const mul=(t,k)=>t.map(v=>v*k);
  function surface(data,points,rect,tint,shade=[1,1,.84,.84]) {
    const k=data.p.length/3;
    const [l,t,r,b]=rect;
    for(let i=0;i<4;i++) {
      const [x,d,y]=points[i];
      data.p.push(x,y,-d);
      data.uv.push(i===0||i===3?l:r,1-(i<2?t:b));
      data.rgb.push(...mul(tint,shade[i]));
    }
    data.idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  const plaster=(l,t,r,b)=>[(l-160)/608,(t-100)/340,(r-160)/608,(b-100)/340];
  const rock=(l,t,r,b)=>[l/1536,t/1792,r/1536,b/1792];
  const tufa=rock(924,31,1278,473),rim=rock(927,1510,1478,1552);
  const brick=rock(532,80,884,991),cap=rock(253,1613,469,1728);
  const blank=[0,0,1,1];
  function line([x,d],[u,v]) {
    const len=Math.hypot(u-x,v-d), nx=(v-d)/len, nd=(x-u)/len;
    return (f,h,z=0)=>[x+f*(u-x)+z*nx,d+f*(v-d)+z*nd,h];
  }
  function strip(batch,p,l,r,b,t,front,back,uv,tint) {
    const a=p(l,t,front), c=p(r,t,front), e=p(r,b,front), g=p(l,b,front);
    surface(batch,[a,c,e,g],uv,tint);
    if(front===back) return;
    const m=p(l,t,back), n=p(r,t,back), o=p(r,b,back), q=p(l,b,back);
    surface(batch,[m,n,c,a],uv,mul(tint,1.14));
    surface(batch,[g,e,o,q],uv,mul(tint,.23));
    surface(batch,[m,a,g,q],uv,mul(tint,.48));
    surface(batch,[c,n,o,e],uv,mul(tint,.56));
  }
  function palazzo(x,d,theta,width,depth,base,levels,red,gain) {
    const u=Math.sin(theta),v=Math.cos(theta);
    const pos=(s,t)=>[x+s*u-t*v,d+s*v+t*u];
    const corners=[pos(0,0),pos(width,0),pos(width,depth),pos(0,depth)];
    const rise=red?4.15:4.05, roof=base+levels*rise+.88;
    const roofTone=mul([1.62,.92,.89],gain);
    const tint=mul(red?[1.68,1.51,1.65]:[1.03,1.08,1.24],gain);
    const eave=red?plaster(462,194,599,220):plaster(230,148,319,167);
    const band=red?plaster(457,330,578,343):plaster(191,244,337,255);
    const siding=red?plaster(409,227,431,320):plaster(245,201,258,242);
    const ridgeA=pos(width*.5,width*.38),ridgeB=pos(width*.5,depth-width*.38);
    const ridges=[ridgeA,ridgeA,ridgeB,ridgeB];
    for(let i=0;i<4;i++) {
      const next=(i+1)%4;
      const edge=line(corners[i],corners[next]);
      const k=mul(tint,[1,.71,.61,.8][i]);
      const count=Math.max(3,Math.round((i%2?depth:width)/4.1));
      const bay=(a,b,h,t,z,back,rect,tone=k)=>strip(block,edge,a,b,h,t,z,back,rect,tone);
      bay(0,1,base-.9,roof,0,0,siding,mul(k,.62));
      for (let j=0;j<count;j++) {
        const a=j/count,b=(j+1)/count;
        for (let l=0;l<levels;l++) {
          const h=base+l*rise;
          const open=rand()>.52;
          let crop;
          if(red) {
            crop=l===0 ? plaster(502,341,555,433) :
              l===levels-1 ? plaster(500,219,552,271) :
              open ? plaster(553,270,606,331) : plaster(502,270,553,331);
          } else {
            crop=l===0 ? plaster(177,355,232,414) :
              open ? plaster(316,257,371,307) : plaster(262,168,311,201);
          }
          bay(a,b,h,h+rise,.03,0,crop,mul(k,.86+rand()*.25));
          // Recess the window between projecting pilasters; catch the
          // cool light at the sill, and leave a narrow shadow beneath it.
          bay(a,a+.087/count,h,h+rise,.155,.03,siding,mul(k,.92));
          const sill=h+(l===0?.86:.18)*rise;
          if(l===0) continue;
          const lft=a+.269/count,rgt=b-.269/count;
          bay(lft,rgt,sill-.14,sill,.26,.03,band,mul(k,1.31));
          if(rand()<.17) {
            const lamp=mul([.96,.46,.147],.09+rand()*.37);
            strip(lights,edge,lft+.06/count,rgt-.06/count,sill+.055,sill+1.83,.051,.051,blank,lamp);
            bay(a+.485/count,a+.515/count,sill,sill+1.86,.08,.05,siding,mul(k,.2));
            bay(lft,rgt,sill+1.16,sill+1.23,.08,.05,siding,mul(k,.24));
          }
        }
      }
      for(let l=1;l<levels;l++) {
        const y=base+rise*l;
        bay(0,1,y-.14,y+.18,l===1?.31:.23,0,band,mul(k,1.23));
      }
      bay(-.008,1.008,roof-.98,roof-.14,.58,0,eave,mul(k,1.25));
      bay(-.012,1.012,roof-.21,roof,.74,0,band,mul(k,1.14));
      surface(masonry,[[...ridges[i],roof+2.4],[...ridges[next],roof+2.4],
        edge(1.012,roof,.74),edge(-.012,roof,.74)],brick,mul(roofTone,i%2?.8:1.1));
    }
    // Roof terrace and chimneys sit back from the projecting cornice.
    const roofBox=(s,t,w,len,h,uv,color)=>{
      const pts=[pos(s,t),pos(s+w,t),pos(s+w,t+len),pos(s,t+len)];
      for(let i=0;i<4;i++) {
        const edge=line(pts[i],pts[(i+1)%4]);
        const tone=mul(color,i%2?.7:1);
        strip(block,edge,0,1,roof,roof+h,0,0,uv,tone);
        strip(block,edge,0,1,roof+h,roof+h+.22,.22,0,band,tone);
      }
      surface(masonry,pts.map(a=>[...a,roof+h+.22]),brick,roofTone);
    };
    if(red) roofBox(width*.24,3,width*.52,depth*.54,3.15,plaster(492,126,638,152),tint);
    for(let j=0;j<4;j++) roofBox(2+rand()*(width-5),2+rand()*(depth-5),.9,.93,2.3+rand()*1.3,siding,tint);
  }
  palazzo(-43,39,-.91,21,45,7.8,5,true,1.31);
  palazzo(-63,56,-.62,31,51,7.3,5,false,1.09);
  palazzo(-78,5,-.34,28,41,7.2,5,false,.95);
  palazzo(-107,4,-.12,23,43,6.8,6,true,.73);
  palazzo(-83,89,-.47,33,41,5,4,false,1.04);
  palazzo(-80,131,-.08,26,27,2,4,true,.97);
  palazzo(-90,164,.15,28,32,4,5,false,.79);
  palazzo(-129,136,-.11,27,44,7,6,true,.79);

  // Travertine parapet, brick ramp and arched recesses below the piazza.
  // The level of the footway falls independently of the wall coping.
  const parapet=[[-63,-18,5.4],[-33,-12,6.1],[-22,-4,7.3],[-21,11,7.55],
    [-23,32,7.7],[-25,43,7.8],[-31,59,7.72],[-39,78,7.49],[-49,88,7.2],
    [-61,106,6.7],[-62,140,6.4],[-82,160,6.5]];
  const lightStone=[.61,.67,.78], terracotta=[1.04,.94,1.22];
  for (let i=1;i<parapet.length;i++) {
    const a=parapet[i-1],b=parapet[i];
    const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/4.85);
    const p=line(a,b);
    const wall=(t,r,z=0)=>p(t,a[2]+(b[2]-a[2])*t+r,z);
    for(let j=0;j<count;j++) {
      const t=j/count,v=(j+1)/count;
      const k=.8+rand()*.32;
      surface(masonry,[wall(t,0),wall(v,0),wall(v,-9),wall(t,-9)],i%2?brick:tufa,
        mul(terracotta,k),[.95,.95,.25,.25]);
      surface(masonry,[wall(t,0,-48),wall(v,0,-48),wall(v,0),wall(t,0)],tufa,[.54,.68,.63]);
      for(const [y,h,z,rect] of [[.21,.21,.22,rim],[-.04,.17,.12,cap],[-.28,.18,.074,rim]]) {
        surface(masonry,[wall(t,y,z),wall(v,y,z),wall(v,y-h,z),wall(t,y-h,z)],rect,lightStone);
        surface(masonry,[wall(t,y-h,z),wall(v,y-h,z),wall(v,y-h),wall(t,y-h)],rect,mul(lightStone,.23));
      }
      const top=wall(t,0)[2];
      const groundY=ground(wall(t,0)[1]);
      const trim=(a,b,y,h,lip,back,rect,tone)=>strip(masonry,p,t+a/count,t+b/count,y,h,lip,back,rect,tone);
      trim(0,1,groundY-.34,groundY+.42,.1,0,rim,mul(lightStone,.52));
      trim(0,.107,groundY,top-.32,.23,0,tufa,mul(terracotta,1.18));
      trim(-.04,.143,top-.64,top-.46,.34,0,cap,lightStone);
      trim(.012,.089,top,top+.62,.13,-.22,cap,lightStone);
      trim(-.01,.107,top+.62,top+.71,.175,-.27,rim,lightStone);
      for (const height of [.27,.5]) trim(0,1,top+height,top+height+.04,.05,.016,rim,mul(lightStone,.17));
      if(i<7||i>9||(i===7&&j===0)) continue;
      const spring=top-3.3;
      trim(.231,.849,groundY,spring,.019,.019,tufa,[.075,.078,.115]);
      for(let q=0;q<12;q++) {
        const arc=(j,w,z)=>{
          const angle=j*Math.PI/12;
          return p(t+(.54-w*Math.cos(angle))/count,spring+4.52*w*Math.sin(angle),z);
        };
        surface(masonry,[arc(q,.309,.019),arc(q+1,.309,.019),
          arc(q+1,0,.019),arc(q,0,.019)],tufa,[.056,.065,.095]);
        surface(masonry,[arc(q,.37,.155),arc(q+1,.37,.155),
          arc(q+1,.309,.155),arc(q,.309,.155)],rim,mul(terracotta,.93+rand()*.43));
        surface(masonry,[arc(q,.31,.155),arc(q+1,.31,.155),
          arc(q+1,.31,0),arc(q,.31,0)],rim,mul(terracotta,.24));
      }
      for(const l of [.17,.849]) {
        trim(l,l+.061,groundY,spring,.155,0,tufa,terracotta);
        trim(l-.017,l+.078,spring-.19,spring+.04,.22,0,cap,lightStone);
      }
    }
  }
  // The switchback ramp descends to street level at the crossing.
  const ramp=line([-20.97,7],[-21.9,47]);
  for(let i=0;i<10;i++) {
    const rampPt=(j,y,z=0)=>ramp(j/10,7.38-.69*j+y,z);
    const quad=(y,h,z,r,c)=>surface(masonry,[rampPt(i,y,z),rampPt(i+1,y,z),
      rampPt(i+1,y-h,z),rampPt(i,y-h,z)],r,c);
    quad(.7,8.5,.12,tufa,mul(terracotta,.74));
    quad(.76,.17,.16,rim,lightStone);
    surface(masonry,[rampPt(i,0,-4.35),rampPt(i+1,0,-4.35),
      rampPt(i+1,0),rampPt(i,0)],cap,mul(lightStone,.56));
  }

  // The Forum's edge recedes behind the street. A low stone parapet
  // and rail lead the eye toward the dome beyond the avenue.
  const forum=[[-32,-11],[-26,-17],[-25,-40],[-25,-81],[-29,-114],[-64,-135]];
  for(let i=1;i<forum.length;i++) {
    const a=forum[i-1],b=forum[i],w=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const edge=line(a,b), count=Math.ceil(w/2.4),base=ground(-1);
    for(let j=0;j<count;j++) {
      const s=j/count,e=(j+1)/count;
      const rail=(l,r,y,h,out,rect,k)=>strip(masonry,edge,l,r,base+y,base+y+h,out,0,rect,mul(lightStone,k));
      rail(s,e,-.3,1.06,.14,tufa,.87+rand()*.42);
      rail(s,e,.76,.17,.19,rim,1.08);
      for (const y of [1.17,1.65]) rail(s,e,y,.05,.06,rim,.062);
      rail(s,s+.044/count,.92,.81,.087,rim,.095);
      if (j%7===0) {
        rail(s,s+.24/count,.9,1.06,.22,cap,.97);
        rail(s-.045/count,s+.28/count,1.95,.15,.27,rim,1.13);
      }
    }
  }

  // The market and the dome stand in front of successive city blocks.
  // Work back from the cornices in 0915, with shared party walls so a
  // shift of viewpoint never opens a slot of sky down to street level.
  function rooftops(from,to,heights) {
    const p=line(from,to);
    const width=Math.hypot(to[0]-from[0],to[1]-from[1])/heights.length;
    heights.forEach((h,i)=>{
      const bay=(u,y,z)=>p((i+u)/heights.length,y,z);
      const red=rand()<.42;
      const facade=red ? plaster(501,222,654,334) : plaster(194,166,372,343);
      const band=red ? plaster(463,196,598,219) : plaster(222,148,327,166);
      const tone=mul(red?[.84,.87,1.01]:[.72,.79,.92],.67+.42*rand());
      const inset=-rand()*3;
      strip(block,bay,0,1,-1,h,inset,-11,facade,tone);
      strip(block,bay,-.01,1.01,h-.78,h,inset+.43,inset,band,mul(tone,1.31));
      const rise=1.05+.84*rand();
      const a=bay(.18,h+rise,-6), b=bay(.82,h+rise,-6);
      const roof=mul([.92,.68,.71],.55+rand()*.4);
      surface(masonry,[a,b,bay(1,h,inset),bay(0,h,inset)],brick,roof);
      for(const [u,peak] of [[0,a],[1,b]]) {
        surface(masonry,[peak,peak,bay(u,h,inset),bay(u,h,-11)],brick,mul(roof,.7));
      }
      if(rand()<.69) {
        const x=.12+.55*rand(), w=(.76+rand()*2.5)/width;
        const top=h+rise+.44+rand()*1.36;
        strip(block,bay,x,x+w,h,top,-3,-6,band,mul(tone,.67));
        strip(block,bay,x-.008,x+w+.008,top-.26,top,-2.87,-6.1,band,tone);
      }
      for(let j=0;j<3;j++) {
        const x=.12+rand()*.74, y=h-3.5-3.7*j;
        if(rand()<.5 || y<2) continue;
        const light=mul([1,.53,.2],.08+.24*rand());
        strip(lights,bay,x,x+1.08/width,y,y+1.57,inset+.04,inset+.04,blank,light);
      }
    });
  }
  rooftops([93,-223],[-87,-220],[21,16,18,11,13,12,15,12,14,17]);
  rooftops([-87,-220],[-142,-166],[17,20,18,22]);
  rooftops([-142,-166],[-169,-99],[23,19,24,20]);
  rooftops([-169,-99],[-176,-35],[21,25,24,18]);
  rooftops([-176,-35],[-157,37],[19,22,21,26]);
  rooftops([-115,-63],[-110,14],[14,19,17,16,21]);
  rooftops([-76,-35],[-68,13],[16,21,24]);
  rooftops([-188,-141],[-182,-41],[17,15,17,19,22]);

  // The Celio bank rounds the corner behind the arch. Each cross section
  // runs from the masonry at the foot to the taller trees on the crest.
  // Use the unbroken patch of turf below the rail in the 0900 exposure.
  const bank=[
    [[91,153,.52],[115,179,3.1]], [[104,129,.9],[127,152,5.7]],
    [[118,111,1.23],[142,133,6.4]], [[124,94,1.65],[153,111,5.1]],
    [[125,83,1.61],[157,95,4.7]], [[131,78,1.35],[160,82,3.9]],
    [[148,77,.65],[166,81,2.1]]
  ];
  const iron=[.047,.058,.086], turf=[3.5,4,4.45];
  const sunlight=([x,d])=>1.3+.39*Math.sin(.68*x)+.25*Math.cos(.59*d);
  for(let i=1;i<bank.length;i++) {
    const [a,b]=bank[i-1], [c,d]=bank[i];
    const count=Math.ceil(Math.hypot(a[0]-c[0],a[1]-c[1])/2.5);
    const edge=line(a,c), crest=line(b,d);
    const lerp=(a,b,t)=>a+(b-a)*t;
    const face=(t,y,z=0)=>edge(t,lerp(a[2],c[2],t)+y,z);
    const hill=(t,f)=>{
      const l=face(t,-.02),r=crest(t,lerp(b[2],d[2],t));
      const x=lerp(l[0],r[0],f),z=lerp(l[1],r[1],f);
      return [x,z,lerp(l[2],r[2],f)+.31*Math.sin(Math.PI*f)*Math.cos(.22*x+.41*z)];
    };
    for(let j=0;j<count;j++) {
      const l=j/count,r=(j+1)/count;
      surface(masonry,[face(l,0),face(r,0),face(r,-2),face(l,-2)],tufa,terracotta);
      strip(masonry,face,l,r,-.16,.01,.095,-.14,rim,lightStone);
      strip(masonry,face,l,l+.031/count,0,.96,0,-.08,rim,iron);
      for(const y of [.44,.89]) strip(masonry,face,l,r,y,y+.057,0,0,rim,iron);
      for(let k=0;k<4;k++) {
        const u=k/4,v=(k+1)/4;
        const pts=[hill(l,v),hill(r,v),hill(r,u),hill(l,u)];
        const s=q=>.072+.55*Math.abs((q%8)*.25-1);
        surface(ridge,pts,[s(j),.99-.30*v,s(j+1),.99-.30*u],turf,pts.map(sunlight));
      }
    }
  }
  // Small scrub islands break up the slope without closing the gaps
  // between the tree trunks. Keep the small crowns wider than tall.
  for(const [x,d,y] of [[111,132,1.6],[127,120,2.4],[131,109,2.6],
    [137,104,3],[143,99,3.6],[130,87,2.1],[144,83,2.8]]) {
    for(let j=0;j<5;j++) {
      const h=.54+1.27*rand();
      foliage(x+rand()*3,d+rand()*4,y,1.36+rand(),h,1.6+rand(),8,4);
    }
  }

  // Distant pale cornice framed by the pines at the end of the avenue.
  palazzo(323,90,Math.PI,39,21,0,5,false,1.42);

  // The upper streets beyond the nearer roofline step down toward
  // Piazza Venezia. Overlap the base, leaving the white portico clear.
  rooftops([147,-307],[41,-344],[31,29,35,34,29,32,27]);
  rooftops([42,-344],[-70,-355],[26,25,23,22,20,27,24,26]);
  rooftops([-69,-355],[-151,-279],[27,31,29,33,35,28]);
  // Step back with the bend, leaving the lit crest visible between
  // the cypresses and the monument in the long-lens photograph.
  rooftops([-84,183],[-105,286],[20,18,17,18,18,15,14]);
  rooftops([-144,406],[-50,397],[25,22,23,20,19,17,22]);
  rooftops([-135,304],[-139,412],[19,18,17,18,14,13]);
  rooftops([-49,411],[-49,310],[16,17,14,17,15,14]);
  rooftops([-49,316],[-43,204],[15,17,17,18,16,13]);

  // Break up the distant roofline above the bend, with trees closer
  // than the buildings to keep a little parallax as the viewer moves.
  const gable=line([-108,292],[-93,292]);
  strip(block,gable,0,1,0,15,0,-12,plaster(194,166,372,343),[.45,.48,.58]);
  surface(masonry,[gable(.5,19),gable(.5,19),gable(1,15),gable(0,15)],brick,[.6,.58,.67]);
  strip(masonry,gable,.49,.51,18,21,0,-.25,tufa,[.25,.25,.33]);
  strip(masonry,gable,.46,.54,20,20.3,0,-.25,tufa,[.25,.25,.33]);
  for(let i=0;i<20;i++) foliage(-138+i*4,342+rand()*5,4,5,4+rand()*3,1,8,5);

  function add(b,name,source,mask) {
    const mesh=new T.BufferGeometry();
    for(const [name,arr,n] of [['position',b.p,3],['uv',b.uv,2],['gain',b.rgb,3]])
      mesh.setAttribute(name,new T.Float32BufferAttribute(arr,n));
    mesh.setIndex(b.idx);
    const tex=typeof source==='string'?new T.TextureLoader().load(source,()=>refresh()):source;
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=4;
    const material=new T.ShaderMaterial({
      side:T.DoubleSide, uniforms:{map:{value:tex},phase:uniforms.phase},
      vertexShader:`
        attribute vec3 gain;
        varying vec3 tint;
        varying vec2 uv0;
        varying float range;
        varying vec3 local;
        void main(){
          local=position;
          uv0=uv; tint=gain;
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          range=length(p.xyz);
        }`,
      fragmentShader:`
        uniform sampler2D map;
        uniform float phase;
        varying vec2 uv0;
        varying vec3 tint;
        varying float range;
        varying vec3 local;
        void main() {
          vec3 col=texture2D(map,uv0).rgb;
          ${mask}
          float haze=smoothstep(35.,235.,range);
          col*=tint*mix(vec3(.52,.52,.68),vec3(1.06,1.,1.09),phase);
          col+=mix(vec3(.003,.004,.009),vec3(.012,.016,.029),phase)*haze;
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    });
    const obj=new T.Mesh(mesh,material);
    obj.name=name;
    street.add(obj);
  }
  // Exclude the two lamps above the left garden hedge in the ridge crop.
  add(ridge,'Garden terraces',window.RomeStreet.ridge,`
    if(max(col.r,col.b)>.162 || (uv0.x<.38 && uv0.y>.51)) discard;
  `);
  add(block,'Via del Colosseo',window.RomeStreet.palazzi,'');
  add(masonry,'Retaining wall and ramp',podiumMap,`
    vec2 q=vec2(-local.z,local.y);
    float stain=texture2D(map,vec2(.605,.76)+.172*abs(fract(q*vec2(.067,.034))-.5)).r;
    float groundShade=smoothstep(-.06,2.4,q.y);
    float light=exp(-.034*pow(abs(mod(q.x+6.,23.)-11.5),2.));
    col*=mix(vec3(.23,.25,.38),vec3(.82,.89,1.04),groundShade);
    col*=vec3(.92,.94,1.)*(.8+min(3.*stain,.52))+vec3(1.02,.54,.19)*light;
    col*=1.-.29*smoothstep(5.7,7.45,q.y);
  `);
  add(lights,'Windows',podiumMap,'col=vec3(1.);');
  add(grove,'Planted banks',uniforms.printB.value,`
    vec2 p=vec2(local.x+.71*local.z,local.y+.21*local.x);
    vec2 leaves=vec2(.923,.149)+.058*abs(fract(p*.148)*2.-1.);
    vec3 detail=texture2D(map,leaves).rgb;
    col=min(col*.33+detail*.54,vec3(.021,.031,.042));
    col*=.38+.62*smoothstep(.5,8.,local.y);
  `);
};
