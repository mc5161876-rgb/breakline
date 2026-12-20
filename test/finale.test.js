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
  assert.equal(a.tally, '3  –  1   /   4 rounds')
  assert.equal(b.tally, '1  –  3   /   4 rounds')
  assert.deepEqual(a.winner, b.winner)
  assert.deepEqual(a.loser, b.loser)
  assert.equal(a.winner.name, 'Comet')
  assert.equal(a.winner.kit.rig, 'Flint')
  assert.equal(a.loser.name, 'Biscuit')
  const bot = matchCast({ ...last, challenge: {}, winner: 1 }, before, 0)
  assert.equal(bot.winner.bot, true)
  assert.equal(bot.winner.name, 'God Bot')
  assert.equal(bot.label, 'God Bot wins')
  assert.equal(bot.tally, 'God Bot challenge')
  assert.equal(matchCast({ ...last, challenge: {} }, before, 0).label, 'Bot defeated')
})

test('both squads see their own score first for eliminations, bot matches and flag captures', () => {
  const players = Array.from({ length: 8 }, () => ({ hp: 100 }))
  for (const winner of [0, 1]) {
    const carrier = winner + 6
    for (const extra of [{}, { botMatch: {} }, { mode: 'flag', flag: { carrier } }]) {
      const match = {
        ...last,
        ...extra,
        winner,
        players,
        teamSize: 4,
        scores: winner ? [1, 3] : [3, 1],
      }
      for (let seat = 0; seat < 8; seat++) {
        const cast = matchCast(match, match, seat)
        const won = seat % 2 === winner
        assert.equal(cast.label, won ? 'Match won' : 'Match lost')
        assert.equal(cast.tally, (won ? '3  –  1' : '1  –  3') + '   /   4 rounds')
        if (extra.flag) assert.equal(cast.winner.seat, carrier)
        assert.match(cast.winner.squad, winner ? /^Bravo/ : /^Alpha/)
        assert.match(cast.loser.squad, winner ? /^Alpha/ : /^Bravo/)
      }
      assert.equal(matchCast(match, match).tally, '3  –  1   /   4 rounds')
      // Following a surviving teammate still uses the eliminated player's
      // side. An absent seat leaves the non-player presentation alone.
      const viewer = 1 - winner
      const connected = players.map(() => true)
      const fallen = { ...match, online: connected, players: players.slice() }
      fallen.players[viewer] = { hp: 0 }
      assert.equal(matchCast(fallen, match, viewer).tally, '1  –  3   /   4 rounds')
      connected[viewer] = false
      assert.equal(matchCast(fallen, match, viewer).tally, '3  –  1   /   4 rounds')
    }
  }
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
  for (const seat of [0, 1, 2]) {
    const infected = matchCast(win, old, seat)
    assert.equal(infected.label, 'Infected win')
    assert.equal(infected.tally, 'Everyone turned')
    assert.equal(infected.loser.squad, null)
    assert.equal(matchCast(old, old, seat).label, 'Survivors win')
    assert.equal(matchCast(old, old, seat).tally, '1 of 3 survived')
  }
  assert.equal(matchCast(win, old).tally, 'Infected')
  const pair = { ...old, players: [{ hp: 100, infected: false }, ...old.players.slice(1)] }
  assert.equal(matchCast(pair, pair, 2).tally, '2 of 3 survived')
  const finish = { ...win, players: [win.players[1], ...win.players.slice(1)] }
  const final = matchCast(finish, pair, 0)
  assert.equal(final.tally, 'Everyone turned')
  assert.equal(final.winner.seat, 2)
  assert.notEqual(final.winner.seat, final.loser.seat)
  assert.equal(matchCast({ ...win, online: [true, false, true] }, old, 1).tally, 'Infected')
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
