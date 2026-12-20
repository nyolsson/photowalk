'use strict'
// Living details of the courtyard and the garden beyond the camera.
window.addGarden=function({T,tex,v,p,grid,quad,tri,plane,lathe,box,wall,bar,shadow,tint,atGround,X,H,U,V,left,right,green,steel,dark,obstacles,coarse}){
const {PI,sin,cos,sqrt,abs,min,max,pow}=Math,TAU=PI*2,mix=(a,b,t)=>a+(b-a)*t
let seed=1754
function random(){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 return seed/4294967296
}
const chlorophyll=[[.105,.168,.087],[.093,.128,.109],[.116,.156,.101],[.172,.186,.086],[.066,.117,.084]]
const blossom=[[.747,.213,.41],[.858,.32,.53],[.6,.094,.304],[.85,.762,.68],[.735,.547,.71]]
const ruby=[[.625,.018,.144],[.427,.016,.164],[.758,.03,.15]]
const gold=[[.876,.453,.054],[.749,.329,.054],[.632,.337,.066]]
function pick(colors){return colors[Math.floor(random()*colors.length)]}
function blade(x,d,h,a,r,width,y,color,kind='plant'){
 const w=cos(a)*width,z=sin(a)*width
 const u=sin(a)*r,b=-cos(a)*r
 const level=h+y*.64+width*.57
 const A=v(x,h,d,0,0,tint(color,.49)),B=v(x+u*.57+w,level,d+b*.57+z,.88,.12,color)
 const C=v(x+u,h+y,d+b,0,.932,tint(color,1.064)),D=v(x+u*.57-w,level,d+b*.57-z,-.88,.12,tint(color,.91))
 const mid=v(x+u*.58,level+width*.26,d+b*.58,0,.35,tint(color,1.18))
 tri(kind,A,B,mid);tri(kind,B,C,mid);tri(kind,C,D,mid);tri(kind,D,A,mid)
}
function tuft(x,d,h,r,y,palette,count=1,spike=false){
 const n=Math.round((coarse?79:124)*count)
 const off=random()*6.28
 for(let i=0;i<n;i++){
  let a=off+i*2.39996,t=sqrt(random()),H=y*(.52+random()*.42)*(1-.32*t)
  let u=sin(a)*t*r,b=cos(a)*t*r
  const c=tint(pick(chlorophyll),.69+.62*random())
  let X=x+u*.79,Z=d+b*.79
  bar([x+u*.26,h,d+b*.26],[X,h+H,Z],r*.009,c,3)
  for(let k=0;k<(spike?1:3);k++){
    let f=spike?.0:.37+k*.24
    blade(x+u*.79*f,d+b*.79*f,h+H*f,a+2*k,(spike?.8:.33)*r,spike?.009:r*.138,(spike?1:.27)*H,c)
  }
  if(!palette||random()>.69)continue
  const pink=pick(palette)
  const size=min(.042,r*.139)*(.74+random()*.65)
  for(let j=0;j<6;j++)blade(X,Z,h+H,a+j*1.0472,size*.77,size*.42,size*(.3+random()*.56),tint(pink,.63+random()*.48))
  blade(X,Z,h+H,0,size*.29,size*.34,size*.67,[.979,.54,.114])
 }
}
function pot(x,d,r,h,flowers,scale=1,base=0,spike=false){
 let prof=[[.0,.93,.42],[.054,1.02,.63],[.071,1.018,.88],[.087,.94,.77],[.087,.738,.434],[.115,.74,.54],[.762,.944,1],[.77,1.013,.826],[.797,1.04,1.08],[.87,1.038,1.12],[.915,1.025,1.18],[.944,.957,1.21],[.937,.899,1.063],[.816,.863,.49],[.636,.81,.26]]
 lathe('clay',x,d,prof.map(([y,w,c])=>[base+h*y,w*r,c]),.765,32)
 lathe('paint',x,d,[[base+.79*h,r*.876],[base+.791*h,0]],[.094,.063,.047],22)
 tuft(x,d,base+h*.787,r*1.47,h*scale,flowers,scale>1.11?1.1:.84,spike)
 shadow(x,d,r*1.48,r*1.47,base,.648)
 shadow(x-.195*r,d,r*2.02,r*1.74,base,.267)
}
function planter(x,d,W,D,height,flowers,l=.942){
 // The two eastern boxes stand on the kerb. One continuous shell with
 // shallow fluting replaces the overlapping tops of the individual ribs.
 const base=x>2?.082:0,top=base+height
 const profile=[[base,-.019,.58],[base+.036,-.018,.78],[top-.067,0,.85],
                [top-.059,.013,.72],[top-.023,.014,1],[top-.016,.008,1.05],
                [top-.016,-.023,1.08],[top-.043,-.026,.56]]
 for(let side=0;side<4;side++){
  const sign=side<2?1:-1,across=side%2===0
  const n=Math.round((across?W:D)*18)*2
  grid('chalk',n,profile.length-1,(s,t,i,j)=>{
   const [h,w,c]=profile[j],groove=j<=2&&i%2
   const a=(s-.5)*((across?W:D)+2*w),b=sign*((across?D:W)*.5+w-(groove?.003:0))
   return v(x+(across?a:b),h,d+(across?b:a),a,h,l*c*(groove?.94:1)*(across?1:.92))
  })
 }
 plane('paint',x-W/2+.024,x+W/2-.024,d-D/2+.024,d+D/2-.024,top-.041,[.125,.091,.067])
 for(let j=0;j<3;j++){
  let a=(j-1)/3
  tuft(x+a*W,d,top-.045,min(.264,max(W,D)*.33),.289+random()*.11,flowers,.56)
 }
 shadow(x,d,W*.84,D*.88,base,.62)
}
// The round pot stands on the long joint in the paving.
const [cx,cz]=atGround(555,628)
pot(cx,cz,.215,.363,blossom,.9)
obstacles.push([cx,cz,.573])
for(let [u,y,r,h,f,sp] of [[331,800,.303,.442,gold,false],[469,810,.246,.413,null,true]]){
 const [x,d]=atGround(u,y)
 pot(x,d,r,h,f,sp?1.01:.885,0,sp)
 obstacles.push([x,d,r+.304])
}
for(let [u,y,r,h] of [[279,634,.192,.308],[295,626,.159,.309],[334,603,.138,.25],[343,598,.136,.249],[353,592,.135,.247],[379,581,.167,.318]]){
 const [x,d]=atGround(u,y)
 pot(x,d,r,h,u===353?ruby:null,.961)
}
for(let [u,y,r,z] of [[316,615,.293,.62],[364,592,.34,.62]]){
 let [x,d]=atGround(u,y)
 planter(x,d,r,z,.231,null,.88)
}
const [topX,topD]=atGround(395,576)
pot(topX,topD,.331,.59,null,.88)
bar([topX,.53,topD],[topX-.108,1.76,topD],.027,[.24,.164,.1])
tuft(topX-.108,topD,1.42,.244,.544,null,.51)
for(let [u,y,W,D,f] of [[467,558,.851,.378,gold],[597,559,.91,.401,ruby],[732,561,.847,.42,[[.803,.767,.741]]],[774,562,.472,.384,blossom]]){
 let [x,d]=atGround(u,y)
 planter(x,d,W,D,.323,f)
}
for(let [u,r] of [[496,.157],[512,.129]]){
 let [x,d]=atGround(u,558)
 pot(x,d,r,.271,blossom)
}

// Keep the same layout even on phones which draw fewer pot flowers.
seed=3518510755
// Turning around. The preceding exposure shows a terrace with steps,
// masonry balustrades, pines and a tall, partly bare deciduous tree.
function view(k,x,z,X,Z,bottom,top,u,vv,U,V,l=1){
 wall(k,x,z,X,Z,bottom,top,l,[u,vv,U,V])
}
// Clip terrain at its own skyline, stepping the more distant strata back.
grid('ridge',120,1,(t,s)=>{
 const u=.063+.896*t
 const y=.612-.133*u+.006*cos(u*24.)
 const edge=max(0,abs(t-.5)-.39)/.11
 return v(83-166*t,mix(11.48+4.7*t+1.32*sin(11*t)+.32*sin(49*t)+.14*cos(87*t)-16*edge*edge,-12,s),-77.5-9*sin(t*3.14),u,mix(y,.945,s),1.085)
})
grid('coast',80,1,(t,s)=>{
 let u=.14+.85*t
 const y=.463+.154*t+.022*sin(22*t)
 return v(-12-65*t,mix(4.06+.96*sin(14*t)-.59*cos(28*t),-24,s),-56.1+16*t,u,mix(y,.904,s),1.049)
})
view('town',-39,-57,-39,26,-34,10,.149,.307,.967,.976,1.029)
view('town',43,28,43,-66,-26,11,.894,.308,.146,.966,1.078)
// A continuous cut through each step. The rolled edges catch direct light,
// the underside and the joint at the back sit in shade. Both flights use
// the same profile. Each tread ends at the foot of the next riser.
function flight(x0,x1,d0,base,count,run,rise,light){
 const n=Math.ceil((x1-x0)/.106)
 for(let i=0;i<count;i++){
  const d=d0-i*run,h=base+(i+1)*rise
  // depth, elevation relative to the top, light, profile distance
  const profile=[[0,-rise,.52,0],[.001,-.089,.93,.056],[0,-.05,.73,.094],
    [.014,-.046,.63,.109],[.021,-.036,.89,.121],[.02,-.014,1.13,.144],
    [.01,-.003,1.3,.158],[-.02,0,1.21,.187],[-run+.061,0,1.11,.126+run],
    [-run,0,i===count-1?1.1:.63,.187+run]]
  const wear=Array.from({length:n+1},()=>random()**3)
  const offset=random()*4
  grid('step',n,profile.length-1,(s,t,j,k)=>{
   const [z,y,c,u]=profile[k],x=mix(x0,x1,s)
   const edge=k>2&&k<8,chip=edge?wear[j]:0
   const hollow=edge?sin(PI*s)**2*(.005+.002*sin(8*x+i)):0
   const end=min(1,(x-x0)*5,(x1-x)*5)
   return v(x,h+y-hollow-chip*.007,d+z-chip*.008,x+offset,u+i,
    light*c*(1-chip*.16)*(.71+.29*end))
  })
 }
}
flight(-6,5,3.945,0,6,.64,.145,.82)
plane('paving',-7,5,-5.11,.105,.87,.84)
const top=2.193
flight(-.93,2.23,-5.11,.87,9,.36,.147,1.04)
plane('paving',-12,13,-20,-8.35,top,1.14)
plane('stone',-13,14,-40,-5.88,.798,.827)
// Retaining walls, weathered capstones and the two runs of green rail.
for(const [a,b,post] of [[-9.44,-.93,-1.242],[2.23,5.55,2.552]]){
 const x=(a+b)/2,w=b-a
 box('ashlar',x,.74,-6.73,w,1.285,3.24,.905)
 box('stone',x,2.025,-6.71,w+.052,.168,3.28,1.05)
 box('ashlar',post,.83,-5.145,.508,1.42,.557,.954)
 box('stone',post,2.25,-5.145,.556,.081,.61,1.14)
 for(let i=0;i<3;i++){
  const z=-5.72-i*1.22
  box('brick',post,top,z,.315,.804,.315,1.01)
  box('stone',post,top+.804,z,.365,.063,.363,1.18)
  shadow(post,z,.39,.43,top,.54)
 }
 for(let y of [2.434,2.822])bar([post,y,-5.72],[post,y,-8.16],.025,green,9)
}
for(let x=-14;x<=14;x+=2){
 box('ashlar',x,top,-15,2,.74,.317,1.26)
 box('stone',x,top+.74,-15,1.995,.071,.399,1.32)
}
// Build the small sprays once. The gaps between leaves have real alpha
// before mip generation, so distant foliage never blends with blue sky.
// The two rows give the evergreens and the new spring leaves distinct shapes.
function leafAtlas(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d')
 ctx.lineCap='round'
 for(let cell=0;cell<4;cell++){
  const pine=cell>=2
  const palette=pine?['#1d2921','#29372a','#35462e','#465835','#657344','#8c9358','#aaab69']:
                     ['#303b20','#3d512e','#546230','#70803d','#879343','#acb456','#c5c969']
  ctx.save()
  ctx.translate(512*(cell%2),512*Math.floor(cell/2))
  function twig(x,y,X,Y,width){
   ctx.lineWidth=width
   ctx.strokeStyle=width>3?'#443629':'#574932'
   ctx.beginPath();ctx.moveTo(x,y)
   ctx.quadraticCurveTo((x+X)*.5+random()*22-11,(y+Y)*.5+15,X,Y)
   ctx.stroke()
  }
  // Spread the ends into a loose fan with uneven gaps between the sprays.
  // Several overlapping twigs point to different parts of the crown.
  // Leave some sky between them, especially around the outermost tips.
  for(let k=0;k<19;k++){
   const a=k*2.4,radial=.36+.62*sqrt(random())
   const bx=256+sin(a)*radial*194,by=233+cos(a)*radial*172
   const light=random()*2.77+.72*(1-by/430)
   const mx=256+(bx-256)*.43,my=507+(by-507)*.55
   twig(256,511,mx,my,4)
   twig(mx,my,bx,by,2.55)
   for(let j=0;j<7;j++){
    const theta=j*2.4+random(),reach=10+random()*69
    const tx=bx+reach*sin(theta),ty=by+reach*cos(theta)
    if(tx<24||tx>488||ty<25||ty>468)continue
    twig(bx,by,tx,ty,1.59)
    for(let b=0;b<(pine?49:28);b++){
     const az=TAU*random(),len=sqrt(random()),angle=az+random()*.89
     const cx=tx+cos(az)*len*38,cy=ty+sin(az)*len*29
     if(cx<15||cx>497||cy<16||cy>496)continue
     const col=Math.floor(light+random()*3.32+len*.61)
     ctx.fillStyle=palette[min(6,col)]
     ctx.beginPath()
     ctx.ellipse(cx,cy,(pine?7:4)+random()*6,(pine?.94:1.87)+random()*(pine?1.02:2.57),angle,0,TAU)
     ctx.fill()
    }
   }
  }
  ctx.restore()
 }
 const map=new T.CanvasTexture(canvas)
 map.premultiplyAlpha=true
 map.anisotropy=4
 return map
}
tex.spray=leafAtlas()
// A branch runs through rings of changing radius. Keep the ring direction
// continuous through each bend and light the sunward side of the bark.
function wood(points,n=7){
 const axis=new T.Vector3(),u=new T.Vector3(1,0,0),w=new T.Vector3()
 const offset=random()*7,twist=random()*TAU
 let along=offset
 grid('bark',n,points.length-1,(s,t,i,j)=>{
  const [x,y,d,r]=points[j]
  if(!i){
   const a=points[max(j-1,0)],b=points[min(j+1,points.length-1)]
   axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
   if(abs(u.dot(axis))>.985)u.set(0,0,1)
   u.addScaledVector(axis,-u.dot(axis)).normalize()
   w.crossVectors(u,axis)
   if(j)along+=Math.hypot(x-a[0],y-a[1],d-a[2])
  }
  const a=s*TAU+twist,co=cos(a),si=sin(a)
  const dx=u.x*co+w.x*si,dy=u.y*co+w.y*si,dz=u.z*co+w.z*si
  const scale=r*(1+.093*cos(a*5+t)+.061*sin(a*3+.45*t))
  const light=.77+.29*dx+.15*dy+.56*max(0,dx*.53+dy*.83-dz*.38)**2
  return v(x+scale*dx,y+scale*dy,d+scale*dz,s*TAU*points[0][3],along,light)
 })
}
// Bow each spray around its twig. Sprays point both out and up, so the
// three-dimensional crown keeps its shape looking through it from below.
function spray([x,y,z],a,tilt,len,pine,shade){
 const cell=(pine?2:0)+(random()<.5?0:1),mirror=random()>.5
 const width=len*(.93+random()*.58),bend=random()*.39-.17
 const rise=sin(tilt),run=cos(tilt)
 const tone=pine?[.908,.951,.912]:[.947,.991,.963]
 const point=(s,t)=>{
  const side=(s-.5)*width+bend*t*t*len
  const reach=len*(t*run-.56*(s-.5)**2)
  const h=len*(t*rise-.64*(s-.5)**2+.12*sin(t*PI))
  return [x+reach*sin(a)+side*cos(a),y+h,z+reach*cos(a)-side*sin(a)]
 }
 // The real twig runs up the midrib, including when the spray is edge-on.
 wood([[x,y,z,.012],[...point(.5,.5),.004]],4)
 grid('spray',2,2,(s,t)=>{
  return v(...point(s,t),
    ((cell%2)+(mirror?1-s:s))*.5,(1-Math.floor(cell/2)+t)*.5,
    tint(tone,shade*(.56+.59*t)))
 })
}
function tree(x,z,r,h,lean,pine){
 const angle=random()*TAU,base=top-.024
 const drift=.57*sin(angle)
 const stem=t=>[x+lean*t+.116*sin(7*t),base+h*t,z+drift*t+.078*sin(11*t)]
 const trunk=[[0,1.46],[.035,1.13],[.11,.96],[.23,.823],[.32,.863],[.39,.65],
              [.48,.58],[.54,.511],[.69,.364],[.86,.177],[.978,.046]]
 wood(trunk.map(([t,w])=>[...stem(t),r*w]),r>.25?18:12)
 for(let j=0;j<6;j++){
  const a=angle+j*1.047+random()*.32,l=r*(1.54+random()*1.08)
  wood([[x+sin(a)*r*.74,base+.46,z+cos(a)*r*.74,r*.39],
        [x+sin(a)*r*1.11,base+.104,z+cos(a)*r*1.11,r*.49],
        [x+sin(a)*l,base-.013,z+cos(a)*l,r*.106]],6)
 }
 shadow(x,z,r*3.66,r*2.91,top,.51)
 shadow(x,z,r*2.12,r*1.98,top,.81)
 // Split the scaffold branches in unequal forks. Pines carry broad,
 // flatter whorls. The deciduous trunks show more of the finer branches.
 const arms=pine?13:11
 for(let j=0;j<arms;j++){
  const a=angle+j*2.4+.49*random()
  const f=j/arms,t=(pine?.272:.268)+f*(pine?.625:.538)
  const [X,Y,Z]=stem(t),reach=(pine?2.97:2.48)*(1-.51*f)*(.77+.47*random())
  const up=reach*(pine?.16+random()*.34:.63+random()*.82)
  const fork=[X+sin(a)*reach*.53,Y+up*.55,Z+cos(a)*reach*.53]
  const width=r*(1-f*.65)*(pine?.35:.52)
  const elbow=[X+sin(a+.16)*reach*.28,Y+up*.31,Z+cos(a+.16)*reach*.28]
  wood([[X,Y,Z,width],[X+sin(a+.12)*reach*.15,Y+up*.135,Z+cos(a+.12)*reach*.15,width*.82],
        [...elbow,width*.71],[...fork,width*.47]])
  // Older boughs have short, nearly bare side forks below the canopy.
  if(j%2===0){
   const o=a-1.1
   const spur=[elbow[0]+sin(o)*.6,elbow[1]+.24,elbow[2]+cos(o)*.6]
   wood([[...elbow,width*.38],[...spur,.018],[spur[0]+sin(o+.38)*.31,spur[1]+.27,spur[2]+cos(o+.38)*.31,.004]],5)
   spray(spur,o-.36,.52,.69,pine,.83)
  }
  spray(fork,a+.36,.41,1.03,pine,.81)
  for(let side of [-1,1]){
   const theta=a+side*(.13+.66*random()),length=reach*(.39+random()*.32)
   const mid=[fork[0]+sin(theta)*length*.58,fork[1]+up*(.09+.24*random()),fork[2]+cos(theta)*length*.58]
   const tip=[fork[0]+sin(theta+.12)*length,fork[1]+up*(.28+.31*random()),fork[2]+cos(theta+.12)*length]
   wood([[...fork,width*.55],[...mid,width*.33],[...tip,.009]],5)
   const shade=(pine?1.02:1.03)*(.67+random()*.54)*(.82+.39*f)
   for(let k=0;k<6;k++){
    const start=k<2?mid:tip
    const direction=theta+(k%2?1:-1)*(.19+random()*1.59)
    const tilt=(pine?-.23:-.27)+random()*(pine?1.06:1.55)
    const size=(pine?1.53:1.34)*(.69+random()*.57)
    spray(start,direction,tilt,size,pine,shade)
   }
  }
 }
 for(let j=0;j<8;j++)spray(stem(.91),angle+j*2.4,.61+random()*.81,1.42,pine,1.19)
}
const trees=[
 [-3.32,-6.46,.328,7.74,-1.12,false],[4.18,-8.39,.258,7.41,.48,true],
 [-6.63,-11.72,.222,7.36,.72,false],[.89,-13.61,.216,6.022,-.17,true],
 [8.32,-11.85,.363,9.623,.37,true],[-5.3,-17.26,.24,9.51,.26,true],
 [5.33,-17.8,.25,7.37,-.46,false]
]
for(const args of trees)tree(...args)

// Sparse tufts follow the damp joints, with small patches around the roots.
function grass(x,z,h,r,n){
 for(let i=0;i<n;i++){
  const a=random()*TAU,f=r*sqrt(random())
  const color=tint(pick(chlorophyll),1.48+random()*1.51)
  blade(x+sin(a)*f,z+cos(a)*f,h-.009,a,.016+.058*random(),
        .003+random()*.012,(.049+.133*random())*(1-.48*f/r),color,'grass')
 }
}
for(const [x,z,r] of trees){
 for(let j=0;j<10;j++){
  const a=random()*TAU,dist=r*(1.33+random()*.87)
  grass(x+sin(a)*dist,z+cos(a)*dist,top,.115,19)
 }
}
for(const [i,x,f,n] of [[0,2.18,.08,15],[1,-.874,.29,22],[4,-.86,.28,32],
                       [5,2.18,.27,9],[7,2.14,.19,44],[8,-.87,.08,14]]){
 grass(x,-5.11-i*.36-f,.87+(i+1)*.147,.076,n)
}
}
