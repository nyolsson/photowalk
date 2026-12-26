import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const THREE = runInNewContext(read('vendor/three.min.js') + '\nTHREE');
const passage = read('3d/arches-after-dark/passage.js');
const arches = 'arches-after-dark', blue = 'colosseum-at-blue-hour';
const titles = { [arches]:'Arches After Dark', [blue]:'Colosseum at Blue Hour' };
const noop = () => {};
const loadMap = () => new THREE.Texture();

// Exercise the real cameras, curves and player hooks without a WebGL context.
function setup(id=arches, {motionEnabled=true, reduced=false}={}) {
  const arrivals = [], prints = [], nodes = {};
  const element = key => nodes[key] ??= {setAttribute:noop, querySelector:() => element('heading')};
  const classes = {add:noop, remove:noop, contains:() => true};
  element('returnToMuseum').classList = classes;
  const document = {getElementById:element, body:{classList:classes}};
  const window = {walkTextures:{print:id, other:id===arches ? blue : arches}};
  runInNewContext(passage, {
    window, document, THREE, innerWidth:390, innerHeight:730, requestAnimationFrame:noop,
    matchMedia:query => ({matches:reduced && query.includes('prefers-reduced-motion')}),
    MuseumVisit:{motionEnabled, arrive:stop => arrivals.push(stop)},
    WalkMaps:{showPrint:print => prints.push(print), decode:async src => ({src})}
  });
  const player = {
    ready:true, info:{}, canvas:{focus:noop}, renderer:{render:noop}, keys:new Set(),
    navigation:{step:noop, reset:noop}, showKeys:noop, message:noop
  };
  let now = 0, stride;
  const walk = window.romePassage(player, {id, step(dt,yaw,move) {
    if (stride) move(...stride);
  }});
  walk.enter();
  function advance(frames, dx, dd) {
    stride = dx == null ? null : [dx,dd];
    for (let i=0;i<frames;i++) walk.animate(now+=100);
  }
  function checkExit(here) {
    assert.equal(arrivals.at(-1),here);
    assert.equal(nodes.exitPrint.textContent,titles[here]);
    assert.equal(nodes.destination.textContent,titles[here===arches ? blue : arches]);
  }
  return {walk, window, arrivals, prints, advance, checkExit, guide:() => nodes.path.onclick()};
}

test('the covered draw includes off-camera scenery and restores scissoring and culling on failure', async () => {
  const {walk,window} = setup();
  const near = new THREE.Mesh(), far = new THREE.Mesh();
  near.frustumCulled = false;
  const print = Promise.withResolvers();
  let uploaded, drawn = false, scissor = new THREE.Vector4(2,3,4,5), test = false;
  Object.assign(window,{
    romePiazza(T,street,uniforms,ground,load) {
      far.material.map = load('stone');
      street.add(near,far);
    },
    romePodium:() => ({children:[near]}), buildConstantine:() => new THREE.Group(),
    romeColosseum:noop, romePerimeter:noop, romeVia:noop, romeGardens:noop
  });
  const building = walk.build({
    getScissor:rect => rect.copy(scissor), getScissorTest:() => test,
    setScissor:(x,y,w,h) => x.isVector4 ? scissor.copy(x) : scissor.set(x,y,w,h),
    setScissorTest:value => test = value,
    initTexture(map) { uploaded = map.image.src; },
    render() {
      drawn = true;
      assert.equal(far.frustumCulled,false);
      assert.equal(test,true);
      assert.deepEqual([...scissor],[0,0,1,1]);
      throw Error('render failure');
    }
  },print.promise);
  await new Promise(setImmediate);
  assert.equal(uploaded,'stone');
  assert.equal(drawn,false);
  print.resolve();
  await assert.rejects(building,/render failure/);
  assert.equal(test,false);
  assert.deepEqual([...scissor],[2,3,4,5]);
  assert.equal(near.frustumCulled,false);
  assert.equal(far.frustumCulled,true);
});

