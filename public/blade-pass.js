import { assetUrl } from './asset-url.js'
// CC0 recordings by Joseph Sardin, trimmed and levelled for Breakline.
// A take is centred on its loudest gust or a single link contact. That
// makes pitch changes independent of the time the edge reaches the target.
import { strikeTick } from './duel.js'
import { dt } from './arena.js'

const rate = 24000,
  size = 9600,
  count = 16
let samples
export function decodePasses(bytes) {
  const h = new DataView(bytes)
  if (
    bytes.byteLength !== 44 + 2 * size * count ||
    h.getUint32(0) !== 0x52494646 ||
    h.getUint32(8) !== 0x57415645 ||
    h.getUint16(20, true) !== 1 ||
    h.getUint16(22, true) !== 1 ||
    h.getUint32(24, true) !== rate ||
    h.getUint16(34, true) !== 16 ||
    h.getUint32(36) !== 0x64617461
  )
    throw Error('Invalid blade audio')
  const pcm = new Int16Array(bytes, 44)
  for (let i = 0; i < count; i++) {
    let power = 0
    for (let j = i * size; j < (i + 1) * size; j++) power += pcm[j] * pcm[j]
    if (power < size * 250 ** 2 || pcm[i * size] || pcm[(i + 1) * size - 1])
      throw Error('Incomplete blade audio')
  }
  return pcm
}
export const passesReady =
  typeof window === 'undefined'
    ? Promise.resolve(false)
    : fetch(assetUrl('./blade-passes.wav'))
        .then((r) => r.arrayBuffer())
        .then((bytes) => {
          samples = decodePasses(bytes)
          return true
        })
        .catch(() => false)
export const hasPasses = () => !!samples

// The final two cells are separate squeezes of a rubber bulb horn.
// Trim the quiet lead so that the attack lands on the visible compression.
export function recordedHonk(hz, high, bank = samples) {
  if (!bank) return
  const offset = (high ? 14 : 15) * size
  const step = ((high ? 1.05 : 0.83) * rate) / hz
  const out = new Float32Array(Math.ceil((size - 1320) / step))
  for (let i = 0; i < out.length; i++) {
    const pos = 1320 + i * step
    const k = Math.floor(pos)
    if (k >= size - 1) break
    const x = bank[offset + k] + (pos - k) * (bank[offset + k + 1] - bank[offset + k])
    out[i] =
      ((x * 0.171) / 32768) * Math.min(1, i / (hz * 0.004), (out.length - i - 1) / (hz * 0.008))
  }
  return out
}

