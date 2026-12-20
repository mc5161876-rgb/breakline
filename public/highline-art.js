import { siding, yard } from './highline.js'
import { clock } from './works-detail.js'
import { printAtlas } from './land-prints.js'
import * as T from './three.js'

const steel = 0x34454c,
  dark = 0x242d31,
  pale = 0xeceee6,
  brass = 0xffb527,
  zinc = 0x95a7ac
const turn = Math.PI / 2,
  both = [-1, 1]
const disk = new T.CircleGeometry(0.5, 16)
const wheel = new T.RingGeometry(0.42, 0.5, 20)
const lamp = new T.Color(3.6, 2.49, 1.31)
const go = new T.Color(0.44, 3.81, 2.6)
const stop = new T.Color(4.9, 0.604, 0.327)

function stencil(c, caption, arrow) {
  c.fillStyle = '#192023'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#ffe295'
  if (arrow) {
    c.save()
    if (arrow === 'right') {
      c.translate(512, 0)
      c.scale(-1, 1)
    }
    for (const x of [26, 89]) {
      c.beginPath()
      c.moveTo(x, 128)
      for (const [u, v] of [
        [36, 41],
        [81, 41],
        [45, 128],
        [81, 215],
        [36, 215],
      ])
        c.lineTo(x + u, v)
      c.fill()
    }
    c.restore()
  } else {
    c.fillRect(24, 33, 7, 190)
    c.fillRect(481, 33, 7, 190)
  }
  c.font = '900 161px Arial'
  c.fillStyle = '#fff6dc'
  c.fillText(caption, arrow === 'left' ? 185 : arrow ? 25 : 57, 187, arrow ? 303 : 398)
}

function dispatch(c, station) {
  c.scale(3, 1)
  c.fillStyle = '#192529'
  c.fillRect(0, 0, 171, 256)
  c.fillStyle = '#f5b331'
  c.fillRect(0, 0, 171, 48)
  c.font = '900 26px Arial'
  c.fillStyle = '#111b21'
  c.fillText(station, 10, 34, 151)
  c.font = 'bold 14px Arial'
  for (const [i, city] of ['QUARRY', 'RIDGELINE', 'BREAKWATER', 'PORT', 'SUMMIT'].entries()) {
    c.fillStyle = i % 2 ? '#314346' : '#182123'
    c.fillRect(0, 52 + i * 33, 171, 33)
    c.fillStyle = '#ffdb6f'
    c.fillText('0' + (i + 1), 11, 73 + i * 33)
    c.fillStyle = '#eff4e9'
    c.fillText(city, 34, 73 + i * 33, 83)
    c.fillText(['10:22', '10:49', '11:05', '11:42', '12:15'][i], 123, 73 + i * 33, 39)
  }
  c.fillStyle = '#c2d6d4'
  c.fillText('HIGHLINE   /   FREIGHT', 10, 240, 151)
}

function lining({ box, local }, display, side) {
  const { roof, bed } = yard
  // Lining panels stop flush with each sliding door. The lower stripe
  // and bright threshold wrap the passage right through the carriage.
  for (const [s, from, to] of [
    [-1, -3.72, -2.84],
    [-1, -0.41, 3.72],
    [1, -3.72, 0.09],
    [1, 2.52, 3.72],
  ]) {
    const z = (from + to) * 0.5
    for (let row = 0; row < 5; row++)
      box(
        1.345 * s,
        0.84 + row * 0.203,
        z,
        0.034,
        0.193,
        to - from,
        row % 2 ? 0xb17b49 : 0xdca065,
        'oak',
      )
    for (const [y, tint] of [
      [1.79, brass],
      [2.88, pale],
    ])
      box(1.332 * s, y, z, 0.044, 0.086, to - from, tint)
    const posts = Math.ceil((to - from) / 1.38)
    for (let i = 0; i <= posts; i++)
      box(
        1.316 * s,
        1.99,
        from + 0.052 + ((to - from - 0.104) * i) / posts,
        0.056,
        2.61,
        0.085,
        steel,
        'steel',
      )
  }
  for (const s of both) {
    const z = s > 0 ? 1.305 : -1.625
    for (const a of both) {
      box(1.364 * s, 1.93, z + 1.265 * a, 0.088, 2.473, 0.09, brass)
      box(1.365 * s, 2.22, z + 1.263 * a, 0.093, 0.38, 0.094, pale, 'far')
    }
    box(1.29 * s, 3.083, z, 0.062, 0.084, 2.29, lamp, 'far')
    box(1.16 * s, bed + 0.014, z, 0.117, 0.013, 2.42, brass)
    for (const t of [0.42, 0.76])
      for (const a of both)
        box(t * s, bed + 0.012, z + 0.162 * a, 0.088, 0.014, 0.398, pale, 'grain', -0.67 * s * a)
  }
  // Routing cards sit in folded-steel holders above the load line.
  for (const [s, z] of [
    [-1, 0.73],
    [1, -1.11],
  ]) {
    local(1.307 * s, 2.36, z, -turn * s, () => {
      box(0, 0, 0, 1.12, 0.632, 0.047, dark, 'steel')
      display(s === side ? 'east' : 'west', 0, 0, 0.029, 0.997, 0.542)
    })
  }
  // Low yellow stop opposite the side ladder. The arrow points up
  // the stairs to the signal room when seen from that ladder.
  local(1.395, roof + 0.262, 2.047, -turn, () => {
    for (const x of [-0.31, 0, 0.31])
      for (const a of both)
        box(x, 0.088 * a, 0, 0.111, 0.272, 0.036, dark, 'steel', 0, 0, -0.682 * a)
  })
}

