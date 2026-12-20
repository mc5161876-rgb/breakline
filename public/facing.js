import { structure } from './structures.js'

// Build in the local frame facing the centre from either team's yard.
// Turning a wall reverses both its endpoints and the order of its openings.
export function facing(map, side) {
  const part = structure(map)
  if (side === 1) return part
  return {
    solid: (x, z, ...rest) => part.solid(-x, -z, ...rest),
    plate: (x, z, ...rest) => part.plate(-x, -z, ...rest),
    ladder: (x, z, dx, dz, ...rest) => part.ladder(-x, -z, -dx, -dz, ...rest),
    stairs: (x, z, dx, dz, ...rest) => part.stairs(-x, -z, -dx, -dz, ...rest),
    sign: (label, x, y, z, turn, ...rest) => part.sign(label, -x, y, -z, turn + Math.PI, ...rest),
    wall: (axis, c, start, end, y, top, finish, holes = [], thick) =>
      part.wall(
        axis,
        -c,
        -end,
        -start,
        y,
        top,
        finish,
        holes.map(([a, b, ...span]) => [-b, -a, ...span]).reverse(),
        thick,
      ),
  }
}
