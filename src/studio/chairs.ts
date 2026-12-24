import * as T from 'three'
import type { Materials } from './materials'
import { ball, beam, box, cylinder, grid, group, material, mesh, pi, random, rod, sides, tau,
  tube, vector } from './model'
import type { Point } from './model'
import { rugHeight } from './room'

// A rounded rectangular upholstery pattern, parameterized around the welt rather than
// around a sphere, so that the piping can follow the exact same profile as the fabric.
function outline(t: number, exponent: number) {
  const n = t * 4
  const edge = Math.floor(n) % 4
  const v = (n - Math.floor(n)) * 2 - 1
  const k = Math.pow(1 + Math.pow(Math.abs(v), exponent), -1 / exponent)
  return [[1, v], [-v, 1], [-1, -v], [v, -1]][edge].map(a => k * a)
}

function wrinkles(x: number, y: number) {
  const d = Math.max(0, 1 - Math.abs(y))
  const t = x * 13 + 4 * d + 1.2 * Math.cos(12 * x) + 2 * y
  return Math.exp(-d * 6) * (Math.sin(t * 3) * 0.32 + Math.sin(t * 4.74 + 0.58) * 0.28 +
    Math.sin(t * 1.12 - d) * 0.55)
}

function upholstery(parent: T.Object3D, fabric: T.MeshStandardMaterial, size: Point,
  at: Point, tilt: number, seat: boolean) {
  const pad = group(parent, at)
  pad.rotation.x = tilt
  const [a, b, c] = size.map(n => n / 2)
  const layers: [number, number][] = [[1.002, 0], [1.004, 0.26], [0.999, 0.46], [0.994, 0.565],
    [0.984, 0.67], [0.971, 0.744], [0.952, 0.812], [0.927, 0.854], [0.895, 0.887]]
  for (let i = 1; i <= 18; i++) {
    const r = 0.895 * (1 - i / 18)
    layers.push([r, 1 - r * r * 0.128 + (seat ? -0.065 : 0.045) * Math.exp(-8 * r * r)])
  }
  const steps = layers.length - 1
  function point(u: number, v: number): Point {
    const [r, h] = layers[Math.round(Math.abs(2 * v - 1) * steps)]
    const [ox, oy] = outline(u, seat ? 8.6 : 10.8)
    const x = ox * r, y = oy * r
    const rumple = wrinkles(y, x) + wrinkles(x, y)
    const seam = Math.sin(y * 4.7 + x * 8.4) * 0.0032 + Math.sin(y * 17 - x * 15) * 0.001
    const slope = seat ? 0 : 0.022 * (x * x - 0.6) + 0.003 * Math.cos(7 * y + x)
    return [a * x * (1 + seam + (seat ? -0.025 : 0.012) * y), b * y * (1 + 1.6 * seam),
      slope + Math.sign(v - 0.5) * (c * h + (0.006 * rumple + 0.34 * seam) * h)]
  }
  const geo = grid(112, 2 * steps, point)
  const { uv, position, normal } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const v = uv.getY(i)
    const wrap = 1 + 0.24 * Math.exp(-Math.abs(v - 0.5) * 12)
    uv.setXY(i, 0.5 + 0.5 * wrap * position.getX(i) / a, 0.5 + 0.5 * wrap * position.getY(i) / b)
    if (i % 113 === 112) normal.setXYZ(i, normal.getX(i - 112), normal.getY(i - 112), normal.getZ(i - 112))
  }
  mesh(pad, geo, fabric)
  const piping = material(fabric.color.clone().multiplyScalar(0.96), 0.86)
  for (const s of sides) {
    const path = Array.from({ length: 112 }, (_, i) => point(i / 112, 0.5 + s * 1.5 / steps))
    tube(pad, piping, path, 0.0026, 160, 6, true)
  }
}

