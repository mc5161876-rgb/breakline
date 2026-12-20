import { prepareRoutes } from './bot-routes.js'
import { shareMark } from './team-marks.js'
import { broadcast, snapshotClient } from './snapshot.js'
import { TeamPractice } from './team-practice.js'
import { Hunt, validSeries } from './hunt.js'
import { validGoal } from './game.js'
import { GodDuel } from './god-bot.js'
import { snapshotTicks } from './public/duel.js'
import { randomBytes } from 'node:crypto'
import { WebSocketServer } from 'ws'
const key = () => randomBytes(18).toString('base64url')

// Infected uses the same roster but admits odd player counts.
const validTeamSize = (n, mode) =>
  typeof n === 'number' && n >= 1 && n <= 4 && Number.isInteger(mode === 'infected' ? n * 2 : n)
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
      (s, i) => !!s?.ws || (room.solo && (room.game instanceof TeamPractice ? i > 0 : i % 2 === 1)),
    )
    const reserved = room.seats.map((s) => !!s && !s.ws)
    const frame = JSON.stringify({ type: 'state', online, reserved, ...room.game.state() })
    // Frozen rooms still allow votes, equipment changes and reconnects.
    // Keep the live cadence for changes, but repeat an identical frame only
    // once a second. Never remember a frame a congested seat missed.
    const idle = ['ready', 'paused', 'match'].includes(room.game.phase)
    if (periodic && idle && frame === room.idleFrame && step - room.lastSync < 60) return
    room.idleFrame = idle && room.seats.every((s) => !s?.ws || writable(s.ws)) ? frame : null
    room.lastSync = step
    broadcast(room, frame, writable)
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

    // Keep the existing invitation and host identity. A new epoch retires
    // inputs from the old roster, even when switching back to its size.
    const game = new Game(previous.map, size, mode)
    game.next = { ...previous.next }
    const gear = previous.infection ? previous.previousGear : previous.appearance[0]
    if (game.infection) game.previousGear = gear
    game.names[0] = previous.names[0]
    game.appearance[0] = gear ?? null
    game.picks[0] = [...previous.picks[0]]
    game.epoch = previous.epoch
    game.reset('warmup')
    game.connect(0)
    room.game = game
    room.seats = [room.seats[0], ...Array(2 * size - 1).fill(null)]
    sync(room)
  }
  function drop(room, i) {
    room.seats[i] = null
    room.game.leave(i)
    if (!room.seats.some(Boolean)) all.delete(room.id)
    else sync(room)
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
        if (room.routes) {
          room.routes.then(() => {
            if (seat.ws === ws && ws.readyState === 1) room.game.input(i, m)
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
        if (room.solo) {
          const created = room
          created.routes = prepareRoutes(created.game.map).then(() => {
            created.routes = null
          })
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
      if (i < 0 && (!room.solo || m.type === 'create')) i = room.seats.indexOf(null)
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
