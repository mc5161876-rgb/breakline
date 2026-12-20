// One fixed trajectory, sampled by movement, the scene and the trolley.
// Lengths are metres. Positions refer to the rider's boots, Y up.
const clamp = (n) => Math.max(0, Math.min(1, n))
const smooth = (t) => t * t * (3 - 2 * t)

export function cable(id, name, start, end, offset, ticks = 102) {
  const dx = end.x - start.x,
    dz = end.z - start.z
  const span = Math.hypot(dx, dz)
  // A side-mounted davit leaves the natural run-out past each brake clear.
  const mast = {
    offset,
    x: end.x + (1.18 * dx - offset * dz) / span,
    z: end.z + (1.18 * dz + offset * dx) / span,
  }
  return { id, name, start, end, mast, ticks, dx, dz, span, yaw: Math.atan2(-dx, -dz) }
}

export function hanger(line, u) {
  const { start, end, dx, dz } = line
  const top = start.y + 3.59,
    drop = top - end.y - 2.97,
    sag = 1.66
  return {
    x: start.x + u * dx,
    z: start.z + u * dz,
    y: top - drop * u - sag * u * (1 - u),
    pitch: Math.atan2(drop + sag * (1 - 2 * u), line.span),
  }
}

// Start under running speed, accelerate under gravity and brake over the
// last part of the roof. The lanyard pays out as the rider clears the lip.
export function progress(line, tick) {
  const t = clamp(tick / line.ticks)
  return t * (0.48 + t * (1.68 - 1.16 * t))
}
export function cablePose(line, ride) {
  const { start, end, dx, dz } = line
  if (ride.tick >= line.ticks) return { ...end }
  const u = progress(line, ride.tick)
  const settle = 1 - smooth(clamp(ride.tick / 19))
  const edge = 0.12,
    radius = 0.042
  const q = u - edge
  const turn = q <= -radius ? 0 : q >= radius ? q : (q + radius) ** 2 / (4 * radius)
  const t = turn / (1 - edge)
  const lift = 0.15 * Math.sin(Math.PI * clamp(u / 0.26))
  const travel = t * (1 + 0.12 * (1 - t))
  return {
    x: start.x + dx * u + (ride.x - start.x) * settle,
    z: start.z + dz * u + (ride.z - start.z) * settle,
    y: start.y - (start.y - end.y) * travel + lift,
  }
}

export const launchPlate = { offset: 0.192, width: 1.016 }

export function chooseCable(p, lines) {
  if (!lines || !p.on || p.ride || p.climbing || p.emote || p.pitch > 0.16 || p.pitch < -1.38)
    return
  for (const line of lines) {
    const { start } = line
    if (Math.abs(p.y - start.y) > 0.01 || Math.cos(line.yaw - p.yaw) < 0.77) continue
    const x = p.x - start.x,
      z = p.z - start.z
    const back = -(line.dx * x + line.dz * z) / line.span
    const right = (line.dx * z - line.dz * x) / line.span
    // Match the painted rectangle plus a half step at either edge.
    if (
      back >= -0.42 &&
      back <= 1.42 &&
      Math.abs(right - launchPlate.offset) <= launchPlate.width * 0.5 + 0.026
    )
      return line
  }
}

// Only a jump at a launch pad can start the ride. A *new* press lets go.
// Keep each ride immutable so predicted and recorded poses never share a clock.
export function traverse(p, lines, k, dt, floor, health) {
  const jump = !!(k & 16)
  let ride = p.ride
  if (!ride) {
    if (!jump || k & 2) return false
    const line = chooseCable(p, lines)
    if (!line) return false
    ride = { id: line.id, tick: 0, x: p.x, z: p.z, armed: false }
  }
  const line = lines[ride.id]
  const next = { ...ride, tick: ride.tick + 1, armed: !jump || ride.armed }
  const point = cablePose(line, next)
  const support = floor(point.x, point.z, p.map, point.y, health)
  if ((jump && ride.armed) || support > point.y + 0.001) {
    delete p.ride
    // Keep forward momentum on an early drop, without granting a second jump.
    const v = Math.min(1, 4.5 / Math.max(0.01, Math.hypot(p.vx, p.vz)))
    p.vx *= v
    p.vz *= v
    p.vy = Math.min(0, p.vy)
    return false
  }
  p.vx = (point.x - p.x) / dt
  p.vz = (point.z - p.z) / dt
  p.vy = (point.y - p.y) / dt
  Object.assign(p, point)
  p.climbing = false
  p.on = next.tick >= line.ticks
  p.landingLoad = 0
  p.air = Math.min(1, (p.air ?? 0) + 0.125)
  p.clearance = Math.max(0, point.y - support)
  if (p.on) {
    delete p.ride
    p.y = line.end.y
    p.vy = 0
    p.landingLoad = 0.43
  } else p.ride = next
  return true
}
