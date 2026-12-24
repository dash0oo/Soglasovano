import * as T from 'three'
import { add, ball, box, canvas, cylinder, grid, group, halo, horizontal, lathe, material, mesh,
  pi, plane, random, ring, rod, sides, tube, unlit } from './model'
import type { Point } from './model'
import type { Materials } from './materials'
import type { Animate } from './set'

function speaker(parent: T.Object3D, m: Materials) {
  const obj = group(parent, [-0.773, 0, 0.039], 0.088)
  const leather = m.textured('plaster', '#42261e', 0.44, 1, 0.6, 0.001)
  box(obj, leather, [0.459, 0.253, 0.22], [0, 0.143, 0], 0.028, 4)
  box(obj, m.darkWood, [0.43, 0.227, 0.016], [0, 0.143, 0.105], 0.008)
  const grille = canvas(1024, 512, (ctx) => {
    const rand = random(742)
    ctx.fillStyle = '#30241b'
    ctx.fillRect(0, 0, 1024, 512)
    for (let x = 2; x < 1024; x += 8) {
      ctx.fillStyle = x % 16 === 2 ? '#ae9066' : '#91795e'
      ctx.fillRect(x, 0, 4, 512)
      ctx.fillStyle = '#e5c997'
      ctx.fillRect(x + 1, 0, 1, 512)
    }
    for (let y = 1; y < 512; y += 8) {
      ctx.fillStyle = '#3c2e22'
      ctx.fillRect(0, y, 1024, 4)
      ctx.fillStyle = '#b49771'
      ctx.fillRect(0, y + 1, 1024, 2)
      for (let x = 0; x < 1024; x += 8) {
        ctx.fillStyle = `rgba(20,14,10,${0.05 + rand() * 0.45})`
        ctx.fillRect(x, y, 7, 7)
      }
    }
    ctx.shadowColor = '#0e0501'
    ctx.shadowBlur = 30
    ctx.lineWidth = 19
    ctx.strokeStyle = '#2e1d12'
    ctx.strokeRect(0, 0, 1024, 512)
    ctx.textAlign = 'center'
    ctx.font = '128px Yellowtail, cursive'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 6
    ctx.fillStyle = '#4f3018'
    ctx.fillText('Marshall', 508, 294)
    ctx.shadowBlur = ctx.shadowOffsetY = 0
    ctx.fillStyle = '#fffcca'
    ctx.fillText('Marshall', 510, 287)
    ctx.fillStyle = '#f7c876'
    ctx.fillText('Marshall', 510, 290)
    ctx.lineWidth = 3
    ctx.strokeStyle = '#f7d690'
    ctx.beginPath(); ctx.roundRect(4, 4, 1016, 504, 18); ctx.stroke()
  })
  plane(obj, material('#fff8ed', 0.77, 0.08, { map: grille }),
    0.421, 0.215, [0, 0.143, 0.1134]).userData.control = 'audio'
  box(obj, m.brass, [0.289, 0.003, 0.045], [0, 0.271, 0.042], 0.001)
  for (let i = 0; i < 5; i++) cylinder(obj, m.brass, 0.0117, 0.012, [-0.104 + i * 0.05, 0.277, 0.042])
  tube(obj, m.bronze, [[-0.077, 0.268, 0], [-0.047, 0.285, 0], [0, 0.289, 0],
    [0.047, 0.285, 0], [0.077, 0.268, 0]], 0.0055)
  for (const x of sides) for (const z of sides) cylinder(obj, m.rubber, 0.019, 0.019, [0.18 * x, 0.01, 0.073 * z])
}

function print(parent: T.Object3D) {
  const obj = group(parent, [0.738, 0.001, -0.11], -0.032)
  obj.rotation.x = -0.085
  const frame = material('#ffebc7', 0.44)
  box(obj, frame, [0.699, 0.952, 0.03], [0, 0.476, 0], 0.005)
  const design = canvas(720, 1000, (ctx) => {
    ctx.fillStyle = '#fff1d3'
    ctx.fillRect(0, 0, 720, 1000)
    ctx.fillStyle = '#161527'
    ctx.font = '600 48px Arial, sans-serif'
    ctx.textAlign = 'center'
    ;[...'BAUHAUS'].forEach((c, i) => ctx.fillText(c, 70 + i * 96.6, 127))
    ctx.fillStyle = '#202357'
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      const radii = i === 2 ? [78, 78, 0, 78] : 78
      ctx.roundRect(34 + (i % 2) * 341, 193 + Math.floor(i / 2) * 341, 312, 312, radii)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.moveTo(346, 420); ctx.quadraticCurveTo(346, 534, 455, 534)
    ctx.lineTo(455, 570); ctx.lineTo(375, 628)
    ctx.quadraticCurveTo(375, 505, 258, 505); ctx.lineTo(258, 420); ctx.fill()
    const rand = random(301)
    for (let i = 0; i < 38000; i++) {
      ctx.fillStyle = i % 2 ? '#ebb18f17' : '#18050218'
      ctx.fillRect(rand() * 720, rand() * 1000, 1, 1)
    }
  })
  plane(obj, material('#fffefa', 0.77, 0, { map: design }), 0.663, 0.917, [0, 0.476, 0.0155], 220)
  for (const s of sides) {
    box(obj, frame, [0.018, 0.95, 0.018], [0.34 * s, 0.476, 0.023], 0.0028)
    box(obj, frame, [0.673, 0.018, 0.018], [0, 0.476 + s * 0.467, 0.023], 0.0028)
  }
}

