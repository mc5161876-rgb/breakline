import { assetUrl } from './asset-url.js'
// Only the selected body travels over the network. A lobby, replay and
// victory scene share the same immutable bind geometry and texture maps.
const models = {
  Infantry: ['rifle', 'squad'],
  Commando: ['rifle', 'squad'],
  Football: ['tee', 'athlete'],
  Tracker: ['race', 'pool'],
  Samurai: ['shogun', 'ronin'],
  Ninja: ['shinobi', 'shadow'],
  Executive: ['contract', 'broker'],
  Rapper: ['bomber', 'street'],
  Swimmer: ['sprint', 'pool'],
  Elf: ['ranger', 'quiver'],
  Farmer: ['harvest', 'field'],
  Beekeeper: ['bomber'],
  BoxKnight: ['bomber'],
  Claus: ['santa', 'holly'],
  Toymaker: ['hammer', 'wrench'],
  ChristmasElf: ['pine', 'berry'],
}

// A decoded character can hold several large colour, normal and roughness
// bitmaps as well as GPU copies. Keep the smaller GLB for quick revisits.
// Only unused, older costumes are eligible. Actors in a paused replay or
// a hidden lobby still own their textures until the next costume change.
const files = new Map()
const saved = new Map()
const spare = 4
const grace = 12_000
let timer
function trim() {
  clearTimeout(timer)
  const rest = []
  for (const body of saved.values()) {
    for (const ref of body.worn) if (!ref.deref()) body.worn.delete(ref)
    if (!body.worn.size) rest.push(body)
  }
  const now = performance.now()
  rest.sort((a, b) => a.used - b.used)
  for (const body of rest.slice(0, Math.max(0, rest.length - spare))) {
    const delay = body.used + grace - now
    if (delay > 0) {
      timer = setTimeout(trim, Math.ceil(delay))
      timer.unref?.()
      break
    }
    saved.delete(body.id)
    body.geometry.dispose()
    const bitmaps = new Set()
    for (const texture of new Set(Object.values(body.material))) {
      if (!texture?.isTexture) continue
      bitmaps.add(texture.image)
      texture.dispose()
    }
    for (const image of bitmaps) image?.close?.()
    for (const material of body.variants.values()) material.dispose()
    body.material.dispose()
  }
}

export function wearRole(state, next) {
  if (state.loaded === next) return
  if (state.loaded) {
    state.loaded.worn.delete(state.wearer)
    state.loaded.used = performance.now()
  }
  state.loaded = next
  if (next) {
    state.wearer ??= typeof WeakRef === 'function' ? new WeakRef(state) : { deref: () => true }
    next.worn.add(state.wearer)
  }
  trim()
}
const pending = new Map()
const targets = [
  'Pelvis',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
  'Torso',
  'LeftArm',
  'LeftForeArm',
  'RightArm',
  'RightForeArm',
]

export function roleModel(kit) {
  if (!kit?.role || !Object.hasOwn(models, kit.role)) return
  return models[kit.role][kit.sex === 'Female' ? 1 : 0]
}

async function fetchBody(key) {
  const { GLTFLoader } = await import('./GLTFLoader.js')
  let file = files.get(key)
  if (!file) {
    const response = await fetch(new URL(assetUrl('./crew-' + key + '.glb'), import.meta.url))
    if (!response.ok) throw new Error('No outfit ' + key)
    file = await response.arrayBuffer()
  }
  const gltf = await new GLTFLoader().parseAsync(file, '')
  const mesh = gltf.scene.getObjectByName('Crew')
  if (
    !mesh?.isSkinnedMesh ||
    mesh.skeleton.bones.length !== targets.length ||
    targets.some((joint, i) => joint !== mesh.skeleton.bones[i].name)
  ) {
    throw new Error('Incompatible outfit ' + key)
  }
  const { geometry, material } = mesh
  if (!geometry.hasAttribute('_pattern')) throw new Error('Missing fabric pattern')
  material.vertexColors = false
  material.map.anisotropy = 4
  files.set(key, file)
  saved.set(key, {
    id: key,
    geometry,
    material,
    variants: new Map(),
    worn: new Set(),
    used: performance.now(),
  })
  trim()
}

export async function prepareRole(kit) {
  if (!kit?.role) return true
  const key = roleModel(kit)
  if (!key) return false
  const ready = saved.get(key)
  if (ready) {
    ready.used = performance.now()
    return true
  }
  if (!pending.has(key)) {
    pending.set(
      key,
      fetchBody(key)
        .then(
          () => true,
          () => false,
        )
        .finally(() => pending.delete(key)),
    )
  }
  return pending.get(key)
}

export function roleBody(kit) {
  return saved.get(roleModel(kit))
}
