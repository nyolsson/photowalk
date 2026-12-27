'use strict';
// Coordinates shared by the cut-out, its projection, the rig and both glass passes.
window.humanGeometry = (() => {
  const roof={x:5200,z:11268,span:2850,width:482,drift:568,taper:.58,
    height:1400,rise:134,inset:307,splay:134};
  const seats={centres:[[2770,10770],[6940,11300]],rx:628,rz:92,top:94,slab:27,
    inset:128,footX:40,footZ:58};
  const {sin,cos,sqrt}=Math;
  const axis=x=>roof.z+roof.drift*(x-roof.x)/roof.span;
  function rim(x,h=0) {
    const t=(x-roof.x)/(roof.span-h*roof.inset);
    return (roof.width-h*roof.splay)*(1-roof.taper*t)*sqrt(Math.max(0,1-t*t));
  }

  // Start, reach, radius, half-angle, roll and skew. Each leaf occupies
  // its own radius about the spine, leaving air between overlapping curls.
  const leaves=[
    [2110,2040,409,1.18,.052,-.19], [2340,1990,379,1.19,-.205,.13],
    [2580,1870,368,1.51,-.335,-.06], [2920,1710,365,1.04,-.71,.17],
    [3260,1590,331,1.02,-.33,-.07], [3610,1480,311,1.25,-.72,.28],
    [3990,1410,349,1.36,.91,-.15], [4530,1320,312,1.28,-.21,.07],
    [5070,1170,288,1.27,.49,-.18], [5660,1070,278,1.24,1.28,.32],
    [6330,931,228,1.22,.08,-.20], [7010,801,199,1.21,-.26,.25],
    [7870,618,174,1.05,-.88,-.14], [8700,395,132,.93,-.72,.12]
  ];
  function point(i,u,v) {
    const [start,length,radius,arc,roll,skew]=leaves[i];
    const x=start+length*u, d=x-2110;
    const flare=(1-u)*(1-Math.exp(-7.2*u));
    const a=d*(.00076+.000000058*d)+roll+(v-.5)*2*arc+u*(.42+skew)+
            flare*(1.12-1.46*v+skew)*(i<6?1:.47);
    const r=radius*(.018+.982*(1-u)*(1-u*.29));
    const bend=(d-570)/488, dip=119*Math.exp(-bend*bend);
    const y=948+34*sin(d*.00251)+22*sin(d*.00154)-54*sin(d*.0004)-.014*d-dip;
    const z=axis(x)-180+.000019*d*d-.058*d-55*sin(.00155*d);
    // Draw the lower lip back toward the visitor while keeping all
    // overlapping surfaces in the same cross-section.
    const height=y+r*sin(a);
    const lip=Math.max(0,884-height);
    return [x,height,z-r*cos(a)+.00163*lip*lip];
  }
  return {roof,seats,axis,rim,leaves,point};
})();


