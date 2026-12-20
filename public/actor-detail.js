// Swap only the index list for a draw. All views keep the original skeleton,
// vertex attributes, silhouette bounds and hit tests. Costumes use other
// topology and always stay on their original geometry.
import { BufferAttribute } from './three.js'
import { assetUrl } from './asset-url.js'

const levels = new WeakMap()
const configured = new WeakSet()
let pending
export async function prepareDetail(assets) {
  if (!assets?.rival || !assets.flint) return
  try {
    pending ??= fetch(assetUrl('./actor-detail.bin'), { priority: 'low' }).then((r) => {
      if (!r.ok) throw Error('Optional index data unavailable')
      return r.arrayBuffer()
    })
    const data = new Uint16Array(await pending)
    let at = 0
    for (const body of [
      assets.rival.getObjectByName('Harbor'),
      assets.flint.getObjectByName('Flint'),
    ]) {
      const geometry = body?.geometry
      const [count, low, high, far, shadow] = data.subarray(at, at + 5)
      at += 5
      const end = at + 3 * (far + shadow)
      if (!far || !shadow || end > data.length) return
      if (
        geometry?.attributes.position.count === count &&
        !levels.has(geometry) &&
        geometry.index.array.reduce((h, i) => Math.imul(h ^ i, 16777619) >>> 0, 2166136261) ===
          low + high * 65536 &&
        data.subarray(at, end).every((i) => i < count)
      ) {
        levels.set(geometry, {
          full: geometry.index,
          far: new BufferAttribute(data.subarray(at, at + 3 * far), 1),
          shadow: new BufferAttribute(data.subarray(at + 3 * far, end), 1),
        })
      }
      at = end
    }
  } catch {
    // An offline, older or partial bundle keeps using the full model.
    pending = undefined
  }
}

// A slow frame on entry should never change the distance threshold. Wait
// for sustained load, and recover slowly to avoid flickering between levels.
export function detailBudget() {
  let debt = 0,
    stressed = false
  return (elapsed) => {
    if (elapsed > 0 && elapsed < 0.08) {
      debt = Math.max(0, Math.min(1, debt + (elapsed > 0.021 ? elapsed : -elapsed * 0.25)))
      if (debt >= 0.75) stressed = true
      if (debt <= 0.05) stressed = false
    }
    return stressed ? 125 : 92
  }
}

export function actorDetail(mesh, camera, pixelLimit) {
  if (!mesh.isSkinnedMesh || configured.has(mesh) || !['Harbor', 'Flint'].includes(mesh.name))
    return
  configured.add(mesh)
  let distant = false
  mesh.onBeforeShadow = (_r, _o, _c, _s, g) => {
    const level = levels.get(g)
    if (level) g.index = level.shadow
  }
  mesh.onBeforeRender = (r, _s, c, g) => {
    const level = levels.get(g)
    if (!level) return
    const depth =
      -mesh.matrixWorld.elements[12] * c.matrixWorldInverse.elements[2] -
      mesh.matrixWorld.elements[13] * c.matrixWorldInverse.elements[6] -
      mesh.matrixWorld.elements[14] * c.matrixWorldInverse.elements[10] -
      c.matrixWorldInverse.elements[14]
    const height =
      (0.93 * r.domElement.height * c.projectionMatrix.elements[5]) / Math.max(0.1, depth)
    // Never reduce detail in a scope, outline, locker, or a close view.
    distant =
      c === camera && c.fov >= 71.99 && depth > 13 && height < pixelLimit() + (distant ? 8 : -8)
    if (distant) g.index = level.far
  }
  const reset = () => {
    const level = levels.get(mesh.geometry)
    if (level) mesh.geometry.index = level.full
  }
  mesh.onAfterShadow = mesh.onAfterRender = reset
}
