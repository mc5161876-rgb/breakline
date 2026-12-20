// The four channels carry mottling, fine relief, sparse scuffs and brush grain.
// Sample in object space so detail stays on the moving meshes.
export function surfacePixels() {
  let seed = 43402
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const n = 1024
  function field(dim) {
    const data = Float32Array.from({ length: dim * dim }, rand)
    return (x, y) => {
      const X = (x * dim) / n,
        Y = (y * dim) / n,
        i = Math.floor(X),
        j = Math.floor(Y),
        a = X - i,
        b = Y - j
      const u = (i + 1) % dim,
        r = j * dim,
        s = ((j + 1) % dim) * dim
      return (
        (data[r + i] * (1 - a) + data[r + u] * a) * (1 - b) +
        (data[s + i] * (1 - a) + data[s + u] * a) * b
      )
    }
  }
  const [broad, med, tight] = [7, 41, 155].map(field)
  const brush = Float32Array.from({ length: n }, rand)
  const bytes = new Uint8ClampedArray(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      bytes[i] = 255 * (broad(x, y) * 0.3 + med(x, y) * 0.42 + tight(x, y) * 0.28)
      bytes[i + 1] = 255 * rand()
      bytes[i + 2] = rand() > 0.996 ? rand() * 210 : 0
      bytes[i + 3] = brush[y] * 255
    }
  for (let i = 0; i < 1870; i++) {
    const x = rand() * n,
      y = rand() * n,
      l = 4 + rand() ** 3 * 83,
      a = (rand() - 0.5) * (i % 3 === 0 ? 3 : 0.45)
    for (let u = 0; u < l; u++) {
      const j =
        ((((y + Math.sin(a) * u + n) | 0) % n) * n + (((x + Math.cos(a) * u + n) | 0) % n)) * 4
      bytes[j + 2] = Math.sin((Math.PI * u) / l) * (75 + rand() * 173)
    }
  }
  return new Uint8Array(bytes.buffer)
}

// A short-lived module worker can prepare this texture while models load.
// The same function is used locally if workers are unavailable.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const pixels = surfacePixels()
  self.postMessage(pixels, [pixels.buffer])
  self.close()
}
