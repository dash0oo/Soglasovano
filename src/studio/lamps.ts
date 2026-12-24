import * as T from 'three'
import { add, ball, beam, canvas, cylinder, group, halo, lathe, material, pi, plane, random,
  ring, rod, tau, tube, unlit } from './model'
import type { Point } from './model'
import type { Materials } from './materials'
import { rugHeight, wallZ } from './room'
import type { Animate } from './set'

function lampshade(stand: T.Object3D, m: Materials) {
  const linen = canvas(1024, 128, (ctx) => {
    const rand = random(278)
    const color = ctx.createLinearGradient(0, 0, 0, 128)
    color.addColorStop(0, '#e99674'); color.addColorStop(0.09, '#f6b48f')
    color.addColorStop(0.45, '#ffe1b1'); color.addColorStop(0.89, '#fff0c7')
    color.addColorStop(1, '#ffd499')
    ctx.fillStyle = color; ctx.fillRect(0, 0, 1024, 128)
    for (let i = 0; i < 1024; ++i) {
      ctx.fillStyle = `rgba(133,57,13,${0.043 * Math.cos(i * pi / 6.4) + rand() * 0.094})`
      ctx.fillRect(i, 0, 1.2, 128)
    }
    ctx.fillStyle = '#924d1815'
    for (let i = 0; i < 64; ++i) ctx.fillRect(0, 2 * i, 1024, 0.62)
  })
  const shades = [[0.287, 0.225, 1.434, 0.152], [0.241, 0.185, 1.584, 0.133], [0.205, 0.164, 1.716, 0.128]]
  const fabric = material('#ffd6bd', 0.84, 0, { map: linen, emissive: '#ffe7c6', emissiveMap: linen })
  const inside = unlit('#fff4d9', { side: T.BackSide })
  for (const [r, top, y, h] of shades) {
    cylinder(stand, fabric, r, h, [0, y + h / 2, 0], top, 72, true).userData.control = 'lamps'
    cylinder(stand, inside, r - 0.002, h, [0, y + h / 2, 0], top - 0.002, 72, true)
    ring(stand, m.bronze, r, 0.0038, [0, y, 0], 64)
    ring(stand, m.bronze, top, 0.0027, [0, y + h, 0], 64)
  }
  return { fabric, inside }
}

export function floorLamp(parent: T.Scene, m: Materials): Animate {
  const stand = group(parent, [-1.664, 0, -1.082])
  for (let i = 0; i < 3; ++i) {
    const a = i * tau / 3 + 0.38
    const x = Math.cos(a), z = Math.sin(a)
    const radius = 0.255
    const foot: Point = [x * radius, 0.017, z * radius]
    beam(stand, m.frame, foot, [x * 0.028, 0.968, z * 0.028], 0.034, 0.035, 0.004, 0.62)
    cylinder(stand, m.brass, 0.014, 0.038, [x * radius, 0.019, z * radius])
    rod(stand, m.bronze, [0, 1.459, 0], [x * 0.274, 1.438, z * 0.274], 0.002)
  }
  cylinder(stand, m.bronze, 0.054, 0.082, [0, 0.954, 0], 0.049)
  cylinder(stand, m.brass, 0.014, 0.56, [0, 1.246, 0])
  for (const y of [1.006, 1.041, 1.436]) cylinder(stand, m.bronze, 0.022, 0.019, [0, y, 0])
  const { fabric, inside } = lampshade(stand, m)
  ball(stand, inside, 0.062, [0, 1.593, 0], 28)
  tube(stand, m.brass, [[0, 1.51, 0], [0.057, 1.448, 0.02], [0.065, 1.235, 0.022]], 0.0016)
  ball(stand, m.bronze, 0.011, [0.065, 1.234, 0.022], 12).scale.y = 1.5
  tube(stand, m.rubber, [[0, 0.93, 0], [0.002, 0.23, -0.06], [0.038, 0.02, -0.16],
    [0.26, 0.006, -0.306], [0.72, 0.006, -0.451]], 0.0035)
  const light = add(stand, new T.PointLight('#FFC47A', 1.42, 2.55), [0, 1.596, 0])
  const glow = halo(stand, '#ffac4e', 1.74, [0, 1.6, -0.015], 0.53)
  const map = canvas(384, 480, (ctx) => {
    const grad = ctx.createRadialGradient(192, 226, 2, 192, 226, 205)
    grad.addColorStop(0, '#ffc67abc'); grad.addColorStop(0.5, '#ffba5061'); grad.addColorStop(1, '#ffbb5400')
    ctx.fillStyle = grad
    ctx.filter = 'blur(12px)'
    ctx.beginPath(); ctx.moveTo(192, 269); ctx.lineTo(383, 369); ctx.lineTo(383, 480)
    ctx.lineTo(1, 479); ctx.lineTo(1, 375); ctx.fill()
    ctx.beginPath(); ctx.moveTo(192, 162); ctx.lineTo(361, 0); ctx.lineTo(23, 0); ctx.fill()
  })
  const wash = unlit('#ffed8f', { map, transparent: true, opacity: 0.54, depthWrite: false, blending: T.AdditiveBlending })
  plane(parent, wash, 2.48, 3.17, [-1.664, 1.58, wallZ + 0.009])
  return (time, { lamps }) => {
    const k = lamps * (0.992 + Math.sin(time * 1.25) * 0.008)
    light.intensity = k * 1.76
    glow.material.opacity = k * 0.59
    wash.opacity = k * 0.69
    fabric.emissiveIntensity = k * 1.72
    inside.color.set('#fff1c5').multiplyScalar(0.15 + k * 1.06)
  }
}

