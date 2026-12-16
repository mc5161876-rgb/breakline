import * as T from './three.js'
import { curvedStudy } from './inspect.js'
import { dt } from './arena.js'
import { swingTicks } from './duel.js'

const ease = (lo, hi, v) => {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}
const pulse = (t, start, crest, end) => ease(start, crest, t) - ease(crest, end, t)
const swingMs = swingTicks * dt * 1000
const inspectMs = 1550
const restartMs = 150
// The shoulder starts moving before the wrist. The return takes a lower path.
export const sweep = (t) => pulse(t, 0.11, 0.51, 1) - 0.115 * pulse(t, 0, 0.16, 0.31)

// Bind the Blender shape keys once per player. Only the fingers change shape.
export function handPose(rig) {
  const channels = { Clasp: [], Curl: [], Release: [], Loop: [] }
  rig.traverse((mesh) => {
    if (!mesh.morphTargetDictionary) return
    for (const [name, index] of Object.entries(mesh.morphTargetDictionary))
      channels[name]?.push({ index, weights: mesh.morphTargetInfluences })
  })
  function set(channel, value) {
    for (const { index, weights } of channel) weights[index] = value
  }
  return (clasp, curl = 0, release = 0, loop = 0) => {
    set(channels.Clasp, clasp)
    set(channels.Curl, curl)
    set(channels.Release, release)
    set(channels.Loop, loop)
  }
}

