import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { WebSocket } from 'ws'
import { Game } from '../game.js'
import { rooms } from '../rooms.js'

const network = { timeout: 12000 }

// Exercise the same socket path and browser cookie mechanism as an invite,
// but never open an external interface, tunnel or launcher.
async function lobby(t, Match = Game) {
  const server = createServer()
  const path = '/friends/test/play'
  const stop = rooms(server, Match, 60000, path)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    stop()
    server.close()
  })
  return async (request, cookie) => {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + path, {
      headers: cookie ? { cookie } : {},
    })
    const upgrade = once(ws, 'upgrade')
    const frames = on(ws, 'message', { close: ['close'] })
    const closed = once(ws, 'close')
    const callouts = []
    ws.on('message', (bytes) => {
      const message = JSON.parse(bytes)
      if (message.type === 'mark') callouts.push(message)
    })
    const send = (m) => ws.send(JSON.stringify(m))
    async function next(accept = () => true) {
      for (;;) {
        const { value, done } = await frames.next()
        assert(!done, 'Socket closed before the expected frame')
        const frame = JSON.parse(value[0])
        if (accept(frame)) return frame
      }
    }
    await once(ws, 'open')
    const [response] = await upgrade
    send(request)
    const hello = await next()
    return {
      ...hello,
      callouts,
      next,
      cookie: response.headers['set-cookie'][0].split(';')[0],
      send,
      join: { type: 'join', id: hello.id },
      resume: { type: 'join', id: hello.id, token: hello.token },
      state: (accept = () => true) => next((m) => m.type === 'state' && accept(m)),
      close: () => {
        ws.close()
        return closed
      },
      leave: () => {
        send({ type: 'leave' })
        return closed
      },
    }
  }
}

test('all team sizes assign alternating seats and reject overflow', network, async (t) => {
  const open = await lobby(t)
  for (const teamSize of [0, 5, 1.5, '2', null]) {
    assert.equal((await open({ type: 'create', teamSize })).reason, 'Invalid team size')
  }
  for (const teamSize of [1, 2, 3, 4]) {
    const host = await open({ type: 'create', teamSize })
    const count = 2 * teamSize
    const peers = [host]
    for (let i = 1; i < count; i++) {
      const partial = await host.state((s) => s.online.filter(Boolean).length === i)
      assert.equal(partial.phase, 'warmup')
      assert.equal(partial.teamSize, teamSize)
      assert.equal(partial.players.length, count)
      assert.equal(partial.online.length, count)
      peers.push(await open(host.join))
    }
    assert.deepEqual(
      peers.map((p) => p.i),
      Array.from({ length: count }, (_, i) => i),
    )
    assert.equal(new Set(peers.map((p) => p.token)).size, count)
    assert.equal((await open(host.join)).reason, 'Room full')
    const ready = await host.state((s) => s.phase === 'ready')
    assert(ready.online.every(Boolean))
    assert(!ready.reserved.some(Boolean))
    assert.deepEqual(ready.scores, [0, 0])
    for (const p of peers) {
      assert(!JSON.stringify(ready).includes(p.token))
      p.send({ type: 'ready', epoch: ready.epoch })
    }
    for (const p of peers) {
      const match = await p.state((s) => s.phase === 'countdown')
      assert.equal(match.players.length, count)
    }
    await Promise.all(peers.map((p) => p.leave()))
  }
})

