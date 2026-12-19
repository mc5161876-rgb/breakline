import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'

const pi = Math.PI,
  half = pi * 0.5,
  sides = [-1, 1]
const pearl = 0xfff9ec,
  white = 0xf7f7f3,
  navy = 0x142c46,
  ink = 0x0b1925,
  steel = 0x94a9ad,
  gold = 0xc59857,
  teak = 0xa76436
const light = new T.Color(4.9, 2.69, 1.04)
const disk = new T.CylinderGeometry(1, 1, 1, 32)
const globe = new T.SphereGeometry(1, 28, 16)
const lifering = new T.TorusGeometry(0.383, 0.099, 9, 32)
const ring = new T.TorusGeometry(1, 0.017, 6, 48)

function outline(w, d, r) {
  const a = w / 2,
    b = d / 2,
    s = new T.Shape()
  s.moveTo(-a + r, -b)
  s.lineTo(a - r, -b)
  s.absarc(a - r, -b + r, r, -half, 0)
  s.lineTo(a, b - r)
  s.absarc(a - r, b - r, r, 0, half)
  s.lineTo(-a + r, b)
  s.absarc(-a + r, b - r, r, half, pi)
  s.lineTo(-a, -b + r)
  s.absarc(-a + r, -b + r, r, pi, 1.5 * pi)
  return s
}

// All moulded surfaces use the same small radius at their top and bottom
// edges. The much larger plan-view corner radius is independent of this.
function shell(shape, height, bevel) {
  return new T.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    curveSegments: 6,
    bevelSize: bevel,
    bevelThickness: bevel,
  })
    .rotateX(-half)
    .translate(0, bevel, 0)
}
function form(k, x, y, z, w, h, d, r, tint, type = 'grain', edge = 0.015) {
  const e = Math.min(edge, h * 0.34)
  k.add(
    shell(outline(w - e * 2, d - e * 2, Math.min(r, w * 0.49, d * 0.49) - e), h, e),
    x,
    y,
    z,
    1,
    1,
    1,
    tint,
    type,
  )
}
function hullPath() {
  const p = new T.Shape()
  p.moveTo(0, 38)
  p.bezierCurveTo(-7.5, 37, -12.52, 32, -12.52, 25)
  p.lineTo(-12.52, -27.4)
  p.quadraticCurveTo(-12.52, -31, -8, -31)
  p.lineTo(8, -31)
  p.quadraticCurveTo(12.52, -31, 12.52, -27.4)
  p.lineTo(12.52, 25)
  p.bezierCurveTo(12.52, 32, 7.5, 37, 0, 38)
  return p
}
function hull(k, scene, map) {
  const { add, box, pipe } = k,
    shape = hullPath()
  for (const [y, h, scale, c] of [
    [-3.88, 1.88, 0.966, navy],
    [-2, 0.34, 0.978, pearl],
    [-1.66, 0.65, 0.985, navy],
    [-1.01, 0.26, 0.989, ink],
    [-0.75, 0.69, 1, white],
    [-0.06, 0.047, 1, gold],
  ])
    add(shell(shape, h, 0.008), 0, y, 0, scale, 1, scale, c)
  const c = canvas(1024, 2048),
    random = seeded(911)
  c.fillStyle = '#604631'
  c.fillRect(0, 0, 1024, 2048)
  // Long staggered planks and dark caulk. Thread-thin grain follows each
  // plank, while the inlaid margin at the cap rail frames the deck.
  for (let i = 0; i < 128; i++) {
    const x = i * 8
    for (let y = -160 * random(); y < 2048; y += 160) {
      c.fillStyle = ['#bc8b61', '#bd8956', '#c49260', '#d29e71', '#c59565', '#c79465'][
        Math.floor(random() * 6)
      ]
      c.fillRect(x, y, 7.44, 159.3)
      for (let j = 0; j < 22; j++) {
        c.fillStyle = j % 2 ? '#42230a14' : '#fadaae23'
        c.fillRect(x + random() * 7, y + random() * 98, 0.55, random() * 60)
      }
      for (const t of [1.9, 5.8]) {
        c.fillStyle = '#765333'
        c.fillRect(x + t, y + 3, 0.98, 1)
      }
    }
  }
  c.save()
  c.translate(512, (2048 * 38) / 69)
  c.scale(1024 / 25.04, 2048 / 69)
  for (const s of sides) {
    for (const u of [11.61, 11.73, 5.38, 5.53]) {
      c.fillStyle = u === 5.38 ? '#fff5d3' : '#512e1f'
      c.fillRect(s * u - 0.022, -28, 0.044, 56)
    }
  }
  // Ambient occlusion under furniture stays put when sunlight moves.
  for (const b of map.boxes) {
    if (b.y > 0 || b.material === 'railing') continue
    c.save()
    c.translate(b.x, b.z)
    c.scale(b.w / 2 + 0.52, b.d / 2 + 0.52)
    const g = c.createRadialGradient(0, 0, 0.53, 0, 0, 1.14)
    g.addColorStop(0, '#351f16c5')
    g.addColorStop(1, '#34170700')
    c.fillStyle = g
    c.fillRect(-1.18, -1.18, 2.36, 2.36)
    c.restore()
  }
  c.restore()
  const deck = new T.ShapeGeometry(shape, 22).rotateX(-half),
    { position: p, uv } = deck.attributes
  for (let j = 0; j < p.count; j++) uv.setXY(j, p.getX(j) / 25.04 + 0.5, (31 - p.getZ(j)) / 69)
  const mesh = new T.Mesh(deck, new T.MeshStandardMaterial({ map: texture(c), roughness: 0.69 }))
  mesh.name = 'landscape • teak'
  mesh.receiveShadow = true
  scene.add(mesh)
  // Anchor winches forward and swim platforms astern.
  for (const s of sides) {
    const x = s * 3.7
    for (let j = 0; j < 3; j++)
      add(
        disk,
        x,
        0.21 + j * 0.207,
        -31.8,
        0.57 - j * 0.062,
        0.41,
        0.57 - j * 0.062,
        j === 1 ? ink : steel,
        'steel',
      )
    for (const q of sides)
      pipe([x + q * 0.39, 0.42, -31.7], [x + q * 0.39, 0.12, -33.7], 0.11, steel, 'steel')
    for (let i = 0; i < 4; i++)
      box(s * 6.8, -0.32 - i * 0.39, 30.6 + i * 0.41, 4, 0.44, 0.63, pearl)
  }
}

