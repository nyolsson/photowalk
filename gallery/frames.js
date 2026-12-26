'use strict';
// Shared by the museum and both Studio editors. All distances are in scene units.
const galleryFrames = (() => {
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
    let start = 0;
    return numbers.map((number,i)=>{
      const span = sizes[i]*stretch+gap, centre = start+span/2-58;
      start += span;
      return {number,centre,...fit(displaySizes[number-1],maxSize*stretch,maxHeight*stretch)};
    });
  }

  // Contact at the sides with a soft falloff below the frame.
  function shadow(dx,dy,width,height) {
    const u = Math.max(0, Math.abs(dx)-width/2+3);
    const v = Math.max(0, Math.abs(dy+14)-height/2-8);
    return .44*Math.exp(-(u*u+v*v)/324);
  }
  return {fit,arrange,shadow};
})();

if (typeof module !== 'undefined') module.exports = galleryFrames;
