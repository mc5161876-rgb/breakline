import * as T from './three.js'
import { livingHouse } from './land-canopy-houses.js'
import { orchids } from './arena-posters.js'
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
function blade(palm, skyline = false) {
  const positions = [],
    indices = []
  const count = palm ? 11 : skyline ? 3 : 4
  const point = (t, width) => [t, 1.6 * t - 1.5 * t * t - 0.53 * Math.abs(width), width]
  for (const s of sides) {
    for (let i = 0; i < count; i++) {
      const a = i / count,
        b = (i + 1) / count
      const tip = (t) =>
        point(t + (palm ? 0.15 : 0), s * (0.009 + 0.2 * Math.sin(Math.PI * t) ** 0.67))
      const start = positions.length / 3
      const verts = [point(a, 0), point(b, 0), tip(b), tip(palm ? a + 0.018 : a)]
      // Distant leaves share one non-shadowing batch with the skyline.
      for (let face = 0; face < (skyline ? 2 : 1); face++) {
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
  distant = blade(false, true),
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
        'foliage',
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
        'foliage',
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
        'foliage',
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
      if (i === s) pipe([16 * s, 5.52, z], [14.92 * s, 7.11, z], 0.095, cypress, 'steel')
      else pipe([16 * s, 5.52, z], [13 * s, 10.1, z], 0.095, cypress, 'steel')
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
        distant,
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
          'foliage',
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
          'foliage',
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

const seedPod = new T.IcosahedronGeometry(1, 0)
const lamplight = new T.Color(2.3, 1.94, 0.88)

// Clusters of lobed leaves on split branches. Keep the fork and the hanging
// root tips overhead so nothing crosses an eye line on the high walk.
function kapok(k, g, id) {
  const { box, local, add, pipe, label } = k
  const { shrub, orchid, rand } = g
  const bark = [0x593c2b, 0x674832, 0x7b5140]
  const gold = 0xfdcc61
  const point = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]
  local(3.07, 0, 3.06, 0, () => {
    // The rectangular core remains the physical trunk. Braided cambium
    // follows its perimeter nearly flush except where the roots spread.
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      const edge = 1 / Math.max(Math.abs(Math.cos(a)) / 0.759, Math.abs(Math.sin(a)) / 0.548)
      const elbow = point(a, edge, 1.8 + rand() * 0.76)
      pipe(point(a, 1.03 + rand() * 0.17, 1.06), elbow, 0.11, bark[i % 3], 'oak')
      const bend = point(a + 0.025, edge, 5.3 + rand())
      const tip = point(a - 0.036, edge, 9.7 + rand() * 0.64)
      pipe(elbow, bend, 0.087, bark[(i + 1) % 3], 'oak')
      pipe(bend, tip, 0.093, bark[i % 3], 'oak')
      if (i % 3 === 1) {
        shrub(1.04 * Math.cos(a), 1.035, 1.03 * Math.sin(a), 0.32, 6)
        orchid(0.91 * Math.cos(a + 0.3), 1.02, 0.92 * Math.sin(a + 0.3), 0.58)
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = 2.4 * i
      const root = point(a, 0.38, 8.91 + rand() * 0.53)
      const bend = point(a, 1.36 + rand() * 0.42, 9.61 + rand() * 0.78)
      pipe(root, bend, 0.23, bark[1], 'oak')
      for (const s of sides) {
        const angle = a + s * (0.17 + rand() * 0.22)
        const [x, y, z] = point(angle, 2.36 + rand() * 1.7, 10.37 + rand() * 1.03)
        pipe(bend, [x, y, z], 0.126, bark[0], 'oak')
        add(
          crown,
          x,
          y + 0.24,
          z,
          0.76 + rand() * 0.45,
          0.33,
          0.84,
          greens[(i + (s > 0 ? 2 : 0)) % 6],
          'grain',
          a,
        )
        shrub(x, y + 0.02, z, 1.76, 7)
        for (let j = 0; j < 3; j++)
          add(
            leaf,
            x,
            y + 0.01,
            z,
            1.33 + rand() * 0.72,
            0.88,
            1.9,
            greens[(i + j) % 7],
            'foliage',
            a + j * 2.4,
            0,
            -0.33 - rand() * 0.27,
          )
        if (i % 3) {
          const length = 0.64 + rand() * 0.68
          pipe([x, y, z], [x, y - length, z + 0.09], 0.022, cypress)
          for (let j = 0; j < 4; j++)
            add(
              leaf,
              x,
              y - j * length * 0.25,
              z + 0.026 * j,
              0.47,
              0.41,
              0.83,
              greens[(i + j) % 6],
              'foliage',
              a + j * 2.4,
              0.06,
              -0.84,
            )
        }
      }
    }
    shrub(0, 10.8, 0, 2.81, 13)
    for (let i = 0; i < 4; i++)
      local(0, 0, 0, i * half, () => {
        const front = i % 2 ? 1.305 : 1.26
        box(0, 0.92, front, 2.59, 0.093, 0.055, brass, 'steel')
        box(0, 0.51, front, 2.51, 0.62, 0.036, jade, 'steel')
        for (let j = -5; j <= 5; j++) box(j * 0.218, 0.51, front + 0.025, 0.029, 0.62, 0.019, brass)
        box(0, 0.52, front + 0.05, 1.49, 0.51, 0.042, cypress, 'steel')
        label(0, 0.52, front + 0.078, 1.16, 0.27, 'KAPOK', ivory)
        for (const h of [2.13, 2.48, 6.92, 7.25])
          box(0, h, 0.662, 1.26, 0.09, 0.045, h < 5 ? jade : gold, 'steel')
        if (i % 2 === 0) {
          box(0, 7.09, 0.69, 0.53, 0.55, 0.041, cypress, 'steel')
          label(0, 7.09, 0.722, 0.34, 0.29, id, ivory)
        }
      })
  })
}

function growBed(k, g, x, y, z, n, span) {
  const { add } = k
  for (let j = 0; j < n; j++) {
    const u = x + span * ((j + 0.5) / n - 0.5)
    add(terrazzo, u, y + 0.106, z, 0.33, 0.212, 0.33, j % 2 ? coral : jade, 'cast')
    add(terrazzo, u, y + 0.207, z, 0.355, 0.047, 0.355, ivory, 'cast')
    add(terrazzo, u, y + 0.234, z, 0.296, 0.011, 0.296, basalt)
    g.shrub(u, y + 0.24, z, 0.175, 5)
    g.orchid(u, y + 0.24, z, 0.32 + (j % 3) * 0.072)
  }
}

// Firefly lanterns under the hanging paths provide a fixed visual rhythm.
// The map's batched geometry handles the glow without extra point lights.
function lamp({ pipe, add }, x, y, z, h) {
  pipe([x, y, z], [x, y - h, z], 0.021, cypress, 'steel')
  pipe([x, y - h, z], [x, y - h - 0.087, z], 0.115, brass, 'steel')
  add(seedPod, x, y - h - 0.147, z, 0.103, 0.147, 0.103, lamplight)
}

function conservatory(k, g, s) {
  const { local, box, pipe, add, label } = k
  const hue = s === 1 ? coral : jade
  const id = s === 1 ? '01' : '02'
  local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
    kapok(k, g, id)
    // Trellis at the outer edge of the hanging walk. Tie the stay cables
    // to the arched glasshouse, not to an invisible flat ceiling.
    for (const [x, z] of [
      [-6.065, 2.24],
      [-4.16, 0.38],
      [0.3, 4.17],
      [3.72, 6.05],
      [6.05, 3.81],
      [8.32, 5.99],
    ]) {
      const top = 14.9 - 0.024 * x * x
      const foot = x > 8 ? 6.132 : 5.57
      pipe([x, foot, z], [x, top, z], 0.033, cypress, 'steel')
      pipe([x, foot, z], [x, foot + 0.92, z], 0.067, brass, 'steel')
      pipe([x, 8.96, z], [x, 9.36, z], 0.076, brass, 'steel')
      pipe([x, top - 0.6, z], [x, top, z], 0.078, cypress, 'steel')
    }
    for (const x of [-5.89, -2.16]) {
      pipe([x, 8.86, 6.3], [x, 9.48, 7.07], 0.052, brass)
      pipe([x, 9.48, 7.07], [x, 8.86, 7.98], 0.052, brass)
    }
    for (const t of sides) {
      const z = 7.07 + t * 0.64
      box(-4.03, 9.27, z, 4.34, 0.052, 1.44, s === 1 ? 0x93cdad : 0x86d3ce, 'glass', 0, t * 0.443)
      box(-4.03, 9.012, 7.07 + t * 1.27, 4.43, 0.115, 0.082, brass, 'steel')
      for (let j = -3; j <= 3; j++) {
        pipe(
          [-4.03 + j * 0.69, 9.57, 7.07],
          [-4.03 + j * 0.69, 8.99, 7.07 + t * 1.27],
          0.048,
          cypress,
          'steel',
        )
      }
    }
    box(-4.03, 9.55, 7.07, 4.55, 0.124, 0.13, cypress, 'steel')
    box(-4.03, 9.629, 7.07, 4.61, 0.041, 0.144, brass, 'steel')
    for (const x of [-5.69, -2.36]) {
      for (const y of [8.39, 8.59]) box(x, y, 6.147, 0.27, 0.081, 0.04, brass)
      lamp(k, x, 8.775, 6.89, 0.17)
      // Drop a hanging basket just below the glazed eave, outside
      // the sightline through the open side of the shelter.
      for (const t of sides) pipe([x, 8.91, 8.12], [x + 0.137 * t, 8.34, 8.26], 0.011, brass)
      add(terrazzo, x, 8.27, 8.26, 0.34, 0.168, 0.34, coral, 'cast')
      g.shrub(x, 8.32, 8.26, 0.32, 8)
      for (let i = 0; i < 5; i++) {
        const a = i * 2.41
        add(
          seedPod,
          x + 0.188 * Math.cos(a),
          8.31 + 0.054 * Math.sin(2 * a),
          8.26 + 0.18 * Math.sin(a),
          0.065,
          0.071,
          0.073,
          i === 1 ? 0xfbe372 : 0xff5d26,
        )
      }
    }
    for (const [x, z, w, d, top] of [
      [-1.02, 4.25, 2.57, 0.28, 6.85],
      [2.18, 5.96, 3.58, 0.31, 6.63],
      [5.96, 1.54, 0.31, 2.53, 6.96],
      [4.24, -1.58, 0.24, 1.93, 6.7],
    ]) {
      box(x, top + 0.012, z, w, 0.052, d, brass, 'steel')
      if (w > d) {
        for (let j = 0; j < 9; j++) {
          const u = x + ((j - 4) * w) / 10
          g.shrub(u, top + 0.037, z, 0.12, 4)
          if (j % 2 === 0)
            add(seedPod, u, top + 0.089, z, 0.056, 0.051, 0.061, j % 4 ? coral : 0xffad13)
        }
      }
    }
    for (const x of [-5.97, -4.24, 4.24, 5.97]) {
      box(x, 5.62, 0, 0.078, 0.17, 8.31, cypress, 'steel')
      box(x, 5.531, 0, 0.095, 0.028, 8.31, brass)
    }
    for (const z of [4.21, 6.03]) {
      box(0, 5.59, z, 12.12, 0.21, 0.089, cypress, 'steel')
      box(0, 5.48, z, 12.12, 0.028, 0.112, brass)
      for (let x = -5.64; x < 5.99; x += 1.43) {
        box(x, 5.605, z, 0.146, 0.22, 0.11, hue)
        if (z < 5) lamp(k, x, 5.48, z, 0.104)
        if (x > 1 || x < -1.9) {
          for (let j = 0; j < 5; j++)
            add(
              leaf,
              x + 0.17 * j,
              5.63 - g.rand() * 0.18,
              z - 0.05,
              0.32,
              0.56,
              0.66,
              greens[Math.floor(g.rand() * 6)],
              'foliage',
              1.13 + g.rand(),
              0,
              -0.78,
            )
        }
      }
    }
    for (const t of sides) {
      const z = 4.53 + t * 0.82
      pipe([-10.45, 2.67, z], [-6.1, 5.74, z], 0.086, cypress, 'steel')
      pipe([-10.45, 2.51, z], [-6.1, 5.58, z], 0.063, brass, 'steel')
    }
    label(-11.22, 2.662, 4.53, 1.41, 0.5, 'SKYWALK', ivory, half, -half)
    // Two-sided arboretum wall plaques with an inlaid seven-leaf relief.
    local(-1.43, 0, 10.129, 0, () => {
      box(0, 1.55, 0, 2.67, 2.56, 0.056, hue, 'steel')
      for (const v of [-1, 1])
        for (let j = 0; j < 3; j++)
          box(v * (1.02 + j * 0.103), 1.55, 0.041, 0.051, 2.56, 0.029, brass)
      add(ring, 0, 1.83, 0.041, 0.75, 0.75, 1, ivory)
      for (let j = -3; j <= 3; j++) {
        const a = j * 0.45
        box(
          -Math.sin(a) * 0.32,
          1.47 + Math.cos(a) * 0.33,
          0.044,
          0.088,
          0.602,
          0.027,
          ivory,
          'grain',
          0,
          0,
          a,
        )
      }
      label(0, 0.705, 0.041, 0.76, 0.36, id, ivory)
    })
    growBed(k, g, -3.39, 0.88, 6.71, 5, 2.35)
    growBed(k, g, -1.24, 1.15, 9.38, 4, 1.98)
    for (const x of [-4.89, -2.48, 0.51]) {
      box(x, 2.899, 8.13, 0.068, 0.16, 3.51, cypress, 'steel')
      box(x, 2.803, 8.13, 0.077, 0.045, 2.31, ivory)
    }
    for (const x of [-5.26, -2.87, 0.92]) {
      box(x, 1.5, 10.148, 0.086, 2.91, 0.04, brass, 'steel')
      box(x, 0.64, 10.174, 0.119, 0.33, 0.032, jade)
    }
    for (const z of [6.16, 10.1]) {
      box(-2.16, 3.16, z, 6.53, 0.097, 0.067, brass, 'steel')
    }
    for (const x of [-5.17, -1.17]) {
      box(x, 3.287, 6.98, 0.38, 0.094, 1.54, brass, 'steel')
      for (let j = 0; j < 5; j++) {
        g.shrub(x, 3.34, 6.42 + j * 0.274, 0.22, 6)
        if (!(j % 2)) g.orchid(x, 3.34, 6.42 + j * 0.274, 0.39)
      }
    }
    for (const [x, z, a] of [
      [7.975, 9.698, -half],
      [8.265, 9.698, half],
      [8.265, 13.62, half],
    ]) {
      local(x, 1.615, z, a, () => {
        box(0, 0, 0, 0.968, 1.596, 0.053, brass, 'steel')
        box(0, 0, 0.025, 0.917, 1.548, 0.036, cypress)
        k.poster(0, 0, 0.046, 0.854, 1.47, orchids)
      })
    }
    // Orchid tunnel. A pair of brass arches wraps each doorway without
    // blocking the opening or the board that can be shot out from the aisle.
    for (const z of [9.06, 10.29, 13.04, 14.27]) {
      for (const t of sides) {
        box(9.17 + t * 1.05, 1.46, z, 0.27, 2.92, 0.111, brass, 'steel')
        pipe([9.17 + t * 0.98, 2.29, z], [9.17 + t * 0.52, 2.79, z], 0.051, cypress, 'steel')
      }
      lamp(k, 9.17, 2.84, z, 0.15)
    }
    for (let j = 0; j < 9; j++) {
      const z = 9.439 + j * 0.317
      g.shrub(8.122, 4.501, z, 0.211, 6)
      g.orchid(8.122, 4.501, z, 0.387)
    }
    for (let j = 0; j < 7; j++) {
      const z = 13.04 + j * 1.375
      box(-2.67, 2.83, z, 11.278, 0.16, 0.112, cedar, 'oak')
      if (j > 0) {
        box(5.325, 2.83, z, 4.707, 0.16, 0.112, cedar, 'oak')
        box(5.325, 2.733, z, 4.707, 0.034, 0.133, brass)
        if (j % 2) lamp(k, 5.34, 2.72, z, 0.12)
      }
      box(-2.67, 2.733, z, 11.278, 0.034, 0.133, brass)
      if (j % 2) for (const x of [-4.42, -1.73, 1.04]) lamp(k, x, 2.72, z, 0.12)
    }
    box(7.522, 2.814, 18.018, 0.142, 0.19, 7.761, cedar, 'oak')
    box(-6.462, 2.83, 11.978, 3.688, 0.16, 0.117, cedar, 'oak')
    box(-6.462, 2.737, 11.978, 3.688, 0.034, 0.133, brass)
    lamp(k, -6.426, 2.72, 11.978, 0.123)
    for (const x of [-8.139, -4.884]) box(x, 2.812, 11.848, 0.148, 0.19, 1.798, cedar, 'oak')
    for (const [x, z, w, y] of [
      [-6.465, 11.09, 3.692, 2.144],
      [-2.67, 12.85, 11.284, 2.349],
      [5.325, 14.25, 4.713, 2.104],
    ]) {
      box(x, y, z, w, 0.044, 0.276, brass)
      for (const t of sides)
        box(x + t * (w * 0.5 - 0.148), y + 0.227, z, 0.038, 0.483, 0.289, brass)
    }
    for (const x of [-6.11, 2.72]) box(x, 2.81, 17.32, 0.148, 0.19, 9.15, cedar, 'oak')
    for (let i = 0; i < 17; i++) {
      const x = -7.986 + i * 0.66
      const z = x < -4.65 ? 11.224 : 13.011
      g.shrub(x, 3.13, z, 0.435, 5)
      if (i % 3 === 0) g.orchid(x, 3.13, z - 0.073, 0.64)
    }
  })
}

export function canopyScenery(k, map) {
  const g = garden(k)
  vault(k)
  for (const s of sides) conservatory(k, g, s)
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
  for (const s of sides) livingHouse(k, g, s)
  for (const r of [1.12, 1.46]) k.add(ring, 0, 0.007, 0, r, r, 1, jade, 'grain', 0, -half)
}
