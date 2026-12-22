import { Color, Quaternion, Vector3 } from 'three'
import { PackedSplats, SparkRenderer, SplatMesh } from '@sparkjsdev/spark'

// Set the landmarks in image coordinates on the same 1240-wide grid as the
// projected facades. Distances are in metres from the camera's image plane.
// [u, v, depth, radius] of the lamp cores in the photographer's print.
const lamps = [
  [45, 521, 30.05, 3], [66, 534, 31.15, 3], [158, 556, 39.65, 2.6],
  [218, 569, 48, 2.3], [265, 575, 56.95, 2.4], [289, 579, 62.35, 2.1],
  [305, 591, 66, 2], [954, 571, 64, 3], [994, 563, 56.25, 2.5],
  [1050, 552, 47.3, 2.4], [1168, 520, 34.75, 4], [1171, 479, 34.4, 5],
  [1187, 504, 32.7, 2.5]
]

// [spout U/V, impact U/V, depth, half-width in metres]. Keep these
// synchronized with waterJet() in the Pantheon geometry.
const jets = [
  [727, 614, 706, 665, 20.15, .061], [883, 612, 919, 665, 20.1, .072],
  [645, 646.5, 630, 665, 20, .018], [951, 648, 966, 665, 20, .018]
]

// Sample the warm fringes, not the clipped white lamp centres. Read only a
// tiny patch from the already-decoded image. No additional network request.
function lampSampler(image, width) {
  const fallback = new Color(1, .79, .57)
  if (!image?.naturalWidth || typeof document === 'undefined') return () => fallback
  const tile = document.createElement('canvas')
  tile.width = tile.height = 7
  const ctx = tile.getContext('2d', { willReadFrequently: true })
  if (!ctx) return () => fallback
  const scale = image.naturalWidth / width
  return (u, v, radius) => {
    const r = 2.6 * radius
    ctx.drawImage(image, (u-r)*scale, (v-r)*scale, 2*r*scale, 2*r*scale, 0, 0, 7, 7)
    const pixels = ctx.getImageData(0, 0, 7, 7).data
    let red = 0, green = 0, blue = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] < 110 || pixels[i+2] > 234) continue
      red += pixels[i]
      green += pixels[i+1]
      blue += pixels[i+2]
    }
    return red ? new Color(1, Math.min(green/red, 1), Math.min(blue/red, 1)) : fallback
  }
}