test('exiting Rome releases scenery once, leaves both prints to PhotoWalk and stops late uploads', async () => {
  for (const early of [false,true]) {
    const {walk,window} = setup(blue);
    const print = walk.tex.print = new THREE.Texture(), other = walk.tex.other = new THREE.Texture();
    const leaves = new THREE.DataTexture(), shade = new THREE.CanvasTexture();
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map:leaves}),2);
    let stone, ready = 0, uploads = 0, draws = 0;
    Object.assign(window,{
      romePiazza(T,street,uniforms,ground,load) {
        stone = load('stone',map => { ready++; posts.material.bumpMap = map; });
        const shader = new T.ShaderMaterial({uniforms:{...uniforms,shade:{value:shade},leaves:{value:leaves}}});
        street.add(posts,new T.Mesh(new T.PlaneGeometry(),shader));
      },
      romePodium:() => ({children:[posts]}), buildConstantine:() => new THREE.Group(),
      romeColosseum:noop, romePerimeter:noop, romeVia:noop, romeGardens:noop
    });
    const building = walk.build({
      getScissor:rect => rect, getScissorTest:() => false, setScissor:noop, setScissorTest:noop,
      initTexture:() => uploads++, render:() => draws++
    });
    const resources = [posts,leaves,shade,stone,print,other];
    const releases = resources.map(() => 0);
    resources.forEach((item,i) => item.addEventListener('dispose',() => releases[i]++));
    if (early) walk.dispose();
    await building;
    walk.dispose();
    walk.dispose();
    assert.deepEqual(releases,[1,1,1,1,0,0]);
    assert.deepEqual([ready,uploads,draws],early ? [0,0,0] : [1,1,1]);
  }
});

test('turning away and back restores the visible geometry, transforms and colours', async () => {
  const {walk,window} = setup();
  const material = new THREE.MeshBasicMaterial();
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(),material,203);
  const matrix = new THREE.Matrix4(), colour = new THREE.Color();
  for (let i=0;i<posts.count;i++) {
    posts.setMatrixAt(i,matrix.makeTranslation(i/200,2.5,i<100 ? 15 : -15));
    posts.setColorAt(i,colour.setRGB(i/256,.25,.5));
  }
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({transparent:true}),203);
  // Two stretches of indexed masonry, on opposite sides of the camera.
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position',new THREE.Float32BufferAttribute([
    -1,2,15, 1,2,15, 0,3,15, -1,2,-15, 1,2,-15, 0,3,-15
  ],3));
  wall.setIndex(Array.from({length:8192*3},(_,i) => i%3+(i<4096*3 ? 0 : 3)));
  const stone = new THREE.Mesh(wall,material);
  Object.assign(window,{
    romePiazza(T,street) { street.add(posts,glow,stone); },
    romePodium:() => ({children:[{material}]}), buildConstantine:() => new THREE.Group(),
    romeColosseum:noop, romePerimeter:noop, romeVia:noop, romeGardens:noop
  });
  await walk.build({
    getScissor:rect => rect.set(1,2,3,4), getScissorTest:() => false,
    setScissor:noop, setScissorTest:noop, render:noop
  });
  for (const yaw of [Math.PI/2,0,Math.PI,Math.PI/2,Math.PI,0]) {
    walk.state.yaw = yaw;
    walk.draw();
    assert.equal(glow.count,203);
    if (yaw===Math.PI/2) {
      assert.equal(posts.count,0);
      assert.equal(wall.groups.length,0);
      continue;
    }
    const first = yaw===0 ? 100 : 0;
    assert.equal(posts.count,first ? 103 : 100);
    for (let i=0;i<posts.count;i++) {
      posts.getMatrixAt(i,matrix);
      posts.getColorAt(i,colour);
      assert.equal(matrix.elements[12],Math.fround((first+i)/200));
      assert.equal(colour.r,(first+i)/256);
    }
    assert.equal(wall.groups.length,1);
    assert.equal(wall.groups[0].start,first ? 4096*3 : 0);
    assert.equal(wall.groups[0].count,4096*3);
    const version = posts.instanceMatrix.version;
    walk.draw();
    assert.equal(posts.instanceMatrix.version,version);
  }
  walk.dispose();
  assert.equal(stone.material,material);
  assert.equal(wall.groups.length,0);
});

