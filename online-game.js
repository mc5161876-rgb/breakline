import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { pipeline } from 'node:stream'
import { createServer } from 'node:http'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { Game } from './game.js'
import { rooms } from './rooms.js'
import { gameLibraries, types } from './server.js'

const zip = promisify(gzip)
// Build one fixed set of game files per session. Requests only look up a key
// in this table and never resolve a user-supplied path on the host computer.
async function gameFiles(hosted, directory, client) {
  const source = gameLibraries()
  if (hosted) source.set('/supabase.js', 'node_modules/@supabase/supabase-js/dist/umd/supabase.js')
  const files = await readdir(new URL('public/', import.meta.url), {
    withFileTypes: true,
  })
  for (const file of files) {
    const name = file.name
    if (!file.isFile() || name.startsWith('listen')) continue
    if (
      /^[a-z0-9-]+\.(js|css|glb|png)$/.test(name) ||
      /^lobby-[a-z]+\.(jpg|webp)$/.test(name) ||
      /^pick-finish-[a-z]+\.webp$/.test(name) ||
      /^ridge-(grass|trail|granite)\.jpg$/.test(name) ||
      /^ambience-(mercato|spillway|highline)\.m4a$/.test(name) ||
      name === 'kit-shading.bin' ||
      name === 'actor-detail.bin' ||
      name === 'footsteps.wav' ||
      name === 'blade-passes.wav' ||
      name === 'reload-foley.wav' ||
      name === 'skin-foley.wav' ||
      name === 'wardrobe-portraits.jpg' ||
      name === 'glove-portraits.jpg'
    )
      source.set('/' + name, 'public/' + name)
  }
  const resources = new Map()
  // Images and models change independently of modules. Resolve references
  // from CSS only after the individual media hashes are available.
  const media = {}
  async function prepare([path, filename]) {
    const ext = filename.split('.').at(-1)
    let bytes =
      path === '/client.js' && client ? client : await readFile(new URL(filename, import.meta.url))
    if (path === '/GLTFLoader.js') {
      // The loader and both of its utils must stay inside the invitation path.
      bytes = Buffer.from(bytes.toString().replaceAll("'../utils/", "'./utils/"))
    }
    if (hosted && ext === 'css') bytes = Buffer.from(rewriteMedia(bytes.toString(), media))
    const zipped = ['js', 'css', 'glb', 'wav', 'bin'].includes(ext)
      ? await zip(bytes, { level: 5 })
      : null
    const compressed = zipped?.length < bytes.length ? zipped : null
    const hash = hosted ? createHash('sha256').update(bytes).digest('base64url') : null
    const file = { type: types[ext], hash, size: bytes.length, gzipSize: compressed?.length }
    if (directory) {
      // Never construct a disk path from an HTTP request. Only the build
      // manifest supplies these names, even for uncompressed requests.
      await writeFile(new URL(hash, directory), bytes)
      if (compressed) await writeFile(new URL(hash + '.gz', directory), compressed)
    } else {
      file.bytes = bytes
      file.compressed = compressed
    }
    resources.set(path, file)
    if (hosted && ext !== 'js' && ext !== 'css') media['.' + path] = mediaPath(path, hash)
  }
  const all = [...source]
  await Promise.all(all.filter(([path]) => !path.endsWith('.css')).map(prepare))
  await Promise.all(all.filter(([path]) => path.endsWith('.css')).map(prepare))
  return resources
}

const lobby = '/friends/lobby'
const mediaPath = (path, hash) => lobby + '/file-' + hash.slice(0, 22) + path
const rewriteMedia = (text, media) =>
  text.replace(/\.\/[a-z0-9-]+\.(?:png|jpg|webp|woff2|glb|bin)\b/g, (path) => media[path] ?? path)

export const hostedDirectory = new URL('./.hosted-assets/', import.meta.url)

export async function buildHosted(directory = hostedDirectory, client) {
  await mkdir(directory, { recursive: true })
  const resources = await gameFiles(true, directory, client)
  await writeFile(new URL('manifest.json', directory), JSON.stringify([...resources]))
}

