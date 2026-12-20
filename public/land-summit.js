import * as T from './three.js'
import { tram } from './arena-posters.js'
import { timberCrate } from './works-detail.js'

const navy = 0x243748,
  slate = 0x53677a,
  zinc = 0x9cb2be,
  snow = 0xf9f9ef,
  gold = 0xffbc2e,
  flare = 0xec5525,
  ocean = 0x087597
const half = Math.PI / 2

// Separate the individual triangles from their dark backing by a narrow
// seam. The whole geodesic shell is batched into the surrounding skyline.
function shell() {
  const geo = new T.IcosahedronGeometry(1, 4)
  const points = geo.attributes.position
  const vertices = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
  const mid = new T.Vector3()
  for (let i = 0; i < points.count; i += 3) {
    mid.set(0, 0, 0)
    vertices.forEach((v, j) => mid.add(v.fromBufferAttribute(points, i + j)))
    mid.multiplyScalar(1 / 3)
    vertices.forEach((v, j) => {
      v.lerp(mid, 0.026)
      points.setXYZ(i + j, v.x, v.y, v.z)
    })
  }
  geo.computeVertexNormals()
  return geo
}

// Tilt the reflector, ribs, feed horn and receiver as one optical assembly.
function dish({ add, pipe, box }) {
  const angle = 0.91
  const sin = Math.sin(angle)
  const cos = Math.cos(angle)
  const point = (r, a, y) => [
    r * Math.cos(a),
    9.7 + cos * y - sin * r * Math.sin(a),
    sin * y + cos * r * Math.sin(a),
  ]
  const segments = Array.from({ length: 9 }, (_, i) => {
    const r = i * 0.64
    return new T.Vector2(r, r * r * 0.06)
  })
  const back = new T.LatheGeometry(segments, 48)
  const face = new T.LatheGeometry([...segments].reverse(), 48)
  add(back, 0, 9.7, 0, 1, 1, 1, zinc, 'far', 0, angle)
  add(face, 0, 9.7, 0, 1, 1, 1, snow, 'far', 0, angle)
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24
    const edge = point(5.12, a, 1.57)
    pipe(edge, point(5.12, a + Math.PI / 24, 1.57), 0.09, flare, 'far')
    if (i % 4 === 0) {
      pipe(edge, point(2.56, a, 0.4), 0.027, zinc, 'far')
      pipe(point(2.56, a, 0.4), point(0, 0, 0), 0.027, zinc, 'far')
    }
    if (i % 12 === 0) pipe(point(4.48, a, 1.2), point(0, 0, 4.2), 0.07, navy, 'far')
  }
  pipe(point(0, 0, 3.86), point(0, 0, 4.7), 0.38, flare, 'far')
  pipe(point(0, 0, 4.12), point(0, 0, 4.38), 0.42, slate, 'far')
  box(0, 3, -2.6, 4.6, 6, 5, slate, 'cast')
  for (const s of [-1, 1]) {
    pipe([s * 1.6, 6, -4], [0, 9.7, 0], 0.46, zinc, 'steel')
    pipe([s * 1.6, 6, -1.1], [0, 9.7, 0], 0.46, snow, 'steel')
  }
}

