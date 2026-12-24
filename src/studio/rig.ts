import * as T from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import type { Materials } from './materials'
import type { Animate } from './set'
import type { Point } from './model'
import { add, ball, box, canvas, cylinder, group, halo, material, mesh, pi, plane,
  ring, rod, sides, tau, tube, vector } from './model'
import { softboxes } from './shadows'

function gridCloth(circle: boolean) {
  const h = circle ? 768 : 320
  const tex = canvas(768, h, ctx => {
    const gradient = ctx.createRadialGradient(384, h / 2, 75, 384, h / 2, 380)
    gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(1, '#ddd5c0')
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 768, h)
    ctx.strokeStyle = circle ? '#282117' : '#201d1c'
    ctx.lineWidth = circle ? 4.9 : 5
    if (circle) {
      const r = 22.5
      for (let j = 0; j < 23; ++j) for (let i = 0; i < 27; ++i) {
        const x = 1.5 * i * r, y = (j + (i % 2) / 2) * Math.sqrt(3) * r
        ctx.beginPath()
        for (let k = 0; k <= 3; ++k) ctx.lineTo(x + Math.cos(k * pi / 3) * r, y + Math.sin(k * pi / 3) * r)
        ctx.stroke()
      }
    } else {
      for (let i = 0; i < 24; ++i) for (let j = 0; j < 10; j++) ctx.strokeRect(i * 32, j * 32, 32, 32)
    }
  })
  return material('#191715', 0.9, 0, { emissive: '#ffe2b8', emissiveMap: tex })
}

function boom(parent: T.Object3D, m: Materials, s: number, mounting: Point) {
  const x = 3.348 * s, z = -0.851
  const stand = group(parent, [x, 0, z])
  for (let i = 0; i < 3; i++) {
    const foot: Point = [0.46 * Math.cos(tau * i / 3), 0.02, 0.46 * Math.sin(tau * i / 3)]
    rod(stand, m.charcoal, [0, 0.41, 0], foot, 0.017)
    rod(stand, m.black, [0, 0.116, 0], [foot[0] * 0.664, 0.14, foot[2] * 0.664], 0.01)
    cylinder(stand, m.rubber, 0.022, 0.038, foot)
  }
  cylinder(stand, m.charcoal, 0.024, 1.394, [0, 0.786, 0])
  cylinder(stand, m.black, 0.018, 1.318, [0, 2.134, 0])
  for (const y of [0.122, 0.427, 1.462, 2.204, 2.766]) {
    cylinder(stand, m.black, 0.036, 0.072, [0, y, 0])
    ring(stand, m.chrome, 0.034, 0.003, [0, y + 0.028, 0])
    rod(stand, m.chrome, [0, y, 0], [s * 0.055, y, 0.038], 0.006)
    ball(stand, m.charcoal, 0.017, [s * 0.055, y, 0.038], 10).scale.y = 1.5
  }
  stand.traverse(obj => { obj.userData.grounded = true })
  const pivot = vector([x, 2.774, z])
  const at = (v: number) => pivot.clone().lerp(vector(mounting), v).toArray()
  rod(parent, m.charcoal, mounting, at(-0.48), 0.019, 0.022, 14)
  rod(parent, m.black, at(-0.48), at(-0.325), 0.074, 0.074, 18)
  rod(parent, m.chrome, at(-0.355), at(-0.346), 0.075)
  cylinder(stand, m.black, 0.067, 0.08, [0, 2.775, 0], 0.067).rotation.x = pi / 2
  for (const a of [0.18, 0.56, 0.88]) {
    rod(parent, m.black, at(a - 0.023), at(a + 0.023), 0.031)
    rod(parent, m.chrome, at(a + 0.026), at(a + 0.031), 0.025)
  }
  const sag = (v: number, d: number): Point => {
    const [a, b, c] = at(v)
    return [a, b - d, c + 0.03]
  }
  tube(parent, m.rubber, [mounting, sag(0.747, 0.223), sag(0.56, 0.02), sag(0.26, 0.122),
    sag(0.054, 0.026), [x - s * 0.06, 2.53, z], [x - s * 0.018, 1.733, z],
    [x + s * 0.08, 0.51, z - 0.02], [x + s * 0.116, 0.043, z + 0.012], [x + s * 0.175, 0.009, z + 0.055],
    [x + s * 0.241, 0.007, z + 0.106], [x + s * 0.69, 0.007, z + 0.311],
    [x + s * 1.13, 0.007, z + 0.185], [x + s * 3.01, 0.006, z + 0.231]], 0.006, 100)
}

