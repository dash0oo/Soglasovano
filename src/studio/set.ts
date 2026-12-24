import * as T from 'three'
import { createMaterials } from './materials'
import { chairs } from './chairs'
import { room } from './room'
import { sideboard } from './sideboard'
import { coffeeTable, endTable } from './tables'
import { plants } from './plants'
import { floorLamp, orbLamp } from './lamps'
import { lighting, reflections } from './rig'

export const defaults = { studio: 1, daylight: 1, lamps: 1, onAir: 1 }
export type Lighting = typeof defaults
export type Animate = (time: number, light: Lighting) => void

export async function createSet() {
  const scene = new T.Scene()
  scene.background = new T.Color('#18191b')
  scene.environment = reflections()
  const m = await createMaterials()
  const animations: Animate[] = [room(scene, m)]
  const cabinet = sideboard(scene, m)
  plants(scene, cabinet.surface, m)
  chairs(scene, m)
  animations.push(cabinet.animate, coffeeTable(scene, m), endTable(scene, m))
  animations.push(floorLamp(scene, m), orbLamp(scene, m), lighting(scene, m))

  return {
    scene,
    tick(time: number, light: Lighting) {
      animations.forEach(fn => fn(time, light))
    },
  }
}