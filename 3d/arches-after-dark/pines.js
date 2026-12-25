// Stone pines, cypresses and broadleaf trees. Each [x,y,z,height,kind] position
// is local to the parent. Seed by location to keep existing trees stable
// as the grove changes. Bark and crown cores share one draw, sprays another.
window.romePines = function romePines(THREE, parent, positions) {
  const grove = new THREE.Group();
  grove.name = 'Umbrella pines, cypresses and broadleaf trees';
  parent.add(grove);
  if (!positions.length) return grove;
  const V = THREE.Vector3, tau = Math.PI * 2;
  let seed = 73913;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const range = (a,b) => a + (b-a)*random();

  // A single small atlas of needle sprays. Build up each silhouette from
  // twigs and ragged clumps. Keep the outermost texels transparent for mips.
  function needles() {
    const size = 192, w = size*4, h = size*2;
    const pixels = new Uint8Array(w*h*4);
    for (let tile=0; tile<8; ++tile) {
      const x0=tile%4*size, y0=Math.floor(tile/4)*size;
      function dab(x,y,rx,ry,value) {
        const xl=Math.max(3, Math.floor(x-rx)), xr=Math.min(size-4, Math.ceil(x+rx));
        const yl=Math.max(3, Math.floor(y-ry)), yr=Math.min(size-4, Math.ceil(y+ry));
        for (let j=yl; j<=yr; ++j) {
          for (let i=xl; i<=xr; ++i) {
            if (((i-x)/rx)**2 + ((j-y)/ry)**2 > 1) continue;
            const k=((j+y0)*w+i+x0)*4;
            pixels[k]=pixels[k+1]=pixels[k+2]=value;
            pixels[k+3]=255;
          }
        }
      }
      for (let i=0; i<129; ++i) {
        const a=i*2.39996, r=Math.pow(random(),.62)*74;
        const x=96+r*Math.cos(a), y=96+r*Math.sin(a);
        const light=135+Math.floor(y*.27+random()*47);
        dab(x,y,range(6,15),range(8,14),light);
        for(let j=0; j<11; ++j) {
          const angle=random()*tau;
          const bx=x+12*Math.cos(angle), by=y+12*Math.sin(angle);
          dab(bx,by,range(2,6),range(2,7),light+8);
          dab(bx+range(-6,6),by+range(-6,6),range(.7,2.5),range(1.2,3),light+16);
        }
      }
    }
    const tex=new THREE.DataTexture(pixels,w,h);
    tex.generateMipmaps=true;
    tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.magFilter=THREE.LinearFilter;
    tex.needsUpdate=true;
    return tex;
  }
  const atlas = needles();
  const batch = () => ({ xyz:[], rgb:[], uv:[], indices:[] });
  const wood = batch(), foliage = batch();
  const bark = new THREE.Color(0x251c20);
  const needle = new THREE.Color(0x131c22);
  const cypress = new THREE.Color(0x11191e);
  const broadleaf = new THREE.Color(0x263329);
  for(const [x,y,z,height,kind] of positions) {
    const tall = kind==='cypress';
    seed=(Math.imul(Math.round(x*137),73856093)^Math.imul(Math.round(z*113),19349663)^
      Math.imul(Math.round(height*100),83492791)) >>> 0;
    const phase=range(0,tau), tint=range(.69,1.16);
    const green=tall ? cypress : kind==='broadleaf' ? broadleaf : needle;
    function vertex(batch, p, color, gain) {
      batch.xyz.push(x+p.x*height,y+p.y*height,z+p.z*height);
      batch.rgb.push(color.r*gain*tint,color.g*gain*tint,color.b*gain*tint);
    }
    function joinRows(k,n) {
      for(let j=0; j<n; ++j) {
        const a=k+j, b=k+(j+1)%n;
        wood.indices.push(a,b,b+n, a,b+n,a+n);
      }
    }
    function branch(points,radii,n) {
      const axis=new V().subVectors(points[points.length-1],points[0]).normalize();
      const ref=Math.abs(axis.z)>.8 ? new V(1,0,0) : new V(0,0,1);
      const u=new V().crossVectors(axis,ref).normalize(), v=new V();
      for(let j=0;j<points.length;++j) {
        axis.subVectors(points[Math.min(j+1,points.length-1)],points[Math.max(0,j-1)]).normalize();
        v.crossVectors(axis,u).normalize();
        u.crossVectors(v,axis).normalize();
        const base=wood.xyz.length/3;
        for(let i=0;i<n;++i) {
          const a=i*tau/n+phase, r=radii[j]*range(.92,1.07);
          const p=points[j].clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a));
          vertex(wood,p,bark,range(.45,.64)+.29*Math.cos(a-.8));
        }
        if(j) joinRows(base-n,n);
      }
    }
    const radial=(p,a,d,dy) => new V(p.x+d*Math.cos(a),p.y+dy,p.z+d*Math.sin(a));
    // A shaded centre keeps foliage opaque from below and at a distance.
    function core(rows,n) {
      for(let j=0;j<rows.length;++j) {
        const [p,r,gain]=rows[j], base=wood.xyz.length/3;
        for(let i=0;i<n;++i) {
          const a=phase+i*tau/n;
          vertex(wood,radial(p,a,r*range(.87,1.08),r*range(-.04,.04)),green,gain*range(.75,1.17));
        }
        if(j) joinRows(base-n,n);
      }
    }
    // Fixed, intersecting sprays give parallax even when almost overhead.
    function spray(p,w,h,azimuth,slope,gain) {
      const tile=Math.floor(random()*8), u=tile%4/4, v=Math.floor(tile/4)/2;
      const sx=Math.cos(azimuth), sz=Math.sin(azimuth);
      const dx=Math.sin(slope), dy=Math.cos(slope), k=foliage.xyz.length/3;
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        vertex(foliage,new V(p.x+sx*a*w-sz*b*h*dx,p.y+b*h*dy,p.z+sz*a*w+sx*b*h*dx),
          green,gain*(b>0?1.34:.64));
        foliage.uv.push(u+(a+1)*.125,v+(b+1)*.25);
      }
      // Bow the spray slightly so an edge-on limb still has thickness.
      const bow=Math.min(w,h)*.47;
      vertex(foliage,new V(p.x-sz*dy*bow,p.y-dx*bow,p.z+sx*dy*bow),green,gain);
      foliage.uv.push(u+.125,v+.25);
      foliage.indices.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4);
    }
    if(kind==='broadleaf') {
      // Low spreading boughs and an irregular, rounded crown. In the
      // little raised plot the first branches are just above head height.
      const r=range(.28,.43), lean=range(-.06,.06);
      const sinPhase=Math.sin(phase);
      const centre=t=>new V(lean*t,t,.023*sinPhase*t);
      branch([new V(),centre(.09),centre(.23),centre(.45),centre(.66)],
        [.049,.035,.031,.023,.01],9);
      core([[.23,0,.12],[.37,.72,.26],[.61,.84,.6],[.79,.65,.72],[.94,0,1]]
        .map(([t,w,k])=>[centre(t),r*w,k]),11);
      for(let j=0;j<12;j++) {
        const a=phase+j*2.4,t=range(.2,.36);
        const elbow=radial(centre(t),a,.14,.08);
        const tip=radial(elbow,a+range(-.6,.6),r*.36,range(.06,.24));
        branch([centre(t),elbow,tip],[.015,.01,.005],5);
      }
      for(let i=0;i<96;i++) {
        const a=phase+i*2.39996,h=range(-.96,.98);
        const p=radial(centre(.593+.306*h),a,r*Math.sqrt(1-h*h)*range(.76,1.08),0);
        const k=(.75+.43*h-.15*Math.cos(a))*range(.64,1.3);
        spray(p,range(.093,.174),range(.1,.165),a+Math.PI/2,range(-.4,.4)-h,k);
        spray(p,.104,.103,a,range(-1.4,.5),k*.84);
      }
      continue;
    }
    if(tall) {
      const foot=range(.09,.23), width=range(.048,.086);
      const dx=range(-.023,.023), dz=range(-.023,.023);
      const crown=t=>new V(dx*t*t,foot+(1-foot)*t,dz*t*t);
      branch([new V(),crown(0),crown(.75)],[.015,.01,.003],6);
      core([[0,0,.36],[.05,.55,.41],[.18,.83,.58],[.51,.84,.72],[.75,.57,.85],
        [.91,.22,1],[1,0,1.12]].map(([t,s,g])=>[crown(t),s*width,g]),8);
      for (let j=0;j<40;++j) {
        const a=phase+j*2.39996, t=.058+.89*j/40;
        const w=width*(1-t**4)*range(.93,1.09);
        const p=radial(crown(t),a,w*(.52+.24*t),0);
        spray(p,w*.84,Math.min(.095,(1-p.y)*.84),a+Math.PI/2,range(.02,.19),range(.59,.95));
      }
      continue;
    }
    const leanX=range(-.08,.08), leanZ=range(-.08,.08);
    const spread=range(.32,.465), shoulder=range(.43,.58);
    const trunk=t=>new V(leanX*t+Math.sin(t*7)*.009,t,leanZ*t+Math.sin(t*10)*.006);
    branch([trunk(0),trunk(.055),trunk(.23),trunk(shoulder),trunk(.7),trunk(.88)],
      [.029,.021,.018,.014,.01,.004],8);
    core([[trunk(.772),0,.36],[trunk(.826),spread*.75,.49],[trunk(.9),spread*.61,.86],
      [trunk(.95),spread*.41,1],[trunk(.984),0,1.25]],11);
    const arms=7+Math.floor(random()*4);
    for(let j=0;j<arms;++j) {
      const a=phase+tau*j/arms+range(-.21,.21), r=spread*range(.67,.93);
      const start=trunk(shoulder+range(-.055,.1));
      const joint=radial(start,a+range(-.39,.39),r*range(.3,.45),range(.06,.143));
      const cap=radial(trunk(range(.795,.86)),a,r,0);
      const fork=radial(joint.clone().lerp(cap,.59),a+Math.PI/2,range(-.03,.03),range(-.05,.028));
      const elbow=radial(start.clone().lerp(joint,.42),a+Math.PI/2,range(-.015,.015),range(.005,.028));
      branch([start,elbow,joint,fork,cap],[.01,.009,.007,.0045,.002],5);
      if(random()<.48) {
        const stub=radial(joint,a+range(-1.7,1.7),range(.04,.086),range(.015,.063));
        branch([joint,stub],[.0036,.0011],3);
      }
      const size=spread*range(.33,.52);
      for(const sign of [-1,1]) {
        const tip=radial(cap,a+sign*1.19,r*range(.14,.36),range(-.026,.045));
        branch([fork,tip],[.004,.0016],4);
        spray(tip,size*.83,size*.46,a+sign*.57,range(-.7,.7),range(.6,.88));
      }
      const fringe=radial(cap,a,size*.72,range(-.042,.015));
      spray(fringe,size*.45,size*.27,a+Math.PI/2,.22,.61);
      spray(cap,size*1.13,size*.52,a+Math.PI/2,range(-.39,.36),range(.68,.94));
      spray(cap,size*.95,size,a,1.37,.56);
      const high=radial(trunk(range(.883,.915)),a,r*.55,0);
      spray(high,size*1.24,1-high.y,a+Math.PI/2,range(-.6,.28),range(.77,1.1));
      spray(high,size*.73,size*.78,a,1.38,.92);
    }
  }
  for (const data of [wood,foliage]) {
    const geom=new THREE.BufferGeometry();
    const material={vertexColors:true, side:THREE.DoubleSide, toneMapped:false};
    geom.setAttribute('position',new THREE.Float32BufferAttribute(data.xyz,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(data.rgb,3));
    geom.setIndex(data.indices);
    if(data===foliage) {
      geom.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));
      material.map=atlas;
      material.alphaTest=.41;
    }
    const mesh=new THREE.Mesh(geom,new THREE.MeshBasicMaterial(material));
    mesh.name=data===wood?'Trunks, branches and crown cores':'Needle sprays';
    grove.add(mesh);
  }
  return grove;
};