function softbox(rig: T.Group, m: Materials, at: Point) {
  const s = Math.sign(at[0])
  const fixture = group(rig, at)
  const target: Point = [s * 0.26, 0.476, 0.303]
  fixture.lookAt(...target)
  const cloth = material('#17181b', 0.89, 0.13, { side: T.DoubleSide })
  const disc = gridCloth(true)
  mesh(fixture, new T.CircleGeometry(0.427, 56), disc).userData.control = 'studio'
  const barrel = (mat: T.Material, r: number, top: number, z: number, depth: number, open = false) => {
    cylinder(fixture, mat, r, depth, [0, 0, z], top, 16, open).rotation.x = pi / 2
  }
  barrel(m.charcoal, 0.082, 0.084, -0.478, 0.2)
  barrel(m.black, 0.126, 0.163, -0.384, 0.141)
  barrel(cloth, 0.178, 0.447, -0.239, 0.289, true)
  barrel(cloth, 0.447, 0.448, -0.023, 0.151, true)
  for (const [r, z] of [[0.441, 0.052], [0.441, -0.093], [0.178, -0.378]]) {
    ring(fixture, m.rubber, r, 0.012, [0, 0, z], 16).rotation.x = 0
  }
  for (let i = 0; i < 16; ++i) {
    const x = Math.cos(tau * i / 16), y = Math.sin(tau * i / 16)
    rod(fixture, m.charcoal, [x * 0.447, y * 0.447, -0.095], [x * 0.18, y * 0.18, -0.38], 0.0046)
    rod(fixture, m.black, [x * 0.447, y * 0.447, 0.05], [x * 0.447, y * 0.447, -0.095], 0.0046)
  }
  for (const side of sides) cylinder(fixture, m.black, 0.061, 0.041, [0.102 * side, 0, -0.478]).rotation.z = pi / 2
  const mount = fixture.localToWorld(new T.Vector3(0, 0, -0.469))
  boom(rig, m, s, mount.toArray())
  const glow = halo(rig, '#fff4ce', 1.61, [at[0], at[1] - 0.065, at[2] + 0.45], 0.19)
  const spot = add(rig, new T.SpotLight('#FFE2B8', 1, 8, 0.947, 0.86, 2), at)
  spot.target = group(rig, target)
  spot.shadow.mapSize.set(1024, 1024)
  spot.shadow.camera.near = 0.15
  spot.shadow.radius = 5
  spot.shadow.normalBias = 0.003
  return (amount: number) => {
    spot.intensity = (s < 0 ? 14.2 : 18.6) * amount
    disc.emissiveIntensity = 1.33 * amount
    glow.material.opacity = 0.19 * amount
  }
}

function panel(rig: T.Group, m: Materials) {
  const panel = group(rig, [0, 3.015, -1.225])
  panel.rotation.x = 0.798
  box(panel, m.black, [1.123, 0.5, 0.135], [0, 0, 0], 0.024)
  const diffuser = gridCloth(false)
  plane(panel, diffuser, 1.032, 0.424, [0, 0, 0.068]).userData.control = 'studio'
  for (const s of sides) {
    const x = 0.587 * s
    box(panel, m.charcoal, [0.049, 0.443, 0.056], [x, 0.194, 0], 0.007)
    cylinder(panel, m.black, 0.054, 0.084, [x, 0, 0]).rotation.z = pi / 2
    rod(rig, m.black, [x, 3, -1.259], [x, 3.475, -1.474], 0.017)
  }
  rod(rig, m.charcoal, [0.605, 3.42, -1.456], [-0.605, 3.42, -1.456], 0.022)
  tube(rig, m.black, [[0.317, 3.098, -1.343], [0.641, 3.243, -1.362], [0.75, 3.541, -1.507],
    [1.3, 3.55, -1.418], [1.6, 3.507, -1.44]], 0.009)
  const fill = add(rig, new T.RectAreaLight('#ffebd6', 8, 1.04, 0.432), [0, 2.98, -1.181])
  fill.lookAt(0, 0.585, 0.199)
  return (amount: number) => {
    diffuser.emissiveIntensity = 1.8 * amount
    fill.intensity = 9.2 * amount
  }
}

