// Each slot is a complete appearance. Mouse sensitivity stays the same when
// switching designs, trying a preset or resetting the selected crosshair.
export const movementModes = {
  fixed: ['Fixed', 'Stays still even when shots spread.'],
  arcs: ['Arcs', 'Four outer marks show the full spread.'],
  expand: ['Expand', 'Opens as shots spread. Closes at full accuracy.'],
}
export const defaults = {
  movement: 'arcs',
  lines: true,
  top: true,
  right: true,
  bottom: true,
  left: true,
  length: 7,
  gap: 4,
  width: 2,
  rotation: 0,
  rounded: false,
  color: '#d3fb52',
  opacity: 100,
  dot: false,
  dotSize: 2,
  dotRound: false,
  dotColor: '#d3fb52',
  dotOpacity: 100,
  ring: false,
  radius: 12,
  ringWidth: 2,
  ringColor: '#d3fb52',
  ringOpacity: 100,
  outline: true,
  outlineWidth: 1,
  outlineColor: '#081011',
  outlineOpacity: 100,
}
export const mouseDefaults = { sensitivity: 1, verticalScale: 1, invertY: false }
export const ranges = {
  sensitivity: ['Mouse sensitivity', 0.1, 5, 0.01, '×'],
  verticalScale: ['Vertical multiplier', 0.25, 2, 0.01, '×'],
  length: ['Length', 1, 32],
  width: ['Thickness', 1, 12],
  gap: ['Center gap', 0, 24],
  rotation: ['Rotation', 0, 90, 1, '°'],
  opacity: ['Opacity', 0, 100, 1, '%'],
  dotSize: ['Size', 1, 20],
  dotOpacity: ['Opacity', 0, 100, 1, '%'],
  radius: ['Radius', 2, 48],
  ringWidth: ['Thickness', 1, 12],
  ringOpacity: ['Opacity', 0, 100, 1, '%'],
  outlineWidth: ['Thickness', 1, 6],
  outlineOpacity: ['Opacity', 0, 100, 1, '%'],
}
function preset(color, parts) {
  return { ...defaults, color, dotColor: color, ringColor: color, ...parts }
}
export const presets = {
  Classic: defaults,
  Fine: preset('#66efff', { width: 1, length: 5, gap: 2 }),
  Dot: preset('#faf8ed', { lines: false, dot: true, dotSize: 5, dotRound: true }),
  'T-shape': preset('#ffcb59', { top: false, length: 8, gap: 3 }),
  Ring: preset('#d3fb52', {
    lines: false,
    ring: true,
    radius: 8,
    dot: true,
    dotRound: true,
    dotSize: 3,
  }),
  Diagonal: preset('#ff798b', { rotation: 45, length: 8, rounded: true }),
}
export const storageKey = 'breakline.aim.v2'
export const isColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

function validated(key, value, fallback) {
  if (key === 'movement')
    return typeof value === 'string' && Object.hasOwn(movementModes, value) ? value : fallback
  if (ranges[key]) {
    const [, min, max, step = 1] = ranges[key]
    if (Number.isFinite(value) && value >= min && value <= max)
      return Number((Math.round(value / step) * step).toFixed(2))
  } else if (typeof fallback === 'boolean') {
    if (typeof value === 'boolean') return value
  } else if (isColor(value)) return value.toLowerCase()
  return fallback
}
function readValues(data, fallback) {
  const result = { ...fallback }
  for (const key of Object.keys(result)) result[key] = validated(key, data?.[key], fallback[key])
  return result
}

// Preserve the original turn rate at 1×. Scale pitch before applying the view limit.
export function mouseLook(settings, yaw, pitch, dx, dy) {
  const speed = 0.002 * settings.sensitivity
  const vertical = speed * settings.verticalScale * (settings.invertY ? -1 : 1)
  return { yaw: yaw - dx * speed, pitch: Math.max(-1.5, Math.min(1.5, pitch - dy * vertical)) }
}
export function loadAim() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storageKey))
  } catch {
    /* Missing, invalid or blocked storage uses safe defaults. */
  }
  if (!Array.isArray(saved?.slots)) {
    let old
    try {
      old = JSON.parse(localStorage.getItem('breakline.aim.v1'))
    } catch {}
    // The previous dot was a square using the line color and thickness.
    saved = {
      sensitivity: old?.sensitivity,
      slots: [{ ...old, dotSize: old?.width, dotColor: old?.color, ringColor: old?.color }],
    }
  }
  return {
    selected: [0, 1, 2].includes(saved.selected) ? saved.selected : 0,
    ...readValues(saved, mouseDefaults),
    slots: [defaults, presets.Dot, presets.Ring].map((fallback, i) =>
      readValues(saved.slots[i], fallback),
    ),
  }
}
