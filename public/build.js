// Shared by the running server and the modules loaded into the browser.
// Change the protocol for incompatible snapshots. A previous dev server can
// serve new files from disk while it still runs the old simulation in memory.
export const version = '0.18.1'
export const protocol = 25
export const localPort = 4199

// A local preview may still be hosting a previous match. Only an old
// loopback launcher can offer a new address, never a LAN or custom host.
export function previousPreview(url) {
  return (
    url.protocol === 'http:' &&
    ['127.0.0.1', 'localhost'].includes(url.hostname) &&
    url.port !== String(localPort) &&
    [
      '4178',
      '4180',
      '4181',
      '4182',
      '4183',
      '4184',
      '4185',
      '4186',
      '4187',
      '4188',
      '4189',
      '4190',
      '4191',
      '4192',
      '4193',
      '4194',
      '4195',
      '4196',
      '4197',
      '4198',
    ].includes(url.port)
  )
}

export async function latestPreview(url, read = fetch) {
  // Leave invitations and per-tab reconnects with the room that owns them.
  if (url.hash || !previousPreview(url)) return null
  try {
    const info = await (await read('/_build', { cache: 'no-store' })).json()
    if (info.name === 'breakline' && Number.isInteger(info.protocol) && info.protocol < protocol)
      return 'http://127.0.0.1:' + localPort + '/' + url.search
  } catch {
    // A missing build endpoint shouldn't block the ordinary connection UI.
  }
  return null
}
