(() => {
'use strict';
const { photoTitles, previews, displaySizes } = window.museumCollection;
const view = document.querySelector('#view'), plan = document.querySelector('#plan');
const $ = (id)=>document.getElementById(id);
// Three linked halls and a chamber nested within the middle bay.
// One coordinate system drives the floor, the shelves, the map and movement.
const width = 9600, run = 4000, thick = 440, depth = 3 * run + 2 * thick, entry = depth + thick, end = entry + 2500;
const partitionHeight = 795, eye = 330, door = 420, left = 1200, middleWidth = 6300, right = middleWidth - left;
const hallHeight = 1400, canopyHangY = eye + 96;
const bands = [run, run * 2 + thick, depth];
const finishKit = {
  paints:['#384c62','#554454','#adcbc8'], plaster:'#51505a', stone:'#766d66', walk:'#22495b', metal:'#c5a576', cove:'#ffd395'
};
// The foyer floor, display footprints and their shadows share these dimensions.
const foyer = {
  front: entry+60, height: 985, jambTop: 740,
  dial: {y:490,r:350,offset:530},
  trim: 48, lampOffset: 252,
  // Bixby at Dusk, print 53. The fade follows distance so visitors can stop or back up.
  bixby: {x:left,y:1156,z:depth-20,rx:631,ry:181,rz:6,print:52,
    fadeStart:1864.454,fadeEnd:1383.903,fade:.89},
  plaque: {x:left-840, y:514, z:depth-12, w:504, h:216},
  fold: {foot:256, outer:515, height:765, lip:entry+122, deep:entry-54},
  // Leave a clear landing beyond the folded jambs before the first runner edge.
  runners: [-1,1].map(side=>({x:left+side*365,z:entry+1100,rx:260,rz:430,side})),
  placard: {width:132, base:2.6, tilt:14*Math.PI/180},
  displays: [
    {name:'Canon EOS R5',      side: 1, near:true,  model:'r5',   angle:-.32, height:97.5,
      kind:'Camera body', year:'2020',
      fact:['The sensor shifts to correct','camera shake across five axes.']},
    {name:'EF 16–35mm f/4L',  side:-1, near:true,  model:'ef',   angle:.81,  height:129,
      kind:'Ultra-wide zoom', year:'2014',
      fact:['Canon’s first L-series wide-angle lens','with built-in image stabilization.']},
    {name:'RF 24–70mm f/2.8L',     side:-1, near:false, model:'rf24', angle:.47,  height:144,
      kind:'Standard zoom', year:'2019',
      fact:['If you pack just one lens, this is it. Wide','landscapes and close portraits, even in low light.']},
    {name:'RF 70–200mm f/4L', side: 1, near:false, model:'rf70', angle:.06,  height:137,
      kind:'Telephoto zoom', year:'2021',
      fact:['The barrel retracts to just 11.9 cm for travel.']}
  ]
};
// Facing Human Geometry, both runners repeat the same diagonal.
// The far pillar sits back left and the near pillar sits front right.
for (const d of foyer.displays) {
  const rug=foyer.runners.find(r=>r.side===d.side), end=d.near?1:-1;
  Object.assign(d,{x:rug.x+end*120,z:rug.z+end*176,top:200,
    rx:d.model==='r5'?68:57,rz:54,scale:.64});
  // Set the back of each placard just ahead of the gear on its existing deck.
  const {width,tilt}=foyer.placard;
  const tileHeight=d.fact.length===1?175:200;
  const length=width*tileHeight/495, run=length*Math.cos(tilt);
  d.sign={z:d.z+42+run/2,rise:length*Math.sin(tilt),run,tileHeight};
}
// Stagger the moving prints across the aisle. The lens hangs close to
// the door, the camera near the mural. Both use the pedestal inspector.
foyer.portraits=foyer.displays.filter(d=>d.model==='r5'||d.model==='rf24').map(display=>{
  const {y,r,offset}=foyer.dial;
  const z=(foyer.front+end)/2+display.side*offset;
  return {display,x:left+display.side*(left-13),y,z,rx:13,ry:r,rz:r};
});
const rooms = ['Land and Tide','In Passing','Human Geometry'].map((name,row)=>({
  name, front: finishKit.paints[row], span: row === 1 ? middleWidth : width
}));
const photos = photoTitles.map((title,id)=>({title,id,slot:id}));
const panels = [], panelWidth = 140, panelHeight = 690, panelLength = 1500;
const furnishings = [];
function spans(z){
  return z === depth ? [[0,left-door],[left+door,2400]] :
    [[0,left-door],[left+door,right-door],[right+door,width]];
}
const hangings = [];
function placeFrame({number,width,height}, row, wall, x, z, n) {
  const p = photos[number - 1];
  if (!p || p.n) throw Error('Check unique place of print '+number);
  // Studio edits the east bay as part of the middle row. Visitors and
  // rendering use the physical room, including its numbered centre print.
  if(row===1 && x>middleWidth)row=4;
  Object.assign(p, {row,wall,x,y:row===4 ? canopyHangY : eye,z,n,width,height});
  hangings.push(p);
  return p;
}
function place(number, row, wall, x, z, n, bound, high) {
  return placeFrame({number,...galleryFrames.fit(displaySizes[number-1],bound,high)},row,wall,x,z,n);
}
function hang(row, wall, numbers, x0,z0, x1,z1, maxSize=535, maxHeight=368) {
  const L = Math.hypot(x1-x0,z1-z0), ux=(x1-x0)/L, uz=(z1-z0)/L;
  for (const frame of galleryFrames.arrange(numbers,displaySizes,L,maxSize,maxHeight)) {
    placeFrame(frame,row,wall,x0+frame.centre*ux,z0+frame.centre*uz,[-uz,0,ux]);
  }
}
const a=left+door, b=right-door, c=right+door;
const B=2*(run+thick), M=run+thick, E=M+run;
// Studio [{"row":2,"name":"Spiral and Stone","ids":[1,23,3],"x":0,"z":12675,"X":0,"Z":9085,"w":649,"h":449,"scale":1},{"row":2,"name":"Built for Speed","ids":[5,4,6],"x":1675,"z":8880,"X":4625,"Z":8880,"w":603,"h":396,"scale":1},{"row":2,"name":"Built for Speed","ids":[8,9,7],"x":5640,"z":8880,"X":9360,"Z":8880,"w":603,"h":396,"scale":1},{"row":2,"name":"Lines of Flight","ids":[10,12,11],"x":9600,"z":9057,"X":9600,"Z":12703,"w":590,"h":464,"scale":1},{"row":2,"name":"City Light","ids":[13,15,14,17,16,19,20],"x":9410,"z":12880,"X":1735,"Z":12880,"w":620,"h":415,"scale":1},{"row":1,"name":"On the Wing","ids":[24,25,26,27,28,29],"x":0,"z":8330,"X":0,"Z":4550,"w":448,"h":340,"scale":1},{"row":1,"name":"In Good Company","ids":[33],"x":0,"z":4440,"X":780,"Z":4440,"w":440,"h":330,"scale":1},{"row":1,"name":"In Good Company","ids":[34,36,35,68,37],"x":1620,"z":4440,"X":4680,"Z":4440,"w":480,"h":338,"scale":1},{"row":1,"name":"In Good Company","ids":[38],"x":5520,"z":4440,"X":6300,"Z":4440,"w":440,"h":330,"scale":1},{"row":1,"name":"Over the Rooftops","ids":[31],"x":6300,"z":4610,"X":6300,"Z":5700,"w":640,"h":447,"scale":1},{"row":1,"name":"Over the Rooftops","ids":[32],"x":6300,"z":7180,"X":6300,"Z":8270,"w":608,"h":415,"scale":1},{"row":1,"name":"Last Light","ids":[21,22,40,39],"x":4680,"z":8440,"X":1620,"Z":8440,"w":500,"h":346,"scale":1},{"row":1,"name":"Big Sur","ids":[66],"x":9380,"z":5818,"X":9380,"Z":7178,"w":962,"h":640,"scale":1},{"row":0,"name":"Weather in Silver","ids":[43,45,44],"x":0,"z":3820,"X":0,"Z":180,"w":642,"h":420,"scale":1},{"row":0,"name":"The High Road","ids":[51,47,48,49,50,52,54],"x":236,"z":0,"X":9364,"Z":0,"w":640,"h":416,"scale":1},{"row":0,"name":"Last Light on Water","ids":[55,56,57],"x":9600,"z":180,"X":9600,"Z":3820,"w":640,"h":425,"scale":1},{"row":0,"name":"Along the Tide Line","ids":[58,59,60],"x":9380,"z":4000,"X":5640,"Z":4000,"w":615,"h":399,"scale":1},{"row":0,"name":"Along the Tide Line","ids":[61,62,63],"x":4614,"z":4000,"X":1686,"Z":4000,"w":615,"h":399,"scale":1},{"row":0,"name":"The Sierra","ids":[64],"x":3200,"z":2000,"s":-1,"w":705,"h":455,"scale":1},{"row":0,"name":"The Sierra","ids":[65],"x":3200,"z":2000,"s":1,"w":705,"h":455,"scale":1},{"row":0,"name":"Pacific Dusk","ids":[53],"x":6400,"z":2000,"s":-1,"w":705,"h":455,"scale":1},{"row":0,"name":"Pacific Dusk","ids":[67],"x":6400,"z":2000,"s":1,"w":705,"h":455,"scale":1}]
hang(2,"Spiral and Stone",[1,23,3],0,12675,0,9085,649,449);
hang(2,"Built for Speed",[5,4,6],1675,8880,4625,8880,603,396);
hang(2,"Built for Speed",[8,9,7],5640,8880,9360,8880,603,396);
hang(2,"Lines of Flight",[10,12,11],9600,9057,9600,12703,590,464);
hang(2,"City Light",[13,15,14,17,16,19,20],9410,12880,1735,12880,620,415);
hang(1,"On the Wing",[24,25,26,27,28,29],0,8330,0,4550,448,340);
hang(1,"In Good Company",[33],0,4440,780,4440,440,330);
hang(1,"In Good Company",[34,36,35,68,37],1620,4440,4680,4440,480,338);
hang(1,"In Good Company",[38],5520,4440,6300,4440,440,330);
hang(1,"Over the Rooftops",[31],6300,4610,6300,5700,640,447);
hang(1,"Over the Rooftops",[32],6300,7180,6300,8270,608,415);
hang(1,"Last Light",[21,22,40,39],4680,8440,1620,8440,500,346);
hang(1,"Big Sur",[66],9380,5818,9380,7178,962,640);
hang(0,"Weather in Silver",[43,45,44],0,3820,0,180,642,420);
hang(0,"The High Road",[51,47,48,49,50,52,54],236,0,9364,0,640,416);
hang(0,"Last Light on Water",[55,56,57],9600,180,9600,3820,640,425);
hang(0,"Along the Tide Line",[58,59,60],9380,4000,5640,4000,615,399);
hang(0,"Along the Tide Line",[61,62,63],4614,4000,1686,4000,615,399);
panels.push({row:0,x:3200,z:2000,length:panelLength});
hang(0,"The Sierra",[64],3130,1250,3130,2750,705,455);
hang(0,"The Sierra",[65],3270,2750,3270,1250,705,455);
panels.push({row:0,x:6400,z:2000,length:panelLength});
hang(0,"Pacific Dusk",[53],6330,1250,6330,2750,705,455);
hang(0,"Pacific Dusk",[67],6470,2750,6470,1250,705,455);
const mainSequence=hangings.slice();
const interactive=window.createInteractiveGallery({photos,place,exhibits:window.exhibits,kit:finishKit,displaySizes,x0:middleWidth,z0:M+run/2,thick,width,run});
if (hangings.length!==photos.length || photos.some(p=>!p.n)) throw Error('Incomplete portfolio');
const routeOrder=hangings.slice();
const hallTour=mainSequence.filter(p=>p.row!==4);
const roomName=p=>p.row===4 ? interactive.name : rooms[p.row].name;
hangings.sort((p,q)=>p.slot-q.slot);


// Start in In Passing. Keep the featured print shortcut beneath the canopy.
const hallStart = {x:interactive.x0-1600, z:interactive.z0+500};
let {x,z} = hallStart, yaw = Math.atan2(interactive.x0-x,z-interactive.z0), pitch = 0;

function inGallery() {
  return x >= middleWidth && Math.abs(z-interactive.z0) < run/2;
}
function clear(X, Z) {
  const r = 100;
  if (X < r || Z < r || Z > end - r) return false;
  if (X>width-r || !interactive.clear(X,Z,r))return false;
  for(const o of furnishings){
    if (Math.abs(X-o.x)>r+o.rx || Math.abs(Z-o.z)>r+(o.rz??o.rx))continue;
    if(o.rz==null ? Math.hypot(X-o.x,Z-o.z) < r+o.rx :
       Math.hypot(Math.max(0,Math.abs(X-o.x)-o.rx),Math.max(0,Math.abs(Z-o.z)-o.rz)) < r) return false;
  }
  if (Z > depth - r && X > 2400 - r) return false;
  for (const edge of bands){
    const inside = Z > edge - r && Z < edge + thick + r + (edge === depth ? 60 : 0);
    if (!inside) continue;
    const throughLeft = Math.abs(X - left) <= door - r;
    const throughRight = edge !== depth && Math.abs(X - right) <= door - r;
    if (!throughLeft && !throughRight) return false;
  }
  for (const p of panels){
    if (Math.abs(X - p.x) < panelWidth / 2 + r && Math.abs(Z - p.z) < p.length / 2 + r) return false;
  }
  return true;
}

const keys = new Set();
const keyHints = new Map(Array.from(document.querySelectorAll('#hint kbd'),
  cap => [cap.textContent.toLowerCase(), cap]));
const mouseHint = document.querySelector('#hint .mouse');
function showPressedKey(e, pressed) {
  const key = e.code === 'Space' || e.key === ' ' ? 'space' : e.key.toLowerCase();
  keyHints.get(key)?.classList.toggle('pressed', pressed);
}
const speed = document.querySelector('#speed'), rate = document.querySelector('#rate');
let walkSpeed;

function updatePace() {
  const selected = speed.valueAsNumber;
  const filled = (selected - speed.min) / (speed.max - speed.min);
  speed.style.setProperty('--fill', 100 * filled + '%');
  const percent = WalkPace.percent(selected, keys.has('shift'));
  walkSpeed = WalkPace.metresPerSecond(percent) * 200;
  rate.value = percent + '%';
  speed.setAttribute('aria-valuetext', speed.value + '%');
}
speed.oninput = updatePace;
updatePace();
// Time is in seconds, with 200 scene units per metre.
const jumpPlaybackRate = 1.6;

let jumpStart = null;

function jumpOffset(now) {
  if (jumpStart === null) return 0;
  let t = Math.max(0, (now - jumpStart) / 1000) * jumpPlaybackRate;
  const crouch = 6, dip = .09, push = .09, recover = .16;
  // Choose the velocity for the requested peak, including the push off the floor.
  const gravity = 9.81 * 200, peak = 185, landingDip = 10;
  const air = Math.sqrt(push * push + 8 * (peak + crouch) / gravity) - push;
  const v = gravity * air / 2, absorb = push + 2 * (landingDip - crouch) / v;
  const takeoff = v * push / 2 - crouch;
  const smooth = (u)=>u * u * (3 - 2 * u);
  if (t < dip) return -crouch * smooth(t / dip);
  t -= dip;
  // Match vertical velocity across takeoff, free flight and ground contact.
  if (t < push) return -crouch + v * t * t / (2 * push);
  t -= push;
  if (t < air) return takeoff + gravity * t * (air - t) / 2;
  t -= air;
  if (t < absorb) return takeoff - v * t * (1 - t / (2 * absorb));
  t -= absorb;
  if (t < recover) return (takeoff - v * absorb / 2) * (1 - smooth(t / recover));
  jumpStart = null;
  return 0;
}

let raf = 0, then = 0;
const blockers = [];
const overlayBlockers = [];
// Convert the screen position to a ray using the same lens as WebGL.
function normalLens() {
  return Math.min(innerHeight * .9, innerWidth * (innerWidth < 760 ? .92 : .61));
}
// Face the mural squarely, keeping the print below the top controls.
function darkroomDistance() {
  const f = normalLens();
  const fullWidth = 2 * left * f / innerWidth;
  const top = (foyer.height - eye) * f / Math.max(1, innerHeight / 2 - 72);
  return Math.min(2210, Math.max(1480, fullWidth, top));
}
let walkOverview = false, galleryZoom = 1;
function focalLength() {
  let lens = normalLens();
  // Only the overview shortcut uses a wide lens. Ease back to the visitor's
  // ordinary view when leaving the threshold. Frame the centre three on
  // portrait screens and the five forward-facing pictures on wide screens.
  if (walkOverview) {
    const d = Math.hypot(x - roomStart(), z - interactive.z0) / 715;
    const q = Math.min(1, Math.max(0, (innerWidth / innerHeight - 1.04) / .49));
    const overview = innerWidth * (.72 - .32*q*q*(3-2*q));
    if (d >= 1) walkOverview = false;
    else lens -= Math.max(0, lens - overview) * (1-d*d*(3-2*d));
  }
  return lens * (entrance?.zoom ?? galleryZoom);
}
let cameraHeight = eye, entrance = null;

function rayAt(X, Y) {
  const f = focalLength();
  const side = (X - innerWidth / 2) / f, up = (innerHeight / 2 - Y) / f;
  const forward = Math.cos(pitch) - up * Math.sin(pitch);
  return {
    dx: Math.sin(yaw) * forward + Math.cos(yaw) * side,
    dy: Math.sin(pitch) + up * Math.cos(pitch),
    dz: -Math.cos(yaw) * forward + Math.sin(yaw) * side
  };
}

// Project the actual folded plaster, including its recessed faces. A ray
// endpoint lies behind a triangle if it is beyond the face and inside all
// three planes from the eye through its edges. Keep these planes in world
// units so picking, screen-facing visitors and tilted signs agree.
const jambs = [];
let jambView;
function jambShadows() {
  if (jambView && jambView.x===x && jambView.z===z && jambView.height===cameraHeight)
    return jambView.shadows;
  const shadows=[];
  for (const q of jambs) {
    const [a,b,c]=q.tri.map(([X,Y,Z])=>[X-x,Y-cameraHeight,Z-z]);
    const [nx,ny,nz]=q.norm;
    const d=nx*a[0]+ny*a[1]+nz*a[2];
    if (Math.abs(d)<1e-6) continue;
    const sign=Math.sign(d);
    const edge=([u,v,w],[i,j,k])=>[sign*(v*k-w*j),sign*(w*i-u*k),sign*(u*j-v*i),0];
    shadows.push([[sign*nx,sign*ny,sign*nz,Math.abs(d)],edge(a,b),edge(b,c),edge(c,a)]);
  }
  jambView={x,z,height:cameraHeight,shadows};
  return shadows;
}

// The same volumes drive exhibit picking and mask visitors beyond the gear.
function displayParts(d,hit) {
  const body=d.model==='r5';
  hit(d.top,d.top+d.height*d.scale,(body?69:44)*d.scale,45*d.scale,d.angle,!body);
  const {width,base}=foyer.placard, {sign}=d;
  hit(d.top,d.top+base+sign.rise,width/2,sign.run/2,0,false,sign.z);
  hit(d.top-28,d.top,d.rx,d.rz,0,false);
  hit(4,d.top-28,d.rx-19,d.rz-19,0,false);
}

// Only overlays across the doorway need these extra shadows. Cache them
// with the jambs while turning. The eye is always above the display tops.
function foyerOverlayShadows() {
  const doorway=jambShadows();
  if (jambView.overlays) return jambView.overlays;
  const shadows=doorway.slice();
  for (const d of foyer.displays) {
    if (z<=d.z-d.rz) continue;
    displayParts(d,(lo,hi,rx,rz,angle,round,cz=d.z)=>{
      const s=Math.sin(angle),c=Math.cos(angle);
      const ring=round ? Array.from({length:16},(_,i)=>
        [rx*Math.cos(i*Math.PI/8),rx*Math.sin(i*Math.PI/8)]) :
        [[-rx,-rz],[rx,-rz],[rx,rz],[-rx,rz]];
      const corners=ring.map(([u,v])=>[d.x-x+c*u+s*v,cz-z-s*u+c*v]);
      const planes=[[0,0,-1,z-cz+rz]];
      // Trace the bottom edges of the near faces, the top edges on
      // the far side, and the vertical edge wherever they switch.
      const near=corners.map(([a,b],i)=>{
        const [u,v]=corners[(i+1)%corners.length];
        const cross=a*v-b*u;
        const h=cameraHeight-(cross<0?lo:hi);
        planes.push([(b-v)*h,-cross,(u-a)*h,0]);
        return cross<0;
      });
      corners.forEach(([a,b],i)=>{
        if(near[i]!==near.at(i-1)) planes.push(near[i]?[b,0,-a,0]:[-b,0,a,0]);
      });
      shadows.push(planes);
    });
  }
  return jambView.overlays=shadows;
}

// Subtract a convex shadow in the overlay's own pixel coordinates. Keep
// the outside of each cut and pass only the inside on to the next edge.
// A single CSS path clips both the blurred silhouette and link hit area.
function clipOverlay(origin, right, down, width, height, shadows, offset=0) {
  const rect=[[0,0],[width,0],[width,height],[0,height]];
  let pieces=[rect];
  for (const planes of shadows) {
    const cuts=[];
    let missed=false;
    for (const [nx,ny,nz,d] of planes) {
      const dot=v=>nx*v[0]+ny*v[1]+nz*v[2];
      const a=dot(right), b=dot(down), c=dot(origin)-d;
      const u=a*width, v=b*height;
      if (c+Math.max(0,u)+Math.max(0,v)<=0) { missed=true; break; }
      if (c+Math.min(0,u)+Math.min(0,v)<0) cuts.push([a,b,c]);
    }
    if (missed) continue;
    if (!cuts.length) return null;
    const kept=[];
    for (let polygon of pieces) {
      for (const [a,b,c] of cuts) {
        const inside=[], outside=[];
        let p=polygon.at(-1), h=a*p[0]+b*p[1]+c;
        for (const q of polygon) {
          const k=a*q[0]+b*q[1]+c;
          if ((h<0)!==(k<0)) {
            const t=h/(h-k);
            const cross=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
            inside.push(cross);
            outside.push(cross);
          }
          (k<0?outside:inside).push(q);
          p=q; h=k;
        }
        if (outside.length>=3) kept.push(outside);
        if (inside.length<3) break;
        polygon=inside;
      }
    }
    if (!kept.length) return null;
    pieces=kept;
  }
  if (pieces[0]===rect) return '';
  return pieces.map(poly=>'M'+poly.map(([u,v])=>(u+offset).toFixed(3)+' '+v.toFixed(3)).join('L')+'Z').join('');
}

function visibleTo(ray, depth, epsilon = 1) {
  const endZ=z+ray.dz*depth;
  if (Math.max(z,endZ)>=foyer.fold.deep && Math.min(z,endZ)<=foyer.fold.lip) {
    for (const planes of jambShadows()) {
      if (planes.every(([a,b,c,d])=>(a*ray.dx+b*ray.dy+c*ray.dz)*(depth-epsilon)>=d)) return false;
    }
  }
  for (const q of blockers){
    // Intersect the wall plane, then test along its own tangent. The
    // returns of the six-walk room meet at oblique angles.
    const tx = q.r[0], tz = q.r[2];
    const velocity = ray.dz * tx - ray.dx * tz;
    if (Math.abs(velocity) < 1e-6) continue;
    const t = ((q.c[2] - z) * tx - (q.c[0] - x) * tz) / velocity;
    if (t <= 0 || t > depth - epsilon) continue;
    if (Math.abs(cameraHeight + t * ray.dy - q.c[1]) > Math.abs(q.d[1]) / 2) continue;
    const offset = (x + t * ray.dx - q.c[0]) * tx + (z + t * ray.dz - q.c[2]) * tz;
    if (Math.abs(offset) <= (tx * tx + tz * tz) / 2) return false;
  }
  return true;
}

function pickPhoto(ray, includeLabel = true) {
  let nearest = Infinity, id = -1;
  for (const p of hangings){
    const [nx, , nz] = p.n;
    const angle = ray.dx * nx + ray.dz * nz;
    if (angle >= -1e-5) continue;
    const d = ((p.x - x) * nx + (p.z - z) * nz + 20) / angle;
    if (d <= 0 || d >= nearest) continue;
    const h = cameraHeight + ray.dy * d - p.y;
    const w = (x + ray.dx * d - p.x) * nz - (z + ray.dz * d - p.z) * nx;
    const label = includeLabel && w > p.width / 2 + 18 && w < p.width / 2 + 138 && h >= -p.height / 2 && h <= -p.height / 2 + 50;
    if (!label && (Math.abs(h) > p.height / 2 || Math.abs(w) > p.width / 2)) continue;
    nearest = d;
    id = p.slot;
  }
  return id >= 0 && visibleTo(ray, nearest) ? id : -1;
}

// Swept collision against masonry, furniture and bench ends.
// Checking entire line segments also protects the inside corners of doorways.
function clearSegment(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z,r=100, length2=dx*dx+dz*dz;
  function hit(x1,x2,z1,z2) {
    let lo=0,hi=1;
    if(!dx){if(a.x<=x1||a.x>=x2)return false;}
    else {
      lo=Math.max(lo,((dx>0?x1:x2)-a.x)/dx);
      hi=Math.min(hi,((dx>0?x2:x1)-a.x)/dx);
    }
    if(lo>=hi)return false;
    if(!dz)return a.z>z1&&a.z<z2;
    lo=Math.max(lo,((dz>0?z1:z2)-a.z)/dz);
    hi=Math.min(hi,((dz>0?z2:z1)-a.z)/dz);
    return lo+1e-9<hi;
  }
  function disc(x,z,R) {
    const u=length2?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/length2)):0;
    return (a.x+dx*u-x)**2+(a.z+dz*u-z)**2<R*R-1e-5;
  }
  for(const band of bands){
    const z1=band-r,z2=band+thick+r+(band===depth?60:0);
    if(Math.max(a.z,b.z)<=z1||Math.min(a.z,b.z)>=z2)continue;
    if(hit(0,left-door+r,z1,z2) ||
      hit(left+door-r,band===depth?width:right-door+r,z1,z2) ||
      hit(right+door-r,width,z1,z2))return false;
  }
  if(Math.max(a.x,b.x)>middleWidth-r-16){
    const {z0,cut,start}=interactive;
    for (const s of [-1,1]){
      const z1=z0+s*(cut-r-12), z2=z0+s*(run/2+r);
      if(hit(middleWidth-r-16,start+r+16,Math.min(z1,z2),Math.max(z1,z2)))return false;
    }
  }
  if(Math.max(a.z,b.z)>depth-r){
    if(hit(2400-r,width,depth-r,end))return false;
  }
  for(const p of panels)if(hit(p.x-panelWidth/2-r,p.x+panelWidth/2+r,p.z-p.length/2-r,p.z+p.length/2+r))return false;
  for(const p of furnishings){
    if(p.rz==null){if(disc(p.x,p.z,p.rx+r))return false;continue;}
    const x1=p.x-p.rx,x2=p.x+p.rx,z1=p.z-p.rz,z2=p.z+p.rz;
    if(!hit(x1-r,x2+r,z1-r,z2+r))continue;
    if(hit(x1,x2,z1-r,z2+r)||hit(x1-r,x2+r,z1,z2)||
      disc(x1,z1,r)||disc(x1,z2,r)||disc(x2,z1,r)||disc(x2,z2,r))return false;
  }
  return true;
}

// Most clicks are direct. Only build a walkability grid for a detour.
let walkGrid;

function buildGrid() {
  const cell = 80, cols = Math.ceil(interactive.far / cell), rows = Math.ceil(end / cell);
  const points = Array.from({
    length: cols * rows
  }, (_, i)=>{
    const x = cell * (i % cols + .5), z = cell * (Math.floor(i / cols) + .5);
    return clear(x, z) ? {
      x,
      z
    } : null;
  });
  return {
    points, links: new Map(),
    cols
  };
}

