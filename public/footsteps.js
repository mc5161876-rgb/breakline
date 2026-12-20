import { assetUrl } from './asset-url.js'
// Boot, floor, cloth and surface recordings. The entire CC0 library is one
// local PCM file. Rebuilding and source details are in art/foley/.
import { lengths, rate, size, sha256 } from './footstep-bank.js'

let bank
function split(bytes) {
  const header = new DataView(bytes)
  const count = Object.values(lengths).reduce((a, b) => a + b, 0)
  if (
    bytes.byteLength !== 44 + count * size * 2 ||
    header.getUint32(0) !== 0x52494646 ||
    header.getUint32(8) !== 0x57415645 ||
    header.getUint16(20, true) !== 1 ||
    header.getUint16(22, true) !== 1 ||
    header.getUint32(24, true) !== rate ||
    header.getUint16(34, true) !== 16 ||
    header.getUint32(36) !== 0x64617461
  )
    throw Error('Unexpected contact audio')
  const pcm = new Int16Array(bytes, 44)
  let start = 0
  const result = {}
  for (const [id, n] of Object.entries(lengths)) {
    result[id] = Array.from({ length: n }, () => {
      const samples = pcm.subarray(start, start + size)
      // On LAN browsers without Web Crypto, still reject silent blocks and
      // clipped edges. No individual contact should disappear or click.
      let energy = 0
      for (let j = 0; j < size; j++) energy += samples[j] * samples[j]
      if (samples[0] || samples[size - 1] || energy < size * 400 ** 2)
        throw Error('Damaged contact audio')
      start += size
      return samples
    })
  }
  return result
}
// Fetch in parallel with the map. Starting or joining a match never waits for
// this asset. A missing file leaves the offline procedural fallback available.
export const footstepsReady =
  typeof window === 'undefined'
    ? Promise.resolve(false)
    : fetch(assetUrl('./footsteps.wav'))
        .then((r) => r.arrayBuffer())
        .then(async (bytes) => {
          if (globalThis.crypto?.subtle) {
            const digest = await crypto.subtle.digest('SHA-256', bytes)
            const code = Array.from(new Uint8Array(digest), (v) =>
              v.toString(16).padStart(2, '0'),
            ).join('')
            if (code !== sha256) throw Error('Contact audio and mix versions differ')
          }
          bank = split(bytes)
          return true
        })
        .catch(() => false)

