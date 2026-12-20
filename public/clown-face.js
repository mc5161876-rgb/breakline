import * as T from './three.js'
import { roleModel } from './role-models.js'

// Centre of the bridge beneath the rubber nose in each fitted GLB's
// original bind space, in millimetres. A shared body has a shared fit.
// The original UVs, face paint coordinates and materials stay untouched.
const bridge = {
  rifle: [29, 1597, -220],
  squad: [18, 1611, -203],
  tee: [8, 1605, -247],
  athlete: [14, 1582, -186],
  race: [18, 1611, -214],
  pool: [16, 1598, -199],
  shogun: [35, 1556, -199],
  ronin: [9, 1599, -185],
  shinobi: [21, 1606, -199],
  shadow: [30, 1568, -166],
  contract: [35, 1588, -212],
  broker: [18, 1597, -216],
  bomber: [36, 1601, -204],
  street: [29, 1555, -212],
  sprint: [18, 1611, -214],
  ranger: [9, 1625, -210],
  quiver: [15, 1594, -192],
  harvest: [37, 1627, -248],
  field: [13, 1609, -177],
  broadcast: [8, 1622, -219],
  track: [16, 1617, -198],
  santa: [14, 1630, -211],
  holly: [12, 1602, -211],
  hammer: [17, 1638, -285],
  wrench: [12, 1604, -212],
  pine: [11, 1623, -187],
  berry: [18, 1628, -166],
}

const crops = new WeakMap()

// Heads move rigidly with the torso in these rigs. Keep just the triangles
// between the collar and wig. This also keeps the face shader identical to
// gameplay and avoids drawing an entire second outfit under the overalls.
function cropped(source, [x, y, z], details) {
  if (crops.has(source)) return crops.get(source)
  const gear = !!details
  const p = source.attributes.position
  const points = []
  const ids = new Int32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 1000 - x,
      h = p.getY(i) * 1000 + (gear ? 916 : 0) - y,
      depth = p.getZ(i) * 1000 - z
    if (
      Math.abs(u) > 111 ||
      h < (gear ? -83 : -132) ||
      h > 117 ||
      depth > (gear ? 150 : 238) ||
      depth < -39
    )
      continue
    if (!gear && h > 42 && depth < -10) continue
    if (h < -86 && Math.abs(u) > 68) continue
    // Keep the shades and moustache. The coat lapels and boom mic would
    // cross the gathered collar or the glove on its way up to the horn.
    if (details === 'Rapper' && (h < -5 || h > 69)) continue
    if (details === 'Commando' && h > 59) continue
    if (details === 'DrDisrespect' && h < -32 && u > 14 && (depth < 20 || u > 66)) continue
    points.push(i)
    ids[i] = points.length
  }
  const index = source.index.array
  const faces = []
  for (let i = 0; i < index.length; i += 3) {
    const a = ids[index[i]],
      b = ids[index[i + 1]],
      c = ids[index[i + 2]]
    if (a && b && c) faces.push(a - 1, b - 1, c - 1)
  }
  const shape = new T.BufferGeometry()
  shape.setIndex(faces)
  for (const [name, attr] of Object.entries(source.attributes)) {
    if (name.startsWith('skin')) continue
    const data = new attr.array.constructor(points.length * attr.itemSize)
    const copy = new T.BufferAttribute(data, attr.itemSize, attr.normalized)
    for (let i = 0; i < points.length; i++)
      for (let j = 0; j < attr.itemSize; j++)
        copy.setComponent(i, j, attr.getComponent(points[i], j))
    shape.setAttribute(name, copy)
  }
  source.addEventListener('dispose', () => shape.dispose())
  crops.set(source, shape)
  return shape
}

const accents = new Set(['Commando', 'DrDisrespect', 'xQc', 'Tracker', 'Rapper', 'Executive'])
const fullBeard = new Set(['ranger', 'santa', 'hammer', 'harvest'])

// dress() still owns the original model, including late loads and cache
// leases. A second mesh on the same skeleton supplies the clown sleeves.
// Rebuild the small head group only after a new outfit actually arrives.
export function clownFace(body, cap, binding) {
  const actor = body.getObjectByName('Flint') ?? body.getObjectByName('Harbor')
  const coat = actor.clone()
  coat.name = 'Clown suit'
  actor.parent.add(coat)
  actor.visible = false
  const head = new T.Group()
  cap.add(head)
  const active = { value: 0 }
  const hands = body.getObjectByName('Gloves')
  let previous, accessory
  function fit() {
    // Skipping during the winning shot can remove and re-create a kit
    // before the next bow. The material can be cached across the switch,
    // but the old accessory will have been detached from the skeleton.
    if (previous === actor.material && (!accessory || accessory.parent)) return
    previous = actor.material
    accessory = null
    head.clear()
    const { role } = actor.userData
    const model = roleModel(actor.userData)
    const anchor = bridge[model]
    binding.visible = !fullBeard.has(model)
    active.value = Number(!!anchor)
    if (!anchor) return
    const [x, y, z] = anchor
    function add(mesh, gear) {
      const geometry = cropped(mesh.geometry, anchor, gear ? role : null)
      if (!geometry.index.count) return
      const face = new T.Mesh(geometry, mesh.material)
      face.position.set(0.004 - x / 1000, 1.618 - y / 1000 + (gear ? 0.916 : 0), -0.218 - z / 1000)
      face.name = gear ? 'Face details' : 'Clown face'
      head.add(face)
    }
    add(actor, false)
    // On these unarmed copies, dress() mounts the selected outfit's
    // accessories directly on each bone. Leave the cap group intact.
    for (const joint of actor.skeleton.bones)
      for (const piece of joint.children) {
        if (!piece.isMesh || piece === hands || piece === actor || piece === coat) continue
        accessory = piece
        piece.visible = false
        if (joint === cap.parent && accents.has(role)) add(piece, true)
      }
  }
  return { coat, active, fit }
}
