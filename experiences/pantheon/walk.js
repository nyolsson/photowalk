;(function(){
'use strict'
const $=id=>document.getElementById(id),T=THREE,can=$('view'),paper=$('print'),body=document.body
const PI=Math.PI,TWO=2*PI,{min,max,cos,sin,atan2,hypot,abs,pow,sqrt}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const F=955,CX=544,CY=636,FW=1240,FH=2667*1240/4000,eye=1.55,slope=42/F
const ground=d=>-eye-slope*d, grade=d=>-slope*d, groundV=d=>678+eye*F/d
const X=(u,d)=>(u-CX)*d/F,Y=(v,d)=>(CY-v)*d/F,U=(x,d)=>CX+F*x/d,V=(y,d)=>CY-F*y/d
const D=20.48,FX=X(801,D),P=53.15
const dims={side:[0,0,1254,1254],recess:[333,447,568.125,263.125],street:[-174,285,1450,446.4286],print:[0,0,FW,FH],portico:[280,215,675,515],wide:[-174,0,1450,980],east:[0,0,1860,845],west:[0,0,1860,845],north:[0,0,1942,809]}
const tex={},bat={},scene=new T.Scene(),camera=new T.PerspectiveCamera(),time={value:0}
let renderer,ready=false,want=false,failed=false
function streetHeight(x,d){
 let rise=sm(8.1,13.8,-x)*sm(9,27,d)*(1-sm(30.5,46,d))
 let other=sm(11.85,16.15,x)*sm(12,30,d)*(1-sm(36,46,d))
 return mix(mix(ground(d),-1.57,rise),-1.94+.23*sm(30,36,d),other*(1-.46*sm(20.3,24,x)))
}
function px(u,v,d,tu=u,tv=v,light=1){return [X(u,d),Y(v,d),d,tu,tv,light,d]}
function wv(x,y,d,u,v,light=1,q=1){return [x,y,d,u,v,light,q]}
function wp(x,y,d,light=1){return wv(x,y,d,U(x,d),V(y,d),light,d)}
function tri(id,a,b,c){
 const obj=bat[id]??={pos:[],uv:[],value:[]},[l,t,w,h]=dims[id]
 for(let [x,y,d,u,v,s=1,q=1] of [a,b,c]){
 obj.pos.push(x,y,-d);obj.uv.push((u-l)*q/w,(1-(v-t)/h)*q,q)
 if(typeof s=='number')obj.value.push(s,s,s);else obj.value.push(...s)
 }}
function quad(k,a,b,c,d){tri(k,a,b,c);tri(k,a,c,d)}
function grid(k,n,m,fn){
 let prev=[]
 for(let j=0;j<=m;j++){
 let row=[]
 for(let i=0;i<=n;i++){
 let v=fn(i/n,j/m,i,j)
 row.push(v)
 if(i&&j)quad(k,prev[i-1],prev[i],v,row[i-1])}
 prev=row}}
function line(data,t,k=1){let j=0;while(j<data.length-2&&t>data[j+1][0])j++;let a=data[j],b=data[j+1];return mix(a[k],b[k],clamp((t-a[0])/(b[0]-a[0])))}
function batch(){
 for(const [id,o] of Object.entries(bat)){
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(o.pos,3))
 g.setAttribute('uvq',new T.Float32BufferAttribute(o.uv,3))
 g.setAttribute('light',new T.Float32BufferAttribute(o.value,3))
 const mat=new T.ShaderMaterial({uniforms:{map:{value:tex[id]},letter:{value:tex.dedication},sideText:{value:id==='side'?1:0}},side:T.DoubleSide,
 vertexShader:`attribute vec3 uvq,light;varying vec3 q,col;
 void main(){q=uvq;col=light;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D map,letter;uniform float sideText; varying vec3 q,col;
 void main(){vec2 uv=q.xy/q.z;vec3 c=texture2D(map,uv).rgb;
 if(sideText>.5){
 vec2 p=(uv-vec2(.368,.376))/vec2(.262,.331);
 if(min(p.x,p.y)>0.&&max(p.x,p.y)<1.){
 vec3 marble=texture2D(map,vec2(uv.x,.694+sin(uv.y*95.)*.009)).rgb;
 c=marble*texture2D(letter,p).rgb;}}
 gl_FragColor=vec4(c*col,1.);}`})
 scene.add(new T.Mesh(g,mat));delete bat[id]
 }}
// Sample a projected silhouette as a closed moulding. Widths, taper and depth vary with height.
function lathe(id,rows,d,shape=1,n=48,relief=null){
 grid(id,n,rows.length-1,(t,r,i,j)=>{
 let [v,l,h,dep,at=d]=rows[j],mid=(l+h)/2,rad=(h-l)/2,a=t*TWO-PI
 let dx=Math.sign(sin(a))*pow(abs(sin(a)),shape),z=Math.sign(cos(a))*pow(abs(cos(a)),shape)
 let delta=dep??rad*at/F
 let zz=at-delta*z
 if(relief)zz+=relief(dx,z,v,r)
 let u=mid+dx*rad
 return px(u,v,zz,mid+dx*max(.1,rad-.42),v,1-.18*max(0,-z)-.07*pow(abs(dx),10))
 })}
function temple(){
 const k='portico'
 // Recessed entrance and the masonry between the colonnades. Stretch only hidden mortar strips.
 const cols=[[334,334,13.2],[415,414,13.1],[495,494,13.4],[575,575,13.25],[660,660,13.35],[742,742,13.3],[821,822,13.1],[902,903,13.4]]

 // Measured door, flanking niches and infill behind the front colonnade
 const relief=[[335,66.6],[374,66.6],[383,67.2],[396,68.2],[415,69.15],[445,69.54],[485,69.16],[506,68.4],[516,66.6],[529,66.5],[535,66.3],[557,66.3],[561,66],[585,66],[588,66.7],[590,67.2],[647,67.2],[649,66],[676,66],[679,66.3],[702,66.3],[706,66.5],[718,66.6],[731,68.4],[750,69.16],[787,69.54],[821,69.15],[841,68.2],[852,67.2],[865,66.6],[900,66.6]]
 let heights=[455.4,468,488,506,516,530,535,577,668,687,697,708]
 grid('recess',relief.length-1,heights.length-1,(t,s,i,j)=>{
 let [u,d]=relief[i],v=heights[j],e=min(u-335,900-u)
 d=mix(66.7,d,sm(505,541,v))
 let l=mix(.42,1,sm(0,46,e))
 return px(u,v,d,u,v,l)})
 // actual inner pairs, recessed by the aisle spacing
 for(let [u,d,w,top] of [[356,58,8.5,467],[368,62.5,7.3,476],[510.9,58,5.4,469],[517.7,62.5,4.6,480],[724,58,5.6,469],[718,62.5,4.8,480],[880,58,8.4,466],[868,62.5,7.5,478]]){
 lathe(k,[[top,u-w-4,u+w+4],[top+12,u-w-2,u+w+2],[top+26,u-w,u+w],[686,u-w-.5,u+w+.5],[699,u-w-3,u+w+3]],d,.91,24)}
 // The projected silhouette of the drum and dome recedes behind the pediment.
 let roof=[[310,379],[313,365],[322,354],[340,342],[362,331],[382,323],[382.1,305],[367,274],[399,273],[466,271],[472,270],[489,262],[509,253],[530,245],[554,239],[573,236],[600,234],[623,235.3],[646,239],[668,244],[700,256],[727,268],[853,269],[835,299],[835,319],[849,325],[863,334],[879,345],[889,355],[895,373]]
 grid(k,roof.length-1,2,(t,s,i,j)=>{
 let [x,y]=roof[i],d=i<6||i>23?77:70
 if(i>=10&&i<=20)d=80+11*Math.sin(PI*(i-10)/10)
 let v=j===0?y+.6:j==1?max(y+1,316):min(384,277+abs(x-618)*.39)
 return px(x,v,d,clamp(x,313,892),min(v,max(y+2,clamp(247+abs(x-615)*.397,295,380)-3)),(v>354?.87:1))})

 // Continuous curved drum and the returns of the transitional block behind the cornice
 grid('recess',80,3,(t,r,i,j)=>{
 let u=mix(310.4,894.8,t),x=abs(u-602.5)/292.5,d=70.45+12*pow(x,5)
 let crown=326+59*pow(x,4)
 let v=j===0?max(350,crown-7):j==1?415:j==2?466:699
 let textureX=339+49*abs(sin(t*12.56))
 return px(u,v,d,textureX,448+226*r,[.42,.42,.49])})
 for(let [a,b] of [[310.4,379],[835,894.8]]){
 grid('portico',24,2,(t,r)=>{
 let u=mix(a,b,t),left=u<560,l=left?t:1-t
 let top=left?380.-54*sqrt(l):374.-51*sqrt(l)
 return px(u,mix(top,394,r),78.3,clamp(330+48*l,337,377),mix(348-l*17,354,sm(0,1,r)),.62)})}
 // Cornices and full-depth return walls
 let roofData=[[252.5,617.5,619,51.7],[273,566,670,51.75],[309,480,760,51.82],[353,377,869,51.86],[386.5,295,948.5,51.87],[393,295,940,51.85],[397,299,934,51.76],[405,306,923,51.82],[411,314,921,52.06],[416,320,917,52.21],[433,320.5,917,52.35],[436,317.5,920,52.25],[446,319,918.5,52.52],[457.7,320,917,52.72]]
 grid(k,56,roofData.length-1,(t,r,i,j)=>{
 let [v,a,b,d]=roofData[j],u=mix(a,b,t)
 v-=((u-617)/615)*mix(3.1,.95,sm(381,456,v))
 return px(u,v,d)})
 for(let side of [1,2]){
 grid(k,1,roofData.length-1,(t,r,i,j)=>{
 let row=roofData[j],v=row[0],u=row[side],d=row[3]
 v-=((u-617)/615)*mix(3.1,.95,sm(381,456,v))
 return wv(X(u,d),Y(v,d),d+t*16.6,mix(u,side==1?350:885,t),v,.7-t*.29)})
 }
 
 // The underside recedes from the lintel to the back wall along the same projection.
 let ranges=[[321,350],[350,399],[399,431],[431,478],[478,511],[511,558],[558,592],[592,643],[643,677],[677,724],[724,760],[760,805],[805,838],[838,886],[886,916]]
 for(let [i,[l,r]] of ranges.entries()){
 let mid=(l+r)*.5
 grid(k,4,3,(t,s)=>{
 let u=mix(l,r,t),v=mix(457.45,493.8,s),d=52.72*178.55/(CY-v),tu=u
 if(!(i%2)){tu=i<8?mid+18+t*10:mid-28+t*10}
 return px(u,v,d,tu,v,(i%2)?1:.79)})
 }
 // The contracted shaft and the stepped foot of each front column
 for(let [top,base,w] of cols){
 let rows=[[452,17.1],[454.6,17.5],[457,16.1],[461,16.7],[465,15],[469,14.7],[475,12.4],[478.5,12.1],[481.3,11.9],[483.4,12.6],[485,11.6],[530,11.96],[590,12.52],[645,12.94],[687.2,w],[689,w+1],[691.1,w+.6],[692,w+1.35],[694,w+1.6],[695,w+1],[696.4,w+2.6],[699.2,w+2],[700,w+4],[707.5,w+4.1]].map(([v,r])=>{
 let c=mix(top,base,clamp((v-480)/200));if(top==902&&v<482)c+=1
 return [v,c-r,c+r,r*P/F]})
 lathe(k,rows,P,.96,40)}
 const pave=[[67.5,687.5],[58,697],[53,702.2],[52.1,706.8],[51.8,710.5]]
 grid("recess",32,4,(t,r,i,j)=>{let [d,v]=pave[j],x=mix(X(310,P),X(928,P),t)
 return wv(x,j==0?-3.67:j==1?-3.69:j==2?-3.7:j==3?-3.88:-4.03,d,333+568*t,v,.98,d)})
 // Retaining walls and access ramps
 for(let side of [0,1]){
 let pairs=side?[[916,653,709,53],[954,657,709,47],[992,674,712,39]]:[[146,682,702,35],[164,671,702,35],[224,660,709,39],[265,650,705,45],[321,643,698,53]]
 grid('wide',pairs.length-1,1,(t,r,i)=>{let [x,a,b,d]=pairs[i];return px(x,mix(a,max(b,groundV(d)+3),r),d,side?min(317,1235-x):x,side?mix(660,695,r):mix(a,b,r),side?.68:1)})
 }
}

function fountain(){
 let k='print'
 // Tapered rose granite shaft and the four planar faces of the pyramidion.
 const shaft=[[137,794,800],[142,791,803],[154,788,806],[163,786,810],[179,782.4,813.7],[204,782,814.3],[272,780.3,816.5],[346,778.9,819.2],[415.6,777.4,821.6],[421,777.4,822.1]]
 grid(k,4,shaft.length-1,(t,r,i,j)=>{
 let [v,l,h]=shaft[j],w=(h-l)*D/F*.81,R=w*.5
 let a=[l,l+.164*(h-l),h,h-.157*(h-l),l][i],d=[D+R,D-R,D-R,D+R,D+R][i]
 return px(a,v,d,clamp(a,l+.32,h-.32),v,[.94,1,1,.86,.94][i])})
 lathe(k,[[129,794,800],[133,792,802],[136,791,803],[141,792.3,801.4],[143,790.8,803.5]],D,.85,16)
 // metal finial, cross and rays
 function rod(x,y,u,v,w,d,light=1){
 let a=atan2(v-y,u-x),dx=sin(a)*w*.5,dy=-cos(a)*w*.5
 grid(k,8,1,(t,r)=>{
 let f=sin(t*TWO),z=d+cos(t*TWO)*w*.5*d/F
 let b=mix(x,u,r),c=mix(y,v,r)
 return px(b+dx*f,c+dy*f,z,b+.62*dx*f,c+.62*dy*f,light)})
 }
 rod(796.8,63.6,797,132,3.05,D,1.04);rod(781.7,78.45,812.3,78.74,3,D-.02,1.09)
 for(let [x,y] of [[781.7,78.4],[812,78.7],[797,64.6]])lathe(k,[[y-2,x-.38,x+.38],[y,x-2.1,x+2.1],[y+2,x-.42,x+.42]],D,.9,12)
 for(let i=0;i<12;i++){
 let a=i*PI/6+.07,r=i%2?13.1:15.2
 rod(797,122.5,797+cos(a)*r,122.5+sin(a)*r,i%2?.92:1.28,D-.035,1.16)}
 lathe(k,[[117,796,799],[121,793,801],[126,792,802],[132,793,801]],D-.03,.9,12)
 // Cartouche, mouldings, dolphins and the rock work rise from their own relief surface.
 let plinth=[[415,778,821.6,.39],[420.5,777,823,.41],[424,774,825,.51],[456.5,774.4,825.6,.51],[457.5,775.2,825.6,.49],[475.1,777.2,824,.46],[486.5,777.4,824,.47],[488,772,831,.56],[494.2,771,831.3,.57],[498.6,770,832,.56],[501.5,774.6,827,.5],[506.5,774,827.3,.53],[511.6,769.7,832.5,.62],[516.2,758.3,842.7,.81],[520.5,757.7,845,.87],[524,755,845,.92],[529.3,754.2,845.4,.96],[531,750,853,1],[534.7,744,859.2,1.09],[538,744.7,858.5,1.08],[540.4,751.6,851,1.04],[543,753,850,1]]
 carving(plinth,D,.30,64,null,false)
 let rocks=[[539,753,849,1],[543,752,850,1.03],[546,750.8,852,1.07],[550,753,849,1.01],[556,753,849,1.03],[562,752,851.7,1.13],[567,752.6,850.5,1.17],[572,752,855.2,1.18],[576,748.2,856.5,1.28],[582,747.4,854.3,1.25],[587,750,854.5,1.21],[592,746.8,858,1.22],[595,740.6,864.6,1.26],[599,733.2,877,1.27],[603,731,881.4,1.25],[605,727.7,884,1.3],[607.7,722,887.4,1.34],[611.7,721.8,886.2,1.38],[614.6,726.1,883.6,1.29],[619,726.9,877.2,1.2],[621.5,734.8,875,1.24],[626,737.4,878,1.31],[632,734.6,878.8,1.33],[635,727,883.8,1.42],[639,722.8,890.3,1.5],[645,719.8,892.3,1.66],[648.5,714,889,1.7],[651,718,890.7,1.68],[655,721.6,895.3,1.73],[660,724.6,885.2,1.82],[665.6,721.2,896.3,1.83],[674,725,887,1.74]]
 carving(rocks,D,.49,120,(x,z,v)=>clamp(z)*(-.26*Math.exp(-7*(x-.12)**2)*sm(545,558,v)+.057*sin(x*19+v*.11)*sin(v*.29+x*7)),true)
 for(let b of [[655,1],[941,-1]]){
 let x=b[0],s=b[1],rows=[[632,-4,3],[634,-8,12],[637,-7,13],[641,-10,11],[644,-9,10],[646,-11,11],[650,-6,12],[655,-4,12],[660,-6,11],[664,-12,15],[668,-14,16]]
 carving(rows.map(([v,l,r])=>[v,x+(s==1?l:-r),x+(s==1?r:-l)]),D-.25,.78,26,(u,z,v)=>-.05*cos(v*.74)*z)}
 carving([[634.5,840,846,.11],[636,836,850,.17],[640,833,853,.24],[645,831,856,.25],[648,825,861,.3],[653,820,867,.35],[658,809,877,.42],[662,801,885,.45],[668.8,791,900,.49],[671,795,895,.51]],17.08,.76,42)
 // A scalloped plan with separate rolls for the basin rim, lip and waterline.
 let front=[[592,20.32],[594,19.97],[601,19.58],[619,19.17],[644,18.96],[666,18.93],[657,18.32],[656,17.86],[664,17.49],[678,17.16],[711,16.97],[752,16.96],[780,16.78],[811,16.47],[854,16.32],[887,16.43],[927,16.66],[952,17],[982,17.13],[1012,17.36],[1026,17.63],[1033,18.23],[1032,18.68],[1027,19.2],[1020,19.9],[1010,20.5]]
 let path=front.map(([u,d])=>[X(u,d),d])
 let basinPath=path.concat(path.slice(1,-1).reverse().map(([x,z])=>[x,D*2-z]))
 let levels=[[.005,-.632,664],[.89,-.61,664],[.97,-.544,666],[.998,-.575,668.3],[1,-.647,673],[.996,-.679,675.2],[.974,-.718,678.7],[.973,-.778,681],[.998,-.815,682.2],[1.003,-.88,685],[.989,-1.02,690],[.966,-1.12,697],[.936,-1.21,701],[.887,-1.31,709.8],[.855,-1.34,711.6],[.872,-1.39,714],[.875,-1.45,717.5],[.864,-1.49,719],[.889,-1.54,721],[.91,-1.59,724],[.914,-1.88,740.5],[.932,-1.955,740.9]]
 grid(k,basinPath.length,levels.length-1,(t,r,i,j)=>{
 let [xx,zz]=basinPath[i%basinPath.length],[f,h,v]=levels[j]
 let x=mix(FX,xx,f),d=mix(D,zz,f),near=D-abs(d-D),u=U(x,near)
 let tu=clamp(u,595+max(0,v-697)*.36,1024-max(0,v-696)*.5)
 if(near>17.2){
 let left=xx<FX,span=sm(17.2,20.4,near)
 tu=mix(tu,left?690+span*129:917-span*166,sm(17.2,18.9,near))}
 let tv=j<2?664.8:mix(v,V(h,near),.52)
 if(j<2)tu=695+sin(t*PI*4)*14
 if(j>=2&&j<5)tv=max(tv,666+sm(677,828,u)*1.7)
 if(tv>711&&tu>942&&tu<987)tu-=52;tv=min(tv,736.4)
 let l=j<2?.72:(zz>D+.2?.82:1)
 return wv(x,h,d,tu,tv,l,near)})
 terraces()
 // The small iron drinking fountain stands clear of the basin.
 lathe(k,[[708.5,958,965],[710,954,969],[713,952,971],[726,952,972],[738,951,972],[740,950,972],[743,950,973],[755,952,971],[759,950,973],[784,949,974],[789,944,977],[792,945,981]],13.1,.83,28)
 rod(955,742.5,941.3,742.6,3.5,13.08);rod(970,742,983,742.5,3.5,13.08)
 for(let [x,y,ex,ey,d,w] of [[727,614,706,665,20.15,6],[883,612,919,665,20.1,7],[645,646.5,630,665,20,1.1],[951,648,966,665,20,1.1],[941,744,941,787,13.06,.8],[983,744,983,787,13.06,.8]]){
 waterJet(x,y,ex,ey,d,w)}
}
function waterJet(x,y,ex,ey,d,w){
 let points=[],width=[],opacity=[]
 for(let t=0;t<=24;t++){
 let f=t/24,dy=(ey-y)*f*f,xx=mix(x,ex,f),dd=d-.07*f
 for(let j=-1;j<=1;j+=2){
 points.push(X(xx+j*w*(.16+f*.76),dd),Y(y+dy,dd),-dd)
 width.push(j,f);opacity.push(w<2?.83:.7)}}
 let geo=new T.BufferGeometry(),idx=[]
 for(let i=0;i<48;i+=2)idx.push(i,i+1,i+2,i+2,i+1,i+3)
 geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('uv',new T.Float32BufferAttribute(width,2));geo.setAttribute('op',new T.Float32BufferAttribute(opacity,1))
 scene.add(new T.Mesh(geo,new T.ShaderMaterial({uniforms:{tm:time},transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`varying vec2 p;attribute float op;varying float a;void main(){a=op;p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;varying float a;uniform float tm;void main(){float b=1.-abs(p.x);float glint=.86+.14*sin(52.*p.y-16.*tm+p.x);gl_FragColor=vec4(.85,.85,.92,sqrt(b)*a*(1.-.52*p.y)*glint);}`})))
}

function glow(x,y,d,r,intensity){
 const s=new T.Mesh(new T.PlaneGeometry(2*r,2*r),new T.ShaderMaterial({
 uniforms:{strength:{value:intensity}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec2 st;void main(){st=uv*2.-1.;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy;gl_Position=projectionMatrix*center;}`,
 fragmentShader:`varying vec2 st;uniform float strength;void main(){float r=length(st);float a=atan(st.x,st.y);
 float f=exp(-r*5.6)*.42+.44*exp(-r*9.)+pow(abs(sin(a*7.)),62.)*exp(-r*5.3)*.25;
 gl_FragColor=vec4(1.,.73,.51,f*strength*(1.-smoothstep(.68,1.,r)));}`}))
 s.position.set(x,y,-d);scene.add(s)
}

// All four elevations share one continuous solid. The side with the dedication
// has independent texture space, so the front carving cannot smear around the corner.
function carving(rows,base,shape,n,relief,sidePanel){
 const sideMap=[[525,122,395],[529,175,355],[531,182,337],[535,220,223],[539,253,262],[542,273,300],[545,304,284],[548,326,311],[554,370,320],[561,418,291],[574,508,283],[581,548,305],[587,600,268],[593,654,248],[599,714,266],[603,752,200],[608,797,155],[613,844,159],[619,886,223],[624,919,264],[630,957,284],[634,978,246],[639,1026,144],[646,1080,83],[654,1168,87],[666,1224,65],[678,1246,68]]
 let sectors=max(8,n/4|0)
 for(let face=0;face<4;face++){
 let lateral=!!(face%2),panel=lateral&&sidePanel
 grid(panel?'side':'print',sectors,rows.length-1,(t,f,i,j)=>{
 let [v,l,h,dep,at=base]=rows[j],mid=(l+h)*.5,rad=(h-l)*.5
 let a=(face+t-.5)*PI*.5
 let dx=Math.sign(sin(a))*pow(abs(sin(a)),shape),z=Math.sign(cos(a))*pow(abs(cos(a)),shape)
 let rr=rad*at/F,delta=dep??rr,ang=atan2(mid-CX,F)
 if(sidePanel){
 let zfix=sm(541,553,v)*(1-sm(603,627,v))
 delta=mix(delta,1.1,zfix)
 mid=mix(mid,801.7,zfix*.87)
 rr=mix(rr,1.03,zfix*.71)
 }
 let move=relief?relief(dx,z,v,f)*.72:0
 let x=X(mid,at)+rr*dx*cos(ang)-(delta*z-move)*sin(ang)
 let d=at-rr*dx*sin(ang)-(delta*z-move)*cos(ang)
 let y=Y(v,at-delta*.88)
 let off=(lateral?(face===1?-z:z):face===0?dx:-dx)/pow(.70710678,shape)
 let su=mid+off*max(rad-.73,.1),sv=v
 if(!lateral&&sidePanel){su=(l+h)*.5+off*max(rad-.73,.1);if(face===0)su=clamp(U(x,d),l+.63,h-.63)}
 if(panel){
 let q=line(sideMap,v,2)
 su=627+off*mix(625-q,316,sm(548,561,v)*(1-sm(593,608,v)));sv=line(sideMap,v,1)}
 let light=(1-(lateral?.13:face===2?.08:0))*(.92+.08*sin(Math.PI*t))
 return wv(x,y,d,su,sv,light)})
 }}
function lettering(){
 // A legible bronze-toned inscription is placed in the inset of the side carving.
 const sheet=document.createElement('canvas');sheet.width=640;sheet.height=810
 const ctx=sheet.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,640,810)
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#58504c'
 let lines=['CLEMENS XI','PONT · MAX','FONTIS ET FORI','ORNAMENTO','ANNO · SAL','MDCCXI','PONTIF · XI']
 for(let i=0;i<lines.length;i++){
 ctx.font='500 '+(i===2?62:72)+'px Georgia,serif'
 ctx.fillText(lines[i],320,85+106*i,575)}
 tex.dedication=new T.CanvasTexture(sheet)
}
function terraces(){
 const top=-1.845
 const side=[[-6.96,0],[-6.94,.8],[-6.82,1.47],[-6.62,2.05],[-6.31,2.5],[-5.97,2.84],[-5.68,2.98],[-5.68,5.56],[-2.97,5.56],[-2.72,5.73],[-2.32,5.97],[-1.87,6.18],[-1.38,6.37],[-.92,6.51],[-.44,6.59],[0,6.62]]
 let foot=side.concat(side.slice(0,-1).reverse().map(([x,y])=>[-x,y]))
 let ring=foot.concat(foot.slice(1,-1).reverse().map(([x,y])=>[x,-y]))
 // Real bevels and small undercuts catch raking light on each riser.
 let tiers=[[.001,top],[.59,top],[.84,top],[.997,top],[1,top-.018],[1,top-.046],[.994,top-.057],[.994,top-.132]]
 for(let i=1;i<=5;i++){
 let s=1+i*.048,h=top-.132*i
 tiers.push([s-.003,h],[s,h-.014],[s,h-.04],[s-.005,h-.052],[s-.005,h-.132])}
 tiers.push([1.235,-3.04])
 let pts=[],attrs=[],idx=[],arc=0
 for(let i=0;i<=ring.length;i++){
 let [x,z]=ring[i%ring.length]
 if(i)arc+=hypot(ring[i-1][0]-x,ring[i-1][1]-z)
 for(let j=0;j<tiers.length;j++){
 let [s,y]=tiers[j]
 pts.push(FX+s*x,y,-D+s*z)
 let l=j<3?1:[.94,1.09,.82,.45,.63][(j-3)%5]
 attrs.push(arc,s,l)
 if(i&&j){let k=i*tiers.length+j
 idx.push(k-tiers.length-1,k-tiers.length,k,k,k-1,k-tiers.length-1)}}}
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('attr',new T.Float32BufferAttribute(attrs,3));geo.setIndex(idx)
 const m=new T.ShaderMaterial({uniforms:{printMap:{value:tex.print},rough:{value:tex.basalt}},
 side:T.DoubleSide,
 vertexShader:`attribute vec3 attr;varying vec3 w,b;
 void main(){w=position;b=attr;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D printMap,rough;varying vec3 w,b;
 vec3 photo(vec2 st){return texture2D(printMap,vec2(st.x/1240.,1.-st.y/826.77)).rgb;}
 float hash(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*131.813);}
 void main(){
 vec2 p=w.xz-vec2(5.51,-20.48);
 vec2 st=vec2(544.,636.)+vec2(w.x,-w.y)*955./(-w.z);
 vec2 cell=vec2(b.x*1.16,b.y*7.45);
 vec2 dist=abs(fract(cell+.5)-.5)/max(vec2(.0001),fwidth(cell));
 float joint=1.-smoothstep(.18,1.12,min(dist.x,dist.y));
 vec3 v=normalize(cameraPosition-w);
 float g=texture2D(rough,p*.061).r;
 vec2 q=vec2(.5+.5*sin(p.x*.61),.5+.5*sin(p.y*.69));
 vec3 stone=photo(vec2(550.+q.x*132.,741.+q.y*10.));
 float r=texture2D(rough,p*.384).r;
 float brim=1.-smoothstep(.003,.022,abs(b.y-1.));
 float rim=fract((b.y-1.)/.048);
 float light=.85+.1*hash(cell)+.3*(g-.25)+.25*(r-.27);
 float raking=exp(-.10*dot(p-vec2(5.,1.),p-vec2(5.,1.)));
 vec3 col=stone*light*mix(.5,1.,smoothstep(.49,.79,b.y));
 col+=vec3(.13,.087,.053)*raking*(.47+1.72*g);
 col*=1.-.36*joint;
 if(b.y>=.997){
 float y=754.2+clamp((-1.845-w.y)*7.575,0.,6.)*1.63;
 float x=554.+157.*(.5+.5*sin(b.x*1.21));
 vec3 rimColor=photo(vec2(x,y));
 col=mix(col,rimColor,.41);
 }
 float reveal=smoothstep(712.,726.,st.y)*(1.-smoothstep(1155.,1233.,st.x))*smoothstep(478.,505.,st.x);
 float height=738.+4.*smoothstep(620.,830.,st.x);
 reveal*=mix(1.,smoothstep(height,height+3.,st.y),smoothstep(578.,590.,st.x)*(1.-smoothstep(1009.,1033.,st.x)));
 reveal*=1.-smoothstep(939.,952.,st.x)*(1.-smoothstep(985.,993.,st.x));
 reveal*=1.-smoothstep(.989,1.004,b.y);
 reveal*=1.-smoothstep(752.,764.,st.y);
 col=mix(col,photo(st),reveal*.86);
 col*=b.z;
 gl_FragColor=vec4(col,1.);}`})
 scene.add(new T.Mesh(geo,m))
}


function streets(){
 // The elevation atlas wraps behind the tripod. Each roofline and street corner has its own depth.
 function facade(id,a,b,roof,bottom,height,shade,details=[],lit=false){
 let dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz),l=roof[0][0],r=roof[roof.length-1][0]
 const pos=(u,v,out=0,s=1,tu=u,tv=v)=>{
 let t=(u-l)/(r-l),x=mix(a[0],b[0],t)+out*dz/len,d=mix(a[1],b[1],t)-out*dx/len
 let y=ground(d)+(bottom-v)/bottom*height
 const spill=lit?1.56/(1+.94*((x+14.48)**2+(y-2.33)**2+(d-18.42)**2)):0
 return wv(x,y,d,tu,tv,[s*shade*(.88+spill),s*shade*(.93+spill*.68),s*shade*(1.05+spill*.25)])}
 const wall=lit?Array.from({length:49},(_,i)=>{const u=mix(l,r,i/48);return [u,line(roof,u)]}):roof
 grid(id,wall.length-1,lit?48:1,(t,f,i)=>{let [u,v]=wall[i];return pos(u,mix(v+1,bottom+4,f),0,1,u,mix(v+1,bottom+2,f))})
 for(let [x1,y1,x2,y2,ext] of details){
 let points=[[x1,y1],[x2,y1],[x2,y2],[x1,y2]]
 let out=points.map(([x,y])=>pos(x,y,ext))
 quad(id,...out)
 for(let i=0;i<4;i++){
 let next=(i+1)%4
 let side=(pt,depth,s)=>pos(...pt,depth,s)
 quad(id,side(points[i],0,.41),side(points[next],0,.41),side(points[next],ext,.88),side(points[i],ext,.88))}}
 }
 facade('north',[22.2,-13.5],[-12.4,-13.5],[[0,69],[225,69],[280,110],[281,231],[536,227],[622,271],[623,172],[840,170],[862,136],[992,133],[1038,239],[1190,233],[1207,57],[1425,56],[1436,119],[1440,366],[1510,325],[1596,227],[1687,209],[1942,15]],757,19.9,.82,[[1211,185,1452,208,.32],[745,479,856,529,.48],[974,524,1198,574,.55],[236,229,527,246,.25],[1266,617,1382,758,.11],[1043,582,1131,630,.11],[611,176,988,197,.24]])
 facade('west',[21.2,33.1],[21.2,-14],[[134,288],[167,352],[171,145],[268,111],[265,82],[285,73],[307,102],[447,94],[529,91],[556,127],[560,216],[652,219],[656,199],[986,193],[1040,67],[1164,58],[1189,76],[1536,77],[1500,130],[1500,234],[1792,236],[1798,212],[1859,207]],789,22.3,.78,[[175,330,532,358,.26],[280,530,386,583,.72],[544,429,671,468,.4],[653,201,1204,230,.34],[1193,75,1522,115,.48],[1363,395,1464,460,.65],[608,667,1182,679,.05]])
 facade('east',[-10.28,-14],[-10.28,15.62],[[130,83],[274,82],[311,153],[579,153],[580,114],[1338,116],[1342,119],[1381,120]],799,17.45,.72,[[581,530,850,568,.62],[1219,484,1306,548,.08],[580,114,1348,152,.33],[590,647,1204,664,.17],[259,153,574,168,.22]])
 // The opening behind the cafe. These returns continue the two existing
 // buildings into a recessed lane. The far end is set back another 19 m.
 facade('east',[-10.24,15.56],[-15.24,15.56],[[883,117],[1116,117]],799,17.4,.6,
   [[883,116,1116,142,.26],[883,404,1116,413,.075],[888,658,1081,671,.1]])
 facade('east',[-15.12,11.3],[-15.12,18.99],[[1380,142],[1504,139],[1602,135],[1636,126],[1699,124],[1708,136]],799,16.9,.76,
   [[1381,267,1708,295,.21],[1381,392,1708,401,.08],[1381,585,1708,614,.14],
    [1408,482,1474,509,.102],[1507,483,1570,510,.102],[1610,483,1670,510,.102]],true)
 // Interrupted cornice and shuttered windows along the shaded side.
 facade('west',[-15.04,18.94],[-25.93,18.94],[[541,223],[656,218],[658,202],[987,201],[1003,223]],789,18.5,.55,
   [[545,427,670,469,.48],[658,202,986,226,.21],[659,532,996,551,.09]],true)
 facade('north',[-25.8,18.93],[-34.6,19.94],[[627,183],[782,173],[983,163]],751,16.8,.42,
   [[755,475,856,524,.49],[628,497,980,510,.09]])
 // Low corner opposite the cafe, then a lantern and balconies further in.
 facade('east',[-15.93,23.99],[-15.93,25.7],[[1713,112],[1790,112]],796,10.5,.52,
   [[1713,112,1789,132,.12]])
 facade('west',[-22.64,23.96],[-15.9,24.03],[[1506,243],[1797,239]],789,13.23,.58,
   [[1506,242,1796,259,.16],[1508,518,1796,531,.07],[1757,259,1794,784,.08]])
 facade('west',[-29.6,24.46],[-22.36,23.95],[[1206,79],[1499,73]],789,16.75,.71,
   [[1206,76,1499,115,.26],[1372,222,1444,329,.13],[1374,466,1462,520,.54],[1400,627,1464,653,.12]])
 // Turn the upper storeys and cornice around the block above the low shop.
 facade('east',[-22.37,23.94],[-22.37,31.23],[[264,157],[496,159],[576,162]],799,18.7,.51,
   [[265,155,575,178,.2],[266,353,575,361,.08]])
 facade('east',[-22.36,31.21],[-30.11,31.21],[[1381,145],[1705,142]],799,18.27,.46)
 facade('west',[-30.04,31.24],[-29.56,24.41],[[1505,246],[1794,240]],789,21.54,.44)
 facade('east',[-34.9,24.85],[-29.5,24.42],[[262,166],[568,167]],795,17.8,.46)
 facade('north',[-34.27,17.35],[-33.82,27.5],[[984,247],[1208,239],[1210,93],[1430,90]],751,18.6,.66,
   [[993,524,1191,577,.44],[1214,186,1430,212,.16],[1212,493,1431,538,.1]])
 glow(-25.31,3.3,23.93,3.65,.54)
 glow(-33.83,4.47,23.66,3.25,.43)
 // Project the neighbouring palazzo's lantern onto a six-sided iron fitting.
 const tiers=[[.5,.015,231,1],[.35,.057,245,3],[.22,.202,256,16],[.19,.175,259,13],
  [-.15,.112,283,8],[-.19,.13,287,9],[-.25,.045,291,3],[-.315,.002,296,1]]
 grid('east',6,tiers.length-1,(t,r,i,j)=>{
  const [h,rad,v,w]=tiers[j],a=t*TWO
  return wv(-14.48+rad*cos(a),2.33+h,18.42+rad*sin(a),1363+cos(a)*w,v,j===3||j===4?1.23:.75)})
 for(const [x,y,xx,yy] of [[-15.14,2.98,-14.48,3.17],[-15.14,2.74,-14.73,3.09],[-14.48,3.17,-14.48,2.8]]){
  grid('east',8,1,(t,r)=>wv(mix(x,xx,r)+.017*cos(t*TWO)*(xx===x?1:0),mix(y,yy,r)+.018*cos(t*TWO)*(xx===x?0:1),18.42+.018*sin(t*TWO),1362,233,.61))}
 glow(-14.36,2.35,18.43,2.4,.86)
 // The short return at the opposite end of the square.
 facade('east',[23.98,31.6],[21.05,33.05],[[1716,117],[1858,117]],795,18.8,.56)
 // Both alleys run past the portico, terminating in more distant houses.
 facade('north',[-26,79],[34,79],[[0,88],[230,84],[267,232],[522,229],[618,303],[628,179],[996,173],[1007,247],[1155,240],[1210,66],[1431,57],[1436,382],[1585,242],[1942,40]],754,15,.53)
 // The dry front of the cafe's corner and the shadowed side of the palazzo
 let corner=[[-174,0,13.66],[-94,0,15.43],[-90,210,15.45],[-88,370,15.48],[-81,386,15.42],[-91,404,15.44],[-100,704,15.5]]
 grid('wide',1,corner.length-2,(t,f,i,j)=>{
 let [x,v,d]=corner[j+1],u=mix(-173.5,x,t)
 return px(u,v,d,u,min(v,578))})
 // The overhanging lamp, bracket and glow are separate from the far rooftops
 
 const stem=(a,b,c,e,w)=>grid('wide',8,1,(t,r)=>px(mix(a,c,r)+sin(t*TWO)*w,mix(b,e,r)+cos(t*TWO)*w,15.36+cos(t*TWO)*.022,-84+3*sin(t*TWO),281+2*r,.56))
 stem(-95,279,-18,280,1.65);stem(-19,279,-19,302,1.45);stem(-93,304,-51,280,.92)
 for(let j=0;j<4;j++){
 let radius=8.4-j*1.65
 grid('wide',24,1,(t,s)=>px(-86+j*10+cos(TWO*t)*(radius+s),281+radius+sin(TWO*t)*(radius+s),15.35,-80,281,.66))}
 glow(X(-19,15.4),Y(307,15.4),15.2,2.24,1.25)
 glow(16.35,-1.72,30.32,1.5,.48);glow(16.89,-1.72,30.32,1.5,.48)
 glow(X(953,61.5),Y(572,61.5),61.3,7,.45)
 glow(21.06,5.79,-.13,4.9,.47);glow(-.35,6.46,-13.1,4.8,.46)
 
 lathe('wide',[[294,-23,-18,.065],[298,-30,-12,.14],[306,-31,-8,.18],[316,-27,-12,.13],[320,-23,-14,.09]],15.4,.76,28)
 function street(roof,depth,base,left){
 let list=[]
 for(let i=0;i<roof.length-1;i++){
 let [x,y]=roof[i],[ex,ey]=roof[i+1],n=Math.ceil(abs(ex-x)/9)||1
 for(let j=0;j<n;j++)list.push([mix(x,ex,j/n),mix(y,ey,j/n)])}
 list.push(roof.at(-1))
 let ys=[0,.25,.5,.7,.8,.9,.93,.96,1,1.025]
 grid('wide',list.length-1,1,(t,r,i)=>{let [x,v]=list[i];return px(x,mix(v,max(v,310),r),line(depth,x))});grid('street',list.length-1,ys.length-1,(t,r,i,j)=>{
 let [x,v]=list[i],d=line(depth,x),bottom=line(base,x),y=mix(max(v,310),bottom,ys[j]),tu=x,tv=min(y,bottom),l=1
 if(left&&x< -78)tu=mix(-86,-78,clamp((x+100)/22))
 if(left&&x<177)tv=min(tv,662-.068*x)
 if(left&&x>170&&y>641)tv=min(tv,643)
 
 if(j===ys.length-1){y=groundV(d)+3;tv=y}
 if(left&&x<177)tv=min(tv,673.-.08*x)
 if(left&&x>=177&&j>=7)tv=min(tv,647)
 if(!left&&x<1113&&j>=6){tv=min(tv,665.5)}
 if(left&&x<177&&j===ys.length-1){tv=662.-.058*x;l=.61}
 if(!left&&x<1113&&j===ys.length-1){tv=662;l=.46}
 if(left&&x>157&&y>646){tv=min(tv,646);l=.75}
 return px(x,y,d,tu,max(285.6,tv),l)})
 }
 street([[-100,381],[-75,365],[-55,372],[-24,379],[0,385],[16,388],[77,414],[88,414],[89,411],[110,414],[116,423],[157,431],[159,414],[168,406],[185,407],[199,415],[197,423],[213,425],[226,431],[238,438],[245,449],[287,465],[304,476],[304,493],[309,497],[305,503],[305,518],[317,516],[327,520]],[[-102,24],[-8,26.8],[70,32],[161,40.5],[206,46.8],[245,53],[305,67],[326,71]],[[-104,694],[29,670],[150,664],[210,654],[309,643]],true)
 street([[910,480],[928,478],[936,470],[947,470],[952,480],[957,459],[1030,401],[1030,393],[1116,315],[1117,289],[1127,282],[1131,286],[1131,302],[1195,249],[1195,216],[1173,210],[1208,143],[1216,105],[1240,99],[1240,83],[1261,65]],[[910,71],[949,65.8],[1030,50],[1135,39],[1196,32.7],[1264,31.6]],[[910,661],[968,658],[1030,668],[1130,683],[1196,702],[1261,709]],false)
 // Side street lights and headlamps are in their capture positions.
 for(let [x,y,d,w,h] of [[1047,681,31.8,23,13],[1085,669,34.8,21,12],[90,674,29.2,34,12]]){
 lathe('wide',[[y-h,x-w*.56,x+w*.39,.66],[y-h*.68,x-w*.76,x+w*.62,.82],[y-3,x-w,x+w*.9,.95],[y+5,x-w,x+w,.97],[y+h,x-w*.85,x+w*.91,.87]],d,.63,24);
 let xx=X(x,d),yy=Y(y+h-3,d);grid('wide',18,1,(t,b)=>wv(xx+w*d/F*.86*sin(t*TWO),mix(yy,streetHeight(xx,d)-.25,b),d+.89*cos(t*TWO),64+sin(t*TWO)*6,757+7*b,.58))}
 // Cafe tables follow the edge of the square. Canopies, supports and seats have independent depths.
 let canopy=[[-174,581,642,10.9],[-153,586,639,11.2],[-105,599,639,11.6],[-72,596,638,12],[-61,593,638,12.2],[2,595,639,12.5],[71,611,640,13.2],[82,605,642,14],[107,606,641,14.6],[133,614,642,15.3],[149,615,637,16.3],[175,626,635,17.6]]
 grid('wide',canopy.length-1,2,(t,r,i,j)=>{
 let [u,v,b,d]=canopy[i],z=j===0?d+1.42:d
 return px(u,j==0?v:j==1?b-12:b,z)})
 for(let [a,b,depth] of [[-154,-149,11.1],[-61,-53,12.6],[28,32,13.3],[94,98,15.5],[135,138,16.6],[155,158,17.6]]){
 grid('wide',1,1,(t,f)=>px(mix(a,b,t),mix(631,719,f),depth))}
 let table=[[-174,676,808,11.1],[-156,677,804,11.3],[-95,691,800,11.8],[-52,698,798,12.1],[0,702,790,12.8],[50,701,781,14.35],[110,704,765,16.7],[145,701,760,17.7],[180,697,753,19.6],[205,701,743,22.5]]
 grid('wide',table.length-1,2,(t,r,i,j)=>{let [u,v,b,d]=table[i];return px(u,j==0?v:j==1?v+6:groundV(d)+2,j==0?d+.29:d,u,mix(v,b,j==0?0:j==1?.14:1))})
 for(let [a,b,c,d] of [[-174,10.9,-10.25,10.7],[205,22.5,-11,22.7]]){
 let xa=X(a,b)
 grid('wide',6,1,(t,r)=>wv(mix(xa,c,t),mix(ground(b)+1.25,ground(b)-.04,r),mix(b,d,t),mix(82,164,t),mix(704,772,r),.77))
 grid('wide',6,1,(t,r)=>wv(mix(xa,c,t),ground(b)+1.25,mix(b,d-1,r),mix(82,164,t),709+r*4,.71))}
 grid('wide',3,2,(t,r)=>wv(mix(X(-174,10.9),-10.25,t),mix(.65,-.06,r),10.9+t*.4,mix(-171,-74,t),mix(587,639,r),.91))
 grid('wide',5,1,(t,r)=>wv(mix(X(-174,10.9),-10.25,t),.63+r*.17,mix(10.9,13.67,r),mix(-171,-74,t),mix(590,609,r),.76))
 for(let x of [-10.19,-9.45,-8.36]){
 grid('wide',8,1,(t,r)=>wv(x+.04*cos(t*TWO),mix(ground(11),.65,r),11+.04*sin(t*TWO),27+t*4,641+r*50,.47))}
}

const mirrorCam=new T.PerspectiveCamera(),reflectionSize=new T.Vector2()
const mirrorTarget=new T.WebGLRenderTarget(768,480,{minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true})
function reflect(){
 const floor=scene.userData.surface
 if(!floor)return
 let n=new T.Vector3(0,1,-slope).normalize(),v=new T.Vector3(),e=eye/Math.sqrt(1+slope*slope)
 let r=new T.Matrix4().set(1,0,0,0,0,1-2*n.y*n.y,-2*n.y*n.z,-2*e*n.y,0,-2*n.z*n.y,1-2*n.z*n.z,-2*e*n.z,0,0,0,1)
 mirrorCam.matrixAutoUpdate=false;mirrorCam.matrixWorldAutoUpdate=false
 mirrorCam.projectionMatrix.copy(camera.projectionMatrix)
 mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
 mirrorCam.matrixWorld.copy(r).multiply(camera.matrixWorld)
 mirrorCam.matrixWorldInverse.copy(mirrorCam.matrixWorld).invert()
 floor.visible=false
 let rain=scene.userData.rain,visible=rain.visible;rain.visible=false
 renderer.setRenderTarget(mirrorTarget);renderer.render(scene,mirrorCam);renderer.setRenderTarget(null)
 renderer.getDrawingBufferSize(reflectionSize)
 floor.visible=true;rain.visible=visible
}
function environment(){
 let sharedVert=`varying vec3 w; void main(){w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
 const sky=new T.Mesh(new T.SphereGeometry(240,36,20),new T.ShaderMaterial({
 vertexShader:sharedVert,uniforms:{sky:{value:tex.print}},side:T.DoubleSide,depthWrite:false,
 fragmentShader:`uniform sampler2D sky;varying vec3 w;
 vec3 sampleP(vec2 st){return textureLod(sky,vec2(st.x,1.-st.y),1.85).rgb;}
 void main(){
 vec3 r=normalize(w-cameraPosition);
 vec2 st=(r.xy/max(.001,-r.z)*vec2(955.,-955.)+vec2(544.,636.))/vec2(1240.,826.77);
 float h=clamp(r.y,0.,1.);
 vec2 uv=vec2(.29+.277*sin(4.1*r.x-2.89*r.z+.91*sin(r.y*8.)),.172+.08*cos(4.1*r.z-3.*r.y+1.+sin(6.*r.x)));
 vec3 bg=textureLod(sky,vec2(uv.x,1.-uv.y),4.8).rgb*vec3(.85,.77,.84);
 bg=mix(bg,vec3(.029,.090,.22),smoothstep(.43,.96,h));
 float sy=clamp(st.y,0.,.462);
 float sx=clamp(st.x,.025,.929);
 sx=max(sx,.095*smoothstep(.236,.34,sy));
 if(sx>.618&&sx<.675){
 float t=smoothstep(.618,.675,sx);
 sx=mix(.617,.675,step(.5,t));}
 float cap=.258+.137*smoothstep(.15,.29,abs(sx-.48));
 cap=min(cap,.27+.12*(1.-smoothstep(.813,.921,sx)));
 vec2 c=vec2(sx,min(cap,sy));
 if(st.y>cap)c.y=cap-.074*smoothstep(cap,cap+.16,st.y);
 vec3 col=sampleP(c);
 float boundary=smoothstep(.90,.945,st.x)+1.-smoothstep(.012,.084,st.x)+smoothstep(cap-.012,cap+.04,st.y)+1.-smoothstep(-.016,.007,st.y);
 col=mix(col,textureLod(sky,vec2(c.x,1.-c.y),4.7).rgb,clamp(boundary,0.,1.));
 if(st.x>.61&&st.x<.68){
 vec3 repl=mix(sampleP(vec2(.610,c.y)),sampleP(vec2(.68,c.y)),smoothstep(.610,.68,st.x));
 col=mix(col,repl,smoothstep(.61,.623,st.x)*(1.-smoothstep(.665,.68,st.x)));}
 float m=smoothstep(-.122,.05,st.x)*(1.-smoothstep(.945,1.12,st.x))*smoothstep(-.16,.006,st.y)*(1.-smoothstep(cap+.04,cap+.27,st.y))*step(r.z,-.001);
 col=mix(bg,col,m);
 
 
 gl_FragColor=vec4(col,1.);}`}))
 sky.renderOrder=-1;scene.add(sky)
 let g=new T.PlaneGeometry(160,170,178,182);g.rotateX(-Math.PI/2)
 let a=g.getAttribute('position')
 for(let i=0;i<a.count;i++)a.setY(i,streetHeight(a.getX(i),-a.getZ(i)))
 const floor=new T.Mesh(g,new T.ShaderMaterial({uniforms:{mirror:{value:mirrorTarget.texture},resolution:{value:reflectionSize},ext:{value:tex.wide},stone:{value:tex.basalt},cobbles:{value:tex.stones},tm:time,raining:{value:0}},
 vertexShader:sharedVert,
 fragmentShader:`varying vec3 w;uniform sampler2D ext,stone,cobbles,mirror;uniform vec2 resolution;uniform float tm,raining;
 float sq(float x){return x*x;}
 float spec(vec3 light,vec3 v,vec3 n,float width){
 vec3 L=light-w;
 float dist=max(1.,length(L));
 vec3 H=normalize(v+L/dist);
 float a=max(0.,dot(H,n));
 float f=max(0.,1.-a*a);
 return (1./sq(1.+f/width))*min(1.,17./dist);}
 void main(){
 vec2 p=vec2(w.x,-w.z);vec3 view=normalize(cameraPosition-w);
 vec2 st=vec2(544.,636.)+vec2(p.x,-w.y)*955./max(p.y,.01);
 vec2 uv=p/2.13;
 vec2 big=p/4.38;
 vec3 wet=texture2D(cobbles,big).rgb;
 float h=texture2D(stone,uv).r;
 float alt=texture2D(stone,uv+vec2(.002,.001)).r;
 float adj=texture2D(stone,uv+vec2(-.001,.002)).r;
 float g=texture2D(stone,p*.081).r;
 float gloss=clamp((h-.082)*3.7,0.,1.);
 float rip=raining*.017*sin(19.*p.x+tm*10.)*cos(p.y*35.-tm*5.);
 vec3 n=normalize(vec3(clamp((h-alt)*1.45,-.4,.4)+rip,1.,clamp((adj-h)*1.2-.044,-.4,.4)));
 
 vec3 diffuse=(vec3(.056,.045,.049)+wet*.43)*(.42+h*1.66+g*.53);
 float dark=1.-.34*(1.-smoothstep(6.4,9.0,length(p-vec2(5.51,20.48))));
 dark*=.57+.43*smoothstep(0.,3.,min(min(21.2-p.x,10.3+p.x),p.y+13.5));
 diffuse*=dark;
 vec3 warm=vec3(1.,.62,.36),cold=vec3(.74,.8,1.);
 float lamps=spec(vec3(-9.,4.2,-15.6),view,n,.026)*.52
 +spec(vec3(-16.,2.8,-31.),view,n,.019)*.58
 +spec(vec3(21.,4.2,-32.),view,n,.021)*.47
 +spec(vec3(20.,4.,-1.2),view,n,.022)*.39
 +spec(vec3(-.8,6.,13.),view,n,.031)*.55
 +spec(vec3(16.,4.1,12.8),view,n,.026)*.47;
 
 float pool=exp(-.02*dot(p-vec2(-.35,-12.8),p-vec2(-.35,-12.8)))+exp(-.032*dot(p-vec2(20.,-.4),p-vec2(20.,-.4)))+exp(-.036*dot(p-vec2(-10.,11.),p-vec2(-10.,11.)));
 lamps+=spec(vec3(-.35,6.46,13.),view,n,.048)*1.15+spec(vec3(20.8,5.06,.38),view,n,.052)*.86+spec(vec3(10.75,5.35,12.7),view,n,.048)*.63;
 lamps+=pool*.107+spec(vec3(-10.,4.,-12.),view,n,.039)*.83;
 // The side lane falls out of the original photograph. Use the lamp
 // positions on its walls for local reflections on the rain-wet paving.
 if(p.x < -5.){
  float lane=smoothstep(5.,15.,-p.x)*smoothstep(14.,19.,p.y)*(1.-smoothstep(24.,29.,p.y));
  lamps+=.64*spec(vec3(-14.48,2.33,-18.42),view,n,.025)*smoothstep(5.,12.,-p.x);
  lamps+=lane*(.68*spec(vec3(-25.31,3.3,-23.93),view,n,.022)
       +.43*spec(vec3(-33.83,4.47,-23.66),view,n,.017)
       +.12*exp(-.082*dot(p-vec2(-24.9,22.7),p-vec2(-24.9,22.7))));
 }
 float moon=spec(vec3(5.5,1.8,-20.5),view,n,.024)*.46;
 moon+=spec(vec3(14.6,-.65,-30.),view,n,.012)*.41;
 float sheen=spec(vec3(-3.,6.,-52.),view,n,.085)*.22+spec(vec3(12.,5.,-52.),view,n,.09)*.2;
 float wetness=gloss*(.75+1.5*max(0.,g-.23));
 
 float sideLight=exp(-.11*dot(p-vec2(16.8,30.),p-vec2(16.8,30.)))+.45*exp(-.12*dot(p-vec2(-13.8,28.),p-vec2(-13.8,28.)));
 float car=exp(-1.4*sq(p.x-16.47))*.8*exp(-.16*abs(p.y-29.));
 float contact=exp(-sq(p.x-16.7)*.53-sq(p.y-31.8)*.54)+exp(-sq(p.x-19.7)*.7-sq(p.y-34.8)*.45)+exp(-sq(p.x+13.8)*.42-sq(p.y-29.2)*.56);
 diffuse*=1.-.63*contact;
 moon+=min(1.,.58*sideLight+.62*car);
 vec3 reflected=(warm*lamps+cold*moon+vec3(1.,.79,.61)*sheen)*wetness;
 vec2 screen=gl_FragCoord.xy/resolution;
 float edge=smoothstep(0.,.09,min(min(screen.x,1.-screen.x),min(screen.y,1.-screen.y)));
 vec2 offset=vec2(n.x*.17,(n.z+.044)*.29)+(vec2(h,g)-.25)*.055;
 vec3 mir=textureLod(mirror,clamp(screen+offset,.003,.997),1.45+1.5*(1.-gloss)).rgb;
 float fr=pow(1.-clamp(dot(n,view),0.,1.),1.7);
 reflected+=mir*mir*(.105+fr*.46)*edge*wetness;
 vec3 col=diffuse+reflected+vec3(.013,.022,.046)*pow(1.-max(0.,view.y),3.)*gloss;
 float mask=smoothstep(-173.,-126.,st.x)*(1.-smoothstep(1220.,1257.,st.x))*(1.-smoothstep(871.,976.,st.y))*smoothstep(1.,2.,p.y);
 float limit=709.+smoothstep(392.,510.,st.x)*70.-smoothstep(1160.,1340.,st.x)*15.;
 if(st.x<246.)limit=713.+(1.-smoothstep(0.,231.,st.x))*93.;
 if(st.x>914.&&st.x<1002.)limit+=16.*(1.-smoothstep(0.,46.,abs(st.x-961.)));
 mask*=smoothstep(limit-2.,limit+6.,st.y);
 
 float leftRoad=smoothstep(-17.,10.,st.x)*(1.-smoothstep(137.,162.,st.x))*smoothstep(683.,692.,st.y)*(1.-smoothstep(705.,720.,st.y));
 float rightRoad=smoothstep(1023.,1037.,st.x)*(1.-smoothstep(1123.,1160.,st.x))*smoothstep(695.,701.,st.y)*(1.-smoothstep(713.,718.,st.y));
 mask=max(mask,max(leftRoad,rightRoad)*smoothstep(14.,20.,p.y)*smoothstep(-145.,-102.,st.x));
 vec3 actual=texture2D(ext,vec2((st.x+174.)/1450.,1.-st.y/980.)).rgb;
 float close=1.-smoothstep(2.8,7.7,length(p-vec2(cameraPosition.x,-cameraPosition.z)));
 mask*=1.-.68*close;
 float move=smoothstep(.6,8.,length(cameraPosition.xz));
 actual*=1.+close*(h-.25)*.8;
 gl_FragColor=vec4(mix(col,actual+move*reflected*.24,mask),1.);
 }`}))
 scene.add(floor)
 scene.userData.surface=floor
}
function makeRain(){
 let lines=[],seed=973
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<3600;i++){
 let x=rand()*26-13,y=rand()*12,z=rand()*26-13
 lines.push(x,y,z,x+.013,y-.11-rand()*.09,z)}
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(lines,3))
 const rain=new T.LineSegments(geom,new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 uniforms:{tm:time},vertexShader:`uniform float tm;varying float alpha;
 void main(){vec3 p=position;vec3 o=cameraPosition;
 p.xz=mod(p.xz-o.xz+vec2(tm*.45,0.)+13.,26.)-13.;
 p.y=mod(p.y-tm*6.,12.)-2.;
 float r=length(p);
 alpha=.124*smoothstep(.6,2.,r)*(1.-smoothstep(5.,12.,r))*smoothstep(-1.5,-.4,p.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(p+o,1.);}`,
 fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.75,.81,.93,alpha);}`}))
 rain.frustumCulled=false;rain.visible=false;scene.add(rain);scene.userData.rain=rain
}


const coarse=matchMedia('(pointer: coarse)').matches,keys=new Set(),info=$('info'),hint=$('hint')
const originalPose=()=>({x:0,d:0,yaw:0,pitch:0,zoom:1})
let state=originalPose(),walking=false,entrance=null,go=null
let stick=[0,0],drag=null,joy=null,vel=[0,0],lastTap=null,hintTimer,clean=false,frame=0,dtAvg=0,prevDraw=0,walkStart=0,clock=0,quality=1,dirty=1,mp=0
let vw=innerWidth,vh=innerHeight,density=1
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const tip=$('orientation')
let portrait=false,dismissed=false,tipTimer,hideTimer
function hideTip(){
 clearTimeout(tipTimer);tip.classList.add('closing')
 hideTimer=setTimeout(()=>{tip.hidden=true},360)
}
function checkOrientation(){
 const next=vh>vw
 if(!ready||entrance||next===portrait)return
 portrait=next
 clearTimeout(tipTimer);clearTimeout(hideTimer)
 if(!portrait||dismissed){tip.hidden=true;return}
 tip.classList.remove('closing');tip.hidden=false
 tipTimer=setTimeout(hideTip,8500)
}
$('dismiss').onclick=()=>{dismissed=true;hideTip()}

// Keep the museum timing while crossing eight metres of the piazza. The dolly offsets only the rendered camera,
// leaving the visitor's movement and look controls live during the reveal.
function finishEntrance(){
 entrance=null
 body.classList.remove('arriving')
 dirty=3
 checkOrientation()
}
function stepEntrance(now){
 if(!entrance)return
 entrance.start??=now
 const t=clamp((now-entrance.start)/1650)
 if(t>=1){finishEntrance();return}
 entrance.remaining=t<.9?1-t*t/.9:10*(1-t)**2
 dirty=2
}
function lens(){
 const s=clamp(vw/vh,.7,2.05)
 let scale=vh/FH*min(1,1.86/s)*mix(.74,1,sm(.53,1.40,s))
 if(vw/vh>2.05)scale*=min(1.26,Math.sqrt(vw/vh/2.05))
 return {scale,center:mix(659,620,sm(.55,1.27,s))}
}
function cameraSetup(remaining=0){
 let {x,d,yaw,pitch,zoom}=state
 d-=8*remaining
 zoom*=1-.19*remaining
 camera.position.set(x,streetHeight(x,d)+eye,-d);camera.rotation.set(pitch,-yaw,0,'YXZ')
 const {scale,center}=lens(),f=F*scale*zoom
 let o=vw*.5-(center-CX)*f/F,top=vh*.5+(CY-FH/2)*f/F
 const q=.047/f
 camera.projectionMatrix.makePerspective(-o*q,(vw-o)*q,top*q,(top-vh)*q,.047,330)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix);camera.projectionMatrixInverse.invert()
 camera.updateMatrixWorld()
}
function size(){
 vw=innerWidth;vh=innerHeight
 checkOrientation()
 let maxpix=coarse?2120000:4160000
 density=min(devicePixelRatio,coarse?1.85:2,sqrt(maxpix/(vw*vh)))*quality
 renderer?.setSize(Math.round(vw*density),Math.round(vh*density),false)
 dirty=3;cameraSetup(entrance?.remaining)
}
function message(s,ms=3900){
 clearTimeout(hintTimer);hint.textContent=s;hint.classList.toggle('visible',!!s)
 hintTimer=setTimeout(()=>hint.classList.remove('visible'),ms)}
function toggleClean(val=!clean){clean=val;body.classList.toggle('clean',val);message('')}
const keycaps=Array.from($('instructions').querySelectorAll('kbd'))
function showKeys(){
 for(const cap of keycaps){
 const k=cap.textContent
 cap.classList.toggle('pressed',k==='Shift'?(keys.has('ShiftLeft')||keys.has('ShiftRight')):keys.has('Key'+k))
 }}
function clearMotion(){keys.clear();showKeys();vel=[0,0];stick=[0,0];joy=null;drag=null;lastTap=null;go=null;$('knob').style.transform='';dirty=2}
function interrupt(){go=null;message('');dirty=2}
function enter(initial=false){
 if(failed){showError();return}
 if(!ready){want='walk';return}
 if(walking)return
 clearMotion();toggleClean(false);walking=true;state=originalPose()
 entrance=initial&&!reduced?{start:null,remaining:1}:null
 body.classList.toggle('arriving',!!entrance)
 body.classList.add('walk')
 size();draw();walkStart=performance.now();prevDraw=0
 can.focus({preventScroll:true})
}
function home(){
 if(info.open)info.close()
 if(ready&&scene.userData.rain.visible)rain()
 want=false;walking=false;clearMotion();toggleClean(false);state=originalPose()
 body.classList.remove('walk','opening')
 finishEntrance()
 $('dist').textContent='Camera position'
 if(ready)draw()
}
function navigate(dx,dz){
 let x=clamp(state.x+dx,-7.5,16.2),z=clamp(state.d+dz,-8.5,42.4)
 x=max(x,-7.5+2.38*sm(4.8,9.7,z)*(1-sm(23.4,27.4,z)))
 let a=x-FX,b=z-D,r=hypot(a,b)
 let minDist=max(8.66, min(9.96,7.16*r/max(.001,abs(a),abs(b))))
 if(r<minDist){x=FX+a*minDist/r;z=D+b*minDist/r}
 x=clamp(x,-7.5,16.2);z=clamp(z,-8.5,42.4)
 x=min(x,16.2-3.2*sm(25.6,29.1,z)*(1-sm(35.6,40,z)))
 let delta=hypot(state.x-x,state.d-z)
 state.x=x;state.d=z;dirty=2
 return delta
}
const walkPace=1.4
function step(dt){
 let key=(s)=>keys.has(s)?1:0
 let dx=key('KeyD')-key('KeyA')+key('ArrowRight')-key('ArrowLeft')+stick[0]
 let dz=key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown')-stick[1]
 let len=max(1,hypot(dx,dz)),speed=(key('ShiftLeft')||key('ShiftRight'))?4.75:2.02*walkPace
 let c=cos(state.yaw),s=sin(state.yaw),vx=speed*(c*dx+s*dz)/len,vz=speed*(c*dz-s*dx)/len
 if(go){
 let a=go[0]-state.x,b=go[1]-state.d,r=hypot(a,b)
 if(r<.12){go=null}
 else{let rate=2.75*walkPace*min(1,r);vx=rate*a/r;vz=rate*b/r}}
 let f=1-Math.exp(-dt*12)
 vel=[mix(vel[0],vx,f),mix(vel[1],vz,f)]
 if(hypot(...vel)>.003){let step=navigate(vel[0]*dt,vel[1]*dt);if(go&&step<dt*.06)go=null}
 let turn=key('KeyE')-key('KeyQ'),up=key('PageUp')-key('PageDown')
 if(turn||up){state.yaw+=turn*dt*1.16;state.pitch=clamp(state.pitch+up*dt,-1.54,1.03);dirty=2}
}
function draw(){
 cameraSetup(entrance?.remaining)
 if(dirty>0)reflect();renderer.render(scene,camera);dirty--
 const distance=hypot(state.x,state.d)
 let text=distance<.06?'Camera position':distance.toFixed(1)+' m from camera'
 if($('dist').textContent!==text)$('dist').textContent=text
}
function animate(t){
 frame=requestAnimationFrame(animate)
 let dt=clamp((t-clock)*.001,0,.06);clock=t
 if(!ready||!walking||info.open||document.hidden)return
 stepEntrance(t);step(dt);time.value+=dt
 let moving=dirty>0||scene.userData.rain.visible
 if(!moving&&t-prevDraw<95)return
 if(moving&&t>walkStart+1800&&dt>0){
 dtAvg=mix(dtAvg||dt,dt,.045)
 if(dtAvg>.027&&quality>.68&&t-mp>3500){mp=t;quality*=.88;size();dtAvg=.018}}
 prevDraw=t;draw()
}
function target(x,y){
 if(!walking)return
 cameraSetup(entrance?.remaining)
 let dir=new T.Vector3(x/vw*2-1,1-y/vh*2,.3).unproject(camera).sub(camera.position).normalize()
 let angle=dir.y-slope*dir.z
 if(angle>-.035){message('Choose a spot on the paving.',1900);return}
 let u=min(35,-eye/angle)
 interrupt();go=[camera.position.x+dir.x*u,-camera.position.z-dir.z*u]
}
function joyMove(e){
 let b=$('joy').getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
 let r=max(hypot(x,y),b.width*.32);stick=[x/r,y/r]
 $('knob').style.transform='translate('+stick[0]*b.width*.32+'px,'+stick[1]*b.width*.32+'px)'}
$('joy').onpointerdown=e=>{interrupt();joy=e.pointerId;$('joy').setPointerCapture(joy);joyMove(e)}
$('joy').onpointermove=e=>{if(e.pointerId===joy)joyMove(e)}
$('joy').onpointerup=$('joy').onpointercancel=$('joy').onlostpointercapture=e=>{if(e.pointerId===joy){stick=[0,0];joy=null;$('knob').style.transform=''}}
can.onpointerdown=e=>{
 if(!walking||drag||e.button!==0)return
 can.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,touch:e.pointerType==='touch',moved:false}
}
can.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y
 // Match the museum's drag thresholds and rotation per CSS pixel.
 if(!drag.moved&&hypot(dx,dy)<(drag.touch?7:4))return
 drag.moved=true;lastTap=null
 if(go)interrupt()
 state.yaw+=dx*.004;state.pitch=clamp(state.pitch-dy*.002,-1.54,1.04)
 dirty=2;message('')
 drag.x=e.clientX;drag.y=e.clientY}
can.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 if(!drag.moved){
 if(clean){toggleClean(false);drag=null;return}
 if(lastTap&&performance.now()-lastTap.t<345&&hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<26){
 target(e.clientX,e.clientY);lastTap=null}
 else lastTap={t:performance.now(),x:e.clientX,y:e.clientY}}
 drag=null}
can.onpointercancel=can.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null}
can.onwheel=e=>{if(!walking||e.ctrlKey)return;e.preventDefault();interrupt();state.zoom=clamp(state.zoom*Math.exp(-e.deltaY*.0012),.8,1.6);dirty=3}
function rain(){
 if(!ready)return
 let r=scene.userData.rain;r.visible=!r.visible
 $('rain').setAttribute('aria-pressed',r.visible);scene.userData.surface.material.uniforms.raining.value=+r.visible;dirty=2}
async function full(){
 try{
 if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
 else {let el=document.documentElement
 await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)}
 }catch{message('Full screen is unavailable in this browser.',3200)}}
function help(){
 if(entrance)finishEntrance()
 clearMotion()
 if(info.open)info.close()
 else info.showModal()}
$('enter').onclick=()=>enter()
$('rain').onclick=()=>{rain();can.focus({preventScroll:true})};$('home').onclick=home;$('fs').onclick=full;$('help').onclick=help
$('clean').onclick=()=>toggleClean();$('close').onclick=help
info.onclick=e=>{if(e.target===info){let b=info.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)info.close()}}
document.addEventListener('fullscreenchange',()=>{body.classList.toggle('fullscreen',!!document.fullscreenElement);size()})
if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)$('fs').style.display='none'
window.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||info.open)return
 const name=e.code
 if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowLeft','ArrowRight','ArrowDown','PageUp','PageDown','ShiftLeft','ShiftRight'].includes(name)){
 if(name.startsWith('Shift')){keys.add(name);showKeys();return}
 e.preventDefault()
 if(!walking)enter()
 if(walking){interrupt();keys.add(name);showKeys()}return}
 if(e.repeat)return
 if(name==='KeyH')toggleClean()
 if(name==='KeyT'&&walking)rain()
 if(name==='KeyR')home()
 if(name==='KeyF')full()
 if(name==='Slash')help()
 if(name==='Escape'&&clean)toggleClean(false)
 if(name==='Enter'&&!walking&&e.target.tagName!=='BUTTON')enter()
})
window.addEventListener('keyup',e=>{if(keys.delete(e.code))showKeys()});window.addEventListener('blur',clearMotion)
window.addEventListener('resize',size)
function showError(){failed=true;home();$('notice').style.display='block';$('notice').textContent='The walk needs WebGL 2. Open this file in Safari or Chrome with hardware acceleration enabled.'}
$('cover').addEventListener('click',()=>{if(!walking)toggleClean()})
async function load(){
 try{
 want=true
 size()
 for(const image of document.querySelectorAll('img[data-map]')) image.src=window.walkTextures[image.dataset.map]
 $('wash').src=paper.src
 renderer=new T.WebGLRenderer({canvas:can,alpha:false,antialias:true,powerPreference:'high-performance'})
 renderer.setClearColor(0x101e32)
 let files=Array.from(document.querySelectorAll('img[data-map]'))
 await Promise.all(files.map(async im=>{
 await im.decode()
 let key=im.dataset.map,bitmap=im
 if(im===paper){bitmap=new Image();bitmap.src=im.src;await bitmap.decode()}
 if(coarse&&im.naturalWidth>2700){
 const tmp=document.createElement('canvas');tmp.width=2460;tmp.height=Math.round(im.naturalHeight*2460/im.naturalWidth)
 tmp.getContext('2d').drawImage(im,0,0,tmp.width,tmp.height);bitmap=tmp}
 let map=tex[key]=new T.Texture(bitmap);map.needsUpdate=true
 if(key==='basalt'||key==='stones'){map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.anisotropy=4}
 else map.anisotropy=coarse?2:4
 }))
 size();lettering();temple();fountain();streets();batch();environment();makeRain()
 ready=true
 can.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;showError()})
 can.addEventListener('webglcontextrestored',()=>{failed=false;$('notice').style.display='none';ready=true;home()})
 const pending=want;want=false
 if(pending)enter(pending===true)
 else draw()
 body.classList.add('loaded');body.classList.remove('opening')
 checkOrientation()
 frame=requestAnimationFrame(animate)
 }catch(e){if(MuseumVisit.embedded)throw e;console.error(e);showError()}
}
// Defer camera motion and texture decoding until the room has faded out.
// Opening this scene directly still plays the original arrival animation.
MuseumVisit.connect(load)
window.addEventListener('pagehide', () => {
 if (!MuseumVisit.embedded) return
 cancelAnimationFrame(frame)
 renderer?.dispose()
}, {once:true})
})();

