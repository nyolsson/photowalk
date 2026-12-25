'use strict'
window.addCraft=function({facade,lathe,bar,box,shadow,iron,trim,pale,oak,tint,coarse,setbacks}){
 const {sin,cos,PI}=Math
 // Circular reliefs sit in the spandrels above the vaulted entrance.
 const front=facade(0,.97,1,0,0,-1)
 function ring(f,u,h,z,r,t,colour){
  const at=i=>[u+r*cos(i*PI/20),h+r*sin(i*PI/20),z]
  for(let i=0;i<40;i++)f.rod(at(i),at(i+1),t,colour,6,'cut')
 }
 // Carved rosettes, with recessed centres and raised petals.
 function rose(x,y,r,z,count){
  front.rod([x,y,z-.06],[x,y,z],r*.94,.78,32,'cut')
  ring(front,x,y,z,r,.039,pale)
  ring(front,x,y,z+.012,r*.81,.018,trim)
  for(let i=0;i<count;i++){
   const a=2*PI*i/count
   const pt=(rho,t)=>[x+r*rho*cos(a+t),y+r*rho*sin(a+t),z+.026]
   for(const sign of [-1,1]){
    const tip=pt(.49,sign*1.82/count)
    front.rod(pt(.18,0),tip,r*.061,trim,6,'cut')
    front.rod(tip,pt(.76,0),r*.061,pale,6,'cut')
   }
  }
  front.rod([x,y,z],[x,y,z+.074],r*.17,trim,12,'cut')
 }
 for(const x of [11.29,16.07])rose(x,8.4,.447,.091,10)
 for(const side of [-1,1]){
  for(let i=0;i<19;i++){
   const x=13.68+side*(.13+i*.266),y=11.75-.125*i
   front.block('cut',x-.058,x+.058,y-.16,y,-.06,.161,trim)
  }
  const x=13.68+side*.63
  lathe('cut',x,.795,[[7.26,.19],[7.41,.186],[7.48,.116],[9.14,.105],[9.24,.21],[9.35,.21]],trim,12)
 }
 // Limestone figure on a plinth inside the arched niche.
 front.block('cut',13.28,14.08,7.4,7.54,.03,.35,trim)
 lathe('cut',13.68,.782,[[7.53,.268],[7.69,.248],[8.32,.145],[8.63,.216],[8.7,.105],[8.77,.084],[8.84,.14],[8.97,.139],[9.05,.06],[9.06,0]],pale,16)
 for(const side of [-1,1]){
  front.rod([13.68+side*.14,8.59,.196],[13.68+side*.23,8.23,.219],.082,pale,10,'cut')
  front.rod([13.68+side*.23,8.23,.219],[13.68,8.46,.37],.061,trim,10,'cut')
 }
 front.arch(13.68,9.07,.54,.131,.247,.128)
 for(const y of [7.18,7.3,9.62])front.strip(12.78,14.58,y,.12,.384)
 for(const side of [-1,1])front.rod([13.68+side*.85,9.76,.215],[13.68,10.24,.215],.064,pale,6,'cut')
 rose(13.68,6.23,.318,.165,8)
 front.strip(13.22,14.14,6.72,.105,.224,trim)
 // Small roof bell beyond the arcade, after NR5_1776.
 const bell=facade(0,.65,1,0,0,-1),x=20.12
 bell.block('plaster',18.81,25.9,0,6.32,-6,.02,trim)
 bell.strip(18.81,25.9,6.21,.141,.27)
 for(let j=0;j<46;j++){
  const u=18.85+j*.15
  bell.rod([u,6.31,.24],[u,7.23,-2.1],.086,[.69,.413,.3],6)
 }
 for(const s of [-1,1]){
  const c=x+s*.605
  bell.block('ashlar',c-.15,c+.15,6.3,7.68,-.32,.02,pale)
  for(const y of [6.38,7.53])bell.block('cut',c-.21,c+.21,y,y+.114,-.37,.12,trim)
 }
 bell.arch(x,7.65,.454,.29,.093,-.32)
 bell.rod([x-.46,7.54,-.146],[x+.46,7.54,-.146],.051)
 lathe('bronze',x,.8,[[6.82,.046],[6.97,.033],[6.99,.33],[7.05,.32],[7.13,.246],[7.42,.17],[7.51,.067],[7.6,.053]],[.24,.214,.149],18)
 bell.rod([x,8.36,0],[x,8.97,0],.026)
 bell.rod([x-.18,8.77,0],[x+.18,8.77,0],.026)
 // The newer exterior views leave the sky above the gate clear.
 const lane=facade(2.66,0,0,1,1,0)
 for(let i=0;i<18;i++){
  const line=t=>[-6.9-.56*t,5.27-.15*sin(t*.7),.31]
  lane.rod(line(i),line(i+1),.012)
 }
 // Shutter pairs, glazed transoms, projecting balconies.
 for(let i=0;i<4;i++){
  const far=facade(0,-22.8-setbacks[i+2],1,0,0,1)
  const x=i*6.7
  for(const u of [x+1.67,x+5.02]){
   const green=i%2?[.176,.235,.221]:[.282,.201,.165]
   for(const s of [-1,1]){
    const a=u+s*.977
    far.block('timber',a-.264,a+.264,4.23,6.13,.01,.095,green)
    for(let k=0;k<(coarse?9:17);k++){
     const y=4.31+k*(coarse?.197:.104)
     far.block('timber',a-.217,a+.217,y,y+.049,.096,.128,tint(green,1.36))
    }
   }
   far.rod([u-.63,5.54,.16],[u+.63,5.54,.16],.031,oak)
   if(u-x>4&&i%2===0)continue
   far.overhang(u-.964,u+.964,3.94,.86,.53)
   far.block('cut',u-.964,u+.964,3.94,4.108,0,.71,trim)
   for(const s of [-1,1]){
    far.rod([u+s*.676,3.52,.048],[u+s*.676,3.94,.59],.072,pale,6,'cut')
    far.rod([u+s*.904,5.06,.65],[u+s*.904,5.06,0],.024)
   }
   for(let j=-7;j<=7;j++){
    const a=u+j*.129
    far.rod([a,4.096,.65],[a,5.06,.65],.014)
   }
   for(const y of [4.23,4.87,5.06])far.rod([u-.93,y,.65],[u+.93,y,.65],.022)
  }
 }
}
