import * as T from './three.js'
import { timberCrate } from './works-detail.js'
import { seeded } from './land-surface.js'

const jade = 0x146661,
  cypress = 0x204940,
  ivory = 0xfff6c8,
  brass = 0xe8b865,
  cedar = 0xb5743d,
  basalt = 0x233834,
  coral = 0xd15f3a
const half = Math.PI / 2
const sides = [-1, 1]
const greens = [0x38744c, 0x498d47, 0x245f46, 0x729e38, 0x308856, 0x558739, 0x85b649]
const stem = new T.CylinderGeometry(0.68, 1, 1, 9)
const terrazzo = new T.CylinderGeometry(0.5, 0.38, 1, 16)
const ring = new T.RingGeometry(0.95, 1, 56)

// Fold both sides of a leaf down from a curved midrib. Each palm leaflet
// droops from a different point on that arc, leaving real slots for sunlight.
function blade(palm) {
  const positions = [],
    indices = []
  const count = palm ? 11 : 4
  const point = (t, width) => [t, 1.6 * t - 1.5 * t * t - 0.53 * Math.abs(width), width]
  for (const s of sides) {
    for (let i = 0; i < count; i++) {
      const a = i / count,
        b = (i + 1) / count
      const tip = (t) =>
        point(t + (palm ? 0.15 : 0), s * (0.009 + 0.2 * Math.sin(Math.PI * t) ** 0.67))
      const start = positions.length / 3
      const verts = [point(a, 0), point(b, 0), tip(b), tip(palm ? a + 0.018 : a)]
      for (let face = 0; face < 2; face++) {
        positions.push(...verts.flat())
        const j = start + 4 * face
        indices.push(
          ...(face ? [j, j + 2, j + 1, j, j + 3, j + 2] : [j, j + 1, j + 2, j, j + 2, j + 3]),
        )
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
const leaf = blade(false),
  frond = blade(true)
function garden(k) {
  const { add, pipe } = k,
    rand = seeded(1217)
  const green = () => greens[Math.floor(rand() * greens.length)]
  function shrub(x, y, z, size, n = 8) {
    const turn = rand() * Math.PI
    for (let i = 0; i < n; i++) {
      const l = size * (0.68 + rand() * 0.52)
      add(
        leaf,
        x,
        y,
        z,
        l,
        l,
        l,
        green(),
        'grain',
        turn + i * 2.4,
        rand() * 0.28,
        -0.18 + rand() * 1.2,
      )
    }
  }
  function palm(x, y, z, h, r) {
    add(stem, x, y + h / 2, z, 0.24, h, 0.24, 0x775238, 'oak')
    for (let i = 1; i <= 6; i++)
      add(stem, x, y + h * 0.14 * i, z, 0.25 - i * 0.009, 0.12, 0.25 - i * 0.009, 0x554129, 'oak')
    for (let i = 0; i < 11; i++) {
      const l = r * (0.69 + rand() * 0.38)
      add(
        frond,
        x,
        y + h - 0.1,
        z,
        l,
        l,
        l,
        green(),
        'grain',
        i * 2.4,
        rand() * 0.35,
        -0.62 + 0.126 * i,
      )
    }
  }
  function orchid(x, y, z, h) {
    pipe([x, y, z], [x, y + h, z], 0.018, 0x638235)
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1
      add(
        leaf,
        x,
        y + h - 0.09 * i,
        z,
        0.24,
        0.17,
        0.2,
        i < 2 ? 0xffad13 : 0xff4221,
        'grain',
        s * 1.4,
        0,
        0.83,
      )
    }
  }
  return { shrub, palm, orchid, rand }
}

// Arched iron ribs supporting a faceted glazed roof. Open clerestories
// above the gardens leave room for the top of each palm crown.
function vault({ box, pipe }) {
  const arch = (x) => 14.9 - 0.024 * x * x
  for (let x = -16; x <= 16; x += 2) {
    const h = arch(x)
    box(x, h, 0, 0.087, 0.09, 45, cypress, 'steel')
    if (x === 16) continue
    const dh = arch(x + 2) - h
    box(
      x + 1,
      h + dh / 2,
      0,
      Math.hypot(2, dh),
      0.026,
      44.8,
      0x87c7cd,
      'glass',
      0,
      0,
      Math.atan2(dh, 2),
    )
    for (let i = -6; i <= 6; i++) {
      const z = 3.65 * i
      pipe([x, h, z], [x + 2, h + dh, z], i % 2 ? 0.045 : 0.115, cypress, 'steel')
      if (i % 2 === 0) {
        pipe([x, h - 0.6, z], [x + 2, h + dh - 0.6, z], 0.048, cypress)
        pipe([x, h, z], [x + 1, h + dh / 2 - 0.6, z], 0.025, cypress)
        pipe([x + 1, h + dh / 2 - 0.6, z], [x + 2, h + dh, z], 0.025, cypress)
      }
    }
  }
  for (const s of sides)
    for (let i = -3; i <= 3; i++) {
      const z = 7.3 * i
      box(16.13 * s, 6.66, z, 0.33, 4.36, 0.33, cypress, 'steel')
      box(16.13 * s, 5.06, z, 0.41, 0.26, 0.4, brass, 'steel')
      pipe([16 * s, 5.52, z], [13 * s, 10.1, z], 0.095, cypress, 'steel')
    }
}

// Keep all planting beds beyond the solid parapets. A shallow cascade
// descends into the elevated basin above each end wall.
const crown = new T.IcosahedronGeometry(1, 1)
function forest({ add }, span) {
  // A second, lower treeline behind the palms breaks up the horizon.
  const rand = seeded(Math.round(span * 337))
  for (let j = 0; j < 12; j++) {
    const x = span * ((j + 0.5) / 12 - 0.5) * 1.6
    const y = 4 + rand() * 3.8
    const z = -11 - rand() * 6
    for (let i = 0; i < 6; i++) {
      add(
        crown,
        x + rand() * 7 - 3.5,
        y - rand() * 3,
        z + rand() * 3,
        3.1,
        2.2,
        2.4,
        greens[Math.floor(rand() * 5)],
        'far',
        rand() * Math.PI,
      )
    }
    for (let i = 0; i < 11; i++) {
      const scale = 2 + rand() * 1.5
      add(
        leaf,
        x + rand() * 6 - 3,
        y + rand() * 0.72,
        z + 4,
        scale,
        scale,
        scale,
        greens[Math.floor(rand() * 6)],
        'far',
        rand() * Math.PI,
        0,
        0.17 + rand() * 0.75,
      )
    }
  }
}
function border(k, g, span, h, side, warm) {
  const { box, add, label } = k,
    { rand, palm, shrub, orchid } = g
  const accent = warm ? coral : jade
  box(0, h / 2, 0, span, h, 0.6, 0xd7cfac, 'cast')
  box(0, h - 0.21, 0.27, span, 0.4, 0.16, cypress, 'steel')
  box(0, h - 0.4, 0.35, span, 0.052, 0.033, brass, 'steel')
  box(0, 0.39, 0.305, span, 0.78, 0.034, basalt, 'cast')
  forest(k, span)
  const bays = Math.round(span / 4)
  for (let i = 0; i < bays; i++) {
    const x = ((i + 0.5 - bays / 2) * span) / bays
    for (let j = 0; j < 3; j++) shrub(x + j * 1.3 - 1.3, h - 0.16, -0.28, 1.25 + rand() * 0.98, 6)
    if (i % 2 === 0) palm(x, h - 0.22, -1.85, 3.1 + rand() * 3.8, 3.9)
    for (let j = 0; j < 2; j++) orchid(x + 0.45 * j, h, -0.14, 1.13 + rand() * 0.55)
    if (!side && Math.abs(x) < 4) continue
    if (i % 2 === 1) {
      for (let j = 0; j < 4; j++) {
        const lean = Math.sin(j * 0.7) * 0.18
        const width = 0.46 - 0.027 * j
        add(
          leaf,
          x + 0.78 + lean,
          h - 0.21 * j,
          0.38,
          width,
          width,
          width * 1.6,
          greens[Math.floor(rand() * greens.length)],
          'grain',
          -0.43,
          0.16,
          -1.5 + (j % 2) * 0.88,
        )
        add(
          leaf,
          x + 0.78 + lean,
          h - 0.21 * j,
          0.39,
          width,
          width,
          width * 1.6,
          greens[Math.floor(rand() * greens.length)],
          'grain',
          Math.PI + 0.43,
          0.16,
          -0.74 - (j % 2) * 0.57,
        )
      }
    }
    box(x, h / 2, 0.31, 0.32, h, 0.2, cypress, 'steel')
    for (const t of sides) {
      box(x + t * 0.126, h / 2, 0.42, 0.038, h, 0.038, brass)
      for (let j = 0; j < 3; j++)
        box(x + t * (0.32 + 0.135 * j), h / 2, 0.33, 0.086, h - 0.79, 0.09, cedar, 'oak')
    }
    if (i % 3 === 1) {
      box(x, h - 1.28, 0.395, 1.5, 1.44, 0.13, accent, 'steel')
      label(x, h - 1.24, 0.465, 1.05, 0.62, warm ? 'A' : 'B', ivory)
    }
  }
  if (!side) {
    box(0, 2, 0.32, 5.8, 4, 0.16, basalt, 'steel')
    for (let i = -10; i <= 10; i++) box(0.258 * i, 1.76, 0.41, 0.219, 3.52, 0.09, cedar, 'oak')
    box(0, 3.48, 0.458, 5.4, 1.24, 0.105, accent, 'steel')
    label(0, 3.56, 0.518, 4.26, 0.72, 'CANOPY', ivory)
    box(0, 5.6, -3.16, 9, 7, 0.7, basalt, 'cast')
    box(0, 9.13, -3.12, 9.25, 0.22, 1.18, cypress, 'steel')
    box(0, 7, -2.72, 7.9, 4.1, 0.22, 0x66b6ad, 'sea')
    for (let i = 0; i < 64; i++) {
      box(
        rand() * 7.88 - 3.94,
        6 + rand() * 2,
        -2.59,
        0.01 + rand() * 0.09,
        0.86 + rand() * 1.2,
        0.03,
        rand() < 0.5 ? 0xbeefde : 0x379492,
        'sea',
      )
    }
    for (const s of sides) {
      palm(4.94 * s, h, -1.3, 4.9, 3.7)
      shrub(4.83 * s, h, -2, 2.3)
    }
    for (let j = 0; j < 6; j++) shrub(j * 1.4 - 3.5, 9.18, -3, 1.25)
  }
}

function room(k, b) {
  const { box, label, local, add } = k
  const { x, y, z, w, d, h, material } = b
  const warm = z > 0,
    high = material === 'stone'
  const tint = warm ? coral : jade
  box(x, y + h / 2, z, w, h, d, high ? 0xd4c9a0 : cypress, high ? 'cast' : 'oak')
  box(x, y + 0.22, z, w + 0.043, 0.44, d + 0.043, basalt, 'cast')
  box(x, y + h - 0.12, z, w + 0.09, 0.24, d + 0.09, cypress, 'steel')
  box(x, y + h - 0.22, z, w + 0.105, 0.036, d + 0.105, brass, 'steel')
  for (let i = 0; i < 4; i++)
    local(x, y, z, i * half, () => {
      const span = i % 2 ? d : w,
        f = (i % 2 ? w : d) / 2
      for (const s of sides) box(s * (span / 2 - 0.11), h / 2, f, 0.15, h, 0.055, brass, 'steel')
      if (high) {
        for (const s of sides)
          for (let j = 0; j < 3; j++)
            box(
              s * (span / 2 - 0.28 - 0.093 * j),
              h / 2,
              f + 0.019,
              0.05,
              h - 0.57,
              0.048,
              cedar,
              'oak',
            )
        const mid = span - 1.17
        box(0, h / 2, f + 0.014, mid, h - 0.84, 0.037, tint, 'steel')
        const r = Math.min(0.35 * mid, 0.14 * h)
        add(ring, 0, h * 0.6, f + 0.037, r, r, 1, ivory)
        for (let j = -2; j <= 2; j++) {
          const a = j * 0.48
          box(
            -Math.sin(a) * r * 0.42,
            h * 0.6 - r * 0.28 + Math.cos(a) * r * 0.42,
            f + 0.04,
            r * 0.12,
            r * 0.77,
            0.01,
            ivory,
            'grain',
            0,
            0,
            a,
          )
        }
        if (mid > 1)
          label(
            0,
            h * 0.34,
            f + 0.045,
            Math.min(1.8, mid * 0.86),
            0.36,
            warm ? 'FERNS' : 'PALMS',
            ivory,
          )
      } else {
        const count = Math.ceil(span / 0.2)
        for (let j = 0; j < count; j++) {
          const width = (span - 0.38) / count
          box(
            (j + 0.5 - count / 2) * width,
            h / 2,
            f + 0.01,
            width - 0.022,
            h - 0.58,
            0.04,
            [0x9c5934, cedar, 0xce8e4a][j % 3],
            'oak',
          )
        }
        box(0, h * 0.58, f + 0.048, span - 0.22, h * 0.48, 0.054, tint, 'steel')
        label(
          0,
          h * 0.6,
          f + 0.081,
          span > 3.8 ? (span - 0.42) * 0.8 : 0.68,
          0.64,
          span > 3.8 ? (warm ? 'NURSERY  /  A' : 'NURSERY  /  B') : warm ? 'A' : 'B',
          ivory,
        )
        box(0, h * 0.39, f + 0.081, span - 0.34, 0.046, 0.018, brass)
      }
    })
}

export function canopyScenery(k, map) {
  const g = garden(k)
  vault(k)
  for (const b of map.boxes) {
    const { x, y, z, w, h, d, material } = b
    if (w > map.width || d === map.depth) {
      const side = d === map.depth
      k.local(x, 0, z, side ? -Math.sign(x) * half : z > 0 ? Math.PI : 0, () =>
        border(k, g, side ? d : w, h, side, (side ? x : z) > 0),
      )
    } else if (material === 'pale') timberCrate(k, x, y, z, w, h, d)
    else room(k, b)
  }
  for (const s of sides) {
    k.box(7 * s, 0.002, 0, 0.086, 0.003, 34, jade)
    for (let j = 0; j < 16; j++) k.box(7.19 * s, 0.003, (j - 7.5) * 2, 0.1, 0.005, 1.43, ivory)
    k.label(
      -2.6 * s,
      0.007,
      16 * s,
      3.4,
      0.85,
      s > 0 ? 'FERNS' : 'PALMS',
      jade,
      s > 0 ? 0 : Math.PI,
      -half,
    )
  }
  for (const r of [1.12, 1.46]) k.add(ring, 0, 0.007, 0, r, r, 1, jade, 'grain', 0, -half)
}
