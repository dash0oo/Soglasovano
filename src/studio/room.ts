import * as T from 'three'
import { beam, box, canvas, cylinder, grid, group, horizontal, material, mesh, pi, plane,
  random, rod, sides, tube, unlit } from './model'
import type { Materials } from './materials'
import type { Animate } from './set'

export const wallZ = -1.78
export const rugHeight = 0.018

function carpet(parent: T.Object3D, m: Materials) {
  const rug = group(parent, [0, 0, 0.16])
  const w = 3.79, d = 2.46
  const binding = material('#273344', 0.98)
  box(rug, binding, [w, rugHeight - 0.001, d], [0, rugHeight / 2 - 0.0005, 0], 0.007)
  horizontal(rug, m.carpet, w - 0.012, d - 0.012, [0, rugHeight, 0], 185)
  const yarn = material('#435064', 1)
  for (const s of sides) {
    for (const [offset, weight] of [[0.021, 0.003], [0.033, 0.0012], [0.063, 0.0025]]) {
      const x = (w / 2 - offset) * s, z = (d / 2 - offset) * s
      horizontal(rug, yarn, w - offset * 2, weight, [0, rugHeight + 0.00025, z])
      horizontal(rug, yarn, weight, d - offset * 2, [x, rugHeight + 0.00027, 0])
    }
  }
  const rand = random(236)
  for (let i = 0; i < 360; ++i) {
    const x = (i / 360 - 0.5) * (w - 0.026)
    const z = d / 2 - 0.006
    const length = 0.018 + rand() * 0.017
    const edge = horizontal(rug, rand() > 0.5 ? binding : yarn, 0.006 + rand() * 0.003,
      length, [x, 0.008, z + length / 2])
    edge.rotation.x = -pi / 2 - 0.28
    edge.rotation.z = 0.16 * rand() - 0.08
    edge.castShadow = edge.receiveShadow = false
  }
}

// The slats curve over their lower lip. The brightest part of the window is the narrow
// strip of light that actually passes between them, not a stripe painted on the wall.
function venetianBlind(parent: T.Object3D, m: Materials): Animate {
  const width = 2.52, height = 1.44, count = 40, pitch = height / count
  const frame = group(parent, [0, 1.269, wallZ + 0.055])
  const edge = material('#833817', 0.46)
  const rail = material('#F2600C', 0.44, 0.08, { emissive: '#f54804', emissiveIntensity: 0.3 })
  box(frame, edge, [width + 0.034, height + 0.028, 0.035], [0, height / 2, -0.032], 0.004)
  const light = unlit('#ffdc78')
  plane(frame, light, width - 0.004, height, [0, height / 2, -0.013])
  const stripe = canvas(512, 96, (ctx) => {
    const c = ctx.createLinearGradient(0, 0, 0, 96)
    c.addColorStop(0, '#ad2e00')
    c.addColorStop(0.21, '#d93c02')
    c.addColorStop(0.56, '#f2600c')
    c.addColorStop(0.84, '#ff6c0b')
    c.addColorStop(0.94, '#fe951e')
    c.addColorStop(1, '#ffcc59')
    ctx.fillStyle = c
    ctx.fillRect(0, 0, 512, 96)
    const shade = ctx.createLinearGradient(0, 0, 512, 0)
    shade.addColorStop(0, '#440e004c')
    shade.addColorStop(0.08, '#6e170016')
    shade.addColorStop(0.36, '#6e170000')
    shade.addColorStop(0.68, '#fff39919')
    shade.addColorStop(0.92, '#ff8a1300')
    shade.addColorStop(1, '#4811004c')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 512, 96)
  })
  const slatMat = unlit(0xffffff, { map: stripe, transparent: true, opacity: 0.957, side: T.DoubleSide })
  for (let i = 0; i < count; ++i) {
    const geo = grid(12, 6, (u, v) => [width * (u - 0.5), pitch * (i + 0.976 * v) -
      0.0013 * Math.sin(u * pi), 0.018 - v * 0.021 + 0.005 * Math.sin(pi * v)])
    const slat = mesh(frame, geo, slatMat)
    slat.renderOrder = -2
  }
  box(frame, rail, [width + 0.02, 0.045, 0.062], [0, height + 0.012, 0.005], 0.006)
  box(frame, rail, [width + 0.024, 0.032, 0.06], [0, -0.009, 0.005], 0.009)
  const thread = unlit('#ffb361')
  const cord = material('#ef9853', 0.74)
  for (const x of [-1.045, -0.35, 0.35, 1.045]) {
    cylinder(frame, cord, 0.00135, height, [x - 0.003, height / 2, 0.022], 0.00135, 6)
    cylinder(frame, thread, 0.00105, height, [x, height / 2, 0.022], 0.00105, 6)
    for (let j = 0; j < count; j++) {
      const y = pitch * j
      rod(frame, light, [x, y + 0.002, 0.022], [x, y + 0.0085, 0.02], 0.00194, 0.002, 5)
    }
    cylinder(frame, m.brass, 0.0058, 0.012, [x, -0.028, 0.006])
  }
  for (const i of [0, 1]) {
    const x = 1.208 + i * 0.011, d = 0.064 + 0.065 * i
    tube(frame, cord, [[x, height, 0.03], [x + 0.008, 0.48, 0.036], [x + 0.019, 0.08, 0.09],
      [x + 0.04, -d, 0.103]], 0.0019)
    cylinder(frame, m.trim, 0.009, 0.032, [x + 0.04, -d, 0.103], 0.0048)
  }
  const bleed = canvas(512, 384, (ctx) => {
    ctx.fillStyle = '#ff6509'
    ctx.shadowColor = '#ff7305'
    for (const radius of [12, 44, 90]) {
      ctx.shadowBlur = radius
      ctx.fillRect(95, 99, 322, 186)
    }
    ctx.clearRect(97, 101, 318, 182)
  })
  const spill = unlit(0xffffff, { map: bleed, transparent: true, opacity: 0.3,
    blending: T.AdditiveBlending, depthWrite: false })
  plane(frame, spill, 4, 3, [0, height / 2, -0.05])
  return (time, { daylight }) => {
    const amount = daylight * (0.992 + Math.sin(time * 0.37) * 0.008)
    slatMat.color.setScalar(0.069 + amount * 0.931)
    rail.emissiveIntensity = 0.33 * amount
    light.color.set('#ffdc78').multiplyScalar(0.02 + amount)
    thread.color.set('#ffb361').multiplyScalar(0.14 + amount)
    spill.opacity = 0.32 * amount
  }
}

export function room(parent: T.Scene, m: Materials) {
  const wall = group(parent, [0, 0, wallZ])
  m.parquet.userData.backdrop = true
  m.plaster.userData.backdrop = true
  plane(wall, m.plaster, 12.6, 3.54, [0, 1.77, 0], 103)
  horizontal(wall, m.parquet, 12.6, 12.6, [0, 0, 6.3], 75)
  const skirting = material('#12382a', 0.62)
  box(wall, skirting, [12.6, 0.103, 0.017], [0, 0.052, 0.01], 0.005)
  beam(wall, skirting, [-6.3, 0.105, 0.011], [6.3, 0.105, 0.011], 0.011, 0.022, 0.003)
  const wing = material('#10221f', 0.94)
  for (const s of sides) {
    const side = group(wall, [s * 6.28, 0, 6.25], -s * pi / 2)
    plane(side, wing, 12.6, 4.3, [0, 2.15, 0])
    box(side, skirting, [12.6, 0.104, 0.02], [0, 0.052, 0.01])
  }
  carpet(parent, m)
  return venetianBlind(parent, m)
}