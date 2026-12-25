'use strict'
// Build the wall from horizontal courses around actual openings. Recess
// measurements are local to each elevation, positive toward the street.
window.streetFabric=function(f,api){
 const {trim,pale,iron,oak,tint,quad,tri}=api
 const {block,rod,point,panel}=f
 function wall(a,b,y,Y,finish,gain,bays,doors=[],depth=.46,openings=[]){
  const holes=[...openings,...bays.map(([x,h,w,H])=>[x-w/2,x+w/2,h,h+H]),
   ...doors.map(([x,r,h])=>[x-r,x+r,0,h+r])]
  const levels=[...new Set([y,Y,...holes.flatMap(p=>p.slice(2))])].sort((a,b)=>a-b)
  for(let i=1;i<levels.length;i++){
   const low=levels[i-1],high=levels[i]
   let edge=a
   for(const [l,r] of holes.filter(p=>p[2]<high&&p[3]>low).sort((p,q)=>p[0]-q[0])){
    if(l>edge)block(finish,edge,l,low,high,-depth,0,gain)
    edge=r
   }
   if(edge<b)block(finish,edge,b,low,high,-depth,0,gain)
  }
  for(const [x,h,w,H,bars=false] of bays){
   const l=x-w/2,r=x+w/2,top=h+H,z=-depth+.04
   f.overhang(l-.146,r+.146,h-.153,.34)
   block('cut',l-.146,r+.146,h-.153,h,-depth,.231,trim)
   block('cut',l-.134,r+.134,top,top+.145,-depth,.107,pale)
   for(const s of [-1,1]){
    const u=x+s*(w/2+.058)
    block('cut',u-.06,u+.06,h,top,-depth,.092,pale)
    const c=x+s*w*.25
    panel('pane',c-w*.25,c+w*.25,h,top,z,.94+.19*Math.sin(3*x+h),[0,0,1,1])
   }
   for(const u of [l,x,r])block('timber',u-.034,u+.034,h,top,z+.002,z+.067,tint(oak,.71))
   for(const y of [h,h+H*.7,top-.059])block('timber',l,r,y,y+.059,z+.006,z+.071,tint(oak,.68))
   if(bars){
    for(let j=0;j<9;j++)rod([l+w*(j+.5)/9,h,.093],[l+w*(j+.5)/9,top,.093],.013)
    for(const j of [.14,.83])rod([l,h+j*H,.103],[r,h+j*H,.103],.018)
   }
  }
  for(const [x,r,h] of doors){
   f.door(x,0,r,h,-depth+.02)
   f.arch(x,h,r,.178,.13,-depth+.04)
   for(const s of [-1,1]){
    const c=x+s*(r+.089)
    block('cut',c-.09,c+.09,0,h,-depth,.124,trim)
    for(let j=0;j<10;j++){
     const p=(i,t)=>point(x+s*r*Math.cos(i*Math.PI/20),h+(t?r:r*Math.sin(i*Math.PI/20)),0,gain)
     quad(finish,p(j,0),p(j+1,0),p(j+1,1),p(j,1))
    }
   }
   block('cut',x-r-.2,x+r+.2,0,.097,-depth,.29,pale)
  }
 }
 function roof(a,b,y,d,finish,gain){
  const ridge=y+d*.216
  for(const x of [a,b]){
   block(finish,x-.067,x+.067,0,y,-d,-.46,gain)
   tri(finish,point(x,y,0,gain),point(x,ridge,-d/2,gain),point(x,y,-d,gain))
  }
  block(finish,a,b,0,y,-d-.1,-d,gain)
  block('cut',a-.09,b+.09,y-.158,y,-.31,.26,pale)
  for(const z of [.275,-d-.275]){
   const P=(x,u)=>point(x,u?ridge:y,u?-d/2:z,.9)
   quad('tile',P(a,0),P(b,0),P(b,1),P(a,1))
  }
  for(let x=a+.2;x<b;x+=.31)block('cut',x-.04,x+.04,y-.273,y-.154,0,.18,trim)
  const c=a+(b-a)*.74
  block(finish,c-.29,c+.29,y,ridge+.88,-d*.59,-d*.48,gain)
  block('cut',c-.36,c+.36,ridge+.88,ridge+.98,-d*.61,-d*.46,pale)
  block('paint',c-.23,c+.23,ridge+.98,ridge+1.21,-d*.565,-d*.51,iron)
  block('tile',c-.32,c+.32,ridge+1.21,ridge+1.28,-d*.6,-d*.47,.95)
 }
 return {wall,roof}
}
