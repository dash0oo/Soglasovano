import * as T from 'three'
import { add, canvas, cylinder, grid, group, lathe, material, mesh, pi, random, ring, rod, sides,
  tube, vector } from './model'
import type { Point } from './model'
import type { Materials } from './materials'

type Species = 'ficus' | 'olive' | 'ivy'

function leafTexture(species: Species) {
  return canvas(128, 224, ctx => {
    const rand = random(260)
    const fill = ctx.createLinearGradient(0, 0, 128, 0)
    fill.addColorStop(0, '#d3d799')
    fill.addColorStop(0.04, '#c3ca9a')
    fill.addColorStop(0.43, '#f0f3d0')
    fill.addColorStop(0.485, '#c5d0b8')
    fill.addColorStop(0.5, '#feffd2')
    fill.addColorStop(0.53, '#d2d5bb')
    fill.addColorStop(0.96, '#ffffff')
    fill.addColorStop(1, '#c4cd98')
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, 128, 224)
    for (const s of sides) for (let i = 0; i < 9; i++) {
      const y = 32 + i * 23
      ctx.strokeStyle = species === 'ivy' ? '#ffffbeac' : '#fcffb375'
      ctx.lineWidth = 1.8
      ctx.beginPath(); ctx.moveTo(64, y)
      ctx.quadraticCurveTo(64 + 44 * s, y - 20, 64 + s * 65, y - 56); ctx.stroke()
    }
    for (let i = 0; i < 4800; ++i) {
      ctx.fillStyle = rand() > 0.5 ? '#ffffff31' : '#1838001c'
      ctx.fillRect(rand() * 128, rand() * 224, 1, 2)
    }
  })
}

// A leaf is a bent, tapered, double-sided plane. All the leaves of a plant share one draw call.
function foliage(parent: T.Object3D, species: Species, seed: number) {
  const rand = random(seed)
  const ivy = species === 'ivy', olive = species === 'olive'
  const geo = grid(4, ivy ? 10 : 7, (u, v) => {
    const t = 2 * u - 1
    const s = Math.pow(Math.max(0.001, Math.sin(pi * v)), ivy ? 0.66 : 0.77)
    const span = s * (ivy ? (1.75 - 1.54 * v) : olive ? (0.73 + 0.44 * v) : (1.27 - v * 0.53))
    return [0.5 * t * span + 0.082 * v ** 2,
      v - (ivy ? 0.29 * Math.abs(t) * Math.exp(-v * 4) : 0),
      (olive ? 0.08 : 0.136) * s - 0.1 * v ** 3 - (olive ? 0.022 : 0.082) * Math.abs(t) * s]
  })
  const leaf = material('#ffffff', olive ? 0.58 : 0.43, 0, { map: leafTexture(species), side: T.DoubleSide,
    emissive: olive ? '#191b07' : '#0d1603', emissiveIntensity: 0.37 })
  const transforms: T.Matrix4[] = [], colors: T.Color[] = []
  const mix = olive ? ['#737c33', '#b7ba6c'] : ivy ? ['#23520f', '#89a237'] : ['#1d450f', '#889634']
  const a = new T.Color(mix[0]), b = new T.Color(mix[1])
  return {
    sprout(at: T.Vector3, dir: T.Vector3, length: number, width: number, light: number) {
      const y = dir.normalize()
      const x = y.clone().cross(new T.Vector3(0, ivy ? 0.43 : 1, ivy ? 1 : 0.62)).normalize()
      const z = x.clone().cross(y)
      const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
      q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (rand() - 0.5) * (ivy ? 1.67 : 2.94)))
      transforms.push(new T.Matrix4().compose(at, q, new T.Vector3(width, length, length)))
      colors.push(a.clone().lerp(b, rand() ** 1.75).multiplyScalar(light * (0.36 + 0.7 * rand())))
    },
    finish() {
      const leaves = add(parent, new T.InstancedMesh(geo, leaf, transforms.length))
      transforms.forEach((mat, i) => {
        leaves.setMatrixAt(i, mat)
        leaves.setColorAt(i, colors[i])
      })
      leaves.castShadow = leaves.receiveShadow = true
    },
  }
}

function basket(parent: T.Object3D, m: Materials) {
  const wicker = m.textured('rattan', '#c58d53', 0.88, 2.4, 1.08, 0.0033)
  const braid = m.textured('knit', '#b77d46', 0.9, 3.4, 0.05, 0.002)
  lathe(parent, wicker, [[0.192, 0.005], [0.203, 0.012], [0.209, 0.023], [0.231, 0.374],
    [0.234, 0.43], [0.23, 0.442], [0.215, 0.438], [0.211, 0.38]], [0, 0, 0], 52)
  for (const y of [0.013, 0.033, 0.394, 0.413, 0.434]) ring(parent, braid, y > 0.1 ? 0.229 : 0.203, 0.009, [0, y, 0], 54)
  for (const s of sides) tube(parent, braid, [[s * 0.2, 0.409, 0.124], [s * 0.227, 0.492, 0.078],
    [s * 0.243, 0.516, 0], [s * 0.227, 0.492, -0.078], [s * 0.2, 0.409, -0.124]], 0.011)
}

