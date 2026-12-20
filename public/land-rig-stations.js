import * as T from './three.js'
import { rig } from './oilrig.js'
import { line } from './land-rig-process.js'
import { coverRail } from './land-cover.js'

const half = Math.PI / 2,
  sides = [-1, 1]
const ink = 0x182427,
  steel = 0x515958,
  ox = 0x733126,
  rust = 0xb74932,
  red = 0xe04724,
  teal = 0x356970,
  ivory = 0xf8efdb,
  gold = 0xe9a826,
  zinc = 0xa9b7b9
const cold = new T.Color(1.52, 2.61, 2.85)
const warm = new T.Color(3.8, 2.23, 0.67)
const disk = new T.CylinderGeometry(1, 1, 1, 12)
const ring = new T.TorusGeometry(1, 0.14, 4, 13)

// A gauge may be read up close at a standing or crouched eye height.
function gauge({ add, box }, x, y, z, r, deflection) {
  add(disk, x, y, z, r, 0.051, r, ink, 'steel', 0, half)
  add(disk, x, y, z + 0.026, r * 0.81, 0.013, r * 0.81, ivory, 'grain', 0, half)
  for (let j = -2; j <= 2; j++) {
    const a = 0.89 * j
    box(
      x + r * 0.64 * Math.sin(a),
      y + r * 0.64 * Math.cos(a),
      z + 0.037,
      r * 0.085,
      r * 0.243,
      0.009,
      j === 2 ? red : ink,
      'grain',
      0,
      0,
      -a,
    )
  }
  box(
    x + r * 0.24 * Math.sin(deflection),
    y + r * 0.24 * Math.cos(deflection),
    z + 0.045,
    r * 0.103,
    r * 0.84,
    0.012,
    red,
    'grain',
    0,
    0,
    -deflection,
  )
}

function shutoff({ add, box }, x, y, z, r) {
  add(disk, x, y, z - 0.028, 0.054, 0.148, 0.054, steel, 'steel', 0, half)
  add(ring, x, y, z, r, r, r, red, 'steel')
  for (const a of [0.34, half + 0.34]) box(x, y, z, 2 * r, r * 0.142, 0.033, red, 'steel', 0, 0, a)
  box(x, y, z + 0.048, 0.065, 0.065, 0.019, gold, 'steel', 0, 0, 0.34)
}

// The paired latches and steel lid identify the same protection as the
// rails one deck down. Set the hose reel inside the impact plane.
function cabinet(k, b) {
  const { x, y, z, w, h, d } = b
  const { local, box, add, label } = k
  local(x, y, z, Math.PI, () => {
    box(0, h / 2 - 0.018, -0.051, w, h - 0.036, d - 0.102, ox, 'steel')
    box(0, 0.079, 0, w + 0.008, 0.158, d, ink, 'steel')
    box(0.437, 0.686, 0.22, 0.887, 1.059, 0.117, teal, 'steel')
    box(-0.426, 0.682, 0.195, 0.842, 1.038, 0.031, ink, 'steel')
    for (const s of sides) {
      box(s * 0.881, 0.678, 0.246, 0.091, 1.06, 0.143, rust, 'steel')
      local((s * w) / 2, 0, -0.04, s * half, () => {
        box(0, 0.71, 0.008, 0.405, 0.806, 0.029, ink, 'steel')
        box(0, 0.897, 0.033, 0.204, 0.204, 0.023, gold, 'steel', 0, 0, half / 2)
        label(0, 0.896, 0.047, 0.068, 0.174, '!', ink)
        for (let j = 0; j < 4; j++)
          box(0, 0.381 + j * 0.071, 0.035, 0.33, 0.035, 0.041, zinc, 'steel', 0, -0.42)
      })
      box(0, 0.689 + s * 0.239, -0.362, 1.63, 0.03, 0.021, gold)
    }
    box(0, 0.689, -0.341, 1.65, 0.54, 0.026, ink, 'steel')
    label(0, 0.693, -0.361, 1.49, 0.366, 'HELI FUEL', ivory, Math.PI)
    box(0.44, 0.387, 0.289, 0.737, 0.249, 0.031, ink, 'steel')
    label(0.44, 0.387, 0.308, 0.71, 0.196, 'HELI FUEL', ivory)
    add(disk, -0.421, 0.688, 0.244, 0.379, 0.066, 0.379, steel, 'steel', 0, half)
    for (const r of [0.305, 0.234]) add(ring, -0.421, 0.688, 0.286, r, r, r, ink, 'grain')
    shutoff(k, -0.421, 0.688, 0.317, 0.17)
    gauge(k, 0.42, 0.865, 0.29, 0.224, 0.61)
    for (const x of [0.144, 0.69]) box(x, 0.608, 0.285, 0.084, 0.077, 0.048, x < 0.2 ? warm : ink)
  })
  coverRail(k, b, 'transfer')
}

