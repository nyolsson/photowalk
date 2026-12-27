// Two prints, one metric space. Coordinates for walking follow Via dei Fori
// Imperiali. The survey frame for the stonework has its origin at pier zero.
window.romePassage = function romePassage(player, {id, step}) {
  const T = THREE, $ = key => document.getElementById(key);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1.5,.085,650);
  const street = new T.Group(), tex = {};
  const bearing = .154, c = Math.cos(bearing), s = Math.sin(bearing);
  const stops = [
    { id:'arches-after-dark', title:'Arches After Dark', time:'5:55 am',
      lens:'RF 24–70mm F2.8 L IS USM', settings:'46 mm · f/8 · 3.2 s · ISO 100',
      x:0, d:0, y:2.5465, yaw:0, pitch:.0253, roll:.0125, f:1556.6764, cy:712.1643, ratio:4300/2868 },
    { id:'colosseum-at-blue-hour', title:'Colosseum at Blue Hour', time:'6:01 am',
      lens:'EF 16–35mm f/4L IS USM', settings:'23 mm · f/8 · 2 s · ISO 100',
      x:39.409*c+66.7967*s, d:66.7967*c-39.409*s, y:1.4983, yaw:bearing-.2285,
      pitch:.122, roll:-.0051, f:750.6817, cy:829.157, ratio:4300/2867 }
  ];
  street.position.set(-15.9422,0,104.306);
  street.rotation.y = bearing;
  scene.add(street);
  const origin = Number(id === stops[1].id);
  const state = {}, smooth = (a,b,t) => T.MathUtils.smoothstep(t,a,b);
  const dist = (a,b) => Math.hypot(a.x-b.x,a.d-b.d);
  let stop = origin, walking = false, trip, landing, dirty = 2, last = 0, aspect = 1.5;
  const at = i => Object.assign(state,{x:stops[i].x,d:stops[i].d,yaw:stops[i].yaw,pitch:0,zoom:1});
  const refresh = (frames=3) => {
    dirty = Math.max(dirty,frames);
    if (!walking && stop!==origin && window.walkTextures) WalkMaps.showPrint(window.walkTextures.other);
  };
  const ground = d => .9482 * Math.max(0,1-d/54);
  at(origin);

  // The two photographs have different crops and vertical lens shifts.
  // Keep the optical centre in the same 1000-unit film coordinates as f.
  function pose(cam,x,d,y,yaw,pitch,roll,f,cy,ratio,height=1) {
    cam.position.set(-15.9422+c*x-s*d,y,104.306-s*x-c*d);
    cam.rotation.set(pitch,bearing-yaw,roll,'YXZ');
    const half = 500 * height;
    cam.fov = 360/Math.PI*Math.atan(half/f);
    cam.aspect = ratio;
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[9] = (cy-500)/half;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
  }

  const phase = {value:origin}, departure = {value:0};
  const frame={value:new T.Vector2()},widthRatio={value:1.5};
  let printOverlay;

  // A single batch can span most of Rome. Its indices follow construction
  // order, so short consecutive runs usually cover just one patch of ground.
  // Keep all vertices and indices in place and bound those runs once.
  const batches = [], instances = [], frustum = new T.Frustum(), viewProjection = new T.Matrix4();

  // Rails, curbs and lamps share a handful of meshes along the whole route.
  // Keep their full bounds independent of the visible count, including when
  // the first view faces away from every instance.
  function prepareInstances(mesh) {
    if (mesh.count<200 || mesh.material.isShaderMaterial) return;
    const matrix = new T.Matrix4(), part = new T.Box3(), blocks = [];
    mesh.computeBoundingSphere();
    mesh.geometry.computeBoundingBox();
    for (let start=0;start<mesh.count;start+=4) {
      const end = Math.min(start+4,mesh.count), box = new T.Box3();
      for (let i=start;i<end;i++) {
        mesh.getMatrixAt(i,matrix);
        matrix.premultiply(mesh.matrixWorld);
        box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(matrix));
      }
      blocks.push({start,end,box:box.expandByScalar(.01),visible:true});
    }
    const buffers = [mesh.instanceMatrix,mesh.instanceColor].filter(Boolean).map(attribute => {
      attribute.setUsage(T.DynamicDrawUsage);
      return {attribute,source:attribute.array.slice()};
    });
    instances.push({mesh,blocks,buffers});
  }

  function prepareBatches() {
    scene.updateMatrixWorld(true);
    const point = new T.Vector3(), stride = 3*128;
    scene.traverse(mesh => {
      if (!mesh.isMesh || !mesh.frustumCulled) return;
      const {geometry,material} = mesh;
      if (Array.isArray(material) || material.transparent) return;
      if (mesh.isInstancedMesh) return prepareInstances(mesh);
      if (geometry.groups.length || !geometry.index || geometry.index.count < 3*7500) return;
      const indices = geometry.index.array, position = geometry.attributes.position;
      const blocks = [], seen = new Uint32Array(position.count);
      for (let start=0;start<indices.length;start+=stride) {
        const end = Math.min(start+stride,indices.length), box = new T.Box3();
        for (let j=start;j<end;j++) {
          const i = indices[j];
          if (seen[i]>start) continue;
          seen[i] = end;
          point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
          box.expandByPoint(point);
        }
        blocks.push({start,end,box:box.expandByScalar(.01)});
      }
      batches.push({mesh,blocks,material,ranges:[]});
      // Three uses geometry groups only with a material array.
      mesh.material = [material];
      geometry.addGroup(0,indices.length,0);
    });
  }

  // Only repack when a block crosses the frustum. Keep original draw order
  // and copy colours with transforms, so even coplanar details stay stable.
  function cullInstances({mesh,blocks,buffers}) {
    let changed = false;
    for (const block of blocks) {
      const visible = frustum.intersectsBox(block.box);
      if (visible!==block.visible) changed = true;
      block.visible = visible;
    }
    if (!changed) return;
    let count = 0;
    for (const {start,end,visible} of blocks) {
      if (!visible) continue;
      for (const {attribute,source} of buffers) {
        const {array,itemSize} = attribute;
        for (let i=start*itemSize,j=count*itemSize;i<end*itemSize;i++,j++) array[j] = source[i];
      }
      count += end-start;
    }
    mesh.count = count;
    if (!count) return;
    for (const {attribute} of buffers) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,count*attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  function cullBatches() {
    frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const group of instances) cullInstances(group);
    for (const {mesh,blocks,ranges} of batches) {
      // Bridge short gaps between visible blocks to avoid tiny draw calls.
      // Reuse the range objects as the camera moves.
      const groups = mesh.geometry.groups;
      let n = 0, end = -Infinity, range;
      for (const block of blocks) {
        if (!frustum.intersectsBox(block.box)) continue;
        if (block.start-end>3*1024) {
          range = ranges[n] ??= {start:0,count:0,materialIndex:0};
          range.start = block.start;
          groups[n++] = range;
        }
        end = block.end;
        range.count = end-range.start;
      }
      groups.length = n;
    }
  }

  const sceneryMaps = new Set();
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    // PhotoWalk disposes each mesh's single material after this hook.
    for (const {mesh,material} of batches) {
      mesh.geometry.clearGroups();
      mesh.material = material;
    }
    batches.length = 0;
    instances.length = 0;
    // Procedural maps are shared by meshes and shaders. The two print
    // textures belong to PhotoWalk, which releases them after this hook.
    scene.traverse(mesh => {
      if (mesh.isInstancedMesh) mesh.dispose();
      const material = mesh.material;
      if (material?.map) sceneryMaps.add(material.map);
      if (material?.uniforms) {
        for (const {value} of Object.values(material.uniforms)) {
          if (value?.isTexture) sceneryMaps.add(value);
        }
      }
    });
    for (const map of Object.values(tex)) sceneryMaps.delete(map);
    for (const map of sceneryMaps) map.dispose();
    sceneryMaps.clear();
  }

  // Load the programs, geometry and procedural maps behind the camera
  // before the first turn. Only shade a tiny area under the entry cover.
  function prepareView(renderer) {
    const rect = renderer.getScissor(new T.Vector4()), test = renderer.getScissorTest();
    const culled = [];
    scene.traverse(o => {
      if ((o.isMesh || o.isSprite) && o.frustumCulled) culled.push(o);
    });
    try {
      for (const o of culled) o.frustumCulled = false;
      renderer.setScissor(0,0,1,1);
      renderer.setScissorTest(true);
      renderer.render(scene,camera);
    } finally {
      for (const o of culled) o.frustumCulled = true;
      renderer.setScissor(rect);
      renderer.setScissorTest(test);
    }
  }

  async function build(renderer, detail) {
    // The scenery is already bundled with the page. Decode it concurrently
    // and give the larger print pack a head start, even on a direct visit.
    const pending = [detail];
    function loadMap(src, ready) {
      const map = new T.Texture();
      sceneryMaps.add(map);
      pending.push(WalkMaps.decode(src).then(image => {
        if (disposed) return;
        map.image = image;
        map.needsUpdate = true;
        ready?.(map);
        renderer.initTexture(map);
      }, error => console.warn('Unable to load scenery texture', error)));
      return map;
    }

    const projectors = stops.map(({x,d,y,yaw,pitch,roll,f,cy,ratio}) => {
      const lens = camera.clone();
      pose(lens,x,d,y,yaw,pitch,roll,f,cy,ratio);
      return new T.Matrix4().multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
    });
    const uniforms = {
      printA:{value:origin ? tex.other : tex.print}, printB:{value:origin ? tex.print : tex.other},
      lensA:{value:projectors[0]}, lensB:{value:projectors[1]}, phase, departure, frame, widthRatio
    };
    scene.fog = new T.FogExp2(0x596489,.0023);
    printOverlay = window.romeColosseum(T,scene,uniforms);
    window.romePiazza(T,street,uniforms,ground,loadMap);
    const podium=window.romePodium(T,street,ground,loadMap);
    window.romePerimeter(T,street,uniforms,ground,loadMap,podium.children[0].material.map);
    window.romeVia(T,street,ground,loadMap);
    window.romeGardens(T,street,ground,loadMap);
    const arch = window.buildConstantine(T,loadMap);
    arch.rotation.y = -Math.PI/2+.065;
    arch.position.set(117,0,-61);
    street.add(arch);
    scene.add(new T.HemisphereLight(0xb9d5ff,0xd4ac8c,1.5));
    const sun = new T.DirectionalLight(0xffcf9a,1.4);
    sun.position.set(-55,44,31);
    scene.add(sun);
    prepareBatches();
    await Promise.all(pending);
    if (!disposed) prepareView(renderer);
  }

  function size() {
    aspect = innerWidth/innerHeight;
    player.renderer?.setPixelRatio(Math.min(devicePixelRatio,player.coarse ? 1.55 : 2));
    player.renderer?.setSize(innerWidth,innerHeight,false);
    refresh();
  }

  function draw() {
    const {x,d,pitch,yaw,zoom} = state;
    const a = dist(state,stops[0]), b = dist(state,stops[1]);
    const i = +(b<a), lens = stops[i];
    // Walking away changes the lens. A pan in place should neither zoom
    // the camera nor drop the heavily shifted Blue Hour horizon. Start
    // releasing that shift during the slower first steps across the piazza.
    const free = i ? smooth(0,1,2*b/(16+b)) : smooth(0,21,a);
    const mix = (v,w) => T.MathUtils.lerp(v,w,free);
    phase.value = smooth(8,86,Math.max(d,0)+Math.max(0,x)*.7);
    departure.value = smooth(.1,5,a);
    widthRatio.value = aspect;
    const turning = Math.hypot(2*Math.sin(.5*(yaw-lens.yaw)),pitch,zoom-1);
    const exposure = (1-smooth(0,1.75,Math.min(a,b)))*(1-smooth(0,.12,turning));
    // Match the contained print at either tripod, including portrait screens.
    // Release the framing by distance only, so looking around cannot zoom.
    const fit = Math.max(1,lens.ratio/aspect);
    const walkHeight = T.MathUtils.clamp(1.5/aspect,.82,1.52);
    // Blue Hour's wider lens needs a longer blend on tall screens. Both
    // views reach the same walking lens before the 38.8 m midpoint.
    const height = T.MathUtils.lerp(fit,walkHeight,i ? smooth(0,37,b) : free);
    frame.value.set(height,i ? -exposure : exposure);
    // Ease out of the off-centre crop when tilting to the pavement or
    // zenith. Blend angles so dragging up keeps moving the view up.
    const aim = free+(1-free)*smooth(0,pitch<0 ? .46 : 1.04,Math.abs(pitch));
    const tilt = pitch+T.MathUtils.lerp(lens.pitch,.085,aim), f = mix(lens.f,885)*zoom;
    const offset = T.MathUtils.lerp(Math.atan((lens.cy-500)/lens.f),Math.atan(48/(885*zoom)),aim);
    // Shift the lens partway down to reduce keystone on the street,
    // keeping the chosen centre ray even at non-default zoom.
    const shift=.64*Math.min(.4,Math.max(0,-tilt))*aim*
      smooth(.01,.21,-tilt)*(1-smooth(.43,1.16,-tilt));
    const centre=500+f*Math.tan(offset-shift);
    pose(camera,x,d,1.4983+ground(d)+.1*(1-smooth(0,56,d)),yaw,
      tilt+shift,mix(lens.roll,0),f,centre,aspect,height);
    if (printOverlay) printOverlay.visible = frame.value.y !== 0;
    cullBatches();
    player.renderer.render(scene,camera);
    dirty = Math.max(0,dirty-1);
  }

  // The exit changes at the camera, never simply on starting a crossing.
  function arrive(i,notify=true) {
    stop = i;
    const here = stops[stop], there = stops[1-stop];
    MuseumVisit.arrive(here.id);
    player.canvas.setAttribute?.('aria-label','Explore '+here.title);
    document.title = $('print').alt = $('aboutTitle').textContent =
      $('title').querySelector('h1').textContent = here.title;
    for (const key of ['lens','time','settings']) $(key).textContent = here[key];
    $('destination').textContent = there.title;
    $('nextPrint').src = '../thumbs/'+there.id+'.webp';
    const exit = $('returnToMuseum');
    if (exit) {
      if (!exit.classList.contains('paired')) {
        exit.classList.add('paired');
        exit.lastChild.remove();
        exit.insertAdjacentHTML('beforeend','<span><span id="exitAction">Exit to museum</span><span id="exitPrint"></span></span>');
      }
      $('exitPrint').textContent = here.title;
      exit.title = 'Return through '+here.title+' (Esc)';
    }
    if (notify) $('arrival').textContent = 'You reached '+here.title+'. Exit to the museum through this photograph.';
  }

  function finish() {
    trip = null;
    $('action').textContent = 'Walk to';
    $('direction').setAttribute('d','M4 12h16m-7-7 7 7-7 7');
  }
  function interrupt() {
    landing = null;
    finish();
  }
  function clearMotion() {
    interrupt();
    player.navigation.reset();
    player.keys.clear();
    player.showKeys();
  }
  function home() {
    clearMotion();
    walking = player.want = false;
    at(stop);
    const maps = window.walkTextures || window.walkEntry;
    if (maps) WalkMaps.showPrint(maps[stop === origin ? 'print' : 'other']);
    document.body.classList.remove('opening','walk');
    player.message('');
  }
  function enter() {
    if (player.failed) return;
    if (!player.ready) { player.want = true; return; }
    walking = true;
    arrive(stop,false);
    draw();
    document.body.classList.add('walk');
    player.canvas.focus({preventScroll:true});
  }

  // Slip along the edges of the raised temple and the planted areas.
  // The two legs overlap at the wide plaza, ending beside the outer curb.
  function open(x,d) {
    if (x < -3.2 || x > 70 || d < 0 || d > 77) return false;
    if (d < 53 && x > 3.18) return false;
    if (d > 68 && (x < 17 || x > 61)) return false;
    return true;
  }
  function move(dx,dd) {
    if (open(state.x+dx,state.d)) state.x += dx;
    if (open(state.x,state.d+dd)) state.d += dd;
    if (dist(state,stops[1-stop])<3.6) arrive(1-stop);
    refresh(1);
  }

  // The two directions have different views. Look across the piazza at
  // Constantine on the way out, down the avenue to the Vittoriano on the
  // way back. Continue the last turn through 2π to face the first print.
  function heading(i,x,d) {
    if (!i) return T.MathUtils.lerp(-2*Math.PI,-3.11+1.57*smooth(1,27,x),smooth(0,40,d));
    const reveal = smooth(30,61,d)*(1-smooth(6,47,x));
    return T.MathUtils.lerp(stops[1].yaw*smooth(12,48,x),1.10+.24*(1-smooth(.6,1.35,aspect)),reveal);
  }
  function crossing(i) {
    clearMotion();
    const end = stops[i], start = {...state};
    const points = [new T.Vector2(start.x,start.d)];
    if (i && start.d<53) {
      if (start.d<46) points.push(new T.Vector2(0,46));
      points.push(new T.Vector2(1,54),new T.Vector2(8,59));
    } else if (!i && start.d>=53) {
      if (start.d>68) points.push(new T.Vector2(18,66));
      if (start.x>14) points.push(new T.Vector2(10,60));
      points.push(new T.Vector2(1,55),new T.Vector2(0,46));
    }
    points.push(new T.Vector2(end.x,end.d));
    const route = new T.SplineCurve(points), length = route.getLength();
    // Like the other walks, use the museum's own motion switch for navigation.
    trip = {i,start,route,time:0,duration:MuseumVisit.motionEnabled ? Math.max(2,length/6.35) : 0};
    $('action').textContent = 'Pause walk';
    $('direction').setAttribute('d','M8 5v14M16 5v14');
    player.canvas.focus({preventScroll:true});
    if (!trip.duration) travel(0);
  }
  $('path').onclick = () => trip ? interrupt() : crossing(1-stop);

  // Keep the visitor's view through the bends. Another drag or wheel
  // gesture starts from the current angle, even during the last turn.
  function lookAround() {
    landing = trip?.i == null ? null : {i:trip.i};
  }

  const turnTime = i => i ? 2.2 : 3.8;
  function frameLanding(dt) {
    if (player.navigation.looking) {
      if (trip) landing.start = null;
      else landing = null; // Still holding at arrival. Leave the camera alone.
      return;
    }
    // Let the touch filter consume the last pixels before sampling the view.
    if (player.navigation.pending) return;
    const {i} = landing;
    if (!landing.start) {
      const remaining = trip ? trip.duration-trip.time : 0;
      if (remaining > turnTime(i)) return;
      const {yaw,pitch,zoom} = state, delta = stops[i].yaw-yaw;
      const turn = Math.atan2(Math.sin(delta),Math.cos(delta));
      landing.start = {yaw,pitch,zoom,turn};
      // A late release can finish turning at the tripod without a snap.
      landing.duration = Math.max(remaining+dt,.5,.6*Math.hypot(turn,pitch));
      landing.time = 0;
    }
    landing.time += dt;
    const {yaw,pitch,zoom,turn} = landing.start;
    const blend = smooth(0,landing.duration,landing.time);
    state.yaw = yaw+turn*blend;
    state.pitch = pitch*(1-blend);
    state.zoom = T.MathUtils.lerp(zoom,1,blend);
    if (!trip && blend===1) {
      at(i);
      landing = null;
    }
    refresh(1);
  }

  function travel(dt) {
    const {route,start,i,duration} = trip;
    trip.time += dt;
    const t = duration ? Math.min(1,trip.time/duration) : 1;
    // Short acceleration ramps, then a steady pace along the curve.
    const r = .13;
    const p = (t<r ? .5*t*t/r : t>1-r ? 1-r-.5*(1-t)*(1-t)/r : t-r*.5)/(1-r);
    const point = route.getPointAt(p);
    if (i == null) {
      const dx = point.x-state.x, dd = point.y-state.d;
      const steps = Math.max(1,Math.ceil(Math.hypot(dx,dd)/.1));
      for (let j=0;j<steps;++j) move(dx/steps,dd/steps);
      if (t===1 || !open(point.x,point.y)) interrupt();
      return;
    }
    state.x = point.x; state.d = point.y;
    if (!landing) {
      const reveal = smooth(30,61,state.d)*(1-smooth(6,47,state.x));
      const lead = duration ? smooth(0,Math.min(.42,turnTime(i)/duration),t) : 1;
      const correction = start.yaw-heading(i,start.x,start.d);
      state.yaw = heading(i,state.x,state.d)+(1-lead)*Math.atan2(Math.sin(correction),Math.cos(correction));
      const pitch = i ? .11-.097*reveal : -.045;
      state.pitch = (1-lead)*start.pitch+lead*pitch*smooth(0,18,Math.min(dist(state,stops[0]),dist(state,stops[1])));
      state.zoom = T.MathUtils.lerp(start.zoom,1,lead);
      if (t===1) at(i);
    }
    if (t===1) {
      finish();
      arrive(i);
    }
    refresh(1);
  }

  function target(x,y) {
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera);
    if (ray.ray.direction.y>=-.01) return;
    let point;
    for (let j=0;j<3;++j) {
      const dy = ground(point ? -point.z : state.d)-camera.position.y;
      point = street.worldToLocal(ray.ray.at(dy/ray.ray.direction.y,new T.Vector3()));
    }
    const length = Math.hypot(state.x-point.x,state.d+point.z);
    if (length<.1) return;
    clearMotion();
    trip = {route:new T.LineCurve(new T.Vector2(state.x,state.d),new T.Vector2(point.x,-point.z)),
      time:0,duration:MuseumVisit.motionEnabled ? length/4 : 0};
  }

  function animate(now) {
    player.frame = requestAnimationFrame(animate);
    const dt = Math.min(.1,(now-last)/1000);
    last = now;
    if (!walking || player.info.open || !player.ready || document.hidden) return;
    player.navigation.step(dt,now);
    if (trip) travel(dt);
    else step(dt,state.yaw,move);
    if (landing) frameLanding(dt);
    if (dirty) draw();
  }

  return {id,scene,camera,tex,state,size,build,draw,enter,home,animate,target,interrupt,lookAround,clearMotion,
    refresh,dispose,splats:false,preloadMs:500,get walking(){return walking;},
    configureMap(key,map) { map.colorSpace = T.SRGBColorSpace; map.anisotropy = player.coarse ? 2 : 5; }
  };
};
