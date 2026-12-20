import * as T from './three.js'

// A two-bone arm controlled in torso space. The fingers are skinned to the
// forearm. Their axes differ between the original rifle grips on the rigs.
export function armDirection(body, rig, side) {
  const prefix = side < 0 ? 'Left' : 'Right'
  const upper = body.getObjectByName(prefix + 'Arm')
  const lower = body.getObjectByName(prefix + 'ForeArm')
  const rest = lower.position.clone().normalize()
  const glove = new T.Vector3(
    ...(side < 0
      ? rig
        ? [0.158, 0.08, -0.291]
        : [0.164, 0.133, -0.26]
      : rig
        ? [-0.145, 0.131, -0.277]
        : [-0.15, 0.154, -0.242]),
  ).normalize()
  const axis = new T.Vector3()
  const turn = new T.Quaternion()
  function point(a, b, c, x, y, z) {
    upper.quaternion.setFromUnitVectors(rest, axis.set(a, b, c).normalize())
    turn.setFromUnitVectors(glove, axis.set(x, y, z).normalize())
    lower.quaternion.copy(upper.quaternion).invert().multiply(turn)
  }
  return { upper, lower, point }
}
