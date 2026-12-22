'use strict'
// Off-camera architecture is an interpretation of the adjacent frames.
// NR5_1773 supplies the pointed windows, NR5_1776 the plaster and bell.
window.addVillage=function({v,quad,tri,grid,wall,plane,box,bar,lathe,shadow,obstacles,tint,random,coarse,casa}){
 const {PI,sin,cos,sqrt,abs,min,max,pow}=Math,TAU=2*PI,mix=(a,b,t)=>a+(b-a)*t
 const iron=[.174,.179,.19],metal=[.416,.39,.355],wood=[.28,.164,.101],dark=[.079,.091,.103]
 const plaster=[.98,1.,1.024],cool=[.756,.79,.86]
 function cast(x,z,u,d,h=.33,y=.004){
  const p=(a,b)=>v(a,y,b,0,0,h)
  quad('shadow',p(x,z),p(u,z),p(u,d),p(x,d))
 }
 function pipe(x,z,h){
  bar([x,.02,z],[x,h,z],.045,metal,10)
  for(let i=.43;i<h;i+=1.96)lathe('paint',x,z,[[i,.05],[i+.066,.051],[i+.083,.045]],iron,8)
 }
 function balcony(x,d,h,w){
  box('lime',x-.312,h-.15,d,.731,.15,w+.14,.855)
  box('paint',x-.324,h-.179,d,.726,.032,w+.132,metal)
  for(let a of [.06,.79,.911]){
   bar([x-.63,h+a,d-w/2],[x-.63,h+a,d+w/2],.021,iron)
   for(let j of [-1,1])bar([x-.63,h+a,d+j*w/2],[x,h+a,d+j*w/2],.021,iron)
  }
  const count=Math.ceil(w/.121)
  for(let i=0;i<=count;i++){
   let p=d-w/2+i*w/count
   bar([x-.63,h,p],[x-.63,h+.903,p],.0116,iron,5)
   for(let j of [0,1]){
    let a=.214+j*.35
    bar([x-.63,h+a-.026,p],[x-.63,h+a+.027,p],.024,iron,6)
   }
  }
  for(let j of [-1,1])for(let i=1;i<5;i++){
   const u=x-.63+.126*i
   bar([u,h,d+j*w/2],[u,h+.91,d+j*w/2],.015,iron,5)
  }
 }
 function westFace(x,d,w,h,palette=1){
  // The crop excludes the roof in front of the facade in the camera view.
  wall('street',x,d+w,x,d,.02,h,palette,[.073,.137,.994,.813])
  box('lime',x-.078,0,d+w*.5,.16,.31,w,.815)
  box('lime',x-.116,.299,d+w*.5,.234,.039,w,.929)
  box('lime',x-.039,h-.041,d+w*.5,.351,.17,w+.063,.96)
  box('tile',x-.081,h+.13,d+w*.5,.414,.071,w+.053,.84)
  let cornice=h*.854
  box('lime',x-.095,cornice,d+w*.5,.44,.121,w,.965)
  for(let i=0;i<18;i++)box('lime',x-.126,cornice-.182,d+(i+.5)/18*w,.274,.2,.147,.84)
  for(const [y,a,b] of [[.073,.517,.152],[.341,.516,.15],[.587,.516,.156],[.58,.172,.326],[.385,.172,.326],[.59,.817,.205],[.065,.821,.115]]){
   box('lime',x-.066,h*y,d+(1-(a-.073)/.921)*w,.148,.063,b*w,.92)
  }
  pipe(x-.054,d+.345*w,cornice)
  balcony(x,d+.187*w,.284*h,w*.213)
  pipe(x-.077,d+.044,h-.2)
 }
 westFace(8.202,-7.12,12.58,13.8,1.036)
 westFace(8.202,5.46,13.4,13.8,1.04)
 westFace(8.202,18.86,8.77,7.371,.984)
 wall('lime',8.2,18.86,16.1,18.86,-12,13.78,.89)
 wall('lime',8.2,27.63,17.2,27.63,-12,7.36,.95)
 wall('lime',8.205,12.3,8.205,27.63,-17,.026,.786)
 box('lime',8.429,6.441,24.61,1.02,.105,6.32,.942)
 for(let i=0;i<14;i++)box('lime',8.053,6.27,21.49+i*.463,.27,.179,.132,.846)
 // Back side of the square. A narrow lane continues between the chapel
 // and the warm eastern facade. Balcony supports cast short shadows.
 const B=-7.056
 // Keep the paving within the lane. Its old western edge hung over the valley.
 plane('ground',6.02,8.21,-23.96,-6.98,-.009)
 plane('ground',casa.left-.08,6.04,B-.60,-6.98,-.009)
 wall('lime',6.03,B,6.03,-23.9,0,7.871,cool)
 wall('street',8.202,-7.12,8.202,-24,0,12,.81,[.044,.153,.981,.803])
 wall('homes',8.5,-23.91,1.19,-23.91,-1.75,7.58,1.26,[.005,.467,.495,.913])
 wall('bell',6.03,B,-1.81,B,0,8.22,1,[.479,.526,.997,.851])
 wall('bell',-1.81,B-.57,-9.56,B-.57,0,7.14,[.98,.933,.897],[.69,.602,.997,.768])
 box('lime',-1.928,0,B-.328,.314,8.18,.588,.92)
 box('tile',2.08,8.19,B,8.068,.099,.24,.885)
 box('lime',2.073,8.14,B,8.03,.068,.258,.93)
 box('tile',-5.68,7.1,B-.57,7.98,.089,.31,.987)
 for(let a of [B-.57,B]){
  const x=a===B?2.116:-5.67
  box('lime',x,.0,a,7.84,.408,.226,.82)
  box('lime',x,.39,a,7.91,.07,.33,.946)
  cast(x-3.92,a,x+3.92,a+.24,.37)
 }
 for(let x of [-8.93,-1.66,5.22])pipe(x,x< -2?B-.489:B+.103,x< -2?7.12:8.25)
 // The blue showing through the bell opening is keyed in the material.
 wall('belfry',3.052,B-.54,.17,B-.54,8.045,11.821,1,[.551,.358,.741,.529])
 const doorX=2.08
 function jambs(cx,front,r,h){
  box('paint',cx,0,front+.021,2*r,h,.073,wood)
  for(let i=0;i<14;i++){
   let p=cx+(i/14-.5)*2*r+r/14
   box('paint',p,.06,front+.068,r*.132,h-.1,.025,tint(wood,.735+.23*random()))
  }
  for(let j of [-1,1]){
   let a=cx+j*(r+.143)
   box('lime',a,.019,front+.15,.274,h,.316,.99)
   box('lime',a,0,front+.164,.342,.41,.35,.846)
   box('lime',a,h-.087,front+.183,.365,.115,.477,1.02)
   for(let y of [.32,.527,1.41,2.18,2.31])box('paint',cx+j*r*.5,y,front+.101,r*.984,.074,.03,tint(wood,.69))
   for(let y of [.81,1.85])box('paint',cx+j*r*.5,y-.266,front+.091,r*.76,.531,.027,tint(wood,.811))
   bar([cx+j*.081,1.1,front+.128],[cx+j*.081,1.376,front+.128],.025,[.662,.47,.235])
  }
  function A(a,y,rad,gain){return v(cx+cos(a)*rad,h+sin(a)*rad,front+y,0,0,gain)}
  for(let i=0;i<22;i++){
   const a=PI*i/22,b=PI*(i+1)/22,l=.915+.084*random()
   quad('lime',A(a,.303,r,l),A(b,.303,r,l),A(b,.303,r+.286,l),A(a,.303,r+.286,l))
   quad('lime',A(a,.04,r,.655),A(b,.04,r,.655),A(b,.303,r,.72),A(a,.303,r,.72))
   tri('paint',A(a,.043,r,dark),A(b,.043,r,dark),A(a,.043,0,dark))
   if(i%2===0)bar([cx,h,front+.073],[cx+cos(a)*r,h+sin(a)*r,front+.073],.016,[.29,.245,.203],5)
  }
  box('lime',cx,0,front+.36,2*r+.844,.125,.73,.963)
  box('lime',cx,.125,front+.247,2*r+.582,.133,.53,.972)
 }
 jambs(doorX,B,1.053,2.64)
 for(let x of [4.443,-.33]){
  wall('bell',x+.486,B+.043,x-.486,B+.043,1.227,2.798,.963,[.783,.879,.91,.999])
  box('lime',x,1.09,B+.095,1.091,.15,.275,.839)
 }
 for(let x of [-6.93,-3.359]){
  wall('bell',x+.994,B-.539,x-.994,B-.539,3.7,6.49,1,[.19,.503,.345,.672])
  box('lime',x,3.625,B-.477,2.07,.094,.34,.925)
  wall('street',x+.71,B-.543,x-.71,B-.543,.921,2.815,.96,[.44,.648,.577,.767])
  box('lime',x,.831,B-.477,1.627,.101,.324,.857)
 }
 // The square continues in front of Casa. Close its west and south edges
 // with the neighbouring plaster and tile buildings, away from the drop.
 const west=casa.left,back=B-.57,span=-9.54-west
 wall('lime',west,back,-9.54,back,-.06,7.12,.93)
 box('tile',west+span/2,7.1,back,span+.061,.089,.31,.987)
 box('lime',west+span/2,0,back,span,.408,.226,.82)
 box('lime',west+span/2,.39,back,span,.07,.33,.946)
 jambs(west+6.31,back,.862,2.46)
 for(const x of [west+2.03,west+6.31,west+10.67]){
  wall('bell',x+.87,back+.029,x-.87,back+.029,4.14,6.31,.956,[.19,.503,.345,.672])
  box('lime',x,4.066,back+.076,1.83,.088,.298,.89)
 }
 wall('lime',west,back-.014,west,casa.front+.16,-.1,5.83,cool)
 box('lime',west,.002,1.24,.22,.46,17.98,tint(cool,.92))
 box('lime',west,5.62,1.24,.34,.176,17.98,cool)
 box('tile',west,5.796,1.24,.363,.102,17.98,.83)
 for(const d of [-5.36,-1.035,3.26,7.61]){
  wall('street',west+.013,d-.838,west+.013,d+.838,2.067,4.173,.83,[.444,.312,.58,.426])
  box('lime',west+.072,1.986,d,.29,.097,1.777,cool)
 }
 for(const d of [back+.155,9.737])pipe(west+.093,d,5.632)
 // Pale stone seats like the one in frame 1769, against the west wall.
 function seat(x,d,length){
  box('lime',x,.093,d,.527,.361,length,.965)
  box('lime',x,.452,d,.529,.016,length,1.062)
  box('paint',x,0,d,.39,.093,length-.16,iron)
  cast(x-.253,d-length/2,x+.616,d+length/2+.147,.329)
  shadow(x,d,.67,length*.891,0,.55)
  const count=Math.ceil(length/.27)
  for(let i=0;i<=count;i++)obstacles.push([x,d-length/2+i*length/count,.584])
 }
 seat(west+.773,.82,2.2);seat(7.183,6.71,2.144)
 function lamp(x,d,h){
  lathe('paint',x,d,[[0,.158,.54],[.1,.158],[.127,.118],[.541,.083],[.552,.118],[.606,.102],[.623,.054],[h-.18,.046],[h-.156,.09],[h-.11,.09],[h,.052]],iron,10)
  lathe('paint',x,d,[[h,.089],[h+.07,.184],[h+.112,.162],[h+.54,.242],[h+.603,.277],[h+.83,.079],[h+.94,.01]],iron,6)
  lathe('paint',x,d,[[h+.12,.168],[h+.524,.251]],[.962,.885,.685],6)
  for(let j=0;j<6;j++){
   let a=j*PI/3
   bar([x+.171*sin(a),h+.1,d+.171*cos(a)],[x+.255*sin(a),h+.54,d+.255*cos(a)],.018,iron,5)
  }
  shadow(x,d,.38,.35);obstacles.push([x,d,.45])
  let u=.74*h,z=.325*h
  quad('shadow',v(x-.082,.004,d,0,0,.298),v(x+.082,.004,d,0,0,.298),v(x+u+.062,.004,d+z,0,0,.298),v(x+u-.062,.004,d+z,0,0,.298))
  shadow(x+u+.21,d+z+.094,.422,.231,0,.38)
 }
 lamp(west+.817,5.99,3.465)
 lamp(west+.817,-3.15,3.465)
const chlorophyll=[[.105,.168,.087],[.093,.128,.109],[.116,.156,.101],[.172,.186,.086],[.066,.117,.084]]
const blossom=[[.747,.213,.41],[.858,.32,.53],[.6,.094,.304],[.85,.762,.68],[.735,.547,.71]]
const ruby=[[.625,.018,.144],[.427,.016,.164],[.758,.03,.15]]
const gold=[[.876,.453,.054],[.749,.329,.054],[.632,.337,.066]]
function pick(colors){return colors[Math.floor(random()*colors.length)]}
function blade(x,d,h,a,r,width,y,color){
 const w=cos(a)*width,z=sin(a)*width
 const u=sin(a)*r,b=-cos(a)*r
 const level=h+y*.64+width*.57
 const A=v(x,h,d,0,0,tint(color,.49)),B=v(x+u*.57+w,level,d+b*.57+z,.88,.12,color)
 const C=v(x+u,h+y,d+b,0,.932,tint(color,1.064)),D=v(x+u*.57-w,level,d+b*.57-z,-.88,.12,tint(color,.91))
 const mid=v(x+u*.58,level+width*.26,d+b*.58,0,.35,tint(color,1.18))
 tri('leaf',A,B,mid);tri('leaf',B,C,mid);tri('leaf',C,D,mid);tri('leaf',D,A,mid)
}
function tuft(x,d,h,r,y,palette,count=1,spike=false){
 const n=Math.round((coarse?64:98)*count)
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
 lathe('paint',x,d,prof.map(([y,w,c])=>[base+h*y,w*r,c]),[.71,.372,.231],32)
 lathe('paint',x,d,[[base+.79*h,r*.876],[base+.791*h,0]],[.094,.063,.047],22)
 tuft(x,d,base+h*.787,r*1.47,h*scale,flowers,scale>1.11?1.1:.84,spike)
 shadow(x,d,r*1.48,r*1.47,base,.648)
 shadow(x-.195*r,d,r*2.02,r*1.74,base,.267)
}
for(const [x,z,r,h,f] of [[west+.69,7.92,.348,.588,ruby],[west+1.06,7.35,.226,.352,blossom],[7.289,8.46,.294,.486,gold],[7.13,-.93,.317,.563,ruby],[-1.12,-5.611,.411,.667,blossom],[3.91,-5.731,.32,.576,ruby],[-8.13,-6.28,.47,.753,ruby]]){
 pot(x,z,r,h,f,.838);obstacles.push([x,z,r+.369])
 shadow(x+.369,z+.14,r*1.92,r*1.191,0,.479)
}
// Brush and small trees grow on the slope, starting below the wall.
function thicket(x,z,h,r){
 // Small raised clusters with irregular, textured silhouettes. The rear
 // and side slopes use the same geometry and lighting as the front.
 for(let i=0;i<10;i++){
  const a=TAU*random(),k=random()*.81,s=r*(.34+.44*random())
  const u=x+r*k*cos(a),w=z+r*k*sin(a),y=h+r*(.55-.54*k*k+.24*random())
  const gain=(.81+.28*random())*(1-.24*k*cos(a))
  grid('canopy',9,2,(t,b)=>{
   let q=t*TAU,rad=b*(1+.09*sin(4*q+a))
   return v(u+s*cos(q)*rad,y+s*(.55-.63*rad*rad),w+s*sin(q)*rad,b*cos(q),b*sin(q),gain*(1.02-.24*b-.27*b*cos(q)))
  })
 }
}
for(let i=0;i<71;i++){
 const x=-24+random()*28.7,d=15+10*random(),r=.79+random()*1.97
 thicket(x,d,-8.3-r-.28*(d-16)+3.61*random(),r)
}
}
