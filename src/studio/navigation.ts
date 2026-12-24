import * as T from 'three'
import type { Lighting } from './set'

// On CPUs, switch to a coarser index buffer during a drag. Re-use the actual vertices,
// normals, UVs and visibility samples so the interactive mesh stays aligned with the final one.
function clusteredIndex(geo: T.BufferGeometry) {
  const { position, normal } = geo.attributes
  const vertices = new Map<number, number>()
  const remap = new Uint32Array(position.count)
  for (let i = 0; i < position.count; i++) {
    const x = Math.round(position.getX(i) * 110), y = Math.round(position.getY(i) * 110)
    const z = Math.round(position.getZ(i) * 110)
    const dir = Math.round(normal.getX(i)) + 3 * Math.round(normal.getY(i)) + 9 * Math.round(normal.getZ(i))
    const key = ((x * 4096 + z) * 1024 + y) * 32 + dir
    let idx = vertices.get(key)
    if (idx === undefined) { vertices.set(key, i); idx = i }
    remap[i] = idx
  }
  const index = geo.index?.array
  const count = index ? index.length : position.count
  const triangles: number[] = []
  for (let i = 0; i < count; i += 3) {
    const a = remap[index ? index[i] : i]
    const b = remap[index ? index[i + 1] : i + 1]
    const c = remap[index ? index[i + 2] : i + 2]
    if (a !== b && b !== c && c !== a) triangles.push(a, b, c)
  }
  return triangles.length < count * 0.9 ? triangles : null
}

function leafIndex(geo: T.BufferGeometry) {
  const segments = (geo as T.PlaneGeometry).parameters.heightSegments
  const rows = [0, Math.round(segments * 0.28), Math.round(segments * 0.73), segments]
  const indices: number[] = []
  for (let i = 0; i < rows.length - 1; ++i) {
    const a = rows[i] * 5, b = rows[i + 1] * 5
    for (const x of [0, 2]) indices.push(a + x, b + x, a + x + 2, b + x, b + x + 2, a + x + 2)
  }
  return indices
}

// Shade the coarse, curved parts at their vertices while dragging in a software renderer.
// The high-resolution material and its full reflection model return on pointer release.
function motionMaterial(base: T.MeshPhongMaterial, strength: T.Vector4, white: T.DataTexture) {
  const map = base.map ?? white
  map.updateMatrix()
  const fast = new T.ShaderMaterial({
    uniforms: {
      tint: { value: base.color }, albedo: { value: map }, transformUV: { value: map.matrix },
      levels: { value: strength },
    },
    side: base.side,
    vertexShader: `
      attribute vec3 lightMask;
      uniform vec4 levels;
      uniform mat3 transformUV;
      uniform vec3 tint;
      varying vec2 vUV;
      varying vec3 vColor;
      float lightAt(vec3 l, vec3 n) {
        float d = max(0.015, dot(l,l));
        return max(0., dot(n, l)) * inversesqrt(d) / d;
      }
      float keyAt(vec3 l, vec3 n, float s) {
        vec3 axis = vec3(s*.537, .799, -.27);
        return lightAt(l,n) * smoothstep(.584,.991,dot(axis,normalize(l)));
      }
      void main() {
        vec4 local = vec4(position,1.);
        vec3 albedo = tint;
        vec3 norm = normal;
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          norm = mat3(instanceMatrix) * norm;
          albedo *= instanceColor;
        #endif
        vec3 p = (modelMatrix * local).xyz;
        vec3 n = normalize(mat3(modelMatrix)*norm);
        float l = keyAt(vec3(-1.82,2.8,-.48)-p,n,-1.) * lightMask.g;
        float r = keyAt(vec3(1.82,2.8,-.48)-p,n,1.) * lightMask.b;
        float key = .39 * max(0.,dot(n,vec3(.53,.58,.62))) + 3.96*l + 5.1*r;
        float lamp = .54*lightAt(vec3(-1.664,1.596,-1.082)-p,n);
        float orb = .033*lightAt(vec3(-1.703,.668,.454)-p,n);
        float sign = .05*lightAt(vec3(0.,.73,-1.124)-p,n);
        float ao = lightMask.r;
        vec3 lit = vec3(.07 + levels.x*.214 + levels.y*.077) * ao * ao;
        lit += (.1 + .9*ao) * (key*levels.x*vec3(1.,.782,.56) +
          (lamp*vec3(1.,.566,.2)+orb*vec3(1.,.08,.72))*levels.z+sign*vec3(1.,.05,.09)*levels.w);
        vColor = lit * (albedo + 0.006);
        vUV = (transformUV * vec3(uv,1.)).xy;
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      varying vec2 vUV;
      uniform sampler2D albedo;
      void main(){
        gl_FragColor = vec4(vColor * texture2D(albedo,vUV).rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  Object.assign(fast.defaultAttributeValues, { lightMask: [1, 1, 1] })
  return fast
}

export function navigationMeshes(scene: T.Scene) {
  const switches: ((moving: boolean) => void)[] = []
  const strength = new T.Vector4(1, 1, 1, 1)
  const white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true
  const materials = new Map<T.MeshPhongMaterial, T.ShaderMaterial>()
  scene.traverse(obj => {
    if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshPhongMaterial)) return
    const geo: T.BufferGeometry = obj.geometry
    const mat = obj.material
    if (!mat.emissiveMap && !mat.alphaTest && !(geo.attributes.lightMask?.array instanceof Float32Array)) {
      if (!materials.has(mat)) materials.set(mat, motionMaterial(mat, strength, white))
      const proxy = materials.get(mat)!
      switches.push(moving => { obj.material = moving ? proxy : mat })
    }
    const instanced = obj instanceof T.InstancedMesh
    if (!instanced && geo.attributes.position.count < 350) return
    const coarse = instanced ? leafIndex(geo) : clusteredIndex(geo)
    if (!coarse) return
    const full = geo.index
    const index = geo.attributes.position.count < 65535 ?
      new T.Uint16BufferAttribute(coarse, 1) : new T.Uint32BufferAttribute(coarse, 1)
    switches.push(moving => { geo.index = moving ? index : full })
  })
  let active = false
  function setMotion(moving: boolean, lighting?: Lighting) {
    if (lighting) strength.set(lighting.studio, lighting.daylight, lighting.lamps, lighting.onAir)
    if (active !== moving) switches.forEach(set => set(moving))
    active = moving
  }
  return {
    setMotion,
    dispose() {
      setMotion(false)
      white.dispose()
      materials.forEach(mat => mat.dispose())
    },
  }
}