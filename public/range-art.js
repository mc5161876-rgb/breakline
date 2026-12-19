import * as T from './three.js'
import { canvas, seeded, texture } from './land-surface.js'

// Stationary light washes are baked into the room surfaces once. No shadow
// maps, bloom passes or render targets on the path between a click and a pop.
function wash(c, x, y, w, h, color) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  glow.addColorStop(0, color)
  glow.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = glow
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function tiles(w, h, step, top, base) {
  const c = canvas(w, h)
  const grad = c.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, top)
  grad.addColorStop(1, base)
  c.fillStyle = grad
  c.fillRect(0, 0, w, h)
  const rand = seeded(271)
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      c.fillStyle = rand() < 0.5 ? '#ffffff04' : '#0000000d'
      c.fillRect(x, y, step, step)
      c.strokeStyle = '#b5d7da33'
      c.strokeRect(x + 2.5, y + 2.5, step - 3, step - 3)
      c.strokeStyle = '#03090dbb'
      c.lineWidth = 2
      c.strokeRect(x, y, step, step)
      c.lineWidth = 1
      c.fillStyle = '#0b171eb5'
      for (const u of [7, step - 7]) for (const v of [7, step - 7]) c.fillRect(x + u, y + v, 2, 2)
    }
  }
  return c
}

function backstop() {
  const c = tiles(1800, 840, 120, '#394953', '#24343f')
  for (let y = 0; y < 840; y += 6) {
    c.fillStyle = '#07161829'
    c.fillRect(0, y, 1800, 2)
  }
  for (const x of [0, 1800]) {
    wash(c, x, 420, 240, 1200, '#050c14d1')
    wash(c, x, 420, 75, 650, '#fcb77688')
  }
  for (const x of [300, 900, 1500]) wash(c, x, -30, 430, 560, '#c1e3f455')
  for (let x = 180; x < 1800; x += 120) {
    for (let y = 180; y < 800; y += 120) {
      c.fillStyle = '#c5d8d640'
      c.fillRect(x - 4, y - 1, 8, 2)
      c.fillRect(x - 1, y - 4, 2, 8)
    }
  }
  wash(c, 900, 860, 2400, 100, '#071012ff')
  wash(c, 900, 0, 2400, 107, '#071012ee')
  for (const x of [300, 900, 1500]) {
    wash(c, x, 86, 342, 165, '#c2eff539')
    wash(c, x, 97, 213, 33, '#ccedfa5e')
  }
  for (const x of [0, 1800]) wash(c, x, 420, 45, 485, '#ffbd7059')
  return c
}

function flank() {
  const c = tiles(1400, 840, 140, '#2f3a41', '#11171d')
  for (let x = 0; x < 1400; x += 350) {
    c.fillStyle = '#0b151c'
    c.fillRect(x, 130, 350, 465)
    for (let u = 8; u < 340; u += 10) {
      c.fillStyle = '#2b3740'
      c.fillRect(x + u, 130, 5, 465)
      c.fillStyle = '#748a8f55'
      c.fillRect(x + u, 130, 1, 465)
    }
    wash(c, x + 175, 68, 220, 300, '#b2e9fa6a')
    wash(c, x + 175, 790, 310, 190, '#ffc77666')
  }
  return c
}

function column() {
  const c = tiles(276, 840, 276, '#414853', '#1f2b31')
  c.fillStyle = '#152127'
  c.fillRect(12, 42, 252, 754)
  for (let y = 60; y < 790; y += 7) {
    c.fillStyle = '#415059'
    c.fillRect(28, y, 220, 2)
  }
  c.fillStyle = '#303e46'
  c.fillRect(12, 220, 252, 340)
  c.textAlign = 'center'
  c.fillStyle = '#a6b6b9'
  c.font = 'italic 800 74px Barlow, sans-serif'
  c.fillText('01', 138, 472)
  c.font = '700 29px Barlow, sans-serif'
  c.fillText('BREAKLINE', 138, 365, 205)
  for (let j = 0; j < 3; j++) {
    c.save()
    c.translate(118 + j * 19, 272)
    c.transform(1, 0, -0.4, 1, 0, 0)
    c.fillStyle = '#c4db8b'
    c.fillRect(0, 0, 11, 54)
    c.restore()
  }
  for (const x of [0, 276]) wash(c, x, 420, 64, 600, '#071012ed')
  return c
}