test(
  '4v4 reloads preserve the host and eighth seat, including shared browser cookies',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', teamSize: 4, map: 'highline' })
    for (let i = 1; i < 7; i++) assert.equal((await open(host.join)).i, i)
    const guest = await open(host.join, host.cookie)
    const ready = await host.state((s) => s.phase === 'ready')
    assert.equal(guest.i, 7)
    assert.equal((await open(host.resume, host.cookie)).reason, 'Seat busy')
    await guest.close()
    const paused = await host.state((s) => s.reserved[7])
    assert.equal(paused.phase, 'paused')
    assert(!paused.online[7])
    assert.equal((await open(host.join)).reason, 'Room full')
    await host.close()
    const back = await open(host.resume, host.cookie)
    assert.equal(back.i, 0)
    assert.equal(back.token, host.token)
    assert.equal((await back.state()).reserved[7], true)
    const returned = await open(host.join, guest.cookie)
    assert.equal(returned.i, 7)
    assert.equal(returned.token, guest.token)
    const together = await back.state((s) => s.phase === 'ready')
    assert(!together.reserved.some(Boolean))
    assert(together.epoch > ready.epoch)
    assert(!together.ready.some(Boolean))
  },
)

test(
  'only a lone warmup host can change team size; preserve settings and retire old inputs',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', map: 'mercato' })
    const first = await host.state()
    host.send({ type: 'playerName', name: 'Eastbound' })
    host.send({ type: 'settings', values: { goal: 7, grenades: true } })
    host.send({ type: 'appearance', style: 'Ridge', suppressed: true })
    host.send({ type: 'utilities', epoch: first.epoch, picks: ['smoke', 'molotov'] })
    host.send({ type: 'teamSize', teamSize: 3, epoch: first.epoch })
    const large = await host.state((s) => s.teamSize === 3)
    assert(large.epoch > first.epoch)
    assert.equal(large.map, 'mercato')
    assert.deepEqual(large.names, ['Eastbound', null, null, null, null, null])
    assert.equal(large.config.goal, 7)
    assert.equal(large.next.goal, 7)
    assert.deepEqual(large.appearance[0], { style: 'Ridge', suppressed: true })
    assert.deepEqual(large.players[0].utilities, ['smoke', 'molotov'])
    assert.equal(large.players[0].ammo, 5)
    host.send({ type: 'teamSize', teamSize: 2, epoch: first.epoch })
    host.send({ type: 'teamSize', teamSize: 20 })
    host.send({ type: 'settings', values: { goal: 4 } })
    assert.equal((await host.state((s) => s.config.goal === 4)).teamSize, 3)
    const guest = await open(host.join)
    assert.equal(guest.i, 1)
    guest.send({ type: 'playerName', name: 'Deck  3', i: 0, seat: 0 })
    const named = await host.state((s) => s.names[1] === 'Deck 3')
    assert.equal(named.names[0], 'Eastbound')
    guest.send({ type: 'teamSize', teamSize: 4 })
    host.send({ type: 'teamSize', teamSize: 1 })
    await guest.close()
    const absent = await host.state((s) => s.reserved[1])
    assert.equal(absent.teamSize, 3)
    host.send({ type: 'teamSize', teamSize: 2 })
    host.send({ type: 'settings', values: { goal: 6 } })
    assert.equal((await host.state((s) => s.config.goal === 6)).teamSize, 3)
    const second = await open(host.join)
    assert.equal(second.i, 2)
    const back = await open(guest.resume)
    assert.equal(back.i, 1)
    assert.equal((await back.state()).names[1], 'Deck 3')
    await back.leave()
    await host.state((s) => !s.reserved[1] && !s.online[1] && s.online[2])
    await host.close()
    const restored = await open({ type: 'create', resumeHost: true }, host.cookie)
    assert.equal(restored.id, host.id)
    assert.equal(restored.token, host.token)
    assert.equal(restored.i, 0)
    assert.equal((await restored.state()).teamSize, 3)
    assert.equal((await open(back.resume)).reason, 'Seat expired')
    await second.leave()
    await restored.state((s) => !s.online[2])
    restored.send({ type: 'teamSize', teamSize: 1 })
    const duel = await restored.state((s) => s.teamSize === 1)
    assert.deepEqual(duel.online, [true, false])
    assert.deepEqual(duel.names, ['Eastbound', null])
    restored.send({ type: 'practice', mode: 'moving', epoch: duel.epoch })
    await restored.state((s) => s.practice?.mode === 'moving')
    restored.send({ type: 'teamSize', teamSize: 4 })
    restored.send({ type: 'settings', values: { goal: 3 } })
    assert.equal((await restored.state((s) => s.config.goal === 3)).teamSize, 1)
  },
)

