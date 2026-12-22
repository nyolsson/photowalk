// Two distinct shorelines. The stepping rock and low saddle in IMG_2440
// belong to the smaller island. IMG_7393 looks past it to the mainland.
'use strict';
window.makeHeadland=async function({T,grid,shader,sample,line,survey,ground,tex,mobile,contour}){
  const {sin,cos,PI,abs,floor,max,min,exp,round}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)};
  const bump=(x,y)=>exp(-(x*x+y*y));
  const contacts=[],stones=[],waterline=[];
  let seed=2443;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const field=Float32Array.from({length:65536},()=>rand()-.5);
  function noise(x,y){
    const i=floor(x),j=floor(y);
    const a=(i&255)+256*(j&255),b=((i+1)&255)+256*(j&255);
    return mix(mix(field[a],field[b],x-i),mix(field[(a+256)&65535],field[(b+256)&65535],x-i),y-j);
  }
  const material=(name,island)=>shader(window.keyholeWash+`
    uniform sampler2D ${name},stone,joint;
    varying vec3 slope;
    void main(){
      vec3 N=normalize(slope);
      vec3 V=normalize(cameraPosition-P);
      if(dot(V,N)<0.)N=-N;
      vec3 plate=texture2D(${name},st).rgb;
      vec3 w=pow(abs(N),vec3(3.));w/=max(.01,w.x+w.y+w.z);
      vec3 q=P*vec3(.113,-.134,.11);
      vec3 flakes=texture2D(joint,q.zy).rgb*w.x+texture2D(joint,q.xz).rgb*w.y+
        texture2D(joint,q.xy).rgb*w.z;
      float glancing=1.-sat(dot(N,V));
      float seam=smoothstep(.55,.96,glancing);
      float sky=sat(.52+.49*N.y);
      float warm=sat(dot(N,normalize(vec3(.29,.17,-1.))));
      float blue=smoothstep(.032,.14,plate.b-plate.r)*smoothstep(.54,.76,plate.b);
      plate=mix(plate,flakes*.79,blue);
      vec3 c=plate*vec3(${island?' .83,.735,.77':' .91,.822,.89'});
      c*=.85+.175*sky+.087*warm;
      c+=vec3(.026,.016,.032)+(.082+.19*seam)*(flakes-.31);
      c*=.76+.24*smoothstep(.05,1.37,P.y);
      c+=vec3(.058,.021,.008)*warm*(.23+.69*sky);
      float haze=.036+.089*smoothstep(25.,88.,length(cameraPosition-P));
      c=mix(c,vec3(.90,.608,.61),haze);
      gl_FragColor=vec4(washOverRock(c),1.);
    }`,`varying vec3 slope;
    void main(){
      P=position;st=uv;slope=-normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`);
  // Measure contact directly on the triangle strips. Foam follows the
  // submerged returns even when seen obliquely from the end of the beach.
  function waterEdge(g,n,m){
    const p=g.attributes.position;
    for(let i=0;i<=n;i+=mobile?2:3){
      for(let j=1;j<=m;j++){
        const k=i+(n+1)*j,a=k-n-1;
        if(p.getY(k)>0||p.getY(a)<=0)continue;
        const t=p.getY(a)/(p.getY(a)-p.getY(k));
        const x=mix(p.getX(a),p.getX(k),t),d=-mix(p.getZ(a),p.getZ(k),t);
        if(ground(x,d)<.05)waterline.push([x,0,d]);
        contacts.push([x,d,.86]);
        break;
      }
    }
  }
  const stack=[[0,52],[.042,47.3],[.116,43.7],[.166,44.3],[.24,42.7],[.32,40.6],
    [.37,41.5],[.428,43.5],[.504,46.5],[.547,45.4],[.598,46.3],[.674,45.8],
    [.738,43.2],[.781,42.9],[.822,44.4],[.849,46.7],[.909,47.6],[.956,50.3],[1,54]];
  const bank=[[0,72],[.137,62],[.212,58],[.304,55],[.361,58],[.438,54],
    [.51,51.7],[.592,55.6],[.674,56.3],[.732,58.1],[.812,59.7],[.92,64.1],[1,69]];
  const west=material('west',true),point=material('point',false);
  async function build(island){
    const {top,relief}=contour(island?tex.west:tex.point);
    const n=mobile?351:572,m=mobile?88:132;
    const wall=(await grid(n,m,(s,t)=>{
      const u=.001+.998*s;
      const a=(island?mix(-73.8,-31.38,s):mix(-148.7,-88.1,s))*PI/180;
      const b=island?.951:.968;
      const cap=island?smooth(s/.019)*smooth((1-s)/.054):smooth(s/.319)*smooth((1-s)/.047);
      const v=b-(b-top(u))*cap*(1-t);
      // Retain the profile traced from the iPhone panorama including the
      // asymmetric right-hand descent toward the narrow slot of sea.
      let crest=(b-top(u))*(island?14.4:18.5);
      if(island){
        const measured=(312.8-sample(survey.head,1600*(s-.249)*1.17))*.047;
        crest=mix(crest,measured,.51*smooth((s-.226)/.08)*smooth((.973-s)/.11));
      }
      const y=mix(crest*cap,-1.83,t);
      const q=(island?34:53)*s;
      const f=q+.27*y+.62*noise(q*.35,y*.17);
      const grain=.16*noise(q*2.8,y*3.32)+.35*noise(f*1.18,y*.92);
      // Shape the big projecting blocks around the texture landmarks.
      // Their creases run obliquely back to a second wall, several metres
      // beyond their lips. The beach is visible between the lower points.
      const rib=island?
        3.65*bump((s-.819+.126*(v-.4))/.06,(v-.68)/.27)
        +1.78*bump((s-.186+.18*(v-.6))/.092,(v-.8)/.22)
        +1.51*bump((s-.337+.114*(v-.7))/.037,(v-.72)/.28)
        -1.87*bump((s-.575)/.12,(v-.56)/.31):
        4.8*bump((s-.292+.03*(v-.43))/.052,(v-.424)/.148)
        +5.55*bump((s-.495+.13*(v-.63))/.088,(v-.797)/.264)
        +3.8*bump((s-.424+.19*(v-.42))/.042,(v-.535)/.163)
        +2.86*bump((s-.154)/.053,(v-.696)/.19)
        -2.94*bump((s-.348)/.054,(v-.61)/.21);
      const r=line(island?stack:bank,s)+y*(island?.38:.57)+(island?0:12*smooth(1.-s/.294))+
        1.44*noise(f*.31,y*.22)+grain-relief(u,v)*1.08-rib;
      const x=r*sin(a),d=r*cos(a);
      const bed=island?0:max(0,ground(x,d));
      return [x,y+bed,d,u,v];
    },island?west:point)).geometry;
    wall.computeVertexNormals();waterEdge(wall,n,m);
  }
  await build(true);
  await build(false);

  // A separate, lower layer beyond each gap, including the distant
  // pinnacle seen from the water in IMG_2445 and _R5_5371.
  const reefStone=material('stack',true);
  const {top:crest,relief:reefRelief}=contour(tex.stack);
  async function reef(start,end,radius,scale,lo,hi){
    // Each outcrop has its own exposed section of tilted bedding. Preserve
    // the irregular skyline all the way to the water on both shoulders.
    const n=mobile?108:203,m=mobile?16:31;
    const geo=(await grid(n,m,(s,t)=>{
      const u=mix(lo,hi,s),lip=crest(u),v=mix(lip,.967,t);
      const a=mix(start,end,s)*PI/180,q=s*(end-start)*2.04;
      const taper=smooth(s/.093)*smooth((1-s)/.13);
      const rock=reefRelief(u,v);
      const peak=(.976-lip)*scale+.83*noise(.79*q,7)+.33*noise(4.21*q,1);
      const y=mix(peak*taper-.107,-.95,t);
      const seam=q+.31*y+1.06*noise(q*.34,y*.19);
      const r=radius+.67*y+2.06*noise(seam*.28,y*.19)+.74*noise(seam*.95,y*.92)-.9*rock;
      return [r*sin(a),y,r*cos(a),u,v];
    },reefStone)).geometry;
    geo.computeVertexNormals();
  }
  await reef(-91.5,-85.46,122,5.25,.646,.028);
  await reef(-85.95,-84.12,127,1.42,.992,.694);
  await reef(-82.15,-75.19,126,4.23,.189,.999);
  await reef(-40.6,-28.2,117,7.69,.053,.992);
  // A few exposed shelves and a meandering strand of rounded stones.
  for(const [a,r,w,h] of [[-72,45,1.29,.64],[-70,46,2.1,1.37],[-66.2,42,.81,.37],
    [-59,40,1.69,.64],[-52,41,1.84,.39],[-41,39,1.39,.67],[-35,45,1.39,.91],
    [-34.1,46,1.8,1.37],[-33,47,1.13,.61],[-89.2,58,1.51,.69]]){
    stones.push([r*sin(a*PI/180),r*cos(a*PI/180),w,h,true]);
  }
  // Fans below the outer point, then small isolated groups on the sand.
  // Varied aspect and burial keep the strand from reading as a footpath.
  for(const [cx,cd,count,size,length,depth] of [
    [-34,-14,26,1.03,6.6,3.5],[-31,-7.1,28,.91,6.1,3.4],
    [-25.2,-9.9,18,.83,3.9,3.5],[-26.5,-4.7,12,.47,2.8,1.8],
    [-20,-7.8,23,.58,3.9,2.65],[-18,-2.6,8,.36,1.83,1.47],
    [-12.7,-5.7,7,.39,1.43,1.41],[-10.9,-1.67,4,.18,.7,.54]]){
    const axis=rand()*1.46-.56,ca=cos(axis),sa=sin(axis);
    for(let i=0;i<count;i++){
      const a=rand()*PI*2,dist=rand()**.66;
      const u=length*dist*cos(a),v=depth*dist*sin(a);
      const x=cx+ca*u-sa*v,d=cd+sa*u+ca*v;
      const w=size*(.075+.91*rand()**1.87)*(1.14-.38*dist);
      const h=w*(.32+.94*rand()**1.29);
      if(ground(x,d)>.079)stones.push([x,d,w,h,true]);
    }
  }
  return {stones,contacts,waterline};
};
