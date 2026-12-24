import * as T from 'three'
import { ball, box, canvas, cylinder, group, lathe, material, mesh, pi, plane, random, ring,
  sides, tube, vector } from './model'
import type { Point } from './model'
import type { Materials } from './materials'
import type { Animate } from './set'

export function book(parent: T.Object3D, m: Materials, at: Point, size: Point, color: string,
  title: string, yaw = 0) {
  const obj = group(parent, at, yaw)
  const [w, h, d] = size
  const binding = material(color, 0.84)
  const paper = canvas(256, 64, (ctx) => {
    const rand = random(35)
    ctx.fillStyle = '#ecd9bb'
    ctx.fillRect(0, 0, 256, 64)
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(125,92,58,${rand() * 0.22})`
      ctx.fillRect(0, rand() * 64, 256, 1)
    }
  })
  box(obj, material('#ffffff', 0.96, 0, { map: paper }), [w - 0.007, h - 0.002, d - 0.006], [0, 0, -0.0006])
  for (const s of sides) box(obj, binding, [w, 0.0025, d], [0, s * (h - 0.0025) / 2, 0], 0.0007, 1)
  box(obj, binding, [w, h, 0.01], [0, 0, d / 2 - 0.004], 0.003, 2)
  const print = canvas(512, 64, (ctx) => {
    ctx.fillStyle = '#ffebbc'
    ctx.font = 'bold 27px Georgia, serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText(title, 256, 34, 355)
    for (const x of [20, 26, 484, 490]) ctx.fillRect(x, 0, 1.8, 64)
    ctx.fillRect(48, 28, 8, 8)
  })
  plane(obj, material('#ffefbc', 0.31, 0.32, { map: print, alphaTest: 0.31 }),
    w * 0.982, h * 0.91, [0, 0, d / 2 + 0.00125])
  box(obj, m.bronze, [0.028, 0.0005, 0.01], [0, h / 2, -d * 0.332])
  return obj
}

function cupPattern() {
  const map = canvas(1024, 128, ctx => {
    ctx.fillStyle = '#ed6213'
    ctx.fillRect(0, 0, 1024, 128)
    for (let i = -1; i < 25; ++i) {
      const x = 1024 / 24 * i
      ctx.fillStyle = i % 2 ? '#ffcc7b' : '#fff0bb'
      ctx.beginPath()
      ctx.moveTo(x, 27); ctx.lineTo(x + 16, 54); ctx.lineTo(x, 79); ctx.lineTo(x - 16, 54)
      ctx.fill()
      ctx.fillStyle = '#d2460a'
      ctx.beginPath(); ctx.ellipse(x, 54, 7.2, 14, 0, 0, 2 * pi); ctx.fill()
      ctx.fillStyle = '#fff8c8'
      for (const y of [34, 75]) {
        ctx.beginPath(); ctx.arc(x + 21, y, 3.8, 0, 2 * pi); ctx.fill()
      }
    }
    for (const y of [9, 15, 93, 100]) ctx.fillRect(0, y, 1024, 2)
  })
  return material('#ffffff', 0.19, 0.05, { map })
}

function steam(parent: T.Object3D): Animate {
  const shader = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } }, depthWrite: false, transparent: true, side: T.DoubleSide,
    vertexShader: `varying vec2 steamUv;
      void main(){
        steamUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec2 steamUv;
      uniform float clock;
      void main(){
        float y = steamUv.y;
        float alpha = 0.;
        for (int i = 0; i < 3; ++i) {
          float t = clock + float(i) * 1.6;
          float p = fract(0.26 * t);
          float x = steamUv.x - 0.40 - float(i)*0.091;
          x += 0.065 * sin(y * 10. + t * 2.) + y * sin(y * 7.1 - t*1.42) * 0.18;
          x /= 0.024 + 0.099*y;
          alpha += exp(-x*x - 56.*pow(abs(y-p),2.)) * sin(p*3.14159) * (1.-y);
        }
        gl_FragColor = vec4(1., 0.95, 0.9, alpha * 0.27);
      }`,
  })
  const mist = plane(parent, shader, 0.145, 0.205, [0, 0.201, 0])
  mist.userData.steam = true
  mist.renderOrder = 3
  return (time) => { shader.uniforms.clock.value = time }
}

export function cup(parent: T.Object3D, m: Materials, at: Point, black = false) {
  const obj = group(parent, at, black ? -0.23 : 0.15)
  const glaze = black ? material('#151312', 0.18) : m.glaze
  const plate = lathe(obj, glaze, [[0, 0.001], [0.044, 0.001], [0.051, 0.004], [0.089, 0.013],
    [0.094, 0.017], [0.096, 0.02], [0.095, 0.021], [0.091, 0.021], [0.069, 0.014], [0.049, 0.01], [0, 0.01]])
  plate.scale.z = 1.005
  ring(obj, black ? m.brass : m.cream, 0.093, 0.0017, [0, 0.02, 0])
  ring(obj, m.brass, 0.069, 0.0006, [0, 0.014, 0])
  lathe(obj, black ? glaze : cupPattern(), [[0, 0.009], [0.031, 0.009], [0.035, 0.012],
    [0.035, 0.018], [0.044, 0.024], [0.052, 0.036], [0.059, 0.055], [0.062, 0.073],
    [0.063, 0.091], [0.064, 0.094], [0.063, 0.096]], [0, 0, 0], 48)
  lathe(obj, m.porcelain, [[0.063, 0.096], [0.0608, 0.096], [0.059, 0.094],
    [0.058, 0.073], [0.052, 0.058], [0, 0.042]], [0, 0, 0], 48)
  ring(obj, m.brass, 0.063, 0.0009, [0, 0.0955, 0], 48)
  const drink = material(black ? '#27120c' : '#782a07', 0.09, 0.02)
  cylinder(obj, drink, 0.0585, 0.003, [0, 0.078, 0], 0.0585, 44)
  const dir = black ? 1 : -1
  tube(obj, glaze, [[0.061 * dir, 0.078, 0], [0.082 * dir, 0.085, 0], [0.092 * dir, 0.075, 0],
    [0.09 * dir, 0.058, 0], [0.079 * dir, 0.045, 0], [0.05 * dir, 0.032, 0]], 0.0049, 32)
  return steam(obj)
}

export function teapot(parent: T.Object3D, m: Materials, at: Point) {
  const obj = group(parent, at, 0.1)
  const glaze = m.glaze
  lathe(obj, glaze, [[0, 0], [0.046, 0], [0.051, 0.004], [0.051, 0.01], [0.066, 0.015],
    [0.082, 0.027], [0.091, 0.043], [0.096, 0.061], [0.097, 0.08], [0.094, 0.095],
    [0.088, 0.11], [0.077, 0.122], [0.062, 0.13], [0.05, 0.132], [0.048, 0.135], [0, 0.134]], [0, 0, 0], 56)
  ring(obj, material('#823214', 0.37), 0.048, 0.0024, [0, 0.133, 0])
  lathe(obj, glaze, [[0.051, 0.133], [0.052, 0.136], [0.042, 0.14], [0.017, 0.143],
    [0.008, 0.145], [0.007, 0.15], [0.011, 0.156], [0.008, 0.163], [0, 0.164]])
  const path = new T.CatmullRomCurve3([[ -0.063, 0.04, 0], [-0.096, 0.059, 0], [-0.115, 0.102, 0],
    [-0.128, 0.13, 0], [-0.143, 0.142, 0]].map(a => vector(a as Point)))
  const spout = new T.TubeGeometry(path, 24, 1, 18)
  const p = spout.attributes.position
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, center = path.getPointAt(t)
    const radius = 0.01 + 0.026 * (1 - t) ** 2.5 + 0.004 * t ** 12
    for (let j = 0; j <= 18; j++) {
      const k = 19 * i + j
      const v = new T.Vector3().fromBufferAttribute(p, k).sub(center).multiplyScalar(radius).add(center)
      p.setXYZ(k, v.x, v.y, v.z)
    }
  }
  spout.computeVertexNormals()
  mesh(obj, spout, glaze)
  const tip = group(obj, path.getPointAt(1).toArray())
  tip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), path.getTangentAt(1))
  cylinder(tip, m.darkWood, 0.012, 0.001, [0, -0.001, 0])
  ring(tip, glaze, 0.0126, 0.0015, [0, 0, 0])
  tube(obj, glaze, [[0.071, 0.107, 0], [0.102, 0.135, 0], [0.124, 0.137, 0], [0.14, 0.121, 0],
    [0.137, 0.089, 0], [0.119, 0.059, 0], [0.078, 0.032, 0]], 0.008, 32, 12)
  for (let i = 0; i < 28; i++) {
    const a = pi * i / 14
    ball(obj, glaze, 0.004, [Math.cos(a) * 0.094, 0.077, Math.sin(a) * 0.094], 8).scale.y = 1.44
  }
}