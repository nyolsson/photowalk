// Local coordinates run from left to right towards decreasing X. The
// caller turns each building and supplies its own photograph and scale.
export function roofKit({grid,quad,tri,mix},id,point,metres,tile){
 const corners=(l,r,front,back)=>[[l,front],[r,front],[r,back],[l,back]]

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
 function roof(l,r,front,back,h,[u,v,w,bottom],overhang,rise,tiled=true){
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
  if(tiled)tiles(l+overhang,r-overhang,front+overhang,h)
  const [a,b,c,d]=rim.map(([x,z])=>surface(x,z,h,.65))
  if(!rise){quad(id,a,b,c,d);return}
  const inset=Math.min((l-r)*.4,(front-back)*.42)
  const p=surface(l-inset,(front+back)/2,h+rise,.49)
  const q=surface(r+inset,(front+back)/2,h+rise,.49)
  quad(id,a,b,q,p);quad(id,c,d,p,q);tri(id,d,a,p);tri(id,b,c,q)
 }

 // Return the railing along both cheeks of a balcony or roof terrace.
 function railing(l,r,front,back,y,height,iron){
  function run(x,d,endX,endD){
   const n=Math.ceil(Math.hypot(x-endX,d-endD)/.14)
   const span=(a,b,w,h,k,s)=>block(mix(x,endX,a)+w,mix(x,endX,b)-w,
    mix(d,endD,a)+w,mix(d,endD,b)-w,y+h,y+k,iron,s)
   span(0,1,.024,height-.048,height,.83)
   span(0,1,.014,.09,.12,.63)
   for(let i=0;i<=n;i++){
    const post=i===n||i%8===0
    span(i/n,i/n,post?.021:.011,post?0:.1,height-.02,.62)
   }
  }
  run(l,front,r,front)
  if(back<front){run(l,front,l,back);run(r,front,r,back)}
 }
 return {roof,block,railing,corners}
}
