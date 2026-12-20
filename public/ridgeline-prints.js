import { ridgeHeight } from './ridgeline.js'
import { seeded } from './land-surface.js'

function text(c, str, x, y, size, color, align = 'left') {
  c.textAlign = align
  c.font = '900 ' + size + 'px Arial, sans-serif'
  c.fillStyle = color
  c.fillText(str, x, y)
}

function stroke(c, color, width, coords) {
  c.beginPath()
  for (const [x, y] of coords) c.lineTo(x, y)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

function paper(c, seed) {
  const rand = seeded(seed)
  for (let i = 0; i < 2450; i++) {
    c.fillStyle = rand() > 0.4 ? '#ffedd422' : '#4b382325'
    c.fillRect(rand() * 512, rand() * 256, rand() * 3 + 0.4, rand() * 1.2 + 0.15)
  }
}

// Draw the actual height survey. Keep a north arrow, contour intervals
// and named landmarks legible even on the folded copy in the lookout.
function survey(c) {
  const levels = [
    '#acb891',
    '#9eaf8d',
    '#8da789',
    '#79997d',
    '#708e72',
    '#657e65',
    '#60795f',
    '#466a5b',
    '#3e594d',
  ]
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 512; i += 2) {
      const x = (i - 256) * 0.131,
        z = (j - 127) * 0.311
      const y = ridgeHeight(x, z)
      c.fillStyle = y % 0.5 > 0.44 ? '#4b654e' : levels[Math.floor(y)]
      c.fillRect(i, j, 2, 1)
    }
  for (let i = 0; i <= 512; i += 32) {
    stroke(c, '#eee4c840', 1, [
      [i, 0],
      [i, 256],
    ])
    stroke(c, '#eee4c840', 1, [
      [0, i],
      [512, i],
    ])
  }
  c.lineJoin = 'round'
  for (const [width, tint] of [
    [7, '#e6dbc3'],
    [3, '#c16730'],
  ]) {
    const paths = [
      [
        [272, 67],
        [243, 109],
        [278, 140],
        [253, 189],
      ],
      [
        [272, 67],
        [173, 60],
        [136, 85],
        [133, 123],
        [144, 181],
        [253, 189],
      ],
      [
        [272, 67],
        [381, 81],
        [365, 123],
        [368, 159],
        [253, 189],
      ],
    ]
    for (const p of paths) stroke(c, tint, width, p)
  }
  stroke(c, '#333f3d', 7, [
    [133, 123],
    [365, 123],
  ])
  c.setLineDash([5, 5])
  stroke(c, '#ffd073', 3, [
    [133, 123],
    [365, 123],
  ])
  c.setLineDash([])
  for (const [x, y, l] of [
    [133, 123, 'FIRE WATCH'],
    [365, 123, 'EAST PEAK'],
    [272, 67, 'RANGERS'],
    [253, 189, 'RESCUE'],
  ]) {
    c.fillStyle = '#f1deae'
    c.fillRect(x - 5, y - 5, 10, 10)
    c.fillStyle = '#244337'
    c.fillRect(x - 52, y - 35, 104, 24)
    text(c, l, x, y - 18, 15, '#fff0c7', 'center')
  }
  c.fillStyle = '#26483c'
  c.fillRect(0, 224, 512, 32)
  text(c, 'RIDGELINE   /   TRAIL NETWORK', 15, 246, 17, '#f8e6c0')
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? '#f8e6c0' : '#c37d3b'
    c.fillRect(372 + i * 26, 238, 26, 6)
  }
  text(c, 'N', 470, 33, 17, '#1a352d', 'center')
  stroke(c, '#1a352d', 4, [
    [462, 55],
    [470, 39],
    [478, 55],
  ])
  stroke(c, '#1a352d', 4, [
    [470, 39],
    [470, 72],
  ])
  paper(c, 83)
}

function badge(c, rescue) {
  const face = rescue ? '#b6452c' : '#265345'
  const cream = '#efdfbd'
  c.fillStyle = face
  c.fillRect(0, 0, 512, 256)
  c.lineWidth = 5
  c.strokeStyle = cream
  c.strokeRect(13, 13, 486, 230)
  c.fillStyle = cream
  c.beginPath()
  c.arc(116, 128, 77, 0, Math.PI * 2)
  c.fill()
  if (rescue) {
    for (let j = 0; j < 3; j++) {
      c.save()
      c.translate(116, 128)
      c.rotate((j * Math.PI) / 3)
      c.fillStyle = face
      c.fillRect(-13, -56, 26, 112)
      c.restore()
    }
  } else {
    for (const [x, y, h] of [
      [84, 151, 54],
      [141, 162, 78],
      [109, 158, 101],
    ]) {
      c.fillStyle = face
      for (let j = 0; j < 3; j++) {
        const top = y - h + j * 0.22 * h,
          w = h * (0.16 + j * 0.069)
        c.beginPath()
        c.moveTo(x, top)
        c.lineTo(x + w, top + h * 0.49)
        c.lineTo(x - w, top + h * 0.49)
        c.fill()
      }
      c.fillRect(x - 3, y - h * 0.11, 6, h * 0.25)
    }
  }
  text(c, rescue ? 'SOUTH  /  02' : 'NORTH  /  01', 222, 85, 26, cream)
  text(c, rescue ? 'RESCUE' : 'RANGERS', 216, 147, rescue ? 57 : 50, cream)
  stroke(c, cream, 5, [
    [220, 166],
    [465, 166],
  ])
  text(c, 'RIDGELINE', 222, 203, 23, cream)
  paper(c, 58)
}

function gauge(c) {
  c.fillStyle = '#263e37'
  c.fillRect(0, 0, 512, 256)
  const colors = ['#68a282', '#c3b857', '#dd883b', '#ba4730']
  c.save()
  c.translate(256, 221)
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.arc(0, 0, 128, Math.PI * (1 + i / 4) + 0.01, Math.PI * (1.25 + i / 4) - 0.01)
    c.lineWidth = 48
    c.strokeStyle = colors[i]
    c.stroke()
  }
  for (let i = 0; i <= 28; i++) {
    const a = (i * Math.PI) / 28
    stroke(c, '#eedbb0', i % 7 ? 2 : 5, [
      [Math.cos(a) * 155, -Math.sin(a) * 155],
      [Math.cos(a) * 165, -Math.sin(a) * 165],
    ])
  }
  stroke(c, '#f3e0ae', 9, [
    [0, 0],
    [47, -133],
  ])
  c.fillStyle = '#cd7739'
  c.beginPath()
  c.arc(0, 0, 15, 0, Math.PI * 2)
  c.fill()
  c.restore()
  text(c, 'FIRE  DANGER', 256, 38, 28, '#f8dbab', 'center')
  text(c, 'LOW', 61, 229, 20, '#f8dbab', 'center')
  text(c, 'HIGH', 451, 229, 20, '#f8dbab', 'center')
  paper(c, 965)
}

export const rangerPrints = {
  survey,
  rescue: (c) => badge(c, true),
  ranger: (c) => badge(c, false),
  gauge,
}