test(
  'equipped appearances follow the reserved seat through practice, maps, reconnect and room changes',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', teamSize: 2, map: 'summit' })
    const captain = {
      wardrobe: {
        rig: 'Flint',
        role: 'Samurai',
        sex: 'Female',
        skin: 'Honey',
        head: 'Standard',
        vest: 'Standard',
        suit: 'Marine',
        gloves: 'Rally',
        paint: 'Koi',
        paintCove: 'Disco',
      },
      blade: 'Sabre',
      ring: 'Orbit',
    }
    const scout = {
      wardrobe: {
        rig: 'Harbor',
        head: 'Cowl',
        vest: 'Signal',
        suit: 'Glacier',
        gloves: 'Abyss',
        paint: 'Polar',
        paintSpas: 'Regatta',
      },
      blade: 'Machete',
      ring: 'Talon',
    }
    const hostKit = { style: 'Ridge', suppressed: true, ...captain }
    const guestKit = { style: 'Spas', suppressed: false, ...scout }
    const start = await host.state()
    host.send({ type: 'cosmetics', ...captain })
    host.send({ type: 'appearance', style: 'Ridge', suppressed: true })
    host.send({ type: 'practice', mode: 'moving', epoch: start.epoch })
    const practice = await host.state((s) => s.practice?.mode === 'moving')
    assert.deepEqual(practice.appearance[0], hostKit)
    host.send({ type: 'map', map: 'canopy', epoch: practice.epoch })
    const moved = await host.state((s) => s.map === 'canopy')
    assert.equal(moved.practice.mode, 'moving')
    assert.deepEqual(moved.appearance[0], hostKit)

    const guest = await open(host.join)
    assert.deepEqual((await guest.state()).appearance, [hostKit, null, null, null])
    guest.send({ type: 'appearance', style: 'Spas', suppressed: true })
    guest.send({ type: 'cosmetics', ...scout, seat: 0, style: 'Tempest', suppressed: true, hp: 0 })
    const both = await host.state((s) => s.appearance[1]?.blade)
    assert.deepEqual(both.appearance, [hostKit, guestKit, null, null])
    assert.equal(both.players[1].hp, 100)
    assert.equal(both.practice, null)
    await guest.close()
    const absent = await host.state((s) => s.reserved[1])
    assert.deepEqual(absent.appearance, both.appearance)
    const back = await open(guest.resume)
    assert.deepEqual((await back.state()).appearance, both.appearance)
    await host.close()
    await back.state((s) => s.reserved[0])
    const resumed = await open({ type: 'create', resumeHost: true }, host.cookie)
    assert.deepEqual((await resumed.state()).appearance, both.appearance)

    await back.leave()
    const alone = await resumed.state((s) => !s.online[1] && !s.reserved[1])
    assert.deepEqual(alone.appearance, [hostKit, null, null, null])
    resumed.send({ type: 'teamSize', teamSize: 1, epoch: alone.epoch })
    const duel = await resumed.state((s) => s.teamSize === 1)
    assert.deepEqual(duel.appearance, [hostKit, null])
    const stranger = await open(host.join)
    assert.deepEqual((await stranger.state()).appearance, [hostKit, null])
    const otherRoom = await open({ type: 'create', map: 'summit' }, guest.cookie)
    assert.deepEqual((await otherRoom.state()).appearance, [null, null])
  },
)

