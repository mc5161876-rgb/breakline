import { pairedBlade } from './blade-catalog.js'
import { deploy, fold } from './blade-collection.js'
import { bladeStudy } from './inspect.js'
import { bladeRig, hookTrails, pairedGrip, pairedShoulder } from './blade-rig.js'
import { dt } from './arena.js'
import { cutWeight, hingeKick } from './blade-slash.js'
import { swingTicks } from './duel.js'
export { handPose } from './blade-rig.js'

const ease = (lo, hi, v) => {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}
const pulse = (t, start, crest, end) => ease(start, crest, t) - ease(crest, end, t)
const swingMs = swingTicks * dt * 1000
export const inspectMs = 2320
const restartMs = 150
const turn = Math.PI * 2
export function gestures(group, knife, curved) {
  const display = bladeStudy()
  const rig = bladeRig(group)
  const trail = hookTrails(group)
  const twins = new Map()
  let inspectAt = -Infinity,
    swingAt = -Infinity,
    previous = -Infinity,
    drawnAt = -Infinity
  let selected = false,
    alternate = false
  const neutral = { lift: 0, roll: 0, reach: 0, tap: 0, turn: 0, dip: 0 }
  const pose = { ...neutral }
  let restart = null
  let lowering = false
  function stopInspection() {
    display.clear()
    rig.clear()
    trail(null, 0)
    for (const pair of twins.values()) pair.hide(lowering)
    inspectAt = -Infinity
    restart = null
  }
  function cancel() {
    stopInspection()
    swingAt = previous = -Infinity
    alternate = false
  }
  function inspecting(now) {
    if (inspectAt === -Infinity) return neutral
    const elapsed = now - inspectAt
    // Let the stock lead, catch the magazine, then turn the sight line
    // through the light. The wrist trails the return to the shoulder.
    pose.dip = pulse(elapsed, 0, 82, 225) + 0.4 * pulse(elapsed, 2080, 2180, inspectMs)
    pose.lift = ease(64, 397, elapsed) - ease(1810, 2180, elapsed)
    pose.reach = ease(355, 681, elapsed) - ease(925, 1260, elapsed)
    pose.tap = pulse(elapsed, 628, 689, 786) + 0.54 * pulse(elapsed, 810, 856, 939)
    pose.turn = ease(1060, 1460, elapsed) - ease(1670, 2070, elapsed)
    pose.roll =
      pose.lift *
      (0.32 +
        0.21 * pulse(elapsed, 90, 425, 980) -
        0.245 * pose.turn +
        0.15 * pulse(elapsed, 1590, 1860, 2170))
    if (restart) {
      const weight = 1 - ease(0, restartMs, elapsed)
      for (const key in pose) pose[key] += (restart[key] - pose[key]) * weight
      if (!weight) restart = null
    }
    return pose
  }
  return {
    cancel,
    // Both fists and any tether lower as a single frozen outgoing pose.
    // The clock and reflections still stop on the original input tick.
    lowering(active) {
      if (active === lowering) return
      lowering = active
      if (!active) for (const pair of twins.values()) pair.hide()
    },
    beginEmote(now) {
      if (now - swingAt < swingMs - 0.001) return false
      // Interrupt inspection without holstering the equipped pair.
      // The other hand still leads when the player resumes attacking.
      stopInspection()
      return true
    },
    choose(straight, ring) {
      knife = straight
      curved = ring
    },
    get curved() {
      return selected
    },
    get swingReverse() {
      return alternate
    },
    select(now, karambit) {
      cancel()
      selected = karambit
      drawnAt = now
    },
    inspect(now, blade) {
      if (now - swingAt < swingMs - 0.001) return false
      if (blade) {
        display.inspect(now, blade.name, selected)
        return true
      }
      restart = inspectAt > swingAt && now - inspectAt < inspectMs ? { ...inspecting(now) } : null
      inspectAt = now
      return true
    },
    // A replay seek can go backwards or land between two strokes.
    // Restore their full timing independently of the last rendered frame.
    seekSwing(start, reverse, prior = -Infinity) {
      cancel()
      swingAt = start
      previous = prior
      alternate = reverse
    },
    swing(now) {
      if (now - swingAt < swingMs - 0.001) return false
      const persistent = selected && pairedBlade(curved.name) && swingAt !== -Infinity
      alternate = !alternate && (persistent || now - swingAt < swingMs + 390)
      previous = swingAt
      display.interrupt(now)
      swingAt = now
      return true
    },
    primary(now, busy, offset) {
      if (busy) cancel()
      const inspection = inspecting(now)
      const { lift: amount, roll } = inspection
      if (!amount && !inspection.dip) return
      group.position.y -= 0.16 * inspection.dip
      group.rotation.z -= 0.12 * inspection.dip
      group.position.x -= 0.62 * amount * offset
      group.position.y += 0.69 * amount
      group.position.z -= 0.98 * amount
      group.rotation.y += 0.67 * amount
      group.rotation.x += 0.09 * amount
      group.rotation.z += roll
      return inspection
    },
    blades(now, glove, fingers, offset) {
      const item = selected ? curved : knife
      const sword = item.name === 'Sabre',
        heavy = item.name === 'Machete',
        rotor = item.name === 'Orbit'
      const track = display.read(now, item.name)
      const paired = item.name === 'Undertow',
        shear = item.name === 'Shear',
        fan = item.name === 'Butterfly'
      const axe = item.name === 'Crescent',
        claw = item.name === 'Switchclaw'
      const [, x, y, z, pitch, yaw, roll, rotation, tuck, contact, slide, dial, onShow] = track
      const airborne = paired ? track[20] : shear ? track[13] : 0
      const flight = 4 * airborne * (1 - airborne)
      const t = (now - swingAt) / swingMs
      const prior = previous === -Infinity ? Infinity : (swingAt - previous) / swingMs
      const duration = shear
        ? 322
        : fan
          ? 363
          : axe
            ? 319
            : claw
              ? 291
              : sword
                ? 255
                : heavy
                  ? 240
                  : 215
      const drawing = Math.max((now - drawnAt) / duration, t < 1 ? t / 0.28 : 0)
      const low = 1 - ease(0, 0.73, drawing)
      const seat = pulse(drawing, 0.36, 0.71, 1)
      const drawTurn = 1 - ease(0.08, 0.8, drawing)
      const focus = cutWeight(t)
      const carry = t < 0.304 ? cutWeight(prior + t) * (1 - focus) : 0
      const pull = focus + carry
      let release = 0
      if (selected) {
        const flip = item.name === 'Talon' ? -1 : 1
        const coast = rotor ? ease(0.716, 0.996, t) : 0
        const spin = rotation - flip * drawTurn + coast * (alternate ? -1 : 1)
        const phase = spin - Math.floor(spin)
        release = ease(0.005, 0.147, phase) - ease(0.807, 0.997, phase)
        item.rotation.set(1.32 + turn * spin, 0, Math.PI)
        const ramp = Math.min(1, Math.max(0, (drawing - 0.08) / 0.72))
        const phaseRate = Math.min(1, Math.max(0, (t - 0.716) / 0.28))
        const coastRate = rotor
          ? ((alternate ? -1 : 1) * 6 * phaseRate * (1 - phaseRate)) / (0.28 * swingMs)
          : 0
        trail(
          item,
          display.speed(now, rotation) +
            (flip * 6 * ramp * (1 - ramp)) / (0.72 * duration) +
            coastRate,
        )
        if (claw) {
          const click = ease(0.61, 0.87, drawing) + 0.17 * pulse(drawing, 0.67, 0.84, 0.99)
          const tension = 1 - 0.82 * pulse(t, 0, 0.175, 0.432) + 0.27 * pulse(t, 0.31, 0.521, 0.821)
          deploy(item, track[13] * click * tension, track[14] - 2.71 * drawTurn)
        }
        if (rotor) {
          // A free-spinning bezel winds against the blade, then coasts
          // after the left glove brushes it. Scrubbing remains deterministic.
          item.getObjectByName('Orbit dial').rotation.x = turn * (-2 * spin + dial)
        }
        group.rotation.set(pitch - 0.24 * low, yaw + 0.21 * low, roll + 0.51 * low, 'YXZ')
        group.position.set(x + 0.39 * low, y + 0.14 * seat, z - 1.07 * low)
        if (paired) rig.orbit(item, track[20])
      } else {
        const flight = item.name === 'Knife' || fan ? 4 * rotation * (1 - rotation) : 0
        if (sword) {
          const glint = pulse(track[0], 3160, 3430, 3770)
          const star = glint ? ease(3220, 3710, track[0]) : 0.686 - 0.55 * slide
          item.getObjectByName('Sabre edge').material.userData.sweep.set(star, contact + glint)
        }
        if (heavy) {
          rig.rollStop(item, rotation)
          release = 0.81 * pulse(rotation, 0.04, 0.41, 0.99)
        }
        group.rotation.set(
          pitch - 0.13 * low,
          yaw - 0.22 * drawTurn,
          roll + (sword ? -0.53 : 0.37) * drawTurn - 0.06 * seat,
          'YXZ',
        )
        group.position.set(
          x + 0.79 * flight + (sword ? -0.94 : 0.54) * drawTurn,
          y - 0.43 * flight + 0.14 * seat,
          z - 0.63 * low,
        )
        if (item.name === 'Knife' || fan) {
          rig.toss(item, rotation)
          release = ease(0.018, 0.28, flight)
        }
        if (fan) {
          const toss = pulse(drawing, 0.187, 0.569, 0.944)
          const kick = hingeKick(t)
          fold(
            item,
            track[13] + Math.PI * (1 - ease(0.253, 0.807, drawing)) - 0.4 * toss - 0.18 * kick,
            track[14] + 2.58 * toss + 0.83 * kick,
          )
          release = Math.max(release, track[15], 0.66 * toss, 0.28 * kick)
          group.rotation.z -= 0.56 * toss
        }
        if (axe) {
          item.rotation.set(1.34, 0, -1.96)
          item.rotateZ(turn * rotation + 1.1 * drawTurn)
          const brace = pulse(drawing, 0.173, 0.52, 0.949)
          group.position.x -= 1.04 * brace
          group.position.y += 0.23 * brace
          group.rotation.z -= 0.54 * brace
          release = 0.29 * Math.sin(Math.PI * rotation) ** 2
        }
      }
      const opened = ease(0.001, 0.23, flight)
      if (paired) {
        rig.tideSwing(offset, t, focus, !alternate, prior)
        release = Math.max(release, opened)
      } else {
        if (shear) {
          rig.cartwheel(item, track[13])
          release = Math.max(release, opened)
          const shine = ease(2890, 3630, track[0])
          item
            .getObjectByName('Shear long edge')
            .material.userData.sweep.set(0.03 + 0.96 * shine, Math.sin(Math.PI * shine))
        }
        rig.strike(item, selected, offset, t, focus, alternate, prior)
      }
      rig.frame(
        item,
        selected,
        offset,
        onShow,
        Math.max(pull, paired ? ease(0.12, 0.57, flight) : 0),
      )
      // Lowering for equip intentionally travels under the frame. Apply
      // this after fitting so the opening pose doesn't recede into space.
      group.position.y -= 3.68 * low
      rig.shine(item, (paired || shear) && alternate ? Infinity : t, track[0])
      // Pull the other glove in for balance and let it rise back into
      // view behind the departing edge. It follows the shoulder, one
      // beat behind the cutting hand, especially on a weighted return.
      const blend = t < 0.304 ? 1 - focus : 0
      const rise = alternate ? 0 : pulse(t, 0, 0.17, 0.46)
      const back = alternate
        ? pulse(t, 0.675, 0.939, 1.415)
        : blend * pulse(prior + t, 0.675, 0.939, 1.415)
      const brace = alternate
        ? pulse(t, 0.03, 0.326, 0.701) + blend * pulse(prior + t, 0.18, 0.584, 1.31)
        : pulse(t, 0.18, 0.584, 1.31)
      // Keep the guarding palm below the returning hilt. A reverse-grip
      // hook clears it earlier. In portrait the two wrists project onto
      // almost the same column, so carry the balance hand lower still.
      const twin = paired || shear
      const room = twin ? 1 : (selected ? 1 : 0.61) * ease(0.31, 0.82, offset)
      const reach = rise + room * back
      const tuckTime = twin
        ? 0
        : alternate
          ? blend * pulse(prior + t, 0.559, 0.936, 1.394)
          : pulse(t, 0.559, 0.936, 1.394)
      const hide = brace + (selected ? 0.73 : 0.97) * tuckTime + 0.93 * (1 - room) * back
      const stretch = heavy || axe || sword ? 1.22 : 1
      rig.offhand(
        glove,
        (-1.88 - 0.53 * tuck - 0.96 * hide + 0.49 * reach + 0.18 * contact) *
          (0.54 + 0.46 * offset),
        -1.82 -
          0.52 * (1 - offset) -
          1.97 * tuck -
          1.18 * hide +
          0.65 * stretch * reach -
          1.5 * low +
          0.08 * seat +
          0.39 * contact,
        -4.72 + 0.21 * hide - 0.61 * reach - 1.8 * (1 - offset),
        (selected ? 0.32 : 0.73) - 0.17 * hide + 0.18 * reach - 0.27 * contact,
        (selected ? 0.69 : 0.84) + 0.09 * tuck - 0.17 * contact - 0.21 * hide + 0.14 * reach,
        0.14 - 0.28 * tuck - 0.18 * hide + 0.32 * reach + 0.13 * contact,
      )
      const curl = 0.05 + 0.46 * hide - 0.04 * reach + 0.25 * tuck + 0.07 * contact
      rig.assist(glove, item, contact, slide, curl)
      fingers(
        0,
        curl,
        Math.max(release, paired || (shear && alternate) ? 0 : 0.18 * pulse(t, 0.69, 0.86, 1.39)),
        Number(selected) * (1 - opened),
        selected ? opened : heavy ? 0 : release,
        group,
        paired || shear ? pairedShoulder(offset, pull) : offset,
      )
      if (paired || shear) {
        if (!twins.has(item)) twins.set(item, pairedGrip(group, item))
        twins.get(item).pose(glove, track, offset, drawTurn, low, t, focus, alternate, prior, carry)
      }
    },
  }
}
