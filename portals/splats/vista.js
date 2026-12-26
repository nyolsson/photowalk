// This walk uses an eye-relative Y axis. A positive survey depth
// points toward the photograph, so negate it exactly once for Three.js.
function garden(add, eye, seed) {
  const rand = () => (seed = (Math.imul(1664525,seed)+1013904223) >>> 0) / 4294967296
  const put = (x,h,d,s,c,a) => add([x,h-eye,-d],s,c,a)
  // Small, translucent florets rooted in the existing clumps. A soft green
  // calyx joins each flower head to the leaves, even on the sparse phone mesh.
  function flowers(x,d,base,radius,height,petal,n) {
    for (let j=0; j<n; j++) {
      const a = j*2.399963 + rand()*.42, t = Math.sqrt(rand())
      const u = Math.sin(a)*radius*t, v = Math.cos(a)*radius*t
      const y = height*(.71+.22*rand())*(1-.31*t)
      const r = Math.min(.025,radius*.134)*(.73+rand()*.51)
      put(x+u*.89,base+y*.78,d+v*.89,[r*1.16,y*.17,r],[.18,.28,.088],.55)
      const tone = .72+.27*rand()
      for (let k=0; k<5; k++) {
        const angle=a+k*1.256637, dx=Math.cos(angle), dz=Math.sin(angle)
        const tint=petal.map(c=>Math.min(1,c*(tone+.16*dx)))
        put(x+u+r*dx,base+y+r*(.32*rand()-.19*dz),d+v+r*dz,
          [r*.66,r*.45,r*.65],tint,.84)
      }
      put(x+u,base+y+r*.33,d+v,[r*.49,r*.42,r*.49],[1,.72,.22],.91)
    }
  }
  return {rand, flowers}
}

const rose=[.98,.36,.55], ruby=[.92,.076,.19], gold=[1,.59,.087], ivory=[.99,.93,.84]

export default {
  'around-the-bend'(add, THREE) {
    const {rand,flowers}=garden(add,2.48,1754)
    // Reproject the garden.js pot feet on the original 1180-wide print.
    const ground=(u,v)=>[(u-590)*2.48/(v-423),814*2.48/(v-423)]
    for (const [u,v,r,h,color] of [[555,628,.215,.363,rose],[331,800,.303,.442,gold],
      [353,592,.135,.247,ruby],[496,558,.157,.271,rose],[512,558,.129,.271,rose]]) {
      const [x,d]=ground(u,v)
      flowers(x,d,h*.787,r*1.02,h*.91,color,13)
    }
    for (const [u,v,w,color] of [[467,558,.851,gold],[597,559,.91,ruby],
      [732,561,.847,ivory],[774,562,.472,rose]]) {
      const [x,d]=ground(u,v)
      for (const shift of [-1,0,1])
        flowers(x+shift*w/3,d,.278+(x>2?.082:0),Math.min(.19,w*.238),.345,color,8)
    }
    // Looking back, the coast and first ridge are separated by blue air
    // behind the upper pines. All these splats are beyond the terrace.
    for(let i=0;i<32;i++) {
      const x=-36+2.4*i
      add([x,3+1.2*Math.cos(.13*x)+rand(),33+rand()*6],
        [3.2+rand()*2.4,1.1+rand()*1.4,2.8],[.65,.79,.85],.024+.022*rand())
    }
  }
}
