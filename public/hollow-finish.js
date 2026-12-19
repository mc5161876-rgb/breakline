// The mansion has two custom surfaces. Draw the wall covering at full scale
// and pack the smaller furnishings into one atlas shared by all the rooms.
import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'

const turn = Math.PI * 2
function ring(c, x, y, radius, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.arc(x, y, radius, 0, turn)
  c.stroke()
}

// Build seamless, mottled dye at a few scales. Fibres and worn spots are
// baked on load and shared by the entire library in one draw call.
function age(c, r) {
  c.save()
  c.globalCompositeOperation = 'soft-light'
  for (const n of [8, 36, 128, 1024]) {
    const grain = canvas(n + 1)
    const pixels = grain.createImageData(n + 1, n + 1)
    const data = pixels.data
    for (let y = 0; y <= n; y++)
      for (let x = 0; x <= n; x++) {
        const i = 4 * (y * (n + 1) + x)
        const v = x === n || y === n ? data[4 * ((y % n) * (n + 1) + (x % n))] : 255 * r()
        data[i] = data[i + 1] = data[i + 2] = v
        data[i + 3] = 255
      }
    grain.putImageData(pixels, 0, 0)
    c.globalAlpha = n === 1024 ? 0.45 : 0.34
    c.drawImage(grain.canvas, -512 / n, -512 / n, 1024 + 1024 / n, 1024 + 1024 / n)
  }
  c.restore()
}

// Layout repeats on the vertical seams between rolls. Draw through the
// edges of the tile so the scrolling foliage closes across the seam.
export function damask() {
  const c = canvas(1024),
    r = seeded(937)
  c.fillStyle = '#738880'
  c.fillRect(0, 0, 1024, 1024)
  const leaf = new Path2D(
    'M0 -74 C18 -51 0 -28 6 -22 C27 -57 52 -27 27 -18 Q35 -36 18 -24 C-3 -4 42 2 38 -14 C53 0 26 22 9 4 Q3 17 18 22 Q3 30 0 44Z',
  )
  const vine = new Path2D(
    'M0 -89 C19 -48 54 -80 58 -27 C62 18 20 17 31 44 C42 74 58 29 36 38 Q50 45 38 51 C18 30 66 13 64 42 Q66 63 34 72 Q5 77 0 98',
  )
  for (let j = -1; j <= 8; j++)
    for (let i = -1; i <= 8; i++) {
      c.save()
      c.translate(64 + i * 128 + (j % 2) * 64, j * 128)
      for (let side = 0; side < 2; side++) {
        c.scale(-1, 1)
        c.fillStyle = '#34463f'
        c.fill(leaf)
        c.strokeStyle = '#354741'
        c.lineWidth = 4
        c.stroke(vine)
        c.lineWidth = 1
        c.strokeStyle = '#c9b684ab'
        c.stroke(leaf)
        c.stroke(vine)
        for (let k = 0; k < 4; k++) {
          c.beginPath()
          c.ellipse(29 + k * 7, -54 + k * 4, 3.8, 12, -0.34 + k * 0.1, 0, turn)
          c.fill()
        }
      }
      ring(c, 0, -8, 5, '#bca57c', 2)
      c.restore()
    }
  // Faded edges, lifted seams and slivers of exposed plaster.
  for (let x = 0; x < 1024; x += 128) {
    const band = c.createLinearGradient(x, 0, x + 128, 0)
    band.addColorStop(0, '#dac8a253')
    band.addColorStop(0.08, '#6250390e')
    band.addColorStop(0.92, '#1d110c05')
    band.addColorStop(1, '#33251880')
    c.fillStyle = band
    c.fillRect(x, 0, 128, 1024)
    c.fillStyle = '#221c1777'
    c.fillRect(x, 0, 2, 1024)
    for (let i = 0; i < 3; i++) {
      const y = 116 + 790 * r(),
        w = 4 + r() * 20,
        h = 14 + r() * 77
      const stain = c.createRadialGradient(x, y, 0, x, y, h * 1.5)
      stain.addColorStop(0, '#23170bd9')
      stain.addColorStop(1, '#3e331800')
      c.fillStyle = stain
      c.fillRect(x - h * 1.5, y - h * 1.5, h * 3, h * 3)
      for (let j = 0; j < 8; j++) {
        c.fillStyle = '#35271625'
        c.fillRect(x + r() * w, y, r() * 5, h * (1 + r()))
      }
      c.beginPath()
      for (let k = 0; k < 85; k++) {
        const a = (turn * k) / 85,
          d = 0.5 + 0.15 * Math.sin(a * 11) + 0.4 * r()
        c.lineTo(x + Math.cos(a) * w * d, y + Math.sin(a) * h * d)
      }
      c.strokeStyle = '#2e231b'
      c.lineWidth = 4
      c.stroke()
      c.fillStyle = '#ac9980'
      c.fill()
      c.fillStyle = '#e6d0a1'
      c.fillRect(x + 1, y - h * 0.53, 2, h * 0.9)
    }
  }
  age(c, r)
  return texture(c)
}

