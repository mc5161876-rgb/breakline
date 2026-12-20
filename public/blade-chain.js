import * as T from './three.js'

const vector = () => new T.Vector3()

// Draw real interleaving links in one call. Solve for the sag that preserves
// the chain length, then walk equal distances along the arc. Sampling from
// current attachment points makes scrubbing a replay deterministic.
export function tether(scale = 1, guides) {
  const count = 49,
    samples = 74
  const geometry = new T.TorusGeometry(0.064, 0.0165, 6, 16).scale(1.68, 1, 1)
  const silver = new T.MeshStandardMaterial({
    color: 0xb9d1e0,
    metalness: 0.77,
    roughness: 0.22,
    emissive: 0x17202d,
  })
  const chain = new T.InstancedMesh(geometry, silver, count)
  chain.name = 'Undertow tether'
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chain.frustumCulled = false
  const points = Array.from({ length: samples + 1 }, vector)
  const relaxed = guides?.span ? Array.from({ length: samples + 1 }, vector) : null
  const distances = new Float32Array(samples + 1)
  const axis = vector().set(1, 0, 0),
    direction = vector(),
    gravity = vector(),
    link = vector()
  const tangent = vector(),
    size = vector(),
    spin = new T.Quaternion(),
    roll = new T.Quaternion()
  const transform = new T.Matrix4(),
    curl = vector()
  function hang(a, b, force, sway, space, wave = 0, settle = 0, floor = -Infinity) {
    direction.subVectors(b, a)
    gravity.set(sway, -1 - 0.42 * settle, -1.45 - force * 0.27 + 0.91 * settle).normalize()
    // Centrifugal loading pulls the last loop away from the wrists.
    // Bending in opposite directions produces a rolling S behind the cutting hand.
    const uncoil = Math.abs(wave)
    curl
      .set(0.47 * direction.y, -direction.x, 0.18 * direction.z)
      .normalize()
      .multiplyScalar(1.88 * wave)
    // Narrow inspections move the grips apart in depth to fit the frame.
    // Ease into a taut line there so one link never jumps a wrist's width.
    const straight = a.distanceTo(b) + 0.26 * scale * uncoil
    const rest = (7.92 + 0.72 * uncoil) * scale
    const blend = guides?.blend
    const spare = blend ? Math.max(0, blend - Math.abs(straight - rest)) ** 2 / (4 * blend) : 0
    const length = Math.max(straight, rest) + spare
    function trace(sag) {
      let distance = 0
      for (let i = 0; i <= samples; i++) {
        const t = i / samples
        points[i]
          .copy(a)
          .addScaledVector(direction, t)
          .addScaledVector(gravity, 4 * t * (1 - t) * sag)
        if (wave) points[i].addScaledVector(curl, Math.sin(t * 2 * Math.PI) * sag)
        if (points[i].y < floor) points[i].y = floor
        if (i) distance += points[i].distanceTo(points[i - 1])
        distances[i] = distance
      }
      return distance
    }
    let low = 0,
      high = length * 0.56
    for (let i = 0; i < 8; i++) {
      const mid = (low + high) / 2
      if (trace(mid) < length) low = mid
      else high = mid
    }
    let distance = trace((low + high) / 2)
    // Bend the two ends after solving the sag, then space links along
    // the corrected arc. Feeding the bend into the solver makes it snap.
    if (guides) {
      for (let i = 1; i < (guides.span ?? 29); i++) {
        guides.right.clear(points[i], a, i)
        guides.left.clear(points[samples - i], b, i)
      }
      // Round the route around both wrists without moving either end.
      // Filter within this frame so a replay seek gives the same shape.
      if (relaxed) {
        for (let radius = 7; radius > 0; radius -= 2) {
          for (let i = 1; i < samples; i++) {
            const k = Math.min(radius, i, samples - i)
            relaxed[i]
              .copy(points[i - k])
              .add(points[i + k])
              .multiplyScalar(0.25)
              .addScaledVector(points[i], 0.5)
          }
          for (let i = 1; i < samples; i++) points[i].copy(relaxed[i])
        }
      }
      distance = 0
      for (let i = 1; i <= samples; i++) {
        distance += points[i].distanceTo(points[i - 1])
        distances[i] = distance
      }
    }
    const spacing = distance / count
    size.set(spacing / 0.166, scale, scale)
    for (let i = 0, j = 1; i < count; i++) {
      const at = (i + 0.5) * spacing
      while (j < samples && distances[j] < at) j++
      const f = (at - distances[j - 1]) / Math.max(0.000001, distances[j] - distances[j - 1])
      link.lerpVectors(points[j - 1], points[j], f)
      tangent.subVectors(points[j], points[j - 1]).normalize()
      roll.setFromAxisAngle(axis, ((i % 2 ? 0.5 : -0.5) * Math.PI) / 2 + 0.18 * sway)
      spin.setFromUnitVectors(axis, tangent).multiply(roll)
      transform.compose(link, spin, size)
      if (space) transform.premultiply(space)
      chain.setMatrixAt(i, transform)
    }
    chain.instanceMatrix.needsUpdate = true
  }
  return { chain, hang }
}

