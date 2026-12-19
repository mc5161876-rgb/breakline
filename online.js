import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, lstat, unlink, readFile, writeFile } from 'node:fs/promises'
import { connect, createServer } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as delay } from 'node:timers/promises'
import { version } from './public/build.js'
import { openBrowser } from './desktop.js'
import { hostAddress, launchPage } from './launch-page.js'
import { startOnlineGame } from './online-game.js'
import { relayClient } from './tunnel-client.js'

const win = process.platform === 'win32'
const local =
  process.platform === 'darwin'
    ? join(homedir(), 'Library', 'Application Support', 'Breakline')
    : win
      ? join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'Breakline')
      : join(homedir(), '.local', 'share', 'breakline')

// Local control never goes through the online game or its HTTP listener.
async function endpoint() {
  if (!win) return join(local, 'online.sock')
  const key = join(local, 'pipe-id')
  try {
    await writeFile(key, randomBytes(20).toString('hex'), { flag: 'wx', mode: 0o600 })
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
  }
  const id = await readFile(key, 'utf8')
  if (!/^[0-9a-f]{40}$/.test(id)) throw Error('The local control identifier is invalid.')
  return '\\\\.\\pipe\\breakline-' + id
}

async function request(control, command) {
  const socket = connect(control)
  try {
    await once(socket, 'connect')
    socket.write(command + '\n')
    const [reply] = await once(socket, 'data', { signal: AbortSignal.timeout(4000) })
    return JSON.parse(reply.toString())
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ECONNREFUSED') return null
    throw e
  } finally {
    socket.destroy()
  }
}

const quick = process.argv.includes('--host-room') && process.argv.includes('--open')

function reveal(url, progress) {
  const address = hostAddress(url)
  if (quick) {
    console.log(
      'Breakline is ready. If the browser did not open, visit this address in Chrome.\n' + address,
    )
    if (progress) progress.enter(url)
    else openBrowser(address)
    return
  }
  console.log('Breakline online lobby\n' + url)
  if (process.argv.includes('--open')) openBrowser(url)
}

// Creating a Quick Tunnel can precede public DNS propagation by a few minutes.
// A successful HTTPS response containing this session's game is the ready signal.
export async function ready(address, signal, read = fetch, wait = delay) {
  for (let attempt = 0; attempt < 32; attempt++) {
    signal.throwIfAborted()
    if (attempt === 0) console.log('Waiting for the online address. This can take a few minutes.')
    else if (attempt % 6 === 0) console.log('Still checking the lobby. Leave this window open.')
    try {
      const r = await read(address, {
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      })
      if (r.ok && r.headers.get('content-type')?.startsWith('text/html')) {
        const html = await r.text()
        if (
          html.includes('id="world"') &&
          html.includes('Breakline') &&
          html.includes('./client.js')
        )
          return true
      } else await r.body?.cancel()
    } catch {
      signal.throwIfAborted()
    }
    await wait(attempt < 3 ? 3000 : 8000, undefined, { signal })
  }
  return false
}

const relayEnvironment = () => {
  const env = { HOME: local, USERPROFILE: local }
  for (const name of ['PATH', 'TMPDIR', 'TMP', 'TEMP', 'SystemRoot', 'WINDIR', 'COMSPEC'])
    if (process.env[name]) env[name] = process.env[name]
  return env
}

async function connectRelay(tool, game, signal, announce, progress) {
  const tunnel = spawn(
    tool,
    ['tunnel', '--no-autoupdate', '--metrics', '127.0.0.1:0', '--url', game.origin],
    { stdio: ['ignore', 'pipe', 'pipe'], env: relayEnvironment(), windowsHide: true },
  )
  let address,
    connected = false,
    checking = false,
    opened = false
  const close = () => {
    if (tunnel.exitCode !== null || tunnel.signalCode) return
    tunnel.kill('SIGTERM')
    setTimeout(() => {
      if (tunnel.exitCode === null && !tunnel.signalCode) tunnel.kill('SIGKILL')
    }, 3000).unref()
  }
  const check = new AbortController()
  const stopped = AbortSignal.any([signal, check.signal])
  signal.addEventListener('abort', close, { once: true })
  const startup = setTimeout(close, 60000)
  startup.unref()
  const verify = async () => {
    checking = true
    clearTimeout(startup)
    const url = address + game.prefix
    progress?.show('Checking your private link')
    try {
      const available = await ready(url, stopped)
      if (stopped.aborted) return
      if (!available) {
        console.error('The new address did not become reachable.')
        return close()
      }
      announce(url)
      opened = true
    } catch (e) {
      if (!stopped.aborted) {
        console.error('The online address could not be verified.')
        close()
      }
    }
  }
  for (const stream of [tunnel.stdout, tunnel.stderr]) {
    createInterface({ input: stream }).on('line', (line) => {
      const match = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)
      if (match) address = match[0]
      if (line.includes('Registered tunnel connection')) connected = true
      if (address && connected && !checking && !stopped.aborted) void verify()
    })
  }
  try {
    await once(tunnel, 'exit')
  } finally {
    clearTimeout(startup)
    check.abort()
    signal.removeEventListener('abort', close)
  }
  return opened
}