// Both instruments stand outside the yard, above the security wall.
function observatory(k) {
  const { add, box, local, pipe, label } = k
  const panels = shell()
  const inside = new T.IcosahedronGeometry(0.994, 4)
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 36)
  for (const s of [-1, 1]) {
    local(4 * s, 0, -37 * s, s > 0 ? 0 : Math.PI, () => {
      local(-22, 0, 3, 0.53, () => dish(k))
      add(drum, 0, 5, 0, 10, 10, 10, snow, 'cast')
      add(drum, 0, 7.4, 0, 10.12, 1.8, 10.12, navy, 'steel')
      for (const y of [5, 6.4, 8.4, 9.7])
        add(drum, 0, y, 0, 10.5, 0.24, 10.5, y === 9.7 ? flare : zinc, 'steel')
      for (let i = 0; i < 24; i++)
        local(0, 0, 0, (i * Math.PI) / 12, () => {
          box(0, 7.4, 5.06, 0.09, 1.9, 0.12, snow, 'steel')
          box(0, 7.96, 5.05, 1.26, 0.2, 0.025, slate, 'steel')
        })
      add(inside, 0, 13.4, 0, 6.1, 6.1, 6.1, slate, 'far')
      add(panels, 0, 13.4, 0, 6.1, 6.1, 6.1, snow, 'far')
      box(-9, 4, 1, 8, 8, 7, zinc, 'cast')
      box(-9, 7.8, 1, 8.25, 0.35, 7.3, navy, 'steel')
      box(-9, 6.8, 4.52, 8, 1.4, 0.12, s > 0 ? ocean : flare, 'steel')
      label(-9, 6.8, 4.59, 6, 1.17, 'SUMMIT', snow)
      for (let i = 0; i < 11; i++) {
        const y = i * 1.65
        const tint = i % 4 > 1 ? snow : flare
        for (const sign of [-1, 1]) {
          pipe([10 + sign * 0.85, y, 0], [10 + sign * 0.85, y + 1.65, 0], 0.105, tint)
          pipe([10 + sign * 0.85, y, 0], [10 - sign * 0.85, y + 1.65, 0], 0.05, tint)
        }
        box(10, y, 0, 1.7, 0.1, 0.17, tint)
      }
      box(10, 17.7, 0, 2.7, 0.18, 1.4, slate)
      box(10, 19.1, 0, 0.14, 2.9, 0.14, snow)
      box(10, 20.65, 0, 0.26, 0.4, 0.26, flare)
    })
  }
}