function rosette(c, x, y, radius, n, edge, ink) {
  c.save()
  c.translate(x, y)
  c.scale(radius / 100, radius / 100)
  c.lineWidth = 3
  c.strokeStyle = edge
  c.fillStyle = ink
  for (let i = 0; i < n; i++) {
    c.rotate(turn / n)
    c.beginPath()
    c.moveTo(0, 98)
    c.quadraticCurveTo(-9, 80, -124 / n, 61)
    c.lineTo(0, 23)
    c.lineTo(124 / n, 61)
    c.quadraticCurveTo(9, 80, 0, 98)
    c.fill()
    c.stroke()
  }
  ring(c, 0, 0, 19, edge, 5)
  ring(c, 0, 0, 9, edge, 3)
  c.restore()
}

function runner(c, r) {
  c.fillStyle = '#83303b'
  c.fillRect(0, 0, 512, 512)
  c.fillStyle = '#295362'
  c.fillRect(0, 512, 512, 512)
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 7; i++) rosette(c, 64 + 64 * i, 32 + 64 * j, 28, 6, '#b67950', '#582d33')
  const gold = '#d6b06e',
    navy = '#243035'
  for (const y of [256, 768]) {
    for (const x of [0, 512]) rosette(c, x, y, 139, 12, gold, navy)
    for (const s of [-1, 1]) {
      rosette(c, 256, y + s * 178, 51, 10, gold, navy)
      for (const x of [132, 380]) rosette(c, x, y + s * 135, 52, 8, gold, '#522828')
    }
    c.save()
    c.translate(256, y)
    c.rotate(Math.PI / 4)
    c.fillStyle = navy
    c.fillRect(-93, -93, 186, 186)
    c.lineWidth = 4
    c.strokeStyle = gold
    c.strokeRect(-93, -93, 186, 186)
    c.restore()
    rosette(c, 256, y, 112, 12, gold, y < 512 ? '#762732' : '#385c6b')
    rosette(c, 256, y, 48, 7, gold, navy)
  }
  for (const x of [32, 480]) {
    c.fillStyle = navy
    c.fillRect(x - 32, 0, 64, 1024)
    for (const i of [-28, -21, 21, 28]) {
      c.fillStyle = gold
      c.fillRect(x + i, 0, 2, 1024)
    }
    for (let j = 0; j < 24; j++) rosette(c, x, ((j + 0.5) * 1024) / 24, 19, 7, gold, '#803331')
  }
  for (let i = 0; i < 1024; i++) {
    c.fillStyle = i % 2 ? '#160b1759' : '#f5cea023'
    c.fillRect(0, i, 512, 1)
    c.fillStyle = '#dfc19d39'
    c.fillRect(60 + r() * 331, i, 5 + r() * 65, 1)
  }
}

function dial(c) {
  c.save()
  c.translate(768, 256)
  const face = c.createRadialGradient(0, 0, 88, 0, 0, 255)
  face.addColorStop(0, '#f9deae')
  face.addColorStop(0.76, '#dbc293')
  face.addColorStop(1, '#644636')
  c.fillStyle = face
  c.beginPath()
  c.arc(0, 0, 254, 0, turn)
  c.fill()
  const ink = '#382122'
  for (const radius of [72, 77, 150, 154, 224, 239, 245])
    ring(c, 0, 0, radius, ink, radius === 239 ? 4 : 2)
  rosette(c, 0, 0, 66, 12, '#987142', '#c7a26a')
  c.fillStyle = ink
  c.textAlign = 'center'
  c.font = 'bold 32px serif'
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0)
      c.fillText(
        ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i / 5],
        0,
        -173,
      )
    c.fillRect(-1, -234, 2, i % 5 ? 7 : 21)
    c.rotate(turn / 60)
  }
  c.restore()
}

