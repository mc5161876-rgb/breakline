import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { dt, spawn, move, radius, cableAt } from '../public/arena.js'
import { roomDefaults, stepPlayer } from '../public/duel.js'
import { movementSounds } from '../public/contacts.js'
import { actionHint } from '../public/context-hint.js'
import { interpolateBody } from '../public/jump.js'
import { viewsFor } from '../public/views.js'
import { maps } from '../public/maps.js'
import { shot } from './arena-races.js'
import { headCenter } from '../public/pose.js'
import { cablePose, hanger, launchPlate, progress } from '../public/zipline.js'

const { cables } = maps.flare
function start(line) {
  const shot = viewsFor('flare')[6 + line.id]
  return {
    ...spawn(0, 'flare'),
    x: shot.x,
    y: 14,
    z: shot.z,
    pitch: shot.pitch,
    yaw: shot.yaw,
    hp: 100,
    bloom: 0,
  }
}
for (const line of cables) {
  test(line.name + ' · every marked takeoff rides past the headframe to a walkable roof', () => {
    assert.equal(line.ticks * dt, 1.7)
    const { dx, dz, span } = line
    for (let i = 0; i <= 12; i++)
      for (let j = 0; j <= 12; j++) {
        const p = start(line)
        const right = launchPlate.offset + launchPlate.width * (i / 12 - 0.5)
        const back = 0.068 + (1.272 * j) / 12
        p.x = line.start.x - (dx * back + dz * right) / span
        p.z = line.start.z + (dx * right - dz * back) / span
        move(p, 0)
        assert.equal(cableAt(p), line)
        const release = i % 2 ? 1 : Infinity
        for (let n = 1; n <= line.ticks; n++) {
          const x = p.x,
            y = p.y,
            z = p.z
          const k = n <= release ? 16 : 0
          move(p, k)
          const distance = Math.hypot(x - p.x, y - p.y, z - p.z)
          assert(distance > 0 && distance < 0.25, 'continuous motion')
          assert(
            Math.hypot(Math.abs(p.x) - 2.33, Math.abs(p.z) - 2.58) > radius + 0.115,
            'corner column',
          )
          assert(hanger(line, progress(line, n)).y > p.y + 2.16)
          if (n < line.ticks) assert.equal(p.ride?.tick, n)
        }
        assert(p.on && !p.ride)
        assert.deepEqual({ x: p.x, y: p.y, z: p.z }, line.end)
        for (let n = 0; n < 5; n++) move(p, release === Infinity ? 16 : 0)
        assert(p.on && p.y === line.end.y, 'held jump cannot bounce at the brake')
        move(p, 0)
        move(p, 16)
        assert(!p.on && p.vy > 0, 'normal jump after releasing the button')
      }
  })

  test(line.name + ' · a second press drops early even with the other hand drawing a blade', () => {
    const p = start(line)
    assert.match(
      actionHint(p, [], () => 'J', false, true, true),
      /^J .*Zip to /,
    )
    assert.match(
      actionHint(p, [], () => 'J', true, true, true),
      /^Jump .*Zip to /,
    )
    for (const props of [
      { yaw: line.yaw + Math.PI },
      { pitch: 0.24 },
      { y: 13.8 },
      { climbing: true },
      { on: false },
    ]) {
      const q = { ...p, ...props }
      assert.equal(cableAt(q), undefined)
      move(q, 16)
      assert(!q.ride)
    }
    const jump = { ...p }
    move(jump, 18)
    assert(!jump.ride && jump.vy > 0, 'backward jump opts out')
    let reached = new Set()
    for (let n = 2; n < line.ticks; n++) {
      const q = { ...p }
      for (let t = 0; t < n; t++) {
        q.yaw += 0.121
        if (!t) q.yaw = p.yaw
        stepPlayer(q, t === 0 ? 16 : 1, roomDefaults, t % 4 < 2)
        assert.equal(q.ride.tick, t + 1)
      }
      assert.match(
        actionHint(q, [], () => 'J', false, true, true),
        /J to drop/,
      )
      const y = q.y
      stepPlayer(q, 16, roomDefaults, true)
      assert(!q.ride && q.y <= y + 0.001)
      for (let k = 0; k < 150 && !q.on; k++) move(q, 16)
      assert(q.on && q.vy === 0)
      reached.add(q.y)
    }
    assert(reached.size >= 3, 'early drops offer different heights')
  })

  test(line.name + ' · a gap in commands is not a second press or a change of direction', () => {
    const g = new Game('flare')
    g.connect(0)
    g.setPractice(0, 'still')
    let p = g.players[0]
    Object.assign(p, start(line))
    function input(k) {
      const { seq, life, yaw, pitch } = p
      g.input(0, {
        type: 'move',
        epoch: g.epoch,
        seq: seq + 1,
        life,
        yaw,
        pitch,
        k,
        ride: { id: 1 - line.id, tick: 100 },
      })
    }
    input(0)
    g.tick()
    assert(!p.ride, 'untrusted ride records never start movement')
    input(16)
    g.tick()
    const first = p.ride
    for (let n = 1; n < line.ticks; n++) {
      if (n % 4 === 0) input(16)
      g.tick()
      if (n < line.ticks - 1) assert.equal(p.ride?.id, line.id)
    }
    assert.equal(first.tick, 1, 'old snapshots retain the start')
    for (let j = 0; j < 6; j++) {
      if (j % 2) input(16)
      g.tick()
      assert(p.on && p.y === line.end.y)
    }
    input(0)
    g.tick()
    input(16)
    g.tick()
    assert(!p.on && p.vy > 0)
  })

  test(
    line.name + ' · the rider and trolley interpolate together and carry three distinct audio cues',
    () => {
      const p = start(line),
        sounds = []
      const play = movementSounds((cue) => sounds.push(cue))
      let previous = { ...p }
      for (let n = 1; n <= line.ticks; n++) {
        move(p, n < 4 ? 16 : 0)
        if (n % 2) continue
        play(0, p, previous, {}, 'flare', n * dt * 1000)
        if (p.ride && previous.ride) {
          const body = interpolateBody({ ...p }, previous, p, 0.35)
          assert.equal(body.ride.tick, n - 2 + 0.7)
          assert.equal(p.ride.tick, n)
        }
        previous = { ...p }
      }
      assert.equal(sounds.filter((s) => s === 'latch').length, 1)
      assert.equal(sounds.filter((s) => s === 'pulley').length, 12)
      assert.equal(sounds.filter((s) => s === 'brake').length, 1)
      assert(!sounds.includes('jump') && !sounds.includes('step'))
    },
  )
}

