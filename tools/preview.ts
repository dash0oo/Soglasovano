import * as T from 'three'
import { createSet, defaults } from '../src/studio/set'
import { applyShadows, batch } from '../src/studio/shadows'
import '@fontsource/yellowtail/latin-400.css'

export async function renderFrame(eye: number, target: number, gate: number) {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  document.body.style.margin = '0'
  document.body.appendChild(renderer.domElement)
  await document.fonts.load('128px Yellowtail')
  renderer.setSize(innerWidth, innerHeight)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.17
  const [set, map] = await Promise.all([createSet(), new T.TextureLoader().loadAsync('/maps/visibility.png')])
  if (!applyShadows(set.scene, map)) throw new Error('Rebake visibility.png before rendering previews.')
  batch(set.scene)
  const fov = Math.atan(gate / 11.2) * 360 / Math.PI
  const camera = new T.PerspectiveCamera(fov, innerWidth / innerHeight, 0.058, 34)
  camera.position.set(0, eye, 5.6)
  camera.lookAt(0, target, 0)
  set.tick(0, defaults)
  renderer.render(set.scene, camera)
  return renderer.domElement.toDataURL('image/webp', 0.935)
}