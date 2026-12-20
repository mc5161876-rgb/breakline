import * as T from './three.js'
import { seeded, texture } from './land-surface.js'

// A single strip beyond the edge of the existing sand texture. Work orders,
// gauges and displays share the same batch and do not take any label slots.
export const strip = 192
const half = Math.PI / 2
const panels = {
  lift: [0, 366],
  dispatch: [366, 376],
  load: [742, 316],
  pressure: [1058, 188],
  order: [1246, 150],
  trip: [1396, 182],
  notice: [1578, 182],
}
const paper = '#e7d5aa',
  ink = '#213337',
  signal = '#ffca66',
  rust = '#a2371e',
  blue = '#9efbfa'
function print(c, name, w) {
  const rect = (x, y, a, b, t) => {
    c.fillStyle = t
    c.fillRect(x, y, a, b)
  }
  const text = (x, y, s, size = 16, t = paper) => {
    c.font = 'bold ' + size + 'px monospace'
    c.fillStyle = t
    c.fillText(s, x, y)
  }
  const line = (p, t, width = 3) => {
    c.beginPath()
    c.moveTo(p[0], p[1])
    for (let j = 2; j < p.length; j += 2) c.lineTo(p[j], p[j + 1])
    c.lineWidth = width
    c.strokeStyle = t
    c.stroke()
  }
  function dot(x, y, r, t) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = t
    c.fill()
  }
  rect(0, 0, w, strip, ink)
  if (name === 'pressure') {
    // The dial sits inside a square enamel mounting plate.
    dot(94, 96, 87, '#877450')
    dot(94, 96, 82, paper)
    for (let i = -20; i <= 20; i++) {
      const a = 0.111 * i
      const point = (r) => [94 + r * Math.sin(a), 96 - r * Math.cos(a)]
      line([...point(i % 5 ? 63 : 56), ...point(73)], i > 12 ? rust : ink, i % 5 ? 2 : 4)
      if (i % 5 === 0) {
        const [x, y] = point(45)
        text(x - 4, y + 5, String(4 + i / 5), 14, ink)
      }
    }
    text(77, 150, 'BAR', 18, ink)
  } else if (name === 'order') {
    rect(0, 0, w, strip, paper)
    text(11, 27, 'SERVICE', 21, ink)
    rect(10, 35, w - 18, 5, rust)
    text(13, 58, 'SHIFT /  2', 15, rust)
    for (let y = 73; y <= 164; y += 15) {
      rect(13, y, 111, 2, '#b09774')
      rect(15, y - 11, 8, 9, '#ab9168')
      rect(29, y - 8, 53 + ((y * 711) % 37), 4, '#64493b')
    }
    c.translate(84, 133)
    c.rotate(-0.26)
    rect(-5, -4, 60, 24, rust)
    text(1, 14, 'PASS', 18, '#f0e1be')
  } else if (name === 'trip' || name === 'notice') {
    const power = name === 'trip'
    rect(0, 0, w, strip, power ? '#eac763' : '#e9e1be')
    rect(6, 7, w - 12, 42, power ? ink : rust)
    text(power ? 18 : 12, 37, power ? '440 V' : 'HOT LINE', power ? 31 : 29, paper)
    if (power) {
      line([89, 58, 34, 145, 148, 145, 89, 58], ink, 6)
      line([97, 85, 78, 109, 98, 109, 83, 135], ink, 8)
    } else {
      for (let j = 0; j < 3; j++) {
        const x = 53 + j * 35
        line([x, 124, x + 8, 109, x - 6, 91, x + 4, 70], rust, 7)
      }
      rect(32, 135, 117, 7, ink)
    }
    text(power ? 17 : 23, 174, power ? 'ISOLATE' : 'CAUTION', 20, ink)
  } else {
    const pump = name === 'lift',
      control = name === 'dispatch'
    const tint = pump ? blue : signal
    rect(0, 0, w, strip, pump ? '#0e3032' : control ? '#272e2f' : '#312925')
    for (let x = 14; x < w - 8; x += 16) rect(x, 52, 1, 124, '#d9e6a433')
    for (let y = 54; y < 180; y += 14) rect(12, y, w - 24, 1, '#d9e6a433')
    rect(10, 10, w - 20, 34, tint)
    text(
      18,
      35,
      pump ? 'P-03   /   LIFT' : control ? 'R-17  /  DISPATCH' : 'G-17  /  LOAD',
      23,
      ink,
    )
    for (let x = w - 82; x < w - 21; x += 13) rect(x, 19, 8, 15, ink)
    if (control) {
      // Three linked bays, with no player markers or interactive prompts.
      line([82, 72, 189, 72, 189, 150, 291, 150], paper, 5)
      line([31, 94, 160, 94, 160, 123, 335, 123], tint, 3)
      for (const [x, y, id] of [
        [76, 81, 'G17'],
        [178, 111, 'R17'],
        [295, 136, 'P03'],
      ]) {
        rect(x - 33, y - 20, 66, 40, tint)
        rect(x - 29, y - 16, 58, 32, ink)
        text(x - 20, y + 8, id, 22, paper)
      }
      for (let i = 0; i < 12; i++) rect(22 + 11 * i, 161, 7, i % 3 ? 9 : 15, paper)
      text(248, 78, 'SECTOR 4', 19, paper)
    } else if (pump) {
      text(16, 92, '6.42', 37, blue)
      text(18, 114, 'BAR', 18, paper)
      text(16, 161, 'INLET', 21, paper)
      for (let i = 0; i < 40; i++) rect(114 + i * 6, 64, 4, 13, i < 31 ? blue : '#799588')
      const path = []
      for (let j = 0; j < 120; j++)
        path.push(113 + 2 * j, 125 + 11 * Math.sin(j * 0.33) + 21 * Math.sin(j * 0.11))
      line(path, blue, 4)
    } else {
      for (let j = 0; j < 3; j++) {
        text(19, 87 + j * 38, 'L' + (j + 1), 23, paper)
        for (let i = 0; i < 22; i++)
          rect(59 + 11 * i, 66 + 38 * j, 8, 21, i < [18, 14, 17][j] ? signal : '#7f7048')
      }
    }
    for (let y = 49; y < strip; y += 4) rect(0, y, w, 1, '#00000035')
  }
}

