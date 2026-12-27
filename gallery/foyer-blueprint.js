'use strict';
// Keep the lettering in the existing wall atlas so the study shares the
// museum's type, material and texture budget.
window.drawFoyerBlueprint = function(c, lettering) {
  c.save();
  c.textAlign='center';
  c.textBaseline='middle';
  c.fillStyle='#fff6ed';
  function line(text,x,y,size,weight,width) {
    c.font=lettering(size,weight);
    c.font=lettering(size*Math.min(1,width/c.measureText(text).width),weight);
    c.fillText(text,x,y);
  }
  line('The Photographer’s Study',1552,1544,74,550,910);

  // The two pairs of prints are hung in reading order from either wall.
  line('Dusk to night',512,1120,64,500,950);
  line('Curve and arch',1536,1120,64,500,950);

  // The small graphite panel beside the entrance.
  line('At the worktable',536,1542,84,550,935);
  line('Select the camera or a lens',536,1660,61,420,935);
  line('to see it up close.',536,1736,61,420,935);
  c.restore();
};
