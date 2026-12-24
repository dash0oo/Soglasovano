import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Point } from './model'

export const softboxes: Point[] = [[-1.82, 2.8, -0.48], [1.82, 2.8, -0.48]]
type Solid = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
type Surface = { obj: Solid; x: number; y: number; w: number; h: number }

// The static set uses a visibility atlas rather than hard, camera-dependent shadow maps.
// Big planes get a rectangular lightmap, rounded and upholstered pieces get one sample per vertex.
export function shadowLayout(scene: T.Scene) {
  const solids: Solid[] = [], shapes: Solid[] = [], surfaces: Surface[] = []
  let vertexCount = 0
  scene.updateMatrixWorld(true)
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return
    if (obj.castShadow) solids.push(obj as Solid)
    if (!obj.receiveShadow || obj instanceof T.InstancedMesh) return
    if (obj.userData.surface) {
      const [w, h] = obj.userData.surface
      surfaces.push({ obj: obj as Solid, w, h, x: 0, y: 0 })
    } else {
      shapes.push(obj as Solid)
      vertexCount += obj.geometry.attributes.position.count
    }
  })
  const width = 2048
  const firstRow = Math.ceil((vertexCount + 1) / width)
  let x = 0, y = firstRow, row = 0
  surfaces.sort((a, b) => b.h - a.h)
  for (const s of surfaces) {
    if (x + s.w > width) { x = 0; y += row; row = 0 }
    s.x = x
    s.y = y
    x += s.w
    row = Math.max(row, s.h)
  }
  const height = y + row
  return { width, height, shapes, surfaces, vertexCount, solids }
}

function useAtlas(mat: T.MeshStandardMaterial, atlas: T.Texture) {
  const nap = mat.userData.nap ?? 0
  const surface = mat.userData.surfaceFinish as string | undefined
  mat.customProgramCacheKey = () => `mask-${nap}-${surface}`
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.shadowAtlas = { value: atlas }
    const common = 'uniform sampler2D shadowAtlas; varying vec3 vMask;\n'
    shader.vertexShader = 'attribute vec3 lightMask; varying vec3 vMask;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      vMask = lightMask;`)
    // G and B are visibility integrated over the two diffuser discs. R is hemispherical access.
    const lighting = T.ShaderChunk.lights_fragment_begin.replace(
      'getSpotLightInfo( spotLight, geometryPosition, directLight );',
      `getSpotLightInfo( spotLight, geometryPosition, directLight );
      directLight.color *= (UNROLLED_LOOP_INDEX == 0) ? mask.g : mask.b;`)
    shader.fragmentShader = common + shader.fragmentShader
      .replace('#include <lights_fragment_begin>', `
        vec3 mask = vMask.r < 0.0 ? texture2D(shadowAtlas, vec2(-vMask.r, vMask.g)).rgb : vMask;
        ${lighting}`)
      .replace('#include <aomap_fragment>', `
        float occlusion = max(0.028, mask.r);
        ${surface ? 'occlusion *= mix(0.65, 1.0, 0.5 * (mask.g + mask.b));' : ''}
        #ifdef PHONG
          if (shininess > 8.5) {
            vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
            float feather = clamp(2.25 / shininess, 0.04, 0.29);
            vec2 a = abs(r.xy - vec2(-0.53, 0.5)) - vec2(0.105, 0.148);
            vec2 b = abs(r.xy - vec2(0.67, 0.36)) - vec2(0.048, 0.165);
            float d = min(max(a.x, a.y), max(b.x, b.y));
            float glint = (1.0 - smoothstep(-feather, feather, d)) * max(r.z, 0.0);
            float fresnel = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
            reflectedLight.indirectSpecular += specular * ambientLightColor *
              (glint * min(0.49 * shininess, 24.0) + 1.65 * fresnel + 0.066);
          }
          reflectedLight.indirectDiffuse += 0.0028 * ambientLightColor;
        #endif
        reflectedLight.indirectDiffuse *= pow(occlusion, 1.87);
        reflectedLight.directDiffuse *= mix(0.091, 1.0, pow(occlusion, 1.35));
        reflectedLight.indirectSpecular *= occlusion * occlusion;
        reflectedLight.directSpecular *= mix(0.08, 1.0, occlusion);
        ${nap ? `
        float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6);
        reflectedLight.directSpecular += ${nap} * edge * (reflectedLight.directDiffuse + 0.025) * occlusion;` : ''}
      `)
      .replace('#include <opaque_fragment>', `
        ${surface === 'rug' ? 'outgoingLight *= vec3(0.78, 1.1, 1.67);' : ''}
        ${surface === 'floor' ? 'outgoingLight *= vec3(0.88, 0.87, 0.89);' : ''}
        #include <opaque_fragment>`)
  }
}