export function footsteps(random = Math.random) {
  const decks = new Map()
  const between = (a, b) => a + (b - a) * random()
  // Shuffle each family independently. Keep recently heard takes out of
  // the first draws of a new bag, including a bag boundary during a landing.
  function next(id) {
    let deck = decks.get(id)
    if (!deck) {
      deck = { bag: [], recent: [] }
      decks.set(id, deck)
    }
    if (!deck.bag.length) deck.bag = bank[id].slice()
    const { bag, recent } = deck
    let i = Math.floor(random() * bag.length)
    for (let j = 0; j < bag.length && recent.includes(bag[i]); j++) i = (i + 1) % bag.length
    const [sample] = bag.splice(i, 1)
    recent.push(sample)
    // Keep at least two candidates when a small accent bag turns over.
    // Excluding four out of five would lock every later bag to the first order.
    if (recent.length > Math.min(4, lengths[id] - 2)) recent.shift()
    return sample
  }
  // Mix one mono voice per physical contact. The existing room reflections,
  // listener pan and distance filtering apply once to the complete sound.
  return (ctx, action, material = 'concrete', foot, speed, impact, support) => {
    if (!bank) return null
    const landing = action === 'land',
      walk = action === 'walk',
      push = action === 'jump'
    const running = !walk && !push
    const strike = action.startsWith('impact-')
    const length = Math.round(rate * (strike ? 0.32 : landing ? 0.45 : push ? 0.34 : 0.37))
    const clip = ctx.createBuffer(1, length, rate)
    const out = clip.getChannelData(0)
    const side = foot === undefined ? 0 : foot % 2 ? -1 : 1
    const pace = Math.min(
      1.25,
      Math.max(0.45, (speed ?? (walk ? 2.52 : 5.6)) / (walk ? 2.52 : 5.6)),
    )
    const tone =
      between(0.965, 1.035) *
      (1 + 0.014 * side) *
      (1 + 0.06 * (pace - 1)) *
      (landing ? 0.91 : push ? 1.08 : walk ? 0.974 : 1)
    function layer(id, weight, at, ratio = 1) {
      const src = next(id)
      const pitch = tone * ratio * between(0.98, 1.02)
      const gain = (weight * between(0.92, 1.08)) / 32768
      let t = 0
      for (let i = Math.round(at * 0.001 * rate); i < length && t < size - 1; i++, t += pitch) {
        const k = t | 0
        out[i] += (src[k] + (t - k) * (src[k + 1] - src[k])) * gain
      }
    }
    function finish(target) {
      let energy = 0,
        peak = 0
      for (let i = 0; i < length; i++) {
        const fade = Math.min(1, i / 36, (length - 1 - i) / (rate * 0.033))
        const x = (out[i] *= fade)
        energy += x * x
        peak = Math.max(peak, Math.abs(x))
      }
      const factor = Math.min(
        0.73 / Math.max(peak, 0.01),
        target / Math.sqrt(Math.max(1e-10, energy / rate)),
      )
      for (let i = 0; i < length; i++) out[i] *= factor
      out[0] = out[length - 1] = 0
      return clip
    }
    if (strike) {
      // Let the initial game action clear, then hear the struck object and
      // its smaller pieces. Every voice is one spatially placed mono clip.
      const at = between(13, 21)
      switch (action) {
        case 'impact-stone':
          layer('stoneBody', 1, at, between(0.71, 0.93))
          layer('stoneGrit', between(0.5, 0.73), at + between(13, 28), between(0.77, 1.05))
          layer('stoneGrit', 0.24, at + between(43, 68), between(0.69, 0.91))
          break
        case 'impact-tile':
          layer('stoneBody', 0.65, at, 1.26)
          layer('stoneGrit', 0.87, at + between(3, 7), 1.08)
          layer('rattle', 0.18, at + between(19, 28), 1.27)
          break
        case 'impact-gravel':
          layer('stoneBody', 0.64, at, 1.07)
          layer('gravel', 0.71, at + between(4, 9), 1.18)
          layer('stoneGrit', 0.81, at + between(29, 47), 0.99)
          return finish(between(0.0205, 0.0235))
        case 'impact-snow':
          layer('snow', 1, at, 1.35)
          layer('snow', 0.38, at + between(9, 19), 1.17)
          layer('stoneBody', 0.24, at, 0.63)
          return finish(between(0.014, 0.016))
        case 'impact-wood':
          layer('woodBody', 1, at, between(1.04, 1.26))
          layer('woodCrack', between(0.74, 1.03), at + between(3, 12), between(0.92, 1.16))
          layer('plank', 0.31, at + between(21, 39), between(0.82, 1.12))
          break
        case 'impact-steel':
          layer('metalPlate', 0.9, at, between(1.09, 1.3))
          layer('metalRing', 0.76, at + between(4, 11), between(0.76, 1.09))
          layer('rattle', between(0.28, 0.41), at + between(13, 29), between(0.92, 1.16))
          layer('plate', 0.31, at + between(21, 33), between(0.74, 0.88))
          break
        default:
          return null
      }
      return finish(between(0.0255, 0.0295))
    }
    const heel = between(0, 6)
    const toe = heel + (running ? between(5, 16) : between(14, 37))
    const hard = material === 'concrete' || material === 'tile'
    const soft = material === 'snow' || material === 'gravel'
    // The slow double contact, planted running foot and weight of a two-foot
    // landing each have a different envelope, even on the same surface.
    if (running)
      layer('stride', material === 'tile' ? 0.45 : hard ? 0.79 : soft ? 0.56 : 0.55, heel)
    if (!soft) layer('sole', push ? 0.44 : walk ? 0.28 : 0.18, toe, walk ? 0.94 : 1.02)
    function surface(at, amount) {
      const w = walk ? 0.96 : 1
      switch (material) {
        case 'metal':
          if (support === 'rail') {
            // A solid narrow rail has a sharper, shorter strike. Keep some
            // stones under a boot that straddles the edge of the rail.
            layer('steel', 0.93 * amount, at, 1.17 * w)
            layer('plate', between(0.18, 0.28) * amount, at + between(3, 8), between(1.02, 1.21))
            layer('gravel', 0.27 * amount, at + between(4, 15), w)
            break
          }
          if (support === 'grate') {
            // Looser inset sections move against their frames.
            layer('grate', 0.82 * amount, at, 1.09 * w)
            layer(
              'grid',
              between(0.93, 1.14) * amount,
              at + between(4, 10),
              between(0.94, 1.09) * w,
            )
            layer('rattle', between(0.11, 0.19) * amount, at + between(19, 33), between(0.69, 0.94))
            break
          }
          layer('steel', 0.94 * amount, at, 0.97 * w)
          layer('grate', 0.5 * amount, at + between(3, 15), 1.02 * w)
          layer('grid', between(0.43, 0.64) * amount, at + between(5, 11), between(0.87, 0.98) * w)
          // The heavier plate and its fixings respond a few milliseconds apart.
          layer('plate', between(0.16, 0.24) * amount, at + between(12, 23), between(0.59, 0.79))
          if (random() < 0.52)
            layer(
              'rattle',
              between(0.032, 0.068) * amount,
              at + between(31, 57),
              between(0.57, 0.78),
            )
          break
        case 'tile':
          layer('tile', amount, at, 1.155 * w)
          if (!running) layer('stride', 0.28 * amount, at + between(7, 16), 1.09)
          break
        case 'wood':
          if (support === 'sleeper') {
            // Ballast damps the return from a tie. A hollow cargo crate
            // has a longer, lower plank response.
            layer('wood', 0.79 * amount, at, 1.05 * w)
            layer('woodBody', 0.41 * amount, at + between(4, 9), 1.06 * w)
            layer('boards', (running ? 0.58 : 0.34) * amount, at + between(3, 12), 1.04 * w)
            layer('plank', between(0.45, 0.63) * amount, at + between(5, 11), between(0.91, 1.1))
            layer('gravel', 0.24 * amount, at + between(8, 17), 0.89)
            break
          }
          layer('wood', 0.9 * amount, at, 0.91 * w)
          // Let the side of the crate answer the sole with a short, hollow knock.
          layer(
            'woodBody',
            between(0.46, 0.63) * amount,
            at + between(6, 11),
            between(0.84, 1.02) * w,
          )
          layer('boards', (running ? 0.88 : 0.46) * amount, at + between(2, 16), 1.06 * w)
          layer('plank', between(0.58, 0.83) * amount, at + between(14, 22), between(0.72, 0.91))
          // Let a much softer, lower plank answer the weight in the heel.
          // This sits under the tread instead of adding a second strike.
          layer('plank', between(0.15, 0.26) * amount, at + between(33, 49), between(0.42, 0.57))
          break
        case 'snow':
          layer('snow', amount, at, running ? 1.0 : 0.91)
          if (!running) layer('stride', 0.46 * amount, at, 0.95)
          break
        case 'gravel':
          layer('gravel', 0.68 * amount, at, running ? 1.13 : 0.98)
          layer('boot', 0.59 * amount, at + between(5, 14), 0.96)
          break
        default:
          layer('boot', amount, at, w)
      }
    }
    surface(heel, push ? 0.88 : 1)
    if (landing) surface(heel + between(32, 66), 0.72)
    layer(
      'cloth',
      push ? 0.46 : landing ? 0.33 : walk ? 0.115 : 0.162,
      between(5, 32),
      running ? 1.17 : 0.99,
    )
    const depth = landing ? Math.min(1.19, Math.max(0.61, (impact ?? 6) * 0.115 + 0.31)) : 1
    const power = (landing ? 0.027 : push ? 0.0136 : walk ? 0.00555 : 0.0153) * depth
    const pressure = between(0.946, 1.054) * (1 + 0.019 * side) * (1 + (pace - 1) * 0.115)
    const trim =
      material === 'gravel' ? 0.83 : material === 'snow' ? 0.81 : material === 'metal' ? 1.05 : 1
    return finish(power * pressure * trim)
  }
}

