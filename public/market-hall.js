import * as T from './three.js'

const cream = 0xffefca,
  stone = 0xe9bd86,
  umber = 0x673a26,
  clay = 0xb94928
const gold = 0xf2ad37,
  pine = 0x175450,
  sea = 0x29847b,
  wine = 0x8a3021
const half = Math.PI / 2,
  both = [-1, 1]

// All of the ornament is recessed into the five collision volumes. Local Y
// starts at the bottom of each solid so the two walkable levels stay clear.
export function marketHall(k, map) {
  const { box, add, label, local } = k
  const disc = new T.CircleGeometry(1, 24)
  const hem = new T.CircleGeometry(1, 12, 0, Math.PI)
  const render = { bridge, pier, parapet, post, canopy }
  for (const b of map.boxes) {
    if (!Object.hasOwn(render, b.material)) continue
    local(b.x, b.y, b.z, 0, () => render[b.material](b.w, b.h, b.d))
  }

  function sunburst(x, y, z, r) {
    add(disc, x, y, z, r, r, 1, cream)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      box(
        x + Math.cos(a) * r * 0.61,
        y + Math.sin(a) * r * 0.61,
        z + 0.002,
        r * 0.47,
        r * 0.19,
        0.003,
        j % 2 ? clay : gold,
        'grain',
        0,
        0,
        a,
      )
    }
    add(disc, x, y, z + 0.005, r * 0.4, r * 0.4, 1, clay)
    add(disc, x, y, z + 0.007, r * 0.29, r * 0.29, 1, gold)
  }

  // Coplanar inlays use thin layers inside the last millimetre of the
  // bridge. The walking surface and the ceiling clearance are unchanged.
  function rose(y) {
    const ring = new T.RingGeometry(0.95, 1, 48)
    const wedge = new T.Shape()
    wedge.moveTo(-0.135, 0.21)
    wedge.lineTo(0, 0.91)
    wedge.lineTo(0.135, 0.21)
    wedge.closePath()
    const point = new T.ShapeGeometry(wedge)
    add(disc, 0, y - 0.00065, 0, 1.35, 1.35, 1, cream, 'grain', 0, -half)
    for (const [r, tint] of [
      [1.34, pine],
      [1.21, clay],
      [1.056, pine],
    ])
      add(ring, 0, y - 0.00042, 0, r, r, 1, tint, 'grain', 0, -half)
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * i) / 8
      add(
        point,
        0,
        y - (i % 2 ? 0.00036 : 0.00021),
        0,
        1,
        i % 2 ? 0.77 : 1,
        1,
        i % 2 ? clay : pine,
        'grain',
        angle,
        -half,
      )
    }
    add(disc, 0, y - 0.00013, 0, 0.26, 0.26, 1, gold, 'grain', 0, -half)
    add(ring, 0, y, 0, 0.26, 0.26, 1, wine, 'grain', 0, -half)
  }

  function bridge(w, h, d) {
    // Coffered chestnut soffit, brass bosses and inset ivory light lenses.
    box(0, h / 2, 0, w, h - 0.12, d - 0.06, stone)
    box(0, h - 0.03045, 0, w, 0.0591, d, 0xeac893, 'paving')
    rose(h)
    for (const side of both) {
      box(0, h - 0.0005, side * 1.992, w, 0.0008, 0.058, pine)
      box(0, h - 0.0005, side * 1.798, w, 0.0008, 0.038, clay)
      for (let j = -19; j <= 19; j++)
        box(
          j * 0.304,
          h - 0.0005,
          side * 1.891,
          0.087,
          0.0008,
          0.087,
          j % 2 ? clay : pine,
          'grain',
          Math.PI / 4,
        )
    }
    box(0, 0.048, 0, w, 0.026, d - 0.06, umber, 'oak')
    for (let i = 0; i <= 8; i++) {
      const x = (i / 8 - 0.5) * (w - 0.12)
      box(x, 0.018, 0, 0.12, 0.036, d - 0.06, 0x4b2c21, 'oak')
      if (i === 8) continue
      const u = x + (w - 0.12) / 16
      for (const side of both) {
        const z = (side * d) / 4
        box(u, 0.029, z, 1.09, 0.015, d * 0.39, 0x975b39, 'oak')
        box(u, 0.021, z, 0.97, 0.015, d * 0.36, umber, 'oak')
        add(disc, u, 0.012, z, 0.2, 0.2, 1, gold, 'grain', 0, half)
        add(disc, u, 0.009, z, 0.145, 0.145, 1, cream, 'grain', 0, half)
      }
    }
    for (const s of [-1, 0, 1]) box(0, 0.019, s * (d / 2 - 0.087), w, 0.035, 0.114, 0x4b2c21, 'oak')
    for (const s of both)
      local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
        const z = d / 2
        box(0, h * 0.49, z - 0.021, w, h - 0.112, 0.02, clay)
        for (const v of [0.038, h - 0.06]) box(0, v, z - 0.016, w, 0.068, 0.032, cream)
        box(0, h * 0.49, z - 0.011, 3.74, h - 0.132, 0.012, pine)
        label(0, h * 0.49, z - 0.003, 2.98, 0.29, 'LOGGIA DEL SOLE', cream)
        for (const t of both) {
          box(t * 1.701, h * 0.49, z - 0.004, 0.103, 0.103, 0.004, gold, 'grain', 0, 0, Math.PI / 4)
          for (let j = 0; j < 13; j++)
            box(t * (2.06 + j * 0.31), h * 0.49, z - 0.007, 0.107, 0.126, 0.009, stone)
        }
      })
  }

  function pier(w, h, d) {
    const band = (y, height, inset, tint) => box(0, y, 0, w - inset, height, d - inset, tint)
    band(h / 2, h, 0.027, stone)
    const rise = (h - 0.77) / 7
    for (let i = 0; i < 7; i++)
      band(0.365 + (i + 0.5) * rise, rise - 0.012, 0.009, i % 2 ? 0xf2d3a4 : 0xf9deb0)
    for (const [y, height, inset, tint] of [
      [0.124, 0.248, 0, 0xb47751],
      [0.29, 0.084, 0.013, clay],
      [0.352, 0.044, 0, cream],
      [h - 0.374, 0.092, 0, cream],
      [h - 0.23, 0.204, 0.01, pine],
      [h - 0.074, 0.148, 0, stone],
    ])
      band(y, height, inset, tint)
    for (let j = 0; j < 4; j++)
      local(0, 0, 0, j * half, () => {
        const face = (j % 2 ? w : d) / 2
        for (const s of both) box(s * 0.231, 1.41, face - 0.003, 0.037, 2.08, 0.004, 0xd6a976)
        for (const y of [0.412, h - 0.475]) box(0, y, face - 0.003, w - 0.02, 0.044, 0.004, clay)
        for (let i = -2; i <= 2; i++)
          box(i * 0.09, 0.186, face - 0.002, 0.049, 0.043, 0.003, cream, 'grain', 0, 0, Math.PI / 4)
        for (const x of [-0.165, 0, 0.165])
          box(x, h - 0.232, face - 0.002, 0.082, 0.082, 0.003, gold, 'grain', 0, 0, Math.PI / 4)
      })
  }

  function parapet(w, h, d) {
    box(0, h / 2, 0, w, h, d - 0.052, clay)
    box(0, 0.073, 0, w, 0.146, d - 0.014, wine)
    box(0, h - 0.079, 0, w, 0.101, d - 0.005, umber)
    for (let j = 0; j < 12; j++)
      box(
        ((j + 0.5) / 12 - 0.5) * w,
        h - 0.061,
        0,
        w / 12 - 0.008,
        0.122,
        d,
        [0xd76c3d, 0xc75f39, 0xce7243][j % 3],
      )
    box(0, h - 0.166, 0, w, 0.063, d - 0.008, cream)
    for (const s of both)
      local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
        const z = d / 2,
          y = h * 0.47
        box(0, y, z - 0.021, w - 0.22, 0.505, 0.012, cream)
        // Alternating glazed tiles and a citrus rosette in the centre.
        const pitch = (w - 0.33) / 9
        for (let i = -4; i <= 4; i++) {
          const x = pitch * i
          box(x, y, z - 0.014, pitch - 0.014, 0.425, 0.007, i % 2 ? sea : pine)
          if (!i) sunburst(x, y, z - 0.01, 0.18)
          else {
            box(x, y, z - 0.009, 0.219, 0.219, 0.005, cream, 'grain', 0, 0, Math.PI / 4)
            box(
              x,
              y,
              z - 0.005,
              0.139,
              0.139,
              0.005,
              i % 2 ? gold : clay,
              'grain',
              0,
              0,
              Math.PI / 4,
            )
          }
        }
      })
  }

  function post(w, h, d) {
    box(0, h / 2, 0, w - 0.02, h, d - 0.02, pine, 'oak')
    for (const y of [0.16, h - 0.16]) {
      box(0, y, 0, w, 0.32, d, umber, 'oak')
      for (const t of both) box(0, y + t * 0.112, 0, w, 0.048, d, gold)
    }
    for (const s of both)
      box(s * (w / 2 - 0.018), h / 2, s * (d / 2 - 0.018), 0.022, h - 0.75, 0.022, sea)
  }

  function canopy(w, h, d) {
    // A pitched, lightly fluted canvas. Reverse the winding for the shaded
    // underside because the static material batches are single sided.
    const strip = new T.PlaneGeometry(1, 1, 6, 12)
    const p = strip.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i)
      const ridge = 1 - Math.abs(v) * 2
      p.setXYZ(i, u, 0.59 + 0.41 * ridge - 0.049 * (1 + Math.cos(2 * Math.PI * u)), -v)
    }
    strip.computeVertexNormals()
    const lining = strip.clone()
    const idx = lining.index.array
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
    lining.computeVertexNormals()
    const n = 27,
      pitch = w / n
    for (let j = 0; j < n; j++) {
      const x = (j + 0.5) * pitch - w / 2
      const cloth = j % 2 ? cream : clay
      add(strip, x, 0, 0, pitch, h, d, cloth)
      add(lining, x, -0.009, 0, pitch, h, d, cloth)
      for (const s of both)
        local(x, 0, 0, s === 1 ? 0 : Math.PI, () => {
          box(0, 0.132, d / 2 - 0.019, pitch, 0.119, 0.032, cloth)
          add(hem, 0, 0.079, d / 2 - 0.002, pitch / 2, 0.078, 1, cloth, 'grain', 0, 0, Math.PI)
          add(
            hem,
            0,
            0.079,
            d / 2 - 0.036,
            pitch / 2,
            0.078,
            1,
            cloth,
            'grain',
            Math.PI,
            0,
            Math.PI,
          )
          box(0, 0.106, d / 2 - 0.018, pitch, 0.018, 0.035, j % 2 ? gold : wine)
        })
    }
    for (const s of [-1, 0, 1]) box(0, 0.069, s * (d / 2 - 0.146), w, 0.138, 0.145, umber, 'oak')
    for (let j = -4; j <= 4; j++)
      box((j * (w - 0.52)) / 8, 0.085, 0, 0.112, 0.116, d - 0.19, pine, 'oak')
  }
}
