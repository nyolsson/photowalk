'use strict';
// The gear room shares one pair of lettering styles across all three walls.
window.drawFoyerBlueprint = function(c, lettering) {
  function headline(size) {
    c.fillStyle='#fff6ed';
    c.font=lettering(size,650);
  }
  function caption(size) {
    c.fillStyle='#f6e8e1';
    c.font=lettering(size,420);
  }

  // Two 1024 × 512 invitations. The photograph on each wall starts at
  // the other end of the sheet, so the line breaks stay clear of the gear.
  function invitation(first,second,subject) {
    headline(166);
    c.fillText(first,0,97,895);
    c.fillText(second,0,230,895);
    caption(72);
    c.fillText('Click or tap '+subject,2,369,892);
    c.fillText('to rotate it in 3D.',2,442,892);
  }
  c.save();
  c.translate(56,864);
  c.textAlign='left';
  c.textBaseline='middle';
  invitation('Take a','closer look','any lens');
  c.translate(1024,0);
  invitation('See every','angle','the camera');
  c.restore();

  // Centre the two lines between the moving lens and the door trim.
  // Fit by font size so wider system fonts keep their natural proportions.
  c.save();
  c.textBaseline='middle';
  c.textAlign='center';
  const title='Explore the gear';
  headline(103);
  const fit=Math.min(1,910/c.measureText(title).width);
  headline(103*fit);
  c.fillText(title,1552,1515);
  caption(61);
  c.fillText('behind these photos',1552,1582);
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
  const lines=['Click or tap the gear.','Drag to rotate.','Scroll or pinch','to zoom.'];
  c.textAlign='left';
  c.textBaseline='middle';
  c.font=lettering(82);
  const longest=Math.max(...lines.map(s=>c.measureText(s).width));
  c.font=lettering(82*Math.min(1,690/longest));
  lines.forEach((s,i)=>c.fillText(s,282,80+91*i));
  c.restore();
};
