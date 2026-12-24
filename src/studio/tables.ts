import * as T from 'three'
import { ball, box, canvas, cylinder, group, horizontal, lathe, material, pi, ring, rod, sides,
  tube, vector } from './model'
import type { Point } from './model'
import type { Materials } from './materials'
import { book, cup, teapot } from './objects'
import { rugHeight } from './room'

function grille() {
  const pattern = canvas(512, 64, ctx => {
    ctx.fillStyle = '#827d78'
    ctx.fillRect(0, 0, 512, 64)
    for (let y = 0; y <= 8; ++y) for (let x = 0; x <= 64; ++x) {
      ctx.fillStyle = '#211f21'
      ctx.beginPath()
      ctx.arc(8 * x + 4 * (y % 2), 8 * y, 3.2, 0, 2 * pi)
      ctx.fill()
    }
  })
  return material('#b6ac9b', 0.34, 0.68, { map: pattern })
}

function mic(parent: T.Object3D, m: Materials, s: number) {
  const stand = group(parent, [s * 0.346, 0, 0.035], s * 0.235)
  lathe(stand, m.black, [[0, 0], [0.08, 0], [0.084, 0.003], [0.084, 0.008],
    [0.085, 0.009], [0.085, 0.019], [0.082, 0.023], [0.075, 0.025], [0.032, 0.027],
    [0.02, 0.03], [0.015, 0.035], [0, 0.035]], [0, 0, 0], 52)
  ring(stand, m.charcoal, 0.0846, 0.001, [0, 0.01, 0], 48)
  cylinder(stand, m.charcoal, 0.012, 0.193, [0, 0.125, 0], 0.012, 24)
  cylinder(stand, m.black, 0.015, 0.054, [0, 0.187, 0])
  for (const y of [0.035, 0.16, 0.172, 0.207, 0.217]) ring(stand, m.charcoal, 0.015, 0.0014, [0, y, 0])
  cylinder(stand, m.charcoal, 0.009, 0.042, [0, 0.229, 0])
  cylinder(stand, m.black, 0.015, 0.026, [0, 0.24, 0])
  const body = group(stand, [0, 0.337, 0])
  body.rotation.z = -s * 0.862
  lathe(body, m.charcoal, [[0, -0.121], [0.028, -0.121], [0.037, -0.116], [0.0385, -0.11],
    [0.04, -0.038], [0.04, 0.032], [0.045, 0.034], [0.045, 0.056], [0, 0.056]])
  cylinder(body, m.black, 0.023, 0.031, [0, -0.132, 0])
  cylinder(body, m.charcoal, 0.013, 0.035, [0, -0.156, 0])
  cylinder(body, m.rubber, 0.0063, 0.02, [0, -0.178, 0], 0.011)
  for (const [y, r] of [[-0.148, 0.022], [-0.14, 0.023], [-0.113, 0.037], [0.03, 0.041], [0.051, 0.046]]) {
    ring(body, m.black, r, 0.002, [0, y, 0])
  }
  ring(body, m.chrome, 0.0448, 0.0016, [0, 0.04, 0])
  cylinder(body, grille(), 0.046, 0.026, [0, 0.066, 0], 0.048, 44)
  const foam = m.textured('plaster', '#302f31', 0.97, 1.95, 0.65, 0.0019)
  foam.userData.nap = 0.46
  lathe(body, foam, [[0.045, 0.068], [0.05, 0.069], [0.053, 0.074], [0.054, 0.086],
    [0.0545, 0.14], [0.053, 0.152], [0.049, 0.164], [0.043, 0.172], [0.034, 0.178],
    [0.024, 0.181], [0, 0.183]], [0, 0, 0], 40)
  for (const dir of sides) {
    const z = 0.05 * dir
    tube(stand, m.charcoal, [[0, 0.247, 0], [0, 0.247, z * 0.62], [0, 0.255, z * 0.93],
      [0, 0.268, z], [0, 0.337, z]], 0.006, 16)
    for (const [r, depth, y] of [[0.013, 0.021, 0.043], [0.017, 0.011, 0.055], [0.011, 0.004, 0.062]]) {
      cylinder(stand, depth === 0.011 ? m.black : m.charcoal, r, depth, [0, 0.337, dir * y]).rotation.x = pi / 2
    }
    box(stand, m.black, [0.011, 0.002, 0.0015], [0, 0.337, 0.064 * dir]).rotation.z = pi / 4
  }
  const plug = vector([0, -0.186, 0]).applyEuler(body.rotation).add(body.position)
    .applyEuler(stand.rotation).add(stand.position)
  const x = s * 0.37
  tube(parent, m.rubber, [plug.toArray(), [plug.x - 0.014 * s, plug.y - 0.033, 0.061],
    [x - 0.14 * s, 0.14, 0.043], [x - 0.062 * s, 0.077, -0.021], [x - 0.045 * s, 0.041, -0.083],
    [x - 0.043 * s, 0.007, -0.141], [x - s * 0.045, 0.0045, -0.183], [x - s * 0.052, 0.0045, -0.251],
    [x - s * 0.053, 0.002, -0.277], [x - s * 0.049, -0.008, -0.291],
    [x, -0.31, -0.335], [x + s * 0.046, -0.404, -0.417], [x + s * 0.18, -0.407, -0.78],
    [x + s * 0.46, -0.408, -1.37]], 0.0038, 90)
}

