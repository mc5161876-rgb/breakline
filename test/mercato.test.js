import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { heading } from '../god-bot.js'
import { TeamPractice } from '../team-practice.js'
import { trace } from '../public/arena.js'
import { actionHint } from '../public/context-hint.js'
import { strikeTick } from '../public/duel.js'
import { maps } from '../public/maps.js'
import { headCenter } from '../public/pose.js'
import { crouchBit, crouchTicks } from '../public/stance.js'
import { boardHP } from '../public/vault-panels.js'
import { live, shot } from './arena-races.js'

const { panels } = maps.mercato
function lane(panel, bots = false) {
  const g = bots ? new TeamPractice('mercato', 1, 'hard', 1) : new Game('mercato')
  g.random = () => 0.5
  for (const i of bots ? [0] : [0, 1]) g.connect(i)
  for (const i of bots ? [0] : [0, 1]) g.input(i, { type: 'ready', epoch: g.epoch })
  while (g.phase === 'countdown') g.tick()
  assert.equal(g.phase, 'live')
  const [a, b] = g.players
  const x = panel.x - panel.w / 4
  const s = Math.sign(panel.z)
  Object.assign(a, { x, z: panel.z + s * (bots ? 2.62 : 1.41) })
  Object.assign(b, { x, z: panel.z - s * 1.41 })
  a.yaw = heading(a, b)
  b.yaw = heading(b, a)
  return g
}

function input(g, p, action) {
  g.input(p.seat, {
    type: 'move',
    epoch: g.epoch,
    seq: p.seq + 1,
    yaw: p.yaw,
    pitch: 0,
    k: 0,
    ...action,
  })
  g.tick()
}

test('Mercato · each serving hatch opens from either side only at knife contact', () => {
  assert.equal(panels.length, 4)
  for (const [i, slot] of panels.entries())
    for (const seat of [0, 1]) {
      const g = lane(slot)
      const p = g.players[seat],
        q = g.players[1 - seat]
      const saved = g.state().boards
      assert.match(
        actionHint(p, saved, () => 'V'),
        /Breach boards/,
      )
      assert.equal(trace(p, q, undefined, saved).board, i * 6 + 1)
      input(g, p, { knife: true, swing: true })
      for (let t = 1; t < strikeTick; t++) g.tick()
      assert.deepEqual(g.boards, saved)
      g.tick()
      assert.equal(q.hp, 100)
      assert.deepEqual(
        g.boards,
        saved.map((v, j) => (Math.floor(j / 3) === 2 * i ? 0 : v)),
      )
      assert(trace(p, q, undefined, g.boards).headshot)
      for (let t = 0; t < 36; t++) input(g, p, { k: 1, knife: true })
      assert(Math.abs(p.z - slot.z) >= 1.26)
      g.reset('countdown')
      assert.deepEqual(g.boards, saved)
    }
})

test('Mercato · rifle fire opens an eye-level slit above a solid crouch counter', () => {
  for (const slot of panels) {
    const g = lane(slot)
    const [a, b] = g.players
    for (let hit = 1; hit <= boardHP; hit++) {
      input(g, a, { fire: true, scoped: true })
      assert.equal(g.boards[a.impact.board], boardHP - hit)
      assert.equal(b.hp, 100)
      for (let i = 0; i < 15; i++) g.tick()
    }
    assert.equal(g.boards.filter((v) => !v).length, 1)
    assert(trace(a, b, undefined, g.boards).headshot)
    g.boards.fill(0)
    for (let t = 0; t < crouchTicks; t++) input(g, b, { k: crouchBit })
    const h = headCenter(b)
    assert(!shot(a, b, h.x, h.y + 0.134, h.z, g.boards, true).hit)
    assert(!trace(b, a, undefined, g.boards).hit)
    for (let t = 0; t < crouchTicks; t++) input(g, b, {})
    input(g, a, { fire: true, scoped: true })
    assert(a.impact.headshot && b.hp < 100)
  }
})

test('Mercato · even with every shutter removed, all opposing starts stay screened', () => {
  const { players, boards } = live('mercato')
  boards.fill(0)
  for (const p of players)
    for (const q of players) {
      if (p.seat % 2 === q.seat % 2) continue
      const h = headCenter(q)
      assert(!shot(p, q, h.x, h.y, h.z, boards, true).hit)
      for (const x of [-0.35, 0, 0.35])
        for (const z of [-0.35, 0.35]) assert(!shot(p, q, q.x + x, 1.5, q.z + z, boards, true).hit)
    }
})

test('Mercato · the arcade bot takes the new angle only through an open hatch', () => {
  for (const [i, slot] of panels.entries())
    for (const open of [false, true]) {
      const g = lane(slot, true)
      if (open) g.boards.fill(0, i * 6, i * 6 + 6)
      const [a, b] = g.players
      for (let t = 0; t < 31 && !b.shot; t++) g.tick()
      assert.equal(b.shot > 0, open)
      assert.equal(a.hp < 100, open)
    }
})