function pathTo(destination) {
  const start = {
    x,
    z
  };
  if (!clear(destination.x, destination.z)) return [];
  if (clearSegment(start, destination)) return [destination];
  const { points, cols, links } = walkGrid ??= buildGrid();

  function closest(pos) {
    let best = -1, range = 160 * 160;
    points.forEach((point, i)=>{
      if (!point) return;
      const dist = (point.x - pos.x) ** 2 + (point.z - pos.z) ** 2;
      if (dist < range && clearSegment(pos, point)) {
        best = i;
        range = dist;
      }
    });
    return best;
  }
  const source = closest(start), goal = closest(destination);
  if (source < 0 || goal < 0) return [];
  const from = new Int32Array(points.length).fill(-1);
  const queue = [source];
  from[source] = source;
  const offsets = [1, -1, cols, -cols];
  for(let i = 0; i < queue.length && from[goal] === -1; i++){
    const here = queue[i];
    if(!links.has(here))links.set(here,offsets.map(step=>here+step).filter(id=>points[id]&&
      Math.abs(points[id].x-points[here].x)<=80 && clearSegment(points[here],points[id])));
    for(const id of links.get(here)){
      if(from[id]!==-1)continue;
      from[id] = here;
      queue.push(id);
    }
  }
  if (from[goal] < 0) return [];
  const reverse = [destination];
  for(let id = goal; id !== source; id = from[id])reverse.push(points[id]);
  reverse.push(points[source]);
  const route = [];
  let origin = start;
  while(reverse.length){
    const i = reverse.findIndex((p)=>clearSegment(origin, p));
    if (i < 0) return [];
    origin = reverse[i];
    route.push(origin);
    reverse.length = i;
  }
  return route;
}
let route = [], guideView = true, selectedPhoto = -1;
// One visitor preference controls the gallery, the crossing and the walk.
// Storage can be unavailable for local files or private browsing.
const motionEffects = $('motionEffects');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionKey = 'photowalk.motion';
try { motionEffects.checked = localStorage.getItem(motionKey) !== 'off'; } catch {}
const motionEnabled = () => motionEffects.checked;
function syncMotion() {
  document.documentElement.classList.toggle('motion-off', !motionEnabled());
}
syncMotion();
motionEffects.addEventListener('change', () => {
  syncMotion();
  try { localStorage.setItem(motionKey, motionEnabled() ? 'on' : 'off'); } catch {}
});
const angleDelta = (a)=>Math.atan2(Math.sin(a), Math.cos(a));

// The crossing uses its own projection and leaves the visitor's pose intact.
const visit = createMuseumVisit({
  stop: stopInput,
  land: landAtPrint,
  joystick: () => joystickEnabled,
  walkPercent: () => speed.valueAsNumber,
  redraw: schedule,
  motionEnabled
});
const walls = createExhibitWalls({
  photos, eye, visibleTo, visit, blockers: overlayBlockers,
  clipJambs: (origin,right,down,w,h,offset) => z>=foyer.fold.deep
    ? clipOverlay(origin,right,down,w,h,foyerOverlayShadows(),offset) : '',
  closeDistance: p => viewingSpot(p).distance
});

function travel(point, heading, quick = false) {
  const steps = pathTo(point);
  if (!steps.length) return;
  stopInput();
  guideView = true;
  route = steps.map((p, i)=>{
    const last = steps[i - 1] || {
      x,
      z
    };
    const a = i === steps.length - 1 ? heading : Math.atan2(p.x - last.x, last.z - p.z);
    return {
      ...p,
      heading: a,
      quick
    };
  });
  schedule();
}
// The original photo tour turns and eases in. Floor jumps have a faster approach.
// Both use world units per second independently of the manual walking slider.
function followPath(dt) {
  if (!route.length) return;
  const p = route[0], dx = p.x - x, dz = p.z - z;
  if (!motionEnabled()) {
    const end = route[route.length - 1];
    x = end.x;
    z = end.z;
    if (guideView) yaw = end.heading;
    route = [];
    return;
  }
  const speed = p.quick ? 6000 : 1850;
  const easing = p.quick ? 13 : 6;
  const k = Math.min(speed * dt / Math.max(1, Math.hypot(dx, dz)), 1 - Math.exp(-dt * easing));
  x += dx * k;
  z += dz * k;
  if (guideView) yaw += angleDelta(p.heading - yaw) * (1 - Math.exp(-dt * 5));
  if (Math.hypot(p.x - x, p.z - z, guideView ? 500 * angleDelta(p.heading - yaw) : 0) >= 2) return;
  x = p.x;
  z = p.z;
  if (guideView) yaw = p.heading;
  route.shift();
}

function viewingSpot(p) {
  // Leave the identifying card clear of both the frame and the map.
  const lens = normalLens(), wide = innerWidth > 760;
  const hasWalk = walls.has(p.id);
  const offset = hasWalk ? 68 : wide ? 0 : 64;
  const side = innerWidth / 2;
  const mapWidth = Math.max(112, Math.min(165, innerWidth * .175, innerHeight * .2125));
  const inset = wide && innerHeight < 1020 ? mapWidth + 42 : 16;
  const labelFit = (p.width / 2 + 140 - offset) * lens / (side - inset);
  const pictureFit = Math.max(p.width / (innerWidth * .79), p.height / (innerHeight * .54)) * lens;
  // On narrow screens allow space for the larger centre print and its card.
  const centreLimit = wide ? 1100 : 1190;
  const limit = p.row !== 4 ? 915 : p.x === interactive.front ? centreLimit : 1010;
  const distance = Math.min(limit, Math.max(510, pictureFit, labelFit + 5));
  return { offset, distance };
}

function preparePrintView(p) {
  galleryZoom = 1;
  // Load the print on approach. The walk waits for its own click.
  if (!navigator.connection?.saveData) MuseumArt.url(p.id).catch(() => {});
  const { offset, distance } = viewingSpot(p);
  const [nx, , nz] = p.n;
  selectedPhoto = p.slot;
  pitch = Math.atan2(p.y - eye, distance);
  return {
    x: p.x + distance * nx + offset * nz,
    z: p.z + distance * nz - offset * nx,
    yaw: Math.atan2(-nx, nz)
  };
}

function approach(id, quick = false) {
  const { x, z, yaw } = preparePrintView(hangings[id]);
  travel({ x, z }, yaw, quick);
}

function landAtPrint(p) {
  stopInput();
  walkOverview = false;
  cameraHeight = eye;
  ({ x, z, yaw } = preparePrintView(p));
  // The normal frame loop is paused while a walk covers the gallery.
  draw(cameraHeight);
}

function selectPhoto(id) {
  const p = hangings[id];
  const angle = Math.atan2(-p.n[0], p.n[2]);
  const close = Math.hypot(x - p.x, z - p.z) < 1170 && Math.abs(angleDelta(yaw - angle)) < .85;
  if (close && id === selectedPhoto) showPhoto(p.id);
  else approach(id);
}

function walkToFloor(ray) {
  if (ray.dy >= -.001) return;
  const d = -cameraHeight / ray.dy;
  const dx = ray.dx * d, dz = ray.dz * d;
  const length = Math.hypot(dx, dz);
  if (length < 10) return;
  // Follow the clicked direction until the first solid wall or obstacle.
  let X = x, Z = z;
  for(let step = 10; step < length + 10; step += 10){
    const t = Math.min(1, step / length);
    if (!clear(x + dx * t, z + dz * t)) break;
    X = x + dx * t;
    Z = z + dz * t;
  }
  if (Math.hypot(X - x, Z - z) < 10) return;
  selectedPhoto = -1;
  travel({
    x: X,
    z: Z
  }, yaw, true);
}

function mapRoom(room, east, farRight = false) {
  if (room === 4) return visitGallery();
  galleryZoom = 1;
  stopInput();
  walkOverview = false;
  selectedPhoto = -1;
  x = east && room !== 3 ? right : left;
  // Allow for the narrower field of view on portrait phones. Step back
  // enough to include the two front nameplates without changing the lens.
  z = room === 3 ? end - (normalLens() > innerWidth*.8 ? 118 : 470)
                 : room * (run + thick) + run - 540;
  // Look along the ridges towards The Sierra from either Land and Tide door.
  yaw = room === 0 ? (east ? -.96 : 1.09) : 0;
  pitch = room === 0 ? .135 : 0;
  // The third bay has no entrance of its own. Face Pacific Dusk from
  // the open space behind the stone seat, level with the other arrivals.
  if (room === 0 && farRight) {
    x = width - left;
    yaw = -.94;
    pitch = .06;
  }
  // Look through the open curl from the west or across the sweep from the east.
  if (room === 2) {
    if (!east) yaw = normalLens() > innerWidth*.8 ? .82 : 1.05;
    pitch = east ? .205 : .072;
  }
  schedule();
}

function roomStart(){return interactive.x0+80;}
function atDoor() {
  return Math.abs(x - roomStart()) < 20 && Math.abs(z - interactive.z0) < 24 &&
    Math.abs(angleDelta(yaw - Math.PI / 2)) < .09 && Math.abs(pitch) < .19;
}
function visitGallery() {
  galleryZoom = 1;
  if (guide.open) guide.close();
  if (index.open) index.close();
  stopInput();
  selectedPhoto = -1;
  z = interactive.z0;
  x = roomStart();
  walkOverview = true;
  yaw = Math.PI / 2;
  pitch = .102;
  view.focus({preventScroll:true});
  schedule();
}
function returnToHall() {
  galleryZoom = 1;
  stopInput();
  walkOverview = false;
  selectedPhoto = -1;
  x = middleWidth-1750;
  z = interactive.z0;
  yaw = Math.PI / 2;
  pitch = .08;
  view.focus({preventScroll:true});
  schedule();
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(frame);
}

// Wait for sustained motion or rest. A quick turn or a pause between
// thumb strokes cancels the pending change without flashing the panel.
const walkControls = $('walkControls');
let controlsTimer, moving = false, turned = false;
function updateWalkControls(inMotion) {
  if (inMotion === moving) return;
  moving = inMotion;
  clearTimeout(controlsTimer);
  if (!primaryTouch() || walkControls.classList.contains('moving') === moving) return;
  controlsTimer = setTimeout(() => walkControls.classList.toggle('moving', inMotion), 800);
}

// Small transparent sprites follow the museum camera. Their idle clock never
// wakes WebGL, the map, print loading or the crossing into a photograph.
function museumGuests() {
  const routes = [
    // Start and end prints, heights, phase, seconds per leg and wall distance.
    [48,50,[351,322],4,17], [58,59,[338],11,19],
    [34,36,[354,218,324],2,16], [22,40,[334],8,18],
    [8,9,[354,216,326],3,17], [15,14,[328,344],10,20],
    // Side walls give the new parties their own routes, away from the centre.
    [43,45,[343,229],7,21,735], [55,56,[329],14,16,510],
    [24,25,[339,353],12,17,545], [29,28,[326,233],5,20,740],
    [1,23,[345,319,243],9,19,670], [11,12,[332,358],1,18,535]
  ].map(([a,b,...settings])=>[photos[a-1],photos[b-1],...settings]);
  // Follow the first two left bays even when the exhibition is rehung.
  routes.push([interactive.prints[0],interactive.prints[1],[232,352,324],8,16]);
  const byRoom={};
  routes.forEach(([from,to,heights,phase,period,standOff=600],id)=>{
    const people=heights.map((height,i)=>{
      const offset=(i-(heights.length-1)/2)*188;
      function spot(frame) {
        // Stagger the trio against each angled wall so the silhouettes
        // stay separate from the doorway, even with the portrait lens.
        const gap=frame.row===4 ? (frame===from?1140+i*65:980+i*40)
          : standOff+(height<260?-105:i*42);
        const [nx,,nz]=frame.n;
        return [frame.x+nx*gap+nz*offset,frame.z+nz*gap-nx*offset];
      }
      const [x,z]=spot(from), [endX,endZ]=spot(to);
      const dx=endX-x, dz=endZ-z;
      return {height,i,offset,x,z,dx,dz,length:Math.hypot(dx,dz)};
    });
    (byRoom[from.row]??=[]).push({from,to,people,phase,period,id});
  });
  // A doorway can frame visitors from another hall. Cull by sightline, not room.
  const parties=Object.values(byRoom).flat();
  const smooth=t=>{ t=Math.max(0,Math.min(1,t)); return t*t*(3-2*t); };
  let timer=0, focus;
  function hide(p) {
    if (p.canvas && !p.canvas.hidden) p.canvas.hidden=true;
  }
  function stop() {
    clearTimeout(timer);
    for (const group of parties) for (const p of group.people) hide(p);
  }

  // Paint a low-resolution mask only when the pose changes. Forward and
  // lateral offsets are projected separately so a turn changes the outline.
  function pose(p,side,walk,step,action,amount) {
    const key=[side,walk,step,action,amount].join('/');
    if (key===p.key) return;
    p.key=key;
    const ctx=p.canvas.getContext('2d');
    ctx.clearRect(0,0,144,176);
    ctx.save();
    ctx.translate(72,160);
    ctx.scale(.72,-.72);
    ctx.fillStyle=ctx.strokeStyle='#0b0a10';
    ctx.lineCap=ctx.lineJoin='round';
    const oval=(x,y,w,h)=>{
      ctx.beginPath(); ctx.ellipse(x,y,w,h,0,0,Math.PI*2); ctx.fill();
    };
    const line=(x,y,u,v,w)=>{
      ctx.lineWidth=w; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
    };
    const front=Math.sqrt(Math.max(0,1-side*side)), child=p.height<260;
    const beat=step*Math.PI/6, bounce=walk*(2*Math.sin(beat)**2-2);
    const head=side*(5+walk*3+amount*2), coat=p.height<335 && !child;
    ctx.fillStyle='rgba(0,0,0,.32)';
    oval(0,1,48,5);
    ctx.fillStyle='#0b0a10';
    for (const k of [-1,1]) {
      const stride=k*walk*Math.cos(beat), lift=walk*Math.max(0,k*Math.sin(beat))*14;
      const foot=side*stride*33+k*front*12;
      const knee=foot*.5+side*(lift+3)+k*front*5;
      line(k*front*10,104+bounce,knee,54+lift*.55,19);
      line(knee,54+lift*.55,foot,9+lift,13);
      oval(foot+5*side,5+lift,7+6*Math.abs(side),5);
    }
    ctx.translate(0,bounce);
    const w=(child?21:18)+7*front;
    ctx.beginPath();
    ctx.moveTo(-8,182);
    ctx.quadraticCurveTo(-w-7,180,-w,150);
    ctx.lineTo(-w+2,128); ctx.lineTo(-w-(coat?8:1),coat?72:98);
    ctx.lineTo(w+(coat?5:1),coat?74:98); ctx.lineTo(w-2,130);
    ctx.quadraticCurveTo(w+8,179,8,182); ctx.fill();
    line(0,175,head,195,16);
    oval(head,199,child?17:13,child?18:16);
    oval(head+side*7,194,8,9);
    if (coat) oval(head-side*12,207,7,8);
    for (const k of [-1,1]) {
      const shoulder=k*front*(w-3), swing=-k*walk*Math.cos(beat)*side*22;
      let ex=shoulder*1.18+swing*.6, ey=137, hx=shoulder*1.25+swing+side*5, hy=104;
      if (amount) {
        // Elbow and wrist targets for pointing, folded arms, chin and camera.
        const targets=[
          [side*35+k*front*32,183,side*66+k*front*55,202],
          [side*18+k*front*30,135,side*29-k*front*18,151],
          [side*27+k*front*24,148,side*17+k*front*6,187],
          [side*30+k*front*36,164,side*32+k*front*12,198]
        ];
        const target=targets[action===2 && k<0?1:action];
        const t=action===0 && k<0?0:amount;
        ex+=(target[0]-ex)*t; ey+=(target[1]-ey)*t;
        hx+=(target[2]-hx)*t; hy+=(target[3]-hy)*t;
        if (action===3 && k===1 && amount>.25) {
          ctx.fillRect(hx-13,hy-6,22,14);
          oval(hx+side*11,hy,5,5);
        }
        if (action===0 && k>0 && t>.7) line(hx,hy,hx+8*(side+front),hy+5,4);
      }
      line(shoulder,166,ex,ey,15);
      line(ex,ey,hx,hy,11); oval(hx,hy,6,7);
    }
    ctx.restore();
  }

  function update(now, idle=false) {
    clearTimeout(timer);
    if (document.hidden || visit.active || entrance || guide.open || viewer.open || index.open ||
        !motionEnabled() || !render.ready?.()) return stop();
    const s=Math.sin(yaw), c=Math.cos(yaw), sp=Math.sin(pitch), cp=Math.cos(pitch);
    const F=focalLength(), half=innerWidth/2, mid=innerHeight/2;
    // Each jamb casts a wedge between the eye and the visitor. Work in
    // canvas pixels so a turn or a pitched camera clips even a hand or foot.
    function guestClip(centre,bottom,scale,distance) {
      const pixel=scale*distance/F;
      const right=[c*pixel,0,s*pixel], down=[s*sp*pixel,-cp*pixel,-c*sp*pixel];
      const u=(centre-half)*distance/F-72*pixel;
      const v=(bottom-mid)*distance/F-160*pixel;
      const ahead=distance*cp+v*sp;
      const origin=[s*ahead+c*u,distance*sp-v*cp,-c*ahead+s*u];
      const shadows=[];
      // Broad phase in plan view, enclosing all four corners and the eye.
      const cx=origin[0]+72*right[0]+88*down[0], cz=origin[2]+72*right[2]+88*down[2];
      const spanX=Math.abs(cx)+144*Math.abs(right[0])+176*Math.abs(down[0]);
      const spanZ=Math.abs(cz)+144*Math.abs(right[2])+176*Math.abs(down[2]);
      for (const q of overlayBlockers) {
        if (q.c[1]+q.d[1]/2>0 || q.c[1]-q.d[1]/2<cameraHeight) continue;
        const X=q.c[0]-x, Z=q.c[2]-z, rx=q.r[0], rz=q.r[2];
        if (Math.abs(2*X-cx)>spanX+Math.abs(rx) ||
            Math.abs(2*Z-cz)>spanZ+Math.abs(rz)) continue;
        const d=Z*rx-X*rz, sign=Math.sign(d);
        if (!sign) continue;
        const edge=(a,b)=>[sign*b,0,-sign*a,0];
        shadows.push([[-sign*rz,0,sign*rx,Math.abs(d)],
          edge(X-rx/2,Z-rz/2),edge(-X-rx/2,-Z-rz/2)]);
      }
      if (z>=foyer.fold.deep) shadows.push(...foyerOverlayShadows());
      return clipOverlay(origin,right,down,144,176,shadows);
    }

    if (!idle) focus=hangings[pickPhoto({dx:s*cp,dy:sp,dz:-c*cp})];
    let delay=500;
    for (const g of parties) {
      for (const p of g.people) {
        const time=now/1000+g.phase-p.i*.31;
        const leg=Math.floor(time/g.period), t=time-leg*g.period;
        const direction=leg%2?-1:1;
        const duration=p.length/205+1;
        const ramp=Math.max(0,Math.min(1,t,duration-t));
        const distance=t<1?t*t/2:t<duration-1?t-.5:duration-1-Math.max(0,duration-t)**2/2;
        const u=direction>0?distance/(duration-1):1-distance/(duration-1);
        const X=p.x+p.dx*u, Z=p.z+p.dz*u;
        const dx=X-x,dz=Z-z, forward=dx*s-dz*c, lateral=dx*c+dz*s;
        const base=forward*cp-cameraHeight*sp, top=base+p.height*sp;
        const far=Math.hypot(dx,dz);
        if (forward<300 || far>5500 || Math.min(base,top)<200 ||
            Math.abs(lateral)>half*Math.max(base,top)/F+140) { hide(p); continue; }
        const bottom=mid+F*(cameraHeight*cp+forward*sp)/base;
        const h=F*p.height*forward/(base*top);
        const centre=half+F*lateral/((base+top)/2);
        // Clear the print and label only on approach or zoom, independent of screen centre.
        let clearance=1;
        if (focus) {
          const [nx,,nz]=focus.n;
          const toward=-(dx*nx+dz*nz);
          const wall=(x-focus.x)*nx+(z-focus.z)*nz;
          // A distant print down a side wall can be in focus through the door.
          // Measure the approach along the viewing ray, as pickPhoto does.
          const incidence=(c*nz-s*nx)*cp;
          const close=smooth((1900-wall/(incidence*galleryZoom))/400);
          if (close && toward>0 && wall>=toward) {
            // Project the print edges back onto the plane through this guest.
            const ratio=toward/wall;
            const offset=(dx-(focus.x-x)*ratio)*nz-(dz-(focus.z-z)*ratio)*nx;
            const edge=focus.width/2+(offset>0?145:0);
            clearance*=1-close*(1-smooth((Math.abs(offset)-edge*ratio-85)/145));
          }
        }
        const alpha=clearance*smooth((far-360)/480)*smooth((5500-far)/1200);
        if (!alpha || bottom<0 || bottom-h>innerHeight) { hide(p); continue; }
        const scale=h/155;
        const path=guestClip(centre,bottom,scale,(base+top)/2);
        if (path===null) { hide(p); continue; }
        if (!p.canvas) {
          const el=p.canvas=document.createElement('canvas');
          el.width=144; el.height=176;
          el.setAttribute('aria-hidden','true');
          el.style.cssText='position:fixed;left:0;top:0;pointer-events:none;transform-origin:0 0;filter:blur(1.6px)';
          view.after(el);
        }
        const turn=smooth(ramp);
        const facing=(p.dx*c+p.dz*s)*direction/p.length;
        const [nx,,nz]=(u<.5?g.from:g.to).n;
        const gaze=(-nx*c-nz*s)*.95-p.offset/850;
        const side=Math.round(Math.max(-1,Math.min(1,gaze+(facing-gaze)*turn))*10)/10;
        const rest=t-duration-p.i*.24;
        const amount=Math.round(8*smooth((rest-.6)/.8)*smooth((4.9-rest)/.8))/8;
        const action=p.height<260?0:1+Math.abs(g.id+leg+p.i)%3;
        const step=ramp?Math.floor(distance*12*(p.height<260?1.55:1))%12:0;
        pose(p,side,Math.round(turn*5)/5,step,action,amount);
        p.canvas.style.clipPath=path ? 'path("'+path+'")' : '';
        if (p.canvas.hidden) p.canvas.hidden=false;
        p.canvas.style.transform='translate3d('+(centre-72*scale)+'px,'+(bottom-160*scale)+'px,0) scale('+scale+')';
        p.canvas.style.opacity=String(alpha*(.75-.24*turn));
        delay=Math.min(delay,ramp || (rest<5 && amount<1) || t>g.period-.5 ? 42 : 180);
      }
    }
    // A visitor can arrive at the edge even when the centre faces away.
    // Check the most forward ray across all four corners of the viewport.
    const seesHall=c*cp*F+Math.abs(s)*half+Math.abs(c*sp)*mid>0;
    if (z<depth || seesHall || delay<500) timer=setTimeout(()=>update(performance.now(),true),delay);
  }
  return {update,stop};
}
const guests=museumGuests();

function frame(now) {
  raf = 0;
  if (inspector.current) {
    guests.stop();
    render(eye);
    return;
  }
  if (visit.active) {
    guests.stop();
    if (visit.advance(now)) {
      render(eye);
      schedule();
    }
    return;
  }
  const elapsed = (now - then) / 1000;
  const dt = elapsed > .08 ? 1 / 60 : Math.min(.04, elapsed);
  then = now;
  if (entrance) stepEntrance(now);
  navigation.step(dt, now);
  const f = keys.has('w') - keys.has('s') + navigation.forward;
  const s = keys.has('d') - keys.has('a') + navigation.right;
  const distance = walkSpeed * dt / Math.max(1, Math.hypot(s, f));
  const oldX = x, oldZ = z;
  if (s || f) route = [];
  else followPath(dt);
  const dx = distance * (Math.sin(yaw) * f + Math.cos(yaw) * s);
  const dz = distance * (-Math.cos(yaw) * f + Math.sin(yaw) * s);
  if (dx && clear(x + dx, z)) x += dx;
  if (dz && clear(x, z + dz)) z += dz;
  cameraHeight = eye + jumpOffset(now);
  draw(cameraHeight);
  guests.update(now);
  if (edgePhone && !leftArrival && !inGallery()) {
    leftArrival = true;
    // Check again beyond the doorway, including arrivals by map or glide.
    hideEdgeTip();
    setTimeout(() => updateEdgeTip(true), 900);
  }
  const inMotion = x !== oldX || z !== oldZ || route.length > 0 ||
    navigation.pending || turned || jumpStart !== null;
  turned = false;
  updateWalkControls(inMotion);
  if (inMotion) schedule();
}
// Keep the visitor's lens independent of the portal transition. The same
// focal length drives picking, plaque projection and print resolution.
view.onwheel = e => {
  if (e.ctrlKey || e.metaKey || visit.active || guide.open || index.open || viewer.open || entrance) return;
  e.preventDefault();
  const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  galleryZoom = Math.max(.8, Math.min(2.8, galleryZoom * Math.exp(-px * .0012)));
  schedule();
};
window.onkeydown = (e)=>{
  if (visit.active || e.ctrlKey || e.metaKey || e.altKey || shortcuts(e)) return;
  if (!e.repeat) showPressedKey(e, true);
  if (e.key.toLowerCase() === 'r') {
    route = [];
    navigation.reset();
    galleryZoom = 1;
    pitch = 0;
    schedule();
    return;
  }
  if (e.code === 'Space' || e.key === ' ') {
    e.preventDefault();
    if (!e.repeat && jumpStart === null) {
      jumpStart = performance.now();
      schedule();
    }
    return;
  }
  if (/^[wasd]$/i.test(e.key)) route = [];
  keys.add(e.key.toLowerCase());
  if (e.key === 'Shift' && !e.repeat) updatePace();
  schedule();
};
window.onkeyup = (e)=>{
  showPressedKey(e, false);
  if (keys.delete(e.key.toLowerCase()) && /^[wasd]$/i.test(e.key)) schedule();
  if (e.key === 'Shift') updatePace();
};
let joystickEnabled = true;
const primaryTouch = ()=>matchMedia('(pointer: coarse)').matches;

// A close-up can fill the walking pad. Reserve the left thumb for walking
// over the print, including a tiny nudge that ends before a move event.
function overClosePrint(X, Y) {
  const id = pickPhoto(rayAt(X, Y));
  if (id < 0) return false;
  const p = hangings[id];
  return Math.hypot(x - p.x, z - p.z) < 1000;
}

const inspector = window.createFoyerInspector(schedule);

// Intersect a barrel or body in its own coordinates. Include the plaque
// and the narrow support below it for a usable target on phones.
function pickGear({dx,dy,dz}) {
  if (z < foyer.front-500) return null;
  let nearest=Infinity, found=null;
  for (const d of foyer.displays) {
    function hit(lo,hi,rx,rz,angle,round,cz=d.z) {
      const s=Math.sin(angle),c=Math.cos(angle);
      const X=c*(x-d.x)-s*(z-cz), Z=s*(x-d.x)+c*(z-cz);
      const U=c*dx-s*dz, V=s*dx+c*dz;
      let a=0,b=nearest;
      function slab(origin,delta,r) {
        if (Math.abs(delta)<1e-8) return Math.abs(origin)<=r;
        const t=-origin/delta,f=r/Math.abs(delta);
        a=Math.max(a,t-f);
        b=Math.min(b,t+f);
        return a<b;
      }
      if (!slab(cameraHeight-(hi+lo)/2,dy,(hi-lo)/2)) return;
      if (round) {
        const q=U*U+V*V, k=U*X+V*Z, disc=k*k-q*(X*X+Z*Z-rx*rx);
        if (disc<0 || !q) return;
        a=Math.max(a,(-k-Math.sqrt(disc))/q);
        b=Math.min(b,(-k+Math.sqrt(disc))/q);
      } else if (!slab(X,U,rx)||!slab(Z,V,rz)) return;
      if (a>=b || !visibleTo({dx,dy,dz},a)) return;
      nearest=a;
      found=d;
    }
    displayParts(d,hit);
  }
  if (!found && dx && z>foyer.front) {
    for (const p of foyer.portraits) {
      const t=(p.x-x)/dx;
      if (t>0 && Math.hypot(cameraHeight+dy*t-p.y,z+dz*t-p.z)<=foyer.dial.r &&
          visibleTo({dx,dy,dz},t)) return p.display;
    }
  }
  return found;
}
function inspectGear(d) {
  stopInput();
  inspector.open(d);
}

