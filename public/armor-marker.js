import * as T from './three.js'
import { canvas, texture } from './land-surface.js'
import { shield, chevron } from './vitals.js'

// Centimetre profiles. Build the mirrored plates into one vertex-colored mesh.
function vest() {
  const positions = [],
    normals = [],
    colors = []
  function plate(hex, outline, depth, z = 0, bevel = 0.6) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
    const geometry = new T.ExtrudeGeometry(shape, {
      depth,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    })
    geometry.translate(0, 0, z - depth / 2)
    const color = new T.Color(hex)
    for (let side = 0; side < (z ? 2 : 1); side++) {
      if (side) geometry.rotateY(Math.PI)
      const { position, normal } = geometry.attributes
      positions.push(...position.array)
      normals.push(...normal.array)
      for (let i = 0; i < position.count; i++) colors.push(color.r, color.g, color.b)
    }
  }
  const ink = 0x112637,
    blue = 0x067b9b,
    ice = 0x69efff
  plate(
    ink,
    [
      [-22, -24],
      [-25, -20],
      [-25, 3],
      [-19, 10],
      [-19, 25],
      [-10, 28],
      [-7, 20],
      [0, 17],
      [7, 20],
      [10, 28],
      [19, 25],
      [19, 10],
      [25, 3],
      [25, -20],
      [22, -24],
    ],
    19,
    0,
    1.2,
  )
  for (const x of [-14, 14]) {
    plate(
      blue,
      [
        [x - 4, 9],
        [x - 4, 25],
        [x + 4, 25],
        [x + 4, 9],
      ],
      21,
    )
    plate(
      ice,
      [
        [x - 4, 17],
        [x - 4, 20],
        [x + 4, 20],
        [x + 4, 17],
      ],
      22.5,
    )
  }
  plate(
    0x334c61,
    [
      [-26, -17],
      [-26, -7],
      [26, -7],
      [26, -17],
    ],
    22,
  )
  // Wrap the light strip around the flanks so a side-on vest still reads.
  plate(
    ice,
    [
      [-27, -13],
      [-27, -10],
      [27, -10],
      [27, -13],
    ],
    23,
    0,
    0.25,
  )
  plate(
    blue,
    [
      [-18, -19],
      [-18, 4],
      [-12, 13],
      [12, 13],
      [18, 4],
      [18, -19],
      [12, -23],
      [-12, -23],
    ],
    3,
    12,
  )
  plate(
    0x203c51,
    [
      [-15, -5],
      [-15, 4],
      [-11, 10],
      [11, 10],
      [15, 4],
      [15, -5],
      [0, -10],
    ],
    2,
    14,
  )
  plate(
    ice,
    [
      [-10, 6],
      [0, 2],
      [10, 6],
      [10, 0],
      [0, -5],
      [-10, 0],
    ],
    1,
    15.5,
    0.25,
  )
  for (const x of [-9, 0, 9]) {
    plate(
      ink,
      [
        [x - 3.7, -20],
        [x - 3.7, -11],
        [x + 3.7, -11],
        [x + 3.7, -20],
      ],
      3,
      14,
    )
    plate(
      0x58cce3,
      [
        [x - 3, -14],
        [x - 3, -12],
        [x + 3, -12],
        [x + 3, -14],
      ],
      1,
      16,
      0.2,
    )
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  mesh.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh.scale(0.01, 0.01, 0.01)
  return new T.Mesh(mesh, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }))
}

function badge() {
  const c = canvas(192)
  c.scale(6, 6)
  c.translate(4, 4)
  const outline = new Path2D(shield)
  c.lineJoin = 'round'
  c.strokeStyle = '#071f32'
  c.lineWidth = 4
  c.stroke(outline)
  c.fillStyle = '#68ebff'
  c.fill(outline)
  c.strokeStyle = '#eeffff'
  c.lineWidth = 1.3
  c.stroke(outline)
  c.fillStyle = '#0a283a'
  c.fill(new Path2D(chevron))
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: texture(c), depthWrite: false }))
  sprite.scale.setScalar(0.46)
  return sprite
}

function halo() {
  const c = canvas(512)
  c.translate(256, 256)
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 256)
  glow.addColorStop(0, '#001929ba')
  glow.addColorStop(0.45, '#00557260')
  glow.addColorStop(0.73, '#05dcffac')
  glow.addColorStop(0.81, '#00b4e6ec')
  glow.addColorStop(1, '#00c3ff00')
  c.fillStyle = glow
  c.fillRect(-256, -256, 512, 512)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    c.beginPath()
    c.arc(0, 0, 205, 0.12, Math.PI / 2 - 0.12)
    c.strokeStyle = '#004460'
    c.lineWidth = 21
    c.stroke()
    c.strokeStyle = '#cfffff'
    c.lineWidth = 11
    c.stroke()
    c.beginPath()
    c.moveTo(170, 0)
    c.lineTo(216, -20)
    c.lineTo(216, 20)
    c.fillStyle = 'white'
    c.fill()
  }
  const ring = new T.Mesh(
    new T.PlaneGeometry(1.5, 1.5),
    new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.018
  return ring
}

export function armorMarker(scene) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const pickup = new T.Group()
  const body = vest(),
    icon = badge()
  pickup.add(halo(), body, icon)
  pickup.visible = false
  scene.add(pickup)
  return (spot, now) => {
    pickup.visible = !!spot
    if (!spot) return
    pickup.position.set(spot.x, spot.y, spot.z)
    const time = reduced.matches ? 0 : now * 0.001
    body.rotation.y = 0.66 + time * 0.75
    body.position.y = 0.51 + 0.045 * Math.sin(time * 2.6)
    icon.position.y = body.position.y + 0.56
  }
}
