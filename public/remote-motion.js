import { dt } from './arena.js'
import { snapshotTicks } from './duel.js'
import { interpolateBody } from './jump.js'

const interval = snapshotTicks * dt * 1000
const cushion = 5

// Keep motion on the room's cadence when adjacent packets arrive in a burst.
// Only the opponent's rendered body uses this clock. Gameplay stays current.
export function remoteMotion(targetSeat) {
  const samples = []
  return {
    observe(state, me, now, firstSnapshot = false) {
      const seat = targetSeat ?? 1 - me
      const body = state.players[seat]
      if (state.practice || state.challenge || !state.online[seat] || body.hp <= 0) {
        samples.length = 0
        return
      }
      const last = samples.at(-1)
      let time = now
      if (
        last &&
        !firstSnapshot &&
        last.epoch === state.epoch &&
        last.body.seat === seat &&
        last.body.life === body.life
      ) {
        const expected = last.time + interval
        const error = now - expected
        // Follow persistent clock drift slowly. Snap after a stall or reconnect.
        if (Math.abs(error) <= 2 * interval)
          time = expected + Math.max(-2.5, Math.min(2.5, error * 0.08))
        else samples.length = 0
      } else samples.length = 0
      samples.push({ time, body, epoch: state.epoch })
      if (samples.length > 4) samples.shift()
    },
    apply(rival, now) {
      if (samples.length < 2 || rival.hp <= 0 || rival.seat !== samples.at(-1).body.seat) return
      const target = now - interval - cushion
      let i = 0
      while (i < samples.length - 2 && samples[i + 1].time <= target) i++
      const a = samples[i]
      const b = samples[i + 1]
      const t = Math.max(0, Math.min(1, (target - a.time) / (b.time - a.time)))
      // Both bracketing poses can still be grounded just after a jump arrives.
      rival.on = b.body.on
      interpolateBody(rival, a.body, b.body, t)
    },
  }
}
