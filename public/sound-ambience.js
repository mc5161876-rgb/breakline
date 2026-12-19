// A shared stereo noise bed, shaped differently by each place. Slow
// independent swells run past the loop boundary without a repeating beat.
// Each band holds frequency, resonance, level, swell rate and depth.
const bands = {
  // Air in the flues and the narrow whine of a loose window seal.
  hollow: [
    [122, 0.91, 0.023, 0.095, 0.41],
    [374, 8.7, 0.014, 0.064, 0.78],
    [784, 26, 0.011, 0.108, 0.92],
    [2260, 3.2, 0.003, 0.29, 0.32],
  ],
  // A quiet ventilation motor with a pair of upper harmonics.
  blackout: [
    [120, 4.1, 0.029, 0.08, 0.24],
    [239, 8.2, 0.014, 0.149, 0.4],
    [601, 18, 0.008, 0.093, 0.32],
    [3180, 1.3, 0.0023, 0.19, 0.24],
  ],
  spillway: [
    [185, 0.86, 0.021, 0.127, 0.61], // distant surf
    [1250, 0.86, 0.006, 0.143, 0.86],
    [3370, 1.6, 0.0028, 0.238, 0.63],
  ],
  mercato: [
    [466, 1.55, 0.016, 0.219, 0.29], // breeze in the awnings
    [1850, 1.21, 0.006, 0.348, 0.41],
    [3760, 5.2, 0.005, 0.493, 0.43],
  ],
  highline: [
    [175, 0.74, 0.025, 0.104, 0.49], // wind over the pass
    [682, 4.6, 0.015, 0.167, 0.63],
    [1390, 12, 0.011, 0.086, 0.73],
  ],
}

function air(context) {
  const clip = context.createBuffer(2, 92741, 16000)
  const left = clip.getChannelData(0),
    right = clip.getChannelData(1)
  let seed = 672184
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  for (let i = 0; i < clip.length; i++) {
    const common = 0.68 * noise()
    left[i] = common + 0.49 * noise()
    right[i] = common + 0.49 * noise()
  }
  return clip
}

// The AAC master is about -17 dB RMS. Leave even a quiet Shift contact
// clearly ahead of it. Mercato's covered arcade attenuates the whole bed.
const gains = { spillway: 0.0178, mercato: 0.0153, highline: 0.0165 }
let cached

async function decode(map) {
  const response = await fetch('./ambience-' + map + '.m4a')
  if (!response.ok) throw Error('No recording')
  // Decode at the asset rate. Keep only the current map (~14 MB of PCM)
  // instead of resampling three recordings to the output device's rate.
  const decoder = new OfflineAudioContext(2, 1, 24000)
  const clip = await decoder.decodeAudioData(await response.arrayBuffer())
  if (clip.numberOfChannels !== 2 || clip.duration < 60 || clip.duration > 90)
    throw Error('Invalid ambience')
  // Equal-power overlap on the decoded samples avoids codec priming and
  // padding. The sample after loopEnd-1 now lives exactly at loopStart.
  const start = Math.round(clip.sampleRate * 0.5)
  const blend = Math.round(clip.sampleRate * 6)
  const end = clip.length - start - blend
  const left = clip.getChannelData(0),
    right = clip.getChannelData(1)
  const angle = Math.PI / (2 * (blend - 1))
  const c = Math.cos(angle),
    s = Math.sin(angle)
  let a = 1,
    b = 0
  for (let i = 0; i < blend; i++) {
    left[start + i] = a * left[end + i] + b * left[start + i]
    right[start + i] = a * right[end + i] + b * right[start + i]
    const next = a * c - b * s
    b = a * s + b * c
    a = next
  }
  return { clip, start: start / clip.sampleRate, end: end / clip.sampleRate }
}

// Optional. A missing asset or unsupported local codec leaves the generated
// layer audible. No requests are made from a lobby or a silent game.
// Share the coastal and mountain recordings. Reflections use the actual arena.
function ambienceSource(space) {
  if (space === 'vault') return 'highline'
  if (space === 'ridgeline') return 'highline'
  if (space === 'canopy') return 'mercato'
  if (space === 'flare' || space === 'gallery') return 'highline'
  if (space === 'summit' || space === 'underpass') return 'highline'
  if (space === 'breakwater') return 'spillway'
  return space === 'arcade' ? 'mercato' : space
}

export function prepareAmbience(space) {
  const map = ambienceSource(space)
  if (!Object.hasOwn(gains, map) || !globalThis.OfflineAudioContext) return Promise.resolve(null)
  if (cached?.map !== map) {
    const entry = { map }
    cached = entry
    entry.pending = decode(map)
      .then((result) => (entry.recording = result))
      .catch(() => null)
  }
  return cached.pending
}

