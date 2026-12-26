// Via dei Fori Imperiali on the way back. Frame 0877 looks straight up
// the avenue. Trajan's Markets around the bend come from the 0873 DNG.
window.romeVia = function romeVia(T,street,ground,refresh) {
  'use strict';
  const map = new T.TextureLoader().load(window.RomeViaMap,() => refresh?.());
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const bank = new T.TextureLoader().load(window.RomeStreet.ridge,() => refresh?.());
  bank.colorSpace = T.SRGBColorSpace;
  const group = new T.Group();
  group.name = 'Via dei Fori Imperiali';
  street.add(group);

  // Lay out the receding trees and buildings in film coordinates. Keep the
  // skyline cutouts independent so visitors see parallax through the gaps.
  const xyz=[], uv=[], margin=[], indices=[];
  // Work on the same 1600-wide film for both sides of the avenue.
  // The 70 mm frame has a focal length of ~3111 px on this grid.
  const focal=1600*70/36, horizon=520;
  function elevation(z,offsetX,offsetY,points,bottom,monument=false) {
    let first = true;
    const left=points[0][0], right=points[points.length-1][0];
    for (const [x,top,relief=0] of points) {
      const n=xyz.length/3, depth=z+relief;
      // The pavilion uses a tighter 2048 px square starting at x=896
      // on the 8192 px original, traced on a 768 px working grid.
      const scale=monument ? 304/768 : 1;
      const film=monument ? 1600/3072 : 1;
      const unit=depth/focal*film;
      const centre=monument ? 1200 : 800;
      for(const y of [top,bottom,(horizon+22)/film]) {
        xyz.push((centre-x)*unit,ground(0)+1.6+(horizon/film-y)*unit,depth);
        uv.push((x*scale+offsetX)/760,1-(Math.min(y,bottom)*scale+offsetY)/1000);
        margin.push((x-left)*unit,(right-x)*unit,(bottom-y)*unit);
      }
      if(!first) for(const i of [n,n+1]) indices.push(i-3,i,i-2,i-2,i,i+1);
      first=false;
    }
  }
  // Fold the photographed propylaeum at its near corner. Follow the
  // overhang with a return, so the narrow blue strip below it in 0877
  // never becomes a vertical ribbon of the original sky.
  elevation(405,0,696,[
    [228,247,18],[251,225,15],[294,203,10],
    [329,184,7],[329,30,7],[361,27,4],[398,29,0],
    [429,119,3],[491,115,9],[493,194,9],
    [539,216,14],[588,246,19],[567,278,18],[567,344,18],
    [628,357,25],[610,390,24],[610,584,24],[626,600,26],[626,635,26]
  ],636,true);

  // Behind the site screen in 0877 the portico recedes toward the
  // Capitol. Its sixteen 15 m shafts span a 70 m arc (VIVE, Sommoportico).
  // Use the unoccluded bays on the right as material for the return.
  // Keep the terrace, walls and cornice at different depths so that the
  // reveal past the photo edge changes with the viewer's position.
  const bay=(a,b,base,top,crop,gain)=>{
    const [l,t,r,f]=crop,n=xyz.length/3;
    for(const [[x,z],y,u,v] of [[a,top,l,t],[b,top,r,t],[a,base,l,f],[b,base,r,f]]){
      xyz.push(x,y,z);
      uv.push(u*.4/768,.304-v*.304/768);
      margin.push(gain,0,-40);
    }
    indices.push(n,n+1,n+2,n+2,n+1,n+3);
  };
  const frieze=[418,285,559,383], plinth=[457,588,606,653];
  const course=[458,582,609,608], marble=[561,406,603,574];
  function curve(i,setback) {
    const angle=.37+i*.036, radius=121.5+setback;
    return [65+radius*Math.sin(angle)-121.5*Math.sin(.37),
      426+121.5*Math.cos(.37)-radius*Math.cos(angle)];
  }
  for(let i=0;i<16;i++){
    const gain=(.78-.31*i/16)*(.96+.049*Math.cos(2.7*i));
    const span=(offset,low,high,rect,light)=>
      bay(curve(i,offset),curve(i+1,offset),low,high,rect,gain*light);
    span(-2.1,31,46.5,[449,403,469,573],.69);
    bay(curve(i+.27,0),curve(i+.73,0),31,46.25,[475,397,504,577],1.27*gain);
    span(.36,46,52,frieze,1);
    span(.74,51.7,52.45,course,1.23);
    span(1.1,24,31.7,plinth,.87);
    span(1.52,30.86,31.82,course,1.12);
    span(2.1,0,24.43,marble,.48);
  }
  // Step the pale podium forward under both faces, including the
  // projecting lower terrace and the freestanding Victory at its end.
  for(const [a,b,k] of [[[74,427],[54,401],.81],[[54,401],[39,426],.98],[[39,426],[32,436],.62]]){
    bay(a,b,0,24.9,marble,k*.52);
    bay(a,b,24.8,29.3,plinth,k);
    bay(a,b,29.15,30.15,course,k*1.12);
    bay(a,b,23.65,24.9,course,k*.76);
  }
  elevation(402,0,696,[[668,465],[695,465],[695,498],[690,502],[690,613]],614,true);
  bay([36.4,402],[32.8,402],0,28.7,marble,.71);
  bay([36.9,401.8],[32.3,401.8],27.7,29.1,course,.89);
  // Trajan's Forum, dome, lantern and neighboring facade.
  elevation(262,-846,-204,[[1074,395],[1090,334],[1102,305],[1120,282],[1209,320,2],[1191,368,2],
    [1239,371],[1242,344],[1261,345],[1263,288],[1283,288],[1285,344],
    [1361,343,1],[1367,298],[1389,273],[1416,295],[1416,342]],488);
  elevation(325,-846,-204,[[1398,349],[1422,340],[1431,301,-1],[1447,280,-3],
    [1466,266,-5],[1466,218,-5],[1504,216,-5],[1504,266,-5],[1537,289,-3],
    [1552,314,-1],[1579,306,1],[1596,330,3]],488);
  // The junction below the skyline. Split the street-level detail in
  // 0877 at the vanishing point and at the foreground lamp. Let the two
  // verges converge in depth, leaving a view down the road between them.
  // Feather the distant street detail into the buildings behind it.
  // Keep it out of the opaque skyline pass, so no rectangular end to
  // the photograph can cut across a trunk or the receding road.
  const corners=[], junctionUV=[], feather=[], junctionFaces=[];
  function junction(points,centre=false) {
    const floor=centre ? 519 : 244;
    for(const [i,[x,top,z]] of points.entries()) {
      const n=corners.length/3;
      const unit=z/(centre ? focal : focal*910*8192/(5680*1600));
      for(const y of [top,floor]) {
        corners.push(((centre ? 800 : 254)-x)*unit,ground(-z)+(floor-y)*unit,z);
        if(centre) junctionUV.push((x-409)/760,1-(y-104)/1000);
        else junctionUV.push((608+x)/1520,1-(1392+y)/2000);
        feather.push((x-points[0][0])*unit,(points.at(-1)[0]-x)*unit,(y-top)*unit,(floor-y)*unit);
      }
      if(i) junctionFaces.push(n-2,n,n-1,n-1,n,n+1);
    }
  }
  junction([[636,472,143],[675,440,148],[719,445,153],[745,422,157],[824,417,161],
    [890,429,152],[978,424,149],[1014,442,144]],true);
  junction([[36,96,91],[86,72,101],[142,63,111],[186,92,130],[196,150,136]]);
  junction([[312,139,137],[357,92,129],[395,73,116],[431,78,108]]);
  junction([[494,58,97],[546,55,84],[581,103,77],[620,110,80],[664,88,88],
    [719,92,95],[743,133,94],[743,202,94],[826,201,81],[901,201,71]]);
  const lamps=new T.BufferGeometry();
  lamps.setAttribute('position',new T.Float32BufferAttribute(corners,3));
  lamps.setAttribute('uv',new T.Float32BufferAttribute(junctionUV,2));
  lamps.setAttribute('feather',new T.Float32BufferAttribute(feather,4));
  lamps.setIndex(junctionFaces);
  const crossing=new T.Mesh(lamps,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{atlas:{value:map}},
    vertexShader:`
      attribute vec4 feather;
      varying vec4 edges;
      varying vec2 film;
      void main(){
        edges=feather;
        film=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 edges;
      varying vec2 film;
      uniform sampler2D atlas;
      void main(){
        vec3 c=texture2D(atlas,film).rgb;
        float glow=smoothstep(.065,.38,max(c.r,max(c.g,c.b)));
        float side=smoothstep(0.,1.52,min(edges.x,edges.y));
        float top=smoothstep(0.,mix(2.25,.68,glow),edges.z);
        float foot=smoothstep(0.,.42,edges.w);
        vec3 color=pow(c,vec3(.89))*vec3(1.04,.99,1.08)+vec3(.003,.004,.009);
        gl_FragColor=vec4(color,side*top*foot*mix(.81,1.,glow));
        #include <colorspace_fragment>
      }`
  }));
  crossing.name='Distant lights along the avenue';
  crossing.renderOrder=1;
  group.add(crossing);
  // Turn the embankment around both ends of the street. A continuous
  // second row keeps the skyline closed between the staggered facades.
  function terrace(points,height) {
    let first=true;
    for(const [x,z,u] of points) {
      const n=xyz.length/3;
      for(const y of [height,-1]) {
        xyz.push(x,ground(-z)+y,z);
        uv.push(.05+.73*u, y>0 ? .71 : .08);
        margin.push(0,0,-100);
      }
      if(!first) indices.push(n-2,n,n-1,n-1,n,n+1);
      first=false;
    }
  }
  terrace([[100,144,.96],[62,174,.54],[7,172,.01],[-34,161,.49],[-44,152,.58]],7);
  terrace([[76,111,.98],[52,133,.65],[28,134,.38],[10,132,.02]],7);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('margin',new T.Float32BufferAttribute(margin,3));
  geometry.setIndex(indices);
  const skyline = new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{atlas:{value:map},bank:{value:bank}},side:T.DoubleSide,
    vertexShader:`
      varying vec2 vMap,wall;
      varying vec3 border;
      attribute vec3 margin;
      void main(){
        vMap=uv; border=margin;
        wall=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vMap,wall;
      varying vec3 border;
      uniform sampler2D atlas,bank;
      void main(){
        vec3 c;
        if(border.z < -80.){
          c=texture2D(bank,vMap).rgb;
          if(max(c.r,c.b)>.16 || (vMap.x<.38 && vMap.y>.51)) discard;
          c*=vec3(.88,1.08,1.4);
        } else if(border.z < -30.){
          c=pow(texture2D(atlas,vMap).rgb,vec3(.81))*vec3(1.41,1.33,1.12)*border.x;
        } else {
          c=texture2D(atlas,vMap).rgb;
          bool stone=vMap.y<.31 && vMap.x<.4;
          if(stone) {
            if(c.b>.105 && c.b>2.17*c.g && c.b>3.25*c.r) discard;
            // On the left, construction mesh crosses the foot of the
            // columns. Continue just those shafts from the opposite face.
            vec2 grid=vec2(vMap.x*760.,(.304-vMap.y)*1000.)*(768./304.);
            float fence=smoothstep(218.,258.,grid.y-.79*grid.x)*(1.-smoothstep(373.,398.,grid.x));
            vec2 face=vec2(796.*(304./768.)/760.-vMap.x,vMap.y);
            c=mix(c,texture2D(atlas,face).rgb*vec3(.9,.84,.8),fence);
            c=pow(c,vec3(.81))*vec3(1.41,1.33,1.12);
          } else if(c.b>.092 && c.b>2.1*c.g && c.b>2.6*c.r) discard;
          // Let the foreground bank take over before the source crop
          // ends, with its own mapping down to the ground.
          vec2 detail=vec2(.62-.21*cos(.086*wall.x),min(.47,.21+wall.y*.012));
          vec3 base=texture2D(bank,detail).rgb*vec3(.98,1.2,1.6);
          float edge=min(border.x,border.y);
          float gain=stone ? 1. : mix(.48,1.,smoothstep(0.,2.9,edge));
          c=mix(base,c*gain,smoothstep(.01,stone ? 1.2 : .34,border.z));
        }
        gl_FragColor=vec4(c*vec3(.88,.84,.98)+vec3(.003,.004,.009),1.);
        #include <colorspace_fragment>
      }`
  }));
  skyline.name='Vittoriano and Trajan’s Forum';
  group.add(skyline);

  const monument=window.romeForum(T,group,ground,refresh);

  // A continuous apron over the shared ground. Fade out at the near edge
  // and leave the piazza's original roadway visible at either side.
  const planters=[23,35,47,55];
  const apron = new T.PlaneGeometry(43,144);
  apron.rotateX(-Math.PI/2);
  apron.translate(-15,0,72);
  const p=apron.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,ground(-p.getZ(i))+.008);
  group.add(new T.Mesh(apron,new T.ShaderMaterial({
    uniforms:{atlas:{value:map},planters:{value:planters},monument:{value:monument}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 street;
      void main() {
        street=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 street;
      uniform sampler2D atlas;
      uniform float planters[4];
      uniform vec2 monument;
      vec2 repeatPatch(vec2 p){return 1.-abs(fract(.5*p)*2.-1.);}
      float pool(vec2 p){return exp(-dot(p,p));}
      void main(){
        vec2 q=street;
        vec2 tile=(vec2(4.,512.)+vec2(435.,170.)*repeatPatch(q/vec2(4.1,4.8)))/vec2(760.,1000.);
        vec2 road=(vec2(458.,512.)+vec2(231.,54.)*repeatPatch(q/vec2(2.7,2.1)))/vec2(760.,1000.);
        float lane=smoothstep(-19.4,-19.2,q.x)*(1.-smoothstep(-4.8,-4.68,q.x));
        vec3 tex=texture2D(atlas,vec2(tile.x,1.-tile.y)).rgb;
        vec3 cobble=texture2D(atlas,vec2(road.x,1.-road.y)).rgb;
        float lamp=pool(vec2((q.x+4.1)*.143,(mod(q.y-3.,19.)-9.5)*.18));
        float grit=clamp(5.*(cobble.r-.081),-.32,.86);
        float shine=pool(vec2((q.x+10.7+grit)*1.48,(q.y-50.)*.072))*(.55+grit);
        vec3 light=vec3(.204,.218,.324)+vec3(1.18,.89,.6)*lamp;
        // Pick up the long paving joints and broken highlights at the
        // junction. Dampen the narrow lines in the distance.
        vec2 joint=abs(fract(q/vec2(1.23,1.62)+.5)-.5);
        vec2 groove=1.-smoothstep(vec2(.001),.008+fwidth(q),joint);
        tex*=1.-.38*max(groove.x,groove.y)*(1.-smoothstep(8.,36.,q.y));
        float dash=smoothstep(.13,.29,abs(mod(q.y,5.)-2.5)-.76);
        cobble+=vec3(.17,.16,.135)*dash*(1.-smoothstep(.053,.091,abs(q.x+8.8)));
        // Worn crossing on the small, staggered basalt setts.
        vec2 cell=q*vec2(8.,8.5);
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 seam=abs(fract(cell)-.5);
        float mortar=smoothstep(.39,.5,max(seam.x,seam.y));
        float close=1.-smoothstep(.45,1.35,length(fwidth(q)*8.));
        cobble*=1.+close*(.23*mortar-.08);
        float stripe=1.-smoothstep(.195,.25,abs(fract(q.x+.12)-.5));
        float crossing=1.-smoothstep(1.65,1.79,abs(q.y-57.4));
        cobble+=vec3(.68,.66,.63)*stripe*crossing*(.7+grit);
        vec3 color=mix(tex*light,cobble*(light*.58+vec3(0.,.68,.53)*shine),lane);
        vec2 plinth=q-monument;
        color+=tex*vec3(1.72,1.24,.87)*pool(plinth*vec2(.31,.23));

        color+=vec3(.069,.044,.021)*pool(vec2((q.x+3.9)*1.14,(q.y-9.)*.21))*tex.r*3.;
        float contact=pool(vec2(q.x+4.02,mod(q.y-3.,19.)-9.5)*1.64);
        for(int i=0;i<4;i++){
          vec2 pot=q-vec2(-18.46,planters[i]);
          contact+=pool(pot*2.36)+.54*pool((pot+vec2(.5,.13))*vec2(1.52,2.35));
        }
        contact+=pool((plinth+vec2(.54,-.21))*vec2(.46,.61));
        contact+=pool((q-vec2(-3.21,17.6))*vec2(1.53,.94));
        contact+=pool((q-vec2(-3.24,38.3))*vec2(1.53,.94));
        contact+=pool((q-vec2(-3.1,28.))*vec2(.94,.51));
        color*=1.-.88*min(1.,contact);
        color*=1.-.6*exp(-abs(q.x-4.95)*1.9);
        // Extend the paving into the recessed viewing bay by the statue.
        float bay=clamp(14.-abs(q.y-44.),0.,8.);
        float edge=smoothstep(-28.,-24.,q.x+bay)*(1.-smoothstep(5.,6.5,q.x));
        float alpha=edge*smoothstep(0.,6.,q.y)*(1.-smoothstep(111.,143.,q.y));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  })));

  // The curb and planted retaining wall follow the grade up the avenue.
  const blocks=[], poles=[], lights=[];
  const grade=-Math.atan(ground(-1)-ground(0));
  const object=new T.Object3D();
  function part(list,x,y,z,w,h,l,color,tilt=0,axle=0) {
    object.position.set(x,ground(-z)+y,z);
    object.scale.set(w,h,l);
    object.rotation.set(axle,0,tilt);
    object.updateMatrix();
    list.push([object.matrix.clone(),new T.Color(color)]);
  }
  const verge=[],surface=[],tones=[],faces=[];
  function vertex(x,y,z,u,v,tone) {
    verge.push(x,ground(-z)+y,z);
    surface.push(u/760,1-v/1000);
    tones.push(tone);
  }
  function connect(n,stride) {
    faces.push(n-stride-1,n-stride,n,n-stride-1,n,n-1);
  }
  for(let z=-4;z<93;z+=2) {
    part(blocks,5.35,.39,z,.72,.8,2.01,0x312322);
    const a=z%4===0;
    for(const side of [-1,1]) {
      const u=(side===1)===a ? 210 : 4;
      vertex(4.985,-.035,z+side,u,364,.35);
      vertex(4.985,.769,z+side,u,286,.68);
    }
    connect(verge.length/3-1,2);
    for(const sign of [-1,1]) {
      part(blocks,5.35,.81+sign*.009,z+sign*.5,.83,.108,.994,a ? 0xa98c70 : 0xb5997a);
    }
    part(blocks,5.35,.716,z,.79,.05,2.01,0x47302a);
    part(blocks,-4.61,.036,z,.24,.153,1.997,0x927c69,0,grade);
    part(blocks,-19.3,.022,z,.38,.092,2.01,0x75625c,0,grade);
  }
  // Grass islands either side of the monument. Short coping stones and
  // the hoops along the grass follow the slope of the paving.
  const beds=[[17,29],[49,72]];
  for(const [start,end] of beds) {
    for(let z=start+.5;z<end;z++) {
      part(blocks,-23.1,.071,z,3.44,.147,1.01,0x364531,0,grade);
      part(blocks,-21.36,.075,z,.14,.183,.994,0x8b816d,0,grade);
      for(const dz of [-.25,.25]) {
        for(const sign of [-1,1])
          part(blocks,-21.42,.291,z+dz+sign*.117,.012,.366,.012,0x302d29,0,-sign*.72);
      }
    }
    for(const z of [start,end]) part(blocks,-23.06,.071,z,3.52,.18,.132,0xb2a48d);
  }
  // Low clumps spill over the coping. The brick and foliage both come
  // from the very near left corner of 0877, on separate parts of the atlas.
  let seed=877;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function clump(x,y,z,width,h,length) {
    const gain=.27+random()*.38;
    for(let i=0;i<=10;i++) {
      const theta=Math.PI*.2*i;
      const slope=.88+.24*random();
      for(let j=0;j<=5;j++) {
        const a=j*.44;
        const r=Math.sin(a)*(.79+.35*random());
        const s=Math.cos(a);
        const u=4+206*Math.abs(1-i*.2);
        vertex(x+width*r*Math.cos(theta),y+s*h*slope,z+length*r*Math.sin(theta),
          u,4+j*52,gain*(.52+.55*s));
        if(i&&j) connect(verge.length/3-1,6);
      }
    }
  }
  for(let z=-4;z<93;z+=1.5+random()) {
    clump(5.86,.83,z,.69+random()*.33,.5+random()*.88,1.2+random());
    if(random()<.69) clump(5.24,.81,z+.41,.38+random()*.28,.26+random()*.45,.56+random());
  }
  // Fabric panels on the low wall, with the uprights and mesh in front.
  for(let j=0;j<23;j++) {
    const z=5+j*3.5, top=2.92+random()*.14;
    part(poles,5.27,1.98,z,.047,2.45,.047,0x5b5248);
    for(const y of [.94,3.09]) part(blocks,5.27,y,z+1.75,.046,.047,3.51,0x51463e);
    for(let k=0;k<=7;k++) {
      const t=k/7, depth=z+3.5*t;
      const x=5.29+.11*Math.sin(Math.PI*t);
      const u=626+119*(j%2?t:1-t);
      const distance=(depth-3)%19-9.5;
      const tone=.21+.44*Math.exp(-distance*distance*.04);
      vertex(x,.9,depth,u,497,tone*.57);
      vertex(x,top-.12*Math.sin(t*Math.PI),depth,u,307,tone);
      if(k) connect(verge.length/3-1,2);
    }
    if(j<3 || (j%5===2)) {
      clump(5.16,1.27,z+1.4,.37,.48+random()*.48,1.34);
      clump(5.16,1.19,z+2.9,.34,.33+random()*.41,1.37);
    }
  }
  // The vine in 0877 climbs in uneven mats. Layer individual leaves on
  // the near section so the outline breaks up against the lit fabric.
  for(let z=4;z<27;z+=.076) {
    const height=1.23+.59*Math.sin(z*.64-2.7)+.28*Math.sin(z*2.5)+.2*random();
    const reach=height*(1-.73*T.MathUtils.smoothstep(z,11,20));
    const warmth=.52+.55*Math.exp(-.04*(z-12.5)**2);
    for(let h=0;h<reach;h+=.059) {
      const t=h/reach, x=4.87+.31*t+random()*.2, y=.8+h;
      const center=z+.18*Math.sin(h*4+z*2)+.22*random();
      const r=.038+.084*random(), angle=random()*4.6-2.3;
      const s=Math.sin(angle)*r, c=Math.cos(angle)*r;
      const u=16+180*random(), v=16+228*random();
      const gain=warmth*(.48+1.7*random())*(.58+.53*t);
      const k=verge.length/3;
      vertex(x,y+c,center+s,u,v-11,gain);
      vertex(x,y+.63*s,center-.63*c,u-8,v,gain);
      vertex(x-.037,y-.1*c,center-.1*s,u,v,gain*1.21);
      vertex(x,y-.63*s,center+.63*c,u+8,v,gain*.77);
      vertex(x-.026,y-1.24*c,center-1.24*s,u,v+11,gain*.53);
      faces.push(k,k+1,k+2,k+1,k+4,k+2,k+4,k+3,k+2,k+3,k,k+2);
    }
  }
  // Plant low grass over the verge and break up the margins at the pine
  // roots. The ground cover uses the same leaves as the near wall.
  for(const [start,end] of beds) {
    for(let z=start;z<end;z++) {
      const n=verge.length/3;
      for(const t of [0,1]) for(const x of [-24.8,-21.49])
        vertex(x,.156,z+t,x < -24 ? 4 : 209,9+242*((z+t)%2),.65);
      faces.push(n,n+1,n+2,n+1,n+3,n+2);
      for(let j=0;j<2;j++) clump(-21.69-random()*2.81,.16,z+random(),
        .19+random()*.46,.038+random()*.107,.31+random()*.22);
    }
  }
  // Potted red flowers in white stone bowls beside the crossing.
  const bowls=[];
  const profile=[[.26,.005],[.26,.075],[.203,.088],[.268,.137],[.34,.203],
    [.39,.295],[.417,.423],[.41,.451],[.381,.458],[.377,.42]];
  for(const z of planters) {
    const x=-18.46;
    part(bowls,x,0,z,1,1,1,0xb7a689);
    clump(x,.45,z,.41,.21,.41);
    for(let j=0;j<29;j++) {
      const a=j*2.4,r=.342*Math.sqrt(j/29),y=.72-.28*r+random()*.047;
      part(blocks,x+r*Math.sin(a),y,z+r*Math.cos(a),.082,.079,.081,
        j%3===0?0xeb3e29:0x9f1d11,a,a);
    }
  }
  const shrubbery=new T.BufferGeometry();
  shrubbery.setAttribute('position',new T.Float32BufferAttribute(verge,3));
  shrubbery.setAttribute('uv',new T.Float32BufferAttribute(surface,2));
  shrubbery.setAttribute('tone',new T.Float32BufferAttribute(tones,1));
  shrubbery.setIndex(faces);
  group.add(new T.Mesh(shrubbery,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{atlas:{value:map}},
    vertexShader:`
      varying vec2 vMap;
      varying float shade;
      attribute float tone;
      void main(){
        vMap=uv; shade=tone;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vMap;
      varying float shade;
      uniform sampler2D atlas;
      void main(){
        vec3 c=texture2D(atlas,vMap).rgb;
        if(vMap.y>.72) {
          if(c.g<.009) discard;
          c*=vec3(.43,.64,.61);
        }
        gl_FragColor=vec4(c*shade+vec3(.002,.002,.006),1.);
        #include <colorspace_fragment>
      }`
  })));
  const rows=[];
  for(let i=0;i<16;i++) {
    const z=5+i*6.12;
    rows.push([9.9+1.7*Math.sin(i),ground(-z),z,4.1+Math.cos(3*i),'cypress']);
    if (i%3===0) rows.push([24,ground(-z),z,10+2*Math.cos(i),'pine']);
  }
  for(const [x,z,h] of [[9,109,7],[4,119,9],[-10,115,9],[-16,108,7],
    [-28,103,8],[-32,112,12],[-153,124,18],[-163,117,19],[46,98,22],[54,95,26],
    [66,92,22],[16,102,5],[28,115,10],[2,104,7],[-4,108,6],[-159,130,22],
    [5.9,75,7],[6.1,66,6.1],[13,58,7.3],[-8,79,9],[-8.1,84,8],[-11,90,7.6],
    [-23.2,24,12.5],[-23.3,65,12.2],[-24.5,81,9.4],[-31,88,6.2],
    [-134,112,26],[-134,73,28],[-139,66,26],[-138,57,23],
    [45,166,21],[39,147,17],[58,199,26],[76,217,25],
    [20,204,14],[12,159,12.5],[7,173,13],[3,193,12],
    [-8,139,12],[-14,174,14],[-26,164,12],[-48,161,16],
    [-46,185,19],[-53,190,20],[-40,167,20],[-44,178,18.5]]) {
    rows.push([x,ground(-z),z,h,'pine']);
  }
  window.romePines(T,group,rows,{avenue:true});

  const iron=0x30262a;
  function bar(x1,y1,x2,y2,z,r,color=iron) {
    part(poles,(x1+x2)/2,(y1+y2)/2,z,r,Math.hypot(x2-x1,y2-y1)+r,r,color,
      Math.atan2(x1-x2,y2-y1));
  }
  for(let z=12.5;z<110;z+=19) {
    for(const [y,h,r] of [[4.93,9.86,.093],[.12,.24,.32],[.7,1.1,.22],[1.31,.12,.26],
      [.37,.08,.28],[1.51,.22,.14],[1.68,.067,.19],[8.93,.1,.172],[9.44,.23,.124],
      [9.57,.07,.195],[9.94,.12,.067],[10.15,.39,.028]]) {
      part(poles,-4.02,y,z,r,h,r,iron);
    }
    for(let i=0;i<12;i++) {
      const a=Math.PI*i/6;
      part(poles,-4.02+.217*Math.sin(a),.78,z+.217*Math.cos(a),.022,.79,.022,0x463732);
    }
    for(const sign of [-1,1]) {
      const x=-4.02+sign*1.32;
      for(let k=0;k<12;k++) {
        const a=(k+.5)*Math.PI/12;
        part(poles,-4.02+sign*.66*(1-Math.cos(a)),8.55+.66*Math.sin(a),z,.032,.186,.032,iron,-sign*a);
      }
      // The smaller scroll inside each curved arm on the avenue.
      let lastX=-4.02,lastY=7.67;
      for(let k=0;k<=17;k++) {
        const a=-.23+k*.42, r=.255-.011*k;
        const u=-4.02+sign*(.805-r*Math.cos(a)), v=8.47+r*Math.sin(a);
        bar(lastX,lastY,u,v,z,.024);
        lastX=u; lastY=v;
      }
      for(const [y,h,r] of [[8.48,.33,.058],[8.28,.19,.123],[8.17,.08,.265]]) {
        part(poles,x,y,z,r,h,r,iron);
      }
      part(lights,x,8.08,z,.19,.15,.19,0xfff9e4);
    }
  }
  // Continue the lights around the bend at their own depths. Keep the
  // distant fittings simple once the scrolls fall below a pixel.
  for(const [x,z] of [[-4,126],[-4,145],[-3.5,164],[-2,183],[.5,202],[3,221]]) {
    part(poles,x,4.17,z,.091,8.34,.091,iron);
    for(const sign of [-1,1]) {
      bar(x,7.79,x+sign,8.48,z,.052);
      bar(x+sign,8.48,x+sign*1.33,8.12,z,.045);
      part(lights,x+sign*1.33,8.06,z,.18,.16,.18,0xffe2b8);
    }
  }
  // The junction, its traffic signals and the low posts at the roadside.
  // Keep all the furniture beyond the end of the walk at z=0.
  for(const [x,z,h] of [[-13.6,64,3.15],[-17.5,66,5.4],[-21.7,63,3.14]]) {
    part(poles,x,h*.5,z,.099,h,.099,iron);
    part(blocks,x,h+.28,z,.44,1.17,.28,0x18151b);
    for(let i=0;i<3;i++) {
      part(blocks,x,h+.15+.31*i,z-.19,.34,.045,.31,iron);
      if(i) part(blocks,x,h+.31*i,z-.156,.24,.24,.05,0x312625);
    }
    part(lights,x,h,z-.18,.109,.044,.109,0x46efb7,0,Math.PI/2);
  }
  for(let i=0;i<8;i++) {
    const x=-7.7-1.24*i;
    part(poles,x,.33,60,.118,.66,.118,iron);
    for(const y of [.16,.47]) part(poles,x,y,60,.12,.1,.12,0xc5ac7f);
  }
  for(const [x,z] of [[-3.21,17.6],[-3.24,38.3],[-3.27,63.4],[3.36,45.4]]) {
    part(poles,x,.51,z,.347,1.02,.347,0x211e23);
    for(const y of [.12,.96,1.23]) part(poles,x,y,z,.39,.078,.39,0x44392e);
    for(const s of [-1,1]) part(poles,x+s*.33,1.12,z,.041,.25,.041,iron);
    part(poles,x,1.31,z,.31,.105,.31,0x392e28);
    for(let i=0;i<18;i++) {
      const a=i*Math.PI/9;
      part(poles,x+.349*Math.sin(a),.53,z+.349*Math.cos(a),.026,.78,.026,0x534539);
    }
  }
  // Parked kick scooters at the curb, like the ones in the long exposure.
  for(const [x,z,s] of [[-2.67,27,1],[-3.65,28,-1],[-3.27,29,1],[-16.7,53,1]]) {
    for(const end of [-1,1]) {
      part(poles,x+end*.44,.13,z,.127,.065,.127,0x15141a,0,Math.PI/2);
      part(poles,x+end*.44,.13,z,.057,.071,.057,0x8d7970,0,Math.PI/2);
    }
    part(blocks,x,.151,z,.86,.09,.18,iron);
    part(blocks,x+.38*s,.243,z,.08,.32,.11,iron,-s*.51);
    bar(x+.44*s,.34,x+.3*s,1.24,z,.04,0x47454a);
    bar(x+.44*s,.34,x+.39*s,.67,z,.044,0x9e492f);
    part(blocks,x+.3*s,1.24,z,.07,.057,.51,iron);
  }
  const cylinder = new T.CylinderGeometry(1,1,1,14);
  for(const [parts,shape,material] of [[blocks,new T.BoxGeometry(),new T.MeshStandardMaterial()],
    [bowls,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24),new T.MeshStandardMaterial()],
    [poles,cylinder,new T.MeshStandardMaterial()],[lights,cylinder,new T.MeshBasicMaterial()]]) {
    const mesh = new T.InstancedMesh(shape,material,parts.length);
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    group.add(mesh);
  }

  // Scatter around each lamp in view space, respecting opaque occluders.
  const glow=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      varying vec3 spill;
      void main(){
        v=position.xy;
        spill=instanceColor;
        vec4 bulb=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        bulb.xy+=v*4.8;
        bulb.z+=.24;
        gl_Position=projectionMatrix*bulb;
      }`,
    fragmentShader:`
      varying vec2 v;
      varying vec3 spill;
      void main(){
        float r=length(v);
        vec2 rays=abs(mat2(.96,.28,-.28,.96)*v);
        float spike=exp(-142.*min(rays.x,rays.y)-10.*r);
        float a=.81*exp(-19.*r)+.12*exp(-24.*r*r)+.52*spike;
        gl_FragColor=vec4(spill,a);
        #include <colorspace_fragment>
      }`
  }),lights.length);
  lights.forEach(([matrix,color],i)=>{
    glow.setMatrixAt(i,matrix);
    glow.setColorAt(i,color.r<.5 ? color.clone().multiplyScalar(.4) : new T.Color(1,.74,.42));
  });
  group.add(glow);
};
