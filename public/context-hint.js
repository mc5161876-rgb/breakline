import { ladderAt, ladderTopAt, trace } from './arena.js'
import { bladeReach } from './duel.js'
import { maps } from './maps.js'

// Only prompt when looking at an interaction in reach. Reuse collision
// queries so the hint can never point at a shutter through a solid wall.
export function actionHint(p, boards, hint, touch, melee, survivor) {
  const ladder = ladderAt(p, 1.18)
  if (ladder) {
    const action = p.climbing
      ? touch
        ? 'Back to descend'
        : hint('back') + ' descend  ·  ' + hint('jump') + ' detach'
      : touch
        ? 'Look up + forward'
        : 'Look up + ' + hint('forward')
    return ladder.name + '   /   ' + action
  }
  const top = ladderTopAt(p)
  if (top) return top.name + '   /   ' + (touch ? 'Back' : hint('back')) + ' to descend'
  if (
    boards &&
    maps[p.map]?.boards?.some(
      (b, i) =>
        boards[i] &&
        Math.abs(b.y - p.y) < 3 &&
        Math.abs(b.x - p.x) < 3.6 &&
        Math.abs(b.z - p.z) < 3.6,
    )
  ) {
    const impact = trace(p, null, undefined, boards)
    if (impact.board != null && impact.distance <= bladeReach) {
      const glass = maps[p.map].boards[impact.board].glass
      if (survivor) return glass ? 'Glass   /   Fire to shatter' : 'Boarded   /   Fire to break'
      if (touch) {
        if (melee) return glass ? 'Swing to shatter' : 'Swing to breach'
        return { melee: glass ? 'Shatter' : 'Breach' }
      }
      const key = melee ? hint('fire') : hint('melee')
      return key + (glass ? '   /   Shatter glass' : '   /   Breach boards')
    }
  }
}

export function drawHint(ctx, label) {
  if (!label) return
  const x = innerWidth / 2
  const y = Math.round(innerHeight / 2 + Math.min(innerHeight * 0.18, 97))
  ctx.save()
  ctx.font = '600 15px Barlow, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const width = Math.min(ctx.measureText(label).width + 30, innerWidth - 18)
  ctx.fillStyle = '#07151ce3'
  ctx.fillRect(x - width / 2, y - 14, width, 28)
  ctx.fillStyle = '#ffdb82'
  ctx.fillRect(x - width / 2, y - 14, 3, 28)
  ctx.fillStyle = '#fffaf2'
  ctx.fillText(label, x, y, width - 16)
  ctx.restore()
}
