// Non-walkable surroundings. Work in street coordinates, using the natural
// skyline, tree cover and retaining walls in 0900, 0915 and print 41.
window.romePerimeter = function romePerimeter(T,street,uniforms,ground,loadMap,podiumMap) {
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
        : pd<-150 ? T.MathUtils.smoothstep(Math.abs(px+100),56,89)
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
          // At the poles the vertices share a position but retain their own UVs.
          if(i>0) grove.idx.push(n,l,n+sides);
          if(i<rows-1) grove.idx.push(l,l+sides,n+sides);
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
  copse(-41,-113,-43,-24,1.1,2.4,.3);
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

  // Retaining wall along the foot of the garden, continuing into the
  // recessed arches around the piazza. Heights are absolute street levels.
  const parapet=[[-63,-18,5.4],[-33,-12,6.1],[-22,-4,7.3],[-21,11,7.55],
    [-23,32,7.7],[-25,43,7.8],[-31,59,7.72],[-39,78,7.49],[-49,88,7.2],
    [-61,106,6.7],[-62,140,6.4],[-82,160,6.5]];
  const lightStone=[.61,.67,.78], terracotta=[1.04,.94,1.22];
  // Mitre the returns in plan, so the faces, plinth and coping share
  // every corner even when the path below changes slope.
  const retaining=parts();
  const corners=parapet.map((a,i)=>{
    const unit=(b,c)=>{
      const dx=c[0]-b[0],dd=c[1]-b[1],len=Math.hypot(dx,dd);
      return [dd/len,-dx/len];
    };
    const n=i?unit(parapet[i-1],a):unit(a,parapet[1]);
    const m=parapet[i+1]?unit(a,parapet[i+1]):n;
    const k=1+n[0]*m[0]+n[1]*m[1];
    return [(n[0]+m[0])/k,(n[1]+m[1])/k];
  });
  const mix=(a,b,t)=>a+(b-a)*t;
  const ironwork=[.042,.046,.063];
  let chainage=0;
  function gardenWall(i,length,count) {
    const a=parapet[i-1], b=parapet[i];
    // Keep the garden's variation independent of the distant buildings.
    let bud=73831*i;
    const grow=()=>((bud=Math.imul(bud,1664525)+1013904223>>>0)/4294967296);
    const point=(t,y,z=0)=>[0,1].map(k=>
      mix(a[k]+z*corners[i-1][k],b[k]+z*corners[i][k],t)).concat(y);
    const h=t=>mix(a[2],b[2],t);
    const crown=(t,y,z)=>point(t,h(t)+y,z);
    const foot=(t,y,z)=>point(t,ground(mix(a[1],b[1],t))+y,z);
    // The brick field runs continuously around the bend. Store distance
    // along the face and depth below the cap for the weathering pass.
    surface(retaining,[crown(0,0),crown(1,0),crown(1,-9),crown(0,-9)],
      [chainage/128,0,(chainage+length)/128,1],terracotta,[1,1,1,1]);
    surface(masonry,[crown(0,0,-48),crown(1,0,-48),crown(1,0),crown(0,0)],tufa,[.36,.51,.42]);
    const capstone=mul(lightStone,1.22);
    const stones=Math.ceil(length/1.52);
    for(let j=0;j<stones;j++){
      const l=j/stones,r=(j+1)/stones;
      const wear=.87+.13*Math.sin(j*19+i);
      strip(masonry,crown,l,r,-.11,.095,.135,-.67,rim,mul(capstone,wear));
      strip(masonry,crown,l,r,-.19,-.11,.076,-.4,rim,mul(lightStone,.53));
      strip(masonry,foot,l,r,-.18,.46,.086,-.06,rim,mul(lightStone,.45*wear));
      strip(masonry,foot,l,r,.46,.54,.114,-.03,rim,mul(lightStone,.71*wear));
    }
    for(let j=0;j<count;j++) {
      const k=.85+.27*rand(),t=j/count;
      const panel=(l,r,b,h,z,back,rect,tint)=>strip(masonry,crown,
        t+l/count,t+r/count,b,h,z,back,rect,tint);
      // Brick parapets alternating with recessed iron panels above the
      // long pale string course. Short stone caps return over the ends.
      const end=.33+.19*grow(),bars=Math.round((1-end)*length/count/.16);
      panel(0,end,.095,1.06,.005,-.54,rock(540,398,877,568),mul(terracotta,1.42*k));
      panel(-.012,end+.012,1.06,1.18,.077,-.61,rim,capstone);
      panel(end,1,.97,1.025,-.172,-.235,rim,ironwork);
      panel(end,1,.185,.226,-.172,-.235,rim,ironwork);
      for(let m=1;m<bars;m++) {
        const s=mix(end,1,m/bars);
        panel(s,s+.006,.097,.97,-.184,-.184,rim,ironwork);
      }
      // Recessed drainage slots and their worn lower arrises.
      const depth=2.8+.08*(i%2);
      panel(.523,.565,-depth-.18,-depth,.01,.01,tufa,[.071,.086,.13]);
      panel(.523,.565,-depth-.2,-depth-.18,.016,.016,rim,mul(lightStone,.47));
      if(i<2||i>5||grow()>.48) continue;
      // The ivy comes through a few gaps in the railing. Fold clusters
      // over the lip and let just the longer shoots trail down the brick.
      const centre=t+mix(end+.13,.86,grow())/count;
      const stems=4+Math.floor(5*grow()),span=.37+.6*grow();
      const vine=(x,y,z)=>crown(centre+x/length,y,z);
      for(let m=0;m<stems;m++) {
        let x=span*(m/(stems-1)-.5),y=.22+.09*grow();
        const leaves=3+Math.floor(6*grow()**2);
        for(let n=0;n<leaves;n++) {
          const z=(n===0?-.065:n===1?.103:.165)+.037*grow();
          const w=.056+.067*grow(),h=.077+.064*grow(),slant=.11*(grow()-.5);
          const u=514+150*grow(),v=1120+220*grow();
          const tint=mul([2.76,4.76,2.53],(.83+.68*grow())*(1-.057*n));
          surface(masonry,[vine(x-w,y+slant,z),vine(x+.02,y+h,z-.074),
            vine(x+w,y-slant,z+.024),vine(x-slant,y-h,z+.044)],
            rock(u,v,u+142,v+151),tint);
          x+=.106*(grow()-.5);
          y-=.075+.054*grow();
        }
      }
    }
    chainage+=length;
  }
  for (let i=1;i<parapet.length;i++) {
    const a=parapet[i-1],b=parapet[i];
    const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const count=Math.ceil(length/4.85);
    if(i<=6) {
      gardenWall(i,length,count);
      continue;
    }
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
      if(i>9||(i===7&&j===0)) continue;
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
  // One paved footway from the crossing to the piazza. The rail follows
  // the curb, while the back of each slab runs into the wall foundation.
  const curb=[[-19.3,-4],[-19.3,3],[-19.3,11],[-19.6,32],[-21.2,43],[-25.2,54],[-26.8,59]];
  for(let i=1;i<curb.length;i++) {
    const a=curb[i-1],b=curb[i];
    const bays=Math.round((b[1]-a[1])/1.93);
    const walk=(t,y,z)=>{
      const d=mix(a[1],b[1],t);
      // Rise from the .068 m stone curb to the raised, railed footway.
      const rise=i===1?mix(-.076,0,t):0;
      return [mix(a[0],b[0],t)+z,d,ground(d)+y+rise];
    };
    const post=t=>{
      const r=.033/bays;
      strip(masonry,walk,t-r,t+r,.144,1.065,-.106,-.178,rim,ironwork);
      strip(masonry,walk,t-2*r,t+2*r,.144,.25,-.071,-.213,rim,ironwork);
      strip(masonry,walk,t-1.42*r,t+1.42*r,1.064,1.1,-.09,-.194,rim,mul(ironwork,2.4));
    };
    for(let j=0;j<bays;j++) {
      const t=j/bays, v=(j+1)/bays;
      const curbStone=mul(lightStone,.88+.14*Math.cos(j*5+i-1));
      strip(masonry,walk,t,v,-.09,.144,.14,-.29,rim,curbStone);
      // Sides of adjacent slabs meet on the same line at the bend.
      surface(masonry,[walk(t,.137,-5),walk(v,.137,-5),walk(v,.137,-.28),walk(t,.137,-.28)],
        rock(1312,51,1516,759),mul(curbStone,.75),[.34,.34,1,1]);
      if(i===1) {
        if(j===0) surface(masonry,[walk(t,.137,-5),walk(t,.137,-.28),
          walk(t,0,-.28),walk(t,0,-5)],rim,mul(curbStone,.52));
        continue;
      }
      post(t);
      if(j===bays-1&&i===curb.length-1) post(1);
      for(const h of [.312,.975]) strip(masonry,walk,t,v,h,h+.037,-.12,-.165,rim,ironwork);
      for(const [left,right] of [[.35,.974],[.974,.35]]) {
        const z=left<right?-.131:-.149;
        surface(masonry,[walk(t,left+.032,z),walk(v,right+.032,z),walk(v,right,z),walk(t,left,z)],rim,ironwork);
      }
    }
  }

  // The Forum's edge recedes behind the street. A low stone parapet
  // and rail lead the eye toward the dome beyond the avenue.
  // Recess the ironwork behind the monument and return to the verge
  // outside its sightline from the Arches crossing.
  const forum=[[-32,-11],[-26,-17],[-25,-30],[-33.5,-38],[-33.5,-50],
    [-25,-58],[-25,-81],[-29,-114],[-64,-135]];
  for(let i=1;i<forum.length;i++) {
    const a=forum[i-1],b=forum[i],w=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const path=line(a,b),count=Math.ceil(w/2.4);
    const edge=(t,y,z)=>path(t,ground(a[1]+t*(b[1]-a[1]))+y,z);
    for(let j=0;j<count;j++) {
      const s=j/count,e=(j+1)/count;
      const rail=(l,r,y,h,out,rect,k,back=0)=>strip(masonry,edge,l,r,y,y+h,out,back,rect,mul(lightStone,k));
      rail(s,e,-.22,.4,.14,tufa,.87+rand()*.42);
      rail(s,e,.18,.065,.19,rim,1.08);
      for (const y of [.37,1.13,1.22]) rail(s,e,y,.033,.065,rim,.054);
      rail(s,s+.03/count,.245,1.04,.087,rim,.08);
      // Slim pickets share a double-sided plane between the heavier posts.
      for(let k=1;k<14;k++) {
        const t=s+k/(14*count);
        rail(t,t+.009/count,.33,.89,.041,rim,.038,.041);
      }
      if (j%7===0) {
        rail(s,s+.115/count,.23,1.01,.19,cap,.71,-.12);
        rail(s-.013/count,s+.128/count,1.24,.073,.22,rim,.87,-.15);
      }
    }
  }

  // Looking across the excavation, the short foundation walls overlap
  // each other at different depths below the illuminated lower arcade.
  // Keep this rubble independent of the seed used by the city blocks.
  const ruins=parts();
  const ashlar=mul(lightStone,.23);
  for(const [a,b,y,count] of [
    [[-31,-102],[-64,-82],3.43,11],
    [[-46,-138],[-102,-102],3.54,16],
    [[-36,-78],[-55,-49],2.26,9],
    [[-44,-66],[-80,-54],2.39,11],
    [[-57,-100],[-45,-46],2.54,12]
  ]) {
    const edge=line(a,b);
    for(let j=0;j<count;j++) {
      const t=j/count, r=(j+1)/count;
      const h=y+.33*Math.sin(j*4.2+y)+.23*Math.sin(j+y);
      const z=.45*Math.cos(j*3+y);
      strip(ruins,edge,t,r,.3,h,z,z-1.42,tufa,mul(terracotta,.31+.14*Math.cos(j*7)));
      if(j%4!==0) strip(ruins,edge,t,r,h,h+.17,z+.05,z-1.5,rim,ashlar);
      if(j%3===0) strip(ruins,edge,t,t+.32/count,h,h+.62,z-.11,z-1.24,cap,mul(ashlar,.74));
    }
  }

  // The street recording shows two separate stretches of the enclosure.
  // One stands behind the portico. The other turns towards the road,
  // exposing a broken cross section through the thick masonry.
  function run(a,b) {
    const p=line(a,b), length=Math.hypot(a[0]-b[0],a[1]-b[1]);
    return (x,y,z)=>p(x/length,y,z);
  }
  const rear=run([-101,-145],[-137,-117]);
  const wing=run([-131,-108],[-128,-79]);
  const stone=[.56,.52,.54], pale=[1.24,1.12,1.04];
  const face=rock(1306,31,1517,806), limestone=rock(928,1499,1474,1743);
  const core=rock(1324,83,1504,279);
  let rubbleSeed=714;
  const chip=()=>((rubbleSeed=Math.imul(rubbleSeed,1664525)+1013904223>>>0)/4294967296);
  function course(p,l,r,b,h,z,tint) {
    strip(ruins,p,l,r,b,h,z,z-.32,limestone,tint);
  }
  function curtain(p,profile,tint) {
    // Vary the bed joints and individual blocks within each surviving
    // section. Let the broken crown reveal the core at different depths.
    for(let i=1;i<profile.length;i++) {
      const [l,h]=profile[i-1], [r,top]=profile[i];
      const low=Math.min(h,top)-.66;
      strip(ruins,p,l,r,.32,low,0,-3.4,face,mul(tint,.31));
      for(let y=.32;y<low;y+=.83) {
        const high=Math.min(low,y+.83);
        if(high-y<.05) break;
        for(let x=l;x<r;){
          const w=Math.min(r-x,(x===l?.31:1.06)+chip()*1.52);
          if(w<.07) break;
          const u=1304+chip()*78, v=28+chip()*681;
          const uv=rock(u,v,u+47*w,v+42);
          const weather=.7+.37*chip()+.14*Math.sin(1.44*x+.38*y);
          const t=mul(tint,weather);
          const front=.05+.078*chip(), a=x+.016, b=x+w-.016;
          const missing=chip()<(y>low-2.8?.31:.041);
          if(missing) {
            strip(ruins,p,a,b,y+.029,high,front,0,tufa,mul([.87,1.12,1.55],.61+chip()));
          } else {
            surface(ruins,[p(a,high,front),p(b,high,front),p(b,y+.029,front),p(a,y+.029,front)],
              uv,t,[.86,1,.87,.78]);
          }
          x+=w;
        }
      }
      const pieces=Math.ceil((r-l)/.36);
      let last=p(l,h,.09);
      surface(ruins,[p(l,h,-3.4),last,p(l,low),p(l,low,-3.4)],core,mul(tint,.67));
      for(let j=0;j<pieces;j++){
        const a=mix(l,r,j/pieces), b=mix(l,r,(j+1)/pieces);
        const t=j+1===pieces?top:mix(h,top,(j+1)/pieces)+.52*chip()-.23;
        const next=p(b,t,j+1===pieces?.09:chip()*.34);
        const k=mul(tint,.64+.67*chip());
        surface(ruins,[last,next,p(b,low),p(a,low)],core,k);
        surface(ruins,[p(a,last[2],-3.4),p(b,t,-3.4),next,last],core,mul(k,1.25));
        last=next;
      }
      surface(ruins,[last,p(r,top,-3.4),p(r,low,-3.4),p(r,low)],core,mul(tint,.56));
    }
  }
  curtain(rear,[[0,6.3],[4,9.2],[6,15.9],[12,16.3],[13,19.6],
    [23,20.4],[30,21.2],[39,22.4],[41,22.8],[42,17.4],[43,11.2]],stone);
  curtain(wing,[[0,8.3],[5,8.8],[6,13.1],[11,13.7],[13,18.8],
    [18,19.3],[19,21.1],[25,21.6],[29,22.1]],mul(stone,.81));
  // Pale bond courses run through the darker tufa. Shorter stretches
  // survive on the upper face of the return.
  for(const [p,x,end,h] of [[rear,5,42,9.1],[wing,5,29,9.1],[wing,16,29,14.2],[wing,19,29,17.6]]) {
    for(let a=x;a<end;a+=1.71) {
      course(p,a,Math.min(a+1.69,end),h,h+.39+.095*chip(),.19,mul(pale,.58+.29*chip()));
    }
  }
  for(let i=0;i<15;i++){
    const x=13+i*1.94;
    course(rear,x,x+1.94,18.26+.079*(x-13),18.54+.079*(x-13),.22,stone);
  }
  // Brick buttress, staggered sockets and the pair of narrow openings
  // at the head of the stairs left of the portico.
  for(const [b,h,w,k] of [[.5,9.1,1.68,1.3],[9.1,15.7,1.56,1.09],[15.7,20.2,1.38,1.26]]) {
    strip(ruins,rear,13-w,13+w,b,h,1.41,-1.55,brick,mul(terracotta,k));
    course(rear,12.8-w,13.2+w,h-.34,h,1.59,lightStone);
  }
  course(rear,11.22,14.78,20.2,20.48,1.78,pale);
  for(let j=0;j<10;j++){
    const x=11.42+.316*j;
    course(rear,x,x+.18,19.54,19.85,1.67,pale);
  }
  for(const [p,l,r,y,n] of [[rear,6,14,4,6],[rear,15,30,11,3],[wing,14,27,6,3]]) {
    for(let j=0;j<n;j++) for(let s=l;s<r;s+=1.32) {
      if(chip()<.28) continue;
      const z=s>11&&s<14.6?1.45:.16, b=y+j*1.64;
      strip(ruins,p,s,s+.23,b,b+.31,z,z,tufa,[.08,.09,.13]);
    }
  }
  for(let i=0;i<11;i++) {
    const y=3.38-i*.22;
    strip(ruins,rear,14.1,22.4,y-.22,y,1.75+i*.44,1.3+i*.44,rim,mul(lightStone,1.17));
  }
  for(const [p,x,y,r] of [[rear,16.6,6.4,1.07],[rear,19.8,6.4,1.07],[wing,4.3,5.1,1.29]]) {
    const dark=[.062,.057,.061];
    strip(ruins,p,x-r,x+r,.5,y,.21,.21,brick,dark);
    for(const edge of [x-r-.37,x+r]){
      strip(ruins,p,edge,edge+.37,.5,y,.74,.11,face,pale);
      course(p,edge-.1,edge+.47,y-.2,y,.86,pale);
    }
    const arc=(a,w,z)=>p(x+w*Math.cos(a),y+w*Math.sin(a),z);
    for(let j=0;j<15;j++) {
      const a=Math.PI*j/15,b=Math.PI*(j+1)/15;
      surface(ruins,[arc(a,r,.21),arc(b,r,.21),arc(b,.01,.21),arc(a,.01,.21)],brick,dark);
      surface(ruins,[arc(a,r,.74),arc(b,r,.74),arc(b,r,.21),arc(a,r,.21)],face,mul(stone,.27));
      surface(ruins,[arc(a,r+.41,.74),arc(b,r+.41,.74),arc(b,r,.74),arc(a,r,.74)],
        limestone,mul(pale,.48+.38*chip()));
    }
  }
  // Crumbled end, with exposed bricks between the larger facing stones.
  const end=(s,y,z)=>wing(29+z,y,-s);
  let row;
  for(let j=0;j<=52;j++){
    const y=.32+j*.415;
    const relief=.24+.13*Math.sin(y*1.6)+.08*Math.cos(y*3.5);
    const next=Array.from({length:9},(_,i)=>end(i*.425-.12+.11*chip(),y+.19*chip(),relief+chip()*.32));
    if(row) for(let k=0;k<8;k++){
      const u=1306+19*k,v=35+13*j;
      surface(ruins,[next[k],next[k+1],row[k+1],row[k]],rock(u,v,u+35,v+32),
        mul(pale,.37+.44*chip()),[1,.86,.65,.97]);
    }
    row=next;
    if(j>12 && j%2===0 && j%8!==0) course(wing,27.4+chip()*.55,29.2,y,y+.14,.32,lightStone);
  }

  // The three columns stand on the edge of a stepped podium. Work in
  // metres along the surviving architrave, with depth toward the street.
  const portico=line([-87.2,-84.55],[-96,-76.85]);
  const span=Math.hypot(8.8,7.7);
  const temple=(s,y,z=0)=>portico(.5+s/span,y,z);
  // The shaft crop is already lit amber. Recover a paler marble here
  // before applying the pools of warm light from the excavation.
  const marble=[.7,1.03,1.69];
  const lintel=(l,r,b,t,w,k)=>strip(ruins,temple,l,r,b,t,w,-w,cap,mul(marble,k));
  lintel(-6,6.8,.7,3.18,1.9,.38);
  for(let j=0;j<10;j++) {
    const y=3.18-j*.215;
    strip(ruins,temple,-9.8+.19*Math.sin(j*7),5.7,y-.215,y,2.24+j*.38,1.84+j*.38,
      rim,mul(lightStone,1.27+.35*Math.sin(j*3)));
  }
  for(let i=0;i<3;i++) {
    const s=(i-1)*3.6;
    const radial=(a,y,r)=>temple(s+r*Math.sin(a),y,r*Math.cos(a));
    const key=a=>.22+1.06*Math.max(0,Math.cos(a+.59));
    // Turn the mouldings and iron ties on the same axis as the flutes.
    function ring(y,h,r0,r1,k) {
      for(let j=0;j<24;j++) {
        const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
        surface(ruins,[radial(a,y+h,r1),radial(b,y+h,r1),radial(b,y,r0),radial(a,y,r0)],
          cap,mul(marble,k*key((a+b)/2)));
      }
    }
    lintel(s-1.05,s+1.05,3.18,3.54,1.05,.79);
    ring(3.54,.16,.99,.86,1.24);
    ring(3.7,.16,.86,.81,.48);
    ring(3.86,.13,.9,.75,1.31);
    // The open channels narrow toward the neck. Keep the courses at
    // slightly different heights on each shaft as in the street view.
    const joints=[[3.99,6.05,8.17,10.2,12.32,14.67],
      [3.99,5.65,7.83,9.61,12.82,14.67],[3.99,6.44,8.61,10.99,13.23,14.67]][i];
    const radius=y=>.752-.014*(y-3.99)+.037*Math.sin(Math.PI*(y-3.99)/10.68);
    for(let m=1;m<joints.length;m++) {
      const lo=joints[m-1],hi=joints[m];
      const tone=.88+.14*Math.sin(m*4+i*7);
      for(let j=0;j<48;j++) {
        const a=j*Math.PI/24,b=(j+1)*Math.PI/24;
        const flute=(q,y)=>radial(q*Math.PI/24,y,radius(y)-(q%2)*.045);
        const gain=key((a+b)/2+(j%2?.45:-.45))*(j%2?.68:1.07);
        surface(ruins,[flute(j,hi),flute(j+1,hi),flute(j+1,lo),flute(j,lo)],
          cap,mul(marble,gain*tone),[.76,.76,1,1]);
      }
      const r=radius(hi);
      ring(hi-.072,.087,r+.022,r+.022,.12);
      if(i===0 && m!==1) ring(hi-.225,.046,r+.02,r+.02,.23);
    }
    ring(14.67,.12,.68,.76,1.24);
    ring(14.79,1.01,.61,.91,.32);
    // Two staggered rows of folded acanthus leaves flare into the
    // corners of the square abacus. The central rib catches the light.
    for(let row=0;row<2;row++) for(let leaf=0;leaf<8;leaf++) {
      const a=(2*leaf+row)*Math.PI/8, y=14.78+.36*row, r=.64+.125*row;
      const tip=radial(a,y+.51,r+.37);
      const ridge=radial(a,y+.35,r+.26),root=radial(a,y,r);
      for(const side of [-1,1]) {
        const u=a+side*.31;
        const edge=radial(u,y+.35,r+.145);
        const tone=mul(marble,key(a)*(side<0?1.26:.71));
        surface(ruins,[ridge,edge,radial(u,y,r),root],cap,tone,[1,.51,.34,.63]);
        surface(ruins,[tip,radial(a+side*.12,y+.57,r+.26),edge,ridge],cap,tone,[1.4,1,.29,.58]);
      }
    }
    lintel(s-1.02,s+1.02,15.79,15.92,1.02,.57);
    lintel(s-1.1,s+1.1,15.92,16.06,1.1,1.15);
  }
  // Offset joints, a dark undercut and the remaining projecting teeth
  // below the chipped top course of the cornice.
  for(const [y,h,w,k] of [[16.06,.24,.98,.83],[16.3,.2,1.03,.96],
    [16.5,.13,1.1,1.09],[16.63,.29,1,.51],[16.92,.19,1.27,1.14]]) {
    lintel(-4.83,4.86,y,y+h,w,k);
  }
  for(let j=0;j<25;j++) {
    if(j===1||j===19) continue;
    const s=-4.74+j*.39;
    strip(ruins,temple,s,s+.22,16.72,16.92,1.19,.99,cap,mul(marble,.89));
  }
  for(let j=0;j<9;j++) {
    const s=-4.78+j*1.06;
    lintel(s,s+1.045,17.11,17.22+.31*Math.sin(j*.38),1.12+.1*Math.cos(j),.77+.18*Math.sin(4*j));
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
  rooftops([93,-223],[-87,-316],[21,16,18,11,13,12,15,12,14,17]);
  rooftops([-87,-316],[-218,-294],[17,20,18,22]);
  rooftops([-218,-294],[-169,-99],[23,19,24,20]);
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
    const tex=typeof source==='string'?loadMap(source):source;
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
  add(retaining,'Brick garden wall',podiumMap,`
    // The bed joints in the photograph fan out from row 465. Rectify
    // that slope before each reflection and turn on a mortar joint.
    float s=uv0.x*128., drop=(1.-uv0.y)*9.;
    vec2 p=vec2(s,local.y);
    float above=local.y-.9482*max(0.,1.+local.z/54.);
    vec2 atlas=vec2(1536.,1792.);
    vec2 bricks=abs(fract(p/vec2(4.2,4.28))*2.-1.);
    vec2 face=vec2(530.,763.)+bricks*vec2(340.,-365.);
    face.y+=.00018*(face.x-700.)*(face.y-465.);
    col=texture2D(map,vec2(face.x,1792.-face.y)/atlas).rgb;

    // Rain collects below the coping in narrow runs. The broader,
    // pale mineral deposits and damp areas break up the repeated bays.
    vec2 grit=abs(fract(p*vec2(.037,.083))*2.-1.);
    float rough=texture2D(map,(vec2(1320.,976.)+grit*vec2(181.,478.))/atlas).g;
    vec2 runs=abs(fract(vec2(s+.29*rough,drop)*vec2(.18,.023)+.52)*2.-1.);
    float oxide=texture2D(map,(vec2(1314.,980.)+runs*vec2(193.,515.))/atlas).r;
    vec2 patchUV=abs(fract(p*vec2(.083,.106)+runs*.056)*2.-1.);
    vec3 patina=texture2D(map,(vec2(932.,357.)+patchUV*vec2(305.,869.))/atlas).rgb;
    float salts=smoothstep(.035,.062,patina.r+.13*rough);
    col+=salts*vec3(.012,.011,.008);
    col*=clamp(.74+3.2*rough+1.9*patina.r,.71,1.24);
    float streak=smoothstep(.079,.124,oxide+rough*.19);
    col*=1.-.43*streak*(1.-smoothstep(.2,1.03+rough*16.,drop));
    col*=.44+.56*smoothstep(.19,.33+oxide*3.,drop);
    col*=.52+.48*smoothstep(.46,1.22+rough*7.,above);
    float pool=exp(-.035*pow(abs(mod(s+1.,22.)-11.),2.));
    float rake=exp(-.091*pow(abs(above-3.35),2.));
    col*=vec3(.93,1.07,1.22)+vec3(1.16,.84,.49)*pool*(.18+.82*rake);
  `);
  add(masonry,'Stonework and railings',podiumMap,`
    vec2 q=vec2(-local.z,local.y);
    float stain=texture2D(map,vec2(.605,.76)+.172*abs(fract(q*vec2(.067,.034))-.5)).r;
    float groundShade=smoothstep(-.06,2.4,q.y);
    float light=exp(-.034*pow(abs(mod(q.x+6.,23.)-11.5),2.));
    col*=mix(vec3(.23,.25,.38),vec3(.82,.89,1.04),groundShade);
    col*=vec3(.92,.94,1.)*(.8+min(3.*stain,.52))+vec3(1.02,.54,.19)*light;
    col*=1.-.29*smoothstep(5.7,7.45,q.y);
  `);
  add(ruins,'Forum foundations and colonnade',podiumMap,`
    // Narrow pools of light on the deep wall and reflected warmth on the
    // marble. The excavated foundations stay in the shadow of the street.
    vec2 q=vec2((local.z-local.x)*.71,local.y);
    vec2 face=vec2((local.z+local.x)*.71,local.y);
    vec2 patchUV=abs(fract(face*vec2(.097,.133))-.5);
    float wear=texture2D(map,vec2(.61,.77)+patchUV*.25).r;
    float wall=smoothstep(136.,146.,q.x);
    float width=1.48+q.y*.11;
    float beam=exp(-pow(abs(mod(face.x+2.,6.1)-3.05)/width,2.));
    float arch=exp(-pow(abs(face.x-13.)/(width*2.4),2.));
    float returnLight=exp(-pow(abs(face.x+31.)/(width*1.8),2.));
    beam=mix(beam,arch+.65*returnLight+.52*exp(-pow(abs(face.x+2.)/width,2.)),wall);
    float rise=1.-smoothstep(6.,24.,q.y);
    vec3 warm=vec3(1.,.63,.32)*beam*rise;
    vec3 ambient=mix(vec3(.86,.81,.95),vec3(1.,.98,1.18),wall);
    col*=ambient+warm*mix(1.64,7.4,wall);
    // Catch the rough exposed end of the return in the side light.
    float endLight=smoothstep(32.,35.,-face.x)*wall;
    col*=vec3(1.)+vec3(.86,.64,.35)*endLight;
    col*=.63+min(4.7*wear,.89);
    col*=.24+.76*smoothstep(1.5,5.,q.y);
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
