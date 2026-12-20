import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { readFile, readdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { Game } from './game.js'
import { rooms } from './rooms.js'
import { gameLibraries, types } from './server.js'

const zip = promisify(gzip)
// Build one fixed set of game files per session. Requests only look up a key
// in this table and never resolve a user-supplied path on the host computer.
async function gameFiles(hosted) {
  const source = gameLibraries()
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  const profiles =
    hosted &&
    /^https:\/\/[a-z]{20}\.supabase\.co$/.test(url) &&
    /^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)
  if (profiles)
    source.set('/supabase.js', 'node_modules/@supabase/supabase-js/dist/umd/supabase.js')
  const files = await readdir(new URL('public/', import.meta.url), {
    withFileTypes: true,
  })
  for (const file of files) {
    const name = file.name
    if (!file.isFile() || name.startsWith('listen')) continue
    if (
      /^[a-z0-9-]+\.(js|css|glb|png)$/.test(name) ||
      /^pick-finish-[a-z]+\.webp$/.test(name) ||
      /^ridge-(grass|trail|granite)\.jpg$/.test(name) ||
      /^ambience-(mercato|spillway|highline)\.m4a$/.test(name) ||
      name === 'footsteps.wav' ||
      name === 'blade-passes.wav' ||
      name === 'wardrobe-portraits.jpg' ||
      name === 'glove-portraits.jpg'
    )
      source.set('/' + name, 'public/' + name)
  }
  source.set('/', 'public/index.html')
  const resources = new Map()
  await Promise.all(
    [...source].map(async ([path, filename]) => {
      const ext = filename.split('.').at(-1)
      let bytes = await readFile(new URL(filename, import.meta.url))
      if (path === '/GLTFLoader.js') {
        // The library normally lives under loaders/. Its two relative utility
        // imports must stay inside the invitation path.
        bytes = Buffer.from(bytes.toString().replaceAll("'../utils/", "'./utils/"))
      }
      if (path === '/') {
        let html = bytes.toString().replace(/<a id="(?:review|hear-steps)"[^>]*>[^<]*<\/a>/g, '')
        if (profiles)
          html = html.replace(
            '</body>',
            `<script type="module" id="profile-module" data-url="${url}" data-key="${key}" src="./profile.js"></script></body>`,
          )
        const hints = [
          'props',
          'rival',
          'flint',
          'hands',
          'flint-hands',
          'surge',
          'swift',
          'cove',
          'center',
        ]
          .map((name) => '<link rel="preload" as="fetch" crossorigin href="./' + name + '.glb">')
          .join('\n')
        bytes = Buffer.from(html.replace('</head>', hints + '\n</head>'))
      }
      const compressed = ['js', 'css', 'html', 'glb', 'wav'].includes(ext)
        ? await zip(bytes, { level: 5 })
        : null
      resources.set(path, {
        bytes,
        compressed: compressed?.length < bytes.length ? compressed : null,
        type: types[ext],
      })
    }),
  )
  // Only public game files share this directory. HTML, account settings
  // and the WebSocket stay on the lobby URL. Derive the directory from
  // the actual shipped bytes so a changed file always gets a fresh URL.
  let assetPath = ''
  if (hosted) {
    const revision = createHash('sha256')
    for (const path of [...resources.keys()].sort()) {
      if (path === '/') continue
      const asset = resources.get(path)
      const hash = createHash('sha256').update(asset.bytes).digest('base64url')
      asset.etag = 'W/"' + hash + '"'
      revision.update(JSON.stringify([path, asset.type, hash]))
    }
    assetPath = '/assets-' + revision.digest('base64url').slice(0, 22)
    const page = resources.get('/')
    page.bytes = Buffer.from(
      page.bytes.toString().replace('<head>', '<head><base href=".' + assetPath + '/" />'),
    )
    page.compressed = await zip(page.bytes, { level: 5 })
  }
  return { resources, assetPath }
}

// The tunnel connects only to this independent loopback server. A new
// random route and an empty set of rooms are created on every launch.
export async function startOnlineGame({ hosted = false, port = 0, host = '127.0.0.1' } = {}) {
  const prefix = hosted ? '/friends/lobby' : '/friends/' + randomBytes(21).toString('base64url')
  const { resources, assetPath } = await gameFiles(hosted)
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0]
    const method = req.method
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Cache-Control', 'no-store')
    if (hosted && path === '/healthz') return res.end('ok')
    if (hosted && path === '/' && (method === 'GET' || method === 'HEAD')) {
      res.writeHead(307, { Location: prefix + '/' + req.url.slice(1) })
      return res.end()
    }
    if (path === prefix && (method === 'GET' || method === 'HEAD')) {
      res.writeHead(307, { Location: prefix + '/' })
      return res.end()
    }
    const relative = path.startsWith(prefix + '/') ? path.slice(prefix.length) : null
    const versioned = hosted && relative?.startsWith(assetPath + '/')
    const key = versioned ? relative.slice(assetPath.length) : relative
    const file = versioned && key === '/' ? null : resources.get(key)
    if (!file || !(method === 'GET' || method === 'HEAD')) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      return res.end('This invitation is unavailable. Open the full link from your host.')
    }
    res.setHeader('Vary', 'Accept-Encoding')
    if (versioned) res.setHeader('Cache-Control', 'private, max-age=604800, immutable')
    else if (relative !== '/')
      res.setHeader(
        'Cache-Control',
        hosted ? 'private, no-cache' : 'private, max-age=3600, immutable',
      )
    if (file.etag) {
      res.setHeader('ETag', file.etag)
      const matches = req.headers['if-none-match']?.split(',').some((value) => {
        const tag = value.trim()
        return tag === '*' || tag === file.etag || tag === file.etag.slice(2)
      })
      if (matches) {
        res.writeHead(304)
        return res.end()
      }
    }
    const compressed = file.compressed && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')
    const data = compressed ? file.compressed : file.bytes
    if (compressed) res.setHeader('Content-Encoding', 'gzip')
    res.writeHead(200, {
      'Content-Type': file.type,
      'Content-Length': data.length,
    })
    res.end(method === 'HEAD' ? undefined : data)
  })
  const closeRooms = rooms(server, Game, 60000, prefix + '/play')
  server.listen(port, host)
  await once(server, 'listening')
  return {
    server,
    prefix: prefix + '/',
    origin: 'http://127.0.0.1:' + server.address().port,
    stop() {
      closeRooms()
      server.close()
      server.closeAllConnections()
    },
  }
}
