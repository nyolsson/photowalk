'use strict';
// Coordinates shared by the cut-out, its projection, the rig and both glass passes.
window.humanGeometry = (() => {
  const roof={x:5200,z:11268,span:2850,width:482,drift:568,taper:.58,
    height:1400,rise:134,inset:307,splay:134};
  const seats={centres:[[2510,11480],[7320,10280]],rx:628,rz:92,top:94,slab:27,
    inset:128,footX:40,footZ:58};
  const {sin,cos,sqrt}=Math;
  const axis=x=>roof.z+roof.drift*(x-roof.x)/roof.span;
  function rim(x,h=0) {
    const t=(x-roof.x)/(roof.span-h*roof.inset);
    return (roof.width-h*roof.splay)*(1-roof.taper*t)*sqrt(Math.max(0,1-t*t));
  }

  // Keep a short run of glass high inside the opening. Mounting points
  // belong to their sheet so the rig always follows the same curve.
  const glassHeight=1090;
  const leaves=[
    {x:3480,length:1250,radius:184,roll:.03, pins:[[.05,.38,-1],[.03,.75,1],[.56,.84,-1]]},
    {x:4290,length:1190,radius:166,roll:-.2, pins:[[.03,.16,-1],[.05,.91,1],[.56,.84,1]]},
    {x:5110,length:1080,radius:153,roll:.18, pins:[[.03,.12,-1],[.05,.85,1],[.56,.17,-1]],amber:.65},
    {x:5880,length:920,radius:132,roll:.12, pins:[[.03,.12,1],[.05,.86,-1],[.56,.14,1]]}
  ];
  function point(i,u,v) {
    const {x:start,length,radius,roll}=leaves[i];
    const x=start+length*u, d=x-leaves[0].x;
    const flare=(1-u)*(1-Math.exp(-7.2*u));
    const a=d*.001+roll+(v-.5)*2+.42*u+flare*(.84-1.1*v);
    const r=radius*(.045+.955*(1-u)*(1-u*.29));
    const y=glassHeight+34*sin(d*.00251)+22*sin(d*.00154);
    return [x,y+r*sin(a),axis(x)-r*cos(a)];
  }
  return {roof,seats,axis,rim,leaves,point,glassHeight};
})();

