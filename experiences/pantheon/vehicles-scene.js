// Rain at the Pantheon. Fit each body to its three elevations in the 1536 × 1024 atlas.
// Row coordinates are side y, tail x, nose x, half width, front y and rear y.
// The final two values track features (glass, lamps, bumper) around each corner.
window.pantheonVehicles = function(scene, tex, streetHeight, lamps) {
  const cars = [
    {
      x:16.7, d:31.8, yaw:-.22, length:3.9, halfWidth:.85,
      side:[4,768,346], front:[973,172], rear:[1362,168],
      wheels:[[120,285,63],[641,284,63]], mirror:[522,128,804,125],
      sections:[
        [34,236,354,18,39,37], [37,170,411,72,41,38],
        [43,134,440,106,46,43], [51,103,468,119,52,51],
        [61,119,491,126,59,57], [84,99,536,136,83,77],
        [113,70,582,147,118,108], [124,42,603,151,132,119],
        [138,27,655,155,141,134], [153,24,698,160,151,149],
        [172,24,732,163,170,171], [187,22,751,165,187,184],
        [202,12,758,169,205,201], [220,6,766,171,224,219],
        [242,5,768,171,246,239], [266,7,765,170,269,259],
        [281,15,764,168,284,279], [293,32,766,162,296,289],
        [304,56,750,152,305,294]
      ]
    },
    {
      x:19.55, d:34.8, yaw:-.12, length:3.59, halfWidth:.8,
      side:[20,726,677], front:[962,176], rear:[1361,162],
      wheels:[[116,619,59],[607,618,59]], mirror:[491,456,789,447],
      sections:[
        [361,206,328,21,358,362], [364,157,367,83,360,364],
        [369,114,390,108,364,368], [379,91,421,119,375,378],
        [394,99,459,128,390,391], [419,78,502,139,416,421],
        [447,55,543,146,451,459], [458,45,592,148,461,471],
        [472,41,635,151,474,480], [494,40,681,155,494,505],
        [514,38,697,157,517,523], [530,32,705,162,535,539],
        [545,23,719,165,552,555], [563,21,724,165,570,569],
        [590,21,722,164,598,594], [614,31,725,162,621,613],
        [627,53,715,158,635,624], [636,74,694,149,642,629]
      ]
    },
    {
      x:-13.8, d:29.2, yaw:1.08, length:4.02, halfWidth:.845,
      side:[7,758,1012], front:[968,172], rear:[1361,167],
      wheels:[[125,950,63],[622,949,63]], mirror:[495,796,798,790],
      sections:[
        [703,216,330,22,703,700], [706,166,374,81,705,702],
        [712,123,409,106,709,706], [722,96,440,121,718,713],
        [739,84,479,130,732,729], [763,59,525,141,759,759],
        [788,37,568,149,789,787], [805,29,639,153,809,801],
        [827,24,697,157,826,823], [849,22,733,161,849,845],
        [870,19,750,166,874,869], [891,10,756,168,896,891],
        [918,8,757,167,924,918], [941,18,755,165,947,941],
        [955,35,747,161,963,956], [967,62,725,153,975,966]
      ]
    }
  ]
  const T=THREE, {sin,cos,PI}=Math
  const positions=[], uv=[], details=[], indices=[]
  function surface(cols,rows,vertex) {
    const start=positions.length/3
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      vertex(i/cols,j/rows,i,j)
      if(i&&j) {
        const b=start+j*(cols+1)+i, a=b-cols-1
        indices.push(a-1,a,b, a-1,b,b-1)
      }
    }
  }
  for (const car of cars) {
    const {x,d,yaw,length,halfWidth,side,wheels,sections}=car
    const c=cos(yaw),s=sin(yaw)
    const scale=length/(side[1]-side[0]), mid=(side[0]+side[1])/2
    const long=u=>(u-mid)*scale, high=v=>(side[2]-v)*scale
    const widthScale=halfWidth/Math.max(...sections.map(row=>row[3]))
    const join=mid-90 // intersects every section, including the crown
    const grade=(a,b)=>streetHeight(x+a*c+b*s,d+a*s-b*c)
    const h1=grade(0,1.25),h2=grade(0,-1.25),tilt=(grade(.8,0)-grade(-.8,0))/1.6
    function world(a,h,b) {
      return [x+a*c+b*s, (h1+h2)*.5+(h1-h2)*b/2.5+tilt*a+h-.012, -d-a*s+b*c]
    }
    function point(a,h,b,u,v,light=1,shine=0,endU=u,endV=v,blend=0,arch=[2,2]) {
      positions.push(...world(a,h,b))
      uv.push(u,v,endU,endV)
      details.push(blend,light,shine,...arch)
    }
    // Four curved quarters share the middle of each elevation. The side UVs
    // remain in profile all the way from the rear wheel to the headlight.
    for(const sideSign of [-1,1]) for(const end of [-1,1]) {
      const [center,span]=end>0?car.front:car.rear
      const [wx,wy,r]=wheels[end>0?1:0]
      function section(i,j,cap=false) {
        const [v,rear,nose,w,frontV,rearV]=sections[j]
        const extent=end>0?nose-join:join-rear
        const bend=Math.min(extent*.68,v<wy-145?63:51)
        const radius=Math.min(w*.48,bend*.78)
        let a,z
        if(i<=6) {
          a=(w-radius)*i/6
          z=extent-10*(i/6)**2
        } else if(i<=14) {
          const angle=(i-6)*PI/16
          a=w-radius*(1-sin(angle))
          z=extent-10-(bend-10)*(1-cos(angle))
        } else {
          const k=(i-14)/8
          z=(extent-bend)*(1-k)
          a=w-3*k+3*(1-k)*Math.exp(-(((join+end*z-wx)/78)**2))
        }
        const u=join+end*z
        if(cap) {
          const roof=j===0
          point(a*sideSign*widthScale,high(v),long(u),join,roof?v+4:v,roof?.83:.05)
          return
        }
        const arch=[(u-wx)/(r+7),(v-wy)/(r+7)]
        const blend=Math.max(0,Math.min(1,(12-i)/4))
        const gloss=v<wy-150 ? .27 : .115
        point(a*sideSign*widthScale,
          high(v),long(u),u,v,.88,gloss,
          center+sideSign*end*a*span/(car.front[1]+car.rear[1]) * 2,
          end>0?frontV:rearV,blend,arch)
      }
      surface(22,sections.length-1,(t,f,i,j)=>section(i,j))
      for(const j of [0,sections.length-1]) {
        surface(22,1,(t,f,i)=>{
          if(f) section(i,j,true)
          else point(0,high(sections[j][0]),long(join),join,sections[j][0]+4,j===0?.83:.05)
        })
      }
    }
    for(const k of [-1,1]) {
      // Recessed wheel wells, tire shoulders and inset wheel faces.
      for(const [u,v,r] of wheels) {
        const profile=[[-.2,0,.025],[-.2,1.2,.025],[-.057,1.2,.025],[-.057,.84,.025],
          [-.191,.9,.14],[-.174,1,.24],[-.031,1,.4],[-.012,.944,.67],
          [-.009,.74,.84],[-.016,.68,.88],[-.027,.6,.88],[-.003,.18,.87],[-.004,0,.8]]
        surface(40,profile.length-1,(t,f,i,j)=>{
          const [offset,radius,light]=profile[j]
          const du=r*radius*cos(2*PI*t),dv=r*radius*sin(2*PI*t)
          point(k*(halfWidth+offset),high(v+dv),long(u+du),u+du,v+dv,light)
        })
      }
      const [mu,mv,fu,fv]=car.mirror
      // The stalk meets the quarter window at the black mounting plate.
      surface(12,1,(t,f)=>{
        const a=2*PI*t
        point(k*(halfWidth-.135+.19*f),high(mv)-.053+.032*cos(a)+.024*f,
          long(mu)+.048*sin(a),mu,mv+14,.19)
      })
      surface(20,10,(t,f)=>{
        const a=2*PI*t,b=PI*f
        point(k*(halfWidth+.021+.098*cos(a)*sin(b)),high(mv)+.064*cos(b),
          long(mu)+.075*sin(a)*sin(b),fu+16*cos(a)*sin(b),fv-10*cos(b),
          sin(a)<0 ? .18 : .85, sin(a)<0 ? .41 : .12)
      })
      if(car===cars[0]) {
        const [lx,ly,lz]=world(.62*k,high(186),1.816)
        lamps.add(lx,ly,-lz,.69,[.8,.87,1],.87)
      }
    }
    if(car===cars[0]) {
      // The small ivory taxi light has a different aspect from the side.
      surface(24,6,(t,f)=>{
        const a=2*PI*t,r=1-.28*f*f
        point(.152*r*cos(a),1.54+.112*f,.23+.084*r*sin(a),
          973+23*cos(a)*r*Math.sign(sin(a)),36-14*f,.9,0,440+19*sin(a)*r,40-16*f,Math.abs(cos(a))**5)
      })
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('atlas',new T.Float32BufferAttribute(uv,4))
  const props=new T.InterleavedBuffer(new Float32Array(details),5)
  geometry.setAttribute('finish',new T.InterleavedBufferAttribute(props,3,0))
  geometry.setAttribute('arch',new T.InterleavedBufferAttribute(props,2,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  scene.add(new T.Mesh(geometry,new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:{cars:{value:tex.cars},piazza:{value:tex.north}},
    vertexShader:`attribute vec4 atlas;
      attribute vec3 finish;
      attribute vec2 arch;
      varying vec4 st;
      varying vec3 pos,n,coat;
      varying vec2 well;
      void main(){
        pos=position; n=normal; coat=finish; well=arch;
        st=atlas*vec4(1./1536.,-1./1024.,1./1536.,-1./1024.)+vec4(0.,1.,0.,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`uniform sampler2D cars,piazza;
      varying vec4 st;
      varying vec3 pos,n,coat;
      varying vec2 well;
      void main(){
        // The mirror is modeled separately. Keep its mount dark on the glass.
        vec2 px=vec2(st.x,1.-st.y)*vec2(1536.,1024.);
        vec2 mount=px.y<340. ? vec2(522.,128.) : px.y<680. ? vec2(491.,456.) : vec2(495.,796.);
        vec2 q=(px-mount)/vec2(22.,17.);
        vec3 profile=texture2D(cars,st.xy).rgb;
        profile=mix(vec3(.059,.05,.049),profile,smoothstep(.91,1.33,dot(q,q)));
        vec3 base=mix(profile,texture2D(cars,st.zw).rgb,smoothstep(0.,1.,coat.x));
        if(dot(well,well)<1.)discard;
        vec3 view=normalize(cameraPosition-pos);
        vec3 normal=normalize(n);
        vec3 r=reflect(-view,normal);
        vec2 uv=vec2(fract(atan(r.x,r.z)*.31831+.5+pos.x*.04),clamp(.19+.68*r.y,.04,.98));
        vec3 env=mix(textureLod(piazza,uv,3.6).rgb,vec3(.21,.24,.34),smoothstep(.54,.81,r.y));
        float fresnel=pow(1.-min(1.,abs(dot(normal,view))),3.);
        vec3 col=base*coat.y*vec3(.95,.99,1.09)+coat.z*(.35+fresnel)*env;
        gl_FragColor=vec4(col,1.);
      }`
  })))
}
