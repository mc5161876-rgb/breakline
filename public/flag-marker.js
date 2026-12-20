import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'
import { visibleFrom } from './utility.js'
import { flagHome } from './flag-home.js'
import { crouchDrop, eyeHeight } from './stance.js'

const navy = '#102030',
  paper = '#fff9df',
  gold = '#ffcb32',
  tau = 2 * Math.PI

function polygon(c, color, points) {
  c.fillStyle = color
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.closePath()
  c.fill()
}

function circle(c, r, w, color) {
  c.lineWidth = w
  c.strokeStyle = color
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.stroke()
}

// The same insignia reads from either side of the fabric. Two stitched hems,
// a covered hoist edge and a hard-edged graphic survive distant mip levels.
function standard() {
  const c = canvas(768, 480)
  c.fillStyle = gold
  c.fillRect(0, 0, 768, 480)
  for (const t of [0, 450]) {
    c.fillStyle = navy
    c.fillRect(0, t, 768, 30)
    c.fillStyle = paper
    c.fillRect(0, t === 0 ? 30 : 440, 768, 10)
  }
  polygon(c, navy, [
    [0, 0],
    [78, 0],
    [201, 240],
    [78, 480],
    [0, 480],
  ])
  polygon(c, paper, [
    [45, 0],
    [66, 0],
    [189, 240],
    [66, 480],
    [45, 480],
    [165, 240],
  ])
  polygon(c, navy, [
    [768, 0],
    [665, 0],
    [560, 240],
    [665, 480],
    [768, 480],
  ])
  polygon(c, paper, [
    [765, 42],
    [706, 42],
    [614, 240],
    [706, 438],
    [765, 438],
    [669, 240],
  ])
  c.save()
  c.translate(374, 240)
  polygon(c, navy, [
    [0, -193],
    [185, 0],
    [0, 193],
    [-185, 0],
  ])
  polygon(c, paper, [
    [0, -174],
    [166, 0],
    [0, 174],
    [-166, 0],
  ])
  polygon(c, navy, [
    [0, -155],
    [147, 0],
    [0, 155],
    [-147, 0],
  ])
  polygon(c, gold, [
    [17, -122],
    [-80, 16],
    [-10, 16],
    [-31, 119],
    [82, -24],
    [4, -24],
  ])
  c.restore()
  c.strokeStyle = '#fffadaab'
  c.lineWidth = 2
  c.setLineDash([5, 4])
  c.strokeRect(13, 12, 741, 455)
  c.fillStyle = '#ffffff14'
  for (let i = 0; i < 768; i += 3) c.fillRect(i, 0, 1, 480)
  return texture(c)
}

function mesh(group, geo, material) {
  const part = new T.Mesh(geo, material)
  group.add(part)
  return part
}

// Integrate local tangents across the width so a gust folds the cloth
// without stretching the printed badge. Only the free hem gets full motion.
function cloth(group) {
  const cols = 32,
    rows = 12
  const geo = new T.PlaneGeometry(1.26, 0.79, cols, rows)
  const position = geo.attributes.position
  position.setUsage(T.DynamicDrawUsage)
  geo.attributes.normal.setUsage(T.DynamicDrawUsage)
  geo.boundingSphere = new T.Sphere(new T.Vector3(0.6, 1.91, 0), 1.18)
  const map = standard()
  mesh(
    group,
    geo,
    new T.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: 0x747069,
      roughness: 0.95,
      side: T.DoubleSide,
    }),
  )
  let previous = -1
  return (t) => {
    if (t === previous) return
    previous = t
    const breeze = 0.52 + 0.13 * Math.sin(t * 1.39)
    for (let j = 0; j <= rows; j++) {
      const v = j / rows
      let x = 0.024,
        z = 0
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          phase = u * 8.4 - t * 5.1 + v * 0.61
        const angle = breeze * Math.sin(phase) + 0.21 * u * Math.sin(phase * 2.1 - t * 0.71 + v)
        if (i) {
          x += (1.26 / cols) * Math.cos(angle)
          z += (1.26 / cols) * Math.sin(angle)
        }
        position.setXYZ(
          j * (cols + 1) + i,
          x,
          2.335 - 0.79 * v - u * (0.125 + 0.043 * Math.sin(phase - 0.9) + 0.05 * v),
          z,
        )
      }
    }
    position.needsUpdate = true
    geo.computeVertexNormals()
  }
}

function staff(group) {
  const black = new T.MeshStandardMaterial({ color: 0x152531, metalness: 0.48, roughness: 0.48 })
  const brass = new T.MeshStandardMaterial({ color: 0xf8bc52, metalness: 0.31, roughness: 0.41 })
  const trim = new T.MeshBasicMaterial({ color: 0xffec87 })
  function part(material, y, r, h, top = r) {
    const p = mesh(group, new T.CylinderGeometry(top, r, h, 12), material)
    p.position.y = y
  }
  part(black, 1.2, 0.034, 2.4)
  part(brass, 0.52, 0.041, 0.69)
  part(trim, 0.9, 0.042, 0.062)
  part(brass, 1.56, 0.047, 0.047)
  part(brass, 2.318, 0.047, 0.047)
  part(trim, 2.4, 0.062, 0.066)
  part(brass, 2.513, 0.081, 0.164, 0)
  const foot = new T.Group()
  group.add(foot)
  mesh(foot, new T.CylinderGeometry(0.191, 0.277, 0.091, 24), black).position.y = 0.046
  mesh(foot, new T.CylinderGeometry(0.171, 0.184, 0.029, 24), trim).position.y = 0.105
  mesh(foot, new T.CylinderGeometry(0.058, 0.145, 0.178, 16), black).position.y = 0.206
  return foot
}

