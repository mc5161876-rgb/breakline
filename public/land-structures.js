import { coverRail } from './land-cover.js'

const half = Math.PI / 2
const dark = 0x273138,
  brass = 0xe8a542,
  white = 0xe5dfce
const finishes = {
  // face, trim, surface
  steel: [0x7b8586, dark, 'steel'],
  iron: [0x5b5451, 0x373431, 'steel'],
  oxide: [0xa84927, 0x56291f, 'steel'],
  ochre: [0xbc7c37, 0x673922, 'steel'],
  teal: [0x3f7978, 0x174246, 'steel'],
  sand: [0xbca386, 0x614a35, 'cast'],
  porcelain: [0xe3e7db, 0x677779, 'cast'],
  plaster: [0xd5b88f, 0x725b47, 'cast'],
  timber: [0x9a603d, 0x513520, 'oak'],
  walnut: [0x704124, 0x39291c, 'oak'],
  pine: [0xcc9564, 0x593824, 'oak'],
  larch: [0xab8657, 0x60482c, 'oak'],
  spruce: [0x29534b, 0x172d2d, 'steel'],
  zinc: [0xacc3cc, 0x435561, 'steel'],
  signal: [0xde562e, 0x8b251b, 'steel'],
  cobalt: [0x206e98, 0x133447, 'steel'],
  safety: [0xe6ab28, 0x7c401e, 'steel'],
}
const sides = [-1, 1]

function steps({ box, local }, b, color, edge, surface) {
  const { x, y, z, dx, dz, h, w, d } = b
  const width = dx ? d : w,
    run = dx ? w : d
  local(x, y, z, Math.atan2(-dx, -dz), () => {
    box(0, h / 2, 0, width, h, run, color, surface)
    box(0, h - 0.044, run / 2, width + 0.018, 0.088, 0.025, edge, surface)
    box(
      0,
      h + 0.003,
      run / 2 - 0.04,
      width - 0.018,
      0.009,
      0.065,
      surface === 'oak' ? 0xd7a366 : brass,
    )
    if (surface === 'steel') {
      for (const f of [-0.28, 0]) box(0, h + 0.004, run * f, width - 0.04, 0.008, 0.028, dark)
    }
  })
}

// A skid-mounted compressor here, a taped service console on the floors
// above it. All the detail lies just inside or on the collision skin.
function equipment(k, b, color, edge, type) {
  const { box, local, pipe } = k
  const { x, y, z, w, h, d } = b
  local(x, y, z, w > d ? 0 : half, () => {
    const span = Math.max(w, d),
      girth = Math.min(w, d)
    box(0, h * 0.5, 0, span, h, girth, color, type)
    box(0, 0.065, 0, span + 0.025, 0.13, girth + 0.025, edge, type)
    box(0, h - 0.043, 0, span + 0.044, 0.086, girth + 0.044, edge, type)
    const desk = b.detail === 'desk'
    for (const s of sides)
      local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
        const f = girth / 2
        box(0, h * 0.63, f + 0.01, span * 0.8, h * 0.47, 0.035, dark, 'steel')
        if (desk) {
          const n = Math.max(2, Math.floor(span * 2.2))
          for (let j = 0; j < n; j++) {
            let a = ((j - (n - 1) * 0.5) * span * 0.76) / n
            box(
              a,
              h * 0.66,
              f + 0.031,
              (span * 0.64) / n,
              h * 0.26,
              0.028,
              j === 0 ? 0x182627 : 0x4d595e,
            )
            for (let q = 0; q < 4; q++)
              box(
                a + ((q - 1.5) * span * 0.14) / n,
                h * 0.49,
                f + 0.04,
                (span * 0.09) / n,
                h * 0.036,
                0.038,
                q === 2 ? brass : 0x80dbcb,
              )
            if (j === 0)
              for (let q = 0; q < 4; q++)
                box(
                  a,
                  h * (0.583 + q * 0.05),
                  f + 0.049,
                  (span * (q === 3 ? 0.36 : 0.47)) / n,
                  h * 0.019,
                  0.014,
                  0x89d4d4,
                )
          }
        } else {
          const n = Math.min(20, Math.ceil(h * 4))
          for (let q = 0; q < n; q++)
            box(
              0,
              h * (0.42 + (0.44 * q) / n),
              f + 0.039,
              span * 0.74,
              (0.25 * h) / n,
              0.049,
              color,
              type,
              0,
              -0.26,
            )
          box(-span * 0.24, h * 0.235, f + 0.013, span * 0.32, h * 0.11, 0.032, brass)
          for (let j = 0; j < 3; j++)
            box(
              span * (0.195 + j * 0.087),
              h * 0.23,
              f + 0.013,
              span * 0.045,
              h * 0.124,
              0.036,
              edge,
              'steel',
              0,
              0,
              -0.34,
            )
          for (const u of sides)
            pipe(
              [span * 0.45 * u, 0.12, f + 0.019],
              [span * 0.45 * u, h - 0.13, f + 0.019],
              0.025,
              edge,
              'steel',
            )
        }
      })
  })
}