function star(parent: T.Object3D) {
  const obj = group(parent, [0.23, 0, 0.117], -0.11)
  const vinyl = material('#ffca04', 0.235, 0.047, { emissive: '#ffac04', emissiveIntensity: 0.28 })
  const shape = new T.Shape()
  const polygon = Array.from({ length: 10 }, (_, i) => new T.Vector2(
    Math.cos(i * pi / 5 + pi / 2), Math.sin(i * pi / 5 + pi / 2)).multiplyScalar(i % 2 ? 0.139 : 0.244))
  for (let i = 0; i < 10; i++) {
    const center = polygon[i], k = i % 2 ? 0.24 : 0.425
    const a = center.clone().lerp(polygon[(i + 9) % 10], k)
    const b = center.clone().lerp(polygon[(i + 1) % 10], k)
    if (i === 0) shape.moveTo(a.x, a.y)
    else shape.lineTo(a.x, a.y)
    shape.quadraticCurveTo(center.x, center.y, b.x, b.y)
  }
  shape.closePath()
  const outline = shape.getSpacedPoints(160)
  obj.position.y = 0.001 - Math.min(...outline.map(p => p.y))
  const geo = grid(160, 52, (u, v) => {
    const p = outline[Math.round(u * 160)]
    const t = (v - 0.5) * pi
    const r = Math.cos(t)
    const scale = r * (r * r + 0.173 / p.length() * (1 - r * r))
    return [scale * p.x, scale * p.y, 0.084 * Math.sin(t)]
  })
  mesh(obj, geo, vinyl)
  return vinyl
}

function coral(parent: T.Object3D, m: Materials) {
  const stand = group(parent, [-0.255, 0.001, 0.062])
  const lacquer = material('#df3116', 0.26, 0.08)
  cylinder(stand, m.darkWood, 0.159, 0.011, [0, 0.0055, 0], 0.161, 40)
  ring(stand, m.brass, 0.152, 0.003, [0, 0.01, 0])
  lathe(stand, lacquer, [[0.028, 0.011], [0.027, 0.018], [0.016, 0.034], [0.009, 0.056],
    [0.01, 0.134], [0.019, 0.149], [0.106, 0.155], [0.117, 0.161], [0.108, 0.165], [0, 0.161]])
  ring(stand, m.brass, 0.117, 0.003, [0, 0.161, 0])
  const rand = random(20)
  function branch(p: Point, length: number, angle: number, depth: number) {
    const q: Point = [p[0] + Math.sin(angle) * length, p[1] + Math.cos(angle) * length, p[2] + (rand() - 0.5) * length]
    const mid: Point = [(p[0] + q[0]) / 2 + 0.006 * rand(), (p[1] + q[1]) / 2, p[2] + 0.01 * rand()]
    const r = 0.0038 + depth * 0.0016
    tube(stand, lacquer, [p, mid, q], r, 6)
    ball(stand, lacquer, r * 1.17, q, 10)
    if (depth > 0) {
      branch(q, length * 0.83, angle * 0.52 - rand() * 0.94, depth - 1)
      branch(q, length * 0.77, angle * 0.65 + rand() * 1.37, depth - 1)
    }
  }
  branch([0, 0.16, 0], 0.068, -0.08, 4)
  branch([0, 0.18, 0], 0.042, -1.1, 2)
  branch([0, 0.193, 0], 0.039, 1.17, 2)
}

