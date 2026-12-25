// The verge and exposed foundations in the piazza. Distances in metres,
// with d measured forward along the descending street.
window.romeGardens = function romeGardens(T,street,ground,refresh) {
  'use strict';
  let seed=1889;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const {cos,sin,abs,min,max,exp,PI}=Math;
  const clamp=t=>max(0,min(1,t));
  const pool=(x,d)=>exp(-x*x-d*d);
  const field=Float32Array.from({length:4096},rand);
  function noise(x,d) {
    const i=Math.floor(x),j=Math.floor(d);
    const at=(a,b)=>field[(a&63)+64*(b&63)];
    const u=x-i,v=d-j;
    return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
  }
  function batch(){
    const xyz=[],uv=[],rgb=[],index=[];
    return {
      vertex(x,y,d,c,u=0,v=0) {
        xyz.push(x,y,-d); rgb.push(c.r,c.g,c.b); uv.push(u,v);
        return xyz.length/3-1;
      },
      tri(a,b,c){index.push(a,b,c);},
      quad(a,b,c,d){index.push(a,b,c,a,c,d);},
      add(name,material){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
        g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(index);
        if(!material.isMeshBasicMaterial) g.computeVertexNormals();
        const mesh=new T.Mesh(g,material);
        mesh.name=name;
        street.add(mesh);
      }
    };
  }
  const masonry=batch(),turf=batch(),blades=batch(),posts=[];
  // Chipped corners, tilted crowns and a darker band at the soil line.
  // Each stone uses a different area of the original travertine.
  function stone(x,d,w,l,base,top,angle=0,curb=false) {
    const a=cos(angle),b=sin(angle),u=rand(),v=rand();
    const wear=curb ? .008 : min(.062,(top-base)*.24,w*.12,l*.12);
    const color=new T.Color(curb?0xf7e9e2:0xffe5c7).multiplyScalar(.76+rand()*.36);
    const point=(i,j,h,k,s,t)=>{
      const px=x+a*i-b*j,pd=d+b*i+a*j;
      return masonry.vertex(px,ground(pd)+h,pd,color.clone().multiplyScalar(k),u+s,v+t);
    };
    const rim=[];
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const h=top-wear*rand()*.95;
      const p=i*(w*.5-wear*.36*rand()),q=j*(l*.5-wear*.36*rand());
      const r=p-i*wear*(.45+rand()),s=q-j*wear*(.45+rand());
      rim.push({p,q,r,s,h,cap:point(r,s,h,1,r,s)});
    }
    masonry.quad(...rim.map(o=>o.cap));
    for(let k=0;k<4;k++) {
      const A=rim[k],B=rim[(k+1)%4],len=k%2?l:w;
      const face=(o,t)=>[
        point(o.p,o.q,base,.37,t,base),
        point(o.p,o.q,o.h-wear,.94,t,o.h-wear),
        point(o.r,o.s,o.h,1.14,t,o.h)
      ];
      const L=face(A,0),R=face(B,len);
      masonry.quad(L[0],R[0],R[1],L[1]);
      masonry.quad(L[1],R[1],R[2],L[2]);
    }
  }
  function border(x,d,dx,dd,length,raised) {
    // Let the two long curb ends close the corners. Bring the ironwork
    // inward on both axes so the four rails meet on shared corner posts.
    const n=Math.ceil(length/(raised?1.2:1.32)),width=raised?.54:.23;
    const inset=raised?.255:.15,extra=dx ? width/2 : -width/2;
    const block=(length+2*extra)/n,step=(length-2*inset)/n;
    for(let i=0;i<n;i++) {
      const t=(i+.5)*block-extra;
      const h=raised?.59:.179;
      stone(x+t*dx,d+t*dd,block-.005,width,-.035,h+rand()*.005,dx?0:PI/2,true);
      const px=x+(inset+i*step)*dx-dd*inset,pd=d+(inset+i*step)*dd+dx*inset;
      const pt=(s,h)=>new T.Vector3(px+s*dx,ground(pd+s*dd)+h,-pd-s*dd);
      if(raised) {
        // Travertine seat above a narrow step, with crossed iron panels
        // against the trunk and two cypresses at the street entrance.
        const tread=(length+(dx?1:-1))/n, s=(i+.5)*tread+(dx?-.5:.5);
        stone(x+s*dx+.38*dd,d+s*dd-.38*dx,tread-.006,.242,-.032,.181,dx?0:PI/2,true);
        posts.push([pt(0,.56),pt(0,1.12),.021],[pt(0,1.08),pt(step,1.08),.021],
          [pt(0,.64),pt(step,.64),.019],[pt(0,.64),pt(step,1.08),.014],
          [pt(0,1.08),pt(step,.64),.014]);
        continue;
      }
      posts.push([pt(0,.1),pt(0,.765),.023],[pt(0,.12),pt(0,.21),.041],
        [pt(0,.696),pt(0,.758),.033]);
      if(dx===1 && px>62 && px<81) {
        let prev=pt(0,.734);
        for(let j=1;j<=6;j++) {
          const next=pt(step*j/6,.734-.125*sin(j*PI/6));
          posts.push([prev,next,.016]);
          prev=next;
        }
      } else posts.push([pt(0,.734),pt(step,.734),.021]);
    }
  }

  // The long plot between the amphitheatre and the temple widens into
  // the remains of the Meta Sudans. The footings stop short of the ring.
  const footings=[];
  for(let i=0;i<6;i++) footings.push([65.8+3.88*i,74.1,1]);
  for(let i=0;i<9;i++) footings.push([75.8+3.74*i,89.85,-1]);
  for(const [x,d,side] of footings) {
    for(let j=0;j<6;j++) {
      const pd=d+side*(j+.5)*.91,cap=j===5;
      stone(x,pd,cap?1.83:.86,.91,.045,.27+rand()*.088);
      if(cap) stone(x+.03,pd,1.56,.78,.23,.36+rand()*.114);
      for(let n=0;n<3;n++) {
        const r=.08+rand()*.14;
        stone(x+(rand()>.5?1:-1)*((cap?.91:.43)+rand()*.13),pd+.36-rand()*.72,
          r,.76*r,.07,.14+rand()*.094,rand()*PI);
      }
    }
  }
  // A loose, broken remnant at the near end of the grass in print 41.
  stone(63.6,77,.67,.53,.07,.35,-.18);
  stone(63.47,77.09,.46,.35,.27,.48,.16);
  stone(63.87,76.93,.24,.31,.1,.29,.42);
  stone(63.32,76.81,.25,.15,.09,.21,-.51);
  stone(64.02,76.84,.13,.17,.07,.19,.05);
  const cx=95,cd=77.55,radius=6.72;
  for(let i=0;i<48;i++) {
    const a=i*PI/24,r=radius+rand()*.05;
    if(i>=28 && i<35) continue;
    stone(cx+r*cos(a),cd+r*sin(a),.54,.88,.06,.21+rand()*.074,a);
  }
  stone(cx,cd,1.25,1.18,.06,.29);
  stone(cx,cd,.86,.79,.24,.36,.05);
  const olives=[[66.45,71.56,5.42],[71.62,72,6.02],[77.35,71.6,5.34]];
  window.romeOlives(T,street,ground,olives);

  // Bake soft tree and masonry shadows into the turf. The larger patches
  // of bare ground continue across tile boundaries and thin out the blades.
  const trees=[[7,77],[11,85],[9,84],[75,38],[84,30],[67,44],...olives];
  function garden(x,d,w,l,{ruins=false,raised=false}={}) {
    const left=x-w/2,front=d-l/2;
    border(left,front,1,0,w,raised);
    border(left+w,front,0,1,l,raised);
    border(left+w,front+l,-1,0,w,raised);
    border(left,front+l,0,-1,l,raised);
    const nx=Math.ceil(w*3),nd=Math.ceil(l*3);
    const earth=new T.Color(0x90705a),grass=new T.Color(0x586233),straw=new T.Color(0xc9a770);
    for(let j=0;j<=nd;j++) for(let i=0;i<=nx;i++) {
      const a=left+.045+i*(w-.09)/nx,b=front+.045+j*(l-.09)/nd;
      const edge=min(w/2-abs(a-x),l/2-abs(b-d));
      let clear=edge-.1;
      if(ruins) {
        const r=Math.hypot(a-cx,b-cd);
        clear=min(clear,abs(r-radius)-.27,r-.65,Math.hypot(a-63.6,b-77)-.38);
        for(const [fx,fd,side] of footings) {
          const t=(b-fd)*side;
          clear=min(clear,max(abs(a-fx)-(t>4.55?.91:.43),abs(t-2.73)-2.73));
        }
      }
      const detail=noise(2.8*a,2.8*b),patch=noise(.38*a,.38*b);
      let shade=1-.59*exp(-max(0,clear)*5);
      for(const [tx,td] of trees) {
        const p=a-tx,q=b-td;
        shade*=1-.53*pool(p*.34-.39,q*.28+.63)-.45*pool(p*1.6,q*1.6);
      }
      const wear=ruins?.88*pool((a-69)*.08,(b-71.5)*.31):0;
      const lush=clamp(1.85*patch+detail*.67+min(.32,clear*.56)-.77-wear);
      const c=earth.clone().lerp(grass,lush);
      const lamp=pool((a-72)*.21,(b-49.4)*.23)+pool((a-94)*.21,(b-49.4)*.23);
      c.r*=1+.94*lamp; c.g*=1+.42*lamp; c.b*=1.25;
      c.multiplyScalar(shade*(.56+.59*detail));
      const y=ground(b)+(raised?.49:.095)+patch*.036+detail*.019;
      const id=turf.vertex(a,y,b,c,a*.39,b*.39);
      if(i&&j) turf.quad(id-nx-2,id-nx-1,id,id-1);
      if(clear<.15 || rand()>.72*lush) continue;
      const h=(.046+rand()*.082)*(.72+.5*lush);
      const tip=c.clone().lerp(straw,rand()*.31).multiplyScalar(1.31);
      const root=c.clone().multiplyScalar(.38);
      for(let k=0;k<4;k++) {
        const t=rand()*PI*2,p=a+(rand()-.5)*.24,q=b+(rand()-.5)*.24;
        const dx=.014*cos(t),dd=.014*sin(t);
        blades.tri(blades.vertex(p-dx,y-.018,q-dd,root),blades.vertex(p+dx,y-.018,q+dd,root),
          blades.vertex(p-3*dd,y+h*(.44+rand()*.56),q+3*dx,tip));
      }
    }
  }
  garden(85.75,80.5,47.5,22,{ruins:true});
  garden(8,79,14,19,{raised:true});
  garden(82,39,27,24);

  // The return edges of the crossing can be seen in the very bottom
  // of 41. They splay slightly as they approach the old basalt street.
  const span=79.24-62.87,step=span/14;
  for(const side of [-1,1]) {
    const x=49.46+side*2.51, slope=side*.082;
    for(let i=0;i<14;i++) {
      const t=(i+.5)*step;
      stone(x+t*slope,79.24-t,Math.hypot(step,step*slope)-.003,.245,
        -.036,.056+rand()*.016,Math.atan2(-1,slope),true);
    }
  }

  // Thin runs of weeds take root in the joint at the temple curb.
  // Leave the heavily trodden centre of the basalt clear.
  const leaf=new T.Color(0x596038),root=new T.Color(0x191918);
  for(let i=0;i<1000;i++) {
    const x=5+rand()*82;
    if(noise(.58*x,5)+.26*rand()<.52) continue;
    const d=56.91+.022*rand(),height=.036+rand()*.114;
    for(let k=0;k<7;k++) {
      const u=x+.096*rand(),w=.004+.01*rand(),h=height*rand();
      blades.tri(blades.vertex(u-w,-.085,d,root),blades.vertex(u+w,-.085,d,root),
        blades.vertex(u+.086*rand()-.043,h,d+.08*rand(),leaf));
    }
  }

  // Narrow planted islands continue around the bend after the crossing.
  // The right bed pinches in where the amphitheatre fence comes close.
  // Share the curved road profile, stone coping, turf and grass batches.
  const beforeIslands=seed;
  const climb=window.romeAvenue(T);
  const grass=new T.Color(0x5c6534),dry=new T.Color(0x837044);
  const ease=(d,a,b)=>T.MathUtils.smoothstep(d,a,b);
  for(const side of [-1,1]) {
    let prev;
    for(const [i,{x,y,z:d}] of climb.entries()) {
      if(d<74.5 || (d>160 && i%2)) continue;
      const gap=side<0 ? 4.7 : 3.6-2.78*ease(d,107,141)+2.1*ease(d,181,220);
      const width=.92+(gap-.92)*ease(d,74.5,79);
      const near=x+side*(side<0?6.92:6.24),far=near+side*width;
      const h=y+.46;
      if(!prev || i===climb.length-1) stone((near+far)/2,d,width+.21,.26,-.06,h,0,true);
      if(prev) for(const [a,b] of [[prev.near,near],[prev.far,far]]) {
        const dx=b-a,dd=d-prev.d;
        stone((a+b)/2,(d+prev.d)/2,Math.hypot(dx,dd)+.021,.26,
          -.06,(prev.h+h)/2,Math.atan2(dd,dx),true);
      }
      for(let j=0;j<6;j++) {
        // Both strips wind upwards when viewed from the roadway.
        const a=Math.min(near,far)+width*j/5;
        const c=grass.clone().lerp(dry,noise(a,d)).multiplyScalar((j===0 || j===5) ? .35 : .67+.28*rand());
        const k=turf.vertex(a,h-.067+.017*rand(),d,c,a*.43,d*.43);
        if(j && prev) turf.quad(k-7,k-6,k,k-1);
        if(!j || j===5 || d>157 || rand()<.33) continue;
        const height=.11+rand()*.35;
        for(let n=0;n<6;n++) {
          const dx=.038*cos(n),dz=.038*sin(n),b=a+rand()*.12-.06,q=d+rand()*.24-.12;
          blades.tri(blades.vertex(b-dx,h-.09,q-dz,root),blades.vertex(b+dx,h-.09,q+dz,root),
            blades.vertex(b-4*dz,h+height*rand(),q+4*dx,n%2?grass:dry));
        }
      }
      prev={near,far,d,h};
    }
  }
  seed=beforeIslands;
  const rock=new T.MeshStandardMaterial({color:0xa8a8a8,vertexColors:true,roughness:1});
  masonry.add('Travertine and exposed foundations',rock);
  new T.TextureLoader().load(window.romeGardenStone,map=>{
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
    map.anisotropy=4;
    rock.color.set(0xffffff);
    rock.map=rock.bumpMap=map;
    rock.bumpScale=.019;
    rock.needsUpdate=true;
    refresh?.();
  });
  // Fine, mipped ground cover beneath the larger three-dimensional tufts.
  const canvas=document.createElement('canvas');
  const size=canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#aaa'; ctx.fillRect(0,0,size,size);
  for(let i=0;i<26000;i++) {
    const x=rand()*size,y=rand()*size;
    ctx.fillStyle=i%2?'#ffffff95':'#14141475';
    ctx.beginPath();
    ctx.moveTo(x,y); ctx.lineTo(x+1.7,y+.8);
    ctx.lineTo(x+rand()*10-5,y+rand()*12-6); ctx.fill();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=6;
  turf.add('Grass and worn earth',new T.MeshBasicMaterial({vertexColors:true,map}));
  blades.add('Clumps of grass',new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const rail=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6),
    new T.MeshStandardMaterial({color:0x302c32,metalness:.24,roughness:.57}),posts.length);
  const up=new T.Vector3(0,1,0),direction=new T.Vector3(),pose=new T.Object3D();
  posts.forEach(([a,b,r],i)=>{
    pose.position.lerpVectors(a,b,.5);
    pose.scale.set(r,a.distanceTo(b),r);
    // Consecutive chain links share end points.
    pose.quaternion.setFromUnitVectors(up,direction.subVectors(b,a).normalize());
    pose.updateMatrix();
    rail.setMatrixAt(i,pose.matrix);
  });
  rail.name='Low iron edging';
  street.add(rail);
};