test('the guided round trip swaps the exit and the original frame only on arrival', () => {
  const {walk, guide, advance, checkExit, prints} = setup();
  for (const [from,to] of [[arches,blue],[blue,arches]]) {
    guide();
    advance(45);
    checkExit(from);
    advance(250);
    checkExit(to);
    assert.deepEqual({...walk.state},{...setup(to).walk.state});
    walk.home();
    assert.equal(prints.at(-1),to);
    if (to===blue) walk.enter();
  }
});

test('pausing or taking manual control retains the last camera reached', () => {
  const {walk, guide, advance, arrivals, checkExit, prints} = setup(blue);
  for (const cancel of [guide,walk.interrupt]) {
    const start = {...walk.state};
    guide();
    advance(35);
    const paused = {...walk.state};
    assert.notDeepEqual(paused,start);
    cancel();
    advance(250);
    assert.deepEqual({...walk.state},paused);
    checkExit(blue);
  }
  assert.deepEqual(arrivals,[blue]);
  walk.home();
  assert.deepEqual(prints,[blue]);
});

test('walking around the corner manually updates the exit in both directions', () => {
  const {advance, arrivals, checkExit} = setup();
  advance(600,0,.1);
  checkExit(arches);
  advance(490,.1,0);
  checkExit(blue);
  advance(490,-.1,0);
  checkExit(blue);
  advance(600,0,-.1);
  checkExit(arches);
  assert.deepEqual(arrivals,[arches,blue,arches]);
});

test('system Reduce Motion keeps visitor-initiated walks moving in both directions', () => {
  for (const [from,to] of [[arches,blue],[blue,arches]]) {
    const {walk, guide, advance, checkExit} = setup(from,{reduced:true});
    const start = {...walk.state};
    guide();
    advance(30);
    checkExit(from);
    assert.notDeepEqual({...walk.state},start);
    advance(200);
    checkExit(to);
    assert.deepEqual({...walk.state},{...setup(to).walk.state});
  }
});

test('targeting the ground keeps the same walking pace with system Reduce Motion', () => {
  const normal = setup(), reduced = setup(arches,{reduced:true});
  for (const {walk,advance} of [normal,reduced]) {
    walk.target(195,660);
    advance(5);
  }
  const midway = normal.walk.state.d;
  assert.ok(midway>0);
  assert.equal(reduced.walk.state.d,midway);
  reduced.advance(100);
  assert.ok(reduced.walk.state.d>midway);
  const off = setup(arches,{motionEnabled:false});
  off.walk.target(195,660);
  off.advance(1);
  assert.ok(Math.abs(off.walk.state.d-reduced.walk.state.d)<1e-8);
});

test('switching off motion in the museum still allows an immediate crossing', () => {
  for (const reduced of [false,true]) {
    const {walk, guide, checkExit, arrivals} = setup(blue,{motionEnabled:false,reduced});
    const start = {...walk.state};
    guide();
    checkExit(arches);
    assert.deepEqual([walk.state.x,walk.state.d],[0,0]);
    guide();
    checkExit(blue);
    assert.deepEqual({...walk.state},start);
    assert.deepEqual(arrivals,[blue,arches,blue]);
  }
});

test('the two cameras align the roof corner and a middle arch with the finished prints', () => {
  // Measured in a 1500 × 1000 crop of each print, with tolerance for uneven stonework.
  for (const [id,roof,arch] of [[arches,[1143,42],[789,507]],[blue,[430,182],[176,677]]]) {
    const {walk} = setup(id);
    function check(point,[x,y]) {
      const p = new THREE.Vector3(...point).project(walk.camera);
      const error = Math.hypot((1+p.x)*750-x,(1-p.y)*500-y);
      assert.ok(error < 10,`${id} landmark at ${x},${y} missed by ${error} px`);
    }
    check([-6.772,49.965,-.538],roof);
    check([-30.004,19.81,-5.193],arch);
  }
});

