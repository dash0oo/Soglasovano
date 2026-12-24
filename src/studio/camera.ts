import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { vector } from './model'
import type { Point } from './model'

export const views = {
  front: 'Front view',
  wide: 'Full studio',
  left: 'Left angle',
  right: 'Right angle',
  detail: 'Close-up',
}
export type View = keyof typeof views
export type ViewState = View | 'free'

const clamp = T.MathUtils.clamp
const lerp = T.MathUtils.lerp
const min = new T.Vector3(-1.47, 0.3, -0.94)
const max = new T.Vector3(1.47, 2.34, 0.86)

function composition(view: View, aspect: number) {
  const portrait = clamp((1.12 - aspect) * 1.64, 0, 1)
  const targetHeight = 0.77 + 0.58 * portrait
  const cameras: Record<View, [Point, Point]> = {
    front: [[0, 1.317 + 0.61 * portrait, 5.6], [0, targetHeight, 0]],
    wide: [[0, 1.62 + 0.34 * portrait, 10.02 - 0.53 * portrait], [0, 1.468, 0]],
    left: [[-3.62, 1.74 + 0.52 * portrait, 4.58], [-0.04, targetHeight + 0.028, 0.03]],
    right: [[3.62, 1.74 + 0.52 * portrait, 4.58], [0.04, targetHeight + 0.028, 0.03]],
    detail: [[0.095, 1.14, 2.45], [0, 0.66 + 0.077 * portrait, 0.093]],
  }
  const [at, center] = cameras[view]
  const target = vector(center)
  return { target, offset: new T.Spherical().setFromVector3(vector(at).sub(target)) }
}

export function cameraRig(canvas: HTMLCanvasElement, reducedMotion: boolean,
  onView: (id: ViewState) => void, onAuto: (moving: boolean) => void) {
  const camera = new T.PerspectiveCamera(26, 1, 0.058, 34)
  camera.position.set(0, 1.32, 5.6)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = !reducedMotion
  controls.dampingFactor = 0.132
  controls.minDistance = 0.81
  controls.maxDistance = 10.6
  controls.minAzimuthAngle = -1.21
  controls.maxAzimuthAngle = 1.21
  controls.zoomSpeed = 0.93
  controls.panSpeed = 0.81
  controls.rotateSpeed = 0.52
  const offset = new T.Spherical()
  const displacement = new T.Vector3()
  let view: ViewState = 'front', auto = false, phase = 0, travel = false
  let amplitude = 0.8
  let from = composition('front', 1), to = from, fraction = 0
  let dirty = true

  function position(s: T.Spherical) {
    camera.position.setFromSpherical(s).add(controls.target)
    dirty = true
  }

  function bounds() {
    displacement.copy(controls.target)
    controls.target.clamp(min, max)
    camera.position.sub(displacement.sub(controls.target))
    const radius = Math.min(controls.getDistance(), controls.maxDistance)
    controls.minPolarAngle = Math.acos(clamp((3.37 - controls.target.y) / radius, 0, 0.999))
    controls.maxPolarAngle = Math.acos(clamp((0.085 - controls.target.y) / radius, -0.96, 0))
    // Keep the camera inside the side wings when dollying out, not behind the walls.
    const limit = Math.asin(clamp((6.12 - Math.abs(controls.target.x)) / radius, 0.05, 1))
    controls.minAzimuthAngle = -Math.min(1.21, limit)
    controls.maxAzimuthAngle = -controls.minAzimuthAngle
  }

  function free() {
    travel = false
    if (view !== 'free') { view = 'free'; onView(view) }
    if (auto) { auto = false; onAuto(false) }
    dirty = true
  }
  controls.addEventListener('change', () => { dirty = true })
  let dragging = false
  controls.addEventListener('start', () => { dragging = true })
  controls.addEventListener('end', () => { dragging = false })
  controls.addEventListener('change', () => { if (dragging) free() })

  function setView(id: View, immediate = false) {
    if (auto) { auto = false; onAuto(false) }
    // Flush any remaining inertial offset before taking the start pose of the camera move.
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = !reducedMotion
    view = id
    onView(view)
    from = { target: controls.target.clone(), offset: new T.Spherical().setFromVector3(
      displacement.subVectors(camera.position, controls.target)) }
    to = composition(view, camera.aspect)
    fraction = 0
    travel = !immediate && !reducedMotion
    if (!travel) {
      controls.target.copy(to.target)
      position(to.offset)
      bounds()
      controls.update()
    }
    dirty = true
  }

  function resize(width: number, height: number) {
    const aspect = width / height
    const portrait = clamp((1.19 - aspect) * 1.43, 0, 1)
    const frame = Math.max(2.615, (4.56 - 0.95 * portrait) / aspect)
    camera.aspect = aspect
    camera.fov = 2 * Math.atan(frame / 11.2) * 180 / Math.PI
    camera.updateProjectionMatrix()
    if (view !== 'free') setView(view, true)
    dirty = true
  }

  function orbit() {
    if (auto) { free(); return }
    free()
    const azimuth = controls.getAzimuthalAngle()
    amplitude = Math.min(controls.maxAzimuthAngle, Math.max(0.8, Math.abs(azimuth)))
    phase = Math.asin(clamp(azimuth / amplitude, -1, 1))
    auto = true
    onAuto(true)
  }

  function nudge(key: string) {
    const steps: Record<string, Point> = {
      ArrowUp: [0, -0.043, 1], ArrowDown: [0, 0.043, 1],
      ArrowRight: [0.061, 0, 1], ArrowLeft: [-0.061, 0, 1],
      '+': [0, 0, 0.896], '=': [0, 0, 0.896], '-': [0, 0, 1.12],
    }
    const step = steps[key]
    if (!step) return false
    free()
    offset.setFromVector3(displacement.subVectors(camera.position, controls.target))
    offset.theta += step[0]
    offset.phi += step[1]
    offset.radius *= step[2]
    position(offset)
    return true
  }

  function update(dt: number) {
    if (travel) {
      fraction = Math.min(1, fraction + dt / 1.03)
      const t = fraction * fraction * (3 - 2 * fraction)
      controls.target.lerpVectors(from.target, to.target, t)
      offset.set(lerp(from.offset.radius, to.offset.radius, t),
        lerp(from.offset.phi, to.offset.phi, t), lerp(from.offset.theta, to.offset.theta, t))
      position(offset)
      travel = fraction < 1
    } else if (auto) {
      phase += dt * 0.152
      offset.setFromVector3(displacement.subVectors(camera.position, controls.target))
      offset.theta = T.MathUtils.damp(offset.theta, Math.sin(phase) * amplitude, 3.5, dt)
      position(offset)
    }
    bounds()
    controls.update()
    const changed = dirty
    dirty = false
    return changed
  }

  return { camera, setView, resize, orbit, nudge, update,
    inMotion: () => dragging || travel || auto,
    dispose: () => controls.dispose() }
}