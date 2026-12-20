// node test/challenge-bench.js [trials per scenario] [Tempest|Deagle] > /tmp/challenge.json
// Deterministic simulation at the game's tick rate. A mirror uses the same
// controller in seat zero. Delay holds its inputs in a FIFO, without emulating
// network snapshots, rendering or human reaction. This is not a player win rate.
import assert from 'node:assert/strict'
import { GodDuel, challenger } from '../god-bot.js'
import { deagleCadence } from '../public/duel.js'
import { dt } from '../public/arena.js'
import { maps } from '../public/maps.js'

const trials = Number(process.argv[2] ?? 40)
assert(Number.isSafeInteger(trials) && trials > 0, 'Expected a positive integer trial count')
const weapon = process.argv[3] ?? 'Tempest'
assert(['Tempest', 'Deagle'].includes(weapon))
const seed = 39946
const stride = 17081
function seeded(n) {
  return () => ((n = Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}

function trial(map, mode, delay, n) {
  const game = new GodDuel(map)
  game.appearance[1].style = weapon
  game.random = seeded(seed + n * stride)
  game.connect(0)
  game.input(0, { type: 'ready' })
  const [player, bot] = game.players
  if (weapon === 'Deagle') {
    // Keep the old semiautomatic release cadence with identical current
    // visibility, navigation, opponent, recoil tracking and random seeds.
    const drive = game.brain
    game.brain = (...args) => {
      const command = drive(...args)
      if (bot.shot && bot.shotAge < deagleCadence - 1) command.fire = false
      return command
    }
  }
  // Construct both controllers for every case, preserving the same initial
  // random stream even in the two scenarios where the player never shoots.
  const mirror = challenger(map, game.random, 0)
  const queue = []
  const limit = game.ticks + Math.round(game.config.seconds / dt)
  for (let tick = 1; tick <= limit && game.phase !== 'match'; tick++) {
    if (game.phase === 'live') {
      const command =
        mode === 'idle'
          ? { yaw: player.yaw, pitch: 0, k: 0 }
          : mode === 'moving'
            ? { yaw: 0, pitch: 0, k: [8, 1, 4, 2][Math.floor(tick / 50) % 4] }
            : mirror(player, bot, game.boards)
      queue.push(command)
      if (queue.length > delay)
        game.input(0, { type: 'move', epoch: game.epoch, seq: tick, ...queue.shift() })
    }
    game.tick()
  }
  assert.equal(game.phase, 'match', map + ' ' + mode + ' trial ' + n)
  const outcome = player.hp
    ? bot.hp
      ? 'timeouts'
      : 'playerWins'
    : bot.hp
      ? 'botWins'
      : 'doubleKOs'
  assert.equal(game.winner, outcome === 'playerWins' ? 0 : 1)
  return { outcome, ticks: game.elapsed, playerShots: player.shot, botShots: bot.shot }
}

const seconds = (ticks) => +(ticks * dt).toFixed(2)
const rows = []
for (const map of Object.keys(maps)) {
  for (const [mode, delay] of [
    ['idle', 0],
    ['moving', 0],
    ['mirror', 0],
    ['mirror', 4],
    ['mirror', 9],
    ['mirror', 14],
  ]) {
    const outcomes = { playerWins: 0, botWins: 0, doubleKOs: 0, timeouts: 0 }
    const times = []
    let playerShots = 0,
      botShots = 0,
      botFired = 0
    for (let i = 0; i < trials; i++) {
      const r = trial(map, mode, delay, i)
      outcomes[r.outcome]++
      times.push(r.ticks)
      playerShots += r.playerShots
      botShots += r.botShots
      if (r.botShots > 0) botFired++
    }
    times.sort((a, b) => a - b)
    rows.push({
      map,
      mode,
      delayTicks: delay,
      ...outcomes,
      meanSeconds: seconds(times.reduce((a, b) => a + b, 0) / trials),
      p95Seconds: seconds(times[Math.ceil(0.95 * trials) - 1]),
      maxSeconds: seconds(times.at(-1)),
      playerShots,
      botShots,
      botFired,
    })
  }
}
console.log(JSON.stringify({ weapon, trials, seed, stride, tickRate: 1 / dt, rows }, null, 2))