test('the west wall samples complete Blue Hour bays and only opens the upper recesses to the sky', () => {
  const {window,walk} = setup(blue);
  runInNewContext(read('3d/arches-after-dark/colosseum.js'),{window});
  window.romeColosseum(THREE,walk.scene,{});
  const wall = walk.scene.children.find(m => m.name.startsWith('Flavian'));
  const {position,baySample} = wall.geometry.attributes;
  const pier = (x,z) => Math.atan2(x,z+89.28)*89.28/6.8;
  let solid = 0, open = 0;
  for (let i=0;i<position.count;i+=4) {
    const u = pier(position.getX(i),position.getZ(i));
    const through = baySample.getZ(i);
    if (!through && (u>=-5 || position.getY(i)<37.08)) continue;
    let source = 0, shift;
    for (let j=i;j<i+4;j++) {
      const x = position.getX(j), y = position.getY(j), z = position.getZ(j);
      const sample = pier(baySample.getX(j),baySample.getY(j));
      source += sample/4;
      // Never interpolate across a wrap in the photo inside a single face.
      shift ??= Math.round(sample-pier(x,z));
      assert.ok(Math.abs(sample-pier(x,z)-shift)<1e-4);
      assert.equal(baySample.getZ(j),through);
      if (through) {
        assert.ok(y>=24.48-1e-4 && y<=32.14+1e-4);
        assert.ok(Math.abs(Math.hypot(x,z+89.28)-(89.28-3))<1e-4);
      }
    }
    assert.ok(source>=(through ? -3 : -5)-1e-4 && source<=-1+1e-4);
    if (through) open++;
    else solid++;
  }
  assert.ok(solid && open);
});

test('the road beyond the Arches crossing rises clear of both planted banks', () => {
  const street=new THREE.Group(), trees=[];
  const window={RomeStreet:{palazzi:'',ridge:''},romePavingMaps:{},romeBasoli:noop,romeOlives:noop,
    romePines:(_,group,positions)=>trees.push(...positions)};
  const context={fillRect:noop,save:noop,restore:noop,translate:noop,scale:noop,
    setTransform:noop,createRadialGradient:()=>({addColorStop:noop}),
    beginPath:noop,moveTo:noop,lineTo:noop,fill:noop};
  const document={createElement:()=>({getContext:()=>context})};
  const T=THREE;
  const uniforms={phase:{value:0},printB:{value:new T.Texture()}};
  const ground=d=>.9482*Math.max(0,1-d/54);
  for(const file of ['piazza','perimeter','gardens']) {
    runInNewContext(read('3d/arches-after-dark/'+file+'.js'),{window,document});
  }
  window.romePiazza(T,street,uniforms,ground,loadMap);
  window.romePerimeter(T,street,uniforms,ground,loadMap,new T.Texture());
  window.romeGardens(T,street,ground,loadMap);
  street.updateMatrixWorld();
  const road=street.getObjectByName('Uphill avenue');
  const paving=street.getObjectByName('Sampietrini');
  assert.equal(road.material.uniforms.lane.value,paving.material.uniforms.lane.value);
  assert.equal(road.material.uniforms.phase,paving.material.uniforms.phase);
  const banks=['Garden terraces','Planted banks','Travertine and exposed foundations',
    'Grass and worn earth','Clumps of grass'].map(name=>street.getObjectByName(name));
  // UV seams still have separate vertices. Neither pole of a foliage
  // cluster should emit triangles with two coincident corners.
  const grove=street.getObjectByName('Planted banks').geometry;
  const point=new T.Vector3(), next=new T.Vector3();
  for(let i=0;i<grove.index.count;i+=3) {
    for(let j=0;j<3;j++) {
      point.fromBufferAttribute(grove.attributes.position,grove.index.getX(i+j));
      next.fromBufferAttribute(grove.attributes.position,grove.index.getX(i+(j+1)%3));
      assert.ok(!point.equals(next));
    }
  }
  const ray=new T.Raycaster();
  const surface=(x,d,mesh=road)=>{
    ray.set(new T.Vector3(x,10,-d),new T.Vector3(0,-1,0));
    return ray.intersectObject(mesh)[0]?.point;
  };
  // Flush curb ramps on both sides and no visible step at the crossing.
  for(const x of [-27.5,-21.5,-15.55]) {
    assert.ok(Math.abs(surface(x,72.45).y-surface(x,72.35,paving).y)<.015);
  }
  assert.ok(surface(-22,75).y<.1);
  const turf=street.getObjectByName('Grass and worn earth');
  for(const x of [-33,-17]) {
    const h=surface(x,84,turf)?.y;
    assert.ok(h>.3 && h<.6,'turf faces upwards on both verges');
  }
  for(const [x,,z] of trees) {
    assert.ok(!surface(x,-z),`tree in the road at ${x},${-z}`);
  }
  // At the camera and a few strides past the print blend, the far
  // lanes must remain in view through the notch in the old backdrop.
  for(const d of [0,6]) {
    const eye=new T.Vector3(0,ground(d)+1.5983,-d);
    for(const [x,depth] of [[-63,220],[-73,255]]) {
      const far=surface(x,depth);
      assert.ok(far.y>2 && far.y<4);
      ray.set(eye,far.clone().sub(eye).normalize());
      const first=ray.intersectObjects([road,...banks])[0];
      assert.equal(first.object.name,road.name);
      assert.ok(first.point.distanceTo(far)<.1);
    }
  }
});