test(
  'Infected restores the same host’s latest cosmetics and forgets a departing host’s backup',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', map: 'flare' })
    const switchMode = async (peer, mode) => {
      const before = await peer.state((s) => s.mode !== mode && s.phase === 'warmup')
      peer.send({ type: 'mode', mode, epoch: before.epoch })
      return peer.state((s) => s.mode === mode)
    }
    host.send({ type: 'appearance', style: 'Ridge', suppressed: true })
    host.send({ type: 'cosmetics', wardrobe: { paint: 'Regatta' } })
    const infected = await switchMode(host, 'infected')
    assert.equal(infected.appearance[0].style, 'Delta')
    assert.equal(infected.appearance[0].wardrobe.paint, 'Regatta')
    host.send({ type: 'cosmetics', wardrobe: { paint: 'Koi' }, ring: 'Orbit' })
    const restored = await switchMode(host, 'elimination')
    assert.equal(restored.appearance[0].style, 'Ridge')
    assert.equal(restored.appearance[0].suppressed, true)
    assert.equal(restored.appearance[0].wardrobe.paint, 'Koi')
    assert.equal(restored.appearance[0].ring, 'Orbit')
    await switchMode(host, 'infected')
    const guest = await open(host.join)
    await host.leave()
    await guest.state((s) => !s.online[0] && !s.reserved[0])
    const replacement = await open(host.join)
    assert.equal(replacement.i, 0)
    await guest.leave()
    const empty = await switchMode(replacement, 'elimination')
    assert.deepEqual(empty.appearance, [null, null])
  },
)

test(
  'solo team drills reserve the entire roster for one player and their configured bots',
  network,
  async (t) => {
    const open = await lobby(t)
    const drill = {
      type: 'create',
      hunt: 'team',
      map: 'oilrig',
      series: 3,
      difficulty: 'normal',
      teamSize: 2,
    }
    for (const [invalid, reason] of [
      [{ mode: 'infected' }, 'Invalid drill'],
      [{ mode: 'flag', map: 'flare' }, 'Invalid drill'],
      [{ challenge: true }, 'Invalid drill'],
      [{ difficulty: 'expert' }, 'Invalid difficulty'],
      [{ difficulty: {} }, 'Invalid difficulty'],
      [{ series: 4 }, 'Invalid series'],
      [{ teamSize: undefined }, 'Invalid team size'],
      [{ teamSize: 2.5 }, 'Invalid team size'],
      [{ teamSize: 6 }, 'Invalid team size'],
      [{ teamSize: '2' }, 'Invalid team size'],
    ])
      assert.equal((await open({ ...drill, ...invalid })).reason, reason)
    for (const size of [1, 2, 3, 4]) {
      const host = await open({ ...drill, teamSize: size })
      assert.equal(host.i, 0)
      const s = await host.state()
      assert.equal(s.map, 'oilrig')
      assert.equal(s.phase, 'ready')
      assert.deepEqual(s.botMatch, { difficulty: 'normal', series: 3 })
      assert.equal(s.mode, 'elimination')
      assert.equal(s.teamSize, size)
      assert.equal(s.scoreboard.length, size * 2)
      assert.deepEqual(s.online, Array(size * 2).fill(true))
      assert.deepEqual(s.reserved, Array(size * 2).fill(false))
      assert.deepEqual(s.ready, [false, ...Array(size * 2 - 1).fill(true)])
      assert.equal((await open(host.join)).reason, 'Room full')
      assert.equal((await open(host.join, host.cookie)).reason, 'Room full')
      assert.equal((await open(host.resume)).reason, 'Seat busy')
      host.send({ type: 'map', map: 'flare', epoch: s.epoch })
      host.send({ type: 'mode', mode: 'infected', epoch: s.epoch })
      host.send({ type: 'teamSize', teamSize: size === 4 ? 1 : 4 })
      host.send({ type: 'settings', values: { goal: 1, grenades: true, seconds: 30 } })
      host.send({ type: 'ready', epoch: s.epoch })
      const playing = await host.state((m) => m.phase === 'countdown')
      assert.equal(playing.mode, 'elimination')
      assert.equal(playing.teamSize, size)
      assert.equal(playing.map, 'oilrig')
      assert.equal(playing.config.goal, 2)
      assert.equal(playing.config.seconds, 75)
      assert.equal(playing.config.grenades, false)
      await host.close()
      assert.equal((await open(host.join)).reason, 'Room full')
      const again = await open(host.resume)
      assert.equal(again.i, 0)
      const restored = await again.state()
      assert.equal(restored.phase, 'ready')
      assert.deepEqual(restored.botMatch, s.botMatch)
      assert.deepEqual(restored.names, s.names)
      await again.leave()
      assert.equal((await open(host.resume)).reason, 'Room expired')
    }
  },
)

