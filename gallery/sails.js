'use strict';
// Human Geometry uses the museum's existing stone, light textures and mirrored
// camera. Both passes get the same sun vector, aperture and specular sources.
window.sailFinishes = function({roof:r,seats:b,glassHeight,leaves}) {
  const v=values=>values.map(n=>n.toFixed(4)).join(',');
  const first=leaves[0], last=leaves[leaves.length-1];
  const span=last.x+last.length-first.x;
  return `
const vec2 centre=vec2(${v([r.x,r.z])});
const float soffit=${r.height}., rise=${r.rise}.;
const vec2 seatHalf=vec2(${v([b.rx,b.rz])});
const vec2 footHalf=vec2(${v([b.footX,b.footZ])});
const vec2 benches[2]=vec2[2](${b.centres.map(p=>'vec2('+v(p)+')').join(',')});
vec3 sunlight(){return mix(vec3(1.,.66,.38),vec3(1.,.95,.87),sunAngle.z);}
vec3 sunRay(){vec2 s=-sunSlope();return normalize(vec3(s.x,1.,s.y));}

// Signed across the tapered reveal. h=0 at plaster, 1 at the glazing.
float aperture(vec2 position,float h){
 vec2 p=position-centre;
 float t=p.x/(${r.span}.-h*${r.inset}.);
 float w=(${r.width}.-h*${r.splay}.)*max(.2,1.-${r.taper}*t);
 p.y-=p.x*(${r.drift}./${r.span}.);
 return (length(vec2(t,p.y/w))-1.)*w;
}
float skylight(vec3 p){
 vec2 bottom=p.xz-sunSlope()*(soffit-p.y);
 float d=max(aperture(bottom,0.),aperture(bottom-sunSlope()*rise,1.));
 return 1.-smoothstep(-70.,80.,d);
}
vec3 skyLight(vec3 dir) {
 vec3 sky=mix(vec3(.062,.094,.171),vec3(.25,.32,.49),abs(dir.y));
 vec3 ray=dir*vec3(2.2,4.2,4.2);
 float cloud=.55*texture(carving,ray*.085).r+.29*texture(carving,ray*.17).g+
             .11*texture(carving,ray*.44).b+.05*texture(carving,ray).r;
 float bright=smoothstep(.07,.98,dot(dir,sunRay()));
 vec3 day=mix(vec3(.632,.744,.879),vec3(.911,.924,.953),smoothstep(.32,.76,cloud));
 day+=.069*bright;
 day=mix(day,day*vec3(1.,.77,.69)+vec3(.13,.056,0.),(1.-sunAngle.z)*bright);
 return mix(sky+.085*cloud,day,smoothstep(0.,.56,sunAngle.z));
}

// Project only the short run of glass. The exposed ends of the skylight
// still cast their own broad, neutral pool on the stone.
vec3 caustic(vec3 p){
 vec2 q=p.xz-centre-sunSlope()*(${glassHeight}.-p.y);
 q.y-=q.x*(${r.drift}./${r.span}.);
 q.x-=(${(first.x+span/2-r.x).toFixed(2)});
 float reach=length(q/vec2(${v([span/2,first.radius*2])}));
 // The fade is zero beyond the ellipse. Keep a pixel of margin for
 // neighbouring samples used by the glint derivatives below.
 if(reach>1.+fwidth(reach))return vec3(0.);
 vec2 t=q/vec2(372.,303.);
 t+=vec2(.35*sin(t.y*1.6+t.x),.55*sin(1.65*t.x+.58*t.y));
 float ray=sin(1.85*t.y+.68*cos(t.x))+.61*cos(2.25*t.x+1.14*t.y)+.34*sin(t.x-t.y*1.3);
 float other=cos(1.7*t.x-1.23*t.y)+.44*cos(2.23*t.x+2.86*t.y)+.52*sin(t.y+.69*t.x);
 float aa=min(1.,.27*fwidth(ray));
 float glint=exp(-abs(ray)*4.1)+1.17*exp(-abs(ray)*19./(1.+14.*aa))/(1.+13.*aa);
 float focus=.23+.77*pow(.5+.5*cos(2.7*t.x-.9*t.y),2.);
 vec3 tint=mix(vec3(1.,.69,.41),vec3(.68,.90,1.),smoothstep(.066,.24,ray));
 float crossLight=exp(-abs(other)*10.)*(1.-smoothstep(.32,1.3,fwidth(other)));
 glint+=crossLight*(.82+.54*glint);
 return .055*focus*glint*tint*(1.-smoothstep(.38,1.,aa))*(1.-smoothstep(.46,1.,reach));
}
vec4 sailPools(){
 vec2 q=P.xz-centre;
 float ambient=1.;
 for(int i=0;i<2;i++){
   float slab=length(max(abs(P.xz-benches[i])-seatHalf,0.));
   ambient*=1.-.47*exp(-slab/121.)-.15*exp(-slab/235.);
 }
 float well=exp(-abs(aperture(P.xz,0.))*.0016);
 float edgeWash=smoothstep(1400.,2010.,max(abs(q.y),abs(q.x)-2790.));
 return vec4(ambient,well,edgeWash,skylight(P));
}
vec3 sailStone(vec3 stone,vec3 baked,float seam,vec4 pools){
 float day=sunAngle.z, transmission=1., ambient=pools.x;
 vec2 topShadow=sunSlope()*${b.top}.;
 vec2 underside=sunSlope()*${b.top-b.slab}.;
 vec2 shadowBounds=seatHalf+abs(topShadow)+11.;
 for(int i=0;i<2;i++){
   vec2 d=P.xz-benches[i];
   // The seat bounds include both feet and the entire projected slab.
   // Past the outer penumbra both smoothsteps are identically one.
   if(all(lessThan(abs(d),shadowBounds))){
     vec2 feet=vec2(abs(d.x)-${b.rx-b.inset}.,d.y);
     float foot=boxDistance(feet,footHalf);
     ambient*=.32+.68*smoothstep(-2.,32.,foot);
     if(day>0.){
       float shade=min(boxDistance(d-topShadow,seatHalf),boxDistance(d-underside,seatHalf));
       transmission*=smoothstep(-4.,11.,min(shade,foot));
     }
   }
 }
 // Keep the original wall wash at the perimeter. The centre of the old
 // baked floor belonged to the drum and circular seating.
 vec3 base=mix(vec3(.62,.57,.56),clamp(baked,vec3(.51),vec3(1.04)),pools.z);
 vec3 bounce=vec3(.245,.217,.19)*day+vec3(.153,.106,.074)*pools.y;
 vec3 indirect=stone*(base+bounce)*ambient;
 if(day==0.)return indirect;
 vec3 direct=.21*sunlight()*stone*pools.w+caustic(P)*(1.-.7*seam);
 return indirect+direct*day*transmission;
}

vec3 sailRoom(int type){
 vec3 n=normalize(N);
 vec3 v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 vec3 ref=reflect(-v,n);
 float rim=1.-clamp(dot(v,n),0.,1.);
 float day=sunAngle.z;
 float grain=texture(plaster,(P.xz+vec2(0.,P.y))/390.).r-.5;
 if(type==60){
   float wash=exp(-max(0.,aperture(P.xz,0.))/360.);
   return hallCeiling(C+grain*.22+vec3(.049,.032,.017)*wash*(.45+.55*day),grain);
 }
 if(type==62)return skyLight(-v);
 if(type==61){
   float h=(P.y-soffit)/rise;
   float brush=texture(carving,vec3(P.xz/1160.,P.y/52.)).b-.5;
   float d=(P.x-centre.x)/${r.span}.;
   float aim=ref.x*.57+ref.z*.42;
   float shine=.5+.5*sin(14.*d+aim*2.1+2.*sunAngle.x*day);
   float band=pow(shine,6.);
   float sun=day*max(0.,dot(n,sunRay()));
   vec3 metal=vec3(.69,.535,.403)*(.48+.10*day+.29*h+.28*aim+.23*brush+.24*sun);
   metal+=vec3(1.,.795,.573)*(.064*rim+.347*band+.044*shine);
   metal+=vec3(.24,.182,.127)*smoothstep(.82,.99,h);
   metal*=.35+.65*smoothstep(.01,.052,h);
   metal*=1.-.44*smoothstep(.959,.98,h);
   return film(metal);
 }
 if(type==65)return mix(vec3(.36,.338,.311),vec3(.745,.71,.61),pow(abs(ref.z),3.));
 if(type==64){
   float polish=.5+.5*cos(9.*ref.x+6.*ref.z);
   vec3 metal=C*(.49+.26*n.y+.32*polish+.29*rim)+vec3(1.,.82,.57)*.45*pow(polish,8.);
   return film(metal*(.46+.54*smoothstep(-5.,90.,P.y))*(.78+.15*day+.18*day*skylight(P)));
 }
 // Continuous longitudinal grain across the chamfer. End grain follows
 // the same growth rings through the full depth of the slab.
 vec2 yz=vec2(P.y-31.,P.z-(P.x<centre.x?benches[0].y:benches[1].y)+38.);
 float swirl=texture(carving,vec3(P.x/3600.,yz/770.)).r-.5;
 float radius=length(yz+vec2(7.*swirl,24.*swirl));
 float pore=texture(carving,vec3(P.x/1100.,yz/88.)).g-.5;
 float ring=radius*.52+swirl*7.+pore*.55;
 float fibre=.68+.35*swirl+.16*pore+(.065*sin(ring)+.034*sin(ring*2.))*(1.-smoothstep(.9,3.,fwidth(ring)));
 vec3 wood=C*fibre*vec3(1.,1.04,1.13);
 float direct=skylight(P)*max(0.,dot(n,sunRay()))*day;
 float sheen=max(0.,ref.y)*(.12+.24*pow(rim,3.));
 vec3 sun=.62*sunlight()*wood+caustic(P)*.63;
 return film(wood*(.61+.44*n.y+.13*day)+direct*sun+vec3(.96,.77,.53)*sheen);
}

// Sample the opaque pass once for all visible leaves. The reflected pass
// uses the same surface response, without displacing the low-res backdrop.
uniform sampler2D glassScene;
uniform vec4 glassScale;
uniform vec4 turn;
uniform vec2 focal;
vec4 sailGlass(){
 vec3 v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 vec3 n=normalize(N);
 if(dot(v,n)<0.)n=-n;
 float cosI=clamp(dot(n,v),0.,1.);
 vec3 r=reflect(-v,n);
 float fresnel=.087+.81*pow(1.-cosI,4.);
 vec2 edgePx=min(UV,1.-UV)/max(fwidth(UV),vec2(.0001));
 float px=min(edgePx.x,edgePx.y);
 float cut=1.-smoothstep(.05,1.45,px);
 float polish=1.-smoothstep(.25,3.4,px);
 float bevel=max(cut,C.r);
 float amber=C.g;
 float path=mix(.194,.38,amber);
 float day=sunAngle.z;
 vec3 aqua=vec3(.382,.773,.794);
 vec3 gold=vec3(1.,.728,.413);
 vec3 edge=mix(aqua,gold,amber);
 // Image of the reveal on the curved sheet. Rays that miss it pick up
 // alternating dark track and warm gallery lights around the perimeter.
 float lift=max(.05,r.y);
 vec2 hit=P.xz+(soffit-P.y)*r.xz/lift;
 float gap=aperture(hit,0.);
 float upper=aperture(hit+rise*r.xz/lift,1.);
 float aa=clamp(.54*fwidth(gap),6.,125.);
 float lit=smoothstep(.02,.17,r.y);
 float windowLight=lit*(1.-smoothstep(-aa,aa,max(gap,upper)));
 float bronze=lit*(1.-smoothstep(-aa,aa,gap))*(1.-windowLight);
 float lip=lit*exp(-abs(gap)/(17.+aa))*35./(35.+aa);
 float beam=dot(r,sunRay());
 vec3 env=mix(vec3(.62,.531,.445),vec3(.172,.21,.231),smoothstep(-.82,.27,r.y));
 env+=vec3(.224,.253,.263)*exp(-abs(r.y+.04)*10.);
 env+=mix(vec3(.38,.52,.72),vec3(1.16,1.25,1.36),day)*windowLight;
 env+=gold*((1.14+.72*day)*bronze+1.8*lip);
 env+=sunlight()*day*pow(max(0.,beam),95.)*2.25;
 // Both polished interfaces reflect a strip light, slightly displaced
 // through the thickness of the pane. Filter to a pixel at long distances.
 float track=r.y+.12*r.x-.28*r.z;
 float spread=max(.009,fwidth(track)*.56);
 float band=abs(track-.326);
 float narrow=exp(-band/(.016+spread))*.029/(.022+spread);
 float sheen=exp(-band/(.117+spread));
 float echo=exp(-abs(track-.39)/(.009+spread))*.017/(.011+spread);
 float secondary=exp(-abs(track+.51)/(.028+spread));
 float gain=.58+.42*max(0.,r.z)+.19*day;
 vec3 glints=(vec3(.97,.799,.557)*(.237*narrow+.076*sheen)+
              vec3(.62,.837,1.)*(.25*echo+.11*secondary))*gain;
 vec3 light=env*(fresnel*.89+.045)+glints+mix(vec3(.022,.044,.052),vec3(.274,.193,.095),amber);
 float opacity=min(1.,fresnel+path);
 // Displace the opaque layer along the transmitted ray. Keep overlapping
 // reflections and the actual geometry behind the glass in the blend.
 if(mirror>0. && glassScale.x>0.){
   vec3 t=refract(-v,n,1./1.51);
   vec3 shift=t*(8./max(.55,-dot(t,n)));
   shift-=dot(shift,v)*v;
   float forward=shift.x*turn.x-shift.z*turn.y;
   vec2 offset=vec2(dot(shift.xz,turn.yx),shift.y*turn.w-forward*turn.z);
   vec2 texel=gl_FragCoord.xy*glassScale.xy;
   vec2 coord=texel+offset*focal*.5*gl_FragCoord.w*vec2(1.,glassScale.w);
   vec2 limit=vec2(1.,glassScale.z);
   vec2 margin=min(texel,limit-texel)/glassScale.xy;
   float fac=(.14+.34*(1.-cosI))*smoothstep(.5,9.,min(margin.x,margin.y));
   float bent=(1.-opacity)*fac;
   light+=texture(glassScene,clamp(coord,.5*glassScale.xy,limit-.5*glassScale.xy)).rgb*bent;
   opacity+=bent;
 }
 // A grazing internal reflection along the turn of the polished edge.
 float arc=UV.y-.556-.164*(1.-exp(-20.*UV.x))+.29*UV.x+.055*r.y+.051*v.z;
 float blur=max(.007,fwidth(arc)*.71);
 float ribbon=exp(-abs(arc)/(.019+blur))*.028/(.022+blur);
 float hair=exp(-abs(arc-.052)/(.006+blur))*.016/(.009+blur);
 float run=exp(-abs(arc)/(.105+blur));
 float line=exp(-abs(arc-.012)/(.006+blur))*.015/(.006+blur);
 float strength=(.57+.43*abs(v.z))*(1.-.46*fresnel)*(.72+.28*day);
 light+=(vec3(.98,.774,.557)*(.54*ribbon+.088*run)+vec3(.38,.36,.33)*line+aqua*.38*hair)*strength;
 vec3 rim=mix(edge*.64,vec3(1.,.995,.93),.13+.64*abs(r.y));
 float outside=pow(max(0.,1.-2.*min(UV.y,1.-UV.y)),17.);
 float glint=pow(.5+.5*cos(6.*r.y-5.*r.x),6.);
 light+=(.069+.32*glint)*outside*mix(edge,gold,.43);
 float flicker=pow(.5+.5*cos(12.*r.x+5.*r.z),5.);
 float filament=exp(-abs(arc+.31-.064*sin(6.*UV.x))/(.009+blur))*.017/(.012+blur);
 light+=vec3(1.,.91,.77)*(.145+.34*flicker)*filament;
 light+=edge*polish*(.20+.13*flicker);
 light=mix(light,rim+env*.16+glints+edge*flicker*.32,bevel*.87);
 opacity=mix(opacity,.91,bevel);
 // The museum blends premultiplied glass over the room in both passes.
 return .60*vec4(film(light),sat(opacity));
}
`;
};


