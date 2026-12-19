import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { roundMatch, marks, pickSummary } from '../public/rounds.js'
import { recap, roundEnd } from '../public/round-end.js'
import { roundEndSound } from '../public/death-sound.js'

function match(count = 3) {
  const game = new Game('flare', count / 2, 'infected')
  game.random = () => 0
  for (let i = 0; i < count; i++) game.connect(i)
  for (let i = 0; i < count; i++) game.input(i, { type: 'ready', epoch: game.epoch })
  const countdown = game.state()
  assert.equal(roundMatch(countdown), false)
  assert.equal(pickSummary(countdown, 0), '')
  game.ticks = 1
  game.tick()
  return structuredClone(game.state())
}

function cues(previous, state, me) {
  const heard = []
  const sound = { now: () => 5, cancelInspect() {}, play: (name) => heard.push(name) }
  roundEndSound(sound, state, previous, me, state.map)
  return heard
}

test('Infected shows one outcome for all seats and scores the side before the last conversion', () => {
  const live = match()
  live.players[2].infected = true
  const final = structuredClone(live)
  Object.assign(final, { phase: 'match', winner: 1, history: '1' })
  Object.assign(final.players[1], { hp: 0, infected: true })
  final.players[2].points = 300
  for (const i of [0, 1, 2]) {
    const report = recap(final, i)
    assert.equal(report.title, 'Infected win')
    assert.match(report.detail, new RegExp(final.players[i].points + ' pts'))
    assert.deepEqual(marks(final, i), [])
    assert.equal(cues(live, final, i).at(-1), i === 1 ? 'loss' : 'win')
  }
})

test('Survivor timeout and odd-seat death camera use roles, including deaths without a recorded killer', () => {
  const live = match()
  const final = { ...live, phase: 'match', winner: 0 }
  for (const i of [0, 1, 2]) {
    assert.equal(recap(final, i).title, 'Survivors win')
    assert.deepEqual(cues(live, final, i), [i === 0 ? 'loss' : 'win'])
  }
  const p = live.players[2]
  Object.assign(p, { infected: true, hp: 0 })
  const view = { ...p, zoom: 1 }
  roundEnd(live, 2, 0, p.yaw, 0).render(view, null, 500, false)
  assert([view.x, view.y, view.z, view.yaw, view.pitch].every(Number.isFinite))
})

test('two-player Infected cues a fall while play continues without an early victory sound', () => {
  const live = match(2)
  const down = structuredClone(live)
  down.players[0].hp = 0
  assert.deepEqual(cues(live, down, 0), ['fall', 'land'])
  assert.deepEqual(cues(down, down, 0), [])
})
