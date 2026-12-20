'use strict'
// Living details of the courtyard and the garden beyond the camera.
window.addGarden=function({v,p,grid,quad,tri,plane,lathe,box,wall,bar,shadow,tint,random,atGround,X,H,U,V,left,right,green,steel,dark,obstacles,coarse}){
const {PI,sin,cos,sqrt,abs,min,max,pow}=Math,TAU=PI*2,mix=(a,b,t)=>a+(b-a)*t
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
 tri('plant',A,B,mid);tri('plant',B,C,mid);tri('plant',C,D,mid);tri('plant',D,A,mid)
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
 const n=18
 for(let i=0;i<n;i++){
  let s=(i+.5)/n-.5
  box('chalk',x+s*W,0,d,W/n*.98,height,D,l)
 }
 box('chalk',x,height*.82,d,W+.037,.057,D+.018,l*1.11)
 box('paint',x,height+.006,d,W-.029,.019,D-.032,[.105,.066,.039])
 for(let j=0;j<3;j++){
  let a=(j-1)/3
  tuft(x+a*W,d,.946*height,min(.264,max(W,D)*.33),.289+random()*.11,flowers,.56)
 }
 shadow(x,d,W*.84,D*.88,0,.62)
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

// Turning around. The preceding exposure shows a terrace with steps,
// masonry balustrades, pines and a tall, partly bare deciduous tree.
function view(k,x,z,X,Z,bottom,top,u,vv,U,V,l=1){
 wall(k,x,z,X,Z,bottom,top,l,[u,vv,U,V])
}
// Clip terrain at its own skyline, stepping the more distant strata back.
grid('ridge',120,1,(t,s)=>{
 const u=.063+.896*t
 const y=.612-.133*u+.006*cos(u*24.)
 return v(83-166*t,mix(11.48+4.7*t+1.32*sin(11*t)+.32*sin(49*t)+.14*cos(87*t),-12,s),-77.5-9*sin(t*3.14),u,mix(y,.945,s),1.085)
})
grid('coast',80,1,(t,s)=>{
 let u=.14+.85*t
 const y=.463+.154*t+.022*sin(22*t)
 return v(-12-65*t,mix(4.06+.96*sin(14*t)-.59*cos(28*t),-24,s),-56.1+16*t,u,mix(y,.904,s),1.049)
})
view('town',-39,-57,-39,26,-34,10,.149,.307,.967,.976,1.029)
view('town',43,28,43,-66,-26,11,.894,.308,.146,.966,1.078)
plane('stone',-13,14,-40,-5.88,.798,.827)
for(let i=0;i<9;i++){
 const d=-5.11-.36*i,h=.87+(i+1)*.147
 wall('stone',-.929,d,2.23,d,h-.158,h,1.09)
 plane('stone',-.93,2.24,d-.37,d,h,1.24)
 box('stone',.65,h-.024,d,3.19,.065,.061,1.38)
}
plane('stone',-12,13,-20,-8.33,2.193,1.29)
for(const [x,D] of [[-5.16,8.56],[3.92,3.25]]){
 box('stone',x,.18,-6.74,D,1.79,3.51,.918)
 box('stone',x,1.965,-6.74,D+.08,.189,3.66,1.056)
 box('stone',x,2.134,-6.74,D+.08,.048,3.66,1.216)
}
for(let x of [-1.242,2.552]){
 box('stone',x,.84,-5.24,.517,1.412,.581,1.076)
 box('stone',x,2.18,-5.24,.566,.11,.651,1.149)
 for(let i=1;i<=3;i++){
  box('brick',x,2.182,-5.34-i*.971,.29,.804,.294,1.117)
  box('stone',x,2.96,-5.34-i*.971,.333,.063,.354,1.34)
 }
 for(let y of [2.398,2.779])bar([x,y,-6.271],[x,y,-8.361],.031,green,7)
}
for(let x of [-14,-12,-10,-8,-6,-4,-2,0,2,4,6,8,10,12,14]){
 box('stone',x,2.19,-15,1.99,.757,.317,1.44)
 box('stone',x,2.933,-15,2,.071,.399,1.58)
}
// Foliage cut from 1753 with a blue-sky key. Each layer occupies a different
// distance. Trunks have their own volume and throw shadows on the landing.
function canopy(x,y,z,r){
 const t=random()*PI,stretch=.67+.52*random()
 for(let i=0;i<3;i++){
  let a=t+i*PI/3
  const m=.64+random()*.47
  grid('park',4,3,(s,b)=>{
   let v1=(s-.5)*r*2,v2=(b-.5)*r*1.48*stretch
   let rot=mix(-.98,.9,i/2)
   return v(x+cos(a)*v1+sin(a)*v2*sin(rot),y+v2*cos(rot)-v1*v1*.16,z+sin(a)*v1-cos(a)*v2*sin(rot),s,b,m)
  })
 }
 // A handful of real leaves break the edges and give the crowns volume.
 for(let i=0;i<22;i++){
  const a=i*2.399,t=random()*r*.85,y1=y+(random()-.52)*r
  blade(x+sin(a)*t,z+cos(a)*t,y1,a,.173,.058,.135,tint(pick(chlorophyll),2.27))
 }
}
for(const [x,z,r,h] of [[-3.32,-6.46,.302,7.74],[4.18,-8.39,.222,7.97],[-6.63,-11.72,.222,7.36],[.89,-13.61,.216,6.022],[8.32,-11.85,.363,9.623],[-5.3,-17.26,.24,9.51],[5.33,-17.8,.25,7.37]]){
 const base=2.15,angle=random()*TAU
 lathe('bark',x,z,[[base,r*1.41,.82],[base+.63,r,.94],[base+h*.423,r*.684,1.023],[base+h*.707,r*.263,.753]],1.214,19)
 function limb(a,b,r,n,theta){
  const bark=[.211,.159,.115]
  const [X,Y,Z]=b
  bar(a,b,r,1.2,6,'bark')
  if(!n){
   canopy(X,Y,Z,1.244+random()*.922)
   return
  }
  const len=(.37+random()*.91)*n*.74
  for(let i=0;i<2;i++){
   let t=theta+(i?1:-1)*(.49+random()*.774)
   limb(b,[X+sin(t)*len,Y+len*(.53+random()*.97),Z+cos(t)*len],r*(.41+random()*.3),n-1,t)
  }
 }
 for(let i=0;i<6;i++){
  const a=angle+i*2.4,t=.81+random()*.862
  limb([x,base+h*(.273+i*.046),z],[x+sin(a)*t,base+h*(.485+i*.057),z+cos(a)*t],r*.41,2,a)
 }
 for(let i=0;i<4;i++){
  const q=i*1.49+angle
  canopy(x+1.82*cos(q),base+h*.689+.483*sin(q),z+1.977*sin(q),2.4)
 }
 shadow(x,z,r*4,r*3.4,2.193,.649)
}
for(let j=0;j<84;j++){
 let x=-7+random()*14,d=-8.6-random()*6
 shadow(x,d,.53+random(),random()*.61+.17,2.193,.13+random()*.33)
}
}