function pillow(parent: T.Object3D, m: Materials) {
  const pad = group(parent, [0.013, 0.677, -0.078])
  pad.scale.set(1.107, 1.082, 1.16)
  pad.rotation.set(-0.367, -0.045, -0.113)
  function face(u: number, v: number, sign: number): Point {
    const x = 2 * u - 1, y = 2 * v - 1
    const loft = Math.max(0, (1 - x * x) * (1 - y * y)) ** 0.39
    const wrinklesX = wrinkles(x, y) + wrinkles(-y, x)
    const edge = (1 - loft) * (0.019 * x * y + 0.004 * Math.sin(7 * (x - y)))
    return [x * (0.223 + 0.027 * y ** 4 + 0.003 * Math.sin(y * 4 + x)),
      y * (0.219 + 0.027 * x ** 4 + 0.004 * Math.cos(7 * x + y)),
      sign * (0.004 + 0.108 * loft + 0.015 * loft ** 0.4 * wrinklesX) + edge + 0.012 * x * x]
  }
  for (const s of sides) {
    mesh(pad, grid(60, 60, (u, v) => face(s < 0 ? 1 - u : u, v, s)), m.cotton)
  }
  const edge: Point[] = []
  for (let i = 0; i < 100; ++i) {
    const [x, y] = outline(i / 100, 160)
    edge.push(face((x + 1) / 2, (y + 1) / 2, 0))
  }
  tube(pad, material('#f47c16', 0.8), edge, 0.0058, 168, 7, true)
}

function blanket(parent: T.Object3D, m: Materials) {
  const cloth = group(parent)
  const curves = new Map<number, T.CatmullRomCurve3>()
  // Cross sections run from the tasseled edge, over the outside arm, then pool on
  // the seat. The last rows rise against the inclined back of the lounge chair.
  function section(v: number) {
    const wave = Math.sin(v * tau * 3.35 - 0.7)
    const crease = Math.sin(v * tau * 6.5 + 1.71)
    const fold = 0.018 * wave + 0.012 * crease
    const hem = 0.126 + 0.024 * Math.cos(9 * v) + 0.028 * wave + 0.084 * v
    const rise = (1 - Math.cos(pi * Math.max(0, (v - 0.64) / 0.36))) * 0.453
    const edge = 0.45 - 0.655 * v + 0.015 * Math.cos(tau * v * 2.6)
    const z = 0.395 - 0.566 * v
    const y = 0.714 + 0.011 * v + 0.012 * Math.cos(v * 15.5) + 0.026 * rise
    const coords: Point[] = [
      [-0.533 + 2.3 * fold, hem, edge - 0.014],
      [-0.525 + 1.9 * fold, hem + 0.035, edge - 0.013],
      [-0.52 + 1.5 * fold, 0.343 + wave * 0.052, edge + 0.007],
      [-0.506 + 1.1 * fold, 0.492 + wave * 0.042, z + 0.04 + 0.013 * wave],
      [-0.494 + 0.61 * fold, 0.612 + fold, z + 0.018],
      [-0.484 + 0.3 * fold, y - 0.034, z + 0.009],
      [-0.455 + 0.28 * fold, y + 0.48 * fold, z],
      [-0.413 + 0.46 * fold, y + 0.014 + 0.31 * fold, z - 0.074 * rise],
      [-0.371 + 0.29 * fold, y + 0.35 * fold + 0.018 * rise, z - 0.049 * rise],
      [-0.35 + fold, 0.67 + fold + 0.097 * rise, z - 0.053 * rise],
      [-0.336 + fold, 0.575 + 0.036 * wave + 0.187 * rise, z - 0.051 * rise],
      [-0.308 + fold, 0.509 + 0.028 * wave + 0.259 * rise, z - 0.047 * rise],
      [-0.256 + fold, 0.478 + 0.017 * wave + 0.301 * rise, z - 0.039 * rise],
      [-0.193 + fold * 1.4, 0.49 + 0.026 * crease + 0.248 * rise, z - 0.034 * rise],
      [-0.144 - v * 0.021, 0.471 + 0.012 * wave + 0.208 * rise, z - 0.016 * rise],
      [-0.081 - v * 0.06 + fold, 0.464 + 0.006 * wave + 0.16 * rise, z - 0.018 * rise],
    ]
    return new T.CatmullRomCurve3(coords.map(vector), false, 'catmullrom', 0.37)
  }
  function point(u: number, v: number): Point {
    if (!curves.has(v)) curves.set(v, section(v))
    const p = curves.get(v)!.getPoint(u)
    const tuck = 0.011 * Math.sin(15 * u + 8 * v) + 0.0045 * Math.sin(47 * u - 20 * v)
    p.z += tuck + 0.002 * Math.cos(34 * u + 58 * v)
    p.x += 0.0031 * Math.sin(52 * v + 11 * u)
    p.y += 0.0029 * Math.cos(61 * v + 18 * u)
    return p.toArray()
  }
  mesh(cloth, grid(105, 80, point), m.wool)
  const trim = material('#e08874', 0.95)
  const hem = Array.from({ length: 91 }, (_, i) => point(i / 90, 0))
  tube(cloth, trim, hem, 0.008, 140)
  tube(cloth, trim, Array.from({ length: 72 }, (_, i) => point(0, i / 71)), 0.0068, 100)
  tube(cloth, trim, Array.from({ length: 72 }, (_, i) => point(1, i / 71)), 0.0053, 100)
  const edge = grid(96, 7, (u, v) => {
    const [x, y, z] = point(u, v * 0.13)
    return [x + 0.014 * Math.sin(pi * v), y - 0.017 * Math.sin(pi * v), z + 0.004]
  })
  mesh(cloth, edge, m.wool)

  const rand = random(202)
  const tassel = material('#fff3dc', 0.98)
  for (let i = 0; i < 24; i++) {
    const at = point(0, i / 23)
    const knot = group(cloth, at)
    knot.rotation.z = -0.25 + 0.45 * rand()
    const len = 0.042 + 0.019 * rand()
    rod(knot, tassel, [0, 0, 0], [0, -len, 0], 0.0047, 0.0045, 6)
    ball(knot, tassel, 0.009, [0, -len, 0], 8)
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4
      rod(knot, tassel, [0, -len, 0], [Math.cos(a) * 0.007, -len - 0.023 - rand() * 0.011,
        Math.sin(a) * 0.009], 0.002, 0.0044, 5)
    }
  }
}

