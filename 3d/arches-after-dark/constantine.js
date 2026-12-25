// Elevations measured in the two April photographs. Coordinates are in the
// north elevation's grid (42 units per metre), with y increasing downwards.
window.buildConstantine = function buildConstantine(THREE, refresh) {
  const group = new THREE.Group();
  group.name = 'Arch of Constantine';
  const loader = new THREE.TextureLoader();
  const ground = 993, wall = 122, width = 530;
  const tau = Math.PI * 2;
  for (const side of [1, -1]) {
    const north = side === 1;
    const map = loader.load(north ? window.RomeArchMaps.north : window.RomeArchMaps.south, () => refresh?.());
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const positions = [], colors = [], uvs = [], indices = [];
    // The camera on the other side was closer and pitched upwards.
    function photo(x, y) {
      if (north) return [672 + x, y];
      return [744 - .005 * (y - 460) + x * (1.019 + .000107 * (y - 120)),
        460 + (y - 504) * 1.015 + x * .014];
    }
    function rect(x, y, w, h) {
      return [[x,y], [x+w,y], [x+w,y+h], [x,y+h]];
    }
    function quad(a, b, c, d, patch, shade = 1) {
      const k = positions.length / 3;
      const points = [a,b,c,d];
      for (let i = 0; i < 4; ++i) {
        const [x,y,z] = points[i];
        const [u,v] = patch ? patch[i] : photo(x,y);
        const gain = (north ? 1.65 : .98) * (Array.isArray(shade) ? shade[i] : shade);
        positions.push(side * x / 42, (ground - y) / 42, side * z / 42);
        colors.push(gain, gain, gain);
        uvs.push((u - (north ? 72 : 140)) / 1200, 1 - (v - (north ? 120 : 80)) / 720);
      }
      indices.push(k,k+1,k+2, k,k+2,k+3);
    }
    // Crop coordinates refer only to carved stone, clear of sky and the iron fence.
    const slab = north ? [548,324,157,39] : [1000,276,169,24];
    const marble = north ? [503,677,26,157] : [556,644,29,139];
    const stone = rect(...slab), upright = rect(...marble);
    function front(l,r,t,b,z,patch,shade) {
      quad([l,t,z],[r,t,z],[r,b,z],[l,b,z],patch,shade);
    }
    function block(l,r,t,b,z,back,patch,shade=1) {
      front(l,r,t,b,z,patch,shade);
      for (const x of [l,r]) {
        quad([x,t,z],[x,t,back],[x,b,back],[x,b,z], b-t>48 ? upright : stone,
          [.85*shade,.6*shade,.6*shade,.85*shade]);
      }
      for (const y of [t,b]) {
        quad([l,y,z],[r,y,z],[r,y,back],[l,y,back],stone, (y===t?1.12:.46)*shade);
      }
    }
    // Broken cornices continue around both ends and turn out over the columns.
    const columns = [-479,-205,205,479];
    // Split the upper register at each statue so that a figure seen
    // obliquely never reveals a second copy on the stone behind it.
    let next = -width;
    for(const x of columns) {
      front(next,x-31,146,298,wall);
      next=x+31;
    }
    front(next,width,146,298,wall);
    block(-width,width,298,460,wall,0);
    for(const x of [-width,width]) {
      quad([x,146,wall],[x,146,0],[x,298,0],[x,298,wall],upright,.81);
    }
    const bands = [
      [115,122,135],[122,129,139],[129,134,134],[134,139,131],[139,147,126],
      [298,319,125],[319,324,127],[367,381,139],[381,388,134],[388,399,130],
      [399,407,126],[429,433,125],[433,441,129],[441,450,126],[450,455,128],[455,462,125]
    ];
    for (const [t,b,z] of bands) {
      const overhang = z-wall;
      block(-width-overhang,width+overhang,t,b,z,0,t<146?stone:null,t<146?1.16:1);
      for (const x of columns) {
        const s = 25 + overhang * .75;
        block(x-s,x+s,t,b,z+(t<146?17:40),z,t<146?stone:null);
      }
    }
    for (let x=-525; x<530; x+=7) {
      block(x-2.2,x+2.2,388,395,133,129,stone,.9);
    }
    // The central and lateral vaults have different spring lines. Each
    // half-barrel continues right to the centre plane of the monument.
    function passage(cx,cy,r,top,left,right,trim) {
      const n = 40;
      const arc = (i,radius,z) => [cx-radius*Math.cos(i*Math.PI/n),cy-radius*Math.sin(i*Math.PI/n),z];
      for (let i=0; i<n; ++i) {
        const a=arc(i,r,wall), b=arc(i+1,r,wall);
        quad([a[0],top,wall],[b[0],top,wall],b,a,null);
        const joints = [[r,wall+6],[r+5,wall+6],[r+7,wall+3],[r+trim-4,wall+3],[r+trim,wall+6],[r+trim+2,wall+6],[r+trim+3,wall]];
        for(let j=1; j<joints.length; ++j) {
          const [ri,zi]=joints[j-1], [ro,zo]=joints[j];
          quad(arc(i,ri,zi),arc(i+1,ri,zi),arc(i+1,ro,zo),arc(i,ro,zo),null,zi>zo?.7:1.07);
        }
        for (const [z1,z2,g1,g2] of [[wall+6,wall-8,.6,.38],[wall-8,57,.38,.2],[57,0,.2,.16]]) {
          quad(arc(i,r,z1),arc(i+1,r,z1),arc(i+1,r,z2),arc(i,r,z2),upright,
            [g1,g1,g2,g2].map(v=>i%2?v*.89:v));
        }
      }
      // Wedge with projecting carved keystone.
      const k = trim * .55;
      quad([cx-k,top,wall+9],[cx+k,top,wall+9],[cx+k*.62,cy-r+1,wall+10],[cx-k*.62,cy-r+1,wall+10],null);
      front(left,cx-r,top,cy,wall);
      front(cx+r,right,top,cy,wall);
      for (const sign of [-1,1]) {
        const x=cx+sign*r;
        for (let j=0; j<7; j++) {
          const t=cy+(ground-cy)*j/7, b=cy+(ground-cy)*(j+1)/7;
          for(const [z,z0,g,g0] of [[wall,59,.61,.28],[59,0,.28,.18]]) {
            quad([x,t,z],[x,t,z0],[x,b,z0],[x,b,z],stone,[g,g0,g0*.92,g*.92]);
          }
        }
        if (cx===0) {
          const X=x-sign*2;
          // Shallow inset reliefs along the main passage, under the impost.
          quad([X,696,88],[X,696,1],[X,909,1],[X,909,88],
            north ? rect(sign<0 ? 244 : 342,166,80,120) : rect(sign<0 ? 315 : 422,119,79,113),
            [.37,.24,.2,.33]);
          for (const y of [690,909]) {
            quad([X, y,90],[X,y,0],[X,y+6,0],[X,y+6,90],stone,.31);
          }
        }
        for(const [dy,h,over] of [[0,5,8],[5,5,5],[10,5,3],[15,4,2]]) {
          const center=x+sign*20;
          block(center-23-over,center+23+over,cy+dy,cy+dy+h,wall+over,0,stone,.73);
        }
      }
    }
    passage(0,644,138,460,-184,184,21);
    for (const sign of [-1,1]) {
      const cx = sign*337;
      const l=sign<0?-width:184, r=sign<0?-184:width;
      front(l,r,460,647,wall);
      passage(cx,749,73,647,l,r,16);
      block(cx-118,cx+118,596,641,wall+3,wall);
      block(cx-119,cx+119,641,647,wall+5,wall);
    }
    for (const [l,r,t] of [[-530,-410,749],[-264,-138,749],[138,264,749],[410,530,749],[-184,-138,644],[138,184,644]]) {
      const stop = t===644?749:ground;
      if(stop===ground) {
        front(l,r,t,822,wall);
        front(l,r,822,ground,wall,upright,[.89,.89,.55,.55]);
        block(l-2,r+2,953,ground,wall+3,0,stone,.64);
      } else front(l,r,t,stop,wall);
    }
    // The short ends aren't visible in the frontal photographs. Reuse
    // carved panels here and stagger the dressed blocks in alternating rows.
    if (north) for (const x of [-width,width]) {
      const sideFace = (l,r,t,b,depth,patch,gain) => {
        const X=x+Math.sign(x)*depth;
        quad([X,t,l],[X,t,r],[X,b,r],[X,b,l],patch,gain);
      };
      for(let j=0;j<13;++j) {
        const t=460+41*j, b=Math.min(ground,t+41);
        let l=-wall;
        for(let k=0;l<wall;k++) {
          const r=Math.min(wall,l+(k===0&&j%2 ? 47 : 94));
          const u=558+((j*73+k*23)%60), w=(r-l)*.87;
          const tile=rect(u,325,w,37);
          if((j+k)%2) tile.reverse();
          const gain=.73+.056*Math.cos(j*3.13+k*4.31);
          sideFace(l,r,t,b,0,tile,[gain*.89,gain*.89,gain,gain]);
          l=r;
        }
      }
      sideFace(-wall,wall,596,641,2,rect(226,600,218,39),.93);
      sideFace(-wall,wall,641,647,3,stone,.75);
      sideFace(-wall,wall,953,ground,4,stone,.57);
      sideFace(-wall,wall,151,298,1,stone,.7);
      sideFace(-86,86,160,286,3,x<0 ? rect(241,158,183,130) : rect(916,158,176,130),.84);
      for(const s of [-1,1]) {
        sideFace(89*s,94*s,155,292,6,upright,.86);
      }
      sideFace(-94,94,155,160,6,stone,1.1);
      sideFace(-94,94,286,292,6,stone,.8);
    }
    // Set the roundels proud of their dark porphyry beds. Each ring shares
    // coordinates with its own relief, including the different southern set.
    function roundel(x, y, end) {
      const point=(i,r,h) => {
        const dx=r*Math.cos(i*tau/48), dy=r*Math.sin(i*tau/48);
        return end ? [x+Math.sign(x)*h,y+dy,dx] : [x+dx,y+dy,wall+h];
      };
      const surface = [[0,5],[39,3],[42,4],[44,7],[47,7],[49,4],[49,0]];
      const count=48;
      for (let i=0; i<count; ++i) {
        for(let j=1; j<surface.length; ++j) {
          const [ri,hi]=surface[j-1], [ro,ho]=surface[j];
          const p=[point(i,ri,hi),point(i+1,ri,hi),point(i+1,ro,ho),point(i,ro,ho)];
          const patch = end ? p.map(([,Y,Z])=>photo(388+Z,Y)) : null;
          quad(...p,patch,(end?.78:1)*(hi>ho?.88:1.07));
        }
      }
    }
    for (const s of [-1,1]) {
      roundel(s*390,547,false);
      roundel(s*282,547,false);
      if (north) roundel(s*width,547,true);
    }
    // Surfaces of revolution retain the worn flutes and the irregularities
    // of the capitals. The side shading is baked, like that of the vault.
    function turned(cx,cz,rows,n,folds=0,patch=null) {
      const at = (i,[y,r,depth=r,offset=0]) => {
        const a=i*tau/n, fold = 1 + .054*Math.cos(folds*a)*(folds?1:0);
        return [cx+offset+r*fold*Math.sin(a),y,cz+depth*fold*Math.cos(a)];
      };
      function tone(i) {
        return (.75+.31*Math.cos(i*tau/n))*(folds && i%2 ? .87:1);
      }
      for (let j=1; j<rows.length; ++j) {
        const prev=rows[j-1], row=rows[j];
        const h = row[0]-prev[0], dr = row[1]-prev[1];
        const gain = dr<0 && h<4 ? .55 : dr>0 && h<4 ? 1.25 : 1;
        for(let i=0;i<n;i++) {
          quad(at(i,prev),at(i+1,prev),at(i+1,row),at(i,row),patch,
            [tone(i),tone(i+1),tone(i+1),tone(i)].map(v=>v*gain));
        }
      }
    }
    for(const x of columns) {
      // Piers, plinths, column bases, shafts and Corinthian capitals.
      block(x-31,x+31,146,298,wall+4,wall,upright,.82);
      block(x-20,x+20,461,819,wall+6,wall,upright,.72);
      for (const [t,b,w,z] of [
        [294,301,28,165],[301,307,30,167],[307,347,26,163],[347,356,30,166],
        [356,368,32,172],[406,429,19,169],[429,435,22,173],[435,450,20,171],
        [450,457,26,177],[816,832,28,177],[832,839,36,183],[839,849,31,178],
        [849,949,27,174],[949,960,31,178],[960,976,34,181],[976,ground,37,184]
      ]) {
        block(x-w,x+w,t,b,z,wall+1,t>=816 ? (b-t>40?upright:stone) : null,t>=832?.8:1);
      }
      // The fence hides the lowest register in both source photographs.
      // Pick out the recessed panels with individual figures from above.
      const motif = north ? [258,294,355,387] : [323,356,432,453];
      const panel = rect(motif[columns.indexOf(x)],north ? 188 : 142,36,91);
      front(x-19,x+19,856,943,175,panel,[.88,.88,.61,.61]);
      for(const dx of [-21,21]) {
        block(x+dx-1.8,x+dx+1.8,853,944,177,174,upright,.94);
      }
      turned(x,151,[[455,23],[460,23],[464,20],[477,18],[488,17],[494,18],[496,16]],24,12);
      turned(x,151,[[496,16],[500,18],[502,16],[623,17],[718,18],[799,19]],40,20);
      turned(x,151,[[799,19],[800,22],[804,22],[806,19],[809,19],[812,24],[816,24],[818,22]],32);
      // Dacian figures. Off-centred faces, folded arms, drapery and boots
      // interrupt the silhouette when the visitor looks up along the arch.
      const tilt=x<0?-1:1;
      turned(x,144,[
        [169,1,1],[170,6,6],[174,8,8],[184,7,8,tilt],[189,6,7],
        [192,14,10],[198,20,12],[211,20,17],[220,19,17],
        [230,14,12],[263,17,14,tilt*2],[278,17,12],[282,13,10],
        [289,14,10],[294,17,13],[295,0,0]
      ],20,10);
    }
    const geom = new THREE.BufferGeometry();
    for (const [key,values,size] of [['position',positions,3],['uv',uvs,2],['color',colors,3]]) {
      geom.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
    }
    geom.setIndex(indices);
    const mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({
      map, vertexColors:true, side:THREE.DoubleSide, toneMapped:false
    }));
    mesh.name = north ? 'North face and vaults' : 'South face and vaults';
    group.add(mesh);
  }
  return group;
};