// Quiet voices use just the leading texture of the same CC0 props. These
// windows read the bank directly so they never draw from a movement or
// impact shuffle. Each profile specifies return time (ms), pitch and level.
const propVoices = {
  Swift: [17, 1.08, 0.0026],
  Surge: [14, 1.02, 0.0032],
  Cove: [34, 0.96, 0.0029],
  Ember: [28, 0.88, 0.0039],
  Delta: [24, 1.06, 0.0034],
  Ridge: [43, 0.93, 0.0047],
  Quarry: [53, 0.83, 0.005],
}
// Trim each take to its first useful snap. Two recordings have a soft
// lead-in before the strongest crack, over 60 ms after the file starts.
const snapStart = [4, 10, 3, 76, 67]

export const recordingsAvailable = () => !!bank

function propMixer(samples, sampleRate, level, random) {
  // Work directly at the mixer's rate, with short fades to avoid splices.
  // Match each window's energy and limit its peak before summing it.
  const ms = sampleRate / 1000
  const part = new Float32Array(Math.ceil(ms * 65))
  return function blend(src, offset, at, duration, speed, highpass, weight, ceiling) {
    const start = Math.round(ms * at)
    const count = Math.min(Math.round(ms * duration), samples.length - start)
    const delta = (rate / sampleRate) * speed * (0.95 + random() * 0.1)
    const filter = 1 - Math.exp((-2 * Math.PI * highpass) / sampleRate)
    const rise = ms * Math.min(1.3, duration * 0.07)
    let t = (offset * rate) / 1000,
      low = 0,
      power = 0,
      peak = 0
    for (let i = 0; i < count; i++, t += delta) {
      const j = t | 0
      const x = src[j] + (t - j) * (src[j + 1] - src[j])
      low += filter * (x - low)
      const fade = Math.min(1, i / rise, (count - 1 - i) / (count * 0.43))
      const v = (part[i] = (x - low) * fade * fade * (3 - 2 * fade))
      power += v * v
      peak = Math.max(peak, Math.abs(v))
    }
    if (!power) return
    const gain = Math.min(ceiling / peak, (level * weight) / Math.sqrt(power / sampleRate))
    for (let i = 0; i < count; i++) samples[start + i] += part[i] * gain
  }
}

