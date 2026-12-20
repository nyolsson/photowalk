'use strict'
// Casa del Pellegrino. The front runs along x, a little in front of the
// parapet. Measurements below use the 1280 × 853 photograph of the entrance.
window.addCasa=function({v,quad,wall,plane,box,bar,lathe,shadow,tint,D,obstacles}){
 const right=-4.85,width=18.42,left=right-width,front=D-2.26,back=front+2.53,H=4.32
 const rim=H-.064,deep=front+.43
 const cream=[.991,.926,.835],sand=[.863,.778,.693],shade=[.64,.53,.429]
 const bronze=[.211,.147,.104],iron=[.125,.119,.115]
 // The photo's left edge is shorter and tilts slightly. Carry the third
 // coordinate to the fragment shader so the name stays straight across bays.
 const x=u=>{
  const t=(u-53.4)/918.4
  return left+width*t/(.625+.375*t)
 }
 const height=(u,y)=>H*(615.4+.0422*u-y)/(196.4+.1327*u)
 function sample(a,h,d=front,light=1){
  const s=(a-left)/width,t=h/H,q=1-.375*s+.0044*t
  const u=(51.3+(.625*971.9-51.3)*s+(55*1.0044-51.3)*t)/q
  const y=(617.6+(.625*656.4-617.6)*s+(414*1.0044-617.6)*t)/q
  return v(a,h,d,u,y,light,q)
 }
 function face(a,b,lo,hi,d=front,gain=1){
  quad('casa',sample(a,lo,d,gain),sample(b,lo,d,gain),sample(b,hi,d,gain),sample(a,hi,d,gain))
 }
 function block(k,a,b,near,far,lo,hi,color){
  box(k,(a+b)/2,lo,(near+far)/2,b-a,hi-lo,far-near,color)
 }
 function detail(a,b,d,lo,hi,uv,gain=1){
  const [u,y,U,Y]=uv
  quad('casa',v(a,hi,d,u,y,gain),v(b,hi,d,U,y,gain),v(b,lo,d,U,Y,gain),v(a,lo,d,u,Y,gain))
 }
 // Solid wing. The three openings have recessed glass and projecting sills.
 const split=x(338)
 let edge=left
 for(const [l,r,bl,br] of [[78.4,106.3,531,532],[129.4,162.7,533,534],[233.1,274.4,539,541]]){
  const a=x(l),b=x(r),lo=height((l+r)/2,(bl+br)/2),hi=height(l,482)
  face(edge,a,.075,rim)
  face(a,b,.075,lo)
  face(a,b,hi,rim)
  wall('lime',a,front,a,front+.16,lo,hi,shade)
  wall('lime',b,front+.16,b,front,lo,hi,sand)
  plane('lime',a,b,front,front+.16,hi,shade)
  face(a,b,lo,hi,front+.16,.94)
  block('lime',a-.059,b+.059,front-.067,front+.163,lo-.066,lo,sand)
  block('paint',a+(b-a)*.47,a+(b-a)*.518,front+.11,front+.17,lo,hi,[.32,.207,.154])
  edge=b
 }
 face(edge,x(316),.075,rim)
 face(x(316),split,1.19,rim)
 detail(x(316),split,front,.074,1.19,[288,566,310,624])
 block('lime',left,split+.01,front-.012,front+.23,-.04,.084,sand)
 block('lime',left,split,front-.032,front+.04,.937,.969,sand)
 const drain=x(326)
 bar([drain,0,front-.072],[drain,H-.94,front-.072],.058,[.39,.245,.176],12)
 bar([drain,H-.94,front-.072],[drain-.097,H-.718,front-.038],.056,[.54,.295,.18],12)
 for(let y of [.24,1.52,2.96])lathe('paint',drain,front-.072,[[y,.064],[y+.041,.065]],bronze,12)
 // The long beam, arch intrados and jambs all surround open space.
 // Each row marks the left and right springs, top of the arch and sill.
 const openings=[
  [367.3,454.6,461,457,438,0],
  [470,574.3,457,455,434,1.412],
  [591.5,717.9,455,452,429,1.298],
  [739,895.6,452,449,423,0]
 ]
 const aisle=x(openings[0][0]),end=x(openings[3][1])
 function pier(a,b,start,cap){
  const lo=start?1.19:.074
  face(a,b,lo,rim)
  if(start)detail(a,b,front,.074,lo,[343,522,361,569])
  // The photo closes the front. At the last pier the continuous side
  // wall closes the right too. A second face there flickers as we pass.
  wall('lime',a,deep,b,deep,0,rim,tint(shade,.89))
  wall('lime',a,front+.012,a,deep,0,rim,tint(shade,.8))
  if(b!==right)wall('lime',b,front+.012,b,deep,0,rim,tint(shade,.91))
  block('lime',a-.012,b+.012,front-.018,deep+.015,-.018,.083,sand)
  const l=start?b-.234:a,r=b===right?a+.272:b,top=cap
  face(l,r,lo,top,front-.023,1.012)
  block('lime',l,r,front-.021,front+.012,.084,top,sand)
  block('lime',l-.036,r+.036,front-.064,front+.018,top-.073,top,tint(sand,.82))
  block('lime',l-.046,r+.046,front-.087,front+.022,top,top+.042,cream)
 }
 let prev=split
 const caps=[3.78,3.756,3.718,3.682,3.623]
 openings.forEach(([l,r,yl,yr,crown,sill],i)=>{
  const a=x(l),b=x(r)
  pier(prev,a,i===0,caps[i])
  prev=b
  const L=height(l,yl),R=height(r,yr),lift=height((l+r)/2,crown)-(L+R)/2
  function arch(t){
   const p=a+(b-a)*t
   const h=L+(R-L)*t+4*lift*t*(1-t)+.026
   return [p,h]
  }
  for(let j=0;j<28;j++){
   const [a0,h0]=arch(j/28),[a1,h1]=arch((j+1)/28)
   quad('casa',sample(a0,h0),sample(a1,h1),sample(a1,rim),sample(a0,rim))
   quad('lime',v(a0,h0,front,0,0,sand),v(a1,h1,front,0,0,sand),
     v(a1,h1,deep,0,0,shade),v(a0,h0,deep,0,0,shade))
   const p=(u,y)=>v(u,y,deep,0,0,shade)
   quad('lime',p(a0,h0),p(a1,h1),p(a1,rim),p(a0,rim))
  }
  if(sill){
   face(a,b,.068,sill)
   block('lime',a,b,front+.016,deep,.04,sill,shade)
   block('lime',a,b,front-.033,deep+.027,sill-.025,sill+.045,cream)
   block('lime',a,b,front-.013,deep,-.01,.078,sand)
  }
 })
 pier(prev,right,false,caps[4])
 // Roof coping and the short, shaded return where the overlook ends.
 block('lime',left-.041,right+.041,front-.058,back+.448,rim,H,[.749,.664,.578])
 block('lime',left-.049,right+.049,front-.073,back+.46,H,H+.023,cream)
 const join=right-.06
 wall('lime',right-.012,front,right-.012,back+.4,-19,rim,shade)
 wall('lime',right-.012,back+.4,left,back+.4,-19,H,shade)
 wall('lime',right,front,right,back+.4,.02,rim,[.71,.611,.538])
 const badge=front+1.387
 block('lime',right-.01,right+.041,badge-.24,badge+.24,2.17,2.727,[.807,.697,.59])
 quad('casa',v(right+.045,2.708,badge-.223,1015,451),v(right+.045,2.708,badge+.223,1039,451),
   v(right+.045,2.183,badge+.223,1039,489),v(right+.045,2.183,badge-.223,1015,489))
 bar([right+.06,0,back-.47],[right+.06,H,back-.47],.057,iron,12)
 for(let y of [1.48,3.84])lathe('paint',right+.06,back-.47,[[y,.069],[y+.053,.069]],bronze,12)
 block('lime',right-.46,right+.024,front-.019,back+.4,-.02,.095,tint(sand,.79))
 for(let j=0;j<6;j++){
  const y=.184+j*.638
  block('lime',right-.46,right+.019,front-.016,front+.41,y,y+.53,[.917,.837,.747])
 }
 // Back wall, ceiling and side reveals inside the loggia. All of the
 // lettering above is on the lintel. No view through a doorway uses sky.
 wall('lime',aisle,back,end,back,0,rim,shade)
 wall('lime',aisle,deep,aisle,back,.002,rim,tint(shade,.84))
 wall('lime',end,deep,end,back,.002,rim,tint(shade,1.17))
 plane('lime',aisle,end,deep,back,rim-.22,tint(shade,.81))
 block('lime',aisle,end,back-.041,back,0,.36,[.39,.309,.264])
 // Three treads at the left entrance. The paving descends gently to
 // the level entrance at the other end of the covered passage.
 const upper=x(485),lower=x(721),rise=.375
 const floor=a=>rise*Math.max(0,Math.min(1,(lower-a)/(lower-upper)))
 for(const [a,b] of [[aisle,upper],[upper,lower],[lower,end]]){
  const p=(u,d,c)=>v(u,.014+floor(u),d,u,d,tint(cream,c))
  quad('lime',p(a,deep-.006,.86),p(b,deep-.006,.86),p(b,back,.47),p(a,back,.47))
 }
 const entry=x(openings[0][1]),level=x(openings[3][0])
 for(let j=0;j<3;j++){
  let d=front-.48+.289*j,y=.014+.125*j
  block('lime',aisle,entry,d,deep+.015,y-.022,y+.102,sand)
  block('lime',aisle,entry,d-.031,deep+.015,y+.102,y+.125,cream)
 }
 plane('lime',level,end,front-.005,deep,.013,cream)
 // The shady interior is layered behind the openings, with a timber
 // entrance, small hanging sign, menu boards and dark brass fittings.
 function door(cx,w,light){
  const a=cx-w/2,b=cx+w/2,base=floor(cx),top=base+2.19
  block('lime',a-.106,b+.106,back-.094,back-.007,base,top+.137,tint(shade,1.23))
  block('paint',a,b,back-.117,back-.079,base,top,bronze)
  for(let j=0;j<2;j++){
   const d=a+j*w/2
   block('paint',d+.028,d+w/2-.028,back-.134,back-.102,base+.08,top-.058,[.083,.067,.061])
   detail(d+.067,d+w/2-.067,back-.138,base+.13,top-.119,j?[650,493,661,552]:[537,489,553,546],light)
   let s=cx+(j?.083:-.083)
   bar([s,base+.91,back-.19],[s,base+1.316,back-.19],.018,[.61,.498,.327],8)
  }
 }
 door(x(456),1.285,1.17)
 door(x(620),1.52,1.12)
 const w=x(758)
 block('lime',w-.639,w+.639,back-.10,back-.003,.816,2.512,tint(shade,1.23))
 detail(w-.55,w+.55,back-.105,.941,2.394,[764,469,812,566],1.05)
 block('lime',w-.69,w+.69,back-.16,back-.009,.81,.895,tint(shade,1.16))
 detail(end-1.114,end-.433,back-.024,2.014,2.216,[842,478,877,490])
 for(const u of [409,522,658,817]){
  const m=x(u),d=front+1.225
  bar([m,rim-.219,d],[m,3.164,d],.016,iron)
  lathe('paint',m,d,[[3.119,.013],[3.113,.156],[3.148,.174],[3.19,.09],[3.19,0]],iron,14)
  lathe('paint',m,d,[[3.108,0],[3.109,.135],[3.116,.137]],[1,.882,.639],14)
 }
 const post=x(502)
 bar([post,3.06,front+.907],[post,3.873,front+.907],.016,iron)
 function sign(i,z){
  const t=i*Math.PI/16,c=Math.cos(t),s=Math.sin(t)
  return v(post+.312*c,2.849+.239*s,front+z,511+18*c,458-15*s,1.06)
 }
 for(let i=0;i<32;i++){
  quad('casa',sign(i,.887),sign(i+1,.887),sign(i+1,.927),sign(i,.927))
  if(i>=16)continue
  for(const z of [.887,.927])quad('casa',sign(i,z),sign(i+1,z),sign(-i-1,z),sign(-i,z))
 }
 const menu=aisle+.372
 for(let s of [-.263,.263])bar([menu+s,rise,front+.85],[menu+s,1.644,front+.85],.022,bronze,6)
 block('paint',menu-.287,menu+.287,front+.819,front+.913,.644,1.673,iron)
 detail(menu-.252,menu+.252,front+.81,.68,1.63,[397,543,424,584])
 shadow(menu,front+.85,.57,.46,rise+.017,.45)
 // Pale receptacle in the corner by the parapet.
 const binX=right+.596,binD=D-.482
 lathe('lime',binX,binD,[[0,.26,.65],[.061,.299],[.42,.337],[.76,.325],[.917,.261],[.938,.226],[.936,.166],[.84,.159,.51]],cream,32)
 lathe('paint',binX,binD,[[.918,0],[.918,.17],[.929,.178],[.933,.187]],iron,24)
 shadow(binX,binD,.57,.54,0,.55)
 obstacles.push([binX,binD,.656])
 // The outer two bays lead into one covered passage. Leave clearance
 // at each jamb, at the menu stand and in front of the door handles.
 const apron=front-.36,inner=deep+.36
 const solids=[
  [-Infinity,aisle+.35,apron,Infinity],
  [entry-.33,level+.33,apron,inner],
  [end-.33,right+.36,apron,Infinity],
  [-Infinity,menu+.56,front+.53,front+1.18]
 ]
 const corners=[]
 for(const [a,b,c,d] of solids){
  for(const u of [a-.18,b+.18])for(const z of [c-.18,d+.18]){
   if(u>left+.56&&z<D-.24&&!solids.some(([l,r,f,g])=>u>l&&u<r&&z>f&&z<g))corners.push([u,z])
  }
 }
 return {left,right,front,join,solids,corners,aisle,end,back,H,
  openings:[[aisle,entry],[level,end]],
  inside:(u,d)=>u>=aisle&&u<=end&&d>=front,
  elevation(u,d){
   if(u<aisle||u>end||d<front-.62)return 0
   const step=Math.max(0,Math.min(1,(d-front+.62)/1.01))
   return (floor(u)+.014)*step*step*(3-2*step)
  }
 }
}