function fuelBridge(k, map) {
  const { box } = k
  const { pad } = rig
  cabinet(
    k,
    map.structures.find((b) => b.detail === 'rig-fuel'),
  )
  // Route the filling line under the stair and into the shutoff. Keep
  // it high enough to jump beneath from the original process deck.
  line(
    k,
    [
      [-6.17, pad + 0.35, -10.55],
      [-6.64, pad + 0.35, -10.55],
      [-6.64, pad - 0.541, -10.55],
      [-11.95, pad - 0.541, -10.55],
      [-11.95, pad + 0.1, -10.55],
    ],
    0.099,
  )
  for (const x of [-8.7, -10.17]) {
    box(x, pad - 0.529, -10.412, 0.071, 0.308, 0.043, ox, 'steel')
    box(x, pad - 0.656, -10.544, 0.104, 0.037, 0.281, zinc, 'steel')
  }
  box(-6.573, pad - 0.324, -11.52, 0.167, 0.226, 2.261, ox, 'steel')
  for (const s of sides) {
    const z = -11.52 + 1.131 * s
    // The bridge is a welded span with no foot in the flight below.
    box(-9.84, pad - 0.321, z, 6.86, 0.227, 0.093, ox, 'steel')
    box(-9.84, pad - 0.434, z, 6.86, 0.052, 0.151, rust, 'steel')
    for (const x of [-8.29, -7.42, -6.53]) box(x, pad + 0.264, z, 0.108, 1.09, 0.121, rust, 'steel')
    for (const x of [-7.855, -6.975])
      box(x, pad + 0.264, z, 0.092, 1.39, 0.096, rust, 'steel', 0, 0, 0.679)
    box(-7.46, pad + 1.112, z, 1.86, 0.045, 0.088, gold)
    for (const x of [-13.17, -6.58]) {
      const y = x < -9 ? pad : rig.top + 4.39
      box(x, y + 0.051, z, 0.173, 0.104, 0.163, ink, 'steel')
      box(x, y + 0.125, z, 0.128, 0.058, 0.121, warm)
    }
  }
}

