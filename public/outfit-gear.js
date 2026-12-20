import * as T from './three.js'

// A single metal/cloth palette drives the shells, jacket, glove gussets and
// set dressing. The unpainted look uses the rig's own baked textures.
export const dyes = {
  //             dark       shell     trim      glass
  Standard: [0x29353c, 0x667375, 0xe49248, 0x7ec8d8],
  Marine: [0x103644, 0x238992, 0xf2833b, 0x6bf2f6],
  Glacier: [0x32516a, 0xc3dbe4, 0x2998be, 0x72c6ff],
  Canyon: [0x5e3124, 0xc16638, 0xffcd81, 0xff8249],
  Violet: [0x352743, 0x7d5ea5, 0xfab6dc, 0xf769a1],
  Forest: [0x243832, 0x728651, 0xd7c359, 0xd0f287],
  Graphite: [0x1d242d, 0x485362, 0xd0d8d8, 0xff4154],
  Rally: [0x421d29, 0xc1393f, 0xf2d796, 0xffac41],
  Abyss: [0x162839, 0x375579, 0x26d9b7, 0x34ffda],
}

// Millimetres in the rig's unposed torso space. One indexed draw per module,
// including trim, hoses, hinges and lenses. Geometry is shared across players.
const seal = 0,
  deep = 1,
  shell = 2,
  trim = 3,
  ivory = 4,
  steel = 5,
  glass = 6,
  web = 7
const sides = [-1, 1]
const half = Math.PI / 2

function builder() {
  const positions = [],
    normals = [],
    finishes = [],
    indices = []
  function add(g, tone, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx) g.rotateX(rx)
    if (ry) g.rotateY(ry)
    if (rz) g.rotateZ(rz)
    const start = positions.length / 3
    const p = g.attributes.position,
      n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z)
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      finishes.push(tone)
    }
    for (let i = 0; i < (g.index?.count ?? p.count); i++)
      indices.push(start + (g.index ? g.index.getX(i) : i))
  }
  function box(tone, x, y, z, w, h, d, ...angles) {
    add(new T.BoxGeometry(w, h, d), tone, x, y, z, ...angles)
  }
  function oval(tone, x, y, z, w, h, d, ...angles) {
    add(new T.SphereGeometry(1, 22, 14).scale(w, h, d), tone, x, y, z, ...angles)
  }
  function disk(tone, x, y, z, r, thick, yaw = 0, ratio = 1, segments = 20) {
    add(new T.CylinderGeometry(r, r, thick, segments).scale(1, 1, ratio), tone, x, y, z, -half, yaw)
  }
  function ellipse(tone, x, y, z, w, d, h, slope = 1, pitch = 0) {
    add(new T.CylinderGeometry(w * slope, w, h, 24).scale(1, 1, d / w), tone, x, y, z, pitch)
  }
  function cord(tone, r, path) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(curve, Math.max(8, path.length * 3), r, 7), tone)
  }
  // A patch sampled in its own garment coordinates. Adjacent samples
  // share normals, including the seam of closed cuffs and shoulder caps.
  function patch(tone, cols, rows, point, closed = false) {
    const points = [],
      triangles = []
    const stride = closed ? cols : cols + 1
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        points.push(...point(i / cols, j / rows, j))
        if (!j || i === cols) continue
        const a = j * stride + i,
          b = j * stride + ((i + 1) % stride)
        triangles.push(a - stride, a, b, a - stride, b, b - stride)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setIndex(triangles)
    g.computeVertexNormals()
    add(g, tone)
  }
  function strap(x, yz, stripe) {
    const curve = new T.CatmullRomCurve3(yz.map(([y, z]) => new T.Vector3(0, y, z)))
    // A padded strap with a flat face, bound edges and a contrasting tape.
    // Offset along the curve normal so trim also hugs the shoulder crest.
    const steps = yz.length * 3
    const frame = Array.from({ length: steps + 1 }, (_, j) => {
      const t = j / steps
      const { y, z } = curve.getPoint(t)
      const n = curve.getTangent(t)
      return (u, d) => [x + u, y + n.z * d, z - n.y * d]
    })
    const section = [
      [-30, 6],
      [-26, 10],
      [26, 10],
      [30, 6],
      [30, -6],
      [26, -10],
      [-26, -10],
      [-30, -6],
    ]
    patch(web, 8, steps, (u, v, j) => frame[j](...section[Math.round(u * 8)]), true)
    patch(stripe, 1, steps, (u, v, j) => frame[j](36 * u - 18, 11.5))
    for (const side of sides) patch(steel, 1, steps, (u, v, j) => frame[j](21 * side + u * 2, 11))
  }
  function cap(tone, x, y, z, w, h, d) {
    add(new T.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, half).scale(w, h, d), tone, x, y, z)
  }
  // Convex folded plate. Its chamfer is part of the silhouette.
  function plate(tone, x, y, z, w, h, d, chamfer, ...angles) {
    const a = w / 2,
      b = h / 2,
      c = Math.min(chamfer, a * 0.94, b * 0.94)
    const shape = new T.Shape(
      [
        [-a, b - c],
        [-a + c, b],
        [a - c, b],
        [a, b - c],
        [a, -b + c],
        [a - c, -b],
        [-a + c, -b],
        [-a, -b + c],
      ].map(([u, v]) => new T.Vector2(u, v)),
    )
    const bevel = Math.min(1.8, d / 4, c / 3)
    const depth = d - bevel * 2
    add(
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelSegments: 1,
        bevelSize: bevel,
        bevelThickness: bevel,
      }).translate(0, 0, -depth / 2),
      tone,
      x,
      y,
      z,
      ...angles,
    )
  }
  // Symmetric swept surface. Profile rows specify height, half width, front
  // depth and how far the sides recede. The glass bends around the cheeks.
  function wrap(tone, rows, sections = 20) {
    patch(tone, sections, rows.length - 1, (t, v, j) => {
      const [y, w, z, depth, rise = 0] = rows[j]
      const u = t * 2 - 1
      return [w * u, y + rise * u * u, z + depth * u * u]
    })
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    g.setAttribute('dye', new T.Uint8BufferAttribute(finishes, 1))
    g.setIndex(indices)
    g.scale(0.001, 0.001, 0.001)
    return g
  }
  return { patch, box, oval, disk, ellipse, cord, plate, wrap, strap, cap, finish }
}

