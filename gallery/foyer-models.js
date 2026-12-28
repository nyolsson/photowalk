// A local millimetre coordinate system for the four objects. Keeping these
// meshes separate preserves every address in the baked architecture atlas.
(() => {
'use strict';
const {sin,cos,hypot,PI}=Math, tau=PI*2;
const finishes=['satin','rubber','knurl','leather','metal','matte','gloss','glass','optic','ink','sensor','filter','ocular','lcd','ground','cement'];
function normal(a,b,c){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  const n=[y*w-z*v,z*u-x*w,x*v-y*u],l=hypot(...n);
  return l ? n.map(d=>d/l) : [0,1,0];
}
const unit=[[1,0,0],[0,1,0],[0,0,1]];
const along=(p,n,d)=>p.map((v,i)=>v+n[i]*d);

class Builder {
  constructor(mesh,origin=[0,0,0],axes=unit){
    this.mesh=mesh;
    this.origin=origin;
    this.axes=axes;
  }
  vector(p){
    if(this.axes===unit)return p;
    const [x,y,z]=p;
    const [u,v,w]=this.axes;
    return [u[0]*x+v[0]*y+w[0]*z,u[1]*x+v[1]*y+w[1]*z,u[2]*x+v[2]*y+w[2]*z];
  }
  point(p){
    const a=this.origin, v=this.vector(p);
    return [a[0]+v[0],a[1]+v[1],a[2]+v[2]];
  }
  group(pos=[0,0,0],[a=0,b=0,c=0]=[]){
    return new Builder(this.mesh,this.point(pos),unit.map(([x,y,z])=>{
      [y,z]=[y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)];
      [x,z]=[x*cos(b)+z*sin(b),z*cos(b)-x*sin(b)];
      return this.vector([x*cos(c)-y*sin(c),y*cos(c)+x*sin(c),z]);
    }));
  }
  tri(p,q,r,m,a,b,c){
    a=a||normal(p,q,r);
    const mat=this.mesh.material(m);
    this.mesh.triangle(this.vertex(p,a,mat),this.vertex(q,b||a,mat),this.vertex(r,c||a,mat));
  }
  vertex(p,n,mat,u=0,v=0){
    if(this.axes===unit)return this.mesh.vertex(p,n,mat,u,v);
    return this.mesh.vertex(this.point(p),this.vector(n),mat,u,v);
  }
  // Each section keeps sharp shoulder normals but shares vertices round
  // the circumference. A continuous turn coordinate keeps fluting seamless.
  lathe(profile,m,steps=80,start=0,sweep=tau){
    const mesh=this.mesh, mat=mesh.material(m);
    if(mesh.compact){
      const facets=mesh.study?72:36;
      steps=Math.min(steps,Math.max(8,Math.ceil(facets*Math.abs(sweep)/tau)));
    }
    const ring=Array.from({length:steps+1},(_,i)=>{
      const t=start+sweep*i/steps;
      return [sin(t),cos(t),t/tau];
    });
    for(let k=1;k<profile.length;k++){
      const [y,r]=profile[k-1], [Y,R]=profile[k], length=hypot(Y-y,R-r);
      if(!length||(!R&&!r))continue;
      const h=(Y-y)/length, slope=(r-R)/length;
      let a,b;
      for(const [x,z,t] of ring){
        const n=this.vector([x*h,slope,z*h]);
        const c=mesh.vertex(this.point([x*r,y,z*r]),n,mat,t*(m.ribs||0),y);
        const d=mesh.vertex(this.point([x*R,Y,z*R]),n,mat,t*(m.ribs||0),Y);
        if(a!==undefined){
          if(r)mesh.triangle(a,c,b);
          if(R)mesh.triangle(b,c,d);
        }
        a=c;b=d;
      }
    }
  }
  box(center,size,r,m,segments=3){
    if(this.mesh.compact)segments=Math.min(segments,2);
    const radius=Math.max(0,Math.min(r,...size.map(x=>x/2)));
    const ext=size.map(d=>d/2-radius),mesh=this.mesh,mat=mesh.material(m);
    const corner=(sign,n)=>this.vertex(center.map((x,k)=>x+sign[k]*ext[k]+radius*n[k]),n,mat);
    const patch=(a,b,c,d)=>{mesh.triangle(a,b,c);mesh.triangle(c,b,d)};
    for(let i=0;i<3;i++){
      const j=(i+1)%3,k=(i+2)%3;
      for(const s of [-1,1]){
        const n=unit[i].map(x=>x*s);
        const at=(u,v)=>corner(along(along(n,unit[j],u),unit[k],v),n);
        if(ext[j]&&ext[k])patch(at(-1,-s),at(1,-s),at(-1,s),at(1,s));
        if(!radius||!ext[k])continue;
        for(const t of [-1,1]){
          const signs=along(n,unit[j],t);
          let a,b;
          for(let f=0;f<=segments;f++){
            const angle=.5*PI*f/segments;
            const dir=along(n.map(x=>x*cos(angle)),unit[j],t*sin(angle));
            const c=corner(along(signs,unit[k],-1),dir),d=corner(along(signs,unit[k],1),dir);
            if(f)patch(a,c,b,d);
            a=c;b=d;
          }
        }
      }
    }
    if(!radius)return;
    // Spherical octants close the gaps between three circular edge fillets.
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
      let prev;
      for(let j=0;j<=segments;j++){
        const row=[],t=j*PI/(2*segments);
        for(let i=0;i<=segments;i++){
          const a=i*PI/(2*segments);
          row.push(corner([x,y,z],[x*sin(t)*cos(a),y*cos(t),z*sin(t)*sin(a)]));
          if(i&&j){
            mesh.triangle(row[i-1],row[i],prev[i]);
            if(j>1)mesh.triangle(prev[i],prev[i-1],row[i-1]);
          }
        }
        prev=row;
      }
    }
  }
  label(pos,w,h,paint,radius=0,detail=1){
    this.mesh.decals.push({b:this,pos,w,h,paint,radius,detail,slide:this.mesh.slide});
  }
  text(pos,w,h,value,color='#eeeeea',font='bold 10px Arial',radius=0,detail=1){
    this.label(pos,w,h,(ctx,width,height)=>{
      ctx.fillStyle=color;
      ctx.font=font;
      ctx.textAlign='left';
      ctx.textBaseline='alphabetic';
      const t=ctx.measureText(value);
      ctx.scale(width/Math.max(.1,t.actualBoundingBoxLeft+t.actualBoundingBoxRight),
        height/Math.max(.1,t.actualBoundingBoxAscent+t.actualBoundingBoxDescent));
      ctx.fillText(value,t.actualBoundingBoxLeft,t.actualBoundingBoxAscent);
    },radius,detail);
  }
  rearCap(top,open){
    this.lathe([[0,0],[0,31],[.55,32.1],[1,32.3],[top-1.6,33.8],[top-.4,34],[top,33.7],[top,open?32.1:0]],
      {color:'#161619',finish:'rubber',ribs:120});
    if(open){
      // Recessed dust cap. Its three bayonet tabs come away with the cap.
      this.lathe([[top,32.1],[top-.4,31.7],[3,30.5],[2.4,29.6],[2.4,26.8],
        [3.6,26.4],[3.6,25.7],[2.4,25.2],[2.4,0]],'#161619');
      for(let i=0;i<3;i++){
        this.lathe([[8.4,31.5],[8.4,29.7],[10,29.7],[10.45,31.6]],'#29292d',12,i*tau/3,.86);
      }
    }
  }
  optics(top,r,glass,name,filter,open=false){
    const mount=this.group([0,top,0]);
    const seat=open?filter/2:r-3.25, outer=seat-.7;
    const lip=open?seat:r-1.9;
    mount.lathe([[-.7,r],[0,r],[.2,r-.4],[.2,open?lip+.3:r-1.45],[-.15,lip],[-1.25,lip],
      [-1.35,seat],[-3.7,seat],[-4,outer],[-4,glass],[-6,glass]],'#121217');
    for(let i=0;i<4;i++){
      const y=-1.6-i*.52;
      mount.lathe([[y,seat],[y+.23,seat-.28],[y+.4,seat]],'#343438');
    }
    // Tapered black baffles are distinct from the engraved outer ring.
    const labelR=outer-2.1;
    const inset=labelR-2;
    if(inset>glass){
      const count=Math.ceil((inset-glass)/1.04),pitch=(inset-glass)/count;
      for(let i=0;i<count;i++){
        const R=inset-pitch*i;
        mount.lathe([[-4,R],[-3.74,R-.4*pitch],[-4,R-pitch]],{color:'#26262a',ao:.81});
      }
    }
    // Lettering reads from the control side of the lens looking down.
    const side=name.includes(' EF ')?0:PI;
    mount.group([0,-3.91,0],[-PI/2,side,0]).label([0,0,0],2*r,2*r,(c,w,h)=>{
      c.translate(w/2,h/2);
      const letter=(s,angle,span)=>{
        c.save(); c.font='bold 2.55px Arial';c.textAlign='center'; c.textBaseline='middle';
        const step=span/s.length;
        c.rotate(angle-span/2+step/2);
        for(let i=0;i<s.length;i++){
          c.fillStyle=s[i]==='L'&&i>s.length-11?'#e62936':'#dfdfdd';
          c.fillText(s[i],0,-labelR,step*labelR*.93);
          c.rotate(step);
        }
        c.restore();
      };
      letter(name,0,Math.min(2.55,name.length*1.97/labelR));
      letter('φ'+filter+'mm',PI,.36);
    });
    if(open)return; // RF24 supplies its own measured front surface at both detail levels.
    // Curved glass with parallax in the shader for the intermediate groups.
    const mat=this.mesh.material({finish:'optic',color:'#06050c'});
    const rows=this.mesh.compact?5:12,n=this.mesh.compact?36:96;
    let last;
    for(let i=0;i<=rows;i++){
      const row=[],f=i/rows,y=-1.4-4.2*f*f;
      for(let j=0;j<=n;j++){
        const a=tau*j/n,u=sin(a)*f,v=cos(a)*f;
        row.push(mount.vertex([glass*u,y,glass*v],[u*8.4/glass,1,v*8.4/glass],mat,u,v));
        if(i&&j){
          this.mesh.triangle(last[j],row[j-1],row[j]);
          if(i>1)this.mesh.triangle(last[j],last[j-1],row[j-1]);
        }
      }
      last=row;
    }
  }
}

