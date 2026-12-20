import { dt } from './arena.js'
import { duelDefaults, finishMs, reloadTicks } from './duel.js'
import { drawTiming, lowerMs } from './draw-timing.js'
import {
  footsteps,
  footstepsReady,
  mixQuietDetail,
  mixSpasDetail,
  recordingsAvailable,
} from './footsteps.js'
import { ambience } from './sound-ambience.js'
import { reflections } from './sound-spaces.js'
import { blades } from './blade-catalog.js'
import { bladePass, passesReady, hasPasses, panBlade } from './blade-pass.js'
import { finaleSound } from './finale-sound.js'
import { bladeSound } from './blade-sound.js'
import { voiceFor, synthesize } from './sound-voices.js'

// Fundamental, spring ring, rail texture and relative impact weight.
const drawVoices = {
  Ember: [485, 1410, 4100, 0.92],
  Delta: [735, 1820, 5350, 0.78],
  Swift: [1040, 2150, 6430, 0.67],
  Surge: [625, 1250, 2950, 0.76],
  Ridge: [508, 1940, 3760, 0.86],
  Quarry: [367, 1085, 3410, 0.96],
  Spas: [315, 892, 2540, 1],
  Cove: [885, 2100, 5790, 0.68],
  Deagle: [525, 1660, 4470, 0.94],
  Tempest: [772, 2500, 7650, 0.61],
}

const spasHandling = (name, style) => style === 'Spas' && (name === 'cycle' || name === 'reload')
const canSuppress = (style) => style !== 'Spas' && style !== 'Deagle' && style !== 'Tempest'