function ground() {
  const c = tiles(2200, 1600, 200, '#1f2c35', '#354650')
  wash(c, 1100, 0, 2100, 64, '#05090bec')
  for (const x of [230, 1970]) {
    wash(c, x, 140, 145, 850, '#efae7555')
    wash(c, x, 180, 48, 500, '#fac58c55')
  }
  for (const x of [465, 1735]) {
    wash(c, x, 765, 109, 392, '#e1996c39')
    wash(c, x, 739, 37, 330, '#ffc28435')
  }
  for (const x of [500, 1100, 1700]) {
    wash(c, x, 260, 205, 555, '#abcdda3d')
    wash(c, x, 320, 80, 485, '#b8d7dc25')
  }
  for (const x of [750, 1450]) {
    c.fillStyle = '#081115'
    c.fillRect(x - 12, 5, 24, 1595)
    for (let y = 10; y < 1600; y += 10) {
      c.fillStyle = '#27363f'
      c.fillRect(x - 10, y, 20, 5)
    }
    c.fillStyle = '#a49976'
    c.fillRect(x - 19, 20, 3, 1580)
    c.fillRect(x + 16, 20, 3, 1580)
    for (let y = 100; y <= 900; y += 200) {
      c.fillStyle = '#f6e1be'
      c.fillRect(x - 3, y, 6, 40)
      wash(c, x, y + 22, 34, 80, '#ffdea63f')
    }
  }
  // Recessed steel firing line and rubber mat, with a worn chevron stencil.
  c.fillStyle = '#121b21'
  c.fillRect(770, 866, 660, 734)
  for (let x = 770; x < 1430; x += 5) {
    c.fillStyle = '#233039'
    c.fillRect(x, 870, 2, 730)
  }
  c.fillStyle = '#8b999b'
  c.fillRect(770, 854, 660, 2)
  c.fillStyle = '#9b916f'
  c.fillRect(770, 862, 660, 4)
  for (const x of [824, 1376]) {
    for (let y = 900; y < 1600; y += 36) {
      c.beginPath()
      c.moveTo(x - 30, y)
      c.lineTo(x, y - 12)
      c.lineTo(x + 30, y)
      c.lineWidth = 7
      c.strokeStyle = '#90825e'
      c.stroke()
    }
  }
  for (let x = 870; x <= 1330; x += 10) {
    c.fillStyle = '#758589'
    c.fillRect(x, 868, 2, x % 50 ? 5 : 11)
  }
  const rand = seeded(506)
  const grain = canvas(256)
  const noise = grain.createImageData(256, 256)
  for (let i = 0; i < noise.data.length; i += 4) {
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = rand() * 255
    noise.data[i + 3] = 20
  }
  grain.putImageData(noise, 0, 0)
  c.fillStyle = c.createPattern(grain.canvas, 'repeat')
  c.fillRect(0, 0, 2200, 1600)
  return c
}

// A studio reflection on the sphere with two curved softboxes. Matcaps
// keep the silhouette identical at every location in the target field.
function enamel() {
  const c = canvas(256)
  const g = c.createRadialGradient(112, 92, 18, 128, 128, 132)
  for (const [p, color] of [
    [0, '#ff7855'],
    [0.48, '#ff4227'],
    [0.78, '#ef1b1e'],
    [0.91, '#ae0b23'],
    [1, '#ff6556'],
  ])
    g.addColorStop(p, color)
  c.fillStyle = g
  c.fillRect(0, 0, 256, 256)
  wash(c, 128, 199, 133, 62, '#7b0018ab')
  wash(c, 71, 60, 88, 62, '#ffe39ad3')
  c.lineCap = 'round'
  for (const [r, offset, length, width, paint] of [
    [91, 3.66, 4.26, 17, '#fff5d9f9'],
    [91, 4.47, 4.67, 12, '#fffbe6cf'],
    [115, 5.5, 6.55, 5, '#fff8d4bb'],
    [125, 0, 2 * Math.PI, 9, '#ffb779c7'],
  ]) {
    c.beginPath()
    c.arc(128, 128, r, offset, length)
    c.strokeStyle = paint
    c.lineWidth = width
    c.stroke()
  }
  return c
}

