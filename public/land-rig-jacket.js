import * as T from './three.js'
import { rig } from './oilrig.js'
import { line, shell } from './land-rig-process.js'

const { tank, sea, dock, top, middle } = rig
const sides = [-1, 1]
const half = Math.PI / 2
const ox = 0x6f362b,
  rust = 0xa54d37,
  iron = 0x544945,
  cream = 0xfff4dd,
  gold = 0xf2b43a,
  navy = 0x24333c,
  white = new T.Color(2.14, 2.03, 1.49)
const collar = new T.CylinderGeometry(1, 1, 1, 16)
const skirt = new T.CylinderGeometry(1, 1, 1, 16, 1, true)
// A dark tidal band, salt deposits at the high-water mark, then old
// primer and the remains of a safety coat at the lower process deck.
const cheek = new T.BoxGeometry(1, 1, 1)
const positions = cheek.attributes.position
const shading = []
for (let i = 0; i < positions.count; i++) {
  const base = positions.getY(i) < 0
  if (base) positions.setX(i, positions.getX(i) * 0.337)
  shading.push(...(base ? [0.53, 0.28, 0.19] : [1, 0.946, 0.87]))
}
cheek.setAttribute('color', new T.Float32BufferAttribute(shading, 3))
cheek.computeVertexNormals()
const column = shell(16, [
  [0, 0x372b27],
  [0.092, 0x403831],
  [0.115, 0x706454],
  [0.154, 0x7d4939],
  [0.42, 0xba5035],
  [0.56, 0x843b2e],
  [0.8, 0xad5339],
  [0.923, 0xb9824f],
  [1, 0x773d31],
])
const riser = shell(12, [
  [0, 0x46312b],
  [0.103, 0x644737],
  [0.151, 0xbb8339],
  [0.189, 0xe1a744],
  [0.53, 0xeeae43],
  [0.6, 0xc98638],
  [0.95, 0xf0c16c],
  [1, 0xb4793d],
])

export function support({ add, box }, { x, y, z, w, h, detail }) {
  const pile = detail === 'rig-leg'
  const r = w * 0.5
  add(pile ? column : riser, x, y + h / 2, z, r, h, r, 0xffffff, 'steel')
  if (pile) {
    for (const v of [sea + 0.57, sea + 1.24, tank - 0.49, -1.64, -0.6]) {
      add(collar, x, v, z, r + 0.107, 0.346, r + 0.107, v < -12 ? navy : ox, 'steel')
      add(collar, x, v + 0.157, z, r + 0.178, 0.099, r + 0.178, rust, 'steel')
    }
    add(skirt, x, -2.292, z, r + 0.016, 0.496, r + 0.016, 0xbf8e56, 'steel')
    box(x, -0.597, z, 2.754, 0.396, 2.753, ox, 'steel')
    box(x, -0.384, z, 3.24, 0.227, 3.25, rust, 'steel')
    // Splayed cheek plates spread the load into the deck girders.
    for (const s of sides) {
      add(cheek, x, -2.215, z + 0.934 * s, 4.062, 3.534, 0.229, 0xbd8449, 'steel')
      add(cheek, x + 0.934 * s, -2.215, z, 4.927, 3.534, 0.229, 0xbc8045, 'steel', half)
    }
  } else {
    for (const v of [sea + 0.79, -10.63, tank, -3.19, -1.14])
      add(collar, x, v, z, 0.572, 0.148, 0.572, iron, 'steel')
    add(collar, x, -0.493, z, 0.696, 0.417, 0.696, 0xb87928, 'steel')
    add(collar, x, -0.321, z, 0.825, 0.155, 0.825, ox, 'steel')
  }
}