export function bladePass(hz, style, variation = 0, draw = false, source = samples) {
  let seed = 11437 + variation * 918713 + (style?.charCodeAt(0) || 0)
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const blade = style || 'Knife'
  const heavy = ['Machete', 'Crescent', 'Sabre'].includes(blade)
  const speeds = {
    Knife: 0.96,
    Karambit: 1.12,
    Orbit: 1.07,
    Talon: 1.02,
    Butterfly: 1.18,
    Switchclaw: 1.04,
    Machete: 0.82,
    Crescent: 0.73,
    Sabre: 0.87,
    Undertow: 0.93,
    Shear: 0.98,
  }
  const paired = blade === 'Undertow'
  const cut = draw ? 0.115 : strikeTick * dt
  const out = new Float32Array(Math.ceil(hz * (draw ? 0.35 : cut + (paired ? 0.382 : 0.31))))
  const speed = (0.965 + 0.07 * rand()) * (speeds[blade] ?? 1)
  const take = [0, 3, 1, 2, 0, 1, 3, 2][variation % 8]
  function sample(id, at, ratio, amount, reverse = false) {
    if (!source) return
    const step = (rate * ratio) / hz
    const start = Math.max(0, Math.ceil(at * hz - size / 2 / step))
    const base = id * size
    for (let i = start; i < out.length; i++) {
      const pos = (i - at * hz) * step * (reverse ? -1 : 1) + size / 2
      const j = Math.floor(pos)
      if (j < 0 || j >= size - 1) continue
      out[i] +=
        (amount * (source[base + j] + (pos - j) * (source[base + j + 1] - source[base + j]))) /
        32768
    }
  }
  // A broad pressure swell followed by a falling, narrower strip of air.
  // Vary the filter and speed, not the location of the pressure maximum.
  function air(offset, before, after, volume, low, high) {
    let a = 0,
      b = 0,
      body = 0
    const scale = (2 * Math.PI) / hz
    for (let i = 0; i < out.length; i++) {
      const t = i / hz - cut - offset
      const p = t / (t < 0 ? before : after)
      if (Math.abs(p) >= 1) continue
      const q = 1 - p * p
      const bend = (1 - p * 0.43) * speed
      const x = 2 * rand() - 1
      a += (x - a) * Math.min(0.89, high * bend * scale)
      b += (x - b) * Math.min(0.89, low * bend * scale)
      body += (a - b - body) * Math.min(0.88, high * 1.4 * bend * scale)
      out[i] += body * q * q * volume * Math.sqrt(hz / 48000)
    }
  }

  // Layer a low gust, the pass by the ear and the wake leaving the far
  // edge. A resonant band of moving air drops in pitch across the cut.
  // Drive each band with new turbulence, never a pitched oscillator.
  function wind(start, crest, end, from, to, q, amount, bend = 0) {
    const i0 = Math.max(0, Math.floor(hz * (cut + start)))
    const i1 = Math.min(out.length, Math.ceil(hz * (cut + end)))
    const k = 1 / q,
      rate = Math.PI / hz
    let low = 0,
      band = 0
    for (let i = i0; i < i1; i++) {
      const x = i / hz - cut
      const u = (x - crest) / (x < crest ? start - crest : end - crest)
      const e = 1 - u * u * (3 - 2 * u)
      const t = 0.5 + 0.5 * Math.tanh((x - crest) * 10 + bend)
      const f = Math.min(hz * 0.42, speed * (from + (to - from) * t))
      const g = Math.tan(rate * f),
        a = 1 / (1 + g * (g + k))
      const y = 2 * rand() - 1 - low
      const mid = (band + g * y) * a
      const bass = low + g * mid
      band = 2 * mid - band
      low = 2 * bass - low
      out[i] += e * amount * mid * Math.sqrt(hz / f)
    }
  }
  if (draw) {
    air(-0.028, 0.083, 0.128, 0.078, 300, 1800)
    sample((take + 2) % 4, cut, 1.4 * speed, 0.062)
    sample(6 + take, 0.171, 0.72 + rand() * 0.31, 0.026)
  } else {
    const bladeSize = heavy ? 1.11 : paired ? 1.06 : 1
    const inward = variation % 2 === 0
    const boost = (source ? 1 : 1.12) * (inward ? 1 : 0.94)
    const airGain = boost * (heavy ? 1.08 : paired ? 1.03 : 1)
    const curve = ['Orbit', 'Karambit', 'Switchclaw', 'Talon'].includes(blade)
    const long = blade === 'Sabre'
    const crest = curve ? -0.027 : long ? 0.018 : heavy ? 0.009 : -0.006
    const wide = (paired ? 1.16 : long ? 1.18 : curve ? 0.83 : bladeSize) * (inward ? 1 : 0.932)
    wind(
      -0.235 * bladeSize,
      crest,
      0.221 * bladeSize,
      inward ? 404 : 467,
      137,
      1.63,
      0.0134 * airGain,
      -0.12,
    )
    wind(-0.205 * wide, -0.002, 0.225 * wide, inward ? 935 : 1213, 228, 2.36, 0.016 * airGain, 0.18)
    wind(-0.127, 0.014, 0.158, 1560, 389, 0.97, 0.008 * boost)
    wind(-0.121, 0.045, 0.285, 3080, 980, 0.58, 0.009 * boost, 0.17)
    // Blend actual passes with the air, leaving room for the impact sound.
    sample(take, cut - 0.006 + 0.008 * rand(), speed * 0.69, heavy ? 0.078 : 0.057)
    sample((take + 1) % 4, cut + 0.025, speed * 0.89, 0.036)
    if (long) {
      wind(-0.063, 0.085, 0.298, 2540, 978, 1.67, 0.011)
      sample(5, cut + 0.091, 0.49, 0.045)
    }
    if (blade === 'Butterfly' || blade === 'Switchclaw') {
      sample(6 + take, cut - 0.151, 1.09, 0.016)
      sample(6 + ((take + 1) % 4), cut + 0.178, 0.91, 0.014)
    }
    if (blade === 'Shear') {
      // Only the cutting hand passes the listener. A short, silvery
      // air band follows the centre of that same crossing.
      wind(-0.152, 0.023, 0.235, 1890, 440, 1.27, 0.009)
    }
    if (blade === 'Crescent') wind(-0.262, 0.043, 0.292, 243, 89, 1.63, 0.013)
    if (blade === 'Orbit') wind(-0.171, -0.104, 0.12, 1920, 815, 1.18, 0.013)
    if (blade === 'Talon') wind(-0.101, 0.049, 0.232, 1850, 332, 1.54, 0.014)
    if (blade === 'Karambit') wind(-0.204, -0.07, 0.106, 1167, 327, 1.86, 0.012)
    if (blade === 'Machete') sample(4, cut + 0.082, 0.52, 0.044)
  }
  if (paired) {
    // Let the chain pay out and settle without implying another cut.
    // Swell into the crossing, leave space for impact, catch further out.
    const amount = draw ? 0.37 : 0.24
    sample(6 + take, cut - 0.142, 0.73 + 0.13 * rand(), 0.054 * amount)
    sample(6 + ((take + 1) % 4), cut - 0.101, 1.03, 0.051 * amount)
    sample(6 + ((take + 2) % 4), draw ? 0.199 : 0.554, 0.83, 0.068 * amount)
    sample(6 + ((take + 3) % 4), draw ? 0.255 : 0.6, 1.14, 0.042 * amount)
    if (!draw) {
      sample(10 + take, cut - 0.096, 0.93 + 0.12 * rand(), 0.027, true)
      sample(12 + (take % 2), cut + 0.034, 0.96 + 0.16 * rand(), 0.041)
      sample(10 + ((take + 1) % 2), cut + 0.126, 1.27, 0.022)
      wind(-0.162, 0.014, 0.277, 1680, 421, 1.42, 0.012)
    }
  }
  // Tame outlier transients without flattening consecutive cuts into the
  // same sound. A short final fade also handles a slow downward pitch.
  const ceiling = draw ? 0.126 : 0.226
  for (let i = 0; i < out.length; i++) {
    const fade = Math.min(1, i / (0.011 * hz), (out.length - 1 - i) / (0.016 * hz))
    // Emphasize the edge passing the ear without a click at impact.
    const u = (i / hz - cut) / 0.042
    const gain = draw ? 0.82 : 0.506 + 0.148 / (1 + u * u)
    out[i] = ceiling * Math.tanh((out[i] * gain) / ceiling) * fade
  }
  return out
}

