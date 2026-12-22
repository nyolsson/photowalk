'use strict'
// Local coordinates for each elevation keep the cornices and shutters
// level even as the roadway on the other side of a wall drops away.
window.orvietoBuildings=function({
 v,p,tri,quad,grid,tint,box,bar,lathe,wall,plane,X,H,U,V,panel,patch,
 greens,pot,shade,random,clay,ink,bronze,moss,plan,coarse
}){
const {split,front,middle,west,east,house,grade,high,ground}=plan
const {PI,sin,cos,min,max,hypot,abs,ceil}=Math,TAU=PI*2,mix=(a,b,t)=>a+(b-a)*t
const sand=[.803,.691,.594],umber=[.253,.135,.099]
function elevation(ax,az,bx,bz,face,base,top,kind,light,n,style=0){
 const L=hypot(bx-ax,bz-az),dx=(bx-ax)/L,dz=(bz-az)/L
 const pt=(t,y,r=0)=>[ax+t*dx+r*dz*face,y,az+t*dz-r*dx*face]
 function block(kind,t,b,r,w,h,depth,l){
  const a=t-w/2,c=t+w/2,e=r-depth/2,f=r+depth/2
  for(let z of [e,f])panel(kind,pt(a,b+h,z),pt(c,b+h,z),pt(c,b,z),pt(a,b,z),[0,0,w,h],z===e?tint(l,.821):l)
  for(let u of [a,c])panel(kind,pt(u,b+h,e),pt(u,b+h,f),pt(u,b,f),pt(u,b,e),[0,0,depth,h],tint(l,.741))
  for(let y of [b,b+h])panel(kind,pt(a,y,e),pt(c,y,e),pt(c,y,f),pt(a,y,f),[0,0,w,depth],tint(l,y===b?.579:1.096))
 }
 function skin(k,t,b,r,w,h,rect,l,flip=false){
  const a=t-w/2,c=t+w/2
  panel(k,pt(a,b+h,r),pt(c,b+h,r),pt(c,b,r),pt(a,b,r),flip?[rect[2],rect[1],rect[0],rect[3]]:rect,l)
 }
 skin(kind,L/2,base-1.37,0,L+.012,top-base+1.37,[0,0,L,top-base+1.37],light)
 const ll=Array.isArray(light)?light[1]:light
 block('stone',L*.5,base-.59,.018,L,.795,.068,ll*.815)
 block('tuff',L*.5,top-.263,.043,L+.07,.194,.16,ll*.93)
 block('paint',L*.5,top-.102,.159,L+.326,.114,.467,tint(umber,ll))
 block('tile',L*.5,top,.021,L+.484,.165,.78,ll)
 const a=pt(-.1,top+.09,.399),b=pt(L+.1,top+.09,.399)
 bar(a,b,.066,tint(bronze,ll),7)
 for(let i=.061;i<L;i+=.35)block('paint',i,top-.243,.19,.096,.118,.398,tint(umber,ll*.8))
 const w=L/n
 function windowFrame(t,h,f){
  let size=min(1.043,w*.42),height=1.636+.27*((f+style)%2)
  const col=style%4===1?[.089,.142,.125]:style%4===2?[.26,.261,.242]:[.328,.178,.106]
  block('tuff',t,h-.121,.019,size+.31,height+.232,.135,ll*(kind==='tuff'?.85:.555))
  block('paint',t,h,.079,size,height,.046,tint(ink,ll*.61))
  if((style+f)%4===1){
   skin('iron',t,h,.112,size,height,[.145,.271,.811,.903],ll*1.62)
  }else{
   const closed=(f+style)%3===0
   const width=size*(closed?.496:.407)
   if(!closed){
    block('paint',t,h+.035,.113,size*.925,height-.08,.028,[.148,.18,.196])
    for(let i=-1;i<=1;i++)block('paint',t+size*.476*i,h,.14,.035,height,.054,tint(sand,ll*.604))
    for(let i of [.35,.733])block('paint',t,h+i*height,.146,size,.046,.052,tint(sand,ll*.612))
   }
   for(const sign of [-1,1]){
    const k=t+sign*(closed?size*.25:size*.52+width/2)
    block('paint',k,h,.126,width,height,.074,tint(col,ll))
    // Sloped louvers tuck into the stiles. The back of each slat is
    // buried in the shutter, so only its exposed faces need geometry.
    const a=k-width*.406,b=k+width*.406
    for(let i=0;i<17;i++){
     const y=h+.078+height*i/18
     const blade=(s,z,r,light)=>v(...pt(s,y+z,r),0,0,tint(col,ll*light))
     quad('paint',blade(a,0,.161,.37),blade(b,0,.161,.37),blade(b,.009,.183,.65),blade(a,.009,.183,.65))
     quad('paint',blade(a,.009,.183,1.09),blade(b,.009,.183,1.09),blade(b,.061,.161,.58),blade(a,.061,.161,.58))
    }
   }
  }
  block('stone',t,h-.113,.117,size+.429,.093,.316,ll*.948)
  block('stone',t,h+height+.07,.083,size+.371,.084,.209,ll*.963)
  if((f+style)%3===2&&style!==1){
   const [x,y,d]=pt(t,h-.02,.286)
   block('paint',t,h-.027,.285,.931,.17,.218,tint(clay,ll))
   for(let u of [-.31,0,.31])greens(x+dx*u,y+.155,d+dz*u,.182,.173,true)
  }
 }
 function doorway(t,y,k){
  const w0=min(w*.773,k===1?2.21:1.58),H=k===1?2.81:2.49
  const type=k%8,gg=type===1||type===3
  block('stone',t,y-.071,.057,w0+.068,.139,.238,ll*.828)
  if(type>=4){
   const pal=[[.113,.167,.14],[.104,.105,.105],[.322,.19,.136],[.278,.142,.074]]
   const color=tint(pal[type-4],ll)
   block('tuff',t,y,.018,w0+.31,H+.198,.085,.61*ll)
   block('paint',t,y,.062,w0,H,.063,color)
   for(let i=-1;i<=1;i++)block('paint',t+w0*.479*i,y,.103,.05,H,.06,tint(color,.68))
   for(let i of [-1,1]){
    for(let j=0;j<3;j++){
     let h=y+.109+(H-.1)*j/3
     block('paint',t+w0*.239*i,h,.102,w0*.387,H*.275,.047,tint(color,.72))
     block('paint',t+w0*.239*i,h+.046,.135,w0*.338,H*.239,.035,tint(color,1.03))
    }
    bar(pt(t+.073*i,y+1.03,.15),pt(t+.073*i,y+1.065,.218),.032,[.662,.485,.268])
   }
   block('stone',t,y+H+.152,.103,w0+.428,.083,.354,ll*.842)
  }else if(type===2){
   skin('iron',t,y,.059,w0,H,[0,.017,1,.999],ll*1.27)
  }else if(type===3){
   skin('lane',t,y+.021,.025,w0,H,[.797,.514,.84,.669],ll*1.135,true)
  }else{
   let pick=gg?'gate':'vault',r=gg?[.174,.156,.806,.757]:[.088,.14,.903,.773]
   // Cut out the arched outline, leaving the local wall around the opening.
   grid(pick,20,1,(s,f)=>{
    let m=s*2-1,v1=.296*(1-sqrtLocal(1-m*m)),B=mix(v1,1,f)
    const P=pt(t+m*w0*.5,y+(1-B)*H,.022)
    return v(...P,mix(r[0],r[2],s),mix(r[1],r[3],B),ll*(gg?.976:1.23))
   })
   for(let i of [-1,1])block('tuff',t+i*w0*.479,y,.034,.092,H*.748,.079,ll*.667)
  }
  if(w>2.74){
   const side=t+w0*.626
   block('paint',side,y+1.47,.04,.175,.227,.07,tint(bronze,ll))
   for(let i=0;i<3;i++)block('paint',side,y+1.505+i*.054,.082,.115,.019,.024,tint(sand,ll*.75))
  }
 }
 function sqrtLocal(q){return Math.sqrt(max(0,q))}
 for(let i=0;i<n;i++){
  const t=w*(i+.5),[x,,d]=pt(t,0,.02),y=max(base-.95,min(base+.815,ground(x,d)))
  if(style!==-1){
   doorway(t,y-.017,(i+style+Math.floor(abs(az)*1.2))%8)
   for(let j=0;3.23+3.169*j+2<top-base-.06;j++)windowFrame(t,base+3.23+3.169*j,i+j)
  }
 }
 const pipe=pt(.128,base,.132)
 bar(pt(.129,base-1.1,.142),pt(.129,top,.142),.046,tint(bronze,ll),8)
 for(let h=base;h<top-.215;h+=1.61)block('paint',.129,h,.128,.145,.046,.15,tint(ink,ll))
 if(style%3!==1){
  for(let hh of [2.97,3.023])bar(pt(0,base+hh,.041),pt(L,base+hh,.041),.012,tint(ink,ll),5)
 }
 if(L>4.7&&style%2===1&&style!==5)lantern(pt,.566,base+3.39,ll)
}
function lantern(pt,u,Y,l){
 const cast=[.116,.103,.091]
 bar(pt(u,Y,.035),pt(u,Y,.849),.027,cast)
 bar(pt(u,Y-.477,.027),pt(u,Y-.051,.644),.017,cast,5)
 for(let i=0;i<15;i++){
  const pos=t=>pt(u,Y-.16+.133*sin(t),.235+.138*cos(t))
  bar(pos(TAU*i/15),pos(TAU*(i+1)/15),.012,cast,5)
 }
 const [x,h,d]=pt(u,Y,.739)
 lathe('paint',x,d,[[h,.061],[h+.103,.156],[h+.506,.253],[h+.573,.278],[h+.72,.045],[h+.784,.014]],cast,6)
 lathe('paint',x,d,[[h+.106,.159],[h+.49,.265]],[.917,.854,.738],6)
 for(let i=0;i<6;i++){
  let s=sin(TAU*i/6),c=cos(TAU*i/6)
  bar([x+.164*s,h+.096,d+.164*c],[x+.266*s,h+.506,d+.266*c],.013,ink,5)
 }
}
// The five streets share this small junction. Only the two in front of
// the lens are open for walking. The other three continue beyond the camera.
function houses(bound,s,upper,entries){
 for(let [A,B,h,k,light,n,j] of entries){
  const base=grade((A+B)/2,upper)
  elevation(bound(A),A,bound(B),B,s,base,base+h,k,light,n,j)
 }
}
houses(west,1,false,[
 [-38,-21,11.28,'tuff',1.12,5,0],[-21,-13,9.71,'lime',[.744,.791,.844],2,1],[-13,-4,12.48,'tuff',.951,3,3],
 [-4,3.77,11.23,'lime',[.771,.756,.78],2,4],[3.77,8.33,9.81,'tuff',.754,1,1],
 [split,19.87,6.1,'tuff',.798,2,3],[19.87,26.8,7.62,'lime',[.87,.748,.64],2,4],
 [26.8,33.16,6.71,'tuff',1.114,2,5],[33.16,40.92,5.65,'lime',1.015,3,2],
 [40.92,47.04,7.43,'tuff',1.134,2,1],[47.04,56,8.8,'lime',1.237,3,6]
])
houses(east,-1,true,[
 [-39,-24,10.76,'lime',.665,5,1],[-24,-17,8.51,'tuff',.847,2,3],
 [-17,-9,12.38,'lime',.971,3,2],[-9,-1.7,9.67,'tuff',.796,2,1],[-1.7,5.91,9.13,'tuff',1.021,2,5],
 [5.91,9.34,9.57,'lime',1.039,1,4],[split,21.83,12.75,'lime',[1.12,1.107,1.116],3,1],
 [21.83,28.81,10.97,'tuff',1.186,2,4],[28.81,36.45,9.58,'lime',[1.085,.923,.781],2,0],
 [36.45,42.35,7.32,'lime',1.131,2,5],[42.35,51.33,10.311,'tuff',1.213,3,2],[51.33,65,11.51,'lime',1.063,4,3]
])
// The buildings to the right of Via della Cava face left.
houses(middle,-1,false,[
 [front,29.87,8.89,'tuff',1.158,3,1],[29.87,38.53,10.073,'tuff',1.167,3,0],
 [38.53,44.74,8.721,'lime',1.028,2,3],[44.74,51.33,8.88,'tuff',1.17,2,6],[51.33,58.4,11.51,'tuff',.873,2,1]
])
houses(house,1,true,[
 [front,29.87,6.56,'tuff',1.108,2,1],[29.87,36.16,8.73,'lime',1.044,2,4],
 [36.16,45.18,10.325,'tuff',.831,3,5],[45.18,53.1,8.851,'tuff',.932,2,1],[53.1,67,9.84,'lime',.902,4,0]
])
// Cover deep changes in roof height with solid gables.
for(let [f,h,arr] of [[west,-1,[3.77,19.87,26.8,33.16,40.92]],[east,1,[-1.7,5.91,21.83,28.81,36.45,42.35]]]){
 for(let d of arr){
  let x=f(d)
  wall('tuff',x,d,x+h*7.8,d,grade(d,h===1)-.68,grade(d,h===1)+(h===1?9.71:6.35),.804)
 }
}
// Small return façades framing the left and right approaches.
elevation(-14,split,west(split),split,1,-1.12,10.11,'tuff',.726,3,1)
elevation(east(split),split,13.7,split,1,-1.11,10.77,'lime',1.065,3,4)
elevation(-15.6,8.33,west(8.33),8.33,-1,-.74,9.4,'tuff',.748,4,0)
elevation(east(9.34),9.34,15.55,9.34,-1,-.89,9.14,'lime',.916,4,2)
elevation(-15.58,8.32,-13.996,13.6,1,-.698,7.736,'lime',1.039,2,0)
elevation(15.6,9.34,13.7,13.59,-1,-.802,9.916,'tuff',1.13,1,3)
// Carry each long view around the corner onto its own slope. The upright
// and ground strips share one texture row, including the overlap at the kerbs.
function streetEnd(k,end,left,right,up,h,light,[u,top,U,foot,near]){
 const sign=Math.sign(end)
 const start=d=>left(d)-sign*.16,finish=d=>right(d)+sign*.16
 const base=grade(end,up)+.008
 wall(k,start(end),end,finish(end),end,base-.04,base+h,light,[u,top,U,foot+.04*(foot-top)/h])
 grid(k,1,16,(s,t)=>{
  const d=end-sign*6*t
  const weight=max(.001,1-t*t*(3-2*t))
  return v(mix(start(d),finish(d),s),grade(d,up)+.008,d,mix(u,U,s),mix(foot,near,t),light,weight)
 })
}
streetEnd('descent',54.5,west,middle,false,7.36,[1.06,1.04,1.03],[.291,.273,.581,.652,.70])
streetEnd('vista',60,house,east,true,12.06,[1.12,1.095,1.05],[.452,.365,.604,.627,.663])
streetEnd('returnLane',-33,east,west,false,12.96,[1.26,1.19,1.12],[.038,.084,.57,.884,.971])
for(const [b,d,dir] of [[west,8.34,-1],[west,split,-1],[east,9.34,1],[east,split,1]]){
 const x=b(d)
 bar([x,.61,d],[x,8.54,d],.068,bronze,8)
 for(let y=.147;y<7;y+=.435)box('tuff',x-.018*dir,y,d,.236,.411,.261,.985)
}
// The crop catches the drainpipe and a fraction of the street plaque on
// the left, opposite the white palazzo. Keep the signs physically present.
const D=split-.31
patch(0,0,108,685,D,1,[0,0,108,685])
patch(0,685,108,815,D,1,[0,680,96,802])
bar([X(42,D),-1.26,D-.033],[X(42,D),8.905,D-.033],.054,[.107,.093,.083],8)
for(const [a,b,c,e] of [[40,548,110,567],[53,573,93,620],[63,648,87,691]]){
 const z=D-.072
 box('paint',X((a+c)*.5,z),H(e,z),z,X(c-a+367,z),H(b,z)-H(e,z),.026,ink)
 patch(a,b,c,e,z-.021,1)
}
// Copper service lines suspended across the junction.
function wire(x,d,h,X,D,H,sag,r=.005){
 function pos(t){return [mix(x,X,t),mix(h,H,t)-4*sag*t*(1-t),mix(d,D,t)]}
 for(let i=0;i<24;i++)bar(pos(i/24),pos((i+1)/24),r,ink,4)
}
wire(west(split),split,4.821,east(16.45),16.45,4.458,.438)
wire(west(4),4,5.09,east(4.6),4.6,5.12,.511)
wire(west(26),26,2.881,middle(26),26,2.713,.232)
wire(house(30),30,4.1,east(30),30,4.488,.29)
}
