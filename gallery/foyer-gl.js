// Share the shader, camera, depth buffer, floor reflection and idle AA.
// Each exhibit owns its geometry so looking at a lens needn't build the R5.
(() => {
'use strict';
// Like the full prints, use a classic script so the inspector also works
// from a local copy. Share the request across WebGL context restores.
const source = document.currentScript?.src;
let studioRequest;
function studioMap(){
  if(!studioRequest)studioRequest=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL('foyer-studio.js?v=2',source).href;
    script.onload=script.onerror=()=>{
      script.remove();
      if(!window.foyerStudio)return reject(new Error('Studio lighting unavailable'));
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=reject;
      image.src=window.foyerStudio;
    };
    document.head.append(script);
  }).catch(()=>{studioRequest=null;return null;});
  return studioRequest;
}
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec4 pigment;
layout(location=3) in vec2 uv;
layout(location=4) in float slide;
uniform vec4 turn;
uniform vec3 eyePos;
uniform vec2 focal,spin;
uniform vec4 base;
uniform vec4 relief;
uniform float spread;
uniform float mirror;
uniform bool backdrop;
out vec3 N,P,local;
out vec2 UV;
flat out vec4 M;
vec3 rotateY(vec3 p){return vec3(spin.y*p.x+spin.x*p.z,p.y,spin.y*p.z-spin.x*p.x);}
vec3 tilt(vec3 p,vec2 t){return vec3(p.x,t.x*p.y-t.y*p.z,t.y*p.y+t.x*p.z);}
void main(){
  if(backdrop){
    UV=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
    gl_Position=vec4(UV,.9999,1.);
    return;
  }
  local=pos; N=rotateY(norm); M=pigment; UV=uv;
  P=base.xyz+rotateY(pos)*base.w;
  if(relief.w!=0.){
    // Compress only the positions into a shallow relief, retaining full lighting.
    vec3 q=tilt(rotateY(pos)+vec3(0.,slide*spread-base.y,0.),base.zw);
    N=tilt(N,base.zw);
    if(base.x>0.){
      // Turn the study on its side above the entrance.
      N.xy=vec2(-N.y,N.x);
      P=relief.xyz+vec3(relief.w*q.y,relief.w*q.x,-.14*q.z);
    }else{
      if(relief.w<0.){
        mat2 lean=mat2(.927,-.375,.375,.927);
        q.xy=lean*q.xy;
        N.xy=lean*N.xy;
      }
      P=relief.xyz+vec3(-sign(relief.w)*.14*q.z,abs(relief.w)*q.y,relief.w*q.x);
    }
  }
  vec3 v=vec3(P.x,P.y*mirror,P.z)-eyePos;
  float forward=v.x*turn.x-v.z*turn.y;
  float d=forward*turn.w+v.y*turn.z;
  gl_Position=vec4(focal.x*(v.x*turn.y+v.z*turn.x),focal.y*(v.y*turn.w-forward*turn.z),d-48.,d);
}`;

// Both the physical R5 and the Through the Frame drawing use millimetres
// from the centre of the silicon, with positive Y towards the viewfinder.
window.r5SensorCoating = `
vec3 sensorCoating(vec2 p,float angle){
  float hue=smoothstep(.012,.144,angle+.0028*p.x-.0008*p.y);
  vec3 coating=mix(vec3(.008,.231,.225),vec3(.194,.097,.352),hue);
  vec2 edge=vec2(18.,12.)-abs(p);
  return coating*(.55+.45*smoothstep(0.,5.,min(edge.x,edge.y)));
}`;

const fragment=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D lettering;
uniform sampler2D studio;
uniform bool inspectionLight;
uniform vec4 relief;
uniform vec4 base;
uniform bool cameraBody;
uniform bool lensOnStand;
uniform vec3 eyePos;
uniform float mirror;
uniform bool backdrop;
uniform vec2 focal,spin;
in vec3 N,P,local;
in vec2 UV;
flat in vec4 M;
out vec4 pixel;
float sat(float k){return clamp(k,0.,1.);}
float sq(float x){return x*x;}
float noise(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
// Embossed grip. Track the two nearest grains to roll the rubber down
// into the channels between them, with no square texels at close range.
vec3 pebble(vec2 p,float footprint){
  vec2 cell=floor(p),f=fract(p);
  vec2 nearest=vec2(0.),second=vec2(0.);
  float d1=8.,d2=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 offset=vec2(x,y);
    vec3 h=fract((cell+offset).xyx*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    vec2 delta=f-offset-.12-.76*fract((h.xx+h.yz)*h.zy);
    float d=dot(delta,delta);
    if(d<d1){second=nearest;d2=d1;nearest=delta;d1=d;}
    else if(d<d2){second=delta;d2=d;}
  }
  vec2 across=nearest-second;
  float gap=(d2-d1)*.5/max(.01,length(across));
  float bevel=1.-smoothstep(0.,.145+footprint*.25,gap);
  vec2 slope=.19*nearest+.17*across*bevel*smoothstep(0.,.04,gap);
  return vec3(slope,.06-.18*bevel-.08*d1);
}
float lobe(float x,float w){return exp(-sq(x/w));}
float glow(vec2 p,float r){return exp(-dot(p,p)/(r*r));}
// Soft contact shadows in the same millimetre coordinates as foyer-r5.js.
// Fade in depth so a moulding shades the casting underneath, not its face.
float surround(vec2 p,vec2 halfSize,float corner,float width){
  vec2 d=abs(p)-halfSize+corner;
  return lobe(max(0.,length(max(d,vec2(0.)))-corner),width);
}
float bodyLight(vec3 p){
  float occlusion=0.;
  if(p.z>12.){
    float r=length(p.xy-vec2(18.3,44.4));
    float face=1.-smoothstep(18.,20.9,p.z);
    occlusion+=.46*face*lobe(r-34.2,3.1);
    occlusion+=.22*face*lobe(r-34.2,8.);
    occlusion+=.37*face*surround(p.xy-vec2(56.,44.),vec2(7.4,6.6),3.2,1.9);
    occlusion+=.29*face*lobe(length(p.xy-vec2(-18.2,14.8))-6.55,1.8);
    occlusion+=.22*face*surround(p.xy-vec2(47.,9.5),vec2(9.9,6.7),3.2,1.7);
    occlusion+=.38*lobe(p.x+39.,7.3)*lobe(p.z-18.,11.)*(1.-smoothstep(64.,74.,p.y));
    occlusion+=.37*glow(p.xy-vec2(-39.,64.),6.)*smoothstep(15.,28.,p.z);
    occlusion+=.24*lobe(length(p.xy-vec2(-51.3,38.))-3.6,1.45)*smoothstep(41.,43.,p.z);
    occlusion*=smoothstep(12.,17.8,p.z);
  }else if(p.z < -18.){
    vec2 q=vec2(-p.x,p.y);
    float back=smoothstep(-26.,-24.2,p.z);
    occlusion+=.35*back*surround(q-vec2(-18.8,30.24),vec2(42.4,30.05),2.4,2.);
    occlusion+=.45*smoothstep(-34.,-24.,p.z)*surround(q-vec2(-18.3,75.),vec2(22.3,15.4),8.,5.7);
    occlusion+=.41*back*lobe(length(q-vec2(38.54,25.2))-11.8,2.5);
    occlusion+=.34*back*lobe(length(q-vec2(21.66,69.36))-8.6,2.1);
    occlusion+=.25*back*surround(q-vec2(62.,34.47),vec2(4.,23.9),1.45,1.7);
    occlusion*=1.-smoothstep(-24.,-18.,p.z);
  }
  if(p.y>75.){
    float deck=smoothstep(75.,80.,p.y);
    occlusion+=.33*deck*lobe(length(p.xz-vec2(-45.22,-11.3))-10.,2.1);
    occlusion+=.31*deck*lobe(length(p.xz-vec2(50.1,-12.56))-6.8,1.9);
    occlusion+=.44*lobe(p.y-95.6,.86)*surround(p.xz-vec2(18.3,-10.09),vec2(12.32,13.3),4.,2.75);
  }
  return 1.-min(occlusion,.71);
}
// Octahedral directions into the Cycles bake. The atlas already contains
// the GGX convolution for each finish and a diffuse irradiance tile.
vec3 radiance(vec3 d,vec3 tile){
  vec2 p=d.xy/dot(abs(d),vec3(1.));
  if(d.z<0.)p=(1.-abs(p.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),p));
  vec2 uv=(tile.xy+1.+(.5+.5*p)*tile.z)/vec2(292.,194.);
  vec3 rgb=textureLod(studio,uv,0.).rgb;
  return 16.*rgb*rgb;
}
const vec3 clearCoat=vec3(0.,0.,192.),polished=vec3(194.,0.,96.);
const vec3 satin=vec3(194.,98.,48.),rubber=vec3(244.,98.,32.);
const vec3 diffuse=vec3(194.,148.,32.);
// Convert a world-space direction to the photographer's view of the R5.
vec3 rearDir(vec3 v){
  return vec3(v.z*spin.x-v.x*spin.y,v.y,-v.z*spin.y-v.x*spin.x);
}
${window.r5SensorCoating}
vec3 sensorGlass(vec3 n,vec3 v,bool cover){
  // The RF mount sits about 20 mm in front of the coated sensor. A strip
  // can only reflect in the silicon where its ray clears the mount.
  vec3 r=reflect(-v,n);
  vec2 p=local.xy-vec2(18.3,44.4);
  vec3 ray=rearDir(r)*vec3(-1.,1.,-1.);
  float bore=length(p+19.9*ray.xy/max(.05,ray.z));
  float openMount=1.-smoothstep(21.,28.,bore);
  vec3 coating=sensorCoating(p,1.-sat(dot(v,n)));
  // The lower bevel of the filter picks up a narrow blue-green reflection.
  if(cover)coating=mix(vec3(.017,.154,.215),vec3(.019,.424,.311),
    .7*lobe(p.y+12.25,.45)+.28*lobe(abs(p.x)-18.2,.48));
  vec3 box=inspectionLight?radiance(r,clearCoat):vec3(.11);
  vec3 spec=box*(cover?.036:.014)*vec3(.69,.87,1.);
  return coating*(.65+.35*openMount)+openMount*sqrt(spec/(1.+spec));
}
vec3 ocularGlass(vec3 v){
  // The two coated reflections from Inside the Lens move independently
  // across the curved finder. Keep the unlit OLED dark through the centre.
  vec3 eye=rearDir(v);
  vec2 p=vec2(18.3-local.x,local.y-78.74)/vec2(9.61,6.97);
  vec2 uv=p*vec2(1.138,1.1)+.53*eye.xy/max(.23,eye.z);
  float coat=lobe(length((uv+vec2(.03,.02))*vec2(.88,.77))-.82,.084);
  float haze=lobe(uv.y-.57-.27*uv.x,.235)*smoothstep(-.74,.41,uv.x);
  float glint=lobe(uv.y-.69+.24*uv.x,.063)*lobe(uv.x+.68,.36);
  float blue=lobe(uv.y+.69-.32*uv.x,.082)*lobe(uv.x-.82,.31);
  float highlights=lobe(uv.x+.64,.25)*lobe(uv.y-.03,.79)
    +lobe(uv.x-.71,.24)*lobe(uv.y+.17,.79);
  return vec3(.033,.019,.047)+vec3(.079,.031,.073)*coat
    +vec3(.226,.069,.179)*highlights+vec3(.108,.047,.083)*haze
    +vec3(.54,.31,.176)*glint+vec3(.148,.204,.366)*blue;
}
vec3 displayGlass(vec3 v){
  vec3 eye=rearDir(v);
  vec2 q=vec2(17.34-local.x,local.y-29.95);
  vec2 edge=abs(q-vec2(0.,1.95))-vec2(34.09,22.56);
  float panel=1.-smoothstep(-.12,.12,max(edge.x,edge.y));
  float sweep=lobe((q.y-.18*q.x)/55.+2.5*eye.y-.47,.25);
  float rim=sq(1.-sat(eye.z));
  float shadow=.29*lobe(q.y-29.,6.4)*lobe(q.x,24.);
  vec3 surface=mix(vec3(.082,.082,.098),vec3(.193,.191,.205),panel)
    +vec3(.064,.052,.054)*sweep+vec3(.21,.243,.28)*rim
    +vec3(.049,.053,.056)*smoothstep(-.43,.24,eye.x);
  return surface*(1.-shadow);
}
vec3 product(vec3 n,vec3 v,vec3 paint,int kind,float grain){
  bool metal=kind==4,gloss=kind==6,glass=kind==7;
  bool soft=kind==1||kind==3||kind==5;
  float edge=1.-sat(dot(n,v)), fresnel=edge*edge*edge*edge*edge;
  vec3 r=reflect(-v,n);
  vec3 ambient=radiance(n,diffuse);
  vec3 reflection=radiance(r,glass?clearCoat:metal||gloss?polished:soft&&kind!=3?rubber:satin);
  vec3 base=paint*paint;
  vec3 light;
  if(metal){
    // A brushed flange scatters the long softboxes along the machining.
    vec2 q=local.xy-vec2(18.3,44.4);
    float phase=length(q)*15.;
    float lathe=sin(phase)*(1.-smoothstep(1.5,4.,fwidth(phase)));
    vec2 radial=q/max(length(q),.01);
    vec3 tangent=vec3(-radial.y,radial.x,0.);
    float brushed=abs(dot(tangent,r));
    vec3 streak=radiance(normalize(r+.57*dot(tangent,r)*tangent),satin);
    light=mix(base,vec3(1.),fresnel)*(.29*ambient+.61*reflection+(.1+brushed)*streak)*(.95+.135*lathe);
    return sqrt(light/(.58+light))+grain*.015;
  }else{
    float spec=kind==5?.0015:soft?.012:glass?.022:gloss?.036:.023;
    light=base*(.08+.8*ambient)+reflection*(spec+fresnel*(soft?.085:.16));
    if(glass)light+=vec3(.0,.005,.016)*(.5+.5*sin(3.*r.x+2.7*r.y));
  }
  vec3 col=sqrt(light/(.86+.69*light));
  return col+grain*(kind==3?.034:glass?.003:.014);
}
vec3 optics(vec3 v,vec3 n){
  // Apparent position of the entrance pupil recedes as the eye leaves
  // the lens axis. Successive groups catch smaller, displaced reflections.
  vec2 slant=vec2(v.x*spin.y-v.z*spin.x,v.x*spin.x+v.z*spin.y);
  vec2 p=UV-.54*slant;
  float r=length(p),s=length(UV);
  vec3 glass=vec3(.018,.015,.032)+vec3(.11,.087,.061)*glow(p,.27);
  glass+=vec3(.018,.017,.022)*cos(52.*r)*smoothstep(.17,.5,r);
  glass+=vec3(.046,.059,.084)*lobe(r-.54,.019)+vec3(.057,.051,.033)*lobe(r-.37,.012);
  glass+=vec3(.022,.029,.032)*(sin(r*174.)*.5+.5)*smoothstep(.29,.5,r);
  glass*=1.-.76*smoothstep(.77,1.,s);
  vec2 off=vec2(.28,-.39)-slant*.78;
  for(int i=0;i<5;i++){
    float scale=1./(1.+float(i)*.95);
    vec2 q=(p-off*scale)/scale;
    glass+=vec3(.036,.15,.084)*glow(q,.19);
    glass+=vec3(.39,.27,.089)*glow(q*vec2(1.,1.8)+vec2(.8,-.11),.16);
    glass+=vec3(.25,.41,.49)*glow(q+vec2(.12,-.25),.074);
  }
  vec3 d=reflect(-v,n);
  if(inspectionLight){
    float edge=1.-sat(dot(n,v));
    vec3 box=radiance(d,clearCoat)*vec3(.017,.03,.026);
    vec3 ghost=radiance(reflect(-v,normalize(vec3(-n.x,.76,-n.z))),polished);
    glass+=sqrt(box/(1.+box))*(.61+.38*edge)+vec3(.018,.007,.026)*ghost;
    return glass*(1.-.66*smoothstep(.94,1.,s));
  }
  vec2 spot=d.xz-vec2(-.38,.2);
  float shape=max(abs(spot.x+spot.y*.43)*.72,abs(spot.y-spot.x*.17));
  glass+=vec3(.37,.31,.34)*(1.-smoothstep(.062,.099,shape));
  glass+=vec3(.2,.25,.12)*glow(spot,.106);
  glass+=vec3(.049,.04,.077)*glow(d.xz-vec2(.4,-.25),.3);
  return glass*(1.-.7*smoothstep(.95,1.,s))+vec3(.098,.081,.122)*pow(1.-sat(dot(n,v)),3.);
}
// A gentle black-point adjustment for the R5 after lighting. Scale by
// luminance to keep the tint of the glass and roll off before midtones.
vec3 bodyBlacks(vec3 rgb){
  float y=dot(rgb,vec3(.2126,.7152,.0722));
  float drop=.015*smoothstep(.008,.113,y)*(1.-smoothstep(.15,.42,y));
  return rgb*(1.-drop/max(y,.001));
}
// Expose the existing studio highlights onto silver paper. The red
// enamel keeps its colour and the edges pick up the darkroom safelight.
vec3 printTone(vec3 col,vec3 n){
  float y=dot(col,vec3(.24,.69,.07));
  float edge=1.-sat(abs(n.z));
  vec3 ink=vec3(1.,.964,.947)*max(.02,1.35*y-.091);
  ink+=vec3(.41,.036,.053)*edge*edge*smoothstep(-.2,.88,n.x);
  if(M.r>.52&&M.g<.3)ink=max(ink,col*vec3(1.52,.65,.59));
  return ink;
}
void main(){
  if(backdrop){
    vec2 p=UV*vec2(focal.y/focal.x,1.);
    vec3 bg=vec3(.057,.06,.071)+vec3(.235,.233,.231)*glow(p-vec2(-.29,.08),1.24);
    bg+=vec3(.071,.049,.034)*glow(p-vec2(.72,-.24),.96);
    pixel=vec4(bg+(noise(gl_FragCoord.xy)-.5)*.009,1.);
    return;
  }
  int kind=int(M.w+.5);
  vec3 n=normalize(N),v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
  bool study=relief.w!=0.&&base.x>0.;
  if(study){
    // A little parallax for the print. At this wall, left is +X and
    // the viewer is on the -Z side of the relief.
    v=normalize(vec3(-.19*v.x,.19*v.y,1.));
  }else if(relief.w!=0.)v=vec3(0.,0.,1.);
  if(kind==9){
    vec4 ink=texture(lettering,UV);
    if(dot(n,v)<=0.||ink.a<.026)discard;
    pixel=ink;
    return;
  }
  if(kind==8){
    if(relief.w==0.){pixel=vec4(optics(v,n),1.);return;}
    // Evaluate the coated front element in the original lens coordinates.
    vec2 uv=vec2(dot(UV,spin.yx),dot(UV,vec2(-spin.x,spin.y)));
    vec3 glass=optics(normalize(vec3(0.,.78,.61)),normalize(vec3(uv.x*.27,1.,uv.y*.27)));
    glass+=vec3(.93,.87,.83)*glow((uv-vec2(-.41,-.47))*vec2(1.,2.3),.23);
    glass+=vec3(.69,.12,.15)*glow(uv-vec2(.42,.26),.105);
    pixel=vec4(printTone(glass,n),1.);return;
  }
  if(study&&(kind==7||kind==15)){
    // Reflect the two overhead pools off each surface's own curvature.
    // The bonded interface transmits nearly all the light.
    float edge=length(UV),lip=smoothstep(.893,1.,edge);
    float fresnel=pow(1.-sat(abs(dot(n,v))),5.);
    float x=(P.x-relief.x)/800.;
    vec3 ray=reflect(-v,n);
    float key=lobe(ray.y-.32+x*.14,.1)*lobe(ray.x+.46-x*.22,.51);
    float bounce=lobe(ray.y+.28+x*.2,.069)*lobe(ray.x+.31,.48);
    float high=dot(UV,spin.yx);
    vec3 glass=vec3(.052,.102,.12)+vec3(.18,.29,.31)*fresnel;
    glass+=vec3(.53,.64,.60)*lip*(.42+.58*abs(high));
    float a=(.19+.43*fresnel+.22*lip)*(kind==15?.21:n.z<0.?.56:1.);
    vec3 glint=vec3(.74,.81,.76)*key+vec3(.38,.076,.053)*bounce;
    glint+=vec3(.076,.12,.126)*lobe(ray.x-.5+x*.25,.22);
    // Light guided along the rim keeps the thinner rear elements legible
    // against the dark wall, even when the face misses both spotlights.
    glint+=vec3(.34,.44,.44)*lobe(high-.76+x*.12,.096)*(.58+.42*lip);
    glint+=vec3(.24,.105,.068)*lobe(high+.83+x*.095,.096);
    pixel=vec4(glass*a+glint*(kind==15?.13:n.z<0.?.27:.88),a);return;
  }
  if(kind==14){
    // The narrow polished bevel catches more light than the darkened edge.
    float y=n.y,bevel=smoothstep(.28,.54,abs(n.x)),x=(P.x-relief.x)/800.;
    float strip=lobe(y-.77+.11*x,.095)+.52*lobe(y+.93-.09*x,.069);
    float key=lobe(y-.69+.15*x,.34)*(.5+.5*lobe(abs(x)-.31,.32));
    vec3 tint=vec3(.037,.058,.068)+vec3(.24,.32,.31)*key;
    tint+=vec3(.15,.039,.027)*lobe(y+.56-x*.14,.18)+vec3(.43,.47,.42)*strip;
    tint+=bevel*vec3(.54,.59,.59)*(.54+.39*y);
    float a=mix(.29,.68,smoothstep(-.1,.12,n.z));
    pixel=vec4(tint*a,a);return;
  }
  if(kind==10||kind==11){
    vec3 chip=bodyBlacks(sensorGlass(n,v,kind==11));
    pixel=vec4(relief.w==0.?chip:printTone(chip,n),1.);return;
  }
  if(kind==12){pixel=vec4(bodyBlacks(ocularGlass(v)),1.);return;}
  if(kind==13){pixel=vec4(bodyBlacks(displayGlass(v)),1.);return;}
  float grain=noise(gl_FragCoord.xy)-.5;
  vec3 paint=M.rgb;
  float groove=1.;
  float lines=fwidth(UV.x);
  if((kind==1||kind==2||kind==4)&&lines>.00001){
    // Band-limit the rib normals before the pitch drops below two pixels.
    float aa=1.-smoothstep(.23,.69,lines);
    float phi=6.2831853*UV.x;
    float ridge=cos(phi),slope=sin(phi);
    vec3 axis=study?vec3(-base.z,0.,base.w):vec3(0,1,0);
    vec3 t=cross(axis,n);
    if(kind==2){
      float h=UV.y*4.3;
      ridge*=cos(h);
      n+=axis*(aa*.38*cos(phi)*sin(h));
      slope*=cos(h);
    }
    n=normalize(n+.44*aa*slope*t);
    if(lensOnStand && kind==1){
      // The ribs shade both the rubber and its reflections in the valleys.
      // Keep their average shade when individual flutes become subpixel.
      groove=mix(.88,.38+.74*smoothstep(-1.,-.04,ridge),aa);
      paint*=1.+aa*.12*ridge;
    }else{
      paint*=1.+aa*(.29*ridge-.16);
    }
  }
  if(kind==3){
    // Unroll the two curved rubber pieces along their perimeter. Flat
    // panels on either end of the camera run along Z instead of X.
    vec2 axis=vec2(dot(n.xz,spin.xy),dot(n.xz,vec2(-spin.y,spin.x)));
    axis/=max(.2,length(axis));
    bool sidePanel=abs(local.x)>62.&&local.z<17.;
    float u=UV.x!=0.?abs(UV.x):sidePanel?-sign(local.x)*local.z:local.x;
    vec2 p=vec2(u,local.y)*vec2(1.19,1.44);
    // Break up polygonal channels while retaining the same grain depth.
    p+=.096*sin(2.31*p.yx+sin(p))+.037*sin(4.91*p.yx+2.1*p);
    float footprint=max(length(dFdx(p)),length(dFdy(p)));
    float a=1.-smoothstep(.15,.72,footprint);
    if(a>0.){
      vec3 bump=pebble(p,footprint);
      vec3 slope=vec3(axis.x*bump.x,bump.y,axis.y*bump.x);
      n=normalize(n+1.28*a*vec3(dot(slope.xz,spin.yx),slope.y,slope.z*spin.y-slope.x*spin.x));
      paint*=1.+a*1.54*bump.z;
    }
  }
  float contact=cameraBody?bodyLight(local):1.;
  if(inspectionLight){
    vec3 col=product(n,v,paint,kind,grain);
    pixel=vec4(cameraBody?bodyBlacks(contact*col):col,1.);
    return;
  }
  bool metal=kind==4, shiny=kind==6||kind==7;
  // Select the dark shell, knurled ring and grips by their unlit pigment.
  // The ivory finish, red enamel, bright indices and bayonet keep their range.
  bool barrel=lensOnStand && kind<=2 && M.r<.5;
  float matte=kind==5?.21:kind==1?.73:kind==3?.72:1.;
  if(barrel){
    paint=mix(paint,vec3(paint.g),.8);
    matte*=mix(.18,1.,smoothstep(.035,.075,M.g));
  }
  float key=sat(dot(n,normalize(vec3(-.53,.82,.7))));
  float fill=sat(dot(n,normalize(vec3(.78,.15,-.49))));
  float edge=pow(1.-sat(dot(v,n)),3.);
  vec3 r=reflect(-v,n);
  vec3 col=paint*(vec3(.52,.527,.558)+key*vec3(.52,.498,.472)+fill*vec3(.28,.307,.34));
  // Soft, unequal strips of warm and cool light across the curved barrel.
  float rough=shiny?.06:metal?.09:.19;
  float left=lobe(r.x+.76,rough+.12)*lobe(r.y-.06,.91)*smoothstep(-.69,.51,r.z);
  float right=lobe(r.x-.88,rough)*lobe(r.y-.12,.83)*smoothstep(-.59,.16,r.z);
  float strip=lobe(r.x-.52,rough*.67+.049)*lobe(r.y+.08,.86)*smoothstep(.12,.66,r.z);
  float rim=lobe(r.x+.51,rough+.05)*lobe(r.y,.83)*smoothstep(.27,.77,-r.z);
  float overhead=lobe(r.y-1.,rough+.018);
  float shoulder=lobe(r.y-.78,rough)*lobe(r.x+.34,.63)*smoothstep(-.54,.31,r.z);
  float soft=1.-.47*max(paint.r,paint.g);
  vec3 light=vec3(.22,.22,.24)*left + vec3(.174,.193,.227)*right
    +vec3(.25,.23,.205)*overhead+vec3(.12,.113,.106)*shoulder
    +vec3(.245,.223,.204)*strip+vec3(.21,.207,.205)*rim;
  if(barrel || (lensOnStand && shiny)){
    // The same warm aisle light makes a narrow glint on the red enamel
    // and a broader reflection on the satin barrel and rubber grips.
    float width=shiny?.11:kind==1?.43:.29;
    float accent=lobe(r.x-.62,width)*lobe(r.y-.09,.69)*smoothstep(.1,.64,-r.z);
    light+=vec3(.35,.302,.262)*accent*(.49+.51*smoothstep(15.,125.,local.y));
  }
  if(metal){
    // Concentric machining on the R5 flange, centred on the sensor.
    vec2 q=local.xy-vec2(18.3,44.4);
    float phase=length(q)*15.;
    float lathe=sin(phase)*(1.-smoothstep(1.5,4.,fwidth(phase)));
    float polish=.61+.21*sin(r.x*8.+r.z*6.)+.11*cos(r.y*11.);
    col=paint*(polish+.046*lathe)+light*1.64;
  }else{
    col+=light*matte*soft*(shiny?1.58:1.);
    if(kind==7)col+=vec3(.005,.061,.095)*sin(r.x*3.+r.y*2.7);
  }
  col+=vec3(.245,.228,.219)*edge*matte;
  col+=vec3(.115,.079,.052)*smoothstep(.055,.78,-n.y)*matte;
  col+=vec3(.14,.092,.045)*exp(-local.y/11.)*sat(-n.y+.23);
  col*=.66+.34*smoothstep(0.,7.,local.y);
  col+=grain*(kind==3?.051:shiny?.005:.022);
  if(barrel){
    // Deepen the blacks without clipping detail or dulling reflections.
    float y=dot(col,vec3(.2126,.7152,.0722));
    col*=groove*mix(.39,1.06,smoothstep(.015,.33,y));
  }
  if(cameraBody)col=bodyBlacks(contact*col);
  if(study){
    float h=dot(local.xz,spin.yx);
    float bore=length(local.xz);
    float wall=smoothstep(-.05,.15,-dot(n.yz,vec2(h,dot(local.xz,vec2(-spin.x,spin.y))))/max(1.,bore));
    col*=1.-.67*wall;
    if(abs(n.x)>.94)col*=metal?.61:.46+.005*h;
    col+=vec3(.17,.018,.012)*lobe(n.y+.66,.24);
    col+=vec3(.22,.2,.19)*lobe(n.y-.47,.26)*(.25+.75*groove)*sat(n.z);
    col=col/(1.+.38*col);
    pixel=vec4(mix(col,printTone(col,n),.57),1.);return;
  }
  pixel=vec4(relief.w==0.?col:printTone(col,n),1.);
}`;