function truss(rig: T.Group, m: Materials, length: number, at: Point, angle: number) {
  const obj = group(rig, at, angle)
  const l = length / 2, r = 0.095
  for (const s of sides) {
    const z = r * s
    for (const y of [-r, r]) rod(obj, m.charcoal, [-l, y, z], [l, y, z], 0.022)
    const count = Math.ceil(length / 0.245)
    for (let i = 0; i < count; i++) {
      const x1 = i * length / count - l, x2 = (i + 1) * length / count - l
      const h = i % 2 ? -r : r
      rod(obj, m.charcoal, [x1, h, z], [x2, -h, z], 0.0095, 0.0095, 6)
      if (i % 2 === 0) rod(obj, m.charcoal, [x1, z, r], [x1, z, -r], 0.011, 0.011, 6)
    }
  }
}

function ceiling(rig: T.Group, m: Materials) {
  for (const z of [-1.36, 0.85, 2.94, 4.9]) truss(rig, m, 10.4, [0, 3.584, z], 0)
  for (const x of [-4.62, -1.37, 1.37, 4.62]) truss(rig, m, 6.67, [x, 3.612, 1.683], -pi / 2)
  for (let i = 0; i < 10; ++i) {
    const z = -1.576 + i * 0.714
    rod(rig, m.black, [-5.5, 3.75, z], [5.5, 3.75, z], 0.026)
    for (const x of [-3.245, 3.245]) {
      rod(rig, m.charcoal, [x, 3.68, z], [x, 3.985, z], 0.009)
    }
  }
  for (const x of [-2.3, 0.68, 3.3]) {
    tube(rig, m.black, [[x, 3.571, -1.383], [x, 3.331, -0.446], [x, 3.541, 0.85],
      [x - 0.05, 3.27, 2.3], [x, 3.56, 3.046]], 0.009)
  }
}

export function lighting(scene: T.Scene, m: Materials): Animate {
  RectAreaLightUniformsLib.init()
  const rig = group(scene)
  ceiling(rig, m)
  const setPower = softboxes.map(at => softbox(rig, m, at))
  setPower.push(panel(rig, m))
  rig.traverse(obj => {
    obj.castShadow = Boolean(obj.userData.grounded)
    obj.receiveShadow = false
  })
  const ambient = add(scene, new T.HemisphereLight('#e0edf8', '#c0825b', 0.6))
  const bounce = add(scene, new T.DirectionalLight('#ffe6cd', 1), [3.71, 4.03, 4.35])
  const sunlight = add(scene, new T.DirectionalLight('#ffad62', 0.78), [0.67, 1, -2.2])
  return (_, { studio, daylight }) => {
    setPower.forEach(fn => fn(studio))
    ambient.intensity = 0.148 + 0.237 * studio + 0.163 * daylight
    bounce.intensity = studio * 1.22
    sunlight.intensity = daylight * 0.44
    scene.environmentIntensity = 0.035 + studio * 0.282 + daylight * 0.085
  }
}

// Low-resolution HDR reflection cards pick up on the brass, glass and glazed china.
export function reflections() {
  const w = 256, h = 128, data = new Float32Array(w * h * 4)
  for (let i = 0; i < w * h; ++i) {
    const u = i % w / w, v = Math.floor(i / w) / h
    let c = v < 0.462 ? [0.146, 0.079, 0.046] : [0.112, 0.115, 0.115]
    if (Math.abs(u - 0.25) < 0.132 && v > 0.49 && v < 0.72) c = [1.97, 0.53, 0.095]
    if (Math.abs(u - 0.639) < 0.048 && v > 0.564 && v < 0.828) c = [5.6, 4.68, 3.82]
    if (Math.abs(u - 0.928) < 0.024 && v > 0.49 && v < 0.741) c = [4.7, 3.43, 2.28]
    if (v > 0.912) c = [1.6, 1.19, 0.97]
    data.set([...c, 1], i * 4)
  }
  const hdr = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType)
  hdr.mapping = T.EquirectangularReflectionMapping
  hdr.needsUpdate = true
  return hdr
}