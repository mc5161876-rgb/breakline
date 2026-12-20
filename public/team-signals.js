import { dt } from './arena.js'
import { verticalField } from './focus.js'
import { playerName } from './player-names.js'

const duration = Math.round(4.5 / dt)
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
export const canMark = (s, me) =>
  (s?.mode === 'elimination' || (s?.mode === 'flag' && !!s.flag)) &&
  s.teamSize > 1 &&
  !s.hunt &&
  !s.practice &&
  !s.challenge &&
  s.phase === 'live' &&
  s.online[me] &&
  s.players[me]?.hp > 0

// Local coordinates in front of the same YXZ camera used by scene.js.
// A point behind the player gets a bearing on the rim, not a mirrored dot.
export function projectMark(mark, view, w, h, touch = false) {
  const x = mark.x - view.x,
    y = mark.y - view.y,
    z = mark.z - view.z
  const sy = Math.sin(view.yaw),
    cy = Math.cos(view.yaw)
  const sp = Math.sin(view.pitch),
    cp = Math.cos(view.pitch)
  const side = x * cy - z * sy,
    flat = -x * sy - z * cy,
    up = y * cp - flat * sp,
    depth = flat * cp + y * sp
  const focal = (h * 0.5) / Math.tan((verticalField(view.zoom ?? 1) * Math.PI) / 360)
  // Keep the bearing and distance clear of the scoreboard and both thumbs.
  const short = touch && h < 550
  const margin = short
    ? Math.min(w * 0.38, Math.min(221, 156 + h * 0.095))
    : Math.max(54, w * 0.03 + 38)
  const wide = Math.max(34, w * 0.5 - margin)
  const top = Math.max(38, h * 0.5 - Math.max(92, h * 0.08 + 22))
  const bottom = Math.max(
    40,
    h * 0.5 - (touch ? Math.min(h * 0.34, 240) : Math.max(78, h * 0.08 + 22)),
  )
  let dx = side,
    dy = -up
  if (depth <= 0) {
    // Facing away, favour the shortest turn even across the yaw seam.
    dx = (side < 0 ? -1 : 1) * Math.max(Math.abs(side), -depth, 0.01)
    dy = -y
  }
  const factor = Math.min(
    wide / Math.max(1e-6, Math.abs(dx)),
    (dy < 0 ? top : bottom) / Math.max(1e-6, Math.abs(dy)),
  )
  const outside = depth <= 0 || focal / depth > factor
  const scale = outside ? factor : focal / depth
  return {
    x: Math.round(w * 0.5 + dx * scale),
    y: Math.round(h * 0.5 + dy * scale),
    arrow: outside ? Math.atan2(dy, dx) : null,
    distance: Math.round(Math.hypot(x, y, z)),
    height: y > 2 ? '↑' : y < -2 ? '↓' : '',
  }
}
function label(ctx, caption, x, y, ink) {
  ctx.font = '700 14px Barlow, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const w = Math.ceil(ctx.measureText(caption).width / 2) + 8
  x = clamp(x, w + 5, ctx.canvas.width - w - 5)
  ctx.fillStyle = '#06141eed'
  ctx.beginPath()
  ctx.roundRect(x - w, y - 11, w * 2, 22, 3)
  ctx.fill()
  ctx.fillStyle = ink
  ctx.fillText(caption, x, y + 0.5)
}
function badge(ctx, marker, me, w, h, born, reduced, touch) {
  let { x, y, arrow, distance, height } = marker
  const own = marker.seat === me
  const ink = own ? '#dbfb78' : '#f9e8b5'
  const close = Math.hypot(x - w / 2, y - h / 2) < 40
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  if (arrow == null) {
    const r = (close ? 14 : 8) + (reduced ? 0 : Math.max(0, 1 - born / 0.21) * 7)
    ctx.moveTo(0, -r)
    ctx.lineTo(r, 0)
    ctx.lineTo(0, r)
    ctx.lineTo(-r, 0)
    ctx.closePath()
  } else {
    ctx.rotate(arrow)
    ctx.moveTo(-4, -7)
    ctx.lineTo(5, 0)
    ctx.lineTo(-4, 7)
  }
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.lineWidth = 5.6
  ctx.strokeStyle = '#041720'
  ctx.stroke()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = ink
  ctx.stroke()
  ctx.restore()
  const source = own ? 'YOU' : (marker.seat % 2 ? 'B' : 'A') + (1 + Math.floor(marker.seat / 2))
  const offset = close ? 37 : 24
  const above = y <= h * 0.5
  let ly =
    Math.abs(y - h * 0.5) > 68 ? y + (above ? offset : -offset) : y + (above ? -offset : offset)
  const edge = touch ? Math.min(w * 0.36, 165) : 0
  if (ly < 80 || ly > h - 57) ly = y + (above ? offset : -offset)
  if (Math.abs(ly - h * 0.5) < 29 && Math.abs(x - w * 0.5) < 56) {
    // Two small touch zones sometimes leave no room below a vertical arrow.
    ly = h * 0.5 + (above ? -1 : 1) * Math.max(32, Math.min(58, h * 0.5 - 88))
    if (Math.abs(ly - y) < 17) ly = y + (above ? -offset : offset)
  }
  if (touch && h < 550) x = clamp(x, edge, w - edge)
  label(ctx, source + ' · ' + distance + ' m' + (height ? ' ' + height : ''), x, ly, ink)
  return ly
}