// Removable headgear is centered on the shared visible face, at the same
// height used by headCenter. The radio headset leaves the face exposed.
function headset({ disk, box, cord }, width, z, mic = false) {
  for (const s of sides) {
    const ear = (c, dx, r, d, ratio) => disk(c, (width + dx) * s, 1642, z, r, d, -s * half, ratio)
    ear(seal, 0, 43, 27, 1.23)
    ear(shell, 12, 40, 15, 1.15)
    ear(deep, 22, 31, 6, 1.15)
    for (let i = -1; i <= 1; i++)
      box(i ? seal : trim, s * (width + 26), 1641 + i * 10, z, 3, 5, i ? 30 : 39)
    for (const offset of [-23, 23]) {
      box(steel, s * (width + 13), 1680, z + offset, 6, 46, 5)
      disk(steel, s * (width + 20), 1660, z + offset, 4, 4, -s * half, 1, 8)
    }
  }
  if (mic) {
    cord(seal, 4, [
      [-width - 21, 1620, z],
      [-width - 16, 1592, -158],
      [-75, 1576, -210],
      [-33, 1577, -236],
    ])
    disk(seal, -23, 1577, -236, 9, 25, half)
    disk(trim, -31, 1577, -236, 9.5, 4, half)
  }
}
function helmet(g, type, flint) {
  const { box, oval, disk, ellipse, cord, plate, wrap } = g
  if (type === 'Comms') {
    const width = flint ? 95 : 108
    headset(g, width, -92, true)
    const h = flint ? 25 : 17
    for (const d of [-6, 6])
      cord(web, 9, [
        [-width - 11, 1675, -86 + d],
        [-91, 1752, -85 + d],
        [-45, 1782, -86 + d],
        [0, 1788, -89 + d],
        [46, 1782, -88 + d],
        [92, 1750, -85 + d],
        [width + 11, 1675, -86 + d],
      ])
    wrap(seal, [
      [1608 + h, 78, -219, 65, 8],
      [1627 + h, 96, -224, 89, 10],
      [1649 + h, 96, -219, 89, -4],
    ])
    wrap(glass, [
      [1613 + h, 71, -222, 59, 8],
      [1626 + h, 92, -228, 83, 9],
      [1644 + h, 93, -224, 83, -3],
    ])
    for (const s of sides) {
      box(trim, 94 * s, 1638 + h, -142, 8, 10, 22, 0, s * 0.46)
      box(seal, 98 * s, 1638 + h, -118, 11, 11, 39)
    }
    return
  }

  // The soft gasket seats each shell against the original collar.
  oval(web, 0, 1543, -92, 90, 78, 99)
  ellipse(web, 0, 1517, -80, 105, 119, 54, 0.93, -0.08)
  ellipse(seal, 0, 1528, -80, 107, 122, 7, 0.97, -0.08)
  ellipse(deep, 0, 1504, -80, 109, 121, 16, 0.96, -0.08)

  if (type === 'Diver') {
    oval(shell, 0, 1653, -95, 136, 155, 156)
    ellipse(seal, 0, 1538, -94, 117, 132, 21, 1.02)
    ellipse(trim, 0, 1548, -94, 124, 137, 9)
    for (const [tone, r, z, d] of [
      [deep, 112, -211, 65],
      [steel, 108, -240, 14],
      [trim, 103, -248, 10],
      [seal, 96, -255, 11],
      [shell, 91, -262, 10],
      [seal, 85, -268, 4],
    ])
      disk(tone, 0, 1658, z, r, d, 0, 1, 32)
    oval(glass, 0, 1658, -266, 81, 81, 24)
    for (let i = 0; i < 12; i++) {
      const angle = ((i + 0.5) * Math.PI) / 6
      disk(steel, 100 * Math.sin(angle), 1658 + 100 * Math.cos(angle), -254, 4, 5, 0, 1, 6)
    }
    for (const s of sides) {
      for (const [tone, r, x, h] of [
        [deep, 57, 121, 26],
        [steel, 47, 136, 12],
        [seal, 39, 145, 10],
        [trim, 20, 151, 7],
      ])
        disk(tone, s * x, 1653, -91, r, h, -s * half)
      for (let i = -2; i <= 2; i++)
        box(seal, 155 * s, 1653 + i * 6, -91, 4, 3, 23 - Math.abs(i) * 4)
      cord(steel, 5, [
        [s * 40, 1795, -95],
        [s * 45, 1792, -152],
        [s * 44, 1767, -193],
        [s * 39, 1756, -228],
      ])
      cord(seal, 13, [
        [94 * s, 1591, -204],
        [122 * s, 1547, -215],
        [137 * s, 1483, -167],
        [156 * s, 1432, -70],
      ])
      disk(trim, s * 94, 1577, -200, 22, 23, -s * 0.45)
    }
    // Secondary hose clamps and inset service screws at the port.
    for (const s of sides) {
      cord(deep, 6, [
        [s * 84, 1591, -217],
        [s * 113, 1570, -205],
        [s * 130, 1524, -202],
      ])
      for (let k = -1; k <= 1; k++) disk(steel, s * 109, 1658 + k * 20, -245, 4, 8, -s * 0.36, 1, 8)
    }
    plate(deep, 0, 1656, 54, 95, 74, 21, 11)
    for (let k = -1; k <= 1; k++) box(steel, 0, 1658 + 11 * k, 66, 63, 5, 5)
    return
  }
  if (type === 'Cowl') {
    // The hood frames an inset narrow mirror slit.
    oval(seal, 0, 1641, -122, 110, 125, 97)
    // Draped hood and folded gaiter. Keep the seams off the mirror slit.
    const hood = [
      [1468, 110, 127, -55],
      [1495, 135, 138, -68],
      [1538, 133, 135, -74],
      [1580, 140, 141, -83],
      [1643, 133, 141, -89],
      [1738, 132, 127, -79],
      [1780, 107, 92, -71],
      [1808, 62, 54, -72],
      [1817, 1, 2, -72],
    ]
    const drape = (u, v, j, lift = 0) => {
      const a = u * Math.PI * 2,
        [y, w, d, z] = hood[j]
      const ripple = lift + (1 - v) * (3 * Math.sin(13 * a) + 6 * Math.sin(6 * a + v * 2))
      return [
        (w + ripple) * Math.sin(a),
        y + 12 * (1 - v) * Math.cos(a + v),
        (d + ripple) * Math.cos(a) + z,
      ]
    }
    g.patch(deep, 34, hood.length - 1, drape, true)
    for (const s of sides) {
      g.patch(web, 1, hood.length - 1, (u, v, j) => drape(s * (0.155 + 0.013 * u), v, j, 2))
      g.patch(shell, 1, hood.length - 1, (u, v, j) => drape(s * (0.156 + 0.003 * u), v, j, 3))
    }
    for (let k = 0; k < 3; k++) {
      const y = 1474 + 29 * k
      g.patch(
        k === 1 ? shell : web,
        38,
        4,
        (u, v) => {
          const a = u * Math.PI * 2
          const r = 147 - k * 3 + 6 * Math.sin(Math.PI * v) + 3 * Math.sin(7 * a + k)
          return [
            r * Math.sin(a),
            y + 38 * v + 20 * Math.cos(a) + 11 * Math.sin(a * 2 + v),
            -72 + (r + 8) * Math.cos(a),
          ]
        },
        true,
      )
    }
    // A recessed lining closes off the space under the rain brim.
    wrap(seal, [
      [1577, 96, -233, 45],
      [1630, 110, -248, 52],
      [1668, 125, -236, 65],
      [1711, 126, -216, 77],
    ])
    wrap(web, [
      [1621, 98, -248, 65, 5],
      [1672, 122, -235, 100, 1],
      [1706, 118, -216, 109, 0],
    ])
    wrap(glass, [
      [1641, 85, -253, 47, 10],
      [1662, 103, -251, 65, 9],
      [1672, 111, -247, 73, 2],
    ])
    wrap(shell, [
      [1682, 126, -268, 95, -19],
      [1720, 127, -248, 117],
      [1764, 111, -202, 108],
      [1803, 68, -139, 54],
      [1810, 8, -105, 0],
    ])
    wrap(trim, [
      [1683, 125, -270, 95, -19],
      [1691, 125, -264, 95, -18],
    ])
    wrap(deep, [
      [1516, 102, -205, 69, 18],
      [1581, 99, -244, 56, 8],
      [1625, 100, -256, 72, -8],
      [1642, 14, -251, 0],
    ])
    for (const s of sides) {
      cord(deep, 19, [
        [132 * s, 1510, -110],
        [115 * s, 1584, -155],
        [112 * s, 1650, -171],
        [107 * s, 1725, -142],
        [66 * s, 1786, -101],
      ])
      cord(trim, 3, [
        [134 * s, 1507, -131],
        [118 * s, 1572, -166],
        [114 * s, 1653, -190],
        [107 * s, 1704, -166],
      ])
      cord(deep, 4, [
        [63 * s, 1698, -232],
        [63 * s, 1722, -214],
        [57 * s, 1765, -173],
        [46 * s, 1794, -138],
      ])
      for (let k = 0; k < 3; k++)
        box(steel, s * (27 + k * 12), 1592, -245 + k * 5, 6, 19, 6, 0.03, -s * 0.47, -s * 0.31)
    }
    return
  }
  if (type === 'Fencer') {
    oval(seal, 0, 1654, -101, 120, 140, 136)
    oval(shell, 0, 1697, -68, 125, 113, 135)
    wrap(steel, [
      [1516, 34, -202, 22],
      [1568, 89, -245, 66],
      [1646, 114, -258, 103],
      [1723, 113, -234, 104],
      [1771, 66, -189, 33],
    ])
    wrap(seal, [
      [1523, 39, -217, 28],
      [1572, 85, -249, 61],
      [1646, 107, -264, 95],
      [1717, 105, -242, 92],
      [1764, 65, -202, 35],
    ])
    for (let i = -6; i <= 6; i++) {
      const u = Math.abs(i) / 6,
        side = Math.sign(i)
      cord(web, 2.4, [
        [side * 51 * u, 1543, -237 + u * u * 29],
        [i * 13, 1580, -255 + u * u * 56],
        [i * 16, 1644, -269 + u * u * 79],
        [i * 16, 1714, -248 + u * u * 78],
        [i * 10, 1758, -209 + u * u * 30],
      ])
    }
    for (let i = -5; i <= 5; i++) {
      const u = Math.abs(i) / 5,
        w = 99 - u * u * 32,
        z = -270 + u * u * 30 + i * 1.7
      wrap(
        deep,
        [
          [1639 + 18 * i, w, z, 76 - u * u * 37],
          [1643 + 18 * i, w, z + 0.5, 76 - u * u * 37],
        ],
        12,
      )
    }
    wrap(glass, [
      [1627, 78, -273, 52, 30],
      [1657, 99, -267, 81, 26],
      [1665, 98, -264, 80, 27],
    ])
    wrap(trim, [
      [1649, 98, -272, 85, 26],
      [1654, 99, -271, 85, 26],
    ])
    headset(g, 112, -77)
    for (const s of sides) {
      // Jointed cheek guard around the edge of the mesh.
      cord(web, 23, [
        [s * 44, 1519, -172],
        [s * 77, 1548, -170],
        [s * 98, 1584, -151],
        [s * 107, 1615, -112],
      ])
      cord(shell, 18, [
        [s * 42, 1517, -177],
        [s * 75, 1544, -180],
        [s * 103, 1587, -158],
        [s * 111, 1614, -108],
      ])
      disk(steel, s * 115, 1587, -158, 15, 11, -s * 0.96)
      disk(seal, s * 119, 1587, -161, 9, 9, -s * 0.96)
      cord(trim, 4, [
        [s * 50, 1520, -194],
        [s * 77, 1545, -198],
        [s * 97, 1574, -184],
      ])
    }
    return
  }
  oval(deep, 0, 1655, -98, 108, 140, 128)
  g.cap(shell, 0, 1703, -95, 124, 106, 149)
  ellipse(seal, 0, 1699, -96, 126, 152, 18, 1, 0.06)
  ellipse(trim, 0, 1708, -96, 128, 153, 6, 1, 0.06)
  headset(g, 111, -87)
  if (type === 'Pilot') {
    wrap(seal, [
      [1593, 91, -230, 69, 17],
      [1634, 118, -248, 107, 5],
      [1694, 119, -255, 130],
      [1712, 97, -248, 77],
    ])
    wrap(glass, [
      [1604, 87, -238, 64, 17],
      [1637, 112, -258, 94, 4],
      [1689, 115, -264, 114],
      [1703, 96, -257, 79],
    ])
    wrap(trim, [
      [1702, 100, -257, 87],
      [1711, 100, -250, 87],
    ])
    for (const s of sides) {
      cord(ivory, 6, [
        [s * 31, 1704, -242],
        [s * 31, 1762, -216],
        [s * 29, 1804, -109],
        [s * 29, 1790, -19],
        [s * 29, 1745, 42],
      ])
      oval(web, s * 57, 1588, -190, 28, 36, 36, -0.37, -s * 0.71, -s * 0.47)
    }
    oval(seal, 0, 1573, -221, 59, 46, 54, -0.22)
    for (const s of sides) {
      disk(web, s * 58, 1582, -226, 24, 26, -s * 0.72)
      disk(steel, s * 66, 1582, -235, 19, 10, -s * 0.72)
      disk(seal, s * 70, 1582, -240, 14, 6, -s * 0.72)
    }
    wrap(shell, [
      [1546, 26, -274, 6],
      [1571, 43, -283, 14],
      [1594, 45, -281, 18],
      [1620, 25, -266, 9],
      [1624, 13, -248, 3],
    ])
    for (const s of sides)
      cord(deep, 6, [
        [s * 22, 1618, -256],
        [s * 41, 1597, -261],
        [s * 43, 1575, -265],
        [s * 29, 1553, -265],
      ])
    for (let i = -1; i <= 1; i++)
      wrap(
        seal,
        [
          [1586 + i * 9, 28, -285 + i * 2, 9],
          [1590 + i * 9, 28, -285 + i * 2, 9],
        ],
        10,
      )
    disk(steel, -17, 1556, -269, 21, 33)
    cord(web, 14, [
      [-17, 1556, -278],
      [-27, 1525, -289],
      [-81, 1480, -274],
      [-110, 1455, -228],
      [-98, 1405, -183],
    ])
    for (let j = 0; j < 6; j++)
      disk(j === 0 ? trim : seal, -21 - j * 5, 1540 - j * 7, -289 + j * 1.6, 16, 3, 0.57)
  } else {
    // Paired optics with independent lens cups and a vented cheek guard.
    // Soft socket and retaining strap meet the cheek and temples
    // behind the shorter optical barrels.
    oval(web, 0, 1652, -189, 109, 65, 46)
    for (const side of sides) {
      cord(seal, 16, [
        [side * 78, 1653, -211],
        [side * 99, 1656, -173],
        [side * 100, 1657, -123],
      ])
      cord(shell, 8, [
        [side * 78, 1653, -220],
        [side * 109, 1657, -178],
        [side * 111, 1658, -124],
      ])
    }
    plate(seal, 0, 1696, -236, 58, 64, 25, 11)
    plate(steel, 0, 1689, -250, 41, 67, 14, 9)
    plate(deep, 0, 1659, -239, 181, 52, 34, 8)
    for (const s of sides) {
      for (const [c, z, r, d] of [
        [seal, -234, 45, 43],
        [shell, -260, 42, 25],
        [web, -276, 41, 10],
        [trim, -280, 37, 7],
        [seal, -286, 34, 8],
        [glass, -289, 28, 5],
      ])
        disk(c, s * 53, 1652, z + 10, r, d)
      oval(glass, s * 53, 1652, -280, 27, 27, 6)
      plate(trim, s * 57, 1727, -225, 17, 14, 8, 3, 0.14, -s * 0.39)
      for (let j = 0; j < 4; j++)
        box(seal, s * (32 + j * 11), 1580, -225 + j * 5, 5, 23, 8, -0.15, -s * 0.4, s * 0.4)
    }
    wrap(web, [
      [1527, 42, -194, 3],
      [1578, 87, -229, 51],
      [1618, 101, -233, 67, -13],
      [1637, 18, -235, 2],
    ])
    plate(steel, 0, 1576, -229, 19, 44, 8, 4, -0.17)
  }
}

