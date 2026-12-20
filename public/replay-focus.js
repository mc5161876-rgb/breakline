import { dt } from './arena.js'
import { isSniper } from './duel.js'
import { drawLens, magnification } from './focus.js'

// The command carries the end of the raise, not the toggle. Read a short
// window on both sides of the playhead so a seek and a real-time play
// reach full magnification on precisely the same tick.
function rifle(frame, seat) {
  const p = frame.players[seat]
  return (
    !(p.life !== undefined && !p.hp) &&
    isSniper(frame.appearance[seat]?.style) &&
    !p.sidearm &&
    !p.knife &&
    !p.emote &&
    !p.utility &&
    !p.throwRecovery
  )
}

export function replayZoom(frames, index, tick, seat) {
  const current = frames[index]
  if (!rifle(current, seat)) return 1
  const next = frames[index + 1]
  if (current.players[seat].scoped && (!next || next.players[seat].scoped)) return magnification

  // Use the same 125 ms lift and 100 ms lowering as scopeView. A switch
  // breaks each search so a nearby second rifle draw cannot inherit zoom.
  let amount = 0
  for (let i = index; i >= 0; i--) {
    const frame = frames[i]
    if (!rifle(frame, seat)) break
    if (frame.players[seat].scoped) {
      // A quick release may be reported one tick after a focused shot.
      // Keep the last confirmed scope through that inter-report trigger.
      const after = frames[i + 1]
      const shot = after?.shots[seat]
      const release =
        shot > frame.tick && shot < after.tick && isSniper(after.players[seat].lastStyle)
          ? shot
          : frame.tick
      amount = Math.max(0, 1 - Math.max(0, tick - release) * dt * 10)
      break
    }
    if ((tick - frame.tick) * dt >= 0.1) break
  }
  if (!current.players[seat].reload) {
    for (let i = index + 1; i < frames.length; i++) {
      const frame = frames[i]
      if (!rifle(frame, seat)) break
      if (frame.players[seat].scoped) {
        // The first focused shot can land between two received snapshots.
        const shot = frame.shots[seat]
        const full = shot > frames[i - 1].tick ? shot : frame.tick
        amount = Math.max(amount, 1 - Math.max(0, full - tick) * dt * 8)
        break
      }
      if (frame.players[seat].reload || (frame.tick - tick) * dt >= 0.125) break
    }
  }
  return 1 + (magnification - 1) * amount * amount * (3 - 2 * amount)
}

// Keep the scope independent of private labels and the 48 px hit marker.
// Only redraw the gradient on a zoom change or buffer resize.
export function replayLens(canvas, world) {
  let last = 1
  return (zoom) => {
    if (zoom <= 1) {
      canvas.hidden = true
      return
    }
    const w = world.width,
      h = world.height
    if (!canvas.hidden && last === zoom && canvas.width === w && canvas.height === h) return
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const g = canvas.getContext('2d')
    g.setTransform(w / innerWidth, 0, 0, h / innerHeight, 0, 0)
    g.clearRect(0, 0, innerWidth, innerHeight)
    drawLens(g, innerWidth, innerHeight, zoom)
    last = zoom
    canvas.hidden = false
  }
}
