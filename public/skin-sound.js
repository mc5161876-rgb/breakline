import { assetUrl } from './asset-url.js'
import { paintFor, animatedFinishes as ids } from './wardrobe.js'
import { lowerMs, drawTiming } from './draw-timing.js'
import { dt } from './arena.js'
import { reloadActionTicks } from './duel.js'

// Original isolated effects from the second preview mix. No room, backing
// track, weapon report or mechanical contacts baked into these mono stems.
// Each finish occupies the same six sections in this 24 kHz PCM bank.
const hz = 24000
const sections = {
  draw: 730,
  shot: 380,
  alternate: 380,
  release: 550,
  seat: 660,
  inspect: 1920,
}
let bank
async function load() {
  const response = await fetch(assetUrl('./skin-foley.wav'))
  if (!response.ok) return false
  const bytes = await response.arrayBuffer()
  const header = new DataView(bytes)
  const stride = (Object.values(sections).reduce((a, b) => a + b) * hz) / 1000
  if (
    bytes.byteLength !== 44 + stride * ids.length * 2 ||
    header.getUint32(0) !== 0x52494646 ||
    header.getUint32(8) !== 0x57415645 ||
    header.getUint16(20, true) !== 1 ||
    header.getUint16(22, true) !== 1 ||
    header.getUint32(24, true) !== hz ||
    header.getUint16(34, true) !== 16 ||
    header.getUint32(36) !== 0x64617461
  )
    return false
  let start = 44
  bank = new Map(
    ids.map((id) => {
      const cues = {}
      for (const [key, ms] of Object.entries(sections)) {
        const size = (ms * hz) / 1000
        cues[key] = new Int16Array(bytes, start, size)
        start += 2 * size
      }
      return [id, cues]
    }),
  )
  return true
}
export const skinReady =
  typeof window === 'undefined' ? Promise.resolve(false) : load().catch(() => false)

// Mixing before the source preserves seeking, rate, suppression, occlusion,
// spatial bearing and all the existing interruption and preview controls.
// Cache just one finish per dry take, releasing it with the original buffer.
const mixed = new WeakMap()
export function skinClip(context, dry, wardrobe, name, style, suppressed, variation, empty) {
  if (!bank || !wardrobe) return dry
  const shot = name === 'shot',
    reload = name === 'reload',
    draw = name === 'draw'
  if (
    !shot &&
    !reload &&
    !draw &&
    !['inspectGun', 'inspectHandgun', 'inspectTempest'].includes(name)
  )
    return dry
  const cues = bank.get(paintFor(wardrobe, style))
  if (!cues) return dry
  const saved = mixed.get(dry)
  if (saved?.cues === cues) return saved.clip
  const rate = dry.sampleRate,
    original = dry.getChannelData(0)
  const clip = context.createBuffer(1, original.length, rate)
  const samples = clip.getChannelData(0)
  samples.set(original)
  function add(data, start, gain) {
    const first = Math.round(rate * start)
    const count = Math.min(samples.length - first, Math.floor(((data.length - 1) * rate) / hz))
    for (let i = 0; i < count; i++) {
      const t = (i * hz) / rate,
        index = Math.floor(t)
      const value = data[index] + (data[index + 1] - data[index]) * (t - index)
      samples[first + i] += ((gain * value) / 32768) * Math.min(1, (count - i) / (rate * 0.014))
    }
  }
  if (shot) {
    // Keep the weapon's own report and quiet variant, matching its impact
    // level rather than turning a suppressed pistol into a loud rifle.
    const n = Math.min(samples.length, Math.round(rate * 0.1))
    let energy = 0
    for (let i = 0; i < n; i++) energy += samples[i] ** 2
    for (let i = 0; i < samples.length; i++) samples[i] *= 0.83
    add(
      variation % 2 ? cues.alternate : cues.shot,
      0,
      Math.min(suppressed ? 0.42 : 1, Math.sqrt(energy / n) * 4.3),
    )
  } else if (draw) {
    add(cues.draw, (lowerMs + drawTiming[style][0]) / 1000, 0.83)
  } else if (reload) {
    const base = Math.max(0, samples.length / rate - (empty ? reloadActionTicks(style) * dt : 0))
    if (style === 'Spas' || style === 'Lever') add(cues.seat, base * 0.65, 0.55)
    else {
      add(cues.release, base * (style === 'Ember' ? 0.36 : 0.3), 0.68)
      add(cues.seat, base * (style === 'Ember' ? 0.71 : 0.68), 0.75)
    }
  } else add(cues.inspect, 0.29, 0.72)
  mixed.set(dry, { cues, clip })
  return clip
}