function render(context, name, style, suppressed, variation, reloadTotal) {
  const rate = context.sampleRate
  const finish = finaleSound(rate, name)
  if (finish || name === 'swing' || name === 'knife') {
    const samples = finish || bladePass(rate, style, variation, name === 'knife')
    const clip = context.createBuffer(1, samples.length, rate)
    clip.copyToChannel(samples, 0)
    return clip
  }
  if (name === 'shot' || spasHandling(name, style)) {
    const samples = synthesize(rate, style, suppressed, variation, name)
    if (style === 'Spas') mixSpasDetail(samples, rate, name, variation)
    else if (suppressed) mixQuietDetail(samples, rate, style, variation)
    const clip = context.createBuffer(1, samples.length, rate)
    clip.copyToChannel(samples, 0)
    return clip
  }
  const blade = blades.find((b) => b.cue === name)
  const seconds = name === 'reload' ? (reloadTotal || reloadTicks(duelDefaults, style)) * dt : 0
  const samples = new Float32Array(
    rate * (blade ? 5 : name.startsWith('inspect') ? 3 : Math.ceil(seconds + 0.2)),
  )
  let length = 0

  function layer(at, duration, gain, attack, value) {
    const start = Math.round(at * rate)
    const count = Math.round(duration * rate)
    length = Math.max(length, start + count)
    for (let i = 0; i < count; i++) {
      const t = i / rate
      const fade = Math.min(1, t / attack) * (1 - i / count) ** 3
      samples[start + i] += gain * fade * value(t)
    }
  }
  function tone(at, duration, gain, from, to = from) {
    let phase = 0
    layer(at, duration, gain, 0.003, (t) => {
      phase += ((2 * Math.PI) / rate) * (to + (from - to) * Math.exp((-10 * t) / duration))
      return Math.sin(phase)
    })
  }
  // Subtract two low-pass filters to give each texture its own frequency band.
  function noise(at, duration, gain, low, high, attack = 0.001) {
    const slow = 1 - Math.exp((-2 * Math.PI * low) / rate)
    const fast = 1 - Math.exp((-2 * Math.PI * high) / rate)
    let a = 0,
      b = 0
    layer(at, duration, gain, attack, () => {
      const x = Math.random() * 2 - 1
      a += fast * (x - a)
      b += slow * (x - b)
      return a - b
    })
  }
  function click(at, pitch, gain) {
    noise(at, 0.067, 0.52 * gain, 540, 5400)
    tone(at, 0.044, 0.11 * gain, pitch, pitch * 0.67)
    tone(at + 0.005, 0.105, 0.027 * gain, pitch * 1.86)
  }

  if (name === 'latch') {
    click(0, 1130, 0.42)
    click(0.046, 670, 0.62)
    tone(0.05, 0.197, 0.036, 349, 279)
    noise(0.046, 0.212, 0.17, 240, 1800)
  } else if (name === 'pulley') {
    // Overlapping delrin wheel rolls. Speed scales the rolling texture,
    // independently of the shorter taps at the crimps in the cable.
    noise(0, 0.435, 0.217, 120, 950, 0.082)
    noise(0.015, 0.403, 0.076, 572, 3180, 0.087)
    layer(0.008, 0.382, 0.018, 0.09, (t) =>
      Math.sin(2 * Math.PI * 431 * t + 0.42 * Math.sin(88 * t)),
    )
    for (let i = 0; i < 8; i++) {
      const at = 0.007 + 0.023 * i
      noise(at, 0.067, 0.046, 341, 1620, 0.007)
      tone(at, 0.043, 0.006, 643, 514)
    }
  } else if (name === 'brake') {
    noise(0, 0.238, 0.25, 150, 1304, 0.014)
    tone(0.007, 0.21, 0.069, 285, 98)
    click(0.059, 580, 0.53)
    click(0.089, 871, 0.24)
  } else if (name === 'splash') {
    // Low entry slap, an outward sheet of spray, then a few air bubbles
    // rising in pitch. Leave the long surf bed to the ambience mixer.
    noise(0, 0.194, 0.81, 93, 1110, 0.007)
    tone(0.007, 0.161, 0.091, 174, 61)
    noise(0.012, 0.36, 0.79, 440, 4620, 0.041)
    noise(0.095, 0.68, 0.55, 136, 1330, 0.079)
    for (let i = 0; i < 21; i++) {
      const t = i / 21
      const at = 0.143 + 0.51 * t + Math.random() * 0.029
      const pitch = 305 + Math.random() * 731
      const size = 1 - 0.75 * t
      tone(at, 0.076, 0.033 * size, pitch, pitch * 1.35)
      noise(at + 0.009, 0.066, 0.11 * size, 1020, 6520)
    }
  } else if (name === 'shatter') {
    // A short, low pop under the crack, then progressively smaller pieces
    // rebounding off the sill. Keep the bright tail out of the next shot.
    noise(0, 0.054, 0.94, 410, 6100)
    tone(0.003, 0.072, 0.112, 267, 146)
    noise(0.009, 0.137, 0.76, 1580, 9630, 0.005)
    noise(0.034, 0.22, 0.39, 940, 7410, 0.03)
    for (let i = 0; i < 25; i++) {
      const size = 1 - i / 31
      const at = 0.012 + 0.395 * (i / 25) ** 1.53 + Math.random() * 0.023
      const pitch = 1320 + Math.random() * 2140 + 511 * (1 - size)
      noise(at, 0.034, 0.36 * size, 2690, 10900)
      tone(at, 0.079 + size * 0.038, 0.067 * size, pitch, pitch * 0.989)
      tone(at + 0.002, 0.047, 0.032 * size, pitch * 1.64)
    }
    for (const [at, hz, level] of [
      [0.075, 1423, 0.52],
      [0.159, 1926, 0.83],
      [0.22, 2724, 0.46],
      [0.342, 2180, 0.39],
      [0.418, 2482, 0.27],
      [0.493, 3122, 0.18],
    ]) {
      noise(at, 0.032, 0.45 * level, 3300, 12500)
      tone(at, 0.172, 0.069 * level, hz)
      tone(at + 0.003, 0.113, 0.042 * level, hz * 1.81)
      tone(at + 0.031, 0.096, 0.021 * level, hz * 1.09)
    }
  } else if (name === 'breach') {
    // Initial fracture and two delayed splits, with a loose board tumbling
    // against its frame. Short enough to preserve the next combat cue.
    noise(0, 0.052, 0.79, 700, 6600)
    noise(0.002, 0.147, 0.85, 80, 891)
    tone(0.003, 0.15, 0.182, 273, 122)
    for (const [at, frequency, gain] of [
      [0.016, 610, 1],
      [0.051, 411, 0.81],
      [0.127, 295, 0.48],
      [0.24, 339, 0.31],
      [0.33, 224, 0.22],
    ]) {
      noise(at, 0.06, 0.69 * gain, 410, 3910)
      tone(at + 0.002, 0.094, 0.106 * gain, frequency, frequency * 0.75)
      noise(at + 0.008, 0.03, 0.49 * gain, 2300, 7440)
    }
  } else if (name === 'impact-steel') {
    // A small inharmonic scatter after the louder direct attack.
    noise(0.009, 0.041, 0.56, 1150, 6750)
    tone(0.011, 0.127, 0.057, 2409, 2228)
    tone(0.012, 0.211, 0.038, 1577, 1495)
    tone(0.016, 0.131, 0.033, 3561)
    noise(0.039, 0.096, 0.26, 790, 4450)
  } else if (name === 'impact-wood') {
    noise(0.007, 0.074, 0.65, 460, 3300)
    tone(0.009, 0.085, 0.14, 445, 218)
    noise(0.023, 0.098, 0.53, 180, 1630)
    noise(0.046, 0.047, 0.26, 980, 6500)
    noise(0.078, 0.054, 0.22, 730, 3490)
  } else if (name === 'impact-stone') {
    noise(0.008, 0.043, 0.72, 580, 4840)
    noise(0.012, 0.101, 0.88, 129, 1290)
    for (let i = 0; i < 8; i++) {
      const t = Math.random()
      noise(0.021 + 0.121 * t, 0.017 + 0.025 * Math.random(), 0.27 * (1 - t * 0.7), 1040, 6210)
    }
  } else if (name === 'smoke') {
    // A soft clasp, opening rush and a longer hiss.
    click(0, 480, 0.52)
    noise(0.01, 0.34, 0.64, 225, 1850, 0.026)
    noise(0.059, 0.93, 0.35, 830, 5400, 0.108)
    noise(0.16, 0.62, 0.22, 640, 2180, 0.091)
  } else if (name === 'flash') {
    // A single bright accent. No ringing or repeated high tones.
    tone(0, 0.138, 0.19, 391, 118)
    noise(0, 0.076, 0.78, 450, 5200)
    noise(0.012, 0.34, 0.37, 210, 1970, 0.009)
    noise(0.047, 0.26, 0.21, 1050, 4300, 0.019)
  } else if (name === 'molotov') {
    noise(0, 0.14, 0.76, 390, 2980)
    noise(0.008, 0.64, 1.1, 83, 830, 0.065)
    noise(0.061, 0.92, 0.64, 238, 1930, 0.096)
    for (let i = 0; i < 23; i++) {
      const t = Math.random()
      noise(0.018 + 0.78 * t, 0.019 + 0.045 * Math.random(), 0.29 * (1 - t * 0.81), 1040, 5640)
    }
  } else if (name === 'armor') {
    click(0, 560, 0.57)
    tone(0.025, 0.21, 0.076, 554)
    tone(0.081, 0.32, 0.087, 832)
    tone(0.087, 0.18, 0.025, 1664)
  } else if (name === 'cycle') {
    click(0, 810, 0.65)
    noise(0.018, 0.29, 0.34, 400, 2600, 0.045)
    click(0.19, 460, 0.88)
    click(0.218, 1260, 0.35)
  } else if (name === 'reload') {
    // Keep the metal's pitch fixed when the host adjusts reload duration.
    // The two bolt actions reserve their final 400 ms for the bolt stroke.
    const [pitch, ring, high, weight] = drawVoices[style]
    const mag = seconds - finishMs(style) / 1000
    const ak = style === 'Ember'
    const out = mag * (ak ? 0.36 : 0.3)
    const seat = mag * (ak ? 0.71 : 0.68)
    const settle = mag * (ak ? 0.79 : 0.78)
    noise(0, 0.32, 0.34, 260, 1500, 0.048)
    click(out - 0.085, pitch * 1.42, 0.32)
    if (ak) {
      // Two steel magazines collide, then the departing one rings freely.
      click(out, 453, 0.78)
      tone(out, 0.19, 0.048, 1190, 971)
      click(out + 0.023, 886, 0.45)
      noise(out + 0.031, 0.17, 0.21, 570, 4010)
      click(seat - 0.091, 525, 0.37)
    } else {
      click(out, pitch * 1.16, 0.62 * weight)
      noise(out + 0.012, 0.22, 0.28, 340, high, 0.034)
    }
    noise(seat - 0.106, 0.225, 0.26, 280, high, 0.071)
    click(seat, pitch, 0.71 * weight)
    tone(seat + 0.005, 0.148, 0.038 * weight, ring)
    noise(settle, 0.135, 0.39 * weight, 130, 1890)
    tone(settle, 0.104, 0.079 * weight, pitch * 0.52, 128)
    if (style === 'Ridge' || style === 'Quarry') {
      click(mag, pitch * 1.4, 0.35)
      noise(mag + 0.02, 0.19, 0.29, 490, high, 0.04)
      click(mag + 0.136, pitch, 0.51)
      click(mag + 0.26, ring * 0.64, 0.58)
    } else if (style === 'Cove' || style === 'Deagle') {
      click(settle, pitch, 0.58)
      click(settle + 0.032, ring, 0.29)
    } else if (style === 'Tempest') {
      tone(out, 0.18, 0.035, 1010, 370)
      tone(settle, 0.24, 0.033, 340, 1240)
    } else if (style === 'Swift') {
      click(seat + 0.023, ring, 0.32)
    } else if (style === 'Surge') {
      tone(seat, 0.12, 0.049, 240, 181)
    } else if (style === 'Delta') {
      click(settle, 614, 0.48)
    }
  } else if (name === 'ready') {
    click(0, 630, 0.6)
    click(0.048, 980, 0.78)
  } else if (name.startsWith('inspect')) {
    // A quiet brush of fabric and brief contact accents at the pose changes.
    // Leave the held part of the animation silent.
    const compact = name === 'inspectHandgun'
    const softTap = (at, pitch, gain) => {
      noise(at, 0.033, 0.037 * gain, 630, 4350, 0.002)
      tone(at + 0.001, 0.04, 0.006 * gain, pitch)
      tone(at + 0.0005, 0.022, 0.0025 * gain, pitch * 1.76)
    }
    noise(0.04, 0.22, blade ? 0.062 : 0.076, 180, 1750, 0.046)
    noise(0.079, 0.18, 0.031, 820, 3600, 0.036)
    if (blade) {
      bladeSound(blade, softTap, tone, noise)
    } else {
      softTap(0.12, compact ? 735 : 510, compact ? 0.85 : 1)
      noise(0.42, 0.24, 0.047, 200, 1240, 0.04)
      softTap(0.689, compact ? 810 : 680, 0.9)
      softTap(0.856, compact ? 730 : 520, 0.52)
      noise(1.03, 0.29, 0.048, 240, 1480, 0.06)
      noise(1.87, 0.24, 0.057, 190, 1700, 0.046)
      softTap(2.16, compact ? 675 : 480, 0.64)
    }
  } else if (name === 'spin') {
    click(0, 590, 0.38)
    noise(0.32, 0.47, 1, 320, 2100, 0.12)
    noise(0.55, 0.38, 0.7, 900, 3500, 0.07)
    click(0.86, 1170, 0.48)
  } else if (name === 'draw') {
    const [contact, seat] = drawTiming[style].map((ms) => (ms + lowerMs) / 1000)
    const [pitch, ring, cutoff, weight] = drawVoices[style]
    const stroke = seat - contact
    noise(0, 0.21, 0.34, 160, 1740, 0.032)
    noise(lowerMs / 1000, 0.26, 0.31, 220, 2080, 0.026)
    click(contact, pitch * 1.32, 0.4 * weight)
    noise(contact + 0.009, stroke, 0.24, 340, cutoff, 0.026)
    if (style === 'Spas') {
      // Two long pump strokes, with a hollow clack at the reversal.
      click(contact + stroke * 0.48, pitch, 0.56)
      noise(contact + stroke * 0.52, stroke * 0.58, 0.34, 230, 3580, 0.017)
    } else if (style === 'Ridge' || style === 'Quarry') {
      click(contact + stroke * 0.36, ring, 0.32)
      noise(seat - 0.084, 0.096, 0.24, 630, cutoff, 0.021)
      click(seat + 0.045, pitch * 0.66, 0.36)
    } else if (style === 'Tempest') {
      tone(contact + 0.012, stroke, 0.022, 290, 1180)
      tone(seat, 0.225, 0.013, 1210, 795)
    } else {
      // Short spring return with a separate rear stop on the steel actions.
      const steel = style === 'Ember' || style === 'Deagle'
      const release = seat - (steel ? 0.049 : 0.034)
      click(release, pitch * 0.76, steel ? 0.53 : 0.32)
      noise(release, 0.079, 0.23, 680, cutoff, 0.013)
    }
    click(seat, pitch, 0.68 * weight)
    tone(seat + 0.002, 0.13, 0.024 * weight, ring)
    tone(seat, 0.09, 0.069 * weight, pitch * 0.55, 113)
  } else if (name === 'equip') {
    noise(0, 0.25, 0.46, 160, 1950, 0.025)
    click(0.074, 570, 0.64)
  } else if (name === 'step' || name === 'walk' || name === 'land') {
    // A soft heel impact followed by the sole flexing and a short grit scuff.
    // Roll off the sharp edge of each contact and remove the sub-bass rumble.
    function contact(at, duration, gain, low, high, attack) {
      const slow = 1 - Math.exp((-2 * Math.PI * low) / rate)
      const fast = 1 - Math.exp((-2 * Math.PI * high) / rate)
      let a = 0,
        b = 0,
        c = 0,
        d = 0
      layer(at, duration, gain, attack, () => {
        a += fast * (Math.random() * 2 - 1 - a)
        b += fast * (a - b)
        c += fast * (b - c)
        d += slow * (c - d)
        return c - d
      })
    }
    const landing = name === 'land',
      walking = name === 'walk'
    const pitch = 0.82 + Math.random() * 0.33
    const heel = 0.002 + Math.random() * 0.004
    const sole = heel + 0.022 + Math.random() * 0.027
    const scuff = 0.72 + Math.random() * 0.55
    if (walking) {
      // A light, rolling contact with more soft fabric and less heel weight.
      contact(0, 0.076, 0.093 * scuff, 430, 1650, 0.006)
      contact(heel, 0.114, 0.76, 130, 305 * pitch, 0.006)
      contact(sole, 0.148, 0.44, 230, 715 * pitch, 0.019)
      contact(sole + 0.013, 0.159, 0.066 * scuff, 410, 1650 * pitch, 0.031)
    } else {
      contact(0, 0.064, 0.09 * scuff, 720, 2500, heel)
      contact(heel, 0.122, 1.61, 84, 180 * pitch, 0.005)
      contact(heel + 0.002, 0.037, 0.24, 620, 2090 * pitch, 0.003)
      contact(sole, 0.098, 1.1, 130, 420 * pitch, 0.005)
      contact(sole + 0.005, 0.109, 0.12 * scuff, 900, 3000 * pitch, 0.012)
      contact(sole + 0.057, 0.153, 0.26, 160, 800 * pitch, 0.016)
    }
    const grit = walking ? 5 : 16
    for (let i = 0; i < grit; i++) {
      const t = Math.random()
      contact(
        heel + t * 0.107,
        0.009 + Math.random() * 0.017,
        (walking ? 0.064 : 0.23) * (1 - t * 0.75) * scuff,
        950,
        2450 + Math.random() * 2900,
        0.002,
      )
    }
    // Close, scattered reflections from the concrete around the player.
    for (let tap = 0; tap < 5; tap++) {
      const offset = Math.round((0.029 + 0.018 * tap + Math.random() * 0.009) * rate)
      const gain = 0.1 - tap * 0.018
      for (let i = length - 1; i >= offset; i--) samples[i] += gain * samples[i - offset]
    }
    if (landing) contact(0.068, 0.24, 1.95, 80, 390, 0.009)
    // Fade the last few milliseconds of the reflected tail before the buffer ends.
    const fade = Math.round(0.012 * rate)
    for (let i = 0; i < fade; i++) samples[length - 1 - i] *= i / fade
    // Keep random timbre changes from turning into distracting changes in level.
    let energy = 0
    for (let i = 0; i < length; i++) energy += samples[i] ** 2
    const scale =
      (landing ? 0.018 : walking ? 0.0038 : 0.0105) / Math.max(0.001, Math.sqrt(energy / rate))
    for (let i = 0; i < length; i++) samples[i] *= scale
  } else if (name === 'jump') {
    noise(0, 0.32, 0.56, 125, 1580, 0.038)
    tone(0, 0.15, 0.073, 81, 159)
  } else if (name === 'hit' || name === 'headshot') {
    click(0, 1350, 0.8)
    tone(0.01, 0.18, 0.13, 880)
    if (name === 'headshot') tone(0.066, 0.32, 0.13, 1318.5)
  } else if (name === 'fall') {
    // The harness shifts as the knees fold. Form the weight of the fall
    // separately from the recorded floor texture so both can share one pan.
    noise(0, 0.49, 0.22, 150, 1660, 0.115)
    noise(0.113, 0.37, 0.12, 730, 3930, 0.097)
    click(0.16, 820, 0.16)
    noise(0.237, 0.18, 0.42, 140, 770, 0.006)
    tone(0.24, 0.17, 0.082, 137, 78)
    noise(0.306, 0.52, 0.21, 300, 2370, 0.11)
    noise(0.42, 0.235, 0.86, 71, 490, 0.004)
    tone(0.421, 0.39, 0.178, 112, 52)
    tone(0.432, 0.18, 0.069, 175, 123)
    noise(0.447, 0.44, 0.19, 140, 1770, 0.038)
    click(0.454, 470, 0.31)
    click(0.483, 1410, 0.15)
    click(0.576, 685, 0.12)
    noise(0.612, 0.37, 0.09, 370, 2240, 0.044)
  } else if (name === 'flagTaken' || name === 'flagEscort') {
    // Carry and escort share a rising interval, with a close buckle
    // and a longer upper note for the player who caught the flag.
    if (name === 'flagTaken') {
      click(0, 995, 0.24)
      noise(0.01, 0.18, 0.19, 220, 1620, 0.035)
      tone(0.127, 0.32, 0.06, 880)
    }
    tone(0, 0.16, 0.081, 440)
    tone(0.063, 0.24, 0.078, 659)
  } else if (name === 'flagIntercept') {
    tone(0, 0.21, 0.085, 523)
    tone(0.115, 0.27, 0.086, 349)
    tone(0.115, 0.18, 0.035, 175)
  } else if (name === 'flagDrop') {
    click(0, 700, 0.14)
    tone(0.015, 0.178, 0.094, 319, 215)
  } else if (name === 'flagReset') {
    tone(0, 0.18, 0.066, 588)
    tone(0.12, 0.205, 0.06, 588)
  } else if (name === 'flagWon' || name === 'flagLost') {
    // The held last frame allows 400 ms even at half speed.
    const phrase = name === 'flagWon' ? [440, 554, 660, 880] : [440, 370, 330, 220]
    phrase.forEach((pitch, index) => tone(index * 0.028, 0.104, 0.077, pitch))
  } else if (name === 'teamMark') {
    tone(0, 0.09, 0.054, 784, 810)
    tone(0.055, 0.16, 0.056, 1047, 1041)
  } else if (name === 'hurt') {
    tone(0, 0.45, 0.26, 225, 63)
    noise(0, 0.25, 0.91, 70, 1400)
  } else {
    const cues = { start: [440, 660], win: [440, 554, 660, 880], loss: [370, 330, 220] }
    if (!Object.hasOwn(cues, name)) return
    cues[name].forEach((pitch, index) => {
      const at = index * 0.106
      tone(at, 0.49, 0.16, pitch)
      tone(at, 0.23, 0.036, pitch * 2.01)
    })
  }
  const clip = context.createBuffer(1, length, rate)
  clip.copyToChannel(samples.subarray(0, length), 0)
  return clip
}

