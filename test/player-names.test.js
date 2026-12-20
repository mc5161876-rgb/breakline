import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { GodDuel } from '../god-bot.js'
import { Hunt } from '../hunt.js'
import { cleanPlayerName, playerName } from '../public/player-names.js'

const name = (game, seat, value) => game.input(seat, { type: 'playerName', name: value })

test('only an explicit match-name edit changes that seat, never appearance or account fields', () => {
  const g = new Game('mercato', 2)
  g.connect(0)
  g.input(0, { type: 'appearance', style: 'Ridge', name: 'Private' })
  g.input(0, { type: 'cosmetics', username: 'Private', playerName: 'Private' })
  g.input(0, { type: 'playerName', email: 'example@example.invalid', username: 'Private' })
  name(g, 2, 'Offline')
  assert.deepEqual(g.state().names, [null, null, null, null])
  assert.equal(playerName(g.state(), 0), 'Player 1')
  assert.equal(playerName({}, 7), 'Player 8')
  name(g, 0, '  West   Pier ')
  assert.equal(playerName(g.state(), 0), 'West Pier')
  assert.equal(g.state().appearance[0].style, 'Ridge')
  assert(!JSON.stringify(g.state()).includes('Private'))
  const before = g.state()
  name(g, 0, '')
  assert.equal(playerName(g.state(), 0), 'Player 1')
  assert.equal(playerName(before, 0), 'West Pier')
})

test('invalid, hidden, spoofed or overlong labels cannot be stored or displayed', () => {
  const g = new Game('vault')
  g.connect(0)
  name(g, 0, 'Long_Name_12-345')
  const invalid = [
    undefined,
    null,
    false,
    7,
    [],
    {},
    ['name'],
    '   ',
    '--__',
    'X'.repeat(17),
    'a\nb',
    'tail\n',
    'u\u0000rl',
    'c\u200ball',
    'a\u202efoo',
    '<img src=x>',
    'A & B',
    'me@site',
    'http://bad',
    'pLayer 01',
    'god-bot',
    'Sentry 1',
    'BRAVO_2',
  ]
  for (const raw of invalid) {
    assert.equal(cleanPlayerName(raw), null)
    assert.equal(playerName({ names: [raw] }, 0), 'Player 1')
    name(g, 0, raw)
    assert.equal(playerName(g.state(), 0), 'Long_Name_12-345')
  }
})

test('names survive a round and a reconnect, while the next occupant starts as a guest', () => {
  const g = new Game('hollow')
  for (const i of [0, 1]) {
    g.connect(i)
    name(g, i, i ? 'beacon' : 'Beacon')
  }
  assert.equal(playerName(g.state(), 0), 'Beacon · 1')
  assert.equal(playerName(g.state(), 1), 'beacon · 2')
  for (const i of [0, 1]) g.input(i, { type: 'ready', epoch: g.epoch })
  assert.equal(g.phase, 'countdown')
  name(g, 0, 'Changed')
  while (g.phase === 'countdown') g.tick()
  name(g, 1, 'Changed')
  assert.deepEqual(g.state().names, ['Beacon', 'beacon'])
  g.disconnect(1)
  g.connect(1)
  assert.equal(g.state().names[1], 'beacon')
  g.leave(1)
  g.connect(1)
  assert.deepEqual(g.state().names, ['Beacon', null])
  assert.equal(playerName(g.state(), 0), 'Beacon')
})

test('challenge and training names never replace the system opponent labels', () => {
  for (const g of [new GodDuel('solstice'), new Hunt('solstice', 'hunt')]) {
    g.connect(0)
    name(g, 0, 'Clearwater')
    name(g, 1, 'Impostor')
    const s = g.state()
    assert.equal(playerName(s, 0), 'Clearwater')
    assert.equal(s.names[1], null)
    s.names[1] = 'Impostor'
    assert.equal(playerName(s, 1), s.challenge ? 'God Bot' : 'Sentry 1')
    if (s.hunt) assert.equal(playerName(s, 7), 'Sentry 4')
  }
})
