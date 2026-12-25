'use strict'
window.descent=function({v,quad,tri,grid,box,wall,plane,bar,facade,shadow,lathe,random,tint,stop,casa,iron,pale,shade,trim,oak,obstacles}){
 const {sin,cos,PI,abs,sqrt}=Math
 const crest=-15.8,end=-58,base=-4.02
 // Westward grade starts at the end of the square. The sill stays level.
 plane('road',end,crest,-6.46,casa.front,0)
 plane('ground',end,crest,casa.front,13,0)
 const hotel=facade(0,casa.front,1,0,0,-1)
 hotel.panel('cut',casa.left,crest,-.05,.01,.01,.92)
 const rise=x=>.082*(crest-x)
 quad('cut',v(casa.left,-.04,casa.front,0,0,.91),v(crest,-.04,casa.front,0,0,.92),v(crest,.07,casa.front,0,0,.92),v(casa.left,rise(casa.left)+.07,casa.front,0,0,.91))
 wall('plaster',casa.left,casa.front,casa.left,13,-.1,casa.H+rise(casa.left),.88)
 hotel.drain(casa.left+.14,4.79,.14)
 box('ashlar',(end+casa.left)*.5,0,12.64,casa.left-end,.93,.36,.86)
 box('cut',(end+casa.left)*.5,.91,12.64,casa.left-end,.11,.474,1.02)
 // Rock-cut passages, two stair runs, stone cheeks and metal lintels.
 const hill=facade(0,base,1,0,0,1)
 hill.block('rubble',-22.25,crest,-.2,6.5,-4.2,.02,shade)
 hill.block('rubble',-18.97,crest,6.49,10.46,-4.16,0,shade)
 hill.block('rubble',-47,-34.9,0,3.55,-2,.02,.85)
 hill.drain(-20.24,6.51,.135)
 for(const u of [-19.4,-16.66])hill.windowBay(u,3.58,.45,.53,.049,true)
 for(const u of [-22.03,-32.81]){
  hill.block('rubble',u-1.13,u+1.15,-.06,4.31,-3.14,1.09,.96)
  hill.block('cut',u-.735,u+.735,0,2.41,1.08,1.26,.94)
  hill.panel('paint',u-.62,u+.62,.075,2.2,1.264,[.106,.097,.082])
  for(let i=0;i<6;i++)hill.block('timber',u-.6+i*.2,u-.411+i*.2,.085,2.14,1.265,1.293,tint(oak,.62+random()*.17))
  hill.windowBay(u,3.25,.88,.415,1.105,true)
  hill.strip(u-1.16,u+1.2,4.26,.13,1.19)
  hill.rod([u+.4,1.16,1.32],[u+.4,.92,1.32],.022)
 }
 function stairs(a,dir,z,h){
  for(let j=0;j<25;j++){
   const c=a+dir*(j+.5)*.325
   box('cut',c,-.03,z,.326,h+.03+(j+1)*.154,1.72,.89)
   box('cut',c,h+(j+1)*.154-.036,z,.36,.04,1.74,trim)
  }
  const b=a+dir*8.125
  const P=(u,y,w)=>v(u,h+y,z+w,0,0,.94)
  for(const w of [.86,1.11])quad('rubble',P(a,-h,w),P(a,.86,w),P(b,4.71,w),P(b,-h,w))
  for(const t of [.83,1.15])quad('cut',P(a,.86,t),P(a,.96,t),P(b,4.81,t),P(b,4.71,t))
  quad('cut',P(a,.96,.83),P(a,.96,1.15),P(b,4.81,1.15),P(b,4.81,.83))
  quad('cut',P(a,-h,.86),P(a,-h,1.11),P(a,.96,1.11),P(a,.96,.86))
 }
 stairs(-31.5,1,-3.53,0)
 stairs(-23.375,-1,-5.47,3.85)
 hill.block('rubble',-34.08,-31.44,4.26,8.69,-3,-.93,.91)
 hill.block('rubble',-23.4,-21.17,0,3.85,-2.37,.97,.94)
 hill.windowBay(-33.04,7.53,1.27,.54,-.91,true)
 for(let i=0;i<15;i++){
  const x=-15.8-i*1.58
  bar([x,4.86,-3.72],[x-1.58,4.86,-3.72],.022,iron,5)
 }
 stop(-20.42,-15.4,-Infinity,-3.52)
 stop(-34.6,-20.4,-Infinity,-1.96)
 // Cut kerbs, inset rain channels and worn iron grilles.
 for(const z of [-2.19,9.08]){
  for(let i=0;i<49;i++){
   const u=-16.23-i*.84
   box('cut',u,.002,z,.834,.064,.275,.89+.065*sin(i*17))
   if(i%9!==4)continue
   const d=z+(z<0?.35:-.35)
   box('paint',u,.005,d,.51,.01,.35,iron)
   for(let j=-5;j<=5;j++)box('paint',u+j*.042,.016,d,.018,.007,.32,[.34,.31,.28])
  }
 }
 // Stone plinth, slim lamps and inspection covers.
 box('cut',-34,.002,-3.66,36.4,.074,.77,.89)
 function lamp(x,d,h){
  lathe('paint',x,d,[[0,.106],[.17,.105],[.23,.076],[h,.049]],iron,10)
  bar([x,h,d],[x,h+.21,d+.71],.042,iron)
  lathe('paint',x,d+.71,[[h+.08,0],[h+.11,.21],[h+.22,.154],[h+.25,0]],iron,12)
  shadow(x,d,.36,.363);obstacles.push([x,d,.41])
 }
 lamp(-19.36,-3.21,5.03);lamp(-36.4,-3.26,4.26);lamp(3.56,-8.65,4.13)
 // NR5_1771. Separate cabinet faces avoid baking the passerby onto the
 // shop. The cropped goods sit behind posts, wheels, shelves and awning.
 const shop=facade(0,-3.95,1,0,0,1)
 shop.block('rubble',-41.5,-34.25,.01,3.89,-1.1,.08,shade)
 shop.block('timber',-40.84,-34.91,.04,2.97,.08,.12,tint(oak,.68))
 for(const [i,rect] of [[0,[.39,.358,.431,.828]],[1,[.58,.369,.746,.839]],[2,[.768,.366,.935,.833]]]){
  const x=-40.4+i*1.38
  shop.block('paint',x,x+1.32,.15,2.68,.22,.73,iron)
  shop.panel('market',x+.06,x+1.26,.32,2.54,.734,1.09,rect)
  for(let j=0;j<7;j++)shop.block('paint',x+.032,x+1.29,.29+j*.349,.317+j*.349,.72,.8,[.44,.425,.38])
  for(const a of [x+.09,x+1.23])shop.rod([a,.094,.47],[a,.094,.61],.097)
 }
 shop.block('paint',-40.56,-36.19,2.66,2.76,.06,1.07,iron)
 for(const [x,u] of [[-35.75,.085],[-35.11,.185]]){
  const z=-2.81
  lathe('paint',x,z,[[.065,.272],[.128,.272],[.15,.039],[2.02,.039],[2.05,0]],iron,12)
  for(let j=0;j<6;j++){
   const a=j*PI/3+.18,c=cos(a),s=sin(a)
   const rack=facade(x+.194*s,z+.194*c,c,-s,s,c)
   rack.block('paint',-.112,.112,.32,1.95,-.025,0,iron)
   rack.panel('market',-.105,.105,.337,1.94,.004,1.14,[u,.51,u+.056,.835])
   for(let y of [.32,1.95])rack.rod([-.115,y,.013],[.115,y,.013],.009)
   if(j%2===0)lathe('paint',x+.2*s,z+.2*c,[[0,.027],[.065,.032]],iron,6)
  }
  shadow(x,z,.54,.46)
 }
 stop(-Infinity,-34.4,-Infinity,-2.12)
 // Irregular exposed rock above the stair and low bend.
 grid('outcrop',148,41,(s,t)=>{
  const x=-15.81-44*s
  const ridge=4+9.6*Math.exp(-((s-.385)**2)/.058)+.56*sin(37*s)+.19*cos(91*s)
  const relief=.65*sin(38*s+3*t)+.25*cos(109*s-5*t)+.11*sin(217*s+16*t)
  return v(x,ridge*t-.41,-7.04-4.06*t+relief,s*9,t*3,.94+.08*relief)
 })
 for(let j=0;j<23;j++){
  const x=-19-j*1.52,y=7.9+2.8*cos((j-7)*.24)+.73*random(),z=-10
  box('rubble',x,y-4,z,1.61,4.12,.76,.88)
 }
 // Low field wall follows the curve, leaving an open sight line.
 for(let i=0;i<22;i++){
  const section=j=>{
   const a=j*PI/44
   return r=>[end-r*sin(a),-18+r*cos(a)]
  }
  const a=section(i),b=section(i+1)
  const P=([x,z])=>v(x,0,z,x,z)
  quad('ground',P(a(11)),P(b(11)),P(b(31)),P(a(31)))
  wall('rubble',...a(11),...b(11),-.05,5.1,shade)
  wall('cut',...a(30.63),...b(30.63),-.06,1,.93)
 }
 // Return under the hotel and dressed stone cap on the downhill end.
 const flank=facade(casa.left,0,0,1,-1,0)
 for(const [h,w] of [[.2,.09],[4.15,.085],[4.28,.15]]){
  flank.block('cut',casa.front-.03,12.92,h+rise(casa.left),h+rise(casa.left)+.084,-.02,w,trim)
 }
 for(let i=0;i<11;i++){
  const h=i*.39+rise(casa.left)
  flank.block('lime',casa.front-.014,casa.front+(i%2?.33:.52),h,h+.384,0,.067,pale)
 }
 wall('rubble',end,12.8,casa.left,12.8,-22,0,.72)
 // Pines beyond the hotel. Forks carry layered clusters rather than a
 // continuous horizontal strip across the road.
 function pine(x,d,h){
  const trunk=[.224,.157,.122],lean=.43*random()
  bar([x,0,d],[x+lean,h*.73,d],.13,trunk)
  for(let i=0;i<12;i++){
   const angle=2.4*i,r=(.21+.28*random())*h
   const u=x+lean+r*cos(angle),z=d+r*sin(angle),y=h+.32*random()-.44*r
   bar([x+lean*.73,h*(.39+i*.018),d],[u,y-.28,z],.048,trunk,5)
   for(let k=0;k<4;k++){
    const a=u+.71*cos(2*k),b=z+.66*sin(k*2),R=.77+random()*.81
    grid('canopy',10,5,(t,p)=>{
     const q=t*2*PI,rad=R*sin(PI*p)*(1+.117*sin(4*q+i))
     return v(a+rad*cos(q),y+R*.58*cos(PI*p),b+rad*sin(q),cos(q)*sin(PI*p),sin(q)*sin(PI*p),1.21-.54*p)
    })
   }
  }
  obstacles.push([x,d,.49])
  shadow(x,d,h*.47,h*.37,0,.61)
 }
 for(const p of [[-35,11.16,5.17],[-41,10.56,6.3],[-48,9.54,5.7],[-53,10,6.32],[-58,7,6.35],[-64,5,5.64],[-53,-4.5,4.62]])pine(...p)
}