export function knot(item, holder, out) {
  return out
    .set(0, 0, -0.299)
    .multiply(item.scale)
    .applyQuaternion(item.quaternion)
    .add(item.position)
    .applyQuaternion(holder.quaternion)
    .add(holder.position)
}

// Both tips can pass in front of the opposite glove. Bow any links
// that approach a handle or cutting edge away from the actor's chest.
function carriedEnd() {
  const axis = vector(),
    outward = vector(),
    delta = vector()
  const ease = T.MathUtils.smoothstep
  function place(eye, grip) {
    axis.subVectors(grip, eye).normalize()
    outward.set(0, 0.17, -1).projectOnPlane(axis).normalize()
  }
  function clear(point, eye, i) {
    delta.subVectors(point, eye)
    const along = axis.dot(delta)
    if (along <= 0 || along >= 0.516) return
    const radius2 = delta.lengthSq() - along * along
    const amount =
      ease(along, 0, 0.049) *
      (1 - ease(along, 0.405, 0.516)) *
      (1 - ease(radius2, 0.079 ** 2, 0.248 ** 2)) *
      (1 - ease(i, 43, 66))
    const shift = 0.123 - delta.dot(outward)
    if (shift > 0) point.addScaledVector(outward, amount * shift)
  }
  return { place, clear }
}