function brake({ box, add, local }, display, side) {
  local(-0.32, 2.082, 3.934, 0, () => {
    box(0, 0, 0, 1.951, 0.755, 0.072, dark, 'steel')
    display(side === 1 ? 'a' : 'b', 0, 0, 0.041, 1.91, 0.681)
    box(0, 0.496, 0.017, 1.98, 0.129, 0.222, steel)
    box(0, 0.427, 0.046, 1.844, 0.047, 0.125, lamp, 'far')
    box(0, -0.922, 0.058, 0.18, 0.981, 0.112, steel, 'steel')
    add(disk, 0, -0.926, 0.128, 0.373, 0.373, 1, dark)
    for (let i = 0; i < 4; i++)
      box(0, -0.926, 0.147, 0.648, 0.039, 0.049, brass, 'grain', 0, 0, i * 0.785)
    add(wheel, 0, -0.926, 0.17, 0.702, 0.702, 1, brass)
    add(disk, 0, -0.926, 0.181, 0.162, 0.162, 1, zinc)
    box(0.224, -0.702, 0.19, 0.064, 0.064, 0.126, dark)
  })
}

// Truck frames, wheel hubs and folded leaf springs sit on the sill so
// none of the fittings protrude into the two real boarding doorways.
function carriage(k, display, side) {
  const { box, add, pipe, local, label } = k
  const { bed, roof } = yard
  const tint = side === 1 ? 0xac4027 : 0x28759a
  local(-siding.center, 0, 5.1, 0, () => {
    for (const s of both) {
      local(s * 1.55, 0, 0, s * turn, () => {
        box(0, 0.265, 0.02, 7.78, 0.51, 0.055, dark, 'steel')
        box(0, bed - 0.035, 0.044, 7.8, 0.07, 0.073, brass)
        box(0, 3.26, 0.032, 7.75, 0.16, 0.07, zinc)
        box(0, 3.45, 0.025, 7.79, 0.16, 0.08, dark)
        // Handed coordinates put both door openings to the left.
        const center = s > 0 ? -1.305 : -1.625
        for (const t of both) {
          const bogie = 2.69 * t
          for (const x of [bogie - 0.54, bogie + 0.54]) {
            for (const [size, z, color] of [
              [0.55, 0.058, zinc],
              [0.443, 0.065, steel],
              [0.23, 0.074, dark],
              [0.131, 0.084, zinc],
            ])
              add(disk, x, 0.275, z, size, size, 1, color)
          }
          box(bogie, 0.27, 0.079, 1.1, 0.084, 0.036, zinc, 'steel')
          for (let j = 0; j < 5; j++) box(bogie, 0.181 + j * 0.042, 0.106, 0.33, 0.019, 0.026, zinc)
          box(center + t * 1.269, 1.88, 0.033, 0.093, 2.53, 0.069, brass)
          box(center + t * 1.269, 1.02, 0.069, 0.101, 0.38, 0.014, dark)
          box(t * 3.81, 2.07, 0.034, 0.15, 2.95, 0.057, zinc)
        }
        box(center + 1.17, 3.065, 0.077, 5.12, 0.083, 0.079, dark)
        box(1.36, 1.88, 0.058, 2.19, 2.39, 0.083, tint, 'steel')
        for (let j = 0; j < 9; j++) box(0.382 + j * 0.247, 1.88, 0.107, 0.075, 2.25, 0.028, tint)
        for (const j of [-1, 1])
          pipe([1.36 + j * 0.9, 0.88, 0.143], [1.36 + j * 0.9, 2.86, 0.143], 0.026, zinc)
        box(1.36, 1.99, 0.134, 1.43, 0.65, 0.042, pale)
        label(1.36, 1.99, 0.162, 1.24, 0.49, side === 1 ? 'CARGO 01' : 'CARGO 02', dark)
        label(1.36, 0.96, 0.139, 1.42, 0.17, 'TARE 18 400 KG', pale)
      })
      local(0, 0, 3.9 * s, s === 1 ? 0 : Math.PI, () => {
        box(0, 0.24, 0.042, 3.1, 0.48, 0.082, dark)
        box(0, 0.59, 0.044, 3.11, 0.15, 0.064, brass)
        box(0, 3.29, 0.021, 3.09, 0.082, 0.055, pale)
        for (const u of both) {
          box(u * 1.43, 1.96, 0.032, 0.14, 2.96, 0.062, steel)
          box(u * 0.99, 0.32, 0.086, 0.34, 0.18, 0.045, 0xb33e1f)
          box(u * 0.99, 0.32, 0.112, 0.24, 0.087, 0.018, pale)
          for (let i = 0; i < 5; i++)
            box(u * 1.24, 0.94 + i * 0.46, 0.038, 0.32, 0.051, 0.038, zinc)
        }
      })
      box(s * 1.476, roof + 0.009, 0, 0.12, 0.018, 7.74, pale)
    }
    lining(k, display, side)
    brake(k, display, side)
    for (const s of both) {
      box(s * 1.19, 3.37, 0, 0.174, 0.17, 7.41, dark)
      box(s * 1.12, 0.59, 0, 0.07, 0.016, 7.16, brass)
      for (const z of [-2.6, 0, 2.6]) box(s * 1.19, 3.24, z, 0.19, 0.134, 0.13, zinc)
    }
    for (const z of [-2.07, 2.18]) {
      box(0, 3.34, z, 1.48, 0.15, 0.28, steel)
      box(0, 3.241, z, 1.34, 0.053, 0.19, lamp, 'far')
      for (let i = -2; i <= 2; i++) box(i * 0.259, 3.21, z, 0.022, 0.025, 0.215, dark)
    }
    box(0, 2.18, 3.677, 1.49, 0.49, 0.048, pale)
    label(0, 2.18, 3.642, 1.27, 0.31, 'NO RIDERS', dark, Math.PI)
  })
}

