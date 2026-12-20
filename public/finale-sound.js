import { recordedHonk } from './blade-pass.js'

// Small original victory flourish, a shower of paper and two distinct
// squeeze-horn notes. Routed through the same muted / volume bus as play.
export function finaleSound(rate, name) {
  const high = name === 'noseHigh'
  const horn = high || name === 'noseLow'
  if (!(horn || name === 'cheer' || name === 'confetti')) return
  if (horn) {
    const recording = recordedHonk(rate, high)
    if (recording) return recording
  }
  let seed = 145789
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  const data = new Float32Array(Math.ceil(rate * (horn ? 0.48 : name === 'cheer' ? 0.98 : 0.79)))
  const mix = (at, duration, fn) => {
    const j = Math.round(at * rate)
    for (let i = 0; i < duration * rate && j + i < data.length; i++) {
      const x = i / rate
      data[i + j] += fn(x, x / duration)
    }
  }
  const tau = Math.PI * 2
  if (horn) {
    for (const [delay, gain] of [
      [0, 0.098],
      [0.064, 0.017],
      [0.136, 0.008],
    ]) {
      let a = 0,
        b = 0
      const lo = high ? 367 : 421,
        hi = high ? 548 : 264
      mix(delay, high ? 0.186 : 0.315, (x, u) => {
        const envelope =
          Math.min(1, x / 0.016) * Math.min(1, 4 * (1 - u)) * (0.89 + 0.11 * Math.sin(u * 5.7))
        const f =
          (lo + (hi - lo) * (1 - (1 - u) ** 3)) *
          (1 + 0.042 * Math.sin(tau * u) + 0.017 * Math.sin(44 * x))
        a += (tau * f) / rate
        b += (tau * (f * 1.492 + 4.3)) / rate
        return (
          gain *
          envelope *
          (0.71 * Math.sin(a) +
            0.36 * Math.sin(a * 2 + 0.52) +
            0.27 * Math.sin(a * 3) +
            0.21 * Math.sin(b) +
            0.13 * Math.sin(b * 2) +
            0.057 * noise())
        )
      })
    }
  } else if (name === 'cheer') {
    for (const [at, hz] of [
      [0, 392],
      [0.093, 523.25],
      [0.207, 659.25],
      [0.349, 783.99],
    ]) {
      mix(at, 0.58, (x, u) => {
        const note = tau * hz * x
        const fade = Math.min(1, x / 0.009) * (1 - u) ** 3.5
        return (
          fade *
          (0.051 * Math.sin(note) + 0.015 * Math.sin(2.01 * note) + 0.027 * Math.sin(note / 2))
        )
      })
    }
    mix(
      0.34,
      0.41,
      (x, u) => 0.064 * Math.sin(tau * x * (135 - 40 * u)) * Math.sin(Math.PI * u) ** 3,
    )
  } else {
    let a = 0,
      b = 0
    mix(0, 0.24, (x, u) => {
      const n = noise()
      a += 0.041 * (n - a)
      b += 0.38 * (n - b)
      return (b - a) * Math.sin(Math.PI * u) ** 2 * 0.043
    })
    for (let i = 0; i < 125; i++) {
      const d = 0.015 + Math.abs(noise()) * 0.018,
        pitch = 4000 + 1800 * noise()
      const at = 0.71 * Math.abs(noise()) ** 1.7
      mix(
        at,
        d,
        (x, u) => 0.006 * Math.sin(Math.PI * u) ** 2 * (Math.sin(pitch * x) * 0.34 + noise()),
      )
    }
  }
  return data
}
