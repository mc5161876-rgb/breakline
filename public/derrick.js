import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'

const half = Math.PI / 2,
  sides = [-1, 1]
const rust = 0xa6532f,
  oxide = 0x673723,
  shadow = 0x332c26,
  iron = 0x847461,
  zinc = 0xa59378,
  ochre = 0xcb873b
const ring = new T.TorusGeometry(1, 0.069, 6, 28)
const stud = new T.CylinderGeometry(1, 1, 1, 6)
const north = new T.Vector3(0, 1, 0)

function girder(k, a, b, width, paint = iron) {
  const delta = new T.Vector3(...b).sub(new T.Vector3(...a))
  const len = delta.length()
  const q = new T.Quaternion().setFromUnitVectors(north, delta.normalize())
  const p = a.map((x, i) => (x + b[i]) / 2)
  k.box(...p, width * 0.47, len, width * 0.79, paint, 'steel', q)
  for (const s of sides) {
    const offset = new T.Vector3(0, 0, s * width * 0.41).applyQuaternion(q)
    k.box(
      p[0] + offset.x,
      p[1] + offset.y,
      p[2] + offset.z,
      width,
      len,
      width * 0.18,
      s < 0 ? oxide : paint,
      'steel',
      q,
    )
  }
}

function tackle({ pipe, add, box }, x, y, z, r) {
  pipe([x, y, z - r * 0.32], [x, y, z + r * 0.32], r * 0.67, oxide, 'steel')
  for (const s of sides) {
    add(ring, x, y, z + s * r * 0.27, r, r, r, iron, 'steel')
    for (let i = 0; i < 4; i++)
      box(
        x,
        y,
        z + s * r * 0.28,
        r * 0.083,
        r * 1.89,
        r * 0.088,
        iron,
        'steel',
        0,
        0,
        (i * Math.PI) / 4,
      )
  }
  pipe([x, y, z - r * 0.45], [x, y, z + r * 0.45], r * 0.24, zinc, 'steel')
  add(stud, x, y, z + r * 0.47, r * 0.12, r * 0.11, r * 0.12, shadow, 'steel', 0, half)
}

function ladder({ pipe, add }, x, y, z, h) {
  for (const s of sides)
    pipe([x + s * 0.286, y, z], [x + s * 0.286, y + h, z], 0.032, rust, 'steel')
  for (let a = 0.19; a < h; a += 0.29)
    pipe([x - 0.29, y + a, z], [x + 0.29, y + a, z], 0.021, zinc, 'steel')
  if (y === 0)
    for (const a of [0.42, 2.6, 4.83])
      for (const s of sides)
        pipe([x + s * 0.286, a, z], [x + s * 0.25, a, z - 0.205], 0.031, iron, 'steel')
  if (y > 0) {
    for (let a = 1.98; a < h; a += 0.89)
      add(ring, x, y + a, z + 0.19, 0.41, 0.41, 0.41, oxide, 'steel', 0, half)
    for (const s of [-1, 0, 1])
      pipe(
        [x + 0.34 * s, y + 1.98, z + 0.6 - 0.169 * Math.abs(s)],
        [x + 0.34 * s, y + h, z + 0.6 - 0.169 * Math.abs(s)],
        0.016,
        iron,
      )
  }
}

// Front flanges and fishplates sit over the blocking steel web.
function post(k, b) {
  const { box, local, add } = k,
    { x, z, y, w, d, h } = b
  box(x, y + h / 2, z, w, h, d, oxide, 'steel')
  local(x, y, z, 0, () => {
    for (let i = 0; i < 4; i++)
      local(0, 0, 0, i * half, () => {
        const a = (i % 2 ? d : w) / 2,
          f = (i % 2 ? w : d) / 2
        for (const s of sides)
          box(s * (a - 0.047), h / 2, f + 0.017, 0.119, h, 0.058, rust, 'steel')
        box(0, h / 2, f + 0.012, 0.102, h, 0.036, iron, 'steel')
        for (let j = 0.33; j < h; j += 2.21) {
          box(0, j, f + 0.047, 2 * a + 0.042, 0.365, 0.045, iron, 'steel')
          for (const s of sides)
            for (const t of sides)
              add(
                stud,
                (a - 0.068) * s,
                j + 0.106 * t,
                f + 0.081,
                0.035,
                0.039,
                0.035,
                zinc,
                'steel',
                0,
                half,
              )
        }
      })
    if (!y) {
      box(0, 0.299, 0, w + 0.129, 0.598, d + 0.129, 0xa88f6a, 'cast')
      box(0, 0.658, 0, w + 0.152, 0.12, d + 0.152, iron, 'steel')
    }
  })
}

