import * as T from 'three'

// A software GPU can take longer to shade the room than the steam takes to rise.
// Composite just these two small, projected plumes while its main buffer is at rest.
export function animatedSteam(scene: T.Scene, layer: HTMLDivElement) {
  const cups: { source: T.Mesh; ctx: CanvasRenderingContext2D }[] = []
  scene.traverse(node => {
    if (!(node instanceof T.Mesh) || !node.userData.steam) return
    const canvas = document.createElement('canvas')
    canvas.width = 82
    canvas.height = 128
    canvas.style.position = 'absolute'
    canvas.style.filter = 'blur(1.6px)'
    const ctx = canvas.getContext('2d')!
    layer.appendChild(canvas)
    node.visible = false
    cups.push({ source: node, ctx })
  })
  const pos = new T.Vector3()
  function project(camera: T.PerspectiveCamera, width: number, height: number, moving: boolean) {
    for (const { source, ctx: { canvas } } of cups) {
      pos.setFromMatrixPosition(source.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      const scale = -0.1 * height * camera.projectionMatrix.elements[5] / pos.z
      pos.applyMatrix4(camera.projectionMatrix)
      const visible = !moving && pos.z < 1 && pos.z > 0 && Math.abs(pos.x) < 1 &&
        Math.abs(pos.y) < 1 && camera.position.y > 0.83 && Math.abs(camera.position.x) < camera.position.z * 1.35
      canvas.hidden = !visible
      if (!visible) continue
      canvas.style.height = `${scale}px`
      canvas.style.width = `${scale * 0.64}px`
      canvas.style.transform = `translate(${(1 + pos.x) * width / 2 - scale * 0.32}px, ${(1 - pos.y) * height / 2 - scale / 2}px)`
    }
  }

  let last = 0
  function update(now: number) {
    if (now - last < 42) return
    last = now
    for (let c = 0; c < cups.length; ++c) {
      const { ctx } = cups[c]
      if (ctx.canvas.hidden) continue
      ctx.clearRect(0, 0, 82, 128)
      for (let i = 0; i < 3; i++) {
        const t = 0.001 * now + c * 3 + i * 1.619
        const wave = (t * 0.225) % 1
        for (let k = -18; k < 18; k++) {
          const v = wave + k / 110
          if (v <= 0 || v >= 1) continue
          const alpha = 0.023 * Math.sin(Math.PI * v) * (1 - v) * Math.exp(-k * k / 90)
          const x = 33 + 8 * i + (5 + 16 * v) * Math.sin(8 * v - t * 1.52)
          ctx.fillStyle = `rgba(254,245,240,${alpha})`
          ctx.beginPath(); ctx.arc(x, 128 * (1 - v), 3.8 + 8 * v, 0, Math.PI * 2); ctx.fill()
        }
      }
    }
  }
  return { project, update, dispose: () => layer.replaceChildren() }
}