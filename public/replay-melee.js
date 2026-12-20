import { dt } from './arena.js'
import { swingTicks } from './duel.js'
import { pairedBlade } from './blade-catalog.js'

const endOfMotion = swingTicks + 0.39 / dt

// The clip holds two-tick snapshots. Preserve the actual start tick, the
// direction and the preceding stroke, even after deleting earlier frames.
export function recordStroke(p, tick, last, appearance) {
  if (!p.knife || p.toss) return null
  const curved = !!p.karambit
  const style = curved ? appearance?.ring : appearance?.blade
  if (last?.curved !== curved || last?.style !== style) last = null
  const pair = pairedBlade(style)
  // Remember the cutting hand even during a long idle. A single blade's
  // backhand is only available as part of a continuous sequence.
  if (!p.swing) return last && (pair || tick - last.start < endOfMotion) ? last : null
  const start = tick - (swingTicks - p.swing)
  if (last?.start === start) return last
  const chained = !!last && start - last.start < endOfMotion
  return {
    start,
    curved,
    style,
    // New paired snapshots carry the hand even if an entire stroke is
    // missing. A legacy recording can still reconstruct it from the cadence.
    reverse:
      pair && typeof p.swingReverse === 'boolean'
        ? p.swingReverse
        : !!last && (pair || chained) && !last.reverse,
    previous: chained ? last.start : -Infinity,
  }
}

export function activeStroke(a, b, tick, seat) {
  const next = b.strokes[seat]
  const stroke = next && next.start <= tick ? next : a.strokes[seat]
  return stroke && tick - stroke.start < endOfMotion ? stroke : null
}
