// Runs before the game. Its connection goes to rules.js in the background instead of a server.
{
  const rules = new Worker('./rules.js', { type: 'module' }), open = new Map()
  let next = 0
  rules.onmessage = ({ data: { id, opened, data, closed } }) => {
    const socket = open.get(id)
    if (!socket) return
    if (opened) {
      socket.readyState = 1
      socket.onopen?.({})
    } else if (closed) {
      open.delete(id)
      socket.readyState = 3
      socket.onclose?.({ code: 1000 })
    } else socket.onmessage?.({ data })
  }
  window.WebSocket = class {
    readyState = 0
    bufferedAmount = 0
    extensions = ''
    constructor() {
      open.set((this.id = ++next), this)
      rules.postMessage({ id: this.id, open: true })
    }
    send(data) {
      rules.postMessage({ id: this.id, data })
    }
    close() {
      this.readyState = 2
      rules.postMessage({ id: this.id, closed: true })
    }
  }
}
