import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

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

for (const file of ['walk.js','spark-walk.js']) {
  test('Pantheon '+file+' aligns Explore with the full print at entry', () => {
    const src=read('3d/pantheon/'+file), cal=JSON.parse(read('3d/pantheon/camera/calibration.json'));
    const code=section(src,'const PI=Math.PI','const {tri,quad')+
      section(src,'const originalPose','let vel=')+section(src,'function lens()','function size()')+
      'cameraSetup();({camera,point:(u,v,d)=>new T.Vector3(X(u*FW,d),Y(v*FH,d),-d)})';
    checkFrame('pantheon',(vw,vh)=>runInNewContext(code,{T:THREE,vw,vh,cal,MuseumVisit:window.MuseumVisit}));
  });
}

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
