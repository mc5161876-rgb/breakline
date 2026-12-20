import * as T from './three.js'
import { bindGeometry, sleeve } from './blade-arm.js'
import { reflections } from './blade-glints.js'
import { gripGuide, knot, tether } from './blade-chain.js'
import { slashes, tideCuts } from './blade-slash.js'

const v = () => new T.Vector3()
const q = () => new T.Quaternion()
const TAU = Math.PI * 2

// The original glove opens its last three fingers for a ring trick. The field
// knife also leaves the index. Identify that one digit by its exported Loop
// channel so stitched panels and pads stay with it on either model.
function opening(mesh) {
  const i = mesh.morphTargetDictionary.Loop
  if (i === undefined) return
  const g = mesh.geometry
  const mask = g.morphAttributes.position[i]
  const original = g.attributes.position
  const position = new T.BufferAttribute(new Float32Array(original.count * 3), 3)
  const normal = position.clone()
  // Loop leaves the fingertip still. Grow the selection along the indexed
  // tube so opening it never leaves a triangle behind at the old grip.
  const roots = Int32Array.from({ length: original.count }, (_, i) => i)
  function root(j) {
    while (roots[j] !== j) j = roots[j] = roots[roots[j]]
    return j
  }
  if (g.index)
    for (let k = 0; k < g.index.count; k += 3) {
      const a = root(g.index.getX(k))
      roots[root(g.index.getX(k + 1))] = a
      roots[root(g.index.getX(k + 2))] = a
    }
  const digits = new Set()
  for (let j = 0; j < original.count; j++) if (mask.getY(j) > 0) digits.add(root(j))
  if (!digits.size) return
  for (let j = 0; j < original.count; j++) {
    if (!digits.has(root(j))) continue
    const x = original.getX(j),
      z = original.getZ(j)
    const angle = -1.61 * T.MathUtils.smoothstep(0.26 - x, 0, 0.445)
    const c = Math.cos(angle) - 1,
      s = Math.sin(angle)
    position.setXYZ(
      j,
      (x - 0.29) * c + (z + 0.35) * s,
      0.035 * mask.getY(j),
      (z + 0.35) * c - (x - 0.29) * s,
    )
    const n = g.attributes.normal
    normal.setXYZ(j, n.getX(j) * c + n.getZ(j) * s, 0, n.getZ(j) * c - n.getX(j) * s)
  }
  mesh.morphTargetDictionary.Open = mesh.morphTargetInfluences.length
  mesh.morphTargetInfluences.push(0)
  g.morphAttributes.position.push(position)
  g.morphAttributes.normal.push(normal)
}

export function handPose(rig) {
  const channels = { Clasp: [], Curl: [], Release: [], Loop: [], Open: [] }
  rig.traverse((mesh) => {
    if (!mesh.morphTargetDictionary) return
    if (mesh.morphTargetDictionary.Open === undefined) opening(mesh)
    for (const [name, index] of Object.entries(mesh.morphTargetDictionary))
      channels[name]?.push({ index, weights: mesh.morphTargetInfluences })
  })
  const right = sleeve(rig.getObjectByName('Right'), true)
  const left = sleeve(rig.getObjectByName('Free'), false)
  function set(channel, value) {
    for (const { index, weights } of channel) weights[index] = value
  }
  return (clasp, curl = 0, release = 0, loop = 0, open = 0, group, offset) => {
    set(channels.Clasp, clasp)
    set(channels.Curl, curl)
    set(channels.Release, release)
    set(channels.Loop, loop)
    set(channels.Open, open)
    right(group, offset)
    left(group, offset)
  }
}

// Keep a small set of hull points for narrow-screen fitting. No vertex scan
// at frame time, including while the field knife tumbles independently.
function supports(item) {
  const points = []
  const test = v()
  const directions = [
    [0, 0, 1],
    [0, 0, -1],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 1, 1],
    [0, -1, 1],
    [0, 1, -1],
    [0, -1, -1],
    [0, 0.27, 1],
    [0, -0.27, 1],
  ].map(([x, y, z]) => v().set(x, y, z))
  for (const x of [-1, 1])
    for (const y of [-1, 0, 1])
      for (const z of [-1, 0, 1]) if (y || z) directions.push(v().set(x, y, z))
  item.traverseVisible((m) => {
    if (!m.isMesh) return
    const pos = m.geometry.attributes.position
    for (const d of directions) {
      const extreme = v()
      let high = -Infinity
      for (let i = 0; i < pos.count; i++) {
        test.fromBufferAttribute(pos, i)
        const dot = test.dot(d)
        if (dot > high) {
          high = dot
          extreme.copy(test)
        }
      }
      points.push({ point: extreme, mesh: m })
    }
  })
  return points
}

