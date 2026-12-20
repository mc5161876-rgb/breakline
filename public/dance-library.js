// The authored time base is seconds. Each pose stores two mirrored wrist targets,
// pelvis offset, compression, lean, twist, tilt, two sole targets and an optional
// unwrapped body turn. Targets are in centimetres and angles in degrees.
import start from './dance-opening.js'
import middle from './dance-middle.js'
import end from './dance-finale.js'
const hands = {
  low: [30, 0, 5, 0.42, 0.4],
  back: [39, 14, -32, 0.56, 0.53],
  hip: [21, 17, 14, 0.9],
  pocket: [15, 4, 21],
  cross: [-16, 41, 25, 0.48],
  chest: [7, 44, 26],
  guard: [18, 57, 30],
  face: [9, 70, 28, 0.35, 0.4],
  ear: [24, 71, 6, 0.84, 0.68],
  head: [14, 86, 3, 0.92, 0.55],
  flex: [55, 76, 0, 1],
  goal: [48, 83, 8, 1, 0.6],
  up: [24, 108, 5, 0.48, 0.7],
  high: [59, 93, 9, 0.6, 0.77],
  out: [77, 51, 1, 0.5, 0.74],
  wing: [62, 26, 8, 0.65, 0.6],
  punch: [18, 53, 57, 0.27],
  reach: [26, 31, 50, 0.5, 0.6],
  scoop: [13, 14, 39, 0.54, 0.7],
  clap: [2, 51, 40, 0.39, 1],
  dab: [-13, 64, 24, 0.95, 0.18],
}
const feet = {
  plant: [15],
  wide: [30],
  in: [7],
  tap: [13, 0, 26, 18],
  back: [14, 0, -23, -14],
  toe: [16, 0, 5, -25],
  knee: [13, 38, 20],
  kick: [13, 31, 55, 21],
  heel: [15, 25, -31, -40],
  cross: [-8, 0, 17, 6],
  kneel: [16, 0, -38, -73, 6],
}
function hand(value = 'low') {
  const [x, y, z, flare = 0.5, open = 0] = hands[value] ?? value
  return [x, y, z, flare, open]
}
function foot(value = 'plant') {
  const [x, y = 0, z = 0, pitch = 0, turn = 4] = feet[value] ?? value
  return [x, y, z, pitch, turn]
}
function key([time, left, right, hip = 0, dip = 0, lean = 0, twist = 0, tilt = 0, l, r, spin = 0]) {
  const sign = (v) => (Array.isArray(v) ? (v[5] ?? 0) : 0)
  return [
    time,
    hip,
    dip,
    lean,
    twist,
    tilt,
    spin,
    ...hand(left),
    ...hand(right),
    ...foot(l),
    ...foot(r),
    sign(left),
    sign(right),
  ]
}
function compile(d) {
  const frames = d.keys.map(key)
  const seconds = frames.at(-1)[0]
  const id =
    'move-' +
    Math.round(d.at * 100) +
    '-' +
    d.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-$/, '')
  // Twelve ticks to release the weapon and twelve to recover. Source timing
  // between the first and last keyed poses is independent of both blends.
  const ticks = 24 + Math.round(60 * seconds)
  const { keys, ...meta } = d
  return {
    ...meta,
    id,
    ticks,
    frames,
    seconds,
    travel: d.travel ?? 0,
    sideTravel: d.sideTravel ?? 0,
  }
}
export const dances = [...start, ...middle, ...end].sort((a, b) => a.at - b.at).map(compile)