// The avatar's support wrist now holds the matching blade. Clone only that
// attachment. The original forearm, outfit and damage rig remain intact.
export function worldPair(body, right, socket) {
  const forearm = body.getObjectByName('LeftForeArm')
  const carrier = new T.Group()
  const paired = right.name === 'Undertow'
  carrier.name = right.name + ' left grip'
  carrier.position.copy(socket)
  carrier.scale.set(-0.095, 0.095, 0.095)
  carrier.rotation.y = 0.23
  const other = (paired ? right : right.getObjectByName('Shear hook')).clone()
  other.name = right.name + ' left'
  other.visible = true
  carrier.add(other)
  forearm.add(carrier)
  // Match the exported palm cavities, keeping the ring outside each
  // glove. Only the chained pair uses a forward grip in the left hand.
  if (paired) {
    other.position.set(-0.105, -0.3115, -1.7163)
    other.rotation.set(Math.PI, 0, 0)
    right.position.set(0.18, -0.3, 0.486)
    right.rotation.set(1.51, 0, Math.PI)
  } else {
    other.position.set(0, -0.29, -2.866)
    other.rotation.set(-0.177, 0, 0)
  }
  const guides = paired && { right: carriedEnd(), left: carriedEnd(), span: 66, blend: 0.29 }
  const head = vector()
  const { chain, hang } = paired ? tether(0.095, guides) : {}
  if (chain) body.add(chain)
  const a = vector(),
    b = vector()
  function anchor(object, out, guide) {
    body.worldToLocal(object.localToWorld(out.set(0, 0, -0.299)))
    guide.place(out, body.worldToLocal(object.localToWorld(head.set(0, 0, 1))))
  }
  const landing = vector().set(0.32, 0, -0.65)
  const resting = new T.Quaternion().setFromEuler(new T.Euler(0, -0.76, -Math.PI / 2, 'YXZ'))
  let drop
  // Capture the release before the ragdoll rotates the arm. Rewinding a
  // replay directly into a fall must use the same launch pose as live play.
  function prepare(active, death) {
    carrier.visible = active
    if (chain) chain.visible = active
    if (drop && (!active || !death || death.time < drop.time)) {
      forearm.add(carrier)
      carrier.position.copy(socket)
      carrier.scale.set(-0.095, 0.095, 0.095)
      carrier.rotation.set(0, 0.23, 0)
      drop = undefined
    }
    if (active && death && !drop) {
      body.attach(carrier)
      drop = { from: carrier.position.clone(), turn: carrier.quaternion.clone() }
    }
  }
  function pose(t, reverse, death) {
    if (death) {
      // Follow the main equipment's vertical arc and bounce, then settle
      // beside it with the edge facing out.
      drop.time = death.time
      const travel = T.MathUtils.smoothstep(drop.time, 0.043, 0.72)
      carrier.position.copy(drop.from).lerp(landing, travel)
      carrier.position.y = T.MathUtils.lerp(
        drop.from.y,
        right.parent.position.y,
        T.MathUtils.smoothstep(drop.time, 0.045, 0.27),
      )
      carrier.quaternion
        .copy(drop.turn)
        .slerp(resting, T.MathUtils.smoothstep(drop.time, 0.055, 0.54))
    }
    if (!paired) return
    anchor(right, a, guides.right)
    anchor(other, b, guides.left)
    const curl = T.MathUtils.smoothstep(t, 0.092, 0.287) - T.MathUtils.smoothstep(t, 0.82, 1)
    hang(
      a,
      b,
      Math.sin(Math.PI * t),
      -0.44 * Math.sin(2 * Math.PI * t),
      null,
      curl * (reverse ? -0.07 : 0.07),
      0,
      death ? death.floor - body.position.y + 0.009 : -Infinity,
    )
  }
  return { prepare, pose }
}

// A local clearance envelope for the closed fist and the triangular
// prong above the handle. Rotate it with the knife and the support hand's
// change of grip, keeping the slack on the outside of each set of fingers.
export function gripGuide(mirror = false) {
  const axis = vector(),
    free = vector(),
    v = vector()
  const ease = T.MathUtils.smoothstep
  let scale = 1
  function place(item, holder, forward = 0) {
    axis.set(0, 0, 1).applyQuaternion(item.quaternion).applyQuaternion(holder.quaternion)
    const spin = forward * Math.PI
    free
      .set(Math.sin(spin), Math.cos(spin), 0)
      .applyQuaternion(item.quaternion)
      .applyQuaternion(holder.quaternion)
    scale = Math.abs(item.scale.z)
    if (mirror) {
      axis.x *= -1
      free.x *= -1
    }
  }
  function clear(point, anchor, i) {
    v.subVectors(point, anchor).multiplyScalar(1 / scale)
    const along = v.dot(axis)
    if (along <= 0) return
    const r = v.length()
    if (r > 4.61 || r < 0.001) return
    const y = v.dot(free)
    const x2 = r * r - along * along - y * y
    const turn = ease(along / r, 0.025, 0.65)
    const lift = ease(y / r, -0.78, -0.14)
    const wrap = ease(r, 0, 0.36)
    const fade = scale * turn * (1 - ease(i, 19, 29)) * (1 - ease(r, 3.09, 4.61))
    const heel = ease(along, 0.69, 1.69) * (1 - ease(along, 1.9, 4.01)) * (1 - ease(x2, 0.03, 1.45))
    const rise = lift * Math.max(0, 0.45 * wrap + 0.627 * heel - y)
    const pull = 0.256 * wrap * (1 - ease(r, 0.31, 1.24))
    point.addScaledVector(free, fade * rise).addScaledVector(axis, -fade * pull)
  }
  return { place, clear }
}
