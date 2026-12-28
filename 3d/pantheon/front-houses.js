import {roofKit} from './roofs.js?v=1'

// The two rows converging on the portico were photographed from inside
// the square. Keep the original projection on the fronts, and use the
// straightened east elevation for the parts hidden in that view.
export function frontHouses(geometry,cornerDepth){
 const {grid,quad,X,V,px,mix,line,groundV}=geometry
 const tile=[702,109,719,116],iron=[630,193,641,216]
 const bases=[
  [[-104,694],[29,670],[150,664],[210,654],[309,643]],
  [[910,661],[968,658],[1030,668],[1130,683],[1196,702]]
 ]

 function house(l,r,start,end,h,rise,{bays=[],rows=[],belts=[],depth=5.6,tiled=true}={}){
  // Inverse depth is linear across a plane in the print. Measure along
  // that plane for the roofs, balconies, window reveals and side walls.
  const x0=X(l,start),x1=X(r,end),length=Math.hypot(x1-x0,end-start)
  const dx=(x1-x0)/length,dz=(end-start)/length
  const distance=u=>1/mix(1/start,1/end,(u-l)/(r-l))
  const xAt=u=>(start-distance(u))/dz
  const point=(x,y,z,u,v,s,q=1)=>[x0-dx*x+dz*z,y,start-dz*x-dx*z,u,v,s,q]
  const {roof,railing,block:attic}=roofKit(geometry,'east',point,.02,tile)
  const {block}=roofKit(geometry,'wide',point,.02,tile)
  const top=h-.34,base=1.1
  const face=(u,y,out=0,s=1)=>{
   const d=distance(u)
   return point(xAt(u),y,out,u,V(y,d),s,d)
  }
  const wall=(a,b,t,k)=>{
   if(b>a&&t>k)quad('wide',face(a,t),face(b,t),face(b,k),face(a,k))
  }
  function windowBay(a,b,t,k){
   const ring=(pad,out,s)=>[face(a+pad,t-pad*.075,out,s),face(b-pad,t-pad*.075,out,s),
    face(b-pad,k+pad*.075,out,s),face(a+pad,k+pad*.075,out,s)]
   const layers=[ring(0,0,1),ring(.42,.047,1.06),ring(.75,.047,.97),ring(.96,-.115,.56)]
   grid('wide',4,3,(p,q,i,j)=>layers[j][i%4])
   quad('wide',...ring(.96,-.115,.94))
  }
  let y=top
  for(const [t,k,openings=bays] of rows){
   wall(l,r,y,t)
   let last=l
   for(const [a,b] of openings){
    wall(last,a,t,k)
    windowBay(a,b,t,k)
    last=b
   }
   wall(last,r,t,k)
   y=k
  }
  wall(l,r,y,base)
  for(const [y,height,out] of belts){
   const profile=[[0,0,.92],[.92,.08,1.05],[1,.27,.98],[.65,.44,.6],[.6,.76,.88],[0,1,.44]]
   grid('wide',1,profile.length-1,(p,q,i,j)=>{
    const [z,k,s]=profile[j]
    return face(i?r:l,y-k*height,z*out,s)
   })
  }

  // Continue down behind the parked cars without projecting the cars
  // a second time across the shopfronts or below the curb.
  const left=l<500,steps=[0,.22,.44,.65,.85,1]
  grid('street',Math.ceil((r-l)/6),steps.length,(p,q,i,j)=>{
   const u=mix(l,r,p),d=distance(u),bottom=line(bases[left?0:1],u)
   const end=j===steps.length,y=end?groundV(d)+3:mix(V(base,d),bottom,steps[j])
   let v=y,s=1
   if(left&&u<177)v=Math.min(v,662-.068*u)
   if(left&&u>170)v=Math.min(v,643)
   if(end&&left&&u<177){v=662-.058*u;s=.61}
   if(left&&u>157&&y>646){v=Math.min(v,646);s=.75}
   if(!left&&u<1113){v=end?662:Math.min(v,665.5);if(end)s=.46}
   return px(u,y,d,u,v,s)
  })

  for(const x of [0,-length]){
   grid('east',1,1,(p,q)=>point(x,mix(top,-5.2,q),-p*depth,mix(883,1116,p),mix(151,799,q),.54-.18*p))
  }
  grid('east',1,1,(p,q)=>point(-length*p,mix(top,-5.2,q),-depth,mix(883,1280,p),mix(151,799,q),.42))
  roof(0,-length,0,-depth,h,[603,114,824,131],.205,rise,tiled)
  return {xAt,block,attic,railing,roof,h,length}
 }

 // A level terrace, seven individual iron balconies, and a plaster flue
 // set behind the parapet of the cream palazzo on the right.
 house(910,954,71,66,10.95,.92,{belts:[[10.5,.29,.17]]})
 house(954,1034,66,50,11.94,.48,{
  bays:[[961,968],[976,985],[993,1004],[1015,1028]],
  rows:[[11.23,10.16],[9.1,7.8],[6.92,5.47]],belts:[[10.1,.55,.27],[5.2,.24,.11]]
 })
 const doors=[[1038,1048],[1057,1065],[1076,1084],[1096,1105],[1119,1128],[1146,1156],[1176,1188]]
 const palace=house(1034,1195,50,cornerDepth,12.46,0,{
  bays:[[1038,1048],[1053,1066],[1071,1084],[1095,1104],[1111,1127],[1139,1156],[1168,1188]],
  rows:[[11.66,10.15,doors],[9.17,8.06],[7.49,5.87],[4.99,3.12]],
  belts:[[10.12,.68,.33],[5.79,.23,.13],[3.07,.24,.12]],tiled:false
 })
 const {xAt,block,railing,h}=palace
 railing(-.08,-palace.length+.08,-.09,-1.98,h,.49,iron)
 for(const [a,b] of doors){
  railing(xAt(a)+.16,xAt(b)-.16,.245,.01,10.1,.83,iron)
 }
 const x=xAt(1107)
 block(x+.46,x-.46,-.32,-.97,h-.02,h+1.52,[1118,295,1129,302],1)
 block(x+.51,x-.51,-.27,-1.02,h+1.52,h+1.62,[1120,294,1128,296],.78)
 block(x+.43,x-.43,-.35,-.94,h+1.62,h+1.95,[1118,287,1129,293],.94)
 palace.roof(x+.49,x-.49,-.29,-1,h+2.09,[700,113,740,120],.065,.19,false)

 // The left-hand skyline steps up a second time behind the shop roofs.
 // Leave open sky between the two small stacks and the glazed belvedere.
 house(-100,18,24,28.5,6.82,.87,{belts:[[3.25,.18,.11]]})
 const amber=house(18,147,28.5,39,7.17,.51,{
  bays:[[19,36],[46,63],[65,77],[83,90],[97,113],[116,125],[130,135],[142,146]],
  rows:[[6.78,5.75],[5.32,4.55],[3.98,2.78]],belts:[[4.32,.15,.13],[2.67,.13,.09]]
 })
 for(const u of [106,115]){
  const a=amber.xAt(u)
  amber.block(a+.25,a-.25,-.5,-1.04,7.15,8.05,[98,419,109,423],.88)
  amber.roof(a+.25,a-.25,-.5,-1.04,8.17,[604,114,635,120],.065,.08,false)
 }
 const cream=house(147,198,39,46,7.53,0,{
  bays:[[150,163],[169,185],[189,197]],rows:[[7.12,6.1],[5.5,4.59],[3.64,2.56]],
  belts:[[5.83,.21,.15]],tiled:false
 })
 cream.railing(-.16,-cream.length+.16,-.07,-1.1,cream.h,.57,iron)
 cream.attic(-3.25,-6.85,-1.22,-2.67,cream.h,8.82,[591,159,708,256],.55)
 cream.roof(-3.25,-6.85,-1.22,-2.67,9.14,[599,115,752,131],.16,.38)
 const red=house(198,245,46,53,7.74,.58,{
  bays:[[215,221],[229,236]],rows:[[7.34,6.39],[5.94,4.91],[4.41,3.45]],belts:[[6.27,.15,.15]]
 })
 red.attic(-.8,-6.86,-1.26,-3.32,7.72,10.08,[592,163,848,250],.56)
 red.roof(-.8,-6.86,-1.26,-3.32,10.42,[603,114,765,131],.16,0,false)
 red.block(-2.76,-4.67,-1.51,-2.66,10.42,11.29,[162,415,197,425],.99)
 red.roof(-2.76,-4.67,-1.51,-2.66,11.49,[600,114,690,124],.14,.18,false)
 const ochre=house(245,305,53,67,9.44,0,{
  bays:[[249,256],[259,267],[271,279],[282,288],[291,296],[298,303]],
  rows:[[9.07,8.15],[7.16,5.86],[4.9,3.58]],belts:[[5.82,.16,.17]],tiled:false
 })
 ochre.attic(-.46,-13.88,-.61,-4.8,9.43,10.74,[588,164,1201,250],.57)
 ochre.roof(-.46,-13.88,-.61,-4.8,11.04,[601,114,782,129],.15,.65)
 house(305,327,67,71,7.95,.69)
}
