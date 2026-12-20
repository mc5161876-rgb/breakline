import { trace } from './arena.js'
import { eyeHeight } from './stance.js'

// Predict only a body inside arm's reach, using the same pose that is
// being drawn. Never query another team's position to drive this cue.
export function allyInLine(view, others, state) {
  if (state.gun || !Array.isArray(others) || !view.hp || state.phase !== 'live') return false
  for (const ally of others) {
    if (!ally.hp || ally.seat === view.seat || ally.death) continue
    if (state.infection ? !!view.infected !== !!ally.infected : ally.seat % 2 !== view.seat % 2)
      continue
    const dx = ally.x - view.x,
      dz = ally.z - view.z
    if (dx * dx + dz * dz > 1.21 || Math.abs(view.y - ally.y - eyeHeight(ally)) > 2) continue
    const source = { ...view, map: state.map, y: view.y - eyeHeight(view) }
    if (trace(source, ally, undefined, state.boards).hit) return true
  }
  return false
}

// The centre dot stays clear. The shield and text identify the team even
// when two players overlap and the numbered marker is off screen.
export function drawAlly(ctx, confirmed, height) {
  const { width: w } = ctx.canvas
  const label = confirmed ? 'Ally blocked shot' : 'Ally in line'
  const y = height / 2 - Math.min(52, Math.max(33, Math.round(height * 0.088)))
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = '700 14px Barlow, sans-serif'
  const width = Math.ceil(ctx.measureText(label).width) + 36
  ctx.translate(Math.round((w - width) / 2), Math.round(y))
  ctx.fillStyle = '#07151ce8'
  ctx.fillRect(0, -12, width, 24)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1.75
  ctx.strokeStyle = confirmed ? '#ffcf52' : '#80f9ee'
  ctx.beginPath()
  ctx.moveTo(8, -6)
  ctx.lineTo(20, -6)
  ctx.lineTo(20, 2)
  ctx.lineTo(14, 7)
  ctx.lineTo(8, 2)
  ctx.closePath()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(11, 0)
  ctx.lineTo(17, 0)
  ctx.stroke()
  ctx.fillStyle = '#fffaf2'
  ctx.fillText(label, 26, 0)
  ctx.restore()
}