function approaches(k, { inner, outer, flat, end, top }) {
  const { box, add, local, pipe } = k
  const width = outer - inner,
    x = (inner + outer) / 2,
    run = end - flat
  const pitch = Math.atan2(top, run),
    length = Math.hypot(run, top)
  const shape = new T.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(run, 0)
  shape.lineTo(run, top)
  shape.closePath()
  const wedge = new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
  for (const direction of sides)
    local(0, 0, 0, direction < 0 ? Math.PI : 0, () => {
      // A closed wedge on the collision slope. Sheet laps and the external
      // diagonal bays articulate the wall without faking a route underneath.
      add(wedge, inner, 0, end, 1, 1, 1, shadow, 'steel', half)
      box(x, top / 2, 0, width, top, flat * 2, shadow, 'steel')
      box(x, top / 2 + 0.002, (end + flat) / 2, width, 0.018, length, iron, 'steel', 0, pitch)
      box(x, top - 0.019, 0, width, 0.04, flat * 2, iron, 'steel')
      for (const s of sides) {
        const e = x + s * (width / 2 + 0.052)
        box(
          e,
          top * 0.5 - 0.138,
          (end + flat) / 2 - 0.331,
          0.126,
          0.227,
          length - 0.722,
          rust,
          'steel',
          0,
          pitch,
        )
        box(e, top - 0.136, 0, 0.14, 0.272, flat * 2, rust, 'steel')
        box(e, 0.137, run * 0.5 - 0.38, 0.13, 0.191, end + flat - 0.76, oxide, 'steel')
        for (let i = 0; i <= 6; i++) {
          const z = i < 3 ? -flat + i * flat : flat + ((i - 2) * run) / 5,
            h = i < 3 ? top : (top * (7 - i)) / 5
          const next = i < 2 ? flat : run / 5
          girder(k, [e, 0.02, z], [e, h - 0.187, z], 0.157, iron)
          if (i === 6) continue
          const low = i < 2 ? h : h - top / 5
          girder(k, [e, 0.175, z], [e, low - 0.2, z + next], 0.103, rust)
          girder(k, [e, h - 0.2, z], [e, 0.175, z + next], 0.109, oxide)
          for (const y of [0.18, h - 0.236])
            box(e + 0.076 * s, y, z, 0.041, 0.24, 0.225, zinc, 'steel')
        }
        const rim = e - s * 0.136
        box(rim, top / 2 + 0.02, (flat + end) / 2, 0.12, 0.017, length, ochre, 'steel', 0, pitch)
        box(rim, top + 0.009, 0, 0.12, 0.017, flat * 2, ochre, 'steel')
      }
      for (let j = 0; j < 46; j++) {
        const u = (j + 0.5) / 46
        box(
          x,
          u * top + 0.017,
          end - u * run,
          width - 0.422,
          0.034,
          0.084,
          j % 4 ? 0x796350 : zinc,
          'steel',
          0,
          pitch,
        )
      }
      for (let j = -5; j <= 5; j++)
        box(x, top + 0.006, j * 0.544, width - 0.28, 0.014, 0.021, shadow)
      local(x, 0, -flat, Math.PI, () => {
        for (const s of sides) box(0.93 * s, top / 2, 0.045, 0.17, top, 0.08, rust, 'steel')
        for (let y = 0.25; y < top; y += 0.224)
          box(0, y, 0.032, 1.81, 0.167, 0.052, iron, 'steel', 0, -0.24)
        for (const y of [0.24, 2.79, 5.37]) box(0, y, 0.095, width, 0.147, 0.076, oxide, 'steel')
        for (const s of sides)
          pipe([s * 0.92, 0.35, 0.122], [-s * 0.92, 2.61, 0.122], 0.047, zinc, 'steel')
      })
    })
}