function signals(k, display, s) {
  const { local, box, pipe, add, label } = k
  const { bridge, signal } = yard
  // The signal casing faces the incoming track. Arrow glyphs can be read
  // independently of the lamps even against the snow.
  local(6.17, bridge - 0.18, 1.29, 0, () => {
    box(0, -1.01, 0, 0.76, 1.86, 0.24, dark, 'steel')
    for (let i = 0; i < 3; i++) {
      const y = -0.47 - i * 0.54
      add(disk, 0, y, 0.135, 0.414, 0.414, 1, steel)
      add(disk, 0, y, 0.141, 0.327, 0.327, 1, [0xff4928, 0xe1ac46, 0x36534e][i])
      box(0, y + 0.198, 0.205, 0.384, 0.051, 0.23, dark)
      if (i === 0) box(0, y, 0.151, 0.212, 0.055, 0.013, pale)
      if (i === 1)
        for (const a of both)
          box(a * 0.053, y + 0.018, 0.154, 0.055, 0.14, 0.013, pale, 'grain', 0, 0, 0.8 * a)
    }
  })
  local(9.5, 3.94, -3.42, Math.PI, () => clock(k, 0, 0, 0))
  // Narrow diagonals stiffen the bridge under its floor. They are kept
  // clear of the ladders, doors and train yard sightlines.
  for (const z of [-1.06, 1.06]) {
    pipe([7.83, 3.54, z], [5.11, bridge - 0.3, z], 0.081, steel, 'steel')
    pipe([11.18, 3.54, z], [12.58, bridge - 0.3, z], 0.078, steel, 'steel')
    box(8.64, bridge - 0.34, z, 8.08, 0.19, 0.15, steel, 'steel')
    for (let i = 0; i < 8; i++) box(5.03 + i, bridge - 0.35, z, 0.14, 0.19, 0.164, brass)
  }
  box(9.49, 4.82, 3.398, 3.65, 0.17, 0.052, brass)
  box(9.45, 2.716, 3.388, 2.362, 0.079, 0.241, steel)
  box(9.45, 2.662, 3.378, 2.18, 0.054, 0.153, lamp, 'far')
  box(9.49, 2.693, -3.406, 2.38, 0.089, 0.141, lamp, 'far')
  display('toward', 9.267, bridge + 0.37, -3.163, 1.5, 0.444)
  for (let t = 0; t < 3; t++)
    box(10.16 + t * 0.188, bridge + 0.364, -3.16, 0.093, 0.34, 0.044, dark, 'steel', 0, 0, -0.38)
  for (const x of [7.79, 11.18]) {
    box(x, 2.53, 3.407, 0.183, 4.93, 0.103, steel)
    for (let i = 0; i < 5; i++) box(x, 0.31 + i * 0.467, 3.47, 0.186, 0.19, 0.03, brass)
  }
  for (const x of [8.47, 10.48]) {
    pipe([x, 3.26, 3.103], [x, 4.68, 3.103], 0.049, zinc)
    pipe([x, 4.68, 3.103], [x, 4.68, 1.11], 0.049, zinc)
  }
  box(9.445, 2.93, 3.128, 1.35, 0.17, 0.08, dark)
  label(9.445, 2.93, 3.081, 1.28, 0.161, 'PLATFORM', pale, Math.PI)
  // Two route diagrams drawn with physical track sections above the desks.
  local(1.27, bridge + 0.2, 1.55, Math.PI, () => {
    box(0, 0.946, 0, 2.18, 0.528, 0.091, steel, 'steel')
    box(0, 0.946, 0.053, 2.04, 0.414, 0.027, dark)
    for (const a of both) {
      box(0, 0.9 + 0.085 * a, 0.079, 1.9, 0.019, 0.016, a === 1 ? brass : pale)
      box(0.39 * a, 0.902, 0.079, 0.26, 0.017, 0.015, pale, 'grain', 0, 0, -0.68 * a)
      for (let j = -2; j <= 2; j++)
        add(
          disk,
          j * 0.371,
          0.9 + 0.085 * a,
          0.094,
          0.054,
          0.054,
          1,
          j === s || j === -2 ? go : stop,
          'far',
        )
    }
  })
  for (const x of [-4.38, -1.51, 1.23, 4.23]) {
    box(x, bridge + 1.63, 2.44, 0.123, 3.23, 0.071, brass)
    box(x, bridge + 2.03, 2.484, 0.129, 0.155, 0.03, steel)
  }
  box(0, signal - 0.121, 2.44, 9.24, 0.174, 0.18, zinc, 'steel')
  box(0, signal - 0.033, 2.44, 9.31, 0.075, 0.243, pale)
  box(0, bridge - 0.36, 2.353, 9.21, 0.26, 0.16, steel, 'steel')
  // Dispatch boards are on solid returns, clear of window and door spans.
  local(4.308, bridge + 1.77, 1.63, -turn, () => {
    box(0, 0, 0, 1.017, 1.54, 0.057, steel, 'steel')
    display(s > 0 ? 'eastbound' : 'westbound', 0, 0, 0.034, 0.94, 1.409)
    box(0, 0.789, 0.057, 1, 0.069, 0.142, lamp, 'far')
  })
  local(4.574, bridge + 2.986, 0, turn, () => {
    box(0, 0, 0, 2.185, 0.522, 0.057, steel, 'steel')
    display('signal', 0, 0, 0.036, 2.094, 0.466)
    for (const a of both) box(a * 1.145, -1.607, 0.013, 0.078, 2.67, 0.088, brass)
  })
  for (const x of [-3.05, 0, 3.05]) {
    box(x, signal - 0.31, 1.69, 1.8, 0.141, 0.29, steel)
    box(x, signal - 0.394, 1.69, 1.72, 0.058, 0.22, lamp, 'far')
    for (let t = -2; t <= 2; t++)
      box(x + t * 0.324, signal - 0.433, 1.69, 0.026, 0.036, 0.249, steel)
  }
}
export function railDetails(k) {
  const { display, finish } = printAtlas(k, {
    a: (c) => stencil(c, 'A • 741'),
    b: (c) => stencil(c, 'B • 962'),
    toward: (c) => stencil(c, 'SIGNAL', 'left'),
    signal: (c) => stencil(c, 'SIGNAL ROOM'),
    west: (c) => stencil(c, 'WEST', 'right'),
    east: (c) => stencil(c, 'EAST', 'right'),
    eastbound: (c) => dispatch(c, 'EASTBOUND'),
    westbound: (c) => dispatch(c, 'WESTBOUND'),
  })
  for (const s of both)
    k.local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      carriage(k, display, s)
      signals(k, display, s)
    })
  finish()
}
