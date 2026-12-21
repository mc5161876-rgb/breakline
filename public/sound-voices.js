// Original synthesizer for Breakline. The transient, body, afterbeat and
// dissipating texture have separate envelopes to keep fast runs intelligible.
const palette = {
  // All frequencies in Hz, times in seconds. Energy is per isolated game cue.
  Lever: { body: 142, edge: 3890, length: 0.49, grit: 0.98, energy: 0.074 },
  Belt: { body: 104, edge: 2060, length: 0.294, grit: 0.91, energy: 0.06 },
  Swift: { body: 205, edge: 2750, length: 0.19, grit: 0.64, energy: 0.044 },
  Surge: { body: 165, edge: 3810, length: 0.242, grit: 0.93, energy: 0.054 },
  Spas: { body: 96, edge: 2520, length: 0.591, grit: 1, energy: 0.086 },
  Tempest: { body: 157, edge: 3320, length: 0.226, grit: 0.82, energy: 0.051 },
  Deagle: { body: 108, edge: 3060, length: 0.462, grit: 0.94, energy: 0.071 },
  Cove: { body: 254, edge: 2310, length: 0.235, grit: 0.54, energy: 0.049 },
  Ember: { body: 126, edge: 1880, length: 0.376, grit: 0.9, energy: 0.066 },
  Delta: { body: 176, edge: 4590, length: 0.31, grit: 0.73, energy: 0.058 },
  Ridge: { body: 121, edge: 3650, length: 0.586, grit: 1, energy: 0.082 },
  Quarry: { body: 88, edge: 1570, length: 0.742, grit: 0.8, energy: 0.087 },
}
export const voiceFor = (style) => (Object.hasOwn(palette, style) ? style : 'Delta')

// Quiet palette. Each voice has a different pressure envelope, edge texture,
// accent rhythm and release. Width, span and return times are in seconds.
const quietPalette = {
  Swift: { width: 0.0071, edge: 2830, span: 0.106, returnAt: 0.017 },
  Surge: { width: 0.0098, edge: 3520, span: 0.131, returnAt: 0.014 },
  Cove: { width: 0.0063, edge: 2040, span: 0.153, returnAt: 0.034 },
  Ember: { width: 0.0133, edge: 1710, span: 0.184, returnAt: 0.028 },
  Delta: { width: 0.0088, edge: 4100, span: 0.157, returnAt: 0.024 },
  Ridge: { width: 0.0148, edge: 3020, span: 0.219, returnAt: 0.043 },
  Quarry: { width: 0.0185, edge: 1320, span: 0.264, returnAt: 0.053 },
}

