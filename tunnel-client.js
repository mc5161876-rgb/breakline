import { createHash, randomBytes } from 'node:crypto'
import { readFile, rename, writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

// Play Online is the only action that downloads a relay client. Pin the
// published release AND the exact executable. Do not run an unknown tool
// from a browser download, local path, or mismatched platform.
const version = '2026.12.0'
const supported = {
  'darwin-arm64': [
    'darwin-arm64.tgz',
    '95b34a85e06aa1d11e3b62fc305fa41078f33db0774f9c6ef5a298f52b1ba9dc',
    '898c3fbb9660b56c1badc03e9cb978e9c503c206dc9ce611126da681de726d60',
  ],
  'darwin-x64': [
    'darwin-amd64.tgz',
    '0a36e20797f48bf8db09baa95a99a5f1293ebdc027b46ad9bc82b3166e0d791b',
    '09d1bf18ac1659e14d008e4111be2e312b0227173ace39f96219c8e1fa3bf5a7',
  ],
  'linux-x64': ['linux-amd64', '55a73f40dfac9bee4a3bde83d8e8ff9364ba35816c4921adca949dc4fb9ba3ef'],
  'win32-x64': [
    'windows-amd64.exe',
    'd0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba',
  ],
}
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}
export function relayBytes(platform, archive) {
  const [, binary, compressed] = supported[platform]
  let bytes = archive
  if (compressed) {
    if (digest(archive) !== compressed)
      throw Error('The Cloudflare archive did not pass verification.')
    const tar = gunzipSync(archive, { maxOutputLength: 64 * 1024 * 1024 })
    const size = parseInt(tar.toString('ascii', 124, 136), 8)
    if (tar.toString('ascii', 0, 11) !== 'cloudflared' || !Number.isSafeInteger(size) || size <= 0)
      throw Error('Missing Cloudflare client.')
    bytes = tar.subarray(512, 512 + size)
  }
  if (digest(bytes) !== binary) throw Error('The Cloudflare client did not pass verification.')
  return bytes
}
export async function relayClient(
  folder,
  signal,
  read = fetch,
  platform = process.platform + '-' + process.arch,
) {
  const record = supported[platform]
  if (!record)
    throw Error(
      'Online hosting is unavailable on this platform. Join a friend’s link in a browser instead.',
    )
  const [filename, binary] = record
  const tool = join(folder, 'cloudflared-' + version + (filename.endsWith('.exe') ? '.exe' : ''))
  try {
    if (digest(await readFile(tool)) !== binary)
      throw Error(
        'The installed relay client did not pass verification. Remove the mismatched file before trying again.',
      )
    return tool
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  console.log('First online launch: downloading the verified Cloudflare helper from GitHub…')
  const response = await read(
    'https://github.com/cloudflare/cloudflared/releases/download/' +
      version +
      '/cloudflared-' +
      filename,
    { signal: AbortSignal.any([signal, AbortSignal.timeout(180000)]) },
  )
  if (!response.ok)
    throw Error('Cloudflare download unavailable (' + response.status + '). Try again later.')
  const bytes = relayBytes(platform, Buffer.from(await response.arrayBuffer()))
  const partial = tool + '.' + randomBytes(8).toString('hex') + '.part'
  try {
    await writeFile(partial, bytes, { mode: 0o700, flag: 'wx' })
    await rename(partial, tool)
  } finally {
    await unlink(partial).catch(() => {})
  }
  console.log('Cloudflare helper verified.')
  return tool
}
