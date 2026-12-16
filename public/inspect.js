// Local, cosmetic motion. Keys specify the projected ring pivot, glove Euler
// orientation, unwrapped prop turn and amount to lower the off hand.
// A fast lead, slower wrist turn, long change of light, then a lower exit.
const keys = [
  // ms    x      y       z    pitch yaw   roll    turns   tuck
  [0, 0.62, -1.43, -4.54, 0.57, 0.02, 1.93, 0, 0],
  [81, 0.72, -1.54, -4.86, 0.56, 0.05, 2.04, 0, 0.07],
  [187, 0.78, -0.61, -5.93, 0.82, 0.15, 1.69, 0.11, 0.65],
  [274, 0.75, -0.02, -6.05, 0.99, 0.15, 1.19, 0.44, 0.93],
  [366, 1.11, 0.17, -5.87, 0.85, 0.28, 0.58, 0.81, 1],
  [472, 1.52, 0.14, -4.97, 0.57, 0.41, -0.33, 1, 1],
  [653, 1.65, 0.23, -3.78, 0.37, 0.51, -0.86, 1, 1],
  [862, 1.59, 0.15, -3.91, 0.41, 0.45, -0.79, 1, 1],
  [1640, 1.55, 0.12, -3.84, 0.46, 0.3, -0.77, 1, 1],
  [2510, 1.57, 0.19, -3.7, 0.31, 0.54, -0.9, 1, 1],
  [3210, 1.65, 0.19, -3.76, 0.35, 0.6, -0.88, 1, 1],
  [3680, 1.62, 0.13, -3.84, 0.42, 0.5, -0.82, 1, 1],
  [3840, 1.7, 0.07, -3.99, 0.41, 0.51, -0.9, 1, 1],
  [4035, 1.27, 0.22, -5.65, 0.69, 0.3, -0.06, 1.06, 0.93],
  [4160, 0.86, 0.07, -6.21, 0.91, 0.13, 0.91, 1.43, 0.68],
  [4275, 0.56, -0.25, -6.23, 0.88, 0.01, 1.68, 1.86, 0.31],
  [4380, 0.55, -1.08, -5.27, 0.61, -0.05, 1.97, 2, 0.04],
  [4500, 0.66, -1.51, -4.51, 0.53, 0.03, 1.89, 2, 0],
  [4670, 0.62, -1.43, -4.54, 0.57, 0.02, 1.93, 2, 0],
]
export const curvedMs = keys.at(-1)[0]
// Use shape-preserving cubic tangents. Hold a zero velocity at local extrema,
// without stopping at every intermediate key or overshooting a screen edge.
const speed = keys.map((key, i) =>
  key.map((v, j) => {
    const a = keys[i - 1],
      b = keys[i + 1]
    if (!a || !b) return 0
    const l = (v - a[j]) / (key[0] - a[0]),
      r = (b[j] - v) / (b[0] - key[0])
    return l * r > 0 ? (2 * l * r) / (l + r) : 0
  }),
)
const fade = (ms, t) => {
  const u = Math.min(1, Math.max(0, t / ms))
  return u * u * (3 - 2 * u)
}
export function curvedStudy() {
  let start = -Infinity,
    blend,
    stop,
    turns = 0
  const pose = [...keys[0]]
  function sample(now) {
    const t = now - start
    if (t >= curvedMs || t < 0) return keys[0]
    let i = 0
    while (keys[i + 1][0] < t) i++
    const a = keys[i],
      b = keys[i + 1],
      d = b[0] - a[0],
      u = (t - a[0]) / d
    const v = u * u * (3 - 2 * u),
      m = u * (1 - u) * (1 - u) * d,
      n = u * u * (u - 1) * d
    for (let j = 1; j < a.length; j++) {
      const dest =
        a[j] + (b[j] - a[j]) * v + m * speed[i][j] + n * speed[i + 1][j] + (j === 7 ? turns : 0)
      if (blend && t < 194) {
        // Preserve the lifted pivot through the short arc to the next take.
        const wait = j === 2 ? 95 : 0
        pose[j] = blend[j] + (dest - blend[j]) * fade(194 - wait, t - wait)
      } else pose[j] = dest
    }
    return pose
  }
  return {
    clear() {
      start = -Infinity
      blend = stop = null
      turns = 0
    },
    inspect(now) {
      blend = now - start < curvedMs ? [...sample(now)] : null
      turns = blend ? Math.round(blend[7]) : 0
      stop = null
      start = now
    },
    interrupt(now) {
      if (!stop && now - start < curvedMs) {
        stop = { time: now, source: [...sample(now)] }
        start = -Infinity
      }
    },
    at(now) {
      if (!stop) return sample(now)
      const age = now - stop.time
      if (age >= 212) return keys[0]
      for (let j = 1; j < pose.length; j++) {
        const dest = j === 7 ? Math.round(stop.source[7]) : keys[0][j]
        const wait = j === 2 ? 85 : 0
        pose[j] = stop.source[j] + (dest - stop.source[j]) * fade(212 - wait, age - wait)
      }
      return pose
    },
  }
}
