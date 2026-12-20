import * as T from './three.js'
import { dress } from './outfit.js'

const shell = 0x18202c,
  slate = 0x334055,
  black = 0x090e19
const brass = 0xb86817,
  gold = 0xffbd45,
  light = 0xffe39c,
  red = 0xe53920

// Flint's head and collar are rigidly weighted to Torso. Use bind-space
// millimetres here so the costume follows both the tilt and the running pose.
function panels() {
  const positions = [],
    colors = []
  const color = new T.Color()
  function face(tint, a, b, c, d) {
    color.setHex(tint)
    for (const p of d ? [a, b, c, a, c, d] : [a, b, c]) {
      positions.push(...p)
      colors.push(color.r, color.g, color.b)
    }
  }
  function strip(tint, a, b) {
    for (let j = 1; j < a.length; j++) face(tint, a[j - 1], a[j], b[j], b[j - 1])
  }
  function mesh(name, material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    const result = new T.Mesh(g, material)
    result.name = name
    result.scale.setScalar(0.001)
    result.castShadow = result.receiveShadow = true
    return result
  }
  return { face, strip, mesh }
}

function mask(trim, lens, side) {
  // Hand-fitted half sections from chin to the rolled edge at the crown.
  const point = ([x, y, z]) => [15 + side * x, y, z]
  const row = (...v) => v.map(point)
  const rim = [
    row(
      [0, 1514, -181],
      [45, 1527, -161],
      [65, 1545, -131],
      [72, 1556, -85],
      [66, 1561, -30],
      [34, 1565, -10],
      [0, 1565, -6],
    ),
    row(
      [0, 1524, -218],
      [42, 1537, -198],
      [74, 1564, -158],
      [94, 1574, -104],
      [95, 1582, -36],
      [59, 1587, 12],
      [0, 1591, 19],
    ),
    row(
      [0, 1577, -231],
      [52, 1579, -211],
      [84, 1594, -173],
      [106, 1608, -104],
      [102, 1619, -34],
      [70, 1623, 27],
      [0, 1625, 38],
    ),
    row(
      [0, 1624, -238],
      [50, 1614, -211],
      [86, 1629, -174],
      [109, 1646, -107],
      [108, 1654, -37],
      [76, 1660, 24],
      [0, 1660, 43],
    ),
    row(
      [0, 1661, -234],
      [50, 1674, -214],
      [91, 1691, -171],
      [109, 1695, -106],
      [108, 1694, -45],
      [76, 1697, 24],
      [0, 1696, 42],
    ),
    row(
      [0, 1714, -224],
      [64, 1724, -224],
      [97, 1732, -191],
      [108, 1744, -104],
      [100, 1744, -42],
      [72, 1745, 25],
      [0, 1745, 43],
    ),
    row(
      [0, 1766, -218],
      [60, 1768, -218],
      [89, 1776, -184],
      [91, 1779, -105],
      [87, 1778, -50],
      [56, 1776, 12],
      [0, 1774, 24],
    ),
    row(
      [0, 1789, -182],
      [45, 1791, -178],
      [65, 1797, -145],
      [67, 1801, -101],
      [61, 1804, -55],
      [39, 1799, -22],
      [0, 1797, -10],
    ),
  ]
  for (let i = 1; i < rim.length; i++)
    trim.strip([0, black, shell, slate, black, shell, slate, shell][i], rim[i - 1], rim[i])
  for (let i = 1; i < rim[7].length; i++)
    trim.face(shell, point([0, 1810, -96]), rim[7][i - 1], rim[7][i])
  // Broad lens, a swept brow and a narrow, bright return over each cheek.
  const lower = row(
    [0, 1622, -242],
    [21, 1604, -235],
    [58, 1608, -215],
    [91, 1631, -178],
    [108, 1656, -130],
  )
  const upper = row(
    [0, 1653, -243],
    [21, 1658, -240],
    [58, 1673, -222],
    [91, 1688, -184],
    [108, 1694, -130],
  )
  const edge = row(
    [0, 1644, -246],
    [21, 1649, -243],
    [58, 1664, -225],
    [91, 1679, -188],
    [108, 1685, -130],
  )
  const outer = row(
    [0, 1695, -235],
    [21, 1699, -232],
    [58, 1711, -223],
    [91, 1722, -184],
    [108, 1739, -128],
  )
  lens.strip(0xffffff, lower, upper)
  trim.strip(black, edge, upper)
  trim.strip(gold, upper, outer)
  trim.strip(
    light,
    upper,
    upper.map(([x, y, z]) => [x, y + 4, z - 1]),
  )
  trim.strip(
    brass,
    outer,
    row([0, 1714, -224], [21, 1718, -224], [58, 1724, -224], [97, 1732, -191], [108, 1744, -104]),
  )
  // Split diamond at the centre of the brow, repeated on the ear cups.
  trim.face(black, ...row([0, 1699, -236], [41, 1737, -226], [0, 1775, -213]))
  trim.face(side > 0 ? gold : light, ...row([0, 1708, -235], [25, 1737, -229], [0, 1766, -219]))
  trim.face(brass, ...row([0, 1708, -236], [25, 1737, -230], [0, 1728, -233]))
  const cheek = row(
    [0, 1616, -243],
    [21, 1595, -236],
    [58, 1592, -216],
    [91, 1617, -178],
    [108, 1651, -130],
  )
  trim.strip(gold, lower, cheek)
  trim.face(shell, ...row([0, 1624, -245], [42, 1575, -226], [31, 1535, -211], [0, 1521, -224]))
  trim.face(brass, ...row([0, 1624, -246], [15, 1604, -241], [0, 1577, -239]))
  trim.face(gold, ...row([99, 1628, -166], [80, 1571, -178], [32, 1535, -214], [64, 1586, -206]))
  for (let i = 0; i < 3; i++) {
    const y = 1585 - i * 13,
      z = -239 + i * 4
    trim.face(black, ...row([0, y, z], [26, y + 5, z + 5], [26, y - 2, z + 6], [0, y - 7, z + 1]))
  }
  // Two short tapering helmet fins, edged in burnished gold.
  const sweep = row([52, 1708, -225], [94, 1758, -203], [119, 1826, -74], [104, 1751, 1])
  const inner = row([45, 1713, -225], [79, 1760, -211], [102, 1827, -75], [87, 1755, 6])
  const base = row([63, 1698, -224], [100, 1708, -177], [115, 1742, -84], [101, 1719, 3])
  trim.strip(light, sweep, inner)
  trim.strip(gold, sweep, base)
  trim.strip(brass, inner, row([43, 1712, -220], [60, 1766, -198], [58, 1791, -55], [68, 1730, 15]))
  trim.strip(shell, base, row([58, 1706, -219], [96, 1709, -163], [103, 1722, -87], [91, 1705, -1]))
  trim.face(brass, ...row([102, 1722, -175], [116, 1787, -102], [116, 1765, -100]))
  trim.face(slate, ...row([99, 1689, -163], [110, 1702, -146], [114, 1694, -95]))
  const badge = (x, size) => {
    const ring = []
    for (let i = 0; i <= 8; i++) {
      const a = (i * Math.PI) / 4
      ring.push(point([x, 1656 + size * Math.cos(a), -74 + size * Math.sin(a)]))
    }
    return ring
  }
  trim.strip(black, badge(102, 56), badge(115, 48))
  trim.strip(gold, badge(115, 48), badge(118, 40))
  const innerRing = badge(118, 40)
  for (let j = 1; j <= 8; j++)
    trim.face(shell, innerRing[j - 1], innerRing[j], point([119, 1656, -74]))
  trim.face(light, ...row([120, 1681, -74], [120, 1657, -94], [120, 1634, -74]))
  trim.face(gold, ...row([120, 1681, -74], [120, 1657, -54], [120, 1634, -74]))
}

