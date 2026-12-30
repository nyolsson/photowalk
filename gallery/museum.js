(async () => {
'use strict';
// Direct links need the room geometry before choosing a landing position.
const linked = !!location.hash;
let graphics;
if (linked) graphics = await loadLinkedGallery();

// Linked visits skip the welcome screen. Keep the original request alive
// so a slow transfer can still land the visitor at the requested print.
async function loadLinkedGallery() {
  const delay = document.getElementById('linkDelay');
  const timer = setTimeout(() => {
    delay.oncancel = event => event.preventDefault();
    delay.querySelector('button').onclick = () => location.reload();
    delay.showModal();
  }, 15000);
  try {
    return await window.museumSplash.loadGallery();
  } finally {
    clearTimeout(timer);
    if (delay.open) delay.close();
  }
}

const { photoTitles, previews, displaySizes } = window.museumCollection;
const view = document.querySelector('#view'), plan = document.querySelector('#plan');
const $ = (id)=>document.getElementById(id);
// Three linked halls, the Keyhole chamber, the Study and The Moving City.
// One coordinate system drives the floor, the shelves, the map and movement.
const width = 9600, run = 4000, thick = 440, depth = 3 * run + 2 * thick, entry = depth + thick;
const partitionHeight = 795, eye = 330, door = 420, left = 1200, middleWidth = 6300, right = middleWidth - left;
const hallHeight = 1400, radius = 100;
// Keep the original lower rail for walk entrances and as a minimum clearance.
const frameBottom = galleryLighting.frameBottom;
const bands = [run, run * 2 + thick, depth];
const finishKit = {
  paints:['#384c62','#554454','#adcbc8'], plaster:'#51505a', stone:'#766d66', walk:'#5e4c67', metal:'#c5a576'
};
// The foyer floor, display footprints and their shadows share these dimensions.
const studyFront=entry+60, studyDepth=1680, studyMid=studyFront+studyDepth/2;
const foyer = {
  front:studyFront, back:studyFront+studyDepth, height:985, jambTop:740,
  sideLights:[315,studyDepth/2,studyDepth-315], track:240,
  trim: 48, lampOffset: 252,
  // Bixby at Dusk, print 53. The fade follows distance so visitors can stop or back up.
  bixby: {x:left,y:1156,z:depth-20,rx:631,ry:181,rz:6,print:52,
    fadeStart:1864.454,fadeEnd:1383.903,fade:.89},
  plaque: {x:left-790, y:365, z:depth-12, w:336, h:144},
  fold: {foot:376, outer:515, height:765, lip:entry+122, deep:entry-54},
  // Both tables face the centre aisle, midway between the doorway and mural.
  tables: [1,-1].map(side=>({
    x:left-side*440,z:studyMid,side,rx:136,rz:270,top:184,leg:230
  })),
  placard: {width:132, base:2.3, bevel:.22, radius:1.95, depthScale:1.4},
  displays: [
    {name:'Canon EOS R5', model:'r5', angle:-.32, height:97.5,
      kind:'Camera body', year:'2020',
      fact:['The sensor shifts to correct','camera shake across five axes.']},
    {name:'EF 16–35mm f/4L', model:'ef', angle:.81, height:129,
      kind:'Ultra-wide zoom', year:'2014',
      fact:['Canon’s first L-series wide-angle lens','with built-in image stabilization.']},
    {name:'RF 24–70mm f/2.8L', model:'rf24', angle:.47, height:144,
      kind:'Standard zoom', year:'2019',
      fact:['If you pack just one lens, this is it. Wide','landscapes and close portraits, even in low light.']},
    {name:'RF 70–200mm f/4L', model:'rf70', angle:.06, height:137,
      kind:'Telephoto zoom', year:'2021',
      fact:['The barrel retracts to just 11.9 cm for travel.']}
  ]
};
for (const [i,d] of foyer.displays.entries()) {
  const table=foyer.tables[i===0?0:1], {x,z,top,side}=table;
  const station=i===0?z:z+(i-2)*148;
  // Shorten the glass when the fact fits a single line. All front edges align.
  const {width,bevel}=foyer.placard;
  const tileHeight=d.fact.length===1?175:200;
  // At the nearest standing position the sightline is about 42° down. Lengthen the flat
  // face in depth so the type reads at its designed proportions from there.
  const run=(width-2*bevel)*tileHeight/495*foyer.placard.depthScale+2*bevel;
  const sign={x:x+side*(table.rx-18-run/2),z:station,run,tileHeight};
  const radius=i===0?51:d.model==='rf70'?30:38;
  Object.assign(d,{table,x,sign,z:station,top,rx:i===0?36:radius,rz:radius,
    angle:d.angle+side*Math.PI/2,scale:.64});
}
const rooms = ['Land and Tide','In Passing','Human Geometry'].map((name,row)=>({
  name, front: finishKit.paints[row], span: row === 1 ? middleWidth : width
}));
const offDisplay = new Set(window.museumCollection.offDisplay);
const photos = photoTitles.map((title,id)=>({title,id,slot:id,offDisplay:offDisplay.has(id+1)}));
const panels = [], panelWidth = 140, panelHeight = 690, panelLength = 1500;
const city = {
  name:'The Moving City', west:4600, east:9000, front:entry, back:entry+2400,
  doors:[right,8500], top:815, casing:18, casingDepth:9, lightInset:19, skirting:34,
  ceiling:1240, vaultDrop:302, slit:106, ribs:7
};
// The outer ribs land on the centre lines of the two doors.
city.ribPitch=(city.doors[1]-city.doors[0])/(city.ribs-1);
const planDepth=Math.max(foyer.back,city.back);
const furnishings = [], displays = [];
const displayDepth = 120;
const lastSpans = [[0,left-door],[left+door,right-door],[right+door,city.doors[1]-door],[city.doors[1]+door,width]];
function spans(z){
  return z === depth ? lastSpans :
    [[0,left-door],[left+door,right-door],[right+door,width]];
}
const hangings = [];
// Permanent print number → [long edge of the image, height of its centre], in cm.
// Read across each wall. Keep a common sightline through related photographs.
const stillSizes = {
  // Human Geometry. Let the ceiling open out after the three verticals.
  1:[135,160], 3:[155,160], 20:[165,160], 19:[230,160],
  // Two rows of car details, with the wider views at their centres.
  5:[110,150], 4:[155,150], 6:[95,150],
  8:[80,150], 9:[175,150], 7:[115,150],
  10:[140,158], 12:[170,158], 11:[160,158],
  40:[195,162], 31:[130,162], 32:[235,162],

  // The Moving City. The flag and the crowd sit closer than the skyline.
  13:[150,156], 15:[100,156], 14:[130,156],
  71:[240,165], 17:[235,165], 16:[265,165],

  // In Passing. Open up the flight path, keep the bird portraits small.
  24:[135,152], 25:[165,152], 26:[110,152], 27:[90,152],
  28:[210,162], 29:[125,155],
  // A low line through the companions. Give the light stand and palm room.
  34:[90,148], 36:[90,148], 35:[135,148], 68:[90,148], 37:[110,148],
  38:[155,150], 33:[80,145], 21:[115,154],
  69:[105,150], 70:[105,150], 39:[265,165],

  // Land and Tide. The lone figure asks for a closer look than the storm.
  43:[180,158], 45:[130,158], 44:[200,158],
  51:[195,163], 47:[160,163], 48:[285,166], 49:[210,163], 50:[170,163],
  64:[260,165], 65:[220,165], 54:[215,165], 52:[300,182],
  53:[260,165], 67:[240,165],
  55:[155,155], 56:[295,165], 72:[190,158],
  58:[205,158], 59:[90,150], 60:[170,158],
  61:[155,158], 62:[225,158], 63:[185,158]
};
const stillCaptionScale=.75;
function sizeStills(frames,length) {
  for (const f of frames) {
    const size=stillSizes[f.number];
    if (!size || window.exhibits.some(e=>e.print===f.number)) continue;
    // Two scene units per cm. Fit the photograph inside the Studio slot,
    // leaving the same 21-unit mat on every side, even for a small print.
    const [edge,centre]=size;
    const fit=galleryFrames.fit(displaySizes[f.number-1],Math.min(2*edge,f.width-42),Math.min(2*edge,f.height-42));
    Object.assign(f,fit,{still:true,y:Math.max(2*centre,frameBottom+fit.height/2)});
    f.captionWidth*=stillCaptionScale;
  }
  // Space the resized frames by their edges, including the lettering.
  // Keep Studio's stations for solos and any group containing a walk.
  if (frames.length<2 || !frames.every(f=>f.still)) return;
  const span=f=>f.width+galleryFrames.captionGap+f.captionWidth;
  // Balance a pair across its panel. Pull longer series together, leaving
  // two and a half gaps of clear wall at the ends, near the doorways.
  const end=frames.length===2 ? 1 : 2.5;
  const gap=(length-frames.reduce((sum,f)=>sum+span(f),0))/(frames.length-1+2*end);
  let left=end*gap;
  for (const f of frames) {
    f.centre=left+f.width/2;
    left+=span(f)+gap;
  }
}
function placeFrame({number,width,height,y=frameBottom+height/2,still=false}, row, wall, x, z, n) {
  const p = photos[number - 1];
  if (!p || p.n) throw Error('Check unique place of print '+number);
  // Studio edits the east bay as part of the middle row. Visitors and
  // rendering use the physical room, including its numbered centre print.
  if(row===1 && x>middleWidth)row=4;
  Object.assign(p, {row,wall,x,y,z,n,width,height,still});
  hangings.push(p);
  return p;
}
function hang(row, wall, numbers, x0,z0, x1,z1, maxSize=535, maxHeight=368, mount) {
  const L = Math.hypot(x1-x0,z1-z0), ux=(x1-x0)/L, uz=(z1-z0)/L;
  const n = [-uz,0,ux];
  // Endpoints are the actual hanging planes, in reading order. Derive the
  // footprint once for the map, geometry, shadows and swept collision.
  const island = ['turn','camera','cutaway','reverse'].includes(mount);
  if (island) {
    const X=(x0+x1)/2-n[0]*displayDepth/2, Z=(z0+z1)/2-n[2]*displayDepth/2;
    const other=displays.find(d=>Math.hypot(d.x-X,d.z-Z)<.01);
    if (other) {
      if (Math.abs(other.length-L)>.01 || Math.abs(n[0]+other.n[0])>.001 ||
          Math.abs(n[2]+other.n[2])>.001 || other.row!==row || other.paired)
        throw Error('Check opposite faces of '+wall);
      other.paired=true;
    } else displays.push({row,x:X,z:Z,n,ux,uz,length:L,mount});
  }
  const frames=galleryFrames.arrange(numbers,displaySizes,L,maxSize,maxHeight);
  sizeStills(frames,L);
  for (const frame of frames) {
    const p=placeFrame(frame,row,wall,x0+frame.centre*ux,z0+frame.centre*uz,n);
    p.mount=mount;
    // The island's 14-unit cap and 4-unit shadow joint cover the top of its skin.
    if (island) p.panelTop=(row===5 ? 783 : 750)-18;
    // Stop the phone label at the end of this wall, including single prints
    // beside an opening or on the front of a freestanding panel.
    p.panelEnd=L-frame.centre;
    p.captionWidth=frame.captionWidth;
  }
}
const a=left+door, b=right-door, c=right+door;
const B=2*(run+thick), M=run+thick, E=M+run;
// Studio [{"row":2,"name":"Spiral and Stone","ids":[1,3,20,19],"x":0,"z":12702,"X":0,"Z":8942,"w":665,"h":444,"scale":1},{"row":2,"name":"At the Crossroads","ids":[23],"x":3889.821,"z":10034.7934,"X":3095.6177,"Z":11051.3272,"w":535,"h":500,"scale":1,"mount":"camera"},{"row":2,"name":"Built for Speed","ids":[5,4,6],"x":1675,"z":8880,"X":4625,"Z":8880,"w":603,"h":396,"scale":1},{"row":2,"name":"Built for Speed","ids":[8,9,7],"x":6370,"z":8880,"X":9300,"Z":8880,"w":603,"h":396,"scale":1},{"row":2,"name":"Lines of Flight","ids":[10,12,11],"x":9600,"z":9130,"X":9600,"Z":12650,"w":590,"h":490,"scale":1},{"row":2,"name":"Looking Upward","ids":[42],"x":5800.179,"z":11785.2066,"X":6594.3823,"Z":10768.6728,"w":752,"h":494,"scale":1,"mount":"cutaway"},{"row":2,"name":"Monte Sant’Angelo","ids":[30],"x":7942,"z":12880,"X":5542,"Z":12880,"w":754,"h":502,"scale":1},{"row":2,"name":"Over the Rooftops","ids":[40,31,32],"x":4550,"z":12880,"X":1750,"Z":12880,"w":595,"h":396,"scale":1},{"row":5,"name":"First Light in Rome","ids":[2],"x":4600,"z":15562,"X":4600,"Z":13362,"w":905,"h":470,"scale":1,"mount":"clock"},{"row":5,"name":"Street and Circumstance","ids":[13,15,14],"x":5520,"z":13320,"X":8080,"Z":13320,"w":485,"h":428,"scale":1},{"row":5,"name":"Piazza di Spagna","ids":[18],"x":7118.8248,"z":13979.0973,"X":6384.0932,"Z":14990.3685,"w":798,"h":466,"scale":1,"mount":"turn"},{"row":5,"name":"Piazza di Trevi","ids":[71],"x":6481.1752,"z":15060.9027,"X":7215.9068,"Z":14049.6315,"w":798,"h":466,"scale":1,"mount":"reverse"},{"row":5,"name":"First Light in Rome","ids":[41],"x":9000,"z":13478,"X":9000,"Z":15678,"w":905,"h":470,"scale":1,"mount":"clock"},{"row":5,"name":"The Moving City","ids":[17],"x":8588,"z":15720,"X":7216,"Z":15720,"w":762,"h":485,"scale":1},{"row":5,"name":"The Moving City","ids":[16],"x":6536,"z":15720,"X":4892,"Z":15720,"w":762,"h":485,"scale":1},{"row":1,"name":"On the Wing","ids":[24,25],"x":3560,"z":8440,"X":1740,"Z":8440,"w":505,"h":342,"scale":1},{"row":1,"name":"On the Wing","ids":[26,27],"x":0,"z":8170,"X":0,"Z":6440,"w":485,"h":400,"scale":1},{"row":1,"name":"On the Wing","ids":[28],"x":0,"z":6440,"X":0,"Z":5360,"w":632,"h":422,"scale":1},{"row":1,"name":"On the Wing","ids":[29],"x":0,"z":5360,"X":0,"Z":4620,"w":450,"h":384,"scale":1},{"row":1,"name":"In Good Company","ids":[37,36,35,68,34],"x":1660,"z":4440,"X":4640,"Z":4440,"w":450,"h":352,"scale":1},{"row":1,"name":"In Good Company","ids":[38],"x":6300,"z":4610,"X":6300,"Z":5700,"w":508,"h":354,"scale":1},{"row":1,"name":"In Good Company","ids":[33],"x":6300,"z":7180,"X":6300,"Z":8270,"w":508,"h":354,"scale":1},{"row":1,"name":"Last Light","ids":[21],"x":4570,"z":8440,"X":3560,"Z":8440,"w":510,"h":442,"scale":1},{"row":1,"name":"Monte Sant’Angelo","ids":[22],"x":1838.9256,"z":6675.3574,"X":2587.8169,"Z":7600.1611,"w":713,"h":476,"scale":1,"mount":"turn"},{"row":1,"name":"In Good Company","ids":[69,70],"x":4461.0744,"z":6204.6426,"X":3712.1831,"Z":5279.8389,"w":713,"h":476,"scale":0.85,"mount":"reverse"},{"row":1,"name":"Last Light","ids":[46],"x":3618.9256,"z":5355.3574,"X":4367.8169,"Z":6280.1611,"w":761,"h":497,"scale":1,"mount":"turn"},{"row":1,"name":"Last Light","ids":[39],"x":2681.0744,"z":7524.6426,"X":1932.1831,"Z":6599.8389,"w":700,"h":468,"scale":1,"mount":"reverse"},{"row":1,"name":"Big Sur","ids":[66],"x":7538,"z":5818,"X":7538,"Z":7178,"w":962,"h":640,"scale":1},{"row":0,"name":"Weather in Silver","ids":[43,45,44],"x":0,"z":3590,"X":0,"Z":294,"w":550,"h":360,"scale":1},{"row":0,"name":"The High Road","ids":[51,47],"x":214,"z":0,"X":2350,"Z":0,"w":575,"h":386,"scale":1},{"row":0,"name":"The High Road","ids":[48],"x":2350,"z":0,"X":3640,"Z":0,"w":720,"h":480,"scale":1},{"row":0,"name":"The High Road","ids":[49,50],"x":3640,"z":0,"X":5770,"Z":0,"w":535,"h":355,"scale":1},{"row":0,"name":"The Sierra","ids":[64,65],"x":5770,"z":0,"X":8190,"Z":0,"w":705,"h":455,"scale":1},{"row":0,"name":"The High Road","ids":[54],"x":8190,"z":0,"X":9440,"Z":0,"w":655,"h":436,"scale":1},{"row":0,"name":"The High Road","ids":[52],"x":4158,"z":2095,"X":5558,"Z":2095,"w":794,"h":502,"scale":1,"mount":"niche"},{"row":0,"name":"Pacific Dusk","ids":[53,67],"x":6110,"z":1645,"X":3490,"Z":1645,"w":760,"h":492,"scale":1,"mount":"verso"},{"row":0,"name":"Last Light on Water","ids":[55],"x":9600,"z":296,"X":9600,"Z":1190,"w":535,"h":355,"scale":1},{"row":0,"name":"Last Light on Water","ids":[56],"x":9600,"z":1300,"X":9600,"Z":2816,"w":838,"h":480,"scale":1},{"row":0,"name":"Bixby Bridge","ids":[72],"x":9600,"z":2926,"X":9600,"Z":3820,"w":535,"h":355,"scale":1},{"row":0,"name":"Along the Tide Line","ids":[58,59,60],"x":9380,"z":4000,"X":6370,"Z":4000,"w":615,"h":399,"scale":1},{"row":0,"name":"Along the Tide Line","ids":[61,62,63],"x":4614,"z":4000,"X":1686,"Z":4000,"w":615,"h":399,"scale":1}]
hang(2,"Spiral and Stone",[1,3,20,19],0,12702,0,8942,665,444);
hang(2,"At the Crossroads",[23],3889.821,10034.7934,3095.6177,11051.3272,535,500,"camera");
hang(2,"Built for Speed",[5,4,6],1675,8880,4625,8880,603,396);
hang(2,"Built for Speed",[8,9,7],6370,8880,9300,8880,603,396);
hang(2,"Lines of Flight",[10,12,11],9600,9130,9600,12650,590,490);
hang(2,"Looking Upward",[42],5800.179,11785.2066,6594.3823,10768.6728,752,494,"cutaway");
hang(2,"Monte Sant’Angelo",[30],7942,12880,5542,12880,754,502);
hang(2,"Over the Rooftops",[40,31,32],4550,12880,1750,12880,595,396);
hang(5,"First Light in Rome",[2],4600,15562,4600,13362,905,470,"clock");
hang(5,"Street and Circumstance",[13,15,14],5520,13320,8080,13320,485,428);
hang(5,"Piazza di Spagna",[18],7118.8248,13979.0973,6384.0932,14990.3685,798,466,"turn");
hang(5,"Piazza di Trevi",[71],6481.1752,15060.9027,7215.9068,14049.6315,798,466,"reverse");
hang(5,"First Light in Rome",[41],9000,13478,9000,15678,905,470,"clock");
hang(5,"The Moving City",[17],8588,15720,7216,15720,762,485);
hang(5,"The Moving City",[16],6536,15720,4892,15720,762,485);
hang(1,"On the Wing",[24,25],3560,8440,1740,8440,505,342);
hang(1,"On the Wing",[26,27],0,8170,0,6440,485,400);
hang(1,"On the Wing",[28],0,6440,0,5360,632,422);
hang(1,"On the Wing",[29],0,5360,0,4620,450,384);
hang(1,"In Good Company",[37,36,35,68,34],1660,4440,4640,4440,450,352);
hang(1,"In Good Company",[38],6300,4610,6300,5700,508,354);
hang(1,"In Good Company",[33],6300,7180,6300,8270,508,354);
hang(1,"Last Light",[21],4570,8440,3560,8440,510,442);
hang(1,"Monte Sant’Angelo",[22],1838.9256,6675.3574,2587.8169,7600.1611,713,476,"turn");
hang(1,"In Good Company",[69,70],4461.0744,6204.6426,3712.1831,5279.8389,606.05,404.59999999999997,"reverse");
hang(1,"Last Light",[46],3618.9256,5355.3574,4367.8169,6280.1611,761,497,"turn");
hang(1,"Last Light",[39],2681.0744,7524.6426,1932.1831,6599.8389,700,468,"reverse");
hang(1,"Big Sur",[66],7538,5818,7538,7178,962,640);
hang(0,"Weather in Silver",[43,45,44],0,3590,0,294,550,360);
hang(0,"The High Road",[51,47],214,0,2350,0,575,386);
hang(0,"The High Road",[48],2350,0,3640,0,720,480);
hang(0,"The High Road",[49,50],3640,0,5770,0,535,355);
hang(0,"The Sierra",[64,65],5770,0,8190,0,705,455);
hang(0,"The High Road",[54],8190,0,9440,0,655,436);
hang(0,"The High Road",[52],4158,2095,5558,2095,794,502,"niche");
hang(0,"Pacific Dusk",[53,67],6110,1645,3490,1645,760,492,"verso");
hang(0,"Last Light on Water",[55],9600,296,9600,1190,535,355);
hang(0,"Last Light on Water",[56],9600,1300,9600,2816,838,480);
hang(0,"Bixby Bridge",[72],9600,2926,9600,3820,535,355);
hang(0,"Along the Tide Line",[58,59,60],9380,4000,6370,4000,615,399);
hang(0,"Along the Tide Line",[61,62,63],4614,4000,1686,4000,615,399);
const mainSequence=hangings.slice();
const interactive=window.createInteractiveGallery({photos,kit:finishKit,x0:middleWidth,z0:M+run/2,thick,run});
if (hangings.length+offDisplay.size!==photos.length || photos.some(p=>!!p.n===p.offDisplay)) throw Error('Incomplete portfolio');
const routeOrder=hangings.slice();
const hallTour=mainSequence.filter(p=>p.row!==4);
const roomName=p=>p.row===4 ? interactive.name : p.row===5 ? city.name : rooms[p.row].name;
const {notes: printNotes, captions: printCaptions} = window.printEditorial;
function printCaption(p) {
  return window.museumCollection.captions?.[p.id+1] ?? printCaptions[p.id+1] ?? '';
}
function wallCaptionLines(p) {
  const caption = printCaption(p);
  // Keep the year with the last word of a long landmark name.
  const space=caption.indexOf(' ');
  return caption.length>23 && space>0 ? [caption.slice(0,space),caption.slice(space+1)] : [caption];
}
// Use the same face for drawing, picking and framing the four overhead
// titles. The niche's inscription sits on its outer stone, above the recess.
function overheadTitle(p) {
  if (p.mount==='niche') {
    const {height,head,recess}=window.foldedGold.fixture;
    return {x:0, y:(height+head)/2-p.y, depth:recess+2, w:534, h:100};
  }
  if (p.row===4) return {x:0,y:p.height/2+76,depth:-8,w:776,h:112};
  if (p.mount==='clock') return {x:0,y:p.height/2+107,depth:2,w:825,h:185};
}
const hasCaption = p=>!p.overhead;
// The last text baseline sits on the frame's lower rail. Leave space for
// descenders and the gap to the separate walk invitation below it.
const labelFoot = 14;
function walkLettering(p) {
  if (p.row !== 4 && p.mount!=='clock') {
    const {x,y,w,h}=p.labelBox;
    return {x,y:y-h/2-30,depth:3,w,h:60};
  }
  const bottom = p.y - p.height / 2;
  // Centre each line between the bottom of the frame and the top of its brass trim.
  const rome = p.mount==='clock';
  const trimTop = rome ? 35+2.5/2 : 39+2.8/2;
  const y = -p.height/2 - (bottom-trimTop)/2;
  return rome ? {x:0,y,depth:2,w:536,h:44} : {x:0,y,depth:-9,w:662,h:46};
}
for (const p of hangings) {
  p.overhead=overheadTitle(p);
  // Human Geometry's pale plaster needs dark ink on both walls and panels.
  p.darkInk=p.row===2;
  const scale=p.still ? stillCaptionScale : 1;
  const w=p.captionWidth, foot=labelFoot*scale;
  p.captionLines=p.overhead ? [] : wallCaptionLines(p);
  // Grow upwards to keep the gap to the 3D invitation unchanged.
  const h=(p.captionLines.length>1 ? 119 : 96)*scale;
  p.labelBox=p.overhead || {x:p.width/2+galleryFrames.captionGap+w/2,y:(h-p.height)/2-foot,depth:3,w,h,foot};
  // Measure the clear wall on either side, including across catalogue groups.
  // Use the local tangent so this still works after a rehang or on a diagonal.
  const [nx,,nz]=p.n;
  p.previousGap=p.nextGap=Infinity;
  for (const q of hangings) {
    if (p===q || p.row!==q.row || Math.abs(q.n[0]-nx)+Math.abs(q.n[2]-nz)>.001) continue;
    const dx=q.x-p.x,dz=q.z-p.z;
    if (Math.abs(dx*nx+dz*nz)>.01) continue;
    const along=dx*nz-dz*nx;
    const gap=Math.abs(along)-(p.width+q.width)/2;
    if (gap<=0) continue;
    if (along>0) p.nextGap=Math.min(p.nextGap,gap);
    else p.previousGap=Math.min(p.previousGap,gap);
  }
}
hangings.sort((p,q)=>p.slot-q.slot);


// The entry route sets the camera before the first frame.
let x, z, yaw, pitch;

function inGallery() {
  return x >= middleWidth && Math.abs(z-interactive.z0) < run/2;
}
function currentRoom() {
  if (inGallery()) return 4;
  if (z>depth+thick/2) return x<city.west ? 3 : 5;
  return Math.min(2,Math.floor((z+thick/2)/(run+thick)));
}
// Give the Study and city separate vestibules. Stops are expanded by the
// visitor radius here and shared by the point and swept tests below.
const masonry = bands.flatMap(z=>spans(z).map(([a,b])=>
  [a-radius,b+radius,z-radius,z+thick+radius+(z===depth && a<2400 ? 60:0)]));
{
  const {x,z,rx,rz}=interactive.wall;
  masonry.push([x-rx-radius,x+rx+radius,z-rz-radius,z+rz+radius]);
}
masonry.push([2*left-radius,city.west+radius,depth-radius,planDepth],
  [city.east-radius,width,depth-radius,planDepth],
  [0,2*left,foyer.back-radius,planDepth],[city.west,width,city.back-radius,planDepth]);
for (const s of [-1,1]) {
  const a=interactive.z0+s*(interactive.cut-radius-12), b=interactive.z0+s*(run/2+radius);
  masonry.push([middleWidth-radius-16,interactive.start+radius+16,Math.min(a,b),Math.max(a,b)]);
}
function clear(X, Z) {
  const r=radius;
  if (X < r || Z < r || Z > planDepth-r || X>width-r || !interactive.clear(X,Z,r)) return false;
  for (const [x1,x2,z1,z2] of masonry) if (X>x1 && X<x2 && Z>z1 && Z<z2) return false;
  for (const p of displays) {
    const dx=X-p.x,dz=Z-p.z;
    if (Math.abs(dx*p.ux+dz*p.uz)<p.length/2+r &&
        Math.abs(dx*p.n[0]+dz*p.n[2])<displayDepth/2+r) return false;
  }
  for(const o of furnishings){
    if (Math.abs(X-o.x)>r+o.rx || Math.abs(Z-o.z)>r+(o.rz??o.rx))continue;
    if(o.rz==null ? Math.hypot(X-o.x,Z-o.z) < r+o.rx :
       Math.hypot(Math.max(0,Math.abs(X-o.x)-o.rx),Math.max(0,Math.abs(Z-o.z)-o.rz)) < r) return false;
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
let walkOverview = false, galleryZoom = 1;
function focalLength() {
  let lens = normalLens();
  // Open the portrait lens just enough to see the two side aisles at
  // the gold threshold, then ease back into the ordinary walking lens.
  if (walkOverview) {
    const d = Math.hypot(x - roomStart(), z - interactive.z0) / 715;
    const overview = innerWidth * .78;
    if (d >= 1) walkOverview = false;
    else lens -= Math.max(0, lens - overview) * (1-d*d*(3-2*d));
  }
  return lens * galleryZoom;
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
// units so picking, screen-facing visitors and signs agree.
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
function displayParts(d,hit,includeTable=false) {
  const body=d.model==='r5';
  hit(d.top,d.top+d.height*d.scale,(body?69:44)*d.scale,45*d.scale,d.angle,!body);
  const {width,base}=foyer.placard, {sign}=d;
  hit(d.top,d.top+base,sign.run/2,width/2,0,false,sign.x,sign.z);
  const t=d.table;
  if (includeTable && d.z===t.z)
    hit(d.top-16,d.top,t.rx,t.rz,0,false,t.x,t.z);
}

// Only overlays across the doorway need these extra shadows. Cache them
// with the jambs while turning. The eye is always above the display tops.
function foyerOverlayShadows() {
  const doorway=jambShadows();
  if (jambView.overlays) return jambView.overlays;
  const shadows=doorway.slice();
  for (const d of foyer.displays) {
    if (z<=d.table.z-d.table.rz) continue;
    displayParts(d,(lo,hi,rx,rz,angle,round,cx=d.x,cz=d.z)=>{
      const s=Math.sin(angle),c=Math.cos(angle);
      const ring=round ? Array.from({length:16},(_,i)=>
        [rx*Math.cos(i*Math.PI/8),rx*Math.sin(i*Math.PI/8)]) :
        [[-rx,-rz],[rx,-rz],[rx,rz],[-rx,rz]];
      const corners=ring.map(([u,v])=>[cx-x+c*u+s*v,cz-z-s*u+c*v]);
      const planes=[[0,0,-1,z-d.table.z+d.table.rz]];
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
    },true);
  }
  return jambView.overlays=shadows;
}

// Subtract a convex shadow in the overlay's own pixel coordinates. Keep
// the outside of each cut and pass only the inside on to the next edge.
function clipOverlay(origin, right, down, width, height, shadows) {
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
  return pieces.map(poly=>'M'+poly.map(([u,v])=>u.toFixed(3)+' '+v.toFixed(3)).join('L')+'Z').join('');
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
    // returns of the chamber and the freestanding displays are oblique.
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

// At a square landing keep a neighbour's lettering only with its whole
// frame. Project both ends at their own depth, including on angled walls.
let hiddenLabels;
function croppedLabels(focus) {
  const hidden=new Set(), [nx,,nz]=focus.n, lens=normalLens();
  for (const p of hangings) {
    const [a,,b]=p.n;
    if (p===focus || (x-p.x)*a+(z-p.z)*b<=20) continue;
    function edge(u,depth) {
      const dx=p.x-x+b*u+a*depth, dz=p.z-z-a*u+b*depth;
      const d=-nx*dx-nz*dz;
      return {dx,dz,d,side:(nz*dx-nx*dz)*lens};
    }
    function fits({x:u,y:v,w,h,depth}) {
      for (const sign of [-1,1]) {
        const pt=edge(u+sign*w/2,depth);
        if (pt.d<=24 || Math.abs(pt.side)>(innerWidth/2-8)*pt.d ||
            (Math.abs(p.y+v-eye)+h/2)*lens>(innerHeight/2-8)*pt.d) return false;
        if (!visibleTo({dx:pt.dx,dy:p.y+v-eye,dz:pt.dz},1,.0001)) return false;
      }
      return true;
    }
    // Avoid splitting the lettering pass for signs entirely outside the view.
    const label=p.labelBox;
    const l=edge(label.x-label.w/2,label.depth), r=edge(label.x+label.w/2,label.depth);
    if (l.d<=24 && r.d<=24 || l.side>innerWidth/2*l.d || r.side< -innerWidth/2*r.d) continue;
    if (fits(label) && fits({x:0,y:0,w:p.width,h:p.height,depth:20}) &&
        (!p.walk || fits(walkLettering(p)))) continue;
    // Most projected labels belong to rooms behind solid walls.
    const visible=({dx,dz})=>visibleTo({dx,dy:p.y+label.y-eye,dz},1,.0001);
    if (p.walk || visible(l) || visible(r) || visible(edge(label.x,label.depth))) hidden.add(p.id);
  }
  return hidden;
}

function labelHit(box,ray,d,h,w,angle,right) {
  const delta=(box.depth-20)/angle;
  return d+delta>0 && Math.abs(w+delta*right-box.x)<=box.w/2 &&
    Math.abs(h+delta*ray.dy-box.y)<=box.h/2 ? d+delta : Infinity;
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
    if (Math.abs(h) <= p.height / 2 && Math.abs(w) <= p.width / 2) {
      nearest = d;
    } else {
      if (!includeLabel || hiddenLabels?.has(p.id)) continue;
      const right=ray.dx*nz-ray.dz*nx;
      let target=labelHit(p.labelBox,ray,d,h,w,angle,right);
      if (p.walk) target=Math.min(target,labelHit(walkLettering(p),ray,d,h,w,angle,right));
      if (target>=nearest) continue;
      nearest=target;
    }
    id = p.slot;
  }
  return id >= 0 && visibleTo(ray, nearest) ? id : -1;
}

// Swept collision against masonry, furniture and bench ends.
// Checking entire line segments also protects the inside corners of doorways.
function clearSegment(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z,r=radius, length2=dx*dx+dz*dz;
  function hit(x1,x2,z1,z2,X=a.x,Z=a.z,vx=dx,vz=dz) {
    let lo=0,hi=1;
    if(!vx){if(X<=x1||X>=x2)return false;}
    else {
      lo=Math.max(lo,((vx>0?x1:x2)-X)/vx);
      hi=Math.min(hi,((vx>0?x2:x1)-X)/vx);
    }
    if(lo>=hi)return false;
    if(!vz)return Z>z1&&Z<z2;
    lo=Math.max(lo,((vz>0?z1:z2)-Z)/vz);
    hi=Math.min(hi,((vz>0?z2:z1)-Z)/vz);
    return lo+1e-9<hi;
  }
  function disc(x,z,R) {
    const u=length2?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/length2)):0;
    return (a.x+dx*u-x)**2+(a.z+dz*u-z)**2<R*R-1e-5;
  }
  for (const [x1,x2,z1,z2] of masonry) if (hit(x1,x2,z1,z2)) return false;
  for (const p of displays) {
    const {ux,uz}=p, X=a.x-p.x, Z=a.z-p.z, half=p.length/2+r, across=displayDepth/2+r;
    if (hit(-half,half,-across,across,X*ux+Z*uz,Z*ux-X*uz,dx*ux+dz*uz,dz*ux-dx*uz)) return false;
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
  const cell = 80, cols = Math.ceil(width / cell), rows = Math.ceil(planDepth / cell);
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
// Input and the shader use the same set of prints from the last gallery frame.
const ripplingPrints = new Set();
// One visitor preference controls the gallery, the crossing and the walk.
// Storage can be unavailable for local files or private browsing.
const motionEffects = $('motionEffects');
const simulatedVisitors = $('simulatedVisitors');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionKey = 'photowalk.motion';
const visitorsKey = 'photowalk.visitors';
try { motionEffects.checked = localStorage.getItem(motionKey) !== 'off'; } catch {}
try { simulatedVisitors.checked = localStorage.getItem(visitorsKey) === 'on'; } catch {}
const motionEnabled = () => motionEffects.checked;
function syncMotion() {
  document.documentElement.classList.toggle('motion-off', !motionEnabled());
  simulatedVisitors.disabled = !motionEnabled();
}
syncMotion();
motionEffects.addEventListener('change', () => {
  syncMotion();
  try { localStorage.setItem(motionKey, motionEnabled() ? 'on' : 'off'); } catch {}
});
simulatedVisitors.addEventListener('change', () => {
  if (!simulatedVisitors.checked) guests.stop();
  else schedule();
  try { localStorage.setItem(visitorsKey, simulatedVisitors.checked ? 'on' : 'off'); } catch {}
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
  photos, eye, visibleTo,
  // Changing a guided composition must not move the ripple trigger for walkers.
  closeDistance: p => viewingSpot(p, false).distance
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

function viewingSpot(p, guided = true) {
  // Fit the front of the frame and the lettering at their real depths.
  // On a narrow screen share the margins between the print and its caption.
  const lens = normalLens(), wide = innerWidth > 760;
  const shortLandscape = innerWidth >= innerHeight && innerHeight <= 540;
  const caption = hasCaption(p) ? p.labelBox.x+p.labelBox.w/2-p.width/2 : 0;
  const side = innerWidth / 2;
  const mapWidth = Math.max(112, Math.min(165, innerWidth * .175, innerHeight * .2125));
  const margin = Math.min(24,innerWidth*.042);
  // Leave room for the map even when a narrow wall needs its painted label.
  const inset = wide && innerHeight < 1020 ? mapWidth + 42 :
    innerWidth>=innerHeight ? 78 : margin;
  // Reserve the actual clearance to each edge on a short phone.
  const headroom = shortLandscape ? Math.max(innerHeight*.25, innerHeight/2-(wide ? 70 : 64)) :
    Math.max(innerHeight*.3, innerHeight/2-(wide ? 76 : 67));
  const footroom = Math.max(innerHeight*.255, innerHeight/2-(innerHeight<=340 ? 68 : 78));
  const vertical = shortLandscape ? Math.max((p.y-eye+p.height/2)/headroom,
    (eye-p.y+p.height/2)/footroom) : 0;
  // Keep some of the wall in view around a small print. Moving closer
  // should still feel different from arriving at a large vista.
  const broad = guided && wideLanding();
  const compose = broad && !p.overhead;
  const keyhole = broad && p.row===4;
  const longEdge = Math.max(p.width,p.height)-42;
  const study = p.still ? longEdge<=300 : p.height<=410;
  const rowEnd = compose && study && p.nextGap===Infinity && p.previousGap<p.width/2;
  let fraction = .54;
  if (compose) fraction = p.still ? Math.min(.53,.23+longEdge/2000)
    : study ? (rowEnd ? .44 : .42) : (p.height>500 ? .60 : .53);
  // Ease back to 55% at 5:4 so both light wells remain in view.
  if (keyhole) fraction = Math.min(.56, .44*innerWidth/innerHeight);
  const pictureFit = 20 + Math.max(p.width / (innerWidth * .82), p.height / (innerHeight * fraction), vertical) * lens;
  const right = p.width/2 + caption;
  const balance = ((side-margin)*right-(side-inset)*p.width/2)/(innerWidth-inset-margin);
  // At the open end of a tight row keep the previous frame just outside
  // the view when possible. Keep the selected picture under the centre ray.
  const preferred = compose ? caption/(study ? 2 : 3) : 0;
  let offset = caption ? Math.min(balance, Math.max(preferred, right-(pictureFit-3)*(side-inset)/lens)) : 0;
  if (rowEnd) {
    const edge = side*pictureFit/lens-p.width/2-p.previousGap;
    if (edge<p.width/2) offset=Math.max(offset, Math.min(p.width*.48,edge+12));
  }
  const labelFit = caption ? (right-offset)*lens/(side-inset)+3 : 0;
  const leftFit = (p.width/2+offset)*lens/(side-margin)+20;
  // Only the wide Keyhole stop can tuck its short title beside the menu.
  // Keep the original 194 units of clearance above the frame on phones
  // and when measuring the distance that triggers a ripple on foot.
  const title = p.overhead;
  const titleTop = title && (p.row===4 && !keyhole ? p.height/2+194 : title.y+title.h/2);
  const titleFit = title ? (p.y-eye+titleTop)*lens/(keyhole ? innerHeight*.48 : headroom)+title.depth : 0;
  const distance = Math.max(510, pictureFit, titleFit, labelFit, leftFit);
  if (compose) {
    const [nx,,nz]=p.n;
    const safe=(d,u)=>clear(p.x+nx*d+nz*u,p.z+nz*d-nx*u);
    if (safe(distance,offset)) return {offset,distance};
    // At the end of a tight row a diagonal panel can block the step back.
    // Try the near end of the study range, still square to the print.
    if (study) {
      const d=Math.max(510,20+p.height*lens/(innerHeight*.44));
      const u=Math.max(-p.width*.16,right-(d-3)*(side-inset)/lens);
      if (u<=offset && p.width*lens/(d-20)<=innerWidth*.82 && safe(d,u)) return {offset:u,distance:d};
    }
    return viewingSpot(p,false);
  }
  // Give every guided portrait stop the same centred heading. Reserve space
  // from the top of the actual frame, including prints hung above eye level.
  if (innerHeight>innerWidth && innerHeight>=460 && (caption || p.walk)) {
    const {height,gap}=captionSpace(p);
    const room=innerHeight/2-(wide?76:68)-height-gap;
    const centred=Math.max(510,20+lens*Math.max(p.width/(innerWidth*.89),
      p.height/(innerHeight*.52),(p.y-eye+p.height/2)/room,
      (eye-p.y+p.height/2)/(innerHeight/2-100)));
    // Keep the safe approach if a bench or partition blocks the new view.
    if (captionTop(p,centred)!=null && clear(p.x+p.n[0]*centred,p.z+p.n[2]*centred)) {
      return {offset:0,distance:centred,stacked:true};
    }
  }
  // A short or nearly square screen can have space beside the picture.
  if (innerHeight<=540 && innerHeight>=240 && (caption || p.walk)) {
    const scale=lens/(distance-20), edge=side+(p.width/2-offset)*scale;
    // Project the wall edge at its own depth, behind the frame fronts.
    const end=p.panelEnd==null ? Infinity : side+(p.panelEnd-offset)*lens/distance;
    const gap=Math.min((p.nextGap??Infinity)*scale,end-edge);
    const gutter=Math.max(5,Math.min(14,Math.floor(gap*.06)));
    const sideX=Math.ceil(edge+gutter);
    const sideWidth=Math.floor(Math.min(202,innerWidth-14-sideX,edge+gap-gutter-sideX));
    if (sideWidth>=86) return {offset,distance,sideX,sideWidth};
  }
  return { offset, distance };
}

function wideLanding() {
  return innerWidth>760 && innerHeight>540 && innerWidth>=innerHeight*1.25;
}

function captionSpace(p) {
  const short=innerHeight<=650 || innerWidth<=360;
  const detail=p.walk ? (short?18:20) : 0;
  // Leave the title below the cap of the two low freestanding walls.
  const lowWall=p.mount==='camera' || p.mount==='cutaway';
  return {height:(short ? 46 : 52)+detail,gap:lowWall ? (short?2:4) : (short?8:12)};
}
function captionTop(p,distance) {
  const {height,gap}=captionSpace(p);
  const frameTop=innerHeight/2-(p.y-eye+p.height/2)*normalLens()/(distance-20);
  const above=Math.round(frameTop-gap-height);
  return above>=68 ? above : null;
}
function frameBottomY(p,spot) {
  return innerHeight/2+(eye-p.y+p.height/2)*normalLens()/(spot.distance-20);
}

function needsCompactFooter(p,spot) {
  if (innerHeight<=540) return true;
  if (innerWidth<innerHeight) return false;
  // The keyboard guide reaches about 140px above the lower left corner.
  if (innerHeight-frameBottomY(p,spot)<148) return true;
  // A painted date or invitation may still meet the temporary room name
  // above the map. Project its own lower right corner at the wall depth.
  const ink=p.walk ? walkLettering(p) : p.labelBox;
  const scale=normalLens()/(spot.distance-ink.depth);
  const right=innerWidth/2-(ink.x+ink.w/2-spot.offset)*scale;
  const bottom=innerHeight/2-(eye-p.y-ink.y+ink.h/2)*scale;
  return right<164 && bottom<164;
}

function printPosition(p) {
  const spot = viewingSpot(p);
  const { offset, distance } = spot;
  const compactFooter=needsCompactFooter(p,spot);
  const [nx, , nz] = p.n;
  return {
    x: p.x + distance * nx + offset * nz,
    z: p.z + distance * nz - offset * nx,
    yaw: Math.atan2(-nx, nz), viewportWidth:innerWidth, viewportHeight:innerHeight, compactFooter, ...spot
  };
}

// Keep the actual landing for the film and label projections.
let selectedSpot;
function preparePrintView(p) {
  galleryZoom = 1;
  // Keep verticals straight even where the prints hang above eye level.
  pitch = 0;
  selectedPhoto = p.slot;
  if (!navigator.connection?.saveData) MuseumArt.url(p.id).catch(() => {});
  selectedSpot = printPosition(p);
  return selectedSpot;
}

function approach(id, quick = false) {
  const p = photos[id];
  const { x, z, yaw } = preparePrintView(p);
  travel({ x, z }, yaw, quick);
  if (route.length && living.has(p.id)) living.prepare(p);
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
  const p = photos[id];
  const walk = walls.byPrint(p.id);
  if (walk) {
    if (ripplingPrints.has(p.id)) return visit.start(walk);
    // A second click at the landing also works with motion off or slow textures.
    // Moving away from a still print should offer the approach again.
    if (id === selectedPhoto) {
      const spot = printPosition(p);
      if (Math.hypot(x - spot.x, z - spot.z) < 2 &&
          Math.abs(angleDelta(yaw - spot.yaw)) < .004 && Math.abs(pitch) < .004) return visit.start(walk);
    }
    return approach(id);
  }
  const angle = Math.atan2(-p.n[0], p.n[2]);
  const close = Math.hypot(x - p.x, z - p.z) < 1210 && Math.abs(angleDelta(yaw - angle)) < .85;
  if (id !== selectedPhoto || (!close && !printOpening(p))) return approach(id);
  showPhoto(p.id);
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
  frameRoom(room,east,farRight);
  schedule();
}

// The in-app panel can change width after the initial landing. Reframe
// untouched room views without interrupting input or moving a visitor.
let roomLanding;
function refitRoom() {
  const p=roomLanding;
  if (!p || selectedPhoto!==-1 || galleryZoom!==1 || route.length) return;
  if (x!==p.x || z!==p.z || yaw!==p.yaw || pitch!==p.pitch) return;
  frameRoom(p.room,p.east,p.farRight);
}
function frameRoom(room,east,farRight) {
  x = east && room !== 3 ? right : left;
  z = room === 3 ? foyer.back - radius
                 : room * (run + thick) + run - 540;
  yaw = pitch = 0;
  if (room === 0) {
    // The centre of the plan and #quiet share the same straight-on view.
    if (east && !farRight) {
      ({x,z,yaw}=window.foldedGold.pause);
      // In portrait, bring the recess closer but keep both jambs in view.
      if (innerHeight>innerWidth && innerWidth<760) z-=340;
    } else {
      x = farRight ? width-left : left;
      yaw = farRight ? .103 : -.16;
    }
  }
  // The centre aisle faces The Golden Path between the two diagonal walls.
  if (room === 1) {
    if (east && !farRight) {
      x=middleWidth/2; z=(M+E)/2; yaw=.89;
      // Leave room beside the frame for its painted title and invitation.
      if (normalLens()>innerWidth*.8) { x-=70; z+=140; }
    } else {
      z = east ? M+200 : E-100;
      yaw = east ? -2.48 : .63;
    }
  }
  // Face the photograph, the R5 and the eastern display from separate aisles.
  if (room === 2) {
    if (farRight) {
      x=7820; z=12400; yaw=-.965;
    } else if (east) {
      x=4840; z=11570; yaw=-.925;
    } else {
      x=1880; z=9520; yaw=2.105;
    }
  }
  if (room === 3) {
    // Look across the R5 toward the eight prints, with the hall on the right.
    yaw = -.396;
    pitch = -.096;
  }
  if (room===5) {
    // Frame Spanish Steps alone in portrait and with the Colosseum in landscape.
    if (innerWidth>=1.53*innerHeight) {
      x=6390; z=city.front+140; yaw=2.485;
    } else {
      x=5350; z=city.front+800; yaw=1.84;
    }
    // Turn halfway around the room's centre to face Trevi on the reverse.
    if (east) {
      x=city.west+city.east-x;
      z=city.front+city.back-z;
      yaw-=Math.PI;
    }
  }
  roomLanding={room,east,farRight,x,z,yaw,pitch};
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
  pitch = 0;
  view.focus({preventScroll:true});
  schedule();
}
// The #rome bookmark starts the physical sequence at 5:55 am.
function visitRome() {
  landAtPrint(photos[1]);
}
function returnToHall() {
  galleryZoom = 1;
  stopInput();
  walkOverview = false;
  selectedPhoto = -1;
  x = middleWidth-1750;
  z = interactive.z0;
  yaw = Math.PI / 2;
  pitch = 0;
  view.focus({preventScroll:true});
  schedule();
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(frame);
}

const walkControls = $('walkControls');
const controlsToggle = $('controlsToggle');
let controlsTimer, moving = false, turned = false;
function setWalkControlsHidden(hidden, temporary = false) {
  walkControls.inert = hidden && !temporary;
  walkControls.classList.toggle('moving', hidden && temporary);
  controlsToggle.setAttribute('aria-expanded', String(!hidden));
  controlsToggle.setAttribute('aria-label', hidden ? 'Show walking controls' : 'Hide walking controls');
}
controlsToggle.onclick = () => {
  // A tap also restores a movement fade, even if its idle timer is pending.
  clearTimeout(controlsTimer);
  setWalkControlsHidden(!walkControls.inert && !walkControls.classList.contains('moving'));
};
function updateWalkControls(inMotion) {
  // Short steps and pauses should leave the legend as it is.
  if (inMotion === moving) return;
  moving = inMotion;
  clearTimeout(controlsTimer);
  if (walkControls.inert || walkControls.classList.contains('moving') === moving) return;
  controlsTimer = setTimeout(() => setWalkControlsHidden(inMotion, true), 800);
}

// Small transparent sprites follow the museum camera. Their idle clock never
// wakes WebGL, the map, print loading or the crossing into a photograph.
function museumGuests() {
  const routes = [
    // Start and end prints, heights, phase, seconds per leg and wall distance.
    [48,50,[351,322],4,17], [58,59,[338],11,19],
    [34,36,[354,218,324],2,16], [68,37,[334],8,18,355],
    [8,9,[354,216,326],3,17], [13,15,[328,344],10,20,394],
    // Side walls give the new parties their own routes, away from the centre.
    [43,45,[343,229],7,21,735], [55,56,[329],14,16,205],
    [24,25,[339,353],12,17,545], [29,28,[326,233],5,20,740],
    [1,20,[345,319,243],9,19,590], [11,12,[332,358],1,18,535],
    [4,6,[232,352,324],8,16,555]
  ].map(([a,b,...settings])=>[photos[a-1],photos[b-1],...settings])
    .filter(([from,to])=>from.n && to.n && from.row===to.row);
  const byRoom={};
  routes.forEach(([from,to,heights,phase,period,standOff=600],id)=>{
    const people=heights.map((height,i)=>{
      const offset=(i-(heights.length-1)/2)*188;
      function spot(frame) {
        const gap=standOff+(height<260?-105:i*42);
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
    if (!simulatedVisitors.checked) return;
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
        // The islands stand on 22-unit bronze shoes, solid down to the floor.
        if (q.c[1]+q.d[1]/2>(q.occludes ? 22 : 0) || q.c[1]-q.d[1]/2<cameraHeight) continue;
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

    if (!idle) focus=photos[pickPhoto({dx:s*cp,dy:sp,dz:-c*cp})];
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
            const label=focus.labelBox;
            const edge=Math.max(focus.width/2,Math.sign(offset)*label.x+label.w/2);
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
    if (z<depth || x>=city.west || seesHall || delay<500) timer=setTimeout(()=>update(performance.now(),true),delay);
  }
  return {update,stop};
}
const guests=museumGuests();

// Slide along the actual tangent of a diagonal wall. Resolving the two
// world axes independently would catch a shoulder on every slanted face.
function moveBy(dx,dz) {
  if (clear(x+dx,z+dz)) { x+=dx; z+=dz; return; }
  for (const p of displays) {
    const {ux,uz}=p, X=x+dx-p.x, Z=z+dz-p.z;
    if (Math.abs(X*ux+Z*uz)>=p.length/2+radius || Math.abs(Z*ux-X*uz)>=displayDepth/2+radius) continue;
    const along=Math.abs((x-p.x)*uz-(z-p.z)*ux)>=displayDepth/2+radius-.001;
    const vx=along ? ux : -uz, vz=along ? uz : ux, d=dx*vx+dz*vz;
    if (clear(x+d*vx,z+d*vz)) { x+=d*vx; z+=d*vz; }
    return;
  }
  if (dx && clear(x+dx,z)) x+=dx;
  if (dz && clear(x,z+dz)) z+=dz;
}

function frame(now) {
  raf = 0;
  if (inspector.current) {
    living.stop();
    guests.stop();
    render(eye);
    return;
  }
  if (visit.active) {
    living.stop();
    guests.stop();
    if (visit.advance(now)) {
      render(eye);
      schedule();
    }
    return;
  }
  // Slow frames still represent real walking time. Keep collision steps
  // short, draw once and never replay an idle or suspended tab's backlog.
  const elapsed = (now - then) / 1000;
  const resume = elapsed >= .5 || (!moving && elapsed > .04);
  const dt = resume ? 1 / 60 : Math.min(.2, Math.max(0,elapsed));
  then = now;
  const steps = Math.max(1, Math.ceil(dt / .04)), step = dt / steps;
  if (entrance) stepEntrance(now);
  const oldX = x, oldZ = z;
  for (let i = 0; i < steps; i++) {
    navigation.step(step, now);
    const f = keys.has('w') - keys.has('s') + navigation.forward;
    const s = keys.has('d') - keys.has('a') + navigation.right;
    if (!s && !f) {
      followPath(step);
      continue;
    }
    route = [];
    const distance = walkSpeed * step / Math.max(1, Math.hypot(s, f));
    const dx = distance * (Math.sin(yaw) * f + Math.cos(yaw) * s);
    const dz = distance * (-Math.cos(yaw) * f + Math.sin(yaw) * s);
    if (dx || dz) moveBy(dx,dz);
  }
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
  // A stationary mouse can point at a different exhibit after a move.
  if (inMotion || entrance) suspendHover();
  else if (hoverPoint?.refresh) updateHover();
  updateWalkControls(inMotion);
  if (inMotion) schedule();
}
// Keep the visitor's lens independent of the portal transition. The same
// focal length drives picking and print resolution.
view.onwheel = e => {
  if (e.ctrlKey || e.metaKey || visit.active || guide.open || index.open || viewer.open || entrance) return;
  e.preventDefault();
  const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  suspendHover();
  galleryZoom = Math.max(.8, Math.min(2.8, galleryZoom * Math.exp(-px * .0012)));
  schedule();
};
window.onkeydown = (e)=>{
  if (visit.active || e.ctrlKey || e.metaKey || e.altKey || shortcuts(e)) return;
  if (!e.repeat) showPressedKey(e, true);
  if (e.key.toLowerCase() === 'r') {
    route = [];
    navigation.reset();
    clearHover();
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
  if (/^[wasd]$/i.test(e.key)) {
    if (e.target === speed) view.focus({preventScroll:true});
    route = [];
  }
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

// A close-up can fill the walking pad. Keep stills reserved for walking,
// but let a deliberate tap on either half of a moving print select it.
function overClosePrint(X, Y) {
  const id = pickPhoto(rayAt(X, Y));
  if (id < 0) return false;
  const p = photos[id];
  return !living.has(p.id) && !ripplingPrints.has(p.id) && Math.hypot(x - p.x, z - p.z) < 1000;
}

const inspector = window.createFoyerInspector(schedule);

// The instrument and its tabletop placard are targets. Keep the oak edge clear.
function pickGear({dx,dy,dz}) {
  if (z < foyer.front-500) return null;
  let nearest=Infinity, found=null;
  for (const d of foyer.displays) {
    function hit(lo,hi,rx,rz,angle,round,cx=d.x,cz=d.z) {
      const s=Math.sin(angle),c=Math.cos(angle);
      const X=c*(x-cx)-s*(z-cz), Z=s*(x-cx)+c*(z-cz);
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
  return found;
}
function inspectGear(d) {
  stopInput();
  inspector.open(d);
}

// Native cursors track the mouse immediately. Only the caption waits, once
// per exhibit, so a sweep across a wall doesn't flash a series of labels.
const cursorLabel = $('cursorLabel');
const cursorText = {photo:'View photograph', walk:'Step inside', inspect:'Inspect'};
let hoverPoint, hoverTarget, hoverTimer, labelWidth, labelHeightPx;
function clearTarget() {
  clearTimeout(hoverTimer);
  hoverTarget = null;
  cursorLabel.hidden = true;
  delete view.dataset.cursor;
}
function clearHover() {
  hoverPoint = null;
  clearTarget();
}
function suspendHover() {
  if (!hoverPoint || hoverPoint.refresh) return;
  hoverPoint.refresh = true;
  clearTarget();
}
function positionLabel() {
  const {clientX:X, clientY:Y} = hoverPoint;
  const gap = 13, margin = 8;
  const left = X + gap + labelWidth + margin <= innerWidth ? X + gap : X - gap - labelWidth;
  const top = Math.min(Y - labelHeightPx / 2, innerHeight - margin - labelHeightPx);
  cursorLabel.style.transform = 'translate(' + Math.max(margin,left) + 'px,' + Math.max(margin,Math.round(top)) + 'px)';
}
function updateHover() {
  const {clientX,clientY} = hoverPoint;
  hoverPoint.refresh = false;
  const ray = rayAt(clientX,clientY);
  const gear = pickGear(ray);
  const target = gear || photos[pickPhoto(ray)] || null;
  if (target === hoverTarget) {
    if (target && !cursorLabel.hidden) positionLabel();
    return;
  }
  clearTarget();
  if (!target) return;
  hoverTarget = target;
  const action = gear ? 'inspect' : target.walk ? 'walk' : 'photo';
  view.dataset.cursor = action;
  hoverTimer = setTimeout(()=>{
    cursorLabel.textContent = cursorText[action];
    cursorLabel.hidden = false;
    labelWidth = cursorLabel.offsetWidth;
    labelHeightPx = cursorLabel.offsetHeight;
    positionLabel();
  },200);
}
view.onpointerleave = clearHover;

const navigation = createNavigation(view, {
  joystick: () => joystickEnabled,
  reserveWalk: overClosePrint,
  press(e) {
    clearHover();
    if (e.pointerType === 'touch') controlsToggle.hidden = false;
    else mouseHint.classList.add('pressed');
  },
  hover(e) {
    if (e.buttons || entrance || visit.active || inspector.current) return clearHover();
    hoverPoint = {clientX:e.clientX, clientY:e.clientY};
    updateHover();
  },
  rotate(turn, tilt) {
    turned = true;
    yaw += turn;
    pitch = Math.max(-1.3, Math.min(1.3, pitch + tilt));
  },
  change(e, gesture) {
    if (gesture === 'look') guideView = false;
    else route = [];
    if (e.pointerType === 'mouse' && view.dataset.cursor !== 'drag') view.dataset.cursor = 'drag';
    schedule();
  },
  release(e) {
    mouseHint.classList.remove('pressed');
    const dragging = view.dataset.cursor === 'drag';
    clearHover();
    if (dragging && e.type === 'pointerup' && view.matches(':hover')) {
      hoverPoint = {clientX:e.clientX, clientY:e.clientY, refresh:true};
    }
    schedule();
  },
  tap(X, Y) {
    const ray=rayAt(X,Y), display=pickGear(ray);
    if (display) { inspectGear(display); return false; }
    const id = pickPhoto(ray);
    if (id < 0) return id;
    selectPhoto(id);
    return visit.active ? false : id;
  },
  doubleTap(X, Y, id) {
    // The wave can begin between the two taps.
    if (id >= 0 && ripplingPrints.has(photos[id].id) && pickPhoto(rayAt(X,Y)) === id) return selectPhoto(id);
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
  clearHover();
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
  const backToHall = $('backToHall');
  backToHall.onclick = returnToHall;
  drawing.setAttribute('viewBox', '0 0 ' + width + ' ' + planDepth);
  function shape(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    drawing.append(node);
    return node;
  }
  const [upper, lower, lobby] = bands.map(edge=>edge + thick / 2);
  const split = middleWidth + thick / 2, foyerWidth = left * 2;
  const {outline, z0, cut, halfSpan} = interactive;
  const bay = outline.map(([u,v],i)=>[i === 0 || i === outline.length-1 ? split : u, v]);
  const destinations = [
    [rooms[0].name, 0, 0, width, upper],
    [rooms[1].name, 0, upper, split, lower],
    [rooms[2].name, 0, lower, width, lobby],
    ['The Photographer’s Study', 0, lobby, foyerWidth, foyer.back],
    [interactive.name, split, z0-halfSpan, interactive.far, z0+halfSpan],
    [city.name, city.west, lobby, city.east, city.back]
  ];
  const floors = destinations.map(([,a,b,c,d],i)=>{
    const points = i === 4 ? bay : [[a,b],[c,b],[c,d],[a,d]];
    return shape('polygon', {points:points.join(' ')});
  });
  const walls = [
    [[0,foyer.back],[0,0],[width,0],[width,upper]],
    [[width,lower],[width,lobby]],[[foyerWidth,lobby],[foyerWidth,foyer.back],[0,foyer.back]],
    [[city.west,lobby],[city.west,city.back],[city.east,city.back],[city.east,lobby]],
    [[split,upper],[width,upper]],[[split,lower],[width,lower]],
    [[split,upper],[split,z0-cut]], [[split,z0+cut],[split,lower]], bay
  ];
  for (const edge of bands) {
    const v = edge + thick / 2;
    for (const [a,b] of spans(edge)) {
      walls.push([[a ? a+80 : a,v],[b === width || b === foyerWidth ? b : b-80,v]]);
    }
  }
  for (const p of panels) walls.push([[p.x,p.z-p.length/2],[p.x,p.z+p.length/2]]);
  for (const {x,z,ux,uz,length} of displays) {
    walls.push([-1,1].map(s=>[x+s*ux*length/2,z+s*uz*length/2]));
  }
  const {x:cx,z:cz,rx,rz}=window.foldedGold.fixture;
  walls.push([[cx-rx,cz-rz],[cx+rx,cz-rz],[cx+rx,cz+rz],[cx-rx,cz+rz],[cx-rx,cz-rz]]);
  for (const line of walls) shape('polyline', {points:line.join(' ')});

  const buttons = [], choices = [];
  let current, timer;
  function highlight(id) {
    floors.forEach((floor,i)=>floor.classList.toggle('pointed',i === id));
    hint.hidden = id === undefined;
    choices.forEach((choice,i)=>choice.classList.toggle('pointed',i === id));
    if (!hint.hidden) hint.textContent = destinations[id][0];
  }
  // Tab order follows the plan from the far hall to the foyer.
  for (const id of [0,1,4,2,3,5]) {
    const [name,a,b,c,d] = destinations[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.room = id;
    button.setAttribute('aria-label','Go to ' + name);
    Object.assign(button.style, {
      left:a/width*100+'%', top:b/planDepth*100+'%',
      width:(c-a)/width*100+'%', height:(d-b)/planDepth*100+'%'
    });
    button.onpointerenter = e=>{ if (e.pointerType === 'mouse') highlight(id); };
    button.onpointerleave = button.onblur = ()=>highlight();
    button.onfocus = ()=>{ if (button.matches(':focus-visible')) highlight(id); };
    button.onclick = e=>{
      // A keyboard visit to Land and Tide starts at the centrepiece.
      let east = id === 0, farRight = false;
      if (e.detail && (id < 3 || id===5)) {
        const bounds = plan.getBoundingClientRect();
        const hit = (e.clientX-bounds.left) * width / bounds.width;
        // Split each hall into thirds of its own footprint. The city has two sides.
        const fraction = (hit-a)/(c-a);
        east = fraction > (id === 5 ? .5 : 1/3);
        farRight = id < 3 && fraction > 2/3;
      }
      highlight();
      if (guide.open) resumeGallery();
      mapRoom(id,east,farRight);
    };
    plan.append(button);
    buttons[id] = button;

    // The guide pairs the real floor plan with full-size, named destinations.
    const choice = document.createElement('button');
    choice.textContent = name;
    choice.onpointerenter = button.onpointerenter;
    choice.onpointerleave = choice.onblur = ()=>highlight();
    choice.onfocus = ()=>highlight(id);
    choice.onclick = ()=>button.click();
    if (id === 3) {
      const entranceLabel = document.createElement('span');
      entranceLabel.textContent = 'Entrance';
      choice.append(entranceLabel);
    }
    $('roomChoices').append(choice);
    choices[id] = choice;
  }
  return room=>{
    if (room === current) return;
    if (current !== undefined) {
      buttons[current].removeAttribute('aria-current');
      choices[current].removeAttribute('aria-current');
      clearTimeout(timer);
      caption.classList.toggle('arrival',true);
      timer = setTimeout(()=>caption.classList.toggle('arrival',false),1450);
    }
    current = room;
    backToHall.hidden = room !== 4;
    buttons[room].setAttribute('aria-current','location');
    choices[room].setAttribute('aria-current','location');
    floors.forEach((floor,i)=>floor.classList.toggle('here',i === room));
    caption.textContent = destinations[room][0];
  };
}

const showRoom = createPlan(), compass = $('compass');
let mappedX, mappedZ, mappedYaw;
function map() {
  if (x === mappedX && z === mappedZ && yaw === mappedYaw) return;
  mappedX = x;
  mappedZ = z;
  mappedYaw = yaw;
  showRoom(currentRoom());
  compass.style.left = x/width*100+'%';
  compass.style.top = z/planDepth*100+'%';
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
  // 6 roof diffuser, 7 paving, 8 contact print, 9 display case, 10 print, 11 lettering, 12 steel,
  // 13 floor inlay, 14 darkroom print, 15 fixture lens, 17 passage plaster, 18 soffit.
  // 60–66 Human Geometry (plaster, reveal, sky, walnut, bronze, wire and optical glass).
  // 21–24 Folded Gold (mineral plaster, limestone, bronze and screen).
  // 32–39 In Flight (sky, plaster, porcelain, edge, suspension, bronze, oak and upholstery).
  // 41 Keyhole ceiling, 43 reeded lights, 44 Keyhole doorway glass.
  // 50 gear room plaque, 51 mitred entrance trim, 52 Bixby.
  // 53 freestanding stone, 54 lens etching, 55 city walls, 56 vault, 57 R5.

  const cross=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X];
  const unit=v=>scale(v,1/Math.max(1e-8,Math.hypot(...v)));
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

  function letters(c, n, w, h, content, ink = 0) {
    const p=photos[content.label ?? content.walkPrompt];
    // The atlas carries both ink colours. Negative two marks denser dark paint.
    face(c, n, w, h, '#ffffff', 11, 0, p?.darkInk ? -2 : ink).text = content;
  }
  function roomSign(x,y,z,n,destination,arrow=0) {
    letters([x,y,z+n[2]*2],n,arrow?595:700,arrow?102:120,{destination:rooms[destination].name,arrow});
  }
  // Keep the outer wings free for directions at standing height.
  function passageSigns(z,n,destination) {
    const inset=(left-door)/2, y=eye+68;
    roomSign(inset,y,z,n,destination,n[2]);
    roomSign(middleWidth-inset,y,z,n,destination,-n[2]);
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
    const label=p.labelBox;
    const text=hasCaption(p) ? {label:i} : p.mount==='niche' ? {inscription:p}
      : {feature:p,location:printCaption(p)};
    letters(atFrame(label.x,label.y,label.depth),n,label.w,label.h,text);
    if (p.walk) {
      const mark = walkLettering(p);
      letters(atFrame(mark.x, mark.y, mark.depth), n, mark.w, mark.h, {walkPrompt:i}, p.overhead ? p.y-h/2 : -1);
    }
  }

  // Reuse the original wall tiles on either side of the foyer opening.
  // The new suspended ceiling hides their upper portion.
  roomId = 3;
  const salon = [-1,1].map(s=>{
    const q = face([left+s*810,910,foyer.front],south,780,1820,'#455b5b',1,9.3,foyer.height);
    q.studies = [];
    return q;
  });
  flat([left,0,(entry+foyer.back)/2],left*2,foyer.back-entry,true,stone,7);
  flat([left,0,depth+thick/2],2*door,thick,true,stone,7);
  const jambDepth = foyer.front-depth, {jambTop} = foyer;
  flat([left,jambTop,depth+jambDepth/2],2*door,jambDepth,false,'#282326',18,0,jambTop);
  for (const s of [-1,1]) {
    face([left+s*door,jambTop/2,depth+jambDepth/2],scale(east,-s),jambDepth,jambTop,'#4a4140',17,0,jambTop);
  }
  for (const d of foyer.displays) {
    // The glass is parallel to the oak. Only the narrow metal rim is bevelled.
    const {width:w,base,bevel,radius}=foyer.placard;
    const {x:X,z:Z,run,tileHeight}=d.sign, y=d.top+base, {side}=d.table;
    // Follow the same rounded outline through the graphite foot, seam and metal lip.
    const rz=radius*foyer.placard.depthScale;
    const outline=[];
    for (const [i,[sx,sz]] of [[-1,-1],[-1,1],[1,1],[1,-1]].entries()) {
      for (let k=0;k<=5;k++) {
        const a=(3-i-k/5)*Math.PI/2;
        outline.push([sx*(w/2-radius),sz*(run/2-rz),Math.cos(a),Math.sin(a)]);
      }
    }
    const ring=(drop,inset)=>outline.map(([x,z,nx,nz])=>
      [X+side*(z+nz*(rz-inset)),y-drop,Z-side*(x+nx*(radius-inset))]);
    let lower=ring(base,.32);
    function band(drop,inset,color) {
      const upper=ring(drop,inset);
      for (let i=0;i<upper.length;i++) {
        const j=(i+1)%upper.length;
        triangle(lower[i],lower[j],upper[i],color);
        triangle(upper[i],lower[j],upper[j],color);
      }
      lower=upper;
    }
    band(1.58,0,'#0e1415');
    band(1.12,0,'#1b2021');
    band(.72,.04,'#313738');
    band(.51,.12,'#444a4b');
    band(bevel,0,'#090b0c');
    band(0,bevel,'#899291');
    const glass=quad([X,y,Z],[0,0,-side*(w-2*bevel)],[side*(run-2*bevel),0,0],'#ffffff',11);
    glass.text={gear:d.name,kind:d.kind,year:d.year,fact:d.fact,tileHeight};
  }
  // A pair of aligned passages cuts through each low partition. Partitions
  // have separate painted faces and one shared top, with no overlapping walls.
  // One continuous stone field under the three galleries.
  flat([width / 2, 0, depth / 2], width, depth, true, stone, 7, 14);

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
      const reveal={axis:2,centres:[Z],half:cut,top};
      for (const s of [-1,1]){
        wall([span,H/2,Z+s*(cut+wallLength/2)],west,wallLength,H).reveal=reveal;
        wall([span+thick/2,top/2,Z+s*cut],[0,0,-s],thick,top,front,17,10);
        const faceZ=Z+s*(near-far)/2;
        face([(width+span)/2,(partitionHeight+H)/2,faceZ],[0,0,s],
             width-span,H-partitionHeight,front,1,10);
      }
      wall([span,(top+H)/2,Z],west,cut*2,H-top).reveal=reveal;
      flat([span+thick/2,top+1,Z],thick,2*cut,false,finishKit.stone,18,16);
      flat([span+thick/2,top+224,Z],thick,2*cut,false,finishKit.stone,18,-1);
    }
    if(row===0)galleryWall(0,width,B,south,H);
    // Both shared dividers end at the stone cap. Only the foyer end
    // of Human Geometry has a full-height wall above its entrance.
    else for (const [lo,hi] of spans(B-thick))galleryWall(lo,Math.min(hi,span),B,south);
    if(row===2){
      const studySide=galleryWall(0,left-door,E,north,H);
      // The three strips and two heads share the old wall's single atlas
      // tile. Splitting it after packing preserves every other UV address.
      const runs=lastSpans.slice(1).map(([lo,hi])=>galleryWall(lo,hi,E,north,H));
      for (const x of city.doors) {
        const {top,casing,casingDepth}=city;
        runs.push(wall([x,(top+H)/2,E],north,2*door,H-top));
        block([x,top+casing/2,E-casingDepth/2],2*(door+casing),casing,casingDepth,'#987249',27,0,north).param=1;
        letters([x,top+150,E-3],north,814,140,{destination:city.name,arrow:0});
      }
      const reveal={axis:0,centres:city.doors,half:door,top:city.top};
      for(const q of runs) q.reveal=reveal;
      for(const q of runs.slice(1)) q.bake=0;
      runs[0].wallRuns=runs;
      // Use one continuous wash across the Study and city openings. The
      // Study lamp is already applied separately by entranceWall.
      studySide.reveal=reveal;
      wall([left,(jambTop+H)/2,E],north,2*door,H-jambTop).reveal=reveal;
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
    if (row>0) passageSigns(B,south,row-1);
    if (row<rooms.length-1) passageSigns(E,north,row+1);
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
        const pieces=spans(edge);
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
      if(!p.mount && (row!==0 || !divider))lamp([p.x,p.y,p.z],p.n,divider?dividerOffset:p.n[0]?insetX:insetZ);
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
  // Fold a satin corner around each exposed edge. A light bevel and the
  // narrow shadow joint read in profile as well as from across the room.
  function displayTrim({x,z,n,width,depth,height,base,edge=18,cap=14,
      finish='#59463d',bevel='#987555',joint='#291f20',againstWall=false}){
    const u=rt(n), h=height-cap-base;
    function rail(y,rise,lip,tint,type){
      const inset=againstWall ? lip/2 : 0;
      block(add([x,y,z],n,inset),width+2*lip,rise,depth+2*(lip-inset),tint,type,0,n);
    }
    rail(height-cap/2,cap,6,finish,26);
    rail(height-cap-2,4,1,joint,0);
    for(const s of [-1,1])for(const t of (againstWall?[1]:[-1,1])){
      const end=scale(u,s), front=scale(n,t);
      const corner=add(add([x,base+h/2,z],end,width/2),front,depth/2);
      for(const [out,along] of [[front,end],[end,front]]){
        const at=(a,b)=>add(add(corner,along,a),out,b);
        face(at((1-edge)/2,5),out,edge+1,h,finish,26);
        face(at(-edge,2.5),neg(along),5,h,joint);
        face(at(-edge-2,.65),out,4,h,joint);
      }
      const diagonal=add(end,front);
      quad(add(corner,diagonal,3),scale(rt(diagonal),4),[0,-h,0],bevel,26);
    }
  }
  roomId=4;
  interactive.build({face,flat,block,picture,letters,add,rt,east,west,vert,displayTrim});
  furnishings.length=0;
  window.buildIslandDisplays({displays,displayDepth,room,face,quad,block,add,scale,rt,displayTrim});
  window.buildMovingCity({city,depth,door,room,face,quad,flat,block,picture,photos,
    east,west,north,south,scale,add,lamp});
  const mark=faces.length;
  window.buildAfterlight({width,ceilingEdges:[bands[1]+thick/2,depth],displayTrim,
    foyer,salon,left,lamp,room,obstacle,add,rt,scale,neg,vert,east,west,north,south,face,block,quad,flat,triangle,rod,tube});
  for(let i=mark;i<faces.length;i++)faces[i].decoration=true;
  return packLighting(faces);
}

const {packLighting, changedWallLights, wallLightPixels} = galleryLighting.create({
  width, left, door, hallHeight, partitionHeight, eye, rooms, hallTour, galleryFrames,
  footprints: () => window.galleryLightFrames
});

// A soft reflection of each wall wash on the ceiling. Group the lights
// by wall so only the nearby runs need evaluating. Exclude low partitions.
function ceilingPools() {
  const runs = new Map();
  for (const p of hallTour) {
    if (p.row===5 || p.mount) continue;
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

function createProgram(gl, ground = false) {
  const program = gl.createProgram();
  const floorExtent = `vec2(${width}.,${foyer.back}.)`;
  const variant = ground ? '#define GROUND' : '';

  function shader(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER, `#version 300 es
${variant}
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
#ifdef GROUND
 // Zero is the overhead lighting pass. Use the same material functions
 // and sun uniforms as the two perspective views (+1 and -1).
 if(mirror==0.){
   vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   P=vec3(uv*${floorExtent},0.).xzy;
   gl_Position=vec4(uv*2.-1.,0.,1.);
   return;
 }
#endif
 vec3 v=vec3(pos.x,pos.y*mirror,pos.z)-eyePos;
 float ahead=v.x*turn.x-v.z*turn.y;
 float depth=ahead*turn.w+v.y*turn.z;
 float up=v.y*turn.w-ahead*turn.z;
 gl_Position=vec4(focal.x*(v.x*turn.y+v.z*turn.x),focal.y*up,depth-48.,depth);
}`);
  shader(gl.FRAGMENT_SHADER, `#version 300 es
${variant}
precision highp float;
precision highp int;
in vec3 P,N,C;
in vec2 UV,LM;
flat in vec4 M;
uniform vec3 eyePos;
uniform vec3 pixel; // inverse frame size and vertical offset of the current strip
uniform vec4 captionWash;
uniform float mirror;
uniform float blendDetail;
uniform sampler2D wallInk,previousArt,detailArt,lightmap,plaster,limestone,art,lettering,pool,darkroom,bath;
uniform highp sampler2DArray studies;
uniform float studyRatio[15];
uniform float reflectionBias;
uniform highp sampler2D floorLight;
uniform bool cachedLight;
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
// The pale plaster falls into deep shade beside and below the frames.
// Bring up the diffuse light there for dark ink, leaving the print alone.
vec3 readingLight(vec3 wall) {
 if(captionWash.z==0. || mirror<0.)return wall;
 vec2 uv=(gl_FragCoord.xy+vec2(0.,pixel.z))*pixel.xy;
 vec2 d=(uv-captionWash.xy)*captionWash.zw;
 // Keep the colour of the plaster and the contact shadow of the frame.
 float amount=1.-smoothstep(.02,1.,dot(d,d));
 return wall*(1.+amount*.72*(1.-smoothstep(.26,.72,wall.g)));
}
uniform highp sampler3D carving;

float stroke(float d,float width,float aa){
 return 1.-smoothstep(width-aa,width+aa,abs(d));
}
uniform float lightPhase;
uniform highp sampler2DArray bixby;
uniform vec4 bixbyTile;
uniform float glassMotion;
uniform float sensorMotion;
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
const vec2 cityCentre=vec2(${(city.west+city.east)/2}.,${(city.front+city.back)/2}.);
const vec2 cityHalf=vec2(${(city.east-city.west)/2}.,${(city.back-city.front)/2}.);
const float citySlit=${city.slit}.;
const float cityPitch=${city.ribPitch.toFixed(6)};
const float cityCasing=${city.casing}.;
vec3 paving(vec2 p, out float relief, out float seam) {
 vec2 uv=p/vec2(448.,338.);
 vec2 dx=dFdx(uv), dy=dFdy(uv);
 vec2 footprint=max(fwidth(p),vec2(.2));
 float aa=length(footprint)*.56;
 vec2 q;
 vec3 tone;
 if(p.y>=thresholds.z&&p.x>${city.west-1}.){
  // Narrow lengths of dark porphyry, staggered down the long axis.
  q=(p-cityCentre)/vec2(528.,197.)+.5;
  q.x+=.5*mod(floor(q.y),2.);
  seam=groove(q,vec2(528.,197.),1.25);
  tone=vec3(.372,.352,.367);
 }else if(p.y>=thresholds.z){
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
// Warm reflected light from the far wall of the study.
vec3 studyBounce(float u){
 return vec3(.115,.089,.062)*poolAt(vec2((${foyer.back}.-P.z)/538.,u/1280.));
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
 float spill=exp(-reach*reach/(515.*515.));
 vec3 tint=vec3(.52,.69,.86);
 tint=mix(tint,vec3(.77,.56,.68),smoothstep(-260.,260.,P.z-thresholds.x));
 tint=mix(tint,vec3(.86,1.,.94),smoothstep(-260.,260.,P.z-thresholds.y));
 vec3 bounce=tint*(.013+.026*spill)*exp(-gap/245.)*(1.-smoothstep(480.,720.,gap));
 return (paint+bounce*(1.+grit)) * contact(gap);
}
// At floor level the doorways interrupt the walls. The two cross walls
// share two openings. The far wall also has two wide city passages.
float hallFloorGap(){
 float gap=min(P.z,min(P.x,${width}.-P.x));
 float west=${door}.-abs(P.x-${left}.);
 float east=${door}.-abs(P.x-${right}.);
 float cityEast=${door}.-abs(P.x-${city.doors[1]}.);
 gap=min(gap,length(vec2(max(max(west,east),max(cityEast,0.)),${depth}.-P.z)));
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
// Distances from the rear and side walls. The rear lights and their
// reflections use the same coordinates as the plaster and floor shadows.
vec2 keyholeEdges(){
 return vec2(${interactive.far}.-P.x,${interactive.halfSpan}.-abs(P.z-${interactive.z0}.));
}
float keyholeGap(bool floorLevel){
 float atDoor=P.x-${interactive.start}.;
 float gap=edge(keyholeEdges());
 if(!floorLevel) return min(gap,atDoor);
 vec2 jamb=vec2(atDoor,${interactive.cut}.-abs(P.z-${interactive.z0}.));
 vec2 centre=P.xz-vec2(${interactive.wall.x}.,${interactive.wall.z}.);
 float slab=boxDistance(centre,vec2(${interactive.wall.rx}.,${interactive.wall.rz}.));
 return min(min(gap,slab),length(max(jamb,0.)))-1.;
}
// Follow the long axis of each piece. Quarter-sawn oak has a slight
// wandering grain and much finer pores that soften with distance.
vec3 studyOak(vec2 board){
 vec3 figure=texture(carving,vec3(board*vec2(.00021,.0019),.46)).rgb-.5;
 board.y+=2.4*figure.x+.68*sin(.021*board.x+board.y*.085);
 float fibre=texture(carving,vec3(board*vec2(.00076,.012),.17)).g-.5;
 float pore=texture(plaster,board*vec2(.00059,.009)).r-.5;
 return C*(1.+.13*figure.y+.16*fibre+.82*pore);
}
vec3 foyerLight(vec3 n,vec2 plan) {
 float u=abs(P.x-1200.), d=P.z-${foyer.front}.;
 float y=P.y, h=${foyer.height}.-y;
 float grit=texture(plaster,plan/471.).r-.5;
 float rough=texture(plaster,plan.yx/132.).r-.5;
 float patina=.994+.85*grit+.41*rough;
 vec3 light;
 if(n.y<-.9){
   vec2 p=P.xz-vec2(1200.,${studyMid}.);
   vec2 panel=vec2(600.,${studyDepth/4}.);
   float joint=groove(p/panel,panel,1.2);
   float wash=exp(-abs(u-885.)/69.)+exp(-abs(abs(p.y)-${studyDepth/2-315}.)/69.);
   light=vec3(.51+.19*wash-.19*joint+.18*poolAt(p/813.));
   float rear=${foyer.back}.-P.z;
   float side=1200.-u-14.;
   light+=studyBounce(u);
   light+=vec3(.065,.051,.036)*exp(-side/155.);
   light*=contact(min(side,min(d,rear)));
 }else if(d>${studyDepth-10}.&&n.z<-.9){
   float a=poolAt(vec2((u-365.)/412.,(y-447.)/397.));
   float b=poolAt(vec2((u-832.)/282.,(y-468.)/362.));
   light=vec3(1.,.94,.86)*(.40+.72*a+.39*b);
   float mount=boxDistance(vec2(u,y-413.),vec2(680.,314.));
   light*=1.-.52*exp(-max(0.,mount)/22.);
   light*=.63+.37*smoothstep(0.,129.,1200.-u);
 }else if(abs(n.x)>.9&&u>1100.){
   float span=186.+.142*h;
   float beam=poolAt(vec2((d-${foyer.sideLights[0]}.)/span,(y-391.)/360.))
             +poolAt(vec2((d-${foyer.sideLights[1]}.)/span,(y-424.)/329.))
             +poolAt(vec2((d-${foyer.sideLights[2]}.)/span,(y-366.)/386.));
   light=vec3(.42,.40,.38)+vec3(1.,.95,.88)*.82*beam;
   light+=studyBounce(u);
   light*=.56+.44*smoothstep(0.,150.,min(d,${studyDepth}.-d));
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

 // Print on slightly warm paper, leaving the image independent of the wall wash.
 vec3 lit=vec3(1.,.977,.934)*dot(image,vec3(.28,.61,.11));
 // Dodge along the fingers holding the tongs, feathering out before the
 // white border. Keep the highlight on the metal tip below clipping.
 vec2 hand=UV-vec2(.773,.102);
 float dodge=poolAt(vec2((hand.x+.32*hand.y)/.066,hand.y/.15));
 lit*=exp2(1.12*dodge*(1.-smoothstep(.28,.68,lit.r)));
 return film(lit*darkroomExposure(UV,lit.r));
}
// At shallow angles the stone spreads reflected light more along the
// viewing direction. Scale the filter in texels of the chosen mirror mip.
vec3 stoneReflection(vec2 grain,float lod,float theta){
 vec2 uv=(gl_FragCoord.xy+vec2(0.,pixel.z))*pixel.xy+grain;
 float level=lod+reflectionBias+.64;
 vec2 spread=vec2(0.,(.96-.54*theta)*exp2(level)/float(textureSize(pool,0).y));
 vec3 rgb=.5*textureLod(pool,uv,level).rgb
         +.25*textureLod(pool,uv-spread,level).rgb
         +.25*textureLod(pool,uv+spread,level).rgb;
 return mix(vec3(dot(rgb,vec3(.27,.62,.11))),rgb,.72);
}
vec4 foyerPools(){
 vec2 p=P.xz-vec2(1200.,${foyer.front}.);
 float u=abs(p.x);
 float aisle=poolAt(p/vec2(409.,537.));
 float spill=exp(-abs(1200.-u)/245.)*(.67+.33*cos((p.y-${foyer.sideLights[0]}.)*6.283185/${foyer.sideLights[1]-foyer.sideLights[0]}.));
 float back=poolAt(vec2(p.x/833.,(p.y-${studyDepth}.)/391.));
 float path=poolAt(vec2(p.x/722.,(p.y-${studyDepth/2}.)/${studyDepth/2}.));
 float light=.36+.56*aisle+.21*path+.47*spill+.25*back;
 return vec4(vec3(1.,.96,.94)*light+studyBounce(u),1.);
}
vec3 foyerStone(vec3 base,float theta,float relief,float seam,vec4 pools){
 vec2 p=P.xz-vec2(1200.,${foyer.front}.);
 float u=abs(p.x);
 float edge=min(min(1200.-u,${studyDepth}.-p.y),p.y>0.?length(max(vec2(0.),vec2(${foyer.fold.foot}.-u,p.y))):420.-u);
 vec3 col=base*pools.rgb*(.45+.55*smoothstep(-2.,112.,edge));
 float occlusion=1.;
 ${foyer.tables.map(t=>`if(abs(P.x-${t.x}.)<${t.rx+160}.){
   vec2 local=P.xz-vec2(${t.x}.,${t.z}.);
   float under=boxDistance(local,vec2(${t.rx}.,${t.rz}.));
   float feet=boxDistance(vec2(local.x,abs(local.y)-${t.leg}.),vec2(${t.rx-20}.,10.));
   // Project the top away from the track, with a narrow contact core
   // at the shoes and a much broader shadow beneath the oak.
   float shade=boxDistance(local+vec2(${t.side*64}.,0.),vec2(${t.rx*1.25},${t.rz+30}.));
   occlusion=(.61+.39*smoothstep(-45.,95.,under))*(.72+.28*smoothstep(-24.,54.,shade))
            *(.22+.39*smoothstep(-1.,8.,feet)+.39*smoothstep(0.,53.,feet));
 }`).join('\n')}
 float fresnel=pow(1.-theta,3.);
 vec3 reflected=stoneReflection(relief*vec2(.018,.036),3.33+relief*6.-.65*fresnel,theta);
 float gloss=(.04+.075*fresnel)*max(0.,1.-.76*seam-relief);
 return mix(col,reflected,gloss)*occlusion*mix(1.,contact(3.*(edge-6.)),.38);
}
${window.inFlight.shader()}
${window.foldedGold.shader()}
${window.sailFinishes(window.humanGeometry)}
// Only these broad pools are independent of the lens and pixel footprint.
// Keep caustics, seams, contact shadows and all reflections at scene detail.
vec4 floorPools(){
 if(P.z>=thresholds.z)return foyerPools();
 if(P.z>=thresholds.y)return sailPools();
 if(P.z>=thresholds.x)return flightPools();
 return goldPools();
}
vec4 floorIrradiance(){
 // Do not interpolate across a doorway where the channels change meaning.
 if(cachedLight && min(edge(abs(P.z-thresholds.xy)),abs(P.z-thresholds.z))>${floorLightStep/2}.)
   return textureLod(floorLight,P.xz/${floorExtent},0.);
 return floorPools();
}
// Occlusion and a longer, raking cast shadow share the rotated footprint.
// Only evaluate the two soft penumbras close to a stone.
float islandShade(vec2 p,vec2 tangent,float halfLength){
 vec2 q=vec2(dot(p,tangent),dot(p,vec2(-tangent.y,tangent.x)));
 vec2 span=vec2(halfLength,${displayDepth/2}.);
 float gap=boxDistance(q,span);
 float shade=boxDistance(q-vec2(74.,-136.),span+vec2(0.,92.));
 return contact(gap)*(.82+.18*smoothstep(-34.,145.,shade));
}
float islands(){
 float ao=1.;
 ${displays.map(d=>'if (abs(P.z-'+d.z.toFixed(1)+')<1340.) ao*=islandShade(P.xz-vec2('+
   d.x.toFixed(1)+','+d.z.toFixed(1)+'),vec2('+d.ux.toFixed(6)+','+d.uz.toFixed(6)+'),'+(d.length/2).toFixed(1)+');').join('\n ')}
 return ao;
}
float gateOffset(){
 return min(abs(P.x-${city.doors[0]}.),abs(P.x-${city.doors[1]}.));
}
// Long, fine brushing follows each piece. The same satin finish picks up
// amber light at one end of the room and the cooler skylight at the other.
vec3 cityBrass(vec3 n,vec2 brush){
 vec3 v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 vec3 r=reflect(-v,n);
 float fibre=texture(plaster,brush/vec2(320.,22.)).r-.5;
 float patina=texture(carving,P/130.).g-.5;
 float glint=exp(-13.*(r.y-.52)*(r.y-.52));
 float rim=pow(1.-sat(dot(n,v)),3.);
 vec3 sky=mix(vec3(1.08,.96,.84),vec3(.84,.91,1.12),smoothstep(4760.,8840.,P.x));
 return sky*(vec3(.65,.49,.32)*(.63+.2*r.y+.08*patina+1.4*fibre)+
             vec3(1.,.88,.69)*(.15*glint+.18*rim));
}
vec3 cityFloor(vec3 base,float theta,float relief,float seam){
 vec2 p=P.xz-cityCentre;
 float gateway=gateOffset();
 // Each wall shades the stone independently. The front wall turns into
 // the jambs, with no strip of shadow across either open threshold.
 vec2 gap=cityHalf-abs(p);
 if(p.y<0.)gap.y=length(max(vec2(${door}.-gateway,gap.y),0.));
 gap-=1.; // Projection of the skirting beyond the plaster.
 float lane=exp(-p.y*p.y/278000.);
 float spill=poolAt(vec2(gateway/441.,(p.y+1300.)/512.));
 float light=.36+.34*lane+.31*spill+.19*exp(-abs(abs(p.x)-1900.)/490.);
 vec3 tint=mix(vec3(1.18,.814,.605),vec3(.671,.811,1.16),smoothstep(-1870.,1840.,p.x));
 vec3 col=base*(mix(vec3(1.),tint,.63)*light)+vec3(.061,.033,.017)*spill;
 // Light from the pale hall dies away inside the deep passage.
 float intoRoom=P.z-thresholds.z;
 col+=vec3(.155,.118,.087)*poolAt(vec2(gateway/430.,intoRoom/241.))*(1.-.33*seam);
 float fresnel=pow(1.-theta,3.);
 vec3 reflected=stoneReflection(vec2(relief)*.012,2.37+.82*relief-fresnel*.59,theta);
 float gloss=(.125+.23*fresnel)*(1.-seam*.79);
 vec3 finish=mix(col,reflected,gloss);
 // A flush brass divider protects the cut edges of both kinds of stone.
 float aa=max(.35,.55*fwidth(P.z));
 float edge=intoRoom-.4*cityCasing;
 if(edge<3.+aa){
   finish*=1.-.36*stroke(edge,1.4,aa)*min(1.,2./aa);
   vec3 brass=cityBrass(vec3(0.,1.,0.),P.xz);
   finish=mix(finish,brass,1.-smoothstep(-aa,aa,edge));
 }
 return finish*islands()*contact(1.3*gap.x)*contact(1.3*gap.y);
}
vec3 floorFinish(vec3 illumination,float theta){
 float relief,seam;
 vec3 stone=paving(P.xz,relief,seam);
 if(P.z>=thresholds.z && P.x>${city.west-1}.)return cityFloor(stone,theta,relief,seam);
 vec4 pools=floorIrradiance();
 if(P.z>=thresholds.z)return foyerStone(stone,theta,relief,seam,pools);
 float fresnel=pow(1.-theta,3.);
 vec3 reflected=stoneReflection(vec2(relief)*.014,2.72+relief*3.-.8*fresnel,theta);
 float gloss=(.070+.158*fresnel)*max(0.,1.-.86*seam-relief);
 float wall=contact(1.7*hallFloorGap());
 float shade=mix(1.,wall,.74);
 vec3 sill=mix(stone*illumination,reflected,gloss)*shade*vec3(.73,.75,.82);
 // Fade back to the shared sill only within each short passage.
 if(P.z<thresholds.x){
   vec3 honed=goldFloor(stone,reflected,gloss,pools,wall);
   return mix(sill,honed,smoothstep(0.,220.,thresholds.x-P.z));
 }
 if(P.z<thresholds.y){
   float blend=smoothstep(0.,220.,edge(abs(P.z-thresholds.xy)));
   vec3 honed=flightStone(stone,reflected,gloss,seam,pools)*shade;
   return mix(sill,honed,blend)*islands();
 }
 float human=smoothstep(0.,220.,P.z-thresholds.y);
 stone=mix(stone*illumination,sailStone(stone,illumination,seam,pools),human);
 if(P.z>thresholds.z-800.&&P.x<2300.){
   vec2 offset=P.xz-thresholds.wz;
   float spill=poolAt(offset/vec2(442.,302.));
   stone+=vec3(.36,.326,.29)*spill*(1.-smoothstep(365.,530.,abs(offset.x)))*(1.-.45*seam);
 }
 vec3 finish=mix(stone,reflected,gloss);
 finish*=shade*mix(vec3(.73,.75,.82),vec3(1.),human);
 float spill=poolAt(vec2(gateOffset()/425.,(P.z-thresholds.z)/376.));
 return (finish+vec3(.21,.123,.051)*spill)*islands();
}

const vec2 inkSize=vec2(2048.,1888.);
uniform vec4 wallSensor;
${window.r5SensorCoating}
// Preserve fine silver strokes as they fall below a display pixel.
float silverDensity(float alpha,float texel) {
 return 1.+.44*(1.-alpha)*smoothstep(1.,5.,fwidth(texel));
}
// Both original silver plates keep their native aspect ratio and the same
// engraved strokes. The sensor is sampled in millimetres in reflected views too.
vec3 engraving(vec3 col,bool camera,float tooth){
 vec2 size=vec2(854.,683.2);
 vec2 plate=(UV-.5)*M.zw/size;
 vec2 texel=vec2(camera?512.:1536.,410.)+plate*vec2(1024.,820.);
 vec4 inkSample=texture(wallInk,texel/inkSize);
 float lamp=poolAt((plate+vec2(0.,.12))/.47);
 col+=lamp*vec3(.054,.079,.094);
 if(any(greaterThan(abs(plate),vec2(.5))))return col;
 float density=clamp(.79+tooth*1.2+.16*lamp,.0,1.);
 density*=silverDensity(inkSample.a,texel.x);
 col=col*(1.-inkSample.a*density)+inkSample.rgb*density;
 if(camera){
   vec2 p=(texel-wallSensor.xy)/wallSensor.zw*vec2(18.,-12.);
   vec2 inset=vec2(18.,12.)-abs(p);
   vec2 mask=smoothstep(vec2(.29),.29+max(fwidth(p),vec2(.08)),inset);
   vec3 v=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
   float theta=sat(dot(normalize(N),v));
   vec3 glass=sensorCoating(p,sensorMotion*(1.-theta));
   col=mix(col,.42*col+1.24*glass,mask.x*mask.y);
 }
 return col;
}

// The reeded uprights and their spill share a dimmer. The doorway stays lit.
const float uprightLight=.5;
// Enrich the chamber's amber and violet light without raising its luma.
vec3 keyholeLight(vec3 color){
 float luma=dot(color,vec3(.2126,.7152,.0722));
 return mix(vec3(luma),color,1.18);
}
vec3 sunsetGlass(float y){
 vec3 light=mix(vec3(.94,.48,.26),vec3(1.,.82,.59),smoothstep(.02,.31,y));
 return mix(light,vec3(.60,.42,.62),smoothstep(.32,1.,y));
}
// A single reference for the plaster, shadow joint and inlay. Carry the
// arch level across the skylight opening before starting the other half.
float belowVault(float offset){
 float t=max(offset,citySlit)/cityHalf.y;
 return ${city.ceiling}.-${city.vaultDrop}.*t*t-P.y;
}
vec2 cityFrameOffset(){
 return vec2(gateOffset()-${door}.,P.y-${city.top}.);
}
float cityFrameShadow(){
 float outside=length(max(cityFrameOffset()-cityCasing,0.));
 return 1.-.52*exp(-outside/8.)-.13*exp(-outside/31.);
}
vec3 cityTrim(){
 vec3 n=normalize(N);
 if(M.y>1.5){
   vec2 brush=abs(n.y)>.6?P.zx:vec2(dot(P.xz,vec2(n.z,-n.x)),P.y);
   return cityBrass(n,brush)*mix(.61,.94,smoothstep(0.,100.,P.y));
 }
 // Mitre the head into the jambs, including the direction of the grain.
 vec2 side=cityFrameOffset();
 float d=max(side.x,side.y);
 float aa=max(.28,.56*fwidth(d));
 float joint=side.x-side.y;
 float jointAA=max(.3,.55*fwidth(joint));
 float cut=stroke(joint,.42,jointAA)*min(1.,.68/jointAA);
 float bevel=stroke(d-1.65,1.25,aa)*min(1.,1.7/aa);
 float rolled=stroke(d-cityCasing+1.45,.74,aa)*min(1.,1./aa);
 vec3 metal=cityBrass(n,vec2(joint>0.?P.y:P.x,d));
 metal*=.65+.16*step(joint,0.)+.12*smoothstep(0.,cityCasing,d);
 metal+=vec3(1.,.81,.52)*(.34*bevel+.13*rolled);
 return metal*(1.-.52*cut)*(.52+.48*smoothstep(0.,65.,P.y));
}
vec3 exhibition(int type){
 vec3 n=normalize(N);
 vec2 plan=abs(n.y)>.6 ? P.xz:vec2(dot(P.xz,vec2(n.z,-n.x)),P.y);
 float grit=texture(plaster,plan/420.).r-.5;
 float mineral=texture(carving,P/680.).r-.5;
 float grain=1.+.77*grit+.083*mineral;
 vec3 tint=mix(vec3(1.,.672,.406),vec3(.435,.634,.988),smoothstep(4760.,8840.,P.x));
 if(type==56){
   vec2 p=P.xz-cityCentre;
   vec2 gap=cityHalf-abs(p);
   if(M.y>2.5)return mix(vec3(1.,.884,.706),vec3(.663,.798,1.),smoothstep(5280.,8370.,P.x))+.09*mineral;
   if(M.y>.5&&M.y<1.5){
     float corner=abs(n.x)>.5 ? citySlit-abs(p.y) : gap.x;
     return C*(.6+.365*tint)*grain*contact(corner);
   }
   float rake=exp(-abs(abs(p.y)-citySlit)/317.);
   float edge=exp(-min(gap.x,gap.y)/135.);
   float rib=abs(mod(p.x+.5*cityPitch,cityPitch)-.5*cityPitch);
   float occlusion=.59+.41*smoothstep(0.,72.,rib);
   vec3 wash=vec3(.39)+tint*(.28+1.31*rake)+mix(vec3(.47,.34,.24),tint,.38)*edge;
   float perimeter=contact(gap.x)*contact(gap.y);
   return grain*C*wash*perimeter*(M.y>1.5?.88:occlusion);
 }
 float foot=contact(P.y-(type==55 ? ${city.skirting}. : 21.));
 if(type==54||type==57){
   float rim=smoothstep(0.,.1,edge(min(UV,1.-UV)));
   vec3 paint=C*grain*(.64+.27*rim+.095*n.z);
   return engraving(paint,type==57,grit)*foot;
 }
 if(type==55&&M.y>.5){
   if(M.y>1.5){
     float corner=length(cityHalf-abs(P.xz-cityCentre));
     return C*grain*(.84+.07*n.z)*contact(1.5*P.y)*mix(1.,contact(corner),.55);
   }
   float nearEnd=abs(P.z-${(depth+city.front)/2}.);
   float head=n.y<-.9 ? ${door}.-gateOffset() : ${city.top}.-P.y;
   float lightDist=abs(nearEnd-${(city.front-depth)/2-city.lightInset}.);
   vec3 reveal=C*(.51+.44*smoothstep(42.,220.,nearEnd))*grain*foot+
     mix(vec3(.235,.131,.066),tint*.22,.21)*exp(-lightDist/67.);
   // Filter the same line on all three surfaces, including when seen
   // almost edge-on from the far end of the gallery.
   float aa=max(.35,.55*fwidth(P.z));
   float strip=stroke(lightDist,1.65,aa)*min(1.,2.3/aa);
   return mix(reveal*contact(1.45*head),vec3(.77,.572,.388),strip);
 }
 if(type==53&&M.y>.5){
   float top=exp(-abs(P.y-720.)/300.);
   float stripe=.5+.5*cos(plan.x*.074+P.y*.001);
   return C*(.55+.18*n.z+.15*stripe+.48*top)*grain*foot;
 }
 // A grazing washer and a soft shadow behind each new mat. Resolve in
 // tangent space so only frames on the actual face contribute.
 float wash=0., shade=1.;
 ${photos.filter(p=>p.row===5 || p.mount && p.mount!=='niche').map(p=>`{
   vec2 v=P.xz-vec2(${p.x.toFixed(2)},${p.z.toFixed(2)});
   vec2 normal=vec2(${p.n[0].toFixed(6)},${p.n[2].toFixed(6)});
   if(abs(dot(v,normal))<1. && dot(n.xz,normal)>.99){
     vec2 q=vec2(dot(v,vec2(normal.y,-normal.x)),P.y-${p.y.toFixed(1)});
     vec2 size=vec2(${(p.width/2).toFixed(1)},${(p.height/2).toFixed(1)});
     float pool=poolAt((q-vec2(0.,128.))/vec2(size.x+156.,472.));
     wash=max(wash,pool);
     shade*=1.-.57*exp(-max(0.,boxDistance(q+vec2(1.,13.),size))/17.);
   }
 }`).join('\n ')}
 vec3 fill=type==55 ? .37+.29*tint : vec3(.53+.081*n.z+.13*sunAngle.z);
 vec3 key=type==55?mix(vec3(1.,.9,.78),tint,.31):vec3(1.,.954,.916);
 fill+=key*wash*(type==55?1.29:.69);
 if(type==55){
   vec2 offset=abs(P.xz-cityCentre);
   float drop=belowVault(offset.y);
   float gap=length(max(vec2(citySlit-offset.y,drop),0.));
   fill+=mix(vec3(.27,.18,.12),tint,.22)*exp(-gap/154.)+tint*.25*exp(-offset.y/270.);
   // Only real corners lose light. The wall continues across both lintels.
   float corner=length(cityHalf-offset);
   shade*=contact(gap)*mix(1.,contact(corner),.75);
   if(n.z>.9)shade*=cityFrameShadow();
   // The fine brass arris sits in a shadow joint, flush with all four
   // walls. Filter it by pixel footprint to keep it continuous in motion.
   float aa=max(.32,.55*fwidth(drop));
   if(abs(drop-8.)<9.+aa){
     float joint=stroke(drop-7.,5.,aa);
     float inlay=stroke(drop-8.,1.85,aa)*min(1.,2.6/aa);
     vec3 metal=cityBrass(n,vec2(plan.x,drop));
     metal*=.85+.29*stroke(drop-9.,.7,aa)*min(1.,1./aa);
     vec3 plasterColor=C*fill*foot*shade*grain*(1.-.53*joint);
     return mix(plasterColor,metal*mix(1.,contact(corner),.56),inlay);
   }
 }
 return C*fill*foot*shade*grain;
}
// Keep the glyphs intact. Matte paint picks up the wall texture and diffuse
// light, with enough of the surface showing through to carry its colour.
vec4 paintedLetters(sampler2D sheet,vec2 uv,vec3 light,float opacity){
 vec4 ink=textureGrad(sheet,uv,.8*dFdx(uv),.8*dFdy(uv));
 vec2 wall=vec2(dot(P.xz,vec2(N.z,-N.x)),P.y);
 float grain=texture(plaster,wall/440.).r-.5;
 ink.rgb*=clamp(.62+.27*light+vec3(.38*grain),.69,.89);
 return ink*opacity;
}
// The Study doorway is stencilled into a separate sheet.
vec3 gearLettering(vec3 paint,vec3 light,vec2 offset,vec2 centre,vec2 extent){
 vec4 ink=paintedLetters(wallInk,(centre+offset)/inkSize,light,.84);
 if(all(lessThan(abs(offset),extent-2.))){
   paint=paint*(1.-ink.a)+ink.rgb;
 }
 return paint;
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
#ifdef GROUND
 if(mirror==0.){outputColor=floorPools();return;}
 if(type==66){outputColor=sailGlass();return;}
#else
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
   // Mitred graphite with a dark reveal. Filter at a distance.
   vec2 offset=vec2(abs(P.x-thresholds.w)-${door}.,P.y-${foyer.jambTop}.);
   float d=max(offset.x,offset.y);
   float aa=max(.45,.62*fwidth(d));
   float line=stroke(d-7.,2.5,aa)*min(1.,3.6/aa);
   float seam=stroke(offset.x-offset.y,.9,aa);
   float lip=stroke(d-${foyer.trim-2}.,1.4,aa);
   vec3 finish=C*(.47+.32*smoothstep(9.,16.,d)+.14*step(offset.x,offset.y)-.27*seam);
   finish+=vec3(.106*lip);
   outputColor=vec4(finish*(1.-.48*line),1.);return;
 }
 // A soft wash along the edge of the plain plaster ceiling.
 if(type==41){
   float gap=keyholeGap(false);
   float grain=texture(plaster,P.xz/420.).r-.5;
   vec3 paint=C*(.86+.58*grain)+keyholeLight(vec3(.19,.125,.078))*exp(-gap/164.);
   outputColor=vec4(paint*contact(gap),1.);return;
 }
 if(type==43){
   vec3 light=uprightLight*keyholeLight(sunsetGlass(P.y/${interactive.ceiling}.));
   float rib=(P.z-${interactive.z0}.)*.46;
   float glass=(.065*sin(rib)+.048*cos(2.*rib))*(1.-smoothstep(.6,3.,fwidth(rib)));
   float edgeFade=smoothstep(0.,.075,edge(min(UV,1.-UV)));
   outputColor=vec4(light*(.72+.26*edgeFade+glass),1.);return;
 }
 if(type==44){
   // Smoked glass rises from amber to a single violet across the lintel.
   float height=min(P.y/${interactive.top}.,1.);
   outputColor=vec4(mix(C,sunsetGlass(height),.67),1.);return;
 }
 if(type==27&&M.y>.5){outputColor=vec4(film(cityTrim()),1.);return;}
 if(type>=53&&type<=57){
  vec3 finish=exhibition(type);
  outputColor=vec4(film(type==53 ? readingLight(finish) : finish),1.);
  return;
 }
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
  float facing=1.-step(d+.01,lit);
  vec3 rim=vec3(.106,.111,.117)+.036*UV.y+lip*mix(vec3(.026),vec3(.29,.26,.22),facing);
  // The mount receives raking light from above. Reverse the highlight
  // on the cut edge. Keep both effects outside the photographic opening.
  float cut=smoothstep(18.5-aa,20.5+aa,d)*min(1.,1.2/max(.01,aa));
  float exposure=.893-.054*UV.y+.029*sunAngle.z;
  vec3 paper=vec3(1.,.987,.961)*(exposure-.19*exp(-max(d-4.,0.)/5.)+cut*(.054-.13*facing));
  vec3 mount=mix(rim,paper,smoothstep(4.4-aa,4.4+aa,d));
  outputColor=vec4(mix(mount,image,smoothstep(21.-aa,21.+aa,d)),afterDark?0.:1.);
  return;
 }else if(type==11){
  // Preserve the glass labels on the Study tables.
  if(abs(N.y)>.5){outputColor=texture(lettering,UV);return;}
  vec3 wash=LM.x<0. ? vec3(.91) : texture(lightmap,LM).rgb*(255./150.);
  vec4 t=paintedLetters(lettering,UV,wash,M.y< -1.5 ? .98 : .84);
  // The frame casts a soft shadow across the invitation below the photograph.
  if(M.y>0.)t.rgb*=1.-.18*exp(-max(M.y-18.-P.y,0.)/22.);
  outputColor=t;
  return;
 }
#endif
 vec3 normal=normalize(N);
 vec3 look=normalize(vec3(eyePos.x,eyePos.y*mirror,eyePos.z)-P);
 float theta=sat(dot(normal,look));
 vec3 refl=reflect(-look,normal);
 vec2 plan=abs(normal.y)>.6 ? P.xz : vec2(dot(P.xz,vec2(normal.z,-normal.x)),P.y);
 float grain=hash(gl_FragCoord.xy+vec2(0.,pixel.z))-.5;
 vec4 baked=LM.x<0. ? vec4(0.,0.,0.,1.) : texture(lightmap,LM);
 vec3 light=LM.x<0. ? vec3(.87+.23*normal.y+.07*normal.z-.035*normal.x) :
          baked.rgb*(255./150.);
 // Neutral daylight retains some warm bounce from the plaster.
 float white=dot(light,vec3(.27,.62,.11));
 light=mix(light,vec3(white),.50);
 vec3 col=C*light;
#ifndef GROUND
 if(type==0&&M.y<0.){
  // The skirting catches light at the lip and darkens at the stone.
  col*=mix(1.,contact(2.*min(P.y,hallCorner())),.76);
  col+=vec3(.047,.044,.039)*smoothstep(11.,14.,P.y);
 }else if(type==3){
  vec3 paint=C;
  if(abs(normal.x)>.9 && abs(P.x-1200.)>1100.){
    // Paint directly on the Study plaster, under the same lamps and grain.
    // Both drawings read left to right from the aisle.
    float along=(P.z-${studyMid}.)*sign(P.x-1200.);
    vec2 p=vec2(912.,256.)+vec2(along,428.-P.y)*(1824./${studyDepth-300}.);
    vec2 texel=vec2(112.,864.)+clamp(p,vec2(0.),vec2(1824.,512.));
    vec2 sketch=texture(wallInk,texel/inkSize).rg;
    float ink=P.x>1200.?sketch.r:sketch.g;
    paint=mix(paint,vec3(.773,.788,.725),.40*ink);
  }
  col=paint*foyerLight(normal,plan);
 }else if(type==4){
  float fibre=texture(plaster,plan/132.).r-.5;
  float mist=texture(limestone,plan/420.).r-.5;
  float wash=.95+.14*normal.y+.03*normal.z;
  if(P.z<13500.){
    float light=poolAt(vec2((abs(P.x-1200.)-393.)/218.,(P.y-349.)/401.));
    wash=(.70+.40*light)*(.91+.09*normal.z)*(.68+.32*smoothstep(0.,90.,P.y));
  }
  col=C*(wash+fibre*.77+mist*.38);
 }else if(type==19){
   col=studyOak(M.w>M.z?plan.yx:plan)*(.96+.16*normal.y+.09*abs(normal.x));
   // Recessed trestles lose light under the slab and at the bronze shoe.
   if(M.y>0.)col*=(.61+.39*smoothstep(0.,48.,M.y-P.y))*(.63+.37*smoothstep(9.,64.,P.y));
 }else if(type==9){
   col=studyOak(P.zx)*vec3(1.08,1.08,1.14);
   col+=vec3(.09,.078,.064)*pow(1.-theta,3.);
   float beam=0., gap=1000., castGap=1000.;
   ${foyer.displays.map(d=>`{
     vec2 p=P.xz-vec2(${d.x}.,${d.z}.);
     beam+=poolAt(p/vec2(140.,115.));
     // The beam crosses the oak from the aisle. Project toward the wall
     // and soften the cast separately from the base touching the wood.
     vec2 qShadow=vec2(p.x*${d.table.side}.,p.y);
     qShadow.x+=clamp(-qShadow.x,0.,${(.37*d.scale*d.height).toFixed(2)});
     castGap=min(castGap,${d.model==='r5'?'boxDistance(qShadow,vec2(18.,36.))-4.':'length(qShadow)-'+(.58*d.rz).toFixed(2)});
     vec2 stand=vec2(${d.sign.z}.-P.z,P.x-${d.sign.x.toFixed(3)})*${d.table.side}.;
     vec2 halfSize=vec2(${foyer.placard.width/2}.,${(d.sign.run/2).toFixed(3)});
     float radius=${foyer.placard.radius};
     float lip=boxDistance(stand,halfSize-radius)-radius;
     // Keep the glass's cast on the same side as the instrument's.
     float shade=boxDistance(stand+vec2(.2,1.6),halfSize-radius)-radius;
     col*=(.46+.54*smoothstep(-.5,2.1,lip))*(.54+.46*smoothstep(-2.,9.,shade));
     ${d.model==='r5'?`float a=${d.angle};
     vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p/${d.scale};
     gap=min(gap,${d.scale}*min(boxDistance(q+vec2(0.,3.),vec2(60.,16.))-3.,length(q-vec2(-49.,15.))-16.));`:
     `gap=min(gap,length(p)-${(d.model==='ef'?27:31)*d.scale});`}
   }`).join('\n')}
   col*=(.62+.32*beam)*(.27+.43*smoothstep(-1.,5.,gap)+.3*smoothstep(0.,16.,gap));
   col*=.72+.28*smoothstep(-9.,14.,castGap);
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
     col+=C*(vec3(.23,.189,.16)*sunAngle.z+apricot*.19*smoothstep(360.,1390.,P.y))*bounce*baked.a;
   }
   if(P.x<=6300. && P.z>thresholds.x && P.z<thresholds.y){
     float bounce=smoothstep(0.,220.,edge(abs(P.z-thresholds.xy)));
     float high=smoothstep(100.,1170.,P.y);
     col+=C*(vec3(.41,.32,.253)+high*vec3(.09,.07,.052))*sunAngle.z*bounce*baked.a;
   }
   if(P.z>thresholds.y){
     float bounce=smoothstep(0.,220.,P.z-thresholds.y)*sunAngle.z;
     col+=C*vec3(.125,.113,.092)*bounce*baked.a*(.55+.45*smoothstep(320.,940.,P.y));
   }
   col*=mix(1.,contact(1.6*min(P.y-16.,hallCorner())),.58);
   if(abs(P.z-thresholds.z)<.5&&normal.z<-.99) {
     if(P.x<2400.)col=mix(col,entranceWall(col,light,grit+.45*fine),1.-smoothstep(2050.,2400.,P.x));
     else col*=mix(1.,cityFrameShadow(),.67);
   }
  }else if(normal.y<-.99)col=hallCeiling(col,grit);
  else if(M.y==-2.){
   // Warm grazing light converges on the only work in this room.
   bool front=normal.x<-.99 && abs(P.x-${interactive.wall.x-interactive.wall.rx}.)<1.;
   float spot=0.,shadow=1.;
   if(front){
   float width=436.+.132*(1030.-P.y);
   ${interactive.tour.map(p=>`{
     float dx=distance(P.xz,vec2(${p.x.toFixed(1)},${p.z.toFixed(1)}));
     vec2 beam=vec2(dx/width,(P.y-${p.y.toFixed(1)})/430.);
     spot+=(1.-spot)*exp(-dot(beam,beam));
     vec2 delta=abs(vec2(dx,P.y-${(p.y-18).toFixed(1)}))-vec2(${p.width.toFixed(1)},${p.height.toFixed(1)})*.5;
     shadow*=1.-.60*exp(-length(max(delta,vec2(0.)))/22.);
   }`).join('')}
   }
   vec2 edges=keyholeEdges();
   float lip=exp(-abs(P.y-(front ? ${interactive.wall.height-4}. : ${interactive.ceiling-33}.))/116.);
   float base=exp(-abs(P.y-39.)/54.);
   float rake=poolAt(vec2(length(edges-vec2(0.,${interactive.upright.inset}.))/640.,(P.y-450.)/960.));
   float rim=front ? exp(-abs(edges.y-${interactive.halfSpan-interactive.wall.rz}.)/92.) : 0.;
   float glow=front ? .17*lip : .42*lip;
   vec3 wash=vec3((front?.76:.55)+.14*smoothstep(0.,235.,P.y))+vec3(1.,.92,.81)*(1.21*spot+glow);
   vec3 bounce=vec3(1.,.55,.32)*(uprightLight*.46*rake+.085*rim+.035*base+.10*glow);
   col=keyholeLight(C*wash+bounce)*shadow*(.99+.75*grit+.42*fine);
   if(afterDark)col*=.82;
  }
  if(abs(normal.y)<.01)col=readingLight(col);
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
 if(afterDark&&type!=1&&type!=3&&type!=4&&type!=9)col*=vec3(.79,.78,.83);
#else
 if(type==7){
  if(P.x>6300. && abs(P.z-6440.)<2000.){
   // The perimeter light falls softly across the stone.
   vec2 p=P.xz-vec2(${interactive.lensX}.,${interactive.z0}.);
   float radius=length(p);
   vec2 tile=p/vec2(390.,390.)+.5;
   float seam=groove(tile,vec2(390.),1.0);
   float vein=texture(limestone,p/429.).r-.5;
   float edgeDist=keyholeGap(true);
   float a=exp(-pow(radius/855.,2.));
   float brightness=.64+.30*a+.036*(hash(floor(tile))-.5)+vein-.14*seam;
   brightness*=.76+.24*smoothstep(0.,230.,edgeDist);
   float fresnel=pow(1.-theta,3.);
   vec3 ref=stoneReflection(vec2(vein)*.011,2.54+vein*2.-.62*fresnel,theta);
   vec3 tint=afterDark?vec3(.20,.21,.23):vec3(.54,.46,.37);
   float poolLight=.072*a;
   col=mix(tint*brightness+poolLight*keyholeLight(vec3(.98,.75,.48)),ref,(.125+.22*fresnel)*(1.-.76*seam));
   vec2 toLight=keyholeEdges()-vec2(0.,${interactive.upright.inset}.);
   col+=uprightLight*keyholeLight(vec3(.17,.079,.045))*poolAt(toLight/vec2(960.,325.))*(1.+vein-.24*seam);
   col*=mix(1.,contact(2.*edgeDist),.75);
  }else col=floorFinish(light,theta);
 }else if(type==13){
  col=C*.91;
 }
#endif
 vec2 edgePos=(gl_FragCoord.xy+vec2(0.,pixel.z))*pixel.xy-.5;
 col*=1.0-.16*dot(edgePos,edgePos);
 outputColor=vec4(film(max(col,vec3(0)))+grain*.009,1.);
}`);
  gl.linkProgram(program);
  return program;
}

function setupProgram(gl, program, hallFloor) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = (gl.getAttachedShaders(program) || []).map(s=>gl.getShaderInfoLog(s));
    throw Error([gl.getProgramInfoLog(program), ...logs].filter(Boolean).join('\n') || 'Gallery shader unavailable');
  }
  gl.useProgram(program);
  const u = {};
  const names = ['lightPhase','glassMotion','sensorMotion','sunAngle','eyePos', 'turn', 'focal', 'mirror', 'pixel', 'captionWash', 'reflectionBias', 'blendDetail', 'wave', 'tileSpan'];
  for (const name of names)u[name] = gl.getUniformLocation(program, name);
  u.cachedLight = gl.getUniformLocation(program,'cachedLight');
  gl.uniform2f(gl.getUniformLocation(program,'goldOrigin'),hallFloor.x+.5,hallFloor.y+.5);
  const units = ['lightmap', 'detailArt', 'plaster', 'limestone', 'art', 'lettering', 'pool'];
  units.forEach((name, i)=>{
    if (name) gl.uniform1i(gl.getUniformLocation(program, name), i);
  });
  gl.uniform1i(gl.getUniformLocation(program, 'previousArt'), 8);
  gl.uniform1i(gl.getUniformLocation(program, 'carving'), 7);
  gl.uniform1i(gl.getUniformLocation(program, 'darkroom'), 9);
  gl.uniform1i(gl.getUniformLocation(program, 'floorLight'), 11);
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
    // Patch the base level before filtering. Avoid a second full-size canvas
    // when the sheet fits in one texture, including on context restoration.
    if (unit === 4 && img === sheet && sheet.tiles) {
      for (const [number, tile] of Object.entries(sheet.tiles)) {
        const [x,y] = previews.tiles[number-1];
        gl.texSubImage2D(target, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, tile);
      }
    }
    if (mips) gl.generateMipmap(target);
    if (aniso && [1, 4, 5, 9, 12, 13].includes(unit)) {
      gl.texParameterf(target, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    }
    return tex;
  }
  // Bloom borrows 10 (glass backdrop) and 11 (floor light) and restores both.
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
  let pending = assets.length, wallTexture, refreshWall;
  const mural = new Map();
  function refreshMural(layers) {
    if (disposed || gl.isContextLost()) return;
    for (const [unit, previous] of mural) {
      const image = unit === 9 ? layers.darkroom : layers.bath;
      mural.set(unit, texture(unit, image));
      gl.deleteTexture(previous);
    }
  }
  for (const { id, unit } of assets){
    let image = unit === 4 ? sheet : new Image();
    const upload = ()=>{
      if (disposed || gl.isContextLost()) return;
      let source = image.naturalWidth ? image : null;
      if (unit === 4 && source) {
        const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        const {width,height} = sheet.tiles ? previews : sheet;
        if (Math.max(width,height) > limit || height !== sheet.height) {
          // Older GPUs use the same half-size fallback. Studio can also
          // append new rows below the original sheet.
          const scale = Math.max(width,height) > limit ? 0.5 : 1;
          source = document.createElement('canvas');
          source.width = width * scale;
          source.height = height * scale;
          const ctx = source.getContext('2d');
          ctx.scale(scale,scale);
          ctx.fillStyle = '#222';
          ctx.fillRect(0,0,width,height);
          ctx.drawImage(sheet, 0, 0);
          for (const [number, tile] of Object.entries(sheet.tiles ?? {})) {
            const [x,y] = previews.tiles[number-1];
            ctx.drawImage(tile,x,y);
          }
        }
      }
      const tex = texture(unit, source, unit === 2 || unit === 3, unit > 0);
      if (unit === 9 || unit === 13) mural.set(unit,tex);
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
      if (unit === 4) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
        const previous = wallTexture;
        wallTexture = tex;
        if (previous) {
          gl.deleteTexture(previous);
          return;
        }
      }
      if (!--pending) schedule();
    };
    if (unit === 4) refreshWall = ()=>{ image = sheet; upload(); };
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
  return { texture, neutral, bind, sensor, refreshWall, refreshMural, ready: ()=>!pending, dispose: ()=>{ disposed = true; } };
}

const atlasWidth = 2048, atlasHeightLimit = 4096;

function museumLettering() {
  const style = document.defaultView?.getComputedStyle(document.documentElement);
  const family = style?.getPropertyValue('--museum-type').trim() || 'system-ui, Arial, sans-serif';
  const caps = style?.getPropertyValue('--museum-caps').trim() || 'small-caps';
  return (size, weight = 500) => caps + ' ' + weight + ' ' + size + 'px ' + family;
}

function uploadSigns(gl, texture, model) {
  const limit = Math.min(atlasHeightLimit,gl.getParameter?.(gl.MAX_TEXTURE_SIZE) || atlasHeightLimit);
  const highRes = limit >= 2*atlasWidth;
  const sheetWidth = highRes ? 2*atlasWidth : atlasWidth;
  model.letterWidth = sheetWidth;
  // Pack first. The number of rows depends on the hanging and the captions.
  const rows = [], tiles = [];
  let usedHeight = 0;
  const alreadySet = new Map();

  function extent({ text }) {
    if (text.gear) return [990, 2*text.tileHeight];
    if (text.gallerySign) return [1290, 238];
    if (text.destination) return [560, 96];
    if (text.feature?.row===4) return [text.feature.overhead.w, text.feature.overhead.h];
    if (text.feature) return [776, 174];
    if (text.inscription) return [824,154];
    if (text.walkPrompt != null) {
      const {w,h} = walkLettering(photos[text.walkPrompt]);
      return [2*w, 2*h];
    }
    // Match the physical label aspect ratio, including the narrower bays.
    // Multiples of four keep the tile width integral at both upload densities.
    const p=photos[text.label], h=p.captionLines.length>1 ? 176 : 142;
    return [4*Math.round(h*p.labelBox.w/p.labelBox.h/4),h];
  }
  // Rasterize from the font at the final density. Preserve the line breaks,
  // tracking and physical size of the original lettering at every resolution.
  const captionDensity = primaryTouch() ? 1.25 : 1.5;
  const titles = model.faces.filter(q=>q.text).map(q=>{
    const [w,h] = extent(q), t = q.text;
    const density = !highRes ? 1 : t.feature ? 2.5 : t.inscription ? 2 :
      t.walkPrompt != null ? 1.5 : t.label != null ? captionDensity : 1;
    return [q,w*density,h*density,density];
  });
  titles.sort((a,b)=>b[2]-a[2]);
  for (const [q,w,h,density] of titles){
    const t = q.text;
    const shared = t.walkPrompt != null ? 'walk-' + w + '-' + h + '-' + photos[t.walkPrompt].darkInk :
      t.destination ? 'to-' + t.destination + '-' + t.arrow : t.gallerySign ? 'gallery' : t.gear ?? t.label;
    if (alreadySet.has(shared)) {
      q.letter = alreadySet.get(shared);
      continue;
    }
    let row = rows.find(r=>r.x+w+8<=sheetWidth && h<=r.height);
    if (!row) {
      if (w+8>sheetWidth) throw Error('Sign wider than lettering atlas');
      row = {x:0,y:usedHeight,height:h};
      rows.push(row);
      usedHeight += Math.ceil(h)+8;
    }
    q.letter = [row.x + 4, row.y + 4, w, h];
    if (shared != null) alreadySet.set(shared, q.letter);
    tiles.push([q,density]);
    row.x += w + 8;
  }
  model.letterHeight = usedHeight;
  const atlas = document.createElement('canvas');
  // Keep logical UVs identical even on GPUs that need a smaller texture.
  const scale = Math.min(1, limit / Math.max(sheetWidth, usedHeight));
  atlas.width = Math.round(sheetWidth * scale);
  atlas.height = Math.round(usedHeight * scale);
  const ctx = atlas.getContext('2d');
  if (scale < 1) ctx.scale(atlas.width / sheetWidth, atlas.height / usedHeight);
  const lettering = museumLettering();
  for (const [{text:t,letter:[x0,y0,pw,ph]},density] of tiles) {
    const w=pw/density, h=ph/density;
    ctx.save();
    ctx.translate(x0,y0);
    if (density!==1) ctx.scale(density,density);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    function line(str, y, font, color, spacing = 0, x = w / 2, max = w * .96) {
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.letterSpacing = spacing + 'px';
      ctx.fillText(str, x, y, max);
    }
    function featureTitle(y, size, weight, color) {
      ctx.font = lettering(size, weight);
      ctx.letterSpacing = '2px';
      const fit = Math.min(1, w * .94 / ctx.measureText(t.feature.title).width);
      line(t.feature.title, y, lettering(size * fit, weight), color, 2 * fit);
    }
    // Fit a block uniformly so the browser never condenses an individual
    // line to fit its width. Keep paired lines on the same type scale.
    function block(lines, y, step, size, weight, color, spacing, inset) {
      const available=w-2*inset;
      ctx.textAlign='left';
      ctx.font=lettering(size,weight);
      ctx.letterSpacing=spacing+'px';
      const fit=Math.min(1,available/Math.max(...lines.map(str=>ctx.measureText(str).width)));
      ctx.font=lettering(size*fit,weight);
      ctx.letterSpacing=spacing*fit+'px';
      ctx.fillStyle=color;
      lines.forEach((str,i)=>ctx.fillText(str,inset,y+i*step));
    }
    const ink = '#fffdf7';
    if (t.gallerySign) {
      line('Step ' + interactive.name, h/2, lettering(74), '#fff6e4', 8);
    } else if (t.inscription) {
      line(t.inscription.title,48,lettering(62,530),'#ffe1b0',4);
      line(printCaption(t.inscription),114,lettering(35,550),'#f6cf95',4);
    } else if (t.feature?.row===4) {
      featureTitle(32,50,560,'#ded0bd');
      ctx.fillStyle='#ad855d';
      ctx.fillRect(w/2-38,62,76,1.6);
      line(t.location,88,lettering(28,550),'#e2bd92',7);
    } else if (t.feature) {
      // Only the Colosseum pair shares a timeline. Follow the print numbers
      // through a rehang and use the same local times as Print notes.
      const print = t.feature.id + 1;
      const exposure = print === 2 || print === 41 ? printNotes[print] : null;
      const placeY = exposure ? 94 : 139;
      featureTitle(exposure ? 36 : 70,68,600,'#fff4dd');
      const place = t.location;
      line(place, placeY, lettering(exposure ? 27 : 34,550), '#f6cf95', 8);
      const inset = Math.max(121, ctx.measureText(place).width / 2 + 34);
      ctx.fillStyle='#bc925d';
      for (const s of [-1,1]) ctx.fillRect(w/2+s*(inset+45)-45,placeY-2,90,1.6);
      if (exposure) {
        const time = exposure.capture.split(' · ')[0];
        line(time, 140, lettering(26,540), '#fff0d7', 1.5);
      }
    } else if (t.gear) {
      // Draw the Tabletop.html face at double resolution for close viewing.
      ctx.scale(2,2);
      const width=w/2, height=h/2;
      function layer(inset,radius,paint) {
        ctx.fillStyle=paint;
        ctx.beginPath();
        ctx.roundRect(inset,inset,width-2*inset,height-2*inset,radius);
        ctx.fill();
      }
      // Project the corners onto the CSS gradient axis, measured from 12 o'clock.
      function gradient(degrees) {
        const a=degrees*Math.PI/180, dx=Math.sin(a), dy=-Math.cos(a);
        const r=(width*Math.abs(dx)+height*Math.abs(dy))/2;
        return ctx.createLinearGradient(width/2-r*dx,height/2-r*dy,width/2+r*dx,height/2+r*dy);
      }
      const rim=gradient(180);
      rim.addColorStop(0,'#ddd9ce');
      rim.addColorStop(.12,'#7d8585');
      rim.addColorStop(1,'#485050');
      layer(0,6.5,rim);
      const glass=gradient(147);
      glass.addColorStop(0,'#272d30');
      glass.addColorStop(.43,'#0c1012');
      glass.addColorStop(1,'#0e1012');
      layer(.7,5.8,glass);
      layer(3,3.5,'#ffffff29');
      layer(3.8,2.7,glass);
      const satin=gradient(115);
      satin.addColorStop(0,'#ffffff0f');
      satin.addColorStop(.26,'#ffffff09');
      satin.addColorStop(.263,'#ffffff00');
      satin.addColorStop(.66,'#ffffff00');
      satin.addColorStop(1,'#ffffff06');
      layer(.7,5.8,satin);
      ctx.fillStyle='#ef5e49';
      ctx.shadowColor='#fa533766';
      ctx.shadowBlur=10;
      ctx.fillRect(30,33,27,2.2);
      ctx.shadowBlur=0;
      ctx.shadowColor='transparent';
      ctx.textAlign='left';
      line(t.kind,34,lettering(14.5,500),'#bfc9ca',1.2,67);
      ctx.textAlign='right';
      line(t.year,34,lettering(14.5,500),'#bfc9ca',1,width-30);
      ctx.textAlign='left';
      line(t.gear,75,lettering(32,540),'#f6f3ec',-.67,30,width-60);
      const rule=ctx.createLinearGradient(30,0,width-30,0);
      rule.addColorStop(0,'#bcc3c67a');
      rule.addColorStop(1,'#b3babc21');
      ctx.fillStyle=rule;
      ctx.fillRect(30,104,width-60,.85);
      t.fact.forEach((str,i)=>line(str,130+22*i,lettering(17.5,460),'#dce4e5',.2,30,width-60));
    } else if (t.walkPrompt != null) {
      const p = photos[t.walkPrompt], action = primaryTouch() ? 'Tap' : 'Click';
      if (p.row === 4 || p.mount==='clock') {
        line(action + ' the photo to explore in 3D', h/2, lettering(p.row===4 ? 62 : 49,560), '#fff0d2', 2);
      } else {
        const inset=16;
        block([action+' the photo','to explore in 3D'],24,43,37,560,p.darkInk?'#080e11':'#fff2d9',1,inset);
        ctx.fillStyle=p.darkInk?'#67411c':'#dab47a';
        ctx.fillRect(inset,1,w-inset*2,2.2);
      }
    } else if (t.label != null) {
      const p = photos[t.label], {title} = p;
      const font = lettering(38, 630);
      const inset = 13, available = w-2*inset;
      ctx.textAlign = 'left';
      ctx.font = font;
      ctx.letterSpacing = '1px';
      // Break on a word boundary even if the two lines differ in length.
      const cuts = Array.from(title.matchAll(/ (?=[A-Za-z])/g), (m)=>m.index);
      const distance = (i)=>Math.max(ctx.measureText(title.slice(0,i)).width,ctx.measureText(title.slice(i+1)).width);
      const cut = cuts.sort((a,b)=>distance(a)-distance(b))[0];
      const rows=ctx.measureText(title).width>available && cut ? [title.slice(0,cut),title.slice(cut+1)] : [title];
      block(rows,rows.length>1?30:69,39,38,630,p.darkInk?'#151d22':ink,1,inset);
      ctx.textBaseline='alphabetic';
      const baseline=h*(1-p.labelBox.foot/p.labelBox.h);
      block(p.captionLines,baseline-34*(p.captionLines.length-1),34,29,530,p.darkInk?'#502907':'#f5dfbd',.65,inset);
    } else if (t.destination) {
      // Unlit passage walls stay dark even in the pale gallery.
      const {destination,arrow} = t;
      ctx.font = lettering(48, 600);
      ctx.letterSpacing = '3px';
      const width = ctx.measureText(destination).width;
      const fit = Math.min(1, (w*.94 - (arrow ? 84 : 0)) / width);
      const x = w/2 - arrow*42;
      line(destination, h/2, lettering(48*fit, 600), ink, 3*fit, x);
      if (arrow) {
        const tip = x + arrow*(width*fit/2 + 80);
        ctx.strokeStyle = '#edc889';
        ctx.lineWidth = 5;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(tip - arrow*54, h/2);
        ctx.lineTo(tip, h/2);
        ctx.moveTo(tip - arrow*18, h/2 - 17);
        ctx.lineTo(tip, h/2);
        ctx.lineTo(tip - arrow*18, h/2 + 17);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  texture(5, atlas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  atlas.width = atlas.height = 1;
}

function sculptureGeometry(gl, program, bind, bandHeight) {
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
    const du = q.type===10 ? w/(w-42) : 1, dv = q.type===10 ? h/(h-42) : 1;
    for (const corner of q.tri ? [0, 1, 2] : [0, 2, 1, 1, 2, 3]){
      const a = corner % 2, b = corner >> 1;
      const p = q.tri ? q.tri[corner] : q.c.map((v, k)=>v + q.r[k] * (a - .5) + q.d[k] * (b - .5));
      const uv = q.uv?.[corner];
      const u = q.letter ? (q.letter[0] + a * q.letter[2]) / model.letterWidth : a;
      const v = q.letter ? (q.letter[1] + b * q.letter[3]) / model.letterHeight : b;
      const light = q.lightPanel || q;
      const uAxis = light.r[0] ? 0 : 2, vAxis = 1;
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
  const halls = [5, 4, 3, 2, 1, 0].map(id=>{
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
  // Titles and invitations stay consecutive, in draw order, so a landing
  // can omit any number of complete captions without rebuilding geometry.
  const captions=new Map();
  for (const hall of halls) {
    const signs=text.filter(q=>q.roomId===hall.id);
    hall.text=batch(signs);
    signs.forEach((q,i)=>{
      const id=q.text?.label ?? q.text?.walkPrompt ?? q.text?.feature?.id ?? q.text?.inscription?.id;
      if (id==null) return;
      const first=hall.text.first+6*i;
      if (!captions.has(id)) captions.set(id,{first});
      if (q.text.walkPrompt!=null) captions.get(id).prompt=first;
      captions.get(id).end=first+6;
    });
  }
  // Keep the actual mat bounds and album slot, including Studio replacements.
  const frameBounds = q=>({
    x:q.c[0], y:q.c[1], z:q.c[2], rx:Math.abs(q.r[0])/2, ry:-q.d[1]/2, rz:0, slot:q.param-1
  });
  const studies = walls.filter(q=>q.type===8).map(frameBounds);
  const muralFace = walls.find(q=>q.type===14);
  const mural = muralFace && frameBounds(muralFace);
  // Compact in place. An index still addresses the
  // original triangle stream, so the section and print offsets stay valid.
  // Check every attribute before sharing a corner across a material seam.
  const bits = new Uint32Array(vertices.buffer);
  const indices = new Uint32Array(vertices.length / stride);
  const cacheBits = 12;
  const cache = new Int32Array(1 << cacheBits).fill(-1);
  let used = 0;
  for (let i = 0; i < vertices.length; i += stride) {
    // Fold in the normal at hard edges, then mix higher bits of grid-aligned positions.
    const key = bits[i] ^ (bits[i + 1] >>> 5) ^ (bits[i + 2] >>> 10) ^ bits[i + 3] ^ (bits[i + 5] >>> 3);
    const bucket = Math.imul(key, 0x9e3779b1) >>> (32 - cacheBits);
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
  // Count compacted vertices, not corners. Reserve 0xffff for WebGL 2 restart.
  const elements = used / stride <= 0xffff ? new Uint16Array(indices) : indices;
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, elements, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.subarray(0, used), gl.STATIC_DRAW);
  let byte = 0;
  const attributes = [3, 3, 3, 2, 2, 4];
  attributes.forEach((size, idx)=>{
    gl.enableVertexAttribArray(idx);
    gl.vertexAttribPointer(idx, size, gl.FLOAT, false, stride * 4, byte);
    byte += size * 4;
  });
  const bytes = elements.BYTES_PER_ELEMENT;
  return { halls, floor, captions, studies, mural, bytes, type: bytes === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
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
  // Clip through both faces of each full-height passage. Keep its own
  // angular interval, including reflected rays, so one doorway cannot
  // erroneously cull another when panning across Human Geometry.
  const margin = 24 * Math.hypot(1, w, h) + 1;
  const side = z > foyer.front + margin ? 1 : z < depth - margin ? -1 : 0;
  const portals=[];
  if (side) for (const centre of [left,...city.doors]) {
    const study=centre===left;
    if (side>0 && study!==(x<city.west)) continue;
    let lo=-Infinity,hi=Infinity;
    for (const edge of [depth,study?foyer.front:city.front]) {
      const opening={x:centre,y:0,z:edge,rx:door,ry:study?foyer.jambTop:city.top,rz:0};
      if (!inLens(opening,1)) {lo=Infinity;hi=-Infinity;break;}
      const distance=Math.abs(z-edge);
      lo=Math.max(lo,(centre-door-x)/distance);
      hi=Math.min(hi,(centre+door-x)/distance);
    }
    if (lo<=hi) portals.push({lo,hi,study});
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
      if (!portals.some(({lo,hi,study})=>{
        if (side<0 && (study ? box.x-box.rx>2400 : box.x+box.rx<city.west)) return false;
        return dx+box.rx+Math.abs(lo)*box.rz >= lo*distance-.1 &&
               dx-box.rx-Math.abs(hi)*box.rz <= hi*distance+.1;
      })) return false;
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
    if (max >= right - door && min <= right + door) continue;
    if (band === depth && max >= city.doors[1]-door && min <= city.doors[1]+door) continue;
    return false;
  }
  return true;
}

function adaptivePrints(gl, texture, mobile) {
  const busy = ()=>visit.active || document.hidden || viewer.open || index.open || guide.open ||
    route.length || jumpStart !== null || navigation.busy ||
    keys.has('w') || keys.has('a') || keys.has('s') || keys.has('d');
  return window.createPrintDetail({
    gl, texture, mobile, art: window.MuseumArt, displaySizes, busy, currentRoom, visibleTo, schedule,
    moved: v => v.x !== x || v.z !== z || v.yaw !== yaw || v.pitch !== pitch || v.height !== cameraHeight,
    allowDetail: () => $('quality').value !== 'light'
  });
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

function muralInView(v, mural, reflect) {
  // The rear wall is always at greater z than the visitor. The wide frame
  // can straddle every lens plane even behind the eye at the entrance.
  // Check the largest z direction of any corner ray (also for the floor).
  const towardRear = -v.c*v.cp + Math.abs(v.c*v.sp)*v.h + Math.abs(v.s)*v.w;
  return towardRear>0 && (v.visible(mural) || (reflect && v.visible(mural,-1)));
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
  const previews=window.galleryMaterials?.studies, full=new Set();
  let wanted=[], loading=false, previewing=false, disposed=false, retry=0, allocated=false;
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
    await paint(false);
  }
  async function paint(preview) {
    const next=()=>wanted.find(i=>!full.has(i) && (!preview || !ratios[i]));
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
        photo.src=preview ? previews[i].src : window.foyerPhotos[i];
        await photo.decode();
        if (disposed || gl.isContextLost()) return;
        if (!wanted.includes(i) || full.has(i)) continue;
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
        ratios[i]=preview ? previews[i].ratio : photo.naturalWidth/photo.naturalHeight;
        if (!preview) full.add(i);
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
        if (!full.has(g.slot) && v.z>g.z && (v.visible(g) || (reflect && v.visible(g,-1)))) wanted.push(g.slot);
      }
      // Fill visible frames from the entry pack while the original album
      // travels. Never overwrite a full photo if its decode wins the race.
      if (previews && !window.foyerPhotos && !previewing && wanted.some(i=>!ratios[i])) {
        previewing=true;
        paint(true).catch(()=>{}).finally(()=>{previewing=false;});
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

// The first view has the same layout at a smaller scale. A compact full
// sheet may be shorter than the catalogue, with new rows supplied as tiles.
function previewSource(id) {
  const image = sheet.tiles?.[id+1];
  if (image) return [image, []];
  const tile = previews.tiles[id];
  if (sheet.naturalWidth && sheet.naturalWidth < previews.width) {
    const sx = sheet.naturalWidth / previews.width, sy = sheet.naturalHeight / previews.height;
    return [sheet, [tile[0]*sx,tile[1]*sy,tile[2]*sx,tile[3]*sy]];
  }
  return [sheet, tile];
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
    if(!sheet.naturalWidth || started)return;
    compose(...previewSource(foyer.bixby.print),Math.min(tile[2],width),false);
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
      pic=null;
    }
    if(disposed || gl.isContextLost())return;
    prep.add(()=>compose(...(pic ? [pic,[]] : previewSource(foyer.bixby.print)),width,true));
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

// Auto normally draws at least 1.5 samples per CSS pixel on each axis.
// Only spend that extra work in motion if the last few frames kept up.
// Ignore idle periods, isolated upload hitches and background tab gaps.
function motionSampling() {
  let previous, samples = 0, slow = 0, total = 0, fast = 0;
  let scale = 1, timer, probe, strained = false, budget = 1000/60;
  // Measure the browser's cadence independently of the time spent drawing
  // a turn. Ignore a couple of early callbacks and late loading frames.
  // A faster screen can run flat out, but don't trade detail above 75 fps.
  function measure() {
    if (probe !== undefined) cancelAnimationFrame(probe);
    const intervals = [];
    let last;
    function tick(now) {
      probe = undefined;
      if (document.hidden) return;
      if (last !== undefined) intervals.push(now - last);
      last = now;
      if (intervals.length < 12) {
        probe = requestAnimationFrame(tick);
        return;
      }
      intervals.sort((a,b)=>a-b);
      const period = (intervals[3] + intervals[4])/2;
      if (period > 0 && period < 36) budget = Math.max(1000/75, period);
    }
    probe = requestAnimationFrame(tick);
  }
  function clearWindow() {
    samples = slow = total = fast = 0;
    strained = false;
  }
  function reset() {
    clearTimeout(timer);
    if (probe !== undefined) cancelAnimationFrame(probe);
    timer = previous = probe = undefined;
    clearWindow();
    scale = 1;
  }
  function update(now, moving) {
    if (!moving) {
      if (scale === 1 || now - previous >= 150) {
        // Draw a sharp still, but remember what this GPU managed for the
        // next few seconds so every short turn needn't start out slow.
        if (timer) clearTimeout(timer);
        timer = undefined;
        clearWindow();
        return 1;
      }
      if (!timer) timer = setTimeout(()=>{
        timer = undefined;
        schedule();
      }, Math.ceil(150 - (now - previous)));
      return scale;
    }
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
    const dt = now - previous;
    previous = now;
    if (!(dt > 0 && dt < 250)) {
      if (dt > 5000) scale = 1;
      clearWindow();
      return scale;
    }
    total += dt;
    if (dt > budget * 1.09) slow++;
    if (++samples === 6) {
      // On a synchronised display a missed refresh can alternate with a
      // normal one. Require two such windows before reacting to that case.
      const missed = slow >= 2 && total > 6 * budget * 1.06;
      if (slow >= 4 || (strained && missed)) {
        scale = Math.max(.4, scale * (total > 6 * budget * 1.8 ? 2/3 : .84));
        fast = 0;
        strained = false;
      } else if (total < 6 * budget * .93 && !slow && scale < 1) {
        // Require some headroom before increasing the sample count.
        // Hitting vsync alone doesn't mean the next scale will hold.
        strained = false;
        if (++fast >= 16) {
          scale = Math.min(1, scale / .84);
          fast = 0;
        }
      } else {
        strained = missed;
        fast = 0;
      }
      samples = slow = total = 0;
    }
    return scale;
  }
  return { update, reset, measure };
}

// Cache only the smooth lighting during an idle gap, off the entry path.
// Keep the same texture object on unit 11 so bloom can restore it. Without
// a filterable half-float target the original shading stays active.
const floorLightStep = 12;
function floorLighting(gl, u, texture, bind, neutral) {
  const light = texture(11,null,false,false);
  const w = Math.ceil(width/floorLightStep), h = Math.ceil(foyer.back/floorLightStep);
  let surface, hour, unavailable = !light;
  function bake(localHour) {
    if (unavailable || hour === localHour || gl.isContextLost()) return;
    if (!surface) {
      if (!gl.getExtension('EXT_color_buffer_float') || !(surface=gl.createFramebuffer())) {
        unavailable = true;
        return;
      }
      bind(11,light);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);
      // If allocation failed, the original 1 × 1 placeholder could still
      // form a complete framebuffer. Never use it for lighting.
      if (!gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_IMMUTABLE_FORMAT)) {
        unavailable = true;
        return;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,surface);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,light,0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        unavailable = true;
        return;
      }
    } else gl.bindFramebuffer(gl.FRAMEBUFFER,surface);
    // The next scene pass always sets its own viewport and projection.
    bind(11,neutral);
    gl.viewport(0,0,w,h);
    gl.uniform1f(u.mirror,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    bind(11,light);
    hour = localHour;
  }
  return { bake, current:localHour=>hour!==undefined && hour===localHour, dispose(){
    gl.deleteFramebuffer(surface);
    gl.deleteTexture(light);
  }};
}

function makeInterior() {
  const canvas = view;
  const gl = graphics;
  const touchDevice = navigator.maxTouchPoints > 0;
  const touchScreen = matchMedia('(pointer: coarse)').matches || touchDevice && innerWidth < 900;
  const mobileGPU = touchScreen || navigator.deviceMemory <= 2;
  // Start both links before building the room so the driver can compile
  // while the CPU assembles the geometry. Only check results at first use.
  const sceneProgram = createProgram(gl);
  const groundProgram = createProgram(gl,true);
  const model = architecture();
  const hallFloor=model.faces.find(q=>q.type===7 && q.bake>0);
  const { program, u } = setupProgram(gl,sceneProgram,hallFloor);
  const { bind, texture, neutral, sensor, refreshWall, refreshMural, ready, dispose } = loadMaterials(gl, changedWallLights(model.faces), hallFloor);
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
  // The floor and the two glass draws are consecutive, with distinct
  // sampling needs from walls, paintings and lettering.
  const ground = setupProgram(gl,groundProgram,hallFloor);
  const sails=sculptureGeometry(gl,ground.program,bind,still.bandHeight);
  const lighting = floorLighting(gl,ground.u,texture,bind,neutral);
  gl.useProgram(program);
  const glow=!mobileGPU && window.bloomPass ? window.bloomPass(gl) : null;
  // Keep direct arrivals synchronous and share the same cache with idle work.
  let gear;
  const exhibits=()=>gear??=window.createFoyerGear(gl,program,texture,schedule);
  // Include raised lettering and switches, but not the much wider plinths.
  const gearBounds=foyer.displays.map(d=>{
    const {rx,rz}=d;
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
  let firstView=true, disposed=false, requestedHour;
  let wallsRequested=false, muralRequested=false;
  function upgradeMural() {
    muralRequested=true;
    muralDetail ??= window.museumSplash.loadDetail(asset('muralDetail'), true);
    muralDetail.then(layers=>{
      if (disposed || !layers) return;
      prep.add(()=>{
        refreshMural(layers);
        invalidateView();
      });
      schedule();
    });
  }
  function upgradeWalls() {
    wallsRequested=true;
    // Share one download across WebGL context restorations. The idle queue
    // pauses during navigation, including when a decode finishes mid-turn.
    wallDetail ??= window.museumSplash.loadDetail(asset('detail'));
    wallDetail.then(full=>{
      if (disposed || !full || full === sheet) return;
      prep.add(()=>{
        sheet = full;
        refreshWall();
        glass.preview();
        for (const canvas of document.querySelectorAll('canvas.thumb[data-print]')) {
          drawPreview(canvas, Number(canvas.dataset.print)-1);
        }
        invalidateView();
      });
      schedule();
    });
  }
  function queueModel(display){
    prep.add(()=>exhibits().prepare(display));
    schedule();
  }
  const quality = $('quality'), resolution = $('resolution');
  const sampling = motionSampling();
  function measureRefresh() {
    sampling.reset();
    if (!document.hidden && quality.value === 'auto') sampling.measure();
  }
  document.addEventListener('visibilitychange',measureRefresh);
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
    measureRefresh();
    lastView = null;
    sizeBuffers();
    schedule();
  };

  let drawWidth, drawHeight;
  canvas.style.transformOrigin = 'left bottom';
  function sizeBuffers(scale = 1) {
    const mode = quality.value || 'auto';
    const native = Math.min(devicePixelRatio || 1, mobileGPU ? 3 : 2.5);
    const target = mode === 'light' ? 1 : Math.max(mode === 'high' ? 2.5 : 1.5, native);
    const pixelLimit = Math.sqrt(limits[mode] / (innerWidth * innerHeight));
    const full = Math.min(target, pixelLimit, bufferLimit / Math.max(innerWidth, innerHeight));
    // Keep at least a sample per CSS pixel within the existing device caps.
    const ratio = Math.min(full, Math.max(1, full * scale));
    drawWidth = Math.max(1, Math.round(innerWidth * ratio));
    drawHeight = Math.max(1, Math.round(innerHeight * ratio));
    // Keep the drawing buffer and reflections stable during motion. Resizing
    // the framebuffer while the GPU is busy can block for several frames.
    const w = Math.max(1, Math.round(innerWidth * full));
    const h = Math.max(1, Math.round(innerHeight * full));
    if (canvas.width === w && canvas.height === h && rw) return;
    lastView = null;
    canvas.width = w;
    canvas.height = h;
    if (mode === 'auto') sampling.measure();
    resolution.textContent = w + ' × ' + h + ' px';
    const baseScale = Math.min(.48, 660 / Math.max(w, h));
    const f = mobileGPU ? Math.min(baseScale, 432 / Math.max(w, h)) : baseScale;
    gl.useProgram(ground.program);
    gl.uniform1f(ground.u.reflectionBias, Math.log2(f / baseScale));
    gl.useProgram(program);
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
    if (end > first) gl.drawElements(gl.TRIANGLES, end - first, scene.type, first * scene.bytes);
  }

  function render(eyeHeight) {
    ripplingPrints.clear();
    if (!ready() || document.hidden) return;
    if(firstView){
      firstView=false;
      // Wait for each worker result before queuing its upload. A slow
      // worker must not cause the idle task to rebuild the same model.
      if(!guide.open || !exhibits().build(foyer.displays,queueModel)){
        for(const display of foyer.displays)queueModel(display);
      }
    }
    let F = focalLength(), heading = yaw, tilt = pitch;
    const traveling = lastView && !guide.open && !visit.active && !inspector.current &&
      (x !== lastView.x || z !== lastView.z || yaw !== lastView.yaw ||
       pitch !== lastView.pitch || eyeHeight !== lastView.height || F !== lastView.F);
    const scale = quality.value === 'auto' ? sampling.update(performance.now(), traveling) : 1;
    const priorWidth = drawWidth, priorHeight = drawHeight;
    sizeBuffers(scale);
    // Restore sharpness on stopping even if a close-up is still in flight.
    const resized = priorWidth !== drawWidth || priorHeight !== drawHeight;
    if (inspector.current) {
      canvas.style.transform = '';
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
    if (requestedHour !== hour) {
      requestedHour = hour;
      prep.add(()=>{
        gl.useProgram(ground.program);
        lighting.bake(requestedHour);
        gl.useProgram(program);
      });
    }
    const lifted=landingCaption.hidden || visit.active ? null : captionPrint;
    const changed = lightingChanged || lifted!==old.lifted || hiddenLabels!==old.hiddenLabels ||
      x !== old.x || z !== old.z || eyeHeight !== old.height ||
      tilt !== old.pitch || heading !== old.yaw || F !== old.F ||
      innerWidth !== old.innerWidth || innerHeight !== old.innerHeight;
    if (changed) {
      const v = lastView = camera(F, eyeHeight, heading, tilt);
      v.hour=hour;
      v.lifted=lifted;
      v.hiddenLabels=hiddenLabels;
      v.omitted=[];
      if (lifted || hiddenLabels?.size) {
        for (const [id,range] of scene.captions) {
          if (hiddenLabels?.has(id)) v.omitted.push(range);
          else if (lifted?.id===id) {
            // A landscape button beneath a permanent heading replaces only the invitation.
            v.omitted.push(lifted.overhead && selectedSpot?.sideX ? {...range,first:range.prompt} : range);
          }
        }
      }
      v.pixels = F * canvas.width / innerWidth;
      v.halls = scene.halls.filter(g=>v.visible(g));
      v.reflect = scene.floor.slabs.some(g=>v.visible(g));
      // The Moving City shares the Study's z range behind a solid wall.
      const inStudy = currentRoom()===3;
      studies.update(inStudy ? v : null,scene.studies,v.reflect);
      if (inStudy && !muralRequested && scene.mural && asset('muralDetail') &&
          muralInView(v,scene.mural,v.reflect)) upgradeMural();
      v.bixby=z<depth && (v.visible(foyer.bixby) || (v.reflect && v.visible(foyer.bixby,-1)));
      // Turning on the spot only changes the frustum. Passage sightlines
      // stay fixed until the visitor moves.
      const turning = old && x===old.x && z===old.z;
      v.gear = turning ? old.gear : gearBounds.filter(g=>throughDoors(g));
      if (t > 0) v.closePrints = [];
      else {
        v.closePrints = walls.update(v, prints);
      }
      const sun=gallerySun(hour);
      function project(loc) {
        gl.uniform3f(loc.eyePos,x,eyeHeight,z);
        gl.uniform3f(loc.sunAngle,...sun);
        gl.uniform4f(loc.turn, v.s, v.c, v.sp, v.cp);
        gl.uniform2f(loc.focal, 1 / v.w, 1 / v.h);
      }
      gl.useProgram(ground.program);
      project(ground.u);
      gl.useProgram(program);
      project(u);
      const motion=motionEnabled();
      gl.uniform1f(u.lightPhase,motion?(x+z)*.0009:0);
      // The R5 coating follows the viewing angle even with system Reduce Motion.
      gl.uniform1f(u.sensorMotion,motion?1:0);
      gl.uniform1f(u.glassMotion,motion&&!reducedMotion.matches?1:0);
      if (lifted?.darkInk && captionWash) gl.uniform4fv(u.captionWash,captionWash);
      else gl.uniform4f(u.captionWash,0,0,0,0);
    }
    const v = lastView;
    const repaint = prints.update(v, changed, now);
    // The Study has a separate album. Leave the connection to those photos
    // and to any selected close-up before requesting the other rooms' sheet.
    if (!wallsRequested && asset('detail') && currentRoom()!==3 && !guide.open &&
        !visit.active && !viewer.open && !index.open && !entrance &&
        (!window.museumSplash.constrained() || prints.settled)) upgradeWalls();
    // Anticipate a turn at the door, but a distant sweep alone should
    // never fetch the full print or start an upload.
    const nearDoor=z>=bands[1]+thick && z<depth && x<2*left;
    if((v.bixby || (nearDoor && !window.museumSplash.constrained())) && quiet())glass.load();
    prep.update();
    // The wave clock wakes only for a visible, unoccluded moving print.
    // Leave the museum's idle multisample pass and cached reflections intact.
    if (!viewer.open && !index.open && !guide.open) {
      for (const id of v.closePrints) {
        const slot = prints.cache.get(id);
        if (motionEnabled() && slot && now >= slot.readyAt) ripplingPrints.add(id);
      }
    }
    // The crossing can animate directly from the atlas.
    const animate = t > 0 || ripplingPrints.size > 0;
    clearTimeout(waveTimer);
    if (animate && !visit.active) waveTimer = setTimeout(schedule, 24);
    const finish = scale === 1 && !animate && !changed && !repaint && prints.settled;
    if (!animate && !repaint && !changed && !resized && (!finish || polished)) return;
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
          const ripple = crossing || ripplingPrints.has(g.p.id);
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
      gl.enable(gl.CULL_FACE);
      gl.useProgram(ground.program);
      gl.uniform1f(ground.u.mirror,mirror);
      gl.uniform3f(ground.u.pixel,1/w,1/h,row);
      if (!reflected) {
        const cached = traveling && quality.value !== 'high' && lighting.current(hour);
        gl.uniform1i(ground.u.cachedLight,cached ? 1 : 0);
        drawRange(scene.floor.first, scene.floor.first + scene.floor.count);
      }
      sails.draw(lens,mirror,w,h,row,dest,strip);
      gl.useProgram(program);
      if (reflected) return;
      // Lettering is the last pass. Transparent texels blend without writing depth,
      // so the opaque walls and photographs can use early depth rejection.
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      for (const hall of halls) {
        let first=hall.text.first;
        const end=hall.text.first+hall.text.count;
        for (const skip of v.omitted) {
          if (skip.first<first || skip.end>end) continue;
          drawRange(first,skip.first);
          first=skip.end;
        }
        drawRange(first,end);
      }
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
    // Only resolve extra edge samples once the camera and prints have settled.
    polished = finish;
    const useGlow = glow && quality.value !== 'light' && canvas.width * canvas.height <= 5800000;
    const dest = useGlow ? glow.begin(canvas.width,canvas.height) : null;
    // Bloom resolves to the full screen. Phones and large displays draw
    // directly to the canvas, so let the compositor fit the lower-left
    // viewport instead. Pointer rays already use screen coordinates.
    if (resized || !old) {
      canvas.style.transform = !dest && (drawWidth !== canvas.width || drawHeight !== canvas.height)
        ? 'scale(' + canvas.width/drawWidth + ',' + canvas.height/drawHeight + ')' : '';
    }
    const resolved=finish&&still.paint(drawPass,canvas.width,canvas.height,dest||null);
    if(!resolved){
      gl.bindFramebuffer(gl.FRAMEBUFFER,dest);
      drawPass(false,drawWidth,drawHeight,0,dest);
    }
    if(dest)glow.end(program,drawWidth,drawHeight);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH]);
    if ((repaint || lightingChanged) && prints.settled) schedule();
  }
  render.ready = ready;
  render.resume = invalidateView;
  render.dispose = ()=>{
    disposed=true;
    canvas.style.transform = '';
    document.removeEventListener('visibilitychange',measureRefresh);
    sampling.reset();
    ripplingPrints.clear();
    clearTimeout(hourTimer);
    clearTimeout(waveTimer);
    motionEffects.removeEventListener('change', invalidateView);
    reducedMotion.removeEventListener('change', invalidateView);
    prep.dispose();
    gear?.dispose();
    studies.dispose();
    glass.dispose();
    glow?.dispose();
    lighting.dispose();
    gl.deleteProgram(ground.program);
    sails.dispose();
    still.dispose();
    prints.dispose();
    dispose();
  };
  return render;
}
const asset = id => window.galleryMaterials[id];
let sheet = new Image(), wallDetail, muralDetail;
let render = ()=>{};
render.ready = ()=>false;
function startInterior() {
  sheet.tiles = asset('atlasTiles');
  sheet.src = asset('atlas');
  if (graphics.isContextLost()) return;
  render = makeInterior();
  schedule();
}
if (linked) startInterior();

// At the exact end of a guided approach the print is parallel to the
// screen. Match picture()'s front plane and the shader's 21-unit mat.
function printOpening(p) {
  if (!atPrint(p)) return null;
  const {distance, offset} = selectedSpot;
  const scale = focalLength() / (distance - 20);
  const w = (p.width - 42) * scale, h = (p.height - 42) * scale;
  return {
    left: ((innerWidth - w) / 2 - offset * scale) + 'px',
    top: ((innerHeight - h) / 2 + (eye - p.y) * scale) + 'px',
    width: w + 'px', height: h + 'px'
  };
}
function atPrint(p) {
  return render.ready?.() && !route.length && jumpStart===null && pitch===0 && !navigation.busy &&
    selectedPhoto===p.slot && selectedSpot && Math.hypot(x-selectedSpot.x,z-selectedSpot.z)<=.001 &&
    Math.abs(angleDelta(yaw-selectedSpot.yaw))<=1e-6;
}
const living = window.createLivingPrints({
  view, template: $('livingPrints'), project: printOpening, wallFilm: $('wallFilm'),
  allowed: () => !document.hidden && !entrance && !inspector.current && !visit.active &&
    !guide.open && !index.open && !viewer.open,
  // System Reduce Motion skips the fade but still lets the selected film play.
  autoplay: () => motionEnabled() && !window.museumSplash.constrained()
});
window.addEventListener('pagehide', stopFilm);
view.addEventListener('webglcontextlost', (event)=>{
  event.preventDefault();
  stopFilm();
  guests.stop();
  render.dispose?.();
  render = ()=>{};
  render.ready = ()=>false;
});
view.addEventListener('webglcontextrestored', ()=>{
  // The browser can restore the context while the scripts are still loading.
  if (!graphics) return;
  render = makeInterior();
  schedule();
});

// A phone label replaces the wall lettering only when the visitor has
// stopped squarely at the picture, clear of the menu and walk controls.
const landingCaption = $('landingCaption');
// A zero-height inline box sits on the actual alphabetic baseline, even
// when the location wraps or the browser substitutes a different font.
const landingBaseline = document.createElement('span');
landingBaseline.id='landingBaseline';
let captionPrint, fittedSpot, captionHidden, captionWash, shortStop=false;
landingCaption.onclick = ()=>{
  if (captionPrint && !landingCaption.hidden) selectPhoto(captionPrint.slot);
};
function fitSideCaption(rail,width) {
  landingCaption.style.maxWidth=width+'px';
  landingCaption.className=width<175 ? 'side compact' : 'side';
  if (landingCaption.scrollWidth>landingCaption.clientWidth) landingCaption.className='side compact tight';
  return rail-landingBaseline.getBoundingClientRect().top;
}
function fitPortraitCaption(p,distance,top) {
  landingCaption.className='';
  landingCaption.style.maxWidth='';
  // On a freestanding display the normal heading can land on the ceiling.
  // The frame projects 20 units in front of the plaster. The Keyhole's
  // plaster sits another 12 units back, behind its brass-edged surround.
  const niche=p.row===4;
  const head=niche ? interactive.wall.height-17-4 : p.panelTop;
  if (head) {
    const lens=normalLens(), scale=lens/(distance+(niche ? 12 : 0));
    const cap=innerHeight/2-(head-eye)*scale;
    if (top<cap) {
      const frameTop=innerHeight/2-(p.y+p.height/2-eye)*lens/(distance-20);
      const base=innerHeight/2+(eye-(niche ? 41 : 22))*scale;
      const titleCentre=(cap+frameTop)/2;
      const infoCentre=(base+frameBottomY(p,{distance}))/2;
      landingCaption.className='split';
      landingCaption.style.setProperty('--info-offset',Math.round(infoCentre-titleCentre)+'px');
      top=Math.round(titleCentre);
    }
  }
  landingCaption.style.top=top+'px';
}
function updateCaption(p) {
  const sideX=selectedSpot?.sideX;
  const opening = p && (selectedSpot?.compactFooter || selectedSpot?.stacked) && galleryZoom===1 && !entrance &&
    !visit.active && !inspector.current && printOpening(p);
  const atShortStop=!!opening && selectedSpot.compactFooter;
  if (shortStop!==atShortStop) {
    shortStop=atShortStop;
    landingCaption.setAttribute('data-short-stop',String(shortStop));
  }
  if (!opening || !(sideX || selectedSpot.stacked)) {
    if (!landingCaption.hidden) landingCaption.hidden=true;
    return;
  }
  if (fittedSpot===selectedSpot) {
    if (landingCaption.hidden!==captionHidden) landingCaption.hidden=captionHidden;
    return;
  }
  const pos=sideX ? frameBottomY(p,selectedSpot) : captionTop(p,selectedSpot.distance);
  if (pos==null) {
    landingCaption.hidden=true;
    return;
  }
  const promptOnly=!!(sideX && p.overhead);
  // Reuse the gallery's plaster for the ink, once, at the first close view.
  if (!captionPrint && window.galleryMaterials?.['finish-2']) {
    landingCaption.style.setProperty('--plaster','url("'+asset('finish-2')+'")');
  }
  if (captionPrint!==p || $('landingPlace').hidden!==promptOnly) {
    captionPrint=p;
    $('landingTitle').textContent=promptOnly ? 'Explore in 3D' : p.title;
    const note=!sideX && p.mount==='clock' ? printNotes[p.id+1] : null;
    $('landingDetail').hidden=promptOnly || !p.walk;
    $('landingDetail').textContent=note ? printCaption(p)+' · '+note.capture.split(' · ')[0] : printCaption(p);
    $('landingPlace').hidden=promptOnly;
    $('landingPlace').textContent=p.walk ? 'Explore in 3D' : printCaption(p);
    landingCaption.setAttribute('data-ink',p.darkInk?'dark':'light');
    landingCaption.setAttribute('aria-label',(p.walk?'Explore in 3D, ':'View photograph, ')+p.title+', '+printCaption(p));
  }
  landingCaption.style.left=sideX ? sideX+'px' : '';
  landingCaption.hidden=false;
  if (sideX) {
    // Align the year to the rail. A separate walk invitation follows it.
    // When the title is already overhead, align the invitation itself.
    const last=promptOnly ? $('landingTitle') : p.walk ? $('landingDetail') : $('landingPlace');
    last.append(landingBaseline);
    landingCaption.style.top='0px';
    let top=fitSideCaption(pos,selectedSpot.sideWidth);
    if (landingCaption.clientWidth===0) {
      landingCaption.hidden=true;
      return; // A dialog still covers the gallery.
    }
    // Reflow to the left of the map instead of raising the whole label.
    const plan=$('plan').getBoundingClientRect();
    if (top+landingCaption.offsetHeight>plan.top-4 && sideX+landingCaption.offsetWidth>plan.left-6) {
      top=fitSideCaption(pos,Math.max(0,Math.floor(plan.left-6-sideX)));
    }
    landingCaption.style.top=top+'px';
    landingCaption.hidden=landingCaption.scrollWidth>landingCaption.clientWidth ||
      top<(innerWidth>760?70:63) || top+landingCaption.offsetHeight>innerHeight;
  } else fitPortraitCaption(p,selectedSpot.distance,pos);
  captionWash=null;
  if (!landingCaption.hidden && p.darkInk) {
    const target=landingCaption.className==='split' ? $('landingInfo') : landingCaption;
    const {left,top,width,height}=target.getBoundingClientRect();
    if (!width) {
      landingCaption.hidden=true;
      return; // Fit once the lettering is visible again.
    }
    captionWash=[(left+width/2)/innerWidth,1-(top+height/2)/innerHeight,
      innerWidth/(width+165),innerHeight/(height+182)];
  }
  captionHidden=landingCaption.hidden;
  fittedSpot=selectedSpot;
}

// Resize only an exact guided landing. Keep free walking, zoom, and
// manually composed views unchanged, even mid-turn or inside a walk.
function refitPrint(p) {
  if (!p || !selectedSpot || entrance || visit.active || galleryZoom!==1) return;
  if (selectedSpot.viewportWidth===innerWidth && selectedSpot.viewportHeight===innerHeight) return;
  if (!printOpening(p)) return;
  selectedSpot=printPosition(p);
  ({x,z}=selectedSpot);
}
function draw(eyeHeight) {
  const p=photos[selectedPhoto];
  refitPrint(p);
  hiddenLabels=p && wideLanding() && galleryZoom===1 && !visit.active && !entrance && !inspector.current && atPrint(p)
    ? (selectedSpot.hiddenLabels ??= croppedLabels(p)) : null;
  map();
  updateCaption(p);
  render(eyeHeight);
  if (pendingEntry && (!render.ready || render.ready())) whenReady(pendingEntry);
  living.update(p, guideView && route.length > 0);
}
window.onresize = ()=>{
  suspendHover();
  if (atDoor() && !visit.active && !route.length) x = roomStart();
  else if (!entrance && !visit.active && !inspector.current) refitRoom();
  if (entrance?.start) aimGuideAtHelp();
  schedule();
};
document.onvisibilitychange = ()=>{
  if (document.hidden) {
    stopFilm();
    stopInput();
  } else (render.resume ?? schedule)();
};
// The welcome screen and the help button share one dialog and one speed slider.
const guide = $('guide'), index = $('index'), viewer = $('viewer');
const big = $('big'), stage = $('stage');
let current = 0, playing = false, slideTimer = 0;
let pendingEntry = null;
let retryTimer = 0, offerRetry = false;

// Keep the welcome photo in place through the first complete frame, even
// when the visitor skips the entrance animation.
function whenReady(action) {
  if (!guide.classList.contains('welcome')) return action();
  const waiting = render.ready && !render.ready();
  // A blocked script or lost graphics context can leave the welcome up.
  // Keep a slow transfer alive and honour the original click if it finishes.
  if (waiting && !pendingEntry) {
    retryTimer = setTimeout(()=>{
      offerRetry = true;
      $('guideAction').textContent = 'Retry gallery';
    }, 15000);
  } else if (!waiting) {
    clearTimeout(retryTimer);
    offerRetry = false;
  }
  pendingEntry = waiting ? action : null;
  $('guideAction').textContent = offerRetry ? 'Retry gallery' :
    waiting ? 'Loading gallery…' : 'Enter gallery';
  if (!waiting) action();
}
function dismissGuide() {
  if (guide.classList.contains('welcome') && !guide.classList.contains('cover')) {
    delete guide.dataset.page;
    guide.classList.add('cover');
    walkControls.append($('pace'));
    $('guideTitle').textContent = welcomeTitle;
    $('moreGuide').open = false;
    describeControls(!$('touchGuide').hidden);
    guide.scrollTop = 0;
    $('showControls').focus({preventScroll:true});
  } else whenReady(() => guide.close());
}
guide.oncancel = e => {
  e.preventDefault();
  dismissGuide();
};

function describeControls(touch) {
  $('keyboardGuide').hidden = $('resetGuide').hidden = $('sprintGuide').hidden = $('shortcuts').hidden = touch;
  $('touchGuide').hidden = $('touchTips').hidden = $('stickSetting').hidden = !touch;
  if (touch) describeTouch($('touchGuide'), joystickEnabled, guide.classList.contains('cover'));
  if (touch) controlsToggle.hidden = false;
  $('stickLabel').textContent = joystickEnabled ? 'Joystick on' : 'Joystick off';
  $('walkGesture').textContent = joystickEnabled ? 'Slide on the left' : 'Double-tap floor';
  $('lookGesture').textContent = joystickEnabled ? 'Drag on the right' : 'Drag anywhere';
  $('stickSetting').setAttribute('aria-pressed', String(joystickEnabled));
  $('touchFloor').hidden = !touch;
  const action = touch ? 'Tap' : 'Click';
  const again = touch && joystickEnabled ? 'Tap again on the right' : action + ' again';
  $('photoGesture').textContent = action + ' a photo to approach. ' + again + ' to open it. ' + action + ' a rippling photo to enter 3D.';
  $('guideKeys').hidden = touch;
  $('guideTouchTips').hidden = !touch;
  // Keep the reading order in sync when a visitor switches input methods.
  if (touch) $('guideLookStep').after($('guideOpenStep'));
  else $('guideBasics').prepend($('guideOpenStep'));
  $('guideOpenTip').textContent = touch
    ? 'Tap to get closer. Tap again for full screen.'
    : 'Click a photo to get closer. Click again to open it.';
  $('guideLookTip').textContent = touch
    ? joystickEnabled ? 'Drag on the right to turn.' : 'Drag anywhere to turn.'
    : 'Click and drag to turn.';
  $('guideWalkKeys').hidden = touch;
  $('guideJoystick').hidden = !touch || !joystickEnabled;
  $('guideFloor').hidden = !touch || joystickEnabled;
  $('guideWalkTip').textContent = !touch ? 'Double-click the floor or use the WASD keys.'
    : joystickEnabled ? 'Drag on the left or double-tap the floor.'
    : 'Double-tap a spot on the floor.';
  $('view').setAttribute('aria-label', 'Nathan Olsson’s photography museum. ' +
    $('guideWalkTip').textContent + ' ' + $('guideLookTip').textContent);
  $('guideStickTip').textContent = joystickEnabled
    ? 'Drag on the left to walk.'
    : 'Double-tap the floor to walk. Drag anywhere to look around.';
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
    whenReady(() => guide.close());
    return;
  }
  try {
    await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } catch { updateScreenControl(); }
};

const welcomeTitle = $('guideTitle').textContent;
const planHome = plan.parentElement;
function resumeGallery() {
  guide.close();
  view.focus({preventScroll:true});
}

// A print is a way back into the room, even if the visitor is facing a wall.
// The Study has no numbered prints. Offer one in the hall through its doors.
function guideLandmark(room, facing) {
  if (facing?.row === room) return facing;
  const hall = room === 3 ? 2 : room;
  const number = {0:52, 1:46, 2:42, 4:66, 5:18}[hall];
  return hangings.find(p=>p.row === hall && p.id + 1 === number) ||
    hangings.find(p=>p.row === hall) || hangings[0];
}
function showGuideImage(p) {
  const image = $('guideImage');
  if (image.dataset.slot !== String(p.slot)) {
    const plate = thumbnail(p, 480);
    plate.removeAttribute('data-print');
    plate.setAttribute('aria-hidden','true');
    image.replaceChildren(plate);
    image.dataset.slot = p.slot;
    $('guideDestination').style.setProperty('--aspect', plate.width / plate.height);
  }
  // Keep the sheet visible during decode. A late load can only replace its
  // own tile, even if the visitor has already moved on to another room.
  const tile = image.firstElementChild;
  const cached = innerWidth > 820 && MuseumArt.cached(p.id);
  if (cached && tile.tagName === 'CANVAS') {
    const sharp = new Image();
    sharp.alt = '';
    sharp.className = 'thumb';
    sharp.decoding = 'async';
    sharp.onload = ()=>tile.replaceWith(sharp);
    sharp.src = cached;
  }
}
function prepareDestination() {
  map();
  $('guideRoom').textContent = $('mapLocation').textContent;
  const facing = photos[pickPhoto(rayAt(innerWidth / 2, innerHeight / 2), false)];
  const selected = photos[selectedPhoto];
  const atPrint = selected && printOpening(selected);
  const p = atPrint ? selected : guideLandmark(currentRoom(), facing);
  $('destinationAction').textContent = !atPrint ? 'Take me there' : p.walk ? 'Explore in 3D' : 'Open photo';
  $('destinationTitle').textContent = p.title;
  $('destinationPlace').textContent = printCaption(p);
  showGuideImage(p);
  $('guideDestination').onclick = ()=>{
    resumeGallery();
    if (atPrint) selectPhoto(p.slot);
    else landAtPrint(p);
  };
}

function moveGuideMap(parent) {
  if (plan.parentElement === parent) return;
  parent.append(plan);
  // Use the named list as the one keyboard path while both views are visible.
  for (const button of plan.querySelectorAll('button')) {
    if (parent === planHome) button.removeAttribute('tabindex');
    else button.tabIndex = -1;
  }
}
function guidePage(page, focus) {
  guide.dataset.page = page;
  moveGuideMap(page === 'rooms' ? $('guideMap') : planHome);
  $('guideTitle').textContent = page === 'rooms' ? 'Choose a room' :
    page === 'controls' ? 'Options' : 'How to explore';
  if (page === 'start') guide.setAttribute('aria-describedby', 'guideLocation');
  else guide.removeAttribute('aria-describedby');
  if (guide.open) {
    guide.scrollTop = 0;
    if (focus) $(focus).focus();
    else $('guideTitle').focus({preventScroll:true});
  }
}
$('chooseRoom').onclick = ()=>guidePage('rooms');
// Both entry points use the same controls, including the live walk speed.
$('showControls').onclick = $('openSettings').onclick = () => {
  guide.classList.remove('cover');
  $('guidePace').append($('pace'));
  guidePage('controls');
};
$('guideBack').onclick = () => {
  if (guide.classList.contains('welcome')) return dismissGuide();
  guidePage('start',guide.dataset.page === 'rooms' ? 'chooseRoom' : 'openSettings');
};

function describeOptions() {
  const mode = $('quality').value;
  for (const radio of $('viewModes').querySelectorAll('input')) radio.checked = radio.value === mode;
  $('viewHint').textContent = mode === 'high' ? 'More detail. Movement may slow down.'
    : mode === 'light' ? 'Less detail for smoother walking.' : 'Adjusts detail as you walk.';
  const gesture = $('touchGuide').hidden ? 'Double-click' : 'Double-tap';
  $('motionHint').textContent = gesture + (motionEnabled() ? ' to glide.' : ' to move instantly.');
  $('visitorsHint').textContent = !motionEnabled() ? 'Turn on motion effects to see visitors.'
    : simulatedVisitors.checked ? 'Visitors stroll through the rooms.' : 'You’re the only one here.';
}
$('viewModes').onchange = event=>{
  $('quality').value = event.target.value;
  $('quality').dispatchEvent(new Event('change'));
};
$('controlDetails').onchange = describeOptions;

function showGuide(welcome = false, touch = primaryTouch()) {
  stopInput();
  if (welcome) {
    delete guide.dataset.page;
    $('guideTitle').textContent = welcomeTitle;
    if (!guidePhoto) prepareGuidePhoto();
  } else {
    prepareDestination();
    guidePage('start');
  }
  guide.classList.toggle('cover', welcome);
  $('guideBackLabel').textContent = welcome ? 'Back to welcome' : 'Back to guide';
  $('closeGuide').setAttribute('aria-label', welcome ? 'Back to welcome' : 'Close guide');
  $('moreGuide').querySelector('summary').textContent = welcome ? 'More tips' : 'More controls';
  describeControls(touch);
  describeOptions();
  $('moreGuide').open = false;
  guide.classList.toggle('welcome', welcome);
  if (welcome || location.protocol === 'file:') $('guideIndex').removeAttribute('aria-haspopup');
  else $('guideIndex').setAttribute('aria-haspopup', 'dialog');
  updateScreenControl();
  $('guideAction').textContent = welcome ? 'Enter gallery' : 'Resume visit';
  guide.showModal();
  $('guideTitle').focus({preventScroll:true});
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

// Only the welcome overlay animates. The Study stays still from the first frame.
function finishEntrance() {
  if (!entrance) return;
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
  if (now - entrance.start < 1650) schedule();
  else {
    finishEntrance();
    guide.close();
  }
}
$('closeGuide').onclick = dismissGuide;
$('done').onclick = (e)=>{
  if (!guide.classList.contains('welcome')) return resumeGallery();
  if (offerRetry) return location.reload();
  if (primaryTouch() || e.pointerType === 'touch') enterScreen();
  whenReady(enterGallery);
};
function enterGallery() {
  if (!guide.classList.contains('welcome') || !motionEnabled() || !render.ready) {
    guide.close();
    return;
  }
  if (!entrance) entrance = { start: 0 };
  schedule();
}
guide.onclose = ()=>{
  finishEntrance();
  if (!guide.open) {
    walkControls.append($('pace'));
    moveGuideMap(planHome);
  }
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
$('stickSetting').onclick = ()=>{
  stopInput();
  joystickEnabled = !joystickEnabled;
  describeControls(true);
};
// Reuse the early welcome request. Help uses the wall sheet instead.
let guidePhoto;
function drawPreview(canvas, id) {
  // These small crops also feed toDataURL. Read decoded RGB directly to
  // avoid a second colour conversion on GPU-backed 2D canvases.
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const [image, crop] = previewSource(id);
  ctx.drawImage(image, ...crop, 0, 0, canvas.width, canvas.height);
}

function prepareGuidePhoto() {
  guidePhoto = photos[window.museumSplash.photo()];
  const { id, title } = guidePhoto;
  const image = $('guidePrint'), [width, height] = displaySizes[id];
  guide.style.setProperty('--plate-ratio',width/height);
  guide.classList.toggle('widePrint', width > height);
  $('plateName').textContent = title;
  $('plateRoom').textContent = printCaption(guidePhoto);

  // A missing splash export can still use its own tile once the walls arrive.
  function preview() {
    const [,,w,h] = previews.tiles[id];
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    drawPreview(canvas, id);
    image.src = canvas.toDataURL();
  }
  image.onerror = () => {
    image.onerror = null;
    if (sheet.naturalWidth) preview();
    else sheet.addEventListener('load', preview, {once:true});
  };
  if (image.complete && !image.naturalWidth) image.onerror();
}

// The index only needs small thumbnails. Read the same sheet used on the walls.
const number = (i)=>String(i + 1).padStart(2, '0');

function thumbnail(p, longEdge = 202) {
  const canvas = document.createElement('canvas');
  canvas.className = 'thumb';
  canvas.dataset.print = p.id + 1;
  const width = p.width - 42, height = p.height - 42;
  const scale = longEdge / Math.max(width, height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const paint = ()=>drawPreview(canvas, p.id);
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
    // Approach from the door closest to the face, including opposite
    // sides of the same stone. Retain the current position in its own room.
    if (currentRoom()!==p.row) {
      if (p.row===4) visitGallery();
      else mapRoom(p.row,p.row===5?p.x>6800:p.x>3600);
    }
    yaw = Math.atan2(p.x-x,z-p.z);
    approach(p.slot, true);
    view.focus({preventScroll:true});
  }
  const featured = mainSequence.find(p => walls.byPrint(p.id)?.entry.featured);
  if (featured) {
    const button = $('featuredWalk');
    button.prepend(thumbnail(featured, 304));
    button.querySelector('small').textContent = 'Featured walk · ' + printCaption(featured);
    button.querySelector('strong').textContent = featured.title;
    button.hidden = false;
    button.onclick = () => approachWalk(featured);
  }
  const mainWalks = mainSequence.filter(p => p !== featured && walls.has(p.id));
  $('walkCount').textContent = 'View all ' + window.exhibits.length + ' →';
  for (const p of mainWalks) {
    const tile = document.createElement('button');
    tile.setAttribute('aria-label', 'Approach ' + p.title + ', ' + printCaption(p));
    const title = document.createElement('span');
    title.textContent = p.title;
    const room=document.createElement('small');
    room.textContent=printCaption(p);
    tile.append(thumbnail(p, 360), title, room);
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
    wall.textContent = printCaption(p);
    label.append(wall);
    row.append(ordinal, thumbnail(p), label);
    row.onclick = ()=>showPhoto(p.id);
    list.append(row);
  }
}

function openList() {
  // The welcome and disk versions can open the lightweight page directly,
  // including while the gallery is still waiting for its first WebGL frame.
  if (location.protocol === 'file:' || (guide.open && guide.classList.contains('welcome'))) {
    location.assign(location.protocol === 'file:' ? 'gallery/index.html' : 'gallery/');
    return;
  }
  if (guide.open) {
    guide.close();
    $('openIndex').focus({preventScroll:true});
  }
  stopInput();
  // An on-demand frame keeps the current room, position and orientation intact.
  // The original room-by-room list remains available under All collections.
  const frame = document.createElement('iframe');
  frame.title = 'Photograph Index';
  const detach = () => {
    frame.remove();
    index.classList.remove('withDirectory');
    index.removeEventListener('close', detach);
    directory = null;
  };
  directory = frame.museumDirectory = {
    available: window.MuseumArt.available,
    activity: window.PortfolioActivity,
    resume(number, inside) {
      const print = hangings.find(p => p.id + 1 === number);
      index.close();
      view.focus({preventScroll:true});
      if (!print) return;
      landAtPrint(print);
      const walk = inside && walls.byPrint(print.id);
      if (walk) visit.start(walk);
    },
    rooms() {
      buildList();
      detach();
      $('indexHeading').focus({preventScroll:true});
      index.scrollTop = 0;
    }
  };
  frame.src = 'gallery/';
  index.addEventListener('close', detach);
  index.classList.add('withDirectory');
  index.append(frame);
  index.showModal();
  frame.focus({preventScroll:true});
}
let directory = null;
$('guideIndex').onclick = openList;
$('openIndex').onclick = openList;
$('exitIndex').onclick = ()=>index.close();
index.onclose = schedule;
$('slideshow').onclick = ()=>showPhoto(photos[0].offDisplay ? routeOrder[0].id : 0, true);
function showNotes(open) {
  $('printNotes').hidden = !open;
  $('notesButton').setAttribute('aria-expanded', String(open));
  viewer.classList.toggle('reading', open);
  if (open) {
    autoplay(false);
    zoomPhoto(false);
  }
}
$('notesButton').onclick = ()=>showNotes($('printNotes').hidden);

function describePrint(p) {
  const note = printNotes[p.id + 1];
  $('noteNumber').textContent = 'Print ' + number(p.id);
  $('notePlace').textContent = note?.place ? [note.place, note.date].filter(Boolean).join(' · ') : printCaption(p);
  $('noteStory').textContent = note?.story || '';
  $('noteCapture').textContent = note?.capture || '';
  $('printNotes').scrollTop = 0;
}

// A closed viewer releases its large image. Leave the index at the selected row.
function zoomPhoto(zoom) {
  stage.classList.toggle('zoom', zoom);
  $('zoom').textContent = zoom ? 'Fit' : 'Actual size';
  stage.scrollLeft = zoom ? (stage.scrollWidth - stage.clientWidth) / 2 : 0;
  stage.scrollTop = zoom ? (stage.scrollHeight - stage.clientHeight) / 2 : 0;
}

const filmButton = $('bringToLife');
function stopFilm() {
  living.stop();
  filmButton.classList.remove('running');
  $('filmLabel').textContent = 'Bring to life';
}
filmButton.onclick = () => {
  if (filmButton.classList.contains('running')) return stopFilm();
  const resume = playing;
  showNotes(false);
  zoomPhoto(false);
  autoplay(false);
  filmButton.classList.add('running');
  $('filmLabel').textContent = 'Back to still';
  living.playInViewer(current, stage, failed => {
    stopFilm();
    if (failed) $('filmLabel').textContent = 'Retry film';
    else if (resume && viewer.open) autoplay(true);
  });
};

function autoplay(on) {
  stopFilm();
  playing = on;
  clearTimeout(slideTimer);
  $('play').textContent = playing ? 'Pause' : 'Play';
  $('play').setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
  if (playing) slideTimer = setTimeout(()=>stepPhoto(1, true), 5000);
}

function showPhoto(id, play = false) {
  $('caption').textContent = photos[id].title;
  if (!viewer.open) {
    stopInput();
    viewer.showModal();
    $('caption').focus({preventScroll:true});
  }
  current = id;
  filmButton.hidden = !living.has(id);
  zoomPhoto(false);
  $('res').textContent = number(routeOrder.indexOf(photos[id])) + ' / ' + routeOrder.length;
  describePrint(photos[id]);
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
  showNotes(false);
  zoomPhoto(false);
  autoplay(!playing);
};
$('back').onclick = ()=>viewer.close();
viewer.onclose = ()=>{
  showNotes(false);
  autoplay(false);
  big.removeAttribute('src');
  schedule();
};
$('zoom').onclick = big.onclick = ()=>{
  showNotes(false);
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
    const previous = e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a';
    const next = e.key === 'ArrowRight' || e.key.toLowerCase() === 'd';
    if (previous || next) {
      e.preventDefault();
      stepPhoto(next ? 1 : -1);
    }
    return true;
  }
  if (index.open) return true;
  if (e.key === '?') {
    e.preventDefault();
    if (guide.open) dismissGuide();
    else showGuide();
    return true;
  }
  if (guide.open) {
    if ((e.target === guide || e.target === $('guideTitle')) && !e.repeat && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      $('done').click();
    }
    return true;
  }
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
  const sequence = routeOrder;
  const current = sequence.findIndex(p => p.slot === selectedPhoto);
  const room = currentRoom();
  const start = current >= 0 ? current : step===1 ? sequence.findIndex(p=>p.row===room)-1 :
    sequence.findLastIndex(p=>p.row===room)+1;
  if (sequence.length) approach(sequence[(start + step + sequence.length) % sequence.length].slot);
  return true;
}
// Room order follows the plan, then the foyer, Through the Frame, index,
// viewer and walks. Only nearby, unobstructed frames count as wall views.
window.PortfolioActivity?.museum(() => {
  if (visit.active) return visit.inside ? { walk: visit.print + 1 } : null;
  if (guide.open || entrance) return null;
  if (viewer.open) return { area: 6, read: playing ? 0 : current + 1 };
  if (index.open) return directory?.state?.() || { area: 5 };
  // Area 5 permanently belongs to the Index. Keep the city extension
  // under Human Geometry for existing reports, preserving all walk IDs.
  const room=currentRoom(), area=room===5 ? 2 : room;
  const p = photos[pickPhoto(rayAt(innerWidth / 2, innerHeight / 2), false)];
  const frame = !inspector.current && p && Math.hypot(p.x - x, p.z - z) < 1800 ? p.id + 1 : 0;
  return { area, x, z, frame };
}, (target, clientX, clientY) => {
  // Last digit distinguishes the wall, viewer, index, welcome and walk.
  if (index.open && target.dataset.indexPrint) return directory?.hit?.(target);
  if (target === big) return (current + 1) * 10 + 1;
  if (target.dataset.print) return Number(target.dataset.print) * 10 + 2;
  if (target === $('guidePrint') && guidePhoto) return (guidePhoto.id + 1) * 10 + 3;
  if (target !== view) return;
  const ray=rayAt(clientX, clientY);
  if (pickGear(ray)) return;
  const p = photos[pickPhoto(ray, false)];
  if (p) return (p.id + 1) * 10;
});

// A walk returns to its print. The foyer has an overview from the map
// landing and a reverse view toward the R5 darkroom print.
const entryParams = new URLSearchParams(location.hash.slice(1));
const arrival = walls.bySlug(entryParams.get('walk'));
// Old exhibition bookmarks now lead straight to the first print still on display.
const legacyPair = new Map([
  ['rome',[2,41]], ['monte',[22,30]], ['big-sur',[53,67]], ['cities',[17,16]]
]).get(entryParams.get('pair'));
const printView = hangings.find(p => p.id + 1 === Number(entryParams.get('print')))
  ?? legacyPair?.map(number=>photos[number-1]).find(p=>p && !p.offDisplay);
// Use the same sightlines as the map for room links.
const roomView = new Map([
  ['#quiet',[0,true]], ['#passing',[1,false]], ['#r5',[2,true]],
  ['#foyer',[3]], ['#through',[4]], ['#city',[5]]
]).get(location.hash);
const romeView = location.hash === '#rome';
const darkroomView = location.hash === '#darkroom';
if (arrival || printView || roomView || darkroomView || romeView) {
  describeControls(primaryTouch());
  updateScreenControl();
  if (arrival || printView) landAtPrint(arrival?.p ?? printView);
  else if (roomView) mapRoom(...roomView);
  else if (romeView) visitRome();
  else {
    x = left;
    z = foyer.front + radius;
    yaw = Math.PI;
    pitch = 0;
  }
  view.focus({ preventScroll: true });
} else {
  // Share the Study opening view with its map button and #foyer.
  frameRoom(3);
  showGuide(true);
}
schedule();
if (!linked) {
  graphics = await window.museumSplash.loadGallery();
  startInterior();
}
})().catch(error => {
  console.error(error);
  const $ = id => document.getElementById(id);
  const guide = $('guide');
  const unavailable = error.name === 'NotSupportedError';
  if (location.hash) window.museumSplash?.photo();
  delete guide.dataset.page;
  guide.classList.add('welcome', 'cover');
  $('byline').textContent = unavailable ? '3D gallery unavailable' : 'The gallery couldn’t load';
  $('museumIntro').textContent = unavailable
    ? 'The walkthrough needs WebGL\u00a02. You can still browse all the photographs in the Photo index.'
    : 'Try loading the gallery again, or open the Photo index to browse the photographs.';
  $('keyboardGuide').hidden = $('touchGuide').hidden = true;
  $('guideAction').textContent = 'Retry gallery';
  $('welcomeFoot').hidden = true;
  $('guideIndex').removeAttribute('aria-haspopup');
  $('guideIndexAction').textContent = 'Photo index';
  $('guideIndex').onclick = () => location.assign(location.protocol === 'file:' ? 'gallery/index.html' : 'gallery/');
  $('done').onclick = () => location.reload();
  guide.oncancel = e => e.preventDefault();
  if (!guide.open) guide.showModal();
  $(unavailable ? 'guideIndex' : 'done').focus();
});
