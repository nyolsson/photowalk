// Piazza della Rotonda, looking across the fountain to the west. Keep the
// atlas in pixel coordinates. Depth into a house increases along world X.
export function westHouses({grid,quad,tri,ground,mix,line,shade,corner}){
 const id='west'
 const point=(x,y,d,u,v,s)=>[x,y,d,u,v,shade(s),1]
 const street=u=>33.1-47.1*(u-134)/1725
 // Hold the lamp and north corner in place. The last house occupies the
 // intact part of the atlas before the photograph turns into a side alley.
 function depth(u){
  if(u<531)return mix(corner[1],street(531),(u-171)/360)
  if(u>1500)return mix(street(1500),-13.5,(u-1500)/294)
  return street(u)
 }

 // Rectify each eave independently. The photographed cornice on the first
 // house rises by 45 pixels, but its stone courses meet level at the corner.
 function house(x,h,roof,side,light,overhang,rise,
  {startX=x,base=ground,floor=789,back=30,shared=[]}={}){
  const left=roof[0][0],right=roof.at(-1)[0]
  let top=null,firstCourse
  const eave=u=>line(roof,u)
  const front=u=>mix(startX,x,(u-left)/(right-left))
  // Rectify the curved photo only above the first stone course. Below
  // that, each course runs straight across the staggered window bays.
  const endHeight=(u,v)=>mix(h,base(depth(u)),(v-eave(u))/(floor-eave(u)))
  const course=(u,v)=>mix(endHeight(left,v),endHeight(right,v),(u-left)/(right-left))
  function height(u,v){
   if(v>=firstCourse)return course(u,v)
   const start=eave(u)+28
   return mix(h-28*.021,course(u,firstCourse),(v-start)/(firstCourse-start))
  }
  const face=(u,v,out=0,s=1)=>point(front(u)-out,height(u,v),depth(u),u,v,s*light)

  // Cut the openings out of each storey. Run the trim out from the plaster
  // before turning in to the shutters, leaving a real lintel and reveals.
  function opening(l,t,r,b){
   const loop=(pad,out,s)=>[[l+pad,t+pad],[r-pad,t+pad],[r-pad,b-pad],[l+pad,b-pad]]
     .map(([u,v])=>face(u,v,out,s))
   const rims=[loop(0,0,1),loop(1.5,.052,1.03),loop(3.5,.052,.96),loop(4,-.09,.5)]
   grid(id,4,rims.length-1,(a,z,i,j)=>rims[j][i%4])
   quad(id,...loop(4,-.09,.89))
  }
  // The upper pairs on the corner are staggered. One bay can contain
  // several openings, each with its own head and sill in the source.
  function storey(bottom,windows,lamp){
   firstCourse??=bottom
   function wall(l,r,t,b){
    if(!lamp||lamp[0]<=l||lamp[0]>=r||lamp[1]<=t||lamp[1]>=b){
     quad(id,face(l,t??eave(l)+28),face(r,t??eave(r)+28),face(r,b),face(l,b))
     return
    }
    // Keep the glow on the masonry. A camera-facing flare slices through
    // the wall when seen obliquely from the opposite end of the piazza.
    const radius=Math.min(24,lamp[0]-l-1,r-lamp[0]-1,lamp[1]-t-1,b-lamp[1]-1)
    grid(id,14,14,(x,w,i,j)=>{
     const u=i===0?l:i===14?r:lamp[0]+(i-7)*radius/6
     const v=j===0?t:j===14?b:lamp[1]+(j-7)*radius/6
     const du=u-lamp[0],dv=v-lamp[1]
     const spill=Math.max(0,1-Math.hypot(du,dv)/radius)**2
     const glass=Math.max(0,1-(du/11)**2-(dv/14)**2)
     return face(u,v,.17*glass,1+.56*spill+.32*glass)
    })
   }
   let start=left
   for(const [l,r,...rows] of windows){
    wall(start,l,top,bottom)
    let v=top
    for(let i=0;i<rows.length;i+=2){
     wall(l,r,v,rows[i])
     opening(l,rows[i],r,rows[i+1])
     v=rows[i+1]
    }
    wall(l,r,v,bottom)
    start=r
   }
   wall(start,right,top,bottom)
   top=bottom
  }

  // Sweep the same stepped profile around both corners, including a dark
  // soffit. The side walls use intact bays of the same stucco in shade.
  const profile=[[0,.58,28],[.25,.72,24],[.32,.95,19],[.46,.9,15],
   [.86,.6,13],[.86,1,9],[1,.87,6],[1,.88,1],[0,.7,0]]
  const ends=[left,right]
  const rim=(u,j,across=0,tu=u,s=1)=>{
   const [width,tone,v]=profile[j],out=overhang*width
   const edge=u===left?1:u===right?-1:0
   return point(mix(front(u)-out,back,across),h-v*.021,depth(u)+out*edge,
    tu,eave(tu)+v,s*light*tone)
  }
  grid(id,roof.length-1,profile.length-1,(a,z,i,j)=>rim(roof[i][0],j))
  for(const u of ends){
   const d=depth(u)
   // The taller neighbour already supplies the common wall at these joins.
   if(!shared.includes(u)){
    grid(id,1,1,(r,t)=>point(mix(front(u),back,r),mix(h-28*.021,base(d)-.21,t),d,
     side[r],mix(eave(side[r])+28,floor+3,t),light*mix(.69,.46,r)))
   }
   grid(id,1,profile.length-1,(r,t,i,j)=>rim(u,j,r,side[i],mix(.73,.48,r)))
  }
  grid(id,1,1,(r,t)=>point(back,mix(h,base(depth(ends[r]))-.21,t),depth(ends[r]),
   side[r],mix(eave(side[r]),floor+3,t),light*.45))
  // Hipped tiles on the older houses, a level terrace on the blue one.
  const tile=(u,r,y)=>point(mix(front(u),back,r),h+y,depth(u),u,eave(u)+2+6*r,.55)
  const inset=Math.min((right-left)*.43,120)
  const a=tile(left,0,0),b=tile(right,0,0),c=tile(right,1,0),d=tile(left,1,0)
  if(rise){
   const p=tile(left+inset,.5,rise),q=tile(right-inset,.5,rise)
   quad(id,a,b,q,p);quad(id,c,d,p,q);tri(id,d,a,p);tri(id,b,c,q)
  }else quad(id,a,b,c,d)

  // Project the stone courses and balcony slabs with shaded underside.
  function ledge(l,t,r,b,out){
   const corners=[[l,t],[r,t],[r,b],[l,b]]
   const outer=corners.map(([u,v])=>face(u,v,out))
   quad(id,...outer)
   grid(id,4,1,(a,z,i)=>face(...corners[i%4],out*z,z ? .78 : .44))
  }
  function balcony(l,t,r,b,out){
   ledge(l,t,r,b,out)
   const a=[front(l)-out+.06,depth(l)-.055],z=[front(r)-out+.06,depth(r)+.055]
   const y=(height(l,t)+height(r,t))*.5
   railing(a,z,y,.91)
   for(const p of [a,z])railing(p,[p[0]+out,p[1]],y,.91)
  }
  return {storey,ledge,balcony,front,h}
 }

 // Keep the ironwork dark against the sky with a narrow highlight on top.
 function railing(a,b,y,height){
  const span=Math.hypot(b[0]-a[0],b[1]-a[1])
  const at=(r,h)=>[mix(a[0],b[0],r),y+h,mix(a[1],b[1],r)]
  function bar(p,q,w){
   // A square section along each horizontal rail or vertical picket.
   const up=p[1]!==q[1]
   const normal=up?[1,0,0]:[(b[1]-a[1])/span,0,(a[0]-b[0])/span]
   const cross=up?[0,0,1]:[0,1,0]
   grid(id,4,1,(r,z,i)=>{
    const s=i===1||i===2?w:-w,t=i===2||i===3?w:-w
    const v=p.map((x,k)=>mix(x,q[k],z)+s*normal[k]+t*cross[k])
    return point(...v,320,205,.20+t*.11/w)
   })
  }
  bar(at(0,height),at(1,height),.025)
  bar(at(0,.11),at(1,.11),.014)
  const n=Math.ceil(span/.14)
  for(let i=0;i<=n;i++){
   const post=i%7===0||i===n
   bar(at(i/n,post ? -.02 : .105),at(i/n,height),post ? .022 : .011)
  }
 }

 // Three dormers cut through the front pitch. Match each gable to its
 // own photograph and recess the cheeks under the tiled caps.
 function dormer(u,v,bottom){
  const d=depth(u),x=stone.front(u)+.6
  const p=(r,z,h,tu,tv,s)=>point(x+z,stone.h+h,d-r,tu,tv,s)
  grid(id,1,1,(r,t)=>p((r-.5)*1.12,0,1.43*t,u+(r-.5)*41,mix(bottom,v+11,t),.78))
  for(const sign of [-1,1]){
   grid(id,1,1,(r,t)=>p(sign*.56,2.95*r,1.43*t,285+r*20,194-45*t,.51-.2*r))
   const cap=(r,z,t)=>p(sign*.72*r,mix(-.13,2.98,z),1.76-.33*r-.11*t,
    u+sign*23*r,v+3+10*r+3*t,.76-.26*z)
   grid(id,1,1,(r,z)=>cap(r,z,0))
   grid(id,1,1,(r,z)=>cap(r,z,1))
   grid(id,1,1,(r,t)=>cap(r,0,t))
   grid(id,1,1,(z,t)=>cap(1,z,t))
  }
  tri(id,p(-.56,0,1.43,u-20,v+11,.73),p(0,0,1.68,u,v+3,.78),p(.56,0,1.43,u+20,v+11,.73))
 }

 const stone=house(21.12,15.69,[[171,141],[267,115],[390,99],[531,98]],
  [277,524],.81,.49,1.56,{startX:corner[0]})
 stone.storey(352,[[195,233,193,271,275,345],[239,279,183,263,266,340],
  [311,355,171,251,255,332],[396,442,167,248,252,325],[455,499,167,248,252,325]])
 stone.storey(456,[[200,277,377,443],[312,354,369,441],[391,445,361,440],[455,500,361,439]])
 stone.storey(588,[[196,233,477,548],[242,277,473,547],[309,355,464,540],[395,445,464,541],[455,500,464,540]])
 stone.storey(796,[[200,232,594,666],[242,274,594,666],[308,360,659,787],[401,443,695,787],[462,505,693,787]])
 stone.ledge(172,348,530,354,.13)
 stone.balcony(270,565,387,579,.68)
 dormer(255,60,114)
 dormer(334,47,102)
 dormer(419,41,96)

 const pink=house(21.91,13.41,[[531,229],[664,230]],[535,662],.70,.25,.79,{shared:[531,664]})
 pink.storey(365,[[547,591,259,343],[614,657,259,343]])
 pink.storey(471,[[548,590,372,456],[615,656,372,456]])
 pink.storey(796,[[549,589,481,564],[616,654,481,564]])
 pink.balcony(534,455,663,463,.58)
 pink.ledge(532,660,606,669,.28)

 const blue=house(21.28,14.01,[[664,203],[816,203],[1203,204]],[684,963],.8,.41,0,{shared:[1203]})
 const bays=[710,784,863,954,1047,1122]
 blue.storey(356,bays.map(u=>[u-24,u+24,244,347]))
 blue.storey(468,bays.map(u=>[u-26,u+26,361,439]))
 blue.storey(571,bays.map(u=>[u-26,u+26,475,545]))
 blue.storey(796,bays.map(u=>[u-26,u+26,587,639]))
 blue.ledge(665,543,1202,550,.075)
 blue.ledge(813,653,889,662,.25)

 // The small ochre upper floor belongs behind the terrace railing.
 const attic=house(23.08,17.69,[[1038,65],[1166,65],[1203,66]],[1042,1156],.73,.18,.53,
  {base:()=>blue.h,floor:201,back:28.5,shared:[1203]})
 attic.storey(202,[[1048,1095,115,193],[1135,1178,114,194]])
 railing([21.72,depth(679)],[21.72,depth(1202)],blue.h,.99)
 railing([21.72,depth(679)],[25.3,depth(679)],blue.h,.99)

 const ochre=house(21.1,18.35,[[1203,79],[1340,78],[1500,79]],[1220,1480],.80,.49,.75)
 ochre.storey(203,[[1235,1310,136,188],[1376,1456,135,187]])
 ochre.storey(340,[[1234,1314,219,299],[1376,1455,219,326]])
 ochre.storey(540,[[1234,1314,368,479],[1378,1454,368,504]],[1354,509])
 ochre.storey(796,[[1240,1303,553,613],[1370,1464,658,787]])
 ochre.balcony(1367,499,1467,510,.66)

 const terra=house(21.43,13.85,[[1500,242],[1794,238]],[1510,1787],.77,.29,1.1,{shared:[1500]})
 terra.storey(397,[[1539,1622,269,359],[1654,1746,269,381]])
 terra.storey(796,[[1544,1618,432,523],[1663,1742,431,524]])
 terra.ledge(1501,525,1792,534,.11)
}