// Actual upper deck plan. The office pin, well, outboard booms and short
// bridge orient a player who has come up the ladder beside this building.
function deckPlan(c) {
  const paper = '#e7e6cf',
    blue = '#1c3944',
    green = '#31756a',
    orange = '#ef7c34'
  function text(caption, x, y, size, paint = blue) {
    c.font = 'bold ' + size + 'px Arial, sans-serif'
    c.fillStyle = paint
    c.fillText(caption, x, y)
  }
  c.fillStyle = paper
  c.fillRect(0, 0, 512, 512)
  c.fillStyle = '#bec9bb'
  for (let i = 12; i < 509; i += 22) {
    c.fillRect(i, 51, 1, 403)
    c.fillRect(0, i + 52, 512, 1)
  }
  c.fillStyle = blue
  c.fillRect(0, 0, 512, 57)
  c.fillRect(0, 454, 512, 58)
  text('03    PROCESS DECK', 19, 40, 31, paper)
  text('N', 452, 92, 23)
  text('▲', 451, 121, 23)
  text('HELI', 33, 283, 18)
  text('EXHAUST', 192, 112, 16)
  text('CRANE', 402, 226, 17)
  text('FLARE', 303, 429, 17)
  c.save()
  c.translate(255, 248)
  c.scale(7, 7)
  function block(x, z, w, d, paint) {
    c.fillStyle = paint
    c.fillRect(x - w / 2, z - d / 2, w, d)
  }
  block(0, 0, 30, 33.6, blue)
  block(0, 0, 28.5, 32, paper)
  block(-10, -11.52, 8.8, 2.36, orange)
  block(22, -12.23, 24, 1.9, blue)
  block(3.56, 22, 2, 12, blue)
  block(-2.34, -11.52, 8.21, 7.52, green)
  block(11.23, -12.61, 6.25, 6.58, blue)
  block(-10.01, 10.53, 4.83, 6.97, orange)
  block(-10, -1.31, 4.2, 7.96, green)
  block(0, 0, 7.82, 7.82, blue)
  for (const [x, z] of [
    [4, -9.91],
    [1.05, 10.91],
  ])
    block(x, z, 3.6, 5.2, blue)
  for (const s of sides) {
    block(s * 8.07, s * 9.28, 2.32, 6.36, blue)
    for (let j = -2; j <= 2; j++) block(s * 8.07, s * 9.28 + j, 2.51, 0.53, paper)
  }
  for (const z of [0.41, 6.62]) {
    c.fillStyle = green
    c.beginPath()
    c.arc(11.79, z, 2.24, 0, 2 * Math.PI)
    c.fill()
  }
  c.fillStyle = green
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * (2 * i + 1)) / 8
    c.lineTo(rig.padX + 11.08 * Math.cos(a), rig.padZ + 11.08 * Math.sin(a))
  }
  c.fill()
  c.restore()
  text('H', 69, 203, 55, paper)
  text('WELL', 234, 253, 15, paper)
  c.strokeStyle = blue
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(179, 329)
  c.lineTo(115, 396)
  c.lineTo(41, 396)
  c.stroke()
  text('YOU ARE HERE', 19, 419, 19)
  text('SITE OFFICE    /    MARINE RADIO', 18, 492, 23, paper)
}

function stripLamp({ box }, x, y, z, width, light) {
  box(x, y, z, width + 0.14, 0.128, 0.26, steel, 'steel')
  box(x, y - 0.074, z, width, 0.068, 0.169, light)
  for (const s of sides) box(x + s * width * 0.37, y - 0.07, z, 0.034, 0.084, 0.195, ink, 'steel')
}

