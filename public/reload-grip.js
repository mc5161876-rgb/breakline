import * as T from './three.js'

const smooth = T.MathUtils.smoothstep
const socket = new T.Vector3()

// Contact at the heel of each magazine in prop units. The first three
// entries set the palm, the next three align it to the plate, and the last
// closes the fingertips onto the flanks of that model.
const heels = {
  Ember: [0.008, -2.08, -1.378, 0.71, -0.039, 0, 0.317],
  Delta: [0.011, -1.709, -0.703, 0.113, 0.076, 0.014, 0.451],
  Swift: [0.013, -2.125, -1.387, 0.406, 0.002, -0.026, 0.343],
  Surge: [0.009, -1.701, -0.775, 0.157, 0.07, 0.039, 0.315],
  Ridge: [-0.016, -1.354, -0.534, 0.003, 0.046, -0.006, 0.371],
  Quarry: [0.002, -0.896, -0.561, -0.012, 0, -0.004, 0.301],
  Tempest: [-0.01, -1.982, -1.281, -0.006, 0.031, 0.007, 0.234],
  Cove: [-0.104, -1.592, 0.614, 0.387, 0.137, -0.277, 0.011],
  Deagle: [-0.09, -1.972, 0.491, 0.346, 0.128, -0.299, 0.106],
}

export function resetMagazine(model) {
  const slide = model.getObjectByName(model.name + '_Slide')
  if (slide) slide.rotation.z = 0
  const handle = model.getObjectByName(model.name + '_Handle')
  if (handle) handle.position.z = 0
  const mag = model.getObjectByName(model.name + '_Mag')
  if (!mag) return
  mag.position.set(0, 0, 0)
  mag.rotation.set(0, 0, 0)
}

// Close before extraction. Keep the grip fixed in the magazine's own
// frame until it seats, then slide the open hand clear of the lower edge.
function grip(hand, mag, heel, t, clearance = 1, startCurl = 0) {
  const held = smooth(t, 0.055, 0.282) - smooth(t, 0.69, 0.925)
  return contact(hand, mag, heel, held, clearance, startCurl)
}

export function checkGrip(hand, root, held, pistol) {
  return contact(
    hand,
    root.getObjectByName(root.name + '_Mag'),
    heels[root.name],
    held,
    pistol ? 0.35 : 0.85,
    pistol ? 0.15 : 0,
  )
}

function contact(hand, mag, [x, y, z, pitch, yaw, roll, curl], held, clearance, startCurl) {
  const arc = 4 * held * (1 - held) * clearance
  socket.set(x, y, z).applyQuaternion(mag.quaternion).add(mag.position)
  hand.position.lerp(socket, held)
  hand.position.z -= 0.37 * arc * (1 - held)
  hand.position.y -= 1.11 * arc
  hand.position.x -= 0.47 * arc * smooth(1 - held, 0.04, 0.46)
  hand.rotation.set(
    hand.rotation.x * (1 - held) + pitch * held,
    hand.rotation.y * (1 - held) + yaw * held + 0.14 * arc,
    hand.rotation.z * (1 - held) + roll * held - 0.33 * arc,
  )
  hand.quaternion.premultiply(mag.quaternion)
  return startCurl + (curl - startCurl) * smooth(held, 0.81, 1)
}

export function pistolGrip(hand, root, t) {
  hand.position.set(0.02, -1.053, 0.197)
  hand.rotation.set(0.12, -0.14, -0.185)
  if (!(t > 0 && t < 1)) return 0.15
  // The support palm only has to clear the base of the pistol grip.
  return grip(hand, root.getObjectByName(root.name + '_Mag'), heels[root.name], t, 0.35, 0.15)
}

// Both magazines cross below the frame during the exchange.
const exchange = (t) => smooth(t, 0.443, 0.498) - smooth(t, 0.505, 0.568)

export function longGunGrip(group, hand, rest, model, t, dip, lift, offset) {
  const name = model.root.name
  const mag = model.accent
  hand.position.copy(rest)
  if (name === 'Delta') hand.position.z += 0.47
  hand.rotation.set(0, 0, 0)
  mag.position.set(0, 0, 0)
  mag.rotation.set(0, 0, 0)
  if (!(t > 0 && t < 1)) return 0

  const narrow = 1 - offset
  const curved = name === 'Swift' || name === 'Ember'
  const short = name === 'Quarry' || name === 'Ridge'
  const loose = smooth(dip, 0.19, 0.91)
  const swap = exchange(t)
  const turn = loose * (1 - 2 * smooth(t, 0.47, 0.523))
  mag.rotation.set((curved ? 0.23 : 0.1) * turn, -0.24 * turn, 0.119 * turn)
  mag.position.set(
    -0.18 * loose + 0.22 * turn,
    -(short ? 1.24 : 1.28) * dip - (1.83 + 0.64 * narrow) * swap,
    (curved ? -0.13 : -0.06) * dip + 0.43 * loose + 0.85 * swap,
  )
  group.rotation.x -= 0.068 * lift
  group.rotation.y += (0.073 - 0.13 * narrow) * lift
  group.rotation.z -= (0.271 - 0.114 * narrow) * lift
  group.position.z -= (1.17 + 1.12 * narrow) * lift
  group.position.y += (curved ? 0.56 : 0.504) * lift
  group.position.x += (0.055 + 0.715 * narrow) * lift
  return grip(hand, mag, heels[name], t)
}

export function cellGrip(group, hand, root, t, lift, dip, offset) {
  hand.position.set(-0.017, -0.391, -2.412)
  hand.rotation.set(0.101, 0, 0)
  if (!(t > 0 && t < 1)) return 0
  const mag = root.getObjectByName('Tempest_Mag')
  // Follow the charging cell's own rail animation and release angle.
  const compact = 1 - offset
  mag.position.x += 0.84 * compact * dip
  mag.rotation.y *= 1 - 0.94 * compact
  mag.rotation.z *= 1 - 1.38 * compact
  mag.position.y -= (1.39 + 0.84 * compact) * exchange(t)
  group.position.y += 0.47 * lift
  group.position.z -= (1.14 + 0.72 * compact) * lift
  group.position.x += 0.43 * compact * lift
  group.rotation.y -= 0.115 * compact * lift
  group.rotation.z += 0.31 * compact * lift
  return grip(hand, mag, heels.Tempest, t)
}

export function shellGrip(group, hand, { pump, lift, reach, align, cartridge }, offset) {
  const arc = 4 * reach * (1 - reach)
  const pitch = cartridge.rotation.x
  // Uncurl and press with the palm. Stop at the gate as the shell seats.
  socket
    .set(0.072 + 0.033 * align, -0.106, -0.017 - 0.078 * align)
    .applyQuaternion(cartridge.quaternion)
    .add(cartridge.position)
  socket.y = Math.min(-0.626, socket.y)
  hand.position.set(-0.055, -0.379, -3.292 + 0.824 * pump).lerp(socket, reach)
  hand.position.x -= 0.39 * arc * smooth(1 - reach, 0.16, 0.61)
  hand.position.y -= 0.54 * arc
  hand.rotation.set(
    0.066 + (pitch + 0.004 + 0.277 * align - 0.066) * reach,
    -0.119 * arc + 0.019 * reach,
    -0.072 + (0.622 - 0.266 * align) * reach - 0.08 * arc,
  )
  group.position.x += (0.11 + 0.29 * (1 - offset)) * lift
  group.position.y += 0.193 * lift
  group.position.z -= 0.37 * lift
  group.rotation.y += 0.046 * lift
  return 0.847 * reach * (1 - align)
}