function serviceDeck(k, b) {
  const { box, local, pipe } = k,
    { x, y, z, w, h, d, material } = b
  const cover = material === 'parapet'
  box(x, y + h / 2, z, w, h, d, cover ? ochre : iron, 'steel')
  for (const s of sides)
    local(x, y, z + d * 0.5 * s, s === 1 ? 0 : Math.PI, () => {
      for (const a of [0.039, h - 0.039]) box(0, a, 0.032, w, 0.079, 0.107, oxide, 'steel')
      if (cover) {
        for (let j = -5; j <= 5; j++)
          box(j * 0.178, h * 0.5, 0.016, 0.055, h - 0.154, 0.043, rust, 'steel')
        for (const t of sides) box(0.875 * t, h / 2, 0.073, 0.105, h, 0.051, iron, 'steel')
      } else {
        for (let i = -8; i <= 8; i++)
          box(
            i * 0.311,
            h / 2,
            0.026,
            0.067,
            h - 0.062,
            0.061,
            rust,
            'steel',
            0,
            0,
            i % 2 ? 0.51 : -0.51,
          )
        if (s === 1)
          for (const a of [-0.88, -0.28, 0.28, 0.88])
            pipe([a, -0.076, -d + 0.37], [a, -0.076, -0.37], 0.051, oxide)
      }
    })
  if (!cover) {
    for (let i = -4; i <= 4; i++) box(0, y + h + 0.004, 0.64 * i, w, 0.01, 0.022, shadow)
    for (const s of sides) box(0, y + h + 0.006, (d / 2 - 0.095) * s, w, 0.013, 0.102, ochre)
  }
}

// A sunburnt corrugated control shack suspended between the four uprights.
function cabin(k, { x, y, z, w, h, d }) {
  const { box, local, pipe, label, rand } = k
  box(x, y + h / 2, z, w, h, d, 0x9d7143, 'steel')
  local(x, y, z, 0, () => {
    for (let i = 0; i < 4; i++)
      local(0, 0, 0, half * i, () => {
        const span = i % 2 ? d : w,
          f = (i % 2 ? w : d) * 0.5
        for (let j = -12; j <= 12; j++) {
          const u = 0.154 * j
          box(
            u,
            h / 2,
            f + 0.021,
            0.071,
            h - 0.095,
            0.052,
            [ochre, rust, 0xa96a32, 0xb18152][Math.floor(rand() * 4)],
            'steel',
          )
        }
        for (const y0 of [0.09, 1.146, h - 0.081])
          box(0, y0, f + 0.066, span, 0.109, 0.118, oxide, 'steel')
        if (i === 1) {
          box(0, 1.91, f + 0.068, 2.78, 1.14, 0.082, shadow, 'steel')
          for (let j = -4; j <= 4; j++)
            box(0, 1.91 + j * 0.123, f + 0.137, 2.6, 0.087, 0.061, zinc, 'steel', 0, -0.45)
        } else {
          box(0, 1.91, f + 0.083, 3.57, 1.18, 0.086, shadow, 'steel')
          for (let j = -2; j <= 2; j++) {
            box(
              j * 0.698,
              1.91,
              f + 0.141,
              0.649,
              1.044,
              0.031,
              j === i - 1 ? 0x25221e : 0x638193,
              'steel',
            )
            box(j * 0.698, 2.11, f + 0.161, 0.65, 0.043, 0.02, oxide, 'steel')
          }
          box(0, 2.603, f + 0.286, 3.94, 0.08, 0.618, iron, 'steel', 0, 0.14)
        }
        box(-0.62, 0.619, f + 0.076, 1.925, 0.78, 0.039, 0xb47f47, 'cast')
        label(-0.62, 0.619, f + 0.105, 1.408, 0.677, 'R-17', 0x38291e)
        for (let j = 0; j < 5; j++)
          box(0.74 + j * 0.162, 0.607, f + 0.077, 0.083, 0.49, 0.037, oxide, 'steel', 0, 0, -0.5)
      })
  })
}

