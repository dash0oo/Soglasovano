import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Point = [number, number, number]
export const pi = Math.PI
export const tau = pi * 2
export const up = new T.Vector3(0, 1, 0)
export const vector = (p: Point) => new T.Vector3(...p)
export const sides = [-1, 1]

export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function add<A extends T.Object3D>(parent: T.Object3D, child: A, at: Point = [0, 0, 0]) {
  child.position.set(...at)
  parent.add(child)
  return child
}

export function group(parent: T.Object3D, at?: Point, angle = 0) {
  const g = add(parent, new T.Group(), at)
  g.rotation.y = angle
  return g
}

export const material = (color: T.ColorRepresentation, roughness = 0.6, metalness = 0,
  options?: T.MeshStandardMaterialParameters) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...options })

export const unlit = (color: T.ColorRepresentation, options?: T.MeshBasicMaterialParameters) =>
  new T.MeshBasicMaterial({ color, toneMapped: false, ...options })

export function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, at?: Point) {
  const obj = add(parent, new T.Mesh(geo, mat), at)
  obj.castShadow = obj.receiveShadow = mat instanceof T.MeshStandardMaterial
  return obj
}

export function box(parent: T.Object3D, mat: T.Material, size: Point, at: Point, bevel = 0, segments = 2) {
  const geo = bevel ? new RoundedBoxGeometry(...size, segments, bevel) : new T.BoxGeometry(...size)
  return mesh(parent, geo, mat, at)
}

export function plane(parent: T.Object3D, mat: T.Material, w: number, h: number, at: Point, texels = 0) {
  const obj = mesh(parent, new T.PlaneGeometry(w, h), mat, at)
  if (texels) obj.userData.surface = [Math.ceil(w * texels), Math.ceil(h * texels)]
  return obj
}

export function horizontal(parent: T.Object3D, mat: T.Material, w: number, d: number, at: Point, texels = 0) {
  const obj = plane(parent, mat, w, d, at, texels)
  obj.rotation.x = -pi / 2
  return obj
}

export function cylinder(parent: T.Object3D, mat: T.Material, radius: number, height: number,
  at: Point, top = radius, segments = 24, open = false) {
  return mesh(parent, new T.CylinderGeometry(top, radius, height, segments, 1, open), mat, at)
}

export function ball(parent: T.Object3D, mat: T.Material, radius: number, at: Point, detail = 20) {
  return mesh(parent, new T.SphereGeometry(radius, detail, Math.max(5, detail / 2)), mat, at)
}

export function ring(parent: T.Object3D, mat: T.Material, radius: number, tube: number, at: Point, segs = 40) {
  const obj = mesh(parent, new T.TorusGeometry(radius, tube, 8, segs), mat, at)
  obj.rotation.x = pi / 2
  return obj
}

export function between(parent: T.Object3D, a: Point, b: Point) {
  const start = vector(a), end = vector(b)
  const mid = start.clone().lerp(end, 0.5)
  const axis = end.sub(start)
  const length = axis.length()
  const holder = group(parent, mid.toArray())
  holder.quaternion.setFromUnitVectors(up, axis.normalize())
  return { holder, length }
}

export function rod(parent: T.Object3D, mat: T.Material, a: Point, b: Point, radius: number,
  top = radius, segments = 10) {
  const { holder, length } = between(parent, a, b)
  return cylinder(holder, mat, radius, length, [0, 0, 0], top, segments)
}

export function beam(parent: T.Object3D, mat: T.Material, a: Point, b: Point,
  w: number, d: number, bevel = 0.004, taper = 1) {
  const { holder, length } = between(parent, a, b)
  const obj = box(holder, mat, [w, length, d], [0, 0, 0], bevel)
  if (taper !== 1) {
    const p = obj.geometry.attributes.position
    for (let i = 0; i < p.count; ++i) {
      const s = 1 + (taper - 1) * (0.5 - p.getY(i) / length)
      p.setXYZ(i, p.getX(i) * s, p.getY(i), p.getZ(i) * s)
    }
  }
  return obj
}

export function tube(parent: T.Object3D, mat: T.Material, points: Point[], radius: number,
  steps = points.length * 4, radial = 8, closed = false) {
  const curve = new T.CatmullRomCurve3(points.map(vector), closed)
  return mesh(parent, new T.TubeGeometry(curve, steps, radius, radial, closed), mat)
}

export function lathe(parent: T.Object3D, mat: T.Material, shape: [number, number][],
  at: Point = [0, 0, 0], segments = 36) {
  return mesh(parent, new T.LatheGeometry(shape.map(([x, y]) => new T.Vector2(x, y)), segments), mat, at)
}

export function grid(nx: number, ny: number, point: (u: number, v: number) => Point) {
  const geo = new T.PlaneGeometry(1, 1, nx, ny)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; ++i) position.setXYZ(i, ...point(uv.getX(i), uv.getY(i)))
  geo.computeVertexNormals()
  return geo
}

export function canvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const surface = document.createElement('canvas')
  surface.width = w
  surface.height = h
  draw(surface.getContext('2d')!)
  const tex = new T.CanvasTexture(surface)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function halo(parent: T.Object3D, color: T.ColorRepresentation, size: number, at: Point, opacity: number) {
  const map = canvas(128, 128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const p of [0, 0.09, 0.19, 0.32, 0.46, 0.65, 0.8, 1]) {
      grad.addColorStop(p, `rgba(255,255,255,${(1 - p) ** 3.1})`)
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
  })
  const mat = new T.SpriteMaterial({ color, map, opacity, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, toneMapped: false })
  const sprite = add(parent, new T.Sprite(mat), at)
  sprite.scale.setScalar(size)
  sprite.renderOrder = 5
  return sprite
}