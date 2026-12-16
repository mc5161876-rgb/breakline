import * as T from './three.js'
import { seeded } from './land-surface.js'
import { marketDrains } from './maps.js'

const half = Math.PI / 2,
  both = [-1, 1]
const linen = 0xffedc0,
  wood = 0xb97841,
  chestnut = 0x71432c,
  bark = 0x482c23,
  iron = 0x303833
const ochre = 0xe8a849,
  olive = 0x537139,
  pine = 0x21584c,
  berry = 0xc82756,
  clay = 0xbb522a
const fruitColors = [
  [0xe4511a, 0xff8721, 0xf79c22],
  [0xf1b51a, 0xffce34, 0xfde454],
  [0xb53923, 0xde3620, 0xfe5135],
]

// Use a separate random stream for fine detail so the surrounding houses
// keep their silhouettes as the merchandise changes.
export function marketDetail(k) {
  const { add, box, pipe, local, label } = k,
    rnd = seeded(1842)
  const fruit = new T.IcosahedronGeometry(0.5, 0),
    leaf = new T.OctahedronGeometry(0.5)
  const citrus = new T.SphereGeometry(0.5, 7, 4)
  const pot = new T.CylinderGeometry(0.49, 0.34, 1, 9)
  const lip = new T.CylinderGeometry(0.5, 0.5, 1, 9)
  const disc = new T.CircleGeometry(1, 12)
  const handle = new T.TorusGeometry(0.055, 0.012, 4, 9)
  const cap = new T.ConeGeometry(0.5, 1, 4)
  const loaf = new T.SphereGeometry(0.5, 6, 4)
  const jar = new T.LatheGeometry(
    [
      [0.28, 0],
      [0.42, 0.14],
      [0.44, 0.56],
      [0.17, 0.79],
      [0.19, 0.92],
      [0.24, 1],
      [0, 1],
    ].map((p) => new T.Vector2(...p)),
    7,
  )
  function greenery(x, y, z, w, h, tint) {
    add(leaf, x, y, z, w, h, w * 0.72, tint, 'grain', rnd() * 6, 0, rnd() * 2 - 1)
  }
  function bouquet(x, y, z, d, tint) {
    add(pot, x, y + d * 0.45, z, d, d * 0.9, d, clay)
    add(lip, x, y + d * 0.84, z, d * 1.07, d * 0.16, d * 1.07, wood)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        u = Math.cos(a) * d * 0.35,
        v = Math.sin(a) * d * 0.35
      greenery(x + u, y + d * 1.04, z + v, d * 0.47, d * (0.66 + rnd() * 0.7), i % 2 ? olive : pine)
      add(
        fruit,
        x + u,
        y + d * (1.25 + rnd() * 0.38),
        z + v,
        d * 0.48,
        d * 0.42,
        d * 0.48,
        i === 3 ? linen : tint,
      )
    }
  }

  function crate(w, d, h, count, kind) {
    // The fruit stays below the rim even on the narrow boxes at the ramp.
    const length = w / count
    box(0, (h - 0.095) / 2, 0, w - 0.079, h - 0.095, d - 0.079, bark, 'oak')
    for (let j = 0; j < count; j++)
      local((j - (count - 1) / 2) * length, 0, 0, 0, () => {
        for (const s of both) {
          box(s * (length / 2 - 0.031), h - 0.061, 0, 0.055, 0.122, d - 0.006, wood, 'oak')
          box(0, h - 0.059, s * (d / 2 - 0.031), length - 0.008, 0.118, 0.058, 0xdca268, 'oak')
          for (const t of both)
            box(
              s * (length / 2 - 0.068),
              h / 2,
              t * (d / 2 - 0.024),
              0.086,
              h - 0.012,
              0.046,
              0xc3854d,
              'oak',
            )
        }
        for (let i = 0; i < 4; i++) {
          if (i % 2 && j !== (i === 1 ? count - 1 : 0)) continue
          const span = i % 2 ? d : length,
            face = (i % 2 ? length : d) / 2
          local(0, 0, 0, i * half, () => {
            const rise = (h - 0.15) / 5
            for (let n = 0; n < 5; n++)
              box(
                0,
                0.02 + (n + 0.5) * rise,
                face - 0.02,
                span - 0.215,
                rise - 0.016,
                0.022,
                n % 2 ? 0xb27946 : 0xa2693c,
                'oak',
              )
            for (const s of both) {
              const a = s * (span / 2 - 0.087)
              box(a, h / 2, face - 0.009, 0.076, h - 0.014, 0.015, chestnut, 'oak')
              for (const y of [0.091, h - 0.09])
                add(disc, a, y, face - 0.0005, 0.018, 0.018, 1, iron)
            }
            box(0, h - 0.252, face - 0.009, 0.29, 0.07, 0.018, bark)
            if (j === Math.floor(count / 2) || i % 2) {
              box(0, 0.39, face - 0.007, 0.55, 0.245, 0.01, 0xf0ce97)
              label(0, 0.39, face - 0.001, 0.47, 0.185, 'SOLE', chestnut)
            }
          })
        }
        const nx = Math.max(2, Math.floor((length - 0.1) / 0.158)),
          nz = Math.max(2, Math.floor((d - 0.1) / 0.158))
        const palette = fruitColors[(kind + j) % 3]
        for (let i = 0; i < nx; i++)
          for (let l = 0; l < nz; l++) {
            const x = ((i + 0.5) / nx - 0.5) * (length - 0.14) + 0.032 * (rnd() - 0.5),
              z = ((l + 0.5) / nz - 0.5) * (d - 0.14) + 0.032 * (rnd() - 0.5)
            const y = h - 0.089 - rnd() * 0.019
            add(
              citrus,
              x,
              y,
              z,
              0.142 + 0.021 * rnd(),
              0.143,
              0.16,
              palette[Math.floor(rnd() * 3)],
              'grain',
              rnd() * 3,
            )
            if (rnd() < 0.19)
              add(leaf, x + 0.024, y + 0.065, z, 0.083, 0.028, 0.115, olive, 'grain', rnd() * 6)
          }
      })
  }

  function display(width, face, h, flowers) {
    // Keep the display inside the stall's edge. The back panel fills the
    // entire opening so the alcove never reads as a route through cover.
    const z = face - 0.157
    box(0, 1.3, z - 0.145, width - 0.31, 1.11, 0.026, 0x38271f, 'oak')
    for (let i = 0; i < 2; i++) {
      const y = 0.92 + i * Math.min(0.422, h - 2.304)
      box(0, y - 0.049, z, width - 0.36, 0.092, 0.29, wood, 'oak')
      box(0, y - 0.04, face - 0.025, width - 0.31, 0.056, 0.031, chestnut, 'oak')
      const n = Math.floor((width - 0.45) / 0.36)
      for (let j = 0; j < n; j++) {
        const u = ((j + 0.5) / n - 0.5) * (width - 0.45)
        if (flowers && (j + i) % 4 !== 0) {
          bouquet(u, y, z, h < 2.7 ? 0.172 : 0.213, [berry, 0xf6991e, 0xe97c99, linen][(i + j) % 4])
        } else if (i === 1 || flowers) {
          const height = 0.2 + rnd() * 0.125
          const hue = [0xd48436, 0xf3d9a6, pine, clay][j % 4]
          add(jar, u, y, z, 0.236, height, 0.236, hue)
          add(lip, u, y + height * 0.36, z, 0.21, 0.051, 0.21, j % 2 ? ochre : linen)
        } else {
          box(u, y + 0.045, z, 0.315, 0.085, 0.25, 0xd19757, 'oak')
          for (let l = 0; l < 6; l++)
            add(
              fruit,
              u + ((l % 3) - 1) * 0.091,
              y + 0.125 + (l > 2 ? 0.055 : 0),
              z + (l > 2 ? -0.041 : 0.049),
              0.11,
              0.106,
              0.116,
              fruitColors[j % 3][l % 3],
            )
        }
      }
    }
    for (const s of both) box(s * (width / 2 - 0.18), 1.31, z, 0.106, 1.04, 0.301, chestnut, 'oak')
    box(0, h - 1.018, z, width - 0.16, 0.081, 0.292, bark, 'oak')
  }

  function lantern(x, y, z) {
    box(x, y + 0.34, z - 0.091, 0.051, 0.052, 0.25, iron)
    box(x, y + 0.253, z, 0.032, 0.18, 0.032, iron)
    add(cap, x, y + 0.185, z, 0.376, 0.129, 0.376, iron, 'grain', Math.PI / 4)
    box(x, y, z, 0.19, 0.262, 0.19, 0xffd488)
    for (const s of both) {
      box(x, y + 0.135 * s, z, 0.256, 0.036, 0.256, iron)
      for (const t of both) box(x + s * 0.105, y, z + t * 0.105, 0.023, 0.26, 0.023, iron)
    }
    add(fruit, x, y - 0.18, z, 0.093, 0.106, 0.093, ochre)
  }

  function doorway(x, style, tint) {
    // Local +Z faces the piazza. The storefronts share the stone arch
    // but alternate timber doors, lit glazing and slatted shop blinds.
    local(x, 0, 0.335, 0, () => {
      const shop = style % 3 === 1
      box(0, 1.27, 0.023, 2.78, 2.54, 0.047, bark, 'oak')
      for (const s of both) {
        const u = s * 0.678
        if (shop) {
          box(u, 1.54, 0.053, 1.227, 1.84, 0.034, style % 2 ? 0xb78754 : 0x446060)
          for (let i = 0; i < 3; i++) box(u, 0.68 + i * 0.61, 0.086, 1.23, 0.053, 0.04, tint)
          box(u, 1.56, 0.088, 0.052, 1.69, 0.04, tint)
          box(u, 0.362, 0.067, 1.22, 0.534, 0.088, tint, 'oak')
          for (let j = 0; j < 4; j++) {
            const v = u + (j - 1.5) * 0.286
            if (style % 2) {
              for (let l = 0; l < 2; l++)
                add(
                  loaf,
                  v,
                  0.81 + l * 0.59,
                  0.104,
                  0.14,
                  0.328,
                  0.114,
                  l ? ochre : wood,
                  'grain',
                  0,
                  0,
                  0.32,
                )
            } else
              add(
                jar,
                v,
                0.704,
                0.092,
                0.182,
                0.26 + rnd() * 0.23,
                0.18,
                [pine, linen, clay, ochre][j],
              )
          }
        } else {
          for (let j = 0; j < 6; j++)
            box(
              u + (j - 2.5) * 0.21,
              1.27,
              0.055,
              0.2,
              2.41,
              0.036,
              style % 2 ? 0x996041 : tint,
              'oak',
            )
          for (const v of [0.31, 2.16]) {
            box(u, v, 0.093, 1.25, 0.088, 0.041, bark)
            for (const t of both) add(disc, u + t * 0.49, v, 0.116, 0.024, 0.024, 1, ochre)
          }
          box(s * 0.168, 1.18, 0.091, 0.129, 0.212, 0.035, iron)
          add(handle, s * 0.168, 1.15, 0.126, 1, 1, 1, ochre)
        }
        box(u + s * 0.624, 1.27, 0.064, 0.072, 2.52, 0.093, chestnut, 'oak')
      }
      if (shop) {
        box(0, 2.315, 0.109, 2.65, 0.378, 0.052, pine)
        label(0, 2.315, 0.139, 2.1, 0.34, style % 2 ? 'PANETTERIA' : 'CAFFÈ')
      }
    })
  }

  function vine(x, y, z, drop, flower) {
    // Staggered strands break the balcony silhouette without dropping
    // foliage into the walking corridors.
    for (let j = 0; j < 5; j++) {
      const n = Math.ceil(((0.5 + rnd() * 0.5) * drop) / 0.16)
      for (let i = 0; i < n; i++) {
        const u = x + j * 0.194 + Math.sin(i + j) * 0.123,
          v = y - i * 0.16
        greenery(u, v, z, 0.38, 0.43, i % 2 ? olive : 0x446235)
        if (rnd() < 0.55) add(fruit, u + 0.046, v + 0.053, z + 0.115, 0.204, 0.168, 0.184, flower)
      }
    }
  }

  // Curved two-sided linen panels pinned at both top corners.
  function washing(x, y, z, length) {
    const point = (t) => [
      x + length * t,
      y - 0.37 * Math.sin(Math.PI * t),
      z + 0.16 * Math.sin(Math.PI * t),
    ]
    for (let i = 0; i < 10; i++) pipe(point(i / 10), point((i + 1) / 10), 0.013, bark)
    for (let i = 0; i < 4; i++) {
      const geo = new T.PlaneGeometry(1, 1, 9, 4)
      const pos = geo.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const u = pos.getX(j),
          v = 0.5 - pos.getY(j)
        const [a, b, c] = point((i + 0.5 + u * 0.8) / 4)
        pos.setXYZ(
          j,
          a,
          b - v * (0.84 + (i % 2) * 0.4) - 0.091 * Math.cos(u * Math.PI),
          c + 0.05 * Math.sin(u * 15) + v * 0.22,
        )
      }
      geo.computeVertexNormals()
      const cloth = [linen, 0x8da5a3, 0xd4814c, linen][i]
      add(geo, 0, 0, 0, 1, 1, 1, cloth)
      const reverse = geo.clone()
      const ix = reverse.index.array
      for (let j = 0; j < ix.length; j += 3) [ix[j], ix[j + 1]] = [ix[j + 1], ix[j]]
      reverse.computeVertexNormals()
      add(reverse, 0, 0, 0, 1, 1, 1, cloth)
      for (const s of both) {
        const [a, b, c] = point((i + 0.5 + s * 0.35) / 4)
        box(a, b - 0.026, c, 0.036, 0.146, 0.055, wood)
      }
    }
  }

  // A ribbed verdigris dome above the flower side of town.
  function cupola() {
    const drum = new T.CylinderGeometry(3.13, 3.27, 4.3, 16)
    const dome = new T.SphereGeometry(3.18, 32, 12, 0, Math.PI * 2, 0, half)
    const band = new T.CylinderGeometry(3.41, 3.41, 0.26, 32)
    const rib = new T.TorusGeometry(3.2, 0.058, 4, 20, Math.PI)
    local(7, 0, -22, 0, () => {
      box(0, 5.5, 0, 6.8, 11, 6.8, 0xe7ad79)
      add(drum, 0, 12.22, 0, 1, 1, 1, linen)
      for (const y of [11, 13.95, 14.34]) add(band, 0, y, 0, 1, 1, 1, y === 13.95 ? clay : linen)
      add(dome, 0, 14.4, 0, 1, 1.22, 1, 0x377b73)
      for (let j = 0; j < 8; j++)
        add(rib, 0, 14.4, 0, 1, 1.22, 1, 0x9cb29a, 'grain', (j * Math.PI) / 8)
      for (let j = 0; j < 16; j++)
        local(0, 0, 0, ((j + 0.5) * Math.PI) / 8, () => {
          box(0, 12.35, 3.16, 0.58, 1.59, 0.067, pine)
          add(disc, 0, 13.13, 3.205, 0.29, 0.29, 1, pine)
          box(0, 12.49, 3.21, 0.07, 1.85, 0.06, ochre)
        })
      add(lip, 0, 18.67, 0, 1.22, 1.18, 1.22, linen)
      add(dome, 0, 19.23, 0, 0.247, 0.247, 0.247, 0x296e66)
      add(fruit, 0, 20.1, 0, 0.36, 0.36, 0.36, ochre)
    })
  }

  function pavement(map) {
    const grate = new T.RingGeometry(0.22, marketDrains.radius, marketDrains.sides)
    for (const s of both)
      local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
        for (const [x, z] of marketDrains.centers) {
          add(disc, x, 0.003, z, 0.232, 0.232, 1, 0x3c3832, 'grain', 0, -half)
          add(grate, x, 0.004, z, 1, 1, 1, 0x837970, 'grain', 0, -half)
          for (let i = -4; i <= 4; i++)
            box(
              x + i * 0.045,
              0.005,
              z,
              0.022,
              0.004,
              2 * Math.sqrt(0.23 ** 2 - (i * 0.045) ** 2),
              0x797266,
            )
        }
        // Small leaf drifts only along the feet of bins, with a few fallen petals.
        for (const b of map.boxes) {
          if (b.material !== 'pale' || b.z < 0 || b.y) continue
          for (let j = 0; j < 27; j++) {
            const x = b.x - (b.w / 2 + 0.04 + rnd() ** 2 * 0.57),
              z = b.z + (rnd() - 0.5) * (b.d + 0.66)
            add(
              leaf,
              x,
              0.01,
              z,
              0.04 + rnd() * 0.05,
              0.016,
              0.117,
              rnd() < 0.15 ? 0xce7741 : rnd() < 0.5 ? 0xa7974a : 0x657441,
              'grain',
              rnd() * 6,
            )
          }
        }
      })
  }

  // Two small hand-cut ceramic scenes above the player's eye line.
  // The panels sit on the flat wall, clear of both ramp surfaces.
  function tilePanels(deck) {
    const plane = new T.PlaneGeometry()
    const blue = 0x285a68,
      water = 0x388b90,
      sky = 0xf6dca1
    function cut(points, z, color) {
      const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
      add(new T.ShapeGeometry(shape), 0, 0, z, 1, 1, 1, color)
    }
    for (const s of both)
      local(s * deck.inner, 2.278, 0, -s * half, () => {
        add(plane, 0, 0, 0.003, 2.82, 1.22, 1, blue)
        add(plane, 0, 0, 0.004, 2.72, 1.12, 1, linen)
        add(plane, 0, 0, 0.005, 2.55, 0.951, 1, sky)
        if (s > 0) {
          add(disc, 0.49, 0.156, 0.006, 0.223, 0.223, 1, 0xee802e)
          cut(
            [
              [-1.27, 0.09],
              [-0.89, 0.24],
              [-0.45, 0.1],
              [0.29, 0.005],
              [1.27, 0.275],
              [1.27, -0.119],
              [-1.27, -0.119],
            ],
            0.007,
            0x7b957b,
          )
          cut(
            [
              [-1.27, -0.084],
              [-0.8, 0.028],
              [-0.47, -0.1],
              [0.67, -0.066],
              [1.27, 0.11],
              [1.27, -0.22],
              [-1.27, -0.22],
            ],
            0.008,
            blue,
          )
          add(plane, 0, -0.307, 0.009, 2.54, 0.335, 1, water)
          for (let i = 0; i < 29; i++)
            add(
              plane,
              rnd() * 2.34 - 1.17,
              -0.211 - rnd() * 0.22,
              0.01,
              0.058 + rnd() * 0.127,
              0.016,
              1,
              i % 2 ? linen : blue,
            )
          cut(
            [
              [-0.681, -0.154],
              [0.34, -0.154],
              [0.18, -0.278],
              [-0.58, -0.275],
            ],
            0.011,
            clay,
          )
          cut(
            [
              [-0.147, 0.406],
              [-0.147, -0.11],
              [-0.583, -0.11],
            ],
            0.012,
            linen,
          )
          cut(
            [
              [-0.12, 0.32],
              [0.243, -0.11],
              [-0.12, -0.11],
            ],
            0.012,
            0xe69d45,
          )
        } else {
          // A branch laden with lemons, in the colours of the produce stalls.
          cut(
            [
              [-1.17, -0.14],
              [-0.21, 0.081],
              [0.532, 0.04],
              [1.13, 0.289],
              [0.52, 0.107],
              [-0.2, 0.14],
            ],
            0.006,
            chestnut,
          )
          for (let i = -2; i <= 2; i++) {
            const x = i * 0.419
            add(
              disc,
              x,
              0.218,
              0.007,
              0.205,
              0.069,
              1,
              i % 2 ? olive : pine,
              'grain',
              0,
              0,
              i % 2 ? 0.52 : -0.49,
            )
            add(disc, x + 0.14, -0.09, 0.008, 0.19, 0.072, 1, olive, 'grain', 0, 0, -0.78)
            if (i % 2 === 0) {
              add(disc, x, -0.128, 0.009, 0.161, 0.204, 1, 0xe49c23, 'grain', 0, 0, 0.44)
              add(disc, x - 0.018, -0.108, 0.01, 0.134, 0.172, 1, 0xffce37, 'grain', 0, 0, 0.44)
              add(disc, x - 0.092, -0.044, 0.011, 0.021, 0.061, 1, linen, 'grain', 0, 0, 0.37)
            }
          }
        }
        for (let i = -5; i <= 5; i++) add(plane, i * 0.231, 0, 0.013, 0.006, 1.105, 1, 0xccac7e)
        for (let i = -2; i <= 2; i++) add(plane, 0, i * 0.206, 0.013, 2.68, 0.006, 1, 0xccac7e)
        for (const t of both) {
          add(plane, 0, t * 0.607, 0.006, 2.87, 0.037, 1, wood)
          add(plane, 0, -1.58 + t * 0.134, 0.005, 5.19, 0.041, 1, pine)
        }
        for (let j = -15; j <= 15; j++)
          add(
            plane,
            j * 0.166,
            -1.58,
            0.012,
            0.105,
            0.105,
            1,
            j % 2 ? water : clay,
            'grain',
            0,
            0,
            Math.PI / 4,
          )
      })
  }
  return { crate, display, doorway, lantern, vine, washing, cupola, pavement, tilePanels }
}
