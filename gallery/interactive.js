'use strict';
// Through the Frame opens off In Passing. A projecting centre wall frames
// the print in the doorway with a light well on either side.
window.createInteractiveGallery = function({photos, kit, x0, z0, thick, run}) {
  const name='Through the Frame', cut=600, top=790, ceiling=1400;
  const start=x0+thick, halfSpan=cut+32;
  const tour=photos.filter(p=>p.row===4);
  const front=tour[0].x, skin=front+12, lensX=(start+skin)/2;
  const wall={x:skin+274,z:z0,rx:274,rz:halfSpan-60,height:1080};
  const far=wall.x+wall.rx, lightX=skin+24, lightOffset=(halfSpan+wall.rz)/2;
  const arrival={x:Math.max(x0+80,front-1340),z:z0,yaw:Math.PI/2};
  const outline=[[start,-cut],[start,-halfSpan],[lightX,-halfSpan],
    [lightX,-wall.rz],[skin,-wall.rz],[skin,wall.rz],[lightX,wall.rz],
    [lightX,halfSpan],[start,halfSpan],[start,cut]].map(([x,u])=>[x,z0+u]);
  function clear(x,z,r) {
    const u=Math.abs(z-z0);
    if (u>=run/2+r || x<x0-r-16) return true;
    if (x<=start+r+16) return u<=cut-r-12;
    return u<=halfSpan-r && x<=skin-r;
  }
  function build({face,flat,block,picture,letters,add,rt,east,west,vert,displayTrim}){
    const accent=kit.metal, inside=kit.walk;
    // Two satin lips shelter one narrow run of tinted glass. Keep the
    // reveal itself dark so the light wells carry the colour into the room.
    function casing(offset,width,depth,tint){
      const x=x0-depth/2, h=top+offset, u=cut+offset+width/2;
      for(const s of [-1,1])
        block([x,h/2,z0+s*u],width,h,depth,tint,26,0,west);
      block([x,h+width/2,z0],2*(cut+offset+width),width,depth,tint,26,0,west);
    }
    casing(6,6,7,'#2c2229');
    casing(0,6,11,'#503d40');
    casing(12,16,12,'#624c46');
    const glass='#61434e';
    for(const s of [-1,1]){
      const inward=[0,0,-s];
      face([x0+thick/2,top/2,z0+s*(cut-0.5)],inward,thick,top,'#342937',0,0,top);
      face([x0-7.5,(top+6)/2,z0+s*(cut+9)],west,6,top+6,glass,44);
    }
    flat([x0+thick/2,top,z0],thick,cut*2,false,'#2d2430',0,0,top);
    face([x0-7.5,top+9,z0],west,2*cut+24,6,glass,44);
    letters([x0-3,958,z0],west,1180,221,{gallerySign:true});
    // The outer walls share one quiet brass base and a concealed cove.
    // The centre wall stops below the ceiling, leaving a band of light above it.
    function plaster(c,n,w,h=ceiling,base=0){
      const at=(y,t)=>add([c[0],y,c[2]],n,t);
      face(at((h+base)/2,0),n,w,h-base,inside,1,0,-2);
      if (!base) {
        face(at(19,1),n,w,38,'#1b1720');
        face(at(39,1.25),n,w,2.8,'#916e47',27);
      }
      if (h===ceiling) {
        face(at(h-16,1),n,w,32,'#211b24');
        face(at(h-33,1.25),n,w,2.4,'#e3b88e',5);
      }
    }
    const mid=(start+far)/2, depth=far-start;
    flat([mid,ceiling,z0],depth,2*halfSpan,false,'#473a44',41);
    plaster([start,0,z0],east,2*cut,ceiling,top);
    letters([start+2,top+163,z0],east,700,120,{destination:'In Passing',arrow:0});
    plaster([far,0,z0],west,2*halfSpan);
    const {x,rx,rz,height}=wall;
    plaster([skin,0,z0],west,2*rz,height);
    displayTrim({x,z:z0,n:west,width:2*rz,depth:2*rx,height,base:41,edge:23,cap:17,
      finish:'#433548',bevel:'#81616c',joint:'#2a212e',againstWall:true});
    for (const s of [-1,1]) {
      const inward=[0,0,-s], side=z0+s*halfSpan;
      plaster([start,0,z0+s*(cut+halfSpan)/2],east,halfSpan-cut);
      plaster([mid,0,side],inward,depth);
      plaster([x,0,z0+s*rz],[0,0,s],2*rx,height);
      // Slim reeded glass in the returns, between the brass base and cap.
      const u=z0+s*lightOffset;
      plaster([lightX+2,0,u],west,halfSpan-rz,height);
      face([lightX,height/2,u],west,40,height-84,'#fff5ec',43);
      for (const edge of [-1,1])
        block([lightX-3,height/2,u+edge*22],4,height-84,10,accent,27,0,west);
    }

    const p=tour[0], rim=add([p.x,p.y,p.z],west,20.35);
    picture(p,p.id);
    for (const s of [-1,1]){
      face(add(rim,vert,s*(p.height/2-1.6)),west,p.width,2.6,accent,27);
      face(add(rim,rt(west),s*(p.width/2-1.6)),west,2.6,p.height,accent,27);
    }
  }
  return {name,x0,z0,cut,top,ceiling,lensX,start,far,halfSpan,wall,lightX,lightOffset,front,tour,arrival,clear,outline,build};
};