function buildRoom(scene, add, plane) {
  const boxes = []
  function box(x, y, z, w, h, d, color, angle = 0) {
    boxes.push({ x, y, z, w, h, d, color, angle })
  }
  function panel(c) {
    return new T.MeshBasicMaterial({ map: texture(c) })
  }
  function face(material, w, h, x, y, z, ry = 0, rx = 0) {
    const m = add(plane, material)
    m.position.set(x, y, z)
    m.scale.set(w, h, 1)
    m.rotation.set(rx, ry, 0)
  }
  const wall = panel(backstop()),
    side = panel(flank()),
    badge = panel(column())
  face(panel(ground()), 22, 16, 0, 0, -4, 0, -Math.PI / 2)
  face(panel(tiles(1100, 800, 100, '#17212a', '#0c151a')), 22, 16, 0, 8.4, -4, 0, Math.PI / 2)
  face(wall, 18, 8.4, 0, 4.2, -12)
  face(side, 22, 8.4, 0, 4.2, 4, Math.PI)
  const deep = 0x10181e,
    steel = 0x263540,
    edge = 0x556972,
    strip = 0xffd490
  for (const s of [-1, 1]) {
    face(side, 14, 8.4, 11 * s, 4.2, -3, (-s * Math.PI) / 2)
    face(badge, Math.SQRT2 * 2, 8.4, 10 * s, 4.2, -11, (-s * Math.PI) / 4)
    for (const x of [8.94, 10.87]) {
      const z = x - 20.9
      box(x * s, 4.2, z, 0.32, 8.4, 0.46, deep, (-s * Math.PI) / 4)
      box((x - 0.22) * s, 4.2, z + 0.22, 0.19, 8.4, 0.23, steel, (-s * Math.PI) / 4)
      box((x - 0.31) * s, 4.2, z + 0.31, 0.09, 7.26, 0.1, strip, (-s * Math.PI) / 4)
      for (const y of [0.67, 2.05, 6.35, 7.73])
        box((x - 0.18) * s, y, z + 0.18, 0.38, 0.13, 0.53, deep, (-s * Math.PI) / 4)
    }
    for (let i = 0; i <= 4; i++) {
      const z = -10 + 3.5 * i
      box(s * 10.85, 4.2, z, 0.38, 8.4, 0.38, deep)
      box(s * 10.72, 4.2, z, 0.31, 8.4, 0.13, edge)
      for (const y of [0.5, 7.54]) {
        box(s * 10.55, y, z, 0.45, 0.7, 0.4, steel)
      }
      if (i < 4) {
        box(s * 10.85, 0.38, z + 1.75, 0.18, 0.05, 2.94, strip)
        box(s * 10.58, 7.36, z + 1.75, 0.55, 0.28, 3.5, deep)
        box(s * 10.47, 7.18, z + 1.75, 0.29, 0.09, 2.75, 0xd3edf4)
      }
    }
    box(s * 10.69, 2.41, -3, 0.4, 0.28, 14, deep)
    box(s * 10.56, 2.55, -3, 0.42, 0.04, 14, edge)
    box(s * 10.69, 0.22, -3, 0.54, 0.35, 14, deep)
    box(s * 6, 8.15, -4, 0.38, 0.5, 16, steel)
    for (let i = 0; i < 6; i++) box(s * 6, 7.88, -10.68 + i * 2.64, 0.18, 0.05, 2.22, 0xbedae5)
  }
  for (let z = -11.6; z < 4; z += 2.64) {
    box(0, 8.14, z, 22, 0.4, 0.28, deep)
    box(0, 7.96, z, 22, 0.06, 0.35, steel)
  }
  for (const z of [-11.79, 3.74]) {
    box(0, 0.16, z, 18, 0.32, 0.54, deep)
    box(0, 0.34, z, 18, 0.05, 0.5, edge)
    box(0, 7.79, z, 18, 0.67, 0.7, deep)
    box(0, 8.13, z, 18, 0.12, 0.74, steel)
    for (const x of [-6, 0, 6]) {
      box(x, 0.18, z + 0.28, 4.2, 0.03, 0.02, 0x7b8e93)
      box(x, 7.39, z + 0.16, 3.95, 0.13, 0.39, 0xcceaf2)
    }
  }
  // Shade the structural profiles and strips with one instanced draw.
  const profile = new T.BoxGeometry()
  const colors = []
  const normal = profile.getAttribute('normal')
  for (let i = 0; i < normal.count; i++) {
    const value = normal.getY(i) > 0 ? 1.4 : normal.getY(i) < 0 ? 0.72 : normal.getX(i) ? 0.56 : 1
    colors.push(value, value, value)
  }
  profile.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const frame = new T.InstancedMesh(
    profile,
    new T.MeshBasicMaterial({ vertexColors: true }),
    boxes.length,
  )
  const tr = new T.Object3D()
  boxes.forEach(({ x, y, z, w, h, d, color, angle }, i) => {
    tr.position.set(x, y, z)
    tr.rotation.y = angle
    tr.scale.set(w, h, d)
    tr.updateMatrix()
    frame.setMatrixAt(i, tr.matrix)
    frame.setColorAt(i, new T.Color(color))
  })
  scene.add(frame)
}

