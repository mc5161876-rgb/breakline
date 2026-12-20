// Small in-world prints. All four series share the landscape's label
// texture, get weathered with it and have no work to do during a match.
const cream = '#fff0ce',
  ink = '#172e3b',
  teal = '#0d655d',
  yellow = '#ffc64d'

function print(c, paper) {
  function rect(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function disk(color, x, y, r, ry = r, turn = 0) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, r, ry, turn, 0, 2 * Math.PI)
    c.fill()
  }
  function path(color, width, x, y, ...points) {
    c.beginPath()
    c.moveTo(x, y)
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    if (width) {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    } else {
      c.closePath()
      c.fillStyle = color
      c.fill()
    }
  }
  function text(color, value, x, y, w, size, font = '900') {
    c.font = font + ' ' + size + 'px ' + (font === '900' ? 'Arial,sans-serif' : 'Georgia,serif')
    c.fillStyle = color
    c.textAlign = 'center'
    c.save()
    c.translate(x, y)
    c.scale(w / c.measureText(value).width, 1)
    c.fillText(value, 0, 0)
    c.restore()
  }
  function frame(color, i = 14, width = 8) {
    c.lineWidth = width
    c.strokeStyle = color
    c.strokeRect(i, i, 512 - 2 * i, 512 - 2 * i)
  }
  rect(paper, 0, 0, 512, 512)
  return { rect, disk, path, text, frame }
}

// The same red car as the high catwalk, painted as a winter travel print.
export function tram(c) {
  const { rect, path, disk, text, frame } = print(c, '#92d4d9')
  const coral = '#ed502d',
    ice = '#44759c'
  disk('#ffe89c', 376, 151, 93)
  path(
    cream,
    0,
    0,
    234,
    42,
    201,
    84,
    214,
    180,
    98,
    262,
    196,
    289,
    174,
    419,
    251,
    512,
    230,
    512,
    477,
    0,
    464,
  )
  path(
    ice,
    0,
    0,
    234,
    42,
    201,
    25,
    225,
    75,
    222,
    180,
    98,
    129,
    187,
    161,
    159,
    140,
    214,
    204,
    192,
    165,
    250,
    0,
    371,
  )
  path(
    ice,
    0,
    130,
    278,
    180,
    235,
    231,
    216,
    206,
    246,
    304,
    221,
    280,
    242,
    365,
    222,
    433,
    258,
    512,
    241,
    512,
    432,
    12,
    445,
  )
  path('#266078', 0, 0, 329, 209, 251, 0, 409)
  for (let i = 0; i < 21; i++) {
    const x = i * 26
    const y = 310 + Math.sin(i * 4) * 25 - Math.min(100, Math.abs(i - 11) * 8)
    path(
      ink,
      0,
      x - 19,
      429,
      x - 11,
      y + 44,
      x - 17,
      y + 48,
      x,
      y,
      x + 16,
      y + 48,
      x + 10,
      y + 44,
      x + 21,
      424,
    )
  }
  for (const i of [0, 7]) path(ink, 4, 0, 263 + i, 512, 90 + i)
  path(ink, 9, 297, 162, 297, 197, 336, 213, 336, 239)
  path(ink, 10, 274, 178, 319, 163)
  path(ink, 0, 267, 214, 398, 214, 414, 267, 405, 338, 268, 338, 255, 265)
  path(coral, 0, 272, 222, 395, 222, 407, 266, 398, 331, 274, 331, 262, 265)
  for (const x of [277, 317, 357]) rect(ink, x, 235, 34, 43)
  path(cream, 8, 269, 291, 404, 291)
  text(cream, '01', 336, 320, 27, 21)
  rect(ink, 0, 393, 512, 119)
  text(cream, 'SUMMIT', 256, 459, 392, 78)
  text(yellow, 'A E R I A L   T R A M W A Y      /      2 8 3 0   M', 256, 484, 389, 16)
  frame(cream)
}