class Mesh {
  constructor(compact,study){
    this.compact=compact;
    this.study=study;
    // Only the doorway study needs an axial travel per vertex.
    this.stride=study?13:12;
    this.vertices=new Float32Array(1024*this.stride);
    this.indices=new Uint16Array(3072);
    this.count=this.size=0;
    this.decals=[];
    this.palette=new Map();
  }
  material(m){
    if(!this.palette.has(m)){
      const hex=m.color||m;
      const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)*(m.ao??1)/255);
      this.palette.set(m,[...rgb,finishes.indexOf(m.finish||'satin')]);
    }
    return this.palette.get(m);
  }
  vertex(p,n,mat,u,v){
    const k=this.size*this.stride;
    if(k===this.vertices.length){
      const bigger=new Float32Array(k*2);
      bigger.set(this.vertices);
      this.vertices=bigger;
    }
    const data=this.vertices;
    data[k]=p[0];data[k+1]=p[1];data[k+2]=p[2];
    data[k+3]=n[0];data[k+4]=n[1];data[k+5]=n[2];
    data[k+6]=mat[0];data[k+7]=mat[1];data[k+8]=mat[2];data[k+9]=mat[3];
    data[k+10]=u;data[k+11]=v;
    if(this.stride===13)data[k+12]=this.slide;
    // WebGL 2 reserves index 0xffff for primitive restart. Widen before using it.
    if(this.size===0xffff)this.indices=new Uint32Array(this.indices);
    return this.size++;
  }
  triangle(a,b,c){
    if(this.count===this.indices.length){
      const bigger=new this.indices.constructor(this.count*2);
      bigger.set(this.indices);
      this.indices=bigger;
    }
    this.indices[this.count++]=a;this.indices[this.count++]=b;this.indices[this.count++]=c;
  }
}

