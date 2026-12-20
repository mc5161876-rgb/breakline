// A settled, level lane in Spillway, no cover or armor. Two independent
// patterns aimed at the same torso point, with no health regen between pumps.
import { trace, eye, spawn } from '../public/arena.js'
import { damageFor } from '../public/balance.js'
import { spasDirections } from '../public/duel.js'

export function shotgunSpread(distance, samples = 500, height = 1.15, offset = 0) {
  let state = 17111,
    one = 0,
    two = 0,
    damage = 0,
    peak = 0
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const shooter = { ...spawn(0), x: -7.36, z: distance / 2 }
  const victim = { ...spawn(1), x: -7.36, z: -distance / 2 }
  const len = Math.hypot(offset, height - eye, distance)
  const aim = [offset / len, (height - eye) / len, -distance / len]
  function volley() {
    let total = 0
    for (const d of spasDirections(aim, random)) {
      const m = trace(shooter, victim, d)
      if (m.hit) total += damageFor('Spas', 34, m.distance, false, m.legshot, m.headshot)
    }
    return total
  }
  for (let i = 0; i < samples; i++) {
    const a = volley(),
      b = volley()
    damage += a
    peak = Math.max(peak, a)
    if (a >= 100) one++
    if (a + b >= 100) two++
  }
  return {
    distance,
    mean: +(damage / samples).toFixed(1),
    peak,
    one: one / samples,
    two: two / samples,
  }
}

if (import.meta.main)
  console.table(
    [2, 3, 4, 5, 5.5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 21, 24].map((m) => shotgunSpread(m)),
  )
