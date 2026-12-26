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
function build(brushOverrides={}) {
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
  return window.foyerMeshes(runInContext(plan+'foyer.displays',context));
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

test('all four foyer meshes and their lettering draw from valid buffers and fit the decks',()=>{
  const {vertices,indices,items,sheet} = build();
  assert.deepEqual(Array.from(items,item=>item.display.model).sort(),['ef','r5','rf24','rf70']);
  const stride = 12; // XYZ, normal, material, UV in foyer-gl.js
  assert.equal(vertices.length%stride,0);
  assert(vertices.every(Number.isFinite));
  for(let i=9;i<vertices.length;i+=stride)assert(vertices[i]>=0,'unregistered surface finish');
  assert(indices.every(i=>Number.isInteger(i) && i>=0 && i<vertices.length/stride));
  assert(sheet.width>0 && sheet.height>0);
  for (const {display:d,first,count,ink,inkCount} of items) {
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
    for (const i of indices.subarray(first,first+count)) {
      const k=i*stride, x=vertices[k], y=vertices[k+1], z=vertices[k+2];
      rx=Math.max(rx,Math.abs(c*x+s*z));
      rz=Math.max(rz,Math.abs(c*z-s*x));
      bottom=Math.min(bottom,y);
      top=Math.max(top,y);
    }
    assert(d.scale>0 && rx>0 && rx<=d.rx && rz>0 && rz<=d.rz,d.name+' footprint must fit the deck');
    assert(Math.abs(bottom)<.01,d.name+' must rest on the deck');
    assert(Math.abs(top-d.height)<1,d.name+' height differs from its picking bounds by at least 1 mm');
  }
});

test('R5 front, top and rear markings stay above the shell and the AF-ON shoulder has no folds',()=>{
  const {vertices,indices,items}=build();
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

test('the studio light loads on demand, survives a failed request and is shared across models',async()=>{
  const requests=[], units=[], removed=[], uniforms={};
  const document={
    currentScript:{src:'file:///museum/gallery/foyer-gl.js?v=3'},
    createElement:()=>({remove(){}}),
    head:{append:script=>requests.push(script)}
  };
  const displays=runInNewContext(plan+'foyer.displays');
  const items=displays.map(display=>({display}));
  const window={foyerMeshes:()=>({items,sheet:{}})};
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
  const create=()=>window.createFoyerGear(gl,[],{},unit=>{units.push(unit);return unit;},()=>repaints++);
  runInNewContext(read('gallery/foyer-gl.js'),{window,document,URL,Image});
  const gear=create(), pose={display:displays.find(d=>d.model==='ef'),azimuth:0,elevation:.44,zoom:1};
  for(const d of displays){
    gear.draw({w:1,h:1},1,[d]);
    assert.equal(uniforms.lensOnStand,d.model==='r5'?0:1,d.name);
  }
  assert.deepEqual(units,[14]);
  assert.equal(requests.length,0);
  gear.inspect(pose,720,720);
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
    gear.draw({w:1,h:1},-1,[display]);
    assert.equal(uniforms.inspectionLight,0);
    assert.equal(uniforms.lensOnStand,display.model==='r5'?0:1,display.name+' floor reflection');
  }
  assert.deepEqual(units,[14,15]);
  gear.dispose();
  assert.deepEqual(removed.sort(),[14,15]);
  const restored=create();
  restored.inspect(pose,720,720);
  restored.dispose();
  await tick();
  assert.equal(requests.length,2);
  assert.deepEqual(units,[14,15,14],'no late upload on a disposed context');
});