// Chords, knee braces and shear plates outside the playable galleries.
// The starboard stair occupies the near quadrant of the eastern truss.
export function jacket(k) {
  const { pipe, box, local } = k
  const chord = tank - 0.508,
    toe = sea + 1.247
  for (const s of sides) {
    const z = 13.32 * s
    // Seat the bottom ties above the waves and clear of a swimmer’s head.
    pipe([-12.91, toe, z], [12.91, toe, z], 0.251, iron, 'steel')
    pipe([13.214 * s, toe, -13.32], [13.214 * s, toe, s > 0 ? -4.258 : 13.32], 0.246, iron, 'steel')
    for (const a of sides) {
      const x = 12.91 * a
      const stair = a === 1 && s === 1
      const beamX = 13.25 * a
      pipe([x, toe, z], [0, -0.92, z], 0.357, rust, 'steel')
      if (stair) {
        pipe([x, toe, z], [11.116, chord, 10.581], 0.288, rust, 'steel')
        pipe([x, chord, z], [x, -0.947, 9.92], 0.306, rust, 'steel')
      } else pipe([x, toe, z], [beamX, -0.92, 0], 0.334, rust, 'steel')
      pipe([x, chord, z], [6.661 * a, toe, z], 0.223, ox, 'steel')
      pipe([x, chord, z], [6.483 * a, -0.94, z], 0.265, rust, 'steel')
      if (!stair) {
        pipe([x, chord, z], [13.214 * a, toe, s * 7.424], 0.233, ox, 'steel')
        pipe([x, chord, z], [x, -0.94, s * 6.794], 0.261, rust, 'steel')
      }
      box(x, chord, z, 2.559, 0.53, 2.554, ox, 'steel')
      box(11.794 * a, chord, z, 1.37, 0.473, 0.52, rust, 'steel')
      box(11.673 * a, chord, s * 12.353, 0.377, 0.428, 2.11, iron, 'steel')
      for (const t of sides) {
        pipe([x, -5.29, z], [x + 1.99 * a, -0.64, z + t * 2.91], 0.217, rust, 'steel')
        pipe([x, -5.29, z], [x + t * 2.91, -0.64, z + 3.27 * s], 0.238, rust, 'steel')
      }
      // Each pipe bundle curves into the bottom flange of the gallery,
      // clear of the aisle and the ladder that rises through it.
      for (let j = 0; j < 3; j++) {
        const u = (3.183 + j * 0.734) * a
        line(
          k,
          [
            [u, chord, 11.541 * s],
            [u, chord, 12.181 * s],
            [u, -1.204, 12.181 * s],
            [u, -1.204, 14.242 * s],
            [u, -0.28, 14.242 * s],
          ],
          0.174,
          0xdeb459,
        )
      }
      for (const y of [chord, -3.87]) {
        box(3.917 * a, y, 12.387 * s, 2.058, 0.13, 0.094, iron, 'steel')
        for (const t of sides)
          box(3.917 * a + 0.946 * t, y, 12.164 * s, 0.107, 0.165, 0.494, iron, 'steel')
      }
      box(3.92 * a, -0.513, 14.239 * s, 2.568, 0.472, 0.897, ox, 'steel')
      for (const level of [chord, -1.315]) {
        box(6.48 * a, level, z, 1.02, 0.655, 0.295, ox, 'steel')
        if (!stair) box(x, level, 6.78 * s, 0.295, 0.655, 1.02, ox, 'steel')
      }
    }
    // A continuous edge beam carries the perforated tank walk. Closed
    // flange faces stop short of every water ladder's rung plane.
    for (const [x, z, len, turn] of [
      [0, 11.571 * s, 24.074, 0],
      [11.927 * s, 0, 23.024, half],
      [0, 7.965 * s, 17.89, 0],
      [8.935 * s, 0, 15.96, half],
    ]) {
      local(x, tank - 0.341, z, turn, () => {
        box(0, 0, 0, len, 0.196, 0.153, rust, 'steel')
        for (const a of sides) box(0, a * 0.094, 0, len, 0.056, 0.294, ox, 'steel')
        const count = Math.floor(len / 2.75)
        for (let i = 0; i < count; i++)
          box(((i + 0.5) / count - 0.5) * len, 0, 0, 0.092, 0.195, 0.282, iron, 'steel')
      })
    }
    box(0, -0.647, z, 25.957, 0.344, 0.428, rust, 'steel')
    box(0, -0.85, z, 25.953, 0.091, 0.68, ox, 'steel')
    // Service strips and lamps on the lower feed beams, looking back
    // from the launch and the exposed side of the tank bank.
    for (const u of [-10.36, 0, 10.36]) {
      box(u, -0.661, 10.2 * s, 0.436, 0.755, 1.761, iron, 'steel')
      box(u, -1.061, 10.2 * s, 0.249, 0.059, 1.49, white)
    }
  }
}

export function access(k, map) {
  const { box, local, label } = k
  const face = (x, y, z, w, text, turn) =>
    local(x, y, z, turn, () => {
      box(0, 0, 0, w, 0.447, 0.091, navy, 'steel')
      label(0, 0.024, 0.055, w * 0.819, 0.267, text, cream)
      box(0, -0.27, 0, w * 0.88, 0.092, 0.186, iron, 'steel')
      box(0, -0.28, 0.093, w * 0.81, 0.046, 0.044, white)
    })
  face(16.461, tank - 0.315, 7.761, 2.334, 'TANKS', Math.PI)
  for (const l of map.ladders) {
    if (l.top !== top && l.top !== middle) continue
    const { x, z, dx, dz, bottom } = l
    const height = l.top - bottom
    local(x, bottom, z, Math.atan2(-dx, -dz), () => {
      if (l.name !== 'Oil well' && l.name !== 'Well room') {
        face(
          -1.841,
          height - 0.637,
          0.044,
          1.655,
          l.top === top ? '03 / PROCESS' : '02 / TRANSFER',
          0,
        )
        for (const s of sides)
          box(-1.841 + 0.54 * s, height - 0.333, 0.022, 0.07, 0.355, 0.082, iron, 'steel')
      }
      for (const s of sides) {
        box(s * 0.31, 0.035, -0.136, 0.159, 0.064, 0.743, navy, 'steel')
        for (let i = 0; i < 2; i++)
          box(0.162 * s, 0.022, 0.673 + 0.347 * i, 0.42, 0.018, 0.086, gold, 'grain', -0.573 * s)
        for (let i = 0; i < 5; i++)
          box(
            0.551 * s,
            height + 0.024,
            -0.127 - i * 0.178,
            0.196,
            0.032,
            0.082,
            gold,
            'grain',
            -0.457 * s,
          )
      }
    })
  }
  // Steel corner shoes at the two exposed dock ends.
  for (const z of [-3.79, 11.361]) {
    box(18.572, dock - 0.204, z, 0.681, 0.462, 0.952, iron, 'steel')
    for (const t of sides)
      box(18.659, dock + 0.028, z + t * 0.276, 0.574, 0.019, 0.113, gold, 'grain', -0.42)
  }
}