function carrier(g, type, flint) {
  const { box, oval, disk, ellipse, plate, cord, patch } = g
  const back = flint ? 299 : 215
  const front = flint ? -205 : -239
  const center = flint ? -56 : 10
  // The two bases have different pack depths and staggered shoulders.
  for (const s of sides) {
    const x = s * 119
    const shoulder = s * 27
    const spine = flint ? 225 - s * 49 : 160 - s * 10
    const path = [
      [1208, front + 79 + s * 21],
      [1217, front + 38 + s * 20],
      [1256, front + 17 + s * 15],
      [1324, -182 + shoulder],
      [1400, -168 + shoulder],
      [1460, -127 + s * 36],
      [1498, -67 + s * 41],
      [1499, 3 + s * 42],
      [1463, 83 + s * 37],
      [1400, spine - 25],
      [1240, spine],
      [1190, spine - 36],
    ]
    g.strap(x, path, type === 'Rescue' ? trim : deep)
    if (type !== 'Rescue') {
      plate(steel, x, 1400, -178 + shoulder, 64, 29, 12, 6, -0.28)
      plate(seal, x, 1400, -185 + shoulder, 51, 16, 7, 3, -0.28)
      box(trim, x, 1400, -189 + shoulder, 19, 7, 4, -0.28)
    }
  }
  // Build each raised panel in a curved chest space. The perimeter turns
  // back into the carrier while the face remains continuous across its width.
  const chest = (x, y, d = 0) => [
    x,
    y,
    front + 0.00135 * x * x + 0.13 * x + 0.00075 * (y - 1230) ** 2 - d,
  ]
  // The waist cinch runs around both ribs into the pack. The pack is
  // off-centre, particularly on Flint, so shear the ring towards its spine.
  const waist = (u, h, d) => {
    const a = u * 2 * Math.PI
    const round = (t) => Math.sign(t) * Math.abs(t) ** 0.55
    const x = ((flint ? 193 : 195) + d) * round(Math.sin(a)),
      rear = 0.5 - 0.5 * round(Math.cos(a))
    const z = front - 6 - d + (back - front + 14 + 2 * d) * rear
    return [x + rear * center, h - 9 * Math.cos(a), z + x * (0.085 - 0.23 * rear)]
  }
  patch(web, 56, 1, (u, v) => waist(u, 1190 + v * 57, 0), true)
  for (const h of [1192, 1238]) patch(deep, 56, 1, (u, v) => waist(u, h + 6 * v, 2), true)
  // Secondary webbing follows the same curve at the sides.
  for (const side of sides) {
    for (const h of [1202, 1223]) {
      patch(seal, 7, 1, (u, v) => waist(side * (0.147 + 0.175 * u), h + 12 * v, 4), false)
    }
  }
  function bib(tone, project, rows, returnDepth = 12) {
    const edges = [-1, -0.982, -0.916, -0.68, -0.35, 0, 0.35, 0.68, 0.916, 0.982, 1]
    patch(tone, edges.length - 1, rows.length - 1, (u, v, j) => {
      const [y, mid, width, d, bend = 0] = rows[j]
      const t = edges[Math.round(u * (edges.length - 1))]
      const lip = Math.max(0, (Math.abs(t) - 0.915) / 0.085)
      return project(mid + t * width, y + bend * t * t, d - returnDepth * lip ** 3)
    })
  }
  if (type === 'Rescue') {
    for (const s of sides) {
      // The bladder narrows at the shoulder and bends down to a small
      // inflation valve. Reflectors follow its surface all the way round.
      const cell = [
        [1086, 86, 26, 3, 3],
        [1097, 89, 50, 21, 15],
        [1130, 91, 63, 30, 22],
        [1215, 92, 69, 39, 30],
        [1300, 99, 63, 35, 29],
        [1380, 112, 47, 25, 22],
        [1421, 117, 33, 19, 15],
        [1448, 120, 21, 0, 9],
        [1463, 119, 12, -8, 3],
      ]
      const inflate = (angle, y, rise = 0) => {
        const i = cell.findIndex(([top]) => top >= y)
        const a = cell[Math.max(0, i - 1)],
          b = cell[i]
        const t = i ? (y - a[0]) / (b[0] - a[0]) : 0
        const mix = (k) => a[k] + (b[k] - a[k]) * t
        const x = mix(1) + mix(2) * Math.sin(angle)
        return chest(s * x, y, mix(3) + mix(4) * Math.cos(angle) + rise)
      }
      patch(trim, 22, cell.length - 1, (u, v, j) => inflate(u * 2 * Math.PI, cell[j][0]), true)
      for (const sign of sides)
        patch(deep, 1, cell.length - 1, (u, v, j) =>
          inflate((1.31 + 0.085 * u) * sign, cell[j][0], 3),
        )
      for (const h of [1312, 1340])
        patch(ivory, 10, 1, (u, v) => inflate((u - 0.5) * 1.55, h + v * 13 + u * 4, 2))
      // Sewn-on pocket, flap, fabric tab and valve.
      const pocket = (x, y, d) => chest(s * x, y, d)
      bib(deep, pocket, [
        [1116, 91, 33, 56],
        [1122, 91, 45, 67],
        [1188, 91, 46, 80],
        [1221, 91, 42, 78],
        [1223, 91, 39, 65],
      ])
      bib(shell, pocket, [
        [1175, 91, 42, 76, 9],
        [1181, 91, 47, 86, 9],
        [1212, 91, 46, 86],
        [1220, 91, 42, 74],
      ])
      patch(web, 3, 1, (u, v) => pocket(82 + u * 17, 1158 + v * 37, 87))
      disk(steel, ...pocket(91, 1171, 88), 6, 5, 0, 1, 10)
      disk(seal, ...pocket(90, 1273, 69), 16, 11, 0, 1, 14)
      disk(deep, ...pocket(90, 1273, 76), 11, 6, 0, 1, 14)
      box(ivory, ...pocket(90, 1273, 80), 13, 3, 2)
      // Valved bailout bottle with a separate steel base.
      const x = center + s * 77
      for (const [y, r, h, tone] of [
        [1286, 50, 267, shell],
        [1148, 54, 22, deep],
        [1201, 53, 29, web],
        [1350, 53, 29, web],
        [1368, 52, 8, ivory],
        [1380, 52, 8, ivory],
        [1452, 28, 31, steel],
        [1474, 32, 14, trim],
      ])
        ellipse(tone, x, y, back + 29, r, r, h)
      oval(shell, x, 1418, back + 29, 50, 30, 50)
      cord(seal, 7, [
        [x, 1465, back + 27],
        [x + s * 45, 1507, back - 4],
        [x + s * 78, 1492, 128],
        [x + s * 57, 1423, 67],
      ])
    }
    plate(web, 0, 1151, front - 15, 133, 38, 21, 7)
    plate(steel, 0, 1151, front - 26, 46, 45, 11, 7)
    plate(seal, 0, 1151, front - 32, 23, 21, 8, 5)
  } else if (type === 'Signal') {
    // Low-profile radio cradle with rubber corners, a spectrum meter,
    // channel dials and a push-to-talk button.
    bib(deep, chest, [
      [1165, 0, 110, 1],
      [1189, 0, 150, 14],
      [1274, 0, 146, 21],
      [1340, 0, 120, 14],
      [1354, 0, 100, -4],
    ])
    const panel = (x, y, d) => [x, y, front + 0.00046 * x * x - d]
    bib(
      web,
      panel,
      [
        [1177, 0, 69, 1],
        [1182, 0, 93, 16],
        [1198, 0, 103, 31],
        [1301, 0, 106, 33],
        [1325, 0, 92, 25],
        [1331, 0, 69, 8],
      ],
      36,
    )
    bib(shell, panel, [
      [1190, 0, 73, 24],
      [1196, 0, 91, 33],
      [1215, 0, 91, 36],
      [1298, 0, 92, 38],
      [1315, 0, 79, 34],
      [1321, 0, 72, 21],
    ])
    plate(seal, -22, 1264, front - 39, 115, 77, 11, 9)
    plate(glass, -22, 1264, front - 45, 104, 65, 4, 6)
    for (let j = 0; j < 9; j++)
      box(ivory, -62 + 10 * j, 1264, front - 48, 4, [7, 18, 9, 25, 43, 23, 7, 16, 9][j], 3)
    for (let i = -1; i <= 1; i++) {
      disk(seal, 61, 1264 + i * 32, front - 39, 15, 14, 0, 1, 16)
      disk(i ? steel : trim, 61, 1264 + i * 32, front - 46, 11, 8, 0, 1, 16)
      box(seal, 61, 1264 + i * 32, front - 51, 12, 3, 3, 0, 0, 0.76 * i)
    }
    for (let i = -4; i <= 4; i++) box(seal, i * 15, 1211, front - 37, 8, 10, 4, 0, 0, -0.28)
    for (const s of sides) {
      for (let i = 0; i < 4; i++) box(web, s * 92, 1235 + i * 14, front - 27, 12, 6, 17)
      box(trim, 115 * s, 1297, front + 7 + 15 * s, 16, 26, 12, 0, -s * 0.21)
    }
    plate(web, -127, 1321, -223, 64, 95, 44, 16, -0.15, 0.39, 0.08)
    plate(seal, -127, 1321, -241, 54, 74, 12, 11, -0.15, 0.39, 0.08)
    for (let i = 0; i < 5; i++) box(web, -127, 1311 + i * 8, -248, 42, 5, 10, -0.12, 0.39, 0.08)
    box(trim, -126, 1296, -245, 27, 7, 9, -0.12, 0.39, 0.08)
    cord(seal, 6, [
      [-128, 1291, -223],
      [-160, 1210, -222],
      [5, 1150, front - 45],
      [50, 1199, front - 16],
    ])
    const rear = (x, h, z) => [center + x, h, back + z]
    // Shape the radio pouch around the existing pack, with just the
    // vent grille, antenna sockets and securing rails left exposed.
    bib(
      deep,
      rear,
      [
        [1140, 0, 73, -3, 17],
        [1149, 0, 99, 36, 10],
        [1174, 0, 114, 54, 3],
        [1334, 0, 112, 54],
        [1385, 0, 106, 45, -9],
        [1401, 0, 95, 26, -9],
        [1409, 0, 79, -5, -9],
      ],
      78,
    )
    bib(
      shell,
      rear,
      [
        [1171, 0, 59, 41, 18],
        [1185, 0, 86, 66, 16],
        [1218, 0, 93, 67],
        [1340, 0, 92, 67],
        [1367, 0, 85, 64, -10],
        [1381, 0, 64, 40, -9],
      ],
      28,
    )
    for (const s of sides) {
      plate(web, center + 91 * s, 1279, back + 57, 23, 164, 27, 9)
      box(trim, center + 91 * s, 1326, back + 72, 15, 28, 2)
    }
    for (let j = -4; j <= 4; j++) box(seal, center, 1271 + j * 16, back + 70, 157, 8, 7)
    for (const s of sides) {
      const x = center + s * 72,
        y = s < 0 ? 128 : 63
      ellipse(steel, x, 1423, back, 17, 16, 63)
      ellipse(seal, x, 1440 + y, back, 7, 7, 2 * y, 0.69)
      ellipse(trim, x, 1441 + y * 2, back, 8, 8, 16)
    }
  } else if (type === 'Plates') {
    bib(web, chest, [
      [1080, 0, 94, -10, 15],
      [1088, 0, 118, 3, 15],
      [1160, 0, 152, 9],
      [1250, 0, 157, 12],
      [1315, 0, 157, 18],
      [1388, 0, 126, 16, -15],
      [1400, 0, 108, 1, -15],
    ])
    for (const s of sides) {
      // Overlapping domed shoulder cups with rolled edges and a reveal
      // between layers. The shoulder centre sits behind the collar on one
      // side and ahead on the other to match the unposed shooting stance.
      const z = s < 0 ? -96 : 24
      function cup(tone, profile) {
        patch(
          tone,
          24,
          profile.length - 1,
          (u, v, j) => {
            const [y, x, w, len] = profile[j],
              a = u * 2 * Math.PI
            const r = w * Math.sin(a)
            return [s * (x + r), y - 0.23 * r, z + len * Math.cos(a)]
          },
          true,
        )
      }
      cup(web, [
        [1318, 228, 47, 72],
        [1325, 227, 59, 89],
        [1370, 218, 71, 107],
        [1420, 211, 60, 84],
        [1445, 206, 7, 10],
      ])
      cup(deep, [
        [1340, 224, 58, 92],
        [1349, 224, 74, 110],
        [1360, 224, 77, 111],
        [1413, 212, 75, 108],
        [1440, 205, 25, 45],
      ])
      cup(trim, [
        [1360, 224, 77, 112],
        [1370, 222, 78, 114],
      ])
      cup(seal, [
        [1370, 221, 78, 114],
        [1400, 213, 78, 116],
        [1430, 211, 33, 50],
      ])
      cup(shell, [
        [1391, 214, 73, 108],
        [1398, 214, 85, 120],
        [1406, 213, 87, 122],
        [1439, 207, 84, 117],
        [1467, 202, 70, 99],
        [1486, 196, 49, 71],
        [1495, 192, 25, 38],
        [1498, 191, 0.1, 0.1],
      ])
      for (let j = -1; j <= 1; j++)
        disk(steel, s * (298 - j * j * 5), 1395, z + j * 42, 6, 6, -s * half, 1, 8)
      // Diagonal shoulder flashes sit directly on the shoulder surface.
      for (let j = 0; j < 2; j++)
        patch(j ? ivory : deep, 10, 1, (u, v) => {
          const a = (0.76 + 0.22 * u) * Math.PI
          const h = 1411 + j * 10 + v * 7 + 22 * u
          const r = 89 * Math.sin(a)
          return [s * (213 + r), h - 0.23 * r, z + 124 * Math.cos(a)]
        })
      // Paired breast shells follow the ribcage, taper toward the neck
      // and leave a continuous narrow channel over the sternum.
      const side = (x, y, d) => chest(s * x, y, d)
      bib(
        shell,
        side,
        [
          [1240, 70, 36, 16, 8],
          [1248, 73, 57, 33, 10],
          [1261, 77, 71, 40, 16],
          [1310, 80, 76, 44, 7],
          [1353, 74, 67, 41, 0],
          [1383, 66, 52, 30, -6],
          [1390, 68, 45, 15, -6],
        ],
        33,
      )
      for (const i of [0, 1])
        patch(i ? trim : deep, 9, 1, (u, v) => {
          const x = 15 + u * 117,
            y = 1281 + i * 11 + u * 32 + v * (i ? 9 : 5)
          return side(x, y, 45.6 - 0.003 * (y - 1310) ** 2)
        })
      patch(deep, 10, 2, (u, v) => {
        const x = 16 + 94 * u,
          y = 1355 + 16 * v
        return side(x, y + u * 3, 42 - 4 * v - 1.5 * u)
      })
      for (let i = 0; i < 4; i++)
        patch(web, 1, 1, (u, v) => side(28 + i * 17 + 9 * u + 6 * v, 1357 + 12 * v, 42 - 2 * v))
      for (let k = 0; k < 2; k++) {
        const pt = side(21 + k * 109, 1310, 44)
        disk(steel, ...pt, 5, 5, -s * 0.24, 1, 10)
      }
      bib(deep, side, [
        [1110, 96, 20, 4],
        [1120, 103, 35, 20],
        [1202, 112, 39, 25],
        [1232, 109, 35, 17],
        [1241, 104, 30, 4],
      ])
      for (let k = 0; k < 3; k++)
        patch(seal, 4, 1, (u, v) => side(105 + u * 30, 1169 + k * 15 + 6 * v + u * 9, 26))
    }
    // Flexible lames overlap down to the waist and echo the shoulder arc.
    for (let i = 0; i < 3; i++) {
      const y = 1098 + 54 * i,
        w = 66 + i * 15,
        d = 31 + i * 3
      bib(i === 0 ? deep : shell, chest, [
        [y, 0, w - 14, d - 19, 10],
        [y + 5, 0, w - 5, d, 10],
        [y + 9, 0, w - 1, d, 10],
        [y + 45, 0, w + 5, d + 2, 9],
        [y + 49, 0, w + 6, d + 2, 9],
        [y + 52, 0, w + 6, d - 15, 7],
      ])
      patch(seal, 12, 1, (u, v) =>
        chest((u - 0.5) * w * 1.85, y + 9 + v * 4 + 10 * (2 * u - 1) ** 2, d + 1),
      )
      const spine = (x, h, z) => [x + center, h, back + z - 0.0017 * x * x]
      const h = 1152 + 91 * i,
        r = 106 + 6 * i
      bib(i === 2 ? trim : deep, spine, [
        [h - 52, 0, r - 15, -7, 17],
        [h - 44, 0, r, 25, 18],
        [h - 27, 0, r + 4, 37, 19],
        [h + 19, 0, r + 5, 42, 16],
        [h + 28, 0, r, 36, 16],
        [h + 36, 0, r - 10, -7, 15],
      ])
      for (const s of sides)
        patch(seal, 8, 1, (u, v) => spine(s * (10 + 85 * u), h - 12 + v * 11 + u * 17, 44))
    }
    plate(steel, center, 1264, back + 45, 38, 278, 21, 13)
    for (let i = -2; i <= 2; i++) plate(web, center, 1264 + i * 53, back + 54, 48, 24, 13, 6)
  } else {
    // Woven sling draped over the chest with individually capped
    // cylindrical flares. The sleeve and securing loops turn with the sling
    // instead of projecting out of the chest as a single rigid rack.
    const sling = (u, v, d) => {
      const t = (u - 0.5) * 362,
        w = (v - 0.5) * 90
      return chest(
        -t * 0.76 + w * 0.65,
        1265 + t * 0.65 + w * 0.76,
        11 + d + 9 * Math.sin(Math.PI * u),
      )
    }
    patch(web, 20, 4, (u, v) => sling(u, v, 0))
    patch(web, 20, 4, (u, v) => sling(u, v, -13))
    for (const edge of [0, 1]) patch(web, 20, 1, (u, v) => sling(u, edge, -v * 13))
    for (const v of [0.085, 0.88]) patch(steel, 20, 1, (u, t) => sling(u, v + 0.025 * t, 1))
    for (const s of sides) {
      const x = s * 125
      plate(
        steel,
        x,
        1265 - x * 0.85,
        chest(x, 1265 - x * 0.85, 14)[2],
        65,
        37,
        26,
        9,
        -0.12,
        -s * 0.36,
        0.63,
      )
    }
    for (let j = 0; j < 5; j++) {
      const t = (j - 2) * 52
      const x = -t * 0.76,
        y = 1265 + t * 0.65
      const flare = (tone, off, r, h, ratio = 1) => {
        const a = x - off * 0.39,
          b = y + off * 0.92
        const z = chest(a, b, 33 + 7 * Math.cos(0.013 * t))[2]
        patch(
          tone,
          14,
          1,
          (u, v) => {
            const angle = u * 2 * Math.PI,
              radius = r * (1 + v * (ratio - 1))
            const w = radius * Math.sin(angle),
              l = (v - 0.5) * h
            return [
              a + w * 0.92 - l * 0.39,
              b + w * 0.39 + l * 0.92,
              z + radius * Math.cos(angle) + w * (0.13 + 0.0027 * a) + l * 0.06,
            ]
          },
          true,
        )
      }
      flare(steel, 0, 19, 107)
      flare(j === 1 ? ivory : trim, 43, 20, 21, 0.94)
      flare(j === 1 ? ivory : trim, 56, 19, 6, 0.02)
      flare(shell, -10, 23, 83)
      flare(web, 9, 24, 13)
      flare(deep, -40, 24, 6)
      flare(seal, -51, 23, 4, 0.01)
      flare(deep, -16, 24, 19)
      flare(steel, -22, 24.5, 2)
      flare(seal, 36, 20, 5)
    }
    bib(
      deep,
      (x, h, z) => [center + x, h, back + z],
      [
        [1112, 0, 59, -5, 13],
        [1126, 0, 86, 17, 15],
        [1194, 0, 102, 24],
        [1322, 0, 101, 24],
        [1377, 0, 81, 22, -9],
        [1396, 0, 66, -3, -9],
      ],
      43,
    )
    for (let i = 0; i < 4; i++) {
      const loop = Array.from({ length: 19 }, (_, j) => {
        const u = (j * Math.PI) / 9
        return [
          center + (65 + i * 10) * Math.sin(u),
          1260 + (86 + i * 13) * Math.cos(u),
          back + 31 + i * 2 + Math.sin(2 * u) * 5,
        ]
      })
      cord(trim, 6, loop)
    }
    plate(shell, center, 1359, back + 48, 46, 86, 28, 11)
    disk(seal, center, 1336, back + 63, 9, 4)
    disk(steel, center, 1336, back + 65, 5, 5)
    box(steel, center, 1359, back + 65, 19, 6, 7)
  }
}