test('only the caller and friendly sockets receive live team marks', network, async (t) => {
  const open = await lobby(t)
  const a = await open({ type: 'create', map: 'mercato', teamSize: 2 })
  const players = [a]
  for (let i = 0; i < 3; i++) players.push(await open(a.join))
  const ready = await a.state((s) => s.phase === 'ready')
  a.send({ type: 'mark', epoch: ready.epoch })
  for (const player of players) player.send({ type: 'ready', epoch: ready.epoch })
  const round = await a.state((s) => s.phase === 'live')
  for (const p of players) assert.deepEqual(p.callouts, [])
  for (const seat of [0, 1]) {
    const player = players[seat]
    player.send({ type: 'mark', epoch: ready.epoch - 1 })
    const aim = {
      epoch: round.epoch,
      type: 'mark',
      seat: 3 - seat,
      x: 800,
      y: -900,
      z: 500,
      target: 7,
    }
    player.send(aim)
    player.send(aim)
  }
  await Promise.all(players.map((p) => p.state((s) => s.roundTick > round.roundTick + 12)))
  for (const [i, p] of players.entries()) {
    assert.equal(p.callouts.length, 1)
    const [m] = p.callouts
    assert.equal(m.seat, i % 2)
    assert.equal(m.epoch, round.epoch)
    assert(!Object.hasOwn(m, 'target'))
    assert(Math.abs(m.x) < 60 && Math.abs(m.z) < 60 && Math.abs(m.y) < 10)
    assert.deepEqual(m, players[i % 2].callouts[0])
  }
  await Promise.all(players.map((p) => p.leave()))
})

test('Flare flag training has private seats and an explicit drill type', network, async (t) => {
  const open = await lobby(t)
  const message = {
    type: 'create',
    map: 'flare',
    hunt: 'flag',
    series: 3,
    teamSize: 2,
    difficulty: 'hard',
  }
  for (const [bad, reason] of [
    [{ map: 'vault' }, 'Invalid drill'],
    [{ map: null }, 'Invalid drill'],
    [{ mode: 'elimination' }, 'Invalid drill'],
    [{ mode: 'infected' }, 'Invalid drill'],
    [{ challenge: true }, 'Invalid drill'],
    [{ series: 2 }, 'Invalid series'],
    [{ teamSize: 1.5 }, 'Invalid team size'],
    [{ difficulty: 'high' }, 'Invalid difficulty'],
  ])
    assert.equal((await open({ ...message, ...bad })).reason, reason)
  for (const size of [1, 2, 3, 4]) {
    const host = await open({ ...message, teamSize: size })
    const s = await host.state()
    assert.equal(s.mode, 'flag')
    assert.equal(s.teamSize, size)
    assert.equal(s.flagBoard.length, 2 * size)
    assert.equal(s.flag.carrier, null)
    assert.equal(s.config.goal, 2)
    assert.deepEqual(s.botMatch, { difficulty: 'hard', series: 3 })
    assert.equal((await open(host.join)).reason, 'Room full')
    host.send({ type: 'mode', epoch: s.epoch, mode: 'elimination' })
    host.send({ type: 'map', epoch: s.epoch, map: 'canopy' })
    host.send({ type: 'ready', epoch: s.epoch })
    const next = await host.state((f) => f.phase === 'countdown')
    assert.equal(next.mode, 'flag')
    assert.equal(next.map, 'flare')
    await host.leave()
  }
})

