import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const window = {};
runInNewContext(read('portals/inside.js'), {window,parent:window,location:{},
  document:{currentScript:{dataset:{}},documentElement:{classList:{toggle(){}}}}});
const {MuseumVisit} = window;

function section(src,start,end) {
  const a=src.indexOf(start), b=src.indexOf(end,a);
  assert(a>=0 && b>a, start);
  return src.slice(a,b);
}

// Exercise the real navigation and tap routes without allocating a renderer.
function scene(id) {
  const dir='3d/'+id+'/', rome=id==='pantheon', court=id==='around-the-bend';
  const src=read(dir+(rome?'spark-walk.js':'walk.js'));
  let setup='';
  if(court) {
    setup=section(read(dir+'court.js'),'const X=', '// Texture coordinates')+
      section(read(dir+'garden.js'),'const [cx,cz]=atGround','for(let [u,y,r,h]')+
      'const world={obstacles};';
  } else if(!rome) {
    setup=section(read(dir+'piazza.js'),'const pool=', 'const maps=')+'const world={pool};';
  }
  return runInNewContext(
    section(src,'const PI=Math.PI','const tex=') + setup +
    'const state={x:0,d:0,yaw:0}, keys=new Set();let dirty=0,go=null,vel=[0,0];'+
    section(src,court?'function bounds(':'function paving(',rome?'const credit=':'function draw()')+
    '({state,navigate,'+(court?'bounds,obstacles':'paving')+','+
    (rome?'FX,D':'travel(x,d){go=pathTo(x,d);for(let n=0;go && n<1200;n++)step(1/60);return !go;}')+'})',
    {MuseumVisit,cal:rome&&JSON.parse(read(dir+'camera/calibration.json')),pot(){},gold:[],blossom:[]});
}

test('An outer edge slows only the approach and allows a full stride back', () => {
  const edge=MuseumVisit.approachEdge;
  assert.equal(edge(0,.12,-2,2,1),.12);
  assert(edge(1.5,1.62,-2,2,1)<1.62);
  assert(edge(-1.5,-1.62,-2,2,1)>-1.62);
  assert.equal(edge(2,1.88,-2,2,1),1.88);
  assert.equal(edge(-2,-2.12,-2,2,1),-2);
});

test('Around the Bend leaves the kerb clear and keeps both sides of the lone pot reachable', () => {
  const {state,navigate,bounds,obstacles,travel}=scene('around-the-bend');
  for(let d=4.57;d<=13;d+=.1) assert(bounds(100,d)[0]<3.893-.119*d-.30);
  const [x,d,r]=obstacles[0];
  for(const side of [-1,1]) {
    assert(travel(x+side,d));
    assert(Math.hypot(state.x-x-side,state.d-d)<.13);
    assert(Math.hypot(state.x-x,state.d-d)>r);
  }
  assert(travel(0,40));
  assert(state.d>12 && state.d<13.5);
  for(let i=0;i<100;i++) navigate(-.12,.12);
  assert(state.x>-2.1 && state.d<13.5);
});

test('Spanish Steps allows a circuit around both prows with taps on opposite banks', () => {
  const {state,travel,navigate}=scene('spanish-steps');
  for(const [x,d] of [[-12,9],[-2,17],[9,10],[0,0]]) {
    assert(travel(x,d));
    assert(Math.hypot(state.x-x,state.d-d)<.15);
  }
  for(let i=0;i<200;i++) navigate(.12,.12);
  assert(state.x<12 && state.d<17);
});

test('Pantheon preserves both fountain passages and brings the long view back to the portico', () => {
  const {state,navigate,FX,D}=scene('pantheon');
  for(const side of [-1,1]) {
    Object.assign(state,{x:0,d:0});
    for(let i=0;i<550;i++) {
      navigate(.07*side,.09);
      assert(Math.hypot(state.x-FX,state.d-D)>=8.66-1e-6);
    }
    assert(state.d>40 && state.d<42);
    assert(state.x>-4 && state.x<9);
  }
});
