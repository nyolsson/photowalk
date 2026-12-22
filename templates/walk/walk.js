// Starter scene. Replace the demonstration room with this photograph's geometry.
(() => {
  'use strict';
  const T = THREE, player = new PhotoWalk();
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(56,1,.04,100), tex = {};
  const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
  const origin = () => ({x:0,d:0,yaw:0,pitch:0,zoom:1});
  let state = origin(), walking = false, goal, dirty = 1, last = 0;
  function build() {
    scene.background = new T.Color(0x262934);
    const floor = new T.Mesh(new T.PlaneGeometry(18,18),new T.MeshStandardMaterial({color:0x8d7966}));
    floor.rotation.x = -Math.PI/2;
    floor.position.z = -4;
    scene.add(floor,new T.HemisphereLight(0xfff6dc,0x455061,2));
    tex.print.colorSpace = T.SRGBColorSpace;
    const h = 3, w = h * {{aspect}};
    const print = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex.print}));
    print.position.set(0,1.7,-7);
    scene.add(print);
  }
  function size() {
    camera.aspect = innerWidth/innerHeight;
    const renderer = player.renderer;
    if (renderer) {
      renderer.setPixelRatio(Math.min(2,devicePixelRatio));
      renderer.setSize(innerWidth,innerHeight,false);
    }
    dirty = 2;
  }
  function draw() {
    camera.position.set(state.x,1.65,-state.d);
    camera.rotation.set(state.pitch,-state.yaw,0,'YXZ');
    camera.zoom = state.zoom;
    camera.updateProjectionMatrix();
    player.renderer.render(scene,camera);
    dirty--;
  }
  function interrupt() { goal = null; dirty = 2; }
  function clearMotion() {
    player.keys.clear();
    player.showKeys();
    player.navigation.reset();
    interrupt();
  }
  function home() {
    player.want = walking = false;
    clearMotion();
    player.toggleClean(false);
    document.body.classList.remove('walk','opening');
    if (player.info.open) player.info.close();
    state = origin();
  }
  function enter() {
    if (player.failed) return player.showError();
    if (!player.ready) { player.want = 'walk'; return; }
    if (walking) return;
    clearMotion();
    walking = true;
    document.body.classList.add('walk');
    player.toggleClean(false);
    size();
    draw();
    player.canvas.focus({preventScroll:true});
  }
  function move(dx,dd) {
    state.x = clamp(state.x+dx,-5,5);
    state.d = clamp(state.d+dd,-3,6);
    dirty = 2;
  }
  function target(x,y) {
    if (!walking) return;
    const ray = new T.Raycaster();
    ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera);
    const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());
    if (hit) goal = [clamp(hit.x,-5,5),clamp(-hit.z,-3,6)];
    else player.message('Choose a point on the floor.');
  }
  function animate(now) {
    player.frame = requestAnimationFrame(animate);
    const dt = clamp((now-last)/1000,0,.06);
    last = now;
    if (!player.ready || !walking || player.info.open || document.hidden) return;
    player.navigation.step(dt,now);
    if (goal) {
      const dx = goal[0]-state.x, dd = goal[1]-state.d;
      const fraction = Math.min(1,dt*3/Math.max(.001,Math.hypot(dx,dd)));
      move(dx*fraction,dd*fraction);
      if (fraction === 1) goal = null;
    } else MuseumVisit.walk(dt,player.keys,player.navigation,state.yaw,move);
    if (dirty > 0) draw();
  }
  player.mount({
    id:'{{id}}', scene,camera,tex,size,build,draw,animate,enter,home,interrupt,target,clearMotion,
    get state() { return state; },
    get walking() { return walking; },
    refresh(frames=3) { dirty = frames; },
    splats:false
  });
})();
