// Reuse the solo clock. Never cover the target or change the hit marker.
// Live range measures between the two players. The summary uses the exact
// ray contact that set the damage, rounded by the server to a decimetre.
export function targetDisplay(text, practice, player, recent) {
  const { target, lastHit } = practice
  if (lastHit && recent) {
    text('round', lastHit.pellets ? lastHit.landed + '/' + lastHit.pellets + ' hit' : lastHit.zone)
    text('time', lastHit.damage + ' DMG')
  } else {
    const range = Math.hypot(target.x - player.x, target.y - player.y, target.z - player.z)
    text('round', range.toFixed(1) + ' m')
    text('time', 'PRACTICE')
  }
}

export function practiceSummary(hit) {
  if (!hit) return ''
  const detail = hit.pellets ? hit.landed + '/' + hit.pellets + ' pellets' : hit.zone
  const range = hit.distance == null ? '' : ' at ' + hit.distance.toFixed(1) + ' m'
  return 'Last hit  ·  ' + detail + '  ·  ' + hit.damage + ' damage' + range
}
