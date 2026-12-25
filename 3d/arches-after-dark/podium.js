// Right-hand retaining walls of the temple terrace. Street space uses d
// forward and x right. The original print supplies the crossing column.
// The temple and convent use a separate reconstruction of the masonry.
window.romePodium = function romePodium(T, street, ground, refresh) {
  'use strict';
  const group=new T.Group();
  group.name='Temple terrace and crossing';
  street.add(group);
  const texture=new T.TextureLoader().load(window.RomePodiumMap,()=>refresh?.());
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=6;
  const masonryMap=new T.TextureLoader().load(window.RomeMasonry,()=>refresh?.());
  masonryMap.colorSpace=T.SRGBColorSpace;
  masonryMap.anisotropy=6;
  const tau=Math.PI*2;
  let seed=8702;
  function rand() { return ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296); }
  const between=(a,b)=>a+(b-a)*rand();
  const batch=()=>({p:[],c:[],uv:[],idx:[]});
  const terrace=batch(), metal=batch(), masonry=batch(), foliage=batch();
  const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const stone=rect(1310,8,214,837), ashlar=rect(925,1502,562,224);
  const coping=rect(248,1604,230,141), crust=rect(1310,905,205,516);
  const brick=[[509,53],[887,16],[887,1067],[509,1022]];
  const oldBrick=[[921,23],[1285,10],[1285,497],[921,478]];
  const vine=rect(919,559,329,891);
  const plain=[1,1,1], warm=[1.52,1.09,.93];
  const colored=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  // Atlas quadrants in top-left image order. Inset all four sides to keep
  // other materials out of the mip levels seen from across the street.
  const clayBrick={u:0,v:0}, granite={u:1,v:0}, plaster={u:0,v:1}, marble={u:1,v:1};
  const sample=(tile,u,v)=>[(tile.u+.018+.964*u)*768,(tile.v+.018+.964*v)*896];
  let current=terrace;
  function quad(a,b,c,d,uv,tint=plain,shade=[1,1,1,1]) {
    const k=current.p.length/3;
    const points=[a,b,c,d];
    for(let i=0;i<4;i++) {
      const [x,y,f]=points[i];
      current.p.push(x,y,-f);
      current.c.push(tint[0]*shade[i],tint[1]*shade[i],tint[2]*shade[i]);
      if(uv) current.uv.push(uv[i][0]/1536,1-uv[i][1]/1792);
    }
    current.idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  // Cut the rectangular faces at 3.6 m intervals and mirror at the joins.
  // All adjoining walls share course heights even along the torn parapet.
  // Baking this into the UVs needs no per-pixel blending or extra shaders.
  function panel(a,b,c,d,tile,tint,shades) {
    const previous=current;
    current=masonry;
    const axis=(p,q)=>p[0]!==q[0]?0:p[1]!==q[1]?1:2;
    const u=axis(a,b), v=axis(b,c);
    function cuts(start,end) {
      const sections=[0,1];
      for(let j=Math.floor(Math.min(start,end)/3.6)+1;j*3.6<Math.max(start,end);j++) {
        sections.push((j*3.6-start)/(end-start));
      }
      return sections.sort((l,r)=>l-r);
    }
    const xs=cuts(a[u],b[u]),ys=cuts(a[v],d[v]);
    const mirror=t=>Math.abs(2*Math.round(t/7.2)-t/3.6);
    const at=(s,t)=>{
      const p=[...a];
      p[u]+=(b[u]-a[u])*s;
      p[v]+=(d[v]-a[v])*t;
      return [p,sample(tile,mirror(p[u]),mirror(p[v])),
        (1-t)*((1-s)*shades[0]+s*shades[1])+t*((1-s)*shades[3]+s*shades[2])];
    };
    for(let i=1;i<xs.length;i++) for(let j=1;j<ys.length;j++) {
      const corners=[at(xs[i-1],ys[j-1]),at(xs[i],ys[j-1]),at(xs[i],ys[j]),at(xs[i-1],ys[j])];
      quad(...corners.map(q=>q[0]),corners.map(q=>q[1]),tint,corners.map(q=>q[2]));
    }
    current=previous;
  }
  // Shade the sunward edges and undersides of the stone courses.
  function block(x0,x1,f0,f1,b,t,map,tint=plain) {
    const p1=[x0,t,f0], p2=[x1,t,f0], p3=[x1,t,f1], p4=[x0,t,f1];
    const q1=[x0,b,f0], q2=[x1,b,f0], q3=[x1,b,f1], q4=[x0,b,f1];
    const face=map?.u===undefined?quad:panel;
    face(p1,p2,q2,q1,map,tint,[.94,.98,.69,.73]);
    face(p2,p3,q3,q2,map,tint,[.47,.52,.5,.44]);
    face(p3,p4,q4,q3,map,tint,[.88,.85,.65,.68]);
    face(p4,p1,q1,q4,map,tint,[1,.96,.73,.7]);
    face(p1,p4,p3,p2,map,tint,[1.27,1.27,1.27,1.27]);
    if(b>0) face(q1,q4,q3,q2,map,tint,[.41,.41,.41,.41]);
  }

  // Smooth white marker at the crossing. The horizontal bands in print 02
  // are actual rebates between drums. Wrap them around the turned profile
  // so a walk past the column preserves the edges of the mouldings.
  const px=4.134, pd=12.32, py=ground(pd);
  const foot=rect(164,1461,166,95);
  block(px-.66,px+.66,pd-.595,pd+.595,py-.04,py+.455,foot);
  block(px-.635,px+.635,pd-.58,pd+.58,py+.455,py+.602,rect(77,1398,258,51));
  // Height, radius, horizontal centre, vertical sample, half-width and
  // curvature of the photographed joint, in texture pixels.
  const profile=[
    [.601,.491,249,1373,149,-4],[.625,.532,249,1367,149,-3],
    [.661,.537,249,1354,149,-2],[.694,.514,249,1346,149,-1],
    [.705,.462,265,1338,152,-2],[.723,.475,280,1331,154,-8],
    [.75,.465,288,1320,162,-7],[.768,.451,288,1314,167,-8],
    [.79,.469,287,1309,172,-8],[.809,.492,287,1300,172,-9],
    [.835,.504,289,1290,177,-8],[.867,.498,289,1279,169,-8],
    [.885,.472,289,1272,157,-6],[.896,.455,289,1266,154,-6],
    [.91,.444,289,1260,151,-4],[.93,.443,289,1253,151,-4],
    [.95,.417,289,1245,151,-4],[1.06,.414,289,1200,150,-4],
    [1.6,.407,287,1001,150,-4],[2.306,.403,285,758,148,1],
    [2.318,.424,282,752,151,2],[2.36,.421,280,736,149,4],
    [2.377,.398,278,729,147,5],[3.1,.394,274,471,146,8],
    [3.678,.391,271,251,143,14],[3.695,.41,271,244,148,14],
    [3.738,.409,271,227,148,14],[3.751,.387,271,221,142,14],
    [4.04,.389,271,115,142,17],[4.054,.408,272,111,146,16],
    [4.074,.421,271,105,149,16],[4.088,.416,271,100,149,18],
    [4.105,.435,270,95,156,18],[4.126,.435,270,86,158,18],
    [4.138,.454,270,81,162,18],[4.172,.459,270,66,165,21],
    [4.188,.473,270,60,168,21],[4.203,.484,270,55,171,23],
    [4.23,.486,270,42,171,24],[4.25,.473,270,36,164,26]
  ];
  const point=(i,row)=>{
    const [h,r,u,v,w,bow]=row, a=i*tau/48, s=Math.sin(a), c=Math.cos(a);
    const p=[px-.016*h+r*(.948*s-.317*c),py+h,pd-r*(.317*s+.948*c)];
    const tex=[v>1334 ? u-w*.77*Math.abs(s) : u+w*s, v+bow*(1-Math.abs(c))];
    return [p,tex,.39+.61*Math.min(1,Math.max(0,c+.55))];
  };
  for(let i=0;i<48;i++) {
    for(let j=1;j<profile.length;j++) {
      const row=profile[j], last=profile[j-1];
      const s=[point(i,row),point(i+1,row),point(i+1,last),point(i,last)];
      quad(...s.map(p=>p[0]),s.map(p=>p[1]),plain,s.map(p=>p[2]));
    }
    const last=profile[profile.length-1], center=[px-.068,py+last[0],pd];
    quad(point(i,last)[0],point(i+1,last)[0],center,center,coping,[.57,.63,.78]);
  }

  // The low edge cuts in front of the base on the near side of the zebra crossing.
  const curbTop=py+.82;
  for(let i=0;i<6;i++) {
    const end=11.81-i*1.22, start=end-1.22;
    block(4.22,6.12,start,end,.21,curbTop-.112,rect(534,345,298,213),[3.1,1.92,1.05]);
    block(4.18,6.13,start,end,curbTop-.137,curbTop-.1,crust);
    block(4.14,6.13,start+.004,end-.004,curbTop-.105,curbTop,coping,[1.09,.79,.55]);
  }
  // Runs are traced clockwise. The same construction carries around the
  // corner onto the long face visible after crossing the piazza.
  const iron=new T.Color(0x2a2530).toArray();
  const glint=new T.Color(0x474048).toArray();
  const runs=[
    [6,5.5,6,13.35,3.63,2.09],
    [6,13.35,6,24.86,3.55,1.79],
    [6,24.86,6,37.32,3.42,1.78],
    [6,37.32,6,46.06,3.22,1.7],
    [6,46.06,6,50.5,2.98,1.56],
    [6,50.5,60.9,50.5,.61,2.01],
    [65.25,50.5,66,50.5,.61,2.01],
    [66,50.5,66,25.5,2.98,1.56],
    [66,25.5,58,25.5,2.98,1.56],
    [58,25.5,58,5.5,3.22,1.7],
    [58,5.5,6,5.5,3.63,1.94]
  ];
  for(let section=0;section<runs.length;section++) {
    const [x,d,x1,d1,top,rail]=runs[section];
    const length=Math.hypot(x1-x,d1-d);
    const dx=(x1-x)/length, dd=(d1-d)/length;
    const seat=dx===1 && d===50.5;
    // Preserve the original random details of the side returns.
    if(x===66 && d===50.5) seed=4164935002;
    const pos=(s,y,out)=>[x+dx*s-dd*out,y,d+dd*s+dx*out];
    function piece(l,r,b,t,back,face,map,tint) {
      const [x0,,z0]=pos(l,b,back), [x2,,z2]=pos(r,t,face);
      block(Math.min(x0,x2),Math.max(x0,x2),Math.min(z0,z2),Math.max(z0,z2),b,t,map,tint);
    }
    const near=section<5;
    const bays=Math.max(1,Math.round(length/(near?2.47:seat?2.28:3.19))), pitch=length/bays;
    const tone=section<2?warm:section<5?[1.08,.95,.92]:[1.14,1.04,1.04];
    for(let i=0;i<bays;i++) {
      const l=i*pitch, r=l+pitch;
      if(seat) {
        // A low wall doubles as a seat outside the bars. The lower
        // courses, inset joint and cap follow the edge of the ancient road.
        piece(l,r,-.08,top-.105,-.39,.22,rect(516,between(115,852),356,114),
          colored([1.04,1.13,1.52],between(.84,1.17)));
        piece(l,r,top-.117,top-.08,-.39,.235,crust,[.56,.6,.86]);
        for(let k=0;k<2;k++) {
          const a=l+k*pitch/2;
          piece(a+.004,a+pitch/2-.004,top-.084,top,-.418,.27,rect(939,between(1505,1630),534,78),
            colored([.43,.43,.54],between(.81,1.13)));
        }
        continue;
      }
      const interrupted=section===1 || section===3&&i%3===0 || section>5&&i%6===3;
      const tile=near && section>0 ? clayBrick : interrupted ? vine : section===0 || i%3===1 ? brick:oldBrick;
      const brickTone=tile===clayBrick?[.24,.235,.29]:tone;
      const brightness=between(.83,1.15);
      const y=top-.145;
      // Whole brick courses turn into deep concrete piers where the brick
      // facing has fallen away. Individual coping stones sit on a dark lip.
      piece(l,r,-.13,y,-.96,.019,tile,colored(brickTone,brightness));
      piece(l,r,y-.061,y-.009,-.084,.062,crust,colored(tone,.74));
      piece(l,r,y-.011,y+.034,-.18,.119,stone,[.25,.23,.26]);
      const cuts=near?2:3, unit=pitch/cuts;
      for(let n=0;n<cuts;++n) {
        piece(l+unit*n+.005,l+unit*(n+1)-.005,y+.032,top,-.72,.093,ashlar,
          colored([.32,.25,.23],between(.76,1.1)));
      }
      // Fine relief and occasional protruding bricks along the lighter wall.
      if(!interrupted && tile!==clayBrick) {
        const step=tile===brick?.065:.058;
        for(let j=1; j<Math.floor(y/step); ++j) {
          if(rand()<.57) continue;
          const a=l+between(.02,.76)*pitch, b=Math.min(r,a+between(.23,.56));
          const h=y-j*step;
          const uv=tile===brick?rect(608,426,140,15):rect(940,244,131,8);
          quad(pos(a,h,.03),pos(b,h,.03),pos(b,h-step*.73,.03),pos(a,h-step*.73,.03),uv,
            colored(tone,between(.67,1.06)));
        }
      }
      if(interrupted) {
        for(let j=0;j<3;j++) {
          const a=l+pitch*j/3, b=a+pitch/3;
          const front=between(.14,.29);
          piece(a+.018,b-.018,-.08,y-.09,-.033,front,near?clayBrick:j%2?crust:vine,colored(brickTone,between(.77,1.24)));
          // Stepped, chipped edges jut beyond the rough rubble.
          for(let k=0;k<8;k++) {
            const f=between(a+.02,b-.13), high=between(.24,y-.19);
            piece(f,f+between(.04,.12),high-.16,high,front-.04,front+rand()*.06,near?clayBrick:crust,brickTone);
          }
        }
      } else if(i%3===0 || i===bays-1) {
        piece(l,l+.17,-.1,y,-.06,.09,crust,colored(tone,1.09));
      }
    }
    // Forged rail with two upper rails and thin pickets. A continuous
    // sill and square capped posts keep the fence grounded at the steps.
    current=metal;
    const high=top+rail;
    for (const h of [top+.105,high-.32,high-.15]) {
      piece(0,length,h-.017,h+.017,-.102,-.056,null,iron);
    }
    for(let i=0;i<=bays;i++) {
      const s=i*pitch;
      piece(s-.041,s+.041,top-.052,high+.052,-.128,-.022,null,iron);
      piece(s-.066,s+.066,top-.045,top+.094,-.14,-.008,null,glint);
      piece(s-.058,s+.058,high+.028,high+.076,-.134,-.015,null,glint);
      for (const h of [top+.105,high-.32,high-.15]) {
        piece(s-.05,s+.05,h-.048,h+.048,-.137,-.012,null,glint);
      }
    }
    const bars=Math.round(pitch/.131);
    for (let i=1;i<bays*bars;i++) {
      if(i%bars===0) continue;
      const s=i*pitch/bars, w=.011, tip=high+between(-.026,.015);
      const t=colored(iron,between(.69,1.22));
      // Two narrow folded faces give each picket a visible sunward edge.
      quad(pos(s-w,tip,-.064),pos(s+w,tip,-.064),pos(s+w,top,-.064),pos(s-w,top,-.064),null,t);
      quad(pos(s+w,tip,-.064),pos(s+w,tip,-.092),pos(s+w,top,-.092),pos(s+w,top,-.064),null,glint);
      quad(pos(s,tip+.048,-.073),pos(s,tip+.048,-.073),pos(s+.017,tip,-.064),pos(s-.017,tip,-.064),null,t);
    }
    current=terrace;
    if(seat) continue;
    // Ivy grows through the fence and bends over the coping. Three short
    // surfaces follow each stem, with open, leaf-shaped edges in the map.
    current=foliage;
    const clusters=section===0?6:section===1?7:Math.ceil(length/6);
    for(let j=0;j<clusters;j++) {
      const s=section===0&&j===0 ? length-.54 : between(.16,length-.16);
      const spread=between(.32,1.04), drop=section===0?between(1,1.84):between(.57,1.32);
      const peak=section===0?between(.38,1.14):between(.12,.57);
      const amount=near?18:8;
      for(let k=0;k<amount;k++) {
        const f=rand()*2-1, mid=s+f*spread;
        const ht=top+peak*(1-.55*Math.abs(f))*between(.53,1.19);
        const low=top-drop*between(.44,1.09)*(1-.48*Math.abs(f));
        const w=between(.116,.23), sway=between(-.15,.15);
        const out=between(.15,.34)+(section===1?.155:0);
        const leaf=rect((k%4)*384,0,384,1792);
        const tone=colored([1.03,1.18,1.46],between(.64,1.28));
        const span=(u,y,z,r)=>[pos(u-r,y,z),pos(u+r,y,z-.035)];
        const [l,r]=span(mid,top+.103,out,w);
        const [a,b]=span(mid+sway,low,out+.065,w*.83);
        const [p,q]=span(mid,top+.083,-.15,w);
        const [v,t]=span(mid-sway*.62,ht,-.07,w*.86);
        quad(l,r,b,a,leaf,tone,[.82,.88,.57,.55]);
        quad(p,q,r,l,leaf,tone,[.59,.65,1.12,1.16]);
        quad(p,q,t,v,leaf,tone,[.61,.64,1.1,1]);
      }
    }
    current=terrace;
  }
  // Four small sprays of heart-shaped leaves. Alpha testing leaves gaps
  // between stems and keeps depth writes on for crossing branches.
  function ivyTexture() {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1024;
    const ctx=canvas.getContext('2d');
    for(let i=0;i<4;i++) for(let j=-1;j<=1;j++) {
      const x=i*256+128+j*38, length=j?between(586,844):955;
      const stem=y=>x+16*Math.sin(.008*y+i+j*3);
      ctx.strokeStyle='#252015';
      ctx.lineWidth=4;
      ctx.beginPath();
      for(let y=0;y<length;y+=8) ctx.lineTo(stem(y),y);
      ctx.stroke();
      for(let y=15;y<length;y+=between(14,28)) {
        const w=between(19,33);
        ctx.save();
        ctx.translate(stem(y),y);
        ctx.rotate(between(-1.12,1.12));
        ctx.scale(w,between(.73,1.48)*w);
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.bezierCurveTo(-.51,-.6,-.95,.11,-.43,.57);
        ctx.lineTo(0,1.45);
        ctx.lineTo(.47,.62);
        ctx.bezierCurveTo(1,.09,.54,-.52,0,0);
        const tone=between(.45,1.23);
        const color=k=>'rgb('+[37,44,25].map(c=>Math.floor(c*k*tone)).join(',')+')';
        const light=ctx.createLinearGradient(-.5,0,.64,.57);
        light.addColorStop(0,color(1.31));
        light.addColorStop(.53,color(.71));
        light.addColorStop(.57,color(1.07));
        light.addColorStop(1,color(.44));
        ctx.fillStyle=light;
        ctx.fill();
        ctx.restore();
      }
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  // Shadowed patches of hedge and climbing ivy break the view through
  // the bars. Each irregular crown is joined to the planting bed.
  function crown(x,d,base,h,r,tint) {
    const rings=[[0,.65],[.32,1],[.66,.92],[.87,.72],[.96,.39],[1,0]];
    const count=10;
    const rows=rings.map(([t,w])=>Array.from({length:count},(_,i)=>{
      const a=tau*i/count, radius=w*r*between(.78,1.18);
      return [x+Math.cos(a)*radius,base+h*t+w*r*between(-.07,.07),d+Math.sin(a)*radius];
    }));
    for(let j=1;j<rows.length;j++) {
      for(let i=0;i<count;i++) {
        const k=(i+1)%count;
        const tile=rect(between(509,686),between(1109,1352),164,314);
        quad(rows[j][i],rows[j][k],rows[j-1][k],rows[j-1][i],tile,tint,[1.4,1.25,.85,.67]);
        if(j<2 || j===5)continue;
        const [a,b,c]=rows[j][i], angle=tau*i/count;
        const previous=current;
        current=foliage;
        const l=Math.cos(angle),s=Math.sin(angle),w=between(.17,.34);
        const branch=(k,o,h)=>[a+l*o+k*s*w,b+h,c+s*o-k*l*w];
        quad(branch(-1,-.09,-.19),branch(1,-.09,-.19),branch(1,.15,.17),branch(-1,.15,.17),
          rect((i%4)*384,0,384,1792),colored(tint,.42));
        current=previous;
      }
    }
  }
  for(let i=0;i<34;i++) {
    const d=6+i*1.24, high=d<16?2.37:d<30?1.46:1.28;
    crown(7.04,d,2.88,high+between(-.32,.48),between(.52,.89),[.87,1.19,1.48]);
  }
  for(let i=0;i<12;i++) {
    const d=25.4+i*.85;
    crown(7.3+rand(),d,2.88,between(1.48,2.17),between(.85,1.28),[.55,.82,1.2]);
  }
  for(const [x,d,h] of [[8.96,27.9,2.39],[8.58,30.4,2.62],[8.24,43.3,2.24]]) {
    crown(x,d,2.88,h,.76,[.39,.62,.87]);
  }
  // Level surface within the fence. The stone edge obscures the step in
  // the deck. Leave room for the lower planted strip along the piazza.
  block(6.37,57.84,5.88,43.21,-.24,2.91,stone,[.26,.28,.38]);
  block(57.82,65.67,25.88,43.21,-.24,2.91,stone,[.26,.28,.38]);
  block(6.4,7.96,43.18,47.36,-.11,2.89,oldBrick,[.72,.77,.93]);
  // Round shafts with a small eroded arris on each surviving drum. Keep
  // the fracture local to the last few centimetres. The shaft beneath it
  // retains straight grain and a continuous direction of light.
  seed=3476255896;
  current=masonry;
  const heights=[9.48,9.75,9.53,9.26,7.95,5.38];
  const baseTone=[.15,.18,.235], shaftTone=[.225,.27,.36];
  for(let i=0;i<6;++i) {
    // Set the row beside the cella, clear of the 46 mm print even at
    // the last drum. The turn reveals the shafts by parallax alone.
    const x=20.97,d=22+i*3.8, foot=3.43;
    block(x-1.12,x+1.12,d-1.12,d+1.12,2.86,foot,marble,baseTone);
    block(x-1,x+1,d-1,d+1,foot,foot+.12,marble,baseTone);
    const n=32,top=foot+heights[i],radius=between(.589,.65);
    const rotation=rand()*tau,phase=rand()*tau;
    const slope=between(.036,.123);
    const edge=Array.from({length:n},()=>between(-.024,.012));
    // Height, radius, light, start of a new texture sample.
    const rows=[[foot+.117,.864,.74],[foot+.201,.864,1],[foot+.241,.791,1.2],
      [foot+.327,.762,.93],[foot+.351,.714,1.14],[foot+.423,.707,.88],
      [foot+.454,radius+.03,.98],[foot+.465,radius,.78,true]];
    const count=i<4?4:3;
    for(let j=1;j<count;++j) {
      const t=foot+.465+(heights[i]-.465)*j/count,r=radius-.071*j/count;
      rows.push([t-.018,r,1],[t-.004,r-.009,.65],[t+.004,r-.009,.46,true],[t+.019,r,.94]);
    }
    rows.push([top-.23,radius-.071,1],[top-.038,radius-.074,.97],
      [top,radius-.115,1.23]);
    function vertex(k,j) {
      const a=k*tau/n+rotation, q=Math.cos(a), s=Math.sin(a);
      const [y,r,light]=rows[j], chip=edge[k%n];
      const rim=j>=rows.length-2;
      const rr=r+(rim?1:.16)*chip;
      const broken=rim?slope*Math.cos(a+phase)+.023*Math.sin(3*a-phase)+chip:chip*.17;
      const fill=.63-.32*q+.145*s;
      return [[x+rr*q,y+broken,d+rr*s],light*fill];
    }
    let start=rows[0][0], offset=.8;
    for(let j=1;j<rows.length;j++) {
      if(rows[j-1][3]) {start=rows[j-1][0]; offset=between(.63,.94);}
      const base=j<=7, tint=base?baseTone:shaftTone;
      const unwrap=(k,y)=>sample(base?marble:granite,Math.abs(1-2*k/n),offset-(y-start)/3.45);
      for(let k=0;k<n;k++) {
        const ring=[vertex(k,j),vertex(k+1,j),vertex(k+1,j-1),vertex(k,j-1)];
        const uv=ring.map(([p],m)=>unwrap(m===0||m===3?k:k+1,p[1]));
        quad(...ring.map(v=>v[0]),uv,tint,ring.map(v=>v[1]));
        if(j===rows.length-1) {
          const cap=[x,top,d], points=[ring[0][0],ring[1][0],cap,cap];
          quad(...points,points.map(([u,,v])=>sample(granite,.5+(u-x)*.52,.5+(v-d)*.52)),shaftTone);
        }
      }
    }
  }

  // The reverse view looks across an open forecourt towards the surviving
  // cella. Its footprint follows the overhead view. The unseen heights and
  // missing brickwork are estimates, kept behind the approach to the crossing.
  current=terrace;
  function innerTemple() {
    const cx=37, face=20.6, spring=13.05, radius=8.05, span=12.55;
    const fired=[2.08,1.68,1.89], rubble=[.58,.525,.57];
    const ruin=[.206,.216,.318], limestone=[.18,.191,.24];
    const rose=[1.76,1.41,1.69], shadow=[.63,.58,.71];
    const broken=()=>rect(between(920,1020),between(21,132),238,334);
    const pi=Math.PI;
    // Back and spandrels of the half-dome. The ring and the torn parapet
    // meet the exact same points on the arch, even near its crown.
    const arc=(a,r,d)=>[cx+r*Math.cos(a),spring+r*Math.sin(a),d];
    const count=68;
    const crest=Array.from({length:count+1},(_,j)=>{
      const a=pi*j/count;
      return 21.92+.58*Math.sin(a)-.58*Math.cos(a*3)+between(-.165,.135);
    });
    block(cx-span,cx+span,9.8,11.38,2.88,20.64,clayBrick,colored(ruin,.55));
    for(let j=0;j<count;j++) {
      const a=j*pi/count, b=(j+1)*pi/count;
      const left=arc(a,radius,face), right=arc(b,radius,face);
      const p=[left[0],crest[j],face], q=[right[0],crest[j+1],face];
      const back=r=>[r[0],r[1],11.24];
      const patch=rect(925+(j%9)*37,18,37,465);
      quad(p,q,right,left,patch,fired,[1.14,1.08,.87,.84]);
      quad(p,q,back(q),back(p),stone,rubble);
      quad(back(p),back(q),[q[0],20.6,11.24],[p[0],20.6,11.24],patch,rose);
      const depth=between(.22,.34);
      const ring=(r,z)=>[arc(a,r,z),arc(b,r,z)];
      const layer=(r1,z1,r0,z0,map,tint)=>{
        const [v,w]=ring(r1,face+z1), [l,k]=ring(r0,face+z0);
        quad(v,w,k,l,map,tint);
      };
      layer(radius+.83,0,radius+.72,depth,stone,rubble);
      layer(radius+.72,depth,radius+.08,depth,rect(521,312,210,429),
        colored(fired,between(.75,1.36)));
      layer(radius+.08,depth,radius,depth-.045,ashlar,[.3,.235,.23]);
      layer(radius,depth-.045,radius,0,crust,shadow);
      // Fragments of the last course and the small beam sockets.
      if(j%2 && Math.sin(a)>.5) {
        const x=(p[0]+q[0])*.5, y=crest[j], s=between(.18,.44);
        block(x-s,x+s,face-.72,face+.04,y-.24,y+between(.038,.21),broken(),rose);
      }
    }
    // The interior of the apse is spherical. Set each coffer back along its
    // own radii, with angled returns catching the light on the lower lip.
    function vault(a,b,r) {
      const s=r*Math.cos(b);
      return [cx+s*Math.cos(a),spring+r*Math.sin(b),face-s*Math.sin(a)];
    }
    const courses=[0,.225,.458,.706,.951,1.19,1.399,pi*.5];
    for(let row=0;row<courses.length-1;row++) {
      for(let i=0;i<12;i++) {
        const inset=(t,r)=>{
          const a=pi*(i+t)/12, b=pi*(i+1-t)/12;
          const lo=courses[row], hi=courses[row+1], v=(hi-lo)*t;
          return [vault(a,hi-v,r),vault(b,hi-v,r),vault(b,lo+v,r),vault(a,lo+v,r)];
        };
        const edge=inset(0,radius), rim=inset(.096,radius), base=inset(.137,radius+.31);
        const tone=colored(rose,(.82-.44*Math.sin(pi*(i+.5)/12))*between(.91,1.19));
        for(let k=0;k<4;k++) {
          const n=(k+1)%4;
          quad(edge[k],edge[n],rim[n],rim[k],rect(536,414,318,71),tone);
          quad(rim[k],rim[n],base[n],base[k],rect(935,146,262,93),
            colored(tone,[.34,.66,1.77,.94][k]));
        }
        quad(...base,broken(),colored(tone,.46),[.47,.55,.93,.86]);
      }
    }
    // Curved drums, a deep shadow below the springing and a projecting lip.
    for(let i=0;i<36;i++) {
      const p=(n,r,y)=>[cx+r*Math.cos(n*pi/36),y,face-r*Math.sin(n*pi/36)];
      const rings=[[2.89,radius],[12.4,radius],[12.42,7.79],[12.5,7.75],
        [12.62,7.77],[12.79,7.58],[12.94,7.58],[13.05,radius]];
      for(let k=1;k<rings.length;k++) {
        const [h,r]=rings[k], [b,s]=rings[k-1];
        quad(p(i,r,h),p(i+1,r,h),p(i+1,s,b),p(i,s,b),
          k===1?brick:crust,colored(rose,[0,.49,.23,.57,.79,.95,1.24,.37][k]));
      }
    }
    // The near and far returns have different survival heights. Chips and
    // bolt holes run across the brickwork rather than following the seams.
    for(const sign of [-1,1]) {
      const edge=cx+span*sign, inside=cx+radius*sign;
      const x0=Math.min(inside,edge), x1=Math.max(inside,edge);
      const ht=crest[sign>0?0:count];
      block(x0,x1,10.75,face-.26,2.88,ht-.08,clayBrick,ruin);
      for(let j=0;j<4;j++){
        const b=2.88+(ht-2.88)*j/4, y=2.88+(ht-2.88)*(j+1)/4;
        block(x0,x1,face-.38,face,b,y,clayBrick,colored(ruin,between(.91,1.04)));
      }
      const x=inside+sign*.419;
      block(x-.421,x+.421,face-.24,face+.365,2.89,spring,brick,fired);
      for(const [y,h,w] of [[12.43,.086,.49],[12.54,.26,.52],[12.86,.18,.63]]) {
        block(x-w,x+w,face-.18,face+w,y,y+h,crust,[1.44,1.37,1.45]);
      }
      for(let k=0;k<24;k++) {
        const u=between(x0+.13,x1-.13), y=between(14,ht-.17), w=between(.05,.35);
        block(u-w,u+w,face-.05,face+between(.04,.24),y-.14,y,broken(),colored(rose,between(.48,1.4)));
      }
      // Narrow strips of spalled concrete along the ruined outside wall.
      const profile=sign>0?[21.3,21,20.52,20.6,20,18.5,18.2,16.4,15.3,14.7,14.6,
        14.6,13.9,13.7,13.75,13.7,13.6,13.1,13.2,13,12.9,12.4,12.5,11.8,10.6,9.2,7.5]:
        [19.5,19.8,19.2,18.7,17.3,16.8,16.7,15.8,12.1,11.5,10.8,9.9,9.7,9.1,8.5,8.35,6.7,6.85,5.8,4.4];
      const center=edge-sign*.92;
      for(let j=0;j<profile.length;j++) {
        const u=face+j*.54-.02, v=u+.54, top=profile[j];
        const x=center+between(-.024,.024), w=between(.9,.96);
        block(x-w,x+w,u,v,2.88,top,clayBrick,colored(ruin,between(.96,1.04)));
        for(let k=0;k<3;k++) {
          const h=top+between(.04,.28), d=u+k*.18, s=between(.47,.95);
          block(x-s,x+s,d,d+.18,top-.11,h,clayBrick,colored(ruin,.81));
        }
        if(j%6===2) {
          const p=between(.56,.94);
          block(x-1.26,x+1.26,u-.34,u+.88,2.87,top*p,clayBrick,ruin);
          block(x-1.3,x+1.3,u-.36,u+.92,top*p-.06,top*p+.14,marble,limestone);
        }
      }
      for(let i=0;i<4;i++){
        const u=x0+.59+i*1.06;
        for(let j=0;j<3;j++) {
          const y=15.45+j*2.24;
          block(u-.098,u+.098,face,face+.023,y,y+.16,crust,[.16,.14,.15]);
          block(u-.117,u+.124,face,face+.064,y-.033,y+.007,ashlar,[.34,.24,.26]);
        }
      }
    }

    // Terracotta roof west of the sanctuary. The shallow ridge has a
    // barrel tile above each seam. The far slope is visible from the road.
    const x0=11.63, x1=24.97, ridge=12.74, rise=20.19, eave=16.94;
    const west=x0+.38;
    // The street facade has continuous plaster across the bays. Set the
    // shutters behind the stone reveals and leave the soffits in shadow.
    const stucco=[.148,.165,.237];
    block(west+.16,x1,7.17,18.31,2.86,eave-.29,plaster,stucco);
    block(west,west+.17,7.17,18.31,2.86,8.76,plaster,colored(stucco,.84));
    for(let row=0;row<2;row++) {
      const sill=9.12+row*4.32, head=sill+2.13;
      block(west-.17,west+.16,7.16,18.32,sill-.62,sill-.51,marble,colored(limestone,.59));
      block(west-.23,west+.16,7.13,18.35,sill-.51,sill-.35,marble,limestone);
      block(west,west+.17,7.17,18.31,sill-.35,sill,plaster,stucco);
      block(west,west+.17,7.17,18.31,head,row?eave-.29:sill+3.97,plaster,stucco);
      for(let j=0;j<5;j++) {
        const z=7.2+j*2.21+1.1;
        block(west,west+.17,j?z-1.71:7.17,z-.5,sill,head,plaster,stucco);
        if(j===4)block(west,west+.17,z+.5,18.31,sill,head,plaster,stucco);
        block(west+.092,west+.17,z-.5,z+.5,sill,head,granite,[.024,.029,.049]);
        const shutter=colored([.065,.068,.071],.82+.18*Math.sin(j*4+row));
        for(const side of [-1,1]) {
          const d=z+side*.591;
          block(west-.095,west+.103,d-.093,d+.093,sill-.035,head+.045,marble,limestone);
          const mid=z+side*.246;
          block(west+.055,west+.096,mid-.233,mid+.233,sill+.036,head-.036,plaster,shutter);
          for(const stile of [mid-.203,mid+.203]) {
            block(west+.024,west+.058,stile-.031,stile+.031,sill+.027,head-.026,plaster,
              colored(shutter,1.34));
          }
        }
        // Narrow louvers, two leaves in each opening. A single face per
        // slat keeps the relief without boxes hidden inside the facade.
        current=metal;
        for(let k=0;k<22;k++) {
          const y=sill+.11+.091*k;
          for(const s of [-1,1]) {
            const d=z+s*.246;
            quad([west+.023,y,d-.172],[west+.023,y,d+.172],
              [west+.056,y-.075,d+.172],[west+.056,y-.075,d-.172],null,
              [.022,.021,.026],[1,1,.34,.34]);
          }
        }
        current=terrace;
        block(west-.17,west+.01,z-.68,z+.68,head,head+.172,marble,colored(limestone,.84));
        block(west-.221,west+.106,z-.71,z+.71,sill-.09,sill,marble,limestone);
        block(west-.196,west+.064,z-.73,z+.73,head+.171,head+.267,marble,limestone);
      }
    }
    block(x0+.06,west+.05,6.86,18.62,eave-.46,eave-.29,marble,colored(limestone,.69));
    block(x0,west+.05,6.74,18.76,eave-.32,eave-.06,marble,limestone);
    for(let j=0;j<24;j++) {
      const d=6.99+j*.497;
      block(x0+.114,west+.036,d-.094,d+.094,eave-.71,eave-.452,marble,limestone);
    }
    const clay=[2.57,1.59,1.22];
    for(const sign of [-1,1]){
      const d=ridge+sign*5.97, w=sign*.48;
      const slope=(x,t,h=0)=>[x,rise+(eave-rise)*t+h,ridge+t*(d-ridge)];
      for(let i=0;i<50;i++) {
        const x=x0+(x1-x0)*i/50, u=x+(x1-x0)/50;
        const tile=rect(515+(i%8)*43,111,43,837);
        const tone=colored(clay,between(.71,1.11));
        quad(slope(x,0),slope(u,0),slope(u,1),slope(x,1),tile,tone);
        quad(slope(x,0,.099),slope(x,1,.099),slope(x+.083,1),slope(x+.083,0),tile,colored(tone,.62));
        quad(slope(x,0,.099),slope(x,1,.099),slope(x-.072,1),slope(x-.072,0),tile,colored(tone,1.54));
        block(x-.072,x+.08,d-.074,d+.074,eave-.065,eave+.073,broken(),shadow);
      }
      const d0=Math.min(d,d-w), d1=Math.max(d,d-w);
      block(x0,x1,d0,d1,eave-.19,eave,ashlar,[.37,.28,.23]);
      block(x0+.16,x1,d0-.03,d1+.03,eave-.4,eave-.18,crust,rose);
      // Fill each gable to the top of the cornice. Divide at mid-slope so
      // the plaster has comparable grain on the triangular and flat faces.
      current=masonry;
      for(const x of [x0,x1]) for(let i=0;i<2;i++) {
        const a=slope(x,i/2), b=slope(x,(i+1)/2);
        const points=[a,b,[x,eave-.06,b[2]],[x,eave-.06,a[2]]];
        quad(...points,points.map(([,y,z])=>sample(plaster,Math.abs(2*(z-ridge)/(d-ridge)-1),
          .036+(rise-y)/3.6)),stucco,[.62,.66,.94,.87]);
      }
      current=terrace;
      for(let j=0;j<7;j++) {
        const x=x0+1.32+j*1.77, y=eave-3.17, z=sign>0?18.31:7.17;
        block(x-.39,x+.39,z-.062,z+.062,y,y+1.82,granite,[.033,.037,.049]);
        block(x-.47,x+.47,z-.2,z+.2,y-.095,y,marble,limestone);
        block(x-.48,x+.48,z-.2,z+.2,y+1.82,y+1.97,marble,limestone);
        for(const edge of [x-.426,x+.426]) {
          block(edge-.049,edge+.049,z-.11,z+.11,y,y+1.82,marble,colored(limestone,.86));
        }
      }
    }
    block(x0-.065,x1,ridge-.13,ridge+.13,rise-.047,rise+.15,oldBrick,clay);

    for(const [x,d,height] of [[15,21,3.4],[16.8,23,4.8],[17.7,21,3.91],[53,20,8.6],
      [55,23,10.5],[57,28,6.23],[56.2,31,5.93],[60.8,32,7.1]]) {
      crown(x,d,2.89,height,between(1.04,1.81),[.56,.81,1.34]);
    }
  }
  innerTemple();

  // The piazza looks into the substructure of the temple across a
  // narrow planting bed. The old vaults sit back into a battered face.
  function substructure() {
    const turf=[.69,.93,1.13], tufa=[2.23,2.47,2.84];
    block(6.88,65.12,43.18,50.22,-.13,.077,vine,turf);
    const height=x=>3.14+Math.min(5.24,(x-6.8)*.77,(65.2-x)*.87);
    const crest=x=>height(x)+.12*Math.sin(x*1.3)+.08*Math.sin(x*8.2);
    // A linear rake on the jambs keeps the joins closed where the
    // tessellation changes from a full pier to an arched opening.
    const front=(x,y)=>[x,y,47.66-.397*y+.12*Math.cos(x*.83)+.059*Math.sin(x*6)];
    const recess=([x,y])=>[x,y,43.28];
    const pier=(l,r,baseL=0,baseR=0)=>{
      const left=front(l,baseL), right=front(r,baseR);
      const n=Math.ceil((r-l)/.46);
      for(let i=0;i<n;i++) {
        const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n;
        const u=baseL+(baseR-baseL)*i/n,v=baseL+(baseR-baseL)*(i+1)/n;
        const course=(x,low,k)=>{
          const p=front(x,low+(crest(x)-low)*k/8);
          if(x>l+.01 && x<r-.01 && k>0 && k<8) p[2]+=.086*Math.sin(x*3-p[1]*7);
          return p;
        };
        for(let j=0;j<8;j++) {
          const h=(u+(crest(a)-u)*j/8);
          const sample=rect(1318+((a*75)%132),914+(h*89)%326,(b-a)*121,113);
          const shade=.48+.055*j;
          quad(course(a,u,j+1),course(b,v,j+1),course(b,v,j),course(a,u,j),
            sample,colored(tufa,between(.83,1.23)),[shade+.13,shade+.07,shade,shade+.05]);
        }
        const p=course(a,u,8),q=course(b,v,8);
        quad(p,q,[b,height(b),42.56],[a,height(a),42.56],oldBrick,[1.41,1.51,1.81]);
        quad([a,height(a),42.56],[b,height(b),42.56],[b,2.89,42.56],[a,2.89,42.56],oldBrick);
        if(rand()<.48) {
          const y=between(u+.03,crest(a)-.15),z=front(a,y)[2];
          block(a,b,z-.23,z+between(.05,.18),y-.14,y+.08,crust,tufa);
        }
      }
      if(baseL>0) quad(left,right,recess(right),recess(left),crust,[.62,.74,.98]);
    };
    let prev=6.8;
    for(let i=0;i<10;i++) {
      const x=13.8+4.89*i, r=between(.77,1.02), spring=between(3.36,4.17);
      pier(prev,x-r);
      const arch=k=>[x-r*Math.cos(k*Math.PI/14),spring+r*Math.sin(k*Math.PI/14)];
      for(let k=0;k<14;k++) {
        const [a,u]=arch(k),[b,v]=arch(k+1);
        pier(a,b,u,v);
        quad([a,u,43.28],[b,v,43.28],[b,0,43.28],[a,0,43.28],oldBrick,[.076,.095,.117]);
      }
      for(const a of [x-r,x+r]) {
        const p=front(a,spring),q=front(a,0);
        quad(p,q,recess(q),recess(p),oldBrick,[.79,.93,1.19],[.85,1,.14,.12]);
      }
      const sill=between(.45,1.65);
      block(x-r,x+r,43.24,47.5-.4*sill,0,sill,oldBrick,[1.21,1.29,1.56]);
      prev=x+r;
    }
    pier(prev,65.2);
    for(const x of [6.8,65.2]) {
      quad(front(x,crest(x)),[x,height(x),42.56],[x,0,42.56],front(x,0),oldBrick);
    }
    // Broken coping and the guardrail above the vaults. Keep the top
    // planted unevenly so small gaps reveal the cella behind.
    for(let i=0;i<25;i++) {
      const x=14+i*1.79,y=height(x);
      block(x,x+1.78,43.36,44.48,y-.24,y+.16,oldBrick,[1.69,1.71,1.98]);
      current=metal;
      block(x,x+.055,43.78,43.85,y+.12,y+1.09,null,iron);
      block(x,x+1.79,43.78,43.86,y+1.01,y+1.08,null,glint);
      for(const dir of [-1,1]) {
        const a=x+(dir===1?0:1.79),b=x+(dir===1?1.79:0);
        quad([a,y+.14,43.81],[a,y+.21,43.81],[b,y+1.04,43.81],[b,y+.97,43.81],null,iron);
      }
      current=terrace;
      if(rand()<.47) crown(x+.5,44.24,y-.41,between(.53,1.18),between(.52,.94),turf);
    }
    for(let i=0;i<52;i++) {
      const x=7.8+i*1.02, r=between(.38,1.03);
      crown(x,48.44+rand()*.39,.06,between(.24,1.06),r,turf);
      if(rand()<.33) {
        const y=between(1.31,height(x)-.76);
        crown(x,front(x,y)[2]-.21,y-.23,between(.5,.82),.53,turf);
      }
    }
  }
  substructure();

  // Small timber gatehouse at the far end of the fence. The canopied
  // opening faces the footway, clear of the basalt street.
  function gatehouse() {
    const wood=[.83,.51,.45], shade=[.12,.16,.27], linen=[1.89,1.97,2.56];
    block(60.88,65.28,47.7,50.86,-.03,.14,ashlar,[.38,.37,.46]);
    block(63.2,65.17,48.44,50.57,.14,2.66,crust,wood);
    for(const x of [61.01,63.26,65.11]) {
      for(const d of [48.52,50.52]) block(x-.065,x+.065,d-.065,d+.065,.12,2.73,stone,[.19,.14,.12]);
    }
    block(63.41,64.97,50.56,50.61,1.06,2.34,stone,shade);
    block(63.31,65.02,50.51,50.8,1.01,1.09,ashlar,[.26,.19,.13]);
    for(let i=0;i<13;i++) {
      const x=63.26+i*.142;
      block(x,x+.014,50.56,50.59,.16,.99,crust,wood);
    }
    block(60.59,65.55,48.05,50.94,2.59,2.74,stone,[.18,.123,.089]);
    const ridge=[[61.98,3.62,49.5],[64.16,3.62,49.5]];
    const eaves=[[60.57,2.73,48.01],[65.57,2.73,48.01],[65.57,2.73,50.98],[60.57,2.73,50.98]];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(ridge[i===1||i===2?1:0],ridge[j===1||j===2?1:0],eaves[j],eaves[i],stone,
        colored([.47,.27,.21],i%2?.77:1.12));
    }
    for(let i=0;i<9;i++) {
      const x=60.85+i*.27;
      const tone=colored(linen,i%2?.96:1.02);
      quad([x,2.64,50.77],[x+.27,2.64,50.77],[x+.27,2.36,51.68],[x,2.36,51.68],ashlar,tone);
      quad([x,2.36,51.68],[x+.27,2.36,51.68],[x+.27,2.23,51.68],[x,2.23,51.68],ashlar,colored(tone,.74));
    }
  }
  gatehouse();

  for (const [data,name] of [[terrace,'Temple podium and marble crossing column'],
    [metal,'Wrought iron fence'],
    [masonry,'Temple brickwork and convent'],[foliage,'Trailing ivy and hedge tips']]) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(data.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(data.c,3));
    if(data.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
    geo.setIndex(data.idx);
    const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
      map:data===metal?null:data===terrace?texture:data===foliage?ivyTexture():masonryMap,
      toneMapped:false,alphaTest:data===foliage?.32:0});
    const mesh=new T.Mesh(geo,material);
    mesh.name=name;
    group.add(mesh);
  }
  return group;
};
