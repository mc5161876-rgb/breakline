import * as T from './three.js'
import {
  pumpFace,
  pumpLid,
  vault,
  timberCrate,
  freight,
  shedFace,
  port,
  controlRoom,
  alpine,
  signalBox,
  treeLine,
  serviceWall,
  trackHardware,
} from './works-detail.js'

const iron = 0x374750,
  silver = 0x9ba6a6,
  cream = 0xf5ebd7,
  amber = 0xefaf33,
  rust = 0xce5b2b
const half = Math.PI / 2
export function worksScenery(k, map, pilot, scene) {
  const { box, label, local } = k
  const rail = map.id === 'highline'
  const colors = {
    blue: rail ? 0x316281 : 0x337588,
    clay: rail ? 0xb63d27 : 0xcf602d,
    pale: rail ? 0xb9c1bc : 0xd7cbbb,
    stone: rail ? 0x747f85 : 0xadbbb9,
    step: amber,
    hub: 0xd3c9b4,
  }
  for (const b of map.boxes) {
    const { x, y, z, w, d, h, material: m } = b
    const tint = colors[m],
      painted = m === 'blue' || m === 'clay'
    const id = (painted ? m === 'clay' : z > 0) ? '01' : '02'
    if (m === 'hub') {
      // Shallow casting trims frame the original concrete and triple slash.
      for (const v of [0.11, h - 0.09]) box(x, v, z, w + 0.02, 0.095, d + 0.02, iron)
      for (const u of [-1, 1])
        for (const t of [-1, 1]) {
          box(
            x + u * (w / 2 - 0.078),
            h * 0.5,
            z + t * (d / 2 - 0.078),
            0.18,
            h - 0.24,
            0.18,
            0x7c898b,
          )
          for (const v of [0.44, 1.43, 2.42])
            box(x + u * (w / 2 - 0.078), v, z + t * (d / 2 - 0.078), 0.19, 0.043, 0.19, silver)
        }
      vault(k, x, y, z, w, h, d)
    }
    if (m === 'hub' && pilot) {
      pilot.position.set(x, y, z)
      scene.add(pilot)
      continue
    }
    if (w > map.width || d === map.depth) {
      const side = d === map.depth
      const turn = side ? -Math.sign(x) * half : z > 0 ? Math.PI : 0
      const span = side ? d : w
      local(x, y, z, turn, () => {
        serviceWall(k, rail, side, span, h, tint)
        if (side && !rail) {
          // Storm glazing faces the ocean. The concrete sill and the glazing
          // together occupy the full height of the solid side wall.
          box(0, 1.38, 0, span, 2.76, 0.6, 0xbebdb4, 'cast')
          box(0, 2.78, 0, span, 0.09, 0.68, silver)
          box(0, 3.5, 0.27, span, 1.53, 0.036, 0x96d7df, 'glass')
          for (let x = -19; x <= 19; x += 2) {
            box(x, 3.47, 0.25, 0.074, 1.57, 0.14, iron)
            box(x, 2.87, 0.28, 0.18, 0.17, 0.13, silver)
          }
        } else box(0, h / 2, 0, span, h, 0.6, side ? 0xbebdb4 : tint, side ? 'cast' : 'steel')
        box(0, h - 0.05, 0.01, span, 0.1, 0.68, iron)
        const conduit = side && !rail ? 2.47 : h - 0.57
        box(0, conduit, 0.323, span, 0.065, 0.065, silver)
        box(0, 0.18, 0.315, span, 0.36, 0.036, 0x657070, 'cast')
        for (let i = -span / 2 + 0.6; i < span / 2; i += 2) {
          box(i, conduit, 0.345, 0.065, 0.17, 0.07, iron)
          if (!rail) box(i, h + 0.42, 0, 0.055, 0.88, 0.055, iron)
        }
        if (!rail) for (const offset of [0.4, 0.86]) box(0, h + offset, 0, span, 0.05, 0.05, silver)
        if (!side) {
          label(6, 2.25, 0.31, 3.25, 3.25, id)
          label(-6, 2.25, 0.31, 2.34, 0.85, rail ? 'YARD' : 'INTAKE')
          box(0, 1.85, 0.314, 5.35, 3.7, 0.04, iron)
          box(0, 1.74, 0.342, 5, 3.48, 0.025, silver, 'steel')
          for (let i = 0.1; i < 3.45; i += 0.18) box(0, i, 0.364, 5, 0.022, 0.025, 0x68767a)
          for (const s of [-1, 1]) {
            box(s * 2.59, 1, 0.37, 0.145, 2, 0.05, amber)
            for (let j = 0; j < 4; j++) box(s * 2.59, 0.28 + j * 0.5, 0.4, 0.146, 0.21, 0.03, iron)
          }
          label(0, 3.96, 0.317, 3.8, 0.48, rail ? 'TERMINAL' : 'PUMP HOUSE')
        } else
          for (let i = -12; i <= 12; i += 8) {
            box(i, conduit / 2, 0.34, 0.14, conduit, 0.09, 0x6f7f83)
            box(i, conduit, 0.38, 0.44, 0.61, 0.12, iron)
            box(i, conduit, 0.45, 0.37, 0.53, 0.04, silver)
            label(i + 3, conduit - 0.79, 0.31, 1.2, 1.1, '///', iron)
          }
      })
      continue
    }
    if (rail && m === 'pale') {
      timberCrate(k, x, y, z, w, h, d)
      continue
    }
    if (m === 'pale') vault(k, x, y, z, w, h, d)
    if (painted || m === 'stone') pumpLid(k, x, y + h, z, w, d, rail ? 0x94a3ad : tint)
    box(x, y + h / 2, z, w, h, d, tint, painted ? 'steel' : 'cast')
    box(x, y + 0.075, z, w + 0.025, 0.15, d + 0.025, iron)
    box(x, y + h - 0.045, z, w + 0.034, 0.088, d + 0.034, painted ? tint : 0xe2dacb)
    const car = rail && d > 7
    for (let i = 0; i < 4; i++) {
      const width = i % 2 ? d : w,
        depth = i % 2 ? w : d
      local(x, y, z, i * half, () => {
        const face = depth / 2
        if (painted && !rail) pumpFace(k, width, h, face, i % 2 === 0, tint)
        if (car) freight(k, width, h, face, tint, i % 2 === 1)
        if (painted || rail) {
          for (const s of [-1, 1]) {
            const u = s * (width / 2 - 0.08)
            box(u, h / 2, face + 0.012, 0.12, h, 0.045, painted ? tint : silver)
            for (const v of [0.21, h - 0.22]) box(u, v, face + 0.04, 0.055, 0.055, 0.018, iron)
          }
          if (rail) {
            for (let u = -width / 2 + 0.28; u < width / 2 - 0.16; u += 0.36)
              box(u, h / 2, face + 0.012, 0.085, h - 0.28, 0.036, tint)
            box(0, h - 0.2, face + 0.04, width, 0.075, 0.06, cream)
            if (!car) box(0, 0.32, face + 0.04, width, 0.17, 0.06, amber)
            if (car && i % 2) {
              box(0, 1.83, face + 0.05, 2.35, 2.85, 0.055, iron)
              box(0, 1.83, face + 0.085, 2.16, 2.68, 0.036, tint, 'steel')
              for (const s of [-1, 1]) {
                box(s * 0.95, 1.8, face + 0.12, 0.043, 2.64, 0.048, silver)
                if (s === 1) label(s * 2.42, 2.25, face + 0.041, 1.62, 1.65, id)
                else {
                  box(-2.48, 1.95, face + 0.052, 1.73, 0.77, 0.042, cream)
                  label(-2.48, 1.95, face + 0.079, 1.5, 0.63, 'H–741', iron)
                }
                box(s * 0.95, 1, face + 0.15, 0.37, 0.095, 0.041, iron)
              }
              label(0, 1.93, face + 0.111, 1.56, 0.51, 'FREIGHT')
              return
            }
          }
        }
        if (painted && width > 1.9) {
          const front = i % 2 === 0
          if (front) {
            for (const side of [-1, 1]) {
              const u = side * (width / 2 - 0.29)
              for (const v of [0.5, h - 0.48]) {
                box(u, v, face + 0.044, 0.25, 0.1, 0.034, silver)
                box(u, v, face + 0.066, 0.064, 0.067, 0.025, iron)
              }
            }
            box(0, 0.22, face + 0.037, width - 0.25, 0.046, 0.024, rail ? amber : silver)
          }
          if (front)
            label(
              0,
              h * 0.57,
              face + (rail ? 0.042 : 0.008),
              Math.min(width * 0.6, 2.15),
              Math.min(width * 0.68, h * 0.72, 2.12),
              id,
            )
          else if (rail) label(0, h * 0.68, face + 0.042, 1.43, 0.5, 'CARGO')
        }
        if (m === 'stone' && width > 1.7) {
          shedFace(k, width, h, face, rail)
          const v = h * 0.65
          box(0, v, face + 0.04, width * 0.66, 0.72, 0.048, iron)
          for (let j = -2; j <= 2; j++)
            box(0, v + j * 0.123, face + 0.068, width * 0.61, 0.052, 0.039, silver)
          label(-width * 0.18, 0.62, face + 0.043, 0.67, 0.43, '///', iron)
        }
        if (m === 'step' || m === 'pale') {
          for (let j = -1; j <= 1; j++)
            box(j * 0.14, h - 0.165, face + 0.025, 0.085, 0.15, 0.008, iron, 'grain', 0, 0, -0.42)
          for (const s of [-1, 1]) {
            const u = s * (width / 2 - 0.24)
            box(u, h - 0.17, face + 0.03, 0.133, 0.29, 0.041, 0x63747a)
            box(u, h - 0.15, face + 0.064, 0.098, 0.11, 0.043, silver)
            box(u, h - 0.25, face + 0.055, 0.055, 0.055, 0.011, iron)
          }
          if (m === 'step' && !i) {
            box(0, h + 0.005, 0, width - 0.14, 0.013, depth - 0.14, iron)
            for (let j = -6; j <= 6; j++)
              box(0, h + 0.014, j * 0.093, width - 0.23, 0.012, 0.04, 0x8a9fa4)
          }
        }
      })
    }
  }
  if (rail) station(k)
  else coast(k)
}

