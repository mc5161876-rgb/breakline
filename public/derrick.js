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

// Keep the two ladder exits completely clear. The original decorative
// lattice is now a working hoist over the crown, with pulleys outboard
// of the player cylinder and diagonals restricted to the upper bays.
function headframe(k) {
  const { pipe, box, local, add } = k
  for (const s of sides) {
    local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      for (const x of [-2.33, 2.33]) {
        girder(k, [x, 14, 2.58], [x, 17.36, 2.58], 0.19, oxide)
        girder(k, [x, 17.25, 2.58], [x * 0.63, 17.92, 2.58], 0.14, rust)
        girder(k, [x, 13.84, 2.58], [x * 0.56, 12.28, 2.58], 0.121, iron)
        box(x, 15.31, 2.58, 0.22, 0.36, 0.22, ochre, 'steel')
        pipe([x, 17.3, 2.58], [x, 17.85, 2.58], 0.032, shadow)
        pipe([x, 17.85, 2.58], [x, 18.06, 2.58], 0.092, new T.Color(4, 0.23, 0.015), 'far')
      }
      for (const y of [8.79, 12.06, 13.76, 17.32]) {
        girder(k, [2.33, y, -2.58], [2.33, y, 2.58], 0.166, y < 13 ? oxide : rust)
        for (const t of sides) {
          box(2.46, y, t * 2.34, 0.057, 0.33, 0.46, oxide, 'steel')
          for (const u of sides)
            add(stud, 2.496, y, t * 2.34 + u * 0.114, 0.05, 0.06, 0.05, zinc, 'steel', 0, 0, half)
        }
      }
      for (const y of [8.79, 17.3, 17.89]) girder(k, [-2.48, y, 2.58], [2.48, y, 2.58], 0.15, rust)
      for (const y of [17.4, 17.81]) pipe([-2.45, y, 2.58], [2.45, y, 2.58], 0.045, iron, 'steel')
      for (let j = -4; j <= 4; j++)
        girder(k, [0.52 * j, 17.38, 2.58], [0.52 * j + 0.41, 17.82, 2.58], 0.045, ochre)
      for (const x of [-0.55, 0, 0.55]) {
        pipe([x, 8.77, -1.29], [x, 8.77, 1.29], 0.035, shadow, 'steel')
        pipe([x, 8.71, -0.76], [x, 8.71, 0.76], 0.047, new T.Color(3.1, 2.1, 0.91), 'far')
      }
      for (const x of [0.39, 0.81])
        pipe([x, 11.91, -1.34], [x, 11.91, 1.34], 0.037, new T.Color(2.6, 2.01, 1.23), 'far')
      // Cantilevered service hoist. The cable and wheel hang over free air.
      const reach = s > 0 ? 5.26 : 3.78
      for (const z of [1.96, 2.53]) {
        girder(k, [-2.14, 16.76, z], [-reach, 16.76, z], 0.19, ochre)
        girder(k, [-2.33, 17.85, 2.58], [-reach + 0.04, 16.77, z], 0.082, iron)
        pipe([-2.32, 16.62, z], [-reach + 0.18, 16.62, z], 0.025, shadow)
      }
      tackle(k, -reach + 0.32, 16.46, 2.21, 0.46)
      for (const v of [-1, 1])
        pipe(
          [-reach + 0.32 + 0.09 * v, 16.31, 2.22],
          [-reach + 0.32 + 0.09 * v, 14.56, 2.22],
          0.019,
          shadow,
        )
      tackle(k, -reach + 0.32, 14.51, 2.22, 0.17)
      // A short ventilated rail frames the part of the edge with no ladder.
      for (const x of [-1.61, -1.19, -0.64, -0.17])
        pipe([x, 14.87, 2.11], [x, 15.14, 2.11], 0.024, oxide)
      pipe([-1.63, 15.14, 2.11], [-0.14, 15.14, 2.11], 0.035, ochre, 'steel')
    })
  }
}

export function derrick(k, map, scene) {
  approaches(k, map.deck)
  for (const b of map.boxes) {
    if (['pier', 'tower'].includes(b.material)) post(k, b)
    if (['bridge', 'parapet'].includes(b.material)) serviceDeck(k, b)
  }
  sheets(scene, map.deck)
  headframe(k)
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