const navigation = createNavigation(view, {
  joystick: () => joystickEnabled,
  reserveWalk: overClosePrint,
  press(e) {
    if (e.pointerType === 'touch') $('stickToggle').hidden = false;
    else mouseHint.classList.add('pressed');
  },
  hover(e) {
    const ray=rayAt(e.clientX, e.clientY);
    view.style.cursor = pickGear(ray) || pickPhoto(ray) >= 0 ? 'pointer' : 'grab';
  },
  rotate(turn, tilt) {
    turned = true;
    yaw += turn;
    pitch = Math.max(-1.3, Math.min(1.3, pitch + tilt));
  },
  change(e, gesture) {
    if (gesture === 'look') guideView = false;
    else route = [];
    if (e.pointerType === 'mouse') view.style.cursor = 'grabbing';
    schedule();
  },
  release() {
    mouseHint.classList.remove('pressed');
    view.style.cursor = 'grab';
    schedule();
  },
  tap(X, Y) {
    const ray=rayAt(X,Y), display=pickGear(ray);
    if (display) { inspectGear(display); return false; }
    const id = pickPhoto(ray);
    if (id >= 0) selectPhoto(id);
    return id;
  },
  doubleTap(X, Y, id) {
    // Approaching the print may already have moved it out from under the finger.
    if (id >= 0) approach(id, true);
    else walkToFloor(rayAt(X, Y));
  }
});

function stopInput() {
  navigation.reset();
  turned = false;
  updateWalkControls(false);
  keys.clear();
  for (const cap of keyHints.values()) cap.classList.remove('pressed');
  mouseHint.classList.remove('pressed');
  view.style.cursor = 'grab';
  route = [];
  jumpStart = null;
  updatePace();
  schedule();
}
window.onblur = stopInput;

// Build the etched plan once, in the same coordinates as the camera.
// Doorways are slightly wider on the drawing to survive the small scale.
function createPlan() {
  const drawing = $('mapDrawing'), caption = $('mapLocation'), hint = $('mapHint');
  drawing.setAttribute('viewBox', '0 0 ' + width + ' ' + end);
  function shape(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    drawing.append(node);
    return node;
  }
  const [upper, lower, lobby] = bands.map(edge=>edge + thick / 2);
  const split = middleWidth + thick / 2, foyerWidth = left * 2;
  const {outline, z0, cut} = interactive;
  const bay = outline.map(([u,v],i)=>[i === 0 || i === outline.length-1 ? split : u, v]);
  const destinations = [
    [rooms[0].name, 0, 0, width, upper],
    [rooms[1].name, 0, upper, split, lower],
    [rooms[2].name, 0, lower, width, lobby],
    ['Foyer', 0, lobby, foyerWidth, end],
    [interactive.name, split, upper, width, lower]
  ];
  const floors = destinations.map(([,a,b,c,d],i)=>{
    const points = i === 4 ? bay : [[a,b],[c,b],[c,d],[a,d]];
    return shape('polygon', {points:points.join(' ')});
  });
  const walls = [
    [[0,end],[0,0],[width,0],[width,upper]],
    [[width,lower],[width,lobby],[foyerWidth,lobby],[foyerWidth,end],[0,end]],
    [[split,upper],[split,z0-cut]], [[split,z0+cut],[split,lower]], bay
  ];
  for (const edge of bands) {
    const v = edge + thick / 2;
    for (const [a,b] of spans(edge)) {
      walls.push([[a ? a+80 : a,v],[b === width || b === foyerWidth ? b : b-80,v]]);
    }
  }
  for (const p of panels) walls.push([[p.x,p.z-p.length/2],[p.x,p.z+p.length/2]]);
  for (const line of walls) shape('polyline', {points:line.join(' ')});
  shape('path', {
    transform:'translate(' + ((split+width)/2) + ' ' + z0 + ') scale(60) translate(-12 -12)',
    d:'M1 7q2.75-3 5.5 0t5.5 0t5.5 0t5.5 0M1 12q2.75-3 5.5 0t5.5 0t5.5 0t5.5 0M1 17q2.75-3 5.5 0t5.5 0t5.5 0t5.5 0'
  });

  const buttons = [];
  let current, timer, lastClick;
  function highlight(id) {
    floors.forEach((floor,i)=>floor.classList.toggle('pointed',i === id));
    hint.hidden = id === undefined;
    if (!hint.hidden) hint.textContent = destinations[id][0];
  }
  // Tab order follows the plan from the far hall to the foyer.
  for (const id of [0,1,4,2,3]) {
    const [name,a,b,c,d] = destinations[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.room = id;
    button.setAttribute('aria-label','Go to ' + name);
    Object.assign(button.style, {
      left:a/width*100+'%', top:b/end*100+'%',
      width:(c-a)/width*100+'%', height:(d-b)/end*100+'%'
    });
    button.onpointerenter = e=>{ if (e.pointerType === 'mouse') highlight(id); };
    button.onpointerleave = button.onblur = ()=>highlight();
    button.onfocus = ()=>{ if (button.matches(':focus-visible')) highlight(id); };
    button.onclick = e=>{
      // Land and Tide has three bays separated by two display walls.
      // Keyboard activation retains the first landing in each room.
      let east = false, farRight = false;
      if (e.detail && id < 3) {
        const bounds = plan.getBoundingClientRect();
        const hit = (e.clientX-bounds.left) * width / bounds.width;
        east = hit > (id === 0 ? width/3 : rooms[id].span/2);
        farRight = id === 0 && hit > 2*width/3;
      }
      const target = id === 0 ? (farRight ? 'right' : east ? 'middle' : 'left') : id;
      if (e.detail > 1 && lastClick === target) return;
      lastClick = target;
      highlight();
      mapRoom(id,east,farRight);
    };
    plan.append(button);
    buttons[id] = button;
  }
  return room=>{
    if (room === current) return;
    if (current !== undefined) {
      buttons[current].removeAttribute('aria-current');
      clearTimeout(timer);
      caption.classList.toggle('arrival',true);
      timer = setTimeout(()=>caption.classList.toggle('arrival',false),1450);
    }
    current = room;
    buttons[room].setAttribute('aria-current','location');
    floors.forEach((floor,i)=>floor.classList.toggle('here',i === room));
    caption.textContent = destinations[room][0];
  };
}

const showRoom = createPlan(), compass = $('compass');
let mappedX, mappedZ, mappedYaw, mappedAction;
function map() {
  const action = atDoor() ? 'In Passing' : inGallery() ? 'All walks' : interactive.name;
  if (x === mappedX && z === mappedZ && yaw === mappedYaw && action === mappedAction) return;
  mappedX = x;
  mappedZ = z;
  mappedYaw = yaw;
  const link = $('openWalks');
  if (mappedAction !== action) {
    mappedAction = action;
    link.lastElementChild.textContent = action;
    const label = action === 'In Passing' ? 'Return to In Passing' :
      action === 'All walks' ? 'See all walks in ' + interactive.name :
      'Visit ' + interactive.name + ', seven photo walks';
    link.setAttribute('aria-label',label);
    link.title=label;
  }
  showRoom(inGallery() ? 4 : z > depth ? 3 : Math.floor((z + thick / 2) / (run + thick)));
  compass.style.left = x/width*100+'%';
  compass.style.top = z/end*100+'%';
  compass.style.transform = 'translate(-50%,-50%) rotate(' + yaw + 'rad)';
}

function architecture() {
  const stone = finishKit.stone;
  const H = hallHeight, faces = [];
  // Thousands of triangles share each finish. Tints stay immutable until
  // they have been copied into the vertex buffer.
  const palette = new Map();
  function rgb(h) {
    if (typeof h !== 'string') return h;
    if (!palette.has(h)) palette.set(h, [1, 3, 5].map(k=>parseInt(h.slice(k, k + 2), 16) / 255));
    return palette.get(h);
  }
  const scale = (p, s)=>p.map((n)=>n * s);
  const add = (p, v, a = 1)=>p.map((n, i)=>n + v[i] * a);
  const vert = [0, 1, 0], south = [0, 0, 1], north = [0, 0, -1], east = [1, 0, 0], west = [-1, 0, 0];
  const rt = (n)=>[
      n[2],
      0,
      -n[0]
    ];
  const neg = (n)=>scale(n, -1);
  let roomId, paintColor;
  // Types 0 matte, 1 plaster, 2 stone, 3 foyer finish, 4 folded portal, 5 luminous,
  // 6 roof diffuser, 7 paving, 8 contact study, 9 display case, 10 print, 11 lettering, 12 steel,
  // 13 floor inlay, 14 darkroom mural, 15 fixture lens, 16 woven runner, 17 passage plaster, 18 soffit.
  // 60–66 Human Geometry (plaster, reveal, sky, walnut, bronze, wire and optical glass).
  // 21–23 Folded Gold (mineral plaster, limestone and bronze).
  // 32–39 In Flight (sky, plaster, porcelain, edge, suspension, bronze, oak and upholstery).
  // 50 gear room plaque, 51 mitred entrance trim.

  function quad(c, r, d, color, type = 0, bake = 0, param = 0) {
    const q = {
      c,
      r,
      d,
      color: rgb(color),
      type,
      bake,
      param,
      roomId
    };
    faces.push(q);
    return q;
  }

  function face(c, n, w, h, color, type = 0, bake = 0, param = 0) {
    // Only the tall plaster and the lintels reach the shared ceiling.
    // The skylight reveals start at H, and the dividers stop well below it.
    if (type === 1 && roomId < rooms.length && c[1] + h/2 === H) param = H;
    return quad(c, scale(rt(n), w), [0, -h, 0], color, type, bake, param);
  }

  function flat(c, w, d, up, color, type = 0, bake = 0, param = 0) {
    return quad(c, [w, 0, 0], [0, 0, d * (up ? 1 : -1)], color, type, bake, param);
  }

  function block(c, w, h, d, color, type = 0, bake = 0, n = south, param = 0) {
    const u = rt(n);
    const size = n[0] ? [d, w] : [w, d];
    let front;
    for (const s of [-1, 1]){
      front = face(add(c, n, s * d / 2), scale(n, s), w, h, color, type, bake, param);
      face(add(c, u, s * w / 2), scale(u, s), d, h, color, type, bake, param);
      if(n[0]&&n[2]) quad(add(c,vert,s*h/2),scale(u,w),scale(n,s*d),color,type,bake,param);
      else flat(add(c, vert, s * h / 2), ...size, s === 1, color, type, bake, param);
    }
    return front;
  }
  const dark = '#272729';

  function wall(c, n, w, h, col = paintColor, type = 1, step = 9.3) {
    const q = face(c, n, w, h, col, type, step);
    q.n = n;
    if (c[1] - h / 2 < 1) {
      const foot = add(add(c, n, 2.5), vert, 7 - h / 2);
      block(foot, w, 14, 5, '#a5a19a', 0, 0, n, -1);
      face(add(add(foot, n, .4), vert, 8), n, w, 2, '#494641');
    }
    return q;
  }

  function letters(c, n, w, h, content) {
    face(c, n, w, h, '#ffffff', 11).text = content;
  }
  // Cylinders, including angled gallery luminaires. R, axis and S form a local basis.

  function tube(c, axis, R, S, len, r, col, type, count = 12, lens = false) {
    const radial = (t)=>add(scale(R, Math.cos(t)), S, Math.sin(t));
    for(let k = 0; k < count; k++){
      const p = radial(k * 2 * Math.PI / count), q = radial((k + 1) * 2 * Math.PI / count);
      const mid = scale(add(p, q), .5);
      const edge = scale(add(q, p, -1), r);
      const f = quad(add(c, mid, r), neg(edge), scale(axis, -len), col, type);
      f.smooth = [q, p];
      for (const s of [-1, 1]){
        const end = add(c, axis, s * len / 2);
        const lit = lens && s === -1;
        const cap = quad(end, scale(edge, s), scale(mid, r), lit ? '#fff6da' : col, lit ? 15 : type);
        cap.tri = s > 0 ? [end, add(end, q, r), add(end, p, r)] : [end, add(end, p, r), add(end, q, r)];
        cap.norm = scale(axis, s);
      }
    }
  }

  function lamp(c, n, off = 418, ceiling = H, diffuser = false) {
    const u = rt(n), mount = add([
      c[0],
      ceiling - 42,
      c[2]
    ], n, off);
    const sin = off / Math.hypot(off, ceiling - c[1] - 62), cos = Math.sqrt(1 - sin * sin);
    const axis = add(scale(vert, cos), n, sin);
    block(add(mount, vert, 16), 17, 38, 15, dark, 12, 0, n);
    const head = add(mount, vert, -16), side = add(scale(n, cos), vert, -sin);
    tube(head, axis, u, side, 53, 15, '#393730', 12, 10, !diffuser);
    // The wall washers are angled away from visitors. Only the edge of
    // their frosted glass is visible on the approach from Human Geometry.
    if (diffuser) tube(add(head,axis,-29),axis,u,side,6,13.5,'#f1efdf',15,12);
  }

  function picture(p, i) {
    const n = p.n, u = rt(n);
    const w = p.width, h = p.height, c = [p.x, p.y, p.z];
    const atFrame = (a, b, d)=>add(add(add(c, u, a), vert, b), n, d);
    // One continuous front surface per artwork. The mat, bevel and
    // print share a depth and a filtered edge. No competing depth layers.
    const edge = '#232324';
    for (const sign of [-1, 1]){
      face(atFrame(sign * w / 2, 0, 10), scale(u, sign), 20, h, edge, 0);
      quad(atFrame(0,sign*h/2,10),scale(u,w),scale(n,20*sign),edge,0);
    }
    const q = face(atFrame(0, 0, 20), n, w, h, '#ffffff', 10);
    q.index = i;
    q.hanging = p;
    const a = w / 2 + 78, b = -h / 2 + 24;
    block(atFrame(a,b,2.1),116,48,4,'#f3f1ea',0,0,n);
    letters(atFrame(a, b, 4.5), n, 116, 48, {
      label: i
    });
  }

  // Reuse the original wall tiles on either side of the foyer opening.
  // The new suspended ceiling hides their upper portion.
  roomId = 3;
  const salon = [-1,1].map(s=>{
    const q = face([left+s*810,910,foyer.front],south,780,1820,'#695b54',1,9.3,foyer.height);
    q.studies = [];
    return q;
  });
  flat([left,0,(entry+end)/2],left*2,end-entry,true,stone,7);
  flat([left,0,depth+thick/2],2*door,thick,true,stone,7);
  const jambDepth = foyer.front-depth, {jambTop} = foyer;
  flat([left,jambTop,depth+jambDepth/2],2*door,jambDepth,false,'#282326',18,0,jambTop);
  for (const s of [-1,1]) {
    face([left+s*door,jambTop/2,depth+jambDepth/2],scale(east,-s),jambDepth,jambTop,'#4a4140',17,0,jambTop);
  }
  for (const d of foyer.displays) {
    // Low graphite wedges, facing the landing. A recessed foot keeps a
    // narrow shadow line between the brushed metal lip and the deck.
    const {width:w,base}=foyer.placard;
    const {z:Z,rise,run,tileHeight}=d.sign, X=d.x, y=d.top+base;
    const rear=Z-run/2, front=Z+run/2;
    const lip=d.z+d.rz;
    block([X,d.top-1.5,(lip+front)/2],w-3,3,front-lip,'#1b2022');
    block([X,d.top+.9,Z],w-1.2,1.8,run-1.2,'#0c0f10');
    block([X,y-.4,Z],w-.4,.8,run-.4,'#34393a');
    face([X,y+rise/2,rear],north,w,rise,'#1b2022');
    for (const s of [-1,1]) {
      const edge=X+s*w/2;
      triangle([edge,y,rear],[edge,y+(s>0?rise:0),s>0?rear:front],
        [edge,y+(s<0?rise:0),s<0?rear:front],'#222729',0,scale(east,s));
    }
    const glass=quad([X,y+rise/2,Z],[w,0,0],[0,-rise,run],'#ffffff',11);
    glass.text={gear:d.name,kind:d.kind,year:d.year,fact:d.fact,tileHeight};
  }
  // A pair of aligned passages cuts through each low partition. Partitions
  // have separate painted faces and one shared top, with no overlapping walls.
  // One continuous stone field under the three galleries.
  flat([width / 2, 0, depth / 2], width, depth, true, stone, 7, 14);

  const roomCenter=run*1.5+thick;
  const galleryWall=(x1,x2,z,n,h=partitionHeight)=>wall([(x1+x2)/2,h/2,z],n,x2-x1,h);
  function gearEntrance(){
    // Keep the entire original opening clear, including the floor at the sill.
    const {trim,lampOffset,plaque:p}=foyer;
    const graphite='#29292b';
    function casing(x,y,w,h) {
      block([x,y,depth-10],w,h,20,graphite,0,0,north).type=51;
    }
    for(const s of [-1,1]){
      casing(left+s*(door+trim/2),jambTop/2,trim,jambTop);
      lamp([left+s*lampOffset,foyer.bixby.y,depth],north,378,H,true);
    }
    casing(left,jambTop+trim/2,2*(door+trim),trim);
    // The narrow open seams between the glass strips show the backing.
    const b=foyer.bixby;
    block([b.x,b.y,depth-11],1262,362,10,'#16191a',0,0,north);
    for(let i=-22;i<=22;i++){
      block([b.x-i*28,b.y,b.z],27.45,360,11,'#263132',0,0,north).type=52;
    }
    // The wall label is for reading. Only the exhibits inside open an inspector.
    block([p.x,p.y,(depth+p.z)/2],p.w,p.h,depth-p.z,graphite,0,0,north).type=50;
  }
  function gallery(row){
    roomId=row;
    const {span,front}=rooms[row];
    paintColor=front;
    const B=row*(run+thick), E=B+run, Z=B+run/2;
    const far=B-(row>0?thick/2:0), near=E+(row<2?thick/2:0);
    wall([0,H/2,(near+far)/2],east,near-far,H);
    if(row!==1) wall([width,H/2,(near+far)/2],west,near-far,H);
    else {
      const {cut,top}=interactive;
      const wallLength=(near-far)/2-cut;
      for (const s of [-1,1]){
        wall([span,H/2,Z+s*(cut+wallLength/2)],west,wallLength,H);
        wall([span+thick/2,top/2,Z+s*cut],[0,0,-s],thick,top,front,17,10);
        const faceZ=Z+s*(near-far)/2;
        face([(width+span)/2,(partitionHeight+H)/2,faceZ],[0,0,s],
             width-span,H-partitionHeight,front,1,10);
      }
      wall([span,(top+H)/2,Z],west,cut*2,H-top);
      flat([span+thick/2,top+1,Z],thick,2*cut,false,finishKit.stone,18,16);
      flat([span+thick/2,top+224,Z],thick,2*cut,false,finishKit.stone,18,-1);
    }
    if(row===0)galleryWall(0,width,B,south,H);
    // Both shared dividers end at the stone cap. Only the foyer end
    // of Human Geometry has a full-height wall above its entrance.
    else for (const [lo,hi] of spans(B-thick))galleryWall(lo,Math.min(hi,span),B,south);
    if(row===2){
      galleryWall(0,left-door,E,north,H);
      galleryWall(left+door,width,E,north,H);
      wall([left,(jambTop+H)/2,E],north,2*door,H-jambTop);
      gearEntrance();
    }else{
      for (const [lo,hi] of spans(E)){
        galleryWall(lo,Math.min(hi,span),E,north);
        flat([(lo+hi)/2,partitionHeight,E+thick/2],hi-lo,thick,true,finishKit.stone,2,12);
        for(const [side,normal] of [[lo,west],[hi,east]]){
          if(side===0||side===width)continue;
          wall([side,partitionHeight/2,E+thick/2],normal,thick,partitionHeight,'#574f50',17,10);
        }
      }
    }
    const titleZ=row===2?B:E,titleN=row===2?south:north;
    letters([390,390,titleZ+titleN[2]*2],titleN,650,111,{chapter:row});
    for(const p of panels){
      if(p.row!==row)continue;
      const panelStart=faces.length;
      for(const s of [-1,1]){
        wall([p.x+s*panelWidth/2,panelHeight/2,p.z],scale(east,s),p.length,panelHeight);
        face([p.x,panelHeight/2,p.z+s*p.length/2],scale(south,s),panelWidth,panelHeight,front,1,9);
      }
      block([p.x,panelHeight+1.5,p.z],panelWidth+2,3,p.length+2,dark,0,-1);
      if(row===2)for(const q of faces.slice(panelStart)){
        // Studio can add these panels after the architectural bake.
        if(q.n)q.newPanel=true;
        q.bake=0;
      }
    }
    // Flush brass inlays turn the corners, leaving all doorways clear.
    if(row!==0){
      const line=(x,z,w,d)=>flat([x,1.05,z],w,d,true,finishKit.metal,13);
      line(210,Z,5,run-420);
      if(row===1){
        const l=run/2-210-interactive.cut;
        for(const s of [-1,1])line(span-210,Z+s*(interactive.cut+l/2),5,l);
      }else line(span-210,Z,5,run-420);
      for(const [edge,sign] of [[B,1],[E,-1]]){
        const pieces=edge===depth?[[0,left-door],[left+door,width]]:spans(edge);
        for(let [lo,hi] of pieces){
          if(lo===0)lo+=210;
          hi=Math.min(hi,span-210);
          line((lo+hi)/2,edge+210*sign,hi-lo,5);
        }
      }
    }
    // In Land and Tide the lighting track sits in the level perimeter reveal.
    // Keep the slimmer In Passing rail clear of the suspended porcelain.
    const insetX=[204,228,457][row], insetZ=[193,154,378][row];
    const rail=row===1?9:14, drop=row===1?14:23;
    const dividerOffset = 255;
    for(const p of photos){
      if(p.row!==row)continue;
      const divider=p.n[0]&&p.x!==0&&p.x!==span;
      if(row!==0 || !divider)lamp([p.x,eye,p.z],p.n,divider?dividerOffset:p.n[0]?insetX:insetZ);
      picture(p,p.id);
    }
    for(const s of [-1,1]){
      block([span/2+s*(span/2-insetX),H-drop/2-.5,Z],rail,drop,run-2*insetZ+rail+2,dark,12);
      block([span/2,H-drop/2-.5,Z+s*(run/2-insetZ)],span-2*insetX+rail,drop,rail,dark,12);
      if(row===0)continue;
      for(const p of panels)if(p.row===row)block([p.x+s*(panelWidth/2+dividerOffset),H-12,Z],14,23,1620,dark,12);
    }
  }
  for(let r=0;r<rooms.length;r++)gallery(r);
  const room=id=>{roomId=id;};
  const obstacle=(x,z,rx,rz)=>furnishings.push({x,z,rx,rz,room:roomId});
  const cross=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X];
  const unit=v=>scale(v,1/Math.max(1e-8,Math.hypot(...v)));
  function triangle(a,b,c,color,type=0,normal){
    const q=quad(a,east,north,color,type);
    q.tri=[a,b,c];
    if(Array.isArray(normal?.[0]))q.vertexNormals=normal;
    q.norm=q.vertexNormals?.[0]||normal||unit(cross(add(b,a,-1),add(c,a,-1)));
    return q;
  }
  function rod(a,b,r,color,type=0,count=12){
    const delta=add(b,a,-1),l=Math.hypot(...delta);
    if(l<.0001)return;
    const axis=unit(delta),R=unit(cross(axis,Math.abs(axis[1])>.8?east:vert));
    const S=cross(R,axis);
    tube(scale(add(a,b),.5),axis,R,S,l,r,color,type,count);
  }
  roomId=4;
  interactive.build({face,flat,block,picture,letters,add,rt,east,west,vert,triangle});
  furnishings.length=0;
  furnishings.push({...interactive.projection,room:4});
  const mark=faces.length;
  window.buildAfterlight({width,ceilingEdges:[bands[1]+thick/2,depth],
    foyer,salon,left,end,lamp,room,obstacle,add,rt,scale,neg,vert,east,west,north,south,face,block,quad,flat,triangle,rod,tube});
  for(let i=mark;i<faces.length;i++)faces[i].decoration=true;
  return packLighting(faces);
}

// Match the embedded light map by packing its faces in decreasing height.
function packLighting(faces) {
  let ax = 0, ay = 0, line = 0;
  const atlasWidth = 2048, pad = 3;
  const length = (p)=>Math.max(...p.map(Math.abs));
  const baked = faces.filter((q)=>q.bake > 0);
  for (const q of baked){
    q.w = Math.ceil(length(q.r) / q.bake) + 1;
    q.h = Math.ceil(length(q.d) / q.bake) + 1;
  }
  // The shared atlas was baked with the earlier foyer. Reserve the retired
  // floor, skylight, walls, piers and jambs in the original tie-break order.
  // These tile sizes consume no geometry and keep every hall at its old UV.
  const retired = [
    [301,314], [31,140,2], [75,19,2], [125,16,2], [89,16,2],
    [260,197], [270,197,2], [19,166,24], [19,19,12], [92,118],
    [95,50], [85,51], [51,75,2],
    // Land and Tide and Human Geometry formerly had matching oculi and side wells.
    [25,236,4], [132,53,4], [158,16,8], [72,236,8], [39,65,8], [130,12,8], [46,12,8],
    // In Passing's former two rectangular wells. Preserve the atlas slots
    // for their horizontal and vertical faces without emitting any geometry.
    [41,248,4], [98,63,4], [151,17,4], [117,17,4]
  ];
  for (const [w,h,count=1] of retired) {
    for (let i=0;i<count;i++) baked.unshift({w,h});
  }
  baked.sort((a, b)=>b.h - a.h || b.w - a.w);
  for (const q of baked){
    if (ax + q.w + 2 * pad > atlasWidth) {
      ay += line;
      ax = 0;
      line = 0;
    }
    q.x = ax + pad;
    q.y = ay + pad;
    ax += q.w + 2 * pad;
    line = Math.max(line, q.h + 2 * pad);
  }
  // Four optional panel faces fit in the empty strip beside the floor tile.
  // Keep them out of the sort so every original lightmap address stays fixed.
  let panelX = 800;
  for (const q of faces) if (q.newPanel) {
    q.x = panelX;
    q.y = 400;
    q.w = Math.ceil(length(q.r)/9.3)+1;
    q.h = Math.ceil(length(q.d)/9.3)+1;
    panelX += q.w + 2*pad;
  }
  return {
    faces,
    width: atlasWidth,
    height: ay + line,
    pad
  };
}

// The lightmap includes both the spotlights and the silhouettes of the old
// frames. Keep the original tile wherever the physical hanging still matches.
function changedWallLights(faces) {
  const changed = [];
  for (const q of faces) {
    if (q.studies) {
      changed.push({q, length:Math.hypot(...q.r), frames:q.studies});
      continue;
    }
    if (!q.n || q.type !== 1 || !q.w || q.roomId >= rooms.length || q.c[1] !== -q.d[1]/2) continue;
    const [nx,,nz] = q.n, length = Math.hypot(...q.r);
    const frames = [];
    for (const p of hallTour) {
      if (p.row !== q.roomId || p.n[0] !== nx || p.n[2] !== nz) continue;
      const dx = p.x - q.c[0], dz = p.z - q.c[2];
      const centre = length/2 + dx*nz - dz*nx;
      if (dx*nx + dz*nz !== 0 || centre < 0 || centre > length) continue;
      frames.push({centre, width:p.width, height:p.height});
    }
    frames.sort((a,b)=>a.centre-b.centre);
    const layout = frames.map(f=>[f.centre,f.width,f.height].map(Math.round).join(',')).join(' ');
    const baked = window.galleryLightFrames?.[q.x+','+q.y] || '';
    if (q.newPanel || layout !== baked) changed.push({q,length,frames});
  }
  return changed;
}