test('the return skyline matches the pavilion and dome lantern in frame 0877', () => {
  const window = {RomeStreet:{}, romePines:noop};
  const street = new THREE.Group(), ground = () => 1;
  runInNewContext(read('3d/arches-after-dark/forum.js'),{window});
  runInNewContext(read('3d/arches-after-dark/via.js'),{window});
  window.romeVia(THREE,street,ground,loadMap);
  street.updateMatrixWorld();
  const skyline = street.getObjectByName('Vittoriano and Trajan’s Forum');
  assert.ok(skyline);

  // Look along +Z through the 70 mm frame, scaled to 1600 px wide.
  const eye = new THREE.Vector3(0,ground(0)+1.6,0);
  function check(x,y,solid) {
    const direction = new THREE.Vector3(800-x,520-y,1600*70/36).normalize();
    const hits = new THREE.Raycaster(eye,direction).intersectObject(skyline);
    assert.equal(hits.length>0,solid,`0877 expected ${solid ? 'stone' : 'sky'} at ${x},${y}`);
  }
  // Each top spans about 40 px. Sample either side of the roof and edges.
  for (const [x,y] of [[362,16],[1485,216]]) {
    check(x,y-10,false);
    for (const side of [-1,1]) {
      check(x+side*12,y+10,true);
      check(x+side*28,y+10,false);
    }
  }
  // The photographed pavilion was clipped on the left by the site
  // fence. Its returning colonnade, terrace and smaller Victory must
  // stay connected to the skyline, with open sky above each one.
  check(238,238,true);
  check(238,130,false);
  check(322,357,true);
  check(531,246,true);
  check(531,211,false);
});

