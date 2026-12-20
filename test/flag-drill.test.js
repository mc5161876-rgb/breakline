import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { TeamPractice } from '../team-practice.js'
import { shareMark, teamMark } from '../team-marks.js'
import { canMark } from '../public/team-signals.js'
import { flagOrders } from '../flag-orders.js'
import { flagEvent } from '../public/flag-ui.js'
import { flagHome } from '../public/flag-home.js'
import { armorSpots } from '../public/maps.js'

function advance(game, count) {
  while (count-- > 0) game.tick()
}

function start(g) {
  g.input(0, { type: 'ready', epoch: g.epoch })
  assert.equal(g.phase, 'countdown')
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
}

function drill(size = 2, series = 1, level = 'normal') {
  const g = new TeamPractice('flare', size, level, series, 'flag')
  g.random = () => 0.5
  g.connect(0)
  start(g)
  return g
}

for (const size of [1, 2, 3, 4])
  test(size + 'v' + size + ' flag bots can run the tower and score without assistance', () => {
    const g = drill(size)
    assert.equal(g.agents.length, size * 2 - 1)
    let taken = false
    for (let n = 0; n < 2400 && g.phase === 'live'; n++) {
      g.tick()
      if (g.flag.carrier !== null) taken = true
    }
    assert(taken)
    assert.equal(g.phase, 'match')
    const carrier = g.flag.carrier
    assert(carrier > 0)
    assert.equal(g.winner, carrier % 2)
    const stats = g.state().flagBoard
    assert.equal(stats[carrier].captures, 1)
    assert.equal(stats[carrier].grabs >= 1, true)
    assert.equal(
      stats.reduce((n, x) => n + x.captures, 0),
      1,
    )
    assert.equal(
      stats.reduce((n, x) => n + x.kills, 0),
      stats.reduce((n, x) => n + x.deaths, 0),
    )
    assert.equal(g.players[0].seq, 0)
  })

test('individual respawns restore movement and leave the rest of the team intact', () => {
  const g = drill(3)
  const live = g.players.slice()
  const controllers = g.agents.map((a) => a.think)
  const saved = g.state().flagBoard
  g.damage(1, 100, false, 0)
  g.damage(2, 100, false, 3)
  advance(g, 182)
  assert.equal(saved[1].deaths, 0)
  assert.equal(g.players[1].life, 1)
  assert(g.players[1].seq > 0)
  assert.equal(g.players[2].life, 1)
  assert.equal(g.players[3], live[3])
  assert.equal(g.agents[2].think, controllers[2])
  for (const agent of g.agents) assert.equal(agent.p, g.players[agent.p.seat])
  const board = g.state().flagBoard
  assert.equal(board[0].kills, 1)
  assert.equal(board[3].kills, 1)
  assert.equal(board[1].deaths, 1)
  assert.equal(board[2].deaths, 1)
  assert(g.state().flagBoard.every((r) => !r.stops))
  assert(g.state().flagBoard.every((r) => !('damage' in r)))
})

test('an opponent unseen with the flag can only send bots towards the public pad', () => {
  const g = drill()
  const p = g.players[1]
  const drive = {
    follow(p, destination) {
      return destination
    },
  }
  const run = flagOrders(g, p, 0, drive)
  g.flag = { carrier: 0 }
  for (const key of ['x', 'y', 'z'])
    Object.defineProperty(g.flag, key, {
      get() {
        throw Error('private carrier location read')
      },
    })
  assert.deepEqual(run(100), flagHome(0))
  g.flag.carrier = 1
  assert.deepEqual(run(101), flagHome(1))
})

test('a carrier runs for home and still returns fire down the lane', () => {
  const g = drill(1, 1, 'hard')
  Object.assign(g.players[1], { x: 0.55, y: 0, z: -11.5, yaw: 0, pitch: 0 })
  Object.assign(g.players[0], flagHome(1))
  g.flag.carrier = 1
  let shots = 0
  for (let n = 0; n < 220 && g.phase === 'live'; n++) {
    g.tick()
    shots = Math.max(shots, g.players[1].shot)
  }
  assert(shots > 0)
  assert.equal(g.winner, 1)
})