function terraCotta(parent: T.Object3D, m: Materials) {
  lathe(parent, m.clay, [[0, 0], [0.183, 0], [0.204, 0.011], [0.212, 0.046], [0.201, 0.048],
    [0.192, 0.022], [0.174, 0.022], [0.169, 0.035], [0.221, 0.338], [0.242, 0.342],
    [0.246, 0.407], [0.244, 0.422], [0.218, 0.423], [0.215, 0.377]], [0, 0, 0], 56)
  ring(parent, m.clay, 0.234, 0.008, [0, 0.343, 0])
}

function tree(parent: T.Object3D, m: Materials, olive: boolean) {
  const rand = random(olive ? 16713 : 467)
  const tree = group(parent, olive ? [2.411, 0, -0.846] : [-2.415, 0, -1.007])
  if (olive) terraCotta(tree, m)
  else basket(tree, m)
  cylinder(tree, m.textured('plaster', '#2e2110', 1, 3, 3, 0.005), 0.219, 0.05, [0, 0.366, 0], 0.219, 44)
  const leaf = foliage(tree, olive ? 'olive' : 'ficus', 158)
  const bark = m.textured('rattan', olive ? '#7e6242' : '#725032', 0.87, 0.6, 0.12, 0.0028, true)
  const tip = material(olive ? '#716336' : '#635421', 0.9)
  const trunks: T.CatmullRomCurve3[] = []
  for (let i = 0; i < 3; i++) {
    const a = 2.13 * i
    const stem = new T.CatmullRomCurve3([[0.059 * Math.cos(a), 0.38, 0.052 * Math.sin(a)],
      [0.056 * Math.cos(a + 0.5), 0.589, 0.066 * Math.sin(a)],
      [0.085 * Math.cos(a + 0.66), 0.912, 0.073 * Math.sin(a - 0.24)],
      [0.142 * Math.cos(a - 0.25), 1.37, 0.099 * Math.sin(a + 0.44)],
      [0.162 * Math.cos(a), 1.934, 0.137 * Math.sin(a)]].map(p => vector(p as Point)))
    trunks.push(stem)
    for (let j = 0; j < 15; ++j) {
      const r = (olive ? 0.022 : 0.025) - 0.00129 * j
      rod(tree, bark, stem.getPoint(j / 15).toArray(), stem.getPoint((j + 1.02) / 15).toArray(), r, r - 0.001)
    }
  }
  const count = olive ? 45 : 38
  for (let i = 0; i < count; ++i) {
    const t = (i + 0.3) / count, h = (olive ? 0.69 : 0.91) + (olive ? 1.11 : 1.23) * t
    const a = i * 2.4 + rand() * 0.84
    const r = (0.245 + rand() * 0.21) * (0.98 - 0.6 * t ** 4)
    const origin = trunks[i % 3].getPoint((h - 0.66) / 1.5)
    const tipPos = new T.Vector3(Math.cos(a) * r, h - 0.05 + 0.14 * rand(), Math.sin(a) * r * 0.92)
    const mid = origin.clone().lerp(tipPos, 0.49).add(new T.Vector3(0.051 * rand(), 0.046, -0.057 * rand()))
    rod(tree, bark, origin.toArray(), mid.toArray(), 0.0084, 0.0047, 7)
    for (let j = 0; j < 3; ++j) {
      const extension = new T.Vector3(0.23 * (rand() - 0.5), 0.2 * rand() - 0.062, 0.25 * (rand() - 0.5))
      const end = tipPos.clone().add(extension)
      const elbow = mid.clone().lerp(end, 0.52).addScaledVector(extension, 0.29)
      rod(tree, tip, mid.toArray(), elbow.toArray(), 0.0045, 0.0026, 6)
      rod(tree, tip, elbow.toArray(), end.toArray(), 0.0025, 0.0015, 5)
      const pairs = olive ? 11 : 7
      for (let k = 0; k < pairs; k++) {
        const base = elbow.clone().lerp(end, Math.min(1, (k + 0.5) / pairs))
        const phi = k * 2.42 + j * 2.15 + a + rand() * 0.65
        const direction = new T.Vector3(Math.cos(phi), (olive ? -0.06 : -0.53) + 1.34 * rand(), Math.sin(phi))
        if (k === pairs - 1) direction.y += 1.2
        const len = (olive ? 0.069 : 0.09) + rand() * (olive ? 0.079 : 0.081)
        leaf.sprout(base, direction, len, len * (olive ? 0.23 : 0.577), 0.45 + 0.44 * t + 0.33 * base.z)
      }
    }
  }
  leaf.finish()
}

