import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { maps } from '../public/maps.js'
import { eye, trace } from '../public/arena.js'
import { strikeTick } from '../public/duel.js'
import { actionHint } from '../public/context-hint.js'
import { glassSounds, timberBreach } from '../public/match-sound.js'
import { boardHP, damagePanel } from '../public/vault-panels.js'

const { panels, boards } = maps.flare
const panelIndex = panels.findIndex((b) => b.glass && b.x < 0)
const pane = panels[panelIndex]
const first = panelIndex * 6
function room(style = 'Delta') {
  const g = new Game('flare')
  for (let i = 0; i < 2; i++) {
    g.connect(i)
    g.input(i, { type: 'appearance', style })
  }
  for (let i = 0; i < 2; i++) g.input(i, { type: 'ready', epoch: g.epoch })
  g.ticks = 1
  g.tick()
  assert.equal(g.phase, 'live')
  for (const [i, p] of g.players.entries())
    Object.assign(p, {
      x: pane.x - 0.39,
      y: 0,
      z: pane.z + (i ? -1 : 1) * 0.92,
      yaw: i ? Math.PI : 0,
      pitch: 0,
    })
  g.random = () => 0
  return g
}
function attack(g, i, knife = false, pitch = 0) {
  const p = g.players[i]
  g.input(i, {
    type: 'move',
    epoch: g.epoch,
    seq: p.seq + 1,
    yaw: p.yaw,
    pitch,
    k: 0,
    knife,
    swing: knife,
    scoped: !knife,
    fire: !knife,
  })
}
function onlyGlass(g) {
  assert.deepEqual(
    g.boards,
    boards.map((_, i) => (i >= first && i < first + 6 ? 0 : boardHP)),
  )
}

test('Every pane clears on first contact, regardless of side, height and map orientation', () => {
  let total = 0
  for (const map of Object.values(maps)) {
    for (const [n, p] of (map.panels ?? []).entries()) {
      if (!p.glass) continue
      total++
      for (let i = n * 6; i < n * 6 + 6; i++) {
        const b = map.boards[i]
        assert.equal(b.glass, true)
        for (const side of [-1, 1]) {
          const state = map.boards.map(() => boardHP),
            x = b.w > b.d ? 0 : 0.24 * side,
            z = x ? 0 : 0.24 * side
          const user = {
            map: map.id,
            x: b.x + x,
            y: b.y + b.h / 2 - eye,
            z: b.z + z,
            pitch: 0,
            yaw: Math.atan2(x, z),
          }
          const before = trace(user, null, undefined, state)
          assert.equal(before.board, i, map.id + ' ' + i)
          damagePanel(state, map.boards, i, 1)
          const after = trace(user, null, undefined, state)
          assert.ok(after.distance > before.distance + 0.045, map.id + ' ' + i)
          assert.deepEqual(
            state,
            map.boards.map((_, j) => (Math.floor(j / 6) === n ? 0 : boardHP)),
          )
        }
      }
    }
  }
  assert.ok(total >= 11)
})

test('Quick melee clears a pane at contact, leaves the rival unharmed, and resets cleanly', () => {
  const g = room(),
    [p, q] = g.players,
    saved = g.state().boards
  const hint = (a) => (a === 'fire' ? 'LMB' : 'V')
  assert.equal(actionHint(p, saved, hint, false, false, false), 'V   /   Shatter glass')
  assert.equal(actionHint(p, saved, hint, false, true, false), 'LMB   /   Shatter glass')
  assert.match(actionHint(p, saved, hint, true, true, false), /shatter/)
  assert.match(actionHint(p, saved, hint, false, false, true), /Fire to shatter/)
  const prior = { ...p }
  attack(g, 0, true)
  for (let k = 0; k < strikeTick; k++) g.tick()
  assert.deepEqual(g.boards, saved)
  g.tick()
  assert.equal(p.breaches, 1)
  assert.equal(p.shot, prior.shot)
  assert.equal(q.hp, 100)
  onlyGlass(g)
  assert.equal(timberBreach('flare', p, prior), false)
  assert.equal(timberBreach('vault', { breaches: 2, lastBreach: 4 }, { breaches: 1 }), true)
  assert.equal(actionHint(p, g.boards, hint, false, true, false), undefined)
  g.reset('countdown')
  assert.deepEqual(g.boards, saved)
  assert.ok(!g.players[0].breaches)
})
for (const style of ['Delta', 'Spas'])
  test(style + ' fire from both sides breaks one pane with no first-shot leakage', () => {
    const g = room(style),
      old = g.state().boards
    for (let i = 0; i < 2; i++) attack(g, i)
    g.tick()
    onlyGlass(g)
    for (const p of g.players) {
      assert.equal(p.hp, 100)
      assert.equal(p.impact.hit, false)
      assert.equal(p.impact.board == null, false)
      assert.equal(trace(p, g.players[1 - g.players.indexOf(p)], undefined, g.boards).hit, true)
    }
    assert(old.every((n) => n === boardHP))
  })
test('Ridge and Quarry penetrate the first pane under normal sniper rules', () => {
  for (const style of ['Ridge', 'Quarry'])
    for (const pitch of [0, -0.14]) {
      const g = room(style)
      attack(g, 0, false, pitch)
      g.tick()
      onlyGlass(g)
      assert.equal(g.players[0].impact.entry.length, 3)
      assert.equal(g.players[0].impact.headshot, pitch === 0)
      assert.equal(g.players[1].hp, pitch === 0 ? 10 : 35)
    }
})

test('A shatter is audible once at the window from either side in live and replay', () => {
  const g = room(),
    previous = g.boards
  for (let i = 0; i < 2; i++) attack(g, i)
  g.tick()
  for (const [i, p] of g.players.entries()) {
    const events = []
    const trigger = (old, next, t = 0, listener = p) =>
      glassSounds((...args) => events.push(args), 'flare', listener, next, old, t)
    trigger(previous, g.boards, 0.375)
    trigger(g.boards, g.boards.slice(), 0.5)
    trigger(g.boards, previous, 0.61)
    trigger(previous, g.boards, -0.02)
    trigger(previous, g.boards, 0.67, { ...p, x: 16, z: 16 })
    assert.equal(events.length, 1)
    const [[cue, opts, when]] = events
    assert.equal(cue, 'shatter')
    assert.equal(when, 0.375)
    assert.equal(Math.sign(opts.pan), i ? -1 : 1)
    assert.ok(opts.gain > 0 && opts.distance < 1.1)
  }
})
