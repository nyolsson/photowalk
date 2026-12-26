// Canon RF24–70mm F2.8 L IS USM, wide end. At 4.2 drawing units/mm,
// the 88.5 mm diameter and the 125.7 mm flange-to-front length set scale.
// https://personal.canon.jp/product/camera/rf/rf24-70-f28l/spec
// https://canon.jp/-/media/Project/Canon/CanonJP/Website/corporate/newsrelease/2019/2019-08/pdf/20190828c.pdf#page=3
(() => {
  'use strict';
  const scale=4.2, length=125.7*scale;
  const axial=125.7/(1322-35),radial=88.5/900;
  const silver=alpha=>'rgba(222,223,211,'+alpha+')';

  // Measurements from the published 24 mm section, in the figure's units.
  // Each row is a group. Each face gives its vertex, edge and semi-height.
  // Adjacent elements in a doublet share a face. The arc fits describe
  // the visible silhouette, not manufacturing radii or aspheric coefficients.
  // Where two profiles touch at this resolution, leave one drawing
  // unit of air between independent groups (3/4 at the rim, 7/8 on axis).
  const groups=[
    [[53,80,359],[74,142,344],[134,151,344]],
    [[135,226,318],[206,236,318]],
    [[214,245,203],[228,306,153]],
    [[317,307,153],[329,377,136],[368,387,136]],
    [[412,396,135],[421,422,135]],
    [[424,434,132],[488,448,132],[497,485,132]],
    [[666,681,150],[712,692,150]],
    [[713,741,147],[788,755,147],[799,791,147]],
    [[822,808,143],[839,861,143],[858,871,143]],
    [[970,1010,143],[1051,1039,143]],
    [[1054,1085,147],[1067,1110,147],[1140,1125,147]],
    [[1141,1133,133],[1159,1167,133]],
    [[1180,1199,144],[1189,1229,144]],
    [[1322,1287,153],[1339,1321,172]],
    [[1340,1347,194],[1373,1358,194]]
  ];

  // Use the same 24 mm section for the exploded model and the wall ink.
  // Millimetres measured forward from the RF flange, including the rear
  // elements which project behind it. See also the manual, ENG-14.
  // https://gdlp01.c-wss.com/gds/3/0300036503/01/rf24-70-f28lisusm-im-eng.pdf#page=15
  window.foyerRF24Section=groups.map(group=>group.map(([vertex,edge,h])=>
    [(1322-vertex)*axial,(1322-edge)*axial,h*radial]));

  function stroke(c,path,width=4,alpha=.74) {
    c.lineWidth=width;
    c.strokeStyle=silver(alpha);
    c.stroke(path);
  }

  function barrel(c) {
    // Half-profile from the filter rim to the projecting RF bayonet.
    const profile=new Path2D(
      'M35 0V423Q35 431 45 431L63 433 66 448H78V433H92L95 447H114V426H120V448'+
      'H183L194 450H286L294 447H359L365 450H529L537 448H569L611 434H777'+
      'Q784 434 793 431L834 418Q850 413 866 413H923L926 411H1191'+
      'Q1196 411 1202 407L1269 364Q1275 360 1277 351H1307L1310 339L1322 342'+
      'V274H1333V257H1359V270H1367Q1372 270 1372 264V221L1376 213V154L1388 133V0'
    );
    c.fillStyle='rgba(7,15,16,.22)';
    c.fill(profile);
    stroke(c,profile,7.8,.96);
    // Only the outer grip surfaces are suggested, using Canon's side view.
    // The published section gives no locations for internal barrel hardware.
    const control=new Path2D();
    for (let x=165;x<338;x+=16) {
      for (const slope of [-1,1]) {
        control.moveTo(x,446);
        control.lineTo(x+slope*42,396);
      }
    }
    c.save();
    c.beginPath();
    c.rect(194,396,92,50);
    c.clip();
    stroke(c,control,2.75,.54);
    c.restore();
    const ribs=new Path2D();
    for (let offset=9;offset<=55;offset+=8) {
      ribs.moveTo(365,450-offset);
      ribs.lineTo(529,450-offset);
    }
    for (let offset=10;offset<=52;offset+=11) {
      ribs.moveTo(611,434-offset);
      ribs.lineTo(777,434-offset);
      ribs.bezierCurveTo(795,434-offset,833,413-offset,866,413-offset);
      ribs.lineTo(923,413-offset);
    }
    stroke(c,ribs,3.25,.62);
    stroke(c,new Path2D('M657 131V190'),8,.95); // aperture stop
  }

  // Fit a circular arc through both measured rim points and the vertex.
  function face(path,[vertex,edge,h],direction) {
    const sag=edge-vertex;
    const radius=(h*h+sag*sag)/(2*sag);
    const angle=Math.atan2(h,sag-radius);
    path.arc(vertex+radius,0,Math.abs(radius),-direction*angle,direction*angle,direction*sag>0);
  }

  function optics(c) {
    for (const group of groups) {
      const front=group[0], back=group[group.length-1];
      const h=Math.max(front[2],back[2]);
      // The first and fourth doublets have a step at the cement seam.
      const shoulder=group.length===3 && back[2]<h ? group[1][1] : back[1];
      const pane=new Path2D();
      face(pane,front,1);
      pane.lineTo(front[1],h);
      pane.lineTo(shoulder,h);
      pane.lineTo(shoulder,back[2]);
      pane.lineTo(back[1],back[2]);
      face(pane,back,-1);
      pane.lineTo(shoulder,-back[2]);
      pane.lineTo(shoulder,-h);
      pane.lineTo(front[1],-h);
      pane.closePath();
      const wash=c.createLinearGradient(0,-h,0,h);
      for (const [t,alpha] of [[0,.38],[.15,.23],[.54,.104],[.82,.18],[1,.34]]) {
        wash.addColorStop(t,silver(alpha));
      }
      c.fillStyle=wash;
      c.fill(pane);
      stroke(c,pane,4.7,.91);
      if (group.length===3) {
        const joint=new Path2D();
        face(joint,group[1],1);
        stroke(c,joint,3.25,.79);
      }
    }
  }

  window.drawFoyerLens=function(ctx,axisOnly) {
    ctx.save();
    ctx.translate(0,210);
    ctx.lineCap='round';
    ctx.lineJoin='round';
    if (axisOnly) {
      // The reference shows an optical axis only. RF sensor plane is
      // 20 mm behind the flange. No refracted paths are assumed.
      ctx.strokeStyle='#ee2928';
      ctx.lineWidth=3.8;
      ctx.beginPath();
      ctx.moveTo(-34,0);
      ctx.lineTo(length+20*scale,0);
      ctx.stroke();
    } else {
      // Calibrate both axes to the catalog dimensions, independently of
      // rasterization of the source illustration (x=35 rim, 1322 flange).
      ctx.scale(scale*axial,scale*radial);
      ctx.translate(-35,0);
      barrel(ctx);
      ctx.scale(1,-1);
      barrel(ctx);
      optics(ctx);
    }
    ctx.restore();
  };
})();
