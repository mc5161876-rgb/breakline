import { prepareRoutes } from './bot-routes.js'
import { shareMark } from './team-marks.js'
import { broadcast, snapshotClient } from './snapshot.js'
import { validMap } from './public/arena.js'
import { BotMatch, TeamPractice } from './team-practice.js'
import { Hunt, validSeries } from './hunt.js'
import { validGoal } from './game.js'
import { GodDuel } from './god-bot.js'
import { snapshotTicks } from './public/duel.js'
import { randomBytes } from 'node:crypto'
import { WebSocketServer } from 'ws'
const key = () => randomBytes(18).toString('base64url')

// Free-for-all modes also admit odd player counts.
const validTeamSize = (n, mode) =>
  typeof n === 'number' &&
  n >= 1 &&
  n <= 4 &&
  Number.isInteger(mode === 'infected' || mode === 'gun' ? n * 2 : n)
const canEdit = (game) => ['warmup', 'ready', 'match'].includes(game.phase) && !game.practice
const validLevel = (level) => ['easy', 'normal', 'hard'].includes(level)
const hasGuests = (room) => room.seats.some((seat, i) => i !== 0 && seat)

export function rooms(server, Game, grace = 60000, path = '/play') {
  const all = new Map()
  const sockets = new WebSocketServer({
    server,
    path,
    maxPayload: 2048,
    // Each connection can reuse its previous outbound snapshots as a
    // dictionary. Incoming controls always start with a fresh context.
    perMessageDeflate: {
      clientNoContextTakeover: true,
      zlibDeflateOptions: { level: 1 },
      threshold: 3000,
    },
    verifyClient: ({ origin, req }) =>
      !origin ||
      origin === 'http://' + req.headers.host ||
      origin === 'https://' + req.headers.host,
  })
  // Keep a browser-only return key for this one online session. Scope it to
  // the exact socket route so it never travels with assets or invitations.
  // Only a disconnected, unexpired seat may be reclaimed through this key.
  if (path.startsWith('/friends/')) {
    sockets.on('headers', (headers, req) => {
      const value = /(?:^|;\s*)bl_return=([a-zA-Z0-9_-]{24})(?:;|$)/.exec(
        req.headers.cookie ?? '',
      )?.[1]
      req.returnKey = value || key()
      const secure = req.headers.host?.startsWith('127.0.0.1:') ? '' : '; Secure'
      headers.push(
        'Set-Cookie: bl_return=' +
          req.returnKey +
          '; Path=' +
          path +
          '; HttpOnly; SameSite=Strict; Max-Age=7200' +
          secure,
      )
    })
  }
  // ws mirrors the HTTP server's bind error on this object before the
  // CLI can check the existing server. Leave port reuse to the launcher.
  sockets.on('error', (err) => {
    if (err.code !== 'EADDRINUSE') throw err
  })
  const writable = (ws) => ws?.readyState === 1 && ws.bufferedAmount < 65536
  function send(ws, msg) {
    // Welcome carries the seat token. Keep all private replies out of
    // the gameplay compression context, regardless of message size.
    if (writable(ws)) ws.send(JSON.stringify(msg), { compress: false })
  }
  function sync(room, periodic = false) {
    if (!room.seats.some((s) => writable(s?.ws))) return
    // Every recipient gets the same snapshot. Keep tokens and browser keys
    // on the server and serialize the state only once even in an 8-seat game.
    const online = room.seats.map(
      (s, i) =>
        !!s?.ws ||
        !!room.game.bots?.[i] ||
        (room.solo && (room.game instanceof TeamPractice ? i > 0 : i % 2 === 1)),
    )
    const reserved = room.seats.map((s) => !!s && !s.ws)
    const lobby = room.solo
      ? {}
      : {
          bots: room.game.bots ?? room.seats.map(() => false),
          fillBots: room.fillBots ?? false,
          lobbyDifficulty: room.lobbyDifficulty ?? 'normal',
        }
    const frame = JSON.stringify({
      type: 'state',
      online,
      reserved,
      ...lobby,
      ...room.game.state(),
    })
    // Frozen rooms still allow votes, equipment changes and reconnects.
    // Keep the live cadence for changes, but repeat an identical frame only
    // once a second. Never remember a frame a congested seat missed.
    const idle = ['ready', 'paused', 'match'].includes(room.game.phase)
    if (periodic && idle && frame === room.idleFrame && step - room.lastSync < 60) return
    room.idleFrame = idle && room.seats.every((s) => !s?.ws || writable(s.ws)) ? frame : null
    room.lastSync = step
    broadcast(room, frame, writable)
  }
  function prepare(room) {
    const game = room.game
    room.routes = prepareRoutes(game.map).then(() => {
      if (room.game === game) room.routes = null
    })
  }
  // Rebuild the round atomically. The invitation, socket objects, private
  // reconnect tokens, player names and equipped looks follow their owners.
  // AI seats have neither a token nor a reservation in room.seats.
  function lobby(room, m, replacing = -1) {
    const old = room.game
    if (room.solo || !canEdit(old) || old.epoch !== m.epoch)
      return 'Lobby changed. Try again before the next round.'
    const mode = m.mode ?? old.mode
    const map = m.map ?? old.map
    const size = m.teamSize ?? old.teamSize
    const difficulty = m.difficulty ?? room.lobbyDifficulty ?? 'normal'
    if (
      !validMap(map) ||
      !['elimination', 'flag', 'infected', 'gun'].includes(mode) ||
      (mode === 'flag' && map !== 'flare') ||
      !validTeamSize(size, mode) ||
      !validLevel(difficulty) ||
      (m.fillBots !== undefined && typeof m.fillBots !== 'boolean')
    )
      return 'Invalid lobby settings.'
    const count = size * 2
    const reserved = room.seats.some((seat) => seat && !seat.ws)
    if (reserved && replacing < 0) return 'A player is reconnecting. Their seat is reserved.'
    const index = (i) => Number.isInteger(i) && i > 0 && i < count
    const seats = room.seats.slice(0, count)
    while (seats.length < count) seats.push(null)
    const bots = seats.map((_, i) => !!old.bots?.[i] && m.fillBots !== false)
    for (const peer of room.seats.slice(count)) {
      if (!peer) continue
      let dest = seats.findIndex((seat, i) => !seat && !bots[i])
      if (dest < 0) dest = seats.indexOf(null)
      if (dest < 0) return 'Choose enough seats for everyone in your party.'
      seats[dest] = peer
      bots[dest] = false
    }
    if (m.swap !== undefined) {
      if (!Array.isArray(m.swap) || m.swap.length !== 2 || !m.swap.every(index))
        return 'Select two guest slots.'
      const [a, b] = m.swap
      ;[seats[a], seats[b]] = [seats[b], seats[a]]
      ;[bots[a], bots[b]] = [bots[b], bots[a]]
    }
    let fill = m.fillBots ?? room.fillBots ?? false
    if (m.bot !== undefined) {
      if (!index(m.bot) || seats[m.bot] || bots[m.bot]) return 'Choose an open seat.'
      bots[m.bot] = true
    }
    if (m.removeBot !== undefined) {
      if (!index(m.removeBot) || !bots[m.removeBot]) return 'That seat has no bot.'
      bots[m.removeBot] = false
      fill = false
    }
    if (fill) for (let j = 1; j < count; j++) if (!seats[j]) bots[j] = true
    if (replacing >= 0) bots[replacing] = false
    const game = bots.some(Boolean)
      ? new BotMatch(map, size, mode, undefined, bots, difficulty)
      : new Game(map, size, mode)
    game.next = { ...old.next }
    for (const [j, seat] of seats.entries()) {
      if (!seat) continue
      const was = room.seats.indexOf(seat)
      // Infected and Gun Game temporarily replace participants' weapons.
      // Keep normal selections on the seat and allow cosmetic edits to
      // follow the owner even if they switch teams or change rules twice.
      let gear = old.appearance[was]
      if (old.infection || old.gun) {
        if (was === 0) gear = old.previousGear
        else gear = { ...gear, ...(seat.loadout ?? { style: 'Delta', suppressed: false }) }
      }
      if (game.infection || game.gun) {
        if (j === 0) game.previousGear = gear
        else if (gear) seat.loadout = { style: gear.style, suppressed: gear.suppressed }
      }
      game.names[j] = old.names[was]
      game.appearance[j] = gear ?? null
      game.picks[j] = [...old.picks[was]]
      if (was !== j && seat.ws?.readyState === 1) {
        // Seat updates are ordered, reliable control messages. Never skip
        // one merely because this socket missed a previous render frame.
        seat.ws.send(JSON.stringify({ type: 'welcome', id: room.id, i: j, token: seat.token }), {
          compress: false,
        })
      }
    }
    game.epoch = old.epoch
    game.reset('warmup')
    seats.forEach((seat, j) => {
      if (seat?.ws) game.connect(j, reserved)
    })
    room.seats = seats
    room.game = game
    room.lobbyDifficulty = difficulty
    room.fillBots = fill
    room.routes = null
    if (game.bots) prepare(room)
  }
  function resize(room, m) {
    const previous = room.game
    const switching = m.type === 'mode'
    const mode = switching ? m.mode : previous.mode
    const size = m.teamSize ?? (switching ? Math.ceil(previous.teamSize) : undefined)
    if (
      room.solo ||
      (switching &&
        (m.epoch !== previous.epoch ||
          mode === previous.mode ||
          !(
            mode === 'infected' ||
            mode === 'elimination' ||
            (mode === 'flag' && previous.map === 'flare')
          ))) ||
      !validTeamSize(size, mode) ||
      (!switching && room.seats.length === 2 * size) ||
      previous.phase !== 'warmup' ||
      previous.practice ||
      hasGuests(room) ||
      (m.epoch !== undefined && m.epoch !== previous.epoch)
    )
      return

    if (!lobby(room, { epoch: previous.epoch, mode, teamSize: size })) sync(room)
  }
  function drop(room, i) {
    room.seats[i] = null
    room.game.leave(i)
    if (!room.seats.some(Boolean)) all.delete(room.id)
    else {
      if (i !== 0 && room.fillBots) lobby(room, { epoch: room.game.epoch })
      sync(room)
    }
  }
  sockets.on('connection', (ws, { returnKey }) => {
    let room,
      i,
      seat,
      alive = true,
      count = 0,
      start = Date.now()
    const heartbeat = setInterval(() => {
      if (!alive || !room) return ws.terminate()
      alive = false
      ws.ping()
    }, 6000)
    ws.on('pong', () => (alive = true))
    ws.on('error', () => ws.terminate())
    ws.on('message', (buf) => {
      if (ws.readyState !== 1) return
      if (Date.now() - start > 1000) {
        count = 0
        start = Date.now()
      }
      if (++count > 220) return ws.terminate()
      let m
      try {
        m = JSON.parse(buf)
      } catch {
        return
      }
      if (!m || typeof m.type !== 'string') return
      if (room) {
        if (seat.ws !== ws) return
        i = room.seats.indexOf(seat)
        if (m.type === 'lobby') {
          const reason = i === 0 ? lobby(room, m) : 'Only the host can change the lobby.'
          if (reason) send(ws, { type: 'lobbyError', reason })
          else sync(room)
          return
        }
        if (room.game.bots && ['map', 'mode', 'teamSize'].includes(m.type)) return
        if (m.type === 'leave') {
          seat.ws = null
          drop(room, i)
          ws.close()
          return
        }
        if (
          m.type === 'teamSize' ||
          (m.type === 'mode' && (room.game.mode === 'infected' || m.mode === 'infected'))
        ) {
          if (i === 0) resize(room, m)
          return
        }
        if ((m.type === 'mode' || m.type === 'map') && hasGuests(room)) return
        if (m.type === 'mark') {
          if (!room.solo || room.game instanceof TeamPractice)
            shareMark(room, i, m.epoch, send, m.life)
          return
        }
        // Players can enter while routes are still being built. Replay
        // their inputs in order only if this socket still owns the seat.
        if (room.routes && (room.solo || m.type === 'ready')) {
          const game = room.game
          room.routes.then(() => {
            if (seat.ws === ws && ws.readyState === 1 && room.game === game) game.input(i, m)
          })
        } else room.game.input(i, m)
        return
      }
      const reject = (reason) => {
        room = null
        send(ws, { type: 'error', reason })
        ws.close()
      }
      const belongs = (s) => !!returnKey && s?.browser === returnKey
      const reserved = (s) => belongs(s) && !s.ws && s.expires > Date.now()
      if (m.type === 'create' && m.resumeHost === true && !m.challenge && !m.hunt && returnKey) {
        // A fresh Play Breakline tab has no room fragment. Only resume the
        // last hosted match. A team guest may occupy any non-host seat.
        const matches = [...all.values()].filter(
          (r) => !r.solo && belongs(r.seats[0]) && hasGuests(r),
        )
        room = matches
          .filter((r) => reserved(r.seats[0]))
          .sort((a, b) => b.seats[0].expires - a.seats[0].expires)[0]
        if (!room && matches.some((r) => r.seats[0].ws)) return reject('Seat busy')
      }
      const resumeHost = !!room
      if (!resumeHost && m.type === 'create') {
        const id = key()
        const challenge = m.challenge === true
        const flag = m.hunt === 'flag'
        const team = flag || m.hunt === 'team'
        const training = team || m.hunt === 'hunt' || m.hunt === 'sweep'
        if (flag && m.map !== 'flare') return reject('Invalid drill')
        if (team && m.mode != null && m.mode !== (flag ? 'flag' : 'elimination'))
          return reject('Invalid drill')
        if (team && m.difficulty != null && !['easy', 'normal', 'hard'].includes(m.difficulty))
          return reject('Invalid difficulty')
        if (m.hunt != null && (!training || challenge)) return reject('Invalid drill')
        if (training && m.series !== undefined && !validSeries(m.series))
          return reject('Invalid series')
        if (!training && !challenge && m.goal !== undefined && !validGoal(m.goal))
          return reject('Invalid goal')
        const size = team
          ? m.teamSize
          : training
            ? 4
            : challenge || m.teamSize === undefined
              ? 1
              : m.teamSize
        if (!validTeamSize(size, m.mode)) return reject('Invalid team size')
        room = {
          id,
          solo: challenge || training,
          seats: Array(2 * size).fill(null),
          game: team
            ? new TeamPractice(m.map, size, m.difficulty, m.series, flag ? 'flag' : 'elimination')
            : training
              ? new Hunt(m.map, m.hunt, m.difficulty, m.series)
              : challenge
                ? new GodDuel(m.map)
                : new Game(m.map, size, m.mode, m.goal),
        }
        if (room.solo) prepare(room)
        else {
          if (m.difficulty !== undefined && !validLevel(m.difficulty))
            return reject('Invalid difficulty')
          room.lobbyDifficulty = m.difficulty ?? 'normal'
          if (m.fillBots === true) {
            const reason = lobby(room, { epoch: room.game.epoch, fillBots: true })
            if (reason) return reject(reason)
          }
        }
        all.set(id, room)
      } else if (m.type === 'join') {
        room = all.get(m.id)
        if (!room) return reject('Room expired')
      } else if (!resumeHost) return reject('Invalid invitation')
      i = resumeHost ? 0 : room.seats.findIndex((s) => s && s.token === m.token)
      // A tab that lost its reservation must not silently join a different
      // seat, even when another tab shares its browser return cookie.
      if (i < 0 && m.type === 'join' && m.token != null) return reject('Seat expired')
      if (i < 0 && !room.solo && returnKey) {
        // When several tabs share a cookie, guests return via the invitation.
        // The host can return explicitly through the launcher.
        i = room.seats.findLastIndex(reserved)
        if (i < 0 && room.seats.every(Boolean) && room.seats.some(belongs)) {
          return reject('Seat busy')
        }
      }
      // A fast reload can open before the previous network connection closes.
      // Keep that seat reserved. Never move a returning host into a guest slot.
      if (i >= 0 && room.seats[i].ws) {
        return reject('Seat busy')
      }
      if (i < 0 && (!room.solo || m.type === 'create')) {
        i = room.seats.findIndex((s, j) => !s && (room.solo || !room.game.bots?.[j]))
        // A real friend may replace a bot while waiting, never during play.
        if (i < 0 && !room.solo && room.game.bots && canEdit(room.game)) {
          i = room.game.bots.indexOf(true)
          if (i >= 0 && lobby(room, { epoch: room.game.epoch }, i)) i = -1
        }
      }
      if (i < 0) {
        return reject('Room full')
      }
      seat = room.seats[i] ??= { token: key() }
      seat.browser = returnKey
      seat.ws = ws
      snapshotClient(ws, m.snapshot)
      const otherReserved = room.seats.some((s) => s && !s.ws)
      room.game.connect(i, otherReserved)
      send(ws, { type: 'welcome', id: room.id, i, token: seat.token })
      sync(room)
    })
    ws.on('close', () => {
      clearInterval(heartbeat)
      if (seat?.ws !== ws) return
      i = room.seats.indexOf(seat)
      seat.ws = null
      seat.expires = Date.now() + grace
      room.game.disconnect(i)
      sync(room)
    })
  })
  let step = 0,
    last = performance.now(),
    debt = 0
  const timer = setInterval(() => {
    const now = performance.now()
    debt += Math.min(100, now - last)
    last = now
    while (debt >= 1000 / 60) {
      debt -= 1000 / 60
      step++
      for (const room of all.values()) {
        room.seats.forEach((s, i) => {
          if (s && !s.ws && s.expires < Date.now()) drop(room, i)
        })
        room.game.tick()
        if (step % snapshotTicks === 0) sync(room, true)
      }
    }
  }, 8)
  server.on('close', () => clearInterval(timer))
  return () => {
    for (const ws of sockets.clients) ws.terminate()
    clearInterval(timer)
    sockets.close()
  }
}
