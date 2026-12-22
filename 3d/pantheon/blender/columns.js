// One draw for the portico. The walk can retain its JS lathe as a fallback.
export function decodeColumns(T, buffer, lens = {f:955, cx:544, cy:636}) {
  const header = new DataView(buffer)
  const n = header.getUint32(4, true), count = header.getUint32(8, true)
  if (header.getUint32(0) !== 0x50434c31 || !n || n > 65535 || !count || count % 3 ||
      buffer.byteLength !== 24 + n*24 + count*2) throw Error('Invalid Blender columns')
  for (const [i,key] of ['f','cx','cy'].entries()) {
    if (Math.fround(lens[key]) !== header.getFloat32(12+i*4,true))
      throw Error('Camera changed. Regenerate the columns in Blender.')
  }
  const data = new Float32Array(buffer,24,n*6)
  const indices = new Uint16Array(buffer,24+n*24,count)
  if (!data.every(Number.isFinite) || indices.some(i => i >= n)) throw Error('Damaged Blender mesh')
  const position = new Float32Array(n*3), uvq = new Float32Array(n*3), light = new Float32Array(n*3)
  for (let i = 0; i < n; i++) {
    const j = 3*i
    position[j] = data[i]
    position[j+1] = data[n+i]
    position[j+2] = data[2*n+i]
    uvq[j] = data[3*n+i]
    uvq[j+1] = data[4*n+i]
    uvq[j+2] = -position[j+2]
    light[j] = light[j+1] = light[j+2] = data[5*n+i]
  }
  const mesh = new T.BufferGeometry()
  for (const [key,values] of Object.entries({position,uvq,light}))
    mesh.setAttribute(key,new T.BufferAttribute(values,3))
  mesh.setIndex(new T.BufferAttribute(indices,1))
  mesh.computeBoundingSphere()
  mesh.boundingSphere.radius += .05
  return mesh
}

export async function loadColumns(T,scene,facadeMaterial,lens) {
  const res = await fetch(new URL('./columns.bin',import.meta.url))
  if (!res.ok) throw Error('Blender columns HTTP '+res.status)
  const buffer = await new Response(res.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
  const mesh = new T.Mesh(decodeColumns(T,buffer,lens),facadeMaterial('portico'))
  mesh.name = 'Blender • Pantheon colonnade'
  scene.add(mesh)
  return mesh
}
