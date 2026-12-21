import * as T from './three.js'
import { drawSettleMs, drawTiming } from './draw-timing.js'

// The imported receivers are one mesh. Build just the exposed moving pieces
// in receiver coordinates, with a dark track that stays on the gun.
const steel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.38 })
steel.name = 'Exposed action'
function assembly(name, parts) {
  const positions = [],
    colors = []
  for (const [x, y, z, w, h, d, color, tilt = 0] of parts) {
    const box = new T.BoxGeometry(w, h, d).toNonIndexed()
    box.rotateY(tilt).translate(x, y, z)
    positions.push(...box.attributes.position.array)
    const tint = new T.Color(color)
    for (let i = 0; i < 36; i++) colors.push(tint.r, tint.g, tint.b)
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shape.computeVertexNormals()
  const mesh = new T.Mesh(shape, steel)
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
export function mountHandle(root) {
  const id = root.name
  const black = 0x191d21,
    iron = 0x505960,
    edge = 0x929994
  let parts
  if (id === 'Ember') {
    root.add(
      assembly('Ember_Track', [
        [0.248, 0.154, -0.12, 0.032, 0.196, 1.56, black],
        [0.264, 0.048, -0.12, 0.026, 0.021, 1.56, iron],
      ]),
    )
    parts = [
      [0.276, 0.15, -0.54, 0.054, 0.157, 0.66, iron],
      [0.309, 0.152, -0.64, 0.097, 0.14, 0.224, black],
      [0.431, 0.158, -0.64, 0.274, 0.102, 0.124, iron, 0.16],
      [0.59, 0.17, -0.675, 0.176, 0.136, 0.193, iron, 0.32],
      [0.637, 0.177, -0.697, 0.086, 0.143, 0.203, edge, 0.32],
      [0.463, 0.218, -0.65, 0.285, 0.016, 0.089, edge, 0.16],
    ]
  } else if (id === 'Delta' || id === 'Swift') {
    const m4 = id === 'Delta',
      y = m4 ? 0.276 : 0.305,
      z = m4 ? 0.846 : 0.55
    parts = [
      [0, y, z - 0.34, 0.152, 0.078, 0.806, iron],
      [0, y, z, m4 ? 0.824 : 0.71, 0.117, 0.135, black],
      [-0.387, y, z - 0.035, 0.23, 0.139, 0.187, iron, -0.25],
      [0.356, y, z, 0.115, 0.128, 0.165, iron, 0.18],
      [-0.414, y + 0.068, z - 0.041, 0.142, 0.015, 0.114, edge, -0.25],
    ]
    for (let i = 0; i < 4; i++)
      parts.push([-0.468 + 0.045 * i, y, z + 0.063, 0.021, 0.096, 0.018, black])
  } else if (id === 'Surge') {
    parts = [
      [0, 0.357, -1.124, 0.16, 0.266, 0.134, iron],
      [-0.151, 0.49, -1.124, 0.435, 0.113, 0.176, black],
      [-0.34, 0.49, -1.124, 0.083, 0.135, 0.19, edge],
    ]
  } else return
  const handle = assembly(id + '_Handle', parts)
  root.add(handle)
  return handle
}

// Forward latch / rear latch times are shared with the sound envelopes.
// Each wrist path is relative to its own grip, never the world camera.
// prettier-ignore
const paths={
  // travel, palm socket xyz, wrist roll, gun roll, yaw, pitch, horizontal shift
  Lever:[.44,-.46,.13,-.63,.73,-.48,.25,.10,-.42],
  Belt:[.67,-.82,-.09,-.636,.81,-.62,.27,.09,-.58],
  Ember:[.88,.93,.07,-.30,1.52,-.72,-.94,.026,-1.17],
  Delta:[.72,-.556,.149,.84,.81,-.68,.42,.04,-.58],
  Swift:[.56,-.54,.16,.55,.47,-.44,.25,.165,-.38],
  Surge:[.68,-.46,.34,-1.124,1.08,-.93,.38,-.06,-.72],
  Ridge:[.7,-.79,-.12,-.5,.56,-.53,.28,.056,-.52],
  Quarry:[.7,-.79,-.12,-.73,.83,-.76,.34,-.035,-.66],
  Cove:[.323,-.36,.016,.44,.66,-.47,.4,.19,-.63],
  Deagle:[.415,-.4,.055,.44,.91,-.75,.49,.07,-.71],
  Spas:[.824,0,0,0,0,-.105,.195,.135,-.29],
  Tempest:[.31,-.55,.014,-1.1,.68,-.58,.355,.044,-.62],
}
const smooth = T.MathUtils.smoothstep
// Sample the same action for the local glove, world model and replay.
export function actionPose(id, age) {
  const [meet, seat] = drawTiming[id]
  const pump = id === 'Spas',
    bolt = id === 'Ridge' || id === 'Quarry'
  const spring = seat - (pump ? 113 : bolt ? 107 : 74)
  const pull =
    smooth(age, meet + (bolt ? 45 : 0), spring - (id === 'Ember' ? 34 : 16)) -
    smooth(age, spring, seat)
  const grasp = smooth(age, meet * 0.15, meet) - smooth(age, bolt ? seat + 48 : spring, seat + 243)
  const unlock = bolt ? smooth(age, meet, meet + 49) - smooth(age, seat, seat + 72) : 0
  const angle = (id === 'Quarry' ? -0.47 : -0.27) * unlock
  const rail = 0.27 * (smooth(age, meet + 52, seat - 26) - smooth(age, seat - 18, seat + 90))
  return { spring, pull, grasp, angle, rail, travel: paths[id][0] * pull }
}

export function drawGun(model, group, hand, pose, age, offset, repeat, carry, reload = false) {
  const root = model.root,
    id = root.name
  const [meet, seat] = drawTiming[id]
  const duration = seat + drawSettleMs
  if (age < 0 || age >= duration) return
  const [distance, x, y, z, roll, tilt, yaw, pitch, shift] = paths[id]
  const ak = id === 'Ember',
    pump = id === 'Spas',
    bolt = id === 'Ridge' || id === 'Quarry'
  const pistol = id === 'Cove' || id === 'Deagle'
  const { spring, pull, grasp: reach, angle, rail, travel } = actionPose(id, age)
  const lift = smooth(age, 0, meet - 12) - smooth(age, seat + 3, duration)
  const dip = reload ? 0 : smooth(age, 0, 105) - smooth(age, 105, meet)
  const strike = smooth(age, seat - 55, seat + 10) - smooth(age, seat + 10, seat + 136)
  // Keep the support palm moving through the midpoint of its sweep. A sine
  // arc eases away from each socket without turning sharply at the wrist.
  const arc = reach === 1 ? 0 : Math.sin(Math.PI * reach)
  const part =
    model.handle ??
    root.getObjectByName(id + (pump ? '_Pump' : id === 'Tempest' ? '_Port' : '_Slide'))
  // Preserve an empty pistol's locked slide. During a restart blend the
  // moving part back along its own rail with the hand that was touching it.
  part.position.z = Math.max(part.position.z, travel) * (1 - carry.weight) + carry.z * carry.weight
  if (id === 'Tempest') {
    root.getObjectByName('Tempest_Starboard').position.z = rail
  }
  group.position.x += offset * (shift * lift + 0.14 * dip - 0.062 * strike)
  group.position.y +=
    (ak ? 0.96 : pistol ? 0.37 : 0.49) * lift - (repeat ? 0.39 : 0.2) * dip + 0.052 * strike
  group.position.z -= (ak ? 0.45 : bolt ? 0.57 : 0.35) * lift - 0.22 * pull
  group.rotation.z += tilt * lift + 0.059 * strike - 0.11 * dip
  group.rotation.y += yaw * lift + 0.043 * pull
  group.rotation.x += pitch * lift - 0.061 * pull + 0.024 * strike
  // Let the heavy pistol drop against the palm. The MPX snaps back
  // into the shoulder while the M4 holds the T-handle almost level.
  if (id === 'Deagle') group.rotation.x -= 0.17 * arc
  if (id === 'Swift')
    group.rotation.z +=
      0.19 * (smooth(age, seat - 18, seat + 83) - smooth(age, seat + 83, duration))
  if (id === 'Delta') group.position.z -= 0.36 * reach
  if (id === 'Surge') group.rotation.x += 0.09 * arc
  if (pump) {
    hand.position.z += part.position.z
    hand.rotation.x += 0.081 * pull
    pose(0.16 * lift)
    return
  }
  // The palm clears the sight, then trails the spring on release.
  const follow = age < spring || bolt ? travel : distance * (1 - smooth(age, spring, seat + 178))
  hand.position.x += (x - hand.position.x) * reach - (ak ? 0.69 : 0.52) * arc
  hand.position.y += (y - hand.position.y) * reach + (ak ? -1.95 : pistol ? 0.22 : -0.22) * arc
  hand.position.z += (z + follow - hand.position.z) * reach
  hand.rotation.x += (0.13 - hand.rotation.x) * reach
  hand.rotation.y += ((ak ? -0.19 : -0.34) - hand.rotation.y) * reach
  hand.rotation.z += (roll - hand.rotation.z) * reach - 0.16 * arc
  if (bolt) {
    // Lift the bolt before it travels along the receiver, then lock it down.
    part.rotation.z = angle * (1 - carry.weight) + carry.angle * carry.weight
    hand.position.y -= 0.64 * angle
    hand.rotation.z += angle * 0.32
  }
  pose(
    (pistol ? 0.15 : 0) * (1 - reach) + 0.87 * smooth(reach, 0.66, 1),
    0,
    0,
    0,
    0,
    ak && lift > 0.05 ? group : null,
    offset,
  )
}