function quietVoice(samples, rate, style, grain, random) {
  const voice = quietPalette[style]
  const vary = () => 0.91 + 0.18 * random()
  const width = voice.width * vary()
  const low = 1.3 / width
  const edge = voice.edge * vary()
  const tap = voice.returnAt * vary()
  const span = voice.span * vary()

  // One asymmetric push and release, with zero net area. No oscillator,
  // pitch ramp or retriggered cycle. Scatter the smaller edges around it.
  function pressure(at, seconds, weight) {
    const start = Math.round(at * rate)
    const count = Math.round(seconds * rate)
    for (let i = 1; i < count; i++) {
      const u = i / count
      const v = 1 - u
      samples[start + i] += weight * 20 * u * v * v * v * (1 - 3 * u)
    }
  }

  pressure(0, (0.0006 + 2.47 / edge) * vary(), 0.27)
  pressure(0.0003 + random() * 0.0016, width, 0.56 * vary())
  pressure(0.002 + random() * 0.002, width * 0.46, -0.29 * vary())
  // Short grains with uneven gaps give each attack a different texture.
  grain(0, 0.009, edge * 1.4, 0.77, 0.25, 0.00016)
  grain(0.0006, 0.022, edge * 0.57, 1.19, 0.22, 0.00031)
  let at = 0
  for (let i = 0; i < 5; i++) {
    at += 0.0005 + random() * 0.002
    grain(at, 0.003 * vary(), edge * (0.84 + 1.22 * random()), 1.05, 0.2 - i * 0.025, 0.00009)
  }

  // Broad low and mid bands keep the body audible on small speakers.
  grain(0.001, span * 0.36, low * 3.1, 0.9, 0.22, 0.001)
  grain(0.0023, span * 0.58, low * 1.24, 0.97, 0.22, 0.002)
  grain(0.006, span * 0.42, low * 5.9, 0.8, 0.092, 0.0028)

  // A different afterbeat for each voice. All are brief, non-periodic
  // contacts. Longer styles leave a little more room around the return.
  switch (style) {
    case 'Swift':
      grain(tap, 0.032, 1810, 1.4, 0.145)
      grain(tap + 0.005, 0.014, 4310, 1.16, 0.089)
      break
    case 'Surge':
      grain(tap, 0.042, 796, 1.4, 0.2)
      grain(tap + 0.001, 0.02, 3480, 1.3, 0.205)
      grain(tap + 0.014, 0.031, 1790, 1.35, 0.105)
      break
    case 'Cove':
      grain(0.006, 0.037, 744, 1.55, 0.11)
      grain(tap, 0.046, 1170, 1.65, 0.17)
      grain(tap + 0.002, 0.014, 2870, 1.22, 0.108)
      break
    case 'Ember':
      grain(0.005, 0.074, 367, 1.28, 0.177)
      grain(tap, 0.063, 493, 1.42, 0.175)
      grain(tap + 0.004, 0.023, 2130, 1.26, 0.075)
      break
    case 'Delta':
      grain(0.004, 0.041, 1390, 1.43, 0.134)
      grain(tap, 0.035, 2460, 1.52, 0.165)
      grain(tap + 0.008, 0.046, 840, 1.2, 0.123)
      break
    case 'Ridge':
      grain(0.002, 0.056, 1150, 1.2, 0.18)
      grain(0.009, 0.123, 147, 0.94, 0.13, 0.003)
      grain(tap, 0.067, 1780, 1.38, 0.142)
      grain(tap + 0.014, 0.073, 563, 1.04, 0.113)
      break
    case 'Quarry':
      grain(0.005, 0.086, 354, 1.17, 0.175)
      grain(0.013, 0.156, 112, 1.08, 0.167, 0.005)
      grain(tap, 0.091, 435, 1.18, 0.154)
      grain(tap + 0.002, 0.031, 1620, 1.19, 0.097)
      break
  }

  // Let the air disperse without baking a specific room into the cue.
  grain(0.005, span * 0.54, edge * 0.81, 0.63, 0.045, 0.005)
  grain(tap * 0.74, span * 0.89, low * 4.2, 0.74, 0.063, 0.012)
  grain(tap, span * 0.87, low * 1.84, 0.92, 0.057, 0.017)

  // Roll off high-frequency hiss before levelling so that short grains
  // keep a similar tone on 44.1, 48 and 96 kHz devices.
  const alpha = 1 - Math.exp((-2 * Math.PI * (6250 + edge * 0.88)) / rate)
  let first = 0,
    second = 0
  for (let i = 0; i < samples.length; i++) {
    first += alpha * (samples[i] - first)
    second += alpha * (first - second)
    samples[i] = second
  }
}

// The fore-end and individual loads are separate from the report. A shot
// followed by a weapon switch must not leave a rack baked into its tail.
const pump = { body: 368, edge: 3720, length: 0.414, energy: 0.019 }
const insert = { body: 493, edge: 2860, length: 0.209, energy: 0.011 }

