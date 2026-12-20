import { flagHome } from './public/flag-home.js'
import { angle, clamp, graph, heading } from './bot-navigation.js'
import { armorSpots } from './public/maps.js'

// A loose flag has a public waypoint. Once it's carried, both HUDs
// point to the destination, never the enemy's position through walls.
// Deliberately keep the carrier's coordinates out of these orders.
export function flagOrders(game, p, role, drive) {
  const home = flagHome(p.seat)
  const away = flagHome(p.seat + 1)
  const side = Math.sign(home.z)
  const grid = graph(game.map)
  const pad = (x, y, z) => grid.nearest({ x: side * x, y, z: side * z }, game.boards)
  const tower = armorSpots.flare
  const ladder = pad(1, 0, 4)
  const front = pad(3, 4, 6)
  const cover = pad(-3.5, 0, 6)
  const fork = pad(3.5, 0, 15.5)
  const runIn = [null, ladder, cover, front][role]
  const intercept = [away, pad(-3, 3.4, -8.5), pad(2.5, 0, -14), pad(-3, 0, -15.5)][role]
  const escort = [fork, front, cover, ladder][role]
  const close = (point, d) => Math.hypot(p.x - point.x, p.z - point.z, 1.5 * (p.y - point.y)) < d
  let staging = !!runIn
  let wait = 0

  function look(target, tick) {
    const bearing = heading(p, target) + 0.44 * Math.sin(tick * 0.063)
    return {
      k: 0,
      yaw: p.yaw + clamp(angle(bearing - p.yaw), 0.14),
      pitch: p.pitch * 0.76,
      fire: false,
    }
  }

  return function run(tick) {
    const f = game.flag
    let goal
    const carrying = f.carrier === p.seat
    const loose = f.carrier === null
    const friendly = !loose && f.carrier % 2 === p.seat % 2
    if (!loose || f.returnTicks || tick > 380) staging = false
    if (staging && close(runIn, 0.68)) staging = false
    if (carrying) goal = home
    else if (loose) goal = staging ? runIn : f
    else if (friendly) goal = escort
    else goal = intercept

    if (loose || carrying) wait = 0
    else if (wait >= 120) goal = friendly ? home : away
    else if (!p.climbing && p.on && close(goal, 1.1)) {
      // Watch the crossing briefly before moving on to the pad.
      wait++
      return look(tower, tick)
    }
    const move = drive.follow(p, goal, game.boards)
    return move ?? look(loose ? f : tower, tick)
  }
}
