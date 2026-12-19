import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { stepPlayer } from '../public/duel.js'
import { walkBit } from '../public/gait.js'
import { armorSpots } from '../public/maps.js'

// Sweep across the width of the pickup, including the former cabinet and
// boxcar corners. A grant alone would pass even if the next step hit cover.
const lanes = { spillway: ['z'], mercato: ['x'], highline: ['x', 'z'] }
for (const [map, axes] of Object.entries(lanes)) {
  for (const axis of axes) {
    test(map + ' keeps both players moving through armor on the ' + axis + ' axis', () => {
      for (const seat of [0, 1]) {
        for (const offset of [-0.85, -0.45, 0, 0.45, 0.85]) {
          for (const mode of ['run', 'walk', 'knife']) {
            const game = new Game(map)
            game.connect(0)
            game.connect(1)
            game.reset('live')
            game.ticks = 600
            const p = game.players[seat]
            const spot = armorSpots[map]
            const sign = seat ? 1 : -1
            const yaw = (axis === 'x' ? Math.PI / 2 : 0) + seat * Math.PI
            Object.assign(p, spot, { yaw })
            p[axis] -= sign * 3
            p[axis === 'x' ? 'z' : 'x'] += offset
            const predicted = { ...p }
            const k = mode === 'walk' ? 1 | walkBit : 1
            const knife = mode === 'knife'
            const label = [map, axis, seat, offset, mode].join(' ')
            let peak = 0
            const progress = () => sign * (p[axis] - spot[axis])
            for (let seq = 1; seq <= 180 && progress() < 2.5; seq++) {
              game.input(seat, { type: 'move', epoch: game.epoch, seq, yaw, pitch: 0, k, knife })
              game.tick()
              stepPlayer(predicted, k, game.config, knife)
              assert.equal(p[axis], predicted[axis], label)
              const speed = Math.hypot(p.vx, p.vz)
              peak = Math.max(peak, speed)
              if (p.armor) assert(speed >= peak * 0.99, label)
            }
            assert.equal(p.armor, game.config.damage * 2, label)
            assert.equal(game.armorSpot, null)
            assert(progress() >= 2.5, label)
          }
        }
      }
    })
  }
}
