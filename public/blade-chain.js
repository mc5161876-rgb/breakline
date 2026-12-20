import * as T from './three.js'

const vector = () => new T.Vector3()

// Draw real interleaving links in one call. Solve for the sag that preserves
// the chain length, then walk equal distances along the arc. Sampling from
// current attachment points makes scrubbing a replay deterministic.
export function tether(scale = 1) {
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
    const length = Math.max(a.distanceTo(b) + 0.26 * scale * uncoil, (7.92 + 0.72 * uncoil) * scale)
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
    const spacing = trace((low + high) / 2) / count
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
  const { chain, hang } = paired ? tether(0.095) : {}
  if (chain) body.add(chain)
  const a = vector(),
    b = vector()
  const anchor = (object, out) => body.worldToLocal(object.localToWorld(out.set(0, 0, -0.299)))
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
    // The exported support palm closes around local Z at -2.3, unlike
    // the firing glove's upright grip. Feed the wrap through that axis.
    other.position.set(0, -0.29, -2.866)
    other.rotation.set(-0.177, 0, 0)
    if (!paired) return
    right.position.set(0, -0.586, 0.28)
    right.rotation.set(1.32, 0, Math.PI)
    const curl = T.MathUtils.smoothstep(t, 0.092, 0.287) - T.MathUtils.smoothstep(t, 0.82, 1)
    hang(
      anchor(right, a),
      anchor(other, b),
      Math.sin(Math.PI * t),
      0.34 * Math.sin(2 * Math.PI * t),
      null,
      curl * (reverse ? -1 : 1),
      0,
      death ? death.floor - body.position.y + 0.009 : -Infinity,
    )
  }
  return { prepare, pose }
}