const clamp = (v, min = 0) => (Number.isFinite(v) ? Math.max(min, Math.min(1, v)) : 0)

// Seed a separate shuffle per style. The first draw is the prepared take,
// and recent draws stay excluded across reshuffles. This never advances
// Math.random or the ordinary voice and footstep selections.
function quietTakes(style) {
  const bag = []
  const recent = []
  let seed = style.charCodeAt(0) * 256 + style.charCodeAt(1)
  return () => {
    if (!bag.length) for (let n = 0; n < 12; n++) bag.push(n)
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    let i = recent.length ? Math.floor((seed / 4294967296) * bag.length) : 0
    while (recent.includes(bag[i])) i = (i + 1) % bag.length
    const take = bag[i]
    bag[i] = bag[bag.length - 1]
    bag.pop()
    recent.push(take)
    if (recent.length > 5) recent.shift()
    return take
  }
}

export function createSound(offlineContext) {
  let context, mix, master, rooms, bed, desiredMap
  function setAmbience(map) {
    desiredMap = map
    bed?.(volume && (offlineContext || context.state === 'running') ? map : null)
  }
  let volume = 0.7
  const contact = footsteps()
  const clips = new Map()
  const reloadLengths = new Map()
  const variations = new Map()
  const quietOrders = new Map()
  // Put the first buffer and room response on idle time when available.
  // Never start a sound or advance the round-robin take during preparation.
  // A previously prepared dry take is valid only until the bank arrives.
  const voiceKey = (style, quiet, name = 'shot') => {
    if (style === 'Spas') return style + name + (recordingsAvailable() ? '-props' : '-dry')
    return quiet ? style + (recordingsAvailable() ? '-soft' : '-dry') : style
  }
  function prepare(space, appearance) {
    if (!context || !volume || !globalThis.requestIdleCallback) return
    const style = voiceFor(appearance?.style),
      quiet = canSuppress(style) && !!appearance?.suppressed
    requestIdleCallback(() => {
      if (!volume || context.state !== 'running' || desiredMap !== space) return
      rooms.prepare(space)
      const key = voiceKey(style, quiet) + '0'
      if (!clips.has(key)) clips.set(key, render(context, 'shot', style, quiet, 0))
    })
  }
  const previews = new Set()
  let inspecting
  function stopPreview() {
    for (const node of previews) {
      if (inspecting === node) inspecting = null
      node.level.gain.setTargetAtTime(0, context.currentTime, 0.003)
      node.source.stop(context.currentTime + 0.015)
    }
    previews.clear()
  }
  function cancelInspect() {
    if (!inspecting) return
    const { source, level } = inspecting
    previews.delete(inspecting)
    const now = context.currentTime
    level.gain.setTargetAtTime(0, now, 0.003)
    source.stop(now + 0.015)
    inspecting = null
  }

  // Call from a user gesture. Unsupported or denied audio leaves the match playable.
  async function unlock() {
    try {
      if (!context) {
        const ctx = offlineContext ?? new AudioContext({ latencyHint: 'interactive' })
        // Reserve headroom for overlapping cues before softening the peaks.
        mix = ctx.createGain()
        mix.gain.value = 0.25
        const limiter = ctx.createWaveShaper()
        limiter.curve = Float32Array.from(
          { length: 2049 },
          (_, i) => 0.75 * Math.tanh((i - 1024) / 192),
        )
        master = ctx.createGain()
        master.gain.value = volume
        mix.connect(limiter).connect(master).connect(ctx.destination)
        rooms = reflections(ctx, mix)
        bed = ambience(ctx, mix)
        // Build the pickup once on audio unlock. Synthesizing its tone and
        // noise layers on the first armor snapshot costs part of a frame.
        if (!offlineContext) clips.set('armor', render(ctx, 'armor'))
        context = ctx
      }
      if (!offlineContext && context.state !== 'running') await context.resume()
      setAmbience(desiredMap)
      await Promise.all([footstepsReady, passesReady])
      return !!offlineContext || context.state === 'running'
    } catch {
      return false
    }
  }
  function setVolume(value) {
    volume = clamp(value)
    setAmbience(desiredMap)
    if (master) master.gain.setTargetAtTime(volume, context.currentTime, 0.006)
  }
  function play(
    name,
    {
      gain = 1,
      pan = 0,
      style,
      suppressed = false,
      space,
      distance = 0,
      material,
      support,
      foot: side,
      speed,
      impact,
      cutoff = Infinity,
      rate = 1,
      offset = 0,
      preview = false,
      reloadTotal,
      reverse,
    } = {},
    when = 0,
  ) {
    if (!context || (!offlineContext && context.state !== 'running') || !volume || !clamp(gain))
      return
    const magazine = name === 'reload' && style !== 'Spas'
    if (magazine) style = voiceFor(style)
    const handling =
      name === 'draw' ||
      name.startsWith('inspect') ||
      (magazine && !offlineContext && !distance && !pan)
    if (
      handling ||
      (!pan && !distance && ['knife', 'equip', 'swing', 'shot', 'reload'].includes(name))
    )
      cancelInspect()
    if (name === 'draw' && !Object.hasOwn(drawVoices, style)) return
    let key = name === 'draw' || magazine ? name + style : name,
      variation = 0
    if ((name === 'noseHigh' || name === 'noseLow') && hasPasses()) key += '-foley'
    if (name === 'knife' || name === 'swing') {
      style = blades.find((b) => b.id === style)?.id ?? 'Knife'
      key = name + style + (hasPasses() ? '-foley' : '-dry')
      variation = variations.get(key) ?? 0
      variations.set(key, (variation + 1) % (name === 'knife' ? 4 : 8))
      key += variation
    }
    if (name === 'shot' || spasHandling(name, style)) {
      style = voiceFor(style)
      suppressed = canSuppress(style) && suppressed
      key = voiceKey(style, suppressed, name)
      if (suppressed) {
        if (!quietOrders.has(style)) quietOrders.set(style, quietTakes(style))
        variation = quietOrders.get(style)()
      } else {
        variation = variations.get(key) ?? 0
        variations.set(key, (variation + 1) % (style === 'Spas' ? 6 : 4))
      }
      key += variation
    }
    const foot = name === 'step' || name === 'walk'
    const takeClip =
      foot || name === 'jump' || name === 'land' || name.startsWith('impact-')
        ? contact(context, name, material, side, speed, impact, support)
        : null
    if (!takeClip && ['impact-gravel', 'impact-snow', 'impact-tile'].includes(name)) {
      gain *= name === 'impact-snow' ? 0.46 : 0.83
      name = key = 'impact-stone'
    }
    if (foot && !takeClip) {
      const take = variations.get(name) ?? 0
      variations.set(name, (take + 1) % 8)
      key += take
    }
    // Retain only the current room's duration for each gun.
    if (magazine && reloadLengths.get(style) !== reloadTotal) {
      clips.delete(key)
      reloadLengths.set(style, reloadTotal)
    }
    if (!takeClip && !clips.has(key)) {
      const clip = render(context, name, style, suppressed, variation, reloadTotal)
      if (!clip) return
      clips.set(key, clip)
    }
    const source = context.createBufferSource()
    source.buffer = takeClip ?? clips.get(key)
    if (foot && !takeClip) source.playbackRate.value = 0.98 + Math.random() * 0.04
    if (
      !takeClip &&
      (name.startsWith('impact-') || name === 'breach' || name === 'shatter' || name === 'splash')
    )
      source.playbackRate.value = 0.915 + Math.random() * 0.17
    if (name === 'cycle' || name === 'ready') {
      // Distinct material pitch without affecting server timing or pose.
      const pitches = {
        Ember: 0.93,
        Delta: 1.05,
        Swift: 1.17,
        Surge: 1.09,
        Cove: 1.23,
        Deagle: 0.91,
        Ridge: 0.98,
        Quarry: 0.84,
      }
      if (Object.hasOwn(pitches, style)) source.playbackRate.value = pitches[style]
    }
    if (Number.isFinite(rate) && rate > 0 && rate !== 1) source.playbackRate.value *= rate
    const level = context.createGain()
    level.gain.value = clamp(gain)
    if ((distance > 4 || cutoff < 15000) && context.createBiquadFilter) {
      const filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = Math.min(
        context.sampleRate * 0.45,
        cutoff,
        18500 / (1 + distance * 0.117),
      )
      filter.Q.value = -3
      source.connect(filter).connect(level)
    } else source.connect(level)
    if (space) {
      const amount =
        name === 'shot'
          ? suppressed
            ? 0.44
            : 0.85
          : ['smoke', 'flash', 'molotov'].includes(name)
            ? 0.65
            : 0.23
      rooms.send(level, space, amount * (1 + 0.72 * clamp(distance / 24)))
    }
    if (context.createStereoPanner) {
      const direction = context.createStereoPanner()
      direction.pan.value = clamp(pan, -1)
      // The local hand can cross the listener. Rival sounds must keep
      // their real bearing, including when another player is straight ahead.
      if (name === 'swing' && typeof reverse === 'boolean') {
        panBlade(
          direction.pan,
          style,
          reverse,
          Math.max(context.currentTime, when),
          source.playbackRate.value,
          offset,
        )
      }
      level.connect(direction).connect(mix)
    } else level.connect(mix)
    if (handling || preview) {
      const node = { source, level }
      if (handling) inspecting = node
      if (preview) previews.add(node)
      source.onended = () => {
        if (inspecting === node) inspecting = null
        previews.delete(node)
      }
    }
    source.start(when, offset)
  }
  return {
    unlock,
    setVolume,
    play,
    cancelInspect,
    setAmbience,
    prepare,
    stopPreview,
    now: () => context?.currentTime ?? 0,
    audible: () => !!volume && context?.state === 'running',
  }
}
