// Render one point on the predicted path. Use the same fraction for lateral
// travel, ramps and jumps so faster displays never alternate between a
// stationary frame and a whole tick of movement. Angles remain instantaneous.
export function viewPosition(previous, player, fraction) {
  const { x, y, z } = player
  if (!previous) return player
  const dx = x - previous.x,
    dy = y - previous.y,
    dz = z - previous.z
  // A reset or a large server correction is not a path through the map.
  if (dx * dx + dy * dy + dz * dz > 0.32 ** 2) return player
  const t = Math.max(0, Math.min(1, fraction))
  const position = { x: previous.x + dx * t, y: previous.y + dy * t, z: previous.z + dz * t }
  if (previous.crouch || player.crouch)
    position.crouch = (previous.crouch ?? 0) * (1 - t) + (player.crouch ?? 0) * t
  return position
}

// Right and left endpoints may alias the output, so read both before
// assigning each field. Use the same contact timing in live view and replay.
const motionFields = [
  'x',
  'y',
  'z',
  'pitch',
  'gait',
  'pace',
  'flowX',
  'flowZ',
  'vx',
  'vy',
  'vz',
  'air',
  'clearance',
  'crouch',
  'landingLoad',
]
export function interpolateBody(out, a, b, t) {
  const spin = b.yaw - a.yaw
  out.yaw = a.yaw + Math.atan2(Math.sin(spin), Math.cos(spin)) * t
  for (const k of motionFields) {
    if (Number.isFinite(a[k]) && Number.isFinite(b[k])) out[k] = a[k] + (b[k] - a[k]) * t
  }
  // The clock is unwrapped across loop seams. Never scrub backwards into
  // a previous move when a new one starts between snapshots.
  if (out.emote && out.emote === a.emote && a.emote === b.emote && b.emoteTick >= a.emoteTick)
    out.emoteTick = a.emoteTick + (b.emoteTick - a.emoteTick) * t
  // The cable trolley runs on the same sample as its rider. Never
  // update a nested ride record in place, including the replay case.
  if (a.ride || b.ride || out.ride) {
    if (a.ride && a.ride.id === b.ride?.id)
      out.ride = { ...a.ride, tick: a.ride.tick + (b.ride.tick - a.ride.tick) * t }
    else {
      const ride = t < 0.5 ? a.ride : b.ride
      if (ride) out.ride = ride
      else delete out.ride
    }
  }
  if (a.on !== b.on) out.on = t <= 0 ? a.on : t >= 1 ? b.on : false
  return out
}

const ease = (start, end, value) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

// One timeline per view. Only filter the animation input, leaving the
// simulated pose untouched. A paused preview can seek straight to any frame.
export function jumpMotion() {
  const pose = { blend: 0, tuck: 0, landing: 0 }
  let airborne = false,
    climbed = false,
    last,
    seat,
    gait,
    takeoff,
    velocity,
    landed = -Infinity,
    impact = 0,
    release = 0,
    residual = 0
  return (p, now) => {
    const dt = now - (last ?? now)
    const visible = p && (p.hp ?? 1) > 0
    const reset =
      !visible ||
      p.preview ||
      last == null ||
      seat !== p.seat ||
      p.gait < gait ||
      dt < 0 ||
      dt > 250
    if (reset) {
      airborne = false
      landed = -Infinity
    }
    if (visible && p.on === false) {
      const vy = p.vy ?? 0
      if (!airborne) {
        climbed = false
        takeoff = reset ? -Infinity : now
        velocity = vy
      } else velocity += (vy - velocity) * (1 - Math.exp(-dt / 34))
      if (p.climbing) climbed = true
      // Stop cycling the legs on ascent. Reach down first, then resume the stride.
      const rise = ease(0, 135, now - takeoff)
      // On a raised landing, give the leading foot time to reach the
      // support even when the descent is too short to build much speed.
      const reach = vy < 0 && p.clearance > 0 ? ease(0, 0.116, p.clearance) : 1
      pose.blend = rise * (1 - 0.52 * ease(1.6, 5, -velocity))
      pose.tuck = p.climbing
        ? 0
        : rise * (1 - ease(0.55, 5.25, Math.abs(velocity))) * (0.32 + 0.68 * reach)
      pose.landing = 0
      airborne = true
    } else {
      if (airborne) {
        landed = now
        release = pose.blend
        // On a raised step the knees may still be tucked at contact.
        residual = Math.max(0, pose.tuck - 0.16)
        // Descent on a rung is supported motion. A real fall after
        // detaching still has the impact recorded by the movement step.
        impact =
          climbed && !p.landingLoad
            ? 0
            : Math.max(ease(0.9, 4.8, -velocity), 0.86 * (p.landingLoad ?? 0))
      }
      const elapsed = now - landed
      pose.blend = release * (1 - ease(0, 105, elapsed))
      pose.tuck = residual * (1 - ease(0, 55, elapsed))
      pose.landing = impact * (ease(0, 50, elapsed) - ease(50, 180, elapsed))
      airborne = false
    }
    last = now
    seat = p?.seat
    gait = p?.gait
    return pose
  }
}
