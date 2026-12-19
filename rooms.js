import { GodDuel } from './god-bot.js'
import { snapshotTicks } from './public/duel.js'
import { randomBytes } from 'node:crypto'
import { WebSocketServer } from 'ws'
const key = () => randomBytes(18).toString('base64url')

export function rooms(server, Game, grace = 60000, path = '/play') {
  const all = new Map()
  const sockets = new WebSocketServer({
    server,
    path,
    maxPayload: 2048,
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
  const send = (ws, msg) => {
    if (ws?.readyState === 1 && ws.bufferedAmount < 65536) ws.send(JSON.stringify(msg))
  }
  function sync(room) {
    const online = room.seats.map((s, i) => !!s?.ws || (room.challenge && i === 1))
    for (const seat of room.seats) send(seat?.ws, { type: 'state', online, ...room.game.state() })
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
        room.game.input(i, m)
        return
      }
      const reject = (reason) => {
        send(ws, { type: 'error', reason })
        ws.close()
      }
      const belongs = (s) => !!returnKey && s?.browser === returnKey
      const reserved = (s) => belongs(s) && !s.ws && s.expires > Date.now()
      if (m.type === 'create' && m.resumeHost === true && !m.challenge && returnKey) {
        // A fresh Play Breakline tab has no room fragment. Only resume the
        // last active duel hosted by this browser, never a solo practice room.
        const matches = [...all.values()].filter(
          (r) => !r.challenge && r.seats[1] && belongs(r.seats[0]),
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
        room = {
          id,
          challenge,
          seats: [null, null],
          game: challenge ? new GodDuel(m.map) : new Game(m.map),
        }
        all.set(id, room)
      } else if (m.type === 'join') {
        room = all.get(m.id)
        if (!room) return reject('Room expired')
      } else if (!resumeHost) return reject('Invalid invitation')
      i = resumeHost ? 0 : room.seats.findIndex((s) => s && s.token === m.token)
      if (i < 0 && !room.challenge && returnKey) {
        // In a two-tab game with both seats disconnected, the invite is
        // for Player 02. Player 01 can also return from the host launcher.
        i = room.seats.findLastIndex(reserved)
        if (i < 0 && room.seats.every(Boolean) && room.seats.some(belongs)) {
          room = null
          return reject('Seat busy')
        }
      }
      // A fast reload can open before the previous network connection closes.
      // Keep that seat reserved. Never move a returning host into a guest slot.
      if (i >= 0 && room.seats[i].ws) {
        room = null
        return reject('Seat busy')
      }
      if (i < 0 && (!room.challenge || m.type === 'create')) i = room.seats.indexOf(null)
      if (i < 0) {
        room = null
        return reject('Room full')
      }
      seat = room.seats[i] ??= { token: key() }
      seat.browser = returnKey
      seat.ws = ws
      const other = room.seats[1 - i]
      room.game.connect(i, !!other && !other.ws)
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
        if (step % snapshotTicks === 0) sync(room)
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
