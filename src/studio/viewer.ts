import * as T from 'three'
import { cameraRig } from './camera'
import type { ViewState } from './camera'
import { createSet, defaults } from './set'
import type { Lighting } from './set'
import { applyShadows, batch, lightweightMaterials } from './shadows'
import { navigationMeshes } from './navigation'
import { animatedSteam } from './steam'

export type Control = keyof Lighting | 'audio'
export interface ViewerEvents {
  ready: (active: boolean) => void
  view: (name: ViewState) => void
  orbit: (auto: boolean) => void
  press: (action: Control) => void
}

function disposeScene(scene: T.Scene) {
  const materials = new Set<T.Material>()
  const textures = new Set<T.Texture>()
  if (scene.environment) textures.add(scene.environment)
  scene.traverse(node => {
    if (node instanceof T.SpotLight) node.dispose()
    if (node instanceof T.InstancedMesh) node.dispose()
    if (node instanceof T.Mesh || node instanceof T.Sprite) {
      if (node instanceof T.Mesh) node.geometry.dispose()
      materials.add(node.material)
    }
  })
  for (const mat of materials) {
    for (const item of Object.values(mat)) if (item instanceof T.Texture) textures.add(item)
    mat.dispose()
  }
  textures.forEach(tex => tex.dispose())
}

function clickableProps(canvas: HTMLCanvasElement, scene: T.Scene, camera: T.Camera, press: ViewerEvents['press']) {
  const ray = new T.Raycaster(), pointer = new T.Vector2()
  const active: T.Object3D[] = []
  scene.traverse(obj => { if (obj.userData.control) active.push(obj) })
  let down: { id: number; x: number; y: number } | undefined
  function pick(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    pointer.set((e.clientX - rect.left) * 2 / rect.width - 1, 1 - (e.clientY - rect.top) * 2 / rect.height)
    ray.setFromCamera(pointer, camera)
    return ray.intersectObjects(active, false)[0]?.object.userData.control as Control | undefined
  }
  function start(e: PointerEvent) {
    down = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : undefined
  }
  function move(e: PointerEvent) {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down = undefined
    canvas.style.cursor = e.buttons ? 'grabbing' : pick(e) ? 'pointer' : 'grab'
  }
  function end(e: PointerEvent) {
    canvas.style.cursor = 'grab'
    if (down?.id === e.pointerId && e.type === 'pointerup') {
      const action = pick(e)
      if (action) press(action)
    }
    down = undefined
  }
  const abort = new AbortController()
  const opts = { signal: abort.signal }
  canvas.addEventListener('pointerdown', start, opts)
  canvas.addEventListener('pointermove', move, opts)
  canvas.addEventListener('pointerup', end, opts)
  canvas.addEventListener('pointercancel', end, opts)
  return () => abort.abort()
}