test('only disabling a carrier earns a stop, uncontested pickups count once, and ties count for neither side', () => {
  const g = new Game('flare', 2, 'flag', 2)
  g.players.forEach((_, i) => g.connect(i))
  g.players.forEach((_, i) => g.input(i, { type: 'ready', epoch: g.epoch }))
  advance(g, g.ticks)
  Object.assign(g.players[0], armorSpots.flare)
  Object.assign(g.players[1], armorSpots.flare)
  g.tick()
  assert(g.state().flagBoard.every((x) => !x.grabs))
  Object.assign(g.players[1], flagHome(1))
  advance(g, 20)
  assert.equal(g.state().flagBoard[0].grabs, 1)
  g.damage(0, 25, false, 1)
  assert.equal(g.state().flagBoard[1].stops, 0)
  g.damage(0, 100, false, 3)
  assert.equal(g.state().flagBoard[3].stops, 1)
  assert.equal(g.state().flagBoard[1].stops, 0)
  Object.assign(g.players[2], armorSpots.flare)
  g.tick()
  Object.assign(g.players[2], flagHome(2))
  g.tick()
  assert.equal(g.phase, 'result')
  const confirmed = g.state().flagBoard
  assert.equal(confirmed[2].captures, 1)
  assert.equal(confirmed[2].grabs, 1)
  advance(g, g.ticks)
  advance(g, g.ticks)
  assert.equal(g.phase, 'live')
  g.damage(3, 100, false, 2)
  assert.equal(g.state().flagBoard[2].kills, 1)
  g.disconnect(0)
  assert.equal(g.phase, 'paused')
  assert.deepEqual(g.state().flagBoard, confirmed)
  g.connect(0)
  assert.deepEqual(g.state().flagBoard, confirmed)
  g.leave(0)
  assert.equal(g.state().flagBoard, undefined)
  g.connect(0)
  assert(g.state().flagBoard.every((r) => Object.values(r).every((v) => !v)))
})

test('series stops are banked, rematches start at zero and a host cannot steer a bot', () => {
  const g = drill(1, 3)
  g.input(1, { type: 'move', epoch: g.epoch, seq: 420, life: 0, yaw: 1, pitch: 0, k: 1 })
  assert.equal(g.queues[1].length, 0)
  while (g.phase !== 'match' && g.round < 4) g.tick()
  assert.deepEqual(g.scores, [0, 2])
  assert.equal(g.state().flagBoard[1].captures, 2)
  start(g)
  assert.equal(g.state().flagBoard[1].captures, 0)
  assert.deepEqual(g.scores, [0, 0])
})

test('flag cues distinguish who took it without repeating on clocks, rejoins or the point', () => {
  const frame = (carrier = null, returnTicks = 0) => ({
    epoch: 4,
    phase: 'live',
    flag: { carrier, returnTicks },
  })
  const f = frame()
  assert.equal(flagEvent(f, frame(0), 0), 'flagTaken')
  assert.equal(flagEvent(f, frame(2), 0), 'flagEscort')
  assert.equal(flagEvent(f, frame(1), 0), 'flagIntercept')
  assert.equal(flagEvent(frame(2), frame(3), 1), 'flagEscort')
  assert.equal(flagEvent(frame(0), frame(null, 600), 2), 'flagDrop')
  assert.equal(flagEvent(frame(null, 12), f, 1), 'flagReset')
  assert.equal(flagEvent(frame(1), f, 1), 'flagReset')
  assert.equal(flagEvent(frame(null, 589), frame(null, 588), 0), undefined)
  assert.equal(flagEvent(f, f, 0), undefined)
  assert.equal(flagEvent(frame(1), frame(1), 0), undefined)
  assert.equal(flagEvent(null, frame(0), 0), undefined)
  assert.equal(flagEvent({ ...f, epoch: 1 }, frame(0), 0), undefined)
  assert.equal(flagEvent(f, { ...frame(0), phase: 'match' }, 0), undefined)
})

test('calls cover teammates only and cannot divert the runner or survive a respawn command', () => {
  const g = drill()
  const p = g.players[0]
  p.pitch = -0.4
  const sent = []
  const seats = g.online.map((_, seat) => ({ ws: { seat } }))
  const send = (ws, m) => sent.push([ws.seat, m])
  const s = { ...g.state(), online: g.online }
  assert(canMark(s, 0))
  assert.equal(s.roundTick, g.roundTick)
  assert(!teamMark(g, 0, g.epoch, 1))
  const again = () => shareMark({ game: g, seats }, 0, g.epoch, send, p.life)
  again()
  assert.deepEqual(
    sent.map((e) => e[0]),
    [0, 2],
  )
  assert.equal(sent[0][1].responder, 2)
  assert.equal(g.backup.seat, 2)
  Object.assign(g.players[2], armorSpots.flare)
  g.stepFlag()
  assert.equal(g.flag.carrier, 2)
  g.tick()
  assert(!g.backup)
  assert.equal(g.rally(sent[0][1]), undefined)
  g.damage(0, 100, false, 1)
  assert(!teamMark(g, 0, g.epoch, 0))
  advance(g, 180)
  assert.equal(g.players[0].life, 1)
  assert(!teamMark(g, 0, g.epoch, 0))
  assert(!teamMark(g, 0, g.epoch))
})
