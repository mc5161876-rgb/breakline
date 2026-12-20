import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../game.js'
import { dances } from '../public/dance-library.js'
import { emotes, emoteList, griddy, isEmote, travelFraction } from '../public/emotes.js'
import { dancePose } from '../public/dance-pose.js'

test('Each routine has its own wire id, film cue and finite time-ordered body targets', () => {
  assert.equal(emoteList[0], griddy)
  assert.equal(dances.length, 133)
  assert.equal(Object.keys(emotes).length, emoteList.length)
  for (const key of [null, '__proto__', 'constructor', 'move-unknown', [griddy.id]])
    assert(!isEmote(key))
  let at = 0
  for (const d of dances) {
    assert(d.at >= at && d.end > d.at && d.at < 1134, d.name)
    at = d.at
    assert(isEmote(d.id) && emotes[d.id] === d)
    assert.equal(d.frames[0][0], 0)
    assert(d.frames.length >= 2)
    let time = -1
    for (const f of d.frames) {
      assert.equal(f.length, 29, d.name)
      assert(f.every(Number.isFinite) && f[0] > time, d.name)
      time = f[0]
    }
    assert.equal(d.ticks, 24 + Math.round(time * 60))
    const p = { preview: true, emote: d.id, on: true, y: 0, x: 0, z: 0 }
    for (const emoteTick of [0, d.ticks]) {
      const pose = dancePose({ ...p, emoteTick })
      assert.equal(pose.dance.weight, 0)
      assert(Math.abs(Math.sin(pose.dance.spin / 2)) < 1e-7)
    }
  }
})
test('All routines start from network input, loop on the room clock and travel as authored', () => {
  for (const d of dances) {
    const game = new Game('summit')
    game.connect(0)
    game.setPractice(0, 'still')
    const p = game.players[0]
    const { x, z, yaw } = p
    game.input(0, {
      type: 'move',
      seq: 1,
      life: p.life,
      epoch: game.epoch,
      yaw,
      pitch: 0,
      emote: d.id,
    })
    for (let tick = 0; tick < d.ticks; tick++) {
      game.tick()
      assert.equal(p.emote, d.id, d.name)
      assert.equal(p.emoteTick, tick, d.name)
    }
    assert(Math.abs(p.x - x - d.sideTravel) < 0.002, d.name + ' lateral travel')
    assert(Math.abs(p.z - z + d.travel) < 0.002, d.name + ' forward travel')
    const end = { x: p.x, z: p.z }
    game.tick()
    assert.equal(p.emote, d.id)
    assert.equal(p.emoteTick, d.ticks)
    assert.deepEqual({ x: p.x, z: p.z }, end, d.name)
    // Face back down the same clear route to test continued travel.
    p.yaw += Math.PI
    for (let tick = 1; tick <= d.ticks; tick++) game.tick()
    assert.equal(p.emoteTick, 2 * d.ticks, d.name)
    assert(Math.abs(p.x - x) < 0.002 && Math.abs(p.z - z) < 0.002, d.name)
  }
})

test('The knee slide decelerates and stops before the embrace', () => {
  const slide = dances.find((d) => d.name === 'Knee Slide')
  const at = (t) => travelFraction(slide, 12 + t * 60)
  assert.equal(at(0), 0)
  assert(at(0.84) > 0.7)
  assert.equal(at(1.7), 1)
  assert.equal(at(3.2), 1)
})