function station({ local, box, label, add }, b, tint) {
  const { x, y, z, w, h, d } = b
  const concrete = b.material === 'stone'
  box(x, y + h / 2, z, w, h, d, concrete ? 0xc4cbd0 : snow, concrete ? 'cast' : 'steel')
  if (concrete) {
    const fan = new T.CylinderGeometry(0.5, 0.5, 1, 20)
    local(x, y + h, z, w > d ? half : 0, () => {
      for (const sign of [-1, 1]) {
        const v = sign * 0.91
        add(fan, 0, 0, v, 1.6, 0.03, 1.6, navy, 'steel')
        add(fan, 0, 0.02, v, 0.42, 0.03, 0.42, zinc, 'steel')
        for (let j = 0; j < 8; j++)
          box(0, 0.022, v, 1.55, 0.013, 0.04, slate, 'steel', (Math.PI * j) / 8)
      }
    })
  } else {
    for (let u = -w / 2 + 0.14; u < w / 2; u += 0.48)
      box(x + u, y + h, z, 0.045, 0.024, d, zinc, 'steel')
  }
  for (let i = 0; i < 4; i++) {
    const span = i % 2 ? d : w
    local(x, y, z, i * half, () => {
      const f = (i % 2 ? w : d) / 2
      box(0, 0.24, f, span, 0.48, 0.05, slate, 'cast')
      box(0, h - 0.16, f, span, 0.32, 0.06, navy, 'steel')
      for (const s of [-1, 1]) {
        box(s * (span / 2 - 0.09), h / 2, f, 0.15, h, 0.07, zinc, 'steel')
        box(s * (span / 2 - 0.09), 0.51, f + 0.03, 0.16, 0.62, 0.033, gold)
      }
      const length = span - 0.42
      const bays = Math.round(length / 0.65)
      for (let j = 1; j < bays; j++)
        box(length * (j / bays - 0.5), h / 2, f, 0.022, h - 0.78, 0.014, zinc)
      if (i % 2 && !concrete && length > 3) {
        box(0, h * 0.53, f, length, h * 0.53, 0.028, tint, 'steel')
        box(0, h * 0.62, f + 0.02, length - 0.24, h * 0.27, 0.04, navy, 'steel')
        for (let j = -1; j <= 1; j++) {
          const u = (j * (length - 0.38)) / 3
          box(u, h * 0.62, f + 0.05, (length - 0.62) / 3, h * 0.21, 0.024, slate, 'steel')
          box(u, h * 0.66, f + 0.07, (length - 0.62) / 3, h * 0.035, 0.024, zinc, 'steel')
        }
        label(0, h * 0.36, f + 0.024, 2, 0.43, 'RELAY', snow)
      } else if (concrete || i % 2) {
        box(0, h * 0.6, f + 0.018, length * 0.8, 1.16, 0.03, navy, 'steel')
        for (let j = -4; j <= 4; j++)
          box(0, h * 0.6 + j * 0.12, f + 0.055, length * 0.77, 0.04, 0.08, slate, 'steel', 0, -0.25)
        box(0, 0.65, f + 0.018, length * 0.8, 0.18, 0.04, tint)
        label(0, h * 0.6 - 0.72, f + 0.035, 0.85, 0.22, 'DANGER', navy)
        for (const t of [-1, 1]) box(t * 0.54, h * 0.6 - 0.72, f + 0.028, 0.08, 0.15, 0.02, tint)
      } else {
        box(0, h * 0.49, f + 0.012, span - 0.3, h * 0.58, 0.025, tint, 'steel')
        const tag = tint === flare ? 'A' : 'B'
        if (length > 3) {
          const u = length * 0.25
          label(-u, h * 0.5, f + 0.032, 1.22, 2, tag, snow)
          box(u, 1.29, f + 0.03, 1.59, 2.58, 0.04, navy, 'steel')
          box(u, 1.23, f + 0.052, 1.42, 2.46, 0.035, slate, 'steel')
          box(u, 1.69, f + 0.077, 1.12, 0.43, 0.04, navy)
          box(u - 0.44, 1, f + 0.11, 0.31, 0.06, 0.08, zinc)
          box(u, 2.75, f + 0.025, 1.14, 0.2, 0.14, navy)
          box(u, 2.74, f + 0.11, 1, 0.11, 0.04, snow)
        } else label(0, h * 0.49, f + 0.032, 1.34, 1.37, '///', snow)
      }
    })
  }
}

function boundary({ local, box, label }, b, side, tint) {
  const { x, z, w, h, d } = b
  const span = side ? d : w
  local(x, 0, z, side ? -Math.sign(x) * half : z > 0 ? Math.PI : 0, () => {
    box(0, h / 2, 0, span, h, 0.6, 0xbcc7cb, 'cast')
    box(0, h - 0.085, 0, span, 0.17, 0.77, snow)
    box(0, 0.35, 0.31, span, 0.7, 0.04, slate, 'cast')
    box(0, h - 1.2, 0.31, span, 1.3, 0.04, side ? slate : tint, 'steel')
    box(0, 1, 0.32, span, 0.16, 0.045, tint)
    const n = Math.round(span / 4)
    for (let i = 1; i < n; i++) {
      const u = span * (i / n - 0.5)
      box(u, h * 0.5, 0.31, 0.17, h, 0.15, zinc, 'steel')
      box(u, h - 1.2, 0.4, 0.19, 0.5, 0.08, gold, 'steel')
      if (side && i % 3 === 1) label(u + 1.96, h - 1.2, 0.342, 2.6, 0.81, 'UPLINK', snow)
    }
    if (!side) {
      box(0, 1.88, 0.39, 6.2, 3.76, 0.17, navy, 'steel')
      for (let i = 0; i < 19; i++) box(0, 0.09 + 0.18 * i, 0.47, 5.76, 0.17, 0.09, slate, 'steel')
      for (const s of [-1, 1]) {
        label(s * 9.9, 1.84, 0.322, 1.76, 1.52, tint === flare ? '01' : '02', navy)
        box(s * 3, 0.9, 0.5, 0.17, 1.8, 0.08, gold)
      }
    }
  })
}