function chairFrame(parent: T.Object3D, m: Materials) {
  box(parent, m.frame, [0.806, 0.062, 0.67], [0, 0.226, 0.024], 0.016)
  box(parent, m.trim, [0.804, 0.083, 0.058], [0, 0.222, 0.344], 0.009)
  for (const s of sides) {
    const x = s * 0.414
    beam(parent, m.frame, [x, 0.206, -0.372], [x, 0.236, 0.354], 0.046, 0.082, 0.007)
    beam(parent, m.frame, [x * 1.035, 0.003, -0.445], [x, 0.65, 0.254], 0.05, 0.06, 0.007, 0.7)
    beam(parent, m.frame, [x * 1.036, 0.002, 0.413], [x, 0.645, 0.274], 0.05, 0.059, 0.007, 0.69)
    beam(parent, m.frame, [x, 0.221, -0.202], [x, 0.855, -0.386], 0.041, 0.066, 0.007, 1.14)
    for (const z of [-0.444, 0.413]) cylinder(parent, m.rubber, 0.017, 0.006, [x * 1.035, 0.003, z])
    for (const [y, z] of [[0.633, 0.273], [0.65, -0.325], [0.238, -0.186], [0.236, 0.365]]) {
      cylinder(parent, m.bronze, 0.008, 0.008, [x + s * 0.023, y, z], 0.008, 16).rotation.z = pi / 2
    }
    beam(parent, m.frame, [x, 0.671, -0.398], [x, 0.649, 0.384], 0.086, 0.039, 0.014, 0.88)
    box(parent, m.darkWood, [0.038, 0.044, 0.143], [x, 0.622, 0.234], 0.009)
  }
  const back = group(parent, [0, 0.635, -0.381])
  back.rotation.x = -0.265
  for (const y of [-0.26, 0.132]) box(back, m.trim, [0.802, 0.072, 0.046], [0, y, 0], 0.008)
  for (const x of [-0.312, -0.17, 0, 0.17, 0.312]) {
    box(back, m.frame, [0.041, 0.46, 0.021], [x, -0.067, 0.016], 0.005)
  }
}

export function chairs(parent: T.Scene, m: Materials) {
  for (const s of sides) {
    const obj = group(parent, [1.065 * s, rugHeight, 0.026], -s * 0.61)
    chairFrame(obj, m)
    const cloth = s < 0 ? m.green : m.orange
    upholstery(obj, cloth, [0.798, 0.767, 0.199], [0, 0.351, 0.038], -pi / 2 - 0.046, true)
    upholstery(obj, cloth, [0.789, 0.656, 0.181], [0, 0.703, -0.296], -0.265, false)
    if (s < 0) blanket(obj, m)
    else pillow(obj, m)
  }
}