// A sunburst behind the clock tower. The window lights are aligned to
// each stepped facade, including the spire on the bank's paper seal.
export function reserve(c) {
  const gold = '#e5aa5b',
    blue = '#246777'
  const { rect, path, disk, text, frame } = print(c, ink)
  disk(blue, 256, 207, 161)
  for (let i = 0; i <= 28; i++) {
    const a = (Math.PI * i) / 28
    path(gold, 2, 256, 226, 256 + Math.cos(a) * 216, 226 - Math.sin(a) * 198)
  }
  disk(gold, 256, 218, 109)
  disk('#f9db8e', 256, 218, 96)
  for (const s of [-1, 1]) {
    c.save()
    c.translate(256, 0)
    c.scale(s, 1)
    for (const [x, y, w] of [
      [0, 129, 55],
      [66, 254, 36],
      [112, 192, 51],
      [173, 271, 42],
    ]) {
      rect(ink, x, y, w, 394 - y)
      rect(ink, x + w * 0.2, y - 14, w * 0.6, 24)
      rect(ink, x + w * 0.39, y - 27, w * 0.22, 26)
      rect(gold, x + w - 5, y, 3, 379 - y)
      for (let j = 0; j < 3; j++)
        for (let k = y + 14 + j * 2; k < 361; k += 16)
          rect((j + k / 2) % 3 ? blue : gold, x + 5 + j * w * 0.23, k, 3, 8)
    }
    c.restore()
  }
  for (const [w, y] of [
    [37, 95],
    [20, 75],
    [8, 48],
  ])
    rect(ink, 256 - w / 2, y, w, 101)
  rect(gold, 253, 55, 6, 286)
  for (const y of [343, 351, 367]) rect(gold, 42, y, 428, 3)
  text(cream, 'THE RESERVE', 256, 422, 418, 54, 'bold')
  text(gold, 'S A F E   D E P O S I T      /      E S T .   1 9 2 8', 256, 458, 338, 18)
  frame(gold, 19, 4)
  frame(gold, 30, 2)
}

// A citrus label in the covered stalls, sized to read from the near ramp.
export function agrumi(c) {
  const { text, path, disk, frame } = print(c, '#ffdf9c')
  const orange = '#ef7024'
  for (const [x, y, turn] of [
    [135, 155, 0.5],
    [382, 220, 2.64],
    [194, 313, 1.49],
    [125, 192, -0.38],
    [334, 171, -1.04],
    [368, 314, 0.62],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    path(teal, 0, -113, 0, -44, -33, 16, -39, 75, -22, 106, 0, 49, 28, -12, 35, -64, 23)
    path('#51974d', 0, -113, 0, 106, 0, 49, 28, -12, 35, -64, 23)
    path('#b5cf62', 3, -95, 0, 94, 0)
    c.restore()
  }
  disk(orange, 205, 238, 96, 110, 0.21)
  disk('#e4561e', 223, 254, 79, 88)
  disk(orange, 200, 230, 82, 91)
  disk('#ef7732', 328, 273, 94, 104, -0.24)
  disk(orange, 328, 281, 94)
  disk(cream, 328, 281, 86)
  for (let j = 0; j < 10; j++) {
    const a = (Math.PI * j) / 5
    c.beginPath()
    c.arc(328, 281, 78, a + 0.03, a + 0.6)
    c.lineTo(328 + Math.cos(a + 0.32) * 11, 281 + Math.sin(a + 0.32) * 11)
    c.fillStyle = j % 2 ? orange : '#ff9a23'
    c.fill()
  }
  disk(yellow, 171, 184, 32, 12, -0.7)
  text(teal, 'M E R C A T O', 256, 75, 295, 36, 'bold')
  text('#ad341d', 'Agrumi', 256, 453, 336, 89, 'italic bold')
  frame(cream, 16, 8)
  frame(teal, 26, 4)
}

export function orchids(c) {
  const { rect, text, disk, path, frame } = print(c, '#f7e8b4')
  for (const [x, y, turn] of [
    [144, 301, -1.1],
    [169, 253, -0.73],
    [366, 238, 0.86],
    [348, 306, 1.14],
    [244, 261, -0.22],
  ]) {
    disk(teal, x, y, 33, 124, turn)
    const dx = Math.sin(turn) * 119,
      dy = Math.cos(turn) * 119
    path('#9cae54', 3, x - dx, y + dy, x + dx, y - dy)
  }
  path(teal, 8, 251, 368, 276, 207, 283, 154, 378, 115)
  for (const [x, y, r] of [
    [250, 242, 1.29],
    [160, 152, 0.86],
    [312, 115, 0.67],
    [390, 125, 0.48],
  ]) {
    for (let j = 0; j < 5; j++) {
      const a = (j * 2 * Math.PI) / 5,
        dx = Math.sin(a) * r,
        dy = -Math.cos(a) * r
      disk(j % 2 ? '#db4560' : '#f97370', x + dx * 46, y + dy * 46, 26 * r, 40 * r, a)
      disk('#bb284f', x + dx * 26, y + dy * 26, 8 * r, 20 * r, a)
    }
    disk(yellow, x, y, 14 * r)
    disk(cream, x, y + 6 * r, 8 * r, 14 * r)
  }
  rect(teal, 0, 369, 512, 143)
  text(cream, 'Orchids', 256, 436, 291, 76, 'italic bold')
  text(yellow, 'C A N O P Y    •    C O N S E R V A T O R Y', 256, 473, 351, 19)
  frame(cream)
}
