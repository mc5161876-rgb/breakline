import { ease } from './gait.js'
const bounded = (v, limit = 1) => Math.max(-limit, Math.min(limit, v))
// Frame-rate independent lag at the shoulders. The only output is an
// offset on the foreground rig. No shake, roll or offset on the eye ray.
export function carryMotion() {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const still = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, free: 0 }
  const offset = { ...still }
  let last,
    seat,
    angle,
    pitch,
    gait,
    weight = 0,
    side = 0,
    drive = 0,
    pan = 0,
    tilt = 0,
    phase = 0,
    vertical = 0,
    floating = 0
  return function carry(p, now, blade = false) {
    if (!p || !Number.isFinite(p.gait) || p.preview || reduced?.matches || p.hp <= 0) {
      last = undefined
      return still
    }
    const elapsed = now - last
    const { yaw = 0, pitch: look = 0, vx = 0, vz = 0 } = p
    const velocity = Math.hypot(vx, vz)
    const lateral = bounded((vx * Math.cos(yaw) - vz * Math.sin(yaw)) / 5.6)
    const forward = bounded(-(vx * Math.sin(yaw) + vz * Math.cos(yaw)) / 5.6)
    // The hands lag behind upward acceleration, float near the apex,
    // then follow the descent. Never displace the aiming direction.
    const lift = p.on === false ? bounded((p.vy ?? 0) / 5.45) : 0
    const suspend = p.on === false ? 1 - lift * lift : 0
    const strength = p.on
      ? ease(0.05, 1.5, velocity) * Math.min(1.12, velocity / 5.6) * (p.walk ? 0.77 : 1)
      : 0
    const reset =
      last === undefined ||
      seat !== p.seat ||
      elapsed < 0 ||
      elapsed > 180 ||
      p.gait < gait - 0.08 ||
      p.gait > gait + 2.8
    if (reset) {
      weight = strength
      side = lateral
      drive = forward
      vertical = lift
      floating = suspend
      pan = tilt = 0
      phase = p.gait
    } else if (elapsed > 0) {
      const drag = 1 - Math.exp(-elapsed / 62)
      weight += (strength - weight) * (1 - Math.exp(-elapsed / (p.on ? 61 : 47)))
      vertical += (lift - vertical) * (1 - Math.exp(-elapsed / (p.on ? 22 : 54)))
      floating += (suspend - floating) * (1 - Math.exp(-elapsed / 43))
      if (p.on && Math.abs(vertical) < 0.001) vertical = 0
      if (p.on && floating < 0.004) floating = 0
      side += (lateral - side) * drag
      drive += (forward - drive) * drag
      const turn = Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle))
      pan += (bounded((turn * 290) / elapsed) - pan) * drag
      tilt += (bounded(((look - pitch) * 290) / elapsed) - tilt) * drag
      phase += (p.gait - phase) * (1 - Math.exp(-elapsed / 21))
    }
    last = now
    seat = p.seat
    gait = p.gait
    angle = yaw
    pitch = look
    if (
      strength === 0 &&
      !vertical &&
      !floating &&
      Math.max(weight, Math.abs(pan), Math.abs(tilt), Math.abs(drive), Math.abs(side)) < 0.003
    )
      return still
    const swing = Math.sin(phase + 0.48) * weight
    const toss = weight * (Math.cos(2 * phase - 1.25) + 0.19 * Math.sin(4 * phase))
    const turn = pan * 0.077 - 0.063 * side - 0.078 * (lateral - side)
    const brake = drive - forward
    const width = blade ? 1.52 : 1
    offset.x = turn + width * 0.079 * swing
    offset.y = -0.103 * weight - 0.052 * toss * width - 0.07 * tilt + 0.054 * brake
    offset.z = 0.071 * weight + 0.037 * toss + 0.092 * brake + (blade ? 0.18 * swing : 0)
    offset.pitch = -0.0065 * toss - 0.013 * weight + 0.011 * brake - 0.008 * tilt
    offset.yaw = -0.008 * swing - 0.011 * pan + 0.0065 * side
    offset.roll = -0.014 * swing - 0.024 * side + 0.024 * pan
    offset.y -= 0.112 * vertical + 0.032 * floating
    offset.z += 0.052 * vertical + 0.065 * floating
    offset.pitch -= 0.015 * vertical + 0.008 * floating
    offset.roll += (blade ? 0.021 : 0.012) * floating
    offset.free = blade ? swing + 0.21 * vertical - 0.15 * floating : 0
    return offset
  }
}
