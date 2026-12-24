// Integrate sunlit spray between the eye and the first visible surface.
// The same light-space visibility drives the beam and the reflected camera.
window.keyholeLight=`
  vec3 scatterLight(vec3 base,vec3 hit) {
    vec3 o=cameraPosition;
    vec3 delta=hit-o;
    float distanceToHit=max(length(delta),.001);
    vec3 v=delta/distanceToHit;
    vec2 start=lightPlane(o)-mouth,dir=v.xy+v.z*sunSlope;
    float a=max(.0000001,dot(dir,dir));
    float t=-dot(start,dir)/a;
    vec2 offset=start+t*dir;
    float rr=11.8-dot(offset,offset);
    if(rr<0.)return base;
    float halfLength=sqrt(rr/a);
    vec2 cut=(vec2(-56.,2.)-o.z)/(abs(v.z)<.00001?.00001:v.z);
    float lo=max(max(0.,t-halfLength),min(cut.x,cut.y));
    float hi=min(min(distanceToHit,t+halfLength),max(cut.x,cut.y));
    if(hi<=lo)return base;
    float forward=pow(sat(dot(v,sunRay())),6.);
    float light=0.,mist=0.;
    float random=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
    const int count=18;
    float stride=(hi-lo)/float(count);
    // Interleave three six-sample strata. Keep the central stratum at
    // the exact reference phase even on the shortest diffuse paths.
    float refinement=max(smoothstep(.14,.19,forward),smoothstep(6.8,7.6,hi-lo));
    for(int j=0;j<6;j++){
      int i=3*j+1;
      float u=lo+(float(i)+.28+.44*random)*stride;
      vec3 p=o+v*u;
      float d=-p.z;
      vec2 q=start+dir*u+mouth;
      vec3 drift=texture2D(grain,(p.xy*vec2(2.1,1.7)+d*vec2(.37,.173)-clock*vec2(.71,.33))/256.).rgb;
      // Finite angular diameter of the sun softens the penumbra with
      // distance. Do not let the drifting particles move the rock shadow.
      float blur=.056+.016*abs(d-42.);
      vec4 through=apertureSample(q,blur);
      float lit=mix(through.r,through.g,smoothstep(39.8,42.6,d));
      lit=mix(lit,through.b,smoothstep(42.7,46.9,d));
      float salt=texture2D(grain,(q*vec2(6.3,5.1)+.57*drift.rg+.035*d)/256.).g;
      float billow=.212+.982*drift.r+.54*drift.b;
      float nearWater=exp(-sq(max(0.,p.y-.31)/1.63));
      float spray=.68+.27*sin(clock*1.046+.37*p.x+.49*d+drift.g*1.4);
      float mouthAir=exp(-sq((d-39.5)*.142));
      float eddy=.56+.91*nearWater*spray;
      float height=smoothstep(-.18,.31,p.y);
      float air=height*billow*(.63+.72*salt)*eddy;
      // Spray is dense inside the opening. The shaft thins rapidly as
      // it travels across the water towards the quieter dry beach.
      air*=(.31*smoothstep(-1.,25.,d)+.89*mouthAir+.39*smoothstep(39.,50.,d))*
        (1.-smoothstep(51.,56.,d));
      float backlit=1.-smoothstep(1.53,2.67,length((q-mouth)*vec2(1.27,.86)));
      light+=lit*air;
      mist+=air*backlit*(.38+.62*lit);
        }
    vec2 central=3.*vec2(light,mist);
    if(refinement>0.){
      for(int j=0;j<12;j++){
        int i=j+j/2+(j%2);
      float u=lo+(float(i)+.28+.44*random)*stride;
      vec3 p=o+v*u;
      float d=-p.z;
      vec2 q=start+dir*u+mouth;
      vec3 drift=texture2D(grain,(p.xy*vec2(2.1,1.7)+d*vec2(.37,.173)-clock*vec2(.71,.33))/256.).rgb;
      // Finite angular diameter of the sun softens the penumbra with
      // distance. Do not let the drifting particles move the rock shadow.
      float blur=.056+.016*abs(d-42.);
      vec4 through=apertureSample(q,blur);
      float lit=mix(through.r,through.g,smoothstep(39.8,42.6,d));
      lit=mix(lit,through.b,smoothstep(42.7,46.9,d));
      float salt=texture2D(grain,(q*vec2(6.3,5.1)+.57*drift.rg+.035*d)/256.).g;
      float billow=.212+.982*drift.r+.54*drift.b;
      float nearWater=exp(-sq(max(0.,p.y-.31)/1.63));
      float spray=.68+.27*sin(clock*1.046+.37*p.x+.49*d+drift.g*1.4);
      float mouthAir=exp(-sq((d-39.5)*.142));
      float eddy=.56+.91*nearWater*spray;
      float height=smoothstep(-.18,.31,p.y);
      float air=height*billow*(.63+.72*salt)*eddy;
      // Spray is dense inside the opening. The shaft thins rapidly as
      // it travels across the water towards the quieter dry beach.
      air*=(.31*smoothstep(-1.,25.,d)+.89*mouthAir+.39*smoothstep(39.,50.,d))*
        (1.-smoothstep(51.,56.,d));
      float backlit=1.-smoothstep(1.53,2.67,length((q-mouth)*vec2(1.27,.86)));
      light+=lit*air;
      mist+=air*backlit*(.38+.62*lit);
          }
    }
    light=mix(central.x,light,refinement);
    mist=mix(central.y,mist,refinement);
    float tau=stride*(light*.139+mist*.033)*(.24+.83*forward);
    float aligned=alignLight*smoothstep(.31,.91,forward);
    tau*=1.+aligned*(.83+.44*smoothstep(28.,44.,-hit.z));
    // Keep the short-wavelength rock detail in the shadow of the roof.
    // Highlights roll off to warm ivory on the far ocean only.
    vec3 color=base;
    float front=smoothstep(.43,.96,-v.z);
    vec2 gate=o.xy+v.xy*((-40.-o.z)/min(-.001,v.z));
    float apertureView=front*(1.-smoothstep(1.39,2.28,length((gate-vec2(.24,1.51))*vec2(1.,.71))));
    float outside=apertureView*smoothstep(50.,58.,-hit.z);
    #ifdef PASSAGE
      // Air inside the lee of the first buttress is clearer than the
      // breaking water behind it. Preserve the rim of the next rib.
      outside=0.;
      float inside=smoothstep(40.6,52.,-hit.z);
      float shaft=smoothstep(.86,.994,forward);
      float shelter=.59+.28*inside+.18*(1.-smoothstep(.51,1.52,hit.y));
      float interior=mix(.91,shelter,shaft)*(1.-.56*smoothstep(2.03,3.16,hit.y));
      tau*=mix(1.,interior,smoothstep(.0,1.,st.x));
    #endif
    float halo=forward*exp(-dot(v.xy-sunSlope,v.xy-sunSlope)*23.);
    float sky=smoothstep(398.,540.,-hit.z);
    float marine=exp(-sq((v.y+.002)/.013));
    vec3 cream=mix(vec3(1.,.873,.37),vec3(1.,.977,.958),sky);
    color=mix(color,cream,outside*(.38+.24*halo+.35*sky));
    color=mix(color,vec3(1.,.901,.558),marine*outside*.79);
    float facing=smoothstep(.52,.975,-v.z);
    float sunlight=exp(-sq(length(v.xy-sunSlope)*118.))*outside;
    color+=sunlight*vec3(.38,.43,.4);
    vec3 energy=vec3(1.049,.652+.091*aligned,.042)*(1.-exp(-tau*vec3(1.57,1.14,.69)));
    vec3 c=color*exp(-tau*vec3(.68,.84,1.22))+energy;
    float throughWater=smoothstep(40.,52.,-hit.z);
    // Mid-distance spray picks up light from the sea, especially when
    // a crest passes the back edge of the opening.
    float echo=smoothstep(.65,.995,forward)*apertureView*throughWater;
    #ifdef PASSAGE
      echo*=.39;
    #endif
    c+=vec3(.093,.073,.031)*echo*(1.-sky);
    c=mix(c,color,clamp(outside*(.87+.13*sky),0.,1.));
    c+=vec3(.052,.036,.011)*facing*halo*apertureView;
    // Light from the unobstructed sea bleeds into the surrounding haze.
    // The radius is in metres at the arch, independent of screen size.
    vec2 radius=(gate-vec2(1.28,1.89))*vec2(1.39,.801);
    float bloom=aligned*exp(-dot(radius,radius))*smoothstep(29.,42.,-hit.z);
    c+=vec3(.37,.164,.038)*bloom;
    return c;
  }
`;
