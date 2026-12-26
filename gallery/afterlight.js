'use strict';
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

    // Matte charcoal behind the salon, polished plaster around the other
    // three sides. The side murals turn onto the red return at the back.
    face([x,H/2,end],north,w,H,'#82202a',14).occludes=true;
    face([x,(H+740)/2,z],south,840,H-740,'#392f2b',3).occludes=true;
    flat([x,H,mid],w,depth,false,'#453f40',3);
    for (const s of [-1,1]) {
      const side=x+s*x;
      face([side,H/2,mid],scale(east,-s),depth,H,s<0?'#514541':'#d4c6ab',3).occludes=true;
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

    // Draw on the unfolded west and rear walls. At the crease both meshes
    // share a vertical edge, even though the ink crosses it diagonally.
    function trace(points,tone,width,layer) {
      const vectors=points.slice(1).map(([u,v],i)=>{
        const du=u-points[i][0],dv=v-points[i][1],len=hypot(du,dv);
        return [-dv/len,du/len];
      });
      const edges=points.map(([u,v],i)=>{
        const a=vectors[Math.max(0,i-1)],b=vectors[Math.min(i,vectors.length-1)];
        if (u===depth) {
          const rise=width/(a[1]+b[1]);
          return [-1,1].map(s=>[layer,v+s*rise,end-layer]);
        }
        const k=width/(2*Math.max(.22,1+a[0]*b[0]+a[1]*b[1]));
        return [-1,1].map(s=>{
          const run=u+s*k*(a[0]+b[0]), height=v+s*k*(a[1]+b[1]);
          return u<depth?[layer,height,z+run]:[layer+run-depth,height,end-layer];
        });
      });
      for (let i=1;i<edges.length;i++) {
        const [a,b]=edges[i-1], [c,d]=edges[i];
        if(i===edges.length-1) facet(a,b,scale(add(c,d),.5),tone,3);
        else four(a,b,d,c,tone,3);
      }
    }
    trace([[0,220],[485,679],[963,161],[1598,753],[2245,181],[depth,332],[depth+355,607],[depth+611,477]],'#e46945',21,1);
    trace([[0,453],[410,157],[1120,708],[1792,227],[2290,584],[depth,456],[depth+258,236],[depth+580,422]],'#ffb94c',13,2);
    trace([[0,573],[469,225],[1004,600],[1542,140],[2277,714],[depth,562],[depth+184,390],[depth+438,718],[depth+557,548]],'#52bcaa',21,3);
    trace([[0,179],[587,597],[1274,154],[1922,602],[depth,226],[depth+136,127],[depth+429,496],[depth+575,357]],'#fa4234',19,4);
    trace([[0,692],[845,98],[1664,636],[depth,96],[depth+69,48],[depth+338,339],[depth+513,270]],'#f5e3b8',11,5);

    // Black fan of tapered planes wraps from the east wall around the corner.
    for(const [i,[run,y,t,wid]] of [[2130,776,708,22],[1690,760,619,53],
      [2270,519,505,29],[1360,314,363,101],[2040,132,216,27],[1570,76,111,19]].entries()){
      const c=i===1||i===4?'#8f2820':'#221d1d';
      const a=[w-1,t-wid,end-1],b=[w-1,t+wid,end-1];
      facet([w-1,y,end-run],a,b,c,3);
      facet(b,a,[x+638+i*40,400+(t-400)*.36,end-1],iron,3);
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
    const x=4800,z=10880;
    // Three different exposure lengths caught above the twisting silver sculpture.
    const traces=[
      [2040,1350,1219,80,-58, 0, 1.0, core],
      [1770,1130,1187,-116,43,.67,.68,'#ffd7a0'],
      [1470,917,1212,75,70,-.8,.49,pearl]
    ];
    for(const [rx,rz,y,h,v,phi,k,light] of traces){
      function path(t){
        const a=TAU*t;
        return [x+rx*cos(a),y+h*sin(a+phi)+v*sin(2*a+.16),z+rz*sin(a)];
      }
      const profile=[
        [-19,-15,honey,5],[-14,-15,light,5],[14,-15,honey,5],[19,-15,light,5],
        [19,-5,bronze,27],[20,1,gunmetal,27],[20,15,black,27],
        [-20,15,gunmetal,27],[-20,1,bronze,27],[-19,-5,light,5],[-19,-15]
      ];
      pathSection(path,104,profile.map(([a,b,c,m])=>[k*a,k*b,c,m]),phi);
      for(let i=0;i<8;i++){
        const p=path((i+.25)/8);
        cable(p,hypot(p[0]-x,p[2]-z)<1041?1619:1401);
      }
    }
    // Reflecting islands at either end of the long axis flank a clear central plinth.
    for(const s of [-1,1]){
      const cx=x+s*2060;
      bench(cx-s*1860,z,1860,s>0?0:PI,.86,5,'#6a4936');
      obstacle(cx-s*84,z,155,814);
    }
    // Stepped gold collar around the stone. The support stays entirely below
    // the lip of the plinth, leaving the silver knot untouched.
    arc(x,z,[[429,2,black,27],[463,2,bronze,27],[468,6,honey,5],
      [468,11,pale,27],[463,18,bronze,27],[463,21,bronze,27],[459,21]],112);
    arc(x,z,[[459,45,bronze,27],[463,46,pale,27],[463,52,bronze,27],[459,54]],112);
    inlay(x,z,545,12);
    inlay(x,z,565,3);
    for(let i=0;i<3;i++) {
      const t=i*TAU/3+.17;
      inlay(x,z,632,6,pale,t,t+TAU/3-.29,36);
      inlay(x,z,643,2.7,bronze,t-.05,t+TAU/3-.43,36);
    }
  }

  function trimBase(x,z) {
    arc(x,z,[[134,2,black,27],[151,2,bronze,27],[151,9,honey,5],
      [151,12,pale,27],[148,16,bronze,27],[145,16]],72);
    arc(x,z,[[145,103,bronze,27],[148,104,pale,27],[148,109,bronze,27],[145,110]],72);
  }
  function passing() {
    room(1);
    const x=3150,z=6440;
    // A flock suspended like a stopped exposure. Each bird is folded from six plates.
    // The dark, curved leading edge stays legible even when the diptych beyond is bright.
    function bird(p,heading,bank,pitch,r,opening,hue,phase) {
      const course=[cos(heading)*cos(pitch),sin(pitch),sin(heading)*cos(pitch)];
      const across=unit(cross(course,vert)),up=cross(across,course);
      const right=add(scale(across,cos(bank)),up,sin(bank)),normal=cross(right,course);
      const at=(a,b,h)=>add(add(add(p,course,r*a),right,r*b),normal,r*h);
      const head=at(.6,0,-.005),tail=at(-.49,0,.05),root=at(-.24,0,0);
      const lamp=hue<.6?core:hue<.88?'#ffdbad':'#d7eaff';
      const shell=hue<.6?bronze:hue<.88?'#805530':nickel;
      for(const s of [-1,1]){
        const tip=at(-.48,s,.82*opening),wrist=at(.24,.44*s,.48*opening+.1);
        const fold=at(-.065,.67*s,.52*opening+.05),flank=at(-.37,.21*s,.075);
        const leading=at(.18,.37*s,.38*opening+.103);
        const rudder=at(-.66,.13*s,.1);
        function skin(a,b,c,col,m=27){
          if(s<0)[b,c]=[c,b];
          facet(a,b,c,col,m,phase);facet(c,b,a,shell,27);
        }
        skin(head,wrist,leading,lamp,5);
        skin(head,leading,root,shell);
        skin(leading,wrist,tip,lamp,5);
        skin(leading,tip,fold,honey,5);
        skin(leading,fold,root,lamp,5);
        skin(root,fold,flank,shell);
        skin(root,flank,rudder,hue<.5?nickel:bronze);
        skin(root,rudder,tail,lamp,5);
      }
      cable(p,abs(p[2]-z)<1120 && Math.min(abs(p[0]-1575),abs(p[0]-4725))<870?1635:1401);
    }
    let seed=913;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const groups=[1,2,4,5,5,6,5,4,3,3,2,1];
    for(let i=0;i<groups.length;i++) {
      const stem=i/(groups.length-1),m=groups[i];
      for(let j=0;j<m;j++){
        const k=j-(m-1)*.5,t=stem+(rnd()-.5)*.06;
        const X=1530+3420*t + 74*sin(1.3*k+t);
        const Z=z+365*sin(TAU*t-.85)+k*282+62*(rnd()-.5);
        const Y=973+148*sin(TAU*.94*t+.53*k-.6)+106*(rnd()-.5)+46*abs(k);
        const yaw=.57*cos(TAU*t-.85)+.42*(rnd()-.5);
        const r=78+rnd()*42;
        bird([X,Y,Z],yaw,.83*(rnd()-.5),.18*(rnd()-.5),r,.25+rnd()*.56,rnd(),TAU*t+k*.28);
      }
    }
    for(const s of [-1,1]) {
      bench(x,z,794,s*PI/2,1.81,5,'#613b34');
      for(let i=-1;i<=1;i++){
        const a=PI/2+i*.595,l=731,h=857;
        const u=Math.min(cos(a-.302)*l,cos(a+.302)*l,cos(a-.302)*h,cos(a+.302)*h);
        const v=Math.max(cos(a-.302)*l,cos(a+.302)*l,cos(a-.302)*h,cos(a+.302)*h);
        const d=Math.min(sin(a-.302)*l,sin(a+.302)*l),e=i?Math.max(sin(a-.302)*h,sin(a+.302)*h):h;
        obstacle(x+(u+v)*.5,z+s*(d+e)*.5,(v-u)*.5,(e-d)*.5);
      }
    }
    trimBase(x,z);
    inlay(x,z,187,8); inlay(x,z,203,3);
    for(let i=0;i<24;i++){
      const t=i*TAU/24;
      inlay(x,z,i%6?244:256,i%6?22:46,pale,t-.013,t+.013,1);
    }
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
  passing();
  tide();
};