function mantle(trim, side) {
  // The shoulders are staggered in the reference pose.
  const z = side < 0 ? -128 : 7
  const row = (x, y, d) => [
    [side * (x - 14), y - 82, z - d],
    [side * (x - 5), y - 31, z - d * 0.87],
    [side * x, y - 5, z - d * 0.48],
    [side * x, y, z],
    [side * x, y - 5, z + d * 0.48],
    [side * (x - 5), y - 31, z + d * 0.87],
    [side * (x - 14), y - 82, z + d],
  ]
  const sections = [
    [143, 1461, 82, black],
    [155, 1485, 93, shell],
    [178, 1493, 108, slate],
    [191, 1492, 111, black],
    [198, 1491, 112, light],
    [218, 1483, 115, shell],
    [230, 1476, 115, slate],
    [235, 1472, 115, red],
    [241, 1468, 115, black],
    [259, 1448, 112, gold],
    [267, 1431, 109, brass],
    [268, 1425, 108, light],
    [261, 1413, 103, black],
    [233, 1401, 94, shell],
  ]
  let last
  for (const [x, y, depth, tint] of sections) {
    const next = row(x, y, depth)
    if (last) {
      trim.strip(tint, last, next)
      for (const edge of [0, 6]) {
        const p = [side * 198, 1360, z + (edge === 0 ? -93 : 93)]
        trim.face(tint, last[edge], next[edge], p)
      }
    }
    last = next
  }
}