// Separate scene construction from rendering to let other walks reuse this
// without a different loader or an external .ply. This is a procedural 3D
// Gaussian layer with measured anchors, not multi-view scene reconstruction.
export function buildSplats({
  image, f = 955, cx = 544, cy = 636, width = 1240,
  lights = lamps, streams = jets
} = {}) {
  const data = new PackedSplats()
  const point = (u, v, d) => new Vector3((u-cx)*d/f, (cy-v)*d/f, -d)
  // Local coordinates preserve millimetre-scale spray in half precision.
  const origin = streams.length ? point(...streams[0].slice(2,5)) : new Vector3()
  const lampColor = lampSampler(image, width)
  const rotation = new Quaternion()
  const size = new Vector3()
  for (const [u, v, d, radius] of lights) {
    const tint = lampColor(u, v, radius)
    const r = radius * d / f
    const center = point(u, v, d).sub(origin)
    // A tight source, a broad halo and an elongated pool in the moist air.
    data.pushSplat(center, size.setScalar(.96*r), rotation, .42, new Color(1,.97,.9))
    data.pushSplat(center, size.setScalar(2.9*r), rotation, .18, tint)
    data.pushSplat(center, size.setScalar(6.8*r), rotation, .062, tint)
    center.y -= 5*r
    data.pushSplat(center, size.set(3*r,5.3*r,2.6*r), rotation, .064, tint)
  }

  let seed = 0x524f4d45
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  const drops = []
  const gravity = 9.81
  for (const [u, v, endU, endV, d, w] of streams) {
    const start = point(u, v, d).sub(origin)
    const impact = point(endU, endV, d-.07).sub(origin)
    impact.y += .019 // above the basin's photographed waterline
    const duration = Math.sqrt(2 * (start.y-impact.y) / gravity)
    const n = Math.round(2100 * w)
    for (let i = 0; i < n; ++i) {
      const bounce = i % 3 === 0
      const theta = 2 * Math.PI * random()
      const speed = bounce ? .23 + random()*.87 : w * (.4 + 2.6*random())
      const vy = bounce ? .28 + 1.34*random() : 0
      const vx = (bounce ? 0 : (impact.x-start.x)/duration) + Math.cos(theta)*speed
      const vz = (bounce ? 0 : (impact.z-start.z)/duration) + Math.sin(theta)*speed
      drops.push({
        base: bounce ? impact : start, vx, vy, vz,
        life: bounce ? 2*vy/gravity : duration,
        phase: random(), radius: (.003 + .006*random()) * (bounce ? .82 : 1),
        opacity: .16 + .44*random(),
        tint: new Color(.8 + .2*random(), .86 + .14*random(), 1)
      })
    }
    // Mist and reflected light just above the impact surface.
    data.pushSplat(impact, size.set(3*w,.05,2*w), rotation, .35, new Color(.89,.91,1))
    data.pushSplat(impact, size.set(4*w,.13,3*w), rotation, .105, new Color(.72,.79,1))
  }
  const offset = data.numSplats
  const position = new Vector3(), direction = new Vector3(), up = new Vector3(0,1,0)
  function sample(seconds) {
    let index = offset
    for (const drop of drops) {
      const { base, vx, vy, vz, life, phase, radius, opacity, tint } = drop
      const t = (seconds + phase*life) % life
      position.set(base.x + vx*t, base.y + (vy-.5*gravity*t)*t, base.z + vz*t)
      direction.set(vx, vy-gravity*t, vz)
      size.set(radius, radius + .005*direction.length(), radius)
      rotation.setFromUnitVectors(up, direction.normalize())
      const fade = Math.min(1, 9*t/life, 9*(life-t)/life)
      data.setSplat(index++, position, size, rotation, opacity*fade, tint)
    }
    data.needsUpdate = true
  }
  sample(0)
  return { data, origin, sample, moving: drops.length }
}

export async function createSplats(scene, renderer, camera, options) {
  const { data, origin, sample, moving } = buildSplats(options)
  const mesh = new SplatMesh({ packedSplats: data, editable: false, raycastable: false })
  await mesh.initialized
  mesh.position.copy(origin)
  mesh.name = 'Lamp glow and fountain spray'
  const spark = new SparkRenderer({
    renderer, enableLod: false, minSortIntervalMs: 50,
    depthTest: true, depthWrite: false
  })
  // Camera layer 29 is reserved for Spark in this lab. The second camera
  // rendering the wet street's reflection stays on Three's default layer.
  const layer = 29
  const alreadyEnabled = camera?.layers.isEnabled(layer)
  if (camera) {
    spark.layers.set(layer)
    mesh.layers.set(layer)
    camera.layers.enable(layer)
  }
  spark.renderOrder = 2
  spark.name = 'Spark · Pantheon'
  scene.add(mesh, spark)
  let disposed = false
  let previous = 0
  return {
    count: data.numSplats,
    get activeCount() { return spark.visible && !disposed ? spark.activeSplats : 0 },
    update(seconds) {
      if (disposed || !mesh.visible || !moving || Math.abs(seconds-previous) < 1/30) return
      previous = seconds
      sample(seconds)
      mesh.updateVersion()
    },
    setStrength(value) {
      if (disposed) return
      mesh.opacity = Math.max(0, Math.min(2, value))
      spark.visible = mesh.visible = mesh.opacity > 0
    },
    dispose() {
      if (disposed) return
      disposed = true
      scene.remove(mesh, spark)
      if (camera && !alreadyEnabled) camera.layers.disable(layer)
      spark.dispose()
      mesh.dispose()
    }
  }
}