window.buildAfterlight = function (api) {
  const {room,obstacle,block,rod,triangle,quad,vert,scale,add} = api;
  const {sin,cos,PI,hypot,abs,sqrt} = Math, TAU=2*PI;
  const bronze='#af8050', pale='#e6c99c', nickel='#a9aeb5', black='#171619',
    gunmetal='#38343b', oak='#41322b', graphite='#242126', earth='#624132',
    core='#fff6df', honey='#e5ab6d', pearl='#efe9db', ice='#d5eeff';
  const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
  const unit=a=>scale(a,1/hypot(...a));
  const sub=(a,b)=>add(a,b,-1);
  function facet(a,b,c,col,type=0,phase=null) {
    const q=triangle(a,b,c,col,type);
    if (phase!=null && type===5) q.param=100+((phase%TAU)+TAU)%TAU;
  }
  function four(a,b,c,d,col,type=0,phase=null) {
    facet(a,b,c,col,type,phase);
    facet(a,c,d,col,type,phase);
  }
  const polar=(x,z,t,r,y)=>[x+r*cos(t),y,z+r*sin(t)];
  // Turn a section around a vertical axis. Color and material belong to the outgoing edge.
  function arc(x,z,section,n=64,a=0,b=TAU) {
    for(let i=0;i<n;i++){
      const t=a+(b-a)*i/n,u=a+(b-a)*(i+1)/n;
      for (let j=0;j<section.length-1;j++) {
        const [r,y,c,m]=section[j], [s,h]=section[j+1];
        four(polar(x,z,t,r,y),polar(x,z,t,s,h),polar(x,z,u,s,h),polar(x,z,u,r,y),c,m);
      }
    }
  }
  function inlay(x,z,r,w,c=bronze,a=0,b=TAU,n=96) {
    arc(x,z,[[r+w/2,1.5,c,27],[r-w/2,1.5]],n,a,b);
  }
  // Closed rings and free curves use the same extruded metal and opal cross sections.
  function pathSection(fn,n,section,phase=0){
    function station(t) {
      const p=fn(t),T=unit(sub(fn(t+.0001),fn(t-.0001)));
      const R=unit(cross(vert,T)),U=cross(T,R);
      return section.map(([w,h])=>add(add(p,R,w),U,h));
    }
    let prev=station(0);
    for(let i=1;i<=n;i++){
      const next=station(i/n);
      for(let j=0;j<section.length-1;j++){
        const [, ,c,m]=section[j];
        four(prev[j],prev[j+1],next[j+1],next[j],c,m,phase+TAU*i/n);
      }
      prev=next;
    }
  }
  function cable(p,h,style=gunmetal) {
    // A narrow triangular cord stays visible from any side.
    const [x,y,z]=p;
    if(h<=y+5) return;
    for(let i=0;i<3;i++){
      const t=i*TAU/3;
      quad(polar(x,z,t,1.24,(y+h)*.5),[-4.30*sin(t),0,4.30*cos(t)],[0,h-y,0],style,27);
    }
    rod([x,h-12,z],[x,h,z],6,style,27,6);
  }

  // Each bench is a floating, curved case with a deeply recessed foot, bronze edging,
  // a narrow opal reveal and hand-sized divisions in the leather cushion.
  function bench(x,z,r,center,span,cushions,tone=earth) {
    const a=center-span*.5,b=center+span*.5;
    function layer(levels,material,cap,start,end,n) {
      const profile=[];
      for (let j=0;j<levels.length;j++) {
        const [h,d,c,m]=levels[j];
        profile.push([r+d,h,c,m??material]);
      }
      for(let j=levels.length-1;j>=0;j--){
        const [h,d]=levels[j],[,,c,m]=levels[Math.max(0,j-1)];
        profile.push([r-d,h,j?c:black,j?(m??material):0]);
      }
      profile.push(profile[0]);
      arc(x,z,profile,n,start,end);
      for(const [t,dir] of [[start,1],[end,-1]])for(let j=1;j<levels.length;j++){
        const [y0,d0]=levels[j-1],[y1,d1]=levels[j];
        const edge=(w,y)=>polar(x,z,t,r+w*dir,y);
        four(edge(d0,y0),edge(-d0,y0),edge(-d1,y1),edge(d1,y1),cap,material);
      }
    }
    const delta=4/r,n=Math.ceil(span*r/53);
    layer([[0,33,black],[8,36,oak],[44,36,'#130f10']],25,graphite,a+delta,b-delta,n);
    layer([[44,43,'#8f693e',27],[47,43,honey,5],[51,43,black]],27,bronze,a+delta,b-delta,n);
    layer([[51,59,bronze,27],[54,63,oak],[69,63,pale,27],[71,62,graphite]],25,oak,a,b,n);
    for(let j=0;j<cushions;j++){
      const start=a+span*j/cushions+1.5/r,end=a+span*(j+1)/cushions-1.5/r;
      layer([[71,55,black],[74,60,tone],[87,60,tone],[93,56,tone],[95,51,tone]],26,tone,
        start,end,Math.max(4,Math.ceil(n/cushions)));
    }
  }

  function foyer() {
    room(3);
    const {left:x,end,foyer:{front:z,height:H,fold,runners,displays},salon,
      face,flat,east,south,north,lamp}=api;
    const depth=end-z, mid=(end+z)/2, w=2*x;
    const coal='#242122', iron='#211e20', paper='#fff8e7';

    // The side walls carry the two engraved dials. Keep the photographic
    // mural uninterrupted all the way to the corners.
    face([x,H/2,end],north,w,H,'#82202a',14).occludes=true;
    face([x,(H+740)/2,z],south,840,H-740,'#392f2b',3).occludes=true;
    flat([x,H,mid],w,depth,false,'#453f40',3);
    for (const s of [-1,1]) {
      const side=x+s*x;
      face([side,H/2,mid],scale(east,-s),depth,H,'#373435',3,0,s).occludes=true;
      block([side-s*4,8,mid],8,16,depth,black);
      block([side-s*4,17,mid],8,2,depth,bronze,27);
      block([x+s*810,8,z+4],780,16,8,iron);
      block([x+s*810,17,z+4],780,2,8,bronze,27);
      block([x+s*(x-7),H-9,mid],14,18,depth,black);
    }
    block([x,8,end-4],w,16,8,iron);
    block([x,17,end-4],w,2,8,bronze,27);

    // The two light planes fold in opposite directions across the jamb.
    // Their inner edge opens from a narrow foot to the full width above.
    for (const s of [-1,1]) {
      const {foot,outer,deep,lip,height}=fold;
      const at=(d,y,p)=>[x+s*d,y,p];
      const A=at(foot,0,lip), B=at(outer,0,lip), C=at(outer,height,lip);
      const D=at(foot,0,deep), E=at(401,740,z+1);
      const folded=(a,b,c,col)=>{
        if(s===1)facet(a,b,c,col,4);
        else facet(c,b,a,col,4);
      };
      folded(A,B,C,paper);
      folded(A,C,E,'#ecdcc7');
      folded(A,E,D,'#bfb09e');
      const F=at(420,0,deep), G=at(420,740,deep);
      folded(D,E,F,'#65584d');
      folded(F,E,G,'#65584d');
      folded(E,C,G,'#463c35');
      face(at(outer,height/2,(z+lip)/2),scale(east,s),lip-z,height,coal,3).occludes=true;
      obstacle(x+s*(foot+outer)/2,(lip+deep)/2,(outer-foot)/2,(lip-deep)/2);
      // A thin black reveal beneath the folded plaster.
      block(at((foot+outer)/2,5,lip+1),outer-foot,10,2,iron);
    }

    // Studio positions, read left to right across each row, facing the door.
    // These contact prints have their own album, separate from the Index.
    // Local wall coordinates match the two Studio panels. Keep the bottom
    // row visible above the lenses from the centre aisle.
    const framePositions=[
      [83,145,112,151],[236,126,132,168],[399,120,131,178],[584,188,106,144],
      [90,302,98,130],[222,300,110,148],[352,296,104,138],[467,304,94,126],
      [104,211,126,172],[242,150,109,145],[394,111,130,176],[556,115,94,124],
      [255,309,102,136],[399,292,116,155],[547,281,120,162]
    ];
    framePositions.forEach(([u,v,wid,high],i)=>{
      const wall=i<8?0:1;
      const X=x+(wall?520:-1170)+u,h=649-v;
      salon[wall].studies.push({x:X,y:h,w:wid,h:high});
      block([X,h,z+7],wid,high,14,'#281f1c',25);
      face([X,h,z+14.5],south,wid,high,paper,8,0,i+1);
    });

    // Recessed tracks, paired slots and adjustable spots. The central field
    // stays clear to preserve the sightline through the door in both directions.
    for (const s of [-1,1]) {
      const X=x+s*(x-315), Z=mid+s*(depth/2-315);
      block([X,H-9,mid],15,18,depth-600,iron,12);
      block([x,H-9,Z],w-646,18,15,iron,12);
      for (const d of [0,12,24]) block([x+s*(568+d),H-2,mid],5,4,depth-24,black);
      for (const t of [313,842,1410,1986])
        lamp([x+s*x,330,z+t],scale(east,-s),315,H);
      for (const d of [330,808]) {
        lamp([x+s*d,330,z],south,315,H);
        lamp([x+s*d,330,end],north,315,H);
      }
    }

    // Bound wool lies flat against the stone. Visitors can cross either
    // runner, including the open diagonal between its two pedestals.
    for (const {x:X,z:Z,rx,rz,side} of runners) {
      block([X,1.9,Z],2*rx,3.8,2*rz,'#321d20');
      flat([X,4,Z],2*rx,2*rz,true,'#67242b',16,0,side);
    }

    // Slender fluted columns and a thin brass reveal under each nameplate.
    for (const display of displays) {
      const {x:cx,z:cz,rx,rz,top,model,scale}=display;
      obstacle(cx,cz,rx,rz);
      const span=rx*2, length=rz*2;
      const slab=(h,t,u,v,c,m=0)=>block([cx,h,cz],span-u,t,length-v,c,m);
      slab(9,10,24,24,black);
      slab(15,2,26,26,bronze,27);
      const bottom=16, shoulder=top-28;
      slab((bottom+shoulder)/2,shoulder-bottom,38,38,'#543e34',9);
      slab(shoulder+1,2,24,24,bronze,27);
      slab(top-14,24,0,0,iron);
      slab(top-1.5,1,2,2,pale,27);
      slab(top-.5,1,4,4,coal);
      // Positive contact radius for rear caps, negative scale for the R5.
      const foot=scale*(model==='r5'?-1:model==='ef'?27:31);
      flat([cx,top+.1,cz],span-5,length-5,true,'#eeddbf',9,0,foot);
      lamp([cx,top,cz],south,315,H);
      block([cx,H-6,cz+315],16,12,118,black);
    }
  }

  function geometry() {
    room(2);
    const {roof:r,seats,point,axis,rim,leaves}=window.humanGeometry;
    const {flat}=api;
    const {height:H,rise}=r;
    const ceiling='#272423', lower=r.x-r.span, upper=r.x+r.span;
    const [back,front]=api.ceilingEdges;
    // Continuous strips to the room edges. Use the same stations for the
    // soffit, bronze lining and top glass to avoid cracks at oblique angles.
    function station(a,side,h) {
      const x=r.x-(r.span-h*r.inset)*cos(a);
      return [x,H+h*rise,axis(x)+side*rim(x,h)];
    }
    for(const [x0,x1] of [[0,lower],[upper,api.width]]) {
      flat([(x0+x1)/2,H,(back+front)/2],x1-x0,front-back,false,ceiling,60);
    }
    for(const side of [-1,1]){
      const border=p=>[p[0],H,side<0?back:front];
      function strip(p,q,s,t,c,m){
        // At either tip of the upper glazing one side collapses to a point.
        if(side>0)[p,q,s,t]=[q,p,t,s];
        if(q[2]!==s[2] || q[1]!==s[1])triangle(p,q,s,c,m);
        if(p[2]!==t[2] || p[1]!==t[1])triangle(p,s,t,c,m);
      }
      const n=96;
      for(let j=0;j<n;j++){
        const a=PI*j/n,b=PI*(j+1)/n;
        const p=station(a,side,0), q=station(b,side,0);
        const u=station(a,side,1), v=station(b,side,1);
        strip(border(p),border(q),q,p,ceiling,60);
        strip(p,q,v,u,pale,61);
        strip(u,v,[v[0],v[1],axis(v[0])],[u[0],u[1],axis(u[0])],core,62);
      }
    }

    // Floating slabs with a small chamfer and two feet set back from the ends.
    const {rx,rz,top,slab,inset,footX,footZ}=seats;
    for(const [x,z] of seats.centres){
      obstacle(x,z,rx,rz);
      const height=top-slab;
      for(const sign of [-1,1]){
        const cx=x+sign*(rx-inset);
        block([cx,height/2,z],2*footX,height,2*footZ,'#805637',64);
        block([cx,4,z],2*footX+2,8,2*footZ+2,gunmetal,64);
      }
      const walnut='#9c6036';
      const corners=(y,e)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([s,t])=>[x+s*(rx-e),y,z+t*(rz-e)]);
      const layers=[corners(height,2),corners(height+2,0),corners(top-2,0),corners(top,2)];
      four(...layers[0].slice().reverse(),walnut,63);
      four(...layers[3],walnut,63);
      for(let k=0;k<3;k++)for(let j=0;j<4;j++){
        const a=layers[k], b=layers[k+1], l=(j+1)%4;
        four(a[j],a[l],b[l],b[j],walnut,63);
      }
    }

    // Compression buttons on both faces and fine stainless suspension wire.
    // Inside the light well the wires terminate at the upper glazing frame.
    function pin(i,u,v) {
      const p=point(i,u,v);
      const tangent=sub(point(i,u+.001,v),point(i,u-.001,v));
      const across=sub(point(i,u,v+.001),point(i,u,v-.001));
      const normal=unit(cross(tangent,across));
      const [x,y,z]=p;
      let h=H;
      if(abs(z-axis(x))<rim(x)){
        let lo=0, hi=1;
        for(let k=0;k<10;k++){
          const mid=(lo+hi)/2;
          if(abs(z-axis(x))<rim(x,mid))lo=mid;else hi=mid;
        }
        h+=hi*rise;
      }
      const top=[x,h,z];
      rod(p,top,1.24,'#8e8982',65,4);
      rod(add(top,vert,-10),top,5.2,bronze,64,8);
      rod(add(p,vert,1),add(p,vert,17),3.9,bronze,64,7);
      rod(add(p,normal,-7),add(p,normal,7),11.4,bronze,64,12);
      rod(add(p,normal,-8),add(p,normal,8),5.2,gunmetal,64,8);
    }
    for(let i=0;i<leaves.length;i++){
      // Follow the high edge through each half-turn.
      for(const u of [.012,.62]){
        let high=.03;
        for(let v=.065;v<.98;v+=.035)if(point(i,u,v)[1]>point(i,u,high)[1])high=v;
        pin(i,u,high);
        if(u<.1 && i>=4 && i<11)pin(i,u,high>.5?high-.39:high+.39);
      }
    }
  }

  function trimBase(x,z) {
    arc(x,z,[[134,2,black,27],[151,2,bronze,27],[151,9,honey,5],
      [151,12,pale,27],[148,16,bronze,27],[145,16]],72);
    arc(x,z,[[145,103,bronze,27],[148,104,pale,27],[148,109,bronze,27],[145,110]],72);
  }

  function tide() {
    room(0);
    const x=4800,z=2000;
    // A bank of contour lines traces a wave as it shoals. Look along it from one
    // side to see the crest, or from the other to see its bright leading edge.
    for(let j=-5;j<=5;j++) {
      const a=j/5;
      const crest=(t)=>{
        const f=t*2-1;
        const u=a*(.92-.06*cos(PI*f))+.074*sin(PI*f);
        const h=1036+127*sin(PI*(1.12*f-.45*a+.33))+54*cos(PI*(1.58*f+.52*a-.26))+92*a;
        return [x+1190*u,h,z+1180*f*sqrt(1-.53*a*a)];
      };
      const h=20+(1-abs(a))*15;
      const edge=j%4===0?'#ffe2ba':(j<0?ice:pearl);
      const section=[
        [-10,-h,edge,5],[10,-h,edge,5],[10,8-h,pale,27],[10,12-h,'#4a5460',27],
        [10,h,nickel,27],[-10,h,'#3a4852',27],[-10,12-h,bronze,27],[-10,8-h,edge,5],[-10,-h]
      ];
      pathSection(crest,39,section,j*.53);
      for(const t of [.10,.52,.90]){
        const p=crest(t);
        cable(p,hypot(p[0]-x,p[2]-z)<1041?1619:1401);
      }
    }
    // Two hull-like lounges mediate between the water, forest and sky walls.
    for(const s of [-1,1]) {
      const cx=x+s*2990;
      bench(cx+s*1190,z,1190,s>0?PI:0,1.10,5,'#414349');
      obstacle(cx+s*82,z,160,655);
    }
    trimBase(x,z);
    for(let j=0;j<4;j++) {
      const r=[183,228,304,429][j];
      for(let i=0;i<3;i++) {
        const t=TAU*i/3+j*.43;
        inlay(x,z,r,j===0?11:5,j%2?nickel:pale,t,t+TAU/3-.07-j*.21,32);
      }
    }
  }

  foyer();
  geometry();
  window.inFlight.build(api);
  tide();
};

