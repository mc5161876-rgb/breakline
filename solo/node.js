// The few parts of Node that the rules use, for a browser.
export const randomBytes = (n) => ({
  toString: () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''),
})
export const deflateRawSync = () => { throw Error('Not needed in one tab') }
export const setImmediate = () => new Promise((done) => setTimeout(done))
export const parentPort = null
export const workerData = null
// The rules already run in the background here, so bot-routes.js builds its routes right where it is.
export default { Worker: class { constructor() { throw Error('Not needed in one tab') } } }
globalThis.Buffer = { byteLength: (text) => text.length }