function headframe(k) {
  const { pipe, box, local, add } = k
  const levels = [
    [8.88, 2.33, 2.58],
    [11.81, 2.33, 2.58],
    [13.89, 2.33, 2.58],
    [16.74, 1.71, 1.94],
  ]
  for (let i = 0; i < 4; i++)
    local(0, 0, 0, i * half, () => {
      const axis = i % 2 ? 2 : 1,
        normal = 3 - axis
      for (let j = 0; j < levels.length; j++) {
        const level = levels[j],
          a = level[axis],
          f = level[normal],
          y = level[0]
        girder(k, [-a - 0.211, y, f], [a + 0.211, y, f], 0.239, j % 2 ? oxide : rust)
        if (!j) continue
        const prev = levels[j - 1],
          p = prev[axis],
          d = prev[normal],
          v = prev[0]
        for (const s of sides) {
          if (j !== 1 || i === 1) girder(k, [s * p, v, d], [-s * a, y, f], 0.123, iron)
          if (j === 3 && i % 2 === 0) girder(k, [s * p, v, d], [s * a, y, f], 0.217, rust)
          box(s * (a - 0.217), y, f + 0.125, 0.438, 0.304, 0.062, rust, 'steel')
          for (const t of sides)
            add(
              stud,
              s * (a - 0.217) + t * 0.13,
              y,
              f + 0.167,
              0.04,
              0.042,
              0.04,
              zinc,
              'steel',
              0,
              half,
            )
        }
      }
      for (let j = -7; j <= 7; j++) box(j * 0.347, 8.92, 2.773, 0.125, 0.073, 0.65, iron, 'steel')
      for (let j = -2; j <= 2; j++)
        pipe([j * 1.23, 8.94, 3.04], [j * 1.23, 9.94, 3.04], 0.03, rust, 'steel')
      for (const y of [9.37, 9.94]) pipe([-3.04, y, 3.04], [3.04, y, 3.04], 0.027, rust, 'steel')
      for (const y of [14.22, 14.78, 17.37, 17.82]) {
        const f = y > 17 ? 1.96 : 2.79
        pipe([-f, y, f], [f, y, f], 0.026, oxide, 'steel')
        for (let j = -2; j <= 2; j++)
          pipe([f * 0.5 * j, y - 0.52, f], [f * 0.5 * j, y, f], 0.024, iron)
      }
    })
  for (let i = -7; i <= 7; i++) {
    box(i * 0.377, 13.946, 0, 0.24, 0.096, 5.67, iron, 'steel')
    box(i * 0.27, 16.834, 0, 0.164, 0.095, 4.06, rust, 'steel')
  }
  for (const s of sides) {
    girder(k, [s * 1.68, 11.77, -1.87], [s * 0.82, 16.86, 0], 0.14, oxide)
    tackle(k, s * 0.78, 15.85, 0.15, 0.79)
    for (const x of [0.09, 0.19, 1.45, 1.56])
      pipe([s * x, 11.726, 0.154], [s * x, 15.91, 0.154], 0.024, shadow)
  }
  tackle(k, 0, 12.73, 0.15, 0.88)
  local(0, 0, 0, half, () => ladder(k, 0.74, 8.94, 3.184, 5.13))
  box(0.15, 17.05, -0.4, 2.31, 0.312, 0.83, ochre, 'steel')
  for (const s of sides) {
    pipe([s * 1.52, 16.74, -1.73], [s * 1.52, 18.16, -1.73], 0.035, iron)
    pipe(
      [s * 1.52, 18.16, -1.73],
      [s * 1.52, 18.34, -1.73],
      0.094,
      new T.Color(4, 0.3, 0.024),
      'far',
    )
  }
}

export function derrick(k, map, scene) {
  approaches(k, map.deck)
  for (const b of map.boxes) {
    if (['pier', 'tower'].includes(b.material)) post(k, b)
    if (['bridge', 'parapet'].includes(b.material)) serviceDeck(k, b)
    if (b.material === 'control') cabin(k, b)
  }
  sheets(scene, map.deck)
  outriggers(k)
  headframe(k)
  for (const side of sides) {
    k.local(-1.14*side, 0, -3.16*side, side>0 ? Math.PI : 0, () => {
      ladder(k, 0, 0, 0, 5.61)
      for (const u of sides) k.pipe([.28*u,5.51,0],[.28*u,6.45,0],.033,ochre,'steel')
    })
  }
}

