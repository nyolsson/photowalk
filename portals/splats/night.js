// Add atmospheric detail in the same metres as the walk geometry.
// The walk's camera is the origin. Depth runs along negative Z.
export default {
  'spanish-steps'(add, THREE) {
    // Piazza di Spagna. Extend the warm spill from the existing photographed
    // lamp heads into the cool air below the lanterns. Leave the glass intact.
    const lantern = (u, v, d, size) => {
      const x = (u - 1050) * d / 1410, y = (864 - v) * d / 1410
      const amber = [1, .68, .36]
      add([x,y,-d+.38], [size,.92*size,size], [1,.84,.59], .17)
      add([x,y-.16,-d+.42], [2.6*size,2.1*size,2.6*size], amber, .085)
      add([x,y-2.8*size,-d+.45], [1.8*size,3*size,1.8*size], amber, .073)
    }
    for (const [u,v,d] of [
      [1044,637,39],[1081,596,43],[1097,589,43],[1111,608,43],
      [1188,592,42],[1248,629,39],[1351,526,49],[1502,563,40],
      [1528,508,50],[1602,592,43],[1645,553,43],[1734,524,46]
    ]) lantern(u,v,d,.37)
    lantern(797,686,26.38,.33)
    lantern(1935,589,26.17,.33)
    lantern(424,457,21,.36)

    // Barcaccia's pool axes are rotated 0.132 radians. The jets already
    // animate. Keep the fine white spray at their actual impact footprints.
    const c = Math.cos(.132), s = Math.sin(.132)
    const water = (a,b,h) => [-1.91+a*c-b*s, h-1.54, -(9.83+b*c+a*s)]
    function splash(a,b,h,r) {
      add(water(a,b,h+.018), [r,.032,r], [.89,.88,.84], .38)
      add(water(a,b,h+.055), [1.45*r,.075,1.45*r], [.82,.85,.91], .125)
      for (let i=0; i<17; ++i) {
        const theta = i*2.39996 + a
        const reach = r*(.32+.99*((i*7)%17)/17)
        const height = .016+.065*((i*11)%17)/17
        const k = .004+.005*((i*5)%17)/17
        add(water(a+Math.cos(theta)*reach,b+Math.sin(theta)*reach,h+height),
            [k,k*1.67,k], [.99,.96,.89], .38)
      }
    }
    for (const side of [-1,1]) {
      for (const lip of [-1,1]) {
        splash(side*5.013,lip*.52,.045,.125)
        splash(side*2.33,lip*.574,.171,.069)
      }
      splash(side*2.813,0,.171,.115)
      splash(side*1.21,0,.171,.088)
    }
    splash(0,0,.735,.12)
  },

  'split-decision'(add, THREE) {
    // Orvieto is a daylight scene. Follow the sloping, sunlit openings in
    // streets.js, then soften the join at each distant photographic vista.
    const grade = (d,up) => -.088*Math.min(d,13.55)
      + (up?.09:-.162)*Math.max(0,d-13.55) - (up?.054:0)*Math.max(0,d-35)
    const air = (x,d,h,up) => [x,grade(d,up)+h-1.65,-d]
    const gold = [1,.88,.68], blue = [.77,.84,.91]
    // Early sun hits the upper right lane through the gap in the eaves.
    // Height and depth vary together so the light recedes into the arch.
    for (const [x,d,h,r] of [
      [.68,12.72,.55,.54],[1.18,13.24,1.22,.69],
      [1.67,13.83,2.02,.86],[2.15,14.56,2.89,.98],
      [2.56,15.17,3.97,1.08],[2.94,15.74,5.19,1.17]
    ]) add(air(x,d,h,true), [r,r*1.35,r*.95], gold,.048)

    // Warm reflected light above exposed paving on either side of the fork.
    for (const [x,d,up,r] of [
      [-2.12,16.9,false,.87],[-3.52,26.85,false,1.12],
      [-4.72,36.88,false,1.03],[2.79,18.22,true,1.36],
      [5.02,26.02,true,.86],[6.92,32.4,true,.99]
    ]) {
      add(air(x,d,.36,up), [r,.62,1.42*r], gold,.074)
      add(air(x,d,1.17,up), [.92*r,1.08,1.18*r], [.98,.86,.75],.043)
    }
    // Atmospheric perspective along the declining lane, ascending lane and
    // return view. Keep the centres ahead of each textured street end.
    for (const [x,d,up] of [
      [-6.87,46.2,false],[-7.77,52.4,false],
      [9.63,48.5,true],[11.48,57.78,true],[.12,-30.25,false]
    ]) {
      add(air(x,d,2.08,up), [1.73,2.14,2.07], blue,.103)
      add(air(x,d,5.04,up), [2.22,2.85,2.91], [.88,.91,.92],.064)
    }
  }
}
