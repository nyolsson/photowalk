import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';
import { westHouses } from '../3d/pantheon/west-houses.js';
import { northHouses } from '../3d/pantheon/north-houses.js';
import { piazzaHouses } from '../3d/pantheon/piazza-houses.js';
import { frontHouses } from '../3d/pantheon/front-houses.js';

const THREE = runInNewContext(read('vendor/three.min.js') + '\nTHREE');
const catalog = JSON.parse(read('content/catalog.json'));

// Exercise each custom camera and its calibrated rays without building the scene.
function section(src, start, end) {
  const a=src.indexOf(start), b=src.indexOf(end,a);
  assert(a>=0 && b>a, start);
  return src.slice(a,b);
}

function checkFrame(id, setup) {
  const {print}=catalog.walks.find(w=>w.id===id);
  const [w,h]=catalog.prints.find(p=>p.id===print).size;
  for (const [vw,vh] of [[1280,720],[390,844],[2560,960],[768,1024],[1440,960],[844,390]]) {
    const fit=Math.min(vw/w,vh/h);
    const {camera,point}=setup(vw,vh);
    for (const [u,v,d] of [[0,0,40],[1,1,28],[1,0,17],[0,1,8],[.5,.5,30],[.23,.61,5]]) {
      const p=point(u,v,d).project(camera);
      const dx=p.x*vw/2-(u-.5)*w*fit, dy=-p.y*vh/2-(v-.5)*h*fit;
      assert(Math.hypot(dx,dy)<.1, `${vw}×${vh} at ${u},${v} drifted ${dx},${dy}px`);
    }
  }
}

function pantheonCamera(vw,vh) {
  const src=read('3d/pantheon/spark-walk.js'), cal=JSON.parse(read('3d/pantheon/camera/calibration.json'));
  const code=section(src,'const PI=Math.PI','const {tri,quad')+
    section(src,'const originalPose','let vel=')+section(src,'function cameraSetup()','function size()')+
    'cameraSetup();({camera,state,cameraSetup,point:(u,v,d)=>new T.Vector3(X(u*FW,d),Y(v*FH,d),-d)})';
  return runInNewContext(code,{T:THREE,vw,vh,cal});
}

test('Pantheon aligns Explore with the full print at entry', () => {
  checkFrame('pantheon',pantheonCamera);
});

test('Pantheon keeps the chosen zoom and optical centre when walking across the original frame', () => {
  for (const [w,h] of [[390,844],[1024,768],[1280,720],[2560,960]]) {
    const {camera,state,cameraSetup}=pantheonCamera(w,h);
    const focal=camera.projectionMatrix.elements[0];
    for (const zoom of [1,1.3]) {
      state.zoom=zoom;
      cameraSetup();
      const lens=camera.projectionMatrix.clone();
      assert(Math.abs(lens.elements[0]-focal*zoom)<1e-8);
      for (const [x,d] of [[0,1],[0,8],[0,.25],[0,-2],[-3,0],[3,0],[0,0]]) {
        Object.assign(state,{x,d});
        cameraSetup();
        assert.equal(camera.position.x,x);
        assert.equal(camera.position.z,-d);
        assert(camera.projectionMatrix.equals(lens),`${w}×${h} changed lens at (${x}, ${d})`);
      }
    }
  }
});

function pantheonSkyline() {
  const src=read('3d/pantheon/spark-walk.js'), cal=JSON.parse(read('3d/pantheon/camera/calibration.json'));
  const code=read('portals/geometry.js')+'\n'+section(src,'const PI=Math.PI','function facadeMaterial(')+
    section(src,'function rotunda()','function temple(')+
    section(src,'function houses(','function streets()')+'rotunda();houses(31.65);'+
    'build(scene,()=>new T.MeshBasicMaterial({side:T.DoubleSide}));scene.children';
  const meshes=runInNewContext(code,{T:THREE,THREE,window:{},cal,westHouses,northHouses,piazzaHouses,frontHouses});
  assert.equal(meshes.length,6);
  for (const mesh of meshes) {
    for (const attr of Object.values(mesh.geometry.attributes)) assert(attr.array.every(Number.isFinite));
  }
  function throughPrint(u,v) {
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(u-cal.cx,cal.cy-v,-cal.f).normalize());
    return ray.intersectObjects(meshes)[0]?.point;
  }
  return {throughPrint,...Object.fromEntries(meshes.map(mesh=>[mesh.name,mesh]))};
}

