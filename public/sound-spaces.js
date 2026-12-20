// Early returns in milliseconds, followed by a diffuse stereo decay.
// The covered passage in Mercato rings differently from the open square.
const spaces = {
  oilrig: { taps: [14, 26, 67, 88], gain: 0.18, decay: 0.46, color: 3310, wash: 0.21 },
  machinery: { taps: [8, 14, 26, 43], gain: 0.21, decay: 0.47, color: 3650, wash: 0.26 },
  solstice: { taps: [21, 36, 76, 116], gain: 0.13, decay: 0.35, color: 2540, wash: 0.14 },
  freighter: { taps: [25, 44, 78, 106], gain: 0.18, decay: 0.61, color: 3060, wash: 0.22 },
  noel: { taps: [42, 72, 105, 162], gain: 0.12, decay: 0.44, color: 1870, wash: 0.15 },
  ridgeline: { taps: [58, 98, 145, 206], gain: 0.11, decay: 0.46, color: 2110, wash: 0.14 },
  hollow: { taps: [12, 24, 39, 67], gain: 0.17, decay: 0.53, color: 2130, wash: 0.21 },
  blackout: { taps: [16, 31, 49, 92], gain: 0.21, decay: 0.81, color: 3230, wash: 0.36 },
  vault: { taps: [17, 39, 62, 85], gain: 0.21, decay: 0.67, color: 3100, wash: 0.31 },
  canopy: { taps: [25, 52, 77, 104], gain: 0.15, decay: 0.56, color: 2610, wash: 0.23 },
  flare: { taps: [32, 67, 101, 158], gain: 0.16, decay: 0.54, color: 2750, wash: 0.22 },
  gallery: { taps: [9, 20, 26, 48], gain: 0.21, decay: 0.58, color: 3470, wash: 0.31 },
  spillway: { taps: [32, 54, 84, 115], gain: 0.16, decay: 0.48, color: 3100, wash: 0.24 },
  mercato: { taps: [18, 29, 43, 67], gain: 0.19, decay: 0.57, color: 3900, wash: 0.29 },
  arcade: { taps: [9, 16, 25, 34], gain: 0.23, decay: 0.71, color: 3250, wash: 0.39 },
  summit: { taps: [68, 121, 204, 275], gain: 0.13, decay: 0.88, color: 2100, wash: 0.18 },
  underpass: { taps: [11, 18, 31, 53], gain: 0.2, decay: 0.53, color: 3680, wash: 0.28 },
  breakwater: { taps: [41, 73, 127, 193], gain: 0.15, decay: 0.61, color: 2900, wash: 0.22 },
  highline: { taps: [79, 119, 184, 249], gain: 0.14, decay: 0.82, color: 1920, wash: 0.19 },
}

function response(ctx, space) {
  const { taps, gain, decay, color, wash } = spaces[space]
  const rate = ctx.sampleRate
  const start = Math.round(taps[1] * 0.001 * rate)
  const ir = ctx.createBuffer(2, start + Math.ceil(rate * decay), rate)
  const fall = Math.exp(-6.91 / (rate * decay))
  const air = 1 - Math.exp((-2 * Math.PI * color) / rate)
  const bass = 1 - Math.exp((-2 * Math.PI * 155) / rate)
  let seed = color
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let side = 0; side < 2; side++) {
    const data = ir.getChannelData(side)
    for (let i = 0; i < taps.length; i++) {
      const close = i % 2 === side
      const ms = taps[i] + (close ? 0 : 2.5 + random() * 4)
      data[Math.round(ms * 0.001 * rate)] = gain * (close ? 1 : 0.72) * 0.83 ** i
    }
    // Constant decay energy across sample rates. Independent noise in each
    // ear spreads the tail without smearing the direct sound's position.
    let level = wash * Math.sqrt(3 * (1 - fall * fall))
    let smooth = 0,
      low = 0
    for (let i = 0; i < data.length; i++) {
      if (i >= start) {
        data[i] += level * (random() * 2 - 1)
        level *= fall
      }
      smooth += air * (data[i] - smooth)
      low += bass * (smooth - low)
      data[i] = smooth - low
    }
  }
  return ir
}

// One shared return per acoustic space, created only when a cue uses it.
// Everything routes through the same limiter and master volume as the dry path.
export function reflections(context, mix) {
  const rooms = new Map()
  function prepare(space) {
    if (!Object.hasOwn(spaces, space) || !context.createConvolver) return
    if (!rooms.has(space)) {
      const room = context.createConvolver()
      room.normalize = false
      room.buffer = response(context, space)
      room.connect(mix)
      rooms.set(space, room)
    }
    return rooms.get(space)
  }
  function send(signal, space, amount) {
    const room = prepare(space)
    if (!room || !amount) return
    const wet = context.createGain()
    wet.gain.value = amount
    signal.connect(wet).connect(room)
  }
  return { prepare, send }
}