export function orbLamp(parent: T.Scene, m: Materials): Animate {
  const stand = group(parent, [-1.745, rugHeight, 0.422], 0.11)
  const gold = m.brass
  const point = (a: number, y: number, r: number): Point => [Math.cos(a) * r, y, Math.sin(a) * r]
  for (let i = 0; i < 10; i++) {
    const t = tau / 10, a = i * t
    const p = point(a, 0.006, 0.147), q = point(a + t / 2, 0.317, 0.221), r = point(a, 0.487, 0.157)
    rod(stand, gold, p, point(a + t, 0.006, 0.147), 0.005)
    rod(stand, gold, q, point(a + t * 1.5, 0.317, 0.221), 0.0044)
    rod(stand, gold, q, p, 0.0049)
    rod(stand, gold, q, r, 0.0049)
    rod(stand, gold, q, point(a + t, 0.006, 0.147), 0.0044)
    rod(stand, gold, q, point(a + t, 0.487, 0.157), 0.0044)
  }
  cylinder(stand, gold, 0.168, 0.014, [0, 0.491, 0], 0.172, 52)
  ring(stand, gold, 0.171, 0.0038, [0, 0.499, 0])
  cylinder(stand, m.charcoal, 0.168, 0.002, [0, 0.498, 0], 0.168, 52)
  lathe(stand, m.bronze, [[0.069, 0.499], [0.071, 0.505], [0.046, 0.517], [0.041, 0.531],
    [0.067, 0.544], [0.064, 0.55], [0.054, 0.55], [0, 0.532]])
  const map = canvas(256, 256, ctx => {
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, '#7052fd'); grad.addColorStop(0.26, '#a867fc')
    grad.addColorStop(0.42, '#ed90ee'); grad.addColorStop(0.68, '#ff5d94'); grad.addColorStop(1, '#ff9486')
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256)
  })
  const glass = material('#ae4882', 0.132, 0.07, { map, emissive: '#fff5ff', emissiveMap: map })
  ball(stand, glass, 0.126, [0, 0.656, 0], 52).userData.control = 'lamps'
  const light = add(stand, new T.PointLight('#fa52cb', 0.112, 1.12), [0.042, 0.65, 0.032])
  const glow = halo(stand, '#ed56ff', 0.85, [0, 0.667, 0.018], 0.4)
  return (time, { lamps }) => {
    const k = lamps * (0.875 + Math.sin(1.14 * time) * 0.125)
    glass.emissiveIntensity = k * 1.45
    light.intensity = k * 0.123
    glow.material.opacity = k * 0.46
  }
}