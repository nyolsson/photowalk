import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext, runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const museum = read('gallery/museum.js');
function section(start,end) {
  const a = museum.indexOf(start), b = museum.indexOf(end,a+1);
  assert(a>=0 && b>a,'Update museum test boundaries for '+start);
  return museum.slice(a,b);
}
const plan = read('gallery/lighting.js')+'\n'+section('const width =','const rooms =');

test('entering the Study and walking to the tables preserves the chosen focal length',()=>{
  const noop=()=>{}, classList={add:noop,remove:noop};
  const visit=runInNewContext([
    plan,section('function normalLens()', 'function rayAt('),
    section('function finishEntrance()', "$('showControls').onclick"),
    'let x=left,z=foyer.back-radius,pitch=0;',
    'entrance={start:0};',
    '({stepEntrance,view:()=>[x,z,pitch,focalLength()],walk:Z=>{z=Z;return focalLength();}})'
  ].join('\n'),{innerWidth:1280,innerHeight:720,render:{ready:()=>true},
    motionEnabled:()=>true,schedule:noop,aimGuideAtHelp:noop,document:{body:{classList}},
    guide:{open:true,style:{},classList,close:noop}});
  const initial=visit.view();
  for(const t of [1,400,880,1240,1651]){
    visit.stepEntrance(t);
    assert.deepEqual(visit.view(),initial);
  }
  for(const step of [80,400,810,1100,1710]) assert.equal(visit.walk(initial[1]-step),initial[3]);
});

test('Study inspectors keep the specifications and have no links to photographs',()=>{
  const displays=runInNewContext(plan+'foyer.displays');
  assert.equal(displays.length,4);
  for(const d of displays)assert(!('print' in d));
  const inspector=read('gallery/foyer-inspect.js');
  assert.doesNotMatch(inspector,/gearPrint|setupPrint|showPhoto|href=/);
  assert.match(inspector,/foyerGearInfo/);
  assert.match(inspector,/Return to museum/);
});

// Exercise the exploded RF24 independently of the current entrance artwork.
const study = {
  x:1200,y:1148,z:12880-17,rx:1010,ry:194,rz:17,
  display:{model:'rf24',height:144,study:true}
};