const skyline=pantheonSkyline();

test('Pantheon leaves open sky under both cornice tips with a curved drum behind them', () => {
  const {throughPrint}=skyline;
  for(const u of [374,844]) {
    const tip=throughPrint(u,278), drum=throughPrint(u,353);
    assert.equal(throughPrint(u,309),undefined);
    assert(tip.z>drum.z+6);
  }
  assert(throughPrint(844,353).z>throughPrint(882,353).z+3);
});

test('Pantheon sets the flue and glazed rooftop behind the two street fronts', () => {
  const {throughPrint}=skyline;
  const flue=throughPrint(1125,290), terrace=throughPrint(1125,317);
  assert(flue.z<terrace.z-1 && flue.y>terrace.y+1);
  assert.equal(throughPrint(1090,290),undefined);
  assert.equal(throughPrint(1146,290),undefined);
  assert(throughPrint(171,415).z<throughPrint(171,490).z-4);
  for(const u of [133,212]) assert.equal(throughPrint(u,416),undefined);
});

test('Pantheon recesses the café windows and pitches the adjoining east roof on both sides', () => {
  const {east}=skyline;
  const hit=(x,y,z,dx,dy)=>new THREE.Raycaster(new THREE.Vector3(x,y,z),
    new THREE.Vector3(dx,dy,0)).intersectObject(east)[0].point;
  const facade=z=>hit(0,10.98,z,-1,0).x;
  assert(facade(1.92)<facade(-.35)-.1);
  assert(facade(6)<Math.min(facade(12.9),facade(-.35))-.35);
  const height=x=>hit(x,22,5.6,0,-1).y;
  assert(height(-13.4)>Math.max(height(-10.8),height(-16.17))+.65);
});

test('Pantheon has solid roof slopes, a recessed attic and open sky between terrace posts', () => {
  const {north}=skyline;
  function cast(x,y,z,dx,dy,dz) {
    const ray=new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(dx,dy,dz).normalize());
    return ray.intersectObject(north)[0]?.point;
  }
  // Both halves of each pitched roof rise to a ridge several metres behind the eaves.
  for (const x of [19.75,14.5,8.35,2.7]) {
    const height=z=>cast(x,22,z,0,-1,0).y;
    assert(height(17)>Math.max(height(14),height(20))+.3);
  }
  assert(cast(6.78,15.45,0,0,0,1).z>14.4);
  for (const z of [14,16,19]) assert(cast(-5,15,z,1,0,0).x< -3);
  // Look upwards through three bays from street level. A sheet with
  // photographed sky would block every ray, even between iron pickets.
  for (const x of [.54,-.655,-1.85,-3.04]) assert(cast(x,0,0,0,16.7,13.66));
  for (const x of [-.06,-1.25,-2.45]) assert.equal(cast(x,0,0,0,16.7,13.66),undefined);
});

test('Pantheon closes the west corner above the recessed pink house', () => {
  const {west}=skyline;
  function hit(x,y,d,dx,dz) {
    const ray=new THREE.Raycaster(new THREE.Vector3(x,y,-d),new THREE.Vector3(dx,0,dz));
    const [surface]=ray.intersectObject(west);
    assert(surface,`Open wall at ${x}, ${y}, ${d}`);
    return surface.point;
  }
  // Follow the exposed wall several metres behind the cornice.
  for (const x of [21.4,23.5,26]) {
    const wall=hit(x,14.55,20.5,0,-1);
    assert(-wall.z>22 && -wall.z<22.5);
  }
  const front=d=>hit(0,6,d,1,0).x;
  assert(front(20)>Math.max(front(24),front(16))+.4);
});