test(
  'a host moves guests, keeps invitations and changes arenas without borrowing a reserved seat',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', teamSize: 2 })
    const guest = await open(host.join)
    guest.send({ type: 'playerName', name: 'Echo' })
    guest.send({ type: 'appearance', style: 'Swift' })
    host.send({ type: 'settings', values: { goal: 4, grenades: true } })
    const first = await host.state(
      (s) => s.names[1] === 'Echo' && s.appearance[1]?.style === 'Swift' && s.config.goal === 4,
    )
    assert.deepEqual(first.bots, [false, false, false, false])
    assert.equal(first.fillBots, false)
    const change = { type: 'lobby', epoch: first.epoch, swap: [1, 2], map: 'vault' }
    guest.send(change)
    assert.match((await guest.next((m) => m.type === 'lobbyError')).reason, /host/)
    host.send(change)
    const moved = await guest.next((m) => m.type === 'welcome')
    assert.equal(moved.i, 2)
    assert.equal(moved.token, guest.token)
    assert.equal(moved.id, host.id)
    const state = await host.state((s) => s.map === 'vault')
    assert.deepEqual(state.online, [true, false, true, false])
    assert.equal(state.appearance[2].style, 'Swift')
    assert.equal(state.names[2], 'Echo')
    assert.equal(state.config.goal, 4)
    assert(state.config.grenades)
    guest.send({ type: 'playerName', name: 'Pilot' })
    await host.state((s) => s.names[2] === 'Pilot')
    host.send(change)
    await host.next((m) => m.type === 'lobbyError')
    await guest.close()
    const paused = await host.state((s) => s.reserved[2])
    host.send({ type: 'lobby', epoch: paused.epoch, bot: 2 })
    assert.match((await host.next((m) => m.type === 'lobbyError')).reason, /reserved/)
    const resumed = await open(guest.resume)
    assert.equal(resumed.i, 2)
    const together = await host.state((s) => s.online[2] && !s.reserved[2])
    host.send({ type: 'lobby', epoch: together.epoch, teamSize: 1 })
    const shrunk = await host.state((s) => s.teamSize === 1)
    assert.equal(shrunk.names[1], 'Pilot')
    assert.equal(shrunk.phase, 'ready')
    assert.equal((await resumed.next((m) => m.type === 'welcome')).i, 1)
    host.send({ type: 'lobby', epoch: shrunk.epoch, map: 'flare', mode: 'flag' })
    const flag = await resumed.state((s) => s.mode === 'flag')
    assert.equal(flag.map, 'flare')
    assert.equal(flag.phase, 'ready')
    assert.equal(flag.appearance[1].style, 'Swift')
  },
)

