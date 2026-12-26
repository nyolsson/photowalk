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
const plan = section('const width =','const rooms =');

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
  const displays=runInContext(plan+'foyer.displays',context);
  return window.foyerMeshes(model?displays.filter(d=>d.model===model):displays,compact);
}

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
  const stride = 12; // XYZ, normal, material, UV in foyer-gl.js
  let triangles=0;
  for (const box of bounds) {
    const {vertices,indices,items,sheet}=build({},compact,box.display.model);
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

for (const compact of [true,false]) test((compact?'Floor':'Inspection')+' R5 markings stay above the shell and the AF-ON shoulder has no folds',()=>{
  const {vertices,indices,items}=build({},compact,'r5');
  const {first,count,ink,inkCount}=items.find(item=>item.display.model==='r5');
  const body=indices.subarray(first,first+count);
  const labels=new Set();
  // Compare the corners of each label against the outermost triangle
  // along the viewing axis, including the curved land behind the shutter.
  for(const i of new Set(indices.subarray(ink,ink+inkCount))){
    const k=i*12, x=vertices[k], y=vertices[k+1], z=vertices[k+2];
    const rear=x<=-30&&y>=71&&y<=77&&z<=-22;
    const top=x<-44&&y>75&&z>27&&z<32;
    const front=x>0&&y>=71&&y<=91&&z>=10&&z<=24;
    if(!rear&&!top&&!front)continue;
    labels.add(rear?(x>-45?'AF-ON':x>-57?'AE lock':'AF point'):top?'M-Fn':x>40?'EOS':'Canon');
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
  for(const i of body){
    const k=12*i,x=vertices[k],y=vertices[k+1],z=vertices[k+2];
    if(x< -30&&x> -39&&y>70.5&&y<77&&Math.abs(z+24.2)<.001&&vertices[k+9]===0)
      assert(vertices[k+5]<-.97,'Inverted shoulder normal next to AF-ON');
  }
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
  const view={style:{}};
  const unexpected=()=>assert.fail('the entrance plaque must not navigate or open a viewer');
  const {navigation,shortcuts}=runInNewContext([
    plan,section('const blockers =','function clearSegment('),
    section('function pickGear(', 'function inspectGear('),
    section('const navigation = createNavigation(', 'function stopInput('),
    section('function shortcuts(', '// Room order follows'),
    '({navigation,shortcuts})'
  ].join('\n'),{
    view,createNavigation:(_,handlers)=>handlers,overClosePrint:()=>false,
    x:440,z:12060,yaw:Math.PI+.09,pitch:.21,innerWidth:390,innerHeight:694,
    hangings:[],viewer:{},index:{},guide:{},speed:{},
    mapRoom:unexpected,inspectGear:unexpected,selectPhoto:unexpected
  });
  navigation.hover({clientX:195,clientY:347});
  assert.equal(view.style.cursor,'grab');
  assert.equal(navigation.tap(195,347),-1);
  shortcuts({key:'Enter',target:view,preventDefault:unexpected});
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

test('the foyer landing picks each model and its front nameplate, leaving the aisle clear',()=>{
  for (const [innerWidth,innerHeight] of [[1280,720],[390,844]]) {
    const {foyer,x,z,eye,normalLens,rayAt,pickGear} = runInNewContext([
      plan,section('const blockers =','function pickPhoto('),
      section('function mapRoom(', 'function roomStart('),
      section('function pickGear(', 'function inspectGear('),
      'let x,z,yaw,pitch,selectedPhoto; function stopInput(){} function schedule(){}',
      'mapRoom(3); ({foyer,x,z,eye,normalLens,rayAt,pickGear})'
    ].join('\n'),{innerWidth,innerHeight});
    function pick(X,Y,Z) {
      const f=normalLens()/(z-Z), u=innerWidth/2+(X-x)*f, v=innerHeight/2+(eye-Y)*f;
      assert(u>=0 && u<innerWidth && v>=0 && v<innerHeight,'Off-screen target at '+innerWidth);
      return pickGear(rayAt(u,v));
    }
    assert.equal(pickGear(rayAt(innerWidth/2,innerHeight/2)),null);
    for (const d of foyer.displays) {
      assert.equal(pick(d.x,d.top+d.height*d.scale/2,d.z),d,d.name+' at '+innerWidth);
      assert.equal(pick(d.x,d.top-14,d.z+d.rz+.5),d,d.name+' nameplate at '+innerWidth);
    }
  }
});

test('the foyer passage clips both ways and preserves partial views and floor reflections',()=>{
  const context=createContext({innerWidth:1280,innerHeight:720,x:1200,z:15350});
  const camera=runInContext(plan+section('function camera(F,','function adaptivePrints(')+'camera',context);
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
  const gl=new Proxy({
    isContextLost:()=>false, getExtension:()=>null,
    texSubImage3D:(target,level,x,y,slot)=>uploads.push(slot)
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const window={};
  const $=()=>({content:{querySelector:()=>({getAttribute:()=> 'album.js'})}});
  const create=runInNewContext(section('function foyerStudies(', 'function makeInterior(')+'foyerStudies',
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
  assert.equal(redraws,1);
  studies.update(turn,frames,true);
  assert.equal(pending.length,0);
  studies.update(view,frames,true);
  studies.dispose();
  pending.shift().resolve();
  await tick();
  assert.deepEqual(uploads,[2],'no late upload after disposal');
});

test('gear builds on demand and shares the studio light across models after a failed request',async()=>{
  const requests=[], units=[], removed=[], uniforms={};
  const document={
    currentScript:{src:'file:///museum/gallery/foyer-gl.js?v=3'},
    createElement:()=>({remove(){}}),
    head:{append:script=>requests.push(script)}
  };
  const displays=runInNewContext(plan+'foyer.displays');
  const builds=[];
  const window={foyerMeshes:([display],compact)=>{
    builds.push([display.model,compact]);
    return {items:[{display}],sheet:{}};
  }};
  class Image {
    set src(url){
      const png=Buffer.from(url.split(',')[1],'base64');
      assert.equal(png.toString('ascii',1,4),'PNG');
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[292,194]);
      this.onload();
    }
  }
  // Only texture allocation and mode switches matter to this check.
  const gl=new Proxy({
    getShaderParameter:()=>true, getProgramParameter:()=>true, isContextLost:()=>false,
    getUniformLocation:(_,name)=>name, uniform1i:(name,value)=>{uniforms[name]=value;},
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
    assert.equal(uniforms.lensOnStand,d.model==='r5'?0:1,d.name);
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
  assert.equal(units.filter(unit=>unit===15).length,1,'shared studio light');
  gear.dispose();
  assert.deepEqual(removed.sort(),units.slice().sort());
  const restored=create();
  restored.inspect(pose,720,720);
  restored.dispose();
  await tick();
  assert.equal(requests.length,2);
  assert.equal(units.at(-1),14);
  assert.equal(units.length,10,'no late upload on a disposed context');
});
