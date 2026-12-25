'use strict'
window.sanctuary=function(api){
 const {v,tri,quad,bar,box,wall,plane,facade,lathe,shadow,stop,pale,shade,trim,iron,oak,random,tint,obstacles}=api
 const {PI,sin,cos,sqrt}=Math
 // Street end elevation. The two arches here are blind below spring
 // height. Turn into the lane for the deeper vaulted entrance (38–58s).
 const east=facade(8.22,0,0,1,-1,0)
 const {block,strip,arch,rod,panel}=east
 block('ashlar',.97,4.32,-.15,9.65,-1.11,-.26,pale)
 block('ashlar',4.32,10.83,-.15,9.65,-10.6,-.26,pale)
 for(const u of [1.39,10.41]){
  block('cut',u-.38,u+.38,0,9.24,-.28,.095,trim)
  for(const [y,h,z] of [[0,1.94,.18],[1.94,.13,.25],[2.08,.067,.21],[8.53,.155,.21],[8.7,.18,.29]])block('cut',u-.455,u+.455,y,y+h,-.08,z,pale)
 }
 for(const [y,h,z] of [[.02,.34,.11],[.35,.075,.16],[3.66,.106,.088],[8.72,.16,.21],[9.12,.24,.32],[9.38,.12,.47],[9.56,.14,.53]])block('cut',.89,10.91,y,y+h,-.28,z,trim)
 for(let i=0;i<37;i++)block('cut',.97+.27*i,1.092+.27*i,8.91,9.12,-.27,.19,pale)
 for(const u of [3.94,7.86]){
  arch(u,3.76,1.35,.29,.13,-.25,u>6?iron:null)
  block('ashlar',u-1.345,u+1.345,.036,3.75,-.255,-.13,u>6?.883:.908)
  if(u>6)for(let i=-10;i<=10;i++)rod([u,3.76,-.12],[u+1.325*sin(i*.146),3.76+1.325*cos(i*.146),-.12],.013,[.26,.249,.209])
  for(let s of [-1,1]){
   const c=u+s*1.493
   block('cut',c-.14,c+.14,.045,3.76,-.28,.14,pale)
   block('cut',c-.183,c+.183,3.61,3.78,-.14,.225,trim)
  }
 }
 // Deep aedicule with turned stone finials.
 arch(5.9,7.25,.388,.17,.17,-.24,[.41,.36,.3])
 panel('paint',5.51,6.29,6.07,7.27,-.22,[.434,.396,.36])
 for(const y of [5.96,6.07,7.96,8.06])strip(5.12,6.68,y,.105,.32)
 for(const z of [5.37,6.43]){
  lathe('cut',8.1,z,[[6.13,.135],[6.27,.135],[6.35,.086],[7.63,.082],[7.73,.139],[7.87,.151]],1.1,12)
 }
 lathe('cut',8.26,5.9,[[6.185,.19],[6.3,.23],[6.88,.12],[7.09,.18],[7.17,.091],[7.26,.131],[7.39,.09],[7.43,0]],.97)
 // Short return to the parapet and stone steps down toward the palace.
 block('rubble',10.83,12.4,-.16,4.87,-6,-.03,.94)
 east.windowBay(11.66,1.53,.48,.81,0,true)
 for(let i=0;i<11;i++)box('cut',8.38+i*.34,4.72-i*.258,12.32,.36,.21,.35,.9)
 // NR5_1773 sets the bay rhythm. Both elevations share a masonry corner.
 const palace=facade(8.202,0,0,1,-1,0)
 const flank=facade(0,12.3,1,0,0,-1)
 const begin=12.3,end=18.86,top=13.8
 const lime=[.94,.937,.91],stone=[.906,.879,.828]
 const holes=[]
 function lancets(x,y,spring,count,pitch,offset){
  const r=pitch*.5-.062,rise=r*1.42
  const left=x-count*pitch/2,right=x+count*pitch/2
  palace.overhang(left-.102,right+.102,y-.13,.33)
  palace.block('cut',left-.102,right+.102,y-.13,y,-.36,.172,stone)
  for(let j=0;j<count;j++){
   const u=left+(j+.5)*pitch
   holes.push([u-r,u+r,y,spring+rise+.12])
   palace.panel('pane',u-r,u+r,y,spring+rise+.12,-.083,.89+.13*cos(u*8),[0,0,1,1])
   for(const side of [-1,1]){
    const edge=u+side*r
    const w=(side<0?j===0:j===count-1)?.128:.062
    const c=edge+side*w/2
    palace.block('cut',c-w/2,c+w/2,y,spring,-.34,.067,stone)
    for(const h of [y,spring-.076])palace.block('cut',c-w/2-.016,c+w/2+.016,h,h+.075,-.14,.101,trim)
    palace.rod([edge,y,-.062],[edge,spring,-.062],.024,oak,6,'timber')
    // Circular segments meet at the apex. Extrude each reveal to the glass.
    const radius=(r*r+rise*rise)/(2*r),angle=Math.asin(rise/radius)
    for(let k=0;k<10;k++){
     const P=(i,t,z,l)=>palace.point(u+side*(r+radius*(cos(i*angle/10)-1))*(1+t*w/r),
       spring+(rise+.118*t)*sin(i*angle/10)/sin(angle),z,l)
     for(const [a,b,z,Z,g] of [[0,0,-.092,.073,.76],[0,.28,.073,.096,1],[.28,1,.096,.058,.91],[1,1,.058,0,.82]]){
      const tone=tint(stone,g+.025*cos(k*4))
      quad('cut',P(k,a,z,tone),P(k+1,a,z,tone),P(k+1,b,Z,tone),P(k,b,Z,tone))
     }
     const cap=i=>palace.point(P(i,1,0,lime)[2],spring+rise+.12,0,lime)
     quad('plaster',P(k,1,0,lime),P(k+1,1,0,lime),cap(k+1),cap(k))
    }
   }
   for(const h of [y+.06,spring-.09])palace.block('timber',u-r,u+r,h,h+.046,-.079,-.044,oak)
   if(offset)palace.rod([u,y,-.06],[u,spring,-.06],.016,oak,5,'timber')
  }
 }
 lancets(13.53,.32,2.31,1,1.03,true)
 lancets(13.53,3.92,6.05,2,.615,false)
 lancets(13.53,8.08,9.68,3,.518,false)
 lancets(15.63,.54,2.12,2,.55,false)
 lancets(15.63,7.99,9.65,2,.55,false)
 for(const y of [4.38,8.13])lancets(17.64,y,y+1.19,4,.516,false)
 const bays=[[15.63,4.36,.91,1.89],...[13.53,15.63,17.64].map(x=>[x,12.13,.94,1.15])]
 for(let i=0;i<4;i++)bays.push([16.84+i*.535,1.21,.257,.93])
 window.streetFabric(palace,api).wall(begin,end,0,top,'plaster',lime,bays,[],.205,holes)
 const sideBays=[]
 for(const x of [9.94,12.37,14.8,17.23,19.66,22.09,24.52]){
  for(const y of [8.14,12.13])sideBays.push([x,y,.89,y>11?1.15:1.72])
 }
 window.streetFabric(flank,api).wall(8.407,26,0,top,'plaster',lime,sideBays,[],.205)
 palace.block('rubble',begin,end,-18,0,-17.8,0,.79)
 palace.block('plaster',end-.36,end,0,top,-17.8,-.205,lime)
 palace.block('cut',begin,end,top,top+.11,-17.8,0,stone)
 for(const [f,a,b] of [[palace,begin,end],[flank,8.202,26]]){
  for(const [y,h,w] of [[.01,.31,.158],[.31,.04,.235],[11.72,.09,.18],[11.81,.09,.27],[13.64,.16,.14],[13.8,.105,.26],[13.905,.069,.31]])
   f.strip(a-w,b,y,h,w,stone)
  f.overhang(a,b,11.72,.67,.43)
  f.overhang(a,b,13.64,.42)
  for(let u=a+.112;u<b-.12;u+=.364)f.strip(u,u+.138,11.55,.172,.153,stone)
 }
 for(let i=0;i<26;i++){
  const y=i*.52
  palace.block('cut',begin-.032,begin+(i%2?.28:.4),y,y+.509,-(i%2?.42:.29),.032,stone)
 }
 palace.drain(14.59,11.72,.129)
 flank.drain(8.76,13.62,.144)
 palace.overhang(12.75,14.31,3.74,.98,.54)
 palace.block('cut',12.75,14.31,3.74,3.92,-.02,.78,.89)
 for(const u of [12.97,14.09]){
  palace.block('cut',u-.074,u+.074,3.42,3.75,0,.24,stone)
  palace.rod([u,3.38,.08],[u,3.74,.62],.087,stone,6,'cut')
 }
 for(const y of [4.02,4.76,4.86]){
  palace.rod([12.79,y,.73],[14.27,y,.73],.025)
  for(const u of [12.79,14.27])palace.rod([u,y,.73],[u,y,0],.025)
 }
 for(let j=0;j<=14;j++){
  const u=12.79+j*1.48/14
  palace.rod([u,3.92,.73],[u,4.86,.73],.016)
 }
 for(const u of [12.79,14.27])for(let i=1;i<7;i++)palace.rod([u,3.92,i*.105],[u,4.86,i*.105],.016)
 // The far return reaches print x=1544. Continue the palace beyond
 // the window bays, with the ledge just inside the right edge.
 const returnEnd=27.46
 // Inferred bays stop before the unbroken corner visible in the print.
 const wingBays=[]
 for(const u of [20.04,21.85,23.66]){
  wingBays.push([u,4.38,.87,1.72],[u,8.13,.87,1.78])
 }
 window.streetFabric(palace,api).wall(end,returnEnd,0,12.1,'plaster',lime,wingBays,[],.26)
 palace.block('plaster',end,returnEnd,-18,0,-6,0,lime)
 palace.block('plaster',end,returnEnd,0,12.1,-6,-.26,lime)
 palace.overhang(end,returnEnd,6.79,.51,.37)
 palace.overhang(end,returnEnd,12.1,.37)
 for(const [y,h,z] of [[6.79,.115,.13],[6.905,.14,.36],[7.045,.06,.41],[12.1,.17,.27]])
  palace.strip(end,returnEnd,y,h,z,stone)
 for(let u=end+.23;u<returnEnd;u+=.53)palace.strip(u,u+.1,6.66,.24,.21,stone)
 palace.drain(end+.09,12.1,.11)
 // The gabled side has actual openings into a vaulted porch.
 const porch=facade(0,.97,1,0,0,-1)
 porch.block('ashlar',8.55,18.82,0,7.55,-4.1,-3.31,.82)
 porch.block('ashlar',8.54,18.82,7.08,9.63,-3.32,.02,pale)
 for(const x of [8.97,13.68,18.39]){
  porch.block('ashlar',x-.47,x+.47,0,7.08,-3.4,.05,pale)
  for(const [y,h,w,z] of [[0,.55,.56,.2],[.54,.095,.6,.25],[4.21,.11,.48,.1],[4.32,.17,.57,.19],[4.49,.125,.59,.24]])porch.block('cut',x-w,x+w,y,y+h,-3.29,z,trim)
 }
 for(const x of [11.32,16.04]){
  porch.door(x,.01,.97,2.47,-3.24)
  // Transverse stone ribs follow the pointed barrel at three depths.
  for(const z of [-.19,-1.64,-3.11]){
   for(const side of [-1,1]){
    const rib=i=>{
     const a=i*Math.acos(.45/2.34)/20
     return [x+side*(2.34*cos(a)-.45),4.57+2.34*sin(a),z]
    }
    for(let i=0;i<20;i++)porch.rod(rib(i),rib(i+1),.092,trim,8,'cut')
   }
   porch.block('cut',x-.11,x+.11,6.69,6.91,z-.125,z+.125,pale)
  }
  // Two circular arcs meet above the centreline of each doorway.
  for(const side of [-1,1]){
   const pt=(i,w,z,l)=>{
    const a=i*Math.acos(.45/(2.34+w))/20
    return porch.point(x+side*((2.34+w)*cos(a)-.45),4.57+(2.34+w)*sin(a),z,l)
   }
   for(let j=0;j<20;j++){
    const vtx=(k,y,z,l)=>pt(j+k,y,z,l)
    for(const [u,w,z,Z,l] of [[0,0,-3.31,.12,.79],[0,.044,.12,.17,.99],[.044,.098,.17,.11,.88],[.098,.14,.11,.135,.99],[.14,.14,.135,0,.86]]){
     quad(u===w?'ashlar':'cut',vtx(0,u,z,l),vtx(1,u,z,l),vtx(1,w,Z,l),vtx(0,w,Z,l))
    }
    const above=i=>porch.point(pt(i,.14,0,1)[0],7.085,.01,.95)
    quad('ashlar',pt(j,.14,.01,.95),pt(j+1,.14,.01,.95),above(j+1),above(j))
   }
  }
 }
 const peak=porch.point(13.68,12.03,0,1)
 tri('ashlar',porch.point(8.55,9.62,0,1),peak,porch.point(18.82,9.62,0,1))
 for(const x of [8.55,18.82]){
  const roof=(a,h,z)=>porch.point(a,h,z,.86)
  quad('cut',roof(x,9.62,0),roof(13.68,12.03,0),roof(13.68,12.03,-9.86),roof(x,9.62,-9.86))
 }
 porch.strip(8.42,18.97,7.18,.105,.21)
 for(const x of [8.88,18.48]){
  porch.block('cut',x-.31,x+.31,.12,7.06,.045,.21,pale)
  for(const [y,w] of [[6.84,.36],[7.01,.41],[7.1,.45]])porch.block('cut',x-w,x+w,y,y+.1,.04,.32,trim)
 }
 for(const x of [8.31,19.05]){
  for(const [y,r] of [[9.48,.15],[9.69,.105]])porch.rod([x,y,.09],[13.68,y+2.49,.09],r,trim,5,'cut')
 }
 porch.rod([13.68,12.17,.02],[13.68,12.95,.02],.04)
 porch.rod([13.42,12.69,.02],[13.94,12.69,.02],.036)
 // Corner fence, alternating capped ashlar piers and wrought iron panels.
 function fence(f,start,count,span,gate=-1){
  for(let i=0;i<=count;i++){
   const u=start+span*i
   for(const [y,h,w] of [[0,.74,.29],[.74,.105,.32],[.845,1.96,.205],[1.65,.067,.246],[2.805,.073,.255],[2.878,.098,.303],[2.976,.056,.261],[3.032,.062,.19]]){
    f.block('ashlar',u-w,u+w,y,y+h,-w,w,y>2.79?.64:.826)
   }
   if(i===count)break
   const a=u+.203,b=u+span-.203,lo=i===gate?.07:.652
   if(i!==gate){
    f.block('rubble',a,b,0,.58,-.19,.19,.78)
    f.block('cut',a,b,.58,.648,-.23,.23,.82)
   }
   if(i!==gate)grille(f,a,b,lo,8)
   else for(const side of [-1,1]){
    const hinge=u+span/2+side*1.04
    const leaf=facade(hinge,-11.53,-side*.13,.9915,.9915,side*.13)
    grille(leaf,.14,1.17,.09,4)
    for(const t of [.14,1.17])leaf.rod([t,.09,0],[t,2.76,0],.032)
    for(const y of [.44,2.48])leaf.rod([0,y,0],[.31,y,0],.038)
   }
  }
 }
 function grille(f,a,b,lo,cells){
   for(const y of [lo,lo+.284,1.67,1.74,2.61,2.69])f.rod([a,y,0],[b,y,0],.019)
   for(let j=0;j<cells;j++){
    const x=a+(b-a)*j/cells,X=x+(b-a)/cells
    f.rod([x,lo,0],[X,lo+.284,0],.009,iron,4)
    f.rod([x,lo+.284,0],[X,lo,0],.009,iron,4)
   }
   for(let j=1;j<2*cells+1;j++){
    const x=a+(b-a)*j/(2*cells+1)
    f.rod([x,lo+.284,0],[x,2.83,0],.013,iron,4)
    const point=(u,y)=>f.point(x+u,y,.001,iron)
    tri('wrought',point(-.043,2.76),point(.043,2.76),point(0,2.913))
    f.rod([x,2.716,0],[x,2.763,0],.028,iron,4)
   }
 }
 // Staggered limestone flags continue under both vaults.
 for(let row=0;row<24;row++){
  const d=-11.54+row*.65
  for(let col=0;col<11;col++){
   const x=8.42+col*1.04-(row%2)*.52
   const a=Math.max(8.42,x),b=Math.min(18.81,x+1.04)
   if(b>a)plane('cut',a+.005,b-.005,d+.005,d+.645,.004,.78+.082*sin(row*13+col*37))
  }
 }
 plane('ground',8.42,18.81,-11.54,4.06,-.002,.51)

 fence(facade(8.42,0,0,1,-1,0),-11.53,5,2.5)
 fence(facade(0,-11.53,1,0,0,-1),8.42,5,2.5,1)
 // Eight individually built faces aligned with the tower's arrises.
 const X=20.44,Z=-6.74,R=3.44
 for(let i=0;i<8;i++){
  const a=i*PI/4,nx=cos(a),nz=sin(a)
  const f=facade(X+R*nx,Z+R*nz,-nz,nx,nx,nz)
  for(const [y,Y,o,r] of [[0,7.28,0,0],[7.28,7.66,.186,0],[7.66,12.46,-.117,0],[12.46,12.63,0,0],[12.63,17.7,-.2,0],[17.7,17.95,-.06,0]]){
   const w=(R+o)*Math.tan(PI/8)
   if(y===12.63&&i%2===1){
    for(const side of [-1,1])f.panel('ashlar',side*.54,side*w,y,Y,o,.95)
    f.panel('cut',-.54,.54,y,12.98,o,.94)
    for(let j=0;j<20;j++){
     const P=(k,high)=>f.point(.54*cos(k*PI/20),high?Y:16.44+.54*sin(k*PI/20),o,.94)
     quad('ashlar',P(j,0),P(j+1,0),P(j+1,1),P(j,1))
    }
    f.arch(0,16.44,.54,.085,-.155,-1.04)
    for(const t of [-.54,.54])f.block('cut',t-.017,t+.017,12.96,16.44,-1.04,-.19,.77)
    f.panel('paint',-.65,.65,12.94,17.12,-1.07,[.079,.07,.064])
    f.block('timber',-.61,.61,14.3,14.52,-.91,-.43,oak)
    const [bx,,bz]=f.pos(0,0,-.62)
    lathe('bronze',bx,bz,[[13.14,.04],[13.27,.05],[13.28,.401],[13.37,.411],[13.53,.312],[14.07,.211],[14.16,.085],[14.34,.081]],[.49,.402,.294],20)
   }else f.panel(y===0||y===7.66?'towerStone':'ashlar',-w,w,y,Y,o,.98-.035*nx)
   f.block('cut',-w,w,y,y+.068,o-.22,o+.017,.91)
  }
  for(const s of [-1,1])f.block('cut',s*1.265-.114,s*1.265+.114,0,7.2,0,.073,.94)
  f.arch(0,5.93,1.092,.125,.13,.01)
  f.arch(0,11.25,.981,.117,.017,-.114)
  for(const side of [-1,1])f.block('cut',side*1.16-.16,side*1.16+.16,7.66,11.29,-.12,-.034,.93)
  if(i%2===1)f.arch(0,8.77,.525,.108,.065,-.11)
  if(i%2===1)for(const t of [-.275,.275]){
   f.arch(t,8.85,.194,.08,.013,-.105,iron)
   f.panel('paint',t-.194,t+.194,7.86,8.85,-.104,iron)
  }
  for(const y of [.44,.54,7.07,7.56,12.44]){
   const w=y===7.56?1.5:1.427
   f.block('cut',-w,w,y,y+.075,-.144,y===7.56?.22:.077,.876)
  }
  for(let k=-3;k<=3;k++)f.block('cut',k*.39-.07,k*.39+.07,7.12,7.32,-.01,.105,trim)
 }
 for(const [y,r] of [[7.66,3.626],[12.63,3.44],[17.95,3.38]]){
  const edge=i=>v(X+r*cos(i*PI/4)-r*Math.tan(PI/8)*sin(i*PI/4),y,Z+r*sin(i*PI/4)+r*Math.tan(PI/8)*cos(i*PI/4))
  for(let i=0;i<8;i++)tri('cut',edge(i),edge(i+1),v(X,y,Z))
 }
 lathe('cut',X,Z,[[17.93,3.38],[18.05,0]],.86,8)
 // The lane follows the back wall of the old building, then turns
 // along the second fence. Its end is part of the vista, not a flat cap.
 const lane=facade(2.66,0,0,1,1,0)
 const laneShell=window.streetFabric(lane,api)
 laneShell.wall(-17.44,-6.91,-.04,12.72,'plaster',pale,[-15.56,-11.4,-7.83].flatMap(u=>[4.76,8.43].map(h=>[u,h,1.09,2.16])),[[-11.4,.91,2.15],[-15.56,.74,2.27]])
 lane.drain(-9,11.55,.157)
 for(const h of [4.01,7.82,12.52])lane.strip(-17.45,-6.44,h,.134,.24)
 for(const [a,b] of [[-17.4,-16.51],[-14.58,-12.57],[-10.26,-6.54]])lane.strip(a,b,.39,.105,.14)
 const setbacks=api.setbacks=[0,.48,.09,.78,.24,.012,.64]
 for(let i=-2;i<=4;i++){
  const far=facade(0,-22.8-setbacks[i+2],1,0,0,1)
  const x=i*6.7,h=[10,8.5,10.45,8.04,11.1,8.48,9.92][i+2]
  const tone=i%2?[.923,.817,.72]:trim
  const bays=[[x+5.02,.99,1.14,1.68,true]]
  for(const u of [x+1.67,x+5.02])for(let y=4.26;y<h-1.86;y+=3.33)bays.push([u,y,1.24,1.83])
  const shell=window.streetFabric(far,api)
  shell.wall(x,x+6.7,0,h,'plaster',tone,bays,[[x+1.67,.72,2.16]])
  shell.roof(x,x+6.7,h,5.7,'plaster',tone)
  far.drain(x+.24,h)
  far.strip(x,x+6.7,3.62,.119,.13,pale)
  plane('ground',x,x+6.7,-23.7,-23,0)
 }
 const close=facade(26.72,0,0,1,-1,0)
 for(const [a,b,h] of [[-22.82,-15.24,10.47],[-15.24,-8.1,8.62],[-8.1,4,9.24]]){
  close.block('plaster',a,b,-.1,h,-4,0,trim)
  close.strip(a,b,h-.14,.21,.33)
  close.drain(a+.22,h)
  close.door(a+2,0,.79,2.48)
  for(let d=a+2;d<b-1;d+=3.26){
   close.windowBay(d,4.03,1.24,2.04)
   if(h>9.5)close.windowBay(d,7.52,1.19,1.75)
  }
 }
 const annex=facade(0,-2.7,1,0,0,-1)
 annex.block('plaster',18.75,26.84,0,6.32,-7,0,pale)
 annex.strip(18.75,26.84,6.18,.21,.28)
 for(const x of [20.41,23.02,25.43])annex.windowBay(x,3.33,1.02,1.65)
 annex.door(23,0,.73,2.03)
 wall('plaster',-5,-18,2.66,-18,0,11,.93)
 wall('plaster',-5,-22.85,-5,-17.2,0,9,.87)
 plane('ground',-5,2.6,-23,-17.22,0)
 stop(-Infinity,3.23,-Infinity,-5.88)
 // Keep the lane separate, with one opening between the inward leaves.
 stop(7.58,9.12,-12.39,Infinity)
 stop(8.42,11.67,-12.39,-9.96)
 stop(12.67,Infinity,-12.39,-9.96)
 stop(8.42,Infinity,3.65,Infinity)
 for(const x of [8.97,13.68,18.39])stop(x-1,x+1,.33,4.32)
 // The two cylindrical planters belong here, at the lane entrance only.
 for(const x of [4.13,6.83]){
  const d=-12.74
  lathe('paint',x,d,[[0,.42],[.6,.495],[.63,.501],[.65,.46],[.61,0]],[.53,.287,.189],22)
  for(let i=0;i<42;i++){
   const a=i*2.4,r=.33*sqrt(i/42)
   const h=1.15-.97*r
   lathe('paint',x+r*cos(a),d+r*sin(a),[[h-.26,.03],[h,.15],[h+.17,.01]],tint([.25,.31,.135],.68+.51*random()),6)
  }
  shadow(x,d,.92,.82,0,.53);obstacles.push([x,d,.84])
 }
}
