import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';
import { westHouses } from '../3d/pantheon/west-houses.js';

const THREE = runInNewContext(read('vendor/three.min.js') + '\nTHREE');
const catalog = JSON.parse(read('content/catalog.json'));
const window = {};
runInNewContext(read('portals/inside.js'), {window,parent:window,location:{},
  document:{currentScript:{dataset:{}},documentElement:{classList:{toggle(){}}}}});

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

test('Pantheon aligns Explore with the full print at entry', () => {
  const src=read('3d/pantheon/spark-walk.js'), cal=JSON.parse(read('3d/pantheon/camera/calibration.json'));
  const code=section(src,'const PI=Math.PI','const {tri,quad')+
    section(src,'const originalPose','let vel=')+section(src,'function lens()','function size()')+
    'cameraSetup();({camera,point:(u,v,d)=>new T.Vector3(X(u*FW,d),Y(v*FH,d),-d)})';
  checkFrame('pantheon',(vw,vh)=>runInNewContext(code,{T:THREE,vw,vh,cal,MuseumVisit:window.MuseumVisit}));
});

test('Pantheon closes the west corner above the recessed pink house', () => {
  const src=read('3d/pantheon/spark-walk.js'), cal=JSON.parse(read('3d/pantheon/camera/calibration.json'));
  const code=read('portals/geometry.js')+'\n'+section(src,'const PI=Math.PI','function facadeMaterial(')+
    section(src,' const shade=s=>',' const laneX=')+section(src,' const cornerDepth='," facade('east',")+
    'build(scene,()=>new T.MeshBasicMaterial({side:T.DoubleSide}));scene.children';
  const meshes=runInNewContext(code,{T:THREE,THREE,window:{},cal,westHouses});
  assert.equal(meshes.length,1);
  const [west]=meshes;
  assert.equal(west.name,'west');
  for (const attr of Object.values(west.geometry.attributes)) assert(attr.array.every(Number.isFinite));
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