function walkway({ box, local, label, pipe }, map) {
  const { top, end } = map.deck
  const { w: span, d, h, y } = map.boxes.find((b) => b.material === 'bridge')
  box(0, y + h / 2, 0, span, h, d, slate, 'steel')
  for (let i = 1 - span / 2; i < span / 2; i++)
    box(i, y + 0.065, 0, 0.18, 0.16, d + 0.02, navy, 'steel')
  for (const s of [-1, 1]) {
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      // The cable runs identify the underpass even from the far ramp.
      // They sit in the groove between underside joints.
      for (const [i, hue] of [
        [0, slate],
        [1, s < 0 ? flare : ocean],
      ]) {
        const z = 1.22 + i * 0.174
        pipe([-11.97, y - 0.048, z], [11.97, y - 0.048, z], 0.071, hue, 'steel')
        for (let x = -10; x <= 10; x += 4) box(x, y - 0.054, z, 0.106, 0.137, 0.177, navy)
      }
      for (const x of [-8, -2, 4, 10]) {
        box(x, y - 0.042, 0.97, 1.76, 0.088, 0.235, slate, 'steel')
        box(x, y - 0.094, 0.97, 1.614, 0.035, 0.16, new T.Color(3.4, 3.4, 3.2), 'far')
      }
      // Pairs of route dashes and arrows are visible at both entrances.
      for (const x of [-9, -6, -3, 0, 3, 6, 9]) {
        box(x, 0.006, 1.357, 1.79, 0.01, 0.055, snow)
        box(x, 0.006, 1.486, 0.475, 0.01, 0.107, s === 1 ? flare : ocean)
      }
      local(11.944, 1.594, 0, -half, () => {
        box(0, 0, 0, 4.27, 1.517, 0.066, navy, 'steel')
        box(0, 0, 0.042, 4.085, 1.327, 0.025, s > 0 ? ocean : flare)
        label(0, 0.098, 0.059, 3.518, 0.709, 'UNDERPASS', snow)
        for (const v of [-1, 1]) {
          box(v * 1.077, -0.403, 0.072, 1.34, 0.052, 0.027, snow)
          for (const tip of [-1, 1])
            box(
              v * 1.671,
              -0.402 + tip * 0.082,
              0.072,
              0.22,
              0.052,
              0.027,
              snow,
              'grain',
              0,
              0,
              -v * tip * 0.816,
            )
        }
      })
      box(0, top - 0.34, 3, span, 0.38, 0.065, gold, 'steel')
      box(0, top - 0.34, 3.04, 5, 0.44, 0.05, navy, 'steel')
      label(0, top - 0.34, 3.075, 3.8, 0.36, 'CROSSING', snow)
      box(0, top, 2.68, span, 0.009, 0.09, snow)
      for (let i = -11; i <= 11; i++) box(i, top, 2.87, 0.45, 0.01, 0.12, gold)
      for (const x of [-7, 7]) {
        box(x - 0.8, 0.004, 12.7, 0.11, 0.007, 24.9, snow)
        for (let i = 1; i < 13; i++) box(x + 0.8, 0.004, 2 * i, 0.11, 0.007, 1.02, gold)
        box(x, 0.004, 25.1, 1.6, 0.007, 0.12, snow)
        for (const t of [-1, 1])
          box(x + t * 0.27, 0.004, 24.37, 0.16, 0.007, 0.85, snow, 'grain', t * 0.79)
      }
      for (const x of [-16.4, 16.4]) {
        label(x, 0.009, end + 1.13, 3, 1.08, 'UPLINK', navy, 0, -half)
        box(x, 0.004, end + 1.8, 3.5, 0.007, 0.12, gold)
      }
    })
  }
}

