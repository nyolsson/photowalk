'use strict'
// All survey stations use the print eye as (0,0). +d points to the valley.
// Surface coordinates are in metres. Positive z is out of the masonry.
window.addSquare=function(api){
 const {v,quad,tri,grid,box,plane,wall,bar,lathe,shadow,casa,obstacles,random,tint}=api
 const {PI,cos,sin,abs,max,min,hypot}=Math
 const iron=[.122,.115,.108], brass=[.53,.405,.234],oak=[.395,.185,.108],glass=[.16,.196,.199]
 const trim=[1.016,.99,.963], pale=[.96,.939,.911],shade=[.84,.855,.89]
 function facade(x,d,dx,dz,nx,nz){
  const pos=(u,h,z=0)=>[x+u*dx+nx*z,h,d+u*dz+nz*z]
  const point=(u,h,z,l=1)=>v(...pos(u,h,z),u,h,l)
  function panel(k,a,b,y,Y,z,l=1,uv=[a,Y,b,y]){
   let [s,t,S,T]=uv
   quad(k,v(...pos(a,Y,z),s,t,l),v(...pos(b,Y,z),S,t,l),v(...pos(b,y,z),S,T,l),v(...pos(a,y,z),s,T,l))
  }
  function block(k,a,b,y,Y,z,Z,l=1){
   const P=(u,h,q,g)=>point(u,h,q,tint(l,g))
   panel(k,a,b,y,Y,Z,l)
   panel(k,a,b,y,Y,z,tint(l,.84))
   for(let u of [a,b]){
    let g=u===a?.83:.94
    quad(k,P(u,y,z,g),P(u,Y,z,g),P(u,Y,Z,g),P(u,y,Z,g))
   }
   for(const h of [y,Y]){
    let g=h===y?.61:1.08
    quad(k,P(a,h,z,g),P(b,h,z,g),P(b,h,Z,g),P(a,h,Z,g))
   }
  }
  const strip=(a,b,y,h,z,l=trim,k='cut')=>block(k,a,b,y,y+h,-.015,z,l)
  const rod=(a,b,r,l=iron,n=6,k=l===iron?"wrought":"paint")=>bar(pos(...a),pos(...b),r,l,n,k)
  function overhang(a,b,y,depth,gain=.37){
   panel('overhang',a-depth*.14,b+depth*.14,y-depth,y+.006,.007,gain,[-1,0,1,1])
  }
  // Profiled radial voussoirs, soffits and deep impost returns.
  function arch(u,h,r,w,z,depth,fill=null,gain=1){
   const P=(i,R,Z,l)=>point(u+R*cos(i),h+R*sin(i),Z,l)
   const n=24
   for(let j=0;j<n;j++){
    const a=PI*j/n,b=PI*(j+1)/n
    const seq=[[r,depth],[r,z-.025],[r+.026,z],[r+w*.25,z],[r+w*.29,z-.022],[r+w*.78,z-.022],[r+w*.82,z+.012],[r+w,z+.012],[r+w,depth]]
    const light=gain*(.895+.157*random())
    for(let k=1;k<seq.length;k++){
     const [R,Z]=seq[k-1],[S,W]=seq[k],g=light*[0,.71,.93,1,.76,.96,.88,1.04,.91][k]
     quad('cut',P(a,R,Z,g),P(b,R,Z,g),P(b,S,W,g),P(a,S,W,g))
    }
    if(fill)tri('paint',P(a,r,depth,fill),P(b,r,depth,fill),point(u,h,depth,fill))
   }
  }
  function door(u,y,r,h,z=0){
   const top=y+h
   block('paint',u-r,u+r,y,top,z,z+.04,tint(oak,.56))
   for(const sign of [-1,1]){
    const c=u+sign*r/2
    block('timber',c-r*.49,c+r*.49,y+.05,top,z+.04,z+.096,oak)
    for(const t of [y+.15,y+h*.43]){
     const end=t<y+.2?y+h*.39:top-.12
     block('paint',c-r*.39,c+r*.39,t,end,z+.096,z+.105,tint(oak,.6))
     block('timber',c-r*.34,c+r*.34,t+.05,end-.05,z+.105,z+.125,tint(oak,.95))
    }
    rod([u+sign*.105,y+.93,z+.15],[u+sign*.105,y+1.21,z+.15],.023,brass)
    const s=u+sign*(r+.123)
    block('cut',s-.125,s+.125,y,top,z-.025,z+.215,pale)
    block('cut',s-.162,s+.162,top-.081,top+.029,z,z+.264,trim)
   }
   arch(u,top,r,.25,z+.2,z+.042,iron)
   for(let i=1;i<12;i++)rod([u,top,z+.077],[u+r*cos(PI*i/12),top+r*sin(PI*i/12),z+.077],.012)
   block('cut',u-r-.28,u+r+.28,y,y+.086,z-.015,z+.3,trim)
  }
  function windowBay(u,y,w,h,z=0,bars=false){
   const a=u-w/2,b=u+w/2
   block('cut',a-.115,b+.115,y-.14,y+h+.113,z-.01,z+.102,pale)
   panel('paint',a,b,y,y+h,z+.104,iron)
   for(const c of [u-w*.24,u+w*.24]){
    panel('paint',c-w*.205,c+w*.205,y+.052,y+h-.063,z+.11,tint(glass,.84+random()*.32))
   }
   for(const s of [a,u,b])block('timber',s-.03,s+.03,y,y+h,z+.11,z+.142,tint(oak,.81))
   block('cut',a-.18,b+.18,y-.119,y-.02,z+.08,z+.28,trim)
   if(bars){
    for(let i=0;i<7;i++)rod([a+w*(i+.5)/7,y,z+.18],[a+w*(i+.5)/7,y+h,z+.18],.014)
    for(const t of [.22,.82])rod([a,y+t*h,z+.19],[b,y+t*h,z+.19],.017)
   }
  }
  function drain(u,h,z=.1){
   rod([u,0,z],[u,h,z],.046,[.23,.225,.221],10)
   for(let y=.32;y<h;y+=1.71)rod([u,y,z],[u,y+.067,z],.061)
  }
  return {pos,point,panel,block,strip,overhang,rod,arch,door,windowBay,drain}
 }
 function stop(a,b,c,e){
  casa.solids.push([a,b,c,e])
 }
 const tools={...api,facade,stop,iron,oak,brass,trim,pale,shade}
 // Main square and the lane around the fenced forecourt.
 plane('ground',-15.8,8.22,-6.46,12.35,0)
 plane('ground',2.6,8.22,-17.25,-6.46,0)
 plane('ground',2.6,28,-23,-17.25,0)
 plane('ground',8.22,28,-17.25,12.4,-.018)

 // The building across from Casa. Video 25s and 63s show the rising
 // corner, inset windows high above the string course, and stone buttress.
 const rear=facade(0,-6.45,1,0,0,1)
 const {block,strip,windowBay,drain,rod}=rear
 const rearShell=window.streetFabric(rear,tools)
 rearShell.wall(-15.8,2.66,-.1,12.72,'rubble',shade,[[-6.86,1.93,1.04,1.73,true],[-5.51,7.03,1.27,2.2],[-.56,7.03,1.27,2.2]])
 block('rubble',-15.8,-15.31,0,12.72,-11,-.46,shade)
 block('rubble',-15.8,2.19,0,12.72,-11,-10.54,shade)
 block('cut',-15.8,2.66,12.63,12.74,-11,-.46,pale)
 rear.arch(-10.49,7.93,1.38,.22,.134,.014)
 rear.panel('paint',-11.87,-9.11,6.08,7.94,.017,[.49,.454,.414])
 for(const s of [-1,1])block('cut',-10.49+s*1.48-.11,-10.49+s*1.48+.11,6.08,7.93,0,.19,pale)
 block('rubble',-15.78,-12.67,0,14.67,-5.1,.54,shade)
 block('rubble',-12.68,-8.52,0,6.1,-.04,.72,shade)
 for(const [a,b,z] of [[-15.8,-12.67,.56],[-12.67,-8.52,.74],[-8.52,2.66,.02]]){
  for(const [y,h,p] of [[0,.37,.14],[.36,.081,.19],[5.03,.11,.14],[5.18,.18,.21],[5.38,.068,.26]])strip(a,b,y,h,p+z,shade)
 }
 stop(-Infinity,-8.11,-6.6,-5.24)
 for(const [y,h,p] of [[10.33,.15,.14],[11.66,.28,.23],[12.29,.22,.38],[12.58,.16,.47]])strip(-12.68,2.75,y,h,p)
 for(const u of [-7.97,-3.06,1.94]){
  block('cut',u-.28,u+.28,5.43,12.33,.004,.184,pale)
  for(const [y,h] of [[5.45,.22],[10.48,.09],[11.41,.14],[11.57,.097]])block('cut',u-.365,u+.365,y,y+h,.16,.29,trim)
 }
 for(const u of [-5.51,-.56]){
  strip(u-1.03,u+1.03,9.51,.16,.315)
  for(const s of [-1,1])bar(rear.pos(u+s*1.1,9.69,.25),rear.pos(u,10.04,.25),.092,pale,5,'cut')
  for(let i=0;i<8;i++)rod([u-.59+.17*i,6.98,.32],[u-.59+.17*i,7.42,.32],.015)
  rod([u-.72,7.42,.32],[u+.72,7.42,.32],.026)
 }
 windowBay(-10.44,2.7,.44,.59,.72,true)
 windowBay(-14.4,9.43,.6,.9,.54,true)
 drain(2.33,11.83,.29);drain(-8.25,5.12,.19)
 for(let i=0;i<13;i++)block('cut',2.01,2.67,.44+i*.35,.775+i*.35,0,.09,i%2?.96:.91)
 for(let i=0;i<16;i++)rod([-8.25+i*.66,4.63+.05*sin(i),.15],[-7.59+i*.66,4.63+.05*sin(i+1),.15],.019)
 // Nathan's NR5_1769. Pale stone slab on recessed dark feet by the drain.
 box('cut',.57,.076,-5.6,2.27,.426,.64,1.04)
 for(const x of [-.36,1.5])box('paint',x,0,-5.6,.16,.08,.46,iron)
 shadow(.57,-5.59,1.61,.66,0,.64)
 stop(-.91,2.07,-6.25,-4.88)
 for(const x of [-1.37,1.96]){
  box('paint',x,.005,-5.11,.4,.014,.32,iron)
  for(let j=0;j<9;j++)box('paint',x-.172+j*.043,.019,-5.11,.018,.005,.31,[.32,.27,.23])
 }
 window.sanctuary(tools)
 window.descent(tools)
 window.addCraft(tools)
 // Use the same solid extents for manual motion, click routing and tests.
 for(const [a,b,c,e] of casa.solids){
  for(const x of [a-.055,b+.055])for(const d of [c-.055,e+.055]){
   if(x<-42||x>16||d<-19.45||d>12.1)continue
   if(!casa.solids.some(([l,r,f,g])=>x>l&&x<r&&d>f&&d<g))casa.corners.push([x,d])
  }
 }
}
