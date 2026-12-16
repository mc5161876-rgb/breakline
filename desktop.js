import { execFile } from 'node:child_process'

// The browser always receives one complete, locally generated URL.
export function openBrowser(address, platform = process.platform) {
  if (!['http:', 'https:'].includes(new URL(address).protocol)) throw Error('Invalid game URL')
  const [program, args] =
    platform === 'win32'
      ? ['rundll32.exe', ['url.dll,FileProtocolHandler', address]]
      : [platform === 'darwin' ? 'open' : 'xdg-open', [address]]
  execFile(program, args, (error) => {
    if (error) console.log('Open the address above in Chrome.')
  })
}