function office(k) {
  const { box, local, poster, label } = k
  local(-10.01, rig.top, 10.53, 0, () => {
    // The roof fans feed a vent trunk with a pair of caged luminaires.
    box(0, 2.787, 0, 0.66, 0.153, 6.47, zinc, 'steel')
    for (const s of sides) {
      stripLamp(k, 0.01, 2.681, 1.77 * s, 1.73, cold)
      for (let i = 0; i < 5; i++) box(0, 2.705, s * (0.34 + i * 0.107), 0.45, 0.018, 0.061, ink)
      for (const t of sides)
        box(0.235 + t * 0.987, 1.217, 3.143 * s, 0.062, 2.439, 0.101, ink, 'steel')
      box(0.235, 2.494, s * 3.148, 2.133, 0.064, 0.094, ink, 'steel')
    }
    // The VHF handset and cable stay within the side of the doorway.
    local(-1.386, 0, -3.167, 0, () => {
      box(0, 1.402, 0.078, 1.139, 1.168, 0.169, ink, 'steel')
      box(0, 1.378, 0.153, 1.026, 1.031, 0.067, teal, 'steel')
      box(0, 1.978, 0.1, 1.199, 0.097, 0.23, ink, 'steel')
      label(0, 1.744, 0.196, 0.823, 0.24, 'RADIO', ivory)
      box(-0.104, 1.463, 0.188, 0.642, 0.201, 0.026, ink)
      for (let i = 0; i < 5; i++) {
        box(-0.327 + 0.108 * i, 1.473, 0.205, 0.066, 0.052 + 0.013 * i, 0.019, cold)
        box(-0.104, 0.971 + 0.059 * i, 0.191, 0.525, 0.034, 0.021, ink)
      }
      box(0.342, 1.257, 0.217, 0.113, 0.432, 0.117, ink)
      for (const s of sides) box(0.342, 1.257 + s * 0.197, 0.214, 0.19, 0.125, 0.158, ink)
      const cord = [
        [0.344, 1.192],
        [0.318, 0.69],
        [0.234, 0.619],
        [0.113, 0.673],
        [0.079, 0.926],
      ]
      for (let i = 1; i < cord.length; i++)
        k.pipe([...cord[i - 1], 0.207], [...cord[i], 0.207], 0.019, ink)
    })
    local(-1.421, 0, 3.164, Math.PI, () => {
      box(0, 1.578, 0.019, 1.262, 1.388, 0.066, ink, 'steel')
      poster(0, 1.578, 0.055, 1.217, 1.338, deckPlan)
      stripLamp(k, 0, 2.43, 0.109, 1.096, warm)
    })
    // Rescue gear hangs on the short jamb opposite the radio.
    local(1.606, 0, -3.158, 0, () => {
      box(0, 1.014, 0.046, 0.402, 0.756, 0.117, ink, 'steel')
      k.add(disk, 0, 1.064, 0.151, 0.115, 0.59, 0.115, red, 'steel')
      k.add(disk, 0, 1.069, 0.151, 0.12, 0.184, 0.12, ivory)
      k.add(disk, 0, 1.387, 0.151, 0.061, 0.103, 0.061, steel, 'steel')
      box(-0.038, 1.467, 0.151, 0.196, 0.044, 0.073, red, 'steel', 0, 0, -0.26)
      box(-0.141, 1.174, 0.182, 0.043, 0.452, 0.056, ink)
    })
    // Thin laminated logs and a pencil lie below the windowsill. Keep
    // the old desk top available for a jump or a look out to sea.
    local(-1.587, 0.881, -0.67, -half + 0.159, () => {
      box(0, 0.017, 0, 0.423, 0.038, 0.556, ink)
      box(0, 0.041, 0, 0.387, 0.017, 0.521, ivory)
      box(0, 0.06, 0.216, 0.188, 0.027, 0.063, zinc, 'steel')
      for (let i = 0; i < 5; i++) box(0, 0.051, 0.116 - 0.054 * i, 0.313, 0.005, 0.01, teal)
      box(-0.288, 0.017, 0, 0.027, 0.026, 0.32, gold, 'grain', 0.156)
    })
  })
}

