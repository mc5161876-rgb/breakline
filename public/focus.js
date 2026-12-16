import { fov } from './views.js'

// Three times the projected size at the center, at every window aspect.
export const magnification = 3
const halfField = Math.tan((fov * Math.PI) / 360)
export const verticalField = (zoom) =>
  zoom === 1 ? fov : (Math.atan(halfField / zoom) * 360) / Math.PI

export function scopeView() {
  let target = false,
    amount = 0
  return {
    get active() {
      return target
    },
    get zoom() {
      return 1 + (magnification - 1) * amount * amount * (3 - 2 * amount)
    },
    toggle() {
      target = !target
    },
    close(immediate = false) {
      target = false
      if (immediate) amount = 0
    },
    step(elapsed) {
      amount = Math.max(0, Math.min(1, amount + elapsed * (target ? 8 : -10)))
    },
  }
}

// The player's own crosshair stays in the clear center. Draw the mask on the
// same canvas so the local feedback report and the live view always agree.
export function drawLens(ctx, w, h, zoom) {
  if (zoom <= 1) return
  const t = (zoom - 1) / (magnification - 1)
  const r = Math.min(w, h) * (0.46 + 0.1 * (1 - t))
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.globalAlpha = t
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
  shade.addColorStop(0, 'rgba(6,18,26,0)')
  shade.addColorStop(0.68, 'rgba(6,18,26,.015)')
  shade.addColorStop(0.92, 'rgba(5,10,13,.14)')
  shade.addColorStop(0.989, 'rgba(3,6,10,.52)')
  shade.addColorStop(1, '#04080b')
  ctx.fillStyle = shade
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.strokeStyle = '#aac1c84d'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, 0, r + 3, 0, 2 * Math.PI)
  ctx.stroke()
  const gap = Math.max(26, r * 0.13)
  for (let side = 0; side < 4; side++) {
    ctx.rotate(Math.PI / 2)
    ctx.fillStyle = '#0b1319cd'
    ctx.fillRect(gap, -0.6, r - gap, 1.2)
    ctx.fillRect(r * 0.74, -1.65, r * 0.26, 3.3)
    ctx.fillStyle = '#f4fbff90'
    ctx.fillRect(r + 1, -1, 6, 2)
  }
  ctx.restore()
}