test(
  'multiplayer bots require opt-in, yield to friends and preserve ordinary human ready checks',
  network,
  async (t) => {
    const open = await lobby(t)
    const host = await open({ type: 'create', map: 'mercato', teamSize: 2 })
    const start = await host.state()
    const set = async (old, edit) => {
      host.send({ type: 'lobby', epoch: old.epoch, ...edit })
      return host.state((s) => s.epoch > old.epoch)
    }
    let s = await set(start, { bot: 1, difficulty: 'easy' })
    assert.deepEqual(s.online, [true, true, false, false])
    assert.equal(s.lobbyDifficulty, 'easy')
    assert.equal(s.botMatch, undefined)
    const guest = await open(host.join)
    assert.equal(guest.i, 2)
    s = await set(s, { removeBot: 1 })
    assert.deepEqual(s.online, [true, false, true, false])
    s = await set(s, { fillBots: true })
    assert(s.fillBots)
    assert.equal(s.phase, 'ready')
    assert.deepEqual(s.bots, [false, true, false, true])
    const rival = await open(host.join)
    assert.equal(rival.i, 1)
    s = await host.state((s) => s.phase === 'ready' && !s.bots[1])
    assert.deepEqual(s.bots, [false, false, false, true])
    await rival.leave()
    s = await host.state((s) => s.phase === 'ready' && s.bots[1])
    s = await set(s, { fillBots: false })
    assert.equal(s.phase, 'warmup')
    assert.deepEqual(s.bots, [false, false, false, false])
    s = await set(s, { fillBots: true, difficulty: 'hard' })
    assert.deepEqual(s.ready, [false, true, false, true])
    host.send({ type: 'ready', epoch: s.epoch })
    await host.state((s) => s.ready[0] && !s.ready[2])
    guest.send({ type: 'ready', epoch: s.epoch })
    s = await host.state((s) => s.phase === 'countdown')
    assert.equal((await open(host.join)).reason, 'Room full')
    host.send({ type: 'lobby', epoch: s.epoch, map: 'vault' })
    await host.next((m) => m.type === 'lobbyError')
    await guest.close()
    await host.state((s) => s.phase === 'paused' && s.reserved[2])
    const back = await open(guest.resume)
    s = await host.state((s) => s.phase === 'ready')
    assert.deepEqual(s.ready, [false, true, false, true])
    host.send({ type: 'ready', epoch: s.epoch })
    back.send({ type: 'ready', epoch: s.epoch })
    s = await host.state((s) => s.phase === 'live' && s.players[1].seq > 3)
    assert.equal(s.map, 'mercato')
    assert.equal(s.players[0].seq, 0)
    assert.equal(s.players[2].seq, 0)
    assert(s.players[3].seq > 3)
  },
)

test(
  'a match winner can take the party to a new map and both players recover their normal kit',
  network,
  async (t) => {
    class ShortMatch extends Game {
      tick() {
        if (this.phase === 'countdown') this.ticks = 1
        super.tick()
        if (this.phase === 'live') this.finish(0)
      }
    }
    const open = await lobby(t, ShortMatch)
    const a = await open({ type: 'create', goal: 1, map: 'spillway', teamSize: 1, fillBots: true })
    const start = await a.state()
    assert.equal(start.phase, 'ready')
    assert.deepEqual(start.bots, [false, true])
    const b = await open(a.join)
    a.send({ type: 'appearance', style: 'Spas' })
    b.send({ type: 'appearance', style: 'Swift' })
    const ready = await a.state(
      (s) => s.appearance[0]?.style === 'Spas' && s.appearance[1]?.style === 'Swift',
    )
    for (const peer of [a, b]) peer.send({ type: 'ready', epoch: ready.epoch })
    const final = await a.state((s) => s.phase === 'match')
    assert.equal(final.winner, 0)
    a.send({ type: 'lobby', epoch: final.epoch, mode: 'gun', map: 'highline', teamSize: 1.5 })
    const gun = await b.state((s) => s.mode === 'gun')
    assert.equal(gun.phase, 'ready')
    assert.equal(gun.map, 'highline')
    assert.deepEqual(gun.scores, [0, 0])
    assert.deepEqual(gun.bots, [false, false, true])
    a.send({ type: 'lobby', epoch: gun.epoch, mode: 'infected' })
    const infected = await b.state((s) => s.mode === 'infected')
    a.send({
      type: 'lobby',
      epoch: infected.epoch,
      mode: 'elimination',
      map: 'mercato',
      teamSize: 1,
    })
    const restored = await b.state((s) => s.map === 'mercato')
    assert.equal(restored.appearance[0].style, 'Spas')
    assert.equal(restored.appearance[1].style, 'Swift')
    assert.equal(restored.mode, 'elimination')
    assert.equal(restored.phase, 'ready')
    assert(restored.online.every(Boolean))
  },
)
