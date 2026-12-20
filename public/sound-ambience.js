import { assetUrl } from './asset-url.js'
import { rigPhrases } from './sound-rig.js'

// A shared stereo noise bed, shaped differently by each place. Slow
// independent swells run past the loop boundary without a repeating beat.
// Each band holds frequency, resonance, level, swell rate and depth.
const bands = {
  // Deep water against the pilings and a lighter wash of sea spray.
  oilrig: [
    [118, 0.73, 0.0093, 0.077, 0.61],
    [424, 0.78, 0.0031, 0.139, 0.72],
    [1895, 1.07, 0.0027, 0.118, 0.85],
  ],
  noel: [
    [190, 1.2, 0.018, 0.075, 0.52],
    [648, 3.6, 0.013, 0.145, 0.39],
    [2206, 1.86, 0.005, 0.2, 0.31],
  ],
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
  const response = await fetch(assetUrl('./ambience-' + map + '.m4a'))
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
  if (space === 'freighter' || space === 'oilrig' || space === 'solstice') return 'spillway'
  if (space === 'breakwater' || space === 'machinery') return 'spillway'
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
  if (map === 'oilrig') source.playbackRate.value = 0.817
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
  // A slow, uneven pump motor and the whine through the surrounding steel.
  oilrig: [
    [45.58, 0.00112, 0.0721, 0.24],
    [91.66, 0.00093, 0.0833, 0.23],
    [137.05, 0.00042, 0.179, 0.35],
    [225.92, 0.00024, 0.069, 0.44],
  ],
  // Same shafts as the promenade with the wash lost through the hull.
  machinery: [
    [48.6, 0.0036, 0.093, 0.23],
    [97.4, 0.003, 0.059, 0.34],
    [144.9, 0.0018, 0.147, 0.41],
    [194.7, 0.00082, 0.23, 0.56],
  ],
  ship: [
    [48.6, 0.00153, 0.093, 0.23],
    [97.4, 0.00104, 0.059, 0.34],
    [144.9, 0.00062, 0.147, 0.41],
  ],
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

// Render a handful of isolated phrases into a single bounded stereo buffer.
// Detuning, formants and the reflections are calculated once, so neither live
// play nor an offline replay needs timers, feedback nodes or an audio worklet.
function* details(context, map) {
  const rate = 12000,
    duration = 29
  const clip = context.createBuffer(2, rate * duration, rate)
  const left = clip.getChannelData(0),
    right = clip.getChannelData(1)
  const { sin, exp, PI } = Math,
    tau = 2 * PI
  let state = 10753
  const noise = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2147483648 - 1

  // Smooth closed envelopes keep the attacks distinct from gameplay cues.
  function phrase(start, seconds, hz, bend, level, kind) {
    const offset = Math.round(start * rate),
      n = Math.round(seconds * rate)
    let phase = 0,
      air = 0,
      body = 0,
      rasp = 0
    for (let j = 0; j < n; j++) {
      const t = j / rate,
        u = j / n
      const env = sin(PI * u) ** 2
      const white = noise()
      air += 0.58 * (white - air)
      body += 0.19 * (white - body)
      rasp += 0.085 * (white - rasp)
      const hiss = air - body
      const glide = sin(PI * u) - 0.74 * u
      phase += (tau / rate) * (hz + bend * glide + 0.003 * hz * sin(30 * t + 0.63 * sin(5 * t)))
      let sample
      if (kind === 'bell') {
        // Staggered partials of a struck bell. The high overtones decay first.
        const strike = (1 - exp(-t * 38)) * exp(-2.61 * t) * (1 - u)
        sample =
          strike *
          (sin(phase) + 0.47 * sin(2.013 * phase) + 0.33 * exp(-3 * t) * sin(3.936 * phase))
      } else if (kind === 'metal') {
        const drag = 0.64 + 0.22 * sin(13 * t) + 0.12 * sin(39 * t) + 0.18 * rasp
        sample =
          env *
          drag *
          (sin(phase) + 0.49 * sin(1.483 * phase) + 0.24 * sin(2.735 * phase) + 1.76 * hiss)
      } else if (kind === 'breath') {
        sample = env * (1.9 * (body - rasp) + 1.36 * hiss) * (0.82 + 0.14 * sin(t * 8))
      } else {
        // An open vowel fading to a closed hum through the door.
        sample =
          env *
          (sin(phase) +
            (0.54 - 0.31 * u) * sin(phase * 2) +
            0.31 * env * sin(phase * 3) +
            0.15 * hiss)
      }
      left[(offset + j) % clip.length] += level * sample
    }
  }

  if (map === 'noel') {
    for (const [at, hz] of [
      [1.42, 784],
      [2.14, 1174.66],
      [2.38, 987.76],
      [9.83, 659.25],
      [10.12, 987.76],
      [17.18, 1174.66],
      [18.04, 784],
      [23.1, 987.76],
      [23.39, 1318.51],
      [24.42, 1174.66],
    ]) {
      phrase(at, 2.48, hz, 0, 0.0045, 'bell')
      yield
    }
  } else {
    const house = map === 'hollow'
    for (const [at, hz, seconds] of [
      [0.24, 174, 5.87],
      [9.51, 147, 6.26],
      [21.44, 165, 5.57],
    ]) {
      const pitch = house ? hz : hz * 0.753
      const level = house ? 0.00368 : 0.00294
      phrase(at, seconds, pitch, house ? 17 : -9, level, 'voice')
      yield
      phrase(at + 0.37, seconds * 0.91, pitch * 1.017, house ? 11 : -6, level * 0.61, 'voice')
      yield
      phrase(at + 1.1, seconds * 0.87, pitch * 1.502, -6, level * 0.42, 'voice')
      yield
    }
    for (const at of [4.76, 13.95, 18.66, 26.41]) {
      phrase(at, 2.4 + noise() * 0.61, 0, 0, house ? 0.0058 : 0.0066, 'breath')
      yield
    }
    for (const [at, hz, seconds] of [
      [1.9, 753, 2.63],
      [7.05, 489, 2.41],
      [15.7, 933, 3.21],
      [23.1, 542, 2.15],
    ]) {
      phrase(at, seconds, hz, -hz * 0.19, house ? 0.00116 : 0.00365, 'metal')
      yield
    }
  }
  // Slightly unequal delays smear each sound into its surroundings. Wrap
  // reflections across the seam, and retain a centred dry signal for mono.
  const room = map === 'hollow' ? 1.34 : map === 'blackout' ? 0.89 : 1.53
  const n = clip.length
  for (let i = 0; i < n; i++) right[i] = left[i]
  for (const [ch, dt] of [
    [left, 0],
    [right, 53],
  ]) {
    for (const [delay, gain] of [
      [697, 0.24],
      [1229, 0.17],
      [2029, 0.136],
      [3767, 0.083],
      [5521, 0.041],
    ]) {
      const lag = Math.round((delay + dt) * room)
      let filtered = 0
      for (let i = 0; i < n; i++) {
        filtered += 0.48 * (ch[i < lag ? i + n - lag : i - lag] - filtered)
        ch[i] += filtered * gain
      }
      yield
    }
  }
  return clip
}

export function ambience(context, mix) {
  let clip, playing, lastDetail
  // A single ~2.8MB detail layer is reusable across rounds. Slice initial live
  // synthesis into short tasks. A mute or a map change cancels pending work.
  function accents(active) {
    const { space: map, nodes, fade } = active
    const rig = map === 'oilrig'
    const offset = rig ? cursor : 0
    const work = rig ? rigPhrases(context) : details(context, map)
    function render() {
      if (playing !== active || context.state === 'closed') return
      if (lastDetail?.map !== map) {
        const end = performance.now() + 3
        let step
        do {
          step = work.next()
          if (step.done) break
        } while (context.startRendering || performance.now() < end)
        if (!step.done) {
          setTimeout(render, 0)
          return
        }
        lastDetail = { map, buffer: step.value }
      }
      const source = context.createBufferSource()
      source.buffer = lastDetail.buffer
      source.loop = true
      if (rig) source.playbackRate.value = 0.981 + 0.034 * offset
      const gain = context.createGain()
      gain.gain.value = 0
      gain.gain.setTargetAtTime(1, context.currentTime, 0.12)
      source.connect(gain).connect(fade)
      nodes.add(source)
      source.start(
        0,
        (context.currentTime + offset * source.buffer.duration) % source.buffer.duration,
      )
    }
    render()
  }
  // Advance the start point even if a round restarts quickly. This clock
  // is independent of the contact shuffle and the gameplay random source.
  let cursor = (performance.now() / 61000) % 1
  return (space) => {
    if (playing?.space === space) return
    const map = ambienceSource(space)
    const now = context.currentTime
    const covered = space === 'gallery' || space === 'arcade' || space === 'underpass'
    const level = space === 'machinery' ? 0.55 : covered ? 0.4 : space === 'oilrig' ? 0.73 : 1
    // Sharing a recording does not imply sharing an acoustic environment.
    // Leaving the rig must retire its birds and motors, even for another ship.
    const profile =
      space === 'solstice' || space === 'freighter'
        ? 'ship'
        : space === 'oilrig' || space === 'machinery'
          ? space
          : map
    if (playing && playing.map === map && playing.profile === profile) {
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
    const active = (playing = { space, map, nodes, fade, profile })
    if (Object.hasOwn(resonances, profile)) roomTones(context, profile, fade, nodes)
    if (profile === 'oilrig') wind(context, (clip ??= air(context)), profile, fade, nodes)
    if (profile === 'oilrig' || map === 'hollow' || map === 'blackout' || map === 'noel')
      accents(active)
    const ready = cached?.map === map && cached.recording
    const windNodes = new Set()
    let fallback
    if (!ready) {
      clip ??= air(context)
      fallback = context.createGain()
      fallback.connect(fade)
      const noise = wind(context, clip, map, fallback, windNodes)
      for (const node of windNodes) nodes.add(node)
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
        // Retire the temporary wind layer, keeping the ship engines audible.
        for (const node of windNodes) {
          node.addEventListener('ended', () => nodes.delete(node), { once: true })
          node.stop(at + 2.5)
        }
        windNodes.clear()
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
