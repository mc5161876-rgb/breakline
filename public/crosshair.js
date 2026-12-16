import { fov } from './views.js'
import { spreadRadius } from './duel.js'

export function arcRadius(h, angle) {
  return ((h / 2) * spreadRadius(angle)) / spreadRadius(fov / 2)
}

// The four arcs mark the actual edge of the spread at any screen aspect.
// Keep the selected crosshair intact at the center, even during a jump.
export function drawBloom(ctx, w, h, angle, zoom = 1) {
  if (!angle) return
  const radius = arcRadius(h, angle) * zoom
  const halfArc = Math.min(0.32, 10 / radius)
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.beginPath()
  for (let i = 0; i < 4; i++) {
    const start = (i * Math.PI) / 2 - halfArc
    ctx.moveTo(radius * Math.cos(start), radius * Math.sin(start))
    ctx.arc(0, 0, radius, start, start + 2 * halfArc)
  }
  ctx.lineWidth = 4
  ctx.strokeStyle = '#0b151cde'
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#fffdef'
  ctx.stroke()
  ctx.restore()
}

// One small transparent stamp per destination. Rebuild only as settings change,
// so the HUD, previews and feedback all draw exactly the same pixels.
const stamps = new WeakMap()
const maxOpening = 28
const half = 66 + maxOpening // Leave room for the longest outlined, rotated arms while open.
const turn = Math.PI * 2

function changed(current, last) {
  if (!last) return true
  for (const key in current) if (current[key] !== last[key]) return true
  for (const key in last) if (!(key in current)) return true
  return false
}

function paint(ctx, a) {
  ctx.clearRect(0, 0, half * 2, half * 2)
  ctx.save()
  ctx.translate(half, half)
  function circle(x, y, r, hole = false) {
    ctx.moveTo(x + r, y)
    ctx.arc(x, y, r, 0, hole ? -turn : turn, hole)
    ctx.closePath()
  }
  function ring(pad) {
    const thickness = a.ringWidth / 2 + pad
    circle(0, 0, a.radius + thickness)
    if (a.radius > thickness) circle(0, 0, a.radius - thickness, true)
  }
  function dot(pad) {
    const size = a.dotSize + pad * 2
    const start = -Math.floor(size / 2)
    const center = start + size / 2
    if (a.dotRound) circle(center, center, size / 2)
    else ctx.rect(start, start, size, size)
  }
  function arms(pad) {
    const width = a.width + pad * 2
    const length = a.length + pad * 2
    const offset = (a.width % 2) / 2
    const gap = a.gap + offset - pad
    const end = -gap - length
    function bar(x, y, w, h) {
      if (a.rounded) ctx.roundRect(x, y, w, h, Math.min(w, h) / 2)
      else ctx.rect(x, y, w, h)
    }
    // Odd widths rotate around the middle pixel. Even widths straddle it.
    ctx.save()
    ctx.translate(offset, offset)
    ctx.rotate((a.rotation * Math.PI) / 180)
    if (a.top) bar(-width / 2, end, width, length)
    if (a.right) bar(gap, -width / 2, length, width)
    if (a.bottom) bar(-width / 2, gap, width, length)
    if (a.left) bar(end, -width / 2, length, width)
    ctx.restore()
  }
  const layers = []
  if (a.ring && a.ringOpacity) layers.push([ring, a.ringColor, a.ringOpacity])
  if (a.lines !== false && a.opacity) layers.push([arms, a.color, a.opacity])
  if (a.dot && a.dotOpacity) layers.push([dot, a.dotColor, a.dotOpacity])

  if (a.outline && a.outlineOpacity) {
    // Outline the union once. Cut out the interiors before painting the
    // translucent parts, so their opacity is relative to the scene itself.
    ctx.beginPath()
    for (const [add] of layers) add(a.outlineWidth)
    ctx.fillStyle = a.outlineColor
    ctx.globalAlpha = a.outlineOpacity / 100
    ctx.fill()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = 1
    ctx.beginPath()
    for (const [add] of layers) add(0)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }
  for (const [add, color, opacity] of layers) {
    ctx.beginPath()
    add(0)
    ctx.fillStyle = color
    ctx.globalAlpha = opacity / 100
    ctx.fill()
  }
  ctx.restore()
}

// Use the same accuracy value as the shot simulation. No extra easing here:
// zero must look exactly like the player's resting design on that very frame.
function opening(aim, angle) {
  if (aim.movement !== 'expand' || !angle) return 0
  return Math.max(3, Math.min(maxOpening, Math.round((angle * 4) / 3)))
}

function expanded(aim, amount) {
  if (!amount) return aim
  const lines = aim.lines && aim.opacity && (aim.top || aim.right || aim.bottom || aim.left)
  if (!lines && !(aim.ring && aim.ringOpacity) && aim.dot && aim.dotOpacity) {
    // A dot has no gap to open. Keep its center and add a matching halo until settled.
    return {
      ...aim,
      ring: true,
      radius: aim.dotSize / 2 + 2 + amount,
      ringWidth: 2,
      ringOpacity: aim.dotOpacity,
      ringColor: aim.dotColor,
    }
  }
  return { ...aim, gap: aim.gap + amount, radius: aim.radius + amount }
}

export function previewExtent(aim, angle, h) {
  const a = expanded(aim, opening(aim, angle))
  const extent =
    Math.max(
      a.lines ? a.gap + a.length + 1 : 0,
      a.ring ? a.radius + a.ringWidth / 2 : 0,
      a.dot ? a.dotSize / 2 : 0,
    ) +
    (a.outline ? a.outlineWidth : 0) +
    2
  return aim.movement === 'arcs' ? Math.max(extent, arcRadius(h, angle) + 3) : extent
}

export function drawCrosshair(ctx, w, h, aim, angle = 0, zoom = 1) {
  if (aim.movement === 'arcs') drawBloom(ctx, w, h, angle, zoom)
  const amount = opening(aim, angle)
  let stamp = stamps.get(ctx)
  if (!stamp) {
    const size = half * 2
    const canvas =
      ctx.canvas.ownerDocument?.createElement('canvas') ?? new ctx.canvas.constructor(size, size)
    canvas.width = canvas.height = size
    stamp = { canvas }
    stamps.set(ctx, stamp)
  }
  if (amount !== stamp.amount || changed(aim, stamp.last)) {
    paint(stamp.canvas.getContext('2d'), expanded(aim, amount))
    stamp.amount = amount
    stamp.last = { ...aim }
  }
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(stamp.canvas, Math.floor(w / 2) - half, Math.floor(h / 2) - half)
  ctx.restore()
}
