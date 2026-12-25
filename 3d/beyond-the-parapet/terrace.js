'use strict'
// Beyond the Parapet. Units are metres, with positive d toward the ridge.
// All atlas coordinates refer to Nathan's print or his other photographs.
window.makeTerrace=function({renderer,T,scene,tex,time,eye,F,CX,CY,FW,FH,coarse,D}){
const {sin,cos,sqrt,pow,PI,min,max,abs,hypot}=Math,TAU=2*PI
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>min(b,max(a,x))
const X=(u,d)=>(u-CX)*d/F,H=(y,d)=>eye+(CY-y)*d/F,U=(x,d)=>CX+x*F/d,V=(h,d)=>CY+(eye-h)*F/d
const obstacles=[]
// Texture coordinates carried in homogeneous form keep the masonry, the
// paving and the projecting details registered along the same camera rays.
let buildingStreet=false
function v(x,h,d,u=0,y=0,l=1,q=1){
 if(buildingStreet)h+=streetHeight(x)
 return [x,h,d,u,y,l,q]
}
const grade=.082,crest=-15.8,streetHeight=x=>grade*min(0,x-crest)
const district=(x,d)=>d>18?2:d<1?0:1
const {tri,quad,grid,build}=window.walkGeometry(eye,{paint:district,leaf:district,canopy:district,pantile:(x,d)=>Math.floor(x/5)})
const tint=(color,s)=>typeof color==='number'?color*s:color.map(c=>c*s)
function wall(k,x,d,X,D,lo,hi,shade=1,rect){
 let [u,y,a,b]=rect||[0,0,hypot(x-X,d-D),hi-lo]
 quad(k,v(x,hi,d,u,y,shade),v(X,hi,D,a,y,shade),v(X,lo,D,a,b,shade),v(x,lo,d,u,b,shade))
}
function plane(k,a,b,d,e,h,shade=1){
 quad(k,v(a,h,d,a,d,shade),v(b,h,d,b,d,shade),v(b,h,e,b,e,shade),v(a,h,e,a,e,shade))
}
function box(k,x,h,d,w,H,z,l=1){
 const a=x-w/2,b=x+w/2,c=d-z/2,e=d+z/2,top=h+H
 wall(k,a,c,b,c,h,top,l)
 wall(k,a,e,b,e,h,top,tint(l,.89))
 wall(k,a,c,a,e,h,top,tint(l,.8))
 wall(k,b,c,b,e,h,top,tint(l,.91))
 plane(k,a,b,c,e,top,tint(l,1.115));plane(k,a,b,c,e,h,tint(l,.58))
}
function bar(start,end,r,color,n=7,k='paint'){
 const [x,h,d]=start,[a,b,c]=end
 let dir=new T.Vector3(a-x,b-h,c-d).normalize()
 let u=new T.Vector3(abs(dir.y)>.95?1:0,abs(dir.y)>.95?0:1,0).cross(dir).normalize()
 let q=u.clone().cross(dir)
 grid(k,n,1,(s,t)=>{
  let angle=TAU*s,L=r*cos(angle),R=r*sin(angle),m=u.y*cos(angle)+q.y*sin(angle)
  return v(mix(x,a,t)+u.x*L+q.x*R,mix(h,b,t)+u.y*L+q.y*R,mix(d,c,t)+u.z*L+q.z*R,s,t,tint(color,.84+.16*m+.12*sin(angle+.7)))
 })
}
function lathe(k,x,d,profile,l=1,n=28){
 grid(k,n,profile.length-1,(s,t,i,j)=>{
  const a=s*TAU,[h,r,c=1]=profile[j]
  return v(x+sin(a)*r,h,d+cos(a)*r,s,h,tint(l,(.84+.13*cos(a+1.8)+.06*sin(4*a))*c))
 })
}
function shadow(x,d,rx,rz,h=0,amount=.52){
 grid('contact',18,1,(s,t)=>v(x+rx*t*cos(TAU*s),h+.008,d+rz*t*sin(TAU*s),t*cos(TAU*s),t*sin(TAU*s),amount))
}
let seed=1760
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const away={value:0},t=1.30
tex.sign=casaLettering(T)
const casa=window.addCasa({v,quad,wall,plane,box,bar,lathe,shadow,tint,D,obstacles})
const vertex=`
attribute vec3 uvq,light;
varying vec3 q,l,pt;
uniform float tm;
void main(){
 q=uvq;l=light;pt=position;
 #if defined(MAT_leaf)
  pt.xy+=vec2(.012,.005)*sin(tm*1.84+position.x*4.+position.z*2.)*uvq.y;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
}`
const fragment=`
uniform mat4 lightMatrix;
uniform float texel;
uniform sampler2D sunMap,patina;
uniform sampler2D photoMap,base,cliff,roof,lettering;
uniform float tm,away;
#if defined(MAT_pane) || defined(MAT_glazing)
uniform samplerCube squareView;
uniform vec3 probeEye;
// Approximate the intersection with the far side of the square before
// looking up the reflection, so separate windows see different buildings.
vec3 reflectedSquare(vec3 p,vec3 r){
 vec3 box=vec3(19.,17.,22.);
 vec3 offset=clamp(p-probeEye,-box+.1,box-.1);
 vec3 t=(box-sign(r)*offset)/max(abs(r),vec3(.0001));
 return textureCube(squareView,offset+r*min(t.x,min(t.y,t.z)),1.25).rgb;
}
#endif
varying vec3 q,l,pt;
const vec2 corner=vec2(${casa.right},${casa.front});
const vec2 passage=vec2(${casa.aisle},${casa.end});
const float rear=${casa.back};
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1329,.1433,.1527));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fold(float p){return abs(fract(.5*p)*2.-1.);}
vec2 fold(vec2 p){return abs(fract(.5*p)*2.-1.);}
vec2 inv(vec2 p){return vec2(p.x,1.-p.y);}
vec3 photo(vec2 p){return texture2D(photoMap,inv(p/vec2(1600.,1066.6667))).rgb;}
vec3 chip(vec2 uv){
 // Unshadowed areas of limestone in the original facing.
 vec2 p=vec2(486.,753.)+fold(uv*vec2(2.05,4.65))*vec2(99.,42.);
 vec3 grain=photo(p);
 vec2 sub=vec2(177.,807.)+fold(uv*vec2(.92,3.28))*vec2(171.,45.);
 return .66*grain+.34*photo(sub);
}
vec3 stone(vec2 p,vec2 size,float mortar){
 float row=floor(p.y/size.y);
 vec2 st=p/size+vec2(hash(vec2(row,49.))*1.78,0.);
 #ifdef MAT_ashlar
  // Offset each shared vertical joint once to keep adjoining stones fitted.
  float cell=floor(st.x);
  float x0=cell+.44*(hash(vec2(cell,row))-.5);
  if(st.x<x0)cell-=1.;
  else if(st.x>cell+1.+.44*(hash(vec2(cell+1.,row))-.5))cell+=1.;
  float start=cell+.44*(hash(vec2(cell,row))-.5);
  float span=cell+1.+.44*(hash(vec2(cell+1.,row))-.5)-start;
  st.x=cell+(st.x-start)/span;
  size.x*=span;
 #endif
 vec2 seed=floor(st),f=fract(st);
 vec2 joint=(.5-abs(f-.5))*size;
 vec2 off=vec2(hash(seed),hash(seed+8.));
 vec3 c=chip(f*size+off*7.62);
 c*=.958+.066*off.x+.04*(noise(p*2.3)-.5);
 c+=vec3(.04,.016,-.013)*(off.y-.43);
 float a=min(joint.x,joint.y)+.0016*(noise(87.*p)-.5);
 #ifdef MAT_ashlar
  // Beds vary in porosity and iron content. Erosion breaks the arrises first.
  float shell=noise(21.*p+off*17.)*.6+noise(64.*p)*.4;
  float erosion=smoothstep(.54,.86,shell);
  a-=.008*erosion;
  c*=.946+.108*off.y+.13*(shell-.5);
  c-=vec3(.073,.094,.113)*smoothstep(.65,.88,noise(p*4.1+off)+.15*shell);
  c*=1.-(.076+.15*erosion)*(1.-smoothstep(.002,.016,a));
 #endif
 float aa=clamp(max(fwidth(p.x),fwidth(p.y))*.39,.0004,.009);
 float seam=1.-smoothstep(.0018-aa,.0026+aa,a);
 float bevel=1.-smoothstep(.004-aa,.005+aa,a);
 float side=joint.x<joint.y?step(.5,f.x):step(.5,f.y);
 c*=1.+(side-.4)*.092*bevel;
 return mix(c,c*mortar,seam);
}
vec3 wallSurface(vec2 p){
 vec3 c=stone(p,vec2(.677,.304),1.085);
 float wear=noise(p*3.3)*.47+noise(p*17.)*.36+noise(p*78.)*.17;
 c-=(1.-smoothstep(.03,.16,p.y))*vec3(.15,.146,.123)*wear;
 return c*(.97+.05*wear);
}
vec3 ground(vec2 p){
 vec2 pos=p+vec2(.09,0.);
 float band=abs(pos.x-4.*floor(pos.x/4.+.5));
 vec3 c=stone(vec2(p.x-.8,p.y),vec2(.718,.344),.81)*vec3(1.045,1.047,1.06);
 if(band<.074)c=stone(pos.yx,vec2(.46,.148),.88)*vec3(.876,.89,.92);
 else if(band>1.888)c=stone(pos.yx,vec2(.445,.224),.85)*vec3(.928,.933,.95);
 float dust=(noise(p*6.)-.45)*.024+(noise(p*121.)-.4)*.024;
 c+=dust;
 float edge=min(min(12.34-p.y,8.19-p.x),min(p.x+53.,p.y+7.2));
 edge=min(edge,length(max((p-corner)*vec2(1.,-1.),0.)));
 c*=.88+.12*smoothstep(-.015,.34,edge);
 return c;
}
vec3 clouds(vec2 p){
 float a=p.x,alt=p.y;
 float s=.5+asin(sin(a*4.0))/3.14159265;
 float drift=tm*.00061;
 float u=.044+.886*fold(.041+s+drift);
 float offset=.029+.015*sin(a*7.);
 float y=492.-(alt-offset)*2030.;
 float edge=1.-smoothstep(461.,512.,y);
 vec3 c=photo(vec2(1510.*u,clamp(y,12.,514.)));
 c=mix(vec3(.605,.705,.789)+.05*noise(vec2(a*16.,alt*67.)),c,edge);
 float up=smoothstep(.15,.44,alt);
 vec3 zenith=mix(vec3(.014,.442,.623),vec3(.019,.245,.46),smoothstep(.28,1.36,alt));
 c=mix(c,zenith,up);
 c=mix(c,vec3(.62,.728,.797),1.-smoothstep(-.075,.02,alt));
 #if defined(MAT_sky)
  // The cloud bank above Casa stays at infinity as you approach the arches.
  // Fade inside the clear sky above its sloping roofline.
  float cx=(a+1.69)/1.59+drift*.36;
  float cy=468.-alt*865.;
  float crest=396.-87.*cx;
  float fade=smoothstep(.02,.21,cx)*(1.-smoothstep(.77,.99,cx))
             *smoothstep(4.,106.,cy)*(1.-smoothstep(crest-72.,crest,cy));
  if(fade>0.){
   vec3 bank=texture2D(base,inv(vec2(cx,cy/853.))).rgb;
   c=mix(c,bank,fade*.94);
  }
 #endif
 return c+vec3(.36,.29,.18)*pow(max(0.,dot(normalize(pt),normalize(vec3(-.86,1.,.54)))),7.);
}
void main(){
 vec2 uv=q.xy/q.z;
 vec3 world=vec3(pt.x,pt.y+1.62,-pt.z);
 vec2 p=world.xz+world.y*vec2(.38,.93);
 float alpha=1.;
 vec3 rgb;
 #if defined(MAT_sky)
  rgb=clouds(uv);
  if(uv.y<.002){
   float u=fold(uv.x*.77+.54);
   float b=max(0.,-uv.y);
   vec3 back=texture2D(cliff,inv(vec2(.02+.96*u,.212+min(b,1.)*.65))).rgb;
   rgb=mix(rgb,back,smoothstep(.014,.11,b));
  }
 #elif defined(MAT_fields)
  rgb=texture2D(base,inv(uv)).rgb;
  if(uv.y>.865){
   vec2 b=vec2(.025+.95*uv.x,.46+(uv.y-.865)*1.9);
   vec3 strata=texture2D(cliff,inv(b)).rgb;
   rgb=mix(rgb,strata*vec3(.91,1.,1.12),smoothstep(.865,1.,uv.y));
  }
  float haze=.15*(1.-smoothstep(.35,.71,uv.y));
  rgb=mix(rgb,vec3(.39,.52,.63),haze);
 #elif defined(MAT_gorge)
  rgb=texture2D(cliff,inv(uv)).rgb;
  rgb=mix(rgb*vec3(.94,.965,1.),vec3(.46,.612,.722),.25*(1.-smoothstep(.16,.61,uv.y)));
 #elif defined(MAT_belfry)
  rgb=texture2D(base,inv(uv)).rgb;
  if(rgb.b-rgb.r>.115)discard;
 #elif defined(MAT_casa)
  // Perspective-correct samples of the entrance, in the supplied frame's pixels.
  vec2 st=inv(uv/vec2(1280.,853.));
  rgb=texture2D(base,st).rgb;
  vec2 label=inv(vec2(world.x+14.4,4.3-world.y)*vec2(.125,.8));
  vec2 dx=dFdx(label),dy=dFdy(label);
  if(world.z<=corner.y+.001&&label.y>.33&&label.x>0.&&label.x<1.){
   vec4 name=textureGrad(lettering,label,dx,dy);
   rgb=mix(rgb,name.rgb,name.a*smoothstep(.33,.355,label.y));
  }
  // Porous cut stone, with fine mottling independent of the photo pixels.
  vec2 grain=world.xy+world.z*vec2(.37,.09);
  vec3 pores=chip(grain*1.36);
  rgb*=1.+.31*(pores.r-.866)+.048*(noise(grain*119.)-.5);
  rgb*=.86+.14*smoothstep(.0,.17,4.27-world.y);
 #elif defined(MAT_sign)
  rgb=texture2D(base,inv(uv/vec2(4096.,640.))).rgb;
 #elif defined(MAT_glazing)
  vec3 ray=normalize(pt-cameraPosition);
  vec3 faceNormal=normalize(cross(dFdx(pt),dFdy(pt)));
  vec3 sky=reflectedSquare(pt,reflect(ray,faceNormal));
  float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  float pleat=sin(uv.x*34.+world.x*4.+.16*sin(uv.y*8.));
  float curtain=smoothstep(.42,.5,uv.x+.025*uv.y)*(.76+.24*pleat);
  rgb=vec3(.124,.097,.084)+curtain*vec3(.143,.164,.15);
  rgb+=sky*(.21+.52*pow(1.-abs(ray.z),3.));
  rgb*=.51+.49*smoothstep(.04,.24,edge);
 #elif defined(MAT_arcade)
  rgb=stone(uv,vec2(.718,.344),.72)*vec3(1.07,1.,.95);
  float pool=abs(fract((world.x-passage.x-.996)/2.34+.5)-.5);
  rgb*=.79+.25*(1.-smoothstep(.08,.5,pool));
 #elif defined(MAT_ledge)
  rgb=wallSurface(vec2(world.x,world.y-.002));
  rgb*=mix(vec3(.72,.719,.772),vec3(1.),smoothstep(1.566,1.638,world.x-corner.x));
 #elif defined(MAT_cap)
  rgb=stone(uv,vec2(.771,.402),.85)*vec3(1.065,1.064,1.061);
  rgb*=mix(vec3(.72,.719,.772),vec3(1.),smoothstep(-.036,.036,world.x-corner.x-(world.z-corner.y)*.71));
 #elif defined(MAT_road)
  rgb=ground(uv);
  // Worn wheel tracks and limestone gutters down the incline.
  if(world.x< -14.){
   float lane=smoothstep(14.,19.,-world.x);
   float gutter=abs(world.z-3.45);
   float grain=noise(uv*117.)*.12+noise(uv*23.)*.055;
   float track=abs(abs(world.z-3.45)-1.03);
   vec3 road=vec3(.558,.536,.514)+grain+.072*noise(uv*.64)-.046*(1.-smoothstep(.08,.49,track));
   float edge=5.49+.033*noise(uv*9.);
   rgb=mix(rgb,road,lane*(1.-smoothstep(edge,edge+.038,gutter)));
   rgb*=1.-lane*.16*(1.-smoothstep(.0,.24,abs(edge-gutter)));
  }
 #elif defined(MAT_ground)
  rgb=ground(uv);
  if(world.z< -6.5){
   float dist=min(abs(world.x-3.3),abs(world.x-7.78));
   if(dist<.13)rgb=stone(uv.yx,vec2(.41,.13),.71)*.78;
  }
 #elif defined(MAT_cut) || defined(MAT_rubble) || defined(MAT_ashlar) || defined(MAT_plaster) || defined(MAT_outcrop)
  vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
  vec2 surface=abs(normal.y)>.72?world.xz:vec2(abs(normal.x)>abs(normal.z)?world.z:world.x,world.y);
  vec2 drift=vec2(noise(surface*.74),noise(surface*.46+12.));
  vec2 worn=fold(surface*vec2(.32,.242)+.135*drift);
  vec3 aged=texture2D(patina,inv(worn)).rgb;
  float weather=dot(aged,vec3(.35,.54,.11));
  vec2 fine=surface+.022*noise(4.1*surface)+.009*noise(surface*19.);
  float stain=noise(.71*surface)+.33*noise(5.1*surface);
  #if defined(MAT_rubble) || defined(MAT_outcrop)
   rgb=vec3(.84,.808,.756)*(.94+.083*stain+.085*(weather-.5));
   #if defined(MAT_outcrop)
    rgb*=vec3(.85,.79,.68)*(.67+.55*noise(surface*.81)+.24*noise(surface*5.4));
   #endif
  #elif defined(MAT_ashlar)
   rgb=stone(fine*.52+surface*.48,vec2(.55,.287),.741)*(.93+.093*stain);
   rgb*=vec3(.91,.939,.956)*(.73+.29*weather);
  #elif defined(MAT_cut)
   rgb=chip(surface*.9)*(.951+.064*stain+.036*(noise(surface*83.)-.5));
  #else
   // Broken limewash with narrow rain trails over a wider undercoat.
   vec2 washUV=surface*vec2(1.,.39)+.075*drift;
   float runoff=noise(washUV*vec2(19.,1.7))*.56+noise(washUV*vec2(54.,3.))*.44;
   float damp=smoothstep(.54,.9,.49*noise(washUV*2.3)+.26*runoff+.25*noise(surface*9.));
   float lime=noise(surface*7.2+.35*drift)*.55+noise(surface*31.)*.28+.17*noise(surface*103.);
   float chipEdge=smoothstep(.65,.78,lime+.21*(.55-weather));
   rgb=mix(aged,vec3(.934,.858,.794),.62)*(.948+.07*stain);
   rgb*=1.+.17*(lime-.5)-.075*(runoff-.5);
   rgb-=vec3(.103,.109,.105)*damp+vec3(.094,.108,.112)*chipEdge;
  #endif
  rgb*=mix(.82,1.,smoothstep(0.,.56,world.y-.082*min(0.,world.x+15.8)));
 #elif defined(MAT_timber)
  vec2 wood=vec2(world.x+world.z,world.y);
  float board=floor(wood.x*6.);
  float fibre=wood.x+.005*noise(wood*vec2(11.,2.1))+.014*noise(wood*1.6);
  float curl=noise(vec2(fibre*38.,wood.y*1.8));
  float rings=noise(vec2(fibre*167.+2.8*curl,wood.y*4.));
  float fineGrain=noise(vec2(fibre*485.,wood.y*13.));
  float closeUp=1.-smoothstep(.001,.009,fwidth(fibre));
  float grain=.22*(curl-.5)+closeUp*(.33*(rings-.5)+.14*(fineGrain-.5));
  rgb=vec3(1.01+.105*(hash(vec2(board,2.))-.5))+grain*vec3(.91,1.08,1.21);
  rgb*=.81+.19*smoothstep(.03,.47,world.y);
 #elif defined(MAT_lime)
  if(world.x<corner.x+.03){
   // Fine plaster grain on the shaded walls. Using the elevation for
   // both texture axes here would stretch a diagonal streak up each pier.
   vec2 grain=vec2(world.x+.69*world.z,world.y+.138*world.z);
   rgb=vec3(.934,.863,.82)+.042*(noise(grain*2.1)-.5)+.028*(noise(grain*136.)-.5);
  }else rgb=chip(p*.84)*(1.008+.074*(noise(p*1.86)-.47)+.025*noise(p*61.));
  rgb*=.981+.04*noise(p*19.)+.044*(noise(p*.71)-.55);
  if(world.z>19.){
    float side=world.x*.948+world.z*.319-9.507;
    float shadow=smoothstep(-.082,.067,side*.71-world.z*.61+world.y+16.);
    rgb*=mix(vec3(.56,.602,.69),vec3(.941,.96,.99),shadow);
  }
 #elif defined(MAT_towerStone)
  vec2 course=uv+.009*noise(uv*14.);
  rgb=stone(course,vec2(.63,.31),.77)*vec3(.968,.977,.99);
  rgb*=.932+.116*noise(world.xy+world.z);
  rgb*=.95+.09*noise(uv*5.3)+.09*(noise(uv*29.)-.5);
 #elif defined(MAT_wrought) || defined(MAT_bronze)
  vec2 steel=vec2(world.x+world.z,world.y);
  float scale=noise(steel*74.)*.54+noise(steel*13.)*.46;
  rgb=vec3(.83+.36*scale);
  #ifdef MAT_wrought
   rgb+=vec3(.42,.134,.031)*smoothstep(.67,.86,scale);
  #endif
 #elif defined(MAT_paint)
  rgb=vec3(.968+.052*noise(p*11.)+.026*noise(p*105.));
 #elif defined(MAT_leaf)
  rgb=vec3(.88+.22*uv.y);
 #elif defined(MAT_canopy)
  // Break the outlines with leaf clusters sampled from the scrub below the town.
  vec2 st=vec2(pt.x+.12*pt.y,pt.z+.21*pt.y);
  float n=noise(st*11.)*.53+noise(st*28.)*.47;
  float rim=length(uv);
  if(rim>.55+.62*n)discard;
  vec2 b=vec2(.538,.744)+vec2(.374,.179)*fold(st*vec2(.58,.96)+.085*n);
  vec3 c=texture2D(cliff,inv(b)).rgb;
  rgb=c*vec3(.75,.795,.57)+vec3(.041,.052,.046);
  rgb*=.54+n*.88;
 #elif defined(MAT_stucco) || defined(MAT_room) || defined(MAT_coping) || defined(MAT_deck)
  // Sample the sunlit plaster beside the roof door in NR5_1774. Map in
  // metres on each face, with larger stains independent of the grain.
  vec2 st=uv+vec2(.31*world.x,.21*world.z);
  vec2 sampleUV=vec2(.928,.439)+vec2(.063,.118)*fold(st*vec2(.83,.67));
  vec3 plaster=texture2D(roof,inv(sampleUV)).rgb;
  float fleck=noise(st*27.);
  float wash=noise(st*vec2(3.48,.79)+.24*fleck);
  float patina=smoothstep(.59,.99,wash+.196*fleck);
  rgb=mix(vec3(1.),plaster*vec3(1.139,1.209,1.274),.54);
  rgb*=.961+.08*fleck-.075*patina;
  #ifdef MAT_stucco
   float height=world.y+1.51;
   if(height<0.){
    float below=mod(-height,3.74);
    float eaves=1.-smoothstep(.18,.42,below);
    rgb*=1.-.255*eaves-.082*patina*(1.-smoothstep(.28,1.07,below));
   }else{
    // Moisture and dirt along the deck, shade under the coping.
    rgb*=1.-(.39+.31*wash)*(1.-smoothstep(.03,.172,height+.047*fleck));
    rgb*=1.-.21*smoothstep(.88,1.017,height)*(1.-smoothstep(1.026,1.12,height));
   }
  #elif defined(MAT_room)
   rgb*=.68+.32*smoothstep(-1.51,-1.26,world.y);
   rgb*=1.-.19*smoothstep(2.02,2.25,world.y);
  #elif defined(MAT_coping)
   float seam=abs(fract(uv.x*1.43+.5)-.5);
   rgb*=.802+.16*fleck+.123*noise(st*9.);
   rgb*=1.-.24*(1.-smoothstep(.002,.021,seam));
  #else
   vec2 slab=abs(fract(uv*vec2(1.55,2.6))-.5);
   rgb*=.91+.105*hash(floor(uv*vec2(1.55,2.6)));
   rgb*=1.-.21*smoothstep(.471,.5,max(slab.x,slab.y));
   float edge=min(min(uv.x,12.72-uv.x),min(uv.y,7.65-uv.y));
   rgb*=.52+.48*smoothstep(.19,.78,edge);
  #endif
 #elif defined(MAT_pane)
  // A reflection of the opposite ridgeline moves with the viewer.
  vec3 normal=normalize(cross(dFdx(pt),dFdy(pt)));
  vec3 dir=normalize(pt-cameraPosition);
  vec3 reflection=reflect(dir,normal);
  vec2 hills=vec2(.27+.46*reflection.x,.62-.78*reflection.y);
  vec3 view=texture2D(base,inv(fold(hills))).rgb;
  float fresnel=1.-abs(dot(dir,normal));
  float curtain=.43+.36*sin(uv.x*37.)+.21*sin(uv.x*19.);
  rgb=vec3(.054,.053,.053)+mix(vec3(dot(view,vec3(.3,.55,.15))),view,.22)*(.18+.32*fresnel)+.034*curtain;
  float skyShare=smoothstep(-.11,.39,reflection.y);
  vec3 skyTint=mix(vec3(.41,.48,.53),vec3(.16,.36,.49),smoothstep(.08,.82,reflection.y));
  float glassVariation=.78+.26*noise(floor(world.xz*1.53)+floor(world.y*.3));
  rgb=mix(rgb,skyTint*glassVariation,.48*skyShare+.13*fresnel);
  if(world.z<20. || (pt.x>8.25 && abs(normal.x)>.95 && world.y>4.)){
   vec3 reflected=reflectedSquare(pt,reflection);
   float F=.042+.958*pow(clamp(fresnel,0.,1.),5.);
   // Combine transmitted interior and reflected light in linear space.
   rgb=sqrt(mix(rgb*rgb*.67,reflected*reflected,min(.72,F+.044)));
  }
  rgb*=.59+.41*smoothstep(.0,.14,min(uv.x,1.-uv.x));
 #elif defined(MAT_pantile)
  float clay=hash(vec2(floor(uv.x),floor(world.y*2.+.45)));
  rgb=mix(vec3(.558,.277,.177),vec3(.806,.478,.321),clay);
  rgb*=.93+.134*noise(uv*vec2(4.,11.));
 #elif defined(MAT_tile)
  float tile=fract(uv.x*8.3);
  rgb=vec3(.71,.418,.283)*(.74+.36*sin(3.14159*tile)+.22*hash(vec2(floor(uv.x*8.3),floor(uv.y*2.5))));
 #elif defined(MAT_overhang)
  // Contact below projecting stone, falling away faster near the ends.
  float ends=1.-smoothstep(.74,1.,abs(uv.x));
  float shade=exp(-4.9*uv.y)*(1.-smoothstep(.73,1.,uv.y));
  float streak=noise(vec2((world.x+world.z)*32.,world.y*1.9));
  gl_FragColor=vec4(.135,.113,.117,l.x*ends*shade*(.78+.41*streak));return;
 #elif defined(MAT_contact)
  gl_FragColor=vec4(.16,.124,.15,l.x*pow(max(0.,1.-dot(uv,uv)),1.55));return;
 #elif defined(MAT_shadow)
  gl_FragColor=vec4(.182,.196,.275,l.x);return;
 #elif defined(MAT_head)
  if(away>=1.)discard;
  rgb=photo(uv);
  alpha=(1.-away)*smoothstep(0.,32.,min(uv.x-704.,875.-uv.x))*smoothstep(558.,592.,uv.y);
  gl_FragColor=vec4(rgb,alpha);return;
 #else
  rgb=texture2D(base,inv(uv)).rgb;
 #endif
 rgb*=l;
 #if defined(MAT_lime) || defined(MAT_casa) || defined(MAT_paint) || defined(MAT_arcade) || defined(MAT_glazing) || defined(MAT_sign)
  // Falloff in the arcade, with daylight reaching the two open ends.
  vec2 bay=world.xz-corner;
  if(world.x>=passage.x-.01&&world.x<=passage.y+.01&&bay.y>0.){
   float endWall=min(world.x-passage.x,passage.y-world.x);
   float depth=smoothstep(.1,1.64,bay.y);
   float edge=min(min(endWall,rear-world.z),4.06-world.y);
   float spill=1.-smoothstep(.24,.36,abs(world.x+6.82-.68*bay.y)-.73);
   float daylight=(1.-smoothstep(.55,1.45,bay.y))*spill;
   float occlusion=.8+.2*smoothstep(-.06,.55,edge);
   rgb*=mix(vec3(1.),vec3(.89,.846,.82)*occlusion,depth);
   rgb*=1.-.22*(1.-smoothstep(.04,.48,world.y))*smoothstep(.24,.55,bay.y);
   rgb+=vec3(.19,.163,.136)*daylight*(1.-smoothstep(.12,.42,world.y));
  }
  if(world.x>corner.x-.02&&world.x<corner.x+.025&&bay.y>.001){
   rgb*=.81+.19*smoothstep(0.,.6,world.y);
  }
  if(bay.x<=.025&&bay.y<.02&&bay.y>-.17){
   rgb*=.76+.24*smoothstep(.0,.23,world.y);
  }
 #endif
 #if !defined(MAT_sky) && !defined(MAT_fields) && !defined(MAT_gorge) && !defined(MAT_head) && !defined(MAT_ledge) && !defined(MAT_cap)
  vec3 N=normalize(cross(dFdx(pt),dFdy(pt)));
  vec3 L=normalize(vec3(-.825,1.,.355));
  float facing=dot(N,L);
  vec3 sc=(lightMatrix*vec4(pt+N*(1.24*texel*63.),1.)).xyz*.5+.5;
  if(all(lessThan(abs(sc.xy-.5),vec2(.498)))){
   float shade=0.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float blocker=texture2D(sunMap,sc.xy+vec2(float(i),float(j))*texel*.89).r;
    shade+=smoothstep(.00008,.00031,sc.z-blocker);
   }
   float occlusion=shade/9.;
   #if defined(MAT_ground)
    rgb*=mix(vec3(1.),vec3(.636,.688,.795),occlusion);
   #elif defined(MAT_cut) || defined(MAT_ashlar) || defined(MAT_plaster) || defined(MAT_rubble) || defined(MAT_timber) || defined(MAT_outcrop)
    float shadowed=max(occlusion,1.-smoothstep(-.3,.25,facing));
    rgb*=mix(vec3(1.05,1.033,1.018),vec3(.723,.764,.829),shadowed);
   #else
    rgb*=mix(vec3(1.),vec3(.845,.865,.904),occlusion);
   #endif
  }
 #endif
 // Project the source onto the matching terrain and roof surfaces.
 #if defined(MAT_sky) || defined(MAT_fields) || defined(MAT_gorge) || defined(MAT_room) || defined(MAT_coping)
 if(away<1. && world.z>0.){
  vec2 pixel=vec2(800.,594.)+vec2(pt.x,-pt.y)*2490./world.z;
  vec2 edge=min(pixel,vec2(1600.,1066.6667)-pixel);
  #if defined(MAT_sky) || defined(MAT_fields) || defined(MAT_gorge)
   // Keep near silhouettes off the more distant relief during parallax.
   float limitX=mix(1500.,1188.,smoothstep(498.,531.,pixel.y));
   pixel.x=limitX-abs(pixel.x-limitX);
   if(pixel.y>588. && abs(pixel.x-782.)<52.)pixel.x+=112.;
  #endif
  rgb=mix(rgb,photo(pixel),(1.-away)*smoothstep(-1.,mix(96.,181.,sqrt(away)),min(edge.x,edge.y)));
 }
 #endif
 // Register the traveler and the cast shadow on the wall and paving.
 // Keep the surrounding square and skyline continuous in the wide view.
 #if defined(MAT_ground) || defined(MAT_ledge) || defined(MAT_cap) || defined(MAT_lime)
 if(away<1. && world.z>0. && world.z<12.8){
  vec2 a=vec2(800.,594.)+vec2(pt.x,-pt.y)*2490./world.z;
  float blend=smoothstep(-1.,mix(96.,181.,sqrt(away)),min(min(a.x,1600.-a.x),1066.67-a.y));
  rgb=mix(rgb,photo(a),blend*(1.-away));
 }
 #endif
 gl_FragColor=vec4(rgb,alpha);
}
`

// The sky envelops several relief surfaces. Depth decreases from ridge
// to foreground, so the valley and the terrace separate as you walk.
grid('sky',116,54,(s,u)=>{
 const a=(s-.5)*TAU,b=(u-.5)*PI
 return v(sin(a)*cos(b)*640,eye+sin(b)*640,cos(a)*cos(b)*640,a,b)
})
function interpolate(samples,u){
 let i=0
 while(i+2<samples.length&&samples[i+1][0]<u)i++
 const [x,y]=samples[i],[x2,y2]=samples[i+1]
 return mix(y,y2,clamp((u-x)/(x2-x)))
}
const skyline=[[0,255],[72,242],[123,236],[174,219],[233,217],[269,216],[316,226],[336,229],[450,221],[503,221],[577,216],[675,210],[702,212],[753,219],[781,221],[854,238],[900,233]]
function hillside(k,start,end,steps,coordinate){
 grid(k,steps,32,(s,b)=>{
  const a=mix(start,end,s)
  let [u,y,h,r,gain]=coordinate(s,b,a)
  return v(sin(a)*r,eye+h*r,cos(a)*r,u,y,gain)
 })
}
hillside('gorge',-PI,PI,288,(s,b,a)=>{
 const u=foldAngle(s*6+.33),y=.207+.78*b
 return [u,y,-.022-.06*clamp((.52-abs(a))/.19)+.011*sin(a*13)+.002*sin(a*95)-.97*b,280-212*b+.61*sin(a*43)*b,.96]
})
function foldAngle(s){return Math.abs((s+2)%2-1)}
// Run the ridge behind both buildings. Ease the left end of the photograph
// around the corner without changing the forward view or exposing a cut edge.
hillside('fields',-1.87,1.62,360,(s,b,a)=>{
 const u=foldAngle((a+1.36+.57*clamp((-a-.72)/1.15)**2)/1.86+1)
 const start=(interpolate(skyline,u*900)+.85)/600
 const y=mix(start,1.13,b)
 const h=(.393-y)*1.035-.013*(1+sin(6*a))+.00072*sin(155*a)+.0013*sin(a*47.)
 const r=222-175*b+8*sin(4*a)*(1-b)
 // Trace the print horizon in image space, then send each bearing to
 // its own distance. Keep the valley below it continuous on both sides.
 const px=CX+F*Math.tan(clamp(a,-.6,.6))
 const ridge=interpolate([[0,537],[70,551],[166,548],[260,560],[370,553],[550,568],[740,581],[905,598],[1030,601],[1200,595],[1600,610]],px)
 const match=clamp((.52-abs(a))/.19)
 const crest=(CY-ridge)*cos(a)/F+.00038*sin(231*a)
 return [u,y,mix(h,crest-b*.73,match),r,1]
})
// Edge of the limestone square. Each coping slab has a bevel and a
// separate return at the back. The line of paving meets the print.

wall('ledge',casa.join,D,8.22,D,-.02,t-.093)
wall('ledge',casa.join,D+.376,8.22,D+.376,-19,t-.08,.74)
function coping(x,d,X,Z){
 const w=hypot(X-x,Z-d),c=(X-x)/w,s=(Z-d)/w
 const slab=(a,b,h)=>v(x+c*a-s*b,h,d+s*a+c*b,a,b+.01)
 const profile=[[-.002,t-.096],[-.01,t-.091],[-.01,t-.009],[-.003,t],[.373,t],[.38,t-.008],[.38,t-.088],[.369,t-.096]]
 for(let j=1;j<profile.length;j++){
  const [a,b]=profile[j-1],[m,n]=profile[j]
  quad(j===4?'cap':'lime',slab(0,a,b),slab(w,a,b),slab(w,m,n),slab(0,m,n))
 }
}
coping(casa.join,D,8.22,D)
// The traveler's head projects above the coping. Keep this portion at
// the same depth as the wall until the viewer takes their place.
wall('head',X(704,D-.02),D-.02,X(875,D-.02),D-.02,H(664,D-.02),H(558,D-.02),1,[704,558,875,664])


// Roof below the square, measured against NR5_1774. Local u runs along
// a facade, y is elevation and z goes inward from its outside face.
function roofWalk(){
 const angle=.325,c=cos(angle),s=sin(angle),W=12.72,L=7.65,h=-1.51
 const iron=[.107,.111,.12],metal=[.33,.328,.336],wood=[.238,.136,.082]
 const sun=[.974,.931,.866],front=[.563,.501,.474],west=[.254,.266,.306]
 const loc=(a,b)=>[2.62+c*a-s*b,22+s*a+c*b]
 function face([x,d],dx,dz,sign=1){
  const point=(u,y,z=0)=>[x+dx*u-sign*dz*z,y,d+dz*u+sign*dx*z]
  function panel(k,a,b,lo,hi,z,light){
   const P=(u,y)=>v(...point(u,y,z),u,y,light)
   quad(k,P(a,lo),P(b,lo),P(b,hi),P(a,hi))
  }
  function slab(k,a,b,lo,hi,z,Z,light){
   panel(k,a,b,lo,hi,z,light)
   panel(k,a,b,lo,hi,Z,tint(light,.82))
   for(const u of [a,b]){
    const P=(y,t)=>v(...point(u,y,t),t,y,tint(light,u===b?.61:.83))
    quad(k,P(lo,z),P(lo,Z),P(hi,Z),P(hi,z))
   }
   for(const y of [lo,hi]){
    const P=(u,t)=>v(...point(u,y,t),u,t,tint(light,y===hi?1.23:.47))
    quad(k,P(a,z),P(b,z),P(b,Z),P(a,Z))
   }
  }
  function pipe(u,lo,hi,z,r){
   const P=(y,t=z)=>point(u,y,t)
   bar(P(lo),P(hi-.16),r,metal,10)
   bar(P(hi-.175),P(hi,.002),r,metal,10)
   for(let y=hi-.36;y>lo;y-=1.88){
    bar(P(y-.031),P(y+.031),r*1.19,tint(metal,.73),10)
    bar(P(y),P(y,.018),.022,iron,5)
   }
   panel('paint',u+.036,u+.127,lo,hi-.14,-.004,[.241,.227,.239])
  }
  // The curved tile ends, their dark underside and the sloping tops share
  // the same profile. Let MSAA resolve the scallops at oblique angles.
  function tiles(a,b,y,z,Z,light){
   slab('paint',a,b,y-.034,y-.002,z+.004,Z,[.235,.132,.092])
   const n=Math.max(1,Math.round((b-a)/.121)),width=(b-a)/n
   for(let i=0;i<n;i++){
    const x=a+i*width
    grid('pantile',4,2,(t,q,j,k)=>{
     const arch=.028*sin(PI*t),top=y+arch
     const gain=k===0?.42:k===1?.77:1.17
     return v(...point(x+width*t,k===0?y-.024:top+(k===2?.054:0),k===2?Z:z),
       i+.002+.996*t,q,light*gain*(.67+.38*sin(t*PI+.19)))
    })
   }
  }
  function windowBay(a,b,lo,hi,light,id){
   const trim=tint(light,1.17),dark=tint(light,.32)
   // Set the wood and glass behind the opening. Both jambs and the
   // underside of the lintel are visible from the adjacent overlook.
   for(const u of [a,b]){
    const P=(y,z)=>v(...point(u,y,z),z,y,tint(light,u===a?.51:.74))
    quad('stucco',P(lo,0),P(hi,0),P(hi,.211),P(lo,.211))
   }
   slab('stucco',a-.077,a,lo,hi+.02,-.038,0,trim)
   slab('stucco',b,b+.077,lo,hi+.02,-.038,0,trim)
   slab('stucco',a-.099,b+.099,hi,hi+.09,-.071,.217,trim)
   slab('coping',a-.126,b+.126,lo-.093,lo,-.164,.22,tint(trim,1.08))
   panel('paint',a-.092,b+.092,lo-.137,lo-.093,-.003,tint(light,.56))
   const glass=(u,t)=>v(...point(mix(a,b,u),mix(lo,hi,t),.208),u,t,(.84+.13*sin(id*4.31))*(.58+.42*t))
   quad('pane',glass(0,0),glass(1,0),glass(1,1),glass(0,1))
   const frame=tint(wood,.8+.149*cos(id))
   for(const u of [a+.035,b-.035,(a+b)*.5]){
    slab('paint',u-.035,u+.035,lo,hi,.135,.207,frame)
   }
   for(const y of [lo,hi-.082])slab('paint',a,b,y,y+.082,.131,.206,frame)
   panel('paint',a,b,hi-.137,hi-.082,.141,dark)
  }
  function facade(n,w,offset,stride,width,light){
   const bottom=-19
   // Continuous masonry between the window openings avoids a second
   // flush surface behind the glass.
   for(let i=0;i<n;i++){
    const a=offset+i*stride,b=a+width
    panel('stucco',i?a-stride+width:0,a,bottom,h,0,light)
    if(i===n-1)panel('stucco',b,w,bottom,h,0,light)
    let highest=h
    for(let j=0;j<4;j++){
     const y=h-3.74*j,lo=y-2.856,hi=y-.942
     panel('stucco',a,b,hi,highest,0,light)
     windowBay(a,b,lo,hi,light,i+j*7)
     highest=lo
    }
    panel('stucco',a,b,bottom,highest,0,light)
   }
   for(let j=0;j<4;j++){
    const y=h-3.74*j
    slab('stucco',-.079,w+.079,y-.206,y-.031,-.091,-.002,tint(light,1.08))
    slab('paint',-.079,w+.079,y-.235,y-.206,-.087,-.001,tint(light,.61))
    tiles(-.103,w+.103,y-.066,-.129,.018,j?.68:.88)
   }
  }
  function border(n,w,endInset,light,litSide=false){
   const slot=.905,span=w/n
   for(let j=0;j<=n;j++){
    const a=j?(j-.5)*span+slot*.5:endInset
    const b=j===n?w-endInset:(j+.5)*span-slot*.5
    slab('stucco',a,b,h+.002,h+1.016,0,.225,light)
    const base=h+1.016
    slab('coping',a-.023,b+.023,base,base+.084,-.048,.267,tint(light,1.41))
    tiles(a-.031,b+.031,base-.047,-.056,.005,.8)
    if(litSide){
     // Triangle of sunlight across the valley-facing return.
     const lightAt=(u,y)=>v(...point(u,h+y,-.002),u,y,
       tint(sun,.965+.035*sin(u*4)))
     quad('stucco',lightAt(a,.04+a*.134),lightAt(b,.04+b*.134),lightAt(b,.98),lightAt(a,.98))
    }
    if(j===n)break
    const p=(u,y)=>point(b+u,h+y,.102)
    const step=slot/6
    slab('coping',b,b+slot,h,h+.081,-.008,.233,tint(light,.63))
    for(const y of [.139,.809,.955])bar(p(-.01,y),p(slot+.01,y),y>.9?.021:.013,iron,7)
    for(let k=0;k<=6;k++){
     const u=k*step
     bar(p(u,.097),p(u,.956),.012,iron,5)
     bar(p(u,.739),p(u,.785),.024,metal,6)
     if(k===6)break
     for(let sign of [-1,1]){
      const t=u+.5*step
      const mid=p(t+sign*.066,.49)
      bar(p(t,.173),mid,.0097,iron,4)
      bar(mid,p(t,.806),.0097,iron,4)
     }
    }
   }
  }
  return {panel,slab,pipe,facade,border,point}
 }
 const near=face(loc(0,0),c,s),side=face(loc(0,0),-s,c,-1)
 const far=face(loc(W,L),-c,-s),end=face(loc(W,L),s,-c,-1)
 near.facade(4,W,1.16,3.11,1.093,front)
 side.facade(3,L,.855,2.55,1.04,west)
 far.panel('stucco',0,W,-19,h,0,front)
 end.panel('stucco',0,L,-19,h,0,west)
 for(const u of [.67,6.78,12.42])near.pipe(u,h-15,h,-.136,.057)
 // Vent covers and lamp between the front windows.
 for(let [u,y,r] of [[3.31,-1.415,.061],[3.59,-1.74,.044],[3.82,-1.33,.092]]){
  bar(near.point(u,h+y,0),near.point(u,h+y,-.09),r,metal,9)
  near.slab('paint',u-r*.66,u+r*.66,h+y-r*.67,h+y+r*.67,-.105,-.091,[.284,.278,.271])
 }
 const deck=(u,z)=>v(...near.point(u,h,z),u,z,[.78,.72,.656])
 quad('deck',deck(0,0),deck(W,0),deck(W,L),deck(0,L))
 near.border(4,W,0,front)
 side.border(2,L,.226,west,true)
 far.border(4,W,0,[.805,.737,.661])
 end.border(2,L,.226,west)
 // A plaster utility room with its own roof slab, recessed door and
 // downpipe. The lower railing in the source shot belongs in front of it.
 // Align the outer left corner to the roof at print x=1196.
 const room=face(loc(2.84,1.68),c,s)
 const warm=[.943,.882,.798],cream=[.468,.451,.429]
 room.slab('room',0,2.08,h,2.16,.69,1.82,warm)
 room.slab('room',0,.184,h,2.16,0,.69,warm)
 room.slab('room',1.233,2.08,h,2.16,0,.69,warm)
 room.slab('room',.184,1.233,.705,2.16,0,.69,warm)
 room.slab('room',2.08,5.77,h,2.16,0,1.82,tint(warm,.79))
 room.slab('coping',2.164,5.85,2.16,2.274,-.12,1.89,[.804,.744,.685])
 const shade=tint(warm,.43)
 room.slab('room',.183,.19,h,.705,.003,.68,shade)
 room.slab('room',1.227,1.234,h,.705,.003,.68,shade)
 room.slab('room',.184,1.233,.70,.706,.003,.68,shade)
 room.slab('coping',-.074,2.164,2.16,2.274,-.12,1.89,[.804,.744,.685])
 room.slab('paint',.184,1.233,h,.705,.661,.686,[.154,.139,.129])
 for(const u of [.208,.71]){
  room.slab('paint',u,u+.487,h+.065,.644,.646,.66,cream)
  room.slab('paint',u+.035,u+.456,h+.146,.58,.639,.645,tint(cream,.954))
 }
 room.slab('coping',.134,1.291,.705,.807,-.174,-.003,warm)
 room.slab('coping',.084,1.322,h,h+.068,-.13,.68,shade)
 bar(room.point(.74,h+1.1,.61),room.point(.854,h+1.1,.61),.017,metal)
 room.pipe(5.68,h,2.16,-.092,.045)

}

roofWalk()
// The square stays level. Carry the grade through the paving, street
// furniture and camera, leaving the hotel and distant valley level.
buildingStreet=true
window.addSquare({v,quad,tri,grid,wall,plane,box,bar,lathe,shadow,obstacles,tint,random,coarse,casa})
buildingStreet=false
// The valley sits beyond a broken shelf below the roof, well below the coping.
wall('rubble',casa.left,12.62,casa.join,12.62,-24,.04,.81)
wall('rubble',8.22,12.32,26,12.32,-24,0,.77)
function shelf(x,b){
 const ledge=Math.sin(x*.34+b*2)+.48*cos(1.4*x-b*12)+.21*sin(4*x+29*b)
 return [x,-5.7-47*b-17*b*b+ledge*(.74+b),12+46*b+ledge*.64]
}
grid('outcrop',220,50,(u,b)=>v(...shelf(u*94-65,b),u*12,b*8,.89))
for(let j=0;j<180;j++){
 const u=random()*78-55,b=random()*.54
 const [x,h,d]=shelf(u,b)
 if(x>-.6&&x<17&&d<35)continue
 const R=1.3+random()*2.6
 grid('canopy',10,6,(s,t)=>{
  const q=s*TAU,r=sin(PI*t)*(1+.146*sin(5*q+j))
  return v(x+R*r*cos(q),h+1.26+R*.69*cos(PI*t),d+R*r*sin(q),r*cos(q),r*sin(q),1.11-.56*t)
 })
}
// Batch per surface. All materials share clocks and the original camera.
const sunMap={value:null},lightMatrix={value:null},texel={value:0}
const squareView={value:null},probeEye={value:new T.Vector3(0,3.25,3)}
const pbr=window.parapetPBR(T,scene,renderer,fragment,coarse,tex)
build(scene,name=>{
 const overlay=['contact','shadow','head','overhang'].includes(name)
 const uniforms={squareView,probeEye,sunMap,lightMatrix,texel,patina:{value:tex.patina},photoMap:{value:tex.print},base:{value:tex[name]||(name==='sky'?tex.casa:name==='belfry'?tex.bell:(name==='pane'||name==='glazing')?tex.fields:tex.print)},cliff:{value:tex.cliff},roof:{value:tex.roof},lettering:{value:tex.sign},tm:time,away}
 const mat=pbr.make(name,uniforms)||new T.ShaderMaterial({
  side:T.DoubleSide,transparent:overlay,depthWrite:!overlay,
  defines:{['MAT_'+name]:1},
  uniforms,
  vertexShader:vertex,fragmentShader:fragment
 })
 return mat
})
for(const mesh of scene.children){
 if(mesh.name==='sky')mesh.renderOrder=6
 else if(mesh.name==='fields'||mesh.name==='gorge')mesh.renderOrder=4
 else if(mesh.material.transparent)mesh.renderOrder=4
}
const sunlight=window.sunStudy(T,renderer,scene,coarse)
sunMap.value=sunlight.target.depthTexture
lightMatrix.value=sunlight.matrix
texel.value=1/sunlight.n
pbr.install()
// One static capture, with no recursive reflections or print projection.
let capture
if(renderer){
 capture=new T.WebGLCubeRenderTarget(coarse?128:256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const cube=new T.CubeCamera(.08,890,capture)
 cube.position.copy(probeEye.value)
 const hidden=scene.children.filter(m=>m.visible&&['pane','glazing','head'].includes(m.name))
 for(const m of hidden)m.visible=false
 away.value=1
 try{cube.update(renderer,scene);squareView.value=capture.texture}
 finally{away.value=0;for(const m of hidden)m.visible=true}
}
return {dispose(){capture?.dispose();pbr.dispose();sunlight.target.dispose()},obstacles,casa,streetHeight,grade,crest,update(camera,travel){away.value=travel}}
}
