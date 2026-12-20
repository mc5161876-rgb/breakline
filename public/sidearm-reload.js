import { MathUtils } from './three.js'

const smooth = MathUtils.smoothstep
const pulse = (t, start, peak, end) => smooth(t, start, peak) - smooth(t, peak, end)

// Evaluated from the reload clock so scrubbing and interruptions never
// inherit a previous magazine, shell or wrist pose.
export function detailReload(group, glove, item, t, offset, player) {
  if (item.name === 'Spas') {
    // Present the gate once. Each shell lifts against the thumb, then the
    // support hand rolls away and comes back from below for the next one.
    const feed = pulse(t, 0.11, 0.39, 0.68)
    const catchShell = pulse(t, 0.38, 0.55, 0.77)
    const rock = pulse(t, 0.28, 0.54, 0.93)
    group.position.x -= 0.18 * offset * feed
    group.position.y += 0.092 * rock
    group.position.z -= 0.14 * feed
    group.rotation.z += 0.085 * catchShell - 0.083 * feed
    group.rotation.x += 0.043 * rock
    glove.rotation.y += 0.12 * pulse(t, 0.55, 0.7, 0.96)
    return
  }

  const heavy = item.name === 'Deagle'
  const empty = (heavy ? player?.ammo : (player?.handgunAmmo ?? player?.ammo)) === 0
  const present = pulse(t, 0, heavy ? 0.39 : 0.26, 0.92)
  const receive = pulse(t, 0.31, 0.56, 0.79)
  const seat = pulse(t, 0.56, 0.695, 0.83)
  const release = empty ? pulse(t, 0.726, 0.812, 0.966) : 0
  if (heavy) {
    // Draw the heavy frame inward and brace it upright. The heel of
    // the palm presses home, followed by a delayed slide-stop impulse.
    group.position.x -= (0.61 * present + 0.16 * receive) * offset
    group.position.y += 0.24 * present + 0.09 * seat
    group.position.z += 0.43 * present - 0.16 * receive
    group.rotation.x += 0.19 * present - 0.081 * receive - 0.047 * release
    group.rotation.y += 0.21 * present
    group.rotation.z += 0.23 * present - 0.09 * seat
    glove.position.y -= 0.14 * pulse(t, 0.69, 0.78, 0.88)
  } else {
    // Roll the Glock outward for the exchange, turn the well back
    // toward the incoming mag and close the off hand around the grip.
    group.position.x -= 0.42 * offset * receive
    group.position.y += 0.15 * present + 0.08 * seat
    group.rotation.z -= 0.26 * present - 0.15 * receive
    group.rotation.y += 0.14 * present - 0.17 * seat
    group.rotation.x += 0.092 * receive - 0.029 * release
    glove.rotation.z -= 0.19 * pulse(t, 0.7, 0.81, 0.97)
  }
}
