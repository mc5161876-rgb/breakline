// Hosted pages name each binary by its own contents. Local and temporary
// games keep their normal relative paths, including in offline tests.
const manifest = globalThis.document?.getElementById?.('game-assets')
const assets = manifest ? JSON.parse(manifest.textContent) : {}
export function assetUrl(path) {
  return assets[path] ?? path
}