// Indexed, double-sided sheets. Only the narrow cut faces need extra vertices.
// The two passes share a VAO, with no updates to the geometry while walking.
window.createSails = function(gl,program,bind,bandHeight) {
  const {leaves,point}=window.humanGeometry;
  const vertices=[], indices=[], stride=11;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  function normal([a,b,c],[d,e,f]){
    const n=[b*f-c*e,c*d-a*f,a*e-b*d], length=Math.hypot(...n);
    return n.map(v=>v/length);
  }
  function sheet({x,length,radius,amber=0},i){
    const first=indices.length, base=vertices.length/stride;
    const nu=44, nv=20;
    const index=(s,t)=>base+s*(nv+1)+t;
    const lo=[Infinity,Infinity,Infinity], hi=lo.map(v=>-v);
    for(let s=0;s<=nu;s++)for(let t=0;t<=nv;t++){
      const u=s/nu, v=t/nv, p=point(i,u,v);
      const du=sub(point(i,u+.001,v),point(i,u-.001,v));
      const dv=sub(point(i,u,v+.001),point(i,u,v-.001));
      vertices.push(...p,...normal(du,dv),0,amber,0,u,v);
      for(let j=0;j<3;j++){
        lo[j]=Math.min(lo[j],p[j]);
        hi[j]=Math.max(hi[j],p[j]);
      }
      if(s && t){
        const a=index(s-1,t-1), b=index(s,t-1);
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
    const edge=[];
    for(let s=0;s<nu;s++)edge.push(index(s,0));
    for(let t=0;t<nv;t++)edge.push(index(nu,t));
    for(let s=nu;s>0;s--)edge.push(index(s,nv));
    for(let t=nv;t>0;t--)edge.push(index(0,t));
    const rim=vertices.length/stride;
    for(let j=0;j<edge.length;j++){
      const start=edge[j]*stride;
      const p=vertices.slice(start,start+3), n=vertices.slice(start+3,start+6);
      const next=edge[(j+1)%edge.length]*stride;
      const side=normal(n,sub(vertices.slice(next,next+3),p));
      for(const offset of [-3.6,3.6]){
        vertices.push(...p.map((q,k)=>q+offset*n[k]),...side,1,amber,0,vertices[start+9],vertices[start+10]);
      }
      const a=rim+2*j, b=rim+2*((j+1)%edge.length);
      indices.push(a,b,a+1,a+1,b,b+1);
    }
    return {first,count:indices.length-first,x:x+length/2,y:(lo[1]+hi[1])/2,z:(lo[2]+hi[2])/2,
      rx:length/2+4,ry:(hi[1]-lo[1])/2+4,rz:(hi[2]-lo[2])/2+4};
  }
  const panels=leaves.map(sheet);
  // The next leaf always wraps the preceding one at a common X. The
  // inward normals face the camera on the far side of the coil. Draw
  // those faces from outside in, then the near faces from inside out.
  // Switching the order by centre distance would pop beneath the sails.
  const count=indices.length;
  for(let i=panels.length-1;i>=0;i--){
    const p=panels[i];
    for(let j=p.first;j<p.first+p.count;j++)indices.push(indices[j]);
  }
  const vao=gl.createVertexArray(), mesh=gl.createBuffer(), elements=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  for(const [loc,n,start] of [[0,3,0],[1,3,3],[2,3,6],[3,2,9]]){
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,n,gl.FLOAT,false,stride*4,start*4);
  }
  gl.bindVertexArray(null);
  const copy=gl.createFramebuffer(), tex=gl.createTexture(), target=gl.TEXTURE_2D;
  const scale=gl.getUniformLocation(program,'glassScale');
  // Bloom releases this unit before the next museum pass.
  bind(10,tex);
  gl.uniform1i(gl.getUniformLocation(program,'glassScene'),10);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(target,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  let width=0,rows=0;
  // Bound the part of the opaque image the glass can read. Perspective
  // extrema are at box corners as long as the box is in front of the eye.
  // sailGlass projects a displacement of at most 8/.55 world units. Add a
  // texel on each edge for filtering, in the reduced copy's coordinates.
  function footprint(v,visible,w,h){
    let left=w,right=0,bottom=h,top=0;
    const sx=w/(2*v.w), sy=h/(2*v.h);
    for(const p of visible)for(let i=0;i<8;i++){
      const dx=p.x-v.x+(i&1?p.rx:-p.rx);
      const dy=p.y-v.height+(i&2?p.ry:-p.ry);
      const dz=p.z-v.z+(i&4?p.rz:-p.rz);
      const ahead=dx*v.s-dz*v.c;
      const depth=ahead*v.cp+dy*v.sp;
      if(!(depth>24))return null;
      const across=dx*v.c+dz*v.s, up=dy*v.cp-ahead*v.sp;
      left=Math.min(left,w/2+sx*(across-15)/depth);
      right=Math.max(right,w/2+sx*(across+15)/depth);
      bottom=Math.min(bottom,h/2+sy*(up-15)/depth);
      top=Math.max(top,h/2+sy*(up+15)/depth);
    }
    return [Math.max(0,Math.floor(left)-1),Math.max(0,Math.floor(bottom)-1),
      Math.min(w,Math.ceil(right)+1),Math.min(h,Math.ceil(top)+1)];
  }
  function backdrop(v,visible,w,h,row,dest,strip){
    const band=bandHeight(w,h);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,copy);
    if(width!==w || rows!==band){
      width=w; rows=band;
      bind(10,tex);
      gl.texImage2D(target,0,gl.RGBA8,width,rows,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,tex,0);
    }
    // Multisampled stills resolve one band at a time. In motion keep the
    // original sampling grid, even when the band isn't an integer divisor.
    const n=strip ? Math.min(h-row,rows) : h;
    const height=strip ? n : rows;
    const clip=strip ? null : footprint(v,visible,w,height);
    if(clip && n%height===0){
      const [l,b,r,t]=clip, ratio=n/height;
      gl.blitFramebuffer(l,b*ratio,r,t*ratio,l,b,r,t,gl.COLOR_BUFFER_BIT,gl.LINEAR);
    }else{
      if(clip){
        const [l,b,r,t]=clip;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(l,b,r-l,t-b);
      }
      gl.blitFramebuffer(0,0,w,n,0,0,w,height,gl.COLOR_BUFFER_BIT,strip ? gl.NEAREST : gl.LINEAR);
      if(clip)gl.disable(gl.SCISSOR_TEST);
    }
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dest);
    gl.uniform4f(scale,1/w,strip?1/rows:1/h,height/rows,strip?h/rows:1);
  }
  function draw(v,mirror,w,h,row,dest,strip){
    // The glass can be seen over the low divider as well as through
    // either doorway. The camera tests the full height of each sheet.
    const visible=panels.filter(p=>v.visible(p,mirror));
    if(!visible.length)return;
    const first=visible[0].first, last=visible[visible.length-1];
    const end=last.first+last.count;
    if(mirror>0)backdrop(v,visible,w,h,row,dest,strip);
    gl.bindVertexArray(vao);
    gl.vertexAttrib1f(5,66);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES,end-first,gl.UNSIGNED_SHORT,(2*count-end)*2);
    gl.cullFace(gl.FRONT);
    gl.drawElements(gl.TRIANGLES,end-first,gl.UNSIGNED_SHORT,first*2);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }
  function dispose(){
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(mesh);
    gl.deleteBuffer(elements);
    gl.deleteTexture(tex);
    gl.deleteFramebuffer(copy);
  }
  return {draw,dispose};
};