// Preserve the original yard texel density. The quads below only carry
// the printing, their solid backing and bevels live in the steel batch.
export function sheet(k, scene, c, width, depth) {
  const columns = c.canvas.width,
    rows = c.canvas.height
  const end = rows - strip
  c.resetTransform()
  for (const [name, [x, w]] of Object.entries(panels)) {
    c.save()
    c.translate(x, end)
    c.beginPath()
    c.rect(0, 0, w, strip)
    c.clip()
    print(c, name, w)
    c.restore()
  }
  const pos = [],
    uv = [],
    idx = [],
    rgb = []
  function quad(m, w, h, x, y, sx, sy, gain) {
    const start = pos.length / 3
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const v = new T.Vector3(w * (a - 0.5), h * (b - 0.5), 0).applyMatrix4(m)
      pos.push(v.x, v.y, v.z)
      rgb.push(gain, gain, gain)
      uv.push((x + sx * a) / columns, 1 - (y + sy * (1 - b)) / rows)
    }
    idx.push(start, start + 1, start + 2, start + 2, start + 3, start)
  }
  quad(new T.Matrix4().makeRotationX(-half), width, depth, 0, 0, columns, end, 1)
  function stamp(name, x, y, z, w, h, turn = 0, pitch = 0, roll = 0) {
    const [u, span] = panels[name]
    const m = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(pitch, turn, roll, 'YXZ'))
      .setPosition(x, y, z)
    const lit = ['lift', 'dispatch', 'load'].includes(name)
    quad(
      m.premultiply(k.currentTransform()),
      w,
      h,
      u + 5,
      end + 6,
      span - 10,
      strip - 12,
      lit ? 2.38 : 1.13,
    )
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const floor = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ map: texture(c), roughness: 0.99, vertexColors: true }),
    )
    floor.receiveShadow = true
    floor.name = 'landscape • sand'
    scene.add(floor)
  }
  return { stamp, finish }
}

// Two service bays cast in the dusty yard. Leave a scuffed threshold and
// a gravel fringe, with drain slots only on the wet side of the plant.
export function aprons(c) {
  const random = seeded(172)
  for (const s of [-1, 1]) {
    const pump = s > 0
    c.save()
    if (!pump) c.rotate(Math.PI)
    const x = pump ? 7.16 : 7.11,
      z = pump ? 6.91 : 6.99,
      w = pump ? 5.68 : 5.98,
      h = pump ? 8.46 : 7.34
    c.fillStyle = pump ? '#8a8170bf' : '#8f6c4ad0'
    c.fillRect(x, z, w, h)
    c.save()
    c.beginPath()
    c.rect(x, z, w, h)
    c.clip()
    for (let j = 0; j < 600; j++) {
      c.fillStyle = j % 3 ? '#473c3011' : '#e1d4bc16'
      c.fillRect(x + w * random(), z + h * random(), 0.04 + 0.61 * random(), 0.01 + 0.15 * random())
    }
    for (let i = 0; i <= 4; i++) {
      c.fillStyle = '#4634217d'
      c.fillRect(x + (i * w) / 4, z, 0.033, h)
      c.fillRect(x, z + (i * h) / 4, w, 0.027)
      c.fillStyle = '#e3d9b048'
      c.fillRect(x + (i * w) / 4 + 0.034, z, 0.031, h)
      c.fillRect(x, z + (i * h) / 4 + 0.034, w, 0.031)
    }
    for (const [u, v, a, b] of pump
      ? [
          [11.87, 8.74, 1.19, 1.71],
          [10.45, 12.04, 2.55, 0.77],
        ]
      : [
          [10.9, 9.96, 1.49, 2.14],
          [7.78, 13.5, 1.01, 0.97],
        ]) {
      for (let i = 1; i < 14; i++) {
        c.fillStyle = '#2515071b'
        const p = i * 0.028
        c.fillRect(u - a / 2 - p, v - b / 2 - p, a + 2 * p, b + 2 * p)
      }
      c.strokeStyle = '#efc677ae'
      c.lineWidth = 0.059
      c.strokeRect(u - a / 2 - 0.28, v - b / 2 - 0.28, a + 0.56, b + 0.56)
      for (let i = 0; i < 53; i++) {
        const px = u + (random() - 0.5) * (a + 0.84),
          pz = v + (random() - 0.5) * (b + 0.75)
        c.beginPath()
        c.ellipse(px, pz, 0.06 + 0.12 * random(), 0.084 * random(), 0.34, 0, Math.PI * 2)
        c.fillStyle = '#3728154a'
        c.fill()
      }
    }
    if (pump) {
      c.fillStyle = '#524a3d'
      c.fillRect(7.62, 11.23, 4.66, 0.24)
      c.fillStyle = '#1d2325'
      for (let n = 0; n < 38; n++) c.fillRect(7.69 + n * 0.12, 11.258, 0.071, 0.185)
    } else {
      c.fillStyle = '#3d332a98'
      c.fillRect(8.05, 7.47, 1.43, 3.07)
      c.fillStyle = '#2c2217a6'
      for (let j = 0; j < 26; j++) c.fillRect(8.12, 7.56 + j * 0.11, 1.28, 0.048)
    }
    c.restore()
    c.restore()
  }
}