// Pack brushed enamel, scratches, thread and stipple in one mipmapped
// field. The same physical scale is used for every attachment.
function equipmentSurface() {
  const size = 384
  const pixels = new Uint8Array(size * size * 4)
  let seed = 29904
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < size; y++) {
    const brush = random() * 68
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + y * size)
      pixels[i] = random() * 255
      pixels[i + 1] = random() * 34 + brush + 76 + 39 * Math.sin((x + y) * Math.PI * 0.5)
      pixels[i + 3] =
        133 +
        32 * Math.sin(x * 0.14 + y * 0.2) +
        13 * Math.sin(y * 0.62 - x * 0.27) +
        44 * (random() - 0.5)
    }
  }
  for (let j = 0; j < 325; j++) {
    const x = random() * size,
      y = random() * size,
      d = random() * Math.PI
    const length = 2 + 34 * random() ** 2
    for (let i = 0; i < length; i++) {
      const xx = Math.floor(x + i * Math.cos(d) + size) % size
      const yy = Math.floor(y + i * Math.sin(d) + size) % size
      pixels[4 * (xx + yy * size) + 2] = (124 + random() * 130) * Math.sin((Math.PI * i) / length)
    }
  }
  const map = new T.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

let wear
const headCache = new Map(),
  vestCache = new Map()
