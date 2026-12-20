import assert from 'node:assert/strict'
import test from 'node:test'
import { graph, navigator } from '../bot-navigation.js'
import { GodDuel } from '../god-bot.js'
import { eye, move, spawn } from '../public/arena.js'
import { stepPlayer } from '../public/duel.js'
import { maps } from '../public/maps.js'
import { headCenter } from '../public/pose.js'
import { crouchBit } from '../public/stance.js'
import { live, shot } from './arena-races.js'

const deck = 2.62

function walk(p, x, z, height = 0) {
  for (let i = 0; i < 360; i++) {
    p.yaw = Math.atan2(p.x - x, p.z - z)
    move(p, 1)
    assert.ok(p.on && p.y === height)
    if (Math.hypot(x - p.x, z - p.z) < 0.07) {
      for (let j = 0; j < 12; j++) move(p, 0)
      return
    }
  }
  assert.fail('blocked on the way to ' + x + '/' + z)
}

function climb(p, name) {
  const l = maps.freighter.ladders.find((l) => l.name === name)
  p.yaw = Math.atan2(-l.dx, -l.dz)
  p.pitch = 0.6
  for (let i = 0; i < 90 && p.y < deck; i++) move(p, 1)
  assert.ok(p.y === deck && p.on && !p.climbing)
  p.pitch = 0
}

test('Freighter connects Load Control to the starboard stack in either direction', () => {
  const aft = spawn(0, 'freighter')
  walk(aft, aft.x, 24)
  walk(aft, 4.47, 24)
  walk(aft, 4.47, 4.34)
  climb(aft, 'Load control')
  walk(aft, 4.47, -3.5, deck)
  walk(aft, 9.05, -3.5, deck)
  walk(aft, 9.05, -5.45, deck)
  walk(aft, 10.39, -5.45, deck)

  const bow = spawn(1, 'freighter')
  walk(bow, bow.x, -24)
  walk(bow, 4.77, -24)
  walk(bow, 4.77, -10)
  walk(bow, 6.75, -10)
  walk(bow, 6.75, -5.62)
  // A player can also stay on the deck and pass underneath both structures.
  walk({ ...bow, pitch: -0.5 }, 6.75, 1.05)
  climb(bow, 'Transfer bridge')
  walk(bow, 6.75, -3.5, deck)
  walk(bow, 4.47, -3.5, deck)
  walk(bow, 4.47, 2.59, deck)
  bow.yaw = Math.PI
  for (let i = 0; i < 60; i++) move(bow, 1)
  assert.ok(bow.on && bow.y === 0 && bow.z > 6.49)
})

test('bots can reach Load Control from all eight starts and return to armor', () => {
  const g = live('freighter')
  const grid = graph(g.map)
  for (const p of g.players) {
    const nav = navigator(g.map)
    for (const point of [{ x: 4.5, y: deck, z: -1 }, g.armorSpot]) {
      const dest = grid.nearest(point, g.boards)
      assert.equal(dest.y, point.y)
      for (let i = 0; i < 720; i++) {
        const cmd = nav.follow(p, dest, g.boards)
        if (!cmd) break
        p.yaw = cmd.yaw
        p.pitch = cmd.pitch
        stepPlayer(p, cmd.k, g.config, false, g.boards)
      }
      assert.ok(p.on && p.y === point.y && Math.hypot(point.x - p.x, point.z - p.z) < 0.42)
    }
  }
})

test('the open sill allows return fire from armor and protects a crouching player', () => {
  const g = live('freighter')
  const [p, q] = g.players
  Object.assign(p, { x: 4, y: deck, z: 0.5, yaw: Math.PI / 2 })
  Object.assign(q, g.armorSpot)
  const canHit = (a, b) => {
    const { x, y, z } = headCenter(b)
    return shot(a, b, x, y, z, g.boards).hit
  }
  assert.ok(canHit(p, q) && canHit(q, p))
  for (let i = 0; i < 12; i++) {
    g.input(0, { type: 'move', epoch: g.epoch, seq: p.seq + 1, k: crouchBit, yaw: p.yaw, pitch: 0 })
    g.tick()
  }
  assert.equal(canHit(q, p), false)
})

test('a shot at the forward pane breaks the window and the next hits the opponent', () => {
  const g = live('freighter')
  const [p, q] = g.players
  Object.assign(p, { x: 3.8, y: deck, z: -3 })
  Object.assign(q, { x: -1, z: -3 })
  const pitch = Math.atan2(1.31 - p.y - eye, p.x - q.x)
  const aim = (fire) => {
    g.input(0, {
      type: 'move',
      epoch: g.epoch,
      seq: p.seq + 1,
      k: 0,
      yaw: Math.PI / 2,
      pitch,
      fire,
    })
    g.tick()
  }
  aim(true)
  assert.equal(q.hp, 100)
  assert.equal(g.boards.filter((v) => !v).length, 6)
  for (let n = 0; n < 30; n++) aim(false)
  aim(true)
  assert.ok(p.impact.hit && q.hp < 100)
})

test('a silent guard crouching beside the switch box can still be found by the patrol', () => {
  const g = new GodDuel('freighter')
  g.random = () => 0.5
  g.connect(0)
  g.input(0, { type: 'ready' })
  while (g.phase === 'countdown') g.tick()
  const [p, bot] = g.players
  Object.assign(p, { x: 3.8, y: deck, z: 2.2 })
  while (g.phase === 'live' && g.elapsed < 2700) {
    g.input(0, { type: 'move', epoch: g.epoch, seq: p.seq + 1, k: crouchBit, yaw: 0, pitch: -1.48 })
    g.tick()
  }
  assert.equal(p.y, deck)
  assert.equal(p.hp, 0)
  assert.ok(bot.shot > 0 && g.elapsed < 2700)
})