function coast(k) {
  const { box, pipe, local, label, rand, add } = k
  port(k)
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 32)
  const cap = new T.ConeGeometry(0.5, 1, 32)
  for (const s of [-1, 1]) {
    box(s * 49, 0.86, 0, 68, 0.12, 165, 0x287c94, 'sea')
    const glint = new T.CircleGeometry(0.5, 6)
    for (let j = 0; j < 530; j++)
      add(
        glint,
        s * (16 + rand() * 40),
        0.927,
        rand() * 72 - 36,
        0.07 + rand() * 0.18,
        0.27 + rand() * 1.8,
        1,
        rand() < 0.18 ? 0xddeef0 : 0x469eae,
        'far',
        rand() * 0.26 - 0.13,
        -half,
      )
  }
  for (const s of [-1, 1])
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      // Paired surge tanks with a service catwalk.
      for (const x of [5, 9.3]) {
        const h = x === 5 ? 11.5 : 13
        add(drum, x, h / 2, -24, 3.35, h, 3.35, 0xd3d1c4, 'cast')
        add(drum, x, h - 1.85, -24, 3.38, 1.3, 3.38, rust, 'steel')
        for (const v of [4.9, 7, h - 0.19, h + 0.78]) add(drum, x, v, -24, 3.59, 0.09, 3.59, iron)
        add(cap, x, h + 0.86, -24, 3.56, 0.48, 3.56, silver)
        for (let i = 0; i < 18; i++) {
          const a = (i * Math.PI) / 9
          box(x + Math.cos(a) * 1.75, h + 0.34, -24 + Math.sin(a) * 1.75, 0.047, 1.05, 0.047, iron)
        }
        pipe([x - 1.2, 0, -22.6], [x - 1.2, h - 0.3, -22.6], 0.16, silver)
        for (let y = 5; y < h; y += 1.25)
          pipe([x - 1.2, y, -22.6], [x - 1.2, y + 0.09, -22.6], 0.2, iron)
      }
      box(7, 6, -21.65, 10, 0.27, 1.1, iron)
      for (let j = 0; j < 3; j++)
        pipe([2, 6.18 + j * 0.35, -21.1], [12, 6.18 + j * 0.35, -21.1], 0.035, silver)
      for (let x = 2; x <= 12; x++) box(x, 6.52, -21.1, 0.043, 0.93, 0.043, iron)
      box(-7, 3.51, -22, 10, 7, 5, 0xd1ccbc, 'cast')
      box(-7, 7.6, -22, 9.2, 1.2, 4.8, 0x304e59)
      for (let i = -11; i <= -3; i++) box(i, 7.6, -19.57, 0.08, 1.2, 0.1, silver)
      box(-7, 8.28, -22, 10, 0.21, 5.6, 0xe3dfcf)
      box(-8, 9.7, -22, 0.087, 3, 0.087, iron)
      for (let j = 0; j < 3; j++) box(-8, 10 + j * 0.43, -22, 1.8 - j * 0.27, 0.048, 0.06, iron)
      controlRoom(k)
      for (let j = 0; j < 3; j++) {
        const y = 4.6 + j * 0.54
        pipe([16, y, -16], [16, y, -5], 0.238, j === 1 ? rust : silver)
        for (let z = -16; z <= -5; z += 3) pipe([16, y, z], [16, y, z + 0.15], 0.275, iron)
        pipe([16, 0, -5], [16, y, -5], 0.24, iron)
      }
      for (let z = -15; z <= -5; z += 4) box(16, 2.16, z, 0.6, 4.32, 0.57, iron)
      // Drain runs and broken paint.
      box(7.36, 0.006, 0, 0.24, 0.01, 36, iron)
      for (let j = -18; j < 18; j += 0.12) box(7.36, 0.013, j, 0.225, 0.01, 0.038, silver)
      for (const z of [-16.4, 16.4]) box(3.4, 0.007, z, 6.76, 0.012, 0.09, amber)
      for (let j = -11; j < 12; j += 2) box(6.97, 0.008, j, 0.078, 0.01, 1, amber)
      label(3.4, 0.016, 17.1, 3, 0.68, 'KEEP CLEAR', 0xf9c65a, Math.PI, -half)
    })
}

