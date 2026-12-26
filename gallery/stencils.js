'use strict';
// Share one texture unit across both entrances. Leave a gutter between
// the two Through the Frame stencils and the gear room drawings below.
window.drawCameraStencils = function(lettering) {
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=1888;
  const c=sheet.getContext('2d');
  c.save();
  c.scale(1.024,1.025);
  const silver='#d3dfe8',fine='#778b9d',frost='#88bbc5',ground='#0b1017';
  const stroke=(d,width=7,color=silver)=>{
    c.lineWidth=width;c.strokeStyle=color;c.stroke(new Path2D(d));
  };
  const fill=(d,color=silver)=>{c.fillStyle=color;c.fill(new Path2D(d));};
  const line=(x,y,X,Y,width=6,color=silver)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=width;c.strokeStyle=color;c.stroke()};
  const box=(x,y,w,h,r=0,width=6,color=silver)=>{
    c.beginPath();c.roundRect(x,y,w,h,r);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  };
  const arcInk=(x,y,r,a,b,width=6,color=silver)=>{
    c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  };
  const dot=(x,y,r,color=silver)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()};
  c.lineJoin='round';c.lineCap='butt';
  function plate(){
    c.save();
    // Engraver's registration marks and broken construction lines.
    for(const side of [-1,1]){
      const y=400+side*335;
      for(const x of [66,934]){
        line(x-19,y,x+19,y,3.2,fine);line(x,y-19,x,y+19,3.2,fine);
      }
      c.setLineDash([21,14,3,14]);
      line(104,y,292,y,2.6,fine);line(708,y,896,y,2.6,fine);
      c.setLineDash([]);
      line(500,y-17,500,y+17,4,fine);
      for(const x of [484,516])line(x,y-6,x,y+6,2.8,fine);
    }
    c.restore();
  }
  plate();
  c.save();
  {
    // EOS R5, front elevation. Body only, 138.5 × 97.5 × 88 mm, 650 g.
    // Control and fastener positions from the original 4147C002 front view.
    const bodyW=808, bodyH=bodyW*97.5/138.5;
    c.translate(500,400);
    c.scale(bodyW/480,bodyH/346);
    c.translate(-640,-360);
    c.lineCap='round'; c.lineJoin='round';
    const light='#f2f6fc',grey='#8797a8',metal='#c5cfdb',black='#070b10',edge='#454f5e',rubber='#13171b',red='#fa5451';
    const contour=(d,w=2.5,tone=grey)=>stroke(d,w,tone);
    const shape=(d,bg,w=2.5,tone=grey)=>{fill(d,bg);contour(d,w,tone)};
    const oval=(x,y,w,h,tone,width=2,border=grey,angle=0)=>{
      c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);
      c.fillStyle=tone;c.fill();c.strokeStyle=border;c.lineWidth=width;c.stroke();
    };
    const ring=(r,w,tone)=>arcInk(704,378,r,0,2*Math.PI,w,tone);
    const matte=(path,step,intensity)=>{
      c.save();c.clip(new Path2D(path));
      // Two staggered rows of broken highlights pick out the rubber grain.
      let seed=123;
      const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
      for(let j=0;j<245/step;j++){
        for(let i=0;i<480/step;i++){
          const x=401+(i+(j%2)*.5+rnd()*.5)*step, y=290+(j+rnd()*.55)*step;
          const k=rnd();
          c.globalAlpha=intensity*(.22+.78*k);
          line(x,y,x+1.1+rnd()*1.4,y-.7-rnd()*.8,1.2+rnd()*.65,metal);
        }
      }
      c.restore();
    };
    // Hot shoe, dial and shutter shoulder.
    shape('M664 197V188H744V197Z',black,2.7,metal);
    line(674,188,684,188,4,light);line(724,188,735,188,4,light);
    shape('M445 241Q450 229 467 229Q484 229 489 237L488 244Z',black,2.8,metal);
    for(let i=0;i<8;i++)line(452+i*4.1,238,454+i*4.1,232+Math.abs(i-3)*1.2,1.6,grey);
    shape('M493 238Q493 232 501 233L514 234Q522 235 522 242Z',black);
    const silhouette='M400 521L401 314Q401 288 404 282L419 256Q427 243 448 240Q463 232 481 234L523 237Q530 237 535 245L618 237Q627 236 631 222L641 203Q644 195 654 195H754Q762 195 766 204L778 229Q780 238 798 241L858 254Q866 255 869 264L877 281Q880 287 880 302V501Q880 519 868 529L508 530Q500 533 487 533H413Q400 533 400 521Z';
    shape(silhouette,black,5.2,light);
    const deck='M403 287Q416 261 423 254Q433 243 450 242Q463 234 483 236L516 238Q525 240 517 265L510 288Z';
    shape(deck,'#242a32',2.5,grey);
    contour('M406 282Q426 281 453 281Q495 282 502 268Q512 252 502 245Q490 239 453 243',1.9,edge);
    oval(478,260,19,14,black,2.4,grey,-.21);
    oval(478,258,15,11,'#202931',1.5,edge,-.21);
    contour('M464 257Q471 245 485 248',2.8,light);
    shape('M538 246L619 238 629 234 646 267 621 289H540Z','#212730',1.9,edge);
    shape('M780 235Q784 241 805 244L857 256 866 262 877 289H783L760 268Z','#20262d',2,edge);
    shape('M628 232L644 202Q646 197 656 197H753Q760 197 763 205L779 231 767 264Q704 235 641 264Z','#191e25',2.3,grey);
    contour('M640 227L649 207Q651 204 658 204H752Q756 204 758 210L766 225',2.6,edge);
    contour('M653 198H754',2.7,light);
    c.fillStyle=light;c.textAlign='center';c.font='small-caps bold 27px Arial,sans-serif';
    c.letterSpacing='-1.7px';c.fillText('Canon',704,239,92);
    c.letterSpacing='-.3px';c.font='small-caps 500 20px Arial,sans-serif';c.fillText('EOS',833,285,43);
    shape('M791 290H861L857 308Q856 316 846 316H802Z','#222a32',2,grey);
    c.fillStyle=light;c.font='small-caps bold 21px Arial,sans-serif';c.fillText('R5',833,310);
    oval(572,262,8.5,8.5,black,2,metal);dot(572,262,5,grey);dot(570,260,2.8,light);
    line(602,254,606,254,2.6,silver);
    // Grip, mag-alloy body and fitted rubber covers.
    const grip='M404 291H536Q535 302 523 312Q512 321 510 363L504 526H406Z';
    shape(grip,rubber,2.6,edge);
    fill('M404 297L419 308Q410 341 413 518H404Z','#242b33');
    fill('M405 291H534L517 309Q497 331 504 522H482Q491 365 476 326Q469 310 418 313Z','#0a0e13');
    matte(grip,5.1,.38);
    const cover='M513 523L517 366Q518 332 530 317L544 291H612L686 446 650 523Z M776 318H857L864 291H875V504Q874 517 866 523H755L730 455Z';
    fill(cover,'#15191f');matte(cover,4.7,.26);contour(cover,2.1,edge);
    contour('M407 300H518Q499 316 498 356L494 519',4.5,black);
    contour('M409 289H608 M794 289H875 M411 526H500 M516 524H866',2.2,grey);
    oval(462,399,12,12,'#1d2329',2,grey);
    oval(577,481,23,23,black,2.5,grey);oval(577,481,17,17,'#1a2028',2.2,edge);
    arcInk(577,481,17,3.52,5.51,2.6,metal);
    shape('M810 345L850 356Q864 360 864 371V386Q864 397 852 400L810 413Z',black,2.6,grey);
    shape('M819 354L850 363Q857 365 857 373V384Q857 392 848 394L819 401Z','#20262d',2,edge);
    shape('M771 508Q770 497 781 490L800 475Q812 464 826 472Q842 480 841 505V519H781Q771 519 771 508Z',black,2,grey);
    contour('M779 506Q785 494 803 481Q823 465 835 495V514',2.3,edge);
    // RF flange and exposed full-frame sensor.
    dot(704,378,121,black);ring(121,3.2,grey);ring(116.4,2.5,light);
    ring(104.5,17.8,metal);ring(111.8,2.2,light);ring(95.4,2.2,grey);
    for(const [a,b] of [[3.32,4.36],[4.43,5.94],[.62,1.50],[1.72,2.52]]){
      arcInk(704,378,103,a,b,4.2,light);
    }
    for(const [x,y] of [[639,296],[769,296],[616,434],[792,434],[704,482]]){
      dot(x,y,6.9,edge);dot(x,y,5.1,light);
      line(x-2.5,y-2.5,x+2.5,y+2.5,2.1,black);line(x+2.5,y-2.5,x-2.5,y+2.5,2.1,black);
    }
    dot(808,378,4.6,edge);dot(808,378,2,grey);
    line(704,270,704,277,5.5,red);
    ring(91,2,edge);
    arcInk(704,378,90,4.36,5.91,4.7,metal);
    arcInk(704,378,91,2.52,3.32,4.7,metal);
    arcInk(704,378,90,.96,1.5,4,metal);
    c.fillStyle='#081a22';c.fillRect(638,334,132,88);
    box(635,331,138,94,2,3,edge);box(640,335.33,128,85.34,.3,2.8,frost);
    fill('M642 337H766V419H642Z','#103544');
    c.save();c.beginPath();c.rect(642,337,124,82);c.clip();
    for(let i=0;i<34;i++){
      const x=570+i*7;
      line(x,419,x+57,337,1.8,i<16?'#326474':'#23505e');
    }
    c.restore();
    line(642,420,766,420,2.5,'#78c8c5');
    arcInk(704,378,78,.98,2.16,13,edge);
    for(let i=0;i<12;i++){
      const a=(i-5.5)*.104;
      dot(704+78*Math.sin(a),378+78*Math.cos(a),2.65,light);
    }
  }
  c.restore();
  c.translate(1000,0);plate();c.save();
  {
    // RF24–70mm F2.8 L IS USM at the wide end. Layout and glass types
    // follow Canon Camera Museum RF485. Surface curvature and spacing
    // are based on US11022783B2, numerical example 5 (Fig. 9).
    const bright='#e0e9f2', red='#ee6451', steel='#94aabc', sky='#abcdde';
    c.lineCap='round';
    c.save();c.setLineDash([27,9,4,9]);line(40,400,960,400,3.2,steel);c.restore();
    const hatch=(x,y,len,height,pitch,width=3.1,tone=fine)=>{
      for(let t=x;t<x+len;t+=pitch)line(t,y,t+height*.6,y-height,width,tone);
    };
    for(const side of [1,-1]){
      c.save();
      c.translate(0,400);c.scale(1,side);c.translate(0,-400);
      // A side cut through the filter thread, control, focus and zoom rings.
      const shell='M89 192V154H108V145H128V152H144V144H217V152H237V144H259V151H279V144H380V152H400L430 159H453V153H663V160H686L705 166H783L825 192H853V203H868V235H889V229H899V261H907V290H883V277H840L822 289H759V278H686V286H644L626 271H583V280H549V266H493L480 284H436V272H377V286H305V270H254L239 249H221V201H194V185H122V192Z';
      fill(shell,ground);stroke(shell,8.2,bright);
      stroke('M102 161V176H212V191H233V228H255L273 251H350L370 263H425V246H624L638 255H697V262H802L827 250H855V217H838',3.6,steel);
      stroke('M248 168H380L427 179H678L702 186H755L798 209H840V236H818L796 248H720L694 238H664L647 227H466L436 238H391L365 226H278V211H248Z',4.4);
      stroke('M282 178V205H296V216H350V182 M366 185L399 195V217H429V191 M690 194L724 209H783L797 222 778 235H735L710 224H690Z M871 246V265H895',3.4,fine);
      hatch(151,166,59,15,10,3.5,silver);
      hatch(287,161,86,11,9,3.4,silver);
      hatch(457,171,203,12,9,3.6,silver);
      hatch(302,207,38,24,10,3.2);
      hatch(477,261,71,11,10);hatch(376,254,39,10,9);
      hatch(710,273,76,14,11);hatch(814,244,17,19,9);
      line(248,146,248,170,13,red);
      line(220,158,220,179,4.5); line(222,193,233,193,4);
      // Retainer, stop and the spring seats above the stabilizer.
      stroke('M210 264V249H227L249 277V292H293V303H359V293H389V271 M422 277V295H448V309 M485 281H533V297H551 M603 271V298H641 M680 290H742V299H762 M820 299V289H843',5.2);
      fill('M444 293L454 293 462 336 455 336Z',bright);
      stroke('M553 282L565 296 577 282 589 296 601 282',3.2,steel);
      for(const x of [268,410,683,809,863]){
        const y=x===268?243:x===410?253:x===683?251:x===809?220:261;
        dot(x,y,5.4,steel);dot(x,y,2.3,ground);
      }
      c.restore();
    }
    // Radius, cumulative axial position in mm, glass index (0 = air).
    const surfaces=[
    [232.357,0,1], [90.381,2.1,2], [323.713,7.88,0], [59.139,8.03,3],
    [166.984,15.08,0], [67.802,15.88,4], [18.663,17.28,0], [-115.164,25.95,5],
    [21.412,27.15,6], [47.653,31.02,0], [-48.039,35.19,7], [425.782,36.19,0],
    [93.568,36.48,8], [-24.518,42.51,9], [-71.957,43.56,0], [0,59.71,0],
    [78.059,60.11,10], [-59.447,64.42,0], [40.155,64.57,11], [-33.807,71.97,12],
    [-143.919,73.07,0], [-63.149,75.33,13], [45.825,76.98,14], [84.251,78.9,0],
    [26.393,89.98,15], [-69.36,98.26,0], [39.335,98.61,16], [26.899,99.76,17],
    [-73.879,106.79,0], [-602.944,106.94,18], [131.941,108.64,0], [60.209,110.8,19],
    [23.878,111.7,0], [-52.714,124.66,20], [-3211.285,126.36,0], [317.277,126.51,21],
    [-114.7,129.74,0]
    ];
    // Polynomial sag terms of the molded surfaces (A4 to A12).
    const asphere={
      22:[3.0128e-6,-9.03767e-10,5.61555e-11,-4.27609e-13,9.23668e-16],
      30:[-5.55314e-5,2.1406e-7,-4.57909e-11,-2.74784e-12,6.52571e-15],
      31:[-3.4544e-5,2.65378e-7,-1.27555e-10,-2.4098e-12,7.25838e-15],
      34:[-3.28022e-5,1.26827e-7,-2.01507e-10,-1.636e-12,4.86504e-15],
      35:[-3.30256e-5,1.44829e-7,-5.66682e-10,8.17897e-13,-2.19929e-16]
    };
    // Slightly separate the tiny air gaps so they survive the wall texture's mipmaps.
    const gaps=[4,13,19,27,30,36];
    function edge(n,h){
      const [r,z]=surfaces[n-1];
      if(n===7)h=Math.min(14.65,Math.abs(h)); // square cut of the retaining edge
      const s=h*h;
      const sag=s/(r+Math.sign(r)*Math.sqrt(r*r-s))+
        (asphere[n]||[]).reduceRight((a,b)=>b+s*a,0)*s*s;
      return 105+gaps.filter(g=>g<=n).length*5+5.8*(z+sag);
    }
    const radii=[33.5,33.5,30.1,18.9,14.35,14.35,12.6,12.5,12.5,13.9,13.7,13.7,13.2,13.2,13.8,13.5,13.5,12.8,13.4,16.1,18.1];
    for(let i=0;i<surfaces.length;i++){
      const id=surfaces[i][2];if(!id)continue;
      const h=radii[id-1],ud=[5,11,15].includes(id),molded=[13,18,20].includes(id);
      const tint=ud?'#daebfa':molded?'#80cdcc':sky;
      const d=new Path2D();
      for(let j=0;j<=64;j++){
        const y=h*(j/32-1);d.lineTo(edge(i+1,y),400+5.8*y);
      }
      for(let j=64;j>=0;j--){
        const y=h*(j/32-1);d.lineTo(edge(i+2,y),400+5.8*y);
      }
      d.closePath();
      c.save();
      c.fillStyle=tint;c.globalAlpha=ud?.57:molded?.6:id%2?.23:.37;c.fill(d);
      c.globalAlpha=1;c.lineWidth=4.1;c.strokeStyle=tint;c.stroke(d);
      c.clip(d);
      if(ud||id===2||id===3||id===17){
        c.globalAlpha=.7;
        for(let j=-20;j<=20;j++){
          const x=edge(i+1,0)+j*11;
          line(x,390-h*5.8,x+105,410+h*5.8,1.7,tint);
        }
      }
      c.restore();
    }
    // Stabilizing doublet and the coated face of the focusing element.
    box(547,309,42,182,3,3.8,red);
    c.save();c.setLineDash([9,7]);stroke('M801 322Q757 400 801 478',4.6,bright);c.restore();
  }
  c.restore();
  c.restore();
  window.drawFoyerBlueprint(c,lettering);
  return sheet;
};
