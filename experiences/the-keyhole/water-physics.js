'use strict';
// Nonlinear shallow water over the sloping, rock-strewn strip of beach.
// World coordinates (x,d) are sheared to (x,run=d-shore(x)). Cells have
// equal area. A cross-shore face has area vector (-shore'(x),1)*dx.
window.makeSurf=function({T,shore,ground,stones,mobile}){
  const {min,max,abs,sqrt,sin,cos,floor}=Math;
  const W=mobile?128:192,H=W*3/8,N=W*H,dx=64/W,g=9.81;
  const array=()=>new Float32Array(N+W); // extra row is an open sea boundary
  // h is the water column above the bed. u and v are velocities along
  // world x and d. mx and md accumulate fluxes of h*u and h*v.
  const h=array(),u=array(),v=array(),froth=array(),sand=array(),bed=array();
  const dh=array(),mx=array(),md=array(),df=array(),slope=array(),norm=array();
  const rgba=new Uint8Array(4*N);
  const texture=new T.DataTexture(rgba,W,H,T.RGBAFormat,T.UnsignedByteType);
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=false;
  const xAt=i=>(i+.5)*dx-32,runAt=j=>(j+.5)*dx-8;
  for(let i=0;i<W;i++){
    const x=xAt(i),origin=shore(x);
    slope[i]=(shore(x-dx*.5)-shore(x+dx*.5))/dx;
    norm[i]=sqrt(1+slope[i]*slope[i]);
    for(let j=0;j<=H;j++){
      const k=j*W+i;
      sand[k]=bed[k]=ground(x,origin+runAt(j));
    }
  }
  // Fractional rock volumes leave the tiny pebbles permeable. Full crags
  // split a bore around both shoulders and block its return flow.
  for(const [x,d,w,rise=2*w] of stones){
    const radius=w+.42*dx,top=max(ground(x,d)-.085*rise,-.066)+rise;
    const weight=min(1,2*w/dx);
    for(let i=0;i<W;i++){
      const X=xAt(i),a=(X-x)/radius;
      if(abs(a)>1)continue;
      const origin=shore(X);
      for(let j=0;j<H-1;j++){
        const k=j*W+i,b=(origin+runAt(j)-d)/(.86*radius);
        const cover=min(1,max(0,1.43*(1-a*a-b*b)))*weight;
        bed[k]=max(bed[k],sand[k]+(top-sand[k])*cover);
      }
    }
  }
  // Counter-angled wave trains and a shorter bound harmonic produce
  // steep fronts and occasional lulls. Only the offshore edge is forced.
  function swell(x,t){
    const a=.677*t+.063*x+.35*sin(.19*x-.33*t);
    const train=.219*cos(a)+.105*cos(.407*t-.117*x)+.054*cos(2*a+.22);
    return -.033+train*(1-.19*min(1,abs(x)/24));
  }
  // Start with a travelling set already in frame. From the first step
  // onward all interior motion follows gravity and conserved momentum.
  let time=4.2;
  for(let j=0;j<H;j++){
    const r=runAt(j),lag=(16-r)*(.345+.007*(16-r));
    for(let i=0;i<W;i++){
      const k=j*W+i,eta=.68*swell(xAt(i),time-lag)-.03;
      h[k]=max(0,eta-bed[k]);
      if(!h[k])continue;
      v[k]=-eta*sqrt(g/max(.24,-sand[k]));
      u[k]=slope[i]*v[k];
      froth[k]=min(1,max(0,eta-.07)*2.6);
    }
  }
  function boundary(){
    for(let i=0;i<W;i++){
      const k=N+i,l=k-W;
      // Retain the outgoing Riemann invariant of the last wet row.
      // Specify just the incoming one so reflected waves can leave.
      const still=sqrt(-g*sand[l]);
      const c=sqrt(max(0,g*(swell(xAt(i),time)-sand[l])));
      const outgoing=(slope[i]*u[l]+v[l])/norm[i]+2*sqrt(g*h[l]);
      const incoming=2*still-4*c, cn=max(0,(outgoing-incoming)*.25);
      h[k]=max(0,cn*cn/g+sand[l]-bed[k]);
      v[k]=.5*(outgoing+incoming)/norm[i];
      u[k]=slope[i]*v[k];
      froth[k]=max(0,-v[k]-.83)*.54;
    }
  }
  function step(dt){
    time+=dt;
    boundary();
    dh.fill(0);mx.fill(0);md.fill(0);df.fill(0);
    const ratio=dt/dx;
    // Hydrostatic reconstruction at the higher bed elevation makes
    // resting water exactly balanced, including across a dry rock.
    for(let axis=0;axis<2;axis++){
      const stride=axis?W:1,limit=axis?W:W-1;
      for(let j=0;j<H;j++)for(let i=0,k=j*W;i<limit;i++,k++){
        const l=k+stride;
        if(h[k]+h[l]===0)continue;
        const dz=bed[l]-bed[k];
        const a=max(0,h[k]-max(0,dz)),b=max(0,h[l]+min(0,dz));
        if(a+b===0)continue;
        const nx=axis?slope[i]:1,L=axis?norm[i]:1;
        const va=nx*u[k]+axis*v[k],vb=nx*u[l]+axis*v[l];
        const c=max(abs(va)+L*sqrt(g*a),abs(vb)+L*sqrt(g*b));
        // Local Lax-Friedrichs flux with upwind foam transport.
        const fa=.5*ratio*(va+c)*a,fb=.5*ratio*(vb-c)*b;
        const flux=fa+fb,foam=flux*(flux>0?froth[k]:froth[l]);
        const fx=fa*u[k]+fb*u[l],fd=fa*v[k]+fb*v[l];
        const pressure=.25*g*ratio*(a*a-b*b);
        dh[k]-=flux;dh[l]+=flux;
        df[k]-=foam;df[l]+=foam;
        mx[k]+=pressure*nx-fx;mx[l]+=pressure*nx+fx;
        md[k]+=pressure*axis-fd;md[l]+=pressure*axis+fd;
      }
    }
    for(let k=0;k<N;k++){
      const old=h[k],next=old+dh[k];
      if(next<.0011){h[k]=u[k]=v[k]=froth[k]=0;continue}
      const vx=(old*u[k]+mx[k])/next,vd=(old*v[k]+md[k])/next;
      const speed=sqrt(vx*vx+vd*vd);
      // Semi-implicit quadratic drag, with a speed bound in thin fronts.
      // Up to 5 mm/s infiltrates the sand in the intertidal strip.
      const drag=1/max(1+dt*(.016+.0032*speed/(next+.009)),speed/3.5);
      const seep=.005*min(1,max(0,(sand[k]+.09)*11));
      h[k]=max(0,next-dt*seep);u[k]=vx*drag;v[k]=vd*drag;
      // Entrained air from compressing bores, supercritical flow and
      // impact with rock. Foam travels with the flux and then dissipates.
      const bore=max(0,dh[k]/(next+.04)-dt*.15);
      const white=max(0,speed-.78*sqrt(g*next));
      const churn=max(0,bed[k]-sand[k])*(abs(vx)+abs(vd));
      froth[k]=min(1,max(0,(old*froth[k]+df[k])/next)*(1-.69*dt)+
        .47*bore+dt*(.95*white+2.5*churn));
    }
  }
  // The visible surface must meet the side of a stone. Sampling dry bed
  // height inside an obstacle would pull the interpolated water down in
  // front of it. Extend the surrounding waterline beneath the rock only in
  // the display texture. Never place these samples in the flow solver.
  const blocked=[],ring=new Uint8Array(N);
  for(let k=0;k<N;k++)if(bed[k]>sand[k]+.0001)blocked.push(k);
  function extendWaterline(){
    for(let layer=1;layer<=6;layer++){
      let changed=false;
      for(let m=0;m<blocked.length;m++){
        const k=blocked[m];
        if(ring[k])continue;
        const x=k%W,j=floor(k/W);
        let level=0,foam=0,a=0,b=0,sum=0;
        for(let z=max(0,j-1);z<=min(H-1,j+1);z++){
          for(let col=max(0,x-1);col<=min(W-1,x+1);col++){
            const l=z*W+col;
            if(!ring[l]||ring[l]>layer)continue;
            const p=4*l,w=(col===x||z===j?2:1)/ring[l];
            level+=w*rgba[p];foam+=w*rgba[p+1];
            a+=w*rgba[p+2];b+=w*rgba[p+3];sum+=w;
          }
        }
        // On the beach a wet neighbour can be downhill from a dry rock.
        // Keep its foot dry when the adjacent water is below the sand.
        if(!sum||level/sum<127.5*(1+sand[k]))continue;
        const p=4*k;
        rgba[p]=level/sum+.5;rgba[p+1]=foam/sum+.5;
        rgba[p+2]=a/sum+.5;rgba[p+3]=b/sum+.5;
        ring[k]=layer+1;changed=true;
      }
      if(!changed)break;
    }
  }
  // RGB and alpha encode metres of elevation, foam, and two velocities.
  // Leave 55 mm of clearance under dry sand for the renderer's micro-ripples.
  function pack(){
    for(let k=0,p=0;k<N;k++,p+=4){
      const wet=h[k]>.003;
      ring[k]=wet?1:0;
      const y=wet?h[k]+bed[k]:sand[k]-.055;
      rgba[p]=max(0,min(255,128+127.5*y));
      rgba[p+1]=wet?min(255,255*froth[k]):0;
      rgba[p+2]=128+31.875*u[k];
      rgba[p+3]=128+31.875*v[k];
    }
    extendWaterline();
    texture.needsUpdate=true;
  }
  pack();
  // Fixed steps keep the wave Courant number bounded across frame rates.
  const fixed=mobile?1/30:1/60;
  let pending=0;
  function advance(dt){
    if(!(dt>0))return;
    pending+=min(.1,dt);
    if(pending<fixed)return;
    while(pending>=fixed){step(fixed);pending-=fixed}
    pack();
  }
  function height(x,d){
    // Match hardware bilinear filtering, including the half-texel offset.
    const s=max(0,min(W-1.00001,(x+32)/dx-.5));
    const t=max(0,min(H-1.00001,(d-shore(x)+8)/dx-.5));
    const i=floor(s),j=floor(t),p=4*(i+j*W),q=p+4*W;
    const a=rgba[p]+(s-i)*(rgba[p+4]-rgba[p]);
    const b=rgba[q]+(s-i)*(rgba[q+4]-rgba[q]);
    return (a+(t-j)*(b-a))/127.5-1;
  }
  return {texture,advance,height,dispose(){texture.dispose()}};
};
