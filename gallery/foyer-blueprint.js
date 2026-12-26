'use strict';
// Wall ink atlas, in pixels. One static upload, even as the axis lights up.
// The camera and lens share a centre line and the same nominal drawing scale.
window.drawFoyerBlueprint = function(c, lettering) {
  c.save();
  c.translate(0,864);
  const rule = (path, alpha, width=1.6) => {
    c.lineWidth=width;
    c.strokeStyle='rgba(222,223,211,'+alpha+')';
    c.stroke(new Path2D(path));
  };
  rule('M46 46 H1458 M46 468 H1458 M66 14 V490 M731 14 V490 M1438 20 V490',.44);
  rule('M3 86 H130 M66 24 V156 M16 258 H74 M654 258 H815 M1380 258 H1518',.58);
  rule('M19 86 a47 47 0 1 1 94 0 a47 47 0 1 1 -94 0 M609 100 A151 151 0 0 1 854 100',.4);
  for (const x of [66,731,1438]) {
    for (const y of [46,468]) {
      rule('M'+(x-14)+' '+y+'h28 M'+x+' '+(y-14)+'v28',.77,2.25);
    }
  }
  rule('M440 12 v14 M440 450 v34 M815 22 V72 M1343 27 V72 M815 440 V482 M1343 440 V482',.61);
  c.save();
  c.translate(64,26);
  window.drawFoyerBody(c);
  c.restore();
  // Keep the axis separate from the glass to light it without repainting.
  for (const axis of [false,true]) {
    c.save();
    c.translate(axis ? 1190 : 815,48+(axis ? 512 : 0));
    window.drawFoyerLens(c,axis);
    c.restore();
  }
  c.restore();

  // Two texels per gallery unit. Leave the charcoal substrate to the renderer.
  c.save();
  c.translate(32,1416);
  c.strokeStyle=c.fillStyle='#d9d9ce';
  c.lineWidth=7;
  c.lineCap=c.lineJoin='round';
  c.stroke(new Path2D('M72 152 a59 59 0 0 1 118 0 M94 152 a37 37 0 0 1 74 0 '+
    'M116 244 V154 a15 15 0 0 1 30 0 V206 a15 15 0 0 1 30 0 v6 '+
    'a15 15 0 0 1 30 0 v13 a14 14 0 0 1 28 1 v44 '+
    'C234 345 140 362 102 304 L69 252 C53 225 79 210 97 230 L116 250 '+
    'M146 206 v15 M176 212 v15 M206 225 v10'));
  const lines=['Explore the cameras','and lenses I used','to make these','photographs.'];
  c.textAlign='left';
  c.textBaseline='middle';
  c.font=lettering(82);
  const longest=Math.max(...lines.map(s=>c.measureText(s).width));
  c.font=lettering(82*Math.min(1,690/longest));
  lines.forEach((s,i)=>c.fillText(s,282,80+91*i));
  c.restore();
};