// These stones use the same planes as the catalogue. A paired display
// carries prints on both faces. In Human Geometry the two free backs face
// into the room and carry the camera and lens at the same engraved scale.
window.buildIslandDisplays = function({displays,displayDepth,room,face,quad,block,add,scale,rt,displayTrim}) {
  const metal='#967449', shoe='#1d2125';
  for (const d of displays) {
    room(d.row);
    const {x,z,n,length:w,paired,mount}=d, u=rt(n);
    const engraving=mount==='camera'?57:mount==='cutaway'?54:0;
    const depth=displayDepth,h=d.row===5?783:750;
    const at=(a,y,b)=>add(add([x,y,z],n,b),u,a);
    const shell=d.row===2?'#aec7c1':d.row===1?'#695359':'#493f49';
    for (const s of [-1,1]) {
      const normal=scale(n,s), side=scale(u,s), back=s<0&&!paired;
      // A recessed bronze shoe and a slender cap bring each edge down to
      // the floor. The silver artwork has its own matte blue ground.
      const skin=face(at(0,(h+22)/2,s*depth/2),normal,w,h-22,
        back?'#24323e':shell,back&&engraving?engraving:53,0,back?1:0);
      skin.occludes=true;
      face(at(s*w/2,(h+22)/2,0),side,depth,h-22,'#473832',53,0,2).occludes=true;
      if(back && !engraving) {
        // A return of fine ribs takes the raking light on the blind side.
        // Keep the two-way faces completely free of ornament.
        for(let i=-8;i<=8;i++) {
          const a=i*w/20, rise=28+Math.abs(i)*6;
          const length=h-70-rise;
          face(at(a,43+length/2,-depth/2-.45),normal,3,length,metal,27);
        }
      }
    }
    displayTrim({x,z,n,width:w,depth,height:h,base:22});
    block(at(0,11,0),w-26,22,depth-20,shoe,0,0,n);
    quad(at(0,22,0),scale(u,w),scale(n,-depth),shoe,0);
  }
};