// In the foyer each lamp covers a cluster of small mats. Bake their contact
// shadows once at upload, with the lower edge thrown away from the track.
function salonLight(q) {
  const pixels = new Uint8ClampedArray(q.w*q.h*4);
  const falloff = (x,y)=>Math.exp(-x*x-y*y);
  let at=0;
  for (let j=0;j<q.h;j++) {
    const y=q.c[1]+(j/(q.h-1)-.5)*q.d[1];
    for (let i=0;i<q.w;i++) {
      const x=q.c[0]+(i/(q.w-1)-.5)*q.r[0];
      const u=Math.abs(x-left);
      const beam=falloff((u-855)/(314-.115*y),(y-475)/305);
      const spill=falloff((u-520)/170,(y-408)/330);
      const corners=.55+.45*Math.min(1,Math.max(0,y/60),Math.max(0,(1200-u)/135));
      let shade=1;
      for (const f of q.studies) {
        const dx=Math.max(0,Math.abs(x-f.x)-f.w/2);
        const dy=Math.max(0,Math.abs(y-f.y+11)-f.h/2);
        shade*=1-.72*falloff(dx/8,dy/9)-.14*falloff(dx/23,dy/25);
      }
      const k=shade*corners, wash=123*beam+37*spill;
      pixels[at++]=(43+wash)*k;
      pixels[at++]=(44+.92*wash)*k;
      pixels[at++]=(48+.83*wash)*k;
      pixels[at++]=255;
    }
  }
  return new Uint8Array(pixels.buffer);
}

// Rebuild just the changed wall tiles once at texture upload. Light and
// shadow share the frame's centre, including the offset reserved for its label.
function wallLightPixels({q,length,frames}) {
  if (q.studies) return salonLight(q);
  const pixels = new Uint8Array(q.w*q.h*4);
  const ambient = -q.d[1] <= partitionHeight ? 53 : 34;
  let at = 0;
  for (let j = 0; j < q.h; j++) {
    const y = q.c[1] + (j/(q.h-1)-.5)*q.d[1];
    const falloff = Math.exp(-(((y-580)/(y>580 ? 515 : 625))**2));
    for (let i = 0; i < q.w; i++) {
      const x = length*i/(q.w-1);
      let spill = 0, shade = 1;
      for (const f of frames) {
        const dx = Math.abs(x-f.centre);
        // The cone widens below the track. Let adjacent pools overlap softly.
        const radius = .4*f.width + .15*(1400-y);
        spill += (1-spill)*Math.exp(-((dx/radius)**2));
        shade *= 1-galleryFrames.shadow(dx,y-eye,f.width,f.height);
      }
      const corner = Math.min(1,x/150,(length-x)/150);
      const base = ambient*(.8+.2*corner);
      const beam = (154-ambient)*spill*falloff;
      pixels[at++] = Math.round((base+beam)*shade);
      pixels[at++] = Math.round((base+.90*beam)*shade);
      pixels[at++] = Math.round((base+.82*beam)*shade);
      pixels[at++] = 255;
    }
  }
  return pixels;
}

// Supporting planes of the convex plaster sweep, mirrored in the centre
// aisle. Keep the distance error under 2 scene units (1 cm) at the rail.
function canopyPlanes(rail) {
  const planes = [];
  for (let i=1;i<rail.length;i++) {
    const [u,d]=rail[i-1], [v,e]=rail[i];
    const length=Math.hypot(v-u,e-d), nx=(u-v)/length, nz=(e-d)/length;
    const last=planes.at(-1);
    if (last && last[0]*e+last[1]*v+last[2]<2 && i<rail.length-1) continue;
    planes.push([nx,nz,-(nx*d+nz*u)]);
  }
  return planes;
}

// A soft reflection of each wall wash on the ceiling. Group the lights
// by wall so only the nearby runs need evaluating. Exclude low partitions.
function ceilingPools() {
  const runs = new Map();
  for (const p of hallTour) {
    const side = p.n[0] !== 0;
    if (side ? p.x !== 0 && p.x !== rooms[p.row].span : p.z !== 0 && p.z !== depth) continue;
    const axis = side ? 'x' : 'z', along = side ? 'z' : 'x';
    const key = 'P.'+axis+'-'+p[axis].toFixed(1);
    if (!runs.has(key)) runs.set(key,[]);
    runs.get(key).push('abs(P.'+along+'-'+p[along].toFixed(1)+')');
  }
  return Array.from(runs,([key,spots])=>{
    const nearest=spots.reduce((a,b)=>`min(${a},${b})`);
    return `if(abs(${key})<720.) reach=min(reach,length(vec2(${key},${nearest})));\n`;
  }).join('');
}

