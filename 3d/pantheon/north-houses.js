// Looking back across the square. X decreases from left to right along
// the north elevation, and depth decreases away from the visitor.
export function northHouses({grid,quad,tri,ground,mix,shade,facade,laneX,laneDepth}){
 const id='north',metres=19.9/757
 const point=(x,h,d,u,v,s)=>[x,h,d,u,v,shade(s),1]
 const corners=(l,r,front,back)=>[[l,front],[r,front],[r,back],[l,back]]
 const stone=[1211,60,1224,87],tile=[632,188,644,195],iron=[1306,243,1314,260]

 // An enclosed piece of masonry or ironwork, with the same image scale
 // on the front and back and a dark underside when it projects.
 function block(l,r,front,back,base,top,[u,v,w,b],light){
  const rim=corners(l,r,front,back)
  const face=(i,j,y,s)=>point(rim[i][0],y,rim[i][1],j?w:u,y===top?v:b,light*s)
  for(let i=0;i<4;i++){
   const s=[1,.63,.45,.56][i],j=(i+1)%4
   quad(id,face(i,0,base,s),face(j,1,base,s),face(j,1,top,s),face(i,0,top,s))
  }
  for(const y of [top,base]){
   quad(id,...rim.map(([x,d],i)=>point(x,y,d,i===1||i===2?w:u,i<2?v:b,light*(y===top ? .89 : .36))))
  }
 }

 // Round tile ends cast a thin shadow over the fascia. Tuck the back
 // of each cap into the eave and vary the clay along the course.
 function tiles(l,r,d,h){
  const count=Math.round((l-r)/.19)
  for(let i=0;i<count;i++){
   const x=mix(l,r,(i+.5)/count),light=.85+.17*Math.sin(i*3.71+x)
   grid(id,4,2,(t,z,k,j)=>{
    const a=Math.PI*t,arch=Math.sin(a)
    const height=[-.03,.077*arch-.012,0][j],depth=[0,.023,-.22][j]
    return point(x+.079*Math.cos(a),h+height,d+depth,mix(tile[0],tile[2],t),mix(tile[1],tile[3],z),
     light*(j===0 ? .16 : .5+.55*arch))
   })
  }
 }

 // Mitre each moulding around the corners, then meet all four slopes
 // at one ridge. Use only the masonry below the photographed skyline.
 function roof(l,r,front,back,h,[u,v,w,bottom],overhang,rise){
  const rim=corners(l,r,front,back)
  const courses=[[0,1,.66],[.33,.82,.82],[.38,.68,.93],[.83,.58,.47],
   [.91,.42,.86],[.91,.26,.79],[1,.23,.52],[1,.04,.85],[0,0,.66]]
  for(let side=0;side<4;side++){
   grid(id,1,courses.length-1,(t,s,i,j)=>{
    const [out,f,light]=courses[j],k=(side+i)%4
    const [x,d]=rim[k],ext=out*overhang
    return point(x+(x===l?ext:-ext),h-(bottom-v)*metres*f,d+(d===front?ext:-ext),
     mix(u,w,t),mix(v,bottom,f),light*(side===0?1:.69))
   })
  }
  const surface=(x,d,y,s)=>point(x,y,d,mix(u,w,(l-x)/(l-r)),v+2+5*(front-d)/(front-back),s)
  if(front>laneDepth)tiles(l+overhang,r-overhang,front+overhang,h)
  const [a,b,c,d]=rim.map(([x,z])=>surface(x,z,h,.65))
  if(!rise){quad(id,a,b,c,d);return}
  const inset=Math.min((l-r)*.4,(front-back)*.42)
  const p=surface(l-inset,(front+back)/2,h+rise,.49)
  const q=surface(r+inset,(front+back)/2,h+rise,.49)
  quad(id,a,b,q,p);quad(id,c,d,p,q);tri(id,d,a,p);tri(id,b,c,q)
 }

 function house(l,r,front,back,uv,overhang,rise,details=[],light=.82){
  const [u,v,w,b]=uv,h=ground(front)+(757-v)*metres
  facade(id,[l,front],[r,front],[[u,b-1],[w,b-1]],757,19.9,light,details)
  // Turn the wall into the lane at both ends. Start at the same stone
  // course as the front, including the changes in level along the street.
  const rim=corners(l,r,front,back)
  for(let i=1;i<4;i++){
   grid(id,1,1,(t,f)=>{
    const [x,d]=rim[(i+t)%4]
    return point(x,ground(front)+(757-mix(b,761,f))*metres,d,
     mix(u,w,t),mix(b,759,f),light*mix(.67,.45,(front-d)/(front-back)))
   })
  }
  roof(l,r,front,back,h,uv,overhang,rise)
  return h
 }

 function chimney(x,d,h,width){
  const a=width/2
  const layer=(extra,y,z,uv,s)=>{
   const k=a+extra
   block(x+k,x-k,d+k,d-k,h+y,h+z,uv,s)
  }
  layer(0,-1.66,-.22,[178,61,202,68],.84)
  layer(.035,-.26,-.2,stone,.54)
  layer(-.025,-.2,-.08,[177,55,202,60],.62)
  layer(.07,-.08,0,tile,.82)
 }

 // The photograph shows three openings between four capped piers. Build
 // the railing all the way down the lane so the sky remains visible in
 // the gaps as the viewpoint changes.
 function terrace(l,r,front,back,h){
  const parapet=[1213,91,1425,108]
  function rail(x,d,endX,endD,n){
   const length=Math.hypot(x-endX,d-endD)
   const span=(t,z,half,y,top,uv,s)=>block(mix(x,endX,t)+half,mix(x,endX,z)-half,
    mix(d,endD,t)+half,mix(d,endD,z)-half,h+y,h+top,uv,s)
   span(0,1,.14,0,.42,parapet,.76)
   span(0,1,.17,.42,.48,stone,.62)
   span(0,1,.018,.52,.55,iron,.58)
   span(0,1,.026,1.17,1.22,iron,.74)
   const spacing=Math.round(length/n/.13),count=n*spacing
   for(let i=0;i<=count;i++){
    const t=i/count
    if(i%spacing===0){
     if((i===0||i===count)&&x===endX)continue
     span(t,t,.135,.47,1.29,stone,.8)
     span(t,t,.16,1.29,1.35,parapet,.91)
    }else span(t,t,.012,.54,1.18,iron,.52)
   }
  }
  rail(l,front,r,front,3)
  rail(l,front,l,back,5)
  rail(r,front,r,back,5)
  rail(l,back,r,back,3)
 }

 const back=laneDepth
 const palace=house(22.2,17.6,-13.5,back,[3,75,231,110],.39,.92)
 chimney(20.65,-14.22,palace+1.56,.58)
 chimney(18.61,-14.19,palace+1.48,.52)
 const ochre=house(17.6,11.68,-12.9,back,[236,236,525,250],.28,.91)
 chimney(16.12,-13.58,ochre+1.24,.34)
 const rose=house(11.68,4.71,-13.65,back,[628,181,977,206],.45,.97,[[745,479,856,529,.48]])
 // Recess both attic windows separately. The gap in the source between
 // the windows is sky, so wrap the stone jambs in solid plaster.
 const dormer=rose+1.62,lintel=dormer-9*metres,plaster=[856,143,881,163]
 block(7.31,5.06,-14.54,-17.25,rose,lintel,plaster,.89)
 for(const [l,r] of [[7.31,6.95],[6.37,5.98],[5.4,5.06]]){
  block(l,r,-14.4,-14.54,rose,lintel,plaster,.92)
 }
 for(const [x,uv] of [[6.95,[886,141,913,153]],[5.98,[946,139,969,161]]]){
  block(x,x-.58,-14.51,-14.54,rose,lintel,uv,.69)
  block(x,x-.58,-14.4,-14.51,rose,rose+.7,[900,155,923,163],.72)
 }
 roof(7.31,5.06,-14.4,-17.25,dormer,[627,182,733,191],.15,.28)
 chimney(6.16,-14.75,dormer+.56,.24)
 house(4.71,.7,-13.23,back,[982,251,1204,268],.24,.65,
  [[984,524,1198,574,.55],[1043,582,1131,630,.11]])
 const tower=house(.7,laneX,-13.5,back,[1211,116,1426,133],.29,0,
  [[1211,185,1426,208,.32],[1266,617,1382,758,.11]])
 terrace(.54,laneX+.16,-13.66,back+.16,tower)

 // The distant alley steps up in individual bays behind the terrace.
 // Sample below each run of tiles, avoiding the blue between the steps.
 house(laneX,-5.05,back,-24.4,[1440,370,1485,383],.17,.46,[],.68)
 house(-5.05,-6.8,back,-24.4,[1490,347,1530,361],.19,.51,[],.68)
 house(-6.8,-8.94,back,-24.4,[1532,294,1584,307],.2,.58,[],.72)
 house(-8.94,-11.3,back,-24.4,[1594,232,1654,246],.22,.56,[],.75)
}
