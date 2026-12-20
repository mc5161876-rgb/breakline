// Grip cloth, edge motion, moving parts and catch contacts are timed to
// each inspection. The shared sound engine fades them on an interruption.
export function bladeSound(blade, softTap, tone, noise) {
  softTap(0.128, 1140, 0.67)
  if (blade.id === 'Undertow') {
    // Alternating link sizes and a quieter second contact after each catch.
    const chain = (time, count, spacing) => {
      for (let i = 0; i < count; i++) {
        const u = i / count,
          at = time + spacing * i + 0.11 * u * u
        const pitch = 1443 + 271 * (i % 3) + 83 * (i % 2)
        softTap(at, pitch, 0.74 - 0.42 * u)
        tone(at + 0.003, 0.116, 0.004 * (1 - u), pitch * 1.13, pitch)
        tone(at + 0.007, 0.14, 0.002 * (1 - u), pitch * 1.56)
      }
    }
    chain(0.18, 6, 0.039)
    noise(0.138, 0.44, 0.094, 130, 2150, 0.082)
    softTap(0.596, 780, 0.87)
    chain(1.574, 4, 0.023)
    noise(1.761, 0.526, 0.107, 180, 1900, 0.106)
    noise(1.88, 0.493, 0.042, 1150, 5190, 0.129)
    chain(1.912, 7, 0.053)
    softTap(2.379, 628, 1.26)
    noise(2.376, 0.239, 0.062, 130, 1380, 0.028)
    chain(2.389, 5, 0.036)
    noise(3.874, 0.49, 0.094, 160, 1900, 0.114)
    chain(3.95, 8, 0.046)
    softTap(4.338, 770, 0.91)
  } else if (blade.id === 'Shear') {
    // Paired finger rolls, upstroke, the two catches, then a quiet
    // harmonic as sunlight passes along the polished bevels.
    for (const at of [0.102, 1.279, 3.87, 4.11]) {
      noise(at, 0.282, 0.058, 143, 2250, 0.061)
      noise(at + 0.024, 0.289, 0.034, 420, 2620, 0.089)
    }
    for (const at of [0.427, 1.633, 2.188, 4.378]) {
      softTap(at, 968, 0.91)
      softTap(at + 0.017, 1101, 0.67)
    }
    noise(1.615, 0.289, 0.073, 180, 1940, 0.048)
    noise(1.975, 0.257, 0.057, 279, 1290, 0.088)
    noise(2.189, 0.21, 0.066, 117, 910, 0.014)
    tone(2.989, 0.476, 0.0018, 1570, 1816)
    noise(3.033, 0.53, 0.029, 1980, 4480, 0.22)
  } else if (blade.id === 'Butterfly') {
    // The thinner handle has a higher stop note. Pair each contact with
    // the quieter latch response a few milliseconds later.
    for (const [at, pitch, gain] of [
      [0.365, 1172, 0.99],
      [0.89, 893, 1.13],
      [2.953, 1234, 0.94],
      [3.267, 927, 1.08],
      [3.711, 716, 1.15],
      [3.883, 1047, 0.61],
    ]) {
      softTap(at, pitch, gain)
      tone(at + 0.004, 0.052, 0.005 * gain, pitch * 1.34, pitch * 1.28)
      softTap(at + 0.017, pitch * 0.76, 0.48 * gain)
    }
    for (const at of [0.13, 0.489, 0.683, 2.639, 3.025, 3.276, 4.19]) {
      noise(at, 0.241, 0.071, 190, 2210, 0.063)
      noise(at + 0.045, 0.174, 0.029, 950, 4360, 0.035)
    }
    noise(3.69, 0.197, 0.056, 180, 1380, 0.024)
  } else if (blade.id === 'Switchclaw') {
    for (const at of [0.105, 2.454, 3.92]) {
      noise(at, 0.394, 0.079, 240, 2075, 0.093)
      tone(at + 0.019, 0.114, 0.0047, 1579, 858)
      softTap(at + 0.131, 805, 0.61)
    }
    for (const [at, power] of [
      [1.056, 1],
      [2.994, 0.86],
      [4.295, 0.74],
    ]) {
      noise(at, 0.182, 0.078 * power, 230, 2340, 0.043)
      for (let i = 0; i < 4; i++) softTap(at + 0.028 * i, 995 + 134 * i, (0.56 + 0.079 * i) * power)
      tone(at + 0.032, 0.16, 0.0038 * power, 740, 1260)
      softTap(at + 0.121, 690, 1.07 * power)
    }
  } else if (blade.id === 'Crescent') {
    noise(0.211, 0.47, 0.078, 105, 1230, 0.143)
    softTap(0.618, 494, 0.84)
    noise(1.284, 0.311, 0.073, 112, 1580, 0.093)
    softTap(1.561, 405, 1.05)
    for (const [at, pitch] of [
      [1.808, 397],
      [2.883, 453],
    ]) {
      noise(at, 0.518, 0.076, 97, 1150, 0.164)
      noise(at + 0.11, 0.33, 0.023, 830, 3380, 0.087)
      tone(at + 0.196, 0.402, 0.0042, pitch * 1.09, pitch)
      softTap(at + 0.469, 508, 0.85)
    }
    softTap(3.39, 519, 1.16)
    tone(3.396, 0.351, 0.0058, 619, 575)
    noise(4.101, 0.427, 0.089, 76, 978, 0.141)
    softTap(4.469, 527, 0.82)
  } else if (blade.id === 'Karambit') {
    noise(0.17, 0.32, 0.075, 190, 2240, 0.087)
    noise(0.25, 0.18, 0.032, 1310, 5040, 0.051)
    softTap(0.464, 1380, 1.06)
    tone(0.47, 0.26, 0.004, 2050, 1900)
    noise(0.52, 0.22, 0.035, 240, 1660, 0.033)
    softTap(1.996, 1230, 0.71)
    noise(3.858, 0.281, 0.055, 306, 2362, 0.081)
    noise(3.87, 0.245, 0.043, 240, 1870, 0.068)
    noise(4.029, 0.41, 0.095, 150, 1520, 0.09)
    noise(4.12, 0.2, 0.047, 960, 3520, 0.04)
    softTap(4.367, 1080, 1.12)
    tone(4.368, 0.22, 0.005, 1610, 1320)
    noise(4.412, 0.22, 0.044, 200, 1800, 0.032)
  } else if (blade.curved) {
    const orbit = blade.id === 'Orbit'
    const spin = (at, gain = 1) => {
      noise(at, 0.27, 0.078 * gain, 150, 1940, 0.071)
      noise(at + 0.076, 0.16, 0.034 * gain, 820, 4550, 0.043)
      tone(at + 0.097, 0.23, 0.0028 * gain, orbit ? 983 : 780, orbit ? 1520 : 490)
    }
    spin(0.152)
    if (orbit) {
      spin(0.324, 0.82)
      spin(0.536, 1.11)
      softTap(0.793, 1450, 1.17)
      // A pawl ticks against the moving dial, then slows to a stop.
      softTap(1.784, 1210, 0.95)
      for (let j = 0; j < 10; j++)
        softTap(1.823 + 0.034 * j + 0.0078 * j * j, 2070 - j * 61, 0.59 - 0.036 * j)
      spin(3.844)
      spin(4.071)
    } else {
      softTap(0.418, 1130, 1.15)
      spin(2.061, 1.21)
      softTap(2.391, 920, 1.1)
      spin(4.01, 1.22)
    }
    softTap(4.345, orbit ? 1550 : 830, 1.22)
    noise(4.399, 0.22, 0.046, 220, 1770, 0.033)
  } else {
    const sword = blade.id === 'Sabre'
    noise(0.27, 0.34, 0.072, 120, 1540, 0.072)
    softTap(sword ? 0.64 : 0.55, 640, 0.86)
    if (sword) {
      // A short celesta phrase in D major. The pickup leads into the
      // fingertip trace (1.32–2.21 s), echoed on the returning glint.
      const bell = (at, pitch, length, gain = 1) => {
        tone(at, length, 0.031 * gain, pitch)
        tone(at, length * 0.55, 0.009 * gain, pitch * 2.001)
        tone(at, 0.115, 0.003 * gain, pitch * 3.97)
        tone(at + 0.082, length * 0.75, 0.005 * gain, pitch * 0.997)
      }
      bell(0.64, 440, 0.84, 0.7)
      bell(0.98, 587.33, 0.77, 0.86)
      bell(1.39, 739.99, 0.65)
      bell(1.66, 880, 0.4, 0.89)
      bell(1.817, 987.77, 0.41)
      bell(1.988, 880, 0.42, 0.85)
      bell(2.21, 1174.66, 1.14)
      bell(2.72, 987.77, 0.72, 0.76)
      bell(3.06, 739.99, 0.71, 0.71)
      bell(3.33, 659.26, 0.43, 0.85)
      bell(3.49, 880, 0.5, 0.94)
      bell(3.66, 587.33, 1.25)
      // Soft fifths below the melody keep the final note ringing
      // through the return to guard. All voices share inspect cancellation.
      for (const [at, root] of [
        [0.64, 146.83],
        [1.39, 246.94],
        [2.21, 196],
        [3.06, 220],
        [3.66, 146.83],
      ]) {
        tone(at, 1.22, 0.014, root)
        tone(at + 0.033, 1.1, 0.008, root * 1.5)
      }
      noise(2.77, 0.52, 0.081, 102, 1570, 0.19)
      tone(3.35, 0.362, 0.0034, 1273, 1460)
      noise(3.99, 0.48, 0.095, 150, 1520, 0.09)
      tone(4.117, 0.32, 0.0043, 1095, 741)
    } else if (blade.id === 'Machete') {
      for (const at of [1.119, 1.528]) {
        softTap(at, 457, 1.26)
        tone(at, 0.166, 0.007, 682, 534)
        noise(at - 0.051, 0.16, 0.049, 145, 1340, 0.036)
      }
      noise(2.342, 0.457, 0.083, 127, 1230, 0.157)
      noise(2.837, 0.55, 0.076, 167, 1843, 0.143)
      softTap(3.376, 552, 1.1)
      noise(4.103, 0.45, 0.097, 120, 1640, 0.113)
    } else {
      softTap(1.314, 1136, 0.73)
      noise(2.684, 0.34, 0.084, 190, 1910, 0.076)
      noise(2.911, 0.25, 0.051, 780, 3460, 0.04)
      softTap(3.25, 860, 1.32)
      noise(3.246, 0.25, 0.072, 120, 1390, 0.017)
      tone(3.262, 0.24, 0.004, 1410, 1230)
    }
    softTap(4.426, 630, 0.79)
  }
}