export function bladeRig(group) {
  const hulls = new Map()
  const inverse = q(),
    turn = q(),
    basis = q()
  const home = v().set(0, -0.98, 0.65),
    loop = v().set(0.01, -0.42, 0.23)
  const wrist = v(),
    centre = v(),
    tip = v(),
    target = v(),
    anchor = v()
  const zAxis = v().set(0, 0, 1)
  const Euler = new T.Euler()
  const { strike, clear } = slashes(group)
  const glints = reflections(group)
  let tide
  function tideSwing(offset, time, focus, active, prior, forward = false) {
    tide ??= tideCuts(group, forward)
    tide.swing(offset, time, focus, active, prior)
  }
  function frame(item, ring, offset, raised, striking) {
    if (!hulls.has(item)) hulls.set(item, supports(item))
    const points = hulls.get(item)
    const span = 0.86 * Math.max(0.11, offset)
    const slender = 1 - T.MathUtils.smoothstep(offset, 0.31, 0.72)
    const long = item.name === 'Sabre' || item.name === 'Machete' || item.name === 'Crescent'
    if (long && slender > 0) {
      turn.setFromAxisAngle(zAxis, -slender * (0.15 * (1 - striking) + 0.89 * raised))
      group.quaternion.premultiply(turn)
    }
    const position = group.position
    position.x *= offset
    wrist.copy(ring ? loop : home).applyQuaternion(group.quaternion)
    position.sub(wrist)
    basis.multiplyQuaternions(group.quaternion, item.quaternion)
    anchor.copy(item.position).applyQuaternion(group.quaternion).add(position)
    const sky = long ? 1 + 1.52 * striking * T.MathUtils.smoothstep(offset, 0.44, 0.92) : 1
    let z = 0,
      minX = Infinity,
      maxX = -Infinity
    for (const { point, mesh } of points) {
      tip
        .copy(point)
        .applyQuaternion(mesh.quaternion)
        .add(mesh.position)
        .multiply(item.scale)
        .applyQuaternion(basis)
        .add(anchor)
      minX = Math.min(minX, tip.x)
      maxX = Math.max(maxX, tip.x)
      const grip = long && Math.abs(point.z) < 1.32
      z = Math.max(z, (Math.abs(tip.y) * 2.12) / (grip ? 1 : sky) + tip.z + 0.43)
    }
    let shift = -(minX + maxX) * 0.5 * (1 - offset) * (long ? 1 : 0.75) * (1 - striking)
    if (item.name === 'Shear' || item.name === 'Shear hook' || item.name === 'Undertow') {
      const minimum = Math.max(0.18, 0.34 * offset)
      shift = Math.max(0, minimum - minX, 0.87 * offset - position.x - wrist.x) * (1 - striking)
    }
    position.x += shift
    // A long edge may clear a lateral edge of the frame while the
    // hilt keeps travelling across the body. Never pull the elbow
    // back in depth just to fit a sword tip on a landscape display.
    const over = long ? 1 + 1.17 * striking * T.MathUtils.smoothstep(offset, 0.51, 0.91) : 1
    for (const { point, mesh } of points) {
      tip
        .copy(point)
        .applyQuaternion(mesh.quaternion)
        .add(mesh.position)
        .multiply(item.scale)
        .applyQuaternion(basis)
        .add(anchor)
      const grip = long && Math.abs(point.z) < 1.32
      z = Math.max(
        z,
        Math.abs(tip.x + shift) / (span * (grip ? 0.973 : 0.9 * over)) +
          tip.z +
          (grip ? 0.18 : 0.46),
      )
    }
    position.z -= z
    inverse.copy(group.quaternion).invert()
  }
  // Both blades cartwheel around their centre of mass while their palms
  // stay below. Work in camera space to preserve a broadside silhouette.
  function cartwheel(item, t) {
    item.position.copy(loop)
    if (t <= 0 || t >= 1) return
    inverse.copy(group.quaternion).invert()
    const u = 4 * t * (1 - t)
    centre.set(0, 0, 2.15).multiply(item.scale).applyQuaternion(item.quaternion)
    target.set(0.62 * u, 2.84 * u, -0.54 * u).applyQuaternion(inverse)
    turn
      .setFromAxisAngle(zAxis, TAU * t)
      .premultiply(inverse)
      .multiply(group.quaternion)
    item.position.add(target).add(centre).sub(centre.applyQuaternion(turn))
    item.quaternion.premultiply(turn)
  }
  function toss(item, t) {
    item.position.copy(home)
    item.rotation.set(1.34, 0, -1.96)
    if (t <= 0 || t >= 1) return
    // Rotate about the centre of mass rather than the grip. At 0.084 m
    // per view unit a 400 ms flight rises 2.34 units under normal gravity.
    centre.set(0, 0, -0.79).applyQuaternion(item.quaternion)
    inverse.copy(group.quaternion).invert()
    anchor
      .set(-0.79, 2.77, -1.06)
      .multiplyScalar(4 * t * (1 - t))
      .applyQuaternion(inverse)
    item.rotateX(TAU * t)
    item.position
      .add(centre)
      .sub(target.set(0, 0, -0.79).applyQuaternion(item.quaternion))
      .add(anchor)
  }
  function orbit(item, flight) {
    // The open palm and the tossed knife have independent centres. The
    // chain orbits the receiving wrist while the second blade stays held.
    inverse.copy(group.quaternion).invert()
    item.position.copy(loop)
    if (flight <= 0 || flight >= 1) return
    const u = 4 * flight * (1 - flight)
    target.set(-1.31 * Math.sin(TAU * flight) - 0.67 * u, 2.95 * u, -1.49 * u)
    item.position.add(target.applyQuaternion(inverse))
    turn
      .setFromAxisAngle(zAxis, TAU * flight)
      .premultiply(inverse)
      .multiply(group.quaternion)
    item.quaternion.premultiply(turn)
  }
  // Rotate the weight around a braced thumb just behind the guard.
  function rollStop(item, phase) {
    item.position.copy(home)
    item.rotation.set(1.34, 0, -1.96)
    if (!phase || phase === 1) return
    centre.set(0, 0.11, -0.586).multiply(item.scale).applyQuaternion(item.quaternion)
    const tilt =
      T.MathUtils.smoothstep(phase, 0.05, 0.32) - T.MathUtils.smoothstep(phase, 0.73, 0.98)
    item.rotateX(TAU * phase).rotateY(-0.48 * tilt)
    centre.add(target.set(0.635 * tilt, 0.08 * tilt, 0).applyEuler(Euler.set(1.34, 0, -1.96)))
    target.set(0, 0.11, -0.586).multiply(item.scale).applyQuaternion(item.quaternion)
    item.position.add(centre).sub(target)
  }
  // Furthest point on the palm along the blade normal. The free hand has
  // one relative Curl channel, including the leather finger pads, on
  // both rigs. Exclude the separately deformed cloth below the wrist.
  const palmMeshes = new WeakMap()
  const axis = v(),
    plane = v(),
    direction = v(),
    basisIdentity = q()
  function support(glove, curl) {
    if (!palmMeshes.has(glove)) {
      const parts = glove.children.filter((m) => !/Sleeve|Forearm|shirt/.test(m.material?.name))
      palmMeshes.set(glove, parts)
    }
    const { x, y, z } = axis
    let smallest = Infinity
    for (const mesh of palmMeshes.get(glove)) {
      const g = bindGeometry(mesh),
        source = g.attributes.position.array
      const shift = g.morphAttributes.position[mesh.morphTargetDictionary.Curl].array
      for (let i = 0; i < source.length; i += 3) {
        const d =
          x * (source[i] + curl * shift[i]) +
          y * (source[i + 1] + curl * shift[i + 1]) +
          z * (source[i + 2] + curl * shift[i + 2])
        if (d < smallest) smallest = d
      }
    }
    return smallest
  }
  function assist(glove, item, amount, slide, curl) {
    if (!amount) return
    // Bring the left index to the same local feature on either hand rig.
    // The blade itself carries the target through the small wrist turns.
    const rotor = item.name === 'Orbit' || item.name === 'Switchclaw' || item.name === 'Karambit'
    const sword = item.name === 'Sabre'
    if (item.name === 'Crescent') target.set(-0.38, 0.037, -1.82 + 0.18 * slide)
    else if (item.name === 'Karambit') target.set(0.188, -0.07, 1.717)
    else if (item.name === 'Knife') target.set(-0.187, 0.01, -2.388)
    else if (rotor) target.set(0.28, 0, item.name === 'Switchclaw' ? 1.349 : 1.564)
    else if (sword) target.set(-0.21, 0.075 + 0.31 * (1 - slide) ** 2, -5.69 + slide * 3.58)
    else target.set(-0.212, -0.027, -3.92 + 0.39 * slide)
    const axe = item.name === 'Crescent'
    direction.set(rotor ? 1 : -1, 0, 0)
    const face = axe ? basis.setFromEuler(Euler.set(1.34, 0, -1.96)) : item.quaternion
    direction.applyQuaternion(face)
    target.multiply(item.scale).applyQuaternion(face).add(item.position)
    Euler.set(rotor ? 0.3 : 0.32, rotor ? 0.52 : 0.54, rotor ? 0.69 : 0.35, 'YXZ')
    turn.setFromEuler(Euler).premultiply(inverse)
    // Rotate toward the metal so the leather index pad arrives first.
    axis.set(1, -0.11, -0.018).normalize().applyQuaternion(turn)
    plane.copy(direction).negate()
    basis.setFromUnitVectors(axis, plane)
    turn.premultiply(basis.slerp(basisIdentity, rotor ? 0.67 : 0.28))
    anchor.set(1.609, -0.101, 0.125).applyQuaternion(turn)
    glove.position.lerp(target.sub(anchor), amount)
    glove.quaternion.slerp(turn, amount)
    // Stop on the front of the blade, including the dial and raised cap,
    // rather than letting curled pads pass through the polished face.
    axis.copy(direction).applyQuaternion(basis.copy(glove.quaternion).invert())
    const clearance = axe
      ? 0.436
      : item.name === 'Orbit'
        ? 0.19
        : item.name === 'Switchclaw'
          ? 0.308
          : item.name === 'Knife'
            ? 0.145
            : 0.1
    const near = direction.dot(plane.copy(glove.position).sub(item.position)) + support(glove, curl)
    const shift = clearance * item.scale.x - near
    const lift = T.MathUtils.smoothstep(amount, 0.06, 0.48)
    glove.position.addScaledVector(direction, lift * (shift > 0 ? shift : shift * amount ** 8))
  }
  function offhand(glove, x, y, z, pitch, yaw, roll) {
    glove.position.set(x, y, z).sub(group.position).applyQuaternion(inverse)
    glove.rotation.set(pitch, yaw, roll, 'YXZ')
    glove.quaternion.premultiply(inverse)
  }
  return {
    frame,
    strike,
    cartwheel,
    toss,
    orbit,
    rollStop,
    assist,
    offhand,
    tideSwing,
    shine: glints.pose,
    clear() {
      clear()
      tide?.clear()
      glints.clear()
    },
  }
}