function spine(c, i) {
  c.save()
  c.translate(512 + (i % 8) * 64, 512 + Math.floor(i / 8) * 256)
  const coat = [
    '#682726',
    '#27504a',
    '#765331',
    '#342738',
    '#392920',
    '#7b6a4f',
    '#43171c',
    '#664436',
  ]
  c.fillStyle = coat[i % 8]
  c.fillRect(0, 0, 64, 256)
  const foil = i % 4 ? '#dbb273' : '#b19061'
  c.strokeStyle = foil
  c.lineWidth = 1.1
  c.strokeRect(7, 7, 50, 242)
  for (const y of [22, 58, 108, 207, 234]) {
    c.fillStyle = '#210f0a'
    c.fillRect(0, y, 64, 5)
    c.fillStyle = foil
    c.fillRect(0, y, 64, 2)
    c.fillRect(0, y - 4, 64, 1)
  }
  c.fillStyle = i % 2 ? '#26181b' : '#48131c'
  c.fillRect(6, 63, 52, 40)
  c.fillStyle = foil
  c.font = 'bold 11px serif'
  c.textAlign = 'center'
  c.fillText(['MORS', 'NOX', 'VITA', 'UMBRA', 'LUX', 'FINIS', 'ORA', 'MARE'][i % 8], 32, 80, 46)
  c.fillText(['IV', 'III', 'II', 'VII', 'IX'][i % 5], 32, 95)
  rosette(c, 32, 151, i < 8 ? 20 : 12, 5 + (i % 4), foil, '#291914')
  if (i >= 8) for (const y of [126, 179]) ring(c, 32, y, 4, foil, 2)
  const shadow = c.createLinearGradient(0, 0, 64, 0)
  for (const [p, col] of [
    [0, '#090204e0'],
    [0.14, '#170a0b47'],
    [0.37, '#f6c99e40'],
    [0.78, '#1e100d1a'],
    [1, '#120a09cb'],
  ])
    shadow.addColorStop(p, col)
  c.fillStyle = shadow
  c.fillRect(0, 0, 64, 256)
  c.restore()
}

export function furnishings(scene) {
  const c = canvas(1024),
    r = seeded(1362)
  runner(c, r)
  dial(c)
  for (let i = 0; i < 16; i++) spine(c, i)
  age(c, r)
  // The dial sits on its own disc. Cut away the four corners after ageing.
  c.save()
  c.beginPath()
  c.rect(512, 0, 512, 512)
  c.arc(768, 256, 254, 0, turn, true)
  c.clip('evenodd')
  c.clearRect(512, 0, 512, 512)
  c.restore()
  const pos = [],
    uv = []
  function patch(x, y, z, width, height, yaw, pitch, rect) {
    const [sx, sy, sw, sh] = rect
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 1],
      [0, 1],
      [0, 0],
    ]) {
      const a = (u - 0.5) * width,
        b = (v - 0.5) * height
      pos.push(
        x + a * Math.cos(yaw) + b * Math.sin(yaw) * Math.sin(pitch),
        y + b * Math.cos(pitch),
        z - a * Math.sin(yaw) + b * Math.cos(yaw) * Math.sin(pitch),
      )
      uv.push((sx + 1 + u * (sw - 2)) / 1024, 1 - (sy + 1 + (1 - v) * (sh - 2)) / 1024)
    }
  }
  return {
    dial(s) {
      patch(0, 3.06, s * 8.229, 2.28, 2.28, s === 1 ? 0 : Math.PI, 0, [512, 0, 512, 512])
    },
    book(wide, x, y, z, w, h, d) {
      const i = Math.floor(r() * 16)
      for (const s of [-1, 1])
        patch(
          wide ? x : x + s * (w / 2 + 0.004),
          y,
          wide ? z + s * (d / 2 + 0.004) : z,
          wide ? w : d,
          h,
          wide ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2,
          0,
          [512 + (i % 8) * 64, 512 + Math.floor(i / 8) * 256, 64, 256],
        )
    },
    rug(x, y, z, w, h, angle = 0, blue = false) {
      const pitch = angle - Math.PI / 2
      // The red and blue medallions distinguish the two starting halls.
      const pieces = Math.max(1, Math.round(h / w))
      for (let i = 0; i < pieces; i++) {
        const offset = ((i + 0.5 - pieces / 2) * h) / pieces
        patch(
          x,
          y + offset * Math.cos(pitch),
          z + offset * Math.sin(pitch),
          w,
          h / pieces,
          0,
          pitch,
          [0, blue ? 512 : 0, 512, 512],
        )
      }
    },
    bake() {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.computeVertexNormals()
      const map = texture(c)
      const mesh = new T.Mesh(
        g,
        new T.MeshStandardMaterial({ map, roughness: 0.84, alphaTest: 0.5 }),
      )
      mesh.name = 'Hollow • leather, damask runners and clockwork'
      scene.add(mesh)
    },
  }
}
