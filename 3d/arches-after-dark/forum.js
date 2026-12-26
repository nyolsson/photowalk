// Two independent exposures on the far side of Via dei Fori Imperiali.
// Coordinates in the traces are pixels in the uncropped 1086 and 725 px
// exports. The small WebP maps omit the foreground fence and excess sky.
window.romeForum = function romeForum(T,group,ground,refresh) {
  'use strict';
  function batch(url,name,left,top,width,height,haze) {
    const photo=new T.TextureLoader().load(url,()=>refresh?.());
    photo.colorSpace=T.SRGBColorSpace;
    photo.anisotropy=4;
    const xyz=[],uv=[],tone=[],faces=[];
    function point(x,y,z,u,v,k) {
      xyz.push(x,y,z);
      uv.push((u-left)/width,1-(v-top)/height);
      tone.push(k);
      return tone.length-1;
    }
    function quad(a,b,c,d) { faces.push(a,b,c,a,c,d); }
    function finish() {
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geometry.setAttribute('tone',new T.Float32BufferAttribute(tone,1));
      geometry.setIndex(faces);
      const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
        side:T.DoubleSide,uniforms:{photo:{value:photo},haze:{value:haze}},
        vertexShader:`
          attribute float tone;
          varying float light;
          varying vec2 frame;
          void main(){
            frame=uv;
            light=tone;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          varying vec2 frame;
          varying float light;
          uniform float haze;
          uniform sampler2D photo;
          void main(){
            vec3 c=texture2D(photo,frame).rgb;
            // Keep reflected blue on the bronze, suppress fringe from sky
            // texels in the smaller mip levels along the fine silhouette.
            c.b=min(c.b,.009+1.18*c.g);
            c.g=min(c.g,.009+1.32*c.r);
            c=pow(c,vec3(.92))*light+vec3(.0028,.004,.009)*haze;
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`
      }));
      mesh.name=name;
      group.add(mesh);
    }
    return {point,quad,finish};
  }

  // Project onto the rising bank from the original Arches tripod. Move
  // back from the curved exedra to the houses, then the separate tower.
  const market=batch(window.RomeMarkets,'Mercati di Traiano and Torre delle Milizie',0,120,1086,448,1.18);
  const bearing=.479, sin=Math.sin(bearing), cos=Math.cos(bearing);
  function stone(x,y,d,k=1) {
    // Keep the original traced dimensions and relief as the entire
    // market moves 72 m farther along the sightline from the tripod.
    const unit=d/2620, s=(x-543)*unit;
    const depth=d+72, z=cos*depth-sin*s;
    return market.point(-sin*depth-cos*s,ground(-z)+(578-y)*unit,z,x,Math.min(y,562),k);
  }
  function elevation(outline,section) {
    let last;
    for(let i=1;i<outline.length;i++) {
      const [l,t]=outline[i-1], [r,b]=outline[i];
      const steps=Math.max(1,Math.ceil((r-l)/10));
      for(let j=i===1?0:1;j<=steps;j++) {
        const x=l+(r-l)*j/steps, y=t+(b-t)*j/steps;
        const row=section(x,y).map(([v,d,k])=>stone(x,v,d,k));
        if(last) for(let a=1;a<row.length;a++) market.quad(last[a-1],row[a-1],row[a],last[a]);
        last=row;
      }
    }
  }
  elevation([[508,242],[515,226],[518,174],[525,150],[531,150],[532,141],
    [535,141],[541,151],[545,151],[546,155],[564,155],[565,144],[568,144],
    [569,154],[577,152],[580,168],[581,226],[585,228]],(x,y)=>
    [[y,250],[245,250],[294,249]]);
  elevation([[0,245],[28,241],[31,235],[71,235],[73,229],[90,230],[91,224],
    [123,225],[125,256],[167,270],[194,275],[201,304],[210,304],[211,283],
    [225,285],[228,305],[274,315],[389,306],[397,298],[457,288],[488,288],
    [507,283],[582,287],[602,291],[603,286],[688,279],[700,297],[707,294],
    [708,263],[719,251],[722,241],[725,251],[741,263],[738,301],[787,292],
    [800,283],[818,276],[850,291],[865,300],[866,270],[904,257],[936,269],
    [953,269],[958,286],[1007,282],[1041,280],[1043,290],[1076,292],[1086,309]],(x,y)=>{
    const d=235+7*Math.abs(x-460)/543;
    return [[y,d,1.09],[y+.8*(402-y),d],[416,d-3],[466,d-4]];
  });

  // Fold each projecting wing into the colonnade. Set the stone bands
  // proud of the bays so the eaves and their shadow separate in profile.
  elevation([[0,416],[54,416],[116,406],[203,409],[245,412],[417,418],
    [613,419],[793,411],[871,405],[1005,409],[1086,414]],(x,y)=>{
    const t=Math.min(1,Math.abs(x-519)/275);
    const d=225-12*t*t+21*Math.max(0,99-x,x-972)/114;
    const k=.26+.74*Math.min(1,x/66,(1086-x)/79);
    return [[y,228,k],[y+2,d-.54,k],[y+7,d-.54,k],[y+9,d,k*.8],
      [469,d,k],[471,d-.46,k],[474,d-.46,k],[476,d,k*.8],
      [490,d,k],[526,d,k],[542,d,k*.5],[560,d,.12],[634,d-1,.08]];
  });
  market.finish();

  // The monument faces the road. Keep its axis fixed as the walker turns
  // the corner. The curved surfaces carry the bronze and its own patina.
  const statue=batch(window.RomeTrajan,'Trajan on the Via dei Fori Imperiali',132,16,464,1048,.54);
  const x0=-30,z0=43.8,y0=ground(-z0),scale=5.6/1032;
  const angle=.725, s=Math.sin(angle),c=Math.cos(angle);
  function cast(x,y,z,u,v,k) {
    return statue.point(x0+scale*(s*z-c*x),y0+scale*(1058-y),
      z0-scale*(s*x+c*z),u,v,k);
  }
  // Each ring gives the level, silhouette, forward offset and optional
  // depth radius. Keep the arms, cape and legs clear of each other.
  function bronze(rings) {
    let last;
    for(const [y,l,r,z,radius=(r-l)/2] of rings) {
      const row=[];
      for(let j=0;j<16;j++) {
        const a=j*Math.PI/8, u=Math.cos(a),v=Math.sin(a);
        const x=(l+r)/2, w=(r-l)/2;
        const rim=Math.max(0,.98*u+.18*v)**6;
        const k=.24+.68*Math.max(0,v)+.21*Math.max(0,-u)+1.37*rim;
        row.push(cast(x-363+w*u,y,z+radius*v,x+w*.88*u,y,k));
      }
      if(last) for(let j=0;j<16;j++) {
        const n=(j+1)%16;
        statue.quad(last[j],last[n],row[n],row[j]);
      }
      last=row;
    }
  }
  // Head, chin and neck
  bronze([[83,363,379,1,5],[87,350,391,0],[97,342,400,0],[112,339,402,1],
    [124,342,401,3],[142,349,395,6],[151,351,390,7],[158,351,390,0],[180,346,395,-1]]);
  // Breastplate, scalloped tabs and tunic
  bronze([[164,346,394,0],[169,309,427,0,35],[187,301,439,0,44],
    [215,306,437,0,48],[261,317,424,0,39],[290,310,431,0,42],
    [331,304,439,0,53],[353,304,438,0,49],[407,290,449,0,62],[418,296,450,0,56],[425,350,399,-20,12]]);
  // Drape from the left shoulder to behind the knee
  bronze([[169,393,423,-16],[185,393,445,-28],[215,401,458,-37],
    [271,412,454,-46],[340,424,469,-45],[418,421,475,-53],[467,430,476,-45],
    [505,435,474,-46],[523,442,468,-49,8]]);
  // Raised arm and pointing hand
  bronze([[157,293,310,0],[164,283,325,1],[168,227,325,3,19],
    [189,219,324,5,23],[197,221,318,6,18],[206,274,316,6,16],[217,281,306,2,7]]);
  bronze([[25,205,210,47],[40,202,211,46],[47,202,229,44,8],
    [55,205,235,43,11],[68,208,238,41],[79,214,240,38],
    [96,219,241,35],[124,217,245,29],[151,214,248,22],[181,216,248,12],[196,220,245,6,9]]);
  // Lower arm, hand and scroll
  bronze([[188,420,444,0],[213,426,454,0],[266,430,458,2],
    [285,435,474,7],[303,446,480,16],[329,456,481,28],
    [344,462,487,32],[359,475,492,36]]);
  bronze([[330,454,480,38,6],[334,452,501,40,8],[343,451,506,42,9],[355,484,504,45,6]]);
  bronze([[410,307,360,0],[434,308,354,3],[463,312,350,7],[499,311,352,-1],
    [544,315,351,-13],[556,312,352,-16],[589,314,346,-23],[606,300,349,-14,36],[619,282,348,-5,44]]);
  bronze([[410,376,424,0],[444,379,418,6],[468,381,417,9],[509,377,419,10],
    [547,381,415,12],[555,377,417,12],[592,378,408,15],[610,377,423,25,38],[619,380,427,33,43]]);

  // Stepped travertine base. Use the photographed inscription on the
  // street side only, with a darker return and a lit bevel at each step.
  function plinth(y,b,w,r,left,right,light,textureFoot=b) {
    const face=(points,l,t,u,v,k)=>statue.quad(...points.map(([x,h,z],i)=>
      cast(x,h,z,i===0||i===3?l:u,i<2?t:v,k)));
    face([[-w,y,w],[w,y,w],[r,b,r],[-r,b,r]],left,y,right,textureFoot,light);
    const bronzeBase=y<665;
    const sample=bronzeBase?[268,620,453,662]:[224,962,502,993];
    for(const a of [-1,1]) face([[w*a,y,w],[w*a,y,-w],[r*a,b,-r],[r*a,b,r]],...sample,light*.42);
    face([[-w,y,-w],[w,y,-w],[r,b,-r],[-r,b,-r]],...sample,light*.35);
    face([[-w,y,-w],[w,y,-w],[w,y,w],[-w,y,w]],...sample,light*.77);
  }
  plinth(617,666,102,102,264,461,.83);
  plinth(666,673,136,136,232,495,.82);
  plinth(673,680,132,129,235,490,.61);
  plinth(680,690,130,130,236,491,.8);
  plinth(690,710,130,105,259,465,.54);
  plinth(710,924,105,106,261,467,.74);
  plinth(924,948,112,136,253,470,.76);
  plinth(948,958,140,140,225,499,.72);
  plinth(958,1017,144,144,224,503,.63,995);
  plinth(1017,1045,222,222,144,580,.57);
  plinth(1045,1067,216,216,150,571,.43,1055);
  statue.finish();
  return new T.Vector2(x0,z0);
};
