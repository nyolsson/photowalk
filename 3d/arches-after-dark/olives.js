// The low, silvery olives along the path by the Meta Sudans. Coordinates
// are metres in the street frame. All the trees share two draws.
window.romeOlives = function romeOlives(T,street,ground,trees) {
  'use strict';
  if (!trees.length) return;
  const V=T.Vector3, {sin,cos,PI}=Math, tau=2*PI;
  let seed=61228;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rand();

  // Four little fans of paired, lance-shaped leaves. Keep the silver
  // undersides scattered amongst darker leaves even in the same spray.
  function sprays() {
    const n=160,size=n*2,data=new Uint8Array(size*size*4);
    for(let k=0;k<data.length;k+=4) data[k]=data[k+1]=data[k+2]=98;
    for(let tile=0;tile<4;tile++) {
      const offset=n*((tile&1)+(tile>>1)*size);
      function stroke(x,y,a,length,width,value,leaf=false) {
        const dx=sin(a),dy=cos(a);
        for(let t=0;t<length;t+=.65) {
          const r=leaf ? .36+width*sin(PI*t/length) : width;
          for(let s=-r;s<=r;s+=.7) {
            const i=Math.round(x+dx*t+dy*s),j=Math.round(y+dy*t-dx*s);
            if(i<4||j<4||i>=n-4||j>=n-4) continue;
            const k=(offset+j*size+i)*4;
            data[k]=data[k+1]=data[k+2]=value;
            data[k+3]=255;
          }
        }
      }
      const lean=range(-.24,.24);
      for(let twig=0;twig<13;twig++) {
        const fork=rand()*72,x0=80+sin(lean)*fork,y0=6+cos(lean)*fork;
        const dir=twig ? (twig%2?-1:1)*range(.27,1.21) : lean;
        const limit=Math.min((dir>0?146-x0:x0-14)/Math.abs(sin(dir)),(145-y0)/cos(dir));
        const length=twig ? limit*range(.55,1.) : 132;
        const x=twig?x0:80,y=twig?y0:6;
        stroke(x,y,dir,length,twig ? .44 : .78,45);
        for(let t=6;t<length;t+=range(4,7)) for(const side of [-1,1]) {
          const a=dir+side*range(.31,1.29);
          const silver=rand()<.22;
          stroke(x+sin(dir)*t,y+cos(dir)*t,a,range(8,16),range(.5,1.54),
            silver?range(164,255):range(41,146),true);
        }
      }
    }
    const map=new T.DataTexture(data,size,size);
    map.generateMipmaps=true;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    return map;
  }

  const atlas=sprays();
  const batch=()=>({points:[],colors:[],indices:[],uv:[]});
  const wood=batch(),leaves=batch();
  const bark=new T.Color(0x4e413a),silver=new T.Color(0x6b7c75);
  function vertex(mesh,p,c,k) {
    mesh.points.push(p.x,p.y,p.z);
    mesh.colors.push(c.r*k,c.g*k,c.b*k);
  }
  const reach=(p,a,r,h)=>new V(p.x+r*cos(a),p.y+h,p.z+r*sin(a));

  // Carry the same fluted cross-section around each bend. Twist the
  // ridges along the trunk, leaving the deep folds in shadow.
  function limb(path,radii,n) {
    const start=wood.points.length/3,twist=range(-.32,.32);
    const ribs=Array.from({length:n},()=>range(.74,1.16));
    const u=new V(1,0,0),v=new V();
    path.forEach((p,j)=>{
      const axis=new V().subVectors(path[Math.min(j+1,path.length-1)],path[Math.max(j-1,0)]).normalize();
      v.crossVectors(axis,u).normalize();
      u.crossVectors(v,axis).normalize();
      for(let i=0;i<n;i++) {
        const a=tau*i/n+twist*j;
        const out=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a));
        const light=.46+.31*out.y+.17*out.z-.19*out.x;
        vertex(wood,p.clone().addScaledVector(out,radii[j]*ribs[i]),bark,
          Math.max(.09,light)*ribs[i]**3*range(.74,1.12));
        if(!j) continue;
        const a0=start+(j-1)*n+i,b0=start+(j-1)*n+(i+1)%n;
        wood.indices.push(a0,b0,b0+n,a0,b0+n,a0+n);
      }
    });
  }

  // The fans are anchored to the twig tips in three dimensions. Roll
  // each one independently so the canopy also reads from underneath.
  function fan(base,angle,rise,length,light) {
    const dir=new V(cos(angle)*cos(rise),sin(rise),sin(angle)*cos(rise));
    const across=new V(-sin(angle),0,cos(angle)).applyAxisAngle(dir,range(-1.45,1.45));
    const tile=Math.floor(rand()*4),first=leaves.points.length/3;
    const width=length*range(.36,.56);
    for(const [s,t] of [[-1,0],[1,0],[1,1],[-1,1]]) {
      const p=base.clone().addScaledVector(dir,t*length).addScaledVector(across,s*width);
      vertex(leaves,p,silver,light*(t?1.27:.47));
      leaves.uv.push(((tile&1)+.5+.5*s)*.5,((tile>>1)+t)*.5);
    }
    leaves.indices.push(first,first+1,first+2,first,first+2,first+3);
  }

  for(const [x,d,height] of trees) {
    seed=(Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(d*100),19349663))>>>0;
    const root=new V(x,ground(d)+.115,-d),a=rand()*tau,h=height;
    const foot=reach(root,a,0,-.14),heel=reach(root,a,.019*h,.067*h);
    const knee=reach(heel,a+1,.043*h,.082*h),fork=reach(knee,a-.33,.034*h,.09*h);
    limb([foot,root,heel,knee,fork],[.074,.06,.04,.035,.032].map(r=>h*r),20);
    for(let i=0;i<6;i++) {
      const dir=a+tau*i/6;
      limb([heel,reach(root,dir,.06*h,.016*h),reach(root,dir+.16,.12*h,-.05*h)],
        [.03*h,.023*h,.004*h],7);
    }
    for(let i=0;i<7;i++) {
      const dir=a+i*2.39996,top=i>=5;
      const start=i===0?knee:fork;
      const elbow=reach(start,dir+range(-.38,.38),range(.04,.107)*h,range(.047,.149)*h);
      const bend=reach(elbow,dir,range(.061,.13)*h,range(.025,.11)*h);
      const crown=reach(fork,dir,h*(top ? .13 : range(.235,.32)),h*(top ? .42 : range(.196,.34)));
      limb([start,elbow,bend,crown],[.021*h,.017*h,.012*h,.008*h],9);
      for(let j=0;j<5;j++) {
        const az=dir+j*2.39996,origin=j?crown:bend;
        const side=reach(origin,az,h*range(.045,.121),h*range(.017,.09));
        const end=reach(side,az+range(-.68,.68),h*range(.03,.084),h*range(.007,.078));
        limb([origin,side,end],[.008*h,.005*h,.002*h],5);
        const exposure=(end.y-root.y)/h;
        const light=(.26+exposure*.83)*range(.66,1.22);
        for(let k=0;k<9;k++) {
          const droop=k<3;
          fan(droop?side:end,az+k*2.39996,droop?range(-1.18,-.23):range(-.24,1.55),
            h*range(.14,.247),light*range(.45,1.22));
        }
      }
    }
  }
  for(const batch of [wood,leaves]) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(batch.points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));
    geo.setIndex(batch.indices);
    const props={vertexColors:true,toneMapped:false};
    if(batch===leaves) {
      geo.setAttribute('uv',new T.Float32BufferAttribute(batch.uv,2));
      Object.assign(props,{map:atlas,side:T.DoubleSide,alphaTest:.28});
    }
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial(props));
    mesh.name=batch===leaves?'Silver olive foliage':'Olive trunks and boughs';
    street.add(mesh);
  }
};