test('both Rome doorways load the Forum, with a clear view from the Arches tripod', () => {
  const dir='3d/arches-after-dark/';
  const window={RomeStreet:{palazzi:'',ridge:''}};
  for(const id of [arches,blue]) {
    const page=read('3d/'+id+'/index.html');
    const scripts=[...page.matchAll(/<script src="\.\.\/arches-after-dark\/([^"?]+)/g)].map(m=>m[1]);
    assert.ok(scripts.indexOf('assets/via-maps.js')>=0);
    assert.ok(scripts.indexOf('forum.js')>scripts.indexOf('assets/via-maps.js'));
    assert.ok(scripts.indexOf('via.js')>scripts.indexOf('forum.js'));
  }
  for(const file of ['assets/via-maps','perimeter','pines','forum','via']) {
    runInNewContext(read(dir+file+'.js'),{window});
  }
  const T=THREE;
  const street=new T.Group(),ground=d=>.9482*Math.max(0,1-d/54);
  window.romePerimeter(T,street,{phase:{value:0},printB:{value:new T.Texture()}},ground,loadMap,new T.Texture());
  window.romeVia(T,street,ground,loadMap);
  street.updateMatrixWorld();
  const market=street.getObjectByName('Mercati di Traiano and Torre delle Milizie');
  const figure=street.getObjectByName('Trajan on the Via dei Fori Imperiali');
  const ruins=street.getObjectByName('Forum foundations and colonnade');
  const wall=street.getObjectByName('Brick garden wall');
  for(const source of [window.RomeMarkets,window.RomeTrajan]) {
    assert.ok(source?.startsWith('data:image/webp;base64,'));
  }
  const triangle=new T.Triangle();
  for(const mesh of [market,figure,ruins,wall]) {
    const {attributes,index}=mesh.geometry;
    assert.ok(attributes.uv.array.every(u=>u>=0 && u<=1));
    for(let i=0;i<index.count;i+=3) {
      triangle.setFromAttributeAndIndices(attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2));
      assert.ok(triangle.getArea()>0,mesh.name+' has a collapsed face at '+i);
    }
  }
  // Guard against the far houses cutting across the lower bays again.
  const eye=new T.Vector3(0,ground(0)+1.5983,0);
  function sight(yaw,slope,expected) {
    const dir=new T.Vector3(-Math.sin(yaw),slope,Math.cos(yaw)).normalize();
    const hit=new T.Raycaster(eye,dir).intersectObject(street)[0];
    assert.equal(hit?.object.name,expected.name,`sightline at ${yaw}, ${slope}`);
    return hit.distance;
  }
  // The Forum has moved back along the same bearings. Verify real depth
  // and dimensions so a lens change or scaled-down proxy cannot pass.
  const arcade=sight(.479,.043,market);
  assert.ok(arcade>290 && arcade<305);
  assert.ok(sight(.479,.122,market)>arcade); // Tower behind the arcade
  for(const yaw of [.41,.54]) sight(yaw,.04,market);
  const bronze=sight(.602,.068,figure);
  assert.ok(bronze>51 && bronze<54);
  sight(.602,.008,figure); // No rails across the inscription
  for(const yaw of [.819,.849,.878]) {
    const shaft=sight(yaw,.076,ruins);
    assert.ok(shaft>119 && shaft<124);
  }
  for(const yaw of [.723,.978]) assert.ok(sight(yaw,.061,ruins)>145);
  const bounds=new T.Box3().setFromObject(figure);
  assert.ok(bounds.min.x>-33.5 && bounds.max.x<-25);
  assert.ok(Math.abs(bounds.max.y-bounds.min.y-5.65)<.05);
  assert.ok(Math.abs(bounds.min.y-ground(-bounds.getCenter(new T.Vector3()).z))<.08);

  // Sample the brick face on both sides of each bend. The old diagonal
  // ramp cut in front of this wall at different heights along the walk.
  const left=new T.Vector3(-1,0,0);
  for(const [d,x] of [[2,-21.6],[10.7,-21.02],[13.1,-21.2],[29.9,-22.8],[37.5,-24],[51,-28]]) {
    for(const y of [2.3,4.14,6.65]) {
      const ray=new T.Raycaster(new T.Vector3(0,y,-d),left);
      const hit=ray.intersectObjects([wall,street.getObjectByName('Stonework and railings')])[0];
      assert.equal(hit?.object.name,wall.name,`garden at ${d}, ${y}`);
      assert.ok(Math.abs(hit.point.x-x)<.01);
    }
  }
});

test('framing the street keeps the centre ray at the chosen pitch while reducing keystone', () => {
  const {walk}=setup(blue);
  const ray=new THREE.Raycaster();
  for(const zoom of [.85,1,1.8]) {
    Object.assign(walk.state,{x:32,d:60,yaw:1.21,pitch:-.466,zoom});
    walk.draw();
    ray.setFromCamera(new THREE.Vector2(0,0),walk.camera);
    const pitch=-.466+.085+Math.atan(48/(885*zoom));
    assert.ok(Math.abs(ray.ray.direction.y-Math.sin(pitch))<1e-6);
    assert.ok(Math.abs(walk.camera.rotation.x)<.18);
  }
});

test('the basalt bed runs below both limestone curbs without gaps', () => {
  const window={},street=new THREE.Group();
  runInNewContext(read('3d/arches-after-dark/basoli.js'),{window});
  window.romeBasoli(THREE,street,new THREE.MeshBasicMaterial(),new THREE.Vector4(4.8,88.2,56.9,62.6));
  const basalt=street.getObjectByName('Basoli and travertine curbs');
  assert.ok(basalt.geometry.attributes.position.array.every(Number.isFinite));
  const height=(x,d)=>{
    const ray=new THREE.Raycaster(new THREE.Vector3(x,1,-d),new THREE.Vector3(0,-1,0));
    return ray.intersectObject(basalt)[0].point.y;
  };
  for(const x of [8,32,49.2,68,85]) {
    const y=height(x,60);
    assert.ok(y>=-.133 && y<0);
    assert.ok(height(x,56.6)>0 && height(x,62.73)>0);
  }
});

