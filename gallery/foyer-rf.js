// RF zooms standing on their rear caps. Millimetres from the table, increasing
// angles from the logo towards the zoom lock. Both zooms are fully retracted.
(() => {
  'use strict';
  const rad=Math.PI/180;
  const black='#242428', white='#ddd9cf', gap='#08080b';
  const red={color:'#d51a26',finish:'gloss'};
  const rim={color:'#17171a',finish:'satin'};
  const zoom={color:'#19191b',finish:'rubber',ribs:124};
  const focus={color:'#1a1a1c',finish:'rubber',ribs:196};
  const around=(b,angle)=>b.group([0,0,0],[0,angle*rad,0]);

  // Hand-lettered once for the camera and the three lens badges.
  const canonWidth=137;
  window.paintFoyerCanon=function(c,w,h,color='#eeeeea') {
    c.save();
    c.scale(w/canonWidth,h/25);
    c.fillStyle=color;
    c.fill(new Path2D(
      'M33.6 5.4 20.6 13.3 26.2 4.3C25.1 3.1 23.3 2.5 21.5 2.5'+
      'C16 2.5 11.3 6.8 11.3 12.5S16 22.4 21.5 22.4Q27.1 22.4 30.8 18.1L33.1 20.4'+
      'Q27.7 25 18.4 25C7.5 25 0 19.7 0 12.5S7.7 0 18.4 0Q28 0 33.6 5.4Z'
    ));
    c.fill(new Path2D(
      'M35 7.8Q40.7 3 48.2 3Q55.1 3 56.3 8.3L60.7 24.6H52.9L52.3 22.4'+
      'Q49.3 25 44.5 25C38.4 25 34.1 22 34.1 17.7S38.4 10.4 44.5 10.4Q47.4 10.4 49.6 11.4'+
      'L48.6 8Q47.7 4.9 44.2 5.9Q41.2 6.7 39.3 9.9Z'+
      'M50.6 16.5C49.9 13.8 47.5 12.4 45.2 13C42.9 13.6 41.6 16.3 42.3 18.9'+
      'C43 21.5 45.4 23 47.7 22.4C50 21.7 51.3 19.1 50.6 16.5Z'
    ),'evenodd');
    const n=new Path2D('M58.1 7.6 69.6 3.5Q71.7 2.8 71.7 5.3V7.5L77.7 4Q84.3 1.1 84.3 8V24.6H76.2V11.3'+
      'C76.2 8.3 71.7 8.3 71.7 11.3V24.6H63.5V9.3Z');
    // Move the outline, keeping the metal reflection continuous across both n's.
    const pair=new Path2D(n);
    pair.addPath(n,{e:52.7});
    c.fill(pair);
    c.beginPath();
    c.ellipse(98.5,14,12,11,0,0,2*Math.PI);
    c.moveTo(98.5+2.3*Math.cos(.29),14-2.3*Math.sin(.29));
    c.ellipse(98.5,14,2.3,8.9,-.29,0,2*Math.PI);
    c.fill('evenodd');
    c.restore();
  };

  function badge(b,r,y,name,isWhite) {
    const w=isWhite?16.8:17.8;
    b.label([0,y,r+.16],w+.4,4.1,(c,x,h)=>{
      // A fine highlight on the upper left balances the shadow on the barrel.
      c.save();
      c.translate(.29,.30);
      window.paintFoyerCanon(c,x-.4,h-.4,'#0d0d11');
      c.translate(-.18,-.19);
      window.paintFoyerCanon(c,x-.4,h-.4,isWhite?'#a8a8a2':'#ededeb');
      c.translate(.09,.09);
      // The gradient is sampled in the path's units, not barrel millimetres.
      const chrome=c.createLinearGradient(0,0,canonWidth,8);
      chrome.addColorStop(0,isWhite?'#28282a':'#797a7e');
      chrome.addColorStop(.24,isWhite?'#474746':'#b8b8b7');
      chrome.addColorStop(.66,isWhite?'#18181b':'#77787d');
      chrome.addColorStop(1,isWhite?'#252529':'#a3a3a5');
      window.paintFoyerCanon(c,x-.4,h-.4,chrome);
      c.restore();
    },r,4); // Resolve the bevel at full inspection zoom.
    b.text([0,y-7.1,r+.16],isWhite?13.7:11.6,3.6,name,
      isWhite?'#202023':'#e4e4e3',isWhite?'10px Arial':'bold 10px Arial',r);
  }

  function scale(b,r,y,angles,ink) {
    for (const [value,angle] of angles) {
      around(b,angle).text([0,y,r+.16],value>=100?4.32:3.1,2.5,String(value),ink,'10px Arial',r);
    }
    b.box([0,48.95,r+.05],[.58,1.9,.16],.075,ink,1);
  }

  function registration(b,r,y,ink) {
    const rear=around(b,180);
    rear.text([0,y+4.9,r+.16],29.3,1.55,'CANON INC.  MADE IN JAPAN',ink,'10px Arial',r);
    rear.label([0,y-.4,r+.16],34,8.5,(c)=>{
      c.save();
      c.strokeStyle=c.fillStyle=ink;
      c.lineWidth=.68;
      c.beginPath();
      for (const x of [3,7]) {
        c.moveTo(x,1);
        c.arc(x,3.3,2.3,-Math.PI*.5,-Math.PI*1.5,true);
      }
      c.moveTo(4.7,3.3); c.lineTo(6.8,3.3);
      c.stroke();
      c.beginPath();
      c.arc(10.65,3.3,2.32,0,Math.PI*2);
      c.stroke();
      c.font='bold 2.45px Arial';
      c.textAlign='center';
      c.fillText('10',10.65,4.1);
      c.lineWidth=.38;
      c.stroke(new Path2D('M14.5 1.7H18.4L17.9 5.3H15.2ZM14.2 1.2H18.75M15.95 1.2V.65H17.2V1.2M14 1L19 5.9M19 1L14 5.9'));
      c.fillRect(14.65,7,3.9,.9);
      c.stroke(new Path2D('M20.6 5.75Q19.55 5.75 20 4.9L22.65.95Q23.2.15 23.8.95L26.32 4.9Q26.85 5.75 25.87 5.75ZM21.85 3.76L22.85 4.72 24.61 2.55'));
      c.lineWidth=.66;
      c.stroke(new Path2D('M29 1H27.8V5.7H29M27.8 3.2H29M30 6V1H31.4V6M30 3.2H31.4M33.8 1H32.45V5.7H33.8'));
      c.restore();
    },r);
  }

  // Sliders sit above a dark recess. The scale is printed on the stationary
  // shell and the short index line follows the moving, fluted thumb piece.
  function slider(b,r,angle,y,whiteBody,type) {
    const s=around(b,angle);
    const lock=type==='lock', mode=type==='mode';
    const ink=whiteBody?'#202024':'#ececea';
    const slot=whiteBody?'#817f77':'#080809';
    const plate=whiteBody?'#e6e4dc':'#28282c';
    const w=lock?7.5:5.8, h=lock?8.4:10.25, travel=mode?4.4:2.1;
    const cy=y+(mode?0:travel/2), z=r+.08;
    s.box([0,y,z-.42],[w+.68,h+travel+.56,1.02],.5,slot,2);
    s.box([0,cy,z+.03],[w,h,1.32],.6,plate,2);
    if (lock) {
      s.box([0,cy,z+.66],[w-.15,2.92,.55],.26,plate,1);
      s.label([0,cy,z+.98],2.45,2.32,(c,x,t)=>{
        c.save();
        c.beginPath();
        c.moveTo(.25,t-.22); c.lineTo(x/2,.26); c.lineTo(x-.25,t-.22);
        c.closePath();
        c.strokeStyle=slot; c.lineWidth=.26;
        c.stroke(); c.restore();
      });
      s.text([0,y+7.18,r+.15],5.2,1.95,'LOCK',ink,'10px Arial',r);
      return;
    }
    for (const dy of [-1.83,1.83]) s.box([0,cy+dy,z+.72],[w-.21,.84,.58],.27,plate,1);
    s.box([w*.22,cy,z+.76],[w*.5,.64,.18],.085,ink,1);
    const long=type!=='focus', width=long?5.4:2.5, height=mode?15.4:12.8;
    const center=angle+(w/2+(mode?3.82:.32)+width/2)/r/rad;
    around(b,center).label([0,y,r+.18],width,height,(c,W,H)=>{
      c.save();
      c.translate(W,H/2); c.rotate(Math.PI/2);
      c.font='bold 2.04px Arial'; c.fillStyle=ink; c.textAlign='center'; c.textBaseline='middle';
      const row=long?3.92:1.22;
      if (type==='stabilizer'||mode) c.fillText('STABILIZER',0,1.32,H-.45);
      if (mode) {
        c.fillText('MODE',0,3.79);
      } else {
        const [left,right]=type==='focus'?['AF','MF']:type==='limit'?['FULL','∞']:['ON','OFF'];
        c.fillText(left,-3.3,row,5.35);
        c.fillText(right,3.15,row,5.22);
        c.fillRect(-.45,row-.74,.48,1.42);
        c.fillRect(.43,row-.74,.48,1.42);
        if (type==='limit') c.fillText('2.5m-',3.18,1.28,5.8);
      }
      c.restore();
    },r);
    if (mode) {
      around(b,angle+(w/2+1.95)/r/rad).label([0,y,r+.19],3.4,8,(c,W,H)=>{
        c.save();
        c.translate(W,H/2); c.rotate(Math.PI/2);
        c.fillStyle=ink; c.textAlign='center'; c.font='bold 1.96px Arial';
        for (const [i,x] of [-2.38,0,2.38].entries()) {
          c.fillText(String(i+1),x,1.69);
          c.fillRect(x-.15,2.08,.32,1.2);
        }
        c.restore();
      },r);
    }
  }

  // The satin bayonet remains visible through two reliefs in the skirt.
  function mount(b,r,color) {
    b.rearCap();
    b.lathe([[15,32.3],[15,33.6],[15.35,34.2],[23.48,34.2],[23.5,34]],{color:'#87868b',finish:'metal'});
    around(b,-62).box([0,18.35,34.14],[1.04,3.02,.38],.18,red,2);
    const neck=r-2.92;
    const shade={color,ao:.82};
    // Shape the two scallops by varying the bottom of the cone. The four
    // transitions fit the same 80-sided circumference as the barrel above.
    let prev;
    for (let i=0;i<=80;i++) {
      const a=i*4.5*rad, x=Math.sin(a), z=Math.cos(a);
      const step=Math.abs((i+20)%40-20);
      const rise=step<=9?0:step===10?.72:step===11?2.14:2.56;
      const p=(y,d)=>[x*d,y,z*d];
      const edge=neck-2.04+.62*rise;
      const row=[p(20.55+rise,34),p(20.55+rise,edge),
        p(20.89+rise,edge+.42),p(23.51,neck)];
      if (prev) for (let j=0;j<3;j++) {
        b.tri(prev[j],row[j],prev[j+1],shade);
        b.tri(prev[j+1],row[j],row[j+1],shade);
      }
      prev=row;
    }
    b.lathe([[23.51,neck],[27.85,r-.16],[28.42,r],[49.75,r],[49.94,r-.3]],color);
    b.lathe([[49.94,r-.3],[50.26,r-.3]],gap);
  }

  function front(b,r,base,top,color,glass,title,filter) {
    // A narrow polished L ring separates the diamond knurl from the hood seat.
    const y=base+10.66, seat=top-(color===white?7.58:8.95);
    b.lathe([[base,r-1.14],[base+.23,r],[y-.26,r],[y,r-.26]],
      {color,finish:'knurl',ribs:180});
    b.lathe([[y,r-.26],[y,r-.66],[y+.16,r-.53],[y+1.25,r-.53],[y+1.39,r-.66]],red);
    b.lathe([[y+1.39,r-.66],[y+1.39,r-.4],[y+1.56,r-.2],[seat-.23,r-.2],[seat,r-.42]],color);
    const lip=r-1.96, flange=seat+(color===white?.55:1.05);
    b.lathe([[seat,r-.42],[seat+.19,r-.42],[seat+.19,lip-.18],[flange,lip-.18]],gap);
    b.lathe([[flange,lip-.18],[flange+.22,r-.38],[flange+1.39,r-.38],[flange+1.61,lip],
      [top-1.1,lip],[top-1,lip-.15],[top-.35,lip-.15],[top,lip-.48]],rim);
    // Opposed bayonet lugs, and the small red hood alignment mark.
    const lug=[[top-4.85,lip-.12],[top-4.7,r-.71],[top-4.42,r-.43],
      [top-3.44,r-.43],[top-3.17,r-.71],[top-3.03,lip-.12]];
    for (const yaw of [0,180]) {
      b.lathe(lug,rim,20,(yaw-45)*rad,90*rad);
      for (const side of [-45,45]) {
        const edge=around(b,yaw+side), face=lug.map(([h,d])=>[0,h,d]);
        if (side>0) face.reverse();
        for (let i=2;i<face.length;i++) edge.tri(face[0],face[i-1],face[i],rim);
      }
    }
    around(b,-94).box([0,flange+.81,r-.36],[1.5,1.1,.2],.09,red,1);
    b.optics(top,lip-.48,glass,title,filter);
  }

  window.buildFoyerRF24=function(b) {
    const r=40.24;
    mount(b,r,black);
    badge(b,r,42.27,'24-70',false);
    slider(b,r,-63,39.5,false,'focus');
    slider(b,r,-94,39.5,false,'stabilizer');
    slider(b,r,90,38.83,false,'lock');
    const distance=around(b,126);
    distance.text([0,37.56,r+.16],21.15,1.96,'W : 0.21m/0.69ft-∞','#d4d3d1','10px Arial',r);
    distance.text([0,34.72,r+.16],21.15,1.96,'T : 0.38m/1.25ft-∞','#d4d3d1','10px Arial',r);
    registration(b,r,36.88,'#666568');

    b.lathe([[50.26,r-.3],[50.48,r+.12],[54.76,r+.12],[55,r-.26]],black);
    scale(b,r+.12,52.63,[[24,0],[35,18.55],[50,42.66],[70,70.56]],'#ececea');
    // Wide zoom grip. The rubber splines continue over the waist and flare.
    b.lathe([[55,r-.26],[55.22,40.57],[62.03,40.57],[63.32,40.76],
      [68.87,42.55],[70.03,42.7],[85.74,42.7],[86.17,42.31]],zoom);
    b.lathe([[86.17,42.31],[86.55,42.27],[90.57,43.85],[92.77,43.85],[93,42.84]],black);
    b.lathe([[93,42.84],[93.44,42.84]],gap);
    b.lathe([[93.44,42.84],[93.56,43.85],[94.05,43.85]],black);
    b.lathe([[94.05,43.85],[94.32,44.05],[110.58,44.05],[110.87,43.82]],focus);
    b.lathe([[110.87,43.82],[111.73,43.82],[111.93,42.88]],black);
    b.lathe([[111.93,42.88],[112.28,42.88]],gap);
    b.lathe([[112.28,42.88],[112.46,43.94],[117.28,43.94],[117.49,43.11]],black);
    b.lathe([[117.49,43.11],[117.72,43.11]],gap);
    front(b,44.25,117.72,144,black,31.1,'CANON LENS RF24-70mm F2.8 L IS USM',82);
  };

  window.buildFoyerRF70=function(b) {
    const r=39.43;
    mount(b,r,white);
    badge(b,r,41.98,'70-200',true);
    slider(b,r,-50,39.03,true,'limit');
    slider(b,r,-75,39.03,true,'focus');
    slider(b,r,59.7,38.19,true,'lock');

    // The two stabilization switches share a raised panel on this barrel.
    const panel=r+.82;
    b.lathe([[27.85,r-.15],[28.6,panel-.23],[29.15,panel],[46.33,panel],
      [47.07,panel-.2],[47.89,r-.06]],white,12,-140*rad,54*rad);
    for (const end of [-140,-86]) {
      around(b,end).box([0,37.84,r-.38],[2.52,19.53,2.4],1.15,white,3);
    }
    slider(b,panel,-104,38.32,true,'stabilizer');
    slider(b,panel,-129,37.79,true,'mode');
    around(b,102).text([0,33.72,r+.16],17.6,1.98,'0.6m/1.97ft-∞','#242326','10px Arial',r);
    registration(b,r,35.39,'#9d9b94');

    b.lathe([[50.26,r-.3],[50.53,r],[55.28,r],[55.61,r-.34]],white);
    scale(b,r,52.95,[[70,0],[100,26.2],[135,45.17],[200,71.45]],'#252425');
    // On the short telephoto the waist is much farther up the zoom ring.
    b.lathe([[55.61,r-.34],[56.07,39.67],[73.73,39.67],[75.97,39.88],
      [83.23,41.45],[84.56,41.6],[90.23,41.6],[90.65,41.15]],zoom);
    b.lathe([[90.65,41.15],[91.29,41.15],[91.49,40.75]],white);
    b.lathe([[91.49,40.75],[91.8,40.75]],gap);
    b.lathe([[91.8,40.75],[92,41.15],[92.54,41.15]],white);
    b.lathe([[92.54,41.15],[92.87,41.75],[106.82,41.75],[107.22,41.29]],focus);
    b.lathe([[107.22,41.29],[108.36,41.29],[108.55,40.55]],white);
    b.lathe([[108.55,40.55],[108.85,40.55]],gap);
    b.lathe([[108.85,40.55],[109.05,41.48],[113.65,41.48],[113.88,40.61]],white);
    b.lathe([[113.88,40.61],[114.2,40.61]],gap);
    front(b,41.75,114.2,137,white,25.4,'CANON LENS RF70-200mm F4 L IS USM',77);
  };
})();
