import * as T from './three.js'

const spin = Math.PI * 2
const carbon = 0x252729,
  iron = 0x4b4740,
  silver = 0xa19b89,
  yellow = 0xf1b542,
  white = 0xfceccc
const light = new T.Color(3.47, 2.26, 0.93)

// The trailing and leading edges have different pitches. A folded face
// catches light as the exchanger turns, even behind the fixed fan guard.
function impeller() {
  const geo = new T.BufferGeometry()
  const vertices = [],
    colors = [],
    tri = []
  for (let n = 0; n < 7; n++) {
    const a = (spin * n) / 7
    const vertex = (r, q, z, c) => {
      vertices.push(r * Math.cos(a + q), r * Math.sin(a + q), z)
      colors.push(...new T.Color(c).toArray())
    }
    const root = vertices.length / 3
    vertex(0.096, -0.29, -0.01, iron)
    vertex(0.32, -0.42, -0.014, silver)
    vertex(0.809, -0.158, -0.021, silver)
    vertex(0.831, 0.088, 0.005, white)
    vertex(0.752, 0.29, 0.018, silver)
    vertex(0.4, 0.184, 0.017, iron)
    vertex(0.12, 0.281, 0.01, carbon)
    vertex(0.502, -0.063, 0.025, silver)
    for (let j = 0; j < 7; j++) tri.push(root + 7, root + j, root + ((j + 1) % 7))
  }
  geo.setIndex(tri)
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.25,
      side: T.DoubleSide,
    }),
  )
}

export function exchangers({ box, pipe, add, local, label, group }, map) {
  const motor = impeller(),
    rotors = []
  const rim = new T.TorusGeometry(1, 0.014, 4, 28)
  const hub = new T.CylinderGeometry(1, 1, 1, 20)
  for (const unit of map.structures) {
    if (unit.detail !== 'exchanger') continue
    const s = Math.sign(unit.z)
    const name = s > 0 ? 'HX 01' : 'HX 02'
    const corner = s > 0 ? 0x31726e : 0xad5427
    const w = unit.w / 2,
      f = unit.d / 2
    const turn = s > 0 ? 0 : Math.PI
    const y = unit.y + 1.62
    local(unit.x, y, unit.z, turn, () => {
      const disk = (x, r, z, d, c) => add(hub, x, 0, f + z, r, d, r, c, 'steel', 0, Math.PI / 2)
      // The two fans flank the ladder. Recess their faces inside a
      // shallow safety grille so the rung path is clear to the top.
      for (const sign of [-1, 1]) {
        const x = sign * 1.345
        disk(x, 0.962, 0.023, 0.04, carbon)
        disk(x, 0.921, 0.05, 0.032, corner)
        disk(x, 0.869, 0.074, 0.022, 0x161b1d)
        disk(x, 0.174, 0.139, 0.153, iron)
        disk(x, 0.122, 0.214, 0.037, yellow)
        disk(x, 0.073, 0.235, 0.014, carbon)
        const fan = motor.clone()
        fan.name = 'Exchanger ' + s + ' / ' + sign
        fan.rotation.order = 'YXZ'
        fan.rotation.y = turn
        fan.position.set(unit.x + s * x, y, unit.z + s * (f + 0.118))
        group.add(fan)
        rotors.push(fan)
        for (const r of [0.347, 0.575, 0.746, 0.872])
          add(rim, x, 0, f + 0.17, r, r, r, carbon, 'steel')
        add(rim, x, 0, f + 0.17, 0.922, 0.922, 1.63, yellow, 'steel')
        for (let j = 0; j < 8; j++) {
          const angle = (spin * j) / 8
          const at = (r) => [x + r * Math.cos(angle), r * Math.sin(angle), f + 0.174]
          pipe(at(0.157), at(0.927), 0.012, iron, 'steel')
          const bolt = at(0.929)
          pipe(bolt, [bolt[0], bolt[1], bolt[2] + 0.029], 0.032, silver, 'steel')
        }
        box(x, -1.204, f + 0.042, 1.851, 0.183, 0.075, iron, 'steel')
        for (let j = 0; j < 12; j++)
          box(
            x + (j - 5.5) * 0.145,
            -1.203,
            f + 0.087,
            0.069,
            0.143,
            0.022,
            yellow,
            'steel',
            0,
            0,
            0.38,
          )
        // Coolant runs up the short ends. Keep the aisle and the
        // foot of the ladder open instead of filling in the yard below.
        for (const [j, tint] of [
          [-1, yellow],
          [1, silver],
        ]) {
          const a = sign * (w + 0.072),
            z = 0.438 * j
          pipe([a, -1.439, z], [a, 1.211, z], 0.061, tint, 'steel')
          for (const h of [-1.439, 1.211]) {
            pipe([a, h, z], [a - sign * 0.118, h, z], 0.067, tint, 'steel')
            pipe([a, h - 0.077, z], [a, h + 0.077, z], 0.091, iron, 'steel')
          }
        }
        box(sign * (w + 0.034), 0.04, 0, 0.072, 0.466, 0.721, carbon, 'steel')
        label(sign * (w + 0.076), 0.04, 0, 0.608, 0.34, name, white, (sign * Math.PI) / 2)
        // Louver banks on the yard-facing return.
        box(x, 0, -f - 0.038, 2.234, 1.961, 0.05, iron, 'steel')
        for (let j = 0; j < 11; j++)
          box(
            x,
            (j - 5) * 0.158,
            -f - 0.087,
            2.13,
            0.107,
            0.106,
            j % 3 === 0 ? corner : silver,
            'steel',
            0,
            -0.27,
          )
        for (const dx of [-0.914, 0, 0.914])
          box(x + dx, 0, -f - 0.145, 0.055, 1.957, 0.073, iron, 'steel')
        box(sign * 2.59, 0, 0, 0.184, 2.91, unit.d + 0.106, carbon, 'steel')
        box(sign * 2.59, 0.761, f + 0.107, 0.17, 0.34, 0.047, light, 'far')
      }
      box(0.1, -1.579, 0.811, 4.711, 0.136, 0.192, iron, 'steel')
      box(-0.83, -1.667, 0.782, 1.278, 0.039, 0.104, light, 'far')
      label(-0.356, 0, -f - 0.196, 1.76, 0.628, name, white, Math.PI)
    })
  }
  return (seconds) => {
    for (let i = 0; i < rotors.length; i++)
      rotors[i].rotation.z = i * 1.138 + (i % 2 ? -1 : 1) * seconds * (1.1 + i * 0.034)
  }
}