function createProgram(gl) {
  const program = gl.createProgram();

  function shader(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER, `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec3 tint;
layout(location=3) in vec2 uv;
layout(location=4) in vec2 light;
layout(location=5) in vec4 style;
uniform vec3 eyePos;
uniform vec4 turn;
uniform vec2 focal;
uniform float mirror;
out vec3 P,N,C;
out vec2 UV,LM;
flat out vec4 M;
void main(){
 P=pos; N=norm; C=tint; UV=uv; LM=light; M=style;
 vec3 v=vec3(pos.x,pos.y*mirror,pos.z)-eyePos;
 float ahead=v.x*turn.x-v.z*turn.y;
 float depth=ahead*turn.w+v.y*turn.z;
 float up=v.y*turn.w-ahead*turn.z;
 gl_Position=vec4(focal.x*(v.x*turn.y+v.z*turn.x),focal.y*up,depth-48.,depth);
}`);
  shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
precision highp int;
in vec3 P,N,C;
in vec2 UV,LM;
flat in vec4 M;
uniform vec3 eyePos;
uniform vec3 pixel; // inverse frame size and vertical offset of the current strip
uniform float mirror;
uniform float blendDetail;
uniform sampler2D wallInk,previousArt,detailArt,lightmap,plaster,limestone,art,lettering,pool,darkroom,bath;
uniform highp sampler2DArray studies;
uniform float studyRatio[15];
uniform float reflectionBias;
${window.printShimmer}

out vec4 outputColor;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p) {
 vec3 p3 = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float edge(vec2 v){return min(v.x,v.y);}
float groove(vec2 coord,vec2 size,float w){
 vec2 a=abs(fract(coord+.5)-.5)*size;
 vec2 f=max(fwidth(coord)*size,vec2(.05));
 vec2 mask=(1.-smoothstep(vec2(.0),f+w,a))*clamp(1.5*w/f,0.,1.);
 return max(mask.x,mask.y);
}
vec3 film(vec3 x){
 vec3 y=max(vec3(0),x-.815);
 return min(x,vec3(.815))+.186*(1.-exp(-y*5.37));
}
uniform highp sampler3D carving;

float stroke(float d,float width,float aa){
 return 1.-smoothstep(width-aa,width+aa,abs(d));
}
uniform float lightPhase;
uniform float dialTurn;
uniform highp sampler2DArray bixby;
uniform vec4 bixbyTile;
uniform float glassMotion;
uniform vec3 sunAngle;
// The new halls share the local sun. Keep the other finishes on their
// original evening palette and preserve the prints’ independent bloom mask.
const bool afterDark = true;
vec3 material(int type){
 vec3 n=normalize(N);
 vec3 v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 float h=abs(n.y),l=max(0.,dot(n,normalize(vec3(-.54,.91,-.59))));
 float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
 vec3 r=reflect(-v,n);
 float radius=abs(r.y-.56);
 float softbox=.37*exp(-26.*radius*radius)+.58*exp(-125.*r.z*r.z-18.*radius*radius);
 vec3 cloud=texture(carving,P/410.).rgb-.5;
 vec3 grain=texture(carving,P/34.).rgb-.5;
 float m=.83+.24*n.y+.25*l+cloud.g*.066+grain.r*.051;
 vec3 tint=C;
 if(type==25||type==31){
   vec2 plane=h>.8?P.xz:vec2(dot(P.xz,vec2(n.z,-n.x)),P.y);
   vec2 wood= M.w>M.z?plane.yx:plane;
   float warp=.075*sin(wood.x*.057+cloud.y)+cloud.x*.17;
   vec2 q=wood*vec2(.0065,.075)+vec2(0.,warp);
   float stripe=texture(plaster,q*.09).r-.5;
   float thread=sin(wood.y*.66+7.*warp+4.*stripe);
   tint*=.989+.17*cloud.x+stripe*1.72+.059*thread+.085*grain.z;
   if(type==31)tint*=.94+.20*sin(dot(P.xz,vec2(.8,.32))+cloud.g*4.)+.37*grain.r;
   tint+=vec3(.92,.74,.58)*(.11*grazing+.08*softbox);
 }else if(type==26||type==30){
   tint*=.965+.22*grain.b+.064*cloud.r;
   tint+=vec3(.96,.78,.66)*(.17*grazing+.12*softbox+.045*max(0.,r.y));
 }else if(type==27){
   float sparkle=.25*cos(9.*r.y+4.*r.x)+.1*sin(19.*r.z);
   tint=tint*(.93+.3*r.y+.13*r.x+sparkle+.068*grain.g)+
     vec3(1.,.88,.65)*(grazing*.23+softbox*.55);
 }else if(type==28||type==29){
   m=.83+.14*n.y+.36*l+.21*cloud.b+.18*grain.r;
   tint+=vec3(.07,.084,.019)*grazing;
 }
 vec3 sun=afterDark?vec3(.89,.84,.87):vec3(1.04,1.,.966);
 return film(tint*m*sun*(.54+.46*smoothstep(-2.,90.,P.y)));
}


// World-space courses meet at the middle of each opening.
uniform vec4 thresholds;
vec3 paving(vec2 p, out float relief, out float seam) {
 vec2 uv=p/vec2(448.,338.);
 vec2 dx=dFdx(uv), dy=dFdy(uv);
 vec2 footprint=max(fwidth(p),vec2(.2));
 float aa=length(footprint)*.56;
 vec2 q;
 vec3 tone;
 if(p.y>=thresholds.z){
  // Long expansion joints in a single polished concrete pour.
  q=(p-vec2(thresholds.w,thresholds.z))/vec2(800.,980.)+.5;
  tone=vec3(.535,.508,.484);
  seam=groove(q,vec2(800.,980.),.95);
 }else if(p.y>=thresholds.y){
  // Sculpture hall. Dark marble cabochons at the tile corners.
  q=p/240.;
  vec2 d=abs(fract(q+.5)-.5)*240.;
  float inlay=1.-smoothstep(30.-aa,30.+aa,d.x+d.y);
  seam=groove(q,vec2(240.),.85)*(1.-inlay);
  tone=mix(vec3(.827,.813,.779),vec3(.225,.222,.215),inlay);
 }else if(p.y>=thresholds.x){
  // Middle gallery. Broad chevrons cut from two close shades of limestone.
  float lane=p.x/220.;
  float folded=abs(mod(lane,2.)-1.);
  q=vec2(lane,(p.y+folded*145.)/95.);
  float course=mod(floor(q.y),2.);
  tone=mix(vec3(.685,.673,.663),vec3(.767,.753,.736),course);
  seam=groove(q,vec2(220.,79.),.78);
 }else{
  // Large honed slabs. The short dimension runs across the room.
  q=(p-vec2(0.,thresholds.x))/vec2(480.,320.);
  tone=vec3(.738,.701,.653);
  seam=groove(q,vec2(480.,320.),.83);
  float strata=textureGrad(limestone,uv*.34,dx*.34,dy*.34).r-.5;
  tone+=.27*strata;
 }
 float tile=hash(floor(q));
 relief=textureGrad(limestone,uv+tile,dx,dy).r-.5;
 return tone*(.985+(tile-.5)*.052-.22*seam)+relief*.92;
}
// Foyer lighting in scene units, as on the floor plan.
float poolAt(vec2 v){ return exp(-dot(v,v)); }
// Broad red sources on either side of the silver print. Their light
// spreads across the plaster and concrete as it falls off into the room.
vec3 darkroomBounce(float u){
 float depth=max(0.,${end}.-P.z);
 float wing=(u-920.)/(422.+.46*depth);
 float wash=poolAt(vec2(depth/553.,(P.y-350.)/705.));
 return vec3(.59,.018,.038)*wash*(.50+.50*exp(-wing*wing));
}
float boxDistance(vec2 p,vec2 size){
 vec2 d=abs(p)-size;
 return length(max(d,0.))+min(max(d.x,d.y),0.);
}
// A thin contact shadow inside a much wider loss of indirect light.
// Work in scene units so the join stays put in motion and in reflections.
float contact(float gap){
 vec3 occlusion=exp(-max(0.,gap)/vec3(5.,34.,138.));
 return 1.-dot(occlusion,vec3(.23,.26,.20));
}
vec3 hallCeiling(vec3 paint,float grit){
 // All three halls share an unbroken slab except at the east bay.
 vec2 outer=min(P.xz,vec2(${width}.,${depth}.)-P.xz);
 vec2 bay=vec2(${middleWidth}.-P.x,abs(P.z-${interactive.z0}.)-${(run+thick)/2}.);
 float gap=min(edge(outer),length(max(bay,0.)));
 if(gap>720.)return paint;
 float reach=720.;
 ${ceilingPools()}
 float spill=exp(-reach*reach/(314.*314.));
 vec3 tint=vec3(.52,.69,.86);
 tint=mix(tint,vec3(.77,.56,.68),smoothstep(-260.,260.,P.z-thresholds.x));
 tint=mix(tint,vec3(.86,1.,.94),smoothstep(-260.,260.,P.z-thresholds.y));
 vec3 bounce=tint*(.013+.047*spill)*exp(-gap/245.)*(1.-smoothstep(480.,720.,gap));
 return (paint+bounce*(1.+grit)) * contact(gap);
}
// At floor level the doorways interrupt the walls. The two cross walls
// have the same openings, and the foyer only has the western one.
float hallFloorGap(){
 float gap=min(P.z,min(P.x,${width}.-P.x));
 float west=${door}.-abs(P.x-${left}.);
 float east=${door}.-abs(P.x-${right}.);
 gap=min(gap,length(vec2(max(west,0.),${depth}.-P.z)));
 float crossing=edge(abs(P.z-thresholds.xy))-${thick/2}.;
 gap=min(gap,length(max(vec2(crossing,max(west,east)),0.)));
 float bay=abs(P.z-${interactive.z0}.);
 if(bay<${run/2}.)gap=min(gap,length(max(vec2(${middleWidth}.-P.x,${interactive.cut}.-bay),0.)));
 ${panels.map(p=>`gap=min(gap,boxDistance(P.xz-vec2(${p.x.toFixed(1)},${p.z.toFixed(1)}),vec2(${panelWidth/2}.,${(p.length/2).toFixed(1)})));`).join('\n ')}
 return gap-5.;
}
// Only inside corners lose light. The junctions at the two low
// partitions round off above their caps, where the halls open up.
float hallCorner(){
 float side=min(P.x,${width}.-P.x);
 float corner=length(vec2(side,min(P.z,${depth}.-P.z)));
 float bay=abs(P.z-${interactive.z0}.)-${(run+thick)/2}.;
 corner=min(corner,length(vec2(${width}.-P.x,bay)));
 float endWall=bay<0.?min(P.x,abs(P.x-${middleWidth}.)):side;
 vec2 cap=max(vec2(abs(bay)-${thick/2}.,P.y-${partitionHeight}.),0.);
 return min(corner,length(vec3(endWall,cap)));
}
float canopyGap(bool floorLevel){
 vec3 local=vec3(P.x-${interactive.start}.,-abs(P.z-${interactive.z0}.),1.);
 if(floorLevel&&local.y>-${interactive.cut}.){
   vec2 jamb=vec2(max(0.,local.x),${interactive.cut}.+local.y);
   return min(length(jamb),${interactive.rail.at(-1)[1].toFixed(1)}-local.x)-1.;
 }
 float gap=local.x;
 ${canopyPlanes(interactive.rail).map(n=>`gap=min(gap,dot(local,vec3(${n.map(x=>x.toFixed(6)).join(',')})));`).join('\n ')}
 return max(0.,gap-1.);
}
vec3 foyerLight(vec3 n,vec2 plan) {
 float u=abs(P.x-1200.), d=P.z-${foyer.front}.;
 float y=P.y, h=${foyer.height}.-y;
 float grit=texture(plaster,plan/471.).r-.5;
 float rough=texture(plaster,plan.yx/132.).r-.5;
 float patina=.994+.85*grit+.41*rough;
 vec3 light;
 if(n.y<-.9){
   vec2 p=P.xz-vec2(1200.,14600.);
   float joint=groove(p/vec2(600.,610.),vec2(600.,610.),1.2);
   float wash=exp(-abs(u-885.)/69.)+exp(-abs(abs(p.y)-905.)/69.);
   light=vec3(.51+.19*wash-.19*joint+.18*poolAt(p/813.));
   float rear=${end}.-P.z;
   float side=1200.-u-14.;
   // A little red from the safelight reaches the rear of the soffit.
   light+=vec3(.17,.017,.012)*exp(-rear/168.);
   light+=vec3(.065,.051,.036)*exp(-side/155.);
   light*=contact(min(side,min(d,rear)));
 }else if(d>2430.&&n.z<-.9){
   float a=poolAt(vec2((u-365.)/412.,(y-447.)/397.));
   float b=poolAt(vec2((u-832.)/282.,(y-468.)/362.));
   light=vec3(1.,.92,.82)*(.48+.94*a+.69*b);
   light*=.63+.37*smoothstep(0.,129.,1200.-u);
 }else if(abs(n.x)>.9&&u>1100.){
   float span=186.+.142*h;
   float beam=poolAt(vec2((d-313.)/span,(y-391.)/360.))
             +poolAt(vec2((d-842.)/span,(y-424.)/329.))
             +poolAt(vec2((d-1410.)/span,(y-366.)/386.))
             +.72*poolAt(vec2((d-1986.)/span,(y-398.)/359.));
   light=vec3(.31,.31,.34)+vec3(1.,.91,.81)*1.08*beam;
   light+=darkroomBounce(u);
   light*=.56+.44*smoothstep(0.,150.,min(d,2440.-d));
 }else{
   light=vec3(.44,.46,.51);
 }
 light*=.55+.45*smoothstep(0.,93.,y);
 if(n.y>-.9)light*=contact(h);
 return light*patina;
}
// Keep the two burns in the Lightroom study registered to the print and bath.
float darkroomExposure(vec2 uv,float peak){
 vec2 centre=(uv-vec2(.514,.51))/vec2(.356,.62);
 float edge=smoothstep(.48,1.04,length(centre));
 float leftBurn=poolAt((uv-vec2(.289,.43))/vec2(.074,.46))
               *smoothstep(.17,.28,uv.x);
 float rightBurn=poolAt((uv-vec2(.787,.45))/vec2(.099,.485))
                *(1.-smoothstep(.85,.96,uv.x));
 float exposure=mix(1.,.67,edge)*exp2(-1.64*leftBurn-2.22*rightBurn);
 // Hold the glints in the developer and on the tongs.
 return mix(exposure,1.,.23*smoothstep(.19,.94,peak));
}
vec3 darkroomMural(){
 // Measure both layers in wall heights. Register the original at the
 // tongs without changing its aspect ratio or scaling the gear to fit.
 vec2 p=(UV-.5)*M.zw/M.w;
 vec2 paperSize=vec2(textureSize(darkroom,0));
 vec2 paper=.5+(p-vec2(.06,0.))*paperSize.y/paperSize;
 vec2 bathSize=vec2(textureSize(bath,0));
 float fit=max(M.z/bathSize.x,M.w/bathSize.y);
 vec2 liquid=.5+p*M.w/(bathSize*fit);
 vec3 wet=texture(bath,liquid).rgb;
 vec3 silver=texture(darkroom,paper).rgb;
 // Keep the whole camera and both background lenses on the original
 // exposure. Join the two baths in the shadows beside the curled sheet.
 float leftEdge=smoothstep(.098,.126,paper.x+.118*(paper.y-.3));
 float rightEdge=1.-smoothstep(.87,.986,paper.x-.04*(paper.y-.5));
 vec3 image=mix(wet,silver,leftEdge*rightEdge);

 // The safelight stains the shadows more than the silver highlights.
 vec3 light=foyerLight(normalize(N),vec2(-P.x,P.y));
 vec2 centre=p-vec2(.04,.05);
 float spill=1.-poolAt(centre/vec2(.72,.63));
 vec3 dye=C*spill*spill;
 vec3 ink=image*(1.-vec3(.24,.7,.66)*spill*spill)+dye*(1.-image);
 // Deep crimson at the sides, keeping the silver paper and lens glass neutral.
 float red=smoothstep(.19,.78,spill)*smoothstep(.24,.68,(ink.r-ink.g)/max(.08,ink.r));
 ink*=mix(vec3(1.),vec3(1.10,.48,.66),red);
 vec3 lit=ink*mix(vec3(1.),light,.28+.68*spill);
 // Dodge along the fingers holding the tongs, feathering out before the
 // white border. Keep the highlight on the metal tip below clipping.
 vec2 hand=UV-vec2(.773,.102);
 float dodge=poolAt(vec2((hand.x+.32*hand.y)/.066,hand.y/.15));
 lit*=exp2(1.12*dodge*(1.-smoothstep(.28,.68,lit.r)));
 return film(lit*darkroomExposure(UV,lit.r));
}
vec3 runner(){
 // Mirrored broken diagonals pick up the strokes that turn the west corner.
 vec2 p=(UV-.5)*M.zw;
 p.x*=M.y;
 float hem=edge(.5*M.zw-abs(p));
 float a=p.y*.66-p.x*.75;
 float b=p.y*.70+p.x*.71;
 float aa=max(.5,.55*fwidth(hem)), blur=max(.5,.55*fwidth(a));
 vec3 wool=mix(C,vec3(.225,.074,.10),smoothstep(-90.,90.,a));
 wool+=vec3(.085,.019,.009)*stroke(b-30.,90.,blur);
 wool*=1.-.32*stroke(a-86.,34.,blur);
 wool+=vec3(.27,.145,.074)*stroke(a-42.,2.6,blur);
 wool+=vec3(.10,.042,.032)*stroke(b+78.,4.,blur);
 wool=mix(vec3(.155,.096,.104),wool,smoothstep(19.-aa,19.+aa,hem));
 wool+=vec3(.29,.18,.10)*stroke(hem-14.,1.75,aa);
 wool+=vec3(.16,.06,.033)*stroke(hem-24.,1.45,aa);
 // Filter the warp and weft at oblique angles.
 vec2 thread=cos(p*vec2(3.3,2.45))*(1.-smoothstep(vec2(.35),vec2(1.1),fwidth(p)));
 float fibre=texture(plaster,P.xz/142.).r-.5;
 float gap=1000.;
 ${foyer.displays.map(d=>`gap=min(gap,boxDistance(P.xz-vec2(${d.x}.,${d.z}.),vec2(${d.rx-12}.,${d.rz-12}.)));`).join('\n')}
 float wash=.84+.26*poolAt(p/vec2(228.,410.))+.09*thread.x+.075*thread.y+fibre;
 return wool*wash*(.56+.44*smoothstep(-6.,110.,gap))*(.23+.77*smoothstep(-4.,19.,gap));
}
vec3 foyerStone(vec3 base,float theta,float relief,float seam){
 vec2 p=P.xz-vec2(1200.,${foyer.front}.);
 float u=abs(p.x);
 float aisle=poolAt(p/vec2(409.,537.));
 float spill=exp(-abs(1200.-u)/245.)*(.67+.33*cos((p.y-316.)*.0112));
 float back=poolAt(vec2(p.x/833.,(p.y-2440.)/391.));
 float path=poolAt(vec2(p.x/722.,(p.y-999.)/1244.));
 float light=.36+.56*aisle+.21*path+.47*spill+.25*back;
 float edge=min(min(1200.-u,2440.-p.y),p.y>0.?length(max(vec2(0.),vec2(${foyer.fold.foot}.-u,p.y))):420.-u);
 vec3 col=base*(vec3(1.,.96,.94)*light+darkroomBounce(u))*(.45+.55*smoothstep(-2.,112.,edge));
 float gap=1000.;
 ${foyer.runners.map(d=>`gap=min(gap,boxDistance(P.xz-vec2(${d.x}.,${d.z}.),vec2(${d.rx}.,${d.rz}.)));`).join('\n')}
 float occlusion=.55+.45*smoothstep(-3.,14.,gap);
 float fresnel=pow(1.-theta,3.);
 vec2 uv=clamp((gl_FragCoord.xy+vec2(0.,pixel.z))*pixel.xy+relief*vec2(.024,.048),.002,.998);
 vec3 reflected=textureLod(pool,uv,3.03+reflectionBias+relief*6.-.65*fresnel).rgb;
 float gloss=(.142+.29*fresnel)*(1.-.76*seam-relief);
 return (mix(col,reflected,gloss)+pow(reflected,vec3(3.))*.087)*occlusion*mix(1.,contact(3.*(edge-6.)),.38);
}
${window.inFlight.shader()}
${window.foldedGold.shader()}
${window.sailFinishes(window.humanGeometry)}
vec3 floorFinish(vec3 illumination,float theta){
 float relief,seam;
 vec3 stone=paving(P.xz,relief,seam);
 if(P.z>=thresholds.z)return foyerStone(stone,theta,relief,seam);
 vec3 surface=stone;
 float human=smoothstep(0.,220.,P.z-thresholds.y);
 if(human>0.)stone=mix(stone*illumination,sailStone(stone,illumination,seam),human);
 else stone*=illumination;
 if(P.z>thresholds.z-800.&&P.x<2300.){
   vec2 offset=P.xz-thresholds.wz;
   float spill=poolAt(offset/vec2(442.,302.));
   stone+=vec3(.36,.326,.29)*spill*(1.-smoothstep(365.,530.,abs(offset.x)))*(1.-.45*seam);
 }
 bool middle=P.z>thresholds.x&&P.z<thresholds.y;
 float fresnel=pow(1.-theta,3.);
 vec2 uv=clamp((gl_FragCoord.xy+vec2(0.,pixel.z))*pixel.xy+vec2(relief)*.018,.002,.998);
 float lod=3.42+reflectionBias+relief*4.-fresnel;
 vec3 reflected=textureLod(pool,uv,lod).rgb;
 float gloss=(.083+.34*fresnel)*(1.-.86*seam-relief);
 vec3 finish=mix(stone,reflected,gloss)+pow(reflected,vec3(4.))*.076*(1.-seam);
 finish*=mix(1.,contact(1.7*hallFloorGap()),.74)*mix(vec3(.73,.75,.82),vec3(1.),human);
 if(P.z<thresholds.x){
   vec3 honed=goldFloor(surface,reflected,gloss,seam);
   return mix(finish,honed,smoothstep(0.,220.,thresholds.x-P.z));
 }
 if(!middle)return finish;
 // Fade back to the shared sill within each short passage.
 float blend=smoothstep(0.,220.,edge(abs(P.z-thresholds.xy)));
 return mix(finish,flightStone(surface,reflected,gloss,seam),blend);
}

const vec2 inkSize=vec2(2048.,1888.);
uniform vec4 wallSensor;
${window.r5SensorCoating}
// Preserve fine silver strokes as they fall below a display pixel.
float silverDensity(float alpha,float texel) {
 return 1.+.44*(1.-alpha)*smoothstep(1.,5.,fwidth(texel));
}
// The door and both gear walls use the same silver ink under local light.
vec3 gearLettering(vec3 paint,vec3 light,vec2 offset,vec2 centre,vec2 extent){
 vec4 ink=texture(wallInk,(centre+clamp(offset,-extent,extent))/inkSize);
 float k=silverDensity(ink.a,offset.x);
 if(all(lessThan(abs(offset),extent-2.))){
   paint=paint*(1.-ink.a*k)+ink.rgb*k*(.82+.16*light);
 }
 return paint;
}
// Only the outer strips of the developer bath are liquid. Carry those
// ripples across the walls without duplicating the picture in the tray.
vec3 developer(vec2 wall,float side){
 vec2 uv=vec2(.094+.086*cos(wall.y*.0063+wall.x*.0008),.65+.30*cos(wall.x*.0032+wall.y*.001));
 if(side>0.)uv.x=1.-uv.x*.84;
 return texture(bath,uv).rgb;
}
// A silver print at an angle in the developer. The fine focus marks
// move with the image while the paper and the catchlight stay still.
vec3 gearWall(vec3 paint,vec3 light,float side){
 vec2 wall=vec2(side*(P.z-${(foyer.front+end)/2}.),P.y-${foyer.dial.y}.);
 vec2 p=wall-vec2(${foyer.dial.offset}.,0.);
 float radius=${foyer.dial.r}.;
 float r=length(p), aa=clamp(.54*fwidth(r),.32,5.);
 vec3 wet=developer(wall,side);
 vec3 red=vec3(.84,.025,.048);
 vec3 silver=vec3(1.,.94,.89);
 float stain=poolAt(vec2(wall.x/1260.,wall.y/475.));
 paint=paint*.18+vec3(.033,.011,.022)+(.86*wet+red*.102)*stain;
 // A rim of unexposed paper shows above the surface at the high corner.
 float s=side*.126, c=.992;
 vec2 q=mat2(c,s,-s,c)*p;
 float edge=boxDistance(q,vec2(427.,399.));
 float lift=smoothstep(-280.,350.,q.y-side*.45*q.x);
 float shine=poolAt((q-vec2(-side*130.,174.))/vec2(324.,226.));
 vec3 printInk=vec3(.063,.050,.057)+silver*(.047+.46*shine);
 printInk*=1.-.68*poolAt((p+vec2(6.,74.))/vec2(213.,177.));
 printInk+=red*.19*poolAt((p-vec2(242.,-230.))/238.);
 float border=smoothstep(-18.-aa,-18.+aa,edge);
 printInk=mix(printInk,silver*(.18+.67*lift),border);
 float dry=smoothstep(-427.,25.,q.y+wet.r*190.-side*.18*q.x);
 paint*=1.-.85*exp(-abs(edge)/31.);
 paint=mix(paint,printInk,(1.-smoothstep(-aa,aa,edge))*(.19+.81*dry));
 paint+=wet*(1.-dry)*.54;
 // Keep the moving scale in the silver of the print.
 float rim=r-radius;
 float a=atan(p.x,p.y+.0001);
 float ticks=(a-side*dialTurn)*28.64789;
 float major=1.-step(.5,mod(floor(ticks+.5),5.));
 float len=8.+major*17.;
 float span=abs(fract(ticks+.5)-.5)*11.6;
 float marks=stroke(span,1.+.8*major,aa)*stroke(rim+7.+len*.5,len*.5,aa);
 float arc=stroke(rim,1.25,aa)+.42*stroke(rim+39.,.85,aa);
 paint=mix(paint,silver,sat(arc+marks)*(.28+.52*abs(cos(a-.34))));
 paint=mix(paint,vec3(1.,.051,.036),1.-smoothstep(9.-aa,9.+aa,length(p-vec2(0.,radius+20.))));
 paint*=.72+.29*light;
 // Headline and invitation sit at the opposite end of each wall.
 vec2 label=vec2(wall.x+502.,11.-wall.y)/1.035;
 vec2 centre=vec2(side>0.?1536.:512.,1120.);
 return gearLettering(paint,light,label,centre,vec2(512.,256.));
}
// Project in wall space to keep the ink and falloff continuous over the seams.
vec3 entranceWall(vec3 paint,vec3 light,float grain) {
 vec2 wall=vec2(thresholds.w-P.x,P.y);
 vec2 beam=vec2((abs(wall.x)-${foyer.lampOffset}.)/(126.+.46*(1400.-wall.y)),(wall.y-1250.)/458.);
 float spot=poolAt(beam)*smoothstep(0.,96.,1400.-wall.y);
 float wash=poolAt((wall-vec2(0.,990.))/900.);
 vec3 lamps=vec3(.282,.28,.234)*spot+vec3(.085,.089,.059)*wash;
 paint+=lamps*(1.+grain);
 vec2 plaque=abs(P.xy-vec2(${foyer.plaque.x}.,${foyer.plaque.y-9}.))-vec2(${foyer.plaque.w/2}.,${foyer.plaque.h/2}.);
 paint*=1.-.64*exp(-length(max(plaque,0.))/14.);
 float frame=max(abs(wall.x)-${door+foyer.trim}.,wall.y-${foyer.jambTop+foyer.trim}.);
 paint*=1.-.49*exp(-max(0.,frame)/15.);
 vec2 under=wall-vec2(0.,1145.);
 float shadowEdge=boxDistance(under,vec2(627.,179.));
 paint*=1.-.35*exp(-max(0.,shadowEdge)/21.)-.27*(1.-smoothstep(0.,11.,shadowEdge));
 paint+=vec3(.032,.019,.013)*poolAt((wall-vec2(170.,1150.))/vec2(840.,302.));
 vec2 tag=vec2(wall.x,877.-wall.y);
 return gearLettering(paint,(light+lamps)*(1.+grain),tag,vec2(1552.,1544.),vec2(488.,80.));
}

void main(){
 int type=int(M.x+.5);
 if(type==52){
   // Fine lenticular glass over the paired prints. The far edges aim
   // back toward a visitor in the aisle so the front reads as one image.
   vec2 pos=vec2(thresholds.w-P.x,${foyer.bixby.y}.-P.y);
   vec2 st=pos/vec2(1260.,360.)+.5;
   float aa=max(.32,fwidth(pos.x)*.54);
   vec2 offsetToDoor=thresholds.wz-eyePos.xz;
   // Both images stay visible from their intended viewpoints with motion off.
   float slope=offsetToDoor.x/clamp(offsetToDoor.y,1.,1900.);
   float cell=(floor(st.x*45.)+.5)/45.;
   // A side pass peels across the glass. Walking straight at the doorway
   // reveals the whole R5 before the print rises out of the field of view.
   float side=smoothstep(.125,.32,slope+.245*(cell-.5));
   float closeUp=1.-smoothstep(${foyer.bixby.fadeEnd},${foyer.bixby.fadeStart},length(offsetToDoor));
   float reveal=mix(side,1.,closeUp);
   // Until the first pause, read the same coastline crop straight from
   // the wall atlas. No canvas readback on entry or during a turn.
   vec3 ink;
   if(textureSize(bixby,0).x==1){
     vec2 crop=vec2(st.x,(153.+st.y*300.)/700.);
     ink=texture(art,bixbyTile.xy+crop*bixbyTile.zw).rgb*.9;
   }else{
     vec3 scene=texture(bixby,vec3(st,0.)).rgb;
     vec3 trace=texture(bixby,vec3(st,1.)).rgb;
     ink=mix(scene*.9,trace*1.2,reveal);
   }
   float seam=min(UV.x,1.-UV.x)*28.;
   float glass=1.-smoothstep(.1,1.3+aa,seam);
   float centre=2.*UV.x-1.;
   float dx=glassMotion*slope;
   float reflection=.45+.45*cos(cell*7.+dx*4.);
   float glint=pow(max(0.,1.-abs(centre+dx*.5)),5.);
   ink*=1.-glass*min(.48,.64/aa);
   ink+=vec3(.97,.95,.90)*(.023*glint*reflection+.026*pow(1.-UV.y,4.)+.008);
   ink+=vec3(.98,.92,.82)*stroke(seam-1.,.38,aa)*min(1.,1./aa)*step(.5,UV.x)*.20;
   float bevel=180.-abs(pos.y);
   ink+=vec3(.32,.31,.28)*stroke(bevel-1.,.55,aa)*min(1.,1./aa);
   outputColor=vec4(ink,1.);return;
 }
 if(type==50){
   vec4 mark=texture(wallInk,(vec2(32.,1416.)+UV*vec2(1008.,432.))/inkSize);
   float fibre=texture(plaster,P.xy/118.).r-.5;
   float lip=1.-smoothstep(0.,2.,edge(min(UV,1.-UV)*M.zw));
   vec3 plate=C*(.64+.25*(1.-UV.y)+.45*fibre)+.065*lip;
   outputColor=vec4(plate*(1.-mark.a)+mark.rgb,1.);return;
 }
 if(type==51){
   // Mitred graphite with a narrow recessed red inlay. Filter at a distance.
   vec2 offset=vec2(abs(P.x-thresholds.w)-${door}.,P.y-${foyer.jambTop}.);
   float d=max(offset.x,offset.y);
   float aa=max(.45,.62*fwidth(d));
   float line=stroke(d-7.,2.5,aa)*min(1.,3.6/aa);
   float seam=stroke(offset.x-offset.y,.9,aa);
   float lip=stroke(d-${foyer.trim-2}.,1.4,aa);
   vec3 finish=C*(.47+.32*smoothstep(9.,16.,d)+.14*step(offset.x,offset.y)-.27*seam);
   finish+=vec3(.106*lip)+vec3(.11,.006,.003)*exp(-abs(d-7.)/4.);
   outputColor=vec4(mix(finish,vec3(.96,.055,.036),line),1.);return;
 }
 // Through the Frame ceiling, light fittings, suspended sheets and cove.
 if(type==41||type==42){
   vec2 v=P.xz-vec2(8160.,6440.);
   float grain=texture(plaster,P.xz/226.).r-.5;
   float a=atan(v.y,v.x);
   float falloff=exp(-max(0.,length(v)/570.-1.)*6.);
   vec3 paint=type==41 ? C*(.82+.75*grain)+vec3(.082,.060,.039)*falloff
                       : C*(.71+.28*cos(3.*a-.51)+.18*sin(8.*a)+.27*cos(a)+grain*.57);
   if(type==41){
     float gap=canopyGap(false);
     paint=(paint+vec3(.032,.027,.020)*exp(-gap/153.))*contact(gap);
   }
   outputColor=vec4(paint,1.);return;
 }
 if(type==48||type==49){
   vec3 V=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
   vec3 n=normalize(N);
   if(dot(n,V)<0.)n=-n;
   vec3 r=reflect(-V,n);
   vec2 plan=P.xz-vec2(8160.,6440.);
   float grain=texture(carving,P/86.).r-.5;
   float edge=min(940.-abs(plan.x),466.-abs(plan.y));
   float lip=exp(-abs(edge)/91.);
   if(type==49){
     float cove=exp(-abs(P.y-1098.)/71.);
     vec3 stone=vec3(.54,.60,.62)+vec3(.43,.207,.025)*lip;
     bool upright=abs(n.y)<.5;
     if(upright)stone=vec3(.53,.45,.37)+vec3(.52,.39,.24)*cove;
     float gap=upright?UV.y*M.w:edge;
     outputColor=vec4((stone+.13*grain)*mix(1.,contact(2.*gap),.45),1.);return;
   }
   float sheen=pow(max(0.,dot(r,normalize(vec3(-.53,.65,.72)))),8.);
   float key=clamp(dot(n,normalize(vec3(-.7,-.77,.55))),0.,1.);
   vec3 tint=C*(.60+.54*key+.14*grain+.14*sin((P.x+P.y+P.z)/93.));
   tint+=vec3(.70,.84,.89)*(.33*sheen+.168*pow(1.-max(0.,dot(n,V)),3.));
   tint+=vec3(.28,.15,.052)*lip;
   outputColor=vec4(film(tint),1.);return;
 }
 if(type==66){outputColor=sailGlass();return;}
 if(type>=60&&type<=65){outputColor=vec4(sailRoom(type),1.);return;}
 if(type>=32&&type<=39){outputColor=vec4(film(max(flightFinish(type),vec3(0.))),1.);return;}
 if(type>=25){outputColor=vec4(material(type),1.);return;}
 if(type>=21){outputColor=vec4(film(goldFinish(type)),1.);return;}
 if(type==14){
  outputColor=vec4(darkroomMural(),0.);
  return;
 }
 if(type==8){
  // Contact prints retain a paper border, a deep bevel and a slim black frame.
  float edgeDist=edge(min(UV,1.-UV)*M.zw);
  float aa=clamp(.57*fwidth(edgeDist),.32,3.);
  // Size the paper opening to the photograph. Studio replacements can be
  // any aspect ratio, including horizontal compositions.
  int slot=int(M.y)-1;
  float ratio=studyRatio[slot];
  vec2 opening=M.zw-2.*max(13.,.13*min(M.z,M.w));
  vec2 size=vec2(ratio,1.)*min(opening.x/max(ratio,.001),opening.y);
  vec2 local=(UV-.5)*M.zw;
  float inside=edge(.5*size-abs(local));
  float k=texture(studies,vec3(.5+local/max(size,vec2(.001)),float(slot))).r;
  vec3 ink=vec3(.023+.95*k);
  vec3 rim=vec3(.083,.066,.061)+.19*stroke(edgeDist-1.,.57,aa);
  vec3 paper=C*(.98-.17*exp(-abs(edgeDist-5.)/3.));
  vec3 mount=mix(rim,paper,smoothstep(5.-aa,5.+aa,edgeDist));
  float coverage=ratio>0.?smoothstep(-aa,aa,inside):0.;
  vec3 printColor=mix(mount,ink,coverage);
  float beam=poolAt(vec2((abs(P.x-1200.)-845.)/398.,(P.y-508.)/350.));
  outputColor=vec4(printColor*(.73+.31*beam),0.);
  return;
 }
 if(type==10){
  // Prints are color-managed separately from the architecture.
  vec2 size=M.zw;
  vec2 coords=(UV-.5)*size/(size-42.)+.5;
  vec2 inset=(.5-abs(UV-.5))*size;
  vec2 footprint=max(fwidth(UV)*size,vec2(.08));
  float d=edge(inset);
  float aa=.55*(inset.x<inset.y?footprint.x:footprint.y);
  // The atlas and the detail share a single surface and mat.
  vec3 image;
  vec3 glint = vec3(0.);
  vec2 preview = LM;
  if (wave.y > 0.) {
    vec2 shift = wave.y * wetGlass(coords, size - 42., wave.z, glint);
    vec2 moved = clamp(coords + shift, 0., 1.);
    preview += (moved - coords) * tileSpan;
    coords = moved;
    glint *= wave.y;
  }
  if(blendDetail<0.)image=mix(texture(previousArt,coords).rgb,texture(detailArt,coords).rgb,-blendDetail);
  else if(blendDetail>=1.)image=texture(detailArt,coords).rgb;
  else{
   image=texture(art,preview).rgb;
   if(blendDetail>0.)image=mix(image,texture(detailArt,coords).rgb,blendDetail);
  }
  image += glint * (1. - image*.8);
  // A narrow highlight on the light-facing bevel of the metal frame.
  float lit=edge(vec2(UV.x,UV.y)*size);
  float lip=stroke(d-1.2,.61,aa)*min(1.,1.2/max(.01,aa));
  vec3 rim=vec3(.106,.111,.117)+.036*UV.y+lip*mix(vec3(.026),vec3(.29,.26,.22),1.-step(d+.01,lit));
  vec3 paper=vec3(.99,.985,.967)*(.985-.21*exp(-max(d-4.,0.)/5.));
  vec3 mount=mix(rim,paper,smoothstep(4.4-aa,4.4+aa,d));
  outputColor=vec4(mix(mount,image,smoothstep(21.-aa,21.+aa,d)),afterDark?0.:1.);
  return;
 }else if(type==11){
  vec4 t=texture(lettering,UV);
  outputColor=t.a<.015 ? vec4(0.) : t;
  return;
 }
 vec3 normal=normalize(N);
 vec3 look=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 float theta=sat(dot(normal,look));
 vec3 refl=reflect(-look,normal);
 vec2 plan=abs(normal.y)>.6 ? P.xz : vec2(dot(P.xz,vec2(normal.z,-normal.x)),P.y);
 float grain=hash(gl_FragCoord.xy+vec2(0.,pixel.z))-.5;
 vec3 light=LM.x<0. ? vec3(.87+.23*normal.y+.07*normal.z-.035*normal.x) :
          texture(lightmap,LM).rgb*(255./150.);
 // Neutral daylight retains some warm bounce from the plaster.
 float white=dot(light,vec3(.27,.62,.11));
 light=mix(light,vec3(white),.50);
 vec3 col=C*light;
 if(type==0&&M.y<0.){
  // The skirting catches light at the lip and darkens at the stone.
  col*=mix(1.,contact(2.*min(P.y,hallCorner())),.76);
  col+=vec3(.047,.044,.039)*smoothstep(11.,14.,P.y);
 }else if(type==3){
  vec3 wash=foyerLight(normal,plan);
  col=C*wash;
  if(M.y!=0.)col=gearWall(col,wash,M.y);
 }else if(type==4){
  float fibre=texture(plaster,plan/132.).r-.5;
  float mist=texture(limestone,plan/420.).r-.5;
  float wash=.95+.14*normal.y+.03*normal.z;
  if(P.z<13500.){
    float light=poolAt(vec2((abs(P.x-1200.)-393.)/218.,(P.y-349.)/401.));
    wash=(.70+.40*light)*(.91+.09*normal.z)*(.68+.32*smoothstep(0.,90.,P.y));
  }
  col=C*(wash+fibre*.77+mist*.38);
 }else if(type==16){
   col=runner();
 }else if(type==9){
   // Radially lit mounting plate with a narrow brass bezel. The same
   // material on the vertical faces picks out fine ribs in the smoked oak.
   vec2 p=(UV-.5)*M.zw;
   if(normal.y>.9){
     float radius=(M.y<0.?.46:.365)*min(M.z,M.w);
     float r=length(p), aa=max(.4,.55*fwidth(r));
     vec3 surround=vec3(.15,.127,.117)+.08*poolAt(p/99.);
     vec3 plate=C*(.46+.44*poolAt(p/radius))+.12*vec3(1.,.8,.66);
     col=mix(plate,surround,smoothstep(radius-aa,radius+aa,r));
     col+=vec3(.84,.65,.39)*stroke(r-radius-3.,.92,aa);
     col+=vec3(.53,.35,.21)*exp(-abs(r-radius)/7.);
     // A soft occlusion skirt at the four points of contact. The R5
     // rests on its flat chassis and grip, the lenses on round caps.
     float gap=r-M.y;
     if(M.y<0.){
       float a=${foyer.displays.find(d=>d.model==='r5').angle};
       vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p/(-M.y);
       gap=-M.y*min(boxDistance(q+vec2(0.,3.),vec2(60.,16.))-3.,length(q-vec2(-49.,15.))-16.);
     }
     col*=.27+.43*smoothstep(-1.,5.,gap)+.3*smoothstep(0.,16.,gap);
   }else{
     float t=p.x*.66;
     float flute=(.18*cos(t)+.16*sin(t)-.12*cos(2.*t))*(1.-smoothstep(1.8,4.5,fwidth(t)));
     float wash=.49+.37*poolAt(p/vec2(120.,96.))+.1*normal.z;
     col=C*(wash+flute+texture(plaster,plan/vec2(97.,510.)).r-.5);
     col*=.48+.52*smoothstep(0.,21.,min(UV.y,1.-UV.y)*M.w);
   }
 }else if(type==17){
  // Plaster lit by the open roof. Shade the junction with the stone skirting.
  float y=UV.y;
  float edgeShade=smoothstep(.0,.12,1.-abs(UV.x*2.-1.));
  float wash=.78+.16*(1.-y)+.105*edgeShade-.20*smoothstep(.82,1.,y);
  col=C*(wash+.68*(texture(plaster,plan/460.).r-.5));
 }else if(type==18){
  col=C*(.87+.075*smoothstep(.0,.18,edge(min(UV,1.-UV))));
 }else if(type==1){
  float grit=texture(plaster,plan/440.).r-.5;
  float fine=texture(plaster,plan.yx/125.).r-.5;
  col*=.995+.71*grit+.41*fine;
  col+=vec3(.009,.007,.004)*(1.-theta);
  if(M.y>0.)col*=contact(M.y-P.y);
  if(abs(normal.y)<.01&&M.y>=0.&&P.z<${depth+1}.){
   // Reflected light on plaster only. The prints have their own pass.
   if(P.z<thresholds.x){
     float bounce=smoothstep(0.,220.,thresholds.x-P.z);
     col+=C*(vec3(.28,.214,.19)*sunAngle.z+apricot*.43*smoothstep(360.,1390.,P.y))*bounce;
   }
   if(P.x<=6300. && P.z>thresholds.x && P.z<thresholds.y){
     float bounce=smoothstep(0.,220.,edge(abs(P.z-thresholds.xy)));
     float high=smoothstep(100.,1170.,P.y);
     col+=C*(vec3(.58,.42,.318)+high*vec3(.19,.14,.089))*sunAngle.z*bounce;
   }
   if(P.z>thresholds.y){
     float bounce=smoothstep(0.,220.,P.z-thresholds.y)*sunAngle.z;
     col+=C*vec3(.14,.122,.089)*bounce*(.45+.55*smoothstep(320.,940.,P.y));
   }
   col*=mix(1.,contact(1.6*min(P.y-16.,hallCorner())),.58);
   if(abs(P.z-thresholds.z)<.5&&normal.z<-.99&&P.x<2400.) {
     col=mix(col,entranceWall(col,light,grit+.45*fine),1.-smoothstep(2050.,2400.,P.x));
   }
  }else if(normal.y<-.99)col=hallCeiling(col,grit);
  else if(M.y==-2.){
   // Through the Frame has one continuous wall lit by the seven print positions.
   float spot=0.,shadow=1.;
   float width=212.+.26*(1030.-P.y);
   ${interactive.tour.map(p=>`{
     float dx=distance(P.xz,vec2(${p.x.toFixed(1)},${p.z.toFixed(1)}));
     vec2 beam=vec2(dx/width,(P.y-637.)/350.);
     spot+=exp(-dot(beam,beam));
     vec2 delta=abs(vec2(dx,P.y-${(p.y-18).toFixed(1)}))-vec2(${p.width.toFixed(1)},${p.height.toFixed(1)})*.5;
     shadow*=1.-.60*exp(-length(max(delta,vec2(0.)))/22.);
   }`).join('')}
   float lip=exp(-abs(P.y-1033.)/78.);
   float base=exp(-abs(P.y-39.)/54.);
   vec3 wash=vec3(.62+.14*smoothstep(0.,235.,P.y))+vec3(1.,.89,.72)*(1.39*spot+.73*lip);
   float textureGrain=texture(plaster,(P.xy+vec2(abs(P.z-6440.),0.))/520.).r-.5;
   col=(C*wash+vec3(1.,.66,.34)*(.042*lip+.040*base))*shadow*(.99+.63*textureGrain);
   if(afterDark)col*=.82;
   if(P.x<7100.&&normal.x>0.){
     float offset=P.z-6440.;
     float dx=offset-sign(offset)*1150.;
     float dy=P.y-501.;
     vec2 plate=vec2(.5-dx/844.,.5-dy/675.);
     vec2 beam=vec2(dx/343.,(dy-77.)/346.);
     float lamp=exp(-dot(beam,beam));
     col+=lamp*vec3(.054,.079,.094);
     vec2 uv=vec2(.5*plate.x+(offset>0.?0.:.5),plate.y);
     vec2 texel=uv*vec2(2048.,820.);
     vec4 inkSample=texture(wallInk,texel/inkSize);
     if(all(lessThan(abs(plate-.5),vec2(.50)))){
       float density=clamp(.74+textureGrain*1.2+grain*.06+.13*lamp,.0,1.);
       density*=silverDensity(inkSample.a,texel.x);
       col=col*(1.-inkSample.a*density)+inkSample.rgb*density;
       if(offset>0.){
         // Keep the etched border and a little of the diagonal silver wash.
         // One half of the three-unit pen stroke covers .28 mm of the chip.
         vec2 p=(texel-wallSensor.xy)/wallSensor.zw*vec2(18.,-12.);
         vec2 inset=vec2(18.,12.)-abs(p);
         vec2 mask=smoothstep(vec2(.29),.29+max(fwidth(p),vec2(.08)),inset);
         vec3 glass=sensorCoating(p,glassMotion*(1.-theta));
         col=mix(col,.42*col+1.24*glass,mask.x*mask.y);
       }
     }
   }
  }
 }else if(type==2){
  vec2 st=plan/vec2(464.,315.);
  float gap=groove(st,vec2(464.,315.),1.9);
  float vein=texture(limestone,plan/vec2(445.,334.)).r-.5;
  col*=.987+1.72*vein+.052*(hash(floor(st))-.5)-.18*gap;
 }else if(type==12){
  float v=refl.y+.14*refl.z+.21*refl.x;
  float shine=.36+.39*(v+.7)+.39*pow(abs(sin(7.*v+1.)),4.)+.66*exp(-pow(abs(v-.52)*8.,2.));
  col=C*mix(shine,1.93,pow(1.-theta,4.)) + vec3(.17,.126,.069)*sat(shine-.8);
  col*=.82;
 }else if(type==5||type==6||type==15){
  float fall=type==6?min(1.,edge(.5-abs(UV-.5))*6.):theta;
  col=C*(.92+fall*.14);
  if(type==6){
    vec2 p=(UV-.5)*M.zw;
    float sky=texture(plaster,p/2100.).x-.5;
    col=afterDark?mix(vec3(.38,.39,.50),vec3(.57,.64,.79),fall):mix(vec3(.872,.868,.838),vec3(1.,.998,.987),fall);
    col+=vec3(sky*.27);
    if(afterDark)col*=vec3(.77,.79,.86);
    else col-=vec3(.003,.042,.068)*(1.-sunAngle.z);
   }
   if(type==5&&M.y>=100.)col*=.94+.06*sin(lightPhase+M.y);
   if(type==5&&afterDark&&M.y<1.)col*=vec3(.92,.89,.83);
  outputColor=vec4(col,1.);
  return;
 }else if(type==7){
  if(P.x>6300. && abs(P.z-6440.)<2000.){
   // Cut stone and a soft pool of light under the gallery skylight.
   vec2 p=P.xz-vec2(8160.,6440.);
   float radius=length(p);
   vec2 tile=p/vec2(390.,390.)+.5;
   float seam=groove(tile,vec2(390.),1.0);
   float vein=texture(limestone,p/429.).r-.5;
   float edgeDist=canopyGap(true);
   float a=exp(-pow(radius/855.,2.));
   float brightness=.64+.30*a+.036*(hash(floor(tile))-.5)+vein-.14*seam;
   brightness*=.76+.24*smoothstep(0.,230.,edgeDist);
   float fresnel=pow(1.-theta,3.);
   vec2 screen=clamp((gl_FragCoord.xy+vec2(0.,pixel.z))*pixel.xy+vec2(vein)*.014,.002,.998);
   vec3 ref=textureLod(pool,screen,2.95+reflectionBias+vein*4.-fresnel).rgb;
   vec3 tint=afterDark?vec3(.20,.21,.23):vec3(.54,.46,.37);
   float poolLight=.11*exp(-abs(radius-545.)/136.);
   col=mix(tint*brightness+poolLight*vec3(.9,.81,.62),ref,(.16+.38*fresnel)*(1.-.76*seam));
   col*=mix(1.,contact(2.*edgeDist),.75);
  }else col=floorFinish(light,theta);
 }else if(type==13){
  col=C*.91;
 }
 // The upper fascia and both short passages. Only shade the two
 // sides touching the jambs, leaving the open ends clear.
 if((type==0||type==17||type==18)&&M.y>0.){
  float gap=M.y-P.y;
  if(normal.y<-.9){
   vec2 inset=min(UV,1.-UV)*M.zw;
   gap=type==18?inset.x:inset.y;
  }
  col*=contact(1.45*gap);
 }
 if(afterDark&&type!=7&&type!=13&&type!=1&&type!=3&&type!=4&&type!=9)col*=vec3(.79,.78,.83);
 vec2 edgePos=(gl_FragCoord.xy+vec2(0.,pixel.z))*pixel.xy-.5;
 col*=1.0-.16*dot(edgePos,edgePos);
 outputColor=vec4(film(max(col,vec3(0)))+grain*.009,1.);
}`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u = {};
  const names = ['lightPhase','dialTurn','glassMotion','sunAngle','eyePos', 'turn', 'focal', 'mirror', 'pixel', 'reflectionBias', 'blendDetail', 'wave', 'tileSpan'];
  for (const name of names)u[name] = gl.getUniformLocation(program, name);
  const units = ['lightmap', 'detailArt', 'plaster', 'limestone', 'art', 'lettering', 'pool'];
  units.forEach((name, i)=>{
    if (name) gl.uniform1i(gl.getUniformLocation(program, name), i);
  });
  gl.uniform1i(gl.getUniformLocation(program, 'previousArt'), 8);
  gl.uniform1i(gl.getUniformLocation(program, 'darkroom'), 9);
  gl.uniform1i(gl.getUniformLocation(program, 'wallInk'), 12);
  gl.uniform1i(gl.getUniformLocation(program, 'bath'), 13);
  const split = gl.getUniformLocation(program, 'thresholds');
  gl.uniform4f(split, bands[0] + thick / 2, bands[1] + thick / 2, depth, left);
  return {
    program,
    u
  };
}

function loadMaterials(gl, wallLights, hallFloor) {
  let disposed = false;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const maxAniso = aniso ? Math.min(gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT), 4) : 0;
  const bind = (unit, tex)=>{
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  };

  function texture(unit, img, repeat = false, mips = true) {
    const tex = gl.createTexture();
    bind(unit, tex);
    const target = gl.TEXTURE_2D;
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (img) gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    else gl.texImage2D(target, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([
      136,
      132,
      126,
      255
    ]));
    if (mips) gl.generateMipmap(target);
    if (aniso && [1, 4, 5, 9, 12, 13].includes(unit)) {
      gl.texParameterf(target, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    }
    return tex;
  }
  // Bloom borrows 10 (glass backdrop) and 11 and restores both after the pass.
  const {sheet:ink,sensor} = window.drawCameraStencils(museumLettering());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  texture(12,ink);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  ink.width=ink.height=1;
  const neutral = texture(1);
  bind(8, neutral);
  const assets = [0, 2, 3].map((i)=>({
      id: 'finish-' + i,
      unit: i
    }));
  assets.push({
    id: 'atlas',
    unit: 4
  }, {id:'darkroom', unit:9}, {id:'bath', unit:13});
  let pending = assets.length;
  for (const { id, unit } of assets){
    const image = unit === 4 ? sheet : new Image();
    const upload = ()=>{
      if (disposed || gl.isContextLost()) return;
      let source = image.naturalWidth ? image : null;
      if (unit === 4 && source) {
        const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        if (Math.max(sheet.width, sheet.height) > limit) {
          source = document.createElement('canvas');
          source.width = sheet.width / 2;
          source.height = sheet.height / 2;
          source.getContext('2d').drawImage(sheet, 0, 0, source.width, source.height);
        }
      }
      texture(unit, source, unit === 2 || unit === 3, unit > 0);
      if (unit === 0 && source) {
        if(hallFloor){
          const {w,h,pixels}=window.foldedGold.field();
          gl.texSubImage2D(gl.TEXTURE_2D,0,hallFloor.x,hallFloor.y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        }
        for (const wall of wallLights) {
          const {x,y,w,h} = wall.q;
          gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, wallLightPixels(wall));
        }
      }
      if (unit === 4) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
      if (!--pending) schedule();
    };
    if (image === sheet && image.complete) {
      // Let the welcome photo paint before WebGL decodes the cached wall
      // sheet. The pending count still gates the first complete scene.
      setTimeout(upload, 0);
      continue;
    }
    image.addEventListener('load', upload, {
      once: true
    });
    image.addEventListener('error', upload, {
      once: true
    });
    if (unit !== 4) image.src = asset(id);
  }
  return { texture, neutral, bind, sensor, ready: ()=>!pending, dispose: ()=>{ disposed = true; } };
}

const atlasWidth = 2048, atlasHeight = 2560;

function museumLettering() {
  const style = document.defaultView?.getComputedStyle(document.documentElement);
  const family = style?.getPropertyValue('--museum-type').trim() || 'system-ui, Arial, sans-serif';
  const caps = style?.getPropertyValue('--museum-caps').trim() || 'small-caps';
  return (size, weight = 500) => caps + ' ' + weight + ' ' + size + 'px ' + family;
}

function uploadSigns(gl, texture, model) {
  // Pack the gallery signs and nameplates together.
  const atlas = document.createElement('canvas');
  atlas.width = atlasWidth;
  atlas.height = atlasHeight;
  const ctx = atlas.getContext('2d');
  const lettering = museumLettering();
  // Tall signs leave usable space beside them for labels and nameplates.
  const rows = [];
  let usedHeight = 0;
  const titles = model.faces.filter((q)=>q.text);
  const alreadySet = new Map();

  function extent({ text }) {
    if (text.gear) return [495, text.tileHeight];
    if (text.gallerySign) return [1290, 238];
    // Pack the return sign beside the 1290px entrance sign on the same row.
    if (text.guideSign) return [736, 180];
    if (text.chapter != null) return [560, 96];
    if (text.feature) return [776, 174];
    return [232, 96];
  }
  titles.sort((a, b)=>extent(b)[1] - extent(a)[1]);
  for (const q of titles){
    const t = q.text, [w, h] = extent(q);
    const shared = t.gallerySign ? 'gallery' : t.gear ?? t.label;
    if (alreadySet.has(shared)) {
      q.letter = alreadySet.get(shared);
      continue;
    }
    let row = rows.find(r=>r.x+w+8<=atlasWidth && h<=r.height);
    if (!row) {
      if (w+8>atlasWidth || usedHeight+h+8>atlasHeight) throw Error('Lettering atlas overflow');
      row = {x:0,y:usedHeight,height:h};
      rows.push(row);
      usedHeight += h+8;
    }
    q.letter = [row.x + 4, row.y + 4, w, h];
    if (shared != null) alreadySet.set(shared, q.letter);
    ctx.save();
    ctx.translate(row.x + 4, row.y + 4);
    row.x += w + 8;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    function line(str, y, font, color, spacing = 0, x = w / 2, max = w * .96) {
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.letterSpacing = spacing + 'px';
      ctx.fillText(str, x, y, max);
    }
    const ink = '#fffdf7';
    if (t.gallerySign) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#edc889';
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; ++i) {
        ctx.beginPath();
        for (let j = -66; j <= 66; j++) ctx.lineTo(w / 2 + j, 48 + i * 14 + 4.5 * Math.sin(j * .125));
        ctx.stroke();
      }
      line('Step ' + interactive.name, 158, lettering(74), '#fff6e4', 8);
    } else if (t.guideSign) {
      line('A 3D experience with the Canon R5', 68, lettering(38), '#fff8e6', 2);
      line('Step inside the photos', 120, lettering(27), '#d6e4e6', 4);
    } else if (t.feature) {
      // Match the museum's small caps and fit the entire line without stretching it.
      ctx.font = lettering(68);
      ctx.letterSpacing = '2px';
      const fit = Math.min(1, w * .94 / ctx.measureText(t.feature.title).width);
      // Scale after fitting so even long side-wall titles shrink by a quarter.
      const scale = interactive.prints.includes(t.feature) ? fit * .75 : fit;
      line(t.feature.title, 70, lettering(68 * scale), '#fff4dd', 2 * scale);
      const place = t.location ?? t.feature.wall;
      line(place, 139, lettering(23), '#e5bd83', 9);
      const inset = Math.max(121, ctx.measureText(place).width / 2 + 34);
      ctx.fillStyle='#bc925d';
      for (const s of [-1,1]) ctx.fillRect(w/2+s*(inset+45)-45,137,90,1.6);
    } else if (t.gear) {
      // A fine silver lip, an inset gasket and a soft reflection on smoked glass.
      function layer(inset,radius,paint) {
        ctx.fillStyle=paint;
        ctx.beginPath();
        ctx.roundRect(inset,inset,w-2*inset,h-2*inset,radius);
        ctx.fill();
      }
      const rim=ctx.createLinearGradient(0,0,0,h);
      rim.addColorStop(0,'#ddd9ce');
      rim.addColorStop(.28,'#7d8585');
      rim.addColorStop(1,'#485050');
      layer(0,7,rim);
      layer(.9,6,'#101315');
      layer(3.4,4,'#3e4344');
      const glass=ctx.createLinearGradient(0,0,w*.42,h*.53);
      glass.addColorStop(0,'#2d3336');
      glass.addColorStop(.54,'#1b2022');
      glass.addColorStop(.55,'#15191b');
      glass.addColorStop(1,'#0e1012');
      layer(4.2,3.5,glass);
      ctx.fillStyle='#ef5e49';
      ctx.fillRect(30,33,27,2.2);
      ctx.textAlign='left';
      line(t.kind,34,lettering(15,550),'#bfc9ca',1.1,67);
      ctx.textAlign='right';
      line(t.year,34,lettering(15,550),'#bfc9ca',1,w-30);
      ctx.textAlign='left';
      line(t.gear,75,lettering(32,550),'#f6f3ec',-.6,30,w-60);
      const rule=ctx.createLinearGradient(30,0,w-30,0);
      rule.addColorStop(0,'#5d6263');
      rule.addColorStop(1,'#25292b');
      ctx.fillStyle=rule;
      ctx.fillRect(30,103,w-60,.85);
      t.fact.forEach((str,i)=>line(str,131+23*i,lettering(17.5,500),'#dce4e5',.15,30,w-60));
    } else if (t.label != null) {
      // Balance two short lines instead of squeezing long titles into one.
      const title = photos[t.label].title;
      const font = lettering(18, 600);
      ctx.textAlign = 'left';
      ctx.font = font;
      ctx.letterSpacing = '1.25px';
      const cuts = Array.from(title.matchAll(/ (?=[A-Za-z])/g), (m)=>m.index);
      const distance = (i)=>Math.abs(i - title.length / 2);
      const cut = cuts.sort((a, b)=>distance(a) - distance(b))[0];
      if (ctx.measureText(title).width > 204 && cut) {
        line(title.slice(0, cut), 22, font, '#191b1d', 1.25, 14, 204);
        line(title.slice(cut + 1), 44, font, '#191b1d', 1.25, 14, 204);
      } else {
        line(title, 32, font, '#191b1d', 1.25, 14, 204);
      }
      line('Nathan Olsson', 73, lettering(14), '#424449', 1.6, 14, 204);
    } else if (t.chapter != null) {
      line(rooms[t.chapter].name, 48, lettering(43), ink, 5);
    }
    ctx.restore();
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  texture(5, atlas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  atlas.width = atlas.height = 1;
}

function sculptureGeometry(gl, program, bind, bandHeight) {
  const uniform = (name)=>gl.getUniformLocation(program, name);
  gl.uniform1i(uniform('carving'), 7);
  gl.activeTexture(gl.TEXTURE0 + 7);
  // A small repeatable noise volume supplies the grain for stone, wood and metal.

  function surfaceGrain() {
    const size = 48, bytes = new Uint8Array(size ** 3 * 4);
    let seed = 104729;
    for(let i = 0; i < bytes.length; i++){
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      bytes[i] = seed & 255;
    }
    gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, size, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  surfaceGrain();
  return window.createSails(gl, program, bind, bandHeight);
}

// The floor spans three rooms. Keep it independent of all other room batches.
function uploadGeometry(gl, model) {
  const norm = (v)=>{
    const length = Math.hypot(...v);
    return v.map((x)=>x / length);
  };
  const normal = (d, r)=>norm([
      d[1] * r[2] - d[2] * r[1],
      d[2] * r[0] - d[0] * r[2],
      d[0] * r[1] - d[1] * r[0]
    ]);
  const walls = [], art = [], text = [], floors = [];
  for (const face of model.faces){
    const { type, index } = face;
    if (type === 10) {
      face.param = index;
      art.push(face);
    } else if (type === 11) text.push(face);
    else if (type === 7 || type === 13) floors.push(face);
    else walls.push(face);
  }
  const stride = 17;
  const count = model.faces.reduce((total, q)=>total + (q.tri ? 3 : 6), 0);
  const vertices = new Float32Array(count * stride);
  let at = 0;
  const clampUV = (value)=>Math.max(0, Math.min(1, value));

  function vertex(q, p, dir, u, v, su, tv, w, h) {
    // Stream straight into the buffer. The curved ceilings and shells
    // alone have over 100,000 corners, each with 17 attributes.
    vertices[at++]=p[0]; vertices[at++]=p[1]; vertices[at++]=p[2];
    vertices[at++]=dir[0]; vertices[at++]=dir[1]; vertices[at++]=dir[2];
    vertices[at++]=q.color[0]; vertices[at++]=q.color[1]; vertices[at++]=q.color[2];
    vertices[at++]=u; vertices[at++]=v;
    vertices[at++]=su; vertices[at++]=tv;
    vertices[at++]=q.type; vertices[at++]=q.param;
    vertices[at++]=w; vertices[at++]=h;
  }

  const worldSpace = new Set([22, 33, 37, 38, 39, 48]);
  function emit(q) {
    if (q.vertexNormals && (q.uv || worldSpace.has(q.type)) && !q.w && !q.lightPanel) {
      // Smooth triangles use unit axes and no baked tile. Their materials
      // use either explicit coordinates or world space. Inventing UVs at
      // each corner would prevent sharing the latter across triangles.
      for (let i = 0; i < 3; i++) {
        const uv = q.uv?.[i];
        vertex(q, q.tri[i], q.vertexNormals[i], uv?.[0] ?? 0, uv?.[1] ?? 0, -1, -1, 1, 1);
      }
      return;
    }
    const n = q.norm || normal(q.d, q.r);
    const w = Math.hypot(...q.r), h = Math.hypot(...q.d);
    const tile = q.type === 10 && previews.tiles[q.index];
    const du = tile && w/(w-42), dv = tile && h/(h-42);
    for (const corner of q.tri ? [0, 1, 2] : [0, 2, 1, 1, 2, 3]){
      const a = corner % 2, b = corner >> 1;
      const p = q.tri ? q.tri[corner] : q.c.map((v, k)=>v + q.r[k] * (a - .5) + q.d[k] * (b - .5));
      const uv = q.uv?.[corner];
      const u = q.letter ? (q.letter[0] + a * q.letter[2]) / atlasWidth : a;
      const v = q.letter ? (q.letter[1] + b * q.letter[3]) / atlasHeight : b;
      const light = q.lightPanel || q;
      const uAxis = q.lightPanel ? 2 : 0, vAxis = q.lightPanel ? 1 : 2;
      const lu = q.lightPanel ? clampUV((p[uAxis] - light.c[uAxis]) / light.r[uAxis] + .5) : a;
      const lv = q.lightPanel ? clampUV((p[vAxis] - light.c[vAxis]) / light.d[vAxis] + .5) : b;
      const s = light.w ? (light.x + .5 + lu * (light.w - 1)) / model.width : -1;
      const t = light.w ? (light.y + .5 + lv * (light.h - 1)) / model.height : -1;
      const dir = q.vertexNormals ? q.vertexNormals[corner] : q.smooth ? q.smooth[a] : n;
      const su = tile ? (tile[0] + .5 + (.5 + (a - .5) * du) * (tile[2] - 1)) / previews.width : s;
      const tv = tile ? (tile[1] + .5 + (.5 + (b - .5) * dv) * (tile[3] - 1)) / previews.height : t;
      vertex(q, p, dir, uv?.[0] ?? u, uv?.[1] ?? v, su, tv, w, h);
    }
  }

  function batch(faces) {
    const first = at / stride;
    faces.forEach(emit);
    return {
      first,
      count: at / stride - first
    };
  }
  // Read each static batch's real bounds once, including the raised skylights.
  function bounds(g) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = g.first * stride; i < (g.first + g.count) * stride; i += stride) {
      x0 = Math.min(x0, vertices[i]);
      y0 = Math.min(y0, vertices[i + 1]);
      z0 = Math.min(z0, vertices[i + 2]);
      x1 = Math.max(x1, vertices[i]);
      y1 = Math.max(y1, vertices[i + 1]);
      z1 = Math.max(z1, vertices[i + 2]);
    }
    return Object.assign(g, {
      x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2,
      rx: (x1 - x0) / 2, ry: (y1 - y0) / 2, rz: (z1 - z0) / 2
    });
  }
  const halls = [4, 3, 2, 1, 0].map(id=>{
    const g = batch(walls.filter(q=>q.roomId === id));
    g.id = id;
    // Preserve the baked lighting order. Only skip whole runs whose bounds
    // miss the lens, independently for the floor reflection and the main eye.
    g.sections = [];
    // Group pairs of runs in the densest halls to limit draw calls
    // when doorways split a long mesh into many small visible ranges.
    const batchSize = 384 * 3;
    const run = g.count > 48 * batchSize ? 2 * batchSize : batchSize;
    for (let first = g.first; first < g.first + g.count; first += run) {
      g.sections.push(bounds({ first, count: Math.min(run, g.first + g.count - first) }));
    }
    const prints = art.filter(q=>q.roomId === id);
    g.prints = prints.map(q=>{
      const p = q.hanging;
      const [nx, , nz] = p.n;
      const half = (p.width - 42) / 2;
      const print = {
        p, first: at / stride, count: 6, x: q.c[0], y: q.c[1], z: q.c[2],
        rx: Math.abs(nz) * half, ry: (p.height - 42) / 2, rz: Math.abs(nx) * half
      };
      emit(q);
      return print;
    });
    g.count = at / stride - g.first;
    return bounds(g);
  });
  // Keep the bake order, but check the foyer, passage and gallery slabs
  // independently. A sliver below the horizon can still hit only a wall.
  const floor = {first:at/stride, slabs:[]};
  for(const q of floors){
    const slab=batch([q]);
    if(q.type===7)floor.slabs.push(bounds(slab));
  }
  floor.count=at/stride-floor.first;
  for (const hall of halls) hall.text = batch(text.filter(q=>q.roomId === hall.id));
  // Keep the actual mat bounds and album slot, including Studio replacements.
  const studies = walls.filter(q=>q.type===8).map(q=>({
    x:q.c[0], y:q.c[1], z:q.c[2], rx:Math.abs(q.r[0])/2, ry:-q.d[1]/2, rz:0, slot:q.param-1
  }));
  const scene = { halls, floor, studies };
  // All shaded surfaces precede the lettering. The original bake includes
  // the old labels but predates the six new side headings, each one quad.
  // The legacy furniture bake predates the new halls. Keep its exact size
  // guard and keep the separate glass buffers out of this vertex sequence.
  const shade=atob(window.galleryMaterials?.furnitureShade || '');
  const headings = text.filter(q=>q.text?.location).length * 6;
  const shadedEnd = (floor.first + floor.count) * stride;
  if(shade.length===vertices.length/stride || shade.length+headings===vertices.length/stride) {
    for(let i=0;i<shadedEnd;i+=stride) {
      const k=shade.charCodeAt(i/stride)/255;
      if(k===1)continue;
      for(let channel=6;channel<9;channel++)vertices[i+channel]*=k;
    }
  }
  // Compact in place after the light bake. An index still addresses the
  // original triangle stream, so the section and print offsets stay valid.
  // Check every attribute before sharing a corner across a material seam.
  const bits = new Uint32Array(vertices.buffer);
  const indices = new Uint32Array(vertices.length / stride);
  const cache = new Int32Array(4096).fill(-1);
  let used = 0;
  for (let i = 0; i < vertices.length; i += stride) {
    const bucket = (bits[i] ^ (bits[i + 1] >>> 5) ^ (bits[i + 2] >>> 10)) & (cache.length - 1);
    const prior = cache[bucket];
    let k = 0;
    if (prior >= 0) while (k < stride && bits[prior + k] === bits[i + k]) k++;
    if (k === stride) {
      indices[i / stride] = prior / stride;
    } else {
      indices[i / stride] = used / stride;
      cache[bucket] = used;
      bits.copyWithin(used, i, i + stride);
      used += stride;
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.subarray(0, used), gl.STATIC_DRAW);
  let byte = 0;
  const attributes = [3, 3, 3, 2, 2, 4];
  attributes.forEach((size, idx)=>{
    gl.enableVertexAttribArray(idx);
    gl.vertexAttribPointer(idx, size, gl.FLOAT, false, stride * 4, byte);
    byte += size * 4;
  });
  return scene;
}

// A box is outside the lens only when one clip plane excludes every corner.
// Match the vertex shader, including its 24-unit near plane and mirrored Y.
function camera(F, height, yaw, pitch, bottom = 0, top = 1) {
  const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const planes = [[s * cp, sp, -c * cp, 24]];
  const w = innerWidth / (2 * F), h = innerHeight / (2 * F);
  for (const k of [-1, 1]) {
    planes.push([s * cp * w + k * c, sp * w, -c * cp * w + k * s, 0]);
    // The still pass resolves strips bottom to top. Clip at the two
    // edges of this strip without moving the camera or its projection.
    const extent = h * (k === 1 ? 1 - 2 * bottom : 2 * top - 1);
    planes.push([s * (cp * extent - k * sp), sp * extent + k * cp, -c * (cp * extent - k * sp), 0]);
  }
  // Hundreds of section bounds use these same plane radii during a turn.
  for (const p of planes) p.push(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
  function inLens(box, mirror) {
    const dx = box.x - x, dy = box.y * mirror - height, dz = box.z - z;
    for (const p of planes) {
      const r = p[4] * box.rx + p[5] * box.ry + p[6] * box.rz;
      if (dx * p[0] + dy * p[1] + dz * p[2] + r < p[3] - .1) return false;
    }
    return true;
  }
  // The foyer passage has solid walls all the way up, unlike the low hall
  // dividers. Clip the opposite rooms to both ends of the passage. Stay
  // conservative inside the jamb and when the near plane cuts through it.
  const margin = 24 * Math.hypot(1, w, h) + 1;
  const side = z > foyer.front + margin ? 1 : z < depth - margin ? -1 : 0;
  let closed = false, lo = -Infinity, hi = Infinity;
  if (side) {
    for (const edge of [depth, foyer.front]) {
      // A reflected ray can cross the opening on either side of the floor.
      const opening = {x:left, y:0, z:edge, rx:door, ry:foyer.jambTop, rz:0};
      if (!inLens(opening, 1)) closed = true;
      const distance = Math.abs(z - edge);
      lo = Math.max(lo, (left - door - x) / distance);
      hi = Math.min(hi, (left + door - x) / distance);
    }
  }
  // Both gallery dividers leave the space above the cap open.
  const partitions = [];
  for (const band of [bands[0], bands[1]]) {
    const forward = z < band - margin;
    if (!forward && z <= band + thick + margin) continue;
    const face = forward ? band : band + thick;
    const fromMiddle = face === bands[0] + thick || face === bands[1];
    const span = fromMiddle ? middleWidth : width;
    const open = centre=>inLens({x:centre, y:0, z:face, rx:door, ry:partitionHeight, rz:0}, 1);
    partitions.push({
      sign: forward ? 1 : -1, distance: Math.abs(face - z),
      start: 0, end: span, height: partitionHeight,
      west: open(left), east: open(right)
    });
  }
  // The entrance to Through the Frame is perpendicular to those doors.
  const sideWall = x < middleWidth - margin && {
    distance: middleWidth - x, height: hallHeight,
    start: bands[0] + thick / 2, end: bands[1] + thick / 2
  };
  function blocked(wall, box, eyeY, dx, dz) {
    const side = wall === sideWall;
    const distance = side ? dx : dz * wall.sign, radius = side ? box.rx : box.rz;
    if (distance - radius <= wall.distance) return false;
    // Project the entire box onto the near face of the wall.
    // With the virtual eye below the floor, rays can pass under the wall.
    const near = wall.distance / (distance + radius), far = wall.distance / (distance - radius);
    const low = box.y - eyeY - box.ry, high = box.y - eyeY + box.ry;
    const bottom = eyeY + low * (low < 0 ? far : near);
    const top = eyeY + high * (high > 0 ? far : near);
    if (bottom < .1 || top > wall.height - .1) return false;
    const origin = side ? z : x, offset = side ? dz : dx, half = side ? box.rz : box.rx;
    const a = offset - half, b = offset + half;
    const lo = origin + a * (a < 0 ? far : near), hi = origin + b * (b > 0 ? far : near);
    if (lo < wall.start + .1 || hi > wall.end - .1) return false;
    if (side) {
      return bottom > interactive.top + .1 || hi < interactive.z0 - interactive.cut - .1 ||
             lo > interactive.z0 + interactive.cut + .1;
    }
    if (wall.west && hi >= left - door - .1 && lo <= left + door + .1) return false;
    if (wall.east && hi >= right - door - .1 && lo <= right + door + .1) return false;
    return true;
  }
  function visible(box, mirror = 1) {
    if (side && (side > 0 ? box.z + box.rz <= depth : box.z - box.rz >= foyer.front)) {
      const dx = box.x - x, distance = side * (z - box.z);
      if (closed || lo > hi ||
          dx + box.rx + Math.abs(lo) * box.rz < lo * distance - .1 ||
          dx - box.rx - Math.abs(hi) * box.rz > hi * distance + .1) return false;
    }
    if (!inLens(box, mirror)) return false;
    const dx = box.x - x, dz = box.z - z, eyeY = height * mirror;
    for (const wall of partitions) {
      if (blocked(wall, box, eyeY, dx, dz)) return false;
    }
    return !sideWall || !blocked(sideWall, box, eyeY, dx, dz);
  }
  return { x, z, yaw, pitch, height, F, innerWidth, innerHeight, s, c, sp, cp, visible, w, h };
}

// Cull an exhibit only when its entire footprint misses both doorways.
// The low walls never hide an adjacent ceiling, so keep those tests separate.
function throughDoors(box) {
  const dz = box.z - z;
  for (const band of bands) {
    const plane = dz > 0 ? band : band + thick;
    const dist = (plane - z) * Math.sign(dz);
    if (dist <= 0 || dist >= Math.abs(dz) - box.rz) continue;
    const near = dist / (Math.abs(dz) - box.rz), far = dist / (Math.abs(dz) + box.rz);
    const a = box.x - box.rx - x, b = box.x + box.rx - x;
    const min = x + Math.min(a * near, a * far), max = x + Math.max(b * near, b * far);
    if (max >= left - door && min <= left + door) continue;
    if (band !== depth && max >= right - door && min <= right + door) continue;
    return false;
  }
  return true;
}

function adaptivePrints(gl, texture, mobile) {
  const cache = new Map(), retryAfter = new Map();
  const standardSize = 1560;
  const closeSize = mobile ? 2048 : 4300;
  const limit = mobile ? 3 : 8, budget = (mobile ? 27 : 102) * 1048576;
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const pause = mobile ? 240 : 100, fade = 185;
  let queue = [], keep = new Set(), loading = false, disposed = false;
  let epoch = 0, timer = 0, quietAfter = 0, planned = false, dirty = false;
  const busy = ()=>visit.active || document.hidden || viewer.open || index.open || guide.open ||
    route.length || jumpStart !== null || navigation.busy ||
    keys.has('w') || keys.has('a') || keys.has('s') || keys.has('d');

  function cancel() {
    epoch++;
    queue.length = 0;
    planned = false;
    if (timer) clearTimeout(timer);
    timer = 0;
  }

  function releasePrior(slot) {
    if (!slot.prior) return;
    gl.deleteTexture(slot.prior);
    slot.prior = null;
    slot.priorBytes = 0;
  }

  // Reserve space before uploading. Keep both tiers only during a live fade.
  function reserve(bytes, now, id) {
    let total = bytes;
    for (const slot of cache.values()) {
      if (now - slot.start >= fade) releasePrior(slot);
      total += slot.bytes + slot.priorBytes;
    }
    if (total <= budget) return;
    const oldest = [...cache.values()].sort((a, b)=>a.used - b.used);
    for (const slot of oldest) {
      if (keep.has(slot.id)) continue;
      total -= slot.bytes + slot.priorBytes;
      releasePrior(slot);
      gl.deleteTexture(slot.tex);
      cache.delete(slot.id);
      if (total <= budget) return;
    }
    for (const slot of oldest) {
      total -= slot.priorBytes;
      releasePrior(slot);
      if (total <= budget) return;
    }
    const old = cache.get(id);
    if (old) {
      gl.deleteTexture(old.tex);
      cache.delete(id);
    }
  }

  async function decodeNext(v) {
    if (loading || !queue.length || disposed || busy()) return;
    const { id, w, h, size, bytes } = queue.shift(), job = epoch;
    const stale = ()=>disposed || job !== epoch || busy() || gl.isContextLost() ||
      v.x !== x || v.z !== z || v.yaw !== yaw || v.pitch !== pitch || v.height !== cameraHeight;
    loading = true;
    let bitmap, small;
    try {
      const blob = await MuseumArt.blob(id);
      if (stale()) return;
      if (typeof createImageBitmap === 'function') {
        try {
          bitmap = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
        } catch {}
      }
      if (stale()) return;
      if (!bitmap) {
        const url = URL.createObjectURL(blob);
        try {
          bitmap = new Image();
          bitmap.src = url;
          await bitmap.decode();
        } finally { URL.revokeObjectURL(url); }
      }
      if (stale()) return;
      if (bitmap.width !== w || bitmap.height !== h) {
        small = document.createElement('canvas');
        small.width = w;
        small.height = h;
        const ctx = small.getContext('2d', { alpha: false });
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, w, h);
      }
      reserve(bytes, performance.now(), id);
      const tex = texture(1, small || bitmap);
      const old = cache.get(id);
      if (old) releasePrior(old);
      const now = performance.now();
      // Wait for the first detail texture to replace the atlas. An upgrade
      // from 1,560 px to a larger texture can keep an existing ripple running.
      const readyAt = old?.readyAt ?? now + fade;
      cache.set(id, { id, tex, size, readyAt, bytes, prior: old?.tex, priorBytes: old?.bytes || 0, start: now, used: now });
      dirty = true;
    } catch (err) {
      if (!stale()) {
        // A dropped request must not leave the preview on the wall for the
        // rest of this visit. Retry at the next stop after a short cooldown.
        retryAfter.set(id, performance.now() + 5000);
        console.warn('Using cached preview for photograph', id + 1, err);
      }
    } finally {
      bitmap?.close?.();
      if (small) small.width = small.height = 1;
      loading = false;
      if (!disposed && !document.hidden) schedule();
    }
  }

  // Measure the print in actual drawing-buffer pixels for texture selection.
  function projectedLength(v, p, facing, ahead) {
    const pixels = v.F * view.width / innerWidth;
    const depth = Math.max(24, ahead * v.cp + (p.y - v.height) * v.sp);
    return pixels * Math.max(p.height - 42, (p.width - 42) * Math.min(1, facing / depth)) / depth;
  }

  const highDetail = projected => $('quality').value !== 'light' && projected > standardSize;

  function requestsFull(v, p) {
    const dx = p.x + p.n[0] * 20 - v.x, dz = p.z + p.n[2] * 20 - v.z;
    const facing = -dx * p.n[0] - dz * p.n[2];
    return !mobile && highDetail(projectedLength(v, p, facing, dx * v.s - dz * v.c));
  }

  function loadVisible(v, now) {
    const wanted = [];
    const room = inGallery() ? 4 : bands.findIndex(edge=>z < edge + thick / 2);
    for (const hall of v.halls) for (const g of hall.prints) {
      const { p } = g;
      const dx = g.x - x, dz = g.z - z;
      const facing = -dx * p.n[0] - dz * p.n[2];
      if (facing <= 0 || now < (retryAfter.get(p.id) || 0) || !v.visible(g)) continue;
      const dist = Math.hypot(dx, dz);
      if (dist > (mobile ? 2850 : 4350)) continue;
      const ahead = dx * v.s - dz * v.c;
      const projected = projectedLength(v, p, facing, ahead);
      const atExhibit = v.closePrints.includes(p.id);
      if (!atExhibit && projected < 445 && !(dist < 975 && projected > 210)) continue;
      // Use the real door jambs, both ends of each divider and the foyer wings.
      // An edge may be visible through a passage even if the center is hidden.
      const clear = [0, -.96, .96].some(k=>{
        const ray = { dx: (dx + k * g.rx) / dist, dy: (g.y - v.height) / dist, dz: (dz + k * g.rz) / dist };
        return visibleTo(ray, dist);
      });
      if (!clear) continue;
      const angle = Math.abs(Math.atan2(dx * v.c + dz * v.s, ahead));
      const score = angle + dist / 2400 + (p.row === room ? 0 : .4) - Math.min(projected, 4300) / 12000;
      wanted.push({ p, projected, score, atExhibit });
    }
    wanted.sort((a, b)=>b.atExhibit - a.atExhibit || a.score - b.score);
    keep = new Set();
    let remaining = budget;
    for (const { p, projected } of wanted) {
      if (keep.has(p.id)) continue;
      if (keep.size >= limit) break;
      const [sw, sh] = displaySizes[p.id], source = Math.max(sw, sh);
      const full = highDetail(projected);
      let size = Math.min(maxSize, source, full ? closeSize : standardSize);
      const old = cache.get(p.id);
      const job = ()=>{
        const w = Math.round(sw * size / source), h = Math.round(sh * size / source);
        return { id: p.id, size, w, h, bytes: Math.ceil(w * h * 5.34) };
      };
      let next = job();
      if (next.bytes > remaining && size > standardSize) {
        size = standardSize;
        next = job();
      }
      const cached = old && old.size >= size;
      const cost = cached ? old.bytes : next.bytes;
      if (cost > remaining) continue;
      remaining -= cost;
      keep.add(p.id);
      if (old) old.used = now;
      if (!cached) queue.push(next);
    }
  }

  // One timer wakes the renderer after motion stops. No polling while idle.
  function update(v, changed, now) {
    if (changed || busy()) {
      cancel();
      quietAfter = now + pause;
    }
    if (busy()) return false;
    if (now < quietAfter) {
      if (!timer) timer = setTimeout(()=>{
        timer = 0;
        if (!disposed && !document.hidden) schedule();
      }, Math.ceil(quietAfter - now));
    } else {
      if (!planned) {
        loadVisible(v, now);
        planned = true;
      }
      decodeNext(v);
    }
    const redraw = dirty;
    dirty = false;
    return redraw;
  }

  function blend(slot, now) {
    const t = Math.min(1, Math.max(0, (now - slot.start) / fade));
    if (t < 1) {
      dirty = true;
      schedule();
    } else releasePrior(slot);
    return t * t * (3 - 2 * t);
  }
  return {
    update, cache, blend, requestsFull,
    get quiet() { return planned && !busy(); },
    get settled() { return planned && !loading && !queue.length && !dirty; },
    dispose: ()=>{ disposed = true; cancel(); cache.clear(); }
  };
}

// Reuse a small multisample surface in horizontal strips. A full 12.4 MP
// four-sample color/depth pair would cost almost 400 MB by itself.
function stillRenderer(gl, mobile) {
  const supported = format=>gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) || [];
  const colorSamples = supported(gl.RGBA8), depthSamples = supported(gl.DEPTH_COMPONENT24);
  const samples = [4, 2].find(n=>colorSamples.includes(n) && depthSamples.includes(n));
  const limit = mobile ? 800000 : 2200000;
  const frame = gl.createFramebuffer(), color = gl.createRenderbuffer(), depth = gl.createRenderbuffer();
  const resolved = gl.createFramebuffer(), strip = gl.createRenderbuffer();
  let width = 0, rows = 0, available = false;

  function attach(buffer, format, point) {
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, rows);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, buffer);
  }

  function bandHeight(w,h) {
    const parts = Math.ceil(w * h / limit);
    // Even offsets keep derivative quads, texture LOD and stipple aligned.
    return Math.ceil(h / (2 * parts)) * 2;
  }

  function paint(draw, w, h, target=null) {
    if (!samples || !frame || !color || !depth || !resolved || !strip) return false;
    const band = bandHeight(w,h);
    if (width !== w || rows !== band) {
      width = w;
      rows = band;
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      attach(color, gl.RGBA8, gl.COLOR_ATTACHMENT0);
      attach(depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
      available = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, resolved);
      gl.bindRenderbuffer(gl.RENDERBUFFER, strip);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, width, rows);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, strip);
      available = available && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    }
    if (available) {
      for (let y = 0; y < h; y += rows) {
        const n = Math.min(rows, h - y);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        draw(false, w, h, y, frame, true);
        // A multisample resolve requires identical formats and coordinates.
        // Resolve locally first, then position the result on the opaque canvas.
        gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved);
        gl.blitFramebuffer(0, 0, w, n, 0, 0, w, n, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, resolved);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target);
        gl.blitFramebuffer(0, 0, w, n, 0, y, w, y + n, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return available;
  }

  function dispose() {
    gl.deleteFramebuffer(resolved);
    gl.deleteRenderbuffer(strip);
    gl.deleteFramebuffer(frame);
    gl.deleteRenderbuffer(color);
    gl.deleteRenderbuffer(depth);
  }
  return { paint, dispose, bandHeight };
}

// The template keeps this small album off the main visit's network path.
// A classic script also works from disk and inside a private Studio preview.
function foyerStudies(gl, program, redraw) {
  const target=gl.TEXTURE_2D_ARRAY, tex=gl.createTexture();
  // Gear uses a 2D label map on unit 14 in its own program. The array
  // binding is independent and needs no extra unit on 16-sampler devices.
  function bind() {
    gl.activeTexture(gl.TEXTURE0+14);
    gl.bindTexture(target,tex);
  }
  bind();
  gl.uniform1i(gl.getUniformLocation(program,'studies'),14);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage3D(target,0,gl.R8,1,1,1,0,gl.RED,gl.UNSIGNED_BYTE,null);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  if(aniso)gl.texParameterf(target,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const w=560,h=840,ratios=new Float32Array(15);
  const ratioUniform=gl.getUniformLocation(program,'studyRatio[0]');
  let wanted=[], loading=false, disposed=false, retry=0, allocated=false;
  const next=()=>wanted.find(i=>!ratios[i]);
  async function upload() {
    if (!window.foyerPhotos) {
      const tag=$('foyerAlbum').content.querySelector('script');
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=tag.getAttribute('src');
        script.onload=()=>{script.remove();resolve();};
        script.onerror=()=>{script.remove();reject(Error('Foyer photos unavailable'));};
        document.head.append(script);
      });
    }
    if (disposed || gl.isContextLost() || next()===undefined) return;
    // One channel per texel, separate mipmaps per frame. Decode sequentially
    // so phones need only one temporary photo and a reusable drawing surface.
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const pixels=new Uint8Array(w*h);
    let dirty=false;
    try {
      // A turn can change the queue even while decode() is pending.
      for (let i=next();i!==undefined;i=next()) {
        const photo=new Image();
        photo.src=window.foyerPhotos[i];
        await photo.decode();
        if (disposed || gl.isContextLost()) return;
        if (!wanted.includes(i)) continue;
        ctx.drawImage(photo,0,0,w,h);
        const {data}=ctx.getImageData(0,0,w,h);
        for (let j=0;j<pixels.length;j++) pixels[j]=data[j*4];
        bind();
        if (!allocated) {
          gl.texImage3D(target,0,gl.R8,w,h,ratios.length,0,gl.RED,gl.UNSIGNED_BYTE,null);
          gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          allocated=true;
        }
        gl.texSubImage3D(target,0,0,0,i,w,h,1,gl.RED,gl.UNSIGNED_BYTE,pixels);
        ratios[i]=photo.naturalWidth/photo.naturalHeight;
        dirty=true;
      }
    } finally {
      canvas.width=canvas.height=1;
      if (dirty && !disposed && !gl.isContextLost()) {
        bind();
        gl.generateMipmap(target);
        gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.uniform1fv(ratioUniform,ratios);
        redraw();
      }
    }
  }
  return {
    update(v,frames,reflect){
      // The salon faces into the foyer. Its back cannot be seen from the hall.
      wanted=[];
      if (v) for (const g of frames) {
        if (!ratios[g.slot] && v.z>g.z && (v.visible(g) || (reflect && v.visible(g,-1)))) wanted.push(g.slot);
      }
      if(loading || !wanted.length || performance.now()<retry)return;
      loading=true;
      upload().catch(()=>{retry=performance.now()+5000;}).finally(()=>{loading=false;});
    },
    dispose(){disposed=true;gl.deleteTexture(tex);}
  };
}

// Use the same pause as the wall photographs. Run at most one job between
// frames and check again after yielding. A drag can start after a decode.
function foyerPreparation(quiet) {
  const jobs=[];
  let pending=null;
  function run(){
    pending=null;
    if(!jobs.length || !quiet())return;
    jobs.shift()();
    if(jobs.length)schedule();
  }
  function update(){
    if(!jobs.length || pending!==null || !quiet())return;
    pending=window.requestIdleCallback ? requestIdleCallback(run,{timeout:150}) : setTimeout(run,20);
  }
  function dispose(){
    if(pending!==null){
      if(window.requestIdleCallback)cancelIdleCallback(pending);
      else clearTimeout(pending);
    }
    jobs.length=0;
  }
  return {add(job){jobs.push(job);},update,dispose};
}

// One print seen through a second, directional layer of silver ink.
// Source frame coordinates below are in a 1050 × 700 view of Bixby at Dusk.
function bixbyPrint(gl,program,redraw,prep) {
  const target=gl.TEXTURE_2D_ARRAY, width=Math.min(2100,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const tile=previews.tiles[foyer.bixby.print];
  function bindGlass(tex) {
    gl.activeTexture(gl.TEXTURE0+15);
    gl.bindTexture(target,tex);
  }
  function allocate(w,h){
    const tex=gl.createTexture();
    bindGlass(tex);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage3D(target,0,gl.RGBA8,w,h,2,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    return tex;
  }
  let prints=allocate(1,1), staging=null, started=false, disposed=false;
  gl.uniform1i(gl.getUniformLocation(program,'bixby'),15);
  gl.uniform4f(gl.getUniformLocation(program,'bixbyTile'),
    (tile[0]+.5)/previews.width,(tile[1]+.5)/previews.height,
    (tile[2]-1)/previews.width,(tile[3]-1)/previews.height);

  function preview(){
    if(!sheet.naturalWidth)return;
    compose(sheet,tile,Math.min(tile[2],width),false);
  }
  async function load(){
    if(started || disposed)return;
    started=true;
    let pic=new Image();
    try {
      pic.src=await window.MuseumArt.url(foyer.bixby.print);
      await pic.decode();
    } catch {
      // The wall atlas has the same frame if full detail is unavailable.
      if(!sheet.naturalWidth){started=false;return;}
      pic=sheet;
    }
    if(disposed || gl.isContextLost())return;
    prep.add(()=>compose(pic,pic===sheet?tile:[],width,true));
    schedule();
  }
  function compose(pic,tile,w,split){
    const cv=document.createElement('canvas');
    cv.width=w;
    cv.height=Math.round(w*300/1050);
    const ctx=cv.getContext('2d');
    staging=allocate(cv.width,cv.height);
    const addPrint=layer=>gl.texSubImage3D(target,0,0,0,layer,cv.width,cv.height,1,gl.RGBA,gl.UNSIGNED_BYTE,cv);
    ctx.scale(cv.width/1050,cv.height/300);
    ctx.translate(0,-153);
    ctx.drawImage(pic,...tile,0,0,1050,700);
    addPrint(0);

    function finish(){
      bindGlass(staging);
      drawTrace(ctx,pic,tile);
      addPrint(1);
      gl.generateMipmap(target);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.deleteTexture(prints);
      prints=staging;
      staging=null;
      cv.width=cv.height=1;
      redraw();
    }
    // Both passes keep sampling the completed preview between uploads.
    if(split){
      bindGlass(prints);
      prep.add(finish);
    }else finish();
  }
  function drawTrace(ctx,pic,tile){
    // The coastline stays registered across the two views. Only the sensor
    // carries the full uncropped photograph into the second view.
    const g=ctx.createLinearGradient(40,140,760,515);
    g.addColorStop(0,'#38353b');g.addColorStop(.42,'#1c232b');g.addColorStop(1,'#10171c');
    ctx.clearRect(0,153,1050,300);
    ctx.lineCap='round';ctx.lineJoin='round';
    function line(d,c,w){
      ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(new Path2D(d));
    }
    const sky=ctx.createLinearGradient(0,198,0,284);
    sky.addColorStop(0,'rgba(247,141,108,0)');sky.addColorStop(.7,'rgba(247,141,108,.18)');sky.addColorStop(.73,'rgba(247,141,108,.02)');sky.addColorStop(1,'rgba(247,141,108,0)');
    ctx.fillStyle=sky;ctx.fillRect(0,190,415,102);
    line('M0 256H420','rgba(255,186,142,.92)',1.6);
    line('M0 287H212 M7 291H88 M0 339H100 M99 346H149 M39 385H209 M2 408H187 M22 438H110 M78 416H127','rgba(220,225,219,.28)',.9);
    line('M0 325L90 324 94 316 110 310 129 317 141 324 194 323 M89 328H160','rgba(235,223,198,.52)',1.1);
    line('M156 352L186 345 203 328 212 308 231 295 257 281 296 277 318 267 344 263 357 273 394 270 426 267 441 257 460 259 490 255 519 245 556 227 595 201 647 166 689 157 740 166 784 182 862 193 899 182 944 175 1010 163 1050 166','rgba(238,222,191,.89)',1.62);
    line('M155 352L185 350 211 359 245 366 289 362 314 378 358 383 369 380 392 388 438 388 453 403 493 414 538 410 566 397','rgba(202,226,229,.8)',1.4);
    line('M146 360L188 357 218 367 262 372 292 370 335 389M375 392L447 408 458 418 414 436 397 455 M461 414Q485 425 420 455 M442 431L386 449 M501 261L614 264 791 283 865 295 902 315 Q941 339 977 465','rgba(180,201,199,.44)',1.2);
    line('M288 362L306 332 323 319 337 291 357 273M391 386L415 346 421 335 425 296 442 259M435 385L445 352 457 353 476 310 471 294 492 255M254 359L256 329 289 305 316 271','rgba(200,215,208,.24)',1);
    line('M922 306Q943 314 949 337T987 453 M938 326Q953 351 964 381L1008 453 M541 263L606 265','rgba(247,186,134,.76)',1.5);
    ctx.globalCompositeOperation='destination-over';
    ctx.fillStyle=g;ctx.fillRect(0,153,1050,300);
    ctx.globalCompositeOperation='source-over';
    // The last 30% of the preview slider fades the contour to charcoal.
    // Bake that endpoint once, keeping the R5 and sensor at full brightness.
    const t=(foyer.bixby.fade-.7)/.3;
    ctx.globalAlpha=t*t*(3-2*t);
    ctx.fillStyle='#080a0c';ctx.fillRect(0,153,1050,300);
    ctx.globalAlpha=1;
    ctx.translate(728,310);
    ctx.scale(.608,.608);ctx.translate(-376,-232);
    window.drawFoyerBody(ctx);
    ctx.drawImage(pic,...tile,301.5,181.6,149,99);
  }
  return {preview,load,dispose(){
    disposed=true;
    gl.deleteTexture(prints);
    if(staging)gl.deleteTexture(staging);
  }};
}

// The local solar angle advances in the original direction. Keep daylight
// separate from the angle so other galleries can share the same clock.
function gallerySun(hour) {
  const angle=(hour-12)*Math.PI/12, altitude=Math.cos(angle);
  return [Math.sin(angle),altitude,hour>6 && hour<18 ? altitude : 0];
}

function makeInterior() {
  const canvas = view;
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: true
  });
  if (!gl) {
    $('renderSettings').hidden = true;
    const note = document.createElement('p');
    note.textContent = 'Open the walkthrough in a browser with WebGL 2 enabled.';
    note.style.cssText = 'margin:20vh 20px;text-align:center';
    view.replaceWith(note);
    return ()=>{};
  }
  const touchDevice = navigator.maxTouchPoints > 0;
  const touchScreen = matchMedia('(pointer: coarse)').matches || touchDevice && innerWidth < 900;
  const mobileGPU = touchScreen || navigator.deviceMemory <= 2;
  const { program, u } = createProgram(gl);
  const model = architecture();
  const hallFloor=model.faces.find(q=>q.type===7 && q.bake>0);
  gl.uniform2f(gl.getUniformLocation(program,'goldOrigin'),hallFloor.x+.5,hallFloor.y+.5);
  const { bind, texture, neutral, sensor, ready, dispose } = loadMaterials(gl, changedWallLights(model.faces), hallFloor);
  gl.uniform4fv(gl.getUniformLocation(program,'wallSensor'),sensor);
  blockers.length = 0;
  overlayBlockers.length = 0;
  jambs.length = 0;
  jambView = null;
  for (const q of model.faces){
    if (q.type===4 && q.tri) jambs.push(q);
    if ((q.type === 1 || q.type === 2 || q.type === 17 || q.occludes) && q.d[1] < 0) {
      blockers.push(q);
      overlayBlockers.push(q);
    } else if ((q.type === 25 || q.type === 27) && q.d[1] < -500) {
      // Include the tall doorway trim without adding its slats to every picking ray.
      overlayBlockers.push(q);
    }
  }
  uploadSigns(gl, texture, model);
  const scene = uploadGeometry(gl, model);
  const prints = adaptivePrints(gl, texture, mobileGPU);
  const still = stillRenderer(gl, mobileGPU);
  const sails=sculptureGeometry(gl,program,bind,still.bandHeight);
  const glow=!mobileGPU && window.bloomPass ? window.bloomPass(gl) : null;
  // Keep direct arrivals synchronous and share the same cache with idle work.
  let gear;
  const exhibits=()=>gear??=window.createFoyerGear(gl,program,texture,schedule);
  // Include raised lettering and switches, but not the much wider plinths.
  const gearBounds=foyer.displays.map(d=>{
    const [rx,rz]=d.model==='r5'?[51,32]:d.model==='rf70'?[30,30]:[38,38];
    return {display:d,x:d.x,z:d.z,y:d.top+d.height*d.scale/2,rx,rz,ry:d.height*d.scale/2+1};
  });
  let polished = false, waveTimer = 0, hourTimer = 0;
  function nextHour(now) {
    clearTimeout(hourTimer);
    const elapsed=(now.getMinutes()*60+now.getSeconds())*1000+now.getMilliseconds();
    hourTimer=setTimeout(()=>{hourTimer=0; schedule();},3600000-elapsed);
  }
  const invalidateView = () => { lastView = null; schedule(); };
  reducedMotion.addEventListener('change', invalidateView);
  motionEffects.addEventListener('change', invalidateView);
  model.faces.length = 0;
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.CULL_FACE);
  gl.clearColor(.25, .20, .165, 1);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const water = gl.createFramebuffer(), depthBuf = gl.createRenderbuffer();
  const reflection = texture(6);
  let rw = 0, rhPixels = 0, lastView = null;
  const studies=foyerStudies(gl,program,invalidateView);
  const quiet=()=>!navigation.looking && !turned && !entrance && !inspector.current &&
    lastView && (prints.quiet || (guide.open && !document.hidden && !visit.active)) && !gl.isContextLost();
  const prep=foyerPreparation(quiet);
  const glass=bixbyPrint(gl,program,()=>{if(lastView?.bixby)invalidateView();},prep);
  prep.add(glass.preview);
  // Resolve uniforms and upload compact models one at a time after
  // the first stop. Direct arrivals can also use them immediately.
  prep.add(()=>exhibits().prepareProgram());
  let firstView=true;
  function queueModel(display){
    prep.add(()=>exhibits().prepare(display));
    schedule();
  }
  const quality = $('quality'), resolution = $('resolution');
  const bufferLimit = Math.min(8192, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const limits = mobileGPU ? {
    auto: 2500000,
    high: 3700000,
    light: 2400000
  } : {
    auto: 8400000,
    high: 12400000,
    light: 2400000
  };
  quality.onchange = ()=>{
    lastView = null;
    sizeBuffers();
    schedule();
  };

  function sizeBuffers() {
    const mode = quality.value || 'auto';
    const native = Math.min(devicePixelRatio || 1, mobileGPU ? 3 : 2.5);
    const target = mode === 'light' ? 1 : Math.max(mode === 'high' ? 2.5 : 1.5, native);
    const pixelLimit = Math.sqrt(limits[mode] / (innerWidth * innerHeight));
    const ratio = Math.min(target, pixelLimit, bufferLimit / Math.max(innerWidth, innerHeight));
    const w = Math.max(1, Math.round(innerWidth * ratio));
    const h = Math.max(1, Math.round(innerHeight * ratio));
    if (canvas.width === w && canvas.height === h && rw) return;
    lastView = null;
    canvas.width = w;
    canvas.height = h;
    resolution.textContent = w + ' × ' + h + ' px';
    const baseScale = Math.min(.48, 660 / Math.max(w, h));
    const f = mobileGPU ? Math.min(baseScale, 432 / Math.max(w, h)) : baseScale;
    gl.uniform1f(u.reflectionBias, Math.log2(f / baseScale));
    rw = Math.max(32, Math.round(w * f));
    rhPixels = Math.max(32, Math.round(h * f));
    bind(6, reflection);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rw, rhPixels, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, water);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, reflection, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuf);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, rw, rhPixels);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuf);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) throw Error('Reflection surface unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  sizeBuffers();
  function drawRange(first, end) {
    if (end > first) gl.drawElements(gl.TRIANGLES, end - first, gl.UNSIGNED_INT, first * Uint32Array.BYTES_PER_ELEMENT);
  }

  function render(eyeHeight) {
    if (!ready() || document.hidden) return;
    if(firstView){
      firstView=false;
      // Wait for each worker result before queuing its upload. A slow
      // worker must not cause the idle task to rebuild the same model.
      if(!guide.open || !exhibits().build(foyer.displays,queueModel)){
        for(const display of foyer.displays)queueModel(display);
      }
    }
    sizeBuffers();
    if (inspector.current) {
      if (lastView) studies.update(null);
      clearTimeout(waveTimer);
      lastView=null;
      const detail=exhibits();
      const drawObject=(_,w,h,row=0)=>{
        gl.viewport(0,-row,w,h);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.CULL_FACE);
        detail.inspect(inspector.current,w,h);
        gl.enable(gl.CULL_FACE);
      };
      if (inspector.current.moving || !still.paint(drawObject,canvas.width,canvas.height)) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        drawObject(false,canvas.width,canvas.height);
      }
      return;
    }
    const now = performance.now(), t = visit.progress;
    let F = focalLength(), heading = yaw, tilt = pitch;
    if (t > 0) {
      // Turn toward the actual surface first, then push through it. The
      // photographer's framing takes over as the ripple reaches the mat.
      const p = photos[visit.print];
      const dx = p.x + 20 * p.n[0] - x, dz = p.z + 20 * p.n[2] - z;
      const q = Math.min(1, t / .68), aim = q * q * (3 - 2 * q);
      heading += angleDelta(Math.atan2(dx, -dz) - yaw) * aim;
      tilt += (Math.atan2(p.y - eyeHeight, Math.hypot(dx,dz)) - tilt) * aim;
      // A portrait on a wide screen opens onto a wider world. Limit the
      // crop so the doorway doesn't appear to rush backwards on entry.
      const fit = innerHeight / (p.height - 42);
      const fill = Math.min(fit * 1.24, Math.max(fit, innerWidth / (p.width - 42)));
      const end = Math.max(F * 1.18, Math.hypot(dx, dz) * fill * 1.08);
      const push = t * t * (3 - 2 * t);
      F *= Math.pow(end / F, push);
    }
    const old = lastView;
    // A single wake-up at the boundary. A tab returning from sleep also
    // samples the real local clock before it can reuse a cached reflection.
    const local=new Date(), hour=local.getHours();
    const lightingChanged=!old || hour!==old.hour;
    if(!hourTimer || lightingChanged)nextHour(local);
    const changed = lightingChanged || x !== old.x || z !== old.z || eyeHeight !== old.height ||
      tilt !== old.pitch || heading !== old.yaw || F !== old.F ||
      innerWidth !== old.innerWidth || innerHeight !== old.innerHeight;
    if (changed) {
      const v = lastView = camera(F, eyeHeight, heading, tilt);
      v.hour=hour;
      v.pixels = F * canvas.width / innerWidth;
      v.halls = scene.halls.filter(g=>v.visible(g));
      v.reflect = scene.floor.slabs.some(g=>v.visible(g));
      studies.update(v,scene.studies,v.reflect);
      v.bixby=z<depth && (v.visible(foyer.bixby) || (v.reflect && v.visible(foyer.bixby,-1)));
      // Turning on the spot only changes the frustum. Passage sightlines
      // stay fixed until the visitor moves.
      const turning = old && x===old.x && z===old.z;
      v.gear = turning ? old.gear : gearBounds.filter(g=>throughDoors(g));
      v.portraits = turning ? old.portraits : foyer.portraits.filter(g=>throughDoors(g));
      if (t > 0) v.closePrints = [];
      else {
        const centered = hangings[pickPhoto({dx:v.s*v.cp, dy:v.sp, dz:-v.c*v.cp}, false)];
        v.closePrints = walls.update(v, prints, centered?.id);
        $('walkHint').hidden = !atDoor();
      }
      gl.uniform3f(u.eyePos,x,eyeHeight,z);
      gl.uniform3f(u.sunAngle,...gallerySun(hour));
      gl.uniform1f(u.lightPhase,motionEnabled()?(x+z)*.0009:0);
      const motion=motionEnabled()&&!reducedMotion.matches;
      v.dialTurn=motion ? .63*Math.tanh((z-(foyer.front+end)/2)/980) : 0;
      gl.uniform1f(u.dialTurn,v.dialTurn);
      gl.uniform1f(u.glassMotion,motion?1:0);
      gl.uniform4f(u.turn, v.s, v.c, v.sp, v.cp);
      gl.uniform2f(u.focal, 1 / v.w, 1 / v.h);
    }
    const v = lastView;
    const repaint = prints.update(v, changed, now);
    // Anticipate a turn at the door, but a distant sweep alone should
    // never fetch the full print or start an upload.
    const nearDoor=z>=bands[1]+thick && z<depth && x<2*left;
    if((v.bixby || (nearDoor && !navigator.connection?.saveData)) && quiet())glass.load();
    prep.update();
    // The wave clock wakes only for a visible, unoccluded moving print.
    // Leave the museum's idle multisample pass and cached reflections intact.
    const movingPrints = [];
    if (!viewer.open && !index.open && !guide.open) {
      for (const id of v.closePrints) {
        const slot = prints.cache.get(id);
        if (motionEnabled() && slot && now >= slot.readyAt) movingPrints.push(id);
      }
      // The atlas is already on the GPU even on an immediate placard click.
      if (t > 0) movingPrints.push(visit.print);
    }
    const animate = movingPrints.length > 0;
    clearTimeout(waveTimer);
    if (animate && !visit.active) waveTimer = setTimeout(schedule, 24);
    const finish = !animate && !changed && !repaint && prints.settled;
    if (!animate && !repaint && !changed && (!finish || polished)) return;
    gl.uniform3f(u.wave, 0, 0, 0);

    function drawPass(reflected, w, h, row = 0, dest = null, strip = false) {
      const rows = strip ? still.bandHeight(w, h) : h;
      const lens = rows < h ? camera(v.F, v.height, v.yaw, v.pitch,
        Math.max(0, row - 1) / h, Math.min(h, row + rows + 1) / h) : v;
      const mirror = reflected ? -1 : 1;
      gl.viewport(0, -row, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.frontFace(reflected ? gl.CW : gl.CCW);
      gl.uniform3f(u.pixel, 1 / w, 1 / h, row);
      gl.uniform1f(u.mirror, mirror);
      gl.uniform1f(u.blendDetail, 0);
      // Adjacent rooms and their previews share a draw. Cut a six-vertex
      // print out of the batch for cached detail or the crossing ripple.
      const halls = reflected ? scene.halls.filter(g=>v.visible(g, -1)) :
        lens === v ? v.halls : v.halls.filter(g=>lens.visible(g));
      let start = 0, end = 0;
      for (const hall of halls) {
        if (hall.first !== end) {
          drawRange(start, end);
          start = hall.first;
        }
        for (const section of hall.sections) {
          if (lens.visible(section, mirror)) continue;
          drawRange(start, section.first);
          start = section.first + section.count;
        }
        end = hall.first + hall.count;
        if (reflected || (!prints.cache.size && !t)) continue;
        for (const g of hall.prints) {
          const slot = prints.cache.get(g.p.id);
          const crossing = t > 0 && visit.print === g.p.id;
          if ((!slot && !crossing) || !lens.visible(g)) continue;
          const [nx, , nz] = g.p.n;
          if ((x - g.x) * nx + (z - g.z) * nz <= 0) continue;
          drawRange(start, g.first);
          if (slot) {
            const blend = prints.blend(slot, now);
            bind(1, slot.tex);
            if (slot.prior) bind(8, slot.prior);
            gl.uniform1f(u.blendDetail, slot.prior ? -blend : blend);
          }
          const ripple = animate && movingPrints.includes(g.p.id);
          if (ripple) {
            const [, , tw, th] = previews.tiles[g.p.id];
            gl.uniform2f(u.tileSpan, (tw - 1) / previews.width, (th - 1) / previews.height);
            const idle = slot ? (now - slot.readyAt) / 450 : 0;
            const strength = Math.min(1, Math.max(idle, crossing ? t * 8 : 0));
            gl.uniform3f(u.wave, now / 1000, strength, crossing ? t : 0);
          }
          drawRange(g.first, g.first + g.count);
          if (ripple) {
            gl.uniform3f(u.wave, 0, 0, 0);
          }
          gl.uniform1f(u.blendDetail, 0);
          start = g.first + g.count;
        }
      }
      drawRange(start, end);
      gl.disable(gl.CULL_FACE);
      const visible=v.gear.filter(g=>lens.visible(g,mirror)).map(g=>g.display);
      if (visible.length) exhibits().draw(v,mirror,visible,false,finish);
      for (const portrait of v.portraits) {
        if(!lens.visible(portrait,mirror))continue;
        const d=portrait.display, angle=d.side*v.dialTurn+(d.model==='r5'?-.16:.20);
        exhibits().draw(v,mirror,[d],false,finish,{...portrait,angle});
      }
      gl.enable(gl.CULL_FACE);
      if (!reflected) drawRange(scene.floor.first, scene.floor.first + scene.floor.count);
      sails.draw(lens,mirror,w,h,row,dest,strip);
      if (reflected) return;
      // Lettering is the last pass. Transparent texels blend without writing depth,
      // so the opaque walls and photographs can use early depth rejection.
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      for (const hall of halls) drawRange(hall.text.first, hall.text.first + hall.text.count);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }

    // Refresh the mirror and main pass with the same camera and local hour.
    if (changed && v.reflect) {
      bind(6, neutral);
      gl.bindFramebuffer(gl.FRAMEBUFFER, water);
      drawPass(true, rw, rhPixels);
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      bind(6, reflection);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    // Keep all screen pixels in motion. Only resolve extra edge samples once,
    // after both the camera and any incoming photographs have settled.
    polished = finish;
    const dest=quality.value!=='light'&&canvas.width*canvas.height<=5800000?glow?.begin(canvas.width,canvas.height):null;
    const resolved=finish&&still.paint(drawPass,canvas.width,canvas.height,dest||null);
    if(!resolved){gl.bindFramebuffer(gl.FRAMEBUFFER,dest||null); drawPass(false,canvas.width,canvas.height,0,dest||null);}
    if(dest)glow.end(program);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH]);
    if ((repaint || lightingChanged) && prints.settled) schedule();
  }
  render.ready = ready;
  render.resume = invalidateView;
  render.dispose = ()=>{
    clearTimeout(hourTimer);
    clearTimeout(waveTimer);
    motionEffects.removeEventListener('change', invalidateView);
    reducedMotion.removeEventListener('change', invalidateView);
    prep.dispose();
    gear?.dispose();
    studies.dispose();
    glass.dispose();
    glow?.dispose();
    sails.dispose();
    still.dispose();
    prints.dispose();
    dispose();
  };
  return render;
}
const asset = id => window.galleryMaterials[id];
const sheet = new Image();
sheet.src = asset('atlas');
let render = makeInterior();
view.addEventListener('webglcontextlost', (event)=>{
  event.preventDefault();
  guests.stop();
  render.dispose();
  render = ()=>{};
});
view.addEventListener('webglcontextrestored', ()=>{
  render = makeInterior();
  schedule();
});

function draw(eyeHeight) {
  map();
  render(eyeHeight);
}
window.onresize = ()=>{
  if (mappedAction === 'In Passing' && !visit.active && !route.length) x = roomStart();
  if (entrance?.start) aimGuideAtHelp();
  schedule();
};
document.onvisibilitychange = ()=>{
  if (document.hidden) stopInput();
  else (render.resume ?? schedule)();
};
// The welcome screen and the help button share one dialog and one speed slider.
const guide = $('guide'), index = $('index'), viewer = $('viewer');
const big = $('big'), stage = $('stage');
let current = 0, playing = false, slideTimer = 0;

function describeControls(touch) {
  $('keyboardGuide').hidden = $('resetGuide').hidden = $('sprintGuide').hidden = $('shortcuts').hidden = touch;
  $('touchGuide').hidden = $('touchTips').hidden = $('stickSetting').hidden = !touch;
  if (touch) describeTouch($('touchGuide'), joystickEnabled, guide.classList.contains('cover'));
  $('stickToggle').hidden = !touch;
  $('stickSetting').textContent = joystickEnabled ? 'Joystick on' : 'Joystick off';
  $('walkGesture').textContent = joystickEnabled ? 'Slide on the left' : 'Double-tap the floor';
  $('lookGesture').textContent = joystickEnabled ? 'Drag on the right' : 'Drag anywhere';
  for (const id of ['stickSetting', 'stickToggle'])$(id).setAttribute('aria-pressed', String(joystickEnabled));
  $('touchFloor').hidden = !touch;
  const action = touch ? 'Tap' : 'Click';
  const approachHint = action + ' any photo from any distance to glide up to it. ';
  $('photoGesture').textContent = touch && joystickEnabled
    ? 'Tap a photo to approach. Once close, tap it on the right half of the screen to open the slideshow.'
    : approachHint + action + ' it again to open the slideshow.';
}

// Request fullscreen in the tap handler, while the browser still grants
// user activation. Never wait for a permission result to start the visit.
const screenRoot = document.documentElement;
const standalone = () => navigator.standalone ||
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const inFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const supportsFullscreen = () => !!(
  (screenRoot.requestFullscreen && document.fullscreenEnabled !== false) ||
  (screenRoot.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false)
);
let useScroll = false;
// The black side gutters belong to the browser. Point to one from
// inside the page, leaving all canvas gestures and taps untouched.
const edgeTip = $('edgeTip');
const edgePhone = /iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 0 && /Macintosh/.test(navigator.userAgent) &&
    Math.min(screen.width, screen.height) <= 500);
let tipHeight = 0, leftArrival = false, edgeTimer;
function hideEdgeTip() {
  clearTimeout(edgeTimer);
  edgeTip.hidden = true;
}
function updateEdgeTip(reminder = false) {
  if (!edgePhone || standalone() || inFullscreen() || guide.open || index.open ||
      viewer.open || visit.active || document.hidden || innerHeight >= innerWidth) {
    hideEdgeTip();
    return;
  }
  // Safari can report the page dimensions as the screen dimensions. Always
  // offer the first tip, then watch the usable height grow as the bars recede.
  const height = window.visualViewport?.height || innerHeight;
  if (tipHeight && height >= tipHeight + 32) {
    hideEdgeTip();
    return;
  }
  if (tipHeight && !reminder) return;
  tipHeight = height;
  edgeTip.hidden = false;
  clearTimeout(edgeTimer);
  edgeTimer = setTimeout(hideEdgeTip, 5000);
}
if (edgePhone) {
  // Do not dismiss on pointerdown: visitors often start walking immediately.
  const checkViewport = () => updateEdgeTip();
  window.addEventListener('resize', checkViewport);
  window.visualViewport?.addEventListener('resize', checkViewport);
}
function updateScreenControl() {
  const full = inFullscreen();
  $('screenMode').hidden = !primaryTouch() || (!full && (standalone() || !supportsFullscreen()));
  $('screenMode').textContent = full ? 'Exit full screen' : 'Enter full screen';
  $('toolbarHint').hidden = !useScroll || full;
  if (edgePhone) $('toolbarHint').textContent = 'In landscape, swipe up on the black strip beside the gallery to hide browser tabs.';
}
function makeScrollRoom() {
  if (!useScroll || inFullscreen() || standalone() || guide.open || index.open || viewer.open || visit.active) return;
  // Only the document moves. The 3D view and controls stay fixed. Some
  // browsers collapse their bars only on a real pan over the pace label.
  document.body.classList.add('scrollRoom');
  requestAnimationFrame(() => {
    if (!guide.open && !inFullscreen() && scrollY < 1) window.scrollTo(0, 80);
  });
}
function fallbackScreen() {
  if (inFullscreen() || standalone()) return;
  useScroll = true;
  updateScreenControl();
  makeScrollRoom();
}
function enterScreen() {
  if (inFullscreen() || standalone() || window.top !== window) return;
  if (!supportsFullscreen()) return fallbackScreen();
  try {
    const result = screenRoot.requestFullscreen && document.fullscreenEnabled !== false
      ? screenRoot.requestFullscreen({navigationUI: 'hide'})
      : screenRoot.webkitRequestFullscreen();
    result?.catch(fallbackScreen);
  } catch { fallbackScreen(); }
}
function screenChanged() {
  if (inFullscreen()) {
    useScroll = false;
    document.body.classList.remove('scrollRoom');
    hideEdgeTip();
  }
  updateScreenControl();
  schedule();
}
document.addEventListener('fullscreenchange', screenChanged);
document.addEventListener('webkitfullscreenchange', screenChanged);
document.addEventListener('webkitfullscreenerror', fallbackScreen);
$('screenMode').onclick = async () => {
  if (!inFullscreen()) {
    enterScreen();
    guide.close();
    return;
  }
  try {
    await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } catch { updateScreenControl(); }
};

function showGuide(welcome = false, touch = primaryTouch()) {
  stopInput();
  if (!guidePhoto) prepareGuidePhoto();
  guide.classList.toggle('cover', welcome);
  $('closeGuide').setAttribute('aria-label', 'Close guide');
  $('moreGuide').querySelector('summary').textContent = welcome ? 'More tips' : 'More controls';
  describeControls(touch);
  $('moreGuide').open = false;
  $('guideWalks').hidden=welcome;
  guide.classList.toggle('welcome', welcome);
  updateScreenControl();
  $('guideAction').textContent = welcome ? 'Enter gallery' : 'Resume visit';
  $('guidePace').hidden = welcome;
  $('guidePace').parentElement.hidden = welcome && $('stickSetting').hidden;
  if (!welcome) $('guidePace').append($('pace'));
  guide.showModal();
  guide.scrollTop = 0;
}
$('help').onclick = (e)=>showGuide(false, e.pointerType === 'touch' || primaryTouch());
// Anchor the shrinking splash to the actual button, including safe-area insets.
// The fixed dialog's layout offsets stay stable as its transform animates.
function aimGuideAtHelp() {
  const button = $('help').getBoundingClientRect();
  const x = button.left + button.width / 2 - guide.offsetLeft;
  const y = button.top + button.height / 2 - guide.offsetTop;
  guide.style.transformOrigin = x + 'px ' + y + 'px';
}

// The opening dolly approaches the doorway from the hall. Help never moves the camera.
function finishEntrance() {
  if (!entrance) return;
  x = entrance.endX;
  pitch = entrance.endPitch;
  entrance = null;
  guide.classList.remove('entering');
  guide.style.transformOrigin = '';
  document.body.classList.remove('arriving');
  schedule();
}

function stepEntrance(now) {
  if (!guide.open || !motionEnabled()) {
    finishEntrance();
    if (guide.open) guide.close();
    return;
  }
  if (!entrance.start) {
    if (render.ready && !render.ready()) return;
    entrance.start = now;
    aimGuideAtHelp();
    guide.classList.add('entering');
    document.body.classList.add('arriving');
  }
  const t = Math.min(1, (now - entrance.start) / 1650);
  // Accelerate through the reveal and round off the last 165 ms.
  const remaining = t < .9 ? 1 - t * t / .9 : 10 * (1 - t) ** 2;
  x = entrance.endX - 360 * remaining;
  entrance.zoom = 1 - .19 * remaining;
  // The opening view takes in the ceiling before settling on the doorway.
  const reveal = Math.min(1, Math.max(0, (innerWidth / innerHeight - .84) / .78));
  const pan = Math.min(1, Math.max(0, (t - .28) / .72));
  pitch = entrance.endPitch + .34 * reveal * (1 - pan*pan*(3-2*pan));
  if (t < 1) schedule();
  else {
    finishEntrance();
    guide.close();
  }
}
$('showControls').onclick = () => {
  guide.classList.remove('cover');
  describeControls(!$('touchGuide').hidden);
  $('closeGuide').setAttribute('aria-label', 'Back to welcome');
  guide.scrollTop = 0;
  $('closeGuide').focus({preventScroll:true});
};
$('closeGuide').onclick = () => {
  if (guide.classList.contains('welcome') && !guide.classList.contains('cover')) {
    guide.classList.add('cover');
    $('moreGuide').open = false;
    describeControls(!$('touchGuide').hidden);
    guide.scrollTop = 0;
    $('showControls').focus({preventScroll:true});
  } else guide.close();
};
$('done').onclick = (e)=>{
  if (guide.classList.contains('welcome') && (primaryTouch() || e.pointerType === 'touch')) enterScreen();
  if (!guide.classList.contains('welcome') || !motionEnabled() || !render.ready) {
    guide.close();
    return;
  }
  if (!entrance) entrance = { start: 0, zoom: 1, endX: x, endPitch: pitch };
  schedule();
};
guide.onclose = ()=>{
  finishEntrance();
  if (!guide.open) walkControls.append($('pace'));
  // Some WebKit builds expose a fullscreen method but never emit a result.
  if (edgePhone && !inFullscreen() && !standalone()) {
    useScroll = true;
    updateEdgeTip();
  }
  makeScrollRoom();
  schedule();
};
$('moreGuide').ontoggle = ()=>{
  if (guide.open && $('moreGuide').open) guide.scrollTop = guide.scrollHeight;
};
$('stickSetting').onclick = $('stickToggle').onclick = ()=>{
  stopInput();
  joystickEnabled = !joystickEnabled;
  describeControls(true);
};
// Choose once per document. Skip the download on direct arrivals until help opens.
let guidePhoto;
function prepareGuidePhoto() {
  const excluded = new Set(window.museumCollection.splashExcluded);
  const pool = photos.filter(p => !excluded.has(p.id + 1));
  guidePhoto = pool[Math.floor(Math.random() * pool.length)] || photos[0];
  const { id, title } = guidePhoto;
  const image = $('guidePrint'), [width, height] = displaySizes[id];
  guide.classList.toggle('widePrint', width > height);
  image.width = width;
  image.height = height;
  image.alt = title;
  $('plateName').textContent = title;
  $('plateRoom').textContent = roomName(guidePhoto);

  // The wall sheet may still be decoding. Never paint it over a finished print.
  let sharp = false;
  function preview() {
    if (sharp) return;
    const [x,y,w,h] = previews.tiles[id];
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(sheet,x,y,w,h,0,0,w,h);
    image.src = canvas.toDataURL();
  }
  if (sheet.naturalWidth) preview();
  else sheet.addEventListener('load', preview, {once:true});
  if (navigator.connection?.saveData) return;
  MuseumArt.url(id).then(url => {
    sharp = true;
    image.onerror = () => {
      image.onerror = null;
      sharp = false;
      if (sheet.naturalWidth) preview();
    };
    image.src = url;
  }).catch(() => { /* keep the same photograph from the wall sheet */ });
}

// The index only needs small thumbnails. Read the same sheet used on the walls.
const number = (i)=>String(i + 1).padStart(2, '0');

function thumbnail(p, longEdge = 202) {
  const canvas = document.createElement('canvas');
  canvas.className = 'thumb';
  canvas.dataset.print = p.id + 1;
  const width = p.width - 42, height = p.height - 42;
  const scale = longEdge / Math.max(width, height);
  const w = canvas.width = Math.round(width * scale);
  const h = canvas.height = Math.round(height * scale);
  const paint = ()=>canvas.getContext('2d').drawImage(sheet, ...previews.tiles[p.id], 0, 0, w, h);
  if (sheet.naturalWidth) paint();
  else sheet.addEventListener('load', paint, {
    once: true
  });
  return canvas;
}

function buildList() {
  const list = $('list');
  if (list.firstElementChild) return;
  function approachWalk(p) {
    index.close();
    if (interactive.prints.includes(p)) {
      if (inGallery()) approach(p.slot, true);
      else {visitGallery();approach(p.slot,true);}
    } else {
      // Start at the entrance of the print's own room, even from another hall.
      if (p.row === 4) {
        stopInput();
        walkOverview = false;
        x = interactive.arrival.x;
        z = interactive.arrival.z;
      } else mapRoom(p.row, true);
      yaw = Math.atan2(p.x - x, z - p.z);
      approach(p.slot, true);
    }
    view.focus({preventScroll:true});
  }
  // Keep the featured print above the side bays and other main-wall walks.
  const title = window.exhibits.find(item => item.featured)?.photo;
  const featured = mainSequence.find(p => p.title === title);
  if (featured) {
    const button = $('featuredWalk');
    button.prepend(thumbnail(featured, 304));
    button.querySelector('small').textContent = 'Featured walk · ' + roomName(featured);
    button.querySelector('strong').textContent = featured.title;
    button.hidden = false;
    button.onclick = () => approachWalk(featured);
  }
  const mainWalks = mainSequence.filter(p => p !== featured && walls.has(p.id));
  $('allWalks').textContent = 'All ' + window.exhibits.length + ' walks →';
  for (const p of [...interactive.prints, ...mainWalks]) {
    const tile = document.createElement('button');
    tile.setAttribute('aria-label', 'Approach ' + p.title + ' in ' + roomName(p));
    const title = document.createElement('span');
    title.textContent = p.title;
    tile.append(thumbnail(p, 360), title);
    tile.onclick = () => approachWalk(p);
    $('walkStrip').append(tile);
  }
  let last = -1;
  for (const p of mainSequence){
    if (p.row !== last) {
      const header = document.createElement('h3');
      header.textContent = roomName(p);
      list.append(header);
      last = p.row;
    }
    const row = document.createElement('button');
    row.className = 'entry';
    const ordinal = document.createElement('small');
    ordinal.textContent = number(p.id);
    const label = document.createElement('div');
    label.textContent = p.title;
    const wall = document.createElement('span');
    wall.textContent = p.wall === p.title ? 'Freestanding wall' : p.wall;
    label.append(wall);
    row.append(ordinal, thumbnail(p), label);
    row.onclick = ()=>showPhoto(p.id);
    list.append(row);
  }
}

function openList() {
  if (guide.open) guide.close();
  stopInput();
  buildList();
  index.showModal();
  index.scrollTop = 0;
}
$('guideIndex').onclick = $('openIndex').onclick = openList;
$('guideWalks').onclick = $('roomName').onclick = visitGallery;
$('openWalks').onclick = () => atDoor() ? returnToHall() : visitGallery();
$('exitIndex').onclick = ()=>index.close();
index.onclose = schedule;
$('slideshow').onclick = ()=>showPhoto(0, true);
// A closed viewer releases its large image. Leave the index at the selected row.
function zoomPhoto(zoom) {
  stage.classList.toggle('zoom', zoom);
  $('zoom').textContent = zoom ? 'Fit' : 'Actual size';
  stage.scrollLeft = zoom ? (stage.scrollWidth - stage.clientWidth) / 2 : 0;
  stage.scrollTop = zoom ? (stage.scrollHeight - stage.clientHeight) / 2 : 0;
}

function autoplay(on) {
  playing = on;
  clearTimeout(slideTimer);
  $('play').textContent = playing ? 'Pause' : 'Play';
  if (playing) slideTimer = setTimeout(()=>stepPhoto(1, true), 5000);
}

function showPhoto(id, play = false) {
  if (!viewer.open) {
    stopInput();
    viewer.showModal();
  }
  current = id;
  zoomPhoto(false);
  $('caption').textContent = photos[id].title;
  $('res').textContent = number(id) + ' / ' + photos.length;
  big.alt = photos[id].title;
  big.onload = ()=>{
    if (viewer.open && stage.classList.contains('zoom')) zoomPhoto(true);
  };
  const [, , w, h] = previews.tiles[id];
  const preview = thumbnail(photos[id], Math.max(w, h)).toDataURL();
  big.onerror = ()=>{
    big.onerror = null;
    big.src = preview;
  };
  // A fast swipe can beat the first download. Only the current print may
  // replace its preview, and a late request must never reopen a closed view.
  big.src = preview;
  loadPrint(id);
  autoplay(play);
  window.PortfolioActivity?.photo(id, play);
}

function loadPrint(id) {
  MuseumArt.url(id).then(url => {
    if (viewer.open && current === id) big.src = url;
  }).catch(() => { /* the preview stays available offline */ });
}

function stepPhoto(direction, play = false) {
  const at=routeOrder.findIndex(p=>p.id===current);
  showPhoto(routeOrder[(at+direction+routeOrder.length)%routeOrder.length].id, play);
}
$('left').onclick = ()=>stepPhoto(-1);
$('right').onclick = ()=>stepPhoto(1);
$('play').onclick = ()=>{
  zoomPhoto(false);
  autoplay(!playing);
};
$('back').onclick = ()=>viewer.close();
viewer.onclose = ()=>{
  autoplay(false);
  big.removeAttribute('src');
  schedule();
};
$('zoom').onclick = big.onclick = ()=>{
  autoplay(false);
  if (!stage.classList.contains('zoom')) window.PortfolioActivity?.zoom(current);
  if (big.src.startsWith('data:image/png')) loadPrint(current);
  zoomPhoto(!stage.classList.contains('zoom'));
};
let swipeStart = null;
big.onpointerdown = (e)=>{
  if (e.pointerType === 'touch' && !stage.classList.contains('zoom')) swipeStart = e;
};
big.onpointercancel = ()=>{
  swipeStart = null;
};
big.onpointerup = (e)=>{
  if (e.pointerId !== swipeStart?.pointerId) return;
  const dx = e.clientX - swipeStart.clientX;
  swipeStart = null;
  if (Math.abs(dx) > 52) stepPhoto(dx < 0 ? 1 : -1);
};

function shortcuts(e) {
  if (viewer.open) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepPhoto(e.key === 'ArrowRight' ? 1 : -1);
    }
    return true;
  }
  if (index.open) return true;
  if (e.key === '?') {
    e.preventDefault();
    if (guide.open) guide.close();
    else showGuide();
    return true;
  }
  if (guide.open) return true;
  if (e.target === speed && e.key.startsWith('Arrow')) return true;
  if (e.target?.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return true;
  if (e.key === 'Escape') {
    stopInput();
    return true;
  }
  if (e.key === 'Enter') {
    const ray=rayAt(innerWidth/2,innerHeight/2),display=pickGear(ray);
    if (display) { e.preventDefault(); inspectGear(display); return true; }
    const id = pickPhoto(ray);
    if (id >= 0) selectPhoto(id);
    return true;
  }
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return false;
  e.preventDefault();
  const step = e.key === 'ArrowRight' ? 1 : -1;
  const sequence = inGallery() ? interactive.tour : hallTour;
  const current = sequence.findIndex(p => p.slot === selectedPhoto);
  const start = current < 0 ? step === 1 ? -1 : 0 : current;
  if (sequence.length) approach(sequence[(start + step + sequence.length) % sequence.length].slot);
  return true;
}
// Room order follows the plan, then the foyer, Through the Frame, index,
// viewer and walks. Only nearby, unobstructed frames count as wall views.
window.PortfolioActivity?.museum(() => {
  if (visit.active) return visit.inside ? { walk: visit.print + 1 } : null;
  if (guide.open || entrance) return null;
  if (viewer.open) return { area: 6, read: playing ? 0 : current + 1 };
  if (index.open) return { area: 5 };
  const area = inGallery() ? 4 : Math.floor((z + thick / 2) / (run + thick));
  const p = hangings[pickPhoto(rayAt(innerWidth / 2, innerHeight / 2), false)];
  const frame = !inspector.current && p && Math.hypot(p.x - x, p.z - z) < 1800 ? p.id + 1 : 0;
  return { area, x, z, frame };
}, (target, clientX, clientY) => {
  // Last digit distinguishes the wall, viewer, index, welcome and walk.
  if (target === big) return (current + 1) * 10 + 1;
  if (target.dataset.print) return Number(target.dataset.print) * 10 + 2;
  if (target === $('guidePrint') && guidePhoto) return (guidePhoto.id + 1) * 10 + 3;
  if (target !== view) return;
  const ray=rayAt(clientX, clientY);
  if (pickGear(ray)) return;
  const p = hangings[pickPhoto(ray, false)];
  if (p) return (p.id + 1) * 10;
});

// A walk returns to its print. The foyer has an overview from the map
// landing and a view down the centre aisle towards the darkroom mural.
const arrival = walls.bySlug(new URLSearchParams(location.hash.slice(1)).get('walk'));
const darkroomView = location.hash === '#darkroom';
if (arrival || location.hash === '#foyer' || darkroomView) {
  describeControls(primaryTouch());
  updateScreenControl();
  if (arrival) landAtPrint(arrival.p);
  else if (darkroomView) {
    x = left;
    z = end - darkroomDistance();
    yaw = Math.PI;
    pitch = 0;
  } else mapRoom(3);
  view.focus({ preventScroll: true });
} else showGuide(true);
schedule();
})();
