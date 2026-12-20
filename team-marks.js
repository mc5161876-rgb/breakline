import { castWorld, direction, dt } from './public/arena.js'
const lastMark = new WeakMap()
const gap = Math.round(1.4 / dt)

// A callout fixes a point in the arena. The server traces from the last
// accepted pose. No position, player or lifetime supplied by a client is used.
export function teamMark(game, seat, epoch, life) {
  if (
    game.phase !== 'live' ||
    (game.mode !== 'elimination' && (game.mode !== 'flag' || !game.flag)) ||
    game.teamSize < 2 ||
    epoch !== game.epoch ||
    !game.online[seat] ||
    !game.players[seat]?.hp ||
    game.hunt ||
    game.practice ||
    game.challenge
  )
    return
  const p = game.players[seat]
  if (p.emote || p.emoteRecovery || (game.flag && p.life !== life)) return
  const tick = game.roundTick
  const last = lastMark.get(p)
  if (last?.epoch === epoch && tick - last.tick < gap) return
  lastMark.set(p, { epoch, tick })
  const aim = game.queues[seat].at(-1) ?? p
  const d = direction({
    yaw: aim.yaw + (p.recoilYaw ?? 0),
    pitch: Math.min(1.5, aim.pitch + (p.recoil ?? 0)),
  })
  const { o, wall } = castWorld(p, d, game.boards)
  if (!Number.isFinite(wall) || wall < 0.12 || wall > 96)
    return { type: 'mark', epoch, tick, miss: true }
  const [x, y, z] = o.map((n, i) => Math.round((n + d[i] * wall) * 100) / 100)
  const point = { type: 'mark', epoch, tick, seat, x, y, z }
  const responder = game.rally?.(point)
  if (responder != null) point.responder = responder
  return point
}

export function shareMark(room, i, epoch, send, life) {
  const point = teamMark(room.game, i, epoch, life)
  if (!point) return
  if (point.miss) return send(room.seats[i].ws, point)
  // Shared snapshots are sent to both teams. Keep this message separate,
  // even while the player who owns the other seat is reconnecting.
  for (let j = i % 2; j < room.seats.length; j += 2) {
    const ws = room.seats[j]?.ws
    if (ws) send(ws, point)
  }
}
