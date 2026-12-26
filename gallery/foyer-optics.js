// The camera and lens diagrams in the foyer inspector.
// The published sections are illustrations. Fit circular arcs through measured
// vertices and edges for the drawing, without implying an optical prescription.
(() => {
  'use strict';

  // Forward order, object to camera. Each group lists its refracting faces.
  // Doublets share their middle face. Convert pixel triples to millimetres
  // [vertex, edge, semi-height] from the front rim using Canon's dimensions.
  function measure(groups, rim, axial, radial) {
    return groups.map(group => group.map(([v, e, h]) => [(v-rim)*axial, (e-rim)*axial, h*radial]));
  }

  const lenses = {
    ef: {
      name: 'EF 16–35mm f/4L IS USM', kind: 'Ultra-wide zoom', date: 'June 2014',
      record: 'ef432', aperture: 'f/4 – f/22', focus: '0.28 m', macro: '0.23× at 35 mm',
      filter: 77, diameter: 82.6, length: 112.8, weight: 615,
      // https://global.canon/en/c-museum/product/ef432.html
      groups: measure([
        [[36.2,47.3,71.5],[43.9,68.6,48.4]],
        [[72.6,70,48.5],[77.8,86.1,40]],
        [[92.3,86.6,43.6],[95.4,98.6,43.6]],
        [[95.9,103.8,44.5],[113.2,106.9,44.5]],
        [[194,199.6,30.3],[196.8,206,30.3],[210.3,209.3,30.3]],
        [[230.3,236.8,31.3],[233.2,242.3,31.3],[249.2,246.5,31.3]],
        [[259.1,259.5,26.4],[261.5,267.4,26.4],[269,270.3,26.4]],
        [[274.4,270.8,25.7],[276.2,275.5,25.7]],
        [[276.7,278.3,27.5],[284.2,280.6,27.5]],
        [[309,318.5,38.5],[324.1,321.9,38.5]],
        [[324.6,328.3,39.5],[327.5,343.8,39.5],[357.3,349.1,39.5]],
        [[357.8,350.2,40.5],[363.1,357.5,40.5]]
      ], 30.7, 112.8/318.1, 82.6/231),
      ud: [13,15], asph: [1,2,16], stabilizer: [9,12],
      shell: 'M0 0V39.3L3 39.7V40.6H5V39.8H6V41.3H12L17 39.3H19V40H48L50 39.3H54L57 37.8H77L80 36.4H100L101 35H109V34H112.8V28H116V26H118V0',
      grips: [[20,47,39],[83,99,35.5]], ring: [9,41.3], stop: [68.4,11,17]
    },
    rf24: {
      name: 'RF 24–70mm f/2.8L IS USM', kind: 'Standard zoom', date: 'September 2019',
      record: 'rf485', aperture: 'f/2.8 – f/22', focus: '0.21 m at 24 mm', macro: '0.30× at 32 mm',
      filter: 82, diameter: 88.5, length: 125.7, weight: 900,
      // https://global.canon/en/c-museum/product/rf485.html
      // Reuse the entrance model's 24 mm section, measured from the flange.
      get groups() {
        return window.foyerRF24Section.map(group => group.map(([v,e,h]) => [this.length-v,this.length-e,h]));
      },
      ud: [13,18,20], asph: [5,11,15], stabilizer: [13,14], asc: 19,
      shell: 'M0 0V42L3 42.6V44H4V42.6H6V44H8V42H9V44H15V44.25H25V44H32V44.25H48V44H52L56 42.6H73Q75 42.6 81 40.6H113L114 40L121 35.4H124V33.5H125.7V27H127V25H130V26H131V22L132 15V0',
      grips: [[16,24,43.5],[33,47,43.5],[57,72,42],[81,86,40]], ring: [11,44], stop: [60.75,13,19]
    },
    rf70: {
      name: 'RF 70–200mm f/4L IS USM', kind: 'Telephoto zoom', date: 'March 2021',
      record: 'rf501', aperture: 'f/4 – f/32', focus: '0.60 m', macro: '0.28× at 200 mm',
      filter: 77, diameter: 83.5, length: 119, weight: 695,
      // https://global.canon/en/c-museum/product/rf501.html
      // 70 mm section, Canon news release 20201104, p. 2
      groups: measure([
        [[48.2,60.6,88.8],[65.2,66.9,88.8]],
        [[66.2,75.2,86],[72.1,95.8,82.8],[98.6,100.3,82.8]],
        [[107.7,112.5,46.5],[112.3,122.5,46.5]],
        [[130.5,123.5,47.4],[135.3,142.8,47.4],[144,146.5,47.4]],
        [[194.8,206.1,48],[213.6,210.9,48]],
        [[233.1,226.5,40.8],[235.3,247.3,40.8],[253.2,251.6,40.8]],
        [[285.9,287.2,45.6],[288.9,298.2,45.6],[311.5,303.7,45.6]],
        [[312.3,321.6,51.6],[328.2,326.1,51.6]],
        [[394.7,391.9,49],[397.6,409.1,49],[408.3,412.6,49]],
        [[464.5,447.3,60.8],[469.4,463.1,60.8]],
        [[470.5,474.9,65.5],[480.4,479.2,65.5]]
      ], 42, 119/421, 83.5/294),
      ud: [3,7,11,15], stabilizer: [4,6], asc: 16,
      shell: 'M0 0V40Q0 41 1 41H2V41.6H3V40.4H4V41.6H6V40.8H7V41.5H29V41H30V41.75H52L64 39.7H81V39H106L114 35.6V34H117V33H119V27H120V25H123V26H124V21L125 19V0',
      grips: [[9,19,40.8],[31,44,41],[47,52,41],[65,80,39]], ring: [6,41.5], stop: [42.7,12.4,18.4]
    }
  };

  // SVG sweep along the front face goes from top to bottom, then back
  // along the rear. Keep the shoulder when neighbouring diameters differ.
  function arc([v,x,h], direction) {
    const sag = x-v, r = Math.abs((h*h+sag*sag)/(2*sag));
    return 'A'+r+' '+r+' 0 0 '+(sag*direction<0?1:0)+' '+x+' '+(direction*h);
  }

  function section(lens, groups, count) {
    const {shell, grips, ring, diameter, length, stop, stabilizer} = lens;
    const [x,y,to] = stop;
    const ribs = grips.map(([start,end,height]) => [0,1,2,3].map(i =>
      'M'+start+' '+(height-i*1.15)+'H'+end).join('')).join('');
    const barrel = `<path d="${shell}" stroke="#e6e1d5" stroke-width=".5"/>
      <path d="${ribs}" opacity=".7"/>
      <path d="M${ring[0]} ${ring[1]}h2.1" stroke="#ff5252" stroke-width="1.2"/>
      <path d="M${x} ${y}V${to}" stroke-width=".82"/>`;
    const glass = [];
    let index=0, left=Infinity, right=0, height=0;
    for (const group of groups) {
      for (let i=1; i<group.length; i++) {
        const front=group[i-1], back=group[i];
        const [,a,h]=front, [,b,k]=back, outer=Math.max(h,k);
        const shoulder = lens===lenses.ef && !index ? 8.8 : b;
        const path = `M${a} ${-h}${arc(front,1)}V${outer}H${shoulder}V${k}H${b}${arc(back,-1)}H${shoulder}V${-outer}H${a}Z`;
        index++;
        const type = lens.ud.includes(index)?'ud':lens.asph?.includes(index)?'asph':'glass';
        const stabilized = index>=stabilizer[0] && index<=stabilizer[1];
        glass.push(`<path class="${type}${stabilized?' isGroup':''}" d="${path}" fill="url(#${type}Wash)"/>`);
        if (index===lens.asc) {
          glass.push(`<path class="asc" d="M${a} ${-h}${arc(front,1)}" stroke-dasharray="1.2 1" stroke-width=".85"/>`);
        }
        if (stabilized) {
          left=Math.min(left,front[0],a);
          right=Math.max(right,back[0],b);
          height=Math.max(height,outer);
        }
      }
    }
    const washes = ['glass','ud','asph'].map(type =>
      `<linearGradient id="${type}Wash" class="${type}" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".84"/>
        <stop offset=".27" stop-color="currentColor" stop-opacity=".43"/>
        <stop offset=".58" stop-color="currentColor" stop-opacity=".24"/>
        <stop offset="1" stop-color="currentColor" stop-opacity=".72"/>
      </linearGradient>`).join('');
    const r = diameter/2+2;
    return `<svg viewBox="-6 ${-r} ${length+18} ${r*2}" role="img"
      aria-label="Optical section of the ${lens.name}, front at left. ${count} elements in ${groups.length} groups, including ${lens.ud.length} ultra-low dispersion elements${lens.asph?' and '+lens.asph.length+' aspherical elements':''}.">
      <defs>${washes}</defs>
      <g fill="none" stroke="#d3d2cd" stroke-width=".33" stroke-linejoin="round">
        ${barrel}<g transform="scale(1 -1)">${barrel}</g>
        <path d="M-6 0H${length+12}" stroke-dasharray="4 1.5 1 1.5" opacity=".6"/>
        ${glass.join('')}
        <rect class="isGroup" x="${left-1.3}" y="${-height-2}" width="${right-left+2.6}" height="${2*height+4}" stroke-width=".5" rx=".6"/>
      </g>
    </svg>`;
  }

  // Share the Through the Frame elevation. The sheet includes its registration
  // marks and 28 × 40 units of clearance around the 600 × 420 drawing.
  function drawBody(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.scale(3,3);
    ctx.translate(28,40);
    window.drawFoyerBody(ctx);
  }

  function cameraInfo() {
    const pads = [[-68,99],[-55,106],[-44,112],[-31,116],[-13,119],[0,120],
      [12,119],[23,117],[35,114],[47,110],[57,105],[68,99]];
    const drawing = `<canvas width="1968" height="1500" aria-hidden="true"></canvas>
      <svg viewBox="-28 -40 656 500" role="img"
        aria-label="Front of the EOS R5. A 36 × 24 mm full-frame CMOS sensor sits inside the RF mount, above twelve lens contacts.">
        ${[-24,444].map(y=>`<g transform="translate(0 ${y})" fill="none" stroke="#778b9d" stroke-width="2.2">
          <path d="M-21 0H1 M-10 -11V11 M599 0H621 M610 -11V11 M300 -10V10 M289 -4V4 M311 -4V4"/>
          <path d="M17 0H151 M449 0H583" stroke-dasharray="15 10 2 10" stroke-width="1.7"/>
        </g>`).join('')}
        <defs>
          <linearGradient id="sensorWash" x2="1" y2=".65">
            <stop stop-color="#a5eddb"/><stop offset=".28" stop-color="#388d8c"/>
            <stop offset=".7" stop-color="#113844"/><stop offset="1" stop-color="#33726e"/>
          </linearGradient>
        </defs>
        <g transform="translate(376 232) scale(.777)" stroke-width="3">
          <circle class="mount" r="160" fill="none" stroke-width="28" stroke-opacity=".24"/>
          <circle class="mount" r="174" fill="none"/>
          <circle class="mount" r="146" fill="none"/>
          <rect class="sensor" x="-96" y="-65" width="192" height="128" fill="url(#sensorWash)"/>
          ${pads.map(([x,y])=>`<circle class="contacts" cx="${x}" cy="${y}" r="4.5" fill="currentColor"/>`).join('')}
        </g>
      </svg>`;
    return {
      label: 'Camera details', name: 'Canon EOS R5', kind: 'Full-frame mirrorless', date: 'July 2020',
      drawing, draw: drawBody, caption: '45 MP full-frame CMOS',
      keys: [
        ['sensor','CMOS sensor','Full frame · 36 × 24 mm · 8192 × 5464 px'],
        ['mount','RF mount','The flange sits 20 mm in front of the sensor.'],
        ['contacts','Contacts','12 pins carry data between camera and lens.']
      ],
      rows: [
        ['Image processor','DIGIC X'], ['Autofocus','Dual Pixel CMOS AF II'],
        ['Stabilization','5-axis in-body'], ['ISO for stills','100–51,200'],
        ['OLED EVF','5.76M dots · 0.76× · up to 120 fps'],
        ['8K RAW video','Up to 29.97 fps'], ['Card slots','CFexpress Type B + SD UHS-II'],
        ['Chassis','Magnesium alloy'],
        ['Dust &amp; drip seals','Buttons, ports, battery &amp; card covers'],
        ['W × H × D','138.5 × 97.5 × 88 mm'], ['Weight (body only)','650 g']
      ],
      links: [
        ['Official Canon EOS R5','https://www.usa.canon.com/shop/p/eos-r5?color=Black&amp;type=New'],
        ['Canon Support','https://www.usa.canon.com/support/p/eos-r5']
      ]
    };
  }

  function lensInfo(lens) {
    const groups=lens.groups, count=groups.reduce((n,g)=>n+g.length-1,0);
    const rows = [
      ['Aperture',lens.aperture], ['Diaphragm','9 blades'],
      ['Closest focus',lens.focus], ['Max. magnification',lens.macro],
      ['Filter thread',lens.filter+' mm'], ['Diameter × length',lens.diameter+' × '+lens.length+' mm'],
      ['Weight',lens.weight+' g']
    ];
    const keys = [
      ['ud','UD glass','Ultra-low dispersion reduces colour fringing.'],
      ...(lens.asph?[['asph','Aspherical','Aspherical surfaces correct distortion.']]:[]),
      ['isGroup','IS unit','This group moves to counter camera shake.'],
      ...(lens.asc?[['asc','ASC','Air Sphere Coating helps reduce flare.']]:[])
    ];
    return {
      label: 'Lens details', name: lens.name, kind: lens.kind, date: lens.date,
      drawing: section(lens,groups,count), caption: `${count} elements in ${groups.length} groups`,
      keys, rows, links: [['Official Canon Camera Museum',`https://global.canon/en/c-museum/product/${lens.record}.html`]]
    };
  }

  window.foyerGearInfo = function(model) {
    if (model==='r5' ? !window.drawFoyerBody : !Object.hasOwn(lenses,model)) return null;
    if (model==='rf24' && !window.foyerRF24Section) return null;
    const info = model==='r5' ? cameraInfo() : lensInfo(lenses[model]);
    const {name,kind,date,drawing,caption,keys,rows,links} = info;
    const html = `<div class="gearNotes">
      <div class="gearEdition"><span>${kind}</span>${date}</div>
      <h3>${name}</h3>
      <figure>
        <div class="opticalDrawing">${drawing}</div>
        <figcaption aria-live="polite">${caption}</figcaption>
      </figure>
      <div class="diagramKey">${keys.map(([type,label,note])=>
        `<button class="${type}" type="button" data-part="${type}" data-note="${note}" aria-pressed="false">${label}</button>`).join('')}</div>
      <dl>${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <div class="gearLinks">${links.map(([label,href])=>
        `<a href="${href}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span></a>`).join('')}</div>
    </div>`;
    return {label:info.label,caption,html,draw:info.draw};
  };
})();
