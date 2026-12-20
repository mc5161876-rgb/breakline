// Tall enough to hide a crouched head, clear of a standing sightline.
// The armored rails occupy existing fixtures, never the climbable crates.
export const coverHeight = 1.43

// Geometry in metres. Each added part is both a physical solid and the
// input to its finish in land-structures. Empty doorways really are empty.
export function structure(map) {
  const parts = (map.structures ??= [])
  const signs = (map.signs ??= [])
  function solid(x, z, w, d, y, top, finish, detail = 'wall', extra) {
    const b = { x, z, w, d, y, h: top - y, material: finish, detail, ...extra }
    if (!(w > 0 && d > 0 && top > y)) throw Error('Invalid solid in ' + map.id)
    parts.push(b)
    map.boxes.push(b)
    return b
  }
  function plate(x, z, w, d, top, finish = 'steel', thick = 0.24) {
    return solid(x, z, w, d, top - thick, top, finish, 'plate', { walkable: true })
  }
  function ladder(x, z, dx, dz, bottom, top, name) {
    const l = { x, z, dx, dz, bottom, top, name }
    ;(map.ladders ??= []).push(l)
    return l
  }
  // Openings are spans along the wall, with absolute sill/lintel heights.
  // The frame is cut once for rendering, sight, player hulls and footsteps.
  function wall(axis, center, start, end, y, top, finish, holes = [], thick = 0.22) {
    const slice = (a, b, lo, hi, board = false) => {
      if (b - a < 1e-6 || hi - lo < 1e-6) return
      const mid = (a + b) / 2,
        length = b - a
      const x = axis === 'x' ? mid : center,
        z = axis === 'x' ? center : mid
      const w = axis === 'x' ? length : thick,
        d = axis === 'x' ? thick : length
      if (board) {
        const panels = (map.panels ??= [])
        panels.push({
          x,
          z,
          w,
          d,
          y: lo,
          h: hi - lo,
          ...(board === 'glass' ? { glass: true } : {}),
        })
      } else solid(x, z, w, d, lo, hi, finish)
    }
    let last = start
    for (const [a, b, sill, lintel, shutter] of holes) {
      if (a < last || b <= a || b > end || sill < y || lintel > top || sill >= lintel)
        throw Error('Invalid opening in ' + map.id)
      slice(last, a, y, top)
      slice(a, b, y, sill)
      slice(a, b, lintel, top)
      if (shutter) slice(a, b, sill, lintel, shutter)
      last = b
    }
    slice(last, end, y, top)
  }
  function stairs(x, z, dx, dz, width, run, y, top, finish = 'steel') {
    const count = Math.ceil((top - y) / 0.235)
    const tread = run / count
    if (tread < 0.19) throw Error('Stairs too steep in ' + map.id)
    for (let j = 1; j <= count; j++) {
      const t = (j - 0.5) * tread
      const height = y + ((top - y) * j) / count
      solid(
        x + dx * t,
        z + dz * t,
        dx ? tread : width,
        dz ? tread : width,
        Math.max(y, height - 0.31),
        height,
        finish,
        'tread',
        { step: true, dx, dz, walkable: true },
      )
    }
  }
  function sign(text, x, y, z, turn, width, height = 0.42) {
    signs.push({ text, x, y, z, turn, width, height })
  }
  return { solid, plate, wall, ladder, stairs, sign }
}
