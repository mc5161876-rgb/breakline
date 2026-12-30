// Stands in for the network when the whole game runs in one browser tab. See build-solo.js.
class Local {
  readyState = 1
  bufferedAmount = 0
  extensions = 'permessage-deflate' // the page and the rules share a computer, so nothing needs squeezing
  handlers = {}
  constructor(id) {
    this.id = id
  }
  on(name, run) {
    this.handlers[name] = run
  }
  send(data) {
    postMessage({ id: this.id, data })
  }
  ping() {
    this.handlers.pong?.()
  }
  close() {
    if (this.readyState === 3) return
    this.readyState = 3
    postMessage({ id: this.id, closed: true })
    this.handlers.close?.()
  }
  terminate() {
    this.close()
  }
}
export class WebSocketServer {
  clients = new Set()
  on(name, run) {
    if (name !== 'connection') return
    addEventListener('message', ({ data: { id, open, data, closed } }) => {
      const socket = [...this.clients].find((s) => s.id === id)
      if (open) {
        const made = new Local(id)
        this.clients.add(made)
        run(made, {})
        postMessage({ id, opened: true })
      } else if (closed) {
        this.clients.delete(socket)
        socket?.close()
      } else socket?.handlers.message?.(data)
    })
  }
  close() {}
}