export function mountStudio(canvas: HTMLCanvasElement, overlay: HTMLDivElement, events: ViewerEvents) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  if (!gl) throw new Error('WebGL 2 is unavailable')
  const context = gl
  const debug = context.getExtension('WEBGL_debug_renderer_info')
  const software = !!debug && /swiftshader|llvmpipe|software|lavapipe/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = software ? 1.235 : 1.17
  const camera = cameraRig(canvas, reduced || software, events.view, events.orbit)
  const sizes = new ResizeObserver(resize)
  let width = 0, height = 0, expired = false
  let raf = 0, last = 0, time = 0, lastDraw = 0, movingUntil = 0
  let ready = false, pending = true, scaled = false
  let set: Awaited<ReturnType<typeof createSet>> | undefined
  let atlas: T.Texture | null = null, fill: T.AmbientLight | undefined
  let detail: ReturnType<typeof navigationMeshes> | undefined
  let steam: ReturnType<typeof animatedSteam> | undefined
  let dimmer = 0
  let removePicking: (() => void) | undefined
  let fence: WebGLSync | null = null
  const target = { ...defaults }, level = { ...defaults }
  const keys = Object.keys(defaults) as (keyof Lighting)[]

  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    camera.resize(width, height)
    pending = true
  }
  resize()
  sizes.observe(canvas)

  function frame(now: number) {
    if (!set || expired) return
    raf = requestAnimationFrame(frame)
    if (document.hidden) return
    const dt = Math.min((now - (last || now)) / 1000, software ? 0.75 : 0.15)
    last = now
    if (!reduced) time += dt
    if (ready) steam?.update(now)
    let changed = camera.update(dt)
    for (const key of keys) {
      if (level[key] === target[key]) continue
      const next = T.MathUtils.damp(level[key], target[key], 12, dt)
      level[key] = reduced || software || Math.abs(next - target[key]) < 0.001 ? target[key] : next
      changed = true
    }
    if (changed) {
      if (ready && (!software || camera.inMotion())) movingUntil = now + 175
      pending = true
    }
    // Do not queue up full-size frames faster than a low-power device can present them.
    if (fence) {
      if (context.clientWaitSync(fence, 0, 0) === context.TIMEOUT_EXPIRED) return
      context.deleteSync(fence)
      fence = null
      if (!ready) { ready = true; events.ready(true) }
    }
    const moving = now < movingUntil || (scaled && camera.inMotion())
    const animate = !reduced && !software && now - lastDraw > 1000 / 30
    if (!pending && !animate && scaled === moving) return
    scaled = moving
    const pixels = software ? (moving ? 210000 : 1460000) : (moving ? 2050000 : 3480000)
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(pixels / (width * height)))
    const w = Math.round(width * ratio), h = Math.round(height * ratio)
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    detail?.setMotion(moving, level)
    if (fill) fill.intensity = 0.105 + 0.418 * level.studio + 0.165 * level.daylight
    set.tick(time, level)
    renderer.render(set.scene, camera.camera)
    steam?.project(camera.camera, width, height, moving)
    fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0)
    context.flush()
    if (!fence && !ready) { ready = true; events.ready(true) }
    lastDraw = now
    pending = false
  }

  async function load() {
    await document.fonts.load('128px Yellowtail').catch(() => {})
    const [studio, texture] = await Promise.all([createSet(),
       new T.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}maps/visibility.png`).catch(() => null)])
    if (expired) { disposeScene(studio.scene); texture?.dispose(); return }
    set = studio
    atlas = texture
    if (!atlas || !applyShadows(set.scene, atlas)) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFSoftShadowMap
      renderer.shadowMap.autoUpdate = false
      renderer.shadowMap.needsUpdate = true
      set.scene.traverse(obj => { if (obj instanceof T.SpotLight) obj.castShadow = true })
    }
    batch(set.scene)
    if (software) {
      fill = lightweightMaterials(set.scene)
      detail = navigationMeshes(set.scene)
      if (!reduced) steam = animatedSteam(set.scene, overlay)
    }
    removePicking = clickableProps(canvas, set.scene, camera.camera, events.press)
    raf = requestAnimationFrame(frame)
  }
  load().catch((error) => {
    if (!expired) { console.error(error); events.ready(false) }
  })
  return {
    orbit: camera.orbit,
    setView: camera.setView,
    nudge: camera.nudge,
    setLighting(value: Lighting) {
      if (software) {
        clearTimeout(dimmer)
        dimmer = window.setTimeout(() => Object.assign(target, value), 70)
      } else Object.assign(target, value)
    },
    dispose() {
      expired = true
      cancelAnimationFrame(raf)
      clearTimeout(dimmer)
      sizes.disconnect()
      removePicking?.()
      camera.dispose()
      if (fence) context.deleteSync(fence)
      detail?.dispose()
      steam?.dispose()
      if (set) disposeScene(set.scene)
      atlas?.dispose()
      renderer.dispose()
    },
  }
}

export type StudioViewer = ReturnType<typeof mountStudio>