function wind(context, clip, map, trim, nodes) {
  const source = context.createBufferSource()
  source.buffer = clip
  source.loop = true
  nodes.add(source)
  for (const [center, q, level, speed, depth] of bands[map]) {
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = center
    filter.Q.value = q
    const gain = context.createGain()
    gain.gain.value = level
    source.connect(filter).connect(gain).connect(trim)
    const wave = context.createOscillator()
    const amount = context.createGain()
    wave.frequency.value = speed
    amount.gain.value = depth * level
    wave.connect(amount).connect(gain.gain)
    if (q > 3) {
      const drift = context.createGain()
      drift.gain.value = 85
      wave.connect(drift).connect(filter.detune)
    }
    wave.start()
    nodes.add(wave)
  }

  source.start(0, context.currentTime % clip.duration)
  return source
}

// Close pitches beat against each other, with independent slow swells.
// No directional cues or transients that could be mistaken for a player.
const resonances = {
  // Old organ pipes and a thin harmonic drifting in from the gallery.
  hollow: [
    [97.9, 0.00136, 0.059, 0.46],
    [98.23, 0.00086, 0.097, 0.71],
    [146.7, 0.00082, 0.113, 0.8],
    [392.7, 0.00033, 0.083, 0.99],
    [414.9, 0.00022, 0.052, 0.98],
  ],
  // Motor hum bleeding through the walls and a distant monitor tone.
  blackout: [
    [60, 0.00125, 0.055, 0.32],
    [119.71, 0.0011, 0.122, 0.49],
    [120.32, 0.00076, 0.073, 0.67],
    [241, 0.00038, 0.131, 0.64],
    [716, 0.00023, 0.081, 0.99],
  ],
}

function roomTones(context, map, output, nodes) {
  for (const [hz, level, rate, depth] of resonances[map]) {
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.frequency.value = hz
    volume.gain.value = level
    tone.connect(volume).connect(output)
    const wave = context.createOscillator()
    const amount = context.createGain()
    wave.frequency.value = rate
    amount.gain.value = level * depth
    wave.connect(amount).connect(volume.gain)
    for (const source of [tone, wave]) {
      nodes.add(source)
      source.start()
    }
  }
}

export function ambience(context, mix) {
  let clip, playing
  // Advance the start point even if a round restarts quickly. This clock
  // is independent of the contact shuffle and the gameplay random source.
  let cursor = (performance.now() / 61000) % 1
  return (space) => {
    if (playing?.space === space) return
    const map = ambienceSource(space)
    const now = context.currentTime
    const level = space === 'gallery' || space === 'arcade' || space === 'underpass' ? 0.4 : 1
    if (playing && playing.map === map) {
      playing.space = space
      playing.fade.gain.setTargetAtTime(level, now, 0.16)
      return
    }
    if (playing) {
      const { fade, nodes } = playing
      fade.gain.setTargetAtTime(0, now, 0.042)
      for (const node of nodes) node.stop(now + 0.27)
      playing = null
    }
    if (!Object.hasOwn(bands, map) || !context.createOscillator) return

    const fade = context.createGain()
    fade.gain.value = 0
    fade.gain.setTargetAtTime(level, now, 0.37)
    fade.connect(mix)
    const nodes = new Set()
    const active = (playing = { space, map, nodes, fade })
    if (Object.hasOwn(resonances, map)) roomTones(context, map, fade, nodes)
    const ready = cached?.map === map && cached.recording
    let fallback
    if (!ready) {
      clip ??= air(context)
      fallback = context.createGain()
      fallback.connect(fade)
      const noise = wind(context, clip, map, fallback, nodes)
      noise.onended = () => {
        fallback.disconnect()
        if (!active.field) fade.disconnect()
      }
    }

    function start(recording) {
      // Focus, mute or a map change may have intervened during the fetch.
      if (!recording || playing !== active || context.state === 'closed') return
      const { clip, start, end } = recording
      const field = context.createBufferSource()
      const trim = context.createGain()
      field.buffer = clip
      field.loop = true
      field.loopStart = start
      field.loopEnd = end
      field.connect(trim).connect(fade)
      const at = context.currentTime
      if (fallback) {
        trim.gain.value = 0
        trim.gain.setTargetAtTime(gains[map], at, 0.19)
        fallback.gain.setTargetAtTime(0, at, 0.38)
        // Leave no oscillators running once the field recording takes over.
        for (const node of nodes) {
          node.addEventListener('ended', () => nodes.delete(node), { once: true })
          node.stop(at + 2.5)
        }
      } else trim.gain.value = gains[map]
      nodes.add(field)
      active.field = field
      field.onended = () => fade.disconnect()
      cursor = (cursor + 0.38196601125) % 1
      field.playbackRate.value = 0.991 + 0.018 * cursor
      field.start(0, start + (end - start) * cursor)
    }
    // Replays use the loaded map when available. Never mutate an offline
    // rendering graph asynchronously or hold up a round to wait for a file.
    if (ready) start(ready)
    else if (!context.startRendering) prepareAmbience(map).then(start)
  }
}
