import { crouchDrop } from './stance.js'

export const crouchAmount = (p) => Math.max(0, Math.min(1, p.crouch ?? 0))

// Compensate for the vertical arc of the head around the torso. Sitting
// the hips back under the pack offsets the forward travel of the face.
// Both the simulation and the rendered actor use this same pivot.
export function lowerPosture(p, base) {
  const crouch = crouchAmount(p)
  if (!crouch) return base
  const depth = crouchDrop - 0.46
  const back = (0.132 + 0.33 * depth) * crouch
  const lean = base.lean + crouch * (-0.175 - 0.32 * depth - 0.61 * base.lean)
  const arc = 0.749 * (Math.cos(lean) - 1) + 0.1 * Math.sin(lean)
  const dip = base.dip * (1 - 0.8 * crouch) + (crouchDrop + arc) * crouch
  return { ...base, dip, lean, highLean: base.lean, back, crouch }
}

export function lowArms(T, body) {
  const arms = ['LeftArm', 'RightArm'].map((name) => {
    const joint = body.getObjectByName(name)
    return { joint, bind: joint.position.clone() }
  })
  const correction = new T.Quaternion(),
    aim = new T.Quaternion(),
    e = new T.Euler()
  const pivot = new T.Vector3(0, 0.492, -0.044)
  function reset() {
    for (const { joint, bind } of arms) joint.position.copy(bind)
  }
  function pose({ lean, highLean, twist, roll, crouch }, p) {
    if (!crouch) return
    // Rotate both shoulders around a shared clavicle pivot. That keeps
    // the support glove on the prop throughout reloads, even when the
    // torso leans farther down. Carry blade guards above the front knee.
    const pitch = highLean + (p.knife ? crouch * (0.17 - 0.93 * highLean) : 0)
    aim.setFromEuler(e.set(pitch, twist, roll, 'YXZ'))
    correction
      .setFromEuler(e.set(lean, twist, roll, 'YXZ'))
      .invert()
      .multiply(aim)
    for (const { joint, bind } of arms) {
      joint.position.copy(bind).sub(pivot).applyQuaternion(correction).add(pivot)
      joint.quaternion.premultiply(correction)
    }
  }
  return { reset, pose }
}