test('Flare · both AI routes take the intended cable from every reachable corner and avoid the mast', async () => {
  const { graph, navigator } = await import('../bot-navigation.js')
  const g = graph('flare')
  const crown = g.points.filter((p) => p.y === 14)
  assert(crown.length > 60)
  for (const line of cables) {
    const start = crown.find((p) => p.zip?.line === line)
    const end = start.zip.to
    assert(!g.walk(start, end))
    for (const [i, q] of crown.entries()) {
      assert(g.reachable.has(q), 'no isolated corners')
      const p = {
        ...spawn(0, 'flare'),
        x: q.x,
        z: q.z,
        y: 14,
        yaw: 1.103 * i,
        pitch: ((i % 9) - 4) * 0.3,
        bloom: 0,
      }
      const drive = navigator('flare')
      let ride
      for (let t = 0; t < 310; t++) {
        const cmd = drive.follow(p, end, undefined, 0.45 * Math.sin(t / 12))
        if (!cmd) break
        p.yaw = cmd.yaw
        p.pitch = cmd.pitch
        stepPlayer(p, cmd.k, roomDefaults, false)
        if (p.ride) ride = p.ride.id
        if (p.on && Math.hypot(p.x - end.x, p.z - end.z, p.y - end.y) < 0.37) break
      }
      assert.equal(ride, line.id)
      assert(p.on && Math.hypot(p.x - end.x, p.z - end.z, p.y - end.y) < 0.37)
    }
  }
})

test('cables and exchanger platforms screen all eight starting positions, even with the glass out', async () => {
  const game = new Game('flare', 4),
    boards = maps.flare.boards.map(() => 0)
  const { graph } = await import('../bot-navigation.js')
  function covered(p) {
    for (const target of game.players) {
      const h = headCenter(target)
      for (const a of [-0.111, 0, 0.111])
        assert(!shot(p, target, h.x + a, h.y, h.z, boards, true).hit)
      for (const dx of [-0.35, 0, 0.35])
        for (const dz of [-0.35, 0.35])
          for (const height of [0.05, 0.85, 1.31, 1.49])
            assert(
              !shot(p, target, target.x + dx, target.y + height, target.z + dz, boards, true).hit,
            )
    }
  }
  const base = spawn(0, 'flare')
  for (const line of cables) {
    const ride = { x: line.start.x, z: line.start.z }
    // The fastest rider crosses a narrow gap between tick samples.
    for (let tick = 0; tick <= line.ticks; tick += 0.5)
      covered({ ...base, ...cablePose(line, { ...ride, tick }), on: false })
  }
  const towers = graph('flare').points.filter(
    (p) => p.y > 5 && p.y < 6 && Math.abs(p.z) > 7.55 && Math.abs(p.x) < 6,
  )
  assert(towers.length > 64)
  for (const p of towers) covered({ ...base, x: p.x, y: p.y, z: p.z })
})

test('a flag carrier shot over the yard returns the flag and respawns off the line', () => {
  const g = new Game('flare', 1, 'flag')
  for (let i = 0; i < 2; i++) g.connect(i)
  for (let i = 0; i < 2; i++) g.input(i, { type: 'ready', epoch: g.epoch })
  while (g.phase === 'countdown') g.tick()
  const p = g.players[0]
  Object.assign(p, { x: 0, y: 5.55, z: 0 })
  g.tick()
  assert.equal(g.flag.carrier, 0)
  Object.assign(p, start(cables[0]))
  g.input(0, {
    type: 'move',
    epoch: g.epoch,
    life: p.life,
    seq: 1,
    yaw: p.yaw,
    pitch: p.pitch,
    k: 16,
  })
  for (let i = 0; i < 45; i++) g.tick()
  assert.equal(p.ride.tick, 45)
  assert.equal(g.flag.carrier, 0)
  g.damage(0, 100)
  assert.equal(g.flag.carrier, null)
  assert.deepEqual([g.flag.x, g.flag.y, g.flag.z], [0, 5.55, 0])
  for (let i = 0; i < 180; i++) g.tick()
  assert(g.players[0].hp > 0 && g.players[0].on && !g.players[0].ride && !g.players[0].hookHeld)
})
