'use strict';
// Share one texture unit across both entrances. Leave a gutter between
// the two Through the Frame stencils and the gear room lettering below.
window.drawCameraStencils = function(lettering) {
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=1888;
  const c=sheet.getContext('2d');
  c.save();
  c.scale(1.024,1.025);
  c.strokeStyle='#778b9d';
  const line=(x,y,X,Y,width)=>{
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(X,Y);
    c.lineWidth=width;
    c.stroke();
  };
  function plate(){
    c.save();
    // Engraver's registration marks and broken construction lines.
    for(const side of [-1,1]){
      const y=400+side*335;
      for(const x of [66,934]){
        line(x-19,y,x+19,y,3.2);line(x,y-19,x,y+19,3.2);
      }
      c.setLineDash([21,14,3,14]);
      line(104,y,292,y,2.6);line(708,y,896,y,2.6);
      c.setLineDash([]);
      line(500,y-17,500,y+17,4);
      for(const x of [484,516])line(x,y-6,x,y+6,2.8);
    }
    c.restore();
  }
  // Draw both elevations at the same scale, centred on the body and barrel.
  const scale=1.4;
  plate();
  c.save();
  c.translate(500,400);
  c.scale(scale,scale);
  c.translate(-300,-210);
  const sensor=window.drawFoyerBody(c);
  c.restore();

  c.translate(1000,0);
  plate();
  // Centre the cutaway on a fine, broken optical axis.
  c.save();
  c.setLineDash([27,9,4,9]);
  line(40,400,960,400,2.6);
  c.restore();
  c.translate(500,400);
  c.scale(scale,scale);
  c.translate(-277.5,-210);
  window.drawFoyerLens(c,false);

  // The two cuts through the red L ring echo the R5 mount index. The band
  // sits just ahead of the diamond knurl, 15 mm behind the filter rim.
  c.fillStyle='#c62726';
  c.strokeStyle='rgba(222,223,211,.94)';
  c.lineWidth=1.4;
  const ring=new Path2D('M59 24 H65 V44 H59 Z M59 376 H65 V396 H59 Z');
  c.fill(ring);
  c.stroke(ring);
  c.restore();
  window.drawFoyerBlueprint(c,lettering);
  return {sheet,sensor};
};
