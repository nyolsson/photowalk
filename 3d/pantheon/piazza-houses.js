import {roofKit} from './roofs.js?v=1'

// The near side of the café, the recessed cross street and the houses
// visible at the far ends of the square. Keep each elevation in atlas pixels.
export function piazzaHouses(geometry){
 const {grid,quad,ground,mix,shade}=geometry
 const tile=[702,109,719,116],iron=[630,193,641,216],plaster=[705,177,735,218]

 function building(id,a,b,depth,[l,v,r,course],height,light,rise,options={}){
  const {lit=false,windows=[],ledges=[],overhang=.27,side=[l,r],tiled=false}=options
  const bottom={east:799,west:789,north:757}[id],metres=height/bottom
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
  const base=ground((a[1]+b[1])/2),h=base+(bottom-v)*metres
  const xAt=u=>-length*(u-l)/(r-l),yAt=t=>h-(t-v)*metres
  const point=(x,y,z,u,t,s)=>{
   const wx=a[0]-x*dx+z*dz,d=a[1]-x*dz-z*dx
   const spill=lit?1.56/(1+.94*((wx+14.48)**2+(y-2.33)**2+(d-18.42)**2)):0
   const c=shade(s*light)
   if(spill){c[0]+=spill*s*light;c[1]+=spill*.68*s*light;c[2]+=spill*.25*s*light}
   return [wx,y,d,u,t,c,1]
  }
  const {block,roof,railing}=roofKit(geometry,id,point,metres,tile)
  const face=(u,t,out=0,s=1)=>point(xAt(u),yAt(t),out,u,t,s)
  const wall=(u,w,t,b)=>{
   if(u>=w||t>=b)return
   // Give the near lantern enough masonry samples to fall off smoothly.
   const n=lit?Math.ceil((w-u)/12):1,m=lit?Math.ceil((b-t)/12):1
   grid(id,n,m,(p,q)=>face(mix(u,w,p),mix(t,b,q)))
  }
  // Cut each bay all the way back to the shutter. The separate plaster
  // lip catches light at the top and leaves the inner jamb in shade.
  function opening(u,w,t,b){
   const ring=(inset,out,s)=>[[u+inset,t+inset],[w-inset,t+inset],[w-inset,b-inset],[u+inset,b-inset]]
    .map(([x,y])=>face(x,y,out,s))
   const layers=[ring(0,0,1),ring(1,.065,1.04),ring(4,.065,.97),ring(5,-.145,.48)]
   grid(id,4,3,(p,q,i,j)=>layers[j][i%4])
   quad(id,...ring(5,-.145,.89))
  }
  let last=l
  for(const [u,w,...rows] of windows){
   wall(last,u,course,bottom+24)
   let t=course
   for(let i=0;i<rows.length;i+=2){
    wall(u,w,t,rows[i])
    opening(u,w,rows[i],rows[i+1])
    t=rows[i+1]
   }
   wall(u,w,t,bottom+24)
   last=w
  }
  wall(last,r,course,bottom+24)

  // Each stepped corner continues behind the neighbouring parapet.
  for(const x of [0,-length]){
   grid(id,1,1,(p,q)=>point(x,mix(yAt(course),ground(a[1]-x*dz)-.5,q),-p*depth,
    mix(...side,p),mix(course,bottom,q),mix(.72,.47,p)))
  }
  grid(id,1,1,(p,q)=>point(-length*p,mix(yAt(course),base-1,q),-depth,
   mix(l,r,p),mix(course,bottom,q),.48))
  roof(0,-length,0,-depth,h,[l,v,r,course],overhang,rise,tiled)
  for(const [u,t,w,k,out] of ledges){
   block(xAt(u),xAt(w),out,-.01,yAt(k),yAt(t),[u,t,w,k],1)
  }

  function chimney(u,setback,width,top,uv){
   const x=xAt(u),half=width/2,d=-setback
   const layer=(a,b,e,map,s)=>block(x+half+e,x-half-e,d+half+e,d-half-e,
    h+a,h+b,map,s)
   layer(-.03,top-.22,0,uv,1)
   layer(top-.27,top-.2,.055,plaster,.79)
   layer(top-.2,top-.085,-.025,iron,.84)
   layer(top-.085,top,.072,tile,.94)
  }
  return {h,xAt,yAt,block,railing,roof,chimney}
 }

 // Three neighbouring houses. The small one sits between the two
 // projecting stone corners and has a second, set-back roof.
 const stone=building('east',[-10.22,-14],[-10.22,-10.89],6.7,[130,84,259,117],17.45,.74,.87,{
  tiled:true,overhang:.36,
  windows:[[135,209,136,241,287,397,450,571,658,794]],
  ledges:[[130,241,257,248,.09],[130,565,258,578,.105]]
 })
 stone.chimney(188,.68,.65,1.04,[171,59,199,78])
 const rust=building('east',[-10.67,-10.89],[-10.67,-3.35],5.65,[263,156,578,173],17.7,.76,.93,{
  tiled:true,windows:[[305,375,196,294,317,416,443,559],[437,505,197,294,317,416,443,559]],
  ledges:[[264,552,575,566,.1],[298,650,376,660,.11],[414,644,520,655,.12]]
 })
 rust.chimney(543,.66,.68,1.04,[532,122,552,145])
 rust.block(-2.07,-4.31,-.98,-3.9,rust.h+.08,rust.h+.97,[352,127,432,147],.82)
 rust.roof(-2.07,-4.31,-.98,-3.9,rust.h+1.15,[279,156,364,164],.16,.49)
 const ochre=building('east',[-10.28,-3.35],[-10.28,15.56],4.92,[581,113,1378,151],17.46,.76,1.14,{
  tiled:true,overhang:.41,side:[883,1116],
  windows:[604,763,906,1111].map((u,i)=>[u,u+[66,65,69,68][i],160,252,
   ...(i<2?[301,400,428,510]:[305,411,473,576])]),
  ledges:[[585,558,848,575,.61],[590,650,1205,664,.16],[1219,484,1306,548,.08],
   [1330,409,1378,433,.12]]
 })
 const {xAt,yAt,h}=ochre
 ochre.railing(xAt(588),xAt(844),.565,.03,yAt(558),.96,iron)
 for(const [u,end] of [[584,648],[850,652],[1079,578]]){
  ochre.block(xAt(u),xAt(u+4),.055,-.012,yAt(end),yAt(150),[850,241,854,290],.86)
 }
 for(const [u,top,w] of [[606,1.36,.63],[874,1.43,.37],[1230,.85,.47]]){
  ochre.chimney(u,.86,w,top,[594,73,616,102])
 }
 for(const u of [798,1108]){
  const x=xAt(u)
  ochre.block(x+.61,x-.61,-.69,-2.6,h+.05,h+.62,[770,92,824,105],.92)
  ochre.roof(x+.61,x-.61,-.69,-2.6,h+.77,[750,113,802,120],.16,.23)
 }

 // The opening behind the café turns twice before reaching the lantern.
 const cream=building('east',[-15.12,11.3],[-15.12,18.99],4.3,[1382,146,1707,164],16.9,.76,0,{
  lit:true,windows:[1407,1510,1612].map(u=>[u,u+60,179,259,312,398,417,480,518,586]),
  ledges:[[1382,267,1707,295,.24],[1382,392,1707,401,.08],[1382,585,1707,614,.14]]
 })
 cream.railing(-.16,-7.55,-.12,-3.93,cream.h,.94,iron)
 cream.block(-5.28,-7.34,-1.27,-3.98,cream.h,cream.h+1.23,[1636,82,1684,104],.86)
 cream.roof(-5.28,-7.34,-1.27,-3.98,cream.h+1.47,[596,114,697,125],.2,.46)
 building('west',[-15.08,19.02],[-25.93,19.02],5.8,[542,232,1003,249],18.5,.59,1.16,{
  lit:true,ledges:[[545,449,670,469,.48],[659,539,996,551,.09]]
 })
 building('north',[-25.8,18.93],[-34.6,19.94],5.6,[629,184,977,206],16.8,.47,1.03,{
  ledges:[[755,475,856,524,.49],[630,497,975,510,.09]]
 })
 building('west',[-22.42,23.96],[-15.9,24.03],5.66,[1506,245,1794,264],13.23,.64,.8,{
  ledges:[[1508,518,1794,531,.07],[1757,265,1794,784,.08]]
 })
 building('west',[-29.6,24.46],[-22.36,23.95],7.3,[1210,82,1497,124],16.75,.74,.98,{
  ledges:[[1372,222,1444,329,.13],[1374,496,1462,520,.54],[1400,627,1464,653,.12]]
 })
 building('east',[-34.9,24.85],[-29.5,24.42],5.25,[265,164,568,180],17.8,.52,.9)
 building('north',[-34.27,17.35],[-33.82,27.5],6.38,[986,252,1201,270],18.6,.63,1.04,{
  ledges:[[993,524,1191,577,.44]]
 })

 // Stagger the houses seen beyond the two alleys flanking the portico.
 for(const [a,b,d,l,v,r,course] of [[-28,-18,79,4,76,228,106],[-18,-7,81,240,237,525,251],
  [-7,8,78,632,183,970,208],[8,16,81,986,254,1202,271],[16,24,80,1213,116,1422,133],
  [24,29,79,1528,326,1580,344],[29,37,81,630,185,973,206]]){
  building('north',[a,d],[b,d],6.8,[l,v,r,course],15,.59,.97)
 }
}