// Paired haul lines pass through a four-wheel bogie above each stopped
// cabin. The two cantilever arms keep all suspension hardware off the path.
function cableCar(k, tint, id) {
  const { local, box, pipe, label } = k
  const x = 1.85
  local(x, 0, 2.25, 0, () => {
    for (const s of [-1, 1]) {
      const side = s * 1.38
      box(side, 7.67, 0, 0.085, 0.105, 2.86, navy, 'steel')
      box(side, 9.54, 0, 0.085, 0.105, 2.86, navy, 'steel')
      box(side, 7.12, 0, 0.092, 0.095, 3.24, snow, 'steel')
      box(side, 7.22, 0, 0.092, 0.046, 3.24, navy, 'steel')
      box(side, 9.92, 0, 0.16, 0.08, 3.29, tint, 'steel')
      box(s * 1.03, 7.477, 0, 0.36, 0.036, 1.8, navy, 'steel')
      for (const z of [-0.69, -0.23, 0.23, 0.69])
        box(s * 1.03, 7.508, z, 0.33, 0.041, 0.44, slate, 'grain')
      pipe([0.64 * s, 9.7, -1.47], [0.64 * s, 9.7, 1.47], 0.033, navy, 'steel')
      for (const z of [-0.9, 0, 0.9]) {
        pipe([0.64 * s, 9.71, z], [0.64 * s, 9.57, z], 0.016, navy)
        pipe([0.64 * s, 9.57, z], [0.64 * s, 9.42, z - 0.094], 0.018, gold)
        pipe([0.64 * s, 9.57, z], [0.64 * s, 9.42, z + 0.094], 0.018, gold)
        pipe([0.64 * s, 9.42, z - 0.094], [0.64 * s, 9.42, z + 0.094], 0.019, gold)
      }
      label(side + s * 0.052, 7.47, 0, 0.64, 0.33, id, snow, s * half)
      for (const t of [-1, 1]) {
        pipe([side, 7.1, t * 1.54], [side, 9.81, t * 1.54], 0.065, navy, 'steel')
        pipe([side, 7.79, t * 1.23], [side, 9.41, t * 1.23], 0.041, zinc, 'steel')
        box(side, 9.65, t * 1.37, 0.085, 0.099, 0.19, gold)
        box(s * 0.98, 7.49, t * 1.65, 0.31, 0.46, 0.031, navy, 'steel')
        for (let j = 0; j < 4; j++)
          box(s * 0.98, 7.35 + 0.092 * j, t * 1.68, 0.24, 0.026, 0.051, zinc, 'steel')
        pipe([s * 0.73, 7.06, t * 1.665], [s * 0.73, 9.43, t * 1.665], 0.033, snow, 'steel')
        pipe([s * 0.78, 7.87, t * 1.725], [s * 0.78, 8.79, t * 1.725], 0.032, gold, 'steel')
      }
      box(0, 9.63, s * 1.649, 2.68, 0.26, 0.055, navy, 'steel')
      box(0, 9.61, s * 1.69, 1.32, 0.125, 0.045, 0xffebbb)
      box(0, 9.98, s * 1.704, 2.88, 0.058, 0.047, snow)
      for (const side of [-1, 1]) {
        box(0.91 * side, 10.036, s * 0.95, 0.54, 0.054, 0.39, zinc, 'steel')
        pipe([0.91 * side, 10.07, s * 0.95], [0.17 * side, 11.32, s * 0.68], 0.076, navy, 'steel')
        pipe([0.89 * side, 10.16, s * 0.95], [0.66 * side, 10.53, s * 0.87], 0.081, gold, 'steel')
        if (s > 0)
          pipe([0.17 * side, 11.32, 0.68], [0.17 * side, 11.32, -0.68], 0.049, slate, 'steel')
      }
    }
    box(0, 11.31, 0, 0.71, 0.18, 2.07, navy, 'steel')
    box(0, 10.27, 0, 0.41, 0.52, 0.93, zinc, 'steel')
    for (const z of [-0.81, -0.47, 0.47, 0.81]) {
      pipe([-0.34, 11.55, z], [0.34, 11.55, z], 0.181, navy, 'steel')
      pipe([-0.36, 11.55, z], [0.36, 11.55, z], 0.139, flare, 'steel')
      pipe([-0.369, 11.55, z], [0.369, 11.55, z], 0.074, zinc, 'steel')
    }
  })
  for (const p of [-1, 1]) {
    const line = x + 0.13 * p
    pipe([line, 11.72, -6.81], [line, 11.72, 6.81], 0.046, navy, 'steel')
    // Brackets under both of the exposed service walks.
    for (const [a, b] of [
      [-6.45, 0.6],
      [3.9, 6.45],
    ]) {
      box(x + 0.56 * p, 6.76, (a + b) / 2, 0.13, 0.235, b - a, slate, 'steel')
      box(x + 0.56 * p, 6.64, (a + b) / 2, 0.22, 0.048, b - a, navy, 'steel')
      for (let t = a + 0.29; t < b - 0.24; t += 0.55)
        box(x + 0.66 * p, 7.055, t, 0.093, 0.012, 0.26, gold)
    }
  }
}

