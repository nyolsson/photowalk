// All dimensions in millimetres. Positive Z points out through the open RF mount.
window.buildFoyerR5 = function (b) {
  'use strict';
  const pi = Math.PI, tau = 2 * pi, {cos,sin} = Math;
  const shell = '#303137', seam = {color:'#07070a',finish:'matte'}, rim = '#404146', ink = '#edeef1';
  const grip = {color:'#29292d',finish:'leather'};
  const rubber = {color:'#202024',finish:'rubber'};
  const black = {color:'#111116',finish:'matte'};
  const metal = color => ({color,finish:'metal'});
  const glass = color => ({color,finish:'glass'});
  const enamel = {color:'#12131b',finish:'gloss'};
  const silver = metal('#c0bdba'), steel = metal('#77787e'), smoke = metal('#3a3b42');
  const lensX = 18.3, lensY = 44.4;
  const count = (n,f) => Array.from({length:n},(_,i)=>f(i));
  // The same casting at two sampling densities. Keep the profile endpoints,
  // control locations and decals fixed even on the small floor reflection.
  const compact=b.mesh.compact;
  const grid=(fine,coarse,point)=>{
    const n=compact?coarse:fine;
    return count(n+1,i=>point(i/n));
  };
  const mix = (a,b,t)=>a+(b-a)*t;
  const smooth = (a,b,t)=>{
    const f=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return f*f*(3-2*f);
  };
  const diff = (a,c) => [a[0]-c[0],a[1]-c[1],a[2]-c[2]];
  function normal([x,y,z],[u,v,w]) {
    const a = y*w-z*v, c = z*u-x*w, d = x*v-y*u, k = Math.hypot(a,c,d);
    return [a/k,c/k,d/k];
  }

  // Sample curved patches once per vertex. Keep the derivative across the
  // wrap on closed forms, including the eyecup and scalloped command wheel.
  function patch(m,paint,rows,closed=false,normals) {
    const mat=m.mesh.material(paint), n=rows[0].length;
    let previous;
    rows.forEach((row,j)=>{
      const up=rows[j+1]||row, down=rows[j-1]||row;
      // Use distance around the leather. The closed handgrip has negative
      // U, the rear thumb pad positive U, and the flat fascia zero.
      let u=paint===grip?(closed?1:row[0][0]):0;
      const ids=row.map((p,i)=>{
        const right=row[i+1]||(closed?row[0]:p), left=row[i-1]||(closed?row[n-1]:p);
        if(paint===grip&&i)u+=Math.hypot(p[0]-left[0],p[2]-left[2]);
        return m.vertex(p,normals?.get(p) || normal(diff(right,left),diff(up[i],down[i])),mat,closed?-u:u);
      });
      if(j)for(let i=0;i<(closed?n:n-1);i++){
        const k=(i+1)%n;
        m.mesh.triangle(previous[i],previous[k],ids[k]);
        m.mesh.triangle(previous[i],ids[k],ids[i]);
      }
      previous=ids;
    });
  }

  // A stack of horizontal cross-sections. Keep normals continuous around the
  // corners and along the taper, but split them at panel joints and end faces.
  function loft(m, rings, paint, {bottom=true,top=true,frontCut=false,back=paint}={}) {
    const n = rings[0].length, last = rings.length-1;
    // Most shells have one finish. Share the smooth vertices between all
    // neighbouring triangles, keeping the two-tone chassis seams separate.
    const shared=!frontCut && back===paint;
    const mat=m.mesh.material(paint);
    const rows = rings.map((row,l)=>row.map((p,i)=>{
      const dir=normal(diff(rings[Math.min(l+1,last)][i],rings[Math.max(0,l-1)][i]),
        diff(row[(i+1)%n],row[(i+n-1)%n]));
      return shared?m.vertex(p,dir,mat):dir;
    }));
    for (let l=1;l<=last;l++) {
      const a = rings[l-1], c = rings[l], u = rows[l-1], v = rows[l];
      for (let i=0;i<n;i++) {
        const j = (i+1)%n;
        if(shared){
          m.mesh.triangle(u[i],v[i],v[j]);
          m.mesh.triangle(u[i],v[j],u[j]);
          continue;
        }
        if (frontCut && a[i][2]===18 && a[j][2]===18) continue;
        const surface=frontCut && Math.min(a[i][2],a[j][2])>7 ? grip : a[i][2]+a[j][2]<0 ? back : paint;
        m.tri(a[i],c[i],c[j],surface,u[i],v[i],v[j]);
        m.tri(a[i],c[j],a[j],surface,u[i],v[j],u[j]);
      }
    }
    for (const [row,up] of [[bottom && rings[0],false],[top && rings[last],true]]) {
      if (!row) continue;
      const mid = up && Array.isArray(top) ? top : [0,1,2].map(k=>row.reduce((acc,p)=>acc+p[k],0)/n);
      for (let i=0;i<n;i++) {
        const j = (i+1)%n;
        m.tri(mid,row[up?j:i],row[up?i:j],paint);
      }
    }
  }
  function section(y,x1,x2,z1,z2,r,steps=5) {
    const corners = [[x2-r,z1+r],[x2-r,z2-r],[x1+r,z2-r],[x1+r,z1+r]];
    return corners.flatMap(([x,z],i)=>count(steps+1,j=>{
      const t=(i-1+j/steps)*pi/2;
      return [x+r*cos(t),y,z+r*sin(t)];
    }));
  }
  // Silhouettes with wide corner radii and a separate narrow edge bevel.
  function plate(m,x,y,z,w,h,d,r,paint,e=.25,steps=Math.max(4,Math.ceil(r*1.65))) {
    if(compact)steps=Math.max(2,Math.ceil(steps/3));
    const f = m.group([x,y,z],[pi/2,0,0]);
    const row = (t,a)=>section(t,-w/2+a,w/2-a,-h/2+a,h/2-a,r-a,steps);
    const bevel=e<.5?1:compact?2:5;
    loft(f,[row(-d,0),...count(bevel+1,i=>{
      const t=pi*.5*i/bevel;
      return row(e*(sin(t)-1),e*(1-cos(t)));
    })],paint,{bottom:false});
  }
  function wheel(m,x,y,z,profile,paint,steps=24) {
    if(compact)steps=Math.max(8,Math.ceil(steps/3));
    m.group([x,y,z],[pi/2,0,0]).lathe(profile,paint,steps);
  }
  // Smooth the shoulder of each moulded control across its profile.
  // Stop at the inner rim, where the flat cap has a separate normal.
  function roundedFace(m,profile,paint,steps,cap=true){
    const n=compact?Math.max(8,Math.ceil(steps/3)):steps;
    patch(m,paint,profile.map(([z,r])=>count(n,i=>circle(tau*i/n,r,z))),true);
    const [z,r]=profile.at(-1);
    if(cap)wheel(m,0,0,z,[[0,r],[0,0]],paint,steps);
  }
  function button(m,x,y,z,r,paint=shell,h=1,steps=16) {
    wheel(m,x,y,z,[[-1.4,r+.47],[.02,r+.47],[.17,r+.31],[.17,r-.21]],seam,steps);
    roundedFace(m.group([x,y,z]),[[.03,r-.08],[h*.53,r-.08],[h*.79,r-.22],[h*.94,r-.56],
      [h,r*.53],[h*1.03,r*.25]],paint,Math.max(36,steps));
  }

  // Profiled mouldings whose corners and long edges have different radii.
  // Follow the perimeter clockwise when looking at the face.
  function mould(m,x,y,z,path,layers,capX) {
    const f=m.group([x,y,z],[pi/2,0,0]);
    const edge=path.flatMap(([u,v],i)=>{
      const a=path[(i+path.length-1)%path.length], c=path[(i+1)%path.length];
      return count(4,k=>{
        const s=k/4, l=(1-s)**2/2, r=s*s/2;
        return [l*a[0]+(1-l-r)*u+r*c[0],l*a[1]+(1-l-r)*v+r*c[1]];
      });
    });
    const row=(d,s)=>edge.map(([u,v])=>[s*u,d,-s*v]);
    let last=row(-2,1);
    layers.forEach(([d,s,paint],i)=>{
      const next=row(d,s);
      const cap=capX===undefined?true:[capX*s,d,0];
      loft(f,[last,next],paint,{bottom:false,top:i===layers.length-1&&cap});
      last=next;
    });
  }

  // Chassis and inset floor. The long front edge is closed around an actual
  // hole, so the sensor and interior baffles sit behind the mount by 20 mm.
  const face = b.group([lensX,lensY,0]);
  const bore = 25.8;
  const corners = [[-58.4,2.6],[58.4,2.6],[58.4,70.4],[-58.4,70.4]];
  const circle = (a,r,z)=>[r*cos(a),r*sin(a),z];
  corners.forEach(([x,y],i)=>{
    const [u,v] = corners[(i+1)%4];
    const a = Math.atan2(y-lensY,x-lensX), end = Math.atan2(v-lensY,u-lensX);
    const span = (end-a+tau)%tau, n = Math.ceil(96*span/tau);
    const outer = t=>{
      const theta = a+span*t;
      const r = x===u ? (x-lensX)/cos(theta) : (y-lensY)/sin(theta);
      return circle(theta,r,18);
    };
    const inner = t=>circle(a+span*t,bore,18);
    for (let k=0;k<n;k++) {
      const s = k/n, t = (k+1)/n;
      face.tri(outer(s),outer(t),inner(t),grip);
      face.tri(outer(s),inner(t),inner(s),grip);
    }
  });

  // Continue the fine joint up to the return at the rear of each strap
  // eye. Keep the rest of the magnesium side wall uninterrupted.
  for(const sign of [-1,1]){
    const cheek=b.group([sign*68.91,0,0],[0,sign*pi/2,0]);
    const join=[[-12.65,71.79],[-12.6,71.07],[-12.53,70.84],[-12.41,70.68],
      [-12.19,70.56],[-11.98,70.53],[7.5,70.53]];
    const sides=join.map(([z,y],j)=>{
      const [a,c]=join[j-1]||join[j],[d,e]=join[j+1]||join[j];
      const r=(j<2?.057:.1)/Math.hypot(d-a,e-c);
      return [sign*(e-c)*r,(d-a)*r];
    });
    patch(cheek,seam,[sign,-sign].map(k=>join.map(([z,y],i)=>
      [-sign*z+k*sides[i][0],y+k*sides[i][1],0])));
  }

  // Handgrip. Its curved finger channel narrows just below the shutter lip.
  function handle(y,s=1,neck=0,shift=0) {
    const path=[[-68.9,0],[-67,-6],[-63,-10],[-49,-10],[-41,-3],[-40,10],
      [-35.34-neck,17],[-38.87-neck,18.75],[-39.2-neck,24],[-39.7-neck,33],[-40.7-neck,38.2],
      [-42-neck,41.5],[-44-neck,43.1],[-48-neck*.5,43.85],[-53,44],[-57,43.55],[-61.6,42.25],
      [-65.3,39.1],[-67.8,34.6],[-68.62,28.5],[-68.9,21],[-68.9,11]];
    // Blend the grip into the front panel and keep the shutter lip on
    // this same curve, all the way around the heel of the hand.
    return path.flatMap(([x,z],i)=>{
      const a=path[(i+path.length-1)%path.length], c=path[(i+1)%path.length];
      const n=i<5?1:5;
      return count(n,j=>{
        const t=j/n,l=(1-t)**2/2,r=t*t/2;
        const u=-54+(x+54+l*(a[0]-x)+r*(c[0]-x))*s;
        const v=16.48+(z-17+l*(a[1]-z)+r*(c[1]-z))*s+shift;
        // The inside wall of the shutter flares into the shoulder at its
        // foot, then draws back toward the release as it rounds the nose.
        const flare=smooth(0,6,-neck)*smooth(-47,-36,u);
        const corner=smooth(0,6,-neck)*smooth(52,67,-u)*smooth(22,38,v);
        return [u+flare*.209*(29.4-Math.max(17,v)),y,v-1.84*corner];
      });
    });
  }
  loft(b,[handle(.29,.87),handle(.4,.95),handle(1.8,.994),handle(2.3)],rubber,{top:false});
  // Roll the rubber into the card-door seam. The hollow under the shutter
  // scoops back into the finger side, leaving the palm side gently convex.
  const gripEdge=3.05, receiverX=-51.3, receiverY=38;
  function palm(y,s,neck){
    const row=handle(y,s,neck);
    const edge=Math.min(y-2.3,70.4-y), rise=smooth(0,.8,edge);
    const start=gripEdge+bend(edge,3.1);
    const width=68.9+rise*(.45+.19*smooth(3,28,y)*(1-smooth(47,70,y)));
    const scoop=4.9*smooth(40,57.6,y)*(1-smooth(57.6,69.85,y));
    for(const p of row){
      if(p[0]<-67&&p[2]>0)p[0]=mix(p[0],-width,1-smooth(14,32,p[2]));
      p[2]-=scoop*smooth(23,43.4,p[2]);
    }
    // The last two points of handle() return behind the exposed edge.
    row.splice(-2);
    row.splice(0,1,[-width,y,start+.66],[-width+.04,y,start+.38],
      [-width+.17,y,start+.17],[-width+.39,y,start+.04],[-68.38,y,start]);
    // Sink the leather around the receiver so its glass and retaining
    // lip sit below the surrounding grip. Only refine the front arc.
    const loop=[...row.slice(8),...row.slice(0,8)].reverse();
    return loop.flatMap(([x,,z],i)=>{
      if(i<36||i>51)return [[x,y,z]];
      const [u,,v]=loop[i+1];
      const samples=compact?2:4;
      return count(samples,k=>{
        const a=mix(x,u,k/samples), d=Math.hypot(a-receiverX,y-receiverY);
        const seat=42.82-.01*(a-receiverX)-.02*(y-receiverY);
        return [a,y,mix(seat,mix(z,v,k/samples),smooth(3.22,3.86,d))];
      });
    });
  }
  patch(b,grip,[
    ...[2.3,2.45,2.65,3,3.55,4.4,5.4,16,32].map(y=>palm(y)),
    ...grid(40,10,t=>palm(33+10*t,1-.003*t,.52*t)),
    palm(44,.997,.52),palm(48,.995,.78),palm(52,.992,1.01),
    palm(55,.991,1.15),palm(57.6,.99,1.31),palm(59,.989,1.4),palm(61,.988,1.47),
    palm(62,.988,1.45),palm(63,.989,1.31),palm(64,.99,.92),palm(65,.991,.1),palm(66,.995,-1.26),
    palm(67,.998,-2.8),palm(67.7,1,-3.8),palm(68.5,1,-4.8),palm(69.2,1,-5.46),
    palm(69.68,1,-5.79),palm(70.08,1,-5.94),palm(70.28,1,-5.99),palm(70.4,1,-6)
  ],true);
  const lip=handle(70.66,1,-6);
  loft(b,[handle(70.4,1,-6),lip],seam,{bottom:false});

  // Inside the Lens uses one continuous casting from the card door to the
  // shutter. Its top LCD and mode dial sit on the same inclined plane.
  const tilt=.084;
  function deck(x,z){
    const u=x-39.5, fall=.109*(u+Math.hypot(u,6));
    // A swept shoulder runs from the movie switch to the strap socket.
    // The M-Fn button and finger wheel sit on the higher, forward land.
    const ridge=14.83-.015*(x+44)**2;
    const land=smooth(-32,-40,x)*(1-smooth(59,68,-x));
    return 84.8-tilt*Math.max(0,-x-5.4)-fall
      +.94*smooth(10,23,z)-.019*Math.max(0,z-25)**2
      +.97*land*smooth(ridge-2.38,ridge+2.02,z)*(1-smooth(26,36,z));
  }
  function bend(d,r){return r-Math.sqrt(Math.max(0,r*r-Math.max(0,r-d)**2))}
  // Thumb clearance either side of the main dial, feathered out before
  // the M-Fn button. Keep the rim of the actual slot on the deck plane.
  function clearance(x,z){
    const u=Math.abs(x+50.46), v=z-22.91;
    const edge=Math.hypot(Math.max(0,u-3.02),Math.max(0,Math.abs(v)-3.65));
    return (v>0?.52:.63)*smooth(1.66,3.78,Math.abs(v))*(1-smooth(.1,3.78,edge));
  }
  // Use the exact shutter outline, including the near-vertical return
  // above the hand. A chord across it leaves a ledge above the rubber.
  const shutterEdge=lip.filter(([x,,z])=>z>15&&(x<=-58.4||z>18)).reverse().map(([x,,z])=>[x,z]);
  const join=shutterEdge.findIndex(([x])=>x>-58.4);
  const [xa,za]=shutterEdge[join-1], [xb,zb]=shutterEdge[join];
  shutterEdge.splice(join,0,[-58.4,mix(za,zb,(-58.4-xa)/(xb-xa))]);
  // Sample both port-side corners by angle from sole to shoulder.
  // Equal X intervals would leave a long chord at the side tangent.
  const portArc=grid(32,14,t=>[58.4+10.5*sin(t*pi/2),7.5+10.5*cos(t*pi/2)]);
  const outline=[
    ...shutterEdge,[-29.47,18.1],[-29.08,18],
    ...grid(78,32,t=>[mix(-28.52,58.4,t),18]),
    ...portArc.slice(1)
  ];
  // One fillet measured perpendicular to the whole shutter curve.
  const edgePath=[[-68.9,0],...outline.slice(0,shutterEdge.length+7)];
  const roll=edgePath.slice(1).map(([u,v],i)=>{
    const [x,z]=edgePath[i],a=u-x,c=v-z;
    return [x,z,a,c,1/(a*a+c*c)];
  });
  function lipDistance(x,z){
    let d=100;
    for(const [u,v,a,c,s] of roll){
      const t=Math.max(0,Math.min(1,((x-u)*a+(z-v)*c)*s));
      d=Math.min(d,(x-u-a*t)**2+(z-v-c*t)**2);
    }
    return Math.sqrt(d);
  }
  const front=outline.flatMap(([x,z],i)=>{
    const [u,v]=outline[i+1]||[x,z];
    const spacing=compact?2.75:x> -35&&x< -28?.139:x< -35||x>57?.45:1.15;
    const n=x>=58.4?1:Math.max(1,Math.ceil((u-x)/spacing));
    return count(n,j=>[mix(x,u,j/n),mix(z,v,j/n)]);
  });
  const shoulder=[1.82,1.1,.995,.52,.21,.05,0], steps=36;
  const lugZ=-2.24, bed=71.64, lugEnd=31, crownNormals=new Map();
  const badgeBase=70.90, badgeSlope=.59;
  const softMin=(a,b,r)=>Math.min(a,b)-Math.max(0,r-Math.abs(a-b))**2/(4*r);
  const extent=d=>9.55+2.75*smooth(0,2.6,d);
  // Incline the release into the grip and blend its seat back into the
  // magnesium before the outside edge. The mounting plane is shared.
  const releaseX=-46.75,releaseZ=36.52;
  const seatY=(x,z)=>78.34+.209*(x-releaseX)-.93*(z-releaseZ);
  function casting(x,z,f){
    const side=Math.max(0,68.9-Math.abs(x)), back=-24.2+bend(side,10.5);
    const gripRoll=(1-smooth(-29.1,-26,x))*smooth(8,14,z);
    const round=Math.hypot(bend(side,7),bend(f-z,6.8));
    const distance=gripRoll?lipDistance(x,z):f-z;
    const fillet=gripRoll?bend(distance,6.8)*(1-.48*smooth(20,40,z)):0;
    const rounding=Math.hypot(mix(round,fillet,gripRoll),bend(z-back,6.4));
    let y=Math.max(71.2,deck(x,z)-rounding-clearance(x,z));
    // Overhead, the front break line sweeps back from the finder on
    // both wings. Roll the inclined face into the deck above the badges.
    const wing=smooth(-35.6,-28,x)*(1-smooth(24,32,x));
    if(wing && z>5){
      const reach=3.72+.186*(-x-5);
      const span=Math.max(3,reach), t=Math.max(0,1-distance/span);
      const drop=(t<.31?t*t/.62:t-.155)/.845;
      const crest=deck(x,Math.min(z,18-span));
      y=mix(y,mix(crest,70.72,drop),wing*smooth(5,8,z)*(1-smooth(16,32,z)));
    }
    // A straight land for the printed name. Let the roundover begin
    // outside the letters, then meet the deck with a tangent fillet.
    if(x>24 && z>5){
      const inset=bend(side,10.5), d=Math.max(0,18-inset-z);
      const slope=mix(.235,badgeSlope,smooth(34,49,x));
      const toe=softMin(inset+.16*slope,.81,.35);
      const rise=d+toe-Math.max(0,Math.sqrt(toe)-Math.sqrt(d))**2;
      const face=badgeBase-.16+rise/slope;
      const roof=deck(x,z)-bend(side,7);
      y=mix(y,softMin(face,roof,3.2),smooth(24,32,x)*smooth(5,7.5,z));
    }
    if(z>28 && x< -35){
      const d=Math.hypot(x-releaseX,1.32*(z-releaseZ));
      y=mix(seatY(x,z),y,smooth(5.5,10.2,d));
    }
    // Ease the lip into the open end without dipping below the flat bed.
    const edge=1-smooth(9.6,13,Math.abs(z-lugZ)), sill=bed+.14;
    return mix(y,sill+Math.max(0,y-sill)*smooth(0,.88,side),edge);
  }
  // Keep the joint a fixed distance from the back. Leave a rectangular
  // opening in each wing for a separate, contour-following strip.
  const crown=count(steps+shoulder.length,j=>front.map(([x,f])=>{
    const side=Math.max(0,68.9-Math.abs(x)), back=-24.2+bend(side,10.5);
    const t=.5-.5*cos(pi*j/steps);
    let z;
    if(j<steps){
      // Keep each row aligned through the wheel and both swept shoulders.
      // Change spacing gradually in the corner beside the LCD.
      const start=mix(13,7,smooth(-40,-27,x)), end=lugEnd;
      const hi=lugZ+extent(side), lo=lugZ-extent(side);
      const at=k=>.5-.5*cos(pi*k/steps);
      z=j<start?mix(f,hi,t/at(start)):j>end?mix(lo,back+shoulder[0],(t-at(end))/(1-at(end)))
        :mix(hi,lo,(j-start)/(end-start));
    }else z=back+shoulder[j-steps];
    return [x,casting(x,z,f),z];
  }));
  const left=front.findIndex(([x])=>x>=-58.401),right=front.findLastIndex(([x])=>x<=58.401);
  // The shallow returns beside the strap plates must still roll down
  // to the wall. A height clamp here leaves an inward-facing shelf.
  const heel=crown.at(-1);
  heel.forEach(([x,y,z],i)=>{
    const run=-13.7-z, w=1-smooth(1.6,4.8,run);
    if(w){
      // Continue the black joint from the sill. The two shoulders rise
      // at different rates under the power switch and mode dial.
      const joint=bed+.14+run*(x<0?.52+.051*run:.225+.074*run);
      const lip=joint+.032*run*run;
      const start=crown[lugEnd][i];
      for(let j=lugEnd+1;j<=steps;j++){
        const p=crown[j][i], t=(start[2]-p[2])/(start[2]-crown[steps][i][2]);
        p[1]=mix(p[1],mix(start[1],lip,t*(2-t)),w);
      }
      crown[steps+1][i][1]=mix(crown[steps+1][i][1],joint,w);
      const width=shoulder[1]-shoulder[2];
      crown[steps+2][i][1]=mix(crown[steps+2][i][1],joint-width,w);
      heel[i][1]=mix(y,71.36,w);
    }
    // A quarter ellipse below the joint gives a vertical wall tangent.
    const blend=1-smooth(.3,2,68.9-Math.abs(x));
    for(let j=steps+3;blend && j<crown.length-1;j++){
      const p=crown[j][i], t=(p[2]-z)/shoulder[2];
      p[1]=mix(p[1],mix(heel[i][1],crown[steps+2][i][1],Math.sqrt(t*(2-t))),blend);
    }
  });
  // Match the rear arcs to the crown, including the grip's uneven spacing.
  const bodyRow=(y,i=0)=>{
    const scale=(10.5-i)/10.5;
    const rear=([x,,z])=>[mix(Math.sign(x)*58.4,x,scale),y,mix(-13.7,z,scale)];
    return [...heel.slice(right).map(rear),
      ...portArc.slice().reverse().map(([x,z])=>[mix(58.4,x,scale),y,mix(7.5,z,scale)]),
      ...section(y,-68.9+i,68.9-i,-24.2+i,18-i,10.5-i,7).slice(16,24),
      ...heel.slice(0,left+1).map(rear)];
  };
  loft(b,[bodyRow(.37,3.5),bodyRow(.55,1.5),bodyRow(2.35,.25),bodyRow(2.6)],rubber,{bottom:false,top:false});
  loft(b,[bodyRow(2.6),bodyRow(70.4)],shell,{frontCut:true,bottom:false,top:false});
  loft(b,[bodyRow(70.4),bodyRow(70.66)],seam,{bottom:false,back:shell});
  const wallNormal=([x,,z])=>[Math.sign(x)*Math.max(0,Math.abs(x)-58.4)/10.5,0,
    (z-Math.max(-13.7,Math.min(7.5,z)))/10.5];
  function deckNormal([x,,z],i){
    // The first samples on the rolled side can be microns apart. Keep
    // both derivative samples inside the lip or the normal flips upward.
    const e=x< -28&&z>8?Math.min(.04,.35*lipDistance(x,z)):.04;
    const f=front[i][1],slope=(front[i+1][1]-front[i-1][1])/(front[i+1][0]-front[i-1][0]);
    const dy=casting(x+e,z,f+slope*e)-casting(x-e,z,f-slope*e);
    return normal([2*e,dy,0],[0,casting(x,z-e,f)-casting(x,z+e,f),-2*e]);
  }
  // Split strips must share the tangent of the original casting at each join.
  crown.forEach((row,j)=>row.forEach((p,i)=>{
    const [x,,z]=p;
    const rearReturn=j>lugEnd && Math.abs(x)>=67.7;
    if(row===heel||(!j&&x>=32)){
      crownNormals.set(p,wallNormal(p));
    }else if((!i||i===front.length-1)&&j>=steps+2){
      crownNormals.set(p,[Math.sign(x),0,0]);
    }else if(!i && z>=10.5){
      crownNormals.set(p,[-1,0,0]);
    }else if(!j && i && i<front.length-1 && x< -26){
      crownNormals.set(p,normal(diff(row[i+1],row[i-1]),[0,1,0]));
    }else if(!compact && j && j<steps && !rearReturn && (x< -31||x>54||z>7) && i && i<front.length-1){
      crownNormals.set(p,deckNormal(p,i));
    }else if(i===left || i===right || j===13 || j===7 || j===lugEnd){
      const dx=diff(row[i+1]||p,row[i-1]||p);
      const dz=diff((crown[j+1]||row)[i],(crown[j-1]||row)[i]);
      crownNormals.set(p,normal(dx,dz));
    }
  }));
  // The narrow highlights at the shoulder and finger wheel follow the
  // casting, not a coarse chord between neighbouring rows. Align samples
  // on both sides of each join, tapering back to the strap openings.
  function strip(start,end,lo,hi){
    const rows=[];
    for(let j=start;j<=end;j++){
      rows.push(crown[j].slice(lo,hi+1));
      if(j===end||j<2||j>=13)continue;
      const n=compact?2:j<4?3:5;
      for(let k=1;k<n;k++)rows.push(count(hi-lo+1,h=>{
        const i=lo+h,[x,y,a]=crown[j][i],[,v,c]=crown[j+1][i];
        const z=mix(a,c,k/n),side=!i||i===front.length-1||i===right&&j>=7;
        const p=[x,side?mix(y,v,k/n):casting(x,z,front[i][1]),z];
        if(!side && !compact)crownNormals.set(p,deckNormal(p,i));
        else if(!i&&z>=10.5)crownNormals.set(p,[-1,0,0]);
        return p;
      }));
    }
    patch(b,shell,rows,false,crownNormals);
  }
  strip(0,steps+1,left,right);

  // Sweep a rounded U around each strap plate. Every row follows the
  // complete lip, so no diagonal triangles cut across the highlight.
  function socket(sign,limit,start){
    const end=lugEnd, last=front.length-1, edge=sign<0?0:last;
    const span=Math.abs(limit-edge), col=i=>edge-sign*i;
    const row=j=>count(span+1,i=>crown[j][col(i)]);
    const a=Math.min(edge,limit),c=Math.max(edge,limit);
    strip(0,start,a,c);
    strip(end,steps+1,a,c);
    const across=end-start;
    const outer=[...row(start),...count(across-1,i=>crown[start+i+1][limit]),...row(end).reverse()];
    const straight=front.slice(a,c+1).filter(([x])=>68.9-Math.abs(x)<4).length;
    const middle=across-8, arc=span-straight+4;
    const height=(x,z)=>casting(x,z,x<0?20.48:18-bend(68.9-x,10.5));
    const profile=grid(24,8,t=>{
      const r=4.25+2.15*t;
      const h=t*t*t*(10+t*(6*t-15));
      function point(d,z){
        const x=sign*(68.9-d);
        // Run out into the rounded edge of the casting at either end.
        const u=lugZ+z*mix((8.85+.60*t)/(5.32+r),1,smooth(0,2.6,d));
        return [x,mix(bed,height(x,u),h),u];
      }
      function corner(s){
        const lead=count(straight,i=>point(68.9-Math.abs(front[col(i)][0]),s*(5.32+r)));
        return [...lead,...count(arc,i=>{
          const angle=pi*.5*i/arc;
          return point(4+r*sin(angle),s*(5.32+r*cos(angle)));
        })];
      }
      return [...corner(1),...count(middle+1,i=>point(4+r,mix(5.32,-5.32,i/middle))),...corner(-1).reverse()];
    });
    // Return to the deck along its curve, including the rounded corners.
    const rim=profile.at(-1);
    for(let k=1;k<5;k++)profile.push(rim.map((p,i)=>{
      const x=mix(p[0],outer[i][0],k/5),z=mix(p[2],outer[i][2],k/5);
      return [x,height(x,z),z];
    }));
    profile.push(outer);
    for(const p of profile[0])crownNormals.set(p,[0,1,0]);
    for(const p of rim){
      const [x,,z]=p,e=.001;
      crownNormals.set(p,normal([2*e,height(x+e,z)-height(x-e,z),0],[0,height(x,z-e)-height(x,z+e),-2*e]));
    }
    // Continue the level floor beneath the mounting hardware.
    const floor=profile[0], centre=[sign*65,bed,lugZ];
    for(let i=1;i<floor.length;i++){
      const p=floor[i-1],q=floor[i];
      b.tri(centre,sign<0?p:q,sign<0?q:p,shell);
    }
    b.tri(centre,sign<0?floor.at(-1):floor[0],sign<0?floor[0]:floor.at(-1),shell);
    patch(b,shell,sign<0?profile.slice().reverse():profile,false,crownNormals);
    return [...crown.slice(1,start).map(r=>r[edge]),...profile.slice().reverse().map(r=>r[0]),
      ...profile.map(r=>r.at(-1)),...crown.slice(end+1,-1).map(r=>r[edge])];
  }
  const sideL=socket(-1,left,13),sideR=socket(1,right,7);
  patch(b,seam,crown.slice(steps+1,steps+3));
  patch(b,shell,crown.slice(steps+2),false,crownNormals);
  const perimeter=[...crown[0],...sideR,...heel.slice().reverse(),...sideL.reverse()];
  const baseEdge=perimeter.map(([x,,z])=>[x,70.66,z]);
  const wallNormals=new Map();
  for(const p of [...perimeter,...baseEdge])if(p[2]<=-13.7||p[0]>=32)wallNormals.set(p,wallNormal(p));
  patch(b,shell,[baseEdge,perimeter],true,wallNormals);

  const shutter = b.group([releaseX,seatY(releaseX,releaseZ)-.17,releaseZ],[.747,-.09,.124]);
  shutter.lathe([[-2.45,6.18],[-.11,6.16],[.21,5.98],[.37,5.74],[.42,5.12]],shell,48);
  shutter.lathe([[-.48,5.26],[.49,5.27],[.51,4.7]],seam,48);
  roundedFace(shutter.group([0,0,0],[-pi/2,0,0]),[[.35,4.89],[.85,4.93],[1.07,4.9],
    [1.28,4.76],[1.44,4.56],[1.54,4.22],[1.61,3.26],[1.66,1.12]],enamel,56);
  const receiver=b.group([receiverX,receiverY,43.04],[.02,.01,0]);
  wheel(receiver,0,0,0,[[-.26,3.58],[.02,3.58],[.04,3.46],[.04,3.37],[0,3.31],[-.14,3.31]],rubber,64);
  wheel(receiver,0,0,0,[[-.16,3.34],[-.07,3.34],[-.04,3.27],[-.04,0]],glass('#232129'),64);
  button(b,-18.2,14.8,18,6.21,shell,1.32,36);
  button(b,-18.2,14.8,19.23,4.58,shell,1.08,32);

  // Base plate. Bridge the rounded chassis to the open socket, sharing
  // the long edges between the two nearest fans of the inner circle.
  const base=b.group([0,0,0],[pi/2,0,0]);
  const sole=bodyRow(.37,3.5), tripod=base.group([lensX,0,0]);
  const spoke=([x,,z])=>Math.round(48*Math.atan2(z,x-lensX)/tau);
  const hole=i=>[lensX+3.8*cos(tau*i/48),.37,3.8*sin(tau*i/48)];
  sole.forEach((p,i)=>{
    const q=sole[(i+1)%sole.length], a=spoke(p), n=(spoke(q)-a+48)%48, mid=Math.floor(n/2);
    b.tri(p,q,hole(a+mid),rubber);
    for(let j=0;j<n;j++)b.tri(j<mid?p:q,hole(a+j+1),hole(a+j),rubber);
  });
  // Turned shoulder and a quarter-inch thread at 20 turns per inch.
  wheel(tripod,0,0,0,[[-.58,5.24],[-.15,5.24],[-.15,4.64]],seam,48);
  wheel(tripod,0,0,0,[[-.42,4.92],[-.08,4.77],[-.08,3.46],[-.39,3.17]],silver,48);
  wheel(tripod,0,0,0,[[-.39,3.17],[-7.3,3.17],[-7.3,0]],seam,48);
  const flank=(r,d)=>count(145,i=>circle(tau*i/32,r,-.39-d-1.27*i/32));
  const crest=flank(2.61,.47);
  patch(tripod,steel,[flank(3.2,0),crest]);
  patch(tripod,smoke,[crest,flank(3.2,1.04)]);
  for(let i=0;i<13;i++){
    const z=5.96-i*1.72;
    const stop=Math.sqrt(Math.max(0,5.9**2-z*z));
    const end=Math.abs(z-3.14)<2.1?10.52:13.17;
    for(const [a,c] of stop?[[-end,-stop],[stop,end]]:[[-end,end]])
      plate(tripod,(a+c)/2,z,0,c-a,1.12,.46,.51,rubber,.2,2);
  }
  for(const z of [-13,8]){
    plate(base,59.3,z,-.22,7.73,4.15,.52,1.15,seam,.1);
    plate(base,59.3,z,0,7.24,3.72,.4,.98,rubber,.21);
  }
  for(const [x,z] of [[-22.7,-.48],[54.6,-2.9]]){
    wheel(base,x,z,0,[[-.41,1.88],[-.18,1.74],[-.18,1.56],[-.31,1.37]],shell,20);
    wheel(base,x,z,-.31,[[0,1.38],[0,0]],seam,20);
  }
  for(const [x,z] of [[-18.11,3.14],[5.31,3.14],[30.92,3.14],[54.1,1.69],
    [-9.18,-19.08],[18.12,-19.08],[54.1,-19.08]]){
    const screw=base.group([x,z,0],[0,0,x]);
    wheel(screw,0,0,0,[[-.46,1.56],[-.2,1.46],[-.2,0]],seam,16);
    wheel(screw,0,0,0,[[-.24,1.16],[-.12,.96],[-.12,0]],smoke,16);
    for(const [w,h] of [[1.64,.36],[.36,1.64]])screw.box([0,0,-.12],[w,h,.08],0,seam);
  }

  // The battery cover steps round the hinge. Signed radii let its two
  // inside corners grow as the outline pulls away from the reveal.
  const doorEdge=[[-56,25,9.1,2],[-43.8,31.6,2.5,1],[-40.3,4.1,-1,2],
    [-27.7,2,1.1,1],[-27.7,-15.85,1.1,0],[-38.1,-17.85,-.9,1],
    [-40.3,-18.95,1.3,0],[-58.9,-13.95,6.3,-1]];
  const door=(y,inset)=>doorEdge.flatMap(([x,z,r,a])=>{
    const s=Math.sign(r), radius=Math.abs(r)-s*inset, n=r>5?8:3;
    return count(n+1,j=>{
      const t=(a-s*j/n)*pi/2;
      return [x+radius*cos(t),y,z+radius*sin(t)];
    });
  }).reverse();
  // The fan centre sits behind the hinge return.
  loft(b,[door(.21,.06),door(.54,0)],seam,{bottom:false,top:false});
  loft(b,[door(.21,.49),door(.21,.06)],seam,{bottom:false,top:false});
  loft(b,[door(.12,.71),door(.21,.49)],rubber,{bottom:false,top:false});
  const cover=door(.12,.71);
  cover.forEach((p,i)=>b.tri([-52,.12,-7],p,cover[(i+1)%cover.length],rubber));
  plate(base,-28.65,-6.96,-.085,1.76,15.27,.36,.65,seam,.04);
  for(const z of [-11.9,-6.96,-2.02])plate(base,-28.65,z,-.02,1.22,4.4,.28,.4,shell,.08,2);
  plate(base,-57,9.18,-.084,5.2,15.37,.41,2.44,seam,.08);
  plate(base,-57,11.64,-.035,4.17,8.7,.26,1.94,shell,.2);
  for(let i=0;i<5;i++)base.box([-57,9.85+i*.89,-.04],[3.34,.38,.08],0,rim);
  base.group([-50.36,9.18,-.08],[0,0,pi/2]).label([0,0,0],20,2.65,c=>{
    c.font='bold 2.77px Arial';c.textBaseline='middle';
    c.beginPath();c.moveTo(.24,1.32);c.lineTo(2.21,.22);c.lineTo(2.21,2.43);c.closePath();
    for(const color of ['#56575b','#101014']){
      c.fillStyle=color;c.fill();c.fillText('BATT. OPEN',3,1.54,16.8);c.translate(0,-.19);
    }
  },0,1.7);

  // Read the underside markings from the front of the camera.
  const tag=base.group([-6.64,-6.88,0],[0,0,pi]);
  plate(tag,0,0,-.26,19.22,16.72,.45,1.2,seam,.09);
  plate(tag,0,0,-.18,18.55,16.12,.42,.98,black,.07);
  tag.label([0,0,-.14],17.34,14.98,(c,w,h)=>{
    c.save();c.translate(.24,.45);window.paintFoyerCanon(c,11.77,2.2);c.restore();
    c.fillStyle=ink;c.textBaseline='middle';
    c.font='bold 2.21px Arial';c.fillText('DS126836',.24,4.44,10.85);
    c.fillText('9.0V',12.31,4.44,4.82);
    c.font='1.95px Arial';c.fillText('CANON INC.',.24,6.86);
    c.fillText('MADE IN JAPAN',.24,9.11,16.84);
    c.fillStyle='#eeeadd';c.fillRect(0,h-3.98,w,3.98);
    c.fillStyle=black.color;c.font='bold 2.63px monospace';c.textAlign='center';
    c.fillText('02202106591',w/2,h-1.81,w-.91);
  },0,2.25);
  base.group([41.06,-10.14,-.31],[0,0,pi]).label([0,0,0],17,8.4,c=>{
    for(const color of ['#505156','#101014']){
      c.fillStyle=c.strokeStyle=color;c.lineWidth=1.05;
      for(const x of [3.8,9.02]){
        c.beginPath();c.arc(x,4.04,2.77,1.26,tau-1.26);c.stroke();
      }
      c.fillRect(6.32,3.52,2.75,1.05);
      c.lineWidth=.34;
      c.stroke(new Path2D('M11.8 2h4.5m-4-.1.52 4.52h2.47l.52-4.52M13 1.8v-.7h2v.7M11.5 1l5 5.9m0-5.9-5 5.9'));
      c.fillRect(11.83,7.34,4.37,.66);c.translate(0,-.18);
    }
  },0,1.55);

  // Front edge of the viewfinder housing and the curved overhang of the brow.
  const hood = b.group([lensX,0,0]);
  function brow(y,x,z1,z2,r,nose,tuck=0) {
    const steps=compact?7:16, half=compact?6:12;
    const row=section(y,-x,x,z1,z2,r,steps);
    row.splice(2*(steps+1),0,...count(2*half-1,i=>[(x-r)*(half-1-i)/half,y,z2]));
    return row.map(([a,h,c])=>{
      const front=smooth(1,z2-r,c);
      const tail=.1*(1-smooth(75.5,84,h))*(1-smooth(-24,-15,c));
      const arch=1.19*smooth(75.5,79,h)*(1-smooth(90,95.65,h));
      return [a*(1-tail-front*tuck/x),h,c+front*(arch-(nose+arch*.92)*(a/x)**2)];
    });
  }
  // The front of the finder flares out over the mount, then rolls back
  // into a shallower radius at the hot shoe. Keep the eyepiece seat fixed.
  loft(hood,[brow(75.5,24.3,-31,21.26,5.8,2.52,6.1),
    brow(78.7,24.05,-31.4,23.12,5.8,2.68,4.12),
    brow(80.3,23.9,-31.5,23.04,5.7,2.9,2.52),
    brow(83,22.9,-31.6,22.36,5.35,3.19,.32),
    brow(84.5,22.3,-31.54,21.68,5.31,3.06),
    brow(87.1,21.64,-31.3,20.43,5.46,2.88),
    brow(90.1,20.64,-31,18.98,5.63,2.65),
    brow(91.8,19.94,-30.8,18.01,5.72,2.47),
    brow(93.15,19.28,-30.62,16.98,5.85,2.18),
    brow(94.2,18.54,-30.3,15.7,5.94,1.92),
    brow(95,17.65,-29.87,14.26,5.86,1.61),
    brow(95.5,16.71,-29.23,12.65,5.68,1.27),
    brow(95.65,15.73,-28.6,11.4,5.39,1.04)],shell);
  const forehead = hood.group([0,87.35,21.65],[-.451,0,0]);
  forehead.label([0,0,0],25.45,5.22,window.paintFoyerCanon,67);

  // RF interface. The return of each ring faces into the lens cavity.
  mould(b,lensX,8,18,[[-16,-5.5],[-14,-5.5],[-10,6.5],[10,6.5],[14,-5.5],[16,-5.5]],
    [[.18,1,seam],[.32,.966,shell]]);
  // The barrel projects beyond the front leather. Carry the contacts,
  // throat and sensor with the flange to retain the optical spacing.
  const projection=2.25, mount=face.group([0,0,projection]);
  const ring = (profile,paint,n=128)=>wheel(mount,0,0,0,profile,paint,n);
  ring([[17.5-projection,34.1],[16.46,34.61],[17.13,34.78],[19.55,34.78],[20.65,34.76],[21.22,34.15],[21.22,25.7]],rubber);
  ring([[20.82,34.53],[21.7,34.49],[22.2,34],[22.24,33.12]],silver);
  ring([[22.06,33.53],[22.48,33.47],[22.48,32.61]],seam);
  ring([[22.38,32.94],[23.16,32.88],[23.51,32.59],[23.6,32.34],[23.6,27.46],
    [23.55,27.29],[23.15,27.02],[21.6,27.02]],silver);
  ring([[23.55,32.17],[23.64,32.1],[23.64,32.02],[23.55,31.95]],steel);
  ring([[22.9,27.02],[22.98,26.35],[22.6,25.82],[18,25.66]],metal('#545359'));
  ring([[19,25.68],[16.4,25.5],[15.95,24.33],[12.2,24.12],[11.78,23.86],[4.09,23.74],[3.2,22.62],[3.2,0]],black);
  function arc(a1,a2,r1,r2,z1,z2,paint,n=16) {
    const row = a=>[[r1,z1],[r1,z2],[r2,z2],[r2,z1]].map(([r,z])=>circle(a*pi/180,r,z));
    for (let i=0;i<n;i++) {
      const p = row(a1+(a2-a1)*i/n), q = row(a1+(a2-a1)*(i+1)/n);
      for (let j=0;j<3;j++) {
        mount.tri(p[j],p[j+1],q[j+1],paint);
        mount.tri(p[j],q[j+1],q[j],paint);
      }
      if (!i) {
        mount.tri(p[0],p[3],p[2],paint);
        mount.tri(p[0],p[2],p[1],paint);
      }
      if (i===n-1) {
        mount.tri(q[0],q[1],q[2],paint);
        mount.tri(q[0],q[2],q[3],paint);
      }
    }
  }
  for (const [a,c] of [[-48,20],[45,107],[138,199],[226,260]]) {
    arc(a,c,24.55,26.5,20.1,22.85,smoke);
    arc(a,c,24.53,25.08,22.81,23.03,steel);
  }
  arc(228,312,20.4,24.3,8,15.88,rubber,24);
  arc(229,311,20.1,20.95,14,16.12,rim,24);
  for (let i=0;i<12;i++) {
    const [x,y] = circle((237+6*i)*pi/180,22.4,0);
    wheel(mount,x,y,15.7,[[0,.79],[.29,.79],[.39,.66],[.39,0]],seam,10);
    wheel(mount,x,y,16,[[0,.56],[1.47,.56],[1.75,.36],[1.8,0]],metal('#e3bb71'),10);
  }
  for (const a of [51,129,213,270,327]) {
    const screw = mount.group(circle(a*pi/180,30,23.62),[0,0,a]);
    wheel(screw,0,0,0,[[-.1,1.84],[.08,1.76],[.08,1.43],[.015,0]],smoke,18);
    wheel(screw,0,0,0,[[.025,1.39],[.15,1.31],[.27,.93],[.27,0]],silver,18);
    for (const [w,h] of [[1.77,.37],[.37,1.77]]) screw.box([0,0,.28],[w,h,.095],.04,black,1);
  }
  wheel(mount,30,0,23.48,[[0,1.36],[.21,1.3],[.21,0]],seam,18);
  wheel(mount,30,0,23.62,[[0,1.13],[.2,1.1],[.26,0]],steel,18);
  plate(mount,0,30.02,23.8,1.54,3.56,.32,.73,smoke,.1);
  plate(mount,0,30.02,23.95,1.19,3.12,.23,.54,'#cb1421',.09);

  // The outer filter catches a cooler reflection than the silicon below it.
  plate(mount,0,0,3.42,40.2,28.1,1.45,.85,seam);
  plate(mount,0,0,3.54,38.35,26.35,.38,.35,metal('#254643'),.09);
  plate(mount,0,0,3.62,37.8,25.7,.38,.28,{color:'#13424a',finish:'filter'},.09);
  plate(mount,0,0,3.68,36,24,.32,.24,{color:'#063338',finish:'sensor'},.07);

  // Lens release paddle, remote terminal cover, model plate and AF illuminator.
  mould(b,55.6,44.6,18,[[-8,9.7],[4.9,6.94],[8.4,4.8],[8.4,0],[8.4,-4.8],[4.9,-6.94],[-8,-9.7]],
    [[.91,1,seam],[1.43,.945,rim],[1.49,.89,black],[1.56,.81,seam],[2.67,.785,shell],[2.89,.693,shell]]);
  mould(b,47.28,10.23,18,[[-10.7,-7.4],[-10.7,0],[-8.2,1.8],[-1,7.65],[4,8.45],[10.42,5.02],[10.42,-7.4]],
    [[.62,1,seam],[.95,.938,black],[1.55,.887,rubber],[1.88,.76,rubber]]);
  wheel(b,49,10.1,19.41,[[0,5.06],[.58,4.74],[.79,4.17],[.89,0]],rubber);
  mould(b,53.58,66.49,18,[[-10,3.87],[9.7,3.87],[8.64,-2.2],[6,-4.1],[-10,-4.1]],
    [[.24,1,seam],[.45,.946,shell]]);
  // Both marks share a centreline. Keep the whole word on one plane
  // parallel to the land, with just enough clearance for the paint.
  b.text([55.2,66.38,18.54],6.53,4.1,'R5',ink,'500 128px Arial',0,3);
  const badgeY=74.08;
  const badge=b.group([55.2,badgeY,18-(badgeY-badgeBase)*badgeSlope],[-Math.atan(badgeSlope),0,0]);
  badge.text([0,0,.042],10.86,4.06,'EOS',ink,'500 128px Arial',0,4);
  // Seat the lamp on the opposite shoulder.
  function wingDepth(x,y){
    const f=x>58.4?18-bend(68.9-x,10.5):18;
    let a=6,c=f;
    for(let i=0;i<16;i++){
      const z=(a+c)/2;
      if(casting(x,z,f)>y)a=z;else c=z;
    }
    return (a+c)/2;
  }
  function onWing(x,y){
    const yaw=Math.atan(wingDepth(x-.5,y)-wingDepth(x+.5,y));
    const pitch=Math.atan((wingDepth(x,y+.5)-wingDepth(x,y-.5))*cos(yaw));
    return b.group([x,y,wingDepth(x,y)+.09],[0,yaw,0]).group([0,0,0],[pitch,0,0]);
  }
  const lamp = onWing(-19.4,77.8);
  wheel(lamp,0,0,0,[[-1.5,2.63],[.26,2.63],[.37,2.4],[.38,0]],seam);
  wheel(lamp,0,0,.24,[[0,2.31],[.3,2.29],[.49,1.89],[.64,0]],glass('#89887d'));
  for (const r of [.67,1.07,1.47,1.87]) {
    const d=.88-r*.084;
    wheel(lamp,0,0,d,[[0,r+.1],[.07,r],[.03,r-.15]],glass('#b5b3a6'),22);
  }
  plate(onWing(-10.42,80.04),0,0,.05,1.72,.83,1.6,.39,seam,.13);

  // Rear coordinates as seen by the photographer. The display is folded in.
  const rear = b.group([0,0,0],[0,pi,0]);
  plate(rear,-18.8,30.24,24.92,84.8,60.1,4.65,2.36,seam);
  plate(rear,-18.8,30.14,27.27,82.96,59.51,3.42,2.08,shell,.63);
  plate(rear,-17.34,29.95,27.43,76.79,56.02,.44,1.42,black,.11);
  plate(rear,-17.34,29.95,27.63,76.12,55.38,.44,1.19,{finish:'lcd',color:'#202329'},.09);
  rear.group([-64.03,30,22.68]).lathe([[-28,0],[-28,3.16],[-26.5,4.11],[26.5,4.11],[28,3.02],[28,0]],rubber,20);
  rear.group([-64.03,30,22.68]).lathe([[-11.68,4.1],[-11.38,4.54],[11.38,4.54],[11.68,4.1]],shell,20);
  for(const y of [18.1,41.9]){
    rear.group([-64.03,y,22.68]).lathe([[-.44,4.09],[-.35,4.18],[.35,4.18],[.44,4.09]],seam,24);
  }

  // Deep rubber eyecup built in successive rings, including its interior wall.
  const evf = rear.group([-lensX,76.9,0]);
  plate(evf,0,.2,33.6,45.45,30.78,12.1,8.11,shell,1.1,20);
  plate(evf,0,-.21,36.11,44.7,30.01,4.05,8.66,seam,.52,20);
  // The reel's eyecup narrows toward the roof, then rolls away at the bottom
  // centre to clear the eye sensor. Sweep a superellipse through that lip.
  const signed=(x,p)=>Math.sign(x)*Math.abs(x)**p;
  const cupSteps=compact?64:144;
  const cupRow=([d,w,h])=>count(cupSteps,i=>{
    const t=tau*i/cupSteps, v=signed(sin(t),.61), x=w*signed(cos(t),.65)*(1-.097*Math.max(v,0));
    const cut=smooth(.37,.76,-v)*(1-smooth(11.8,15.2,Math.abs(x)));
    const depth=d-Math.max(0,d-38.14)*cut;
    return [x,h*v-.2,depth-1.27*(1-(x/w)**2)*smooth(38,44,d)];
  });
  patch(evf,rubber,[[34.9,20.8,14.42],[35.82,22.32,15.02],[37.25,22.8,15.27],
    [39.18,22.65,15.13],[41.59,21.92,14.96],[43.37,20.7,14.61],[44,19.28,14.01],
    [43.76,17.54,13.26],[42.7,16.46,12.72],[40.35,15.78,12.19],[36,15.1,11.87]].map(cupRow),true);
  plate(evf,0,-.98,38.23,26,26.76,2.55,3.25,'#222328',.21);
  plate(evf,0,1.84,38.36,21.6,16.1,.85,3.01,seam,.08);
  plate(evf,0,1.84,38.54,21.13,15.67,.65,2.91,'#45232f',.21);
  plate(evf,0,1.84,38.62,19.66,14.31,.55,2.29,black,.08);
  // Convex, coated ocular over the dark OLED. Match the radius and clear
  // opening of Source - R5/optics.js. Round the corners before bending.
  patch(evf,{finish:'ocular',color:'#08050e'},count(17,j=>{
    const y=(j-8)*6.97/8, w=9.61-bend(6.97-Math.abs(y),2.12);
    return count(23,i=>{
      const x=(i-11)*w/11;
      return [x,1.84+y,38.95-.00199*(x*x+y*y)];
    });
  }));
  plate(evf,0,-10.22,38.35,10.78,5.05,.59,.94,seam,.1);
  plate(evf,0,-10.22,38.41,10.24,4.54,.52,.64,black,.06);
  evf.group([22.42,-1.9,33.01],[0,0,-pi/2]).lathe([[-1,4.11],[.8,4.11],[1.2,3.65],[1.2,0]],
    {color:'#222226',finish:'rubber',ribs:22},20);

  // SD/CFexpress door, thumb grip, rear joystick and radial command dial.
  // The raised pad wraps the Q button and then the thumb wheel. Register
  // the pad to the reel's 750 px rear view, receding into the door at right.
  patch(rear,grip,grid(104,44,t=>{
    const v=mix(633,251,.5-.5*cos(pi*t));
    const corner=bend(Math.min(v-251,633-v),11);
    const start=568+49*smooth(345,386,v)+48*smooth(367,487,v)
      +29*(1-smooth(263,295,v))-18*smooth(505,622,v)+corner;
    const end=689-56*(1-smooth(263,307,v))+80*smooth(587,614,v)-corner;
    return grid(28,12,s=>{
      const u=.5-.5*cos(pi*s), x=(mix(start,end,u)-375)*.185;
      const edge=smooth(0,1.85,Math.min(u,1-u)*(end-start)*.185)
        *smooth(0,2,Math.min(633-v,v-251)*.18);
      const r=10.41+edge*(.81+1.22*smooth(0,.69,u))*(1-.68*smooth(573,605,v));
      const arc=Math.max(0,x-58.4)/10.5;
      return [Math.min(x,58.4)+r*sin(arc),(645-v)*.18,13.7+r*cos(arc)];
    });
  }));
  // Wrap the closed card door over the same 10.5 mm radius as the body.
  const arcLength=10.5*pi/2, span=arcLength+13.7+gripEdge-.16;
  function cardDoor(inset,height,finish){
    const half=23.93-inset, radius=1.48-inset;
    const rows=grid(52,24,t=>{
      const v=-half*cos(pi*t), corner=bend(half-Math.abs(v),radius);
      const edge=inset+corner;
      return grid(48,20,s=>{
        const u=.5-.5*cos(pi*s), arc=mix(edge,span-edge,u)-.38;
        const bevel=smooth(0,.56,Math.min(half-Math.abs(v),Math.min(u,1-u)*(span-2*edge)));
        const z=arc-arcLength-13.7;
        // Scoop the finger recess into the door itself. Leave a narrow
        // reveal at the slide and a radiused lip at the opposite end.
        const dx=Math.max(0,-z-11.9), dy=Math.max(0,Math.abs(v)-9.08);
        const pocket=1-smooth(1.68,3.34,Math.hypot(dx,dy));
        const r=10.5+(inset?mix(.06,height-.62*pocket,bevel):height);
        const angle=Math.min(pi/2,Math.max(0,arc/10.5));
        return [58.4+Math.min(0,arc)+r*sin(angle),34.47+v,
          13.7+r*cos(angle)-Math.max(0,arc-arcLength)];
      });
    });
    patch(rear,finish,rows);
  }
  cardDoor(0,.08,seam);
  cardDoor(.22,.82,shell);
  const slide=b.group([-68.9,34.47,0],[0,-pi/2,0]);
  plate(slide,-1.94,0,.43,9.06,23.4,.42,.77,seam,.18);
  plate(slide,-1.84,0,.89,8.51,22.86,.64,.64,grip,.31);
  for(let i=0;i<9;i++){
    const x=i%2?-11.93:-9.72;
    wheel(slide,x,(i-4)*1.49,.17,[[0,.68],[.18,.58],[.29,.4],[.33,0]],rim,18);
  }
  const marking=slide.group([-16.74,0,.51],[0,-.27,0]).group([0,0,0],[0,0,-pi/2]);
  marking.text([1.24,0,0],15.67,1.63,'CARD OPEN','#a3a2a0','bold 10px Arial');
  marking.label([-8.15,0,0],2.4,1.54,(c,w,h)=>{
    c.fillStyle='#a3a2a0';c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w/2,h);c.fill();
  });
  mould(rear,49.46,12.43,24.21,[[-1.58,0],[1.15,2.76],[1.15,-2.76]],[[.26,1,seam],[.34,.83,glass('#434b50')]]);
  const stick = rear.group([21.66,69.36,24.2]);
  roundedFace(stick,[[-.18,9.57],[.06,9.22],[.32,8.54],[.93,7.78],[2.42,7.04],
    [2.99,6.49],[3.21,6.06],[3.26,5.75],[3.15,5.38],[2.59,5],[2.04,4.82]],shell,56,false);
  wheel(stick,0,0,2.05,[[0,4.97],[.59,4.84],[.6,0]],seam,40);
  roundedFace(stick,[[2.46,4.26],[3.87,4.23],[4.42,4.05],[4.67,3.76],[4.8,3.34],
    [4.59,2.96],[4.43,2.63],[4.37,1.84]],rubber,40);
  for(const angle of [-pi/4,pi/4]){
    const lattice=stick.group([0,0,4.52],[0,0,angle]);
    for(let i=-3;i<=3;i++){
      const y=i*.71, w=Math.sqrt(2.78**2-y*y);
      lattice.box([0,y,.12*(y/2.78)**2],[2*w,.23,.26],.1,shell,1);
    }
  }
  const dial = rear.group([38.54,25.2,24.05]);
  wheel(dial,0,0,0,[[0,12.14],[.46,11.94],[.47,0]],seam,72);
  const ribs=[[11.32,.3],[11.32,1.44,.16],[11.11,2.18,.11,.14],[10.74,2.75,.08,.48],
    [9.63,3.12,0,.54],[8.34,3.21,0,.32],[7.41,3.01,0,.06],[6.67,2.74],[5.56,2.37],[4.81,2.26],[4,1.57]];
  const dialSteps=compact?96:288;
  patch(dial,shell,ribs.map(([r,z,dr=0,dz=0])=>count(dialSteps,i=>{
    const a=tau*i/dialSteps, tooth=(.5+.5*cos(48*a))**2;
    return circle(a,r+dr*tooth,z+dz*tooth);
  })),true);
  button(dial,0,0,2.13,3.96,shell,1.42,36);
  dial.text([0,0,3.66],4.16,2.26,'SET',ink,'10px Arial');
  const blue = '#79caef';
  const key = (x,y,name,color=ink,w=4.9)=>{
    const r=x>50?2.74:3.02;
    const outer=x>58.4;
    const seat=rear.group([x,y,24.22-bend(68.9-x,10.5)],[0,outer?.25:0,0]);
    wheel(seat,0,0,0,[[-1.4,r+.38],[.03,r+.38],[.13,r+.26],[.13,r-.24]],seam,32);
    roundedFace(seat,[[.03,r-.07],[.42,r-.07],[.72,r-.16],[.89,r-.33],
      [.99,r-.61],[1.03,r*.53]],shell,32);
    if (name) seat.text([0,0,1.1],w,1.92,name,color,'10px Arial');
  };
  key(-57.22,66.63,'RATE',blue);
  key(-48.04,66.63,'MENU');
  const mic=rear.group([-61.7,63.17,24.32-bend(7.2,10.5)],[0,-.32,0]);
  mic.label([0,0,0],2.83,3.96,(c,w,h)=>{
    c.lineWidth=.27;c.strokeStyle=blue;
    c.beginPath();c.roundRect(.79,.31,1.25,2.11,.6);c.stroke();
    c.beginPath();c.arc(w/2,1.77,1.12,0,pi);c.moveTo(w/2,2.89);c.lineTo(w/2,3.62);
    c.moveTo(.62,3.62);c.lineTo(2.21,3.62);c.stroke();
  },10.5);
  key(29.38,45.86,'INFO');
  key(40.65,45.25,'Q',ink,1.76);
  key(29.38,56.51);
  key(34.22,6.84);
  key(43.61,6.84);
  rear.label([40.65,45.25,25.32],3.5,3.5,ctx=>{
    ctx.lineWidth=.31;
    ctx.strokeStyle=ink;
    ctx.strokeRect(.36,.36,2.78,2.78);
  });
  rear.label([29.38,56.51,25.32],3.82,3.82,ctx=>{
    ctx.lineWidth=.32;
    ctx.strokeStyle=ink;
    ctx.beginPath();
    ctx.arc(1.54,1.54,1.15,0,tau);
    ctx.moveTo(2.33,2.33);
    ctx.lineTo(3.38,3.38);
    ctx.stroke();
  });
  rear.label([34.22,6.84,25.32],3.87,3.19,ctx=>{
    ctx.lineWidth=.31;
    ctx.strokeStyle=blue;
    ctx.strokeRect(.44,.44,2.99,2.31);
    ctx.beginPath();
    ctx.moveTo(1.35,.95);
    ctx.lineTo(2.58,1.6);
    ctx.lineTo(1.35,2.25);
    ctx.closePath();
    ctx.stroke();
  });
  rear.label([43.61,6.84,25.32],3.65,3.88,ctx=>{
    ctx.lineWidth=.31;
    ctx.fillStyle=ctx.strokeStyle=blue;
    ctx.strokeRect(.92,1.23,1.81,2.12);
    ctx.fillRect(.46,.52,2.73,.37);
    ctx.fillRect(1.36,.11,.93,.37);
  });
  // Follow the pitch of the deck. The outer AF point selector also
  // turns around the corner of the card door. Draw the symbols explicitly
  // so their size and alignment don't depend on Unicode font fallback.
  key(36,69.35);
  key(52.88,68.68);
  key(60.98,67.49);
  const shoulderLabel=(x,y,pitch)=>rear.group([x,y,24.32-bend(68.9-x,10.5)],
    [pitch,x>58.4?.25:0,-Math.atan(tilt)]);
  shoulderLabel(35,75.1,-.025).text([0,0,0],6.22,1.34,'AF-ON',ink,'bold 10px Arial');
  shoulderLabel(52.4,74.12,-.06).label([0,0,0],2.91,1.97,(c,w,h)=>{
    c.strokeStyle=ink;c.lineWidth=.28;c.lineCap='round';c.beginPath();
    for(const a of [0,pi/3,-pi/3]){
      const dx=(w/2-.18)*cos(a),dy=(h/2-.06)*sin(a);
      c.moveTo(w/2-dx,h/2-dy);c.lineTo(w/2+dx,h/2+dy);
    }
    c.stroke();
  },0,2);
  shoulderLabel(60.77,73.98,-.08).label([0,0,0],3.69,1.94,(c,w,h)=>{
    c.strokeStyle=c.fillStyle=ink;c.lineWidth=.24;c.strokeRect(.15,.15,w-.3,h-.3);
    for(const x of [-1,1])for(const y of [-1,1])c.fillRect(w/2+x*.31-.19,h/2+y*.29-.19,.38,.38);
  },10.5,2);

  // Top deck viewed from the back, local +Z is up. Hot shoe rails are
  // separated from the spring plate to catch a narrow specular highlight.
  const top = b.group([0,0,0],[-pi/2,pi,0]);
  // The socket has a bowed front and clipped rear corners. Set the floor
  // nearly flush with the prism housing, leaving space under each rail.
  const shoe = top.group([-lensX,-10.09,95.5]);
  const socketEdge=[[-12.49,9.4],[-12.29,12.61],[-10.75,13.36],[0,14.69],
    [10.75,13.36],[12.29,12.61],[12.49,9.4],[12.49,-9.45],[12.29,-10.46],
    [8.89,-13.73],[7.43,-14.29],[-7.43,-14.29],[-8.89,-13.73],[-12.29,-10.46],[-12.49,-9.45]];
  mould(shoe,0,0,0,socketEdge,[[.4,1,seam],[.56,.987,shell],[.57,.95,shell],
    [.32,.927,seam],[.31,.91,black]]);
  plate(shoe,0,.54,.44,22.27,19.62,.38,.73,seam,.09);
  plate(shoe,0,-9.81,.56,6.66,2.95,.28,.24,shell,.08);
  plate(shoe,0,.68,.53,20.48,18.35,.17,.51,steel,.07);
  // The round sync contact flows into the black insulator between the
  // two folded spring plates. The locking pin sits ahead of the contact.
  plate(shoe,0,-3.93,.62,6.7,9.16,.27,.33,black,.09);
  wheel(shoe,0,1,.48,[[0,4.07],[.2,4],[.21,0]],seam,48);
  wheel(shoe,0,1,.65,[[0,2.28],[.12,2.14],[.21,1.89],[.23,0]],silver,40);
  wheel(shoe,0,7.06,.5,[[0,1.54],[.18,1.47],[.18,1.26]],silver,32);
  wheel(shoe,0,7.06,.52,[[0,1.3],[.06,1.21],[.06,0]],seam,32);
  for(const s of [-1,1]){
    plate(shoe,s*6.93,-7.72,.72,6.91,1.63,.32,.22,steel,.08);
    // Plastic cheeks cradle the curled steel edges, open at the back.
    plate(shoe,s*11.07,.58,1.92,1.79,19.37,2.14,.83,shell,.54);
    plate(shoe,s*5.07,-.02,.65,3.3,17.02,.26,.26,steel,.07);
    shoe.box([s*10.18,1.03,1.35],[.92,17.29,2.14],.23,steel,4);
    shoe.box([s*8.43,1.19,2.13],[3.98,16.91,.64],.26,silver,4);
    shoe.box([s*6.38,1.17,1.67],[.3,16.35,.67],.14,smoke,3);
    for(const y of [-2.91,-6.37]){
      const x=s*1.88;
      wheel(shoe,x,y,.6,[[0,1.31],[.17,1.23],[.22,1.08],[.22,0]],seam,24);
      wheel(shoe,x,y,.79,[[0,1],[.19,.96],[.27,.79],[.29,0]],steel,24);
    }
  }

  // Top status display, with exposure scale and battery readout.
  function onDeck(x,z){
    const slope=(deck(-x-1,z)-deck(-x+1,z))*.5;
    const pitch=(deck(-x,z+1)-deck(-x,z-1))*.5;
    return top.group([x,z,deck(-x,z)],[Math.atan(pitch),-Math.atan(slope),0]);
  }
  const lcd = onDeck(19.66,-2.7);
  plate(lcd,0,0,.53,24.31,23.72,1.49,1.55,seam);
  plate(lcd,0,0,.68,23.65,23.07,.83,1.31,shell);
  plate(lcd,0,0,.81,20.14,20.64,.38,.55,glass('#454d5b'),.13);
  lcd.label([0,0,.87],18.64,18.55,(ctx,w,h)=>{
    ctx.fillStyle=ctx.strokeStyle='#d9dfe6';
    ctx.textBaseline='top';
    ctx.font='bold 4.4px Arial';
    ctx.fillText('M',.55,.44);
    ctx.font='3.9px Arial';
    ctx.fillText('8000',9.77,.76,8.63);
    ctx.font='2.12px Arial';
    ctx.fillText('−3   2   1   0   1   2   +3',.35,9.38,w-.7);
    for (let i=0;i<=18;i++) ctx.fillRect(1+i*.93,11.81,.17,i%3?.44:.88);
    ctx.fillRect(9.2,12.96,.35,1);
    ctx.fillText('ISO',6.55,14.28,3.32);
    ctx.font='2.84px Arial';
    ctx.fillText('51200',10.51,14.46,7.95);
    ctx.lineWidth=.17;
    ctx.strokeRect(.52,5.83,2.89,1.21);
    for (let i=0;i<3;i++) ctx.fillRect(.79+i*.87,6.05,.59,.76);
    ctx.fillRect(3.49,6.24,.27,.49);
    for(const r of [.44,.88,1.32]){
      ctx.beginPath();ctx.arc(3.86,17.61,r,-2.39,-.75);ctx.stroke();
    }
    ctx.beginPath();ctx.moveTo(.44,16.1);ctx.lineTo(1.65,17.24);
    ctx.lineTo(1.04,17.87);ctx.lineTo(1.04,15.48);ctx.lineTo(1.65,16.1);
    ctx.lineTo(.44,17.24);ctx.stroke();
  });
  const mode = onDeck(45.22,-11.3);
  wheel(mode,0,0,0,[[-3.9,10.22],[-.16,10.1],[.23,9.74],[.27,0]],black,64);
  wheel(mode,0,0,0,[[-1.2,9.04],[2.05,9.04]],{color:'#303038',finish:'knurl',ribs:62},80);
  wheel(mode,0,0,0,[[2.05,9.04],[2.38,8.78],[2.46,8.31],[2.44,7.91],[2.13,5.34],[1.56,4.48],[1.54,0]],shell,80);
  button(mode,0,0,1.53,4.4,enamel,1.26,24);
  mode.text([0,0,2.87],6.13,2.17,'MODE',ink,'10px Arial');
  const power = onDeck(-50.1,-12.56);
  wheel(power,0,0,0,[[-2.5,6.7],[.36,6.69],[.55,6.32],[.55,0]],seam,32);
  wheel(power,0,0,0,[[-1.3,6.1],[1.98,6.1]],{color:'#2b2b31',finish:'rubber',ribs:56},64);
  wheel(power,0,0,0,[[1.98,6.1],[2.55,5.76],[2.63,5.27],[2.63,0]],shell,64);
  power.box([0,2.68,2.7],[.74,5.52,.22],.08,ink,1);
  power.text([-.86,8.34,.1],8.18,1.91,'ON  OFF',ink,'10px Arial');
  for (const [x,y] of [[0,1.36],[1.36,0],[0,-1.36],[-1.36,0]]) {
    wheel(power,x+2.55,y+17.24,-.42,[[0,.47],[.5,.47],[.5,0]],seam,12);
  }
  power.label([-4.2,15.68,.11],4.84,2.18,(c,w,h)=>{
    c.strokeStyle=ink;c.lineWidth=.24;
    c.beginPath();c.arc(w/2,h/2,.83,0,tau);c.stroke();c.fillStyle=ink;c.fillRect(0,h/2-.11,w,.22);
  });

  const film = onDeck(39.38,11.26);
  wheel(film,0,0,0,[[-2.7,5.21],[.28,5.13],[.62,4.58],[.87,4.05],[.93,0]],shell,36);
  button(film,0,0,.93,2.81,shell,.91,24);
  wheel(film,0,0,1.8,[[0,1.16],[.1,1.16],[.1,0]],'#d4272a',16);
  const lock=onDeck(51.42,6.31), light=onDeck(35.94,2.48);
  button(lock,0,0,0,2.8,shell,.83,24);
  lock.text([1.81,-5.05,.1],5.96,1.82,'LOCK',ink,'10px Arial');
  button(light,0,0,0,2.43,shell,.93,24);
  light.text([4.83,1.39,.1],2.23,2.25,'☼');
  // Main dial. A narrow opening exposes the upper arc of a diamond-cut
  // drum. Stagger the crests half a tooth on alternating rows.
  const finger = onDeck(50.46,22.91);
  plate(finger,0,0,.14,16,4.37,1.53,.85,seam,.12);
  const drum=finger.group([0,0,-8.04]), teeth=54;
  const tread=[[-2.02,9.78],[-1.99,10.31],[-1.89,10.55],[-1.72,10.63],
    ...count(9,i=>[(i-4)*.39,10.65]),[1.72,10.63],[1.89,10.55],[1.99,10.31],[2.02,9.78]];
  patch(drum,rubber,tread.map(([y,r],j)=>count(89,i=>{
    const a=(i-44)*tau/(teeth*4);
    const tooth=(j%2?1:0)*cos(i*pi/2+(j-5)*pi/2);
    const radius=r+(j>3&&j<13?.22*tooth:0);
    return [radius*sin(a),y,radius*cos(a)];
  })));
  for(const s of [-1,1]){
    const cap=drum.group([0,2*s,0],[-s*pi/2,0,0]);
    wheel(cap,0,0,0,[[-.21,10.12],[.02,9.91],[.02,0]],black,80);
  }
  const multi = onDeck(41.57,29.36);
  button(multi,0,0,0,2.34,shell,.96,24);
  // Follow the roll leading into the shutter seat across the entire legend.
  const legend=multi.group([5.91,0,0]);
  legend.vertex=(p,n,mat,u,v)=>{
    const [x,,z]=legend.point(p);
    const f=front.find(([u])=>u>=x)[1];
    return b.vertex([x,casting(x,z,f)+.12,z],legend.vector(n),mat,u,v);
  };
  legend.text([0,0,0],5.32,1.77,'M-Fn',ink,'10px Arial',12);

  // Connector side. The textured surround rolls into both faces of the
  // body. The front flap has a waist and the HDMI door stops above the heel.
  const side = b.group([68.9,0,0],[0,pi/2,0]);
  // Return the side panel to the LCD at the two ends of the hinge.
  for(const [bottom,topY] of [[.98,18.04],[42,70.29]]){
    patch(side,shell,grid(20,10,t=>{
      const y=mix(bottom,topY,.5-.5*cos(pi*t));
      const end=Math.min(y-bottom,topY-y);
      const heel=bend(y,6.4), shoulder=bend(70.29-y,9.5);
      const width=26.43-heel-.73*shoulder;
      return grid(27,14,s=>{
        const x=mix(11.3,width,.5-.5*cos(pi*s));
        const drop=bend(width-x,4.28)+bend(end,1.13);
        return [x,y,.87*smooth(11.3,18.3,x)-drop-.52*heel-.36*shoulder];
      });
    }));
  }
  // Share the corner radius of the casting beneath the flaps.
  const portRows=grid(56,28,v=>{
    const y=36-33.5*cos(pi*v), edge=Math.min(y-2.5,69.5-y);
    const waist=3.98*smooth(32,41.16,y)*(1-smooth(44.02,54,y));
    const a=-17.85+waist+bend(edge,9.4), c=19.28-bend(edge,7.5)-9.12*smooth(65.6,69.5,y);
    return grid(44,22,u=>{
      const x=mix(a,c,.5-.5*cos(pi*u));
      const roll=bend(8.9-Math.max(0,-x-10.6,x-16.34),8.9);
      const t=smooth(0,2.18,Math.min(edge,x-a,c-x));
      return [x,y,-roll+mix(-.34,1.27,t)];
    });
  });
  patch(side,{...grip},portRows);
  // Separate gasket, rubber flap and narrow fingernail pull.
  const audio=[[-7.88,12],[-7.8,17.1],[-5.2,20.6],[-.8,20.6],[7.94,20.6],
    [7.94,19.9],[7.94,-5.8],[5.76,-6.1],[5.76,-7.32],[5.76,-20.75],
    [4.95,-20.75],[-7.88,-20.75],[-7.88,-11.82],[-7.15,-10.29],
    [-3.95,-6.99],[-3.31,-3.13],[-3.76,1.11],[-5.18,3.64],[-7.88,7.22]];
  const flap=[[1.33,1,seam],[1.42,.985,seam],[1.58,.964,rubber],[1.67,.938,rubber]];
  // Keep the cap fan inside the inward curve of the audio flap.
  mould(side,-7.61,45.25,0,audio,flap,3.55);
  mould(side,-8.64,16.21,0,[[-6.68,4],[-6.68,8.3],[-5.6,8.34],[6.54,8.34],
    [6.83,7.7],[6.83,-7.83],[5.9,-7.86],[-.7,-7.86],[-4.8,-6.4],[-6.68,-3.19]],flap);
  plate(side,8.46,44.27,1.37,15.52,44.78,2,1.84,seam,.13);
  plate(side,8.46,44.54,1.69,14.96,43.77,1.7,1.65,rubber,.31);
  plate(side,8.46,60.13,1.71,14.82,.23,.14,.1,seam,.04);
  plate(side,8.46,23.61,1.72,14.53,2.14,.52,.38,black,.19);
  for(const [y,h] of [[33.08,12.32],[14.04,10.1]]){
    plate(side,-.66,y,1.34,2.32,h,1.56,.94,seam,.16);
    plate(side,-.49,y,1.42,1.53,h-1.04,.45,.63,black,.22);
  }
  // Moulded port marks, drawn as paths so the USB forks, ear pads and
  // flash arrow are identical on mobile and desktop.
  const stamp='#101014';
  side.text([-7.15,55.16,1.71],5.57,1.87,'MIC',stamp);
  side.text([8.49,37.44,1.73],9.63,1.83,'HDMI',stamp,'italic bold 10px Arial');
  function mark(x,y,w,h,paint){
    side.label([x,y,1.75],w,h,c=>{
      c.fillStyle=c.strokeStyle=stamp;c.lineCap='round';c.lineWidth=.4;
      paint(c);
    },0,3);
  }
  mark(-7.45,31.96,4.81,4.89,c=>{
    c.beginPath();c.arc(2.4,2.46,2.02,.4,pi-.4,true);c.stroke();
    for(const x of [.57,3.34]){
      c.beginPath();c.roundRect(x,2.68,.91,2.02,.39);c.fill();
    }
  });
  mark(8.47,51.62,8.62,4.07,c=>{
    c.beginPath();c.moveTo(.84,2);c.lineTo(7.69,2);
    c.moveTo(2.51,2);c.lineTo(4.19,.61);c.lineTo(5.82,.61);
    c.moveTo(3.82,2);c.lineTo(5.57,3.48);c.lineTo(7.11,3.48);c.stroke();
    c.fillRect(6.6,3.01,.91,.91);
    for(const [x,y,r] of [[5.93,.61,.54],[7.71,2,.83]]){
      c.beginPath();c.arc(x,y,r,0,tau);c.fill();
    }
    c.beginPath();c.moveTo(0,2);c.lineTo(1.48,1.26);c.lineTo(1.48,2.74);c.fill();
  });
  mark(-8.5,16.52,3.34,5.61,c=>{
    c.beginPath();c.moveTo(1.16,.09);
    for(const p of [[2.57,.09],[1.37,2.33],[2.5,2.33],[1.4,4.25],[2.14,4.08],[.42,5.55],
      [.3,3.46],[.83,4.05],[1.28,3.08],[.17,3.08]])c.lineTo(...p);
    c.fill();
  });
  for (const sign of [-1,1]) {
    const lug = top.group([sign*64.55,lugZ,bed+.05]);
    plate(lug,0,0,.21,7.31,17.86,1.26,3.41,black,.18,12);
    wheel(lug,-sign*1.61,0,.12,[[0,1.45],[.36,1.4],[.36,0]],seam,20);
    for(const [w,h] of [[1.83,.39],[.39,1.83]])lug.box([-sign*1.61,0,.52],[w,h,.14],.05,rim,1);
    for(const y of [-8.02,8.02])lug.box([sign*1.83,y,1.98],[3.13,3.3,5.23],.87,black,5);
    lug.box([sign*1.83,0,3.62],[2.21,16.28,2.06],.71,smoke,6);
  }
};
