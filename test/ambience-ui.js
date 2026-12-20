import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
const save = process.env.BREAKLINE_AMBIENCE_CAPTURE
try {
  const p = await tab()
  const target = url + '/ambience-check'
  await p.route(target, (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><button>Listen</button>',
    }),
  )
  await p.goto(target)
  await p.evaluate(async () => {
    const { prepareAmbience } = await import('/sound-ambience.js')
    const { createSound } = await import('/sound.js')
    const streams = [],
      requests = []
    let release
    const loading = new Promise((resolve) => (release = resolve))
    const local = window.fetch
    window.fetch = async (path, ...args) => {
      requests.push(path)
      if (path.endsWith('spillway.m4a')) await loading
      if (path.endsWith('highline.m4a')) return new Response('', { status: 404 })
      return local(path, ...args)
    }
    const begin = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
      if (this.loop) {
        const item = { rate: this.buffer.sampleRate, offset, ended: false }
        streams.push(item)
        this.addEventListener('ended', () => (item.ended = true))
      }
      return begin.call(this, when, offset, ...rest)
    }
    const sound = createSound()
    window.probe = { prepareAmbience, streams, requests, release, sound }
    document.querySelector('button').onclick = async () => {
      await sound.unlock()
      sound.setAmbience('spillway')
    }
  })
  assert.deepEqual(await p.evaluate(() => probe.requests), [])
  await p.click('button')
  await p.waitForFunction(() => probe.requests.length)
  const live = await p.evaluate(async () => {
    const { sound, requests, streams, release, prepareAmbience } = probe
    sound.setVolume(0)
    release()
    await prepareAmbience('spillway')
    const muted = streams.length
    sound.setVolume(0.7)
    sound.setAmbience('spillway')
    sound.setAmbience('mercato')
    sound.setAmbience('arcade')
    await prepareAmbience('mercato')
    sound.setAmbience('mercato')
    sound.setAmbience(null)
    sound.setAmbience('mercato')
    sound.setAmbience('highline')
    const fallback = (await prepareAmbience('highline')) === null
    sound.setAmbience(null)
    return { muted, requests, streams, fallback }
  })
  assert.equal(live.muted, 1, 'A stale fetch restarted ambience while muted')
  assert(live.fallback)
  assert.deepEqual(live.requests, [
    './ambience-spillway.m4a',
    './ambience-mercato.m4a',
    './ambience-highline.m4a',
  ])
  assert.deepEqual(
    live.streams.map((n) => n.rate),
    [16000, 24000, 16000, 24000, 24000, 16000],
  )
  assert(Math.abs(live.streams[3].offset - live.streams[4].offset) > 10)
  await p.waitForFunction(() => probe.streams.every((n) => n.ended))
  console.log(
    'Verified lazy loading, cancellation, fallback, covered arcade transitions and shutdown',
  )

  await p.reload()
  for (const [map, material] of [
    ['spillway', 'concrete'],
    ['mercato', 'tile'],
    ['highline', 'snow'],
    ['oilrig', 'metal'],
  ]) {
    const result = await p.evaluate(
      async ({ map, material, save }) => {
        const { prepareAmbience } = await import('/sound-ambience.js')
        const { createSound } = await import('/sound.js')
        if (!(await (await import('/footsteps.js')).footstepsReady))
          throw Error('Missing step recordings')
        Object.defineProperty(performance, 'now', { value: () => 0, configurable: true })
        const rate = 48000
        async function render(space, steps) {
          let seed = 481526
          Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
          const ctx = new OfflineAudioContext(2, rate * 7, rate)
          const sound = createSound(ctx)
          await sound.unlock()
          sound.setAmbience(space)
          if (steps) {
            for (let i = 0; i < 6; i++) {
              const pan = i % 2 ? -0.095 : 0.095
              const cue = { space: map, material, foot: i, pan }
              sound.play('walk', { ...cue, speed: 2.52 }, 1.5 + i * 0.307)
              sound.play('step', { ...cue, speed: 5.6 }, 3.8 + i * 0.252)
            }
            sound.play('land', { space: map, material, impact: 5.4 }, 5.85)
          }
          const out = await ctx.startRendering()
          return [out.getChannelData(0), out.getChannelData(1)]
        }
        function db(channels, from = 1, to = 7) {
          let sum = 0
          for (const ch of channels)
            for (let i = Math.round(from * rate); i < Math.round(to * rate); i++) sum += ch[i] ** 2
          return 10 * Math.log10(sum / (2 * rate * (to - from)))
        }
        const dry = await render(null, true)
        const generated = await render(map, false)
        const before = save && (await render(map, true))
        const recording = await prepareAmbience(map)
        if (!recording) throw Error('Unable to decode ' + map)
        const { clip, start, end } = recording
        const gap = [0, 1].map((i) => {
          const data = clip.getChannelData(i)
          return Math.abs(
            data[Math.round(start * clip.sampleRate)] - data[Math.round(end * clip.sampleRate)],
          )
        })
        const layer = await render(map, false)
        const after = save && (await render(map, true))
        let peak = 0
        for (const ch of layer) for (const x of ch) peak = Math.max(peak, Math.abs(x))
        const arcade = map === 'mercato' ? db(await render('arcade', false)) : null
        function encode(pair) {
          const data = new Int16Array(pair[0].length * 2)
          for (let i = 0; i < pair[0].length; i++) {
            const fade = Math.min(1, (pair[0].length - i) / 7200)
            for (let j = 0; j < 2; j++) data[2 * i + j] = Math.round(pair[j][i] * 32767 * fade)
          }
          const bytes = new Uint8Array(data.buffer)
          let s = ''
          for (let i = 0; i < bytes.length; i += 32768)
            s += String.fromCharCode(...bytes.subarray(i, i + 32768))
          return btoa(s)
        }
        return {
          map,
          duration: end - start,
          gap,
          generated: db(generated),
          recorded: db(layer),
          peak: 20 * Math.log10(peak),
          walk: db(dry, 1.5, 3.35),
          run: db(dry, 3.8, 5.35),
          arcade,
          pcm: save && [encode(before), encode(after)],
        }
      },
      { map, material, save: !!save },
    )
    const { pcm, ...m } = result
    console.log(m)
    assert(m.duration >= 60 && m.gap.every((n) => n < 1e-7))
    assert(m.recorded > -63 && m.recorded < m.generated + 1.5 && m.peak < -32)
    assert(m.walk > m.recorded + 5 && m.run > m.recorded + 13)
    if (m.arcade !== null) assert(m.arcade < m.recorded - 7)
    if (save)
      await writeFile(
        join(save, map + '.s16'),
        Buffer.concat(pcm.map((x) => Buffer.from(x, 'base64'))),
      )
  }
} finally {
  await done()
}
