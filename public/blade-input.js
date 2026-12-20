import { swingTicks } from './duel.js'
import { dt } from './arena.js'

const cycleMs = swingTicks * dt * 1000
const bufferMs = 150

// One pending click, retained only near the end of recovery. Releasing a
// held button stops the repeat. A tap made during the swing cannot pile up
// several more attacks or follow a weapon change.
export function bladeInput(start) {
  let held = false
  let due = -Infinity
  let queued = -Infinity
  function step(now) {
    if (now < due || (!held && now > queued)) return false
    if (!start(now)) return false
    due = now + cycleMs
    queued = -Infinity
    return true
  }
  function cancel(reset = false) {
    held = false
    queued = -Infinity
    if (reset) due = -Infinity
  }
  return {
    press(now, repeat = false) {
      if (repeat) held = true
      queued = now + bufferMs
      return step(now)
    },
    release() {
      held = false
    },
    step,
    cancel,
  }
}
