import { pennants, wirePoint } from './life.js'
import { agrumi } from './arena-posters.js'
import { marketDetail } from './market-detail.js'
import { marketHall } from './market-hall.js'
import { servingCounter } from './market-counter.js'
import * as T from './three.js'

const plaster = 0xf4dda8,
  sand = 0xdeaa71,
  terra = 0xb3502d,
  white = 0xfff2ca
const wood = 0x975537,
  oak = 0x58352b,
  shade = 0x3e302b,
  green = 0x277065
const half = Math.PI / 2

export function marketScenery(k, map) {
  const { box, local, label, add, pipe, rand } = k
  const detail = marketDetail(k)
  const ball = new T.IcosahedronGeometry(0.5, 0)
  const pot = new T.CylinderGeometry(0.5, 0.37, 1, 10)
  const cypress = new T.IcosahedronGeometry(0.5, 1)
  const archFill = new T.CircleGeometry(1, 16, 0, Math.PI)
  function arch(x, y, z, r, paint) {
    box(x, y / 2, z, 2 * r, y, 0.03, shade)
    add(archFill, x, y, z + 0.016, r, r, 1, shade)
    for (const s of [-1, 1]) {
      box(x + s * (r + 0.14), y / 2, z + 0.025, 0.27, y, 0.1, paint, 'cast')
      for (const h of [0.17, y]) box(x + s * (r + 0.14), h, z + 0.03, 0.44, 0.23, 0.14, white)
    }
    for (let j = 0; j < 15; j++) {
      const a = ((j + 0.5) * Math.PI) / 15
      box(
        x + (r + 0.13) * Math.cos(a),
        y + (r + 0.13) * Math.sin(a),
        z + 0.025,
        j === 7 ? 0.42 : 0.29,
        (r + 0.17) * 0.21,
        0.12,
        j % 2 ? white : paint,
        'grain',
        0,
        0,
        a,
      )
    }
    for (let j = 0; j < 4; j++) {
      const a = ((j + 0.5) * Math.PI) / 4
      pipe([x, y, z + 0.037], [x + r * Math.cos(a), y + r * Math.sin(a), z + 0.037], 0.035, wood)
    }
    box(x, y, z + 0.05, r * 2, 0.11, 0.045, oak)
  }
  function blooms(x, y, z) {
    add(pot, x, y, z, 0.42, 0.41, 0.42, terra)
    for (let i = 0; i < 8; i++) {
      const a = rand() * 6.28
      add(
        ball,
        x + Math.cos(a) * 0.21,
        y + 0.23 + rand() * 0.25,
        z + Math.sin(a) * 0.17,
        0.34,
        0.27,
        0.37,
        i % 2 ? 0x456130 : 0x719342,
      )
      add(
        ball,
        x + Math.cos(a) * 0.26,
        y + 0.44 + rand() * 0.15,
        z + Math.sin(a) * 0.21,
        0.16,
        0.15,
        0.16,
        i % 3 ? 0xed4270 : 0xffb543,
      )
    }
  }
  function windows(x, y, z, tint, balcony) {
    box(x, y, z, 1.34, 2, 0.15, white)
    box(x, y, z + 0.08, 1.1, 1.8, 0.08, shade)
    box(x, y, z + 0.14, 0.054, 1.8, 0.045, wood)
    box(x, y + 0.18, z + 0.14, 1.1, 0.073, 0.045, wood)
    box(x, y - 1, z + 0.02, 1.61, 0.15, 0.38, white)
    for (const s of [-1, 1]) {
      box(x + 0.91 * s, y, z + 0.12, 0.52, 1.82, 0.088, tint, 'oak')
      for (let j = -3; j <= 3; j++)
        box(x + 0.91 * s, y + j * 0.22, z + 0.175, 0.48, 0.052, 0.065, tint)
    }
    if (balcony) {
      box(x, y - 1, z + 0.37, 2.85, 0.18, 0.94, plaster)
      box(x, y - 0.12, z + 0.8, 2.76, 0.07, 0.066, shade)
      for (let j = -6; j <= 6; j++) box(x + j * 0.226, y - 0.55, z + 0.8, 0.037, 0.9, 0.043, shade)
      for (const s of [-1, 1]) box(x + s * 1.35, y - 0.12, z + 0.42, 0.055, 0.07, 0.81, shade)
      blooms(x - 0.79, y - 0.72, z + 0.57)
      blooms(x + 0.79, y - 0.72, z + 0.57)
    }
  }

  marketHall(k, map)
  detail.pavement(map)
  detail.tilePanels(map.deck)
  for (const block of map.boxes) {
    const { x, y, z, w, h, d, material: m } = block
    if (['pier', 'bridge', 'parapet', 'canopy', 'post'].includes(m)) continue
    const tint = m === 'clay' ? terra : green
    if (w > map.width || d === map.depth) {
      const side = d === map.depth,
        span = side ? d : map.width
      local(x, 0, z, side ? -Math.sign(x) * half : z > 0 ? Math.PI : 0, () => {
        box(0, h / 2, 0, span + (side ? 0 : 1.2), h, 0.6, side ? 0xffddac : sand)
        box(0, h - 0.16, 0, span, 0.29, 0.91, white)
        box(0, 0.32, 0.31, span, 0.64, 0.04, 0xc99f78, 'cast')
        const n = side ? 7 : 5
        for (let i = 0; i < n; i++) {
          const u = ((i - (n - 1) / 2) * span) / n
          const cloth = side && i % 2 ? 0x8d462e : tint
          arch(u, 2.59, 0.33, 1.45, plaster)
          detail.doorway(u, i + (side ? 1 : 0) + (x + z > 0 ? 3 : 0), cloth)
          if (!side && (i === 0 || i === n - 2)) {
            const middle = u + span / n / 2
            box(middle, 1.762, 0.346, 1.31, 1.91, 0.059, oak, 'oak')
            k.poster(middle, 1.762, 0.38, 1.255, 1.837, agrumi)
          }
          if (i < n - 1) detail.lantern(u + span / n / 2, 3.27, 0.568)
          if (i === Math.floor(n / 2)) {
            box(u, 4.83, 0.34, 1.11, 0.66, 0.12, cloth)
            label(u, 4.83, 0.41, 0.72, 0.61, side ? '✦' : z > 0 ? '01' : '02')
          }
          const high = i % 3 === 2 ? 10.75 + rand() * 0.58 : 7.95 + rand() * 1.36
          const wall = [0xe59969, 0xf3c06e, 0xf7e3c6, 0xd88b63][Math.floor(rand() * 4)]
          box(u, high / 2, -2.2, span / n, high, 4, wall)
          windows(u, 6.99, -0.15, cloth, i % 2 === 0)
          if (high > 10) windows(u, 9.46, -0.15, i % 2 ? green : oak, false)
          if (i === 1 || i === n - 2)
            detail.washing(u - (span / n) * 0.48, 7.28, 0.32, (span / n) * 0.96)
          if (i % 2 === 0)
            detail.vine(u - 0.48, 6.24, 0.714, 1.35 + (i % 3) * 0.32, i % 4 ? 0xd62f71 : 0xe3494d)
          if (i % 3 === 1) detail.vine(u - (span / n) * 0.49, high - 0.12, 0.28, 3.65, 0xb92265)
          box(u, high - 0.18, -0.07, span / n, 0.128, 0.35, plaster)
          for (const dir of [-1, 1]) {
            box(u + dir * (span / n / 2 - 0.117), high / 2, -0.143, 0.131, high, 0.17, 0xcd9467)
            if (i % 2)
              pipe([u + dir * 1.469, 5.72, 0.116], [u + dir * 1.469, high, 0.116], 0.041, 0x5a4738)
          }
          box(u, high, -2.18, span / n + 0.37, 0.26, 4.63, terra)
          for (let j = -1.95; j <= 1.95; j += 0.22)
            pipe(
              [u + j, high + 0.087, 0.24],
              [u + j, high + 0.54, -1.95],
              0.108,
              rand() < 0.5 ? terra : 0xc76c41,
            )
          if (i % 3 === 1) box(u + 0.78, high + 0.5, -2, 0.54, 1.92, 0.55, sand)
        }
      })
      continue
    }
    if (m === 'pale') {
      const count = Math.ceil(Math.max(w, d) / 1.45)
      local(x, y, z, d > w ? half : 0, () => {
        detail.crate(Math.max(w, d), Math.min(w, d), h, count, Math.floor(Math.abs(z)) % 3)
      })
      continue
    }
    const stall = m !== 'stone'
    if (stall) {
      box(x, y + 0.422, z, w, 0.844, d, oak, 'oak')
      if (block.counter) servingCounter(k, detail, block, tint)
      else {
        box(x, y + h - 0.503, z, w, 1.006, d, oak, 'oak')
        box(x, y + h / 2, z, w > d ? w : w - 0.61, h, d > w ? d : d - 0.61, oak, 'oak')
      }
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          box(x + a * (w / 2 - 0.08), y + h / 2, z + b * (d / 2 - 0.08), 0.16, h, 0.16, wood, 'oak')
    } else box(x, y + h / 2, z, w, h, d, plaster)
    for (let i = 0; i < 4; i++)
      local(x, y, z, i * half, () => {
        const width = i % 2 ? d : w,
          face = (i % 2 ? w : d) / 2
        if (stall) {
          const serving = block.counter && i % 2 === 0
          if (!serving) box(0, h - 0.61, face + 0.012, width, 0.78, 0.035, tint)
          if (width > 1.91) {
            if (!serving) detail.display(width, face, h, m === 'blue')
          } else {
            box(0, h / 2, face - 0.018, width - 0.14, h - 0.11, 0.035, wood, 'oak')
            if (m === 'clay') {
              box(0, 1.356, face + 0.029, 0.922, 0.947, 0.066, shade, 'oak')
              k.poster(0, 1.356, face + 0.066, 0.873, 0.882, agrumi)
            } else {
              for (let j = 0; j < 6; j++)
                box(0, 1.03 + j * 0.097, face + 0.015, width - 0.31, 0.067, 0.044, oak, 'oak')
            }
          }
          const count = Math.round(width / 0.31)
          for (let j = 0; j < count; j++) {
            const u = ((j + 0.5) * width) / count - width / 2
            const cloth = j % 2 ? tint : white
            box(u, h - 0.165, face + 0.034, width / count, 0.33, 0.057, cloth)
            add(
              archFill,
              u,
              h - 0.33,
              face + 0.067,
              width / count / 2,
              0.115,
              1,
              cloth,
              'grain',
              0,
              0,
              Math.PI,
            )
          }
          for (const s of [-1, 1])
            box(s * (width / 2 - 0.067), h / 2, face + 0.013, 0.112, h, 0.072, wood, 'oak')
          box(0, 0.82, face + 0.036, width, 0.105, 0.094, sand, 'oak')
          // A woven runner folded across the shutter, with a stepped diamond border.
          if (width > 1.91) {
            box(0, 0.43, face + 0.026, 1.35, 0.77, 0.032, tint)
            for (const s of [-1, 1]) {
              box(s * 0.57, 0.43, face + 0.048, 0.056, 0.77, 0.007, white)
              box(s * 0.45, 0.43, face + 0.048, 0.026, 0.77, 0.007, white)
            }
            for (let n = -1; n <= 1; n++) {
              const a = Math.PI / 4,
                u = n * 0.255
              box(u, 0.44, face + 0.049, 0.154, 0.154, 0.012, white, 'grain', 0, 0, a)
              box(u, 0.44, face + 0.059, 0.087, 0.087, 0.012, tint, 'grain', 0, 0, a)
            }
            for (let j = 0; j < 15; j++)
              box((j - 7) * 0.08, 0.052, face + 0.043, 0.037, 0.093, 0.018, white)
          }
          if (width > 1.91 && !serving)
            label(
              0,
              h - 0.718,
              face + 0.047,
              width * 0.76,
              0.534,
              m === 'clay' ? '01   AGRUMI' : '02   FIORI',
            )
        } else {
          box(0, 0.32, face + 0.012, width, 0.64, 0.05, sand, 'cast')
          box(0, h - 0.18, face + 0.021, width, 0.21, 0.06, terra)
          if (width > 1.91 && i % 2 === 0) {
            box(0, h * 0.57, face + 0.012, 1.28, 0.83, 0.053, green)
            label(0, h * 0.57, face + 0.049, 1, 0.58, 'PIAZZA')
          }
        }
      })
    if (stall)
      for (let j = 0; j < 11; j++)
        box(x + ((j + 0.5) / 11 - 0.5) * w, y + h, z, w / 11, 0.026, d, j % 2 ? tint : white)
  }

  for (const s of [-1, 1])
    local(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      if (s === -1) detail.cupola()
      else {
        // Campanile with open belfry and terracotta spire.
        const spire = new T.ConeGeometry(0.5, 1, 4)
        const bell = new T.CylinderGeometry(0.32, 0.68, 1.23, 12)
        box(6, 6.3, -19, 3.9, 12.6, 3.9, plaster)
        for (const h of [9.2, 12.52, 15.61]) box(6, h, -19, 4.44, 0.37, 4.44, white)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) box(6 + 1.6 * i, 14, -19 + j * 1.6, 0.68, 3, 0.68, sand)
        add(bell, 6, 14, -19, 1, 1, 1, 0x72543a)
        add(spire, 6, 17.52, -19, 6.61, 3.57, 6.61, terra, 'grain', Math.PI / 4)
        pipe([6, 19, -19], [6, 20, -19], 0.065, oak)
        add(ball, 6, 20, -19, 0.4, 0.4, 0.4, 0xe5b046)
        for (let j = 0; j < 4; j++)
          local(6, 0, -19, j * half, () => {
            add(archFill, 0, 10.85, 1.962, 1.21, 1.21, 1, white)
            add(archFill, 0, 10.85, 1.962, 1.21, 1.21, 1, white, 'grain', 0, 0, Math.PI)
            box(0, 11.19, 1.98, 0.087, 0.74, 0.049, shade)
            box(0.34, 10.96, 1.98, 0.8, 0.086, 0.049, shade, 'grain', 0, 0, 0.33)
            for (let i = 0; i < 12; i++)
              box(
                Math.cos((i * Math.PI) / 6),
                10.85 + Math.sin((i * Math.PI) / 6),
                1.982,
                0.18,
                0.079,
                0.036,
                oak,
                'grain',
                0,
                0,
                (i * Math.PI) / 6,
              )
          })
      }
      for (let j = 0; j < 12; j++) {
        const x = 15 + rand() * 5,
          z = rand() * 30 - 15,
          h = 6 + rand() * 9
        for (let i = 0; i < 4; i++)
          add(
            cypress,
            x,
            h * (0.51 + i * 0.1),
            z,
            1.88 - i * 0.32,
            h * (0.77 - i * 0.09),
            1.83 - i * 0.31,
            j % 2 ? 0x455d27 : 0x355537,
            'far',
            i,
          )
      }
      // Cloth is added after the static batches have been lit.
      for (let j = 0; j < pennants; j++) pipe(wirePoint(j), wirePoint(j + 1), 0.02, oak)
    })
}