function visor() {
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.18,
    metalness: 0.43,
  })
  // A curved, view-dependent amber sky reflection, including in shaded areas
  // of the arena where the world camera has no environment map.
  material.onBeforeCompile = (shader) => {
    const vary = 'varying vec3 mirrorPoint, lensNormal;\n'
    shader.vertexShader =
      vary +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      mirrorPoint=position;
      lensNormal=normalMatrix*(position-vec3(15.,1630.,-107.));
    `,
      )
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      normal=normalize(lensNormal);
      float u=(mirrorPoint.x-15.)/108.;
      float v=(mirrorPoint.y-1630.-36.*u*u)/31.;
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      float horizon=v*.74+u*.36+ray.x*.12+ray.y*.33;
      vec3 sky=mix(vec3(.032,.005,.002),vec3(.97,.36,.022),smoothstep(-.26,.65,horizon));
      sky+=vec3(1.,.92,.67)*(1.-smoothstep(.0,.12,abs(horizon-.24)));
      sky+=vec3(.5,.15,.01)*(1.-smoothstep(.0,.14,abs(horizon+.06)));
      sky*=1.-.7*smoothstep(.66,1.03,abs(u));
      totalEmissiveRadiance+=sky;
      diffuseColor.rgb=vec3(.083,.021,.002);
    `,
      )
  }
  return material
}

function suit(source) {
  const m = source.clone()
  m.name = 'Flint | Champion'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 bindPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nbindPoint=position;',
      )
    shader.fragmentShader =
      'varying vec3 bindPoint;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 p=bindPoint;
      vec3 cloth=diffuseColor.rgb;
      float red=smoothstep(.012,.061,cloth.r-cloth.g);
      float warp=max(.24,dot(cloth,vec3(2.5,2.,1.2)));
      vec3 ink=vec3(.022,.036,.064)*warp;
      vec3 piping=vec3(1.,.53,.074)*warp;
      float v=p.y-abs(p.x)*.39;
      float band=abs(v-1.02);
      float seam=fwidth(v)+.0001;
      vec3 jacket=cloth*vec3(1.65,1.04,.87);
      jacket=mix(ink,jacket,smoothstep(.977,1.0,v));
      jacket=mix(jacket,piping,1.-smoothstep(.011,.011+seam,band));
      jacket=mix(jacket,ink,1.-smoothstep(.004,.004+seam,abs(v-.998)));
      vec3 base=cloth*vec3(.53,.67,.92);
      // A woven chevron patch on the rucksack and narrow paired trouser stripes.
      if(p.z>.19 && abs(p.x)<.1 && p.y>1.08 && p.y<1.33){
        float badge=abs(abs(p.y-1.20)-.043+abs(p.x)*.44);
        base=mix(base,piping,1.-smoothstep(.013,.013+seam,badge));
      }
      if(p.y>.60 && p.y<.87 && p.x<-.046){
        float band=abs(abs(p.y-.738+p.x*.16)-.021);
        base=mix(base,piping,1.-smoothstep(.006,.006+seam,band));
      }
      diffuseColor.rgb=mix(base,jacket,red);
      if(p.y>1.67) discard;  // Conceal stray tufts inside the helmet.
    `,
      )
  }
  return m
}

// The player can leave the challenge and preview the same rig without
// reloading. Keep both finishes and switch back to the original on exit.
const wardrobes = new WeakMap()
export function champion(flint, show = true) {
  const saved = wardrobes.get(flint)
  if (saved) {
    saved.costume.visible = show
    saved.outfit.material = show ? saved.finish : saved.ordinary
    return
  }
  if (!show) return
  const outfit = flint?.getObjectByName('Flint')
  const torso = flint?.getObjectByName('Torso')
  if (!outfit?.isSkinnedMesh || !torso || torso.getObjectByName('Champion')) return
  // This duel rig may still be wearing the last opponent's costume. Build
  // the champion finish from Flint's own texture and binding geometry.
  dress(flint)
  const trim = panels(),
    lens = panels()
  for (const side of [-1, 1]) {
    mask(trim, lens, side)
    mantle(trim, side)
  }
  const costume = new T.Group()
  costume.name = 'Champion'
  costume.position.y = -torso.position.y
  costume.add(
    trim.mesh(
      'Regalia',
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        vertexColors: true,
        metalness: 0.29,
        roughness: 0.36,
      }),
    ),
    lens.mesh('Sun visor', visor()),
  )
  torso.add(costume)
  const ordinary = outfit.material,
    finish = suit(ordinary)
  wardrobes.set(flint, { costume, outfit, ordinary, finish })
  outfit.material = finish
}
