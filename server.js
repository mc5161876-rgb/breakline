import { version, protocol, localPort } from './public/build.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { openBrowser } from './desktop.js'
import { Game } from './game.js'
import { rooms } from './rooms.js'
export const types = {
  bin: 'application/octet-stream',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  glb: 'model/gltf-binary',
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  woff2: 'font/woff2',
}
const files = new Map([
  ['/RoomEnvironment.js', 'node_modules/three/examples/jsm/environments/RoomEnvironment.js'],
  ['/GLTFLoader.js', 'node_modules/three/examples/jsm/loaders/GLTFLoader.js'],
  ['/utils/BufferGeometryUtils.js', 'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'],
  ['/utils/SkeletonUtils.js', 'node_modules/three/examples/jsm/utils/SkeletonUtils.js'],
  ['/three.js', 'node_modules/three/build/three.module.js'],
  ['/three.core.js', 'node_modules/three/build/three.core.js'],
])
for (const weight of ['700-normal', '800-italic'])
  files.set(
    '/' + weight + '.woff2',
    'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-' + weight + '.woff2',
  )
// Only browser libraries and fonts are part of an online game.
export function gameLibraries() {
  return new Map([...files].filter(([, file]) => file.startsWith('node_modules/')))
}

export function start(port = localPort, host = '127.0.0.1') {
  const server = createServer(async (req, res) => {
    try {
      const path = req.url.split('?')[0]
      if (path === '/_build') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        return res.end(JSON.stringify({ name: 'breakline', version, protocol }))
      }
      const name = path === '/' ? '/index.html' : path
      const file =
        files.get(name) ?? (/^\/[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(name) ? 'public' + name : '')
      const ext = file.split('.').at(-1)
      if (!Object.hasOwn(types, ext)) throw Error()
      const bytes = await readFile(new URL(file, import.meta.url))
      const headers = {
        'Content-Type': types[ext],
        'Content-Length': bytes.length,
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      }
      res.writeHead(200, headers)
      res.end(bytes)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  const stop = rooms(server, Game)
  server.listen(port, host)
  return { server, stop }
}
export function lanHost(interfaces) {
  const privateIP = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/
  return Object.entries(interfaces)
    .filter(([name]) => !/^(utun|tun|docker|bridge|vmnet)/.test(name))
    .sort(([a], [b]) => Number(b.startsWith('en')) - Number(a.startsWith('en')))
    .flatMap(([, addresses]) => addresses)
    .find((i) => i.family === 'IPv4' && !i.internal && privateIP.test(i.address))?.address
}
// Double-clicking the launcher again should reopen this exact local build
// without disrupting a game, or opening an unrelated service on that port.
export async function compatibleServer(port, host = '127.0.0.1') {
  try {
    const r = await fetch('http://' + host + ':' + port + '/_build', {
      signal: AbortSignal.timeout(1200),
      redirect: 'error',
    })
    if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('application/json')) return false
    const info = await r.json()
    return info.name === 'breakline' && info.version === version && info.protocol === protocol
  } catch {
    return false
  }
}

if (import.meta.main) {
  const lan = process.argv.includes('--lan')
  const port = Number(process.env.PORT || (lan ? 4179 : localPort))
  const host = lan ? lanHost(networkInterfaces()) : '127.0.0.1'
  if (!host) {
    console.error(
      'No private network found. Connect to the same trusted Wi-Fi as your friend and try again.',
    )
    process.exit(1)
  }
  const url = 'http://' + host + ':' + port
  const { server, stop } = start(port, host)
  const launch = process.argv.includes('--open')
  server.on('error', async (err) => {
    stop()
    if (err.code !== 'EADDRINUSE') throw err
    if (await compatibleServer(port, host)) {
      console.log('Breakline is already running at ' + url)
      if (launch) openBrowser(url)
      return
    }
    console.error('Port ' + port + ' is in use. Choose a free PORT before starting Breakline.')
    process.exitCode = 1
  })
  server.on('listening', () => {
    console.log(
      'Breakline  ' + url + '\nKeep this window open while playing. Press Control+C to stop.',
    )
    if (launch) openBrowser(url)
  })
}
