import assert from 'node:assert/strict'
import { setup } from './browser.js'

// Run real Web Audio on the machine's silent clock. No speakers or microphone.
const { url, tab, done } = await setup()
try {
  const p = await tab(1040, 670)
  p.setDefaultTimeout(20000)
  await p.addInitScript(() => {
    const voices = (window.voices = [])
    for (const kind of [AudioBufferSourceNode, OscillatorNode]) {
      const original = kind.prototype.start
      kind.prototype.start = function (...args) {
        if (this.loop || this instanceof OscillatorNode) {
          const v = {
            ended: false,
            rate: this.buffer?.sampleRate,
            length: this.buffer?.duration,
            hz: this.frequency?.value,
          }
          voices.push(v)
          this.addEventListener(
            'ended',
            () => {
              v.ended = true
            },
            { once: true },
          )
        }
        return original.call(this, ...args)
      }
    }
  })
  await p.goto(url + '/?map=oilrig')
  await p.waitForSelector('#action:enabled')
  await p.check('#free-cursor')
  await p.click('#practice')
  const rigVoices = () =>
    p.waitForFunction(
      () =>
        voices.some((v) => v.length > 50 && v.rate === 12000 && !v.ended) &&
        voices.some((v) => v.hz > 40 && !v.ended),
    )
  const quiet = () => p.waitForFunction(() => voices.every((v) => v.ended))
  await rigVoices()
  for (const map of ['solstice', 'oilrig', 'freighter', 'oilrig']) {
    await p.keyboard.press('Escape')
    await p.waitForSelector('#menu:visible')
    await quiet()
    await p.click(`#maps [data-map="${map}"]`)
    await p.waitForSelector(`#world[data-map="${map}"]`)
    await p.click('#action')
    await p.waitForSelector('#hud:visible')
    if (map === 'oilrig') await rigVoices()
    else {
      await p.waitForFunction(() => voices.some((v) => v.rate === 24000 && !v.ended))
      assert.ok(await p.evaluate(() => !voices.some((v) => v.rate === 12000 && !v.ended)))
    }
  }
  await p.keyboard.press('Escape')
  await quiet()

  // Same recording, different oscillator and detail graphs. Change spaces
  // with no intervening silence and again before asynchronous setup finishes.
  await p.evaluate(async () => {
    const { createSound } = await import('/sound.js')
    const s = (window.effect = createSound())
    if (!(await s.unlock())) throw Error('Could not start Web Audio')
    s.setAmbience('oilrig')
    s.setAmbience('freighter')
    s.setAmbience('oilrig')
  })
  await rigVoices()
  await p.evaluate(() => effect.setAmbience('solstice'))
  await p.waitForFunction(() => voices.every((v) => v.rate !== 12000 || v.ended))
  assert.ok(await p.evaluate(() => voices.some((v) => v.rate === 24000 && !v.ended)))
  await p.evaluate(() => effect.setAmbience('oilrig'))
  await rigVoices()
  await p.evaluate(() => effect.setVolume(0))
  await quiet()
  console.log('Oil Rig map swaps, immediate coast transitions, menu shutdown and mute verified.')

  const check = await p.evaluate(async () => {
    const { createSound } = await import('/sound.js')
    const { prepareAmbience } = await import('/sound-ambience.js')
    await prepareAmbience('oilrig')
    const rate = 48000,
      duration = 10
    Object.defineProperty(performance, 'now', { value: () => 0, configurable: true })
    const ctx = new OfflineAudioContext(2, rate * duration, rate)
    const s = createSound(ctx)
    if (!(await s.unlock())) throw Error('Could not start offline audio')
    s.setAmbience('oilrig')
    // Test through the first low swell, then through the two distant calls.
    const times = [2.04, 2.87, 3.65, 6.19, 6.7, 7.22]
    times.forEach((at, foot) =>
      s.play(
        'walk',
        {
          space: 'oilrig',
          material: 'metal',
          speed: 2.52,
          pan: foot % 2 ? 0.77 : -0.77,
          foot,
        },
        at,
      ),
    )
    const mix = await ctx.startRendering()
    return times.map((at, index) => {
      const energy = [0, 1].map((i) => {
        const data = mix.getChannelData(i)
        const begin = Math.round(at * rate)
        let sum = 0
        for (let j = begin; j < begin + 0.14 * rate; j++) sum += data[j] ** 2
        return sum
      })
      return 10 * Math.log10(energy[index % 2] / energy[1 - (index % 2)])
    })
  })
  console.log(
    'Minimum channel separation during quiet footsteps',
    Math.min(...check).toFixed(1),
    'dB',
  )
  assert.ok(
    check.every((db) => Number.isFinite(db) && db > 3),
    String(check),
  )
} finally {
  await done()
}