function panel({ box, local }, b, color, edge, surface) {
  const { x, y, z, w, h, d } = b,
    span = Math.max(w, d),
    depth = Math.min(w, d)
  local(x, y, z, w > d ? 0 : half, () => {
    box(0, h / 2, 0, span, h, depth, color, surface)
    const cap = Math.min(0.081, h * 0.17)
    for (const j of [cap * 0.5, h - cap * 0.5])
      // Overlap the panel by 2 mm at each lip. Sharing the same face
      // makes the rim flicker on a shallow sightline from above.
      box(0, j, 0, span + 0.012, cap + 0.004, depth + 0.036, edge, surface)
    if (b.detail === 'edge') return
    if (b.detail === 'screen') {
      for (let i = -span * 0.44; i <= span * 0.44; i += 0.18)
        box(i, h * 0.5, 0, 0.066, h * 0.78, depth + 0.025, edge, surface)
      box(0, h - 0.009, 0, span + 0.018, 0.03, depth + 0.041, brass)
    } else if (b.detail === 'post') {
      box(0, 0.11, 0, span + 0.14, 0.22, depth + 0.14, edge, surface)
      for (const a of sides) box((a * span) / 2, h * 0.5, 0, 0.043, h, depth + 0.065, edge, surface)
    } else if (h > 0.32) {
      const step = surface === 'steel' ? 0.23 : surface === 'oak' ? 0.29 : 1.13
      for (let i = -span / 2 + step * 0.5; i < span / 2 - 0.024; i += step)
        box(
          i,
          h * 0.5,
          0,
          surface === 'steel' ? 0.054 : 0.018,
          h - 2 * cap,
          depth + 0.023,
          surface === 'steel' ? color : edge,
          surface,
        )
      if (h > 2.1 && span > 0.45) box(0, 0.25, 0, span, 0.095, depth + 0.035, edge, surface)
    }
  })
}

function deck({ box, local }, b, color, edge, type) {
  const { x, y, z, w, d, h } = b
  local(x, y, z, w > d ? 0 : half, () => {
    const length = Math.max(w, d),
      span = Math.min(w, d)
    box(0, h / 2, 0, length, h, span, color, type)
    for (const s of sides) {
      box(0, h - 0.05, s * span * 0.5, length + 0.025, 0.105, 0.044, edge, type)
      box(0, 0.025, s * span * 0.5, length + 0.025, 0.055, 0.048, edge, type)
      if (type === 'steel' && span >= 1)
        box(0, h + 0.005, s * (span * 0.5 - 0.094), length, 0.012, 0.072, brass)
    }
    if (type === 'steel' || type === 'oak') {
      const step = type === 'oak' ? 0.28 : 0.92
      for (let u = -length / 2 + step; u < length / 2 - 0.04; u += step)
        box(u, h + 0.002, 0, 0.017, 0.006, span - 0.04, edge, type)
      for (let u = -length / 2 + 0.23; u < length / 2 - 0.09; u += 1.23)
        box(u, -0.046, 0, 0.135, 0.098, span - 0.04, edge, type)
    }
  })
}