export function coffeeTable(parent: T.Object3D, m: Materials) {
  const obj = group(parent, [0, rugHeight, 0.389])
  const legs: [number, number][] = [[0.019, 0], [0.022, 0.012], [0.023, 0.03], [0.024, 0.046],
    [0.021, 0.052], [0.021, 0.062], [0.023, 0.068], [0.021, 0.1], [0.024, 0.165], [0.031, 0.199],
    [0.034, 0.212], [0.032, 0.224], [0.024, 0.233], [0.023, 0.244], [0.032, 0.248],
    [0.034, 0.256], [0.033, 0.269], [0.031, 0.276], [0.031, 0.322]]
  for (const sx of sides) for (const sz of sides) {
    const leg = group(obj, [0.407 * sx, 0, 0.206 * sz])
    leg.rotation.z = 0.054 * sx
    leg.rotation.x = -0.054 * sz
    lathe(leg, m.darkWood, legs, [0, 0, 0], 24)
    ring(leg, m.bronze, 0.021, 0.0019, [0, 0.057, 0])
    box(leg, m.darkWood, [0.067, 0.093, 0.067], [0, 0.321, 0], 0.005)
    ball(obj, m.bronze, 0.007, [0.391 * sx, 0.326, 0.225 * sz], 10)
  }
  for (const s of sides) {
    box(obj, m.walnut, [0.77, 0.083, 0.032], [0, 0.326, 0.197 * s], 0.004)
    box(obj, m.walnut, [0.032, 0.083, 0.37], [0.387 * s, 0.326, 0], 0.004)
  }
  box(obj, m.walnut, [0.902, 0.018, 0.496], [0, 0.373, 0], 0.005)
  box(obj, m.walnut, [0.958, 0.036, 0.555], [0, 0.394, 0], 0.009, 3)
  horizontal(obj, m.walnut, 0.941, 0.539, [0, 0.4122, 0], 430)
  const top = group(obj, [0, 0.4123, 0])
  for (const s of sides) mic(top, m, s)
  book(top, m, [-0.115, 0.015, 0.085], [0.255, 0.03, 0.198], '#243637', 'THE ART OF SOUND', -0.06)
  book(top, m, [-0.122, 0.042, 0.087], [0.239, 0.024, 0.185], '#913623', 'FORM & SPACE', 0.155)
  teapot(top, m, [0.117, 0, 0.114])
  return cup(top, m, [-0.119, 0.054, 0.086])
}

export function endTable(parent: T.Object3D, m: Materials) {
  const obj = group(parent, [1.639, rugHeight, 0.425], -0.24)
  for (const x of sides) for (const z of sides) {
    const foot: Point = [0.176 * x, 0.006, 0.157 * z]
    rod(obj, m.charcoal, foot, [0.132 * x, 0.485, 0.117 * z], 0.007, 0.009)
    cylinder(obj, m.bronze, 0.009, 0.026, foot)
  }
  box(obj, m.walnut, [0.365, 0.036, 0.33], [0, 0.496, 0], 0.008)
  horizontal(obj, m.walnut, 0.351, 0.316, [0, 0.51425, 0], 320)
  box(obj, m.walnut, [0.32, 0.019, 0.286], [0, 0.159, 0], 0.006)
  for (const s of sides) box(obj, m.darkWood, [0.018, 0.316, 0.271], [0.153 * s, 0.32, -0.006], 0.004)
  box(obj, m.darkWood, [0.295, 0.31, 0.012], [0, 0.32, -0.137])
  const books: [number, number, string, string][] = [
    [0.227, 0.028, '#b63017', 'DESIGN'], [0.236, 0.024, '#ef9c2a', 'JAZZ'],
    [0.248, 0.034, '#206281', 'VINYL'], [0.208, 0.023, '#547a65', 'AT HOME'],
    [0.246, 0.032, '#ce542a', 'RECORDS'], [0.241, 0.03, '#1f3145', 'MODERN'],
  ]
  let x = -0.144
  books.forEach(([w, h, color, title], i) => {
    const lean = i >= 4 ? 0.215 : 0
    const volume = book(obj, m, [x + h / 2 + lean * 0.125, 0.168 + w / 2, 0.016 + (i % 2) * 0.006],
      [w, h, 0.2], color, title)
    volume.rotation.z = pi / 2 - lean
    x += h + 0.003
  })
  return cup(obj, m, [0.021, 0.5143, 0.014], true)
}