// A long barrel vault connects the two exposures at dawn. The ribs turn
// from warm brass to cool steel in the reflected light of the clerestory.
window.buildMovingCity = function({city,depth,door,room,face,quad,flat,block,picture,photos,
  east,west,north,south,scale,add,lamp}) {
  room(5);
  const {west:x0,east:x1,front:z0,back:z1,top,ceiling,doors,vaultDrop,slit,skirting,
    casing,casingDepth,ribs,ribPitch}=city;
  const w=x1-x0,l=z1-z0,X=(x0+x1)/2,Z=(z0+z1)/2, passage=z0-depth;
  const stone='#554a4b', shadow='#1f242e', brass='#aa845d', bronze='#987249';
  flat([X,0,Z],w,l,true,shadow,7);
  function wall(c,n,width,h,color=stone,style=0){
    const f=face(c,n,width,h,color,55,0,style);
    f.occludes=true;
    if(c[1]===h/2){
      face(add([c[0],skirting/2,c[2]],n,1),n,width,skirting,shadow,55,0,2);
      face(add([c[0],skirting+1,c[2]],n,1.25),n,width,2.5,brass,27,0,2);
    }
  }
  wall([x0,ceiling/2,Z],east,l,ceiling,'#65483d');
  wall([x1,ceiling/2,Z],west,l,ceiling,'#38475f');
  wall([X,ceiling/2,z1],north,w,ceiling);
  for (const [a,b] of [[x0,doors[0]-door],[doors[0]+door,doors[1]-door],[doors[1]+door,x1]]) {
    wall([(a+b)/2,ceiling/2,z0],south,b-a,ceiling);
  }
  for (const x of doors) {
    const z=(depth+z0)/2;
    wall([x,(ceiling+top)/2,z0],south,door*2,ceiling-top);
    flat([x,0,z],door*2,passage,true,shadow,7);
    flat([x,top,z],door*2,passage,false,shadow,55,0,1);
    // The light is recessed into the two reveals and the soffit.
    for(const s of [-1,1]){
      wall([x+s*door,top/2,z],scale(east,-s),passage,top,'#382d2d',1);
      for(const [edge,n] of [[depth,north],[z0,south]]){
        const trimZ=edge+n[2]*casingDepth/2;
        block([x+s*(door+casing/2),top/2,trimZ],casing,top,casingDepth,bronze,27,0,n).param=1;
      }
    }
    block([x,top+casing/2,z0+casingDepth/2],2*(door+casing),casing,casingDepth,bronze,27).param=1;
  }

  // One set of stations for the ribs, their inlays and the skylight bars.
  const stations=Array.from({length:ribs},(_,i)=>doors[0]+i*ribPitch);
  // Short chords keep the silhouette within a fraction of a scene unit
  // of the curve used by the wall's contact shadow.
  const crown=d=>ceiling-vaultDrop*(d/(l/2))**2, steps=24;
  const d=j=>slit+(l/2-slit)*j/steps;
  function arc(x,width,a,b,drop,color,type,detail=0) {
    const ya=crown(a)-drop, yb=crown(b)-drop;
    quad([x,(ya+yb)/2,Z+(a+b)/2],[width,0,0],[0,ya-yb,a-b],color,type,0,detail);
  }
  for(const s of [-1,1]){
    face([X,ceiling+46,Z+s*slit],[0,0,-s],w,102,'#a68568',56,0,1);
    block([X,ceiling-12,Z+s*(slit+4)],w,18,12,brass,27);
    flat([X,ceiling-22,Z+s*(slit+7)],w,5,false,'#ffe1ae',5);
    for(let i=0;i<steps;i++){
      const a=s<0?-d(i+1):d(i),b=s<0?-d(i):d(i+1);
      arc(X,w,a,b,0,'#39353d',56);
      for(const x of stations){
        arc(x,39,a,b,6,'#382c28',56,2);
        arc(x,4,a,b,7,brass,27,2);
      }
    }
  }
  flat([X,ceiling+94,Z],w,slit*2,false,'#a4a2aa',56,0,3);
  for(const s of [-1,1])face([X+s*w/2,ceiling+46,Z],scale(east,-s),slit*2,96,stone,56,0,1);
  for(const x of stations)block([x,ceiling+12,Z],17,24,2*slit,brass,27);
  for (const p of photos) if(p.row===5){
    picture(p,p.id);
    if(!p.mount)lamp([p.x,p.y,p.z],p.n,228,crown(l/2-228));
  }
};
