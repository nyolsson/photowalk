'use strict';
// Shared with Studio. The rail is measured from the floor in scene units.
// The atlas can arrive after the visitor enters, so read its footprints on demand.
const galleryLighting = (() => {
  const frameBottom = 111;
  function create({width, left, door, hallHeight, partitionHeight, eye, rooms, hallTour, galleryFrames, footprints}) {
    // Match the embedded light map by packing its faces in decreasing height.
    function packLighting(faces) {
      let ax = 0, ay = 0, line = 0;
      const atlasWidth = 2048, pad = 3;
      const length = (p)=>Math.max(...p.map(Math.abs));
      const baked = faces.filter((q)=>q.bake > 0);
      for (const q of baked){
        q.w = Math.ceil((q.wallRuns ? width-left-door : length(q.r)) / q.bake) + 1;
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
        [41,248,4], [98,63,4], [151,17,4], [117,17,4],
        // The two former Land and Tide dividers had four long faces and four ends.
        [163,76,4], [17,78,4]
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
      for (const tile of baked) if (tile.wallRuns) {
        const {x,y,w,h}=tile,step=(w-1)/(width-left-door);
        for(const q of tile.wallRuns) {
          const u=width-q.c[0]-Math.abs(q.r[0])/2, v=hallHeight-q.c[1]-Math.abs(q.d[1])/2;
          q.x=x+Math.round(u*step);
          q.y=y+Math.round(v*(h-1)/hallHeight);
          q.w=x+Math.round((u+Math.abs(q.r[0]))*step)-q.x+1;
          q.h=y+Math.round((v+Math.abs(q.d[1]))*(h-1)/hallHeight)-q.y+1;
        }
        delete tile.wallRuns;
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
      // Project the label on the light tile of the wall behind it. Freestanding
      // displays and the two annexes have their own lighting, without baked tiles.
      const plaster=faces.filter(q=>q.type===1 && q.n && q.w);
      for (const label of faces) if (label.text && !label.text.gear) {
        label.lightPanel=plaster.find(q=>{
          if (q.roomId!==label.roomId) return false;
          const [nx,,nz]=q.n, dx=label.c[0]-q.c[0], dz=label.c[2]-q.c[2];
          return label.r[0]*nz-label.r[2]*nx>0 && Math.abs(dx*nx+dz*nz)<6 &&
            Math.abs(dx*nz-dz*nx)<=length(q.r)/2 && Math.abs(label.c[1]-q.c[1])<=length(q.d)/2;
        });
      }
      return {
        faces,
        width: atlasWidth,
        height: ay + line,
        pad
      };
    }

    // Replace the old cone lights even where the hanging still matches. Also
    // clear obsolete shadows on emptied walls, keeping the rest of the atlas.
    function changedWallLights(faces) {
      const changed = [];
      for (const q of faces) {
        if (q.studies) {
          changed.push({q, length:Math.hypot(...q.r), frames:q.studies});
          continue;
        }
        if (!q.n || q.type !== 1 || !q.w || q.roomId >= rooms.length || (!q.reveal && q.c[1] !== -q.d[1]/2)) continue;
        const [nx,,nz] = q.n, length = Math.hypot(...q.r);
        const frames = [];
        for (const p of hallTour) {
          if (p.row !== q.roomId || p.n[0] !== nx || p.n[2] !== nz) continue;
          const dx = p.x - q.c[0], dz = p.z - q.c[2];
          const centre = length/2 + dx*nz - dz*nx;
          // A track light can wash across a joint above a doorway.
          if (dx*nx + dz*nz !== 0 || (!q.reveal && (centre < 0 || centre > length))) continue;
          frames.push({centre, y:p.y, width:p.width, height:p.height});
        }
        frames.sort((a,b)=>a.centre-b.centre);
        const hadPrints = footprints()?.[q.x+','+q.y];
        if (q.reveal || q.newPanel || frames.length || hadPrints) changed.push({q,length,frames});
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

    // Broad asymmetric washers overlap at print height. The tighter accent
    // falls away first so the upper wall reads as one plane, not a row of cones.
    // Bake the two axes separately, once per upload, into the existing tiles.
    function wallLightPixels({q,length,frames}) {
      if (q.studies) return salonLight(q);
      const pixels = new Uint8ClampedArray(q.w*q.h*4);
      const step = length/(q.w-1);
      // The wall and its lintel share one light field. Compute it in room
      // coordinates, so atlas boundaries never cast a vertical shadow.
      const {reveal}=q;
      const ambient = !reveal && -q.d[1] <= partitionHeight ? 54 : 44;
      const title = reveal && new Float32Array(q.w), brass = reveal && new Float32Array(q.w);
      // The pale mineral paint in Human Geometry reflects more of the wash.
      const gain = (q.roomId===2 ? 124 : 148)-ambient;
      const base = new Float32Array(q.w), wash = new Float32Array(q.w), accent = new Float32Array(q.w);
      const gaussian = x=>Math.exp(-x*x);
      for (let i=0;i<q.w;i++) {
        const x = i*step;
        if (reveal) {
          const {axis,centres,half}=reveal;
          const u=q.c[axis]+(i/(q.w-1)-.5)*q.r[axis];
          const distance=Math.min(...centres.map(c=>Math.abs(u-c)));
          title[i]=gaussian(distance/(half*1.14));
          brass[i]=gaussian((distance-half)/106);
          base[i]=ambient;
        } else base[i] = ambient*(.84+.16*Math.min(1,x/160,(length-x)/160));
        for (const f of frames) {
          const dx = x-f.centre;
          wash[i] += (1-wash[i])*gaussian(dx/(570+.51*f.width));
          accent[i] += (1-accent[i])*gaussian(dx/(165+.43*f.width));
        }
      }
      let at = 0;
      for (let j = 0; j < q.h; j++) {
        const y = q.c[1] + (j/(q.h-1)-.5)*q.d[1];
        const diffuse = gain*.77*gaussian((y-eye-50)/496);
        const focus = gain*.23*gaussian((y-eye-26)/290);
        const overhead = reveal && 29*gaussian((y-reveal.top-150)/276);
        const trim = reveal && 19*gaussian((y-reveal.top*.47)/(reveal.top*.57));
        for (let i = 0; i < q.w; i++) {
          const beam = diffuse*wash[i]+focus*accent[i];
          const glow = reveal ? overhead*title[i]+trim*brass[i] : 0;
          pixels[at++] = base[i]+beam+glow;
          pixels[at++] = base[i]+.93*beam+.75*glow;
          pixels[at++] = base[i]+.85*beam+.49*glow;
          pixels[at++] = 255;
        }
      }
      // Only visit the frame and penumbra. RGB holds the track light and
      // alpha attenuates daylight at the same edge, without a second sampler.
      for (const f of frames) {
        const reach = f.width/2+64;
        const lo = Math.max(0,Math.ceil((f.centre-reach)/step));
        const hi = Math.min(q.w-1,Math.floor((f.centre+reach)/step));
        for (let j=0;j<q.h;j++) {
          const dy = q.c[1] + (j/(q.h-1)-.5)*q.d[1]-f.y;
          if (Math.abs(dy)>f.height/2+86) continue;
          for (let i=lo;i<=hi;i++) {
            const k = 4*(j*q.w+i);
            const shade = 1-galleryFrames.shadow(i*step-f.centre,dy,f.width,f.height);
            pixels[k] *= shade;
            pixels[k+1] *= shade;
            pixels[k+2] *= shade;
            pixels[k+3] *= shade;
          }
        }
      }
      return new Uint8Array(pixels.buffer);
    }

    return {packLighting, changedWallLights, wallLightPixels};
  }
  return {frameBottom, create};
})();

if (typeof module !== 'undefined') module.exports = galleryLighting;