async function loadGame(hosted, directory) {
  const resources = directory
    ? new Map(JSON.parse(await readFile(new URL('manifest.json', directory), 'utf8')))
    : await gameFiles(hosted)
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  const profiles =
    hosted &&
    /^https:\/\/[a-z]{20}\.supabase\.co$/.test(url) &&
    /^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)
  if (!profiles) resources.delete('/supabase.js')
  // Keep account configuration outside the static build and out of caches.
  let html = await readFile(new URL('public/index.html', import.meta.url), 'utf8')
  html = html.replace(/<a id="(?:review|hear-steps)"[^>]*>[^<]*<\/a>/g, '')
  if (profiles)
    html = html.replace(
      '</body>',
      `<script type="module" id="profile-module" data-url="${url}" data-key="${key}" src="./profile.js"></script></body>`,
    )
  const hints = [
    'props.glb',
    'rival.glb',
    'flint.glb',
    'hands.glb',
    'flint-hands.glb',
    'surge.glb',
    'swift.glb',
    'cove.glb',
    'center.glb',
    'kit-shading.bin',
  ]
    .filter((name) => resources.has('/' + name))
    .map((name) => '<link rel="preload" as="fetch" crossorigin href="./' + name + '">')
    .join('\n')
  html = html.replace('</head>', hints + '\n</head>')
  let assetPath = ''
  const aliases = new Map()
  if (hosted) {
    const revision = createHash('sha256')
    const media = {}
    for (const path of [...resources.keys()].sort()) {
      const file = resources.get(path)
      file.etag = 'W/"' + file.hash + '"'
      revision.update(JSON.stringify([path, file.type, file.hash]))
      if (path.endsWith('.js') || path.endsWith('.css')) continue
      const address = mediaPath(path, file.hash)
      aliases.set(address, file)
      media['.' + path] = address
    }
    assetPath = '/assets-' + revision.digest('base64url').slice(0, 22)
    // Keep charset and the import map ahead of module preload requests.
    html = rewriteMedia(html, media)
      .replace('<head>', `<head><base href=".${assetPath}/" />`)
      .replace(
        '</head>',
        '<link rel="modulepreload" href="./client.js" />' +
          `<script type="application/json" id="game-assets">${JSON.stringify(media)}</script></head>`,
      )
  }
  const bytes = Buffer.from(html)
  const compressed = await zip(bytes, { level: 5 })
  resources.set('/', {
    bytes,
    compressed,
    type: types.html,
    size: bytes.length,
    gzipSize: compressed.length,
  })
  return { resources, assetPath, aliases }
}

// The tunnel connects only to this independent loopback server. A new
// random route and an empty set of rooms are created on every launch.
export async function startOnlineGame({
  hosted = false,
  directory,
  port = 0,
  host = '127.0.0.1',
} = {}) {
  const prefix = hosted ? lobby : '/friends/' + randomBytes(21).toString('base64url')
  const { resources, assetPath, aliases } = await loadGame(hosted, hosted ? directory : null)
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
    const file = aliases.get(path) ?? (versioned && key === '/' ? null : resources.get(key))
    if (!file || !(method === 'GET' || method === 'HEAD')) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      return res.end('This invitation is unavailable. Open the full link from your host.')
    }
    res.setHeader('Vary', 'Accept-Encoding')
    if (versioned || aliases.has(path))
      res.setHeader('Cache-Control', 'private, max-age=604800, immutable')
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
    const compressed = file.gzipSize && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')
    if (compressed) res.setHeader('Content-Encoding', 'gzip')
    res.writeHead(200, {
      'Content-Type': file.type,
      'Content-Length': compressed ? file.gzipSize : file.size,
    })
    if (method === 'HEAD') return res.end()
    if (file.bytes) return res.end(compressed ? file.compressed : file.bytes)
    const source = new URL(file.hash + (compressed ? '.gz' : ''), directory)
    pipeline(createReadStream(source), res, () => {})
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