// Paint one mipmapped sheet for all lettering. Pack by height, then emit
// in object order so the transparent pass is a single range per model.
function lettering(mesh,items){
  const sheet=typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas'), pad=6;
  sheet.width=items.length>1?2048:mesh.compact?512:1024;
  const sorted=[...mesh.decals].sort((a,b)=>b.h*b.detail-a.h*a.detail);
  for(let density=mesh.compact?3:9;density>0;density--){
    let x=0,y=0,line=0;
    for(const d of sorted){
      const scale=density*d.detail;
      const W=Math.ceil(d.w*scale),H=Math.ceil(d.h*scale);
      if(x+W+2*pad>sheet.width){y+=line;x=line=0}
      Object.assign(d,{x:x+pad,y:y+pad,W,H});
      line=Math.max(line,H+2*pad);x+=W+2*pad;
    }
    if(y+line<=2048){sheet.height=y+line;break}
  }
  const ctx=sheet.getContext('2d'),mat=mesh.material({finish:'ink',color:'#ffffff'});
  for(const item of items){
    item.ink=mesh.count;
    for(const d of item.labels){
      mesh.slide=d.slide;
      const {b,pos,w,h,radius:r,paint,x,y,W,H}=d;
      ctx.save();ctx.translate(x,y);ctx.scale(W/w,H/h);
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      paint(ctx,w,h);ctx.restore();
      const steps=r?Math.ceil(w/r*18):1;
      let a,c;
      for(let i=0;i<=steps;i++){
        const t=i/steps,u=(t-.5)*w,theta=r?u/r:0;
        const n=[sin(theta),0,cos(theta)];
        const p=[pos[0]+(r?r*n[0]:u),pos[1],pos[2]+r*(n[2]-1)];
        const s=(x+t*W)/sheet.width;
        const lower=b.vertex(along(p,unit[1],-h/2),n,mat,s,(y+H)/sheet.height);
        const upper=b.vertex(along(p,unit[1],h/2),n,mat,s,y/sheet.height);
        if(i){mesh.triangle(a,lower,c);mesh.triangle(c,lower,upper)}
        a=lower;c=upper;
      }
    }
    item.inkCount=mesh.count-item.ink;
    delete item.labels;
  }
  return sheet;
}
window.foyerMeshes=function(displays,compact=false){
  const study=displays.length===1 && displays[0].study;
  const mesh=new Mesh(compact,study),items=[];
  const build={ef:window.buildFoyerEF,rf24:window.buildFoyerRF24,rf70:window.buildFoyerRF70,r5:window.buildFoyerR5};
  for(const display of displays){
    const first=mesh.count,begin=mesh.decals.length;
    build[display.model](new Builder(mesh),study);
    // The study draws its glass from back to front with the transparent
    // lettering, after all the opaque barrels have written their depth.
    const blend=mesh.glassStart??mesh.count;
    items.push({display,first,count:blend-first,blend,labels:mesh.decals.slice(begin)});
  }
  const sheet=lettering(mesh,items);
  return {items,sheet,stride:mesh.stride,vertices:mesh.vertices.subarray(0,mesh.size*mesh.stride),indices:mesh.indices.subarray(0,mesh.count)};
};
})();
