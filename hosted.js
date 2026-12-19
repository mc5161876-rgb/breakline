import { startOnlineGame } from './online-game.js'

const { stop } = await startOnlineGame({
  hosted: true,
  port: Number(process.env.PORT || 10000),
  host: '0.0.0.0',
})
console.log('Breakline is ready')
process.once('SIGTERM', stop)
process.once('SIGINT', stop)
