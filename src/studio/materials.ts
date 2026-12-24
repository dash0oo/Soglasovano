import * as T from 'three'
import { material, pi } from './model'

const mapNames = ['walnut', 'velvet', 'knit', 'plaster', 'rattan', 'parquet', 'weave'] as const
type MapName = typeof mapNames[number]

export async function createMaterials() {
  const loader = new T.TextureLoader()
  const textures = new Map<MapName, T.Texture>()
  await Promise.all(mapNames.map(async (name) => {
 const map = await loader.loadAsync(`${import.meta.env.BASE_URL}maps/${name}.jpg`)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 6
    textures.set(name, map)
  }))

  function textured(name: MapName, color: string, roughness: number, u: number, v: number,
    relief = 0, vertical = false) {
    const map = textures.get(name)!.clone()
    map.repeat.set(u, v)
    if (vertical) map.rotation = pi * 0.5
    return material(color, roughness, 0, {
      map, bumpMap: relief ? map : null, bumpScale: relief,
    })
  }

  function wood(color: string, vertical = false, u = 0.55, v = 0.3) {
    return textured('walnut', color, 0.42, u, v, 0.00023, vertical)
  }

  function fabric(color: string, nap: number) {
    const cloth = textured('velvet', color, 0.9, 1.3, 1.18, 0.0008)
    cloth.userData.nap = nap
    return cloth
  }

  const wool = textured('knit', '#f69280', 0.96, 0.98, 0.42, 0.00165)
  wool.side = T.DoubleSide
  wool.userData.nap = 0.36
  const carpet = textured('weave', '#2E3A4A', 0.98, 1.44, 0.87, 0.004)
  carpet.userData.surfaceFinish = 'rug'
  const parquet = textured('parquet', '#B98A55', 0.58, 2.4, 2.4, 0.00195)
  parquet.userData.surfaceFinish = 'floor'
  return {
    wood, textured, fabric,
    frame: wood('#80401f', true, 0.44, 0.13),
    trim: wood('#934a25', false, 0.58, 0.11),
    caseWood: wood('#a75628', false, 1.25, 0.4),
    walnut: wood('#723b23', false, 0.68, 0.4),
    darkWood: wood('#60301c', true, 0.32, 0.11),
    brass: material('#ebb05b', 0.29, 0.74),
    bronze: material('#b58248', 0.34, 0.7),
    chrome: material('#b7b4ab', 0.28, 0.8),
    charcoal: material('#19191c', 0.36, 0.45),
    black: material('#101114', 0.69, 0.18),
    rubber: material('#0f0e12', 0.82),
    cream: material('#fff0d5', 0.33),
    porcelain: material('#fff3dd', 0.21),
    clay: textured('plaster', '#c05c2e', 0.78, 2, 0.68, 0.0009),
    glaze: material('#f5650b', 0.18, 0.08),
    wool,
    green: fabric('#0E4A3C', 0.74),
    orange: fabric('#E2631A', 0.42),
    cotton: fabric('#ff7812', 0.32),
    plaster: textured('plaster', '#0F3B2E', 0.97, 7, 2.6, 0.00135),
    parquet, carpet,
  }
}

export type Materials = Awaited<ReturnType<typeof createMaterials>>