export function swingStyle(p, appearance) {
  return p.karambit ? (appearance?.ring ?? 'Karambit') : (appearance?.blade ?? 'Knife')
}

// Keep the sound within the listener's near field. Only a modest stereo
// movement is needed to read which hand led the cut over headphones.
export function panBlade(param, style, reverse, begin, speed = 1, offset = 0) {
  if (!param.linearRampToValueAtTime) return
  const paired = style === 'Shear' || style === 'Undertow'
  const extent = (reverse ? -1 : 1) * (paired ? 0.39 : style === 'Sabre' ? 0.37 : 0.32)
  const strike = strikeTick * dt
  // A paused Locker preview can resume anywhere in a stroke. Start at
  // that exact bearing and scale the rest of the curve to its play rate.
  let time = 0,
    value = 0,
    initialized = false
  function pan(t, target) {
    const at = strike + t
    if (at > offset) {
      if (!initialized) {
        const u = (offset - time) / (at - time)
        param.setValueAtTime(extent * (value + (target - value) * u), begin)
        initialized = true
      }
      param.linearRampToValueAtTime(extent * target, begin + (at - offset) / speed)
    }
    time = at
    value = target
  }
  pan(-0.139, 1)
  pan(0, 0)
  pan(0.13, -1)
  pan(0.297, 0)
}