test('the garden chains and rails stay within one post spacing', () => {
  const window={romeOlives:noop},street=new THREE.Group();
  const ctx={fillRect:noop,beginPath:noop,moveTo:noop,lineTo:noop,fill:noop};
  const document={createElement:()=>({getContext:()=>ctx})};
  for(const file of ['piazza','gardens']) {
    runInNewContext(read('3d/arches-after-dark/'+file+'.js'),{window,document});
  }
  window.romeGardens(THREE,street,()=>0,loadMap);
  const rails=street.getObjectByName('Low iron edging');
  const matrix=new THREE.Matrix4(),axis=new THREE.Vector3();
  assert.ok(rails.count>0);
  for(let i=0;i<rails.count;i++) {
    rails.getMatrixAt(i,matrix);
    const length=axis.setFromMatrixColumn(matrix,1).length();
    assert.ok(length>0 && length<1.35,`rail ${i} is ${length} metres`);
  }
});

test('the reverse trip looks down the avenue before turning into Arches After Dark', () => {
  const {walk, guide, advance, checkExit} = setup(blue);
  guide();
  advance(105);
  assert.ok(walk.state.d>24 && walk.state.d<49);
  assert.ok(Math.cos(walk.state.yaw)<-.99);
  checkExit(blue);
  advance(130);
  checkExit(arches);
});

test('scenery behind Arches and across the curb toward Constantine stays out of bounds', () => {
  const {walk, advance} = setup();
  advance(200,0,-.1);
  assert.equal(walk.state.d,0);
  advance(600,0,.1);
  advance(1000,.1,0);
  assert.ok(walk.state.x<=70 && walk.state.x>69.89);
  advance(500,0,-.1);
  assert.ok(walk.state.d>=53 && walk.state.d<53.11);
});

// The shifted lenses make the screen centre differ from the camera axis.
function centreRay(camera) {
  return new THREE.Vector3().unproject(camera).sub(camera.position).normalize();
}

test('panning at either print holds the horizon and lens, and tilting up never reverses', () => {
  for (const id of [arches,blue]) {
    const {walk} = setup(id);
    const {camera,state} = walk, {yaw} = state, {fov} = camera;
    const height = centreRay(camera).y;
    for (const turn of [.03,.18,.4,.7,1.5,Math.PI]) {
      state.yaw = yaw+turn;
      walk.draw();
      assert.ok(Math.abs(centreRay(camera).y-height)<1e-6);
      assert.equal(camera.fov,fov);
    }
    state.yaw = yaw;
    let previous = -1;
    for (let j=-77;j<=52;j++) {
      state.pitch = j*.02;
      walk.draw();
      const up = centreRay(camera).y;
      assert.ok(up>previous,`${id} tilt reversed at ${state.pitch}`);
      assert.equal(camera.fov,fov);
      previous = up;
    }
  }
});

test('both guided crossings ease the view, tilt and focal length through each turn', () => {
  for (const id of [arches,blue]) {
    const {walk,guide,advance,checkExit} = setup(id);
    const {camera} = walk;
    guide();
    for (let step=1;step<=180;step++) {
      // Sample the actual projection every 100 ms, including the final handoff.
      const before = centreRay(camera), fov = camera.fov;
      advance(1);
      const after = centreRay(camera);
      const where = `${id} at ${step/10}s`;
      assert.ok(before.angleTo(after)<.096,`fast turn from ${where}`);
      assert.ok(Math.abs(Math.asin(after.y)-Math.asin(before.y))<.035,`abrupt tilt from ${where}`);
      assert.ok(Math.abs(camera.fov-fov)<1.5,`abrupt zoom from ${where}`);
      if (id===blue && step>=35 && step<=105) {
        assert.ok(after.y>.04 && after.y<.16,`lost the avenue from ${where}`);
      }
    }
    checkExit(id===blue ? arches : blue);
  }
});
