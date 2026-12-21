import * as T from './three.js'

const smooth = T.MathUtils.smoothstep
const socket = new T.Vector3()
const carry = new T.Quaternion()

// Contact at the heel of each magazine in prop units. The first three
// entries set the palm, the next three align it to the plate, and the last
// closes the fingertips onto the flanks of that model.
const heels = {
  Belt: [0, -1.64, -0.91, 0, 0, 0, 0.15],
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
  // A locker or remote actor may be cloned mid-exchange.
  const loose = model.getObjectByName(model.name + '_Spent')
  if (loose) loose.removeFromParent()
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
  hand.quaternion.premultiply(carry.identity().slerp(mag.quaternion, held))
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
const exchange = (t) => smooth(t, 0.386, 0.495) - smooth(t, 0.505, 0.625)

// Two physical magazines. The existing socket always follows the incoming
// magazine, so the hand stays rigidly attached through the strike and rock-in.
// Sample the outgoing arc from time alone for reverse seeks and low frame rates.
const pulse = (t, a, b, c) => smooth(t, a, b) - smooth(t, b, c)
function spentMagazine(model, t, release) {
  if (!model.spent) {
    const spent = model.accent.clone()
    spent.name = model.root.name + '_Spent'
    model.root.add(spent)
    model.spent = spent
  }
  const spent = model.spent
  const age = Math.max(0, t - release)
  spent.visible = age < 0.34
  if (!spent.visible) return
  if (model.root.name === 'Ember') {
    // The fresh nose catches the back of the curved magazine. The heel
    // swings toward the muzzle before the feed lips clear the front hook.
    const swing = 1 - (1 - Math.min(1, age / 0.14)) ** 2
    spent.rotation.set(0.82 * swing + 2.9 * age, -1.42 * age, 0.12 * swing + 1.35 * age)
    spent.position.set(
      -0.54 * swing - 2.1 * age,
      -0.77 * swing - 83 * age * age,
      -0.34 * swing - 6.2 * age,
    )
  } else {
    const swift = model.root.name === 'Swift'
    const flick = model.root.name === 'Surge' ? -1 : 1
    const free = smooth(age, 0, 0.105)
    spent.rotation.set((swift ? 4.8 : 2.15) * age * free, -1.65 * age, flick * age * free * 2.9)
    spent.position.set(
      (swift ? 5.8 : 3.8) * age * free,
      -2.65 * age - 88 * age * age,
      -flick * 3.8 * age * free,
    )
  }
}

function rockIn(group, mag, t, offset) {
  const fetch = smooth(t, 0.115, 0.335)
  const hit = smooth(t, 0.287, 0.442)
  const align = smooth(t, 0.403, 0.616)
  const insert = smooth(t, 0.505, 0.71)
  const lock = smooth(t, 0.61, 0.726)
  const knock = pulse(t, 0.342, 0.39, 0.508)
  const slap = pulse(t, 0.737, 0.79, 0.878)
  // A lateral approach keeps the new magazine clear of the trigger hand.
  mag.position.set(
    -1.42 * (1 - smooth(t, 0.16, 0.374)) + 0.08 * knock,
    -5.65 + 4.36 * fetch + 0.16 * hit - 0.28 * align + 1.41 * insert,
    0.9663 - 0.98 * hit - 0.3063 * align + 0.32 * lock,
  )
  mag.rotation.set(
    -0.14 * fetch + 0.445 * hit - 0.305 * lock,
    -0.29 * (1 - align),
    -0.18 * (1 - align),
  )
  group.rotation.y += 0.24 * fetch * (1 - smooth(t, 0.704, 0.965)) + 0.036 * knock
  group.rotation.x += 0.08 * knock - 0.039 * slap
  group.rotation.z += 0.115 * knock + 0.074 * slap
  group.position.x -= offset * (0.43 * knock + 0.16 * slap)
  group.position.y += 0.14 * knock + 0.117 * slap
}

function insertMagazine(group, mag, id, t, offset) {
  const short = id === 'Quarry' || id === 'Ridge'
  const bring = smooth(t, 0.123, short ? 0.402 : 0.424)
  const guide = smooth(t, 0.325, 0.574)
  const seat = smooth(t, short ? 0.495 : 0.455, 0.684)
  const loose = 1 - seat
  const arc = pulse(t, 0.074, 0.364, 0.793)
  const press = pulse(t, 0.61, 0.691, 0.816)
  const side = 1 - guide
  mag.position.set(-1.34 * side, -(short ? 1.37 : 1.59) * loose - 4.04 * (1 - bring), 0.36 * side)
  if (id === 'Delta') {
    // Straight insertion, second push against the floor plate, then a
    // shallow roll toward the bolt catch as the palm opens.
    mag.rotation.set(-0.12 * side, 0.37 * side, -0.22 * side)
    group.rotation.y += 0.14 * arc
    group.rotation.z -= 0.154 * pulse(t, 0.65, 0.789, 0.94)
    group.position.y += 0.11 * press
  } else if (id === 'Swift') {
    // Turn the curved stick inward around the support wrist.
    mag.rotation.set(0.29 * loose, 0.52 * loose, 0.38 * side)
    mag.position.z -= 0.56 * loose
    group.position.x -= (0.74 * offset - 1.18 * (1 - offset)) * arc
    group.rotation.x += 0.133 * arc
    group.rotation.z += 0.19 * press
  } else if (id === 'Surge') {
    // Tuck the bullpup across the chest to expose the rear well.
    mag.rotation.set(-0.23 * loose, -0.44 * side, -0.11 * loose)
    mag.position.z += 0.62 * loose
    group.position.z -= 0.66 * arc
    group.rotation.y += 0.32 * arc
    group.rotation.z -= 0.21 * arc
    group.position.y += 0.15 * press
  } else if (id === 'Ridge') {
    mag.rotation.set(-0.18 * loose, 0.29 * side, 0.24 * side)
    group.rotation.y += 0.13 * arc
    group.position.y += 0.25 * arc
    group.position.z += 0.39 * press
  } else {
    // Brace the longer DSR and square the short box before pushing up.
    mag.position.x -= 0.43 * side
    mag.rotation.set(0.14 * loose, -0.37 * side, 0.11 * side)
    group.rotation.z += 0.08 * arc + 0.26 * press
    group.rotation.x -= 0.106 * arc
    group.position.x -= 0.51 * offset * arc
    group.position.y += 0.27 * press
  }
}

export function longGunGrip(group, hand, rest, model, t, lift, offset) {
  const name = model.root.name,
    mag = model.accent
  hand.position.copy(rest)
  if (name === 'Delta') hand.position.z += 0.47
  hand.rotation.set(0, 0, 0)
  mag.position.set(0, 0, 0)
  mag.rotation.set(0, 0, 0)
  if (model.spent) model.spent.visible = false
  if (!(t > 0 && t < 1)) return 0
  const narrow = 1 - offset
  const ak = name === 'Ember'
  const short = name === 'Quarry' || name === 'Ridge'
  spentMagazine(model, t, ak ? 0.36 : name === 'Swift' ? 0.264 : name === 'Surge' ? 0.315 : 0.295)
  if (ak) rockIn(group, mag, t, offset)
  else insertMagazine(group, mag, name, t, offset)
  group.rotation.x -= 0.068 * lift
  group.rotation.y += (0.073 - 0.13 * narrow) * lift
  group.rotation.z -= (0.271 - 0.114 * narrow) * lift
  group.position.z -= (1.17 + 1.12 * narrow) * lift
  group.position.y += (ak ? 0.99 : 0.73) * lift
  group.position.x += (0.055 + 0.715 * narrow) * lift
  const held =
    smooth(t, 0.025, 0.186) - smooth(t, ak ? 0.793 : short ? 0.685 : 0.718, short ? 0.894 : 0.981)
  const clasp = contact(hand, mag, heels[name], held, 0.63, 0)
  if (ak) hand.position.y -= 0.21 * pulse(t, 0.716, 0.753, 0.79)
  // Dip under the DSR box on the way back to the forward grip.
  if (name === 'Quarry') hand.position.y -= 0.32 * pulse(t, 0.71, 0.827, 0.94)
  if (name === 'Delta') hand.position.y -= 0.15 * pulse(t, 0.688, 0.727, 0.778)
  return clasp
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
  mag.position.y -= (0.82 + 0.19 * compact) * exchange(t)
  group.position.y += 0.47 * lift + 0.16 * pulse(t, 0.56, 0.68, 0.84)
  group.position.z -= (1.14 + 0.72 * compact) * lift
  group.position.x += 0.43 * compact * lift
  group.rotation.y -= 0.115 * compact * lift
  group.rotation.z += 0.31 * compact * lift - 0.13 * pulse(t, 0.19, 0.46, 0.77)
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
