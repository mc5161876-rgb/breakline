// Air around the pilings is stereo. These distant sounds stay in the middle
// so neither side suggests a nearby opponent. Independent timing separates
// them from the recorded waves, machinery and the much shorter wind layer.
export function* rigPhrases(context) {
  const rate = 12000
  const buffer = context.createBuffer(1, Math.round(rate * 57.283), rate)
  const samples = buffer.getChannelData(0)
  const { PI, sin, exp } = Math
  let seed = 74915
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1

  // A low, soft rush at the flare stack. The broad pressure wave builds
  // before the brighter hiss. Slow turbulence breaks up each long exhale.
  for (const [start, length, gain] of [
    [0.64, 4.93, 0.011],
    [12.78, 3.92, 0.014],
    [22.63, 6.23, 0.012],
    [34.48, 4.37, 0.009],
    [45.74, 5.81, 0.014],
    [51.27, 2.91, 0.009],
  ]) {
    let low = 0,
      roar = 0,
      spray = 0,
      gust = 0
    const first = Math.round(start * rate),
      count = Math.round(length * rate)
    for (let i = 0; i < count; i++) {
      const t = i / rate,
        u = i / count
      const air = noise()
      low += 0.021 * (air - low)
      roar += 0.136 * (air - roar)
      spray += 0.43 * (air - spray)
      gust += 0.006 * (noise() - gust)
      const bloom = sin(PI * u) ** 2
      const force = 0.91 + 0.11 * sin(11.7 * t + sin(3.53 * t)) + 1.85 * gust
      const pressure = (roar - low) * force
      const hiss = (spray - roar) * (0.034 + 0.21 * u) * bloom
      samples[first + i] += gain * bloom * (pressure + hiss)
      if ((i & 8191) === 8191) yield
    }
  }

  // Varied descending cries. A rough throat, a bent fundamental and soft
  // delayed reflections keep them distinct from a clean menu notification.
  for (const [start, length, hz, gain] of [
    [5.97, 0.83, 781, 0.0028],
    [6.86, 0.52, 723, 0.0022],
    [18.31, 0.64, 858, 0.0016],
    [28.77, 0.91, 703, 0.0026],
    [29.72, 0.47, 681, 0.0021],
    [30.28, 0.34, 652, 0.0017],
    [41.53, 0.77, 797, 0.0021],
    [43.92, 0.51, 878, 0.0015],
  ]) {
    let phase = 0,
      breath = 0,
      rough = 0
    const first = Math.round(start * rate),
      count = Math.round(length * rate)
    for (let i = 0; i < count; i++) {
      const t = i / rate,
        u = i / count
      const air = noise()
      rough += 0.095 * (air - rough)
      breath += 0.43 * (air - breath)
      const glide = 1.09 - 0.49 * exp(-14 * u) - 0.47 * u * u
      const tremor = 0.022 * sin(88 * t + 1.21 * sin(29 * t)) + 0.037 * rough
      phase += (2 * PI * hz * (glide + tremor)) / rate
      const voice = sin(phase) + (0.63 - 0.31 * u) * sin(2 * phase) + 0.21 * sin(3 * phase)
      const envelope = sin(PI * u) * (1 - exp(-20 * u)) * (1.18 - 0.47 * u)
      const cry = gain * envelope * ((1 + 0.53 * rough) * voice + 0.27 * (breath - rough))
      samples[first + i] += cry
      samples[first + i + 709] += cry * 0.22
      samples[first + i + 1997] += cry * 0.084
    }
    yield
  }
  return buffer
}
