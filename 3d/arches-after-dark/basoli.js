// The old basalt street runs below the two footways. Work in metres, with
// x towards Constantine. Fit each block to its neighbours before wearing
// the corners so the beds stay closed even at a low, oblique angle.
window.romeBasoli = function romeBasoli(T,street,material,bounds) {
  'use strict';
  const {x:start,y:end,z:south,w:north}=bounds;
  let seed=74149;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const range=(a,b)=>a+rand()*(b-a);
  const p=[],shading=[],idx=[];
  function vertex(x,d,h,tone,polish,limestone=0) {
    p.push(x,h,-d);
    shading.push(tone,polish,limestone);
    return p.length/3-1;
  }
  function join(a,b) {
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      idx.push(a[i],b[i],b[j],a[i],b[j],a[j]);
    }
  }
  // Limit a convex slab to the near side of one perpendicular bisector.
  function trim(poly,x,d,u,v) {
    const out=[],nx=u-x,nd=v-d;
    const side=([a,b])=>(a-(x+u)*.5)*nx+(b-(d+v)*.5)*nd;
    let a=poly[poly.length-1],l=side(a);
    for(const b of poly) {
      const r=side(b);
      if((l<0)!==(r<0)) {
        const t=l/(l-r);
        out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
      }
      if(r<0) out.push(b);
      a=b;l=r;
    }
    return out;
  }
  // Mortar below the chipped edges and short returns at the two ends.
  const bed=vertex(start,south,-.132,.63,0,-1);
  vertex(end,south,-.132,.63,0,-1);
  vertex(end,north,-.132,.63,0,-1);
  vertex(start,north,-.132,.63,0,-1);
  vertex(start,south,-.01,.43,0);
  vertex(start,north,-.01,.43,0);
  vertex(end,north,-.01,.43,0);
  vertex(end,south,-.01,.43,0);
  idx.push(bed,1,2,bed,2,3,0,3,5,0,5,4,1,7,6,1,6,2);
  const rows=Math.round((north-south)/.64),cols=Math.round((end-start)/.73);
  const dx=(end-start)/cols,dd=(north-south)/rows;
  const seeds=Array.from({length:cols},(_,i)=>Array.from({length:rows},(_,j)=>
    [start+(i+range(.09,.91))*dx,south+(j+range(.09,.91))*dd]));
  for(let i=0;i<cols;i++) for(let j=0;j<rows;j++) {
    const [x,d]=seeds[i][j];
    let cell=[[start,south],[end,south],[end,north],[start,north]];
    for(let a=Math.max(0,i-3);a<=Math.min(i+3,cols-1);a++) {
      for(let b=Math.max(0,j-3);b<=Math.min(j+3,rows-1);b++) {
        if(a!==i||b!==j) cell=trim(cell,x,d,...seeds[a][b]);
      }
    }
    const centre=cell.reduce(([a,b],[u,v])=>[a+u/cell.length,b+v/cell.length],[0,0]);
    const tone=range(.56,1.23),shine=range(.28,1.15);
    const crown=range(-.079,-.049)+.013*Math.cos((d-59.8)*.98);
    const mid=vertex(...centre,crown,tone,shine),cap=[],lip=[],base=[];
    const tilt=range(-.07,.07),slope=range(-.06,.06);
    for(let k=0;k<cell.length;k++) {
      const [ax,ad]=cell[k],[bx,bd]=cell[(k+1)%cell.length];
      const length=Math.hypot(ax-bx,ad-bd);
      const cut=()=>Math.min(.39,range(.025,.105)/length);
      for(const t of (length>.40 ? [cut(),range(.43,.57),1-cut()] : [cut(),1-cut()])) {
        const u=ax+(bx-ax)*t-centre[0],v=ad+(bd-ad)*t-centre[1];
        const h=crown+tilt*u+slope*v-range(.001,.016);
        const edge=range(.899,.981);
        const add=(r,y,value,gloss)=>vertex(centre[0]+u*r,centre[1]+v*r,y,tone*value,shine*gloss);
        cap.push(add(edge-range(.045,.116),h,range(.84,1.11),.9));
        lip.push(add(edge,h-range(.014,.037),range(.39,.77),.15));
        base.push(add(.988,-.19,.22,0));
      }
    }
    for(let k=0;k<cap.length;k++) idx.push(mid,cap[k],cap[(k+1)%cap.length]);
    join(cap,lip);
    join(lip,base);
  }

  // Long worn travertine blocks retain the walk on the temple side. The
  // narrower lip on the piazza side is almost flush with the small setts.
  for(const [d,sign,width] of [[south,-1,.56],[north,1,.27]]) {
    for(let a=start,b;a<end;a=b) {
      b=Math.min(end,a+range(.76,1.47));
      if(end-b<.28) b=end;
      const l=a+.003,r=b-.003,h=range(.025,.045),tone=range(1.3,2.04);
      const rim=[],top=[],skirt=[];
      const lo=Math.min(d,d+sign*width),hi=lo+width;
      for(const [u,v,s,t] of [[l,lo,1,1],[r,lo,-1,1],[r,hi,-1,-1],[l,hi,1,-1]]) {
        const wear=range(.012,.033);
        top.push(vertex(u+s*wear,v+t*wear,h,tone,.52,1));
        rim.push(vertex(u,v,h-wear,.72*tone,.12,1));
        skirt.push(vertex(u,v,-.2,.19*tone,0,1));
      }
      idx.push(top[0],top[1],top[2],top[0],top[2],top[3]);
      join(top,rim); join(rim,skirt);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('finish',new T.Float32BufferAttribute(shading,3));
  geo.setIndex(idx);
  const mesh=new T.Mesh(geo,material);
  mesh.name='Basoli and travertine curbs';
  street.add(mesh);
};
