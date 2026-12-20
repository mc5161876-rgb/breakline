// Original glasshouse field prints. The same plate hangs at the gallery,
// stair and specimen bed so the landmark reads from every approach.
const paper = '#fff0c2',
  gold = '#ffbe50',
  sun = '#ffda79',
  ink = '#143732'

function plate(c, water) {
  const field = water ? '#0b6567' : '#903720'
  const rect = (t, x, y, w, h) => {
    c.fillStyle = t
    c.fillRect(x, y, w, h)
  }
  const disc = (t, x, y, rx, ry = rx, a = 0) => {
    c.fillStyle = t
    c.beginPath()
    c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2)
    c.fill()
  }
  function leaf(x, y, length, width, turn, face, shade) {
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    for (const s of [-1, 1]) {
      c.fillStyle = s > 0 ? face : shade
      c.beginPath()
      c.moveTo(0, 0)
      c.bezierCurveTo(s * width, -length * 0.32, s * width * 0.33, -length * 0.75, 0, -length)
      c.closePath()
      c.fill()
    }
    c.restore()
  }
  rect(field, 0, 0, 512, 512)
  for (let j = 0; j < 7; j++) rect(j % 2 ? ink : gold, 15, 99 + j * 33, 482, j % 2 ? 1 : 2)
  disc(ink, 256, 201, 165)
  disc(sun, 256, 201, 156)
  disc(gold, 256, 225, 132)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      leaf(
        256 + s * 170,
        375,
        184 + j * 8,
        63,
        s * (j - 3) * 0.25,
        j % 2 ? '#e2b750' : '#7bac58',
        j % 2 ? '#36815b' : '#1c573f',
      )
    }
  }
  if (water) {
    rect('#198983', 17, 287, 478, 66)
    for (let j = 0; j < 7; j++) {
      disc(j % 2 ? '#184437' : '#b4c950', 56 + j * 69, 314 + 15 * Math.cos(j * 2), 68, 12)
      rect(sun, 56 + j * 59, 318 + 15 * Math.cos(j * 2), 49, 1)
    }
    for (let j = -4; j <= 4; j++)
      leaf(256, 301, 206 - Math.abs(j) * 5, 109, 0.34 * j, '#ffa790', '#d63455')
    for (let j = -3; j <= 3; j++)
      leaf(256, 307, 143 + Math.abs(j) * 8, 117, 0.52 * j, '#ffd7b2', '#ff7386')
    disc('#fa8541', 256, 267, 36, 14)
    for (let j = -4; j <= 4; j++) disc(sun, 256 + 7 * j, 252 + j * j * 0.73, 6, 9)
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++)
        leaf(256, 310, 82 + j * 18, 91, s * (0.38 + j * 0.55), paper, '#ff9488')
  } else {
    c.save()
    c.translate(256, 209)
    c.rotate(0.26)
    // A curved rolled lip, ridged throat and recurved shade leaf.
    c.beginPath()
    c.moveTo(-84, -58)
    c.bezierCurveTo(-39, 2, -136, 118, -25, 133)
    c.bezierCurveTo(102, 148, 32, 22, 84, -58)
    c.closePath()
    c.fillStyle = '#ce2f1d'
    c.fill()
    for (let j = -3; j <= 3; j++) {
      c.beginPath()
      c.moveTo(j * 22, -61)
      c.bezierCurveTo(j * 10, -2, j * 29, 83, j * 14 - 19, 119)
      c.strokeStyle = j % 2 ? '#ff8343' : '#8d2021'
      c.lineWidth = 9
      c.stroke()
    }
    disc('#ff8b41', 0, -54, 99, 39)
    disc(paper, 0, -58, 99, 36)
    disc('#b7231d', 0, -56, 85, 28)
    disc(ink, 0, -51, 74, 21)
    for (let j = -6; j <= 6; j++) rect('#fc9d37', j * 13 - 2, -29 - j * j * 0.41, 5, 8)
    leaf(-87, -58, 147, 101, 1, ink, '#56934f')
    leaf(-87, -58, 164, 83, 0.85, '#baeb5b', '#739a32')
    c.restore()
    for (let j = 0; j < 5; j++)
      leaf(256, 367, 123, 52, 0.87 * (j - 2), j % 2 ? '#719b46' : '#3b8751', ink)
  }
  rect(ink, 14, 352, 484, 147)
  rect(gold, 14, 352, 484, 5)
  c.strokeStyle = paper
  c.lineWidth = 5
  c.strokeRect(16, 16, 480, 480)
  c.lineWidth = 2
  c.strokeRect(26, 26, 460, 460)
  c.textAlign = 'center'
  c.font = 'bold 88px Arial, sans-serif'
  c.fillStyle = paper
  c.fillText(water ? 'LOTUS' : 'PITCHER', 256, 435, 410)
  c.font = 'bold 23px Arial, sans-serif'
  c.fillStyle = sun
  c.fillText(water ? 'A Q U A T I C   G A R D E N' : 'T R O P I C A L   H O U S E', 256, 470, 410)
}

export const lotusPrint = (c) => plate(c, true)
export const pitcherPrint = (c) => plate(c, false)