// A short pair of afterimages on spinning tips. The path is computed
// from the current tip and angular velocity, so a scrubbed replay has no
// dependence on camera history or render frame rate.
export function hookTrails(group) {
  const segments = 18
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const geometry = new T.BufferGeometry()
  const material = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexColors: true,
    toneMapped: false,
  })
  material.forceSinglePass = true
  const streak = new T.Mesh(geometry, material)
  streak.visible = streak.frustumCulled = false
  streak.name = 'Afterimage'
  group.add(streak)
  const positions = new T.BufferAttribute(new Float32Array(3 * (segments + 1) * 4), 3)
  positions.setUsage(T.DynamicDrawUsage)
  const tint = [],
    index = []
  for (let i = 0; i <= segments; i++) {
    const fade = (1 - i / segments) ** 1.45
    for (const k of [0, 0.47, 0.96, 0.17]) tint.push(1, 1, 1, k * fade)
    if (i < segments)
      for (const j of [4 * i, 4 * i + 2]) index.push(j, j + 1, j + 4, j + 1, j + 5, j + 4)
  }
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', new T.Float32BufferAttribute(tint, 4))
  geometry.setIndex(index)
  return (item, speed) => {
    const fast = T.MathUtils.smoothstep(Math.abs(speed), 0.0011, 0.0046)
    const orbit = item?.name === 'Orbit',
      twin = item?.name === 'Shear'
    streak.visible = !!fast && !reduced?.matches && (orbit || twin || item?.name === 'Talon')
    if (!streak.visible) return
    const y = twin ? 0.5 : orbit ? 1.194 : 1.743,
      z = twin ? 4.93 : orbit ? 3.081 : 2.8
    const sweep = -TAU * T.MathUtils.clamp(speed * (twin ? 24 : 42), -0.29, 0.29)
    streak.position.copy(item.position)
    streak.quaternion.copy(item.quaternion)
    streak.scale.copy(item.scale)
    material.color.setHex(twin ? 0xffaa62 : orbit ? 0x60fadd : 0xff8831)
    material.opacity = fast * (twin ? 0.42 : 0.67)
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        angle = sweep * t
      const s = Math.sin(angle),
        c = Math.cos(angle)
      const u = c * y - s * z,
        v = s * y + c * z
      const inside = 0.87 + 0.108 * t,
        outer = 0.997 - 0.016 * t
      positions.setXYZ(4 * i, 0, u * inside, v * inside)
      positions.setXYZ(4 * i + 1, 0, u * (outer - 0.019), v * (outer - 0.019))
      positions.setXYZ(4 * i + 2, 0, u * (outer - 0.013), v * (outer - 0.013))
      positions.setXYZ(4 * i + 3, 0, u * outer, v * outer)
    }
    positions.needsUpdate = true
  }
}