export function applyShadows(scene: T.Scene, atlas: T.Texture) {
  const { width, height, shapes, surfaces, vertexCount } = shadowLayout(scene)
  const image = atlas.image as HTMLImageElement
  if (image.width !== width || image.height !== height) return false
  atlas.minFilter = atlas.magFilter = T.LinearFilter
  atlas.flipY = false
  atlas.generateMipmaps = false
  const materials = new Set<T.MeshStandardMaterial>()
  // Unpack the non-planar samples once. This avoids a texture fetch for every vertex
  // on every frame, including those on the back of the set.
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.ceil((vertexCount + 1) / width)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const data = ctx.getImageData(0, 0, width, canvas.height).data
  let index = 4
  for (const obj of shapes) {
    const attr = new T.Uint8BufferAttribute(obj.geometry.attributes.position.count * 3, 3, true)
    for (let i = 0; i < attr.count; ++i, index += 4) {
      attr.array[i * 3] = data[index]
      attr.array[i * 3 + 1] = data[index + 1]
      attr.array[i * 3 + 2] = data[index + 2]
    }
    obj.geometry.setAttribute('lightMask', attr)
    materials.add(obj.material)
  }
  for (const { obj, x, y, w, h } of surfaces) {
    const uv = obj.geometry.attributes.uv
    const attr = new T.Float32BufferAttribute(uv.count * 3, 3)
    for (let i = 0; i < attr.count; ++i) {
      attr.setXY(i, -(x + 0.5 + uv.getX(i) * (w - 1)) / width,
        (y + 0.5 + uv.getY(i) * (h - 1)) / height)
    }
    obj.geometry.setAttribute('lightMask', attr)
    materials.add(obj.material)
  }
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || !materials.has(obj.material) || obj.geometry.attributes.lightMask) return
    const neutral = new T.Uint8BufferAttribute(obj.geometry.attributes.position.count * 3, 3, true)
    neutral.array.fill(255)
    obj.geometry.setAttribute('lightMask', neutral)
  })
  materials.forEach((mat) => useAtlas(mat, atlas))
  return true
}

// Batch static parts in world space. Lights, sprites and instanced foliage remain independent.
export function batch(scene: T.Scene) {
  const parts = new Map<string, T.Mesh[]>()
  scene.updateMatrixWorld(true)
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh) || child instanceof T.InstancedMesh || child.userData.control) return
    const { geometry, material } = child
    if (material.transparent) return
    const key = `${material.uuid}/${!!geometry.index}/${geometry.attributes.lightMask?.array.constructor.name}/${child.castShadow}`
    if (!parts.has(key)) parts.set(key, [])
    parts.get(key)!.push(child)
  })
  for (const list of parts.values()) {
    if (list.length < 2) continue
    const geos = list.map((obj) => obj.geometry.applyMatrix4(obj.matrixWorld))
    const merged = mergeGeometries(geos)
    if (!merged) continue
    const result = new T.Mesh(merged, list[0].material)
    result.castShadow = list[0].castShadow
    result.receiveShadow = list[0].receiveShadow
    scene.add(result)
    for (const obj of list) {
      obj.removeFromParent()
      obj.geometry.dispose()
    }
  }
  // Draw the large, mostly occluded room surfaces last to take advantage of early depth rejection.
  scene.traverse(obj => {
    if (obj instanceof T.Mesh && obj.userData.surface) obj.renderOrder = 1
    if (obj instanceof T.Mesh && obj.material.userData.backdrop) obj.renderOrder = 2
  })
}

// Software WebGL has no dedicated GPU. Use the same lights and baked penumbras,
// but skip environment filtering and approximate the panel's bounce with an ambient term.
export function lightweightMaterials(scene: T.Scene) {
  scene.environment?.dispose()
  scene.environment = null
  const replacements = new Map<T.MeshStandardMaterial, T.MeshPhongMaterial>()
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const mat = obj.material
    if (mat.map) mat.map.anisotropy = mat.userData.surfaceFinish === 'rug' ? 4 : 1
    if (!(mat instanceof T.MeshStandardMaterial)) return
    const metal = mat.metalness > 0.4
    if (!replacements.has(mat)) {
      const fast = new T.MeshPhongMaterial({
        color: mat.color.clone().multiplyScalar(metal ? 0.85 : 1), map: mat.map, side: mat.side,
        shininess: 2 / (mat.roughness * mat.roughness), alphaTest: mat.alphaTest,
        specular: metal ? '#665449' : '#373634', emissive: mat.emissive, emissiveMap: mat.emissiveMap,
      })
      fast.onBeforeCompile = mat.onBeforeCompile
      fast.customProgramCacheKey = mat.customProgramCacheKey
      replacements.set(mat, fast)
    }
    const fast = replacements.get(mat)!
    obj.material = fast
    obj.onBeforeRender = () => { fast.emissiveIntensity = mat.emissiveIntensity }
  })
  const fill = new T.AmbientLight('#fff2e9', 0.68)
  scene.add(fill)
  return fill
}