function neon(parent: T.Object3D, m: Materials): Animate {
  const obj = group(parent, [0, 0.724, 0.214])
  box(obj, m.walnut, [0.772, 0.022, 0.286], [0, -0.136, -0.044], 0.004)
  box(obj, m.charcoal, [0.66, 0.207, 0.064], [0, 0, 0], 0.016, 3)
  for (const s of sides) box(obj, m.black, [0.052, 0.025, 0.062], [s * 0.213, -0.114, 0], 0.004)
  const map = canvas(1320, 414, ctx => {
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.fillStyle = '#1c0c13'
    ctx.fillRect(0, 0, 1320, 414)
    function tubing(path: Path2D, width: number) {
      for (const [blur, line, color] of [[66, width + 6, '#ff0030'], [28, width, '#ff003b'],
        [12, width, '#ff3d5a'], [0, width * 0.49, '#ffefdc']] as const) {
        ctx.shadowColor = '#ff002c'; ctx.shadowBlur = blur
        ctx.strokeStyle = color; ctx.lineWidth = line; ctx.stroke(path)
      }
    }
    const border = new Path2D()
    border.roundRect(38, 38, 1244, 338, 40)
    tubing(border, 12)
    const letters = new Path2D()
    letters.roundRect(165, 108, 144, 198, 67)
    letters.moveTo(392, 306); letters.lineTo(392, 108); letters.lineTo(532, 306); letters.lineTo(532, 108)
    letters.moveTo(681, 306); letters.lineTo(758, 108); letters.lineTo(835, 306)
    letters.moveTo(706, 250); letters.lineTo(810, 250)
    letters.moveTo(913, 108); letters.lineTo(913, 306)
    letters.moveTo(1003, 306); letters.lineTo(1003, 108); letters.lineTo(1083, 108)
    letters.bezierCurveTo(1168,108,1168,218,1083,218); letters.lineTo(1004, 218)
    letters.moveTo(1076,218); letters.lineTo(1150,306)
    tubing(letters, 26)
  })
  const sign = unlit(0xffffff, { map })
  plane(obj, sign, 0.646, 0.196, [0, 0, 0.0324]).userData.control = 'onAir'
  const point = add(obj, new T.PointLight('#FF3D5A', 0.117, 0.68), [0, 0.006, 0.108])
  const glow = halo(obj, '#ff0d37', 1.14, [0, 0, 0.058], 0.275)
  glow.scale.y = 0.626
  return (time, { onAir }) => {
    const power = onAir * (0.979 + 0.021 * Math.sin(time * 3.7))
    point.intensity = power * 0.178
    sign.color.setScalar(0.042 + 0.965 * power)
    glow.material.opacity = 0.365 * power
  }
}

export function sideboard(parent: T.Scene, m: Materials) {
  const obj = group(parent, [0, 0, -1.446])
  const shade = material('#41200e', 0.63)
  for (const s of sides) {
    for (const z of sides) {
      const base: Point = [1.361 * s, 0.009, z * 0.208]
      rod(obj, m.frame, base, [1.28 * s, 0.245, z * 0.157], 0.022, 0.038, 20)
      cylinder(obj, m.bronze, 0.022, 0.02, base)
    }
    box(obj, m.frame, [0.032, 0.678, 0.522], [1.484 * s, 0.596, 0], 0.004)
    box(obj, m.frame, [0.022, 0.674, 0.512], [0.391 * s, 0.596, 0], 0.003)
    box(obj, shade, [1.078, 0.673, 0.031], [0.932 * s, 0.596, 0.19])
    for (let i = 0; i < 2; i++) {
      const x = (0.665 + 0.533 * i) * s, z = 0.246 - i * 0.018
      const wood = m.wood(i === 0 ? '#a25024' : '#995028', true, 0.56, 0.52)
      wood.map!.offset.set(0.55 * i, s < 0 ? 0.06 : 0.5)
      box(obj, wood, [0.529, 0.66, 0.022], [x, 0.5975, z], 0.003)
      plane(obj, wood, 0.523, 0.654, [x, 0.5975, z + 0.01126], 192)
      const pull = group(obj, [x - s * 0.209, 0.598, z + 0.013])
      cylinder(pull, shade, 0.022, 0.003, [0, 0, 0]).rotation.x = pi / 2
      ring(pull, m.bronze, 0.0214, 0.0023, [0, 0, 0.002]).rotation.x = 0
    }
  }
  box(obj, m.trim, [3.023, 0.035, 0.536], [0, 0.243, 0], 0.006)
  box(obj, m.caseWood, [3.04, 0.035, 0.55], [0, 0.9505, 0], 0.007, 3)
  horizontal(obj, m.caseWood, 3.026, 0.536, [0, 0.96822, 0], 308)
  box(obj, shade, [2.96, 0.68, 0.035], [0, 0.596, -0.237])
  box(obj, m.trim, [0.76, 0.311, 0.023], [0, 0.418, 0.237], 0.004)
  box(obj, m.bronze, [0.169, 0.012, 0.021], [0, 0.462, 0.259], 0.003)
  const surface = group(obj, [0, 0.9683, 0])
  print(surface)
  speaker(surface, m)
  coral(surface, m)
  const vinyl = star(surface)
  const onAir = neon(obj, m)
  const animate: Animate = (time, light) => {
    onAir(time, light)
    vinyl.emissiveIntensity = (0.23 + 0.036 * Math.sin(time * 0.82)) * light.lamps
  }
  return { surface, animate }
}