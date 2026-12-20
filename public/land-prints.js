import * as T from './three.js'
import { canvas, texture } from './land-surface.js'

// The same display atlas can serve a tilted console, a chart table and a
// backlit wall. Batch the quads here so they keep UV alignment in nested
// local frames and share a single texture and draw call.
export function printAtlas(k, paint) {
  const ctx = canvas(1024, 1024),
    names = Object.keys(paint)
  names.forEach((name, i) => {
    ctx.save()
    ctx.translate((i % 2) * 512, Math.floor(i / 2) * 256)
    ctx.beginPath()
    ctx.rect(0, 0, 512, 256)
    ctx.clip()
    paint[name](ctx)
    ctx.restore()
  })
  const pos = [],
    uv = [],
    idx = []
  function display(name, x, y, z, w, h, angle = 0, pitch = 0) {
    const slot = names.indexOf(name)
    if (slot < 0 || slot >= 8) throw Error('Unknown print ' + name)
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, angle, 0, 'YXZ'))
    m.setPosition(x, y, z).premultiply(k.currentTransform())
    const v = new T.Vector3(),
      base = pos.length / 3
    for (const [u, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      v.set(w * (u - 0.5), h * (t - 0.5), 0).applyMatrix4(m)
      pos.push(v.x, v.y, v.z)
      uv.push(
        ((slot % 2) * 512 + 3 + 506 * u) / 1024,
        1 - (Math.floor(slot / 2) * 256 + 253 - 250 * t) / 1024,
      )
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setIndex(idx)
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    const map = texture(ctx)
    const mat = new T.MeshBasicMaterial({ map })
    const mesh = new T.Mesh(geo, mat)
    mesh.name = 'landscape • prints'
    k.group.add(mesh)
  }
  return { display, finish }
}