window.buildAfterlight = function (api) {
  const {room,obstacle,block,rod,triangle,vert,scale,add} = api;
  const {sin,cos,PI,hypot,abs} = Math;
  const bronze='#af8050', pale='#e6c99c', black='#171619',
    gunmetal='#38343b',
    core='#fff6df';
  const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
  const unit=a=>scale(a,1/hypot(...a));
  const sub=(a,b)=>add(a,b,-1);
  function four(a,b,c,d,col,type) {
    triangle(a,b,c,col,type);
    triangle(a,c,d,col,type);
  }
  function foyer() {
    room(3);
    const {left:x,foyer:{front:z,back:end,height:H,fold,tables,displays,sideLights,track},salon,
      face,flat,east,south,north,lamp}=api;
    const depth=end-z, mid=(end+z)/2, w=2*x;
    const coal='#242122', iron='#211e20', paper='#fff8e7';

    // A mounted silver print leaves the plaster visible on all four sides.
    face([x,H/2,end],north,w,H,'#415455',3).occludes=true;
    block([x,425,end-10],1360,628,20,iron,25);
    face([x,425,end-20.5],north,1334,602,paper);
    face([x,425,end-21],north,1220,500,paper,14);
    face([x,(H+740)/2,z],south,840,H-740,'#303d3e',3).occludes=true;
    flat([x,H,mid],w,depth,false,'#837970',3);
    for (const s of [-1,1]) {
      const side=x+s*x;
      const n=scale(east,-s);
      face([side,H/2,mid],n,depth,H,'#40595b',3).occludes=true;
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
        if(s===1)triangle(a,b,c,col,4);
        else triangle(c,b,a,col,4);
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
    // row visible above the lenses from the map landing.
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
      for (const d of [-12,0,12]) block([x+s*(track+d),H-2,mid],5,4,depth-24,black);
      for (const t of sideLights)
        lamp([x+s*x,330,z+t],scale(east,-s),315,H);
      for (const d of [330,808]) {
        lamp([x+s*d,330,z],south,315,H);
        lamp([x+s*d,330,end],north,315,H);
      }
    }

    // Matching oak consoles, each with recessed bronze shoes and a shadow
    // gap under the slab. Keep the entire centre line open to the door.
    for (const {x:X,z:Z,rx,rz,top,leg} of tables) {
      obstacle(X,Z,rx,rz);
      for (const s of [-1,1]) {
        const station=Z+s*leg;
        block([X,4,station],2*rx-40,8,20,iron);
        block([X,9,station],2*rx-38,2,21,bronze,27);
        block([X,(top-6)/2,station],2*rx-34,top-26,22,'#926b4c',19,0,south,top-16);
        block([X,top-14,station],2*rx-30,4,25,iron);
      }
      block([X,top-32,Z],14,32,2*leg-22,'#513b2c',19);
      block([X,top-10,Z],2*rx-8,4,2*rz-8,'#392d25',19);
      // A chamfer under the oak catches a sliver of reflected light.
      // Leave the top open for a single surface under the instruments.
      const ring=(y,k)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
        [X+i*(rx-k),y,Z+j*(rz-k)]);
      const rim=ring(top-5,0), inset=ring(top-8,3);
      for (const s of [-1,1]) {
        face([X+s*rx,top-2.5,Z],scale(east,s),2*rz,5,'#a37953',19);
        face([X,top-2.5,Z+s*rz],scale(south,s),2*rx,5,'#926a49',19);
      }
      for (let i=0;i<4;i++) {
        const j=(i+1)%4;
        four(rim[i],rim[j],inset[j],inset[i],'#916949',19);
      }
      flat([X,top-8,Z],2*rx-6,2*rz-6,false,'#684c38',19);
      flat([X,top,Z],2*rx,2*rz,true,'#ac8058',9);
    }
    // Aim from the middle slot of each track.
    for (const d of displays) lamp([d.x,d.top,d.z],scale(east,d.table.side),abs(x-d.x)-track,H);
  }

  function geometry() {
    room(2);
    const {roof:r,seats,leaves,point,axis,rim}=window.humanGeometry;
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
    // Fan the inner cables out to the bronze sides of the light well.
    // Outside the opening a vertical cable still meets the flat ceiling.
    function pin(i,u,v,side) {
      const p=point(i,u,v);
      const tangent=sub(point(i,u+.001,v),point(i,u-.001,v));
      const across=sub(point(i,u,v+.001),point(i,u,v-.001));
      const normal=unit(cross(tangent,across));
      const [x,,z]=p;
      let top=[x,H,z];
      if(abs(z-axis(x))<rim(x)){
        side??=z<axis(x)?-1:1;
        // Stay below the glazing. The bronze is ruled between matching
        // stations on its two edges, sloping inward as it rises.
        const h=.84;
        const a=Math.acos(Math.max(-1,Math.min(1,(r.x-x)/(r.span-h*r.inset))));
        const base=station(a,side,0), lip=station(a,side,1);
        top=add(base,sub(lip,base),h);
      }
      const dir=unit(sub(top,p));
      rod(p,top,1.24,'#8e8982',65,4);
      rod(add(top,dir,-11),add(top,dir,5),5.2,bronze,64,8);
      rod(add(p,dir,1),add(p,dir,17),3.9,bronze,64,7);
      rod(add(p,normal,-7),add(p,normal,7),11.4,bronze,64,12);
      rod(add(p,normal,-8),add(p,normal,8),5.2,gunmetal,64,8);
    }
    leaves.forEach(({pins},i)=>{
      for(const [u,v,side] of pins)pin(i,u,v,side);
    });
  }


  foyer();
  geometry();
  window.inFlight.build(api);
  window.foldedGold.build(api);
};

