import * as T from './three.js'

const oak = 0x73412b,
  walnut = 0x422719,
  ivory = 0xffebbd,
  brass = 0xe8ad51,
  leaf = 0x395e37

// A serving pass from the square into the arcade. Keep the ledge, jambs
// and header flush with their sight solids, even after the last slat
// comes out. Only the shallow relief faces out into the walking lane.
export function servingCounter(k, detail, b, tint) {
  const { x, z, w, d, h, counter: slot } = b
  const sill = slot.y,
    head = sill + slot.h,
    face = d / 2,
    flowers = b.material === 'blue'
  const { box, add, local, label, pipe } = k
  const disk = new T.CircleGeometry(0.5, 16)
  function medallion(u, v) {
    const r = face + 0.047
    add(disk, u, v, r, 0.295, 0.295, 1, brass)
    add(disk, u, v, r + 0.002, 0.266, 0.266, 1, walnut)
    if (flowers) {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        add(
          disk,
          u + 0.068 * Math.cos(a),
          v + 0.068 * Math.sin(a),
          r + 0.004,
          0.092,
          0.063,
          1,
          ivory,
          'grain',
          0,
          0,
          a,
        )
      }
      add(disk, u, v, r + 0.006, 0.08, 0.08, 1, 0xffb324)
    } else {
      add(disk, u, v - 0.018, r + 0.004, 0.177, 0.17, 1, 0xff981b)
      add(disk, u - 0.038, v + 0.019, r + 0.006, 0.052, 0.018, 1, ivory, 'grain', 0, 0, 0.68)
      add(disk, u + 0.032, v + 0.076, r + 0.007, 0.108, 0.051, 1, 0x8ebb46, 'grain', 0, 0, 0.43)
    }
  }

  function priceTag(u) {
    const r = face + 0.025
    for (const s of [-1, 1]) pipe([u, 1.773, r], [u + s * 0.158, 1.52, r], 0.008, ivory)
    add(disk, u, 1.773, r + 0.012, 0.043, 0.043, 1, brass)
    box(u, 1.302, r, 0.442, 0.596, 0.03, brass)
    box(u, 1.302, r + 0.017, 0.407, 0.559, 0.009, walnut)
    medallion(u, 1.397)
    label(u, 1.149, r + 0.024, 0.284, 0.16, '1,50', ivory)
  }

  // Enamel dial, brass bezel and a long red needle. The scale is built
  // into the oak post, so the two firing lanes stay visibly separate.
  function scale(u) {
    const v = (sill + head) / 2
    box(u, v, face + 0.008, slot.w, slot.h, 0.023, walnut, 'oak')
    box(u, v, face + 0.022, 0.502, 0.485, 0.034, tint)
    add(disk, u, v, face + 0.044, 0.462, 0.462, 1, brass)
    add(disk, u, v, face + 0.047, 0.422, 0.422, 1, walnut)
    add(disk, u, v, face + 0.05, 0.392, 0.392, 1, ivory)
    for (let i = -8; i <= 8; i++) {
      const a = i * 0.285
      box(
        u - Math.sin(a) * 0.165,
        v + Math.cos(a) * 0.165,
        face + 0.054,
        0.009,
        i % 2 ? 0.019 : 0.041,
        0.005,
        walnut,
        'grain',
        0,
        0,
        a,
      )
    }
    box(u - 0.043, v + 0.036, face + 0.058, 0.014, 0.199, 0.008, 0xc0200c, 'grain', 0, 0, 0.87)
    add(disk, u, v, face + 0.064, 0.046, 0.046, 1, walnut)
    add(disk, u, v, face + 0.066, 0.024, 0.024, 1, brass)
    label(u, v - 0.097, face + 0.054, 0.094, 0.078, 'kg', walnut)
  }

  const span = slot.w * 3
  box(x, (h + head) / 2, z, w, h - head, d, oak, 'oak')
  box(slot.x, (0.844 + sill - 0.09) / 2, z, span, sill - 0.09 - 0.844, d, oak, 'oak')
  box(slot.x, sill - 0.045, z, span, 0.09, d + 0.12, ivory, 'cast')
  box(slot.x, (sill + head) / 2, z, slot.w, slot.h, d, oak, 'oak')
  for (const sign of [-1, 1]) {
    const edge = slot.x + (sign * span) / 2
    const side = Math.abs(x + (sign * w) / 2 - edge)
    const display = side > 1
    const cx = edge + (sign * side) / 2
    const inset = 0.11
    const body = cx + (sign * inset) / 2
    box(
      body,
      (head + 0.844) / 2,
      z,
      side - inset,
      head - 0.844,
      display ? d - 0.61 : d,
      walnut,
      'oak',
    )
    if (display) box(body, (head + 1.835) / 2, z, side - inset, head - 1.835, d, walnut, 'oak')
    const jamb = edge + (sign * inset) / 2
    box(jamb, (head + 0.844) / 2, z, inset, head - 0.844, d + 0.058, oak, 'oak')
    for (const end of [-1, 1])
      box(jamb, head - 0.078, z + end * (face + 0.028), inset - 0.004, 0.086, 0.018, brass)
  }

  // Both faces are open for trade. The produce and pottery stay on the
  // solid half, with a little painted ceramic frieze under the pass.
  for (const sign of [1, -1])
    local(x, 0, z, sign === 1 ? 0 : Math.PI, () => {
      const u = sign * (slot.x - x)
      const width = w / 2 + Math.abs(u) - span / 2
      const centre = (-Math.sign(u) * (w - width)) / 2
      local(centre, 0, 0, 0, () => detail.display(width, face, h, flowers))
      priceTag((u + Math.sign(u) * (w / 2 + span / 2)) / 2)

      box(0, head + 0.28, face + 0.012, w, 0.56, 0.035, tint)
      const y = head + 0.238
      label(0, y, face + 0.047, 2.502, 0.429, flowers ? '02   FIORI' : '01   AGRUMI')
      for (const s of [-1, 1]) {
        medallion(s * 1.462, y)
        for (const offset of [-0.037, 0.037])
          box(s * 1.875, y + offset, face + 0.034, 0.396, 0.022, 0.012, ivory)
      }

      scale(u)
      box(u, sill - 0.108, face + 0.024, span, 0.04, 0.058, brass)
      for (let i = -2; i <= 2; i++) {
        const tx = u + (i * span) / 5
        const hue = i % 2 ? (flowers ? 0x1d6270 : 0xbe4823) : leaf
        box(tx, 1.079, face + 0.014, 0.34, 0.347, 0.032, ivory, 'cast')
        box(tx, 1.079, face + 0.036, 0.21, 0.21, 0.016, hue, 'grain', 0, 0, Math.PI / 4)
        add(disk, tx, 1.079, face + 0.05, 0.115, 0.115, 1, brass)
      }
    })
  disk.dispose()
}
