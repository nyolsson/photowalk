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
    const x=1200,z=14160;
    // A hanging iris of nine overlapping, folded vanes. Its center stays open.
    const count=9;
    for(let i=0;i<count;i++) {
      const a=i*TAU/count;
      function vane(t,w,h=0){
        const angle=a+t*.73+.22*w;
        const radius=623-294*t+56*sin(PI*t);
        return polar(x,z,angle,radius,1298-96*sin(t*PI*.78)+52*w+h);
      }
      for(let j=0;j<14;j++){
        const t=j/14,u=(j+1)/14;
        for(const [lo,hi,c,m] of [[0,.09,core,5],[.09,.16,honey,5],[.16,.23,bronze,27],[.23,1.75,gunmetal,27],[1.75,2.40,nickel,27]]) {
          const A=vane(t,lo),B=vane(t,hi),C=vane(u,hi),D=vane(u,lo);
          four(A,D,C,B,c,m,a+u);
          four(A,B,C,D,c,m,a+u);
        }
        four(vane(t,0),vane(t,0,12),vane(u,0,12),vane(u,0),bronze,27);
      }
      const p=vane(0,.8);
      cable(p,abs(p[2]-14570)<930?2046:1821);
    }
    arc(x,z,[[638,1341,bronze,27],[638,1358,gunmetal,27],[612,1358,bronze,27],[612,1341,core,5],[638,1341]],80);
    // Within the intervals between the existing stone piers, light grazes the flutes.
    for(const s of [-1,1]) {
      const side=x+s*1195;
      for(const bay of [14170,14970]) {
        block([side,731,bay],8,1458,586,black,0);
        for(let k=-10;k<=10;k++){
          const zz=bay+k*27.4,x0=side-s*(22+12*cos(PI*k/10));
          block([x0,731,zz],28,1458,20,k%5?oak:gunmetal,25);
          if(!k)block([x0-s*14.5,697,zz],2,1290,7,'#efd3ab',5);
        }
        block([side-s*68,29,bay],148,56,585,graphite,27);
        block([side-s*69,60,bay],154,6,591,bronze,27);
        block([side-s*69,78,bay],146,29,582,'#57382d',26);
        obstacle(x+s*1124,bay,76,296);
      }
      for(const zz of [13770,14570,15370]) {
        const xx=x+s*1070;
        for(const [y,h,c,m] of [[28,28,graphite,27],[45,5,bronze,27],[1053,12,bronze,27],[1063,4,core,5]]) {
          block([xx,y,zz],191,h,191,c,m);
        }
      }
      for(const k of [0,1])quad([x+s*(584+k*19),1.6,14575],[k?3:7,0,0],[0,0,2400],bronze,27);
    }
    inlay(x,z,382,6);
    inlay(x,z,396,2.5);
    for(let i=0;i<9;i++){
      const t=i*TAU/9;
      inlay(x,z,346,7,bronze,t+.12,t+TAU/9-.04,10);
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

  function eclipse() {
    room(4);
    const x=8160,z=6440;
    // Suspended, concentric aperture with six luminous sectors. Each carries a
    // different phase of the same small fluctuation used over the walls.
    arc(x,z,[[668,946,bronze,27],[673,948,black,27],[673,977,nickel,27],[608,977,
      honey,5],[608,943,graphite,27],[668,946]],104);
    arc(x,z,[[487,917,honey,5],[489,923,gunmetal,27],[489,944,black,27],[434,944,
      core,5],[434,919,core,5],[447,917,black,27],[487,917]],104);
    for(let j=0;j<6;j++){
      const t=TAU*(j+.5)/6;
      const station=u=>polar(x,z,t+(u-.5)*(PI/3-.062),556,933);
      pathSection(station,18,[
        [-13,-8,core,5],[13,-8,honey,5],[13,1,bronze,27],[13,7,black,27],
        [-13,7,bronze,27],[-13,1,honey,5],[-13,-8]
      ],t);
      const a=t-PI/6;
      for(const u of [0,1]) {
        const end=station(u);
        rod(end,polar(x,z,a+u*PI/3,556,945),4,bronze,27,6);
      }
      rod(polar(x,z,a,480,929),polar(x,z,a,633,961),5,bronze,27,6);
      rod(polar(x,z,a,640,977),polar(x,z,a,746,1082),4,bronze,27,6);
      for(let i=0;i<8;i++){
        const at=a+TAU*i/48;
        const start=polar(x,z,at,i?635:613,944);
        const end=polar(x,z,at,663,944);
        rod(start,end,i?2.1:3.5,i?bronze:core,i?27:5,6);
      }
    }
  }

  foyer();
  geometry();
  passing();
  tide();
  eclipse();
};
