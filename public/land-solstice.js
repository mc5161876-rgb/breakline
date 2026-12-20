import { engineScenery, plantDisplay } from './land-engine.js'
import { printAtlas } from './land-prints.js'
import * as T from './three.js'
import { poolWater, schools } from './solstice-lights.js'
import { stateroomExit } from './solstice.js'
import { shipLadders, radar } from './ship-art.js'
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
const disk = new T.CylinderGeometry(1, 1, 1, 18)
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
// Shape space runs towards the bow. Holes here and in the deck
// triangles must stay aligned with the four playable openings.
function cut({ x, z, w, d }) {
  const path = new T.Path()
  path.moveTo(x - w / 2, -z - d / 2)
  path.lineTo(x - w / 2, -z + d / 2)
  path.lineTo(x + w / 2, -z + d / 2)
  path.lineTo(x + w / 2, -z - d / 2)
  path.closePath()
  return path
}
function hull(k, scene, map) {
  const { add, box, pipe } = k,
    shape = hullPath()
  shape.holes.push(cut({ x: 0, z: 0, w: 22.8, d: 35 }))
  for (const [y, h, scale, c] of [
    [-3.88, 1.88, 0.966, navy],
    [-2, 0.34, 0.978, pearl],
    [-1.66, 0.65, 0.985, navy],
    [-1.01, 0.26, 0.989, ink],
    [-0.75, 0.69, 1, white],
    [-0.06, 0.047, 1, gold],
  ])
    add(shell(shape, h, 0.008), 0, y, 0, scale, 1, scale, c)
  shape.holes = map.openings.map(cut)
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
    if (b.y !== 0 || b.material === 'railing') continue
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

function spa(k, b, clock) {
  const { x, z, w, d } = b,
    { add, box } = k
  form(k, x, 0, z, w, 0.43, d, 0.59, pearl)
  const water = shell(outline(w - 0.036, d - 0.036, 0.55), 1.37, 0.018)
  const lip = shell(outline(w - 0.374, d - 0.32, 0.43), 0.043, 0.005)
  water.translate(x, 0.43, z)
  lip.translate(x, 1.997, z)
  const body = new T.BufferGeometry()
  for (const key of ['position', 'normal', 'uv']) {
    const a = water.attributes[key],
      b = lip.attributes[key]
    const both = new Float32Array(a.array.length + b.array.length)
    both.set(a.array)
    both.set(b.array, a.array.length)
    body.setAttribute(key, new T.BufferAttribute(both, a.itemSize))
  }
  poolWater(k.group, body, clock)
  form(k, x, 0.478, z, w + 0.024, 0.073, d + 0.024, 0.59, 0x14757d)
  form(k, x, 1.697, z, w + 0.024, 0.012, d + 0.024, 0.59, 0x8deae7, 'glass')
  const ripple = seeded(674)
  for (let j = 0; j < 55; j++) {
    const a = (ripple() - 0.5) * 2.73,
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

  for (const s of sides) {
    for (let j = 0; j < 4; j++)
      add(
        disk,
        s * (0.17 + 0.23 * j),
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

function compass(k) {
  const { local, add, label } = k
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

// Marine prints, backlit instrument faces and an illuminated shoal. They
// are drawn once per map, then share a single small display atlas.
function shoal(c) {
  const rand = seeded(77)
  const g = c.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#80eee0')
  g.addColorStop(0.22, '#24abb8')
  g.addColorStop(0.73, '#085775')
  g.addColorStop(1, '#092834')
  c.fillStyle = g
  c.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 35; i++) {
    const u = rand() * 560
    c.fillStyle = '#dbfff511'
    c.beginPath()
    c.moveTo(u, 0)
    c.lineTo(u + rand() * 30, 0)
    c.lineTo(u - 117, 251)
    c.fill()
  }
  for (let i = 0; i < 125; i++) {
    const x = rand() * 512,
      h = rand() * rand() * 58
    c.strokeStyle = i % 3 ? '#0b4351' : '#1e6869'
    c.lineWidth = 1 + rand() * 5
    c.beginPath()
    c.moveTo(x, 256)
    c.bezierCurveTo(x - 14, 241, x + 9, 249 - h, x + 6, 226 - h)
    c.stroke()
  }
  for (let i = 0; i < 115; i++) {
    c.beginPath()
    c.arc(11 + rand() * 490, rand() * 256, 0.4 + 1.4 * rand(), 0, pi * 2)
    c.lineWidth = 0.7
    c.strokeStyle = '#d7fffd8c'
    c.stroke()
  }
  for (let i = 0; i < 14; i++) {
    const x = rand() * 490 + 11,
      y = 67 + rand() * 89 + 29 * Math.cos(x / 74),
      r = 1.7 + rand() ** 2 * 4
    c.save()
    c.translate(x, y)
    c.rotate(-0.44 + 0.37 * Math.sin(y * 0.12))
    c.fillStyle = i % 12 === 0 ? '#ffd37d' : i % 4 === 0 ? '#f6fcde' : '#063749'
    c.beginPath()
    c.ellipse(0, 0, r, 0.4 * r, 0, 0, 2 * pi)
    c.moveTo(-r * 0.73, 0)
    c.lineTo(-r * 1.65, -0.6 * r)
    c.lineTo(-r * 1.48, 0)
    c.lineTo(-r * 1.65, 0.52 * r)
    c.fill()
    c.restore()
  }
}
function solar(c) {
  c.fillStyle = '#11283b'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#fdc56d'
  c.beginPath()
  c.arc(256, 136, 72, 0, pi * 2)
  c.fill()
  c.lineWidth = 1.7
  c.strokeStyle = '#c89760'
  for (let i = 0; i < 69; i++) {
    const a = (i * pi) / 68
    c.beginPath()
    c.moveTo(256 + 80 * Math.cos(a), 136 - 80 * Math.sin(a))
    c.lineTo(256 + 308 * Math.cos(a), 136 - 308 * Math.sin(a))
    c.stroke()
  }
  c.fillStyle = '#183745'
  c.fillRect(0, 136, 512, 120)
  for (let i = 0; i < 24; i++) {
    const y = 142 + 5 * i,
      w = 221 - 5 * i
    c.fillStyle = i % 3 ? '#34858b' : '#efa15d'
    c.fillRect(256 + 18 * Math.sin(i * 0.7) - w / 2, y, w, 3)
  }
  c.strokeStyle = '#fed79c'
  c.lineWidth = 2
  c.strokeRect(8, 9, 496, 238)
}
function chart(c) {
  const rand = seeded(9217)
  c.fillStyle = '#153747'
  c.fillRect(0, 0, 512, 256)
  for (const [x, y, r] of [
    [138, 235, 130],
    [360, 39, 82],
    [410, 64, 53],
    [230, 94, 26],
    [245, 70, 16],
  ]) {
    for (let i = 8; i >= 0; i--) {
      c.beginPath()
      for (let j = 0; j <= 68; j++) {
        const a = (j * pi) / 34,
          d =
            (r + 5 * i) *
            (1 + 0.24 * Math.sin(3 * a) + 0.13 * Math.cos(8 * a)) *
            (0.98 + 0.04 * rand())
        c.lineTo(x + d * Math.cos(a), y + d * 0.75 * Math.sin(a))
      }
      c.closePath()
      c.strokeStyle = '#5c9193'
      c.stroke()
      if (!i) {
        c.fillStyle = '#84ad98'
        c.fill()
      }
    }
  }
  c.strokeStyle = '#a0c7cb55'
  for (let i = 0; i < 22; i++) {
    c.beginPath()
    c.moveTo(i * 24, 0)
    c.lineTo(i * 24, 256)
    c.moveTo(0, i * 24)
    c.lineTo(512, i * 24)
    c.stroke()
  }
  c.strokeStyle = '#ffc376'
  c.lineWidth = 3
  c.setLineDash([6, 4])
  c.beginPath()
  c.moveTo(51, 33)
  c.lineTo(222, 148)
  c.lineTo(284, 158)
  c.lineTo(381, 215)
  c.stroke()
  for (const [x, y] of [
    [51, 33],
    [222, 148],
    [284, 158],
    [381, 215],
  ]) {
    c.beginPath()
    c.arc(x, y, 6, 0, pi * 2)
    c.fillStyle = '#ffe3b1'
    c.fill()
  }
}

function partition(k, glass, b) {
  const { x, y, z, w, h, d, material: m } = b,
    { box, local } = k
  const span = Math.max(w, d),
    thick = Math.min(w, d)
  const smoked = m === 'smoke',
    slats = m === 'slats'
  if (smoked) {
    glass.panel(x, y + 0.44, z, w - 0.026, h - 0.69, d - 0.026, 0.064)
  }
  local(x, y, z, d > w ? half : 0, () => {
    if (smoked) {
      box(0, 0.22, 0, span, 0.44, thick, pearl)
      box(0, h - 0.125, 0, span, 0.25, thick, navy)
      const n = Math.round(span / 1.24)
      for (let i = 0; i <= n; i++) {
        const u = (i / n - 0.5) * (span - 0.064)
        box(u, (h + 0.19) / 2, 0, 0.054, h - 0.69, thick + 0.015, ink, 'steel')
      }
      box(0, 0.358, 0, span, 0.04, thick + 0.025, gold, 'steel')
    } else {
      box(0, h * 0.5, 0, span, h, thick, slats ? navy : pearl)
      if (slats) {
        const n = Math.max(1, Math.round(span / 0.166))
        for (let i = 0; i < n; i++)
          box(span * ((i + 0.5) / n - 0.5), h * 0.5, 0, 0.092, h - 0.11, thick + 0.091, teak, 'oak')
      } else if (h > 1.12) box(0, 0.21, 0, span, 0.105, thick + 0.009, navy)
    }
    if (h > 0.4) {
      box(0, h - 0.063, 0, span, 0.083, thick + 0.025, gold, 'steel')
      box(0, h - 0.131, 0, span * 0.91, 0.028, thick + 0.03, light, 'far')
    }
  })
}
function terrace(k, b) {
  const { x, y, z, w, d, h, material: m } = b,
    { box, add } = k
  if (m === 'railcap' || m === 'windbreak') {
    box(x, y + h * 0.5, z, w, h, d, m === 'railcap' ? pearl : navy)
    box(x, y + h - 0.073, z, w + 0.035, 0.142, d + 0.035, teak, 'oak')
    box(x, y + 0.085, z, w + 0.019, 0.061, d + 0.019, gold, 'steel')
    if (m === 'windbreak') box(x, y + h - 0.228, z, w + 0.014, 0.028, d + 0.014, light, 'far')
  } else if (m === 'sunfloor') {
    box(x, y + h * 0.5 - 0.014, z, w, h - 0.028, d, pearl)
    box(x, y + h - 0.014, z, w, 0.028, d, 0xd2a479, 'oak')
    box(x, y + 0.115, z, w + 0.016, 0.064, d + 0.016, navy)
    if (w > 1.82 && d > 1.53) {
      for (const s of sides) {
        const a = x + s * (w / 2 - 0.32)
        box(a, y - 0.018, z, 0.084, 0.036, d - 0.45, navy)
        box(a, y - 0.041, z, 0.044, 0.014, d - 0.55, light, 'far')
        for (const t of sides)
          add(
            disk,
            x + s * (w / 2 - 0.61),
            y - 0.012,
            z + t * (d / 2 - 0.55),
            0.093,
            0.035,
            0.093,
            light,
            'far',
          )
      }
    }
  } else if (m === 'awning') {
    form(k, x, y, z, w, h, d, 0.49, white, 'grain', 0.042)
    form(k, x, y + 0.069, z, w + 0.019, 0.07, d + 0.019, 0.5, navy)
    form(k, x, y - 0.024, z, w - 0.31, 0.027, d - 0.31, 0.35, teak, 'oak', 0.006)
    for (const s of sides) {
      box(x + s * (w / 2 - 0.59), y - 0.042, z, 0.052, 0.067, d - 0.88, light, 'far')
      for (const t of sides)
        add(
          disk,
          x + s * (w / 2 - 0.92),
          y - 0.051,
          z + t * (d / 2 - 0.79),
          0.125,
          0.085,
          0.125,
          light,
          'far',
        )
    }
  } else if (m === 'canopyLeg') {
    box(x, y + h * 0.5, z, w, h, d, pearl)
    box(x, y + h * 0.5, z, w + 0.02, 0.14, d + 0.02, gold, 'steel')
  } else if (m === 'tread') {
    box(x, y + h * 0.5, z, w, h, d, 0x9a5935, 'oak')
    box(x, y + h - 0.026, z, w, 0.052, d + 0.019, 0xe0b080, 'oak')
    box(x, y + h - 0.083, z, w - 0.18, 0.025, d + 0.026, light, 'far')
    for (const s of sides) box(x + s * (w / 2 - 0.061), y + h + 0.006, z, 0.104, 0.012, d, navy)
  }
}
function aquarium(k, b, display) {
  const { x, z, w, h, d } = b,
    { box, local } = k
  form(k, x, 0, z, w, 0.5, d, 0.27, pearl)
  form(k, x, 0.49, z, w - 0.691, h - 1.05, d - 0.064, 0.24, 0x087d90, 'sea')
  for (const a of sides) {
    box(x + a * (w / 2 - 0.016), 1.601, z, 0.025, 2.17, d - 0.35, 0x8df7f6, 'glass')
  }
  form(k, x, h - 0.56, z, w, 0.56, d, 0.26, pearl)
  for (const a of sides) {
    local(x + (a * w) / 2, 0, z, a * half, () => {
      display('shoal', 0, 1.6, -0.34, d - 0.11, 2.21)
      for (const u of sides) {
        box(u * (d / 2 - 0.218), 1.6, -0.166, 0.104, 2.2, 0.405, navy)
        box(u * (d / 2 - 0.204), 1.6, 0.041, 0.028, 2.18, 0.01, gold, 'steel')
      }
      box(0, 0.46, -0.024, d - 0.32, 0.12, 0.091, navy)
      box(0, 2.71, -0.024, d - 0.32, 0.09, 0.091, navy)
      box(0, 2.69, 0.023, d - 0.44, 0.026, 0.023, light, 'far')
    })
    local(x, 0, z + (a * d) / 2, a === 1 ? 0 : pi, () => {
      box(0, 1.56, -0.02, w - 0.56, 2.42, 0.055, navy)
      for (let i = -5; i <= 5; i++) box(i * 0.15, 1.56, 0.025, 0.076, 2.23, 0.074, teak, 'oak')
      box(0, 1.73, 0.104, 1.53, 0.72, 0.096, navy)
      k.label(0, 1.73, 0.16, 1.32, 0.27, 'ATRIUM', light)
    })
  }
}
function counter(k, b, display) {
  const { x, y, z, w, h, d, material: m } = b,
    { box, local, add } = k
  local(x, y, z, z < 0 ? pi : 0, () => {
    const bar = ['skyBar', 'teaBar'].includes(m)
    const garden = m === 'garden'
    const seat = m === 'lounger'
    const console = m === 'helm' || m === 'plotter'
    form(k, 0, 0, 0, w, 0.113, d, 0.08, ink)
    form(
      k,
      0,
      0.111,
      0,
      w - 0.046,
      h - 0.267,
      d - 0.036,
      0.095,
      console ? navy : teak,
      console ? 'grain' : 'oak',
    )
    form(k, 0, h - 0.156, 0, w, 0.156, d, 0.13, seat ? 0x5a999c : pearl)
    for (const s of sides) {
      box(0, h - 0.211, s * (d / 2 - 0.014), w - 0.147, 0.031, 0.032, light, 'far')
      box(s * (w / 2 - 0.014), h - 0.211, 0, 0.032, 0.031, d - 0.147, light, 'far')
    }
    if (seat) {
      for (let i = -1; i < 2; i++) {
        box(-0.288, h + 0.009, i * 1.147, 0.242, 0.24, 1.097, i ? pearl : navy, 'grain', 0, 0, 0.2)
      }
      return
    }
    if (console) {
      if (m === 'plotter') display('chart', 0, h + 0.003, 0, w - 0.23, d - 0.21, 0, -half)
      else {
        for (const s of [-1, 0, 1]) {
          box(s * 1.055, h - 0.004, 0, 0.996, 0.107, 0.79, ink)
          display(s ? 'radar' : 'chart', s * 1.055, h + 0.053, 0, 0.936, 0.612, 0, -half)
          for (let j = -2; j <= 2; j++)
            box(
              s * 1.055 + j * 0.143,
              h + 0.037,
              0.381,
              0.081,
              0.032,
              0.078,
              j === 2 ? light : steel,
            )
        }
      }
      return
    }
    if (garden) {
      box(0, h + 0.005, 0, w - 0.21, 0.014, d - 0.21, 0x3c2c21)
      const rand = seeded(242)
      const leaf = new T.OctahedronGeometry(1)
      for (let i = 0; i < 42; i++) {
        const a = (rand() - 0.5) * (w - 0.37),
          v = (rand() - 0.5) * (d - 0.37)
        add(
          leaf,
          a,
          h + 0.05 + rand() * 0.074,
          v,
          0.069,
          0.1 + rand() * 0.188,
          0.126,
          i % 4 === 0 ? 0x92a550 : 0x235749,
          'grain',
          rand() * pi,
          rand() * 1.12,
          0.91 - rand() * 1.82,
        )
      }
      return
    }
    if (bar) {
      for (let i = -1; i <= 1; i++) {
        add(disk, 0.16 * i, h + 0.048, 0, 0.053, 0.096, 0.053, i === 0 ? gold : 0x277c87, 'steel')
      }
      for (const a of sides) box(a * (w / 2 - 0.24), h + 0.012, 0, 0.32, 0.024, 0.52, navy)
    } else {
      for (let i = -2; i <= 2; i++) {
        add(
          disk,
          i * 0.28,
          h + 0.067,
          -0.27,
          0.085,
          0.26,
          0.085,
          i === 0 ? 0x308384 : pearl,
          'grain',
          0,
          half,
        )
      }
    }
  })
}
function staterooms(k, display) {
  const { box, local, label, pipe, add } = k
  for (const s of sides) {
    const aft = s === 1
    local(0, 0, 0, aft ? 0 : pi, () => {
      const plaque = (x, y, z, text, w) => {
        box(x, y, z, w + 0.32, 0.55, 0.091, navy)
        label(x, y, z + 0.051, w, 0.315, text, light)
        for (const t of sides)
          box(x, y + t * 0.262, z + 0.052, w + 0.31, 0.022, 0.022, gold, 'steel')
      }
      plaque(-3.14, 2.886, 17.342, aft ? 'SPA' : 'CHARTS', aft ? 0.98 : 1.57)
      plaque(3.5, 2.886, 17.342, 'STAIRS', 1.49)
      entrances(k, aft, plaque, display)
      for (const u of [-4.18, -2.1, 2.5, 4.5]) {
        box(u, 1.26, 17.311, 0.05, 2.52, 0.046, gold, 'steel')
        box(u, 1.21, 17.352, 0.041, 1.79, 0.046, light, 'far')
      }
      local(-4.85, 0, 15.45, -half, () => plaque(0, 2.88, 0.025, aft ? 'SPA' : 'CHARTS', 1.33))
      local(0, 0, 10.18, pi, () =>
        plaque(-stateroomExit, 2.88, 0.025, aft ? 'SPA' : 'CHARTS', 1.53),
      )
      local(0, 0, 4.05, 0, () => plaque(0.09, 5.114, 0.035, 'SKY LOUNGE', 1.91))
      // A recessed wall print, brighter than its walnut surround.
      local(2.26, 1.62, 13.8, -half, () => {
        box(0, 0, 0.072, 3.48, 1.88, 0.052, ink)
        display(aft ? 'solar' : 'chart', 0, 0, 0.109, 3.28, 1.68)
      })
      for (const x of [2.626, 4.476]) {
        pipe([x, 1.08, 16.65], [x, 4.425, 11.37], 0.04, gold, 'steel')
        for (let i = 0; i < 5; i++) {
          const z = 16.56 - i * 1.28
          pipe([x, 0.136 + i * 0.82, z], [x, 1.131 + i * 0.813, z], 0.026, steel, 'steel')
        }
      }
      // Wainscot accents on both sides of the lower thresholds.
      for (const z of [10.55, 16.81]) box(-1.18, 0.009, z, 6.76, 0.018, 0.047, gold, 'steel')
      for (const x of [-4.28, 1.89]) box(x, 0.01, 13.62, 0.051, 0.02, 6.45, navy)
      for (const x of [1.89, 4.29]) box(x, 3.533, 7.09, 0.056, 0.018, 5.92, navy)
      for (let i = 0; i < 5; i++) {
        const z = 4.37 + i * 1.36
        box(4.76, 3.63, z, 0.226, 0.171, 0.065, gold, 'steel')
      }
      if (!aft) {
        for (const a of [-1, 1]) {
          add(disk, a * 2.44, 6.95, 13.76, 0.542, 0.412, 0.542, ink)
          add(globe, a * 2.44, 7.51, 13.76, 0.643, 0.779, 0.643, pearl)
          pipe([a * 1.65, 6.75, 13], [a * 1.65, 9.5, 12.494], 0.034, steel, 'steel')
        }
        local(-1.326, 5.06, 16.99, pi, () => {
          box(0, 0, 0, 3.93, 1.73, 0.149, ink)
          display('radar', 0, 0, 0.078, 3.75, 1.56)
        })
      } else {
        for (const x of [-3.89, 1.61])
          pipe([x, 6.21, 15.82], [x, 6.21, 12.24], 0.033, gold, 'steel')
        local(-0.34, 3.938, 10.18, pi, () => plaque(0, 0, 0.04, 'SUN BAR', 1.76))
      }
    })
  }
  // Suspended brass orrery above the two-storey atrium. Keep the
  // aperture clear down to the armor and the ring clear of head height.
  for (let i = 0; i < 3; i++) {
    const r = 1.317 - i * 0.31
    add(ring, 0, 6.11 - i * 0.124, 0, r, r, r, gold, 'steel', i * 0.78, half + 0.23 - i * 0.17)
    const x = r * Math.cos(i * 2.71),
      z = r * Math.sin(i * 2.71)
    pipe([x, 6.54, z], [x, 5.926, z], 0.011, gold)
    add(globe, x, 5.9, z, 0.111, 0.111, 0.111, light, 'far')
  }
  pipe([0, 6.52, 0], [0, 5.99, 0], 0.031, gold)
  add(globe, 0, 5.951, 0, 0.315, 0.315, 0.315, light, 'far')
}

// Looking up from the pool reveals the next pair of handholds. The
// sheltered bridge uses one tall ladder next to a brass compass instead.
function entrances(k, aft, plaque, display) {
  const { add, box, pipe, local, label } = k
  if (aft) {
    box(0, 3.971, 17.345, 0.93, 0.694, 0.072, teak, 'oak')
    display('solar', 0, 3.971, 17.388, 0.836, 0.574)
    plaque(-1.286, 6.366, 16.304, 'SUN BAR', 2.61)
    for (const x of [-1.19, 1.19]) {
      box(x, 3.532, 16.694, 0.978, 0.019, 0.58, navy)
      for (const s of sides)
        box(x + s * 0.167, 3.548, 16.7, 0.397, 0.012, 0.066, pearl, 'grain', -s * 0.49)
    }
    // A scalloped teak grille lights the pool between the two ladders.
    for (let j = -4; j <= 4; j++) {
      const h = 0.75 - 0.016 * j * j
      box(0.127 * j, 2.54, 17.337, 0.086, h, 0.083, teak, 'oak')
      box(0.127 * j, 2.54, 17.384, 0.026, h * 0.71, 0.014, light, 'far')
    }
  } else {
    plaque(1.65, 6.222, 17.342, 'BRIDGE', 1.22)
    for (const s of sides) {
      const x = 1.65 + 0.676 * s
      box(x, 4.743, 17.343, 0.116, 2.49, 0.104, pearl)
      box(x, 4.743, 17.4, 0.052, 2.31, 0.022, light, 'far')
    }
    // Frosted blue glass, alternating long and short points and a polished
    // centre pin make the compass readable even with colour removed.
    local(-0.557, 1.737, 17.359, 0, () => {
      add(disk, 0, 0, 0, 1.011, 0.091, 1.011, ink, 'grain', 0, half)
      add(disk, 0, 0, 0.055, 0.913, 0.026, 0.913, 0x174253, 'grain', 0, half)
      for (const r of [0.796, 0.961]) add(ring, 0, 0, 0.079, r, r, 1.28, gold, 'steel')
      for (let i = 0; i < 24; i++) {
        const a = (pi * i) / 12
        const x = Math.sin(a),
          y = Math.cos(a)
        box(
          0.853 * x,
          0.853 * y,
          0.073,
          0.031,
          i % 3 ? 0.074 : 0.134,
          0.017,
          pearl,
          'grain',
          0,
          0,
          -a,
        )
        if (i % 3 === 0) {
          const len = i % 6 ? 0.458 : 0.667
          for (const s of sides) {
            const dx = x * len + s * 0.117 * y,
              dy = y * len - s * 0.117 * x
            box(
              dx * 0.5,
              dy * 0.5,
              0.081,
              0.062,
              len,
              0.024,
              s === 1 ? light : gold,
              'grain',
              0,
              0,
              -a + s * 0.143,
            )
          }
        }
      }
      add(disk, 0, 0, 0.106, 0.159, 0.101, 0.159, gold, 'steel', 0, half)
      add(disk, 0, 0, 0.165, 0.114, 0.029, 0.114, navy, 'grain', 0, half)
    })
    // Triple brow above the forward bridge. Small downlights make the
    // open hatch stand out from the reflective panels beside it.
    for (const y of [4.731, 5.773]) {
      for (const [x, w] of [
        [-1.935, 5.73],
        [3.58, 2.48],
      ])
        box(x, y, 17.342, w, 0.043, 0.039, gold, 'steel')
    }
    for (const x of [-4.58, -3, -1, 0.51, 2.7, 4.59])
      box(x, 6.193, 17.348, 0.215, 0.062, 0.041, light, 'far')
  }
  // Sweep the gold trim around the corners of both entrances. These
  // curves sit on existing solid walls, clear of each open passage.
  for (const s of sides) {
    const x = 4.73 * s
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(x, 0.2, 17.365),
      new T.Vector3(x, 2.49, 17.365),
      new T.Vector3(x - 0.15 * s, 3.047, 17.365),
      new T.Vector3(x - 0.69 * s, 3.187, 17.365),
      new T.Vector3(x - 2.34 * s, 3.187, 17.365),
    ])
    add(new T.TubeGeometry(curve, 17, 0.087, 7, false), 0, 0, 0, 1, 1, 1, gold, 'steel')
    for (let i = 0; i < 4; i++)
      pipe(
        [x - 0.088, 0.617 + i * 0.164, 17.459],
        [x + 0.088, 0.617 + i * 0.164, 17.459],
        0.031,
        navy,
      )
    // Guide the wide route around the outside of the suites. The two
    // side passages stay clear for a running player or a team push.
    local(s * 5.974, 0, 19.408, s * -0.264, () => {
      for (const a of sides) {
        box(0.829 * a, 0.006, 0, 0.071, 0.01, 2.91, navy)
        box(0.76 * a, 0.006, 0, 0.034, 0.01, 2.91, gold, 'steel')
        for (const z of [-0.77, -1.17])
          box(0.233 * a, 0.009, z, 0.559, 0.012, 0.116, navy, 'grain', -0.47 * a)
      }
      label(0, 0.017, 0.02, 1.438, 0.52, s === (aft ? 1 : -1) ? 'TEA' : 'GARDEN', navy, 0, -half)
    })
  }
}

export function solsticeScenery(k, map, scene, clock = { value: 0 }) {
  const glass = glazing(scene),
    screens = printAtlas(k, { chart, solar, shoal, radar, plant: plantDisplay })
  hull(k, scene, map)
  rails(k)
  engineScenery(k, map, screens.display)
  for (const b of map.boxes) {
    if (b.lower) continue
    switch (b.material) {
      case 'railing':
        break
      case 'pale':
      case 'vent':
      case 'bar':
        seating(k, b)
        break
      case 'pool':
        spa(k, b, clock)
        break
      case 'bulkhead':
      case 'smoke':
      case 'slats':
        partition(k, glass, b)
        break
      case 'aquarium':
        aquarium(k, b, screens.display)
        break
      case 'skyBar':
      case 'teaBar':
      case 'plotter':
      case 'spaDesk':
      case 'garden':
      case 'lounger':
      case 'helm':
        counter(k, b, screens.display)
        break
      default:
        terrace(k, b)
    }
  }
  staterooms(k, screens.display)
  details(k)
  schools(scene, map, clock)
  compass(k)
  arches(k)
  shipLadders(k, map)
  glass.finish()
  screens.finish()
}

// Small fixtures are pressed against solid faces or kept on counters.
// Doorways and the clear part of every firing window remain empty.
function details(k) {
  const { box, add, local, pipe, label } = k
  const brassRing = new T.TorusGeometry(1, 0.074, 6, 26)
  const vase = new T.CylinderGeometry(0.66, 1, 1, 10)
  const dial = new T.CylinderGeometry(1, 1, 1, 12)
  const bottle = (x, y, z, c) => {
    add(dial, x, y + 0.091, z, 0.044, 0.182, 0.044, c)
    add(vase, x, y + 0.201, z, 0.043, 0.038, 0.043, c)
    add(dial, x, y + 0.249, z, 0.022, 0.063, 0.022, c)
    add(dial, x, y + 0.283, z, 0.024, 0.019, 0.024, gold)
    add(dial, x, y + 0.095, z, 0.045, 0.069, 0.045, pearl)
  }
  // Bright callouts and a pair of curved stays tie the central arch to
  // the ends, without a second obstructing barrier on either crossing.
  for (const s of sides) {
    local(0, 0, 0, s === 1 ? 0 : pi, () => {
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(4.5, 6.73, 3.85),
        new T.Vector3(4.767, 6.66, 5.58),
        new T.Vector3(4.773, 6.01, 7.81),
        new T.Vector3(4.773, 4.08, 10.67),
      ])
      add(new T.TubeGeometry(curve, 23, 0.111, 7, false), 0, 0, 0, 1, 1, 1, pearl)
      for (let j = 0; j < 4; j++) {
        const pt = curve.getPoint(0.32 + 0.119 * j)
        pipe([pt.x, pt.y, pt.z], [pt.x, 4.01, pt.z], 0.026, steel, 'steel')
      }
      for (const u of [-3.13, 3.54]) {
        box(u, 0.013, 18.18, 1.47, 0.017, 1.23, navy)
        for (const a of sides)
          box(u + a * 0.226, 0.026, 18.1, 0.532, 0.012, 0.093, gold, 'grain', -0.48 * a)
        for (const a of sides)
          box(u + a * 0.226, 0.026, 18.38, 0.532, 0.012, 0.093, pearl, 'grain', -0.48 * a)
      }
      local(-4.57, 1.21, 13.75, half, () => {
        box(0, 0, 0, 1, 0.93, 0.077, ink)
        if (s > 0) {
          for (let j = 0; j < 3; j++) {
            const y = -0.403 + j * 0.291
            box(0, y, 0.038, 1.012, 0.031, 0.178, teak, 'oak')
            for (let i = -2; i <= 2; i++) {
              const x = 0.173 * i
              add(
                dial,
                x,
                y + 0.104,
                0.072,
                0.073,
                0.152,
                0.073,
                i === 0 ? 0x6cadb0 : pearl,
                'grain',
                0,
                half,
              )
              add(
                dial,
                x,
                y + 0.104,
                0.15,
                0.048,
                0.011,
                0.048,
                i === 0 ? 0x46757b : 0xdcc8ac,
                'grain',
                0,
                half,
              )
            }
          }
        } else {
          for (let j = 0; j < 2; j++) {
            const y = -0.41 + j * 0.431
            box(0, y, 0.061, 1.012, 0.032, 0.163, teak, 'oak')
            for (let i = -5; i <= 5; i++) {
              const x = 0.082 * i
              box(
                x,
                y + 0.193,
                0.071,
                0.074,
                0.339 - 0.058 * Math.sin(i * 2),
                0.138,
                [0x224e6b, 0x8c4030, pearl][(i + 5) % 3],
              )
              box(x, y + 0.137, 0.14, 0.069, 0.023, 0.014, gold)
            }
          }
        }
      })
    })
  }
  // A brass wheel, engine telegraphs, dials and a hand microphone.
  local(0.8, 4.62, -14.06, 0, () => {
    add(brassRing, 0, 0, 0, 0.274, 0.274, 0.275, gold, 'steel')
    for (let i = 0; i < 4; i++)
      box(0, 0, 0.006, 0.697, 0.032, 0.04, teak, 'oak', 0, 0, (i * pi) / 4)
    add(disk, 0, 0, 0.016, 0.067, 0.074, 0.067, steel, 'steel', 0, half)
    for (const a of sides) {
      add(dial, a * 1.37, 0.227, -0.824, 0.095, 0.134, 0.095, gold, 'steel')
      pipe([a * 1.37, 0.248, -0.821], [a * 1.37, 0.442, -0.707], 0.021, ink)
      add(dial, a * 1.37, 0.451, -0.705, 0.048, 0.113, 0.049, teak, 'oak', 0, 0, half)
      for (let j = 0; j < 4; j++)
        box(
          a * (0.48 + j * 0.126),
          0.184,
          -0.24,
          0.066,
          0.037,
          0.092,
          j === 2 ? 0xd52a1f : 0x23495d,
        )
    }
    box(1.37, 0.221, -0.424, 0.163, 0.074, 0.24, ink)
    for (let j = 0; j < 5; j++) box(1.37, 0.265, -0.48 + 0.027 * j, 0.1, 0.012, 0.009, steel)
  })
  // A brass ruler, sounding compass and rolled chart in the forward room.
  local(1.23, 1.08, -13.64, pi, () => {
    box(0.13, 0.011, 0.14, 1.23, 0.017, 0.074, gold, 'steel', 0.23)
    add(dial, 0.796, 0.027, 0.169, 0.132, 0.048, 0.132, ink)
    add(brassRing, 0.796, 0.049, 0.169, 0.109, 0.109, 0.129, gold, 'steel', 0, half)
    box(0.796, 0.055, 0.169, 0.17, 0.016, 0.024, 0xcf4728, 'grain', -0.62)
    add(dial, -0.16, 0.048, -0.45, 0.045, 1.39, 0.045, pearl, 'grain', 0, 0, half)
    for (const a of sides)
      add(dial, -0.16 + a * 0.481, 0.048, -0.45, 0.046, 0.044, 0.046, navy, 'grain', 0, 0, half)
  })
  // The spa desk has neatly wrapped towels, bottles and a brass tray.
  box(-1.4, 1.099, 13.931, 1.26, 0.032, 0.292, gold, 'steel')
  for (const i of [-1, 0, 1]) bottle(-1.54 + i * 0.224, 1.115, 13.91, i === 0 ? 0x995f30 : 0x1a656c)
  for (let i = 0; i < 3; i++)
    box(-0.449, 1.104 + i * 0.064, 13.71, 0.34, 0.059, 0.475, i === 1 ? 0x4a958e : pearl)
  // Backbar on the narrow side of the tea pavilion.
  local(11.04, 0, 2.14, -half, () => {
    for (let j = 0; j < 3; j++) {
      const y = 0.95 + 0.45 * j
      box(0, y, 0.103, 2.59, 0.059, 0.198, navy)
      box(0, y - 0.021, 0.204, 2.57, 0.024, 0.014, light, 'far')
      for (let i = -4; i <= 4; i++)
        bottle(0.251 * i, y + 0.033, 0.137, [0x418177, 0xb15a36, navy, 0x7a2540][(i + 4 + j) % 4])
    }
    box(0, 2.51, 0.074, 2.28, 0.44, 0.083, navy)
    label(0, 2.51, 0.121, 1.68, 0.248, 'TEA  DECK', light)
  })
  for (const [x, y, z] of [
    [-0.825, 4.59, 14.915],
    [8.505, 1.08, 3.145],
  ]) {
    local(x, y, z, 0, () => {
      for (const i of [-1, 1]) {
        bottle(i * 0.62, 0.031, 0.074, i === 1 ? 0x587d57 : 0x662733)
        add(dial, i * 0.381, 0.047, 0.133, 0.081, 0.027, 0.081, steel, 'steel')
        add(dial, i * 0.381, 0.101, 0.133, 0.052, 0.095, 0.052, white)
        add(dial, i * 0.381, 0.151, 0.133, 0.039, 0.008, 0.039, 0x532718)
      }
    })
  }
  // A sculptural shell encloses the quieter garden side of the ship.
  // Hand-cut curved vanes start and end on the two planted pedestals.
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * 0.18
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(-9.67 + u, 1.18, -1.51),
      new T.Vector3(-10.13 + u, 2.94, -1.42),
      new T.Vector3(-9.39 + u, 3.52 + u * 0.38, 0.04),
      new T.Vector3(-8.64 + u, 2.92, 1.24),
      new T.Vector3(-8.23 + u, 1.08, 1.36),
    ])
    add(new T.TubeGeometry(curve, 21, 0.065, 6, false), 0, 0, 0, 1, 1, 1, i === 2 ? gold : pearl)
  }
  local(9.37, 3.536, 0.18, half, () => {
    for (let i = 0; i < 3; i++)
      for (const a of sides) {
        box(
          a * 0.244,
          0.006,
          0.309 * i,
          0.572,
          0.015,
          0.116,
          i === 0 ? pearl : navy,
          'grain',
          -0.473 * a,
        )
      }
  })
  local(8.176, 0, -2.43, pi, () => {
    box(0, 3.38, 0.03, 1.43, 0.259, 0.079, navy)
    label(0, 3.38, 0.074, 1.22, 0.176, 'TEA  DECK', light)
  })
}