function station(k) {
  const { box, pipe, local, label } = k
  alpine(k)
  for (const s of [-1, 1])
    local(0, 0, 0, s === 1 ? 0 : Math.PI, () => {
      trackHardware(k)
      // Recessed tracks through the approach and loading platform.
      for (const x of [5.45, 6.89]) {
        box(x, 0.008, 0, 0.22, 0.015, 48, iron)
        box(x, 0.019, 0, 0.109, 0.011, 48, silver)
      }
      for (let i = -23.7; i < 24; i += 0.64) box(6.17, 0.003, i, 2.27, 0.005, 0.21, 0x77665b, 'oak')
      box(7.76, 0.011, 0, 0.104, 0.013, 48, amber)
      // Portal gantries spanning the freight platform.
      for (const z of [-10, -22]) {
        for (const x of [-17.85, 17.85]) {
          box(x, 5, z, 0.45, 10, 0.55, iron)
          pipe([x, 6, z], [x * 0.78, 9, z], 0.14, iron)
        }
        for (const y of [8.8, 10]) box(0, y, z, 36.6, 0.22, 0.47, iron)
        for (let i = -18; i < 18; i++)
          pipe([i, i % 2 ? 8.8 : 10, z], [i + 1, i % 2 ? 10 : 8.8, z], 0.074, 0x657782)
        for (const x of [-6.15, 6.15]) {
          box(x, 8.29, z, 0.11, 1, 0.11, silver)
          for (let i = 0; i < 5; i++) box(x, 8.6 - i * 0.137, z, 0.26, 0.07, 0.26, iron)
          box(x, 7.78, z, 2, 0.065, 0.13, iron)
        }
        if (z === -22) {
          box(0, 7.7, z, 6.1, 1.95, 0.21, 0x204361)
          label(0, 7.7, z + 0.12, 5.2, 1.45, 'HIGHLINE')
        }
      }
      for (const x of [5.65, 6.65]) pipe([x, 7.7, -27], [x, 7.7, 27], 0.034, iron)
      // Signal cabin, pitched eaves and glazed upper storey.
      box(-9, 4, -28, 9.4, 8, 6, 0x936144, 'oak')
      box(-9, 8.2, -28, 10.3, 2.65, 6.5, 0x304b58)
      for (let i = -14; i <= -4; i++) box(i, 8.2, -24.7, 0.12, 2.7, 0.18, cream)
      for (const y of [7, 9.56]) box(-9, y, -28, 10.4, 0.27, 6.9, cream)
      for (const t of [-1, 1]) {
        box(-9 + t * 2.87, 10.53, -28, 6.1, 0.32, 8.3, iron, 'grain', 0, 0, -0.31 * t)
        box(-9 + t * 2.87, 10.75, -28, 6.1, 0.19, 8.3, 0xe3edf0, 'grain', 0, 0, -0.31 * t)
      }
      signalBox(k)
      treeLine(k)
    })
}
