import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { synthesize } from '../public/sound-voices.js'

const styles = ['Swift', 'Surge', 'Cove', 'Ember', 'Delta', 'Ridge', 'Quarry']
const delayed = Promise.withResolvers()

// Start the actual sampler and mixer against a delayed local file. The
// context below captures mono buffers only. There is no audio device.
const { window, fetch } = globalThis
let library, createSound
try {
  globalThis.window = globalThis
  globalThis.fetch = (path) => {
    if (path === './skin-foley.wav')
      return Promise.resolve(new Response(readFileSync('public/skin-foley.wav')))
    if (path === './reload-foley.wav')
      return Promise.resolve(new Response(readFileSync('public/reload-foley.wav')))
    if (path === './blade-passes.wav')
      return Promise.resolve(new Response(readFileSync('public/blade-passes.wav')))
    assert.equal(path, './footsteps.wav')
    return delayed.promise
  }
  library = await import('../public/footsteps.js')
  ;({ createSound } = await import('../public/sound.js'))
} finally {
  if (window === undefined) delete globalThis.window
  else globalThis.window = window
  globalThis.fetch = fetch
}

function mixer(sampleRate = 48000) {
  const built = [],
    played = []
  const node = () => ({
    connect: (next) => next,
    gain: { setTargetAtTime() {} },
    stop() {},
    start() {
      played.push(this.buffer)
    },
  })
  const context = {
    sampleRate,
    state: 'running',
    createGain: node,
    createWaveShaper: node,
    createBufferSource: node,
    createBuffer(channels, length, rate) {
      assert.equal(channels, 1)
      const data = new Float32Array(length)
      const clip = {
        sampleRate: rate,
        getChannelData: () => data,
        copyToChannel: (x) => data.set(x),
      }
      built.push(clip)
      return clip
    },
  }
  return { sound: createSound(context), context, built, played }
}

const pending = mixer()
const started = pending.sound.unlock()
const idle = globalThis.requestIdleCallback
try {
  globalThis.requestIdleCallback = (callback) => callback()
  pending.sound.setAmbience('spillway')
  pending.sound.prepare('spillway', { style: 'Delta', suppressed: true })
  pending.sound.play('shot', { style: 'Swift', suppressed: true })
} finally {
  if (idle === undefined) delete globalThis.requestIdleCallback
  else globalThis.requestIdleCallback = idle
}
delayed.resolve(new Response(readFileSync(new URL('../public/footsteps.wav', import.meta.url))))
assert(await started)
assert(await library.footstepsReady)

test('dry fallback works immediately and a prepared fallback yields to the recording', () => {
  const { sound, played, built } = pending
  assert.equal(built.length, 2)
  assert.equal(played.length, 1)
  const dry = synthesize(48000, 'Delta', true, 0)
  assert.deepEqual(built[0].getChannelData(), dry)
  assert.deepEqual(played[0].getChannelData(), synthesize(48000, 'Swift', true, 0))
  sound.play('shot', { style: 'Delta', suppressed: true })
  const wet = played[1].getChannelData()
  assert.notDeepEqual(wet, dry)
  library.mixQuietDetail(dry, 48000, 'Delta', 0)
  assert.deepEqual(wet, dry)
})

test('recorded detail stays behind the dry attack and finishes inside its tail', () => {
  for (const rate of [44100, 48000, 96000])
    for (const style of styles)
      for (let take = 0; take < 12; take++) {
        const dry = synthesize(rate, style, true, take)
        const wet = dry.slice()
        library.mixQuietDetail(wet, rate, style, take)
        let power = 0,
          detail = 0,
          early = 0,
          late = 0,
          peak = 0
        for (let i = 0; i < wet.length; i++) {
          const delta = (wet[i] - dry[i]) ** 2
          detail += delta
          power += dry[i] ** 2
          peak = Math.max(peak, Math.abs(wet[i]))
          if (i < rate * 0.005) early += delta
          if (i > rate * 0.08) late += delta
        }
        assert.equal(early + late, 0)
        const ratio = Math.sqrt(detail / power)
        assert(
          ratio > 0.085 && ratio < 0.23 && peak < 0.48,
          style + ' take ' + take + ' at ' + rate,
        )
      }
})

test('each quiet style shuffles cached takes without replaying the recent five', async () => {
  for (const style of styles) {
    const { sound, built, played } = mixer()
    await sound.unlock()
    const choice = { style, suppressed: true }
    sound.setVolume(0)
    sound.play('shot', choice)
    assert.equal(built.length, 0)
    sound.setVolume(1)
    for (let i = 0; i < 60; i++) {
      sound.play('shot', choice)
      assert(!played.slice(-6, -1).includes(played[i]))
      if (i % 12 === 11) assert.equal(new Set(played.slice(-12)).size, 12)
    }
    assert.equal(built.length, 12)
    const order = played.map((clip) => built.indexOf(clip))
    assert.notDeepEqual(order.slice(0, 12), order.slice(12, 24))
    assert.equal(new Set(built.map((clip) => clip.getChannelData()[91])).size, 12)
  }
})

test('interleaving quiet cues preserves full voices and all contact random draws', async (t) => {
  function seeded() {
    let n = 2935
    return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  t.mock.method(Math, 'random', seeded())
  const reference = library.footsteps(seeded())
  const { sound, context, played } = mixer()
  await sound.unlock()
  for (let i = 0; i < 12; i++) {
    sound.play('shot', { style: 'Ember', suppressed: true })
    sound.play('shot', { style: 'Ember' })
    assert.deepEqual(played.at(-1).getChannelData(), synthesize(48000, 'Ember', false, i % 4))
    for (const action of ['step', 'impact-steel', 'impact-wood', 'impact-stone']) {
      sound.play(action, { material: 'wood', foot: i })
      assert.deepEqual(
        played.at(-1).getChannelData(),
        reference(context, action, 'wood', i).getChannelData(),
      )
    }
  }
})

test('five finish stems follow each gun without altering dry clips or timer lengths', async () => {
  const paints = ['Void Bloom', 'Sunvault', 'Sunvault II', 'Riptide', 'Death Knell']
  for (const style of [...styles, 'Spas', 'Deagle', 'Tempest']) {
    const inspect =
      style === 'Cove' ? 'inspectHandgun' : style === 'Tempest' ? 'inspectTempest' : 'inspectGun'
    const actions = ['shot', 'draw', inspect, 'reload']
    const groups = actions.map(() => [])
    const { sound, played } = mixer(44100)
    assert(await sound.unlock())
    for (const finish of ['Standard', ...paints, 'Standard']) {
      played.length = 0
      for (const [i, name] of actions.entries()) {
        sound.play(name, { style, wardrobe: { paint: 'Void Bloom', ['paint' + style]: finish } })
        assert.equal(played.length, i + 1)
        groups[i].push(played[i].getChannelData())
      }
      // Cycle back to the same dry take.
      for (let j = 1; j < (style === 'Spas' ? 6 : 4); j++) sound.play('shot', { style })
    }
    for (const [i, group] of groups.entries()) {
      const dry = group[0]
      assert(group.pop() === dry)
      for (const [j, clip] of group.entries()) {
        assert.equal(clip.length, dry.length)
        assert(clip.every(Number.isFinite))
        for (let k = 0; k < j; k++)
          assert(
            !Buffer.from(clip.buffer).equals(Buffer.from(group[k].buffer)),
            style + ' ' + actions[i] + ' ' + paints[j - 1],
          )
      }
    }
  }
})