// Land and Tide · Folded Gold. Each section describes a different skyline
// across the room, from the High Road wall towards Along the Tide Line.
// The fifth follows print 65: low shoulder, central summit, saddle, high east ridge.
window.foldedGold = (() => {
  const {sin,cos,PI} = Math;
  // Centre, intersections with the two tracks, and relief across the span.
  const ridges = [
    [ 280, 280, 280,[0,0]],
    [1710,1580,1490,[19,26,35,29,31,17,14,18,6,-9,-18,-24,-19,4,12,22,41,53,36,29,25]],
    [1940,1790,1640,[22,28,48,52,48,44,32,28,33,40,47,45,37,42,68,69,80,88,71,51,43]],
    [2230,2010,1820,[44,42,44,58,45,19,26,38,34,11,-2,21,63,95,100,91,102,74,57,54,55]],
    [2510,2130,1950,[140,155,148,95,44,-9,-46,-63,-50,-10,12,36,89,136,115,134,118,75,52,37,25]],
    [2900,2640,2060,[-5,-25,-49,-58,-96,-110,-137,-114,-90,-84,-63,-52,-44,-31,-27,6,35,68,109,146,184,142,107,103,145,198,254,334,420,526,499,453,432]],
    [3720,3280,2520,[22,16,17,3,-9,-45,-82,-126,-146,-157,-147,-129,-86,-22,26,57,64,68,74,82,137,158,178,222,241]],
    [4860,4530,4150,[0,69,110,126,92,23,-33,-66,-95,-126,-114,-102,-51,32,112,162,157]],
    [6790,7110,6350,[-8,-47,-121,-112,-92,-40,-15,87,135,142,104,69,65,33,36]],
    [7610,8000,7380,[-37,-64,-117,-145,-152,-110,-46,-25,1,39,88,127,111,93,58,25]],
    [9320,9320,9320,[0,0]]
  ];
  // A solid freestanding niche. The mat is behind the lip and the entire
  // fixture is walkable on all four sides, including the quiet north aisle.
  const fixture={x:4800,z:1910,rx:1390,rz:265,half:542,sill:20,head:709,height:859,recess:80};
  const pause={x:fixture.x,z:3660,yaw:0,pitch:.065};
  const benches = [
    {x:2040,z:2000,half:489,r:92},
    {x:7560,z:2000,half:489,r:92}
  ];
  const top=96, foot=16, footInset=.74, footWidth=1.65, footDepth=108, steps=128;
  // Interpolate the silhouettes across the hall. Preserve the apex of the
  // double summit, with softer transitions through the low foothills.
  function section(row,t) {
    const [x,left,right,levels]=ridges[row],last=levels.length-1;
    if(row===0 || row===ridges.length-1)return [x,1400,260+3480*t];
    const s=t*last,i=Math.min(last-1,Math.floor(s)),a=s-i,b=1-a;
    const lo=levels[i],hi=levels[i+1];
    const m=(hi-levels[Math.max(i-1,0)])*.45;
    const n=(levels[Math.min(i+2,last)]-lo)*.45;
    let depth=b*b*((1+2*a)*lo+a*m)+a*a*((1+2*b)*hi-b*n);
    if(row===5 && (i===19 || i===20))depth=.22*depth+.78*(b*lo+a*hi);
    // Let the long shoulders run out along the track as they lose height.
    const end=t<.5 ? left : right;
    const u=Math.min(1,t*5,(1-t)*5), fade=u*u*(3-2*u);
    const shoulder=row===5 ? Math.min(1,t*5,(1-t)*9) : u;
    const drift=57*sin(t*5+row*1.9);
    depth+=2.1*sin(83*t+row*2)+1.4*sin(153*t+row)+.9*sin(206*t-row*5);
    return [end+(x-end-.82*depth+drift)*fade,1400+depth*shoulder*shoulder*(3-2*shoulder),260+3480*t];
  }
  function build({room,flat,triangle,obstacle,block,face,south,east,scale,displayTrim}) {
    room(0);
    const {x,z,rx,rz,half,sill,head,height,recess}=fixture;
    const shell='#444555', bronze='#aa8557', front=z+rz, back=front-recess;
    function plane(c,n,w,h,color,finish=0) {
      face(c,n,w,h,color,24,0,finish).occludes=true;
    }
    obstacle(x,z,rx,rz);
    // The Bixby pair uses the same light and mat shadows as the diagonal walls.
    const north=scale(south,-1);
    face([x,height/2,z-rz],north,2*rx,height,'#776970',53).occludes=true;
    plane([x,(height+head)/2,front],south,2*rx,height-head,shell);
    plane([x,sill/2,front],south,2*rx,sill,shell);
    plane([x,(head+sill)/2,back],south,2*half,head-sill,'#242430',2);
    for(const s of [-1,1]){
      plane([x+s*rx,height/2,z],scale(east,s),2*rz,height,shell);
      plane([x+s*(rx+half)/2,(head+sill)/2,front],south,rx-half,head-sill,shell);
      plane([x+s*half,(head+sill)/2,front-recess/2],scale(east,-s),recess,head-sill,'#978271',1);
      // A fine mitred lip catches the light as the visitor rounds either end.
      face([x+s*(half+2),(head+sill)/2,front+.3],south,4,head-sill,bronze,27);
    }
    for(const y of [sill-2,head+2])face([x,y,front+.3],south,2*half+8,4,bronze,27);
    displayTrim({x,z,n:south,width:2*rx,depth:2*rz,height,base:14,edge:24,cap:16,
      finish:'#4d4143',bevel:'#957653',joint:'#25212c'});
    block([x,7,z],2*rx+8,14,2*rz+8,'#28252e',26);
    flat([x,head,front-recess/2],2*half,recess,false,bronze,27);
    flat([x,sill,front-recess/2],2*half,recess,true,bronze,27);
    flat([x,head-.4,front-12],2*half-12,5,false,'#edbc86',5);
    const lime='#a06175';
    // The tracks sit in a level reveal. At the south parapet it continues
    // over the partition to meet the next hall at the original ceiling height.
    flat([4800,1400,130],9600,260,false,lime,21);
    flat([4800,1400,3980],9600,480,false,lime,21);
    for(const x of [140,9460])flat([x,1400,2000],280,3480,false,lime,21);
    function strip(a,b,type,tint,courseId) {
      function face(p,q,r) {
        const f=triangle(p.pos,q.pos,r.pos,tint,type,[p.n,q.n,r.n]);
        if(p.uv){ f.uv=[p.uv,q.uv,r.uv]; f.param=courseId; }
      }
      for(let i=1;i<a.length;i++){
        face(a[i-1],b[i-1],a[i]);
        face(a[i],b[i-1],b[i]);
      }
    }
    // A bowed soffit rolls up into each pocket, then turns sharply down
    // to screen the cove light. Keep the perimeter flush with the track.
    function course(j,t) {
      const a=section(j,t), b=section(j+1,t);
      const reach=b[0]-a[0], lip=Math.min(118,reach*.28);
      const rise=Math.min(1,t*10,(1-t)*10);
      const sag=Math.min(60,reach*.083)*(.8+.2*sin(j+7*t));
      const stations=[[0,0],[.18,-.64*sag],[.39,-sag],[.63,-.64*sag]];
      // The central span has no return. Beyond it the coves open west.
      if(j!==7){
        stations.push([1-lip/reach,0],[1-.39*lip/reach,.085*lip],[1-.07*lip/reach,.123*lip]);
      }
      stations.push([1,0]);
      if(j>=8){
        stations.reverse();
        for(const station of stations)station[0]=1-station[0];
      }
      return stations.map(([k,h])=>({
        pos:k===1 ? b : [a[0]+reach*k,a[1]+(b[1]-a[1])*k+h*rise,a[2]],
        uv:[(1-k)*reach,k*reach]
      }));
    }
    for(let j=0;j<ridges.length-1;j++){
      const rows=Array.from({length:steps+1},(_,i)=>course(j,i/steps));
      // Smooth along and across the plaster, keeping the two sides of
      // each lip independent. The z coordinate is fixed within a row.
      rows.forEach((row,i)=>{
        const prev=rows[i-1]||row, next=rows[i+1]||row;
        row.forEach((p,k)=>{
          const l=(row[k-1]||p).pos, r=(row[k+1]||p).pos;
          const u=prev[k].pos, v=next[k].pos;
          const dx=(r[1]-l[1])/(r[0]-l[0]);
          const dz=(v[1]-u[1]-dx*(v[0]-u[0]))/(v[2]-u[2]);
          const len=Math.hypot(dx,1,dz);
          p.n=[dx/len,-1/len,dz/len];
        });
        if(i)strip(row,prev,21,lime,j+1);
      });
    }
    function carve({x,z,half,r,across=false}) {
      // A shallow saddle along the length, easing into two river-worn ends.
      // Sweep the perimeter through the bevel and across the seat.
      obstacle(x,z,across?half:r,across?r:half);
      for(const sign of [-1,1]){
        const d=sign*half*footInset;
        if(across) block([x+d,foot/2,z],footDepth,foot,r*footWidth,'#49362d',23);
        else block([x,foot/2,z+d],r*footWidth,foot,footDepth,'#49362d',23);
      }
      const stone='#d0c5b4';
      function loop(y,inset,angle) {
        const east=[],west=[];
        function point(u,v,nx,nz) {
          const t=v/half,bow=t*t*10;
          const radius=1+.009*sin(7*t+.7)+.005*cos(11*t);
          const h=y+(bow-5*t)*((y-foot)/(top-foot));
          const dy=sin(angle),dz=nz*cos(angle)-dy*(20*t-5)/half;
          const length=Math.hypot(nx*cos(angle),dy,dz);
          for(const side of [-1,1]){
            const dx=side*u*radius, normalX=side*nx*cos(angle)/length;
            const pos=across ? [x+v,h,z-dx] : [x+dx,h,z+v];
            const n=across ? [dz/length,dy/length,-normalX] : [normalX,dy/length,dz/length];
            (side===1?east:west).push({pos,n});
          }
        }
        const round=49-inset;
        function corner(side,i) {
          const a=side*i*PI/18;
          point(r-49+round*cos(a),side*(half-49)+round*sin(a),cos(a),sin(a));
        }
        for(let i=9;i>0;i--)corner(-1,i);
        for(let i=0;i<=24;i++)point(r-inset,(half-49)*(i/12-1),1,0);
        for(let i=1;i<=9;i++)corner(1,i);
        // Join matched points across the saddle, then close the perimeter.
        if(y===top)strip(east,west,22,stone);
        if(y===foot)strip(west,east,22,stone);
        return east.concat(west.reverse(),east[0]);
      }
      const rings=[[foot,12,-PI/2],[foot+2,6,-.85],[foot+7,2,-.3],
                   [45,0,-.04],[top-14,.7,.06],[top-6,2,.34],[top-2,5,.9],[top,10,PI/2]];
      let prev=loop(...rings[0]);
      for(const ring of rings.slice(1)){
        const next=loop(...ring);
        strip(prev,next,22,stone);
        prev=next;
      }
    }
    benches.forEach(carve);
  }
  // Bake a small irradiance field from the actual curves. Reuse the top of
  // this hall's retired floor lighting, leaving the shared sill untouched.
  // Red = cove bounce, green = light admitted through the deep diffusers.
  const columns=240;
  function field() {
    const pixels=new Uint8ClampedArray((columns+1)*(steps+1)*4);
    // Preserve the falloff on the floor where several coves overlap.
    const rolloff=v=>v<155 ? v : 255-100*Math.exp((155-v)/100);
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const lines=ridges.slice(1,-1).map((_,j)=>section(j+1,t));
      const mask=Math.min(1,t*6,(1-t)*6);
      for(let k=0;k<=columns;k++){
        const p=4*(i*(columns+1)+k);
        let light=0,sky=0;
        for(const [x,y] of lines){
          const d=(9600*k/columns-x)/y;
          light+=Math.exp(-12*d*d);
          sky+=Math.exp(-38*d*d)*(.82+.18*sin(x*.003+3*t));
        }
        pixels[p]=rolloff(light*177*mask);
        pixels[p+1]=rolloff(sky*236*mask);
        pixels[p+3]=255;
      }
    }
    return {w:columns+1,h:steps+1,pixels};
  }

  function shader(){
    return `
uniform vec2 goldOrigin;
const vec4 goldSeats[2]=vec4[2](${benches.map(s=>'vec4('+[s.x,s.z,s.across?s.half:s.r,s.across?s.r:s.half].join(',')+')').join(',')});
vec2 goldSlope(){
 return mix(vec2(.12,.08),vec2(.62*sunAngle.x,.10-.38*sunAngle.y),smoothstep(0.,.25,sunAngle.z));
}
// Folded Gold, from the shadow of the near mountain to the last strip of sky.
const vec3 plum=vec3(.282,.167,.282);
const vec3 apricot=vec3(1.005,.569,.419);
const vec3 horizon=vec3(1.155,.853,.518);
vec3 goldLight(){
 float day=sunAngle.z;
 // Warm concealed light stays on after sunset. Daylight through the folds
 // broadens it and shifts the pool with the same local sun as the sky.
 vec2 size=vec2(textureSize(lightmap,0));
 vec2 uv=(P.xz-vec2(0.,260.))/vec2(9600.,3480.);
 vec2 travel=goldSlope()*(1400.-P.y)/vec2(9600.,3480.);
 vec2 span=vec2(${columns}.,${steps}.);
 float bounce=texture(lightmap,(goldOrigin+clamp(uv,0.,1.)*span)/size).r;
 float sky=texture(lightmap,(goldOrigin+clamp(uv-travel,0.,1.)*span)/size).g;
 return apricot*bounce*.345+
    (vec3(.185,.179,.192)+mix(vec3(.42,.225,.16),vec3(.36,.31,.27),day)*sky)*day;
}
vec4 goldPools(){
 vec2 local=P.xz-vec2(${fixture.x}.,${fixture.z}.);
 // Short pools at either end of the stone, a soft glow below Half Dome
 // and two overlapping pools along the north side beneath the bridge pair.
 vec2 crossing=abs(local)-vec2(${fixture.rx}.,${fixture.rz}.);
 float lens=poolAt((crossing-vec2(130.,-92.))/vec2(416.,498.));
 float slip=poolAt((vec2(abs(local.x),local.y)-vec2(622.,-${fixture.rz+195}.))/vec2(841.,377.));
 float frame=poolAt((local-vec2(0.,${fixture.rz+190}.))/vec2(790.,398.));
 vec3 fill=vec3(.391,.368,.415)+goldLight();
 fill+=vec3(1.,.492,.174)*(.45*lens+.19*slip+.21*frame);
 return vec4(fill,lens);
}
vec3 goldFloor(vec3 stone,vec3 reflected,float gloss,vec4 pools,float wall){
 float ao=1.;
 vec2 local=P.xz-vec2(${fixture.x}.,${fixture.z}.);
 if(abs(local.x)<${fixture.rx+800}. && abs(local.y)<${fixture.rz+760}.){
   vec2 span=vec2(${fixture.rx}.,${fixture.rz}.);
   float base=boxDistance(local,span);
   float shade=boxDistance(local-goldSlope()*${fixture.height}.,span);
   ao*=contact(base)*(.70+.30*smoothstep(-30.,485.,base));
   ao*=1.-(.22+.06*sunAngle.z)*(1.-smoothstep(-80.,126.,shade));
   ao*=1.-.24*exp(-max(0.,base)/52.);
 }
 vec2 offset=goldSlope()*${top}.;
 for(int i=0;i<2;i++){
   vec4 seat=goldSeats[i];
   vec2 p=P.xz-seat.xy;
   float gap=boxDistance(p,seat.zw-44.)-44.;
   float castGap=boxDistance(p-offset,seat.zw-44.)-44.;
   vec2 local=seat.z>seat.w?p.yx:p;
   float foot=boxDistance(abs(local)-vec2(0.,${footInset}*max(seat.z,seat.w)),vec2(${footWidth/2}*min(seat.z,seat.w),${footDepth/2}.));
   ao*=1.-.425*exp(-max(gap,0.)/39.)-.15*exp(-max(gap,0.)/145.);
   ao*=1.-.55*exp(-max(foot,0.)/14.);
   ao*=1.-.33*sunAngle.z*(1.-smoothstep(-10.,28.,castGap));
 }
 vec3 col=mix(stone*pools.rgb,reflected,gloss*(1.28+.49*pools.a));
 return col*ao*mix(1.,wall,.81);
}
// Broken edges of overlapping trowel passes, lit from the cove side.
// Sample the relief in room space so that even the steep returns have grain.
float limeRelief(vec3 p){
 vec3 bed=texture(carving,p/vec3(1780.,1650.,2470.)).rgb-.5;
 vec3 q=vec3(.81*p.x-.59*p.z,p.y,.59*p.x+.81*p.z);
 vec3 drag=texture(carving,q/vec3(220.,340.,670.)+.026*bed).rgb-.5;
 vec3 rake=vec3(.002,-.001,.001*sunAngle.x);
 vec3 a=p/vec3(580.,670.,426.)+.033*bed+.012*drag;
 float lo=texture(carving,a-rake).g;
 float hi=texture(carving,a+rake).g;
 float ridge=smoothstep(.31,.45,hi)-smoothstep(.31,.45,lo);
 float sand=texture(plaster,p.xz/794.).r-.5;
 return .043*bed.x+.124*drag.z+.097*ridge+.98*sand;
}
vec3 goldFinish(int type) {
 float day=sunAngle.z;
 if(type==21){
   vec3 n=normalize(N);
   float border=edge(min(P.xz,vec2(9600.,4220.)-P.xz));
   float inner=edge(min(P.xz-vec2(280.,260.),vec2(9320.,3740.)-P.xz));
   float wash=smoothstep(0.,189.,inner);
   float side=.5+.5*sin(P.z*.00123-P.x*.0012+sunAngle.x*day*1.4);
   float haze=smoothstep(1100.,6800.,length(eyePos.xz-P.xz));
   vec3 shade=mix(plum,C,.10+.15*side+.15*day+.39*haze);
   vec3 tone=shade;
   if(M.y>0.){
     float d=UV.x, back=UV.y;
     float t=d/(d+back);
     float bank=1.-smoothstep(2.,6.,M.y);
     // Light fans out behind the foothills. At the other end of the hall
     // the coves face the opposite way, across a quieter central span.
     float pool=.5+.5*cos(.0024*P.z+M.y*1.9+day*sunAngle.x);
     float strength=1.-smoothstep(6.,7.,M.y);
     float spread=mix(496.,810.,bank)+112.*side;
     float exposure=exp(-d/spread)*(1.-smoothstep(.08,1.2,t));
     float facing=dot(n,normalize(vec3(.82,-.74,.36*sunAngle.x)));
     float skylight=.76+.13*day+.11*side;
     float fill=(.016+.45*bank+.09*haze)*skylight;
     vec3 base=mix(shade,apricot,fill);
     float light=sat(exposure*(.89+.15*facing)*skylight);
     vec3 lit=mix(base,apricot,light);
     float lip=exp(-d/(107.+42.*side+41.*bank))*(1.-smoothstep(.16,1.17,t));
     lit=mix(lit,horizon,lip*(.53+.16*side+.16*bank)+.15*exp(-d/7.));
     float bounce=exp(-d/590.)*(.10+.54*pool*pool)*(1.-smoothstep(.14,.91,t))*(1.-smoothstep(8.,9.,M.y));
     float east=smoothstep(8.,9.,M.y)*exp(-back/438.)*smoothstep(.1,.84,t)*(1.-.55*haze);
     vec3 indirect=mix(base,apricot,(bounce+east*.86)*skylight);
     indirect=mix(indirect,horizon,east*east*(.35+.31*side));
     tone=mix(shade,mix(indirect,lit,strength),wash);
     tone*=.97+.048*facing+.04*pool-.053*exp(-back/25.)*strength;
   }
   tone*=.934+.066*day+.043*side+limeRelief(P);
   // Dim only the folded plaster, retaining the warm edge of each ridge.
   return .60*tone*mix(.82,1.,wash)*contact(border);
 }
 vec3 n=normalize(N);
 vec3 v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 vec3 light=goldLight();
 if(type==24){
   vec2 arch=abs(P.xz-vec2(${fixture.x}.,${fixture.z}.));
   float grit=texture(carving,P/94.).g-.5;
   float mineral=texture(carving,P/586.).r-.5;
   float tone=.68+.19*n.y+.065*n.z-.07*n.x+.18*grit+.10*mineral;
   if(M.y>0.){
     float cover=${fixture.head}.-P.y;
     float side=${fixture.half}.-arch.x;
     tone*=.74+.26*smoothstep(${fixture.rz-fixture.recess-1}.,${fixture.rz}.,arch.y);
     light+=vec3(.95,.56,.28)*exp(-cover/92.)+vec3(.22,.15,.12)*exp(-side/68.);
     if(M.y>1.)tone*=.6+.4*smoothstep(0.,49.,min(side,min(cover,P.y-20.)));
   }else if(n.z>.9 && arch.x>${fixture.half}.){
     // Two overlapping ridges in low relief. A narrow brass edge picks up
     // the cove light and fades out at the ends of the fluted stone.
     float run=(arch.x-${fixture.half}.)/${fixture.rx-fixture.half}.;
     float side=sign(P.x-${fixture.x}.);
     float crest=530.-294.*run+48.*sin(run*8.+side*1.5)+29.*sin(run*17.);
     crest-=abs(16.*sin(21.*run+side)+6.*sin(run*61.));
     float front=183.+96.*run+38.*sin(run*11.+side)+18.*sin(run*24.);
     float aa=max(.65,.58*fwidth(P.y-crest));
     float nearAA=max(.65,.58*fwidth(P.y-front));
     float rise=smoothstep(-aa,aa,crest-P.y);
     float low=smoothstep(-nearAA,nearAA,front-P.y);
     float rib=cos(arch.x*.170)*(1.-smoothstep(9.,29.,fwidth(P.x)));
     float edge=smoothstep(.015,.12,run)*(1.-smoothstep(.89,.99,run))*smoothstep(22.,83.,P.y);
     float farLine=stroke(P.y-crest,1.75,aa)*min(1.,2.5/aa)*(1.-low);
     float nearLine=stroke(P.y-front,1.2,nearAA)*min(1.,2./nearAA);
     tone+=edge*(rise*(.067+.078*rib)*(1.-low)-.057*low);
     light+=vec3(.67,.36,.16)*edge*(.23*rise+.55*exp(-abs(P.y-crest)/24.))*(1.-low);
     light+=vec3(2.1,1.24,.53)*edge*(farLine+.48*nearLine);
   }
   float foot=.52+.48*smoothstep(11.,15.,P.y);
   return C*(tone+.55*light)*foot*contact(P.y);
 }
 if(type==23)return C*(.69+.19*n.x+.55*light);
 vec3 cloud=texture(carving,P/1340.).rgb-.5;
 vec3 grain=texture(carving,P/vec3(540.,119.,908.)+cloud*.12).rgb-.5;
 vec3 fine=texture(carving,P/67.).rgb-.5;
 float pore=smoothstep(.269,.424,fine.x+.42*grain.g);
 float strata=smoothstep(.21,.34,grain.g+.52*cloud.r);
 vec3 body=C*(1.+.13*cloud.x+.135*grain.b+.145*fine.x-.205*pore+.087*strata);
 vec2 slope=goldSlope();
 float key=max(0.,dot(n,normalize(vec3(-slope.x,1.,-slope.y))));
 vec3 lit=body*(vec3(.483,.465,.475)+light*.73)*(.785+.43*key+.065*n.x+.065*n.z);
 float rim=pow(1.-sat(dot(n,v)),4.);
 lit+=mix(apricot,horizon,.58)*(.053*rim+.083*max(n.y,0.));
 return lit*(.67+.33*smoothstep(14.,46.,P.y));
}
`;
  }
  return {build,shader,field,pause,fixture,benches};
})();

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
    {x:2190,z:5660,half:341,r:105},
    {x:4110,z:7220,half:341,r:105}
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
    // Quarter-ellipse in section, tangent to the slab at its lower edge.
    function rim({x,z,rx,rz,bank,bow,flare},t,a) {
      const u=cos(t), v=sin(t), k=1+flare*(1-cos(a));
      const dx=rx*u, dz=rz*v+bank*u+bow*(u*u-.35);
      const p=[x+k*dx,ceiling+rise*(1-sin(a)),z+k*dz];
      const n=normal([dx*flare*sin(a),-rise*cos(a),dz*flare*sin(a)],
        [-rx*v,0,rz*u-(bank+2*bow*u)*v]);
      return {p,n};
    }
    function skylight(well,x0,x1,z0,z1) {
      const {x,z}=well;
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
          const [U,,V]=rim(well,t,0).p;
          const k=i%2?(Z-z)/(V-z):(X-x)/(U-x);
          outer.push({p:j?[x+k*(U-x),ceiling,z+k*(V-z)]:[X,ceiling,Z],n:[0,-1,0]});
          angles.push(t);
        }
      }
      outer.push(outer[0]);
      angles.push(angles[0]);
      let ring=angles.map(t=>rim(well,t,0));
      for(let i=1;i<ring.length;i++)
        triangle([x,ceiling+rise,z],ring[i-1].p,ring[i].p,'#ffffff',32);
      for(let j=1;j<=12;j++){
        const next=angles.map(t=>rim(well,t,j*PI/24));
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
      // Keep a plumb drop to the porcelain. Beneath a skylight, split it
      // into two stays fixed to opposite sides of the curved plaster.
      const [x,,z]=hook, drop=[x,ceiling,z];
      const wire=(a,b)=>rod(a,b,1.04,'#e0c7a0',36,6);
      wire(hook,drop);
      rod(hook,add(hook,vert,8),4,brass,36,8);
      const well=wells.find(w=>profile(w,x,z).radius<1+w.flare);
      if(!well){
        rod(add(drop,vert,-11),drop,6,brass,36,10);
        return;
      }
      rod(add(drop,vert,-5),add(drop,vert,5),4,brass,36,8);
      const a=PI/8, radius=well.rx*(1+well.flare*(1-cos(a)));
      const angle=Math.acos(Math.max(-1,Math.min(1,(x-well.x)/radius)));
      for(const side of [-1,1]){
        const {p,n}=rim(well,side*angle,a);
        wire(drop,p);
        rod(add(p,n,10),add(p,n,-4),6,brass,36,10);
      }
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
vec4 flightPools(){
 vec2 wall=min(P.xz-vec2(0.,4440.),vec2(6300.,8440.)-P.xz);
 float wash=1.-smoothstep(0.,1100.,edge(wall));
 vec3 fill=mix(vec3(.44,.412,.423),vec3(.89,.775,.691),sunAngle.z);
 fill+=vec3(.113,.086,.071)*wash;
 return vec4(fill,flightBeam(P));
}
vec3 flightStone(vec3 stone,vec3 reflected,float gloss,float seam,vec4 pools){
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
 float beam=pools.a*shadow;
 vec3 col=mix(stone*pools.rgb,reflected,gloss*1.14);
 col+=stone*sunColour()*beam*(.763-.196*seam);
 return col*ambient;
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
