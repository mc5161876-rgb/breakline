import { shield, chevron } from './vitals.js'
import { armorSpots } from './maps.js'
import { vaultPanels } from './vault-panels.js'
import { eye, ground } from './arena.js'

// North is -Z, as in the movement solver. Paint a new plate only when
// changing floors. A turn needs just the heading and field of view.
export function buildPlan(canvas, map, stop) {
  const sheet = document.createElement('canvas')
  const side = canvas.width
  const extent = Math.max(map.width, map.depth)
  const span = stop ? Math.min(extent, map.sea ? 33 : 48) : extent
  const center = side / 2,
    w = map.width / 2,
    d = map.depth / 2
  const scale = (side - 48) / span
  const focus = (axis, half) => {
    if (!stop || half <= span / 2) return 0
    const limit = half - span / 2
    return Math.max(-limit, Math.min(limit, stop[axis]))
  }
  const x0 = center - focus('x', w) * scale
  const z0 = center - focus('z', d) * scale
  const foot = stop ? stop.y - eye : 0
  const height = stop ? foot + 1.27 : Infinity
  sheet.width = sheet.height = side
  const ctx = sheet.getContext('2d')
  const screen = canvas.getContext('2d')
  ctx.translate(x0, z0)
  ctx.scale(scale, scale)
  ctx.lineWidth = 2 / scale
  function square(x, z, width, depth, ink) {
    ctx.fillStyle = ink
    ctx.fillRect(x - width / 2, z - depth / 2, width, depth)
  }
  // Routes above open water have no hidden ground plane.
  const below = map.lowerDeck != null && foot < -0.5
  square(0, 0, map.width, map.depth, map.sea ? '#102131' : '#263945')
  if (map.terrain) {
    const step = 0.5
    for (let x = -w; x < w; x += step)
      for (let z = -d; z < d; z += step) {
        const y = ground(x, z, 0, map.id)
        const v = Math.min(75, Math.max(0, Math.round(y * 6)))
        square(x, z, step + 0.09, step + 0.09, `rgb(${39 + v} ${58 + v} ${70 + v})`)
      }
  }
  const { inner, outer, flat, end, single, top } = map.deck
  if (top > 0 && !map.terrain) {
    for (const s of [-1, 1]) {
      const x = (s * (inner + outer)) / 2,
        span = outer - inner
      const back = single ? -flat : -end
      square(x, (s * (back + end)) / 2, span, end - back, '#476472')
      for (let z = flat; z < end; z += 0.65) {
        square(x, s * z, span, 0.146, '#7594a4')
        if (!single) square(x, -s * z, span, 0.146, '#7594a4')
      }
    }
  }
  const rect = (b, ink, trim = 0) => {
    const width = Math.max(b.w, trim / scale),
      depth = Math.max(b.d, trim / scale)
    square(b.x, b.z, width, depth, ink)
  }
  // Omit ceilings when looking at the whole site. In a room only include
  // structure below the viewer's sight line, including full-length sills.
  for (const b of map.boxes) {
    if (b.lower && !below && b.y < 0) continue
    if (b.y >= height || b.material === 'ceiling') continue
    if (b.walkable || b.material === 'bridge') {
      const same = !stop || Math.abs(b.y + b.h - foot) < 0.45
      rect(b, b.step ? '#809fac' : same ? '#55717f' : '#314754')
    }
  }
  for (const b of map.boxes) {
    if (b.lower && !below && b.y < 0) continue
    if (b.y >= height || b.walkable || ['ceiling', 'bridge', 'canopy'].includes(b.material))
      continue
    if (stop && b.y + b.h < foot + 0.12) continue
    rect(b, b.y + b.h < foot + 1.18 ? '#8aa3ae' : '#c2d2d9', 4)
  }
  ctx.lineWidth = 3 / scale
  ctx.strokeStyle = '#a2c0d0'
  ctx.strokeRect(-w, -d, map.width, map.depth)
  // Ladders use a miniature H, shutters a broken line.
  for (const b of map.id === 'vault' ? vaultPanels : (map.panels ?? [])) {
    if (!stop && b.y + b.h < 0) continue
    if (stop && (b.y > foot + 1.7 || b.y + b.h <= foot)) continue
    ctx.strokeStyle = b.glass ? '#a5e8ff' : '#ffd990'
    ctx.setLineDash(b.glass ? [2 / scale, 2 / scale] : [5 / scale, 3 / scale])
    ctx.beginPath()
    const x = b.w > b.d ? b.w / 2 : 0,
      z = x ? 0 : b.d / 2
    ctx.moveTo(b.x - x, b.z - z)
    ctx.lineTo(b.x + x, b.z + z)
    ctx.stroke()
  }
  ctx.setLineDash([])
  // Cables are one-way. A double arrow distinguishes them from both
  // the ladder H and the dashed outlines of breakable windows.
  for (const { start, end, span, yaw } of map.cables ?? []) {
    if (stop && foot < end.y - 0.1) continue
    ctx.save()
    ctx.translate(start.x, start.z)
    ctx.rotate(-yaw)
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -span)
    for (const t of [0.62, 0.76]) {
      ctx.moveTo(-8 / scale, -span * t + 7 / scale)
      ctx.lineTo(0, -span * t)
      ctx.lineTo(8 / scale, -span * t + 7 / scale)
    }
    ctx.strokeStyle = '#081721'
    ctx.lineWidth = 8 / scale
    ctx.stroke()
    ctx.strokeStyle = '#ffeab0'
    ctx.lineWidth = 3.5 / scale
    ctx.stroke()
    ctx.restore()
  }
  for (const l of map.ladders ?? []) {
    if (stop && (l.bottom > foot + 0.21 || l.top < foot - 0.21)) continue
    ctx.save()
    ctx.translate(l.x, l.z)
    ctx.rotate(Math.atan2(-l.dx, -l.dz))
    square(0, 0, 15 / scale, 17 / scale, '#0f1d27')
    for (const x of [-4, 4]) square(x / scale, 0, 3 / scale, 12 / scale, '#ffcf76')
    square(0, 0, 9 / scale, 3 / scale, '#ffcf76')
    ctx.restore()
  }
  ctx.resetTransform()
  const armor = armorSpots[map.id]
  if (armor && !below) {
    const x = x0 + armor.x * scale,
      y = z0 + armor.z * scale
    const shape = new Path2D(shield)
    ctx.save()
    ctx.translate(x - 20, y - 20)
    ctx.scale(5 / 3, 5 / 3)
    ctx.strokeStyle = '#07121c'
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.stroke(shape)
    ctx.fillStyle = '#92eaff'
    ctx.fill(shape)
    ctx.fillStyle = '#07121c'
    ctx.fill(new Path2D(chevron))
    ctx.restore()
  }
  ctx.fillStyle = '#061722'
  ctx.fillRect(0, 0, 38, 38)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 27px system-ui'
  ctx.fillText('N', 7, 29)
  return (pose) => {
    screen.clearRect(0, 0, side, side)
    screen.drawImage(sheet, 0, 0)
    if (!stop) return
    screen.save()
    screen.translate(x0 + pose.x * scale, z0 + pose.z * scale)
    screen.rotate(-pose.yaw)
    const halfFov = Math.atan((Math.tan((pose.fov * Math.PI) / 360) * innerWidth) / innerHeight)
    screen.beginPath()
    screen.moveTo(0, 0)
    screen.arc(0, 0, 73, -Math.PI / 2 - halfFov, -Math.PI / 2 + halfFov)
    screen.closePath()
    screen.fillStyle = '#d3fb5266'
    screen.fill()
    screen.beginPath()
    screen.moveTo(0, -21)
    screen.lineTo(15, 13)
    screen.lineTo(0, 8)
    screen.lineTo(-15, 13)
    screen.closePath()
    screen.lineJoin = 'round'
    screen.strokeStyle = '#07121c'
    screen.lineWidth = 7
    screen.stroke()
    screen.fillStyle = '#d3fb52'
    screen.fill()
    screen.restore()
  }
}