export function rangeArt() {
  const scene = new T.Scene()
  scene.background = new T.Color(0x11181f)
  function add(geo, material) {
    const m = new T.Mesh(geo, material)
    scene.add(m)
    return m
  }
  const plane = new T.PlaneGeometry()
  buildRoom(scene, add, plane)
  const cap = enamel()
  const skins = [texture(cap)]
  for (let hp = 1; hp <= 3; hp++) {
    const c = canvas(256)
    c.drawImage(cap.canvas, 0, 0)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#48091d'
      c.fillRect(65 + i * 45, 171, 36, 23)
      if (i < hp) {
        c.fillStyle = '#fffcdf'
        c.fillRect(69 + i * 45, 175, 28, 15)
      }
    }
    skins.push(texture(c))
  }
  const shade = canvas(96)
  wash(shade, 48, 48, 48, 48, '#030709ec')
  const oval = texture(shade)
  const sphere = new T.SphereGeometry(1, 48, 28)
  function ball() {
    const body = add(sphere, new T.MeshMatcapMaterial({ matcap: skins[0] }))
    const shadow = add(
      plane,
      new T.MeshBasicMaterial({ map: oval, transparent: true, depthWrite: false }),
    )
    shadow.rotation.x = -Math.PI / 2
    return { body, shadow }
  }
  const ringGeo = new T.RingGeometry(0.92, 1, 44)
  const chipGeo = new T.OctahedronGeometry(1)
  function pop() {
    const ring = add(
      ringGeo,
      new T.MeshBasicMaterial({ color: 0xffd7ac, transparent: true, depthWrite: false }),
    )
    const chips = new T.InstancedMesh(chipGeo, new T.MeshBasicMaterial(), 12)
    chips.frustumCulled = false
    for (let i = 0; i < 12; i++)
      chips.setColorAt(i, new T.Color([0xff4c35, 0xffe8bd, 0xff8553][i % 3]))
    scene.add(chips)
    return { ring, chips }
  }
  const balls = [],
    pops = [],
    tr = new T.Object3D()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function update(targets, time, bursts = []) {
    while (balls.length < targets.length) balls.push(ball())
    for (const [i, b] of balls.entries()) {
      const { body, shadow } = b
      const target = targets[i]
      body.visible = shadow.visible = !!target
      if (!target) continue
      const { id, x, y, z, r, hp, maxHp } = target
      if (id === b.id && hp < b.hp) b.hit = time
      if (id !== b.id || time < b.hit) b.hit = undefined
      b.hp = hp
      b.id = id
      body.material.matcap = skins[maxHp === 3 ? hp : 0] || skins[0]
      const flash = !reduced.matches && time >= b.hit ? Math.max(0, 1 - 12 * (time - b.hit)) : 0
      body.material.color.setScalar(1 + flash * 4)
      body.position.set(x, y, z)
      body.scale.setScalar(r)
      const w = 2.6 * r + 0.43 * y
      shadow.position.set(x, 0.008, z)
      shadow.scale.set(w, w, 1)
      shadow.material.opacity = 0.94 / (1 + y * 0.85)
    }
    while (pops.length < bursts.length) pops.push(pop())
    for (const [i, p] of pops.entries()) {
      const { ring, chips } = p
      const b = bursts[i]
      ring.visible = !!b && b.age < 0.18
      chips.visible = !!b && b.age < 0.35 && !reduced.matches
      if (!b) continue
      const { x, y, z, r, age } = b
      ring.position.set(x, y, z)
      ring.lookAt(0, 1.62, 0)
      ring.scale.setScalar(r * (reduced.matches ? 1 : 1 + age * 3.6))
      ring.material.opacity = Math.max(0, 0.86 - 4.8 * age)
      if (!chips.visible) continue
      const q = age / 0.35
      chips.position.set(x, y, z)
      for (let j = 0; j < 12; j++) {
        const a = j * 2.4 + x,
          d = r * (0.72 + q * (1.1 + 0.58 * (j % 4)))
        tr.position.set(d * Math.cos(a), d * Math.sin(a) - 4.9 * age * age, d * Math.sin(j) * 0.58)
        tr.rotation.set(a + q * 5, a + q * 8, a)
        tr.scale.set(0.23, 0.11, 0.07).multiplyScalar(r * (1 - q))
        tr.updateMatrix()
        chips.setMatrixAt(j, tr.matrix)
      }
      chips.instanceMatrix.needsUpdate = true
    }
  }
  function dispose() {
    const resources = new Set([...skins, oval, plane, sphere, ringGeo, chipGeo])
    scene.traverse((m) => {
      if (!m.isMesh) return
      if (m.isInstancedMesh) m.dispose()
      resources.add(m.geometry)
      resources.add(m.material)
      if (m.material.map) resources.add(m.material.map)
    })
    scene.clear()
    for (const resource of resources) resource.dispose()
  }
  return { scene, update, dispose }
}