function whitePot(obj: T.Object3D, m: Materials) {
  lathe(obj, m.cream, [[0, 0], [0.073, 0], [0.086, 0.004], [0.093, 0.017], [0.094, 0.066],
    [0.091, 0.178], [0.09, 0.197], [0.093, 0.207], [0.09, 0.215], [0.082, 0.215],
    [0.081, 0.209], [0.083, 0.172]])
  cylinder(obj, m.darkWood, 0.082, 0.021, [0, 0.179, 0])
}

function snakePlant(parent: T.Object3D, m: Materials) {
  const obj = group(parent, [-1.174, 0, 0.05])
  whitePot(obj, m)
  const rand = random(42)
  const blade = canvas(128, 384, ctx => {
    ctx.fillStyle = '#244727'; ctx.fillRect(0, 0, 128, 384)
    for (let i = 0; i < 200; i++) {
      const y = 384 * rand()
      ctx.strokeStyle = `rgba(142,165,84,${rand() * 0.53})`
      ctx.lineWidth = 1 + rand() * 4
      ctx.beginPath(); ctx.moveTo(0, y)
      for (let x = 0; x < 140; x += 8) ctx.lineTo(x, y + 8 * rand() - 4)
      ctx.stroke()
    }
    ctx.fillStyle = '#ddb53b'
    ctx.fillRect(0, 0, 7, 384); ctx.fillRect(120, 0, 8, 384)
  })
  const green = material('#ffffff', 0.49, 0, { map: blade, side: T.DoubleSide })
  for (let i = 0; i < 15; i++) {
    const a = i * 2.38
    const reach = 0.017 + 0.132 * (i / 15) ** 0.7
    const h = 0.36 - reach + rand() * 0.127
    const curve = 0.67 * (rand() - 0.5)
    const geo = grid(5, 12, (u, v) => {
      const w = (u - 0.5) * (1 - v ** 4) ** 0.78 * 0.064
      return [w * Math.cos(v * curve) + 0.01 * Math.sin(4 * v), v * h,
        reach * (0.15 + v ** 1.53) + Math.abs(w) * 0.38 + w * Math.sin(v * curve)]
    })
    mesh(obj, geo, green, [0, 0.182, 0]).rotation.y = a
  }
}

function ivy(parent: T.Object3D, m: Materials) {
  const obj = group(parent, [1.163, 0, 0.119])
  whitePot(obj, m)
  const rand = random(1589)
  const leaves = foliage(obj, 'ivy', 351)
  const stem = material('#516722', 0.87)
  for (let i = 0; i < 17; i++) {
    const a = 2.4 * i, x = Math.cos(a), z = Math.sin(a)
    const r = 0.132 + 0.091 * rand()
    const start = new T.Vector3(x * 0.04, 0.19, z * 0.04)
    const bend = new T.Vector3(x * 0.124, 0.318 + rand() * 0.05, z * 0.123)
    const end = new T.Vector3(x * r, 0.17 + 0.106 * rand(), z * r)
    const path = [start, bend, end]
    if (z > 0.49 || x > 0.77) {
      end.z = 0.22; end.y = 0.175
      const len = 0.176 + rand() * 0.468
      path.push(new T.Vector3(end.x - 0.077, -0.094, 0.241), new T.Vector3(end.x - 0.17, -len, 0.206))
    }
    const vine = new T.CatmullRomCurve3(path)
    tube(obj, stem, path.map(p => p.toArray()), 0.0017)
    const count = Math.floor(19 * vine.getLength())
    for (let j = 0; j < count; j++) {
      const t = (j + 0.4) / count, p = vine.getPointAt(t)
      const len = (0.053 + rand() * 0.065) * (1 - Math.max(0, -p.y) * 0.78)
      const phi = j * 3.6 + rand()
      const d = new T.Vector3(Math.cos(phi), p.y < 0.2 ? -1.17 : rand() * 1.2 - 0.86, Math.sin(phi))
      leaves.sprout(p, d, len, len * 0.84, 1.03 - t * 0.18)
    }
  }
  leaves.finish()
}

export function plants(parent: T.Scene, surface: T.Group, m: Materials) {
  tree(parent, m, false)
  tree(parent, m, true)
  snakePlant(surface, m)
  ivy(surface, m)
}