window.createFoyerGear=function(gl,sceneProgram,texture,schedule){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  // Let the driver compile in parallel with the entrance. Reading status
  // or uniform locations before we need them would wait for the link.
  let u;
  function prepareProgram(){
    if(u)return;
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    u={};
    for(const name of ['eyePos','focal','turn','spin','mirror','base','relief','spread','backdrop','lettering','studio','inspectionLight','cameraBody','lensOnStand']){
      u[name]=gl.getUniformLocation(program,name);
    }
    gl.uniform1i(u.lettering,14);
    gl.uniform1i(u.studio,14);
    gl.useProgram(sceneProgram);
  }
  const small=new Map(), full=new Map();
  const built=new Map();
  let worker;
  function build(displays,ready){
    if(disposed || worker || !window.Worker || !window.OffscreenCanvas || !source || source.startsWith('file:'))return false;
    // Share the exact versioned builders from this page. Disk previews,
    // blocked workers and immediate arrivals retain the synchronous path.
    const base=new URL('.',source).href;
    const scripts=Array.from(document.scripts,s=>s.src).filter(src=>
      src.startsWith(base) && /^foyer-(models|rf|ef|r5|blueprint-lens)\.js(\?|$)/.test(src.slice(base.length)));
    try {
      worker=new Worker(new URL('foyer-worker.js?v=1',source));
      worker.onmessage=({data:mesh})=>{
        const display=displays.find(d=>d.model===mesh.items[0].display.model);
        if(disposed || small.has(display))mesh.sheet.close();
        else {
          built.set(display,mesh);
          ready(display);
        }
      };
      worker.onerror=e=>{
        e.preventDefault();
        worker.terminate();
        if(!disposed)for(const d of displays)if(!small.has(d) && !built.has(d))ready(d);
      };
      worker.postMessage({scripts,models:displays.map(d=>d.model)});
    } catch {worker?.terminate();return false;}
    return true;
  }
  function upload(display,compact){
    const mesh=compact && built.get(display);
    if(mesh)built.delete(display);
    const {items,vertices,indices,sheet,stride}=mesh || window.foyerMeshes([display],compact);
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    let offset=0;
    const attributes=display.study?[3,3,4,2,1]:[3,3,4,2];
    attributes.forEach((size,i)=>{
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride*4,offset);
      offset+=size*4;
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    const labels=texture(14,sheet);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,4);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    if(mesh)sheet.close();
    else sheet.width=sheet.height=1;
    const bytes=indices.BYTES_PER_ELEMENT;
    const type=bytes===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
    const item={...items[0],display,vao,vbo,ibo,labels,bytes,type};
    (compact?small:full).set(display,item);
    return item;
  }
  let environment=null,lastInspection=null,disposed=false;
  function lightStudio(inspection){
    // Retry a failed load on the next opening only, never per frame or tile.
    if(environment||lastInspection===inspection)return;
    lastInspection=inspection;
    studioMap().then(image=>{
      // Until the map arrives (or if unavailable), retain the foyer lights.
      if(disposed||environment||!image||gl.isContextLost())return;
      environment=texture(15,image,false,false);
      schedule();
    });
  }
  function draw(v,mirror,visible,detail=false,settled=false,portrait=null){
    prepareProgram();
    gl.useProgram(program);
    gl.uniform3f(u.eyePos,v.x,v.height,v.z);
    gl.uniform4f(u.turn,v.s,v.c,v.sp,v.cp);
    gl.uniform2f(u.focal,1/v.w,1/v.h);
    gl.uniform1f(u.mirror,mirror);
    gl.uniform1i(u.inspectionLight,detail&&environment?1:0);
    if(detail){
      gl.uniform1i(u.studio,environment?15:14);
      gl.uniform1i(u.backdrop,1);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.uniform1i(u.backdrop,0);
    }
    for(const d of visible){
      // Wait for a pause before building close-up geometry during a pan.
      // Once cached it stays available for the next approach or inspection.
      let compact=!!portrait;
      if(!portrait&&!detail){
        const ahead=(d.x-v.x)*v.s-(d.z-v.z)*v.c;
        const depth=ahead*v.cp+(d.top+d.height*d.scale/2-v.height)*v.sp;
        const close=mirror>0 && v.pixels*d.scale>1.6*depth;
        compact=!(close && (settled || full.has(d)));
      }
      const item=(compact?small:full).get(d) || upload(d,compact);
      gl.bindVertexArray(item.vao);
      gl.activeTexture(gl.TEXTURE0+14);
      gl.bindTexture(gl.TEXTURE_2D,item.labels);
      const a=portrait ? portrait.angle : detail?0:d.angle;
      gl.uniform1i(u.cameraBody,d.model==='r5'?1:0);
      // Inspection also uses the gallery lights while the studio map loads.
      gl.uniform1i(u.lensOnStand,!detail && d.model!=='r5'?1:0);
      gl.uniform2f(u.spin,Math.sin(a),Math.cos(a));
      if(portrait){
        const {x,y,z}=portrait, body=d.model==='r5', tilt=d.study?.205:body?.21:.65;
        if(d.study)gl.uniform1f(u.spread,portrait.spread);
        gl.uniform4f(u.relief,x,y,z,d.study?4.08:d.side*(body?3.58:3.43));
        gl.uniform4f(u.base,d.study?1:0,d.height/2,Math.cos(tilt),Math.sin(tilt));
      }else if(detail)gl.uniform4f(u.base,0,-d.height/2,0,1);
      else gl.uniform4f(u.base,d.x,d.top+.12,d.z,d.scale);
      gl.drawElements(gl.TRIANGLES,item.count,item.type,item.first*item.bytes);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.drawElements(gl.TRIANGLES,item.ink+item.inkCount-item.blend,item.type,item.blend*item.bytes);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    if(portrait){
      gl.uniform4f(u.relief,0,0,0,0);
      gl.uniform1f(u.spread,0);
    }
    gl.bindVertexArray(null);
    gl.useProgram(sceneProgram);
  }
  function inspect(inspection,w,h){
    lightStudio(inspection);
    const {display,azimuth:a,elevation:e,zoom}=inspection;
    const distance=395,s=-Math.sin(a),c=Math.cos(a),sp=-Math.sin(e),cp=Math.cos(e);
    const width=display.model==='r5'?185:128, height=display.model==='r5'?170:211;
    const lens=distance*zoom*Math.min(w/width,h/height);
    draw({x:-distance*s*cp,z:distance*c*cp,height:-distance*sp,
      s,c,sp,cp,w:w/(2*lens),h:h/(2*lens)},1,[display],true);
  }
  function dispose(){
    disposed=true;
    worker?.terminate();
    for(const mesh of built.values())mesh.sheet.close();
    built.clear();
    if(environment)gl.deleteTexture(environment);
    for(const item of [...small.values(),...full.values()]){
      gl.deleteVertexArray(item.vao);gl.deleteBuffer(item.vbo);gl.deleteBuffer(item.ibo);
      gl.deleteTexture(item.labels);
    }
    small.clear();full.clear();
    gl.deleteProgram(program);
  }
  // Warm only the moving-view mesh. A direct foyer arrival may have
  // already populated this cache in draw(), including via a reflection.
  function prepare(display){
    if(disposed || small.has(display))return;
    upload(display,true);
    gl.bindVertexArray(null);
  }
  return {draw,inspect,build,prepareProgram,prepare,dispose};
};
})();