export function teamSignals(play) {
  const points = new Map()
  let epoch,
    miss = -Infinity,
    lastTone = -Infinity,
    answer
  const live = document.createElement('div')
  live.className = 'team-call'
  live.setAttribute('role', 'status')
  document.getElementById('hud').append(live)
  function clear() {
    if (points.size || answer || miss !== -Infinity) live.textContent = ''
    points.clear()
    miss = -Infinity
    answer = epoch = undefined
  }
  function receive(mark, s, me) {
    if (!canMark(s, me) || s.epoch !== mark.epoch) return
    if (epoch !== mark.epoch) clear()
    epoch = mark.epoch
    if (mark.miss) {
      miss = mark.tick
      live.textContent = 'Aim at the floor or a wall'
      return
    }
    if (mark.seat % 2 !== me % 2 || !s.players[mark.seat]) return
    points.delete(mark.seat)
    points.set(mark.seat, mark)
    if (mark.seat === me) {
      miss = -Infinity
      answer =
        mark.responder == null ? null : { name: playerName(s, mark.responder), tick: mark.tick }
    }
    const who = mark.seat === me ? 'You' : playerName(s, mark.seat)
    live.textContent =
      answer && mark.seat === me ? 'Marked for ' + answer.name : who + ' marked a position'
    const now = performance.now()
    if (now - lastTone > 340 && !document.hidden) {
      play('teamMark', { gain: 0.66 })
      lastTone = now
    }
  }
  function draw(ctx, s, me, view, reduced, touch, hint) {
    if (epoch == null) return
    if (epoch !== s?.epoch || !canMark(s, me)) return clear()
    const tick = s.roundTick
    const { width: w, height: h } = ctx.canvas
    const visible = []
    ctx.save()
    for (const point of [...points.values()].reverse()) {
      const age = tick - point.tick
      if (age >= duration) {
        points.delete(point.seat)
        continue
      }
      const screen = projectMark(point, view, w, h, touch)
      if (visible.some((a) => Math.abs(a.x - screen.x) < 108 && Math.abs(a.y - screen.y) < 62))
        continue
      visible.push(screen)
      ctx.globalAlpha = clamp((duration - age) / 26, 0, 1)
      screen.label = badge(
        ctx,
        { seat: point.seat, ...screen },
        me,
        w,
        h,
        Math.max(0, age) * dt,
        reduced,
        touch,
      )
    }
    ctx.globalAlpha = 1
    const status =
      tick - miss < 58
        ? 'Aim at a surface'
        : answer && tick - answer.tick < 75
          ? 'Marked for ' + answer.name
          : null
    if (status && !hint && !(h < 390 && w < 440 && answer)) {
      const y = h * 0.5 + Math.min(80, h * 0.23)
      if (
        !visible.some(
          (a) =>
            Math.abs(a.x - w * 0.5) < 110 &&
            Math.min(Math.abs(a.label - y), Math.abs(a.y - y)) < 28,
        )
      )
        label(ctx, status, w * 0.5, y, '#fff8e4')
    }
    ctx.restore()
    if (!points.size && !status) clear()
  }
  return { draw, receive, clear }
}