// Reuse short sections of the local prop recordings, independent of the
// footstep shuffle. The procedural layers remain audible without the bank.
export function mixSpasDetail(samples, sampleRate, cue, take) {
  if (!bank) return
  const blend = propMixer(samples, sampleRate, 0.01, () => (take + 1) / 7)
  const prop = (name, offset = 0) => bank[name][(take + offset) % bank[name].length]
  if (cue === 'cycle') {
    blend(prop('cloth'), 80, 1, 65, 1.2, 330, 0.42, 0.062)
    blend(prop('plate'), 0, 91, 56, 1.11, 250, 0.61, 0.12)
    blend(prop('rattle'), 0, 114, 44, 1.31, 815, 0.34, 0.071)
    blend(prop('cloth', 4), 76, 206, 65, 1.14, 420, 0.33, 0.053)
    blend(prop('metalPlate', 1), 0, 297, 61, 0.91, 285, 0.65, 0.13)
    blend(prop('metalRing'), 0, 303, 65, 1.23, 815, 0.22, 0.046)
  } else if (cue === 'reload') {
    blend(prop('cloth', 2), 82, 0, 65, 1.28, 290, 0.3, 0.045)
    blend(prop('woodBody'), 0, 25, 52, 1.3, 320, 0.33, 0.072)
    blend(prop('rattle', 2), 0, 98, 37, 1.46, 580, 0.39, 0.087)
  } else {
    const snap = (take * 2) % snapStart.length
    blend(bank.woodCrack[snap], snapStart[snap], 6, 37, 0.78, 175, 1.32, 0.145)
    blend(prop('metalPlate'), 0, 29, 55, 0.86, 390, 0.62, 0.091)
  }
}

export function mixQuietDetail(samples, sampleRate, style, variation) {
  if (!bank) return
  const [tap, pitch, level] = propVoices[style]
  const id = style.charCodeAt(1) + variation
  let seed = id * 921617 + tap
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const blend = propMixer(samples, sampleRate, level, random)
  const snap = (2 * id) % bank.woodCrack.length
  const tick = tap * (0.91 + random() * 0.18)
  blend(
    bank.woodCrack[snap],
    snapStart[snap],
    5.7 + 2.6 * random(),
    22,
    0.84 * pitch,
    490,
    0.78,
    0.08,
  )
  blend(
    bank.metalPlate[id % bank.metalPlate.length],
    0,
    tick - 2,
    18,
    1.14 * pitch,
    610,
    0.36,
    0.048,
  )
  blend(
    bank.rattle[(id * 3) % bank.rattle.length],
    0,
    tick + 3 + random() * 3,
    8,
    pitch,
    830,
    0.15,
    0.021,
  )
  blend(
    bank.cloth[id % bank.cloth.length],
    69 + random() * 29,
    8 + 4 * random(),
    65,
    1.12 * pitch,
    520,
    0.49,
    0.032,
  )
}