function placard(c, glyph, accent, name) {
  c.fillStyle = navy
  c.fillRect(0, 0, 768, 278)
  c.fillStyle = accent
  c.fillRect(0, 0, 209, 278)
  c.fillRect(216, 0, 552, 12)
  c.fillRect(216, 266, 552, 12)
  c.textAlign = 'center'
  c.font = '900 214px Arial, sans-serif'
  c.fillStyle = navy
  c.fillText(glyph, 105, 218)
  c.font = '900 105px Arial, sans-serif'
  c.fillStyle = paper
  c.fillText(name, 489, 128)
  c.font = '900 44px Arial, sans-serif'
  c.fillStyle = accent
  c.fillText('CAPTURE', 489, 202)
  for (const x of [289, 689])
    polygon(c, accent, [
      [x - 33, 154],
      [x, 180],
      [x + 33, 154],
      [x + 33, 186],
      [x, 212],
      [x - 33, 186],
    ])
}

function home(scene, alpha) {
  const { x, y, z, radius } = flagHome(alpha ? 0 : 1)
  const glyph = alpha ? 'A' : 'B',
    accent = alpha ? '#5ae0ff' : '#ff7851'
  const c = canvas(768)
  c.translate(384, 384)
  c.fillStyle = alpha ? '#0c516681' : '#8c2c1881'
  c.beginPath()
  c.arc(0, 0, 379, 0, tau)
  c.fill()
  circle(c, 361, 44, navy)
  circle(c, 361, 29, accent)
  circle(c, 343, 5, paper)
  for (let i = 0; i < 48; i++) {
    c.rotate(tau / 48)
    if (i % 6 === 5) {
      polygon(c, navy, [
        [-59, -328],
        [0, -248],
        [59, -328],
      ])
      polygon(c, paper, [
        [-40, -317],
        [0, -266],
        [40, -317],
      ])
    } else {
      c.fillStyle = accent
      c.fillRect(-4, -330, 8, 18)
    }
  }
  circle(c, 208, 17, navy)
  circle(c, 208, 6, accent)
  c.font = '900 385px Arial, sans-serif'
  c.textAlign = 'center'
  c.lineWidth = 26
  c.strokeStyle = navy
  c.strokeText(glyph, 0, 132)
  c.fillStyle = paper
  c.fillText(glyph, 0, 132)
  const random = seeded(173)
  for (let i = 0; i < 2800; i++)
    c.clearRect(random() * 768 - 384, random() * 768 - 384, random() * 4, random() * 4)
  const ground = mesh(
    scene,
    new T.PlaneGeometry(2 * radius, 2 * radius),
    new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.014
  const sign = canvas(768, 278)
  placard(sign, glyph, accent, alpha ? 'ALPHA' : 'BRAVO')
  const wall = mesh(
    scene,
    new T.PlaneGeometry(3.43, 1.24),
    new T.MeshBasicMaterial({ map: texture(sign) }),
  )
  wall.position.set(0, 2.13, -1.91)
  scene.position.set(x, y, z)
  scene.rotation.y = alpha ? Math.PI : 0
}

// One persistent set of assets for the scene. The ordinary depth buffer
// occludes all markers, including the pennant when the carrier takes cover.
export function flagMarker(scene) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const root = new T.Group(),
    pole = new T.Group()
  root.name = 'Flag objective'
  root.add(pole)
  for (const alpha of [true, false]) {
    const zone = new T.Group()
    root.add(zone)
    home(zone, alpha)
  }
  const foot = staff(pole),
    wave = cloth(pole)
  scene.add(root)
  return (match, pov, others, now) => {
    const flag = match?.flag
    root.visible = !!flag
    if (!flag) return
    const seat = flag.carrier
    const carried = seat != null
    const time = reduced.matches ? 0 : now * 0.001
    pole.visible = false
    if (carried) {
      if (seat === pov.seat) return
      // Keep the staff on the interpolated shoulder, including across jumps.
      const carrier =
        (Array.isArray(others)
          ? others.find((other) => other?.seat === seat)
          : others?.seat === seat
            ? others
            : null) ?? match.players?.[seat]
      if (!carrier?.hp || carrier.death) return
      if (carrier.map && !visibleFrom(carrier, eyeHeight(carrier), pov.x, pov.y, pov.z)) return
      const yaw = carrier.yaw ?? 0
      pole.position.set(
        carrier.x + 0.18 * Math.cos(yaw) + 0.243 * Math.sin(yaw),
        carrier.y + 1.084 - crouchDrop * (carrier.crouch ?? 0),
        carrier.z - 0.18 * Math.sin(yaw) + 0.243 * Math.cos(yaw),
      )
      pole.rotation.y = yaw - 0.41
      pole.scale.setScalar(0.542)
    } else {
      pole.position.set(flag.x, flag.y, flag.z)
      pole.rotation.y = 0.59
      pole.scale.setScalar(1)
    }
    foot.visible = !carried
    pole.visible = true
    wave(time)
  }
}