// A non-repeating strip of lapped galvanised sheets behind the diagonal truss.
// Each side is cropped to the true upper edge of the wedge, so hits on the
// silhouette still agree with the server's incline.
function sheets(scene, { inner, outer, top, flat, end }) {
  const c = canvas(2048, 512),
    r = seeded(410)
  for (let i = 0; i < 16; i++) {
    const x = i * 128
    const bright = r() > 0.53
    c.fillStyle = bright ? '#78624a' : '#605244'
    c.fillRect(x, 0, 128, 512)
    for (let j = 0; j < 8; j++) {
      c.fillStyle = '#36292176'
      c.fillRect(x + j * 16, 0, 5, 512)
      c.fillStyle = '#ecd6b24a'
      c.fillRect(x + j * 16 + 6, 0, 3, 512)
    }
    for (let j = 0; j < 114; j++) {
      c.fillStyle = j % 2 ? '#a642202f' : '#1f130b28'
      c.fillRect(x + 128 * r(), r() * 490, 1 + r() * 6, 18 + r() ** 2 * 158)
    }
    c.fillStyle = '#281d18'
    c.fillRect(x, 0, 3, 512)
    for (let j = 0; j < 14; j++) {
      c.fillStyle = '#241511'
      c.fillRect(x + 6, 11 + j * 37, 4, 5)
      c.fillStyle = '#e6c79e'
      c.fillRect(x + 6, 11 + j * 37, 3, 2)
    }
  }
  for (let i = 0; i < 31000; i++) {
    c.fillStyle = i % 2 ? '#30191268' : '#ebac6d59'
    c.fillRect(r() * 2048, r() * 512, 1 + r() * 2, 1 + r() * 2)
  }
  const pos = [],
    uv = [],
    idx = []
  for (const s of sides)
    for (const e of [inner - 0.023, outer + 0.023]) {
      const base = pos.length / 3
      for (const [z, y] of [
        [-flat, 0],
        [-flat, top],
        [flat, top],
        [end, 0],
      ]) {
        pos.push(s * e, Math.max(0.005, y - 0.016), s * z)
        uv.push((z + flat) / (end + flat), y / top)
      }
      for (const n of [0, 1, 2, 2, 3, 0]) idx.push(n + base)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ map: texture(c), side: T.DoubleSide, roughness: 0.79 })
  const mesh = new T.Mesh(g, mat)
  mesh.receiveShadow = true
  scene.add(mesh)
}

function outriggers(k) {
  const { pipe, box, local } = k
  // A cantilevered hoist beam, external runs of power cable and a steel service
  // balcony over the yard. Keep the entire silhouette above the firing deck.
  for (const s of sides)
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      const reach = s === 1 ? 5.63 : 4.29
      for (const z of [1.21, 2.57]) {
        girder(k, [-2.24, 11.85, z], [-reach, 11.85, z], 0.162, rust)
        girder(k, [-2.33, 13.79, z], [-reach + 0.09, 11.85, z], 0.079, iron)
        for (const offset of [0.25, 0.51]) {
          let a = [-reach + 0.1, 11.74, z]
          for (let j = 1; j <= 12; j++) {
            const u = j / 12
            const b = [
              -reach + 0.1 + (reach - 2.47) * u,
              11.74 - 2.42 * u - Math.sin(Math.PI * u) * offset * 2.4,
              z,
            ]
            pipe(a, b, 0.019, shadow)
            a = b
          }
        }
      }
      const count = Math.floor((reach - 2.4) / 0.24)
      for (let j = 0; j < count; j++)
        box(-reach + 0.06 + j * 0.24, 11.96, 1.92, 0.178, 0.081, 1.72, j % 3 ? zinc : iron, 'steel')
      for (const z of [1.15, 2.69]) {
        pipe([-reach, 12.81, z], [-2.37, 12.81, z], 0.026, iron)
        for (const x of [-reach, -(reach + 2.37) / 2, -2.37])
          pipe([x, 11.88, z], [x, 12.82, z], 0.028, rust)
      }
      box(-reach + 0.092, 11.83, 1.9, 0.15, 0.245, 1.78, ochre, 'steel')
      tackle(k, -reach + 0.389, 11.55, 1.97, 0.315)
      if (s === 1)
        for (const x of [-0.67, 0, 0.67]) {
          pipe([x, 8.78, -1.54], [x, 8.78, 1.54], 0.049, iron)
          pipe([x, 8.65, -0.56], [x, 8.65, 0.56], 0.054, new T.Color(3.2, 2.15, 1), 'far')
        }
    })
}