// In Passing · In Flight. Units are the same as the museum plan (200 per metre).
// The sky apertures, the sweep of the plaster and the sun projector share a profile.
window.inFlight = (() => {
  const {sin,cos,PI,hypot} = Math;
  const ceiling = 1400, rise = 245, height = 120;
  const wells = [
    // The two offsets give the long axis a bank and a gentle bow in plan.
    {x:3130,z:7300,rx:736,rz:541,bank:-144,bow:48,flare:.40},
    {x:3010,z:5820,rx:507,rz:385,bank:-158,bow:-45,flare:.44},
    {x:1110,z:5990,rx:523,rz:328,bank:302,bow:42,flare:.51}
  ];
  const seats = [
    {x:3650,z:7060,half:374,r:111},
    {x:1770,z:5860,half:341,r:105}
  ];
  // Control sections from tip to tip: Z, X, elevation, half chord, rise of
  // the leading edge and camber. The two edges turn independently, so one
  // porcelain sheet can roll from its underside to its lit face and back.
  const wings = [
    [
      [7800,3620,1348,  0,  0,  0], [7740,3585,1243, 62, 44, -5],
      [7665,3510,1214,116, 46, -4], [7515,3525,1162,157, 38, 32],
      [7370,3625,1105,179, 19,108], [7235,3720,1085,154, -6, 51],
      [7165,3725,1025,121, -3, 13], [7105,3660, 910,136, 41,-23],
      [7010,3540, 979,153,-80, 75], [6960,3410,1158, 93,-105,32],
      [6925,3340,1256,  0,  0,  0]
    ],[
      [7415,2470,1074,  0,  0,  0], [7335,2500,1107, 39,-31,  6],
      [7230,2570,1122, 93,-56, 12], [7135,2660,1092,128,-73, 19],
      [7030,2720,1035,134,-89, 15], [6940,2770, 982,101,-58,  5],
      [6850,2760, 964,108, -7, -9], [6760,2660,1020,152, 66,-12],
      [6675,2550,1137,141, 52, -7], [6595,2460,1257, 74, 13,  2],
      [6510,2350,1322,  0,  0,  0]
    ],[
      [6160,2870,1155,  0,  0,  0], [6105,2940,1130, 43,-22,  4],
      [6045,3000,1125, 86,-28,  9], [5975,3040,1131,108,-11,  5],
      [5905,3060,1125,100, 11, -8], [5830,3050,1087, 83,-15, -4],
      [5740,3010,1115, 99,-60,  6], [5650,2950,1190,118,-78, 21],
      [5530,2870,1285,107,-19, 12], [5415,2790,1300, 55,  8,  0],
      [5295,2690,1293,  0,  0,  0]
    ],[
      [5560,1740,1172,  0,  0,  0], [5525,1815,1216, 46,-28,  4],
      [5465,1850,1270, 89,-28,  8], [5405,1880,1293,113,  5,  9],
      [5330,1870,1278,106,  8,  2], [5250,1820,1261, 85,-22, -4],
      [5165,1740,1238,106,-50,  4], [5075,1660,1248,120,-62,  8],
      [4980,1600,1283,100,-46,  7], [4890,1530,1338, 51,-19,  3],
      [4795,1470,1374,  0,  0,  0]
    ]
  ];
  function build({room,obstacle,triangle,rod,add,scale,vert}) {
    room(1);
    const sub=(a,b)=>add(a,b,-1);
    const normal=([a,b,c],[d,e,f])=>{
      const n=[b*f-c*e,c*d-a*f,a*e-b*d];
      return scale(n,1/Math.max(1e-9,hypot(...n)));
    };
    const plaster='#bda08c', porcelain='#fff3dd', brass='#bd8b54';
    // Join corresponding stations, retaining the smooth normals across both triangles.
    function strip(a,b,col,type) {
      function emit(p,q,r) {
        // Skip the collapsed edges at a wing tip or the seat centreline.
        if(p.p.every((v,i)=>v===r.p[i]) || q.p.every((v,i)=>v===r.p[i]))return;
        const face=triangle(p.p,q.p,r.p,col,type,type===35?undefined:[p.n,q.n,r.n]);
        if(p.uv)face.uv=[p.uv,q.uv,r.uv];
      }
      for(let i=1;i<a.length;i++){
        emit(a[i-1],b[i-1],b[i]);
        emit(a[i-1],b[i],a[i]);
      }
    }
    // Invert the bowed outline in plan for both the ceiling fill and the
    // suspension points. A radius of 1 is the glass, 1 + flare the slab.
    function profile({x,z,rx,rz,bank,bow},X,Z) {
      const u=(X-x)/rx,v=(Z-z-bank*u)/rz;
      let k=hypot(u,v);
      if(!k)return {radius:0,angle:0};
      const offset=()=>v-k*bow*((u/k)**2-.35)/rz;
      for(let i=0;i<8;i++)k=hypot(u,offset());
      return {radius:k,angle:Math.atan2(offset(),u)};
    }
    function skylight(well,x0,x1,z0,z1) {
      const {x,z,rx,rz,bank,bow,flare}=well;
      // Quarter-ellipse in section, tangent to the slab at its lower edge.
      function rim(t,a) {
        const u=cos(t), v=sin(t), k=1+flare*(1-cos(a));
        const dx=rx*u, dz=rz*v+bank*u+bow*(u*u-.35);
        const p=[x+k*dx,ceiling+rise*(1-sin(a)),z+k*dz];
        const n=normal([dx*flare*sin(a),-rise*cos(a),dz*flare*sin(a)],
          [-rx*v,0,rz*u-(bank+2*bow*u)*v]);
        return {p,n};
      }
      // Tile the full slab right up to the tracks and adjacent ceilings.
      const corners=[[x1,z0],[x1,z1],[x0,z1],[x0,z0],[x1,z0]];
      // Follow rays from the opening centre to the rectangular bay.
      // Include its corners exactly so the long side never folds back.
      const outer=[],angles=[];
      const stops=corners.map(([X,Z])=>profile(well,X,Z).angle);
      for(let i=0;i<4;i++){
        const [X,Z]=corners[i], a=stops[i], b=stops[i+1];
        const arc=b-a+(b<a?2*PI:0), steps=Math.ceil(arc*48/PI);
        for(let j=0;j<steps;j++){
          const t=a+arc*j/steps;
          const [U,,V]=rim(t,0).p;
          const k=i%2?(Z-z)/(V-z):(X-x)/(U-x);
          outer.push({p:j?[x+k*(U-x),ceiling,z+k*(V-z)]:[X,ceiling,Z],n:[0,-1,0]});
          angles.push(t);
        }
      }
      outer.push(outer[0]);
      angles.push(angles[0]);
      let ring=angles.map(t=>rim(t,0));
      for(let i=1;i<ring.length;i++)
        triangle([x,ceiling+rise,z],ring[i-1].p,ring[i].p,'#ffffff',32);
      for(let j=1;j<=12;j++){
        const next=angles.map(t=>rim(t,j*PI/24));
        strip(ring,next,plaster,33);
        ring=next;
      }
      strip(ring,outer,plaster,33);
    }
    skylight(wells[0],2000,6300,6440,8660);
    skylight(wells[1],2000,6300,4220,6440);
    skylight(wells[2],0,2000,4220,8660);

    function wing(curve) {
      // Uniform cubic B-spline, with end tangents extended through each
      // point. Both skins share the same analytic section and derivatives.
      const end=curve.length-1, count=end*6, divisions=12;
      const extend=(p,q)=>add(p,sub(p,q));
      const rail=[extend(curve[0],curve[1]),...curve,extend(curve[end],curve[end-1])];
      function station(i) {
        const k=Math.min(end-1,Math.floor(i/6)), t=i/6-k, s=1-t;
        const sample=(a,b,c,d)=>rail[k].map((v,j)=>
          a*v+b*rail[k+1][j]+c*rail[k+2][j]+d*rail[k+3][j]);
        const [z,x,y,w,tilt,bow]=sample(s**3/6,(4-6*t*t+3*t**3)/6,(4-6*s*s+3*s**3)/6,t**3/6);
        const [dz,dx,dy,dw,dt,db]=sample(-s*s/2,t*(1.5*t-2),s*(2-1.5*s),t*t/2);
        const top=[],base=[];
        for(let j=0;j<=divisions;j++){
          const v=2*j/divisions-1, f=1-v*v;
          const tip=i===0||i===count;
          const p=tip? [x,y,z] : [x+w*v,y+tilt*v+bow*f,z];
          const chord=tip?scale([dw,dt-2*v*db,0],i?-1:1):[w,tilt-2*v*bow,0];
          const n=normal(chord,[dx+dw*v,dy+dt*v+db*f,dz]);
          const uv=[2*i/count-1,v];
          top.push({p:add(p,vert,1.35),n,uv});
          base.push({p:add(p,vert,-1.35),n:scale(n,-1),uv});
        }
        return [top,base];
      }
      let [top,base]=station(0), hook;
      for(let i=1;i<=count;i++){
        const [a,b]=station(i);
        if(i===count/2)hook=a[divisions/2].p;
        strip(a,top,porcelain,34);
        strip(base,b,porcelain,34);
        for(const j of [0,divisions]){
          const left=[top[j],base[j]], right=[a[j],b[j]];
          if(j===0)strip(left,right,porcelain,35);
          else strip(right,left,porcelain,35);
        }
        top=a;
        base=b;
      }
      const h=Math.max(...wells.map(w=>{
        const {radius}=profile(w,hook[0],hook[2]);
        const c=Math.min(1,Math.max(0,1-(radius-1)/w.flare));
        return ceiling+rise*(1-Math.sqrt(1-c*c));
      }));
      const pin=Y=>[hook[0],Y,hook[2]];
      rod(hook,pin(h),1.04,'#e0c7a0',36,6);
      rod(pin(h-11),pin(h),6,brass,36,10);
      rod(hook,pin(hook[1]+8),4,brass,36,8);
    }
    wings.forEach(wing);

    function bench({x,z,half,r}) {
      // An extruded capsule. The straight run and both round caps are also
      // the collision shape, including for segment tests during a glide.
      obstacle(x,z,half,r);
      for(const s of [-1,1])obstacle(x+s*half,z,r);
      const ring=(y,radius,angle)=>{
        const points=[];
        for(const s of [1,-1])for(let i=0;i<=24;i++){
          const t=PI*(i/24-.5),dx=s*cos(t),dz=s*sin(t);
          points.push({p:[x+s*half+radius*dx,y,z+radius*dz],
            n:[dx*cos(angle),sin(angle),dz*cos(angle)]});
        }
        return points.concat(points[0]);
      };
      // Inset bronze shoe, rolled oak veneer, piping and a crowned seat.
      const layers=[
        [0,r-17,0,brass,37],[15,r-17,0,brass,37],[18,r-19,-1.3,'#40271c',37],
        [18,r-3,-1.38,'#b68356',38],[20,r-.5,-.46,'#cd9d73',38],
        [23,r,0,'#dfb892',38],[90,r,0,'#dfb892',38],[93,r-1,.59,'#f7d5a9',38],
        [94,r-3,1.45,'#835537',38],[94,r-6,0,'#ab8566',39],
        [95,r-3,-.35,'#f3dab5',39],[97,r-3,.35,'#bd9d80',39],
        [98,r-5,.10,'#e7d4b9',39],[105,r-6,.36,'#f0dfc7',39],
        [113,r-13,.98,'#f0dfc7',39],[117,r-24,1.38,'#f0dfc7',39],
        [height,r-54,PI/2,'#f0dfc7',39],[height,0,PI/2]
      ];
      let prev=ring(...layers[0]);
      for(let i=1;i<layers.length;i++){
        const next=ring(...layers[i]),[,,,col,type]=layers[i-1];
        strip(prev,next,col,type);
        prev=next;
      }
    }
    seats.forEach(bench);
  }
  // Generate world-space constants from the built geometry. A ray traced up
  // from a surface meets the same opening at any height, in both render passes.
  function shader() {
    return `
const float flightRoof=${ceiling}.;
const float flightGlass=${ceiling+rise}.;
const vec4 seats[2]=vec4[2](${seats.map(s=>'vec4('+[s.x,s.z,s.half,s.r].join(',')+')').join(',')});
vec2 sunSlope(){
 return vec2(949.*sunAngle.x,155.-764.*sunAngle.y)/flightGlass;
}
vec3 sunColour(){
 return mix(vec3(1.08,.588,.30),vec3(1.,.760,.49),sunAngle.z);
}
float openingRadius(vec2 delta,vec4 profile){
 float u=delta.x/profile.x;
 float v=(delta.y-profile.z*u-profile.w*(u*u-.35))/profile.y;
 return length(vec2(u,v));
}
float opening(vec2 p,vec2 travel,vec2 centre,vec4 profile,float flare){
 vec2 top=p-centre;
 // The near-vertical upper part of the lip can clip low-angle rays.
 float k=openingRadius(top,profile);
 float inner=openingRadius((top-.5*travel)/(1.+.134*flare),profile);
 return max(k,inner);
}
float flightBeam(vec3 point){
 vec2 slope=sunSlope();
 vec2 p=point.xz-(flightGlass-point.y)*slope;
 vec2 travel=(flightGlass-flightRoof)*(-slope);
 float d=10.;
 ${wells.map(w=>'d=min(d,opening(p,travel,vec2('+w.x+','+w.z+'),vec4('+[w.rx,w.rz,w.bank,w.bow].join(',')+'),'+w.flare+'));').join('\n ')}
 float blur=.020+.067*max(0.,1.-point.y/flightGlass);
 return sunAngle.z*(1.-smoothstep(1.-blur,1.+blur,d));
}
float seatDistance(vec2 p,vec4 seat){
 vec2 d=p-seat.xy;
 d.x=max(0.,abs(d.x)-seat.z);
 return length(d)-seat.w;
}
vec3 flightStone(vec3 stone,vec3 reflected,float gloss,float seam){
 // The recessed foot keeps its contact shadow after sunset. The upper
 // edge throws a separate, short shadow in the direction of the sun.
 vec2 offset=sunSlope()*${height}.;
 float gap=1e4,castGap=1e4;
 for(int i=0;i<2;i++){
   gap=min(gap,seatDistance(P.xz,seats[i]));
   castGap=min(castGap,seatDistance(P.xz-offset,seats[i]));
 }
 float shadow=smoothstep(0.,7.,min(gap,castGap));
 float ambient=.27+.44*smoothstep(-14.,25.,gap)+.29*smoothstep(-17.,154.,gap);
 vec2 wall=min(P.xz-vec2(0.,4440.),vec2(6300.,8440.)-P.xz);
 float wash=1.-smoothstep(0.,1100.,edge(wall));
 vec3 fill=mix(vec3(.44,.412,.423),vec3(.89,.775,.691),sunAngle.z);
 fill+=vec3(.113,.086,.071)*wash;
 float beam=flightBeam(P)*shadow;
 vec3 col=mix(stone*fill,reflected,gloss*1.14)+.067*reflected*reflected;
 col+=stone*sunColour()*beam*(.763-.196*seam);
 return col*ambient*mix(1.,contact(1.7*hallFloorGap()),.74);
}
vec3 flightFinish(int type){
 vec3 n=normalize(N);
 vec3 v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 vec2 slope=sunSlope();
 vec3 light=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 sun=sunColour();
 float day=sunAngle.z;
 float rim=pow(1.-sat(dot(n,v)),3.);
 float grain=texture(plaster,P.xz/198.+P.y/307.).r-.5;
 if(type==32){
   // Distant sky stays fixed as the eye moves below the three openings.
   vec2 uv=-v.xz/(.38-v.y);
   float vapour=texture(carving,vec3(uv*1.7,.45)).g-.5;
   float skyGrain=texture(plaster,uv*.85).r-.5;
   float mist=smoothstep(-.056,.23,vapour*.42+skyGrain);
   float haze=sat(1.-abs(v.y)+.34*dot(-v,light));
   vec3 sky=mix(vec3(.46,.69,.969),vec3(.925,.937,1.),haze);
   sky=mix(sky,vec3(1.,.986,.954),.31*mist);
   return mix(vec3(.14,.17,.26)+.105*haze+.039*mist,sky,sqrt(day));
 }
 if(type==33){
   float depth=sat((P.y-flightRoof)/(flightGlass-flightRoof));
   float flank=max(0.,dot(n.xz,-normalize(slope)));
   float lip=pow(depth,.42);
   float lightwell=smoothstep(.0,.24,depth);
   float skim=flank*day*(1.-smoothstep(.12,.86,depth));
   vec3 paint=C*mix(vec3(.32,.30,.36),vec3(.654,.611,.592),day);
   paint+=mix(vec3(.08,.102,.162),vec3(.24,.255,.284),day)*lip;
   paint+=sun*(.77*skim+.116*day*lightwell);
   paint+=vec3(.38,.32,.225)*smoothstep(.95,1.,depth);
   return hallCeiling(paint*(1.+grain*.61),grain);
 }
 if(type==36)return C*(.68+.24*day+.34*n.x+.27*rim);
 float beam=flightBeam(P);
 vec3 r=reflect(-v,n);
 if(type==34||type==35){
   // The thin upper glaze catches skylight. Underneath, a warm bounce
   // from the stone meets the transmitted light along the rolled edges.
   vec2 edge=1.-abs(UV);
   vec2 aa=max(vec2(.002),fwidth(UV));
   float lip=type==35?1.:1.-smoothstep(0.,.015+aa.y*.83,edge.y);
   float thin=exp(-3.3*edge.y)+.48*exp(-8.*edge.x);
   float facing=max(0.,dot(n,light));
   float roll=sat(dot(n,vec3(.54,.55,-.32))+.58);
   float silk=texture(carving,P*.012).g-.5;
   vec3 body=vec3(.617,.508,.419)+vec3(.266,.299,.325)*roll;
   body+=vec3(.084,.072,.060)*(-UV.y+.63*rim);
   body+=vec3(.195,.164,.120)*thin;
   body*=.88+.12*day;
   body+=sun*(.145*beam+.081*day)*(.21+facing+.33*thin);
   body+=vec3(.068,.064,.059)*pow(sat(r.y),6.);
   return C*(body+.17*grain+.058*silk)+vec3(.47,.413,.33)*lip;
 }
 float direct=beam*(.046+.39*max(0.,dot(n,light)));
 vec3 lightFill=mix(vec3(.57,.529,.53),vec3(.886,.809,.75),day);
 float wash=.8+.21*n.y+.14*n.x-.062*n.z;
 vec3 tint=C;
 if(type==37){
   float flash=pow(abs(sin(5.*r.x+1.3*r.z)),6.);
   tint*=.44+.21*r.y+flash*.287+.112*rim;
 }else if(type==38){
   // Quarter-cut oak. Stretch the grain up from the recessed shoe.
   vec3 wood=vec3(P.x*.025,P.y*.0016,P.z*.025);
   float swirl=texture(carving,wood*.12).g-.5;
   float fibre=texture(carving,wood*.51+swirl*.054).r-.5;
   tint*=1.+.13*swirl+.145*fibre+.44*grain;
   wash*=.74+.42*smoothstep(14.,90.,P.y);
   wash*=1.-.16*smoothstep(89.,95.,P.y);
 }else{
   vec2 uv=P.xz+P.y*vec2(.23,.78);
   vec2 weave=cos(uv*3.9)*(1.-smoothstep(vec2(.57),vec2(2.),fwidth(uv)));
   float fibre=texture(carving,P/52.).r-.5;
   tint*=1.+.141*fibre+.48*grain+.035*(weave.x+weave.y);
   tint+=vec3(.047,.042,.035)*rim;
 }
 return tint*(lightFill*wash+sun*direct);
}
`;
  }
  return {build,shader};
})();