export function gestures(group, knife, curved) {
  const display = curvedStudy()
  const inverse = new T.Quaternion()
  const wrist = new T.Vector3()
  let inspectAt = -Infinity,
    swingAt = -Infinity,
    drawnAt = -Infinity
  let selected = false
  const neutral = { lift: 0, tilt: 0, roll: 0 }
  const pose = { ...neutral }
  let restart = null
  function cancel() {
    display.clear()
    inspectAt = swingAt = -Infinity
    restart = null
  }
  function inspecting(now) {
    if (inspectAt === -Infinity) return neutral
    const elapsed = now - inspectAt
    const time = elapsed / inspectMs
    pose.lift = ease(0, 0.26, time) - ease(0.71, 1, time)
    pose.tilt = ease(0.17, 0.47, time) - ease(0.52, 0.86, time)
    pose.roll = (0.31 + 0.24 * Math.sin(elapsed * 0.005)) * pose.lift
    if (restart) {
      const weight = 1 - ease(0, restartMs, elapsed)
      pose.lift += (restart.lift - pose.lift) * weight
      pose.tilt += (restart.tilt - pose.tilt) * weight
      pose.roll += (restart.roll - pose.roll) * weight
    }
    return pose
  }
  return {
    cancel,
    get curved() {
      return selected
    },
    select(now, karambit) {
      cancel()
      selected = karambit
      drawnAt = now
    },
    inspect(now, showCurved = selected) {
      if (now - swingAt < swingMs) return false
      if (showCurved) {
        display.inspect(now)
        return true
      }
      restart = inspectAt > swingAt && now - inspectAt < inspectMs ? { ...inspecting(now) } : null
      inspectAt = now
      return true
    },
    swing(now) {
      if (now - swingAt < swingMs) return false
      // Keep the current pose. The animation blends out the inspection as the swing starts.
      if (swingAt > inspectAt) inspectAt = -Infinity
      display.interrupt(now)
      swingAt = now
      return true
    },
    primary(now, busy, offset) {
      if (busy) cancel()
      const { lift: amount, roll } = inspecting(now)
      if (!amount) return
      group.position.x -= 0.62 * amount * offset
      group.position.y += 0.69 * amount
      group.position.z -= 0.98 * amount
      group.rotation.y += 0.67 * amount
      group.rotation.x += 0.09 * amount
      group.rotation.z += roll
    },
    blades(now, glove, fingers, offset) {
      const t = (now - swingAt) / swingMs
      const study = inspecting(now)
      const interrupted = swingAt > inspectAt
      const fade = interrupted ? 1 - ease(0, 0.67, t) : 1
      const lift = study.lift * fade
      const tilt = study.tilt * fade
      const arc = sweep(t)
      const flick = pulse(t, 0.19, 0.56, 0.95)
      const rise = pulse(t, 0, 0.25, 0.54)
      const drop = pulse(t, 0.33, 0.66, 1)
      const draw = (now - drawnAt) / 230
      const low = 1 - ease(0, 0.78, draw)
      const settle = pulse(draw, 0.35, 0.72, 1)

      const rest = (1 - lift) * (1 - Math.max(0, arc))
      let spin = 0,
        withdrawn = 0
      if (selected) {
        const [, x, y, z, pitch, yaw, roll, turn, fold] = display.at(now)
        spin = turn
        withdrawn = fold
        curved.rotation.x = 1.32 + Math.PI * 2 * spin
        group.rotation.set(
          pitch + 0.3 * (1 - rest) + 0.12 * rise - 0.16 * flick - 0.17 * low,
          yaw - 0.23 * (1 - rest) + 0.37 * arc - 0.12 * drop,
          roll - 0.11 * (1 - rest) + 0.17 * rise - 0.5 * flick + 0.13 * drop + 0.2 * low,
          'YXZ',
        )
        // Keep the outer edge visible on tall phone viewports during turns.
        const portrait = 3.65 * Math.max(0, 0.5 / Math.max(0.02, offset) - 1)
        group.position.set(
          (x + 0.91 * (1 - rest) - 2.09 * arc + 0.16 * drop) * offset,
          y -
            0.16 * (1 - rest) +
            0.54 * rise +
            0.55 * arc -
            0.44 * drop -
            3.2 * low +
            0.1 * settle -
            portrait * 0.17 * (1 - withdrawn),
          z - 1.94 * (1 - rest) - 0.36 * arc + 0.24 * drop - 5.9 * (1 - offset) - portrait,
        )
      } else {
        group.rotation.set(
          0.53 + 0.04 * rest - 0.28 * lift + 0.39 * tilt + 0.17 * rise + 0.07 * flick - 0.15 * low,
          -0.53 - 0.11 * rest + 0.19 * lift + 0.34 * tilt + 0.62 * arc - 0.15 * drop,
          1.45 -
            0.14 * rest -
            0.23 * lift +
            0.22 * tilt -
            0.22 * rise +
            0.6 * flick +
            0.18 * low -
            0.04 * settle,
          'YXZ',
        )
        group.position.set(
          (2.44 - 0.92 * rest - 0.97 * lift + 0.35 * tilt - 2.35 * arc + 0.14 * drop) * offset,
          -1.77 +
            0.27 * rest +
            0.78 * lift +
            0.43 * tilt +
            0.45 * rise +
            0.66 * arc -
            0.42 * drop -
            2.9 * low +
            0.08 * settle,
          -5.06 + 0.68 * rest - 0.27 * lift - 1.15 * arc + 0.19 * drop - 1.5 * (1 - offset),
        )
      }
      // Right glove and prop stay in the same local space at every angle.
      group.position.sub(
        wrist.copy(selected ? curved.position : knife.position).applyEuler(group.rotation),
      )
      inverse.copy(group.quaternion).invert()
      const tuck = pulse(t, 0.06, 0.57, 1)
      glove.position.set(
        (-1.88 - 0.46 * withdrawn - 0.19 * lift - 0.24 * tuck) * offset,
        -1.82 - 2.3 * withdrawn - 0.37 * lift - 0.52 * tuck - 1.5 * low + 0.06 * settle,
        -4.72 + 0.22 * tuck - 1.8 * (1 - offset),
      )
      glove.position.sub(group.position).applyQuaternion(inverse)
      glove.rotation.set(
        (selected ? 0.32 : 0.73) - 0.15 * tuck,
        (selected ? 0.69 : 0.84) + 0.12 * lift,
        0.14 - 0.24 * withdrawn - 0.16 * tuck,
        'YXZ',
      )
      glove.quaternion.premultiply(inverse)
      const turn = spin - Math.floor(spin)
      const open = selected ? ease(0.004, 0.16, turn) - ease(0.8, 0.998, turn) : 0
      fingers(0, 0.05 + 0.58 * tuck + 0.3 * lift + 0.15 * withdrawn, open, Number(selected))
    },
  }
}