// The east room has a spare pressure head and a hanging tool rail. Across
// the well, the switchgear is recognizable by the breakers and cable tray.
// All fittings stay on a solid jamb. Doors, windows and desks stay usable.
function workshops(k) {
  const { local, box, add, label } = k
  for (const s of sides) {
    local(s * 10.01, 0, 0, s > 0 ? 0 : Math.PI, () => {
      const air = s > 0
      box(1.684, 3.205, 0, 1.23, 0.211, 5.33, steel, 'steel')
      for (const i of sides) {
        box(1.682 + i * 0.47, 3.094, 0, 0.067, 0.057, 5.33, zinc, 'steel')
        box(1.68, 3.377, i * 1.6, 0.133, 0.403, 0.135, ink, 'steel')
      }
      stripLamp(k, 0.427, 3.121, 0, 1.728, air ? cold : warm)
      // A band of protected lettering above the seaward window.
      local(2.43, 0, 0, -half, () => {
        box(0, 2.811, 0, 1.78, 0.462, 0.094, ink, 'steel')
        label(0, 2.799, 0.053, air ? 0.896 : 1.213, 0.342, air ? 'AIR' : '440 V', ivory)
        for (const i of sides) box(0.825 * i, 2.809, 0.046, 0.073, 0.336, 0.028, gold)
      })
      // The cable trough is fed from the panel and carries across the
      // ceiling, high enough even for the player standing on the bench.
      for (const i of sides) {
        box(1.842, 2.519, 2.559 * i, 0.143, 1.309, 0.149, steel, 'steel')
        box(1.831, 1.483, 2.592 * i, 1.132, 1.293, 0.094, ink, 'steel')
        box(1.831, 1.497, 2.543 * i, 1.031, 1.164, 0.045, air ? teal : zinc, 'steel')
        if (air)
          local(1.831, 0, 2.515 * i, i > 0 ? Math.PI : 0, () => {
            gauge(k, -0.084, 1.738, 0.018, 0.236, i < 0 ? 0.88 : -0.63)
            box(0.307, 1.511, 0.019, 0.119, 0.898, 0.037, ink)
            box(0.307, 1.457, 0.042, 0.053, 0.669, 0.028, gold)
            box(-0.092, 1.234, 0.037, 0.326, 0.285, 0.069, ink, 'steel')
            shutoff(k, -0.097, 1.232, 0.12, 0.203)
          })
        else
          local(1.831, 0, 2.515 * i, i > 0 ? Math.PI : 0, () => {
            box(0, 1.671, 0.026, 0.891, 0.537, 0.058, steel, 'steel')
            for (let j = -2; j <= 2; j++) {
              box(j * 0.156, 1.751, 0.061, 0.086, 0.293, 0.021, ink)
              box(
                j * 0.156,
                j === i ? 1.666 : 1.806,
                0.088,
                0.096,
                0.116,
                0.093,
                j === i ? red : ivory,
                'steel',
              )
              box(j * 0.156, 1.493, 0.061, 0.071, 0.051, 0.027, j === i ? ink : warm)
            }
            box(0, 1.136, 0.03, 0.223, 0.223, 0.049, gold, 'steel', 0, 0, half / 2)
            label(0, 1.136, 0.062, 0.081, 0.191, '!', ink)
          })
      }
      // Outline a few large objects instead of noisy scattered clutter.
      local(-1.795, 0, -2.623, 0, () => {
        box(0, 1.488, 0.044, 1.132, 1.239, 0.103, ink, 'steel')
        box(0, 2.041, 0.11, 1.17, 0.083, 0.078, gold, 'steel')
        for (let j = -1; j <= 1; j++) {
          const x = 0.312 * j
          if (air) {
            const toe = 1.076 - j * 0.09
            box(x, (toe + 1.79) / 2, 0.132, 0.061, 1.619 - toe, 0.061, zinc, 'steel')
            add(ring, x, 1.788, 0.133, 0.089, 0.091, 0.12, zinc, 'steel')
            box(x, 1.843, 0.138, 0.067, 0.064, 0.161, gold, 'steel')
            box(x, toe + 0.089, 0.132, 0.138, 0.062, 0.07, zinc, 'steel')
            for (const a of sides)
              box(
                x + a * 0.074,
                toe + 0.037,
                0.132,
                0.048,
                0.118,
                0.07,
                zinc,
                'steel',
                0,
                0,
                0.343 * a,
              )
          } else {
            for (const r of [0.103, 0.077])
              add(ring, x, 1.556, 0.132, r, r * 2.66, r, j === 0 ? red : gold, 'grain')
            box(x, 1.828, 0.145, 0.094, 0.166, 0.137, zinc, 'steel')
            box(x + 0.074, 1.278, 0.147, 0.025, 0.353, 0.037, j === 0 ? red : gold)
            box(x + 0.074, 1.1, 0.145, 0.069, 0.143, 0.069, zinc, 'steel')
          }
        }
      })
      box(0.409, 3.207, 0, 1.863, 0.137, 0.119, steel, 'steel')
      box(-0.372, 3.417, 0, 0.119, 0.449, 0.134, steel, 'steel')
      // Socket plates and insulated grips on the second rack.
      local(-1.795, 0, 2.623, Math.PI, () => {
        box(0, 1.432, 0.044, 1.117, 0.914, 0.101, ink, 'steel')
        for (let j = -2; j <= 2; j++) {
          box(j * 0.181, 1.426, 0.117, 0.044, 0.672 - Math.abs(j) * 0.094, 0.048, zinc, 'steel')
          box(j * 0.181, 1.617, 0.139, 0.096, 0.278, 0.114, j < 0 ? red : gold, 'steel')
        }
        box(0, 1.404, 0.17, 1.063, 0.064, 0.075, steel, 'steel')
      })
    })
  }
}