// Put compass markings, cabin numbers and equipment backplates on the
// solid parts of the buildings. The shutters and openings remain unobscured.
function terminals(k) {
  const { box, local, label, pipe } = k
  for (const s of [-1, 1])
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      const tint = s === 1 ? flare : ocean
      const id = s === 1 ? '01' : '02'
      cableCar(k, tint, id)
      // Enamel plaques on solid faces in the ticket lobby and gallery.
      for (const [x, y, z, w, angle] of [
        [-1.94, 1.85, 11.745, 1.42, Math.PI],
        [-2.38, 5.12, 10.11, 0.88, 0],
      ]) {
        local(x, y, z, angle, () => {
          box(0, 0, 0, w + 0.109, w * 1.17 + 0.109, 0.064, navy, 'steel')
          k.poster(0, 0, 0.034, w, w * 1.17, tram)
        })
      }
      // The ticket machine replaces a blank service vent opposite
      // the entrance. Keep the contact face flush and the floor open.
      local(-3.83, 0, 8.29, 0, () => {
        box(0, 1.244, 0, 2.364, 1.966, 0.063, navy, 'steel')
        box(0, 1.192, 0.034, 2.267, 1.78, 0.035, zinc, 'steel')
        box(0, 2.047, 0.047, 2.224, 0.214, 0.054, tint)
        label(0, 2.046, 0.078, 1.887, 0.173, 'DAY   PASSES', snow)
        for (const u of [-0.547, 0.547]) {
          box(u, 1.45, 0.067, 0.877, 0.748, 0.066, navy)
          box(u, 1.46, 0.106, 0.754, 0.584, 0.015, 0x12212c)
          for (let j = -1; j <= 1; j++) {
            box(u - 0.104, 1.43 + j * 0.107, 0.117, 0.358, 0.036, 0.011, j ? 0xa5d8df : gold)
            box(u + 0.224, 1.43 + j * 0.107, 0.117, 0.112, 0.041, 0.011, j ? 0x7cb4c4 : gold)
          }
          box(u, 1.662, 0.118, 0.563, 0.024, 0.01, snow)
          box(u, 0.853, 0.062, 0.835, 0.326, 0.077, slate, 'steel')
          box(u - 0.102, 0.874, 0.113, 0.458, 0.086, 0.057, navy)
          box(u - 0.098, 0.927, 0.139, 0.44, 0.02, 0.019, gold)
          box(u + 0.264, 0.845, 0.116, 0.127, 0.192, 0.092, navy)
          box(u + 0.264, 0.894, 0.166, 0.093, 0.041, 0.012, 0x9de7dc)
          box(u, 0.504, 0.072, 0.736, 0.035, 0.093, navy)
        }
      })
      // A backlit destination strip and a pair of keypads at the counter.
      local(0.26, 1.056, 9.97, 0, () => {
        for (const u of [-0.82, 0.82]) {
          box(u, 0.049, 0, 0.31, 0.092, 0.362, navy, 'steel')
          box(u, 0.097, -0.069, 0.263, 0.025, 0.154, 0x8bc6ce)
          for (let r = 0; r < 3; r++)
            for (let j = -1; j <= 1; j++)
              box(
                u + j * 0.081,
                0.102,
                0.059 + r * 0.042,
                0.057,
                0.014,
                0.029,
                j === 1 && r === 2 ? gold : snow,
              )
        }
      })
      box(1.57, 2.774, 11.732, 2.97, 0.44, 0.067, navy)
      label(1.57, 2.778, 11.69, 2.71, 0.343, 'GONDOLA', gold, Math.PI)
      for (const x of [-3.18, 3.04]) {
        box(x, 9.29, 6.82, 0.41, 4.47, 0.132, navy, 'steel')
        box(x, 7.66, 6.82, 0.372, 0.87, 0.36, tint, 'steel')
        for (let i = 0; i < 4; i++) box(x, 9.6 + i * 0.39, 6.82, 0.36, 0.146, 0.36, tint, 'steel')
        box(x, 12.25, 6.82, 0.42, 0.13, 0.42, navy, 'steel')
        pipe([x, 12.26, 6.82], [x, 12.6, 6.82], 0.116, flare, 'steel')
      }
      for (const x of [-1.85, 1.85]) {
        const sign = Math.sign(x)
        pipe([x - 0.22, 11.16, 6.95], [x + 0.22, 11.16, 6.95], 0.52, slate, 'steel')
        pipe([x - 0.25, 11.16, 6.95], [x + 0.25, 11.16, 6.95], 0.36, gold, 'steel')
        pipe([x - 0.29, 11.16, 6.95], [x + 0.29, 11.16, 6.95], 0.18, navy, 'steel')
        for (const p of [-1, 1]) {
          pipe([x + 0.13 * p, 11.72, 6.81], [x + 0.13 * p, 11.14, 10.01], 0.049, navy, 'steel')
          pipe([x + 0.31 * p, 11.16, 6.95], [x + 0.31 * p, 11.85, 6.95], 0.047, navy, 'steel')
        }
        box(x, 10.9, 10.02, 0.77, 0.72, 0.48, zinc, 'steel')
        box(x, 10.97, 10.28, 0.61, 0.34, 0.063, navy, 'steel')
        pipe([x, 11.01, 10.01], [x, 10.78, 6.82], 0.09, navy, 'steel')
        pipe([3.02 * sign, 8.54, 6.82], [3.02 * sign, 10.96, 10.02], 0.116, slate, 'steel')
      }
      box(0, 10.7, 10.02, 6.21, 0.31, 0.21, slate, 'steel')
      box(0, 10.86, 10.02, 6.43, 0.081, 0.31, snow, 'steel')
      for (const z of [6.53, 12.02]) {
        box(-1.1, 3.4, z, 8.91, 0.145, 0.054, tint, 'steel')
        box(-1.1, 3.51, z, 8.91, 0.071, 0.071, snow, 'steel')
      }
      for (const x of [-5.4, 3.16]) {
        box(x, 1.66, 12.014, 0.178, 3.27, 0.08, slate, 'steel')
        box(x, 0.56, 12.059, 0.158, 0.56, 0.042, gold)
        box(x, 1.66, 6.446, 0.178, 3.27, 0.08, slate, 'steel')
      }
      box(-1.44, 1.5, 12.012, 1.73, 2.52, 0.071, tint, 'steel')
      label(-1.44, 1.59, 12.056, 1.15, 0.97, id, snow)
      for (let j = 0; j < 5; j++)
        box(-1.97 + j * 0.26, 0.5, 12.053, 0.11, 0.3, 0.014, navy, 'grain', 0, 0, -0.4)
      for (const x of [-5.03, -3.26]) {
        box(x, 1.27, 12.04, 0.099, 2.54, 0.092, navy, 'steel')
        box(x, 0.83, 12.09, 0.11, 0.95, 0.03, gold)
      }
      box(-1.1, 3.22, 9.16, 0.42, 0.076, 4.2, slate, 'steel')
      box(-1.1, 3.174, 9.16, 0.25, 0.026, 4.06, snow)
      for (const z of [7.6, 9.67, 11.4]) {
        box(-1.1, 3.196, z, 8.44, 0.13, 0.117, slate, 'steel')
        for (const x of [-3.61, 1.03]) box(x, 3.113, z, 2.39, 0.056, 0.163, snow)
      }
      for (const dx of [-1, 1]) {
        pipe(
          [0.48 + 0.84 * dx, 0.097, 17.47],
          [0.48 + 0.84 * dx, 3.32, 12.06],
          0.116,
          navy,
          'steel',
        )
        box(0.48 + dx * 0.89, 3.602, 11.41, 0.085, 0.015, 1.12, gold)
        for (let j = 0; j < 2; j++) {
          const z = 18.72 + j * 0.52
          box(0.48 + dx * 0.28, 0.008, z, 0.168, 0.014, 0.773, gold, 'grain', -0.86 * dx)
        }
      }
      label(0.48, 0.012, 19.96, 2.88, 0.85, 'GONDOLA', snow, 0, -half)
      for (const z of [18.24, 21.45, 24.83, 28.3]) {
        box(-2.75, 2.94, z, 10.45, 0.16, 0.19, slate, 'steel')
        box(-2.75, 2.85, z, 4.45, 0.045, 0.145, snow)
      }
      for (const x of [-7.86, 2.34]) {
        box(x, 2.88, 23.33, 0.13, 0.21, 10.48, tint, 'steel')
        box(x, 1.12, 18.35, 0.31, 0.34, 0.31, gold)
      }
      for (const z of [7.96, 8.6]) {
        box(-3.414, 5.155, z, 0.086, 3.109, 0.076, slate, 'steel')
        box(-3.19, 6.59, z, 0.476, 0.13, 0.077, navy, 'steel')
        box(-3.19, 4.146, z, 0.476, 0.13, 0.077, navy, 'steel')
      }
    })
}

export function summitScenery(k, map) {
  const { box } = k
  observatory(k)
  walkway(k, map)
  terminals(k)
  for (const b of map.boxes) {
    const { x, y, z, w, h, d, material: m } = b
    const tint = m === 'blue' || (m !== 'clay' && z < 0) ? ocean : flare
    if (m === 'bridge') continue
    if (w > map.width || d === map.depth) boundary(k, b, d === map.depth, tint)
    else if (m === 'pale') timberCrate(k, x, y, z, w, h, d)
    else if (m === 'pier') {
      box(x, h / 2, z, w, h, d, zinc, 'cast')
      for (const v of [0.2, h - 0.23]) box(x, v, z, w + 0.05, 0.39, d + 0.05, slate, 'steel')
      box(x, 1, z, w + 0.03, 0.32, d + 0.03, gold)
    } else if (m === 'parapet') {
      box(x, y + h / 2, z, w, h, d, tint, 'steel')
      box(x, y + h - 0.07, z, w, 0.14, d + 0.04, snow, 'steel')
      for (const v of [-1, 0, 1])
        box(x + v * (w / 2 - 0.08), y + h / 2, z, 0.13, h, d + 0.06, navy, 'steel')
    } else station(k, b, tint)
  }
}
