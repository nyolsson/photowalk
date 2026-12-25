'use strict';
window.createInteractiveGallery = function({photos, place, exhibits, kit, displaySizes, x0, z0, thick, width, run}) {
  const name = 'Through the Frame';
  const cut=600, top=790, ceiling=1080, start=x0+thick, far=width, span=run/2;
  const pos=(u,y,d)=>[start+d,y,z0+u];
  // Three faceted bays on each side of a forward-set centre wall. Its
  // hanging belongs to the numbered catalogue, so never place it twice.
  const centre=photos.filter(p=>p.row===4);
  const front=centre[0]?.x ?? far-220, half=752, back=front+74;
  const arrival={x:front-1340,z:z0,yaw:Math.PI/2};
  const path = [[-1420,0],[-1680,740],[-1925,1670],[-1650,2530],[-half,back-start]];
  path.push(...path.slice().reverse().map(([u,d])=>[-u,d]));
  const planes=path.slice(1).map(([u1,d1],i)=>{
    const [u,d]=path[i], length=Math.hypot(u1-u,d1-d);
    return {d:(d+d1)/2,u:(u+u1)/2,length,n:[(u-u1)/length,0,(d1-d)/length]};
  });
  // Looking in from In Passing, negative u is to the visitor's left.
  // Keep the six Index cards in order. The arrow tour also visits the arch.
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
    const plane=planes[i<3 ? i+1 : i+2], {d,u,n,length}=plane;
    const [pw,ph] = displaySizes[p.id];
    const frame=place(p.id+1,4,name,start+d-58*n[2]+n[0]*12,z0+u+58*n[0]+n[2]*12,n,
      Math.min(length-274,620),ph>pw?475:412);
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
  function build({face,flat,block,lamp,picture,letters,add,rt,scale,east,west,vert,eye,quad,oculus,triangle}){
    const accent=kit.metal, glow=kit.cove, dark='#171b26';
    const skin='#292634',mat=27;
    const inside=kit.walk;
    // A deep reveal with the same limestone, reveals and letter scale as the public halls.
    for(const s of [-1,1]){
      const inward=[0,0,-s];
      face([x0+thick/2,top/2,z0+s*(cut-0.5)],inward,thick,top,skin,mat);
      face(pos(s*(cut+Math.abs(path[0][0]))/2,ceiling/2,0),east,Math.abs(path[0][0])-cut,ceiling,inside,1);
      for(let i=0;i<15;i++){
        const d=12+i*(thick-24)/14;
        block([x0+d,top/2,z0+s*(cut-4)],15,top,10,i===0||i===14?accent:skin,i===0||i===14?27:mat,0,inward);
      }
      for(const d of [16,thick-16]){
        face([x0+d,top/2,z0+s*(cut-10)],inward,5,top-16,glow,5);
        flat([x0+d,top-10,z0],5,cut*2,false,glow,5);
      }
      block([x0-5,top/2,z0+s*(cut+16)],31,top,12,accent,27,0,west);
      face([x0-13,top/2,z0+s*(cut+29)],west,3,top,glow,5);
    }
    flat([x0+thick/2,top,z0],thick,cut*2,false,dark,0);
    block([x0-5,top+15,z0],2*cut+62,30,12,accent,27,0,west);
    letters([x0-3,958,z0],west,1180,221,{gallerySign:true});
    face(pos(0,(ceiling+top)/2,0),east,2*cut,ceiling-top,inside,1);
    letters(pos(0,(ceiling+top)/2,2),east,692,185,{guideSign:true});
    // Drum of the light well. Its small concentric rebates catch the reflected sky.
    const ox=8160, radius=710;
    for (const s of [-1,1]){
      flat([ox+s*(radius+(1430-radius)/2),ceiling,z0],1430-radius+22,4004,false,inside,18);
      flat([ox,ceiling,z0+s*(span+radius)/2],2*radius,span-radius,false,inside,18);
    }
    oculus(ox,z0,ceiling,radius,null);
    const count=96;
    function ring(y,r,h,color,type){
      for(let k=0;k<count;k++){
        const at=a=>[ox+Math.cos(a)*r,y,z0+Math.sin(a)*r];
        const a=at(2*Math.PI*k/count), b=at(2*Math.PI*(k+1)/count);
        quad(scale(add(a,b),.5),add(b,a,-1),[0,-h,0],color,type);
      }
    }
    ring(1131,567,106,'#615052',18);
    ring(1182,563,6,glow,5);
    ring(1218,563,70,kit.plaster,18);
    flat([ox,1250,z0],1150,1150,false,'#63687f',6);
    // The brass section follows a semicircle above the opening and drops
    // straight to the skirting. The inner lip catches the light from the ring.
    const atFront=(u,y,depth=0)=>[front-depth,y,z0+u];
    const height=ceiling/2, spring=379;
    const moulding=[
      [611,1,dark,27],[611,24,accent,27],[617,24,glow,5],[621,24,dark,27],
      [627,24,dark,27],[627,11,'#976e43',27],[643,11,accent,27],[643,20,accent,27],
      [646,20,dark,27],[646,1]
    ];
    const profile=(angle,y)=>moulding.map(([radius,d])=>
      atFront(radius*Math.cos(angle),y+radius*Math.sin(angle),d));
    let last=profile(0,0);
    function sweep(next){
      for(let j=0;j<moulding.length-1;j++){
        const [,,c,m]=moulding[j];
        triangle(last[j],last[j+1],next[j+1],c,m);
        triangle(last[j],next[j+1],next[j],c,m);
      }
      last=next;
    }
    for(let i=0;i<=80;i++)sweep(profile(i*Math.PI/80,spring));
    sweep(profile(Math.PI,0));
    face(atFront(0,height),west,half*2,ceiling,'#213046',1,0,-1);
    for(const s of [-1,1]){
      const side=[0,0,s];
      face(atFront(s*half,height,(front-back)/2),side,back-front,ceiling,skin,1);
      for(let j=0;j<7;j++){
        const u=s*(658+14*j);
        block(atFront(u,height,9),9,ceiling,18,'#49372b',25,0,west);
        face(atFront(u+s*4,height,18.3),west,1.4,ceiling,accent,27);
      }
      lamp(atFront(s*320,eye),west,320,ceiling);
    }
    block(atFront(0,8,6),1220,16,12,dark,0,0,west);
    face(atFront(0,16,13),west,1220,2,accent,27);
    block(atFront(0,ceiling-7,320),978,14,14,dark,12,0,west);
    for(const p of centre) picture(p,p.id);
    if(centre.length===1){
      letters(atFront(0,774,3),west,894,200,{feature:centre[0]});
    }
    // Perimeter. Bronze edges, softly washed fields and deep-set framed prints.
    for (const p of planes){
      if(p===planes[4])continue; // Behind the projecting wall.
      const {u,d,n,length,frame}=p, tangent=rt(n);
      const at=(y,depth=0,t=0)=>add(add(pos(u,y,d),n,depth),tangent,t);
      // Pass the frame's actual dimensions to the wall shader. The portrait's
      // soft shadow follows the photograph if the hanging order changes.
      const frameSize = frame ? Math.round(frame.width)*1024 + Math.round(frame.height) : 0;
      face(at(ceiling/2),n,length+.3,ceiling,frame?inside:dark,1,0,frameSize);
      for(const s of [-1,1]){
        const y=s>0?ceiling-35:22;
        block(at(y,6),length+2,s>0?70:44,12,dark,0,0,n);
        face(at(s>0?ceiling-70:44,13),n,length,4,accent,27);
        face(at(s>0?ceiling-76:48,13),n,length,s>0?3:1.6,glow,5);
      }
      if(!frame){
        const num=27;
        for (let j=0;j<num;j++){
          const sw=length/num, offset=-length/2+(j+.5)*sw;
          block(at(528,8,offset),sw*.71,954,16,skin,mat,0,n);
          face(at(528,16.4,offset+sw*.345),n,1.75,954,accent,27);
        }
        continue;
      }
      // A small reveal between bays emphasizes the change of angle.
      for (const s of [-1,1]){
        const t=s*(length/2-20);
        block(at(527,4,t),14,958,8,dark,0,0,n);
        face(at(527,8.2,t),n,2,958,accent,27);
      }
      const center=[frame.x,eye,frame.z];
      picture(frame,frame.id);
      letters(at(eye+frame.height/2+107,3,-58),n,744,167,{feature:frame,location:p.location});
      for (const s of [-1,1]){
        const r=add(center,n,20.35);
        face(add(r,vert,s*(frame.height/2-1.6)),n,frame.width,2.6,accent,27);
        face(add(r,tangent,s*(frame.width/2-1.6)),n,2.6,frame.height,accent,27);
      }
      lamp(center,n,372,ceiling);
      block(at(ceiling-7,384,-58),length*.62,14,14,dark,12,0,n);
    }
  }
  return {name,x0,z0,cut,top,start,far,front,prints,tour,projection,arrival,contains,clear,outline,build};
};