function exhaust(k) {
  const { box, local, add, label } = k
  local(0, rig.top, -9.39, 0, () => {
    // Three insulated risers align with the actual stack bases above.
    box(-2.306, 3.269, 0, 7.307, 0.638, 1.133, ox, 'steel')
    for (const x of rig.stacks) {
      add(disk, x, 3.754, 0, 0.528, 0.876, 0.528, steel, 'steel')
      add(disk, x, 3.672, 0, 0.599, 0.138, 0.599, zinc, 'steel')
      for (const s of sides) box(x + 0.588 * s, 3.257, 0, 0.092, 0.738, 1.22, rust, 'steel')
      box(x, 3.271, -0.568, 0.849, 0.401, 0.063, ink, 'steel')
      for (let i = -1; i <= 1; i++)
        box(x, 3.269 + 0.115 * i, -0.609, 0.811, 0.059, 0.11, steel, 'steel', 0, 0.54)
    }
    // Both the fuel shutoff and its instrument rack are fixed to solid
    // jambs. The doorway in between still opens onto the ladder landing.
    local(-5.62, 0, -5.51, 0, () => {
      line(
        k,
        [
          [0, 3.65, 4.35],
          [0, 3.65, 0.112],
          [0, 1.968, 0.112],
        ],
        0.076,
      )
      add(disk, 0, 2.008, 0.112, 0.105, 0.087, 0.105, zinc, 'steel')
      box(0, 1.512, 0.089, 0.648, 0.937, 0.153, ink, 'steel')
      box(0, 1.512, 0.151, 0.584, 0.89, 0.07, ox, 'steel')
      shutoff(k, 0, 1.428, 0.243, 0.199)
      label(0, 1.826, 0.189, 0.549, 0.15, 'HELI FUEL', ivory)
    })
    local(-2.421, 0, -5.503, 0, () => {
      box(0, 2.851, 0.073, 0.264, 2.602, 0.144, steel, 'steel')
      box(0, 1.519, 0.096, 0.728, 1.208, 0.19, teal, 'steel')
      box(0, 1.705, 0.182, 0.619, 0.622, 0.055, ink)
      label(0, 1.89, 0.216, 0.562, 0.147, 'EXHAUST', ivory)
      for (let j = 0; j < 3; j++) {
        box(
          -0.042 * j,
          1.744 - j * 0.116,
          0.214,
          0.451 - 0.084 * j,
          0.057,
          0.024,
          j === 2 ? warm : cold,
        )
        box((j - 1) * 0.181, 1.192, 0.209, 0.126, 0.116, 0.066, j === 0 ? red : ink, 'steel')
      }
    })
    line(
      k,
      [
        [-6.07, 3.65, -1.16],
        [-2.48, 3.65, -1.16],
        [-2.48, 3.65, -0.572],
      ],
      0.099,
    )
    for (const x of [-4.112, -0.29]) {
      box(x, 3.926, -1.762, 0.146, 0.462, 0.14, steel, 'steel')
      stripLamp(k, x, 3.709, -1.762, 1.472, warm)
    }
    local(-2.48, 0, -0.774, Math.PI, () => {
      box(0, 1.441, 0.052, 0.621, 1.032, 0.109, ink, 'steel')
      box(0, 1.137, 0.109, 0.592, 0.323, 0.05, rust, 'steel')
      label(0, 1.138, 0.138, 0.558, 0.154, 'AIR', ivory)
      gauge(k, 0, 1.639, 0.112, 0.24, -0.39)
      for (const s of sides) box(s * 0.182, 2.463, 0.061, 0.072, 1.031, 0.118, gold, 'steel')
    })
  })
}

export function rigStations(k, map) {
  fuelBridge(k, map)
  office(k)
  workshops(k)
  exhaust(k)
}
