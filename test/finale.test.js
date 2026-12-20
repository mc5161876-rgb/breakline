import assert from 'node:assert/strict'
import test from 'node:test'
import {
  finalists,
  finalePose,
  finaleSeconds,
  finaleSounds,
  reveal,
  squeezes,
  winnerSeconds,
} from '../public/finale.js'
import { matchCast } from '../public/finale-ui.js'

const last = {
  phase: 'match',
  winner: 0,
  round: 4,
  scores: [3, 1],
  players: [{ hp: 100 }, { hp: 0, fatal: { owner: 0 } }],
  names: ['Comet', 'Biscuit'],
  appearance: [{ wardrobe: { rig: 'Flint' } }, null],
}
const before = { players: [{ hp: 100 }, { hp: 100 }] }

test('finale belongs to decided matches only and names the same two people to each peer', () => {
  for (const extra of [
    { phase: 'result' },
    { phase: 'live' },
    { phase: 'pick' },
    { phase: 'paused' },
    { practice: {} },
    { hunt: {} },
    { winner: -1 },
  ]) {
    assert.equal(matchCast({ ...last, ...extra }, before, 0), undefined)
  }
  const a = matchCast(last, before, 0),
    b = matchCast(last, before, 1)
  assert.equal(a.label, 'Match won')
  assert.equal(b.label, 'Match lost')
  assert.deepEqual(a.winner, b.winner)
  assert.deepEqual(a.loser, b.loser)
  assert.equal(a.winner.name, 'Comet')
  assert.equal(a.winner.kit.rig, 'Flint')
  assert.equal(a.loser.name, 'Biscuit')
  const bot = matchCast({ ...last, challenge: {}, winner: 1 }, before, 0)
  assert.equal(bot.winner.bot, true)
  assert.equal(bot.winner.name, 'God Bot')
  assert.equal(bot.label, 'God Bot wins')
  assert.equal(matchCast({ ...last, challenge: {} }, before, 0).label, 'Bot defeated')
})

test('final kill and flag carrier take precedence over team order and earlier eliminations', () => {
  const match = {
    ...last,
    players: [
      { hp: 44 },
      { hp: 0, fatal: { owner: 0 } },
      { hp: 21 },
      { hp: 0, fatal: { owner: 2 } },
    ],
  }
  const old = { players: [{ hp: 44 }, { hp: 0 }, { hp: 21 }, { hp: 62 }] }
  assert.deepEqual(finalists(match, old), { winner: 2, loser: 3 })
  assert.deepEqual(finalists({ ...match, mode: 'flag', flag: { carrier: 0 } }, old), {
    winner: 0,
    loser: 3,
  })
  const timed = { ...match, players: [{ hp: 44 }, { hp: 40 }, { hp: 91 }, { hp: 66 }] }
  assert.deepEqual(finalists(timed, timed), { winner: 2, loser: 3 })
})

test('the last player turned is the runner-up, even if their team changed on the final tick', () => {
  const old = {
    ...last,
    mode: 'infected',
    players: [
      { hp: 0, infected: true },
      { hp: 100, infected: false },
      { hp: 90, infected: true },
    ],
  }
  const win = {
    ...old,
    winner: 1,
    players: [old.players[0], { hp: 0, infected: true, fatal: { owner: 2 } }, old.players[2]],
  }
  assert.deepEqual(finalists(win, old), { winner: 2, loser: 1 })
  assert.deepEqual(finalists(old, old), { winner: 1, loser: 2 })
  assert.equal(matchCast(win, old, 1).label, 'Infected win')
})

test('the camera holds the winner first then the clown, with two and only two synchronized squeezes', () => {
  const cut = reveal + winnerSeconds
  assert.equal(finalePose(reveal - 0.01), undefined)
  assert.equal(finalePose(reveal).winning, true)
  assert.equal(finalePose(cut - 0.01).winning, true)
  assert.equal(finalePose(cut).winning, false)
  assert.equal(finalePose(finaleSeconds), undefined)
  for (const t of [reveal, cut]) assert.deepEqual(finalePose(t, true), finalePose(t + 1, true))
  for (const hz of [10, 24, 30, 60, 90, 144, 240]) {
    const events = []
    for (let i = 1; i / hz < finaleSeconds; i++) {
      finaleSounds(
        (name, { preview }) => {
          assert(preview)
          events.push([name, i / hz])
        },
        (i - 1) / hz,
        i / hz,
      )
    }
    assert.deepEqual(
      events.map((e) => e[0]),
      ['cheer', 'confetti', 'noseHigh', 'noseLow'],
    )
    for (const [i, t] of squeezes.entries())
      assert(Math.abs(finalePose(events[i + 2][1]).t - t) <= 1 / hz + 1e-7)
  }
  finaleSounds(() => assert.fail('stale audio after suspending the tab'), 0, finaleSeconds)
})