// Use the entry page's actual scripts in order. Only the rasterization of
// the lettering is stubbed. Its layout, packing and geometry all run.
function build(brushOverrides={},compact=false,model) {
  const brush = {
    save(){},restore(){},scale(){},translate(){},rotate(){},clip(){},
    beginPath(){},closePath(){},rect(){},roundRect(){},arc(){},ellipse(){},
    moveTo(){},lineTo(){},fill(){},stroke(){},fillText(){},fillRect(){},strokeRect(){},
    createLinearGradient(){return {addColorStop(){}};},
    measureText(){return {actualBoundingBoxLeft:0,actualBoundingBoxRight:10,
      actualBoundingBoxAscent:8,actualBoundingBoxDescent:2};},
    ...brushOverrides
  };
  const window = {}, document = {createElement:()=>({getContext:()=>brush})};
  const context = createContext({window,document,Path2D:class {addPath(){}}});
  const scripts = Array.from(read('index.html').matchAll(/<script\b[^>]*\bsrc=["']([^"'?]+)/g),m=>m[1]);
  const end = scripts.indexOf('gallery/museum.js');
  assert(end>0,'Missing museum entry point');
  for (const file of scripts.slice(0,end)) {
    if (file.startsWith('gallery/foyer-') && file!=='gallery/foyer-art.js') {
      runInContext(read(file),context,{filename:file});
    }
  }
  assert.equal(typeof window.createFoyerGear,'function');
  assert.equal(typeof window.createFoyerInspector,'function');
  if(model?.study)return window.foyerMeshes([model],compact);
  const displays=runInContext(plan+'foyer.displays',context);
  return window.foyerMeshes(model?displays.filter(d=>d.model===model):displays,compact);
}

test('the first reserved short index widens the mesh and preserves earlier triangles',()=>{
  const code=read('gallery/foyer-models.js');
  const Mesh=runInNewContext(code.slice(code.indexOf('class Mesh {'),code.indexOf('// Paint one mipmapped sheet'))+'Mesh');
  const mesh=new Mesh(true,false);
  const p=[0,0,0],normal=[0,1,0],mat=[1,1,1,0];
  for(let i=0;i<0xffff;i++)mesh.vertex(p,normal,mat,0,0);
  mesh.triangle(0,1,0xfffe);
  assert.equal(mesh.indices.BYTES_PER_ELEMENT,2);
  const next=mesh.vertex(p,normal,mat,0,0);
  assert.equal(next,0xffff);
  assert.equal(mesh.indices.BYTES_PER_ELEMENT,4);
  for(let i=0;i<1024;i++)mesh.triangle(next,2,3);
  assert.deepEqual(Array.from(mesh.indices.subarray(0,6)),[0,1,0xfffe,0xffff,2,3]);
  assert.equal(mesh.indices[3072],0xffff);
});

test('RF zoom badges resolve the bevel and share one reflection across all letters',()=>{
  // Compare the gradient at fill time with the decal clip in atlas pixels.
  // A gradient in millimetres compressed the whole reflection into the C.
  const stack=[], badges=new Set();
  let x=0, scale=1, badge;
  build({
    save(){stack.push([x,scale,this.fillStyle]);},
    restore(){[x,scale,this.fillStyle]=stack.pop();},
    translate(dx){x+=dx*scale;},
    scale(s){scale*=s;},
    rect(left,top,w,h){badge=h===4.1 ? {left:x+left*scale,width:w*scale} : null;},
    createLinearGradient(start,y,end){return {start,end,addColorStop(){}};},
    fill(){
      if(!badge || !this.fillStyle?.addColorStop)return;
      badges.add(badge);
      assert(badge.width>=600,'badge texture too small at full zoom');
      const {start,end}=this.fillStyle;
      assert(Math.abs(x+start*scale-badge.left)<.05*badge.width,'reflection restarted within a letter');
      assert((end-start)*scale>.9*badge.width,'reflection does not span the lettering');
    }
  });
  assert.equal(badges.size,2,'24–70 and 70–200');
});

for (const compact of [true,false]) test((compact?'Floor':'Inspection')+' meshes and lettering fit the decks and visibility bounds',()=>{
  const bounds=runInNewContext(plan+section('  const gearBounds=','  let polished')+'gearBounds');
  assert.deepEqual(Array.from(bounds,b=>b.display.model).sort(),['ef','r5','rf24','rf70']);
  let triangles=0;
  for (const box of bounds) {
    const {vertices,indices,items,sheet,stride}=build({},compact,box.display.model);
    assert.equal(indices.BYTES_PER_ELEMENT,vertices.length/stride<=0xffff?2:4);
    assert.equal(stride,12); // XYZ, normal, material, UV in foyer-gl.js
    assert.equal(items.length,1);
    const [{display:d,first,count,ink,inkCount}]=items;
    triangles+=indices.length/3;
    assert.equal(vertices.length%stride,0);
    assert(vertices.every(Number.isFinite));
    for(let i=9;i<vertices.length;i+=stride)assert(vertices[i]>=0,'unregistered surface finish');
    assert(indices.every(i=>Number.isInteger(i) && i>=0 && i<vertices.length/stride));
    assert(sheet.width>0 && sheet.height>0 && sheet.height<=2048);
    for (const [start,length] of [[first,count],[ink,inkCount]]) {
      assert(start>=0 && start%3===0 && length>0 && length%3===0 && start+length<=indices.length,d.name);
    }
    for (const i of indices.subarray(ink,ink+inkCount)) {
      const u=vertices[i*stride+10], v=vertices[i*stride+11];
      assert(u>=0 && u<=1 && v>=0 && v<=1,d.name+' lettering outside the sheet');
    }
    // Apply the actual display scale and turn before testing the footprint.
    const c=Math.cos(d.angle)*d.scale, s=Math.sin(d.angle)*d.scale;
    let rx=0, rz=0, bottom=Infinity, top=-Infinity;
    for (const i of indices) {
      const k=i*stride, x=vertices[k], y=vertices[k+1], z=vertices[k+2];
      assert(Math.abs(d.top+.12+d.scale*y-box.y)<=box.ry,d.name+' vertical visibility bound');
      rx=Math.max(rx,Math.abs(c*x+s*z));
      rz=Math.max(rz,Math.abs(c*z-s*x));
      bottom=Math.min(bottom,y);
      top=Math.max(top,y);
    }
    assert(rx<=box.rx && rz<=box.rz,d.name+' visibility bounds');
    assert(d.scale>0 && rx>0 && rx<=d.rx && rz>0 && rz<=d.rz,d.name+' footprint must fit the deck');
    assert(Math.abs(bottom)<.01,d.name+' must rest on the deck');
    assert(Math.abs(top-d.height)<1,d.name+' height differs from its picking bounds by at least 1 mm');
  }
  if(compact)assert(triangles<100000,'keep the four distant displays under 100k triangles');
});

test('RF24 stand, inspector and exploded model share the 24 mm front element and Canon body dimensions',()=>{
  // Canon manual ENG-14 measures length from the metal mount, excluding caps.
  for(const [compact,model] of [[true,study.display],[true,'rf24'],[false,'rf24']]){
    const {vertices,indices,items,stride}=build({},compact,model);
    let radius=0,front=0,flange=Infinity,filter=0,vertex=0,edge=0;
    for(const index of indices.subarray(0,items[0].ink)){
      const k=index*stride,y=vertices[k+1],kind=vertices[k+9],r=Math.hypot(vertices[k],vertices[k+2]);
      radius=Math.max(radius,r);
      front=Math.max(front,y);
      if(kind===4 && r>32)flange=Math.min(flange,y);
      if(y>141 && y<143 && r<41.5)filter=Math.max(filter,r);
      if(kind===(model===study.display?7:8)){
        vertex=Math.max(vertex,y);
        edge=Math.max(edge,r);
      }
    }
    const near=(actual,expected)=>assert(Math.abs(actual-expected)<.001,actual+' vs '+expected+' mm');
    near(radius*2,88.5);
    near(front-flange,125.7);
    near(filter*2,82);
    near(front-vertex,18*125.7/1287);
    near(edge,359*88.5/900);
  }
});

test('the exploded RF24 opens within its bounds and each decal travels with its barrel section',()=>{
  const {vertices,indices,items,stride}=build({},true,study.display);
  assert.equal(stride,13,'axial travel follows the usual twelve floats');
  assert.equal(vertices.length%stride,0);
  assert(vertices.every(Number.isFinite));
  const [{first,count,blend,ink,inkCount}]=items;
  assert.equal(first,0);
  assert.equal(first+count,blend);
  assert(blend<ink && blend%3===0,'separate transparent glass before the lettering');
  assert(count>0 && inkCount>0 && ink%3===0 && inkCount%3===0);
  assert.equal(ink+inkCount,indices.length);
  assert(indices.every(i=>i<vertices.length/stride));
  const stages=new Map(),c=Math.cos(.205),s=Math.sin(.205),scale=4.08;
  const travel=i=>vertices[indices[i]*stride+12];
  for(let i=0;i<indices.length;i+=3){
    const slide=travel(i);
    assert(slide===travel(i+1) && slide===travel(i+2),'triangle spans two moving parts');
  }
  // The radius bounds both transverse coordinates at any spin. The maximum
  // axial distance is at one of the two endpoints of the opening motion.
  for(let i=first;i<ink;i++){
    const k=indices[i]*stride, y=vertices[k+1], slide=vertices[k+12];
    const r=Math.hypot(vertices[k],vertices[k+2]),h=y-study.display.height/2;
    const distance=Math.max(Math.abs(h),Math.abs(h+slide));
    assert(scale*(c*distance+s*r)<=study.rx,'horizontal bound');
    assert(scale*r<=study.ry,'vertical bound');
    assert(.14*(s*distance+c*r)<=study.rz,'depth bound');
    if(!stages.has(slide))stages.set(slide,{min:y,max:y,lo:Infinity,hi:-Infinity,
      radius:0,bore:Infinity,glass:i>=blend,slide});
    const stage=stages.get(slide);
    stage.min=Math.min(stage.min,y);
    stage.max=Math.max(stage.max,y);
    stage.lo=Math.min(stage.lo,c*(h+slide)-s*r);
    stage.hi=Math.max(stage.hi,c*(h+slide)+s*r);
    stage.radius=Math.max(stage.radius,r);
    if(y>4)stage.bore=Math.min(stage.bore,r); // above the cap floor
  }
  const parts=[...stages.values()].sort((a,b)=>a.lo-b.lo);
  assert.equal(parts.length,20,'five housing parts and fifteen glass groups');
  for(let i=1;i<parts.length;i++){
    assert(parts[i-1].hi<parts[i].lo,'separate silhouettes in the open view at '+i);
  }
  const housing=parts.filter(p=>!p.glass);
  assert.equal(housing.length,5);
  for(const lens of parts.filter(p=>p.glass)){
    for(const shell of housing){
      // Sweep the whole group through the shell in the shell's reference
      // frame. Even the corners of the polygonal bore must clear the rim.
      const drift=lens.slide-shell.slide;
      if(lens.min+Math.min(0,drift)>shell.max || lens.max+Math.max(0,drift)<shell.min)continue;
      assert(lens.radius<shell.bore*.995,'glass must clear the bore at '+shell.slide);
      if(shell===housing[0])assert(lens.min+Math.min(0,drift)>4,'dust cap floor');
    }
  }
  // The front label has transparent corners beyond the rim. Test it along
  // the barrel, where all its vertices must stay on the moving section.
  for(const i of indices.subarray(ink,ink+inkCount)){
    const k=i*stride,y=vertices[k+1],stage=stages.get(vertices[k+12]);
    assert(stage && !stage.glass && y>=stage.min && y<=stage.max,'decal detached from its barrel section');
  }
});

test('the exploded RF24 mesh has 21 elements with six bonded interfaces and 14 opening air gaps',()=>{
  const {vertices,indices,items,stride}=build({},true,study.display);
  const [{blend,ink}]=items,groups=[];
  // Work from the actual transparent draw range, in mount-to-front order.
  // A new travel value means a rigid group. Each ground rim bounds one element.
  for(let i=blend;i<ink;i++){
    const k=indices[i]*stride, slide=vertices[k+12], kind=vertices[k+9];
    if(groups.at(-1)?.slide!==slide)groups.push({slide,layers:[]});
    const {layers}=groups.at(-1);
    if(layers.at(-1)?.kind!==kind)layers.push({kind,profile:new Map()});
    if(kind!==14 && vertices[k]===0 && vertices[k+2]>=0){
      layers.at(-1).profile.set(vertices[k+2],vertices[k+1]);
    }
  }
  assert.equal(groups.length,15);
  const air=7,rim=14,bond=15;
  let previous,elements=0;
  for(const [i,{slide,layers}] of groups.reverse().entries()){
    if(i)assert(slide<groups[i-1].slide,'travel must increase only the air spaces');
    const pair=[1,4,6,8,9,11].includes(i+1);
    assert.deepEqual(layers.map(l=>l.kind),pair?[air,rim,bond,rim,air]:[air,rim,air]);
    for(const {kind,profile} of layers.reverse()){
      if(kind===rim){elements++;continue;}
      const samples=[...profile].sort((a,b)=>a[0]-b[0]);
      assert(samples.length>2 && samples[0][0]===0,'curved face reaches the optical axis');
      if(previous){
        // The mesh is linear between successive rings. Checking knots of
        // both faces includes both the centre thickness and the rim.
        const radius=Math.min(previous.at(-1)[0],samples.at(-1)[0]);
        for(const [r] of [...previous,...samples]){
          if(r<=radius)assert(height(previous,r)>height(samples,r),'crossed surfaces at group '+(i+1));
        }
      }
      previous=samples;
    }
  }
  assert.equal(elements,21);
  function height(samples,r){
    const i=samples.findIndex(([x])=>x>=r);
    if(!i)return samples[0][1];
    const [x,y]=samples[i-1],[u,v]=samples[i];
    return y+(v-y)*(r-x)/(u-x);
  }
});

for (const compact of [true,false]) test((compact?'Floor':'Inspection')+' R5 markings clear the shell, EOS stays level and the shoulders have no folds',()=>{
  const {vertices,indices,items,sheet}=build({},compact,'r5');
  const {first,count,ink,inkCount}=items.find(item=>item.display.model==='r5');
  const body=indices.subarray(first,first+count);
  const labels=new Set(),eos=[];
  // Compare the corners of each label against the outermost triangle
  // along the viewing axis, including the curved land behind the shutter.
  for(const i of new Set(indices.subarray(ink,ink+inkCount))){
    const k=i*12, x=vertices[k], y=vertices[k+1], z=vertices[k+2];
    const rear=x<=-30&&y>=71&&y<=77&&z<=-22;
    const top=x<-44&&y>75&&z>27&&z<32;
    const front=x>0&&y>=71&&y<=91&&z>=10&&z<=24;
    if(!rear&&!top&&!front)continue;
    const label=rear?(x>-45?'AF-ON':x>-57?'AE lock':'AF point'):top?'M-Fn':x>40?'EOS':'Canon';
    labels.add(label);
    if(label==='EOS')eos.push(k);
    const row=top?2:1,axis=top?1:2,sign=rear?-1:1;
    let depth=-Infinity;
    for(let j=0;j<body.length;j+=3){
      const a=body[j]*12,b=body[j+1]*12,c=body[j+2]*12;
      const dx=x-vertices[a],dy=vertices[k+row]-vertices[a+row];
      const bx=vertices[b]-vertices[a],by=vertices[b+row]-vertices[a+row];
      const cx=vertices[c]-vertices[a],cy=vertices[c+row]-vertices[a+row];
      const det=bx*cy-by*cx;
      if(Math.abs(det)<1e-8)continue;
      const s=(dx*cy-dy*cx)/det,t=(bx*dy-by*dx)/det;
      if(s>=0&&t>=0&&s+t<=1)
        depth=Math.max(depth,sign*((1-s-t)*vertices[a+axis]+s*vertices[b+axis]+t*vertices[c+axis]));
    }
    const gap=sign*vertices[k+axis]-depth;
    assert(gap>.01&&gap<.6,`R5 marking at (${x}, ${y}) clears casing by ${gap} mm`);
  }
  assert.equal(labels.size,6);
  // The EOS print spans one rectangle on a sloping face. Both ends of
  // each horizontal edge must have the same height and depth.
  assert.equal(eos.length,4,'Expected a single EOS quad');
  for(const axis of [0,1,2])
    assert.equal(new Set(eos.map(k=>vertices[k+axis])).size,2,'Warped EOS print');
  for(const y of new Set(eos.map(k=>vertices[k+1]))){
    const edge=eos.filter(k=>vertices[k+1]===y);
    assert.equal(edge.length,2,'Uneven EOS edge');
    assert.equal(vertices[edge[0]+2],vertices[edge[1]+2],'Twisted EOS edge');
  }
  const u=eos.map(k=>vertices[k+10]),v=eos.map(k=>vertices[k+11]);
  const width=(Math.max(...u)-Math.min(...u))*sheet.width;
  const height=(Math.max(...v)-Math.min(...v))*sheet.height;
  assert(width>=(compact?120:360)&&height>=(compact?45:135),`EOS texture too small at ${width} × ${height} pixels`);

  for(const i of body){
    const k=12*i,x=vertices[k],y=vertices[k+1],z=vertices[k+2];
    if(x< -30&&x> -39&&y>70.5&&y<77&&Math.abs(z+24.2)<.001&&vertices[k+9]===0)
      assert(vertices[k+5]<-.97,'Inverted shoulder normal next to AF-ON');
  }
  // Smoothed normals can hide a fold in the casting behind either strap lug.
  // Check triangle winding directly against the outward X direction.
  const behindLug=k=>vertices[k+9]===0 && Math.abs(vertices[k])>67 && Math.abs(vertices[k])<69 &&
    vertices[k+1]>70.6 && vertices[k+1]<74 && vertices[k+2]<-12.5;
  const sides=new Set();
  for(let i=0;i<body.length;i+=3){
    const a=body[i]*12,b=body[i+1]*12,c=body[i+2]*12;
    if(!behindLug(a)||!behindLug(b)||!behindLug(c))continue;
    const normalX=(vertices[b+1]-vertices[a+1])*(vertices[c+2]-vertices[a+2])-
      (vertices[b+2]-vertices[a+2])*(vertices[c+1]-vertices[a+1]);
    assert(normalX*vertices[a]>0,`Fold behind R5 strap lug at x=${vertices[a]}, index ${first+i}`);
    sides.add(Math.sign(vertices[a]));
  }
  assert.equal(sides.size,2,'Expected to check both rear strap lugs');
});

test('R5 carries the correct serial number and both strap recesses curve smoothly without folds',()=>{
  const serials=[];
  const {vertices:v,indices,items}=build({fillText(t){if(/^\d{11}$/.test(t))serials.push(t);}});
  assert.deepEqual(serials,['02202106591']);
  const {first,count}=items.find(item=>item.display.model==='r5');
  const shell=[0x30,0x31,0x37].map(channel=>Math.fround(channel/255));
  function inRecess(k){
    const x=Math.abs(v[k]);
    return x>58.45 && x<67.3 && v[k+1]>=71.62 && Math.abs(v[k+2]+2.24)<=11.73 &&
      v[k+9]===0 && shell.every((channel,i)=>v[k+6+i]===channel);
  }
  const triangles={left:0,right:0};
  for(let i=first;i<first+count;i+=3){
    const a=indices[i]*12,b=indices[i+1]*12,c=indices[i+2]*12;
    if(!inRecess(a)||!inRecess(b)||!inRecess(c))continue;
    const side=v[a]<0?'left':'right';
    triangles[side]++;
    const normalY=(v[b+2]-v[a+2])*(v[c]-v[a])-(v[b]-v[a])*(v[c+2]-v[a+2]);
    assert(normalY>0,`Fold or collapsed triangle in ${side} strap recess at index ${i}`);
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      if(v[p+1]<=71.65 && v[q+1]<=71.65)continue; // Flat floor under the plate.
      const dot=v[p+3]*v[q+3]+v[p+4]*v[q+4]+v[p+5]*v[q+5];
      assert(dot>.8,`Abrupt normal change in ${side} strap recess at index ${i}`);
    }
  }
  for(const [side,n] of Object.entries(triangles))
    assert(n>1000,`Only ${n} triangles checked in ${side} strap recess`);
});

test('R5 shoulder rolls smoothly above the grip and the receiver sits just below the leather',()=>{
  const {vertices:v,indices,items}=build();
  const {first,count}=items.find(item=>item.display.model==='r5');
  const onRoll=k=>v[k]<-67&&v[k+1]>70.6&&v[k+2]>11&&v[k+2]<31&&v[k+9]===0;
  let triangles=0,glass=-Infinity,leather=-Infinity;
  for(let i=first;i<first+count;i+=3){
    const a=indices[i]*12,b=indices[i+1]*12,c=indices[i+2]*12;
    if(onRoll(a)&&onRoll(b)&&onRoll(c)){
      triangles++;
      for(const [p,q] of [[a,b],[b,c],[c,a]]){
        const dot=v[p+3]*v[q+3]+v[p+4]*v[q+4]+v[p+5]*v[q+5];
        assert(dot>.95,`Sharp reflection above the card door at index ${i}`);
      }
    }
    for(const k of [a,b,c]){
      if(v[k+2]<40)continue;
      const r=Math.hypot(v[k]+51.3,v[k+1]-38);
      if(r<3.5&&v[k+9]===7)glass=Math.max(glass,v[k+2]);
      if(r>4.15&&r<4.5&&v[k+9]===3)leather=Math.max(leather,v[k+2]);
    }
  }
  assert(triangles>200);
  assert(leather-glass>.12&&leather-glass<.5,'IR window should have a shallow recess');
});

test('the wall plaque stays readable without a pointer, tap or Enter shortcut',()=>{
  const view={dataset:{}}, label={hidden:true};
  const unexpected=()=>assert.fail('the entrance plaque must not navigate or open a viewer');
  const {navigation,shortcuts}=runInNewContext([
    plan,section('const blockers =','function clearSegment('),
    section('function pickGear(', 'function inspectGear('),
    section('const cursorLabel =', 'function stopInput('),
    section('function shortcuts(', '// Room order follows'),
    '({navigation,shortcuts})'
  ].join('\n'),{
    view,createNavigation:(_,handlers)=>handlers,overClosePrint:()=>false,
    $:()=>label,visit:{},inspector:{},clearTimeout,
    x:440,z:12060,yaw:Math.PI+.09,pitch:.21,innerWidth:390,innerHeight:694,
    photos:[],hangings:[],viewer:{},index:{},guide:{},speed:{},selectedSpot:null,
    mapRoom:unexpected,inspectGear:unexpected,selectPhoto:unexpected
  });
  navigation.hover({clientX:195,clientY:347});
  assert.equal(view.dataset.cursor,undefined);
  assert.equal(label.hidden,true);
  assert.equal(navigation.tap(195,347),-1);
  shortcuts({key:'Enter',target:view,preventDefault:unexpected});
});

test('the engravings, two wall sketches and Study lettering have separate atlas regions',()=>{
  const stack=[],marks=[],lines=[],drawings=new Set();
  let x=0,y=0,sx=1,sy=1;
  let chip;
  class Path2D {
    constructor(path){this.path=path;}
    ellipse(){} arc(){} moveTo(){} quadraticCurveTo(){}
    rect(u,v,w,h){this.bounds=[u,v,w,h];}
  }
  const brush={
    save(){stack.push([x,y,sx,sy]);},
    restore(){[x,y,sx,sy]=stack.pop();},
    translate(dx,dy){x+=dx*sx;y+=dy*sy;},
    scale(a,b){sx*=a;sy*=b;},
    beginPath(){},moveTo(){},lineTo(){},setLineDash(){},
    clip(){},rotate(){},measureText(){return {width:1};},
    fillRect(u,v,w,h){
      assert.deepEqual([x+u*sx,y+v*sy,w*sx,h*sy],[112,864,1824,512]);
    },
    stroke(path){
      if(y!==864 || !path?.path)return;
      assert.equal(this.globalCompositeOperation,'lighter');
      drawings.add(this.strokeStyle);
      const coords=path.path.match(/[\d.]+/g).map(Number);
      for(let i=0;i<coords.length;i+=2){
        assert(coords[i]*sx>2 && coords[i]*sx<1822);
        assert(coords[i+1]*sy>2 && coords[i+1]*sy<510);
      }
    },
    getTransform(){return {a:sx,d:sy,e:x,f:y};},
    createLinearGradient(){return {addColorStop(){}};},
    fill(path){
      if(!path.bounds)return;
      const [u,v,w,h]=path.bounds;
      chip=[x+u*sx,y+v*sy,x+(u+w)*sx,y+(v+h)*sy];
    },
    fillText(text,u,v){lines.push({text,u:x+u*sx,v:y+v*sy});}
  };
  // Track the optical centre of the R5 and the midpoint of the 24 mm section.
  const window={
    paintFoyerCanon(){},
    drawFoyerLens(_,axis){marks.push({part:axis?'axis':'lens',u:x+264*sx,v:y+210*sy,sx,sy});}
  };
  const document={createElement:()=>({getContext:()=>brush})};
  const context=createContext({window,document,Path2D});
  for(const file of ['gallery/foyer-blueprint-body.js','gallery/foyer-blueprint.js','gallery/stencils.js']){
    runInContext(read(file),context,{filename:file});
  }
  const drawBody=window.drawFoyerBody;
  window.drawFoyerBody=c=>{
    marks.push({part:'body',u:x+376*sx,v:y+232*sy,sx,sy});
    return drawBody(c);
  };
  const {sheet,sensor:[cx,cy,rx,ry]}=window.drawCameraStencils(()=>'sans-serif');
  // The shader's rectangle must match the actual fill under every canvas transform.
  assert(chip && rx>0 && ry>0);
  [cx-rx,cy-ry,cx+rx,cy+ry].forEach((edge,i)=>assert(Math.abs(edge-chip[i])<1e-6));
  assert(cx>rx && cx+rx<sheet.width/2 && cy>ry && cy+ry<820);
  function inPanel(part,left,top,right,bottom){
    const hits=marks.filter(m=>m.part===part && m.u>=left && m.u<right && m.v>=top && m.v<bottom);
    assert.equal(hits.length,1,part+' should appear once in the panel at '+left+','+top);
    return hits[0];
  }
  function copy(left,top,right,bottom){
    return lines.filter(m=>m.u>=left && m.u<right && m.v>=top && m.v<bottom).map(m=>m.text).join(' ');
  }
  // The wall shader samples these atlas regions. The plaque occupies the lower left.
  const left=inPanel('body',0,0,sheet.width/2,820);
  const right=inPanel('lens',sheet.width/2,0,sheet.width,820);
  assert.deepEqual([left.sx,left.sy],[right.sx,right.sy],'camera and lens should share a scale');
  assert.equal(marks.length,2,'the Split Decision and Pantheon displays share the two original drawings');
  assert.deepEqual([...drawings],['#f00','#0f0'],'independent Half Dome and Bixby masks');
  assert.equal(copy(0,864,sheet.width,1376),'','no side diptych titles in the Study');
  assert.match(copy(1064,1464,2040,1624),/Photographer’s Study/);
});

test('the 24 mm section shows 21 elements in 15 groups and one straight optical axis',()=>{
  const window={},segments=[];
  let surfaces=0,groups=0;
  class Path2D {
    arc(){surfaces++;}
    moveTo(){} lineTo(){} bezierCurveTo(){} closePath(){}
  }
  const brush={
    save(){},restore(){},translate(){},scale(){},stroke(){},rect(){},clip(){},beginPath(){},
    moveTo(x,y){segments.push([x,y]);},lineTo(x,y){segments.push([x,y]);},
    createLinearGradient(){return {addColorStop(){}};},
    fill(){if(typeof this.fillStyle==='object')groups++;}
  };
  runInNewContext(read('gallery/foyer-blueprint-lens.js'),{window,Path2D});
  window.drawFoyerLens(brush,false);
  assert.equal(groups,15);
  // A cemented pair shares a single face.
  assert.equal(surfaces-groups,21);
  window.drawFoyerLens(brush,true);
  assert.equal(segments.length,2);
  assert(segments[0][0]<0 && segments.every(([,y])=>y===0));
  assert(Math.abs(segments[1][0]/4.2-125.7-20)<.001,'axis ends 20 mm past the RF flange');
});

test('the foyer landing picks each model and its tabletop placard, leaving the aisle clear',()=>{
  for (const [innerWidth,innerHeight] of [[1280,720],[1024,768],[390,844]]) {
    const {foyer,x,z,yaw,pitch,eye,focalLength,rayAt,pickGear,look} = runInNewContext([
      plan,section('const blockers =','function pickPhoto('),
      section('function mapRoom(', 'function roomStart('),
      section('function pickGear(', 'function inspectGear('),
      'let x,z,yaw,pitch,selectedPhoto; function stopInput(){} function schedule(){}',
      'mapRoom(3); ({foyer,x,z,yaw,pitch,eye,focalLength,rayAt,pickGear,look:X=>{yaw=X;}})'
    ].join('\n'),{innerWidth,innerHeight});
    function pick(X,Y,Z) {
      // Pick the R5 and its sign from the opening view, then turn to the other table.
      const angle=X<x?yaw:Math.atan2(X-x,z-Z);
      look(angle);
      const forward=(X-x)*Math.sin(angle)+(z-Z)*Math.cos(angle);
      const across=(X-x)*Math.cos(angle)-(z-Z)*Math.sin(angle);
      const f=focalLength()/(forward*Math.cos(pitch)+(Y-eye)*Math.sin(pitch));
      const u=innerWidth/2+across*f, v=innerHeight/2+(forward*Math.sin(pitch)-(Y-eye)*Math.cos(pitch))*f;
      assert(u>=0 && u<innerWidth && v>=0 && v<innerHeight,'Off-screen target at '+innerWidth);
      return pickGear(rayAt(u,v));
    }
    assert.equal(pickGear(rayAt(innerWidth/2,innerHeight/2)),null);
    for (const d of foyer.displays) {
      assert.equal(pick(d.x,d.top+d.height*d.scale/2,d.z),d,d.name+' at '+innerWidth);
      assert.equal(pick(d.sign.x,d.top+foyer.placard.base,d.sign.z),d,d.name+' placard at '+innerWidth);
    }
  }
});

test('each table display opens from the aisle and the oak lip stays clear',()=>{
  const {foyer,eye,pickGear}=runInNewContext([
    plan,section('const blockers =','function pickPhoto('),
    section('function pickGear(', 'function inspectGear('),
    'let x,z; ({foyer,eye,pickGear:(X,Z,ray)=>{x=X;z=Z;return pickGear(ray);}})'
  ].join('\n'));
  for(const d of foyer.displays){
    const t=d.table, front=t.x+t.side*t.rx, x=front+t.side*140;
    for(const offset of [-46,0,46]){
      const z=d.z+offset;
      const aim=(X,Y,Z)=>pickGear(x,z,{dx:X-x,dy:Y-eye,dz:Z-z});
      assert.equal(aim(d.x,d.top+d.height*d.scale/2,d.z),d);
      assert.equal(aim(d.sign.x,d.top+foyer.placard.base,d.sign.z),d);
      assert.equal(aim(front,d.top-4,d.z),null);
      assert.equal(aim(d.x,eye+60,d.z),null);
    }
  }
});

test('the foyer passage clips both ways and preserves partial views and floor reflections',()=>{
  const context=createContext({innerWidth:1280,innerHeight:720,x:1200,z:14960});
  const camera=runInContext(plan+section('const city =','const furnishings =')+section('function camera(F,','function adaptivePrints(')+'camera',context);
  const box={x:1200,y:330,z:12350,rx:25,ry:30,rz:5};
  const v=camera(700,330,0,0);
  assert(v.visible(box));
  assert(v.visible(box,-1));
  assert(v.visible({...box,x:1720}),'right edge of the opening');
  assert(!v.visible({...box,x:1800}),'within the lens but behind the far jamb');
  assert(!v.visible({...box,x:1800},-1));
  // A broad hall batch can overlap a sideways frustum with the door out of view.
  const hall={...box,x:4800,z:10880,rx:4800,rz:2000};
  assert(!camera(700,330,Math.PI/2,0).visible(hall));
  context.z=12500;
  const reverse=camera(700,330,Math.PI,0);
  assert(reverse.visible({...box,z:14200}));
  assert(!reverse.visible({...box,x:2220,z:14200}));
  context.z=13100;
  assert(camera(700,330,0,0).visible({...box,x:1600}),'inside passage');
});

test('the walls and R5 mural load behind the splash and the Study album waits for a visible print',()=>{
  const html=read('index.html'), active=html.replace(/<template[^>]*>[\s\S]*?<\/template>/g,'');
  assert.doesNotMatch(active,/foyer-photos\.js|materials\.js|foyer-art\.js|light-afterlight\.js/);
  const assets=html.match(/<template id="galleryAssets">([\s\S]*?)<\/template>/)[1];
  assert.doesNotMatch(assets,/foyer-photos\.js/);
  const scripts=Array.from(assets.matchAll(/<script\b[^>]*\bsrc=["']([^"'?]+)/g),m=>m[1]);
  const materials=scripts.indexOf('gallery/materials.js'), mural=scripts.indexOf('gallery/foyer-art.js');
  assert(materials>=0 && materials<mural && mural<scripts.indexOf('gallery/light-afterlight.js'));
  const galleryMaterials={};
  runInNewContext(read(scripts[mural]),{window:{galleryMaterials}});
  for(const id of ['darkroom','bath']) {
    assert(galleryMaterials[id]?.startsWith('data:image/webp;base64,'),'missing mural layer '+id);
  }
});

test('the wide mural behind the starting camera only needs its originals after a turn',()=>{
  const visible=runInNewContext(section('function muralInView(', 'function foyerStudies(')+'muralInView');
  const view=yaw=>({s:Math.sin(yaw),c:Math.cos(yaw),sp:Math.sin(-.096),cp:Math.cos(-.096),
    w:1.2,h:.675,visible:()=>true});
  assert(!visible(view(-.396),{},true));
  assert(visible(view(Math.PI),{},false));
  const reflected={...view(Math.PI),visible:(_,mirror)=>mirror===-1};
  assert(!visible(reflected,{},false));
  assert(visible(reflected,{},true));
});

test('foyer studies follow a changing view during decode and reuse uploaded photos',async()=>{
  const requests=[], pending=[], uploads=[], frames=[0,1,2].map(slot=>({slot,z:13400}));
  let redraws=0;
  const document={
    head:{append:s=>requests.push(s)},
    createElement:()=>({remove(){},getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8Array(560*840*4)})})})
  };
  class Image {
    naturalWidth=2;
    naturalHeight=3;
    decode(){return new Promise(resolve=>pending.push({id:this.src,resolve}));}
  }
  const arrays=[];
  const gl=new Proxy({
    R8:0x8229, RED:0x1903,
    texImage3D:(target,level,format,w,h,layers,border,channel)=>arrays.push([format,layers,channel]),
    isContextLost:()=>false, getExtension:()=>null,
    texSubImage3D:(target,level,x,y,slot)=>uploads.push(slot)
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const window={};
  const $=()=>({content:{querySelector:()=>({getAttribute:()=> 'album.js'})}});
  const create=runInNewContext(section('function foyerStudies(', 'function foyerPreparation(')+'foyerStudies',
    {window,document,Image,$,performance});
  const studies=create(gl,{},()=>redraws++);
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  const view={z:15000,visible:(g,mirror)=>mirror===-1 ? g.slot===2 : g.slot===0};
  studies.update({...view,z:12500},frames,true);
  studies.update({...view,visible:()=>false},frames,true);
  assert.equal(requests.length,0);
  studies.update(view,frames,false);
  assert.equal(requests.length,1);
  window.foyerPhotos=['a','b','c'];
  requests[0].onload();
  await tick();
  assert.equal(pending[0].id,'a');
  const turn={...view,visible:(g,mirror)=>mirror===-1 && g.slot===2};
  studies.update(turn,frames,true);
  pending.shift().resolve();
  await tick();
  assert.equal(pending[0].id,'c');
  pending.shift().resolve();
  await tick();
  assert.deepEqual(uploads,[2],'skip the stale decode and upload a reflection-only view');
  assert.deepEqual(arrays.at(-1),[gl.R8,15,gl.RED],'one monochrome layer per Study photograph');
  assert.equal(redraws,1);
  studies.update(turn,frames,true);
  assert.equal(pending.length,0);
  studies.update(view,frames,true);
  studies.dispose();
  pending.shift().resolve();
  await tick();
  assert.deepEqual(uploads,[2],'no late upload after disposal');

  // The first photograph gets its preview. The second full photo wins
  // the decoding race against its preview and must never be replaced.
  window.galleryMaterials={studies:['A','B','C'].map(src=>({src,ratio:2/3}))};
  delete window.foyerPhotos;
  uploads.length=0;
  const staged=create(gl,{},()=>{});
  staged.update(view,frames,true);
  assert.equal(pending[0].id,'A');
  pending.shift().resolve();
  await tick();
  assert.deepEqual(uploads,[0]);
  const late=pending.shift();
  assert.equal(late.id,'C');
  window.foyerPhotos=['a','b','c'];
  requests.at(-1).onload();
  await tick();
  for (const id of ['a','c']) {
    assert.equal(pending[0].id,id);
    pending.shift().resolve();
    await tick();
  }
  late.resolve();
  await tick();
  assert.deepEqual(uploads,[0,0,2]);
  staged.dispose();
});

test('gear builds on demand and shares the studio light across models after a failed request',async()=>{
  const requests=[], units=[], removed=[], uniforms={};
  const document={
    currentScript:{src:'file:///museum/gallery/foyer-gl.js?v=3'},
    createElement:()=>({remove(){}}),
    head:{append:script=>requests.push(script)}
  };
  const {displays}=runInNewContext(plan+'foyer');
  const builds=[];
  const window={foyerMeshes:([display],compact)=>{
    builds.push([display.model,compact]);
    const item={display,first:0,count:3,blend:3,ink:display.study?9:3,inkCount:6};
    return {items:[item],indices:display.study?new Uint32Array(15):new Uint16Array(9),sheet:{},stride:display.study?13:12};
  }};
  class Image {
    set src(url){
      const png=Buffer.from(url.split(',')[1],'base64');
      assert.equal(png.toString('ascii',1,4),'PNG');
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[292,194]);
      this.onload();
    }
  }
  const slideBindings=[];
  let drawnRelief,drawnSpread,drawnRange;
  const gl=new Proxy({
    UNSIGNED_SHORT:0x1403,UNSIGNED_INT:0x1405,
    getShaderParameter:()=>true, getProgramParameter:()=>true, isContextLost:()=>false,
    getUniformLocation:(_,name)=>name, uniform1i:(name,value)=>{uniforms[name]=value;},
    uniform1f(name,value){uniforms[name]=value;},
    uniform4f(name,...value){uniforms[name]=value;},
    vertexAttribPointer(location,size,type,normalized,stride,offset){
      if(location===4)slideBindings.push([size,stride,offset]);
    },
    drawElements(mode,count,type,offset){
      drawnRelief=uniforms.relief;drawnSpread=uniforms.spread;drawnRange=[count,offset,type];
    },
    deleteTexture:id=>removed.push(id)
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  let repaints=0;
  const create=()=>window.createFoyerGear(gl,{},unit=>{units.push(unit);return unit;},()=>repaints++);
  runInNewContext(read('gallery/foyer-gl.js'),{window,document,URL,Image});
  const gear=create(), pose={display:displays.find(d=>d.model==='ef'),azimuth:0,elevation:.44,zoom:1};
  const view={w:1,h:1,s:0,c:1,sp:0,cp:1,x:1200,z:15350,height:330,pixels:400};
  assert.equal(builds.length,0);
  for(const d of displays){
    gear.draw(view,1,[d]);
    assert.deepEqual(builds.at(-1),[d.model,true]);
    assert.deepEqual(drawnRange,[6,6,gl.UNSIGNED_SHORT]);
    assert.equal(uniforms.lensOnStand,d.model==='r5'?0:1,d.name);
  }
  // Keep the renderer’s optional relief mode covered outside the study.
  for(const [i,d] of displays.slice(0,2).entries()){
    d.side=i?1:-1;
    gear.draw(view,1,[d],false,false,{x:13,y:475,z:14000,angle:.3});
    assert.deepEqual(drawnRelief.slice(0,3),[13,475,14000]);
    assert.equal(Math.sign(drawnRelief[3]),d.side,'relief faces its wall');
    assert.deepEqual(uniforms.relief,[0,0,0,0],'restore normal drawing after the portrait');
    assert.equal(builds.length,4,'wall portraits reuse the compact pedestal meshes');
  }
  const close={...view,z:pose.display.z+100,pixels:900};
  gear.draw(close,1,[pose.display]);
  gear.draw(close,-1,[pose.display],false,true);
  assert.equal(builds.length,4,'one compact mesh per display through turns and reflections');
  gear.draw(close,1,[pose.display],false,true);
  assert.deepEqual(builds.at(-1),['ef',false]);
  assert.equal(requests.length,0);
  gear.inspect(pose,720,720);
  assert.equal(builds.length,5,'inspection reuses the full model');
  assert.equal(uniforms.inspectionLight,0);
  assert.equal(uniforms.lensOnStand,0,'keep the original close-up while waiting for the studio');
  requests[0].onerror();
  await tick();
  pose.azimuth+=.1;
  gear.inspect(pose,720,720);
  assert.equal(requests.length,1);
  assert.equal(uniforms.inspectionLight,0);
  gear.inspect({...pose},720,720);
  const url=new URL(requests[1].src);
  assert.equal(url.pathname,'/museum/gallery/foyer-studio.js');
  runInNewContext(read('gallery/foyer-studio.js'),{window});
  requests[1].onload();
  await tick();
  assert.equal(repaints,1);
  for(const display of displays){
    gear.inspect({...pose,display},720,720);
    assert.equal(uniforms.inspectionLight,1);
    assert.equal(uniforms.studio,15);
    assert.equal(uniforms.lensOnStand,0,display.name+' close-up');
    gear.draw(view,-1,[display]);
    assert.equal(uniforms.inspectionLight,0);
    assert.equal(uniforms.lensOnStand,display.model==='r5'?0:1,display.name+' floor reflection');
  }
  assert.equal(units.filter(unit=>unit===14).length,8,'one sheet per model and detail level');
  assert.deepEqual(slideBindings,[],'ordinary gear has no travel attribute');
  for(const spread of [0,.5,1]){
    gear.draw(view,1,[study.display],false,false,{...study,angle:1.27-.84*spread,spread});
    assert.equal(drawnSpread,spread);
    assert.deepEqual(drawnRelief,[study.x,study.y,study.z,4.08]);
    assert.deepEqual(drawnRange,[12,12,gl.UNSIGNED_INT],'transparent pass covers all glass and lettering');
    assert.deepEqual(uniforms.base,[1,study.display.height/2,Math.cos(.205),Math.sin(.205)]);
    assert.equal(uniforms.spread,0,'restore ordinary gear after drawing the study');
    assert.deepEqual(uniforms.relief,[0,0,0,0]);
  }
  assert.deepEqual(slideBindings,[[1,13*4,12*4]],'one travel attribute for the separate study mesh');
  assert.deepEqual(builds.at(-1),['rf24',true]);
  assert.equal(units.filter(unit=>unit===14).length,9,'reuse the study across the opening motion');
  assert.equal(units.filter(unit=>unit===15).length,1,'shared studio light');
  gear.dispose();
  assert.deepEqual(removed.sort(),units.slice().sort());
  const restored=create();
  restored.inspect(pose,720,720);
  restored.dispose();
  await tick();
  assert.equal(requests.length,2);
  assert.equal(units.at(-1),14);
  assert.equal(units.length,11,'no late upload on a disposed context');
});

test('compact gear can arrive from the worker, a direct view or a local fallback in any order',()=>{
  const displays=runInNewContext(plan+'foyer.displays');
  const [camera,ef,rf24,rf70]=displays;
  const base='https://example.test/museum/gallery/';
  const document={
    currentScript:{src:base+'foyer-gl.js?v=20'},
    scripts:Array.from(read('index.html').matchAll(/<script src="(gallery\/[^"]+)"/g),
      ([,path])=>({src:new URL(path,'https://example.test/museum/').href}))
  };
  let worker,terminated=false,vao,links=0;
  const closed=[],builds=[],uploads=[];
  class Worker {
    constructor(url){assert.equal(url.pathname,'/museum/gallery/foyer-worker.js');worker=this;}
    postMessage({scripts,models}){
      assert.equal(scripts.length,5);
      assert(scripts.every(s=>s.startsWith(base)&&s.includes('?v=')));
      assert.deepEqual(models,displays.map(d=>d.model));
    }
    terminate(){terminated=true;}
  }
  const mesh=d=>({items:[{display:{model:d.model},first:0,count:3,blend:3,ink:3,inkCount:0}],
    indices:new Uint16Array(3),sheet:{id:d.model,close(){closed.push(d.model);}},stride:12});
  const window={Worker,OffscreenCanvas:class{},foyerMeshes:([d],compact)=>{
    builds.push([d.model,compact]);
    return mesh(d);
  }};
  const gl=new Proxy({
    getProgramParameter(){links++;return true;},
    createVertexArray:()=>({}),bindVertexArray:v=>{vao=v;}
  },{get:(obj,key)=>obj[key]??(()=>{})});
  runInNewContext(read('gallery/foyer-gl.js'),{window,document,Worker,URL});
  const create=()=>window.createFoyerGear(gl,{},(_,sheet)=>uploads.push(sheet.id),()=>{});
  const gear=create();
  const ready=[];
  assert(gear.build(displays,d=>ready.push(d)));
  assert.equal(ready.length,0,'no warmup until a worker result arrives');
  assert.equal(links,0,'do not wait for compilation during entry');
  gear.prepareProgram();
  worker.onmessage({data:mesh(camera)});
  assert.equal(ready.shift(),camera);
  gear.prepare(camera);
  assert.equal(vao,null,'restore the scene VAO');
  const view={w:1,h:1,s:0,c:1,sp:0,cp:1,x:1200,z:15350,height:330,pixels:400};
  gear.draw(view,-1,[camera,ef]);
  worker.onmessage({data:mesh(ef)});
  gear.prepare(ef);
  assert.deepEqual(uploads,['r5','ef']);
  assert.deepEqual(builds,[['ef',true]],'a direct view only builds missing models');
  assert.equal(links,1);
  worker.onmessage({data:mesh(rf24)});
  gear.dispose();
  assert(terminated);
  worker.onmessage({data:mesh(rf70)});
  assert.deepEqual(closed,['r5','ef','rf24','rf70'],'release uploaded, duplicate, unused and late bitmaps');

  window.Worker=undefined;
  const local=create();
  assert.equal(local.build(displays,()=>assert.fail()),false);
  local.prepare(camera);
  local.draw(view,1,[camera]);
  assert.deepEqual(builds,[['ef',true],['r5',true]]);
  local.dispose();
});

test('Bixby keeps both preview layers bound until two quiet upload slots finish',async()=>{
  const idle=new Map(),uploads=[],removed=[];
  let id=0,bound,quiet=true,redraws=0,decode;
  const requestIdleCallback=cb=>{idle.set(++id,cb);return id;};
  const cancelIdleCallback=k=>idle.delete(k);
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  const gl=new Proxy({
    createTexture:()=>++id,getParameter:()=>4096,isContextLost:()=>false,
    bindTexture:(_,tex)=>{bound=tex;},deleteTexture:tex=>removed.push(tex),
    texSubImage3D:(_,level,x,y,layer,w,h)=>uploads.push([bound,layer,w,h])
  },{get:(o,k)=>o[k]??(()=>{})});
  const {foyerPreparation,bixbyPrint}=runInNewContext(plan+
    section('function foyerPreparation(', 'function gallerySun(')+'({foyerPreparation,bixbyPrint})',{
    window:{requestIdleCallback,drawFoyerBody(){},MuseumArt:{url:async id=>{assert.equal(id,52);return 'bixby';}}},
    document:{createElement:()=>({getContext:()=>ctx})},Path2D:class{},
    Image:class{decode(){return new Promise(resolve=>{decode=resolve;});}},
    previews:{tiles:{52:[32,40,480,320]},width:4096,height:4096},sheet:{naturalWidth:4096},
    schedule(){},requestIdleCallback,cancelIdleCallback
  });
  const prep=foyerPreparation(()=>quiet);
  const flush=()=>{
    prep.update();
    prep.update();
    assert.equal(idle.size,1);
    const [[k,cb]]=idle;
    idle.delete(k);cb();
  };
  const glass=bixbyPrint(gl,{},()=>redraws++,prep);
  prep.add(glass.preview);
  assert.equal(uploads.length,0,'the first view uses the atlas directly');
  flush();
  const preview=bound;
  assert.deepEqual(uploads,[[preview,0,480,137],[preview,1,480,137]]);
  const loading=glass.load();
  await new Promise(resolve=>setImmediate(resolve));
  quiet=false;
  decode();
  await loading;
  prep.update();
  assert.equal(idle.size,0,'a decode finishing during a turn cannot upload');
  quiet=true;
  flush();
  const full=uploads[2][0];
  assert.notEqual(full,preview);
  assert.equal(bound,preview);
  prep.update();
  quiet=false;
  flush();
  assert.equal(uploads.length,3,'input arriving after scheduling postpones the last layer');
  assert.equal(bound,preview);
  assert.equal(redraws,1);
  quiet=true;
  flush();
  assert.deepEqual(uploads.slice(2),[[full,0,2100,600],[full,1,2100,600]]);
  assert.equal(bound,full);
  assert.equal(redraws,2);
  assert(removed.includes(preview));
  prep.add(()=>assert.fail('disposed work ran'));
  prep.update();
  prep.dispose();
  glass.dispose();
  assert.equal(idle.size,0);
  assert(removed.includes(full));
});
