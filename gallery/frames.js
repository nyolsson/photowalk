'use strict';
// Shared by the museum and both Studio editors. All distances are in scene units.
const galleryFrames = (() => {
  const captionGap = 16, fullCaption = 196;
  function fit([w,h], bound, high) {
    const k = Math.min(bound/w, high/h);
    return {width:w*k+42, height:h*k+42};
  }

  // Space the actual formats, reserving room on the right for the caption.
  function arrange(numbers, displaySizes, length, maxSize, maxHeight) {
    if (!numbers.length) return [];
    const sizes = numbers.map(i=>{
      const [w,h] = displaySizes[i-1];
      return Math.min(maxSize,w*maxHeight/h);
    });
    const sum = sizes.reduce((a,b)=>a+b,0);
    const stretch = Math.min(1,(length-(42+136+52)*numbers.length)/sum);
    const gap = (length-stretch*sum)/numbers.length;
    const clear = gap-42;
    const captionWidth = Math.min(fullCaption,Math.floor(clear/2+34));
    let start = 0;
    const frames = numbers.map((number,i)=>{
      const span = sizes[i]*stretch+gap, centre = start+span/2-58;
      start += span;
      return {number,centre,captionWidth,...fit(displaySizes[number-1],maxSize*stretch,maxHeight*stretch)};
    });
    // Balance a compact pair including the lettering. At the smallest
    // supported size reserve enough plaster for the first frame's shadow.
    if (frames.length===2 && captionWidth<fullCaption) {
      const blank = 2*(clear-captionGap-captionWidth);
      const left = Math.max(36,blank/3);
      frames[0].centre = left+frames[0].width/2;
      frames[1].centre = length-(blank-left)/2-captionGap-captionWidth-frames[1].width/2;
    }
    return frames;
  }

  // Contact at the sides with a soft falloff below the frame.
  function shadow(dx,dy,width,height) {
    const u = Math.max(0, Math.abs(dx)-width/2+3);
    const v = Math.max(0, Math.abs(dy+14)-height/2-8);
    return .44*Math.exp(-(u*u+v*v)/324);
  }
  return {fit,arrange,shadow,captionGap};
})();

if (typeof module !== 'undefined') module.exports = galleryFrames;
