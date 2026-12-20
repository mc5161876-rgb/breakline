import { existsSync } from 'node:fs'
import { hostedDirectory, startOnlineGame } from './online-game.js'

// Manual installs can still launch directly without the deployment build.
if (!existsSync(new URL('manifest.json', hostedDirectory))) await import('./build-hosted.js')

const { stop } = await startOnlineGame({
  hosted: true,
  directory: hostedDirectory,
  port: Number(process.env.PORT || 10000),
  host: '0.0.0.0',
})
console.log('Breakline is ready')
process.once('SIGTERM', stop)
process.once('SIGINT', stop)
