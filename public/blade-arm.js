import * as T from './three.js'

const v = () => new T.Vector3()
const q = () => new T.Quaternion()
const smooth = T.MathUtils.smoothstep
const sources = new WeakMap()

export function bindGeometry(part) {
  return sources.get(part.geometry) ?? part.geometry
}

// Work on an independent cloth surface, even for a reflected fist. Keep
// the immutable source so a player can switch straight back to a firearm.
function skin(part, pivot, axis) {
  const sleeve = /Sleeve|Forearm|shirt/.test(part.material.name)
  const source = bindGeometry(part)
  const p = source.attributes.position,
    n = source.attributes.normal
  const offset = v()
  const radial = v()
  const active = []
  const normals = []
  const original = []
  const vertices = []
  for (let i = 0; i < p.count; i++) {
    offset.fromBufferAttribute(p, i).sub(pivot)
    const along = offset.dot(axis)
    if (!sleeve && along < -0.42) continue
    radial.copy(offset).addScaledVector(axis, -along)
    if (!sleeve && radial.length() > 0.554) continue
    const wrist = sleeve ? 1 : smooth(along, -0.42, -0.102)
    const band = along < 0.55 ? 0 : Math.min(70, Math.round((along - 0.55) / 0.07) + 1)
    active.push(i)
    normals.push(n.getX(i), n.getY(i), n.getZ(i))
    original.push(p.getX(i), p.getY(i), p.getZ(i))
    vertices.push(radial.x, radial.y, radial.z, along, wrist, band)
  }
  if (!active.length) return
  const g = source.clone()
  sources.set(g, source)
  part.geometry = g
  part.frustumCulled = false
  for (const attr of [g.attributes.position, g.attributes.normal]) attr.setUsage(T.DynamicDrawUsage)
  const pos = g.attributes.position.array,
    norm = g.attributes.normal.array
  return (frames) => {
    for (let j = 0, a = 0, b = 0; j < active.length; j++, a += 3, b += 6) {
      const k = 3 * active[j]
      const px = original[a],
        py = original[a + 1],
        pz = original[a + 2]
      const nx = normals[a],
        ny = normals[a + 1],
        nz = normals[a + 2]
      if (!frames) {
        pos[k] = px
        pos[k + 1] = py
        pos[k + 2] = pz
        norm[k] = nx
        norm[k + 1] = ny
        norm[k + 2] = nz
        continue
      }
      const x = vertices[b],
        y = vertices[b + 1],
        z = vertices[b + 2],
        d = vertices[b + 3],
        w = vertices[b + 4]
      const m = frames[vertices[b + 5]]
      const l = d - m[15]
      pos[k] = px + w * (x * m[0] + y * m[4] + z * m[8] + m[12] + m[3] * l - px)
      pos[k + 1] = py + w * (x * m[1] + y * m[5] + z * m[9] + m[13] + m[7] * l - py)
      pos[k + 2] = pz + w * (x * m[2] + y * m[6] + z * m[10] + m[14] + m[11] * l - pz)
      norm[k] = nx + w * (nx * m[0] + ny * m[4] + nz * m[8] - nx)
      norm[k + 1] = ny + w * (nx * m[1] + ny * m[5] + nz * m[9] - ny)
      norm[k + 2] = nz + w * (nx * m[2] + ny * m[6] + nz * m[10] - nz)
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true
  }
}

const wristLine = v().set(0.136, -0.122, 1).normalize()

function elbowJoint(right) {
  const pole = v(),
    tangent = v()
  const line = right ? wristLine : v().set(-1, -0.095, 0).normalize()
  const side = right ? 1 : -1
  return (elbow, target, start, turn, offset) => {
    // Fixed shoulder in camera space. The elbow rotates on a circle
    // about the line from the wrist to the shoulder. The palm direction
    // influences the elbow pole, especially with an upturned hand.
    target.set(side * (1.73 + 0.92 * offset), -3.04, -0.22).sub(start)
    const distance = Math.max(0.04, target.length())
    const a = Math.max(3.46, distance * 0.472),
      b = Math.max(3.8, distance * 0.539)
    const along = (a * a - b * b + distance * distance) / (2 * distance)
    const height = Math.sqrt(Math.max(0, a * a - along * along))
    pole
      .set(side * 0.78, -1.56, 0.08)
      .addScaledVector(tangent.copy(line).applyQuaternion(turn), 1.13)
    pole.addScaledVector(target, -pole.dot(target) / (distance * distance)).setLength(height)
    elbow
      .copy(target)
      .multiplyScalar(along / distance)
      .add(pole)
  }
}

// Keep the hand and handle as one piece. When moving between shoulders,
// ease the whole grip toward a relaxed wrist before fitting the frame.
export function wristLimit() {
  const start = v(),
    target = v(),
    elbow = v(),
    palm = v(),
    axis = v(),
    correction = q()
  const solve = elbowJoint(true)
  return (group, offset, weight) => {
    if (!weight) return
    const rotation = group.quaternion
    for (let i = 0; i < 2; i++) {
      start.copy(group.position)
      start.x *= offset
      start.add(axis.set(0.407, -0.11, 0.704).applyQuaternion(rotation))
      solve(elbow, target, start, rotation, offset)
      palm.copy(wristLine).applyQuaternion(rotation)
      const bend = palm.angleTo(elbow)
      if (bend <= 0.77) break
      axis.crossVectors(palm, elbow).normalize()
      correction.setFromAxisAngle(axis, 0.783 * weight * (bend - 0.77))
      rotation.premultiply(correction)
    }
  }
}

export function sleeve(hand, right) {
  const pivot = right ? v().set(0.407, -0.11, 0.704) : v().set(-0.025, -0.025, 0)
  const axis = right ? v().set(1.093, -1.31, 2.246) : v().set(-3.345, -0.89, 0.28)
  const split = right ? 2.815 : 2.285,
    end = right ? 5.45 : 3.467
  axis.normalize()
  const drives = hand.children.map((part) => skin(part, pivot, axis)).filter(Boolean)
  const frames = Array.from({ length: 71 }, () => new Float32Array(16))
  const matrix = new T.Matrix4(),
    twist = q(),
    upperRoll = q(),
    swivel = q(),
    turn = q(),
    inverse = q()
  const target = v(),
    elbow = v(),
    upper = v(),
    forearm = v(),
    center = v(),
    joint = v(),
    delta = v()
  const start = v(),
    tangent = v()
  const solve = elbowJoint(right)
  const lastLower = v(),
    lastUpper = v()
  let bent = false
  return (group, offset) => {
    if (!group) {
      if (bent) for (const drive of drives) drive(null)
      bent = false
      return
    }
    turn.copy(group.quaternion).multiply(hand.quaternion)
    inverse.copy(turn).invert()
    start
      .copy(pivot)
      .applyQuaternion(hand.quaternion)
      .add(hand.position)
      .applyQuaternion(group.quaternion)
      .add(group.position)
    solve(elbow, target, start, turn, offset)
    forearm.copy(elbow).applyQuaternion(inverse)
    upper.copy(target).sub(elbow).applyQuaternion(inverse)
    // Idle sway moves the entire foreground group, not the sleeve
    // relative to the hand. Reuse the previous buffers in that pose.
    if (
      bent &&
      lastLower.distanceToSquared(forearm) < 1e-12 &&
      lastUpper.distanceToSquared(upper) < 1e-12
    )
      return
    bent = true
    lastLower.copy(forearm)
    lastUpper.copy(upper)
    const a = forearm.length(),
      b = upper.length()
    forearm.normalize()
    upper.normalize()
    twist.setFromUnitVectors(axis, forearm)
    upperRoll.setFromUnitVectors(forearm, upper)
    const lowerScale = (a - 0.55) / (split - 0.55),
      upperScale = b / (end - split)
    const reach = 0.58
    joint.copy(pivot).addScaledVector(forearm, a)
    delta.copy(upper).sub(forearm)
    // Parallel transport the original sleeve and its seams from cuff
    // to shoulder. A round elbow fillet avoids a kink where the two
    // bones meet; no part of the forearm rotates back on itself.
    for (let i = 0; i < frames.length; i++) {
      const d = i ? 0.55 + (i - 1) * 0.07 : 0
      const lower = d < split
      const scale = d < 0.55 ? 1 : lower ? lowerScale : upperScale
      const dist = d < 0.55 ? d - a : (d - split) * scale
      const mix = T.MathUtils.clamp((dist + reach) / (2 * reach), 0, 1)
      const bow = dist > reach ? dist : reach * mix * mix
      center.copy(joint).addScaledVector(forearm, dist).addScaledVector(delta, bow)
      tangent.copy(forearm).lerp(upper, mix).multiplyScalar(scale)
      swivel.identity().slerp(upperRoll, mix).multiply(twist)
      matrix.makeRotationFromQuaternion(swivel).setPosition(center)
      const m = frames[i]
      m.set(matrix.elements)
      m[3] = tangent.x
      m[7] = tangent.y
      m[11] = tangent.z
      m[15] = d
    }
    for (const drive of drives) drive(frames)
  }
}
