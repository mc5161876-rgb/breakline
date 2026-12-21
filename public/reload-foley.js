import { dt } from './arena.js'
import { assetUrl } from './asset-url.js'
import { drawTiming } from './draw-timing.js'
import { duelDefaults, reloadActionTicks, reloadTicks, reloadOverlap, reloadSpeed } from './duel.js'

// Trimmed CC0 recordings in reload-foley.wav, in sample order. See THIRD-PARTY-NOTICES.
const hz = 44100
const lengths = {
  'ak-in': 18522,
  'ak-out': 15435,
  cloth: 20198,
  'pistol-back': 15435,
  'pistol-in': 16714,
  'pistol-out': 15391,
  'pistol-release': 9482,
  'rifle-back': 13671,
  'rifle-in': 18478,
  'rifle-out': 17375,
  'rifle-release': 18963,
  'shotgun-back': 14464,
  'shotgun-release': 17111,
  slap: 11554,
}
let bank
async function load() {
  const response = await fetch(assetUrl('./reload-foley.wav'))
  const bytes = await response.arrayBuffer()
  const header = new DataView(bytes)
  if (
    !response.ok ||
    bytes.byteLength !== 44 + 2 * Object.values(lengths).reduce((sum, n) => sum + n) ||
    header.getUint32(0) !== 0x52494646 ||
    header.getUint32(8) !== 0x57415645 ||
    header.getUint16(20, true) !== 1 ||
    header.getUint16(22, true) !== 1 ||
    header.getUint32(24, true) !== hz ||
    header.getUint16(34, true) !== 16 ||
    header.getUint32(36) !== 0x64617461
  )
    return false
  const recordings = {}
  let offset = 44
  for (const [name, length] of Object.entries(lengths)) {
    const raw = new Int16Array(bytes, offset, length)
    offset += length * 2
    let peak = 0
    for (let i = 1; i < length; i++) if (Math.abs(raw[i]) > Math.abs(raw[peak])) peak = i
    if (Math.abs(raw[peak]) < 1000) return false
    recordings[name] = { raw, peak }
  }
  bank = recordings
  return true
}
export const reloadReady =
  typeof window === 'undefined' ? Promise.resolve(false) : load().catch(() => false)
export const hasReloadFoley = () => !!bank

// Magazine take, playback pitch and empty-only mechanism. Play a mono mix
// through the same listener-relative spatial and room graph as gunfire.
const profiles = {
  Lever: [null, 1.11],
  Belt: ['ak', 0.8, 'rifle'],
  Ember: ['ak', 0.91, 'rifle'],
  Delta: ['rifle', 1, 'rifle'],
  Swift: ['pistol', 1.07, 'rifle'],
  Surge: ['rifle', 1.09, 'pistol'],
  Ridge: ['rifle', 0.88, 'shotgun'],
  Quarry: ['ak', 0.81, 'rifle'],
  Cove: ['pistol', 1.02],
  Deagle: ['pistol', 0.83],
  Tempest: ['rifle', 0.94, 'pistol'],
  Spas: [null, 0.98, 'shotgun'],
}
const shifts = [1, 0.96, 1.06, 0.94, 1.04, 0.99, 1.08, 0.95]
export function reloadClip(context, id, total, empty, shell) {
  const [mag, pitch, action] = profiles[id]
  const ticks = total || reloadTicks(duelDefaults, id, empty)
  const base = (ticks - (empty ? reloadActionTicks(id) : 0)) * dt * 1000
  const mix = new Float32Array(Math.round(hz * ticks * dt))
  // Anchor the recorded impact (not the file start) to the hand's contact.
  // Host reload speed moves the beats without repitching the recordings.
  function cue(name, ms, gain, speed = pitch) {
    const { raw, peak } = bank[name]
    const start = Math.round((ms * hz) / 1000 - peak / speed)
    let bass = 0,
      dc = 0
    for (let i = 0; i * speed < raw.length - 1; i++) {
      const at = i * speed,
        index = Math.floor(at),
        f = at - index
      const v = (raw[index] * (1 - f) + raw[index + 1] * f) / 32768
      dc += 0.006 * (v - dc)
      bass += 0.046 * (v - dc - bass)
      const t = start + i
      if (t >= 0 && t < mix.length) mix[t] += gain * (v - dc + 0.49 * bass)
    }
  }
  if (id === 'Spas' || id === 'Lever') {
    const t = (id === 'Lever' ? 0.72 : 0.65) * base,
      speed = (shifts[shell] ?? 1) * (id === 'Lever' ? 1.21 : 1)
    cue('cloth', t - 263, 0.085, 1.26 / speed)
    cue(shell % 3 === 1 ? 'pistol-out' : 'pistol-in', t, 0.64, speed)
    cue('slap', t + 18, 0.22, 0.9 * speed)
  } else {
    const ak = id === 'Ember',
      belt = id === 'Belt',
      out = base * (ak ? 0.36 : belt ? 0.29 : 0.3),
      seat = base * (ak ? 0.71 : 0.68)
    cue('cloth', base * 0.045, 0.16, 1.03 * pitch)
    if (belt) {
      cue('rifle-release', base * 0.08, 0.45, 1.13)
      cue('slap', base * 0.18, 0.32, 0.76)
    }
    cue(mag + '-out', out, 0.72)
    if (ak) {
      cue('slap', out - 9, 0.58, 0.8)
      cue('pistol-out', out + 156, 0.23, 1.24)
    } else if (mag !== 'pistol') cue('pistol-out', out - 69, 0.22, 1.12 * pitch)
    cue('cloth', base * 0.49, 0.13, 0.84 * pitch)
    cue(mag + '-in', seat, 0.92)
    cue('slap', seat + 6, 0.3, 0.73 * pitch)
    if (belt) {
      cue('pistol-in', base * 0.74, 0.4, 1.12)
      cue('slap', base * 0.89, 0.78, 0.79)
      cue('rifle-release', base * 0.89 + 12, 0.36, 0.95)
    } else if (action) cue('slap', base * (ak ? 0.79 : 0.78), 0.39, 1.11 * pitch)
    else if (empty) cue('pistol-release', base * 0.78, 0.94)
  }
  if (empty && action) {
    const start = base - reloadOverlap(id)
    const [meet, seat] = drawTiming[id].map((ms) => start + ms / reloadSpeed)
    cue('cloth', meet - 132, 0.14, 1.19 * pitch)
    cue(action + '-back', meet + 44, action === 'rifle' ? 0.85 : 0.64)
    cue(action + '-release', seat, 0.84)
    if (id === 'Ember' || id === 'Quarry') cue('shotgun-back', meet + 65, 0.25, 0.89 * pitch)
    if (id === 'Tempest') cue('rifle-release', seat + 28, 0.35, 0.82)
  }
  // The main graph supplies the limiter and room reflections. Fade cut
  // boundaries for short custom timers and leave headroom under the shot.
  const clip = context.createBuffer(1, mix.length, hz)
  const samples = clip.getChannelData(0)
  for (let i = 0; i < mix.length; i++)
    samples[i] = 0.48 * mix[i] * Math.min(1, i / 180, (mix.length - 1 - i) / 240)
  return clip
}