export function synthesize(rate, style, soft = false, variation = 0, cue = 'shot') {
  style = voiceFor(style)
  if (
    style === 'Lever' ||
    style === 'Belt' ||
    style === 'Deagle' ||
    style === 'Spas' ||
    style === 'Tempest'
  )
    soft = false
  let profile = palette[style]
  if (style === 'Spas' && cue === 'cycle') profile = pump
  if (style === 'Spas' && cue === 'reload') profile = insert
  let seed = profile.edge * 3157 + variation * 921617
  // Independent streams prevent an audible shared noise pattern.
  if (soft) seed ^= 0x4b2c56fb
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const tune = 0.973 + random() * 0.054
  const body = profile.body * tune
  const edge = profile.edge * tune
  const length = profile.length * (0.98 + random() * 0.04)
  const duration = soft ? quietPalette[style].span * 1.2 : length + 0.048
  const samples = new Float32Array(Math.ceil(rate * duration))
  const radian = (2 * Math.PI) / rate

  // Filter a fresh stream of noise through a damped resonator. Normalize
  // for the filter bandwidth so an audio device's sample rate doesn't
  // change the character of the mix.
  function grain(at, seconds, center, q, strength, rise = 0.00055) {
    const start = Math.round(at * rate)
    const count = Math.min(samples.length - start, Math.round(seconds * rate))
    const angle = radian * Math.min(rate * 0.42, center)
    const alpha = Math.sin(angle) / (2 * q)
    const f = alpha / (1 + alpha)
    const b = f * Math.sqrt(3 / f) * strength
    const a1 = (2 * Math.cos(angle)) / (1 + alpha)
    const a2 = (alpha - 1) / (1 + alpha)
    const attack = rise * rate
    let y1 = 0,
      y2 = 0,
      x1 = 0,
      x2 = 0
    for (let i = 0; i < count; i++) {
      const x = random() * 2 - 1
      const y = b * (x - x2) + a1 * y1 + a2 * y2
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      const u = 1 - i / count
      samples[start + i] += y * Math.min(1, i / attack) * u * u * u
    }
  }
  // A short bending partial gives the noisy body a defined attack even
  // on a laptop. Avoid a sustained pitched note under the reflection.
  function pulse(at, seconds, center, bend, strength) {
    const start = Math.round(at * rate),
      count = Math.round(seconds * rate)
    const fall = Math.exp(-11 / count)
    let phase = 0,
      delta = bend
    for (let i = 0; i < count; i++) {
      phase += radian * (center + delta)
      delta *= fall
      const u = 1 - i / count
      samples[start + i] +=
        strength * Math.sin(phase) * u * u * u * Math.min(1, i / (rate * 0.0007))
    }
  }
  if (soft) quietVoice(samples, rate, style, grain, random)
  else if (profile === pump) {
    // Slide, rear stop, brief travel and a heavier return into lock.
    // Cue starts 150 ms into travel. Keep the hard contacts fixed.
    for (const [at, stop, weight] of [
      [0, 0.095, 0.86],
      [0.191, 0.3, 1],
    ]) {
      grain(at, 0.157, edge * 0.44, 0.84, 0.089, 0.048)
      grain(at + 0.017, 0.126, body * 1.4, 1.8, 0.092, 0.043)
      for (let n = 0; n < 8; n++) {
        const t = n / 8
        grain(at + 0.019 + t * 0.07 + random() * 0.006, 0.017, edge * (0.6 + t), 2, 0.054)
      }
      grain(stop, 0.028, edge, 1.11, 0.32 * weight, 0.00018)
      grain(stop, 0.084, body, 1.72, 0.26 * weight)
      pulse(stop, 0.068, body * weight, 28, 0.15 * weight)
      grain(stop + 0.012, 0.035, edge * 0.41, 3.7, 0.15)
      pulse(stop + 0.013, 0.094, edge * 0.59, 4, 0.028)
    }
    grain(0.134, 0.077, edge * 1.41, 2.8, 0.061)
  } else if (profile === insert) {
    // Short glove movement and a hollow plastic knock, then the spring catch.
    grain(0, 0.139, 725, 0.87, 0.066, 0.038)
    grain(0.031, 0.056, body * 1.4, 1.82, 0.135)
    grain(0.055, 0.087, edge * 0.68, 2.6, 0.074, 0.012)
    grain(0.1, 0.024, edge, 1.01, 0.24, 0.00018)
    grain(0.1, 0.071, body, 2.1, 0.174)
    pulse(0.101, 0.069, body * 0.83, 55, 0.11)
    grain(0.119, 0.038, edge * 1.66, 1.87, 0.08)
    grain(0.137, 0.106, 963, 1.09, 0.039, 0.009)
  } else {
    const tap = 0.024 + random() * 0.006
    const snap = profile.grit
    const short = style === 'Swift'
    pulse(0.0004, Math.min(0.135, length * 0.29), body * 0.69, body * 1.48, short ? 0.16 : 0.24)
    grain(0.0002, 0.021, edge * 1.61, 0.72, 0.24 * snap)
    grain(0, 0.045, edge, 1.3, 0.18 * snap)
    grain(0.0014, length * 0.32, body * 2.45, 0.88, 0.145)
    grain(0.004, length * 0.48, body, 1.55, short ? 0.062 : 0.12, 0.0022)
    grain(0.008, length * 0.86, edge * 0.29, 0.71, 0.072, 0.008)
    grain(0.044, length, body * 1.85, 0.91, 0.084, 0.017)

    switch (style) {
      case 'Tempest': {
        // Two coil banks answer one another. Leave a hollow snap on the
        // return shot so the running pair is audible over its own echo.
        const second = variation % 2
        const bank = (second ? 722 : 528) * tune
        pulse(0.001, 0.057, bank, bank * 2.1, 0.143)
        pulse(0.005, 0.094, bank * 0.52, 326, 0.093)
        grain(0.004, 0.038, second ? 4510 : 3070, 2.3, 0.16)
        grain(0.018, 0.047, bank * 1.38, 3.2, 0.122)
        grain(0.034, 0.073, second ? 206 : 392, 1.52, 0.093)
        pulse(0.041, 0.074, bank * 1.81, 17, 0.026)
        break
      }
      case 'Swift':
        // A clipped, narrow chatter with a small return between beats.
        grain(0.003, 0.032, 1200, 2.6, 0.13)
        grain(0.015, 0.024, 5950, 1.4, 0.091)
        grain(0.023, 0.046, 1120, 4.1, 0.097)
        break
      case 'Surge':
        // A bright double accent to separate the three beats of a phrase.
        grain(0.002, 0.062, 870, 2.8, 0.155)
        grain(0.018, 0.034, 2850, 1.9, 0.185)
        pulse(0.028, 0.042, 440, 170, 0.105)
        break
      case 'Spas':
        // A broad rolling blast. Irregular short edges merge into one
        // crack, with a low pressure wave that clears before the pump.
        pulse(0.003, 0.143, 60, 113, 0.22)
        grain(0.001, 0.117, 580, 0.96, 0.19)
        grain(0.003, 0.082, 1470, 1.27, 0.156)
        for (let i = 0; i < 7; i++) {
          const at = 0.001 + 0.004 * i + random() * 0.003
          grain(at, 0.02, edge * (0.6 + 1.8 * random()), 1.1, 0.19 - 0.016 * i, 0.0002)
        }
        grain(0.026, 0.199, 324, 0.85, 0.137, 0.007)
        grain(0.058, 0.246, 1130, 0.94, 0.063, 0.014)
        break
      case 'Deagle':
        // A sharp report over a low thump, then two short metallic contacts.
        grain(0.001, 0.039, 4660, 1.5, 0.18)
        pulse(0.003, 0.125, 87, 211, 0.204)
        grain(0.008, 0.085, 715, 1.62, 0.139)
        grain(tap + 0.014, 0.049, 1920, 4.2, 0.116)
        grain(tap + 0.058, 0.045, 3560, 3.3, 0.092)
        grain(0.084, 0.21, 355, 1.06, 0.091, 0.014)
        break
      case 'Cove':
        pulse(0.001, 0.05, 385, 392, 0.165)
        grain(0.007, 0.024, 6560, 0.96, 0.185)
        grain(tap + 0.014, 0.07, 1350, 5.1, 0.097)
        grain(tap + 0.017, 0.038, 3920, 2.1, 0.11)
        break
      case 'Lever':
        grain(0.001, 0.038, 5460, 1.18, 0.25)
        pulse(0.006, 0.123, 93, 148, 0.25)
        grain(0.024, 0.135, 1370, 1.6, 0.14)
        grain(0.081, 0.3, 920, 1.31, 0.093, 0.015)
        break
      case 'Belt':
        pulse(0.004, 0.105, 76, 127, 0.231)
        grain(0.003, 0.067, 343, 1.46, 0.17)
        grain(0.032, 0.036, 3220, 3.1, 0.161)
        grain(0.059, 0.034, 1680, 2.7, 0.108)
        break
      case 'Ember':
        grain(0.002, 0.091, 531, 1.77, 0.165)
        grain(0.01, 0.1, 215, 1.4, 0.117)
        grain(tap + 0.008, 0.07, 870, 1.83, 0.121)
        grain(tap + 0.009, 0.041, 2870, 1.6, 0.097)
        break
      case 'Delta':
        grain(0.002, 0.046, 1850, 1.42, 0.147)
        grain(0.014, 0.043, 5240, 1.13, 0.098)
        grain(tap, 0.068, 1310, 2.7, 0.102)
        grain(tap + 0.012, 0.093, 3080, 3.3, 0.068)
        break
      case 'Ridge':
        grain(0, 0.043, 6190, 0.85, 0.21)
        grain(0.006, 0.11, 1060, 1.5, 0.132)
        pulse(0.012, 0.15, 76, 110, 0.18)
        grain(0.063, 0.17, 2420, 1.02, 0.083, 0.005)
        grain(0.097, 0.29, 624, 1.53, 0.085, 0.02)
        break
      case 'Quarry':
        pulse(0.012, 0.179, 59, 72, 0.204)
        grain(0.002, 0.102, 490, 1.65, 0.166)
        grain(0.022, 0.15, 162, 1.2, 0.135)
        grain(0.046, 0.107, 1240, 2.3, 0.088)
        grain(0.117, 0.35, 431, 0.75, 0.104, 0.026)
        break
    }
  }

  // High-pass sub-bass, equalize total energy between variations, then
  // round off the tallest excursions before the game's shared limiter.
  let low = 0,
    sum = 0
  const bass = 1 - Math.exp(-radian * (soft ? 63 : 44))
  for (let i = 0; i < samples.length; i++) {
    low += bass * (samples[i] - low)
    const v = samples[i] - low
    samples[i] = v
    sum += v * v
  }
  const ceiling = soft ? 0.46 : 0.98
  const gain = (profile.energy * (soft ? 0.374 : 1)) / Math.sqrt(sum / rate)
  const fade = rate * 0.004
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] * gain
    samples[i] =
      (v / Math.sqrt(1 + (v / ceiling) ** 2)) * Math.min(1, (samples.length - 1 - i) / fade)
  }
  return samples
}