async function host(control) {
  if (!win) {
    const entry = await lstat(control).catch((e) => {
      if (e.code !== 'ENOENT') throw e
    })
    if (entry) {
      if (!entry.isSocket()) throw Error('The local game control path is occupied.')
      if (await request(control, 'status'))
        throw Error('Breakline is already starting. Try again in a moment.')
      await unlink(control)
    }
  }
  let url, game, progress
  const session = new AbortController()
  const { signal } = session
  const listener = createServer((s) => {
    s.on('error', () => s.destroy())
    s.setTimeout(4000, () => s.destroy())
    s.once('data', (message) => {
      const end = message.toString().trim() === 'stop'
      s.end(JSON.stringify(end ? { stopped: true } : { url: url ?? null, version }))
      if (end) stop()
    })
  })
  function stop() {
    if (signal.aborted) return
    session.abort()
    listener.close()
    progress?.close()
    game?.stop()
  }
  listener.listen(control)
  await once(listener, 'listening')
  for (const event of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(event, stop)
  try {
    if (quick) {
      progress = await launchPage().catch(() => null)
      if (signal.aborted) {
        progress?.close()
        return
      }
      if (progress) openBrowser(progress.address)
      console.log('BREAKLINE   /   Keep this window open during your game.')
    }
    console.log('Opening a temporary online game through Cloudflare.')
    console.log('Anyone with the full link can play. Share it privately.')
    progress?.show('Preparing the Cloudflare connection')
    const tool = await relayClient(local, signal)
    if (signal.aborted) return
    game = await startOnlineGame()
    if (signal.aborted) {
      game.stop()
      return
    }
    for (let attempt = 0; attempt < 2 && !signal.aborted; attempt++) {
      if (attempt) {
        console.log('Retrying the connection…')
        await delay(3500, undefined, { signal })
      }
      progress?.show(attempt ? 'Retrying your connection' : 'Connecting to Cloudflare')
      const opened = await connectRelay(
        tool,
        game,
        signal,
        (link) => {
          url = link
          reveal(link, progress)
          console.log(
            quick
              ? 'In the game, choose Copy link and send it to your friend. Both players click Ready up.'
              : 'Share the lobby for separate rooms. Choose Create room and Copy link for one opponent.',
          )
          console.log(
            'Keep this computer awake and online. Use Stop Online or Control+C here to end hosting.',
          )
        },
        progress,
      )
      if (opened && !signal.aborted)
        throw Error('The connection ended. Start the launcher again for a fresh link.')
    }
    if (!signal.aborted)
      throw Error('The temporary lobby could not start. Check your connection and try again.')
  } catch (e) {
    if (!signal.aborted) throw e
  } finally {
    stop()
  }
}

async function main() {
  await mkdir(local, { recursive: true, mode: 0o700 })
  const control = await endpoint()
  const stopping = process.argv.includes('--stop')
  const existing = await request(control, stopping ? 'stop' : 'status')
  if (stopping) {
    console.log(existing?.stopped ? 'Online hosting stopped.' : 'No online game is running.')
    return
  }
  if (quick && existing?.url && existing.version !== version)
    throw Error(
      'Another version of Breakline is hosting. Finish your match, open Game → Extras → Stop Online, then open Play Breakline again.',
    )
  if (existing?.url) return reveal(existing.url)
  if (existing)
    return console.log('The game is starting in the first window. Keep that window open.')
  if (process.argv.includes('--url')) throw Error('No online game is running.')
  await host(control)
}
if (import.meta.main)
  main().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