test('Pantheon draws the wet paving with a live reflection and reuses it at rest', () => {
  const src=read('3d/pantheon/spark-walk.js');
  const cal=JSON.parse(read('3d/pantheon/camera/calibration.json'));
  // Build the real sky, pavement and shared mirror. Only GPU submission is mocked.
  const code=read('portals/piazza.js')+'\n'+section(src,'const PI=Math.PI','const {tri,quad')+
    section(src,'const {mirrorTarget,reflectionSize,reflect}', 'const coarse=')+
    section(src,'function draw()', 'function animate(')+
    'environment();({scene,camera,mirrorTarget,reflectionSize,draw,setRenderer:r=>{renderer=r}})';
  const view=runInNewContext(code,{T:THREE,THREE,window:{},cal,cameraSetup(){},credit:{hidden:true},
    state:{x:0,d:0},dirty:1,$:()=>({})});
  const {scene,camera,mirrorTarget,reflectionSize}=view;
  const floor=scene.children.find(mesh=>mesh.material.uniforms.mirror);
  assert.equal(floor.material.uniforms.mirror.value,mirrorTarget.texture);
  assert.equal(floor.material.uniforms.resolution.value,reflectionSize);
  let target=null;
  const passes=[];
  view.setRenderer({
    setRenderTarget(value){target=value;},
    getDrawingBufferSize(size){return size.set(1280,800);},
    render(world,eye){
      assert.equal(world,scene);
      assert.equal(target,eye===camera?null:mirrorTarget);
      assert.equal(floor.visible,eye===camera);
      passes.push(eye===camera?'main':'mirror');
    }
  });
  view.draw();
  view.draw();
  assert.deepEqual(passes,['mirror','main','main']);
  assert.equal(reflectionSize.x,1280);
  assert.equal(reflectionSize.y,800);
});

test('Pantheon keeps the print visible and gives useful recovery instructions', () => {
  const src=read('3d/pantheon/spark-walk.js');
  const code=section(src,'function showError(', "$('cover').addEventListener");
  for (const [error,expected] of [[undefined,/WebGL 2/],
    [Error('THREE.WebGLRenderer: Error creating WebGL context.'),/WebGL 2/],
    [Error('unavailable resource at internal path'),/Refresh/]]) {
    const notice={style:{}};
    let returns=0;
    const state={error,failed:false,ready:true,home(){returns++},$:id=>{
      assert.equal(id,'notice');
      return notice;
    }};
    runInNewContext(code+'\nshowError(error)',state);
    assert.equal(returns,1);
    assert.equal(state.failed,true);
    assert.equal(state.ready,false);
    assert.equal(notice.style.display,'block');
    assert.match(notice.textContent,expected);
    assert.doesNotMatch(notice.textContent,/THREE|internal path/);
  }
});

test('Pantheon loads its effect only after entry and discards late completions', async () => {
  const src=read('3d/pantheon/spark-walk.js');
  const code=section(src,'function startEffects()', 'function draw()')
    .replace("import('./splats/layer.js?v=3')",'loadLayer()');
  for(const when of ['early','pending','ready']){
    const pending=Promise.withResolvers(), started=Promise.withResolvers();
    let run,loads=0,closed=0;
    const ctx={MuseumVisit:{motionEnabled:false,afterEntry(fn){run=fn;}},
      scene:{},renderer:{},camera:{},paper:{},cal:{},dirty:0,disposed:false,effects:null,
      loadLayer(){loads++;return {createSplats(...args){started.resolve(args.at(-1));return pending.promise;}};}};
    runInNewContext(code+'\nstartEffects()',ctx);
    assert.equal(loads,0);
    ctx.disposed=when==='early';
    const done=run();
    if(ctx.disposed){await done;assert.equal(loads,0);continue;}
    const {image,onDirty}=await started.promise;
    assert.equal(image,ctx.paper);
    ctx.disposed=when==='pending';
    const layer={dispose(){closed++;}};
    pending.resolve(layer);
    await done;
    assert.equal(ctx.effects,ctx.disposed?null:layer);
    assert.equal(ctx.dirty,ctx.disposed?0:3);
    assert.equal(closed,ctx.disposed?1:0);
    ctx.dirty=0;
    onDirty();
    assert.equal(ctx.dirty,ctx.disposed?0:3);
  }
});

test('The Keyhole aligns Explore with the full print at entry', () => {
  const src=read('3d/the-keyhole/walk.js'), coast=read('3d/the-keyhole/coast.js');
  const code=section(src,'const T=THREE','const mobile=')+section(src,'const {min,max,sin','const caps=')+
    section(src,'function frame(){','function hint(')+section(coast,'const F=1200','function depth(')+`
    coast={tilt,eye:H,ground:()=>0,render(){}};
    state=origin();camera.aspect=innerWidth/innerHeight;frame();
    ({camera,point:(u,v,d)=>{
      const [x,y]=ray(u*fullFrame.width,v*fullFrame.height,d);
      return new T.Vector3(x,y,-d);
    }})`;
  checkFrame('the-keyhole',(innerWidth,innerHeight)=>runInNewContext(code,{THREE,innerWidth,innerHeight}));
});
