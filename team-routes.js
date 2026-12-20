import { houseLevel, orchidLevel, ringLevel } from './public/canopy-houses.js'
import { machinery } from './public/engine-room.js'

// Carry the flank past the ladder to a usable firing angle.
// Optional waypoints favor the quieter entrance where a straight run
// would cross the main fight. All coordinates are in metres.
const at = (x, y, z, via) => ({ x, y, z, via })
export function sideRoutes(id, s) {
  switch (id) {
    case 'solstice':
      return [
        at(4 * s, 3.52, 6 * s),
        at(0, 3.52, 2 * s),
        // Descend the home stair before aiming for the far hatch.
        // Heading straight for its lip would keep the runner on deck.
        at(-3.5 * s, 0, -6 * s, at(machinery.stair * s, machinery.floor, 10 * s)),
        s > 0 ? at(-1, 3.52, 11) : at(9, 3.52, 0, at(10.5, 0, -14)),
      ]
    case 'oilrig':
      return [at(3 * s, 3.91, 0), at(0, 3.91, 3.5 * s), at(0, 7.82, 4 * s), at(4, 7.82, 0)]
    case 'flare':
      return s > 0
        ? [at(8.5, 0, 7.5), at(9.5, 5.55, 7.5, at(14, 0.23, 5.5)), at(1.5, 9.1, -3.5)]
        : [at(-10, 0, -7.5), at(-10, 5.55, -7.5), at(-1.5, 9.1, 3.5)]
    case 'freighter':
      // Both cranes have a direct ladder on the outside lane. The
      // wheelhouse watches the exposed side opposite the port stacks.
      return s > 0
        ? [
            at(13, 9.5, 10, at(13, 0, 20)),
            at(0.5, 5.24, 26.5),
            at(7.5, 0, 7),
            at(4, 2.62, 0.5, at(4.5, 0, 5)),
          ]
        : [
            at(-13, 9.5, -10, at(-13, 0, -20)),
            at(-10, 5.24, -20.5),
            at(-7.5, 0, -7),
            at(4, 2.62, -0.5, at(6.5, 0, -6)),
          ]
    case 'breakwater':
      return [at(-4 * s, 5.72, 10 * s), at(-9 * s, 6.49, 13 * s), at(-13 * s, 3.1, 11 * s)]
    case 'ridgeline':
      return [at(-s, 3.36, 16 * s), at(-0.5 * s, 6.68, 17 * s), at(-5 * s, 0.04, 16 * s)]
    case 'summit':
      return [at(2 * s, 3.6, 7 * s), at(2 * s, 7.05, 2 * s)]
    case 'blackout':
      return [
        at(-7, 2.53, 4.5 * s),
        at(-10, 0, 3 * s, at(-13, 0, 10 * s)),
        at(s > 0 ? 9.5 : 10, 0, 4 * s, at(13, 0, 10 * s)),
      ]
    case 'canopy':
      return [
        at(11.5 * s, houseLevel, 5 * s, at(9 * s, orchidLevel, 13 * s)),
        at(5 * s, ringLevel, 5 * s, at(11.5 * s, houseLevel, 8 * s)),
        at(-3.5 * s, ringLevel, 6.5 * s),
      ]
    case 'highline':
      return [at(-2 * s, 3.72, 8.5 * s), at(-4 * s, 5.33, 0.5 * s), at(-4 * s, 0.57, 3 * s)]
  }
}

// Only one trailing player may trade a direct opening for an overlook
// or a side room. Pairs keep their partner close to the pickup.
const chance = [0, 0, 0, 0.55, 0.82]
export function sideRoute(game, team, role, grid, flank) {
  if (game.teamSize < 3 || role !== game.teamSize - 1) return
  const choices = sideRoutes(game.map, team ? -1 : 1)
  if (game.teamSize === 3 && game.map === 'freighter') {
    // Take the long exposed route only with a teammate covering
    // the same approach. Otherwise screen both ground lanes.
    if (flank === 1 || game.random() >= 0.6) return
  } else if (!choices || game.random() >= chance[game.teamSize]) return
  const point = choices[Math.floor(game.random() * choices.length)]
  const path = (point.via ? [point.via, point] : [point]).map((p) => grid.nearest(p, game.boards))
  if (path.every((n) => grid.reachable.has(n))) return path
}