// The dark panoramic windows reflect the sky by viewing angle. Gather the
// curved surfaces in one draw call instead of one material per cabin.
function glazing(scene) {
  const pos = [],
    norm = []
  function panel(x, y, z, w, h, d, r) {
    const g = shell(outline(w, d, Math.min(r, w * 0.49, d * 0.49)), h, 0)
    g.translate(x, y, z)
    for (const v of g.attributes.position.array) pos.push(v)
    for (const v of g.attributes.normal.array) norm.push(v)
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
    const mat = new T.MeshStandardMaterial({ color: 0x132f40, roughness: 0.18, metalness: 0.28 })
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
       vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
       float horizon=exp(-9.*abs(ray.y-.042));
       vec3 mirror=mix(vec3(.024,.061,.098),vec3(.38,.23,.15),horizon);
       float panelLight=pow(max(dot(ray,normalize(vec3(-.7,.18,-.6))),0.),22.);
       mirror+=vec3(.77,.37,.12)*panelLight;
       float fringe=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),4.);
       outgoingLight=outgoingLight*.63+mirror*(.39+fringe*.46);
       #include <opaque_fragment>
      `,
      )
    }
    const mesh = new T.Mesh(geo, mat)
    mesh.name = 'landscape • smoked glass'
    mesh.receiveShadow = true
    mesh.castShadow = true
    scene.add(mesh)
  }
  return { panel, finish }
}

function rails(k) {
  const { box, pipe, add, local } = k
  for (const s of sides)
    for (const side of [true, false]) {
      const span = side ? 56 : 24
      local(side ? s * 12 : 0, 0, side ? 0 : s * 28, side ? -s * half : s > 0 ? pi : 0, () => {
        box(0, 0.233, -0.123, span, 0.466, 0.246, pearl)
        box(0, 0.355, 0.004, span, 0.103, 0.012, navy)
        box(0, 0.519, -0.105, span, 0.105, 0.24, teak, 'oak')
        box(0, 1.337, -0.075, span, 1.57, 0.019, 0x96ccdd, 'glass')
        box(0, 0.649, -0.062, span, 0.167, 0.081, pearl)
        box(0, 0.803, -0.062, span, 0.101, 0.083, navy)
        box(0, 1.126, -0.051, span, 0.102, 0.102, teak, 'oak')
        box(0, 2.08, -0.075, span, 0.086, 0.085, pearl)
        pipe([-span / 2, 1.17, -0.05], [span / 2, 1.17, -0.05], 0.045, steel, 'steel')
        pipe([-span / 2, 2.128, -0.075], [span / 2, 2.128, -0.075], 0.028, steel, 'steel')
        for (let x = -span / 2; x <= span / 2; x += 2) {
          box(x, 1.315, -0.062, 0.052, 1.652, 0.061, steel, 'steel')
          box(x, 0.59, -0.05, 0.15, 0.166, 0.17, steel, 'steel')
          if (x % 8 === 0) box(x, 0.237, 0.013, 0.49, 0.061, 0.025, light, 'far')
        }
        if (side)
          for (const x of [-19, -6, 7, 21]) {
            add(lifering, x, 0.94, 0.037, 1, 1, 1, 0xed5624)
            for (let j = 0; j < 4; j++) {
              const a = j * half + pi * 0.25
              box(
                x + 0.38 * Math.cos(a),
                0.94 + 0.38 * Math.sin(a),
                0.041,
                0.204,
                0.13,
                0.195,
                white,
                'grain',
                0,
                0,
                a,
              )
            }
          }
      })
    }
}

function cabin(k, glass, x, y, z, w, h, d, r, name, first = false) {
  const { box, local, label } = k
  const sill = first ? 0.75 : 0.38
  form(k, x, y, z, w, sill, d, r, pearl, 'grain', 0.045)
  form(k, x, y + sill - 0.124, z, w + 0.016, 0.079, d + 0.016, r, navy)
  glass.panel(x, y + sill, z, w - 0.029, h - sill - 0.335, d - 0.029, r)
  form(k, x, y + h - 0.35, z, w + 0.025, 0.12, d + 0.025, r, ink)
  form(k, x, y + h - 0.23, z, w + 0.17, 0.23, d + 0.17, r, white, 'grain', 0.057)
  for (const s of sides)
    for (const side of [true, false]) {
      const span = (side ? d : w) - 2 * r,
        extent = (side ? w : d) / 2
      if (span < 0.38) continue
      local(
        x + (side ? extent * s : 0),
        y,
        z + (side ? 0 : extent * s),
        side ? s * half : s > 0 ? 0 : pi,
        () => {
          const n = Math.max(1, Math.round(span / 1.48))
          for (let i = 0; i <= n; i++) {
            const a = span * (i / n - 0.5)
            box(a, (h + sill - 0.32) / 2, -0.003, 0.052, h - sill - 0.31, 0.051, ink, 'steel')
            box(
              a + 0.015,
              (h + sill - 0.32) / 2,
              0.023,
              0.013,
              h - sill - 0.31,
              0.004,
              steel,
              'steel',
            )
          }
          box(0, h - 0.29, 0.023, span, 0.031, 0.024, light, 'far')
          if (first) {
            box(0, 1.01, 0.012, span, 0.048, 0.035, gold, 'steel')
            for (const t of sides) {
              box(
                t * span * 0.445,
                (h + sill - 0.32) / 2,
                0.011,
                0.095,
                h - sill - 0.32,
                0.089,
                pearl,
              )
              box(t * span * 0.445, 0.657, 0.019, 0.197, 0.041, 0.051, light, 'far')
            }
          }
          if (side && span > 4.5 && first && !name) {
            box(0, 2.09, 0.019, 1.74, 2.2, 0.061, ink, 'steel')
            for (const t of sides) {
              box(t * 0.405, 2.09, 0.058, 0.79, 2.13, 0.026, steel, 'steel')
              box(t * 0.599, 2.1, 0.084, 0.027, 2.03, 0.019, navy)
            }
            box(1.22, 1.48, 0.037, 0.279, 0.532, 0.051, ink)
            for (const t of sides) box(1.22, 1.48 + t * 0.096, 0.069, 0.098, 0.051, 0.016, light)
            label(0, 2.96, 0.089, 0.694, 0.146, 'LIFT', navy)
          }
          if (side && span > 3.74 && first && name) {
            box(0, 2.06, 0.03, 1.56, 1.428, 0.064, navy)
            label(0, 2.24, 0.076, 0.94, 0.69, x === 0 && z < 0 ? '01' : '02', pearl)
            label(0, 1.645, 0.076, 1.29, 0.228, z < 0 ? 'BRIDGE' : 'SPA', light)
          }
          if (!side && span > 3.8 && name) {
            box(
              0,
              h * (name === 'SOLSTICE' ? 0.744 : 0.548),
              0.031,
              3.37,
              0.618,
              0.064,
              navy,
              'steel',
            )
            label(0, h * (name === 'SOLSTICE' ? 0.744 : 0.548), 0.067, 2.92, 0.405, name, light)
            for (const t of sides)
              box(
                0,
                h * (name === 'SOLSTICE' ? 0.744 : 0.548) + t * 0.306,
                0.07,
                3.3,
                0.018,
                0.01,
                gold,
              )
          }
        },
      )
    }
}

function arches(k) {
  const { add, pipe, box } = k
  const curve = (coords, r, c, depth = 1) => {
    const spline = new T.CatmullRomCurve3(coords.map((p) => new T.Vector3(...p)))
    const geom = new T.TubeGeometry(spline, 36, r, 12, false)
    add(geom, 0, 0, 0, 1, 1, depth, c)
  }
  // Twin sweeping ribs carry the communications mast clear of the atrium.
  for (const t of sides) {
    curve(
      [
        [-4.18, 6.84, 2 * t],
        [-3.26, 8.72, 1.38 * t],
        [-2.24, 9.64, 0.89 * t],
        [0, 9.93, 0.67 * t],
        [2.24, 9.64, 0.89 * t],
        [3.26, 8.72, 1.38 * t],
        [4.18, 6.84, 2 * t],
      ],
      0.285,
      pearl,
      1.4,
    )
    curve(
      [
        [-4.75, 3.7, t * 4.19],
        [-4.36, 5.08, t * 5.24],
        [-3.88, 5.43, t * 6.98],
        [-3.46, 4.7, t * 9.06],
        [-3.21, 3.66, t * 10.81],
      ],
      0.218,
      white,
    )
    curve(
      [
        [4.75, 3.7, t * 4.19],
        [4.36, 5.08, t * 5.24],
        [3.88, 5.43, t * 6.98],
        [3.46, 4.7, t * 9.06],
        [3.21, 3.66, t * 10.81],
      ],
      0.218,
      white,
    )
    add(disk, t * 3.36, 7.04, -2.1, 0.741, 0.38, 0.741, navy, 'steel')
    add(globe, t * 3.36, 7.74, -2.1, 0.808, 0.954, 0.808, white)
    pipe([t * 3.78, 7.25, -1], [t * 3.78, 10.38, -1.42], 0.037, steel, 'steel')
    add(globe, t * 3.78, 10.38, -1.42, 0.09, 0.09, 0.09, t < 0 ? 0x42c9ac : 0xfe7047)
  }
  form(k, 0, 9.89, 0, 4.47, 0.376, 2.88, 0.66, pearl)
  add(disk, 0, 10.39, 0, 0.764, 0.484, 0.764, ink)
  add(globe, 0, 10.86, 0, 0.823, 0.915, 0.823, white)
  pipe([0, 9.96, -1.12], [0, 14.78, -1.53], 0.105, steel, 'steel')
  for (let j = 0; j < 3; j++)
    box(
      0,
      11.62 + j * 0.87,
      -1.25 - j * 0.08,
      4 - j * 0.97,
      0.11,
      0.23,
      j === 0 ? white : navy,
      'steel',
    )
  add(globe, 0, 14.8, -1.52, 0.129, 0.129, 0.129, light, 'far')
}

function spa(k, glass, b) {
  const { x, z, w, d, h } = b,
    { add, box, pipe } = k
  form(k, x, 0, z, w, 0.43, d, 0.59, pearl)
  form(k, x, 0.43, z, w, 1.37, d, 0.59, 0x45e3db, 'sea')
  form(k, x, 0.478, z, w + 0.024, 0.073, d + 0.024, 0.59, 0x14757d)
  form(k, x, 1.627, z, w + 0.024, 0.138, d + 0.024, 0.59, 0x8deae7, 'sea')
  const ripple = seeded(674)
  for (let j = 0; j < 120; j++) {
    const a = ripple() * 5.99 - 3,
      b = 0.65 + ripple() * 1.05
    add(
      disk,
      a,
      b,
      z + d / 2 + 0.011,
      0.012 + ripple() * 0.024,
      0.004,
      0.013,
      0x98fff4,
      'glass',
      0,
      half,
    )
  }
  form(k, x, 1.8, z, w, 0.196, d, 0.59, pearl)
  form(k, x, 1.997, z, w - 0.364, 0.043, d - 0.31, 0.46, 0x3ed1ca, 'sea', 0.005)
  for (const s of sides) {
    for (const a of [-0.31, 0.31]) {
      pipe([s * 2.72 + a, 1.74, z + 0.746], [s * 2.72 + a, 2.31, z + 0.746], 0.037, steel, 'steel')
      pipe([s * 2.72 + a, 2.31, z + 0.746], [s * 2.72 + a, 2.31, z + 1.29], 0.037, steel, 'steel')
      pipe([s * 2.72 + a, 2.31, z + 1.29], [s * 2.72 + a, 0.62, z + 1.29], 0.037, steel, 'steel')
    }
    for (let j = 0; j < 5; j++)
      box(s * 2.72, 0.7 + j * 0.36, z + 1.29, 0.64, 0.048, 0.083, steel, 'steel')
    for (let j = 0; j < 4; j++)
      add(
        disk,
        s * (0.37 + 0.515 * j),
        1.12,
        z + d / 2 + 0.025,
        0.086,
        0.025,
        0.086,
        light,
        'far',
        0,
        half,
      )
  }
  box(0, 1.812, z + d / 2 + 0.002, w - 1.19, 0.03, 0.04, light, 'far')
}

function seating(k, b) {
  const { x, z, w, d, h, material } = b,
    { local, box, add } = k
  local(x, 0, z, d > w ? half : 0, () => {
    const width = Math.max(w, d),
      depth = Math.min(w, d)
    form(k, 0, 0, 0, width, 0.146, depth, 0.183, ink)
    form(k, 0, 0.148, 0, width, h - 0.377, depth, 0.177, teak, 'oak')
    for (let j = 0; j < 5; j++) {
      for (const t of sides)
        box(0, 0.23 + j * 0.113, t * (depth / 2 + 0.001), width - 0.27, 0.024, 0.019, 0x553b2d)
    }
    if (material === 'pale') {
      form(k, 0, h - 0.233, 0, width, 0.072, depth, 0.145, navy)
      form(k, 0, h - 0.161, 0, width, 0.161, depth, 0.184, pearl, 'grain', 0.066)
      for (const s of sides) {
        box(s * width * 0.356, h - 0.074, 0, 0.121, 0.152, depth + 0.006, 0x2f5b70)
        box(0, 0.591, s * (depth / 2 + 0.015), 0.41, 0.092, 0.053, gold, 'steel')
      }
    } else {
      form(k, 0, h - 0.237, 0, width, 0.237, depth, 0.19, white)
      for (const s of sides) {
        box(0, h - 0.297, s * (depth / 2 + 0.014), width - 0.588, 0.064, 0.024, light, 'far')
        if (material === 'vent') {
          box(0, 1.44, s * (depth / 2 + 0.012), width - 0.44, 1.22, 0.038, navy, 'steel')
          for (let i = 0; i < 6; i++)
            box(
              0,
              1.017 + i * 0.165,
              s * (depth / 2 + 0.047),
              width - 0.53,
              0.061,
              0.069,
              steel,
              'steel',
              s * 0.43,
            )
        } else {
          box(0, 1.05, s * (depth / 2 + 0.016), width - 0.53, 0.597, 0.034, ink, 'steel')
          k.label(
            0,
            1.05,
            s * (depth / 2 + 0.038),
            1.766,
            0.321,
            'CÔTE   09',
            pearl,
            s === 1 ? 0 : pi,
          )
        }
      }
    }
  })
}

export function solsticeScenery(k, map, scene) {
  const glass = glazing(scene)
  hull(k, scene, map)
  rails(k)
  for (const b of map.boxes) {
    const { x, z, w, d, h, y, material: m } = b
    if (m === 'railing') continue
    if (m === 'wheelhouse') {
      cabin(k, glass, x, y, z, w, h, d, 1.74, '', false)
      continue
    }
    if (m === 'pale' || m === 'bar' || m === 'vent') seating(k, b)
    else if (m === 'pool') spa(k, glass, b)
    else
      cabin(
        k,
        glass,
        x,
        y,
        z,
        w,
        h,
        d,
        m === 'lift' ? 0.27 : 0.362,
        m === 'cabin' ? 'BRIDGE' : m === 'club' ? 'SOLSTICE' : m === 'salon' ? 'SKY  DECK' : '',
        true,
      )
  }

  // Recessed lights and transverse teak slats under the raised salon.
  for (let i = -9; i <= 9; i++) {
    k.box(0, 3.502, 0.4 * i, 4.76, 0.047, 0.222, teak, 'oak')
  }
  for (const s of sides) {
    k.box(s * 1.82, 3.461, 0, 0.192, 0.062, 7.97, navy)
    k.box(s * 1.82, 3.428, 0, 0.068, 0.011, 7.87, light, 'far')
    for (let j = -3; j <= 3; j++)
      k.add(disk, s * 0.95, 3.449, j * 0.996, 0.089, 0.071, 0.089, light, 'far')
    k.local(0, 0, s * 4.068, s === 1 ? 0 : pi, () => {
      k.box(0, 3.948, 0.027, 3.87, 0.511, 0.077, navy)
      k.label(0, 3.948, 0.074, 3.18, 0.327, 'ATRIUM', pearl)
    })
  }
  sundeck(k)
  arches(k)
  glass.finish()
}

// Tall wing supports flank the spa. The swept-back profiles echo the
// signal arch while framing the open upper terrace from both promenades.
function sundeck(k) {
  const { box, add, pipe, local, label } = k
  for (const s of sides) {
    const x = s * 4.44
    const side = new T.Shape()
    side.moveTo(-2.5, 0)
    side.bezierCurveTo(-1.12, 0.42, -0.82, 1.2, -0.08, 2.01)
    side.bezierCurveTo(0.24, 2.4, 1.12, 2.54, 2.56, 2.61)
    side.lineTo(2.56, 2.14)
    side.bezierCurveTo(1.17, 2.1, 0.49, 1.35, 0.26, 0)
    side.closePath()
    add(
      new T.ExtrudeGeometry(side, {
        depth: 0.337,
        bevelSize: 0.042,
        bevelThickness: 0.042,
        bevelSegments: 2,
      }),
      x - 0.176,
      3.73,
      12.73,
      1,
      1,
      1,
      pearl,
      'grain',
      half,
    )
    for (const z of [10.42, 11.37, 12.32, 13.27, 14.22, 15.17]) {
      box(s * 4.072, 4.168, z, 0.061, 0.91, 0.056, steel, 'steel')
    }
    box(s * 4.072, 4.574, 12.786, 0.102, 0.086, 4.847, teak, 'oak')
    box(s * 4.072, 4.163, 12.786, 0.02, 0.78, 4.847, 0x93cad3, 'glass')
    box(0, 4.159, 12.79 + s * 2.4, 8.17, 0.81, 0.039, 0x93cad3, 'glass')
    box(0, 4.576, 12.79 + s * 2.4, 8.24, 0.074, 0.092, teak, 'oak')
    for (let j = -4; j <= 4; j++) box(j, 4.16, 12.79 + s * 2.4, 0.044, 0.864, 0.047, steel, 'steel')
    // Low deck settees only on the inaccessible roof.
    form(k, s * 3.16, 3.75, 12.83, 1.43, 0.49, 4.11, 0.29, navy)
    form(k, s * 3.16, 4.24, 12.83, 1.42, 0.231, 4.11, 0.249, white, 'grain', 0.081)
    for (let j = -1; j <= 1; j++) {
      box(
        s * 3.64,
        4.62,
        12.83 + j * 1.25,
        0.274,
        0.632,
        1.202,
        j === 0 ? navy : pearl,
        'grain',
        0,
        0,
        -s * 0.19,
      )
    }
    // Radar bases on the forward pilothouse.
    add(disk, s * 2.44, 6.91, -12.68, 0.542, 0.412, 0.542, ink)
    add(globe, s * 2.44, 7.38, -12.68, 0.643, 0.779, 0.643, pearl)
    pipe([s * 1.65, 6.75, -13], [s * 1.65, 9.5, -12.494], 0.034, steel, 'steel')
    if (s === 1) form(k, 0, 3.794, -13, 9.833, 0.184, 6.57, 1.01, pearl)
    // Upper promenade's gold rail with polished spindles.
    box(s * 4.44, 4.196, -13.06, 0.051, 0.733, 5.11, 0x93cad3, 'glass')
    box(s * 4.44, 4.591, -13.06, 0.087, 0.075, 5.11, gold, 'steel')
    for (let j = -2; j <= 2; j++)
      box(s * 4.44, 4.197, -13.06 + j * 1.19, 0.041, 0.764, 0.043, steel, 'steel')
  }
  form(k, 0, 5.966, 10.94, 9.471, 0.334, 3.24, 1.17, white, 'grain', 0.074)
  form(k, 0, 5.953, 10.94, 9.141, 0.053, 3.065, 1.064, navy)
  for (const t of sides) add(disk, t * 2.6, 5.908, 11.5, 0.201, 0.071, 0.201, light, 'far')
  // Compass rose inlaid in the aft teak.
  for (const sign of sides)
    local(0, 0, sign * 21.64, sign > 0 ? 0 : pi, () => {
      for (const r of [1.85, 2.02]) add(ring, 0, 0.006, 0, r, r, 0.045, gold, 'steel', 0, half)
      for (let j = 0; j < 16; j++) {
        const a = (j * pi) / 8,
          reach = j % 2 ? 1.12 : 1.72
        local(0, 0, 0, a, () => {
          const shard = new T.Shape()
          shard.moveTo(0, 0)
          shard.lineTo(0.111, -0.51)
          shard.lineTo(0, -reach)
          shard.lineTo(-0.111, -0.51)
          shard.closePath()
          add(
            new T.ShapeGeometry(shard),
            0,
            0.005,
            0,
            1,
            1,
            1,
            j % 2 ? gold : navy,
            'grain',
            0,
            -half,
          )
        })
      }
      label(0, 0.009, -2.4, 2.77, 0.383, 'SOLSTICE', navy, 0, -half)
    })
}