// A repeated pair of upward chevrons and amber hand grips identify a real
// ladder from both the yard and the landing. The rung plane matches ladderAt.
function drawLadder({ box, local, pipe }, { x, z, dx, dz, bottom, top }) {
  const h = top - bottom
  local(x, bottom, z, Math.atan2(-dx, -dz), () => {
    for (const s of sides) {
      const a = 0.318 * s
      pipe([a, 0, 0.064], [a, h + 0.72, 0.064], 0.034, 0x43382e, 'steel')
      pipe([a, h - 0.65, 0.064], [a, h + 0.72, 0.064], 0.041, brass, 'steel')
      pipe([a, h + 0.72, 0.064], [a, h + 0.72, -0.23], 0.041, brass, 'steel')
      pipe([a, h + 0.72, -0.23], [a, h, -0.23], 0.041, brass, 'steel')
      for (let y = 0.27; y < h - 0.02; y += 1.31)
        box(a, y, -0.043, 0.064, 0.083, 0.21, dark, 'steel')
    }
    const n = Math.ceil(h / 0.29)
    for (let i = 0; i < n; i++) {
      const y = (h * (i + 0.69)) / n
      pipe([-0.324, y, 0.085], [0.324, y, 0.085], 0.028, i % 4 ? 0xc1bfac : brass, 'steel')
    }
    box(0, h - 0.117, 0.039, 0.54, 0.227, 0.021, 0x333330, 'steel')
    for (const s of sides)
      box(s * 0.075, h - 0.115, 0.055, 0.184, 0.046, 0.021, 0xffdb55, 'grain', 0, 0, -0.48 * s)
  })
}

// Thick bonded panes above a protected spawn. Parallel load bars and
// bolted steel ribs distinguish them from cross-braced wooden shutters.
function skylight({ box, local }, { x, y, z, w, h, d }) {
  local(x, y, z, 0, () => {
    const width = w / 5
    for (const t of [-1, 1]) {
      box(0, h * 0.5, (t * (d - 0.18)) / 2, w, h, 0.18, dark, 'steel')
      box(0, h * 0.5 + t * 0.101, 0, w, 0.065, d, 0x93b6c0, 'glass')
    }
    for (let i = 0; i <= 5; i++) {
      const p = ((i - 2.5) * (w - 0.18)) / 5
      box(p, h / 2, 0, 0.18, h, d, 0x697b85, 'steel')
      box(p, 0, 0, 0.136, 0.037, d, dark, 'steel')
      for (const t of [-1, 1]) box(p, -0.017, t * (d / 2 - 0.23), 0.09, 0.041, 0.09, brass)
    }
    for (let j = -3; j <= 3; j++) box(0, 0.026, (d * j) / 8, w - 0.16, 0.044, 0.043, dark, 'steel')
    for (let i = 0; i < 5; i++)
      box((i - 2) * width, 0.034, 0, 0.031, 0.046, d - 0.18, dark, 'steel')
    // Walking beam on top of the glass. Its upper face stays exactly
    // level with the adjoining zinc plates.
    box(0, h - 0.025, 0, w, 0.05, 0.142, dark, 'steel')
  })
}

export function renderStructures(k, map) {
  for (const b of map.structures ?? []) {
    if (b.detail?.startsWith('rig-')) continue
    const colors = finishes[b.material]
    if (!colors) throw Error('Missing material ' + b.material)
    if (b.step) steps(k, b, ...colors)
    else if (b.detail === 'skylight') skylight(k, b)
    else if (b.detail === 'plate') deck(k, b, ...colors)
    else if (b.detail === 'inspection' || b.detail === 'transfer') {
      // Keep the inspection belt and parcel below the new impact rails.
      const height = b.detail === 'inspection' ? 1.11 : b.h - 0.032
      equipment(k, { ...b, h: height, detail: 'desk' }, ...colors)
      coverRail(k, b, b.detail)
    } else if (b.detail === 'barrier') coverRail(k, b, b.detail)
    else if (b.detail === 'desk' || b.detail === 'machine') equipment(k, b, ...colors)
    else panel(k, b, ...colors)
  }
  if (map.structures) for (const l of map.ladders ?? []) drawLadder(k, l)
  for (const { text, x, y, z, turn, width: w, height: h } of map.signs ?? []) {
    k.local(x, y, z, turn, () => {
      k.box(0, 0, 0, w + 0.13, h + 0.118, 0.042, dark, 'steel')
      k.box(0, -h / 2 - 0.036, 0.019, w + 0.12, 0.038, 0.011, brass)
      k.label(0, 0, 0.026, w, h, text, white)
    })
  }
}
