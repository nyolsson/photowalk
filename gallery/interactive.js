'use strict';
window.createInteractiveGallery = function({photos, place, exhibits, kit, displaySizes, x0, z0, thick, width, run}) {
  const name = 'Through the Frame';
  const cut=600, top=790, ceiling=1080, start=x0+thick, far=width, span=run/2;
  const pos=(u,y,d)=>[start+d,y,z0+u];
  // Studio places the numbered centre print. The room adds three bays on
  // each side, with the back wall just behind the centre frame.
  const centre=photos.filter(p=>p.row===4);
  const front=centre[0]?.x ?? far-220, half=752, back=front+12;
  const arrival={x:front-1340,z:z0,yaw:Math.PI/2};
  // (u, d) measures lateral offset and depth from the doorway. Straight
  // segments set the frame planes and collision limits. The plaster rounds
  // their corners without changing the alignment of any print.
  const path = [[-1540,0],[-1680,132],[-1940,1165],[-1895,2350],[-half,back-start]];
  path.push(...path.slice().reverse().map(([u,d])=>[-u,d]));
  const planes=path.slice(1).map(([u1,d1],i)=>{
    const [u,d]=path[i], length=Math.hypot(u1-u,d1-d);
    return {d:(d+d1)/2,u:(u+u1)/2,length,n:[(u-u1)/length,0,(d1-d)/length]};
  });
  // Looking in from In Passing, negative u is to the visitor's left.
  // The six Index cards remain in order. The tour includes the centre print.
  const sequence = ['arches-after-dark','the-golden-path','beyond-the-parapet',
    'pantheon','spanish-steps','colosseum-at-blue-hour'];
  // Locations travel with the walk when the room is rehung. The gallery
  // name on the print itself still belongs to the Index and tour.
  const locations = {
    'arches-after-dark':'Rome', 'colosseum-at-blue-hour':'Rome',
    'split-decision':'Orvieto', 'around-the-bend':'Monte Sant’Angelo',
    'beyond-the-parapet':'Monte Sant’Angelo', pantheon:'Rome',
    'spanish-steps':'Rome', 'the-golden-path':'Madrid'
  };
  const prints=sequence.map((key,i)=>{
    const item=exhibits.find(e=>e.id===key);
    const p=photos.find(f=>f.title===item.photo);
    const plane=planes[i<3 ? i+1 : i+2], {n,length}=plane;
    // Slide the innermost pair toward the centre along their own walls.
    if(i===2 || i===3){
      const slide=i===2 ? 72 : -72;
      plane.d+=slide*n[2];
      plane.u-=slide*n[0];
    }
    const [pw,ph] = displaySizes[p.id];
    const frame=place(p.id+1,4,name,start+plane.d+n[0]*12,z0+plane.u+n[2]*12,n,
      Math.min(length-245,670),ph>pw?480:445);
    plane.frame=frame;
    plane.location=locations[key];
    return frame;
  });
  const tour=[...prints.slice(0,3),...centre,...prints.slice(3)];
  function contains(x,z,r=0){
    return x>=start && planes.every(p=>(x-start-p.d)*p.n[0]+(z-z0-p.u)*p.n[2]>=r);
  }
  function clear(x,z,r){
    if (Math.abs(z-z0)>=span+r || x<x0-r-15) return true;
    if (x<start+r+15 && Math.abs(z-z0)>cut-r-12) return false;
    return x<start || contains(x,z,r+27);
  }
  const outline = path.map(([u,d])=>[start+d,z0+u]);
  outline.splice(5,0,[front,z0-half],[front,z0+half]);
  const projection={x:(front+far)/2,z:z0,rx:(far-front)/2,rz:half};

  // The curved wall and the shadow on the soffit follow the same rail.
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const trim=(a,b,len)=>mix(a,b,len/Math.hypot(a[0]-b[0],a[1]-b[1]));
  const arc=(a,b,c,n)=>Array.from({length:n+1},(_,i)=>{
    const t=i/n;return mix(mix(a,b,t),mix(b,c,t),t);
  });
  const [entry,first,mid,end,corner]=path;
  const rail=[
    ...arc([-cut,0],entry,first,32),
    ...arc(trim(mid,first,117),mid,trim(mid,end,117),12),
    ...arc(trim(end,mid,103),end,trim(end,corner,130),16),
    ...arc(trim(corner,end,156),corner,[-half+156,back-start],12),
    [0,back-start]
  ];

  function build({face,flat,block,picture,letters,add,rt,east,west,vert,triangle}){
    const accent=kit.metal, glow=kit.cove, inside=kit.walk;
    const down=[0,-1,0], tau=Math.PI*2;
    // The opening has two illuminated reveals. Material parameter -2
    // selects the room's wall wash and the entrance wall illustrations.
    for(const s of [-1,1]){
      const inward=[0,0,-s];
      face([x0+thick/2,top/2,z0+s*(cut-0.5)],inward,thick,top,'#1e2a37',0,0,top);
      for(const d of [16,thick-16]){
        face([x0+d,top/2,z0+s*(cut-10)],inward,5,top-16,glow,5);
        flat([x0+d,top-10,z0],5,cut*2,false,glow,5);
      }
      block([x0-5,top/2,z0+s*(cut+16)],31,top,12,accent,27,0,west);
      face([x0-13,top/2,z0+s*(cut+29)],west,3,top,glow,5);
    }
    flat([x0+thick/2,top,z0],thick,cut*2,false,'#171b26',0,0,top);
    block([x0-5,top+15,z0],2*cut+62,30,12,accent,27,0,west);
    letters([x0-3,958,z0],west,1180,221,{gallerySign:true});
    face(pos(0,(ceiling+top)/2,0),east,2*cut,ceiling-top,inside,1,0,-2);
    face(pos(0,1059,1),east,2*cut,42,'#111822',0,0,ceiling);
    face(pos(0,1037,1.25),east,2*cut,2.8,'#b99870',5);
    face(pos(0,top+3,1.25),east,2*cut,4,'#a2784e',27);
    for(const side of [-1,1])face(pos(side*(cut+2),top/2,1.25),east,4,top+10,'#a2784e',27);
    letters(pos(0,(ceiling+top)/2,2),east,1012,247.5,{guideSign:true});

    function downlight(x,z){
      const rings=[
        [27,1079,'#080d14',5], [21,1078,'#78654c',42],
        [17,1077,'#17181d',5], [11,1076,'#ffdfb2',5]
      ];
      for(const [r,y,color,type] of rings){
        const pt=i=>[x+r*Math.cos(tau*i/24),y,z+r*Math.sin(tau*i/24)];
        for(let j=0;j<24;j++) triangle([x,y,z],pt(j),pt(j+1),color,type,down);
      }
    }

    // Each metal sheet is an elliptical saddle. Rotate its analytic normals
    // with the surface, then close the edge with a six-unit return.
    function sheet(origin,w,h,tilt,roll,rotation,color,bend){
      const ct=Math.cos(tilt), st=Math.sin(tilt);
      const cr=Math.cos(roll), sr=Math.sin(roll);
      const c=Math.cos(rotation), s=Math.sin(rotation);
      function turn(x,y,z){
        [y,z]=[y*ct-z*st,y*st+z*ct];
        [x,y]=[x*cr-y*sr,x*sr+y*cr];
        return [x*c-z*s,y,x*s+z*c];
      }
      function vertex(u,v,depth=0){
        const lift=bend*(u*u-.46*v*v);
        const point=add(origin,turn(w*u,lift+depth,h*v));
        const normal=turn(2*u*bend/w,-1,-.92*v*bend/h);
        const length=Math.hypot(...normal);
        return {point,normal:normal.map(x=>x/length)};
      }
      function bothSides(a,b,c,tone,smooth){
        triangle(a.point,b.point,c.point,tone,48,smooth ? [a.normal,b.normal,c.normal] : undefined);
        triangle(c.point,b.point,a.point,tone,48,smooth ? [c.normal,b.normal,a.normal] : undefined);
      }
      const sides=60, rings=5;
      function spoke(i){
        const angle=i*tau/sides, u=Math.cos(angle), v=Math.sin(angle);
        const row=Array.from({length:rings+1},(_,j)=>vertex(j/rings*u,j/rings*v));
        row.push(vertex(u,v,6));
        return row;
      }
      let a=spoke(0);
      for(let i=1;i<=sides;i++){
        const b=spoke(i);
        bothSides(a[rings],b[rings],a[rings+1],'#938679',false);
        bothSides(b[rings],b[rings+1],a[rings+1],'#938679',false);
        for(let j=1;j<=rings;j++){
          bothSides(a[j-1],a[j],b[j],color,true);
          if(j>1)bothSides(b[j],b[j-1],a[j-1],color,true);
        }
        a=b;
      }
    }

    function canopy(){
      const ox=8160, edge=466, roofHeight=1212;
      const roof=(x,z,w,h)=>flat([x,ceiling,z0+z],w,h,false,'#192331',41);
      roof(ox-1190,0,500,4004);
      roof(ox+1190,0,500,4004);
      for(const sign of [-1,1]){
        roof(ox,sign*(2002+edge)/2,1880,2002-edge);
        face([ox,1146,z0+sign*edge],[0,0,-sign],1880,132,'#ae9270',49);
        face([ox+sign*940,1146,z0],[-sign,0,0],edge*2,132,'#ae9270',49);
        face([ox,1090,z0+sign*(edge-8)],[0,0,-sign],1864,20,'#3c4145',27);
        face([ox+sign*932,1090,z0],[-sign,0,0],2*edge-16,20,'#3c4145',27);
        flat([ox,1079,z0+sign*(edge-4)],1880,8,false,'#bea17f',27);
        flat([ox+sign*936,1079,z0],8,2*edge,false,'#bea17f',27);
      }
      flat([ox,roofHeight,z0],1880,2*edge,false,'#d1c6b7',49);
      for(const s of [-1,1])downlight(start+376,z0+1150*s);

      const petrol='#105969', inkBlue='#193f54', teal='#32848a', fog='#adcbc8', stone='#8c8c89';
      // x/z offsets, radii, three angles, colour, curvature and suspension height.
      const pieces=[
        [-963,-233,147,187,.22,.1,-.35,inkBlue,28,1111],
        [-879,140,173,224,-.27,-.12,.22,teal,-28,1052],
        [-715,286,99,109,.17,.35,0,fog,23,1135],
        [-628,-172,216,203,.28,-.13,-.48,teal,30,1031],
        [-400,-321,133,99,.1,.2,-.28,stone,-22,1117],
        [-396,193,191,233,-.24,.04,.49,petrol,22,1105],
        [-204,300,116,113,-.39,.17,.3,fog,10,1013],
        [-138,-108,219,262,-.22,.29,-.62,inkBlue,36,1000],
        [52,-262,149,149,-.17,-.22,0,stone,33,1114],
        [147,222,181,217,.32,.11,-.29,teal,-30,1078],
        [189,23,132,107,-.22,-.37,0,fog,23,989],
        [405,-174,181,236,-.36,-.09,.18,petrol,-30,1065],
        [540,215,228,165,.31,.27,.38,inkBlue,31,1033],
        [690,-54,144,194,.11,-.07,-.48,teal,-24,1130],
        [800,286,103,126,.27,.34,.62,stone,28,1103],
        [912,-220,154,200,-.16,.29,.4,fog,-20,1050],
        [938,110,138,123,.13,-.05,-.25,petrol,12,1056]
      ];
      for(const [x,z,w,h,tilt,roll,rotation,color,bend,height] of pieces){
        const cx=ox+x*.8, cy=height+39, cz=z0+z*.84;
        sheet([cx,cy,cz],w*.75,h*.74,tilt*.63,roll*.66,rotation,color,bend*.65);
        block([cx,(cy+roofHeight)/2+1,cz],1.9,roofHeight-cy,1.9,'#514d47',27);
      }
    }
    canopy();

    function display(frame,n,label,width,height,text){
      picture(frame,frame.id);
      letters(label,n,width,height,text);
      const rim=add([frame.x,frame.y,frame.z],n,20.35), tangent=rt(n);
      for(const s of [-1,1]){
        face(add(rim,vert,s*(frame.height/2-1.6)),n,frame.width,2.6,accent,27);
        face(add(rim,tangent,s*(frame.width/2-1.6)),n,2.6,frame.height,accent,27);
      }
    }
    for(const p of centre){
      display(p,west,[p.x+8,p.y+p.height/2+107,z0],784,174,{feature:p});
      for(const s of [-1,1])downlight(front-148,z0+s*172);
    }

    // Mirror a single sweep of plaster and continuous skirting around the room.
    for(const s of [-1,1]){
      for(let i=1;i<rail.length;i++){
        const [u0,d0]=rail[i-1], [u1,d1]=rail[i];
        const len=Math.hypot(u1-u0,d1-d0);
        const n=[(u0-u1)/len,0,s*(d1-d0)/len];
        const at=(y,t)=>add(pos(s*(u0+u1)/2,y,(d0+d1)/2),n,t);
        face(at(ceiling/2,0),n,len+.25,ceiling,inside,1,0,-2);
        face(at(19,1),n,len+.3,38,'#0e151d',0);
        face(at(39,1.25),n,len+.36,2.8,'#916e47',27);
        face(at(1059,1),n,len+.3,42,'#111822',0,0,ceiling);
        face(at(1037,1.25),n,len+.36,2.8,'#b99870',5);
      }
    }

    for(const {u,d,n,frame,location} of planes){
      if(!frame)continue;
      const label=add(pos(u,frame.y+frame.height/2+107,d),n,3);
      display(frame,n,label,744,167,{feature:frame,location});
      const mark=add(pos(u,ceiling,d),n,384);
      downlight(mark[0],mark[2]);
    }
  }
  return {name,x0,z0,cut,top,ceiling,rail,start,far,front,prints,tour,projection,arrival,contains,clear,outline,build};
};