// Deeper paired cuts on a phone make the forearms aim up from the same
// point. Move the shoulder guides out to the sides as the cut extends.
export function pairedShoulder(offset, weight) {
  return offset + 3.9 * weight * (1 - T.MathUtils.smoothstep(offset, 0.28, 0.65))
}

// A second full fist, reflected about the camera centre. Cloning the right
// glove preserves the original glove mesh, its finger seams and wardrobe.
export function pairedGrip(group, item) {
  const mirror = new T.Group(),
    virtual = new T.Group()
  const linked = item.name === 'Undertow'
  const partner = (linked ? item : item.getObjectByName('Shear hook')).clone()
  virtual.name = linked ? 'Paired arm' : 'Shear arm'
  partner.scale.copy(item.scale)
  partner.position.set(0.01, -0.42, 0.23)
  partner.visible = true
  const rig = bladeRig(virtual)
  // The second afterimage uses the same dynamic geometry as its twin.
  const streak = linked ? null : group.getObjectByName('Afterimage')
  const reflected = streak?.clone()
  if (reflected) virtual.add(reflected)
  const guides = linked && { right: gripGuide(), left: gripGuide(true), blend: 0 }
  const { chain, hang } = linked ? tether(1, guides) : {}
  mirror.scale.x = -1
  mirror.add(virtual)
  virtual.add(partner)
  group.add(mirror)
  if (chain) group.add(chain)
  const a = v(),
    b = v(),
    world = new T.Matrix4(),
    grips = new WeakMap()
  let previous
  function gripFor(glove) {
    const source = glove.parent.getObjectByName('Right')
    if (!grips.has(source)) {
      const hand = source.clone()
      hand.name = 'Left fist'
      virtual.add(hand)
      grips.set(source, { hand, arm: sleeve(hand, true) })
    }
    const grip = grips.get(source)
    if (previous) previous.visible = false
    previous = grip.hand
    previous.visible = true
    previous.children.forEach((part, i) => {
      part.material = source.children[i].material
    })
    return grip
  }
  function hide(lowering = false) {
    rig.clear()
    if (reflected) reflected.visible = false
    if (lowering) return
    mirror.visible = false
    if (chain) chain.visible = false
  }
  function pose(glove, track, offset, drawTurn, low, t, focus, reverse, prior, carry) {
    const { hand, arm } = gripFor(glove)
    mirror.visible = true
    if (chain) chain.visible = true
    glove.visible = false
    const start = linked ? 13 : 1
    const x = track[start],
      y = track[start + 1],
      z = track[start + 2]
    const pitch = track[start + 3],
      yaw = track[start + 4],
      roll = track[start + 5]
    const rotation = track[start + 6] + (linked ? drawTurn : -drawTurn)
    const flight = track[linked ? 20 : 13]
    partner.position.set(0.01, -0.42, 0.23)
    partner.rotation.set(1.32 + rotation * TAU, 0, Math.PI)
    virtual.position.set(x, y, z)
    virtual.rotation.set(pitch - 0.19 * low, yaw + 0.18 * low, roll - 0.47 * low, 'YXZ')
    // A chain orbit releases only the right blade. The paired
    // cartwheel releases both, so it alone opens the support palm.
    const opened = linked ? 0 : T.MathUtils.smoothstep(4 * flight * (1 - flight), 0.001, 0.23)
    if (!linked) {
      rig.cartwheel(partner, flight)
      rig.strike(partner, true, offset, t, focus, !reverse, prior)
    }
    // One forward grip and one reverse. Roll about the wrap itself as
    // the index leaves the ring for a catch or the paired inspection.
    const forward = linked ? (1 - drawTurn) * (1 - track[21]) : 0
    if (forward > 0) {
      virtual.position.x += 0.96 * forward
      virtual.rotation.z -= 1.16 * forward
      partner.position.add(a.set(0, 0, 0.58).applyQuaternion(partner.quaternion))
      partner.rotateX(-Math.PI * forward).rotateY(-0.57 * Math.sin(Math.PI * forward))
      partner.position.sub(a.set(0, 0, 0.58).applyQuaternion(partner.quaternion))
    }
    if (linked) rig.tideSwing(offset, t, focus, reverse, prior, true)
    if (!linked && !focus && !carry) {
      virtual.position.copy(group.position)
      virtual.quaternion.copy(group.quaternion)
      partner.position.copy(item.position)
      partner.quaternion.copy(item.quaternion)
    } else {
      rig.frame(partner, true, offset, track[12], focus + carry)
      virtual.position.y -= 3.61 * low
    }
    rig.shine(partner, reverse ? t : Infinity, track[0])
    arm(virtual, pairedShoulder(offset, focus + carry))
    const phase = rotation - Math.floor(rotation)
    for (const m of hand.children) {
      const w = m.morphTargetInfluences,
        d = m.morphTargetDictionary
      if (!w || !d) continue
      if (d.Loop !== undefined) w[d.Loop] = (1 - opened) * (1 - forward)
      if (d.Release !== undefined)
        w[d.Release] = Math.max(
          opened,
          0.48 * Math.sin(Math.PI * forward),
          T.MathUtils.smoothstep(phase, 0.005, 0.147) - T.MathUtils.smoothstep(phase, 0.807, 0.997),
          reverse && !linked
            ? 0.18 * (T.MathUtils.smoothstep(t, 0.69, 0.86) - T.MathUtils.smoothstep(t, 0.86, 1.39))
            : 0,
        )
      if (d.Open !== undefined) w[d.Open] = opened
    }
    mirror.quaternion.copy(group.quaternion).invert()
    mirror.position.copy(group.position).negate().applyQuaternion(mirror.quaternion)
    if (!linked) {
      reflected.visible = streak.visible
      reflected.position.copy(partner.position)
      reflected.quaternion.copy(partner.quaternion)
      reflected.scale.copy(partner.scale)
      return
    }
    guides.right.place(item, group)
    guides.left.place(partner, virtual, forward)
    knot(item, group, a)
    knot(partner, virtual, b)
    b.x *= -1
    world.compose(group.position, group.quaternion, group.scale).invert()
    const pull = Math.sin(Math.PI * flight)
    const active =
      focus * Math.sin(Math.PI * 1.63 * Math.min(1, t)) -
      (carry ? carry * Math.sin(Math.PI * 1.63 * Math.min(1, prior + t)) : 0)
    const sway = 0.36 * active * (reverse ? -1 : 1) + pull * Math.sin(TAU * flight)
    const curl =
      0.33 * (T.MathUtils.smoothstep(t, 0.097, 0.346) - T.MathUtils.smoothstep(t, 0.382, 0.706))
    const ease = T.MathUtils.smoothstep
    // Sweep the returning loop outside the left cuff during the toss.
    const narrow = 1 - ease(offset, 0.4, 0.66)
    guides.blend = 6 * narrow * ease(track[12], 0, 0.11)
    const drift = 0.36 * narrow * (ease(flight, 0.38, 0.56) - ease(flight, 0.75, 0.96))
    const settle =
      (reverse ? 0.86 : 0.64) * (ease(t, 0.348, 0.627) - ease(t, 0.808, 1.252)) +
      (reverse ? 0.64 : 0.86) * carry * (1 - ease(prior + t, 0.808, 1.252))
    hang(
      a,
      b,
      focus + carry + 0.9 * pull,
      sway + drift + (reverse ? 0.97 : 0) * settle,
      world,
      curl * (reverse ? -1 : 1),
      settle,
    )
  }
  return { pose, hide }
}