// Grazing light keeps a dark suit from disappearing in the shade. Use the
// smooth normal, before the fabric grain, so moving edges don't sparkle. Stay
// inside the existing physical material and its depth, fog and smoke passes.
const rim = `
  {
    vec3 luminanceWeights=vec3(.2126,.7152,.0722);
    float night=0.;
    #ifdef USE_FOG
      night=1.-smoothstep(.22,.6,dot(fogColor,luminanceWeights));
    #endif
    float edge=1.-smoothstep(.09,.58+.13*night,abs(dot(normalize(vViewPosition),nonPerturbedNormal)));
    float fill=mix(.021,.057+night*.087,smoothstep(2.5,15.,length(vViewPosition)));
    float sheen=1.-smoothstep(.04,.44,dot(outgoingLight,luminanceWeights));
    float sky=.68+.32*smoothstep(-.62,.42,nonPerturbedNormal.y);
    outgoingLight+=vec3(.79,.9,1.)*edge*fill*sheen*sky;
  }
  #include <opaque_fragment>
`

export function rimLight(material) {
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey() + '-rim'
  material.customProgramCacheKey = () => key
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', rim)
  }
}

const finishes = new Map()
function material(suit) {
  if (finishes.has(suit)) return finishes.get(suit)
  const [low, main, accent, lens] = dyes[suit]
  const palette = [0x111921, low, main, accent, 0xe5e1d8, 0x818f96, lens, 0x283036].map(
    (n) => new T.Color(n),
  )
  const m = new T.MeshStandardMaterial({ name: 'Hardware · ' + suit, side: T.DoubleSide })
  m.customProgramCacheKey = () => 'field-gear-2'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.gearPalette = { value: palette }
    shader.uniforms.gearSurface = { value: (wear ??= equipmentSurface()) }
    const vary = 'varying vec3 plateDye, platePosition, plateNormal; varying float layer;\n'
    shader.vertexShader =
      vary +
      'attribute float dye; uniform vec3 gearPalette[8];\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        plateDye=gearPalette[int(dye)];
        platePosition=position;
        plateNormal=normal;
        layer=dye;
      `,
      )
    shader.fragmentShader =
      vary +
      'uniform sampler2D gearSurface;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        // Broad enamel reflections, sanded fasteners, raised fabric weave
        // and anti-aliased edge highlights on the mirrored lenses.
        float cloth=step(6.5,layer);
        float metal=1.-step(.5,abs(layer-5.));
        vec3 q=platePosition*4.2;
        vec3 w=pow(abs(plateNormal),vec3(5.));
        w/=max(.001,dot(w,vec3(1.)));
        vec4 grain=texture2D(gearSurface,q.zy)*w.x+texture2D(gearSurface,q.xz)*w.y+
          texture2D(gearSurface,q.xy)*w.z;
        float wear=grain.b*(1.-cloth)*.31;
        float grit=grain.r-.5;
        float twill=grain.g-.5;
        float fade=grain.a-.5;
        diffuseColor.rgb=plateDye*(.61+.24*grit+.30*fade+(.09+cloth*.61)*twill);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.46,.5),wear*.82);
        roughnessFactor=.48+cloth*.25-metal*.14+grit*.16+twill*.14-wear*.22;
        metalnessFactor=.21+.51*metal-cloth*.2;
        normal=normalize(normal+vec3(grit,twill+fade*.43,0.)*(.094+cloth*.13));
        if(abs(layer-2.)<.5 && abs(platePosition.x)>.064 && platePosition.y>1.70) {
          // Stencilled unit bars on the sides of the shell.
          vec2 badge=platePosition.zy-vec2(-.091,1.739);
          badge.x-=.38*badge.y;
          float ink=abs(fract(badge.x/.019)-.5);
          float cut=max(abs(badge.x)-.028,abs(badge.y)-.012);
          float stamp=(1.-smoothstep(0.,.001+fwidth(cut),cut))*smoothstep(.22,.32,ink);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.71,.58),stamp*(.89-.31*grit));
        }
        if(abs(layer-6.) < .45) {
          vec3 mirror=reflect(-normalize(vViewPosition),normal);
          float band=mirror.y+.28*mirror.x+.09*mirror.z;
          float line=1.-smoothstep(.003,.037+fwidth(band),abs(band-.23));
          vec3 reflection=mix(vec3(.007,.012,.019),plateDye,smoothstep(-.48,.34,band));
          reflection+=line*vec3(.42,.53,.61)+plateDye*.025;
          float rimGlow=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          reflection=mix(reflection,vec3(.58,.78,.94),rimGlow*.58);
          reflection+=vec3(.058,.078,.11)*(1.-smoothstep(.008,.032,abs(band+.26)));
          diffuseColor.rgb=reflection*.15;
          totalEmissiveRadiance+=reflection*.42;
          roughnessFactor=.17; metalnessFactor=.35;
        }
      `,
      )
  }
  rimLight(m)
  finishes.set(suit, m)
  return m
}

export function attachment(part, name, suit, flint) {
  if (name === 'Standard') return null
  const head = part === 'head',
    cache = head ? headCache : vestCache
  const key = name + (head && name !== 'Comms' ? '' : Number(flint))
  if (!cache.has(key)) {
    const g = builder()
    if (head) helmet(g, name, flint)
    else carrier(g, name, flint)
    cache.set(key, g.finish())
  }
  const mesh = new T.Mesh(cache.get(key), material(suit))
  mesh.name = (head ? 'Headgear · ' : 'Carrier · ') + name
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.set(head ? (flint ? 0.015 : 0.029) : 0, -0.916, 0)
  return mesh
}
