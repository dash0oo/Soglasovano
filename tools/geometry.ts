import * as T from 'three'
import { createSet } from '../src/studio/set'
import { shadowLayout, softboxes } from '../src/studio/shadows'

// Run in a browser to share the same deterministic modeling code and transforms as the viewer.
export async function exportGeometry() {
  const { scene } = await createSet()
  const { solids, shapes, surfaces, width, height, vertexCount } = shadowLayout(scene)
  const p = new T.Vector3(), n = new T.Vector3(), basis = new T.Matrix3()
  let triangles = 0
  for (const mesh of solids) {
    const geo = mesh.geometry
    triangles += (geo.index?.count ?? geo.attributes.position.count) / 3 *
      (mesh instanceof T.InstancedMesh ? mesh.count : 1)
  }
  const data = new Float32Array(11 + vertexCount * 6 + surfaces.length * 13 + triangles * 9)
  data.set([width, height, vertexCount, surfaces.length, triangles, ...softboxes.flat()])
  let offset = 11
  function write(v: T.Vector3) {
    v.toArray(data, offset)
    offset += 3
  }
  for (const mesh of shapes) {
    const { position, normal } = mesh.geometry.attributes
    basis.getNormalMatrix(mesh.matrixWorld)
    for (let i = 0; i < position.count; i++) {
      write(p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
      write(n.fromBufferAttribute(normal, i).applyNormalMatrix(basis))
    }
  }
  for (const { obj, x, y, w, h } of surfaces) {
    data.set([x, y, w, h], offset)
    offset += 4
    const vertex = (i: number) => new T.Vector3().fromBufferAttribute(obj.geometry.attributes.position, i)
      .applyMatrix4(obj.matrixWorld)
    const origin = vertex(2)
    write(origin)
    write(vertex(3).sub(origin))
    write(vertex(0).sub(origin))
  }
  const transform = new T.Matrix4()
  for (const mesh of solids) {
    const { index, attributes: { position } } = mesh.geometry
    const count = mesh instanceof T.InstancedMesh ? mesh.count : 1
    for (let i = 0; i < count; ++i) {
      if (mesh instanceof T.InstancedMesh) {
        mesh.getMatrixAt(i, transform)
        transform.premultiply(mesh.matrixWorld)
      } else transform.copy(mesh.matrixWorld)
      for (let j = 0; j < (index?.count ?? position.count); j++) {
        write(p.fromBufferAttribute(position, index ? index.getX(j) : j).applyMatrix4(transform))
      }
    }
  }
  await fetch('/geometry', { method: 'POST', body: data })
  return { width, height, triangles, vertexCount }
}