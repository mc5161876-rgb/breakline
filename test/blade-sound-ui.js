import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { setup } from './browser.js'

const { tab, url, done } = await setup()
try {
  const page = await tab()
  await page.route('**/knife-foley', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><title>Knife audio check</title>',
    }),
  )
  await page.goto(url + '/knife-foley')
  const { samples, passes } = await page.evaluate(async (exportAudio) => {
    const { createSound } = await import('/sound.js')
    const { passesReady } = await import('/blade-pass.js')
    if (!(await passesReady)) throw Error('No blade recordings')
    const hz = 48000
    const names = ['Shear', 'Undertow', 'Karambit', 'Sabre']
    const events = []
    for (let i = 0; i < names.length; i++) {
      for (let j = 0; j < 2; j++)
        events.push({
          time: i * 1.62 + j * 0.69,
          style: names[i],
          reverse: j === 1,
        })
    }
    // A remote sound at a fixed bearing should stay to the right.
    const stop = names.length * 1.62
    events.push({ time: stop, style: 'Shear', pan: 0.6 })
    const ctx = new OfflineAudioContext(2, Math.ceil(hz * (stop + 1)), hz)
    const bus = createSound(ctx)
    if (!(await bus.unlock())) throw Error('No offline mix')
    for (const { time, ...options } of events) bus.play('swing', options, time)
    const clip = await ctx.startRendering()
    const L = clip.getChannelData(0),
      R = clip.getChannelData(1)
    function balance(start, end) {
      let l = 0,
        r = 0
      for (let i = Math.round(start * hz); i < Math.round(end * hz); i++) {
        l += L[i] ** 2
        r += R[i] ** 2
      }
      return (r - l) / (l + r)
    }
    const passes = events.map(({ time, style, reverse, pan }) => ({
      style,
      reverse,
      pan,
      early: balance(time + 0.18, time + 0.27),
      late: balance(time + 0.334, time + 0.391),
      back: balance(time + 0.46, time + 0.513),
    }))
    let samples = ''
    if (exportAudio) {
      const pcm = new Int16Array(2 * Math.round(hz * stop))
      for (let i = 0; i < pcm.length / 2; i++) {
        pcm[i * 2] = L[i] * 32767
        pcm[i * 2 + 1] = R[i] * 32767
      }
      const octets = new Uint8Array(pcm.buffer)
      for (let j = 0; j < octets.length; j += 16384)
        samples += String.fromCharCode(...octets.subarray(j, j + 16384))
    }
    return { samples: btoa(samples), passes }
  }, !!process.env.BLADE_AUDIO)
  for (const { style, reverse, pan, early, late, back } of passes) {
    if (pan) {
      assert(early > 0.5 && late > 0.5 && back > 0.5)
      continue
    }
    const direction = reverse ? -1 : 1
    assert(early * direction > 0.1 && late * direction < -0.1, style + ' ' + [early, late])
    // The other hand guards. There is only one audible crossing.
    assert(back * direction < 0)
  }
  if (process.env.BLADE_AUDIO)
    await writeFile(process.env.BLADE_AUDIO, Buffer.from(samples, 'base64'))
  console.log(
    'Stereo cuts cross in alternating directions, paired blades return, remote swings keep their bearings',
  )
} finally {
  await done()
}
