import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { size } from '../public/footstep-bank.js'
import { spawn } from '../public/arena.js'
import { duelDefaults, snapshotTicks, stepPlayer } from '../public/duel.js'
import { footCurve, stridePose } from '../public/gait.js'
import { movementSounds } from '../public/match-sound.js'
import { createSound } from '../public/sound.js'

const surfaces = ['concrete', 'metal', 'tile', 'wood', 'gravel', 'snow']

// Feed real simulation snapshots to the audio bridge at both game and network rates.
function traverse(map, start, interval, ticks, keys) {
  const p = { ...spawn(0, map), hp: 100, bloom: 0, ...start }
  const config = { ...duelDefaults, speed: 5.6 }
  const contacts = []
  const move = movementSounds((action, cue) => {
    if (cue.foot !== undefined) {
      const side = cue.foot % 2 ? -1 : 1
      assert.equal(Math.sign(cue.pan), side)
      assert(footCurve(stridePose(p, p.gait), side).planted)
    }
    contacts.push({ action, ...cue })
  })
  let previous = { ...p }
  for (let tick = 1; tick <= ticks; tick++) {
    stepPlayer(p, keys(tick), config)
    if (tick % interval) continue
    move(0, p, previous, {}, map, (tick * 1000) / 60)
    previous = { ...p }
  }
  return contacts
}

test('boots alternate between the Spillway drain and concrete through a walk-to-run change', () => {
  for (const interval of [1, snapshotTicks]) {
    const steps = traverse('spillway', { x: 7.2, z: 7.75 }, interval, 180, (t) =>
      t < 100 ? 33 : 1,
    )
    assert(steps.filter((c) => c.action === 'walk').length >= 5)
    assert(steps.filter((c) => c.action === 'step').length >= 4)
    for (const [i, c] of steps.entries()) {
      assert.equal(c.foot, i + 1)
      assert.equal(c.material, c.foot % 2 ? 'concrete' : 'metal')
      assert(c.action === 'walk' ? c.speed <= 2.53 : c.speed > 5)
    }
  }
})

test('a drop, a running jump and a blocked stride each have the right contacts', () => {
  for (const interval of [1, snapshotTicks]) {
    const bin = traverse('mercato', { x: 4.05, y: 1.12, z: 9.15 }, interval, 146, () => 33)
    const landing = bin.findIndex((c) => c.action === 'land')
    assert(landing >= 4 && landing < bin.length - 2)
    assert.equal(bin[landing].material, 'tile')
    assert(bin[landing].impact > 5)
    assert(bin.slice(0, landing).every((c) => c.action === 'walk' && c.material === 'wood'))
    assert(bin.slice(landing + 1).every((c) => c.action === 'walk' && c.material === 'tile'))

    // Run off the ballast, clear the rail and land just before the next
    // stride boundary. Holding forward into the container must stay silent.
    const yard = traverse(
      'highline',
      { x: 6.17, z: 20.75, yaw: -Math.PI / 2 },
      interval,
      110,
      (t) => (t === 13 ? 17 : 1),
    )
    assert.deepEqual(
      yard.map((c) => [c.action, c.material]),
      [
        ['step', 'gravel'],
        ['jump', 'gravel'],
        ['land', 'snow'],
      ],
    )
  }
})

test('a landing suppresses only its own imminent footfall, even when another player steps', () => {
  const starts = []
  const move = movementSounds((action, cue) => starts.push([action, cue.pan, cue.foot]))
  const p = { ...spawn(0), hp: 100, gait: 1.96 * Math.PI, vz: -5.6 }
  const contact = { ...p, z: p.z - 0.1, gait: 2.03 * Math.PI }
  move(0, p, { ...p, on: false, vy: -5 }, {}, 'spillway', 0)
  move(1, contact, p, { pan: -0.67 }, 'spillway', 16)
  move(0, contact, p, {}, 'spillway', 16)
  move(0, contact, contact, {}, 'spillway', 32)
  assert.deepEqual(starts, [
    ['land', undefined, undefined],
    ['step', -0.67, 2],
  ])
  move(0, { ...contact, z: contact.z - 0.14, gait: 3.03 * Math.PI }, contact, {}, 'spillway', 280)
  assert.equal(starts.length, 3)
  assert.equal(starts.at(-1)[2], 3)
})

// Use a fresh module instance for each simulated fetch. Leave the ordinary
// Node import used by createSound above bank-free to test its fallback.
async function bank(id, response, loading) {
  const { window, fetch } = globalThis
  let requested
  globalThis.window = globalThis
  globalThis.fetch = async (url) => {
    requested = url
    return response()
  }
  try {
    const module = await import('../public/footsteps.js?' + id)
    assert.equal(requested, './footsteps.wav')
    loading?.(module)
    await module.footstepsReady
    return module
  } finally {
    if (window === undefined) delete globalThis.window
    else globalThis.window = window
    globalThis.fetch = fetch
  }
}

const wav = readFileSync(new URL('../public/footsteps.wav', import.meta.url))
const local = await bank(
  'recordings',
  () => new Response(wav, { headers: { 'Content-Type': 'audio/wav' } }),
)
assert.equal(await local.footstepsReady, true)

// Only capture source buffers. Browser tests exercise the rest of Web Audio.
function createBuffer(channels, length, sampleRate) {
  assert.equal(channels, 1)
  const data = new Float32Array(length)
  return { sampleRate, getChannelData: () => data, copyToChannel: (samples) => data.set(samples) }
}

function seeded() {
  let n = 810
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
}

test('a mixer created before download uses the next recorded contact as soon as it arrives', async () => {
  const { promise, resolve } = Promise.withResolvers()
  let play
  const mod = await bank(
    'slow',
    () => promise,
    ({ footsteps }) => {
      play = footsteps(seeded())
      assert.equal(play({ createBuffer }, 'step', 'wood'), null)
      resolve(new Response(wav))
    },
  )
  assert.equal(await mod.footstepsReady, true)
  const first = play({ createBuffer }, 'step', 'wood', 0)
  assert(measure(first).level > 0.01)
})

test('a changed recording fails its digest even if the waveform remains playable', async () => {
  const changed = Buffer.from(wav)
  changed[100] ^= 1
  const mod = await bank('changed', () => new Response(changed))
  assert.equal(await mod.footstepsReady, false)
})

test('LAN clients without Web Crypto still reject silent or damaged recordings', async (t) => {
  t.mock.getter(globalThis, 'crypto', () => ({}))
  const valid = await bank('lan', () => new Response(wav))
  assert.equal(await valid.footstepsReady, true)

  for (const [id, response] of [
    [
      'offline',
      () => {
        throw Error('offline')
      },
    ],
    ['partial', () => new Response(wav.subarray(0, -2))],
    ['invalid', () => new Response(Buffer.alloc(wav.length))],
    ['silent', () => new Response(Buffer.from(wav).fill(0, 44))],
    ['silent-take', () => new Response(Buffer.from(wav).fill(0, 44, 44 + size * 2))],
  ]) {
    const mod = await bank(id, response)
    assert.equal(await mod.footstepsReady, false, id)
    assert.equal(mod.footsteps()({ createBuffer }, 'step', 'concrete'), null)
  }
})

test('the procedural fallback remains audible without the bank and respects mute', async (t) => {
  t.mock.method(Math, 'random', seeded())
  const started = []
  const node = () => ({
    connect: (n) => n,
    gain: { setTargetAtTime() {} },
    playbackRate: { value: 1 },
    start() {
      started.push(this.buffer)
    },
  })
  const sound = createSound({
    sampleRate: 48000,
    createBuffer,
    createBufferSource: node,
    createGain: node,
    createWaveShaper: node,
  })
  assert(await sound.unlock())
  for (const action of ['walk', 'step', 'jump', 'land']) sound.play(action)
  sound.setVolume(0)
  sound.play('step')
  assert.equal(started.length, 4)
  for (const clip of started) {
    assert.equal(clip.sampleRate, 48000)
    assert(clip.getChannelData(0).some((n) => Math.abs(n) > 0.005))
  }
})

function correlation(a, b) {
  let xx = 0,
    xy = 0,
    yy = 0
  for (let i = 0; i < a.length; i++) {
    xx += a[i] ** 2
    xy += a[i] * b[i]
    yy += b[i] ** 2
  }
  return Math.abs(xy) / Math.sqrt(xx * yy)
}

test('even with pitch, timing, gain and side fixed, recent footsteps do not repeat', () => {
  for (const material of surfaces)
    for (const action of ['walk', 'step']) {
      const mix = local.footsteps(() => 0.5)
      const recent = []
      // Span two complete shuffles of even the largest recording group.
      for (let i = 0; i < 40; i++) {
        const data = mix({ createBuffer }, action, material, 0).getChannelData(0)
        for (const prior of recent)
          assert(correlation(data, prior) < 0.9, action + ' ' + material + ' take ' + i)
        recent.push(data)
        if (recent.length > 4) recent.shift()
      }
    }
})

// Normalize out volume before comparing the bass, high-frequency detail,
// early contact and decaying tail. These are regression signals for timbre.
function measure(clip) {
  const rate = clip.sampleRate,
    x = clip.getChannelData(0)
  assert.equal(rate, 32000)
  assert.equal(x[0], 0)
  assert.equal(x.at(-1), 0)
  const cutoff = 1 - Math.exp((-2 * Math.PI * 130) / rate)
  let power = 0,
    low = 0,
    bass = 0,
    detail = 0,
    early = 0,
    tail = 0,
    peak = 0
  for (let i = 1; i < x.length; i++) {
    const sample = x[i],
      energy = sample * sample
    power += energy
    peak = Math.max(peak, Math.abs(sample))
    low += (sample - low) * cutoff
    bass += low * low
    detail += (sample - x[i - 1]) ** 2
    if (i < rate * 0.035) early += energy
    if (i > rate * 0.11) tail += energy
  }
  assert(peak > 0.01 && peak < 0.95)
  return {
    level: Math.sqrt(power / rate),
    shape: [bass, detail, early, tail].map((v) => Math.sqrt(v / power)),
  }
}

function profile(action, material) {
  const mix = local.footsteps(seeded())
  const takes = Array.from({ length: 40 }, (_, i) =>
    measure(mix({ createBuffer }, action, material, i)),
  )
  const levels = takes.map((t) => t.level)
  assert(Math.max(...levels) < 1.3 * Math.min(...levels))
  return takes[0].shape.map((_, i) => takes.reduce((sum, t) => sum + t.shape[i], 0) / takes.length)
}

test('all six surfaces differ in tone and envelope after level matching at both speeds', () => {
  for (const action of ['walk', 'step']) {
    const profiles = Object.fromEntries(surfaces.map((m) => [m, profile(action, m)]))
    for (const [i, a] of surfaces.entries())
      for (const b of surfaces.slice(i + 1)) {
        const delta = profiles[a].map((x, j) => x - profiles[b][j])
        assert(Math.hypot(...delta) > 0.045, action + ': ' + a + ' and ' + b)
      }
    const { metal, concrete, tile, gravel, snow } = profiles
    assert(metal[3] > 1.4 * concrete[3], 'steel rings longer than the slab')
    assert(tile[1] > 1.2 * concrete[1], 'tile has a brighter attack')
    assert(gravel[1] > 1.1 * snow[1], 'gravel has more high-frequency texture')
    assert(snow[2] < 0.6 * tile[2], 'snow compresses more gradually')
  }
})

test('walking, running and landing retain distinct weight and dynamic range', () => {
  for (const material of surfaces) {
    const mix = local.footsteps(() => 0.5)
    const level = (action, impact) =>
      measure(mix({ createBuffer }, action, material, undefined, undefined, impact)).level
    const walk = level('walk'),
      run = level('step'),
      jump = level('jump')
    const lower = level('land', 2),
      higher = level('land', 8)
    assert(walk > 0.003 && walk * 2.2 < run && run < walk * 3.5)
    assert(jump > walk && jump < higher)
    assert(higher > 1.45 * lower && higher > 1.4 * run)
  }
})

// The original sidewalk session has a pronounced rubber whistle near the
// end of the take. A short-window tone check catches it even when the heel
// thump and cloth mask it under ordinary playback.
test('none of the shared soles rings at the source recording’s 5.2 kHz squeak', async () => {
  const { lengths, size, rate } = await import('../public/footstep-bank.js')
  const window = 384
  for (let take = 0; take < lengths.sole; take++) {
    let tone = 0,
      total = 0
    for (let i = 0; i + window <= size; i += window) {
      let real = 0,
        imag = 0
      for (let k = 0; k < window; k++) {
        const x = wav.readInt16LE(44 + 2 * (take * size + i + k))
        const phase = (2 * Math.PI * k * 5210) / rate
        real += x * Math.cos(phase)
        imag += x * Math.sin(phase)
        total += x * x
      }
      tone += (2 * (real * real + imag * imag)) / window
    }
    assert(tone / total < 0.01, 'audible rubber whistle in sole ' + take)
  }
})

test('an impact keeps its own material layers and varies even with a fixed mixer', () => {
  for (const finish of ['steel', 'stone', 'wood', 'tile', 'snow', 'gravel']) {
    const mix = local.footsteps(() => 0.5)
    const recent = []
    for (let i = 0; i < 24; i++) {
      const clip = mix({ createBuffer }, 'impact-' + finish)
      const { level } = measure(clip)
      assert(level > 0.01 && level < 0.031, finish + ' level ' + level)
      const samples = clip.getChannelData(0)
      for (const other of recent)
        assert(correlation(samples, other) < 0.96, finish + ' reused an impact')
      recent.push(samples)
      if (recent.length > 2) recent.shift()
    }
  }
})

test('grating, rail and plate or timber and sleeper use different recordings at matched volume', () => {
  for (const [surface, supports] of [
    ['metal', ['plate', 'grate', 'rail']],
    ['wood', ['crate', 'sleeper']],
  ]) {
    const samples = supports.map((support) =>
      local.footsteps(seeded())({ createBuffer }, 'walk', surface, 0, 2.52, null, support),
    )
    const levels = samples.map((clip) => measure(clip).level)
    assert(Math.max(...levels) < Math.min(...levels) * 1.25)
    for (const [idx, a] of samples.entries())
      for (const b of samples.slice(idx + 1)) {
        assert(correlation(a.getChannelData(0), b.getChannelData(0)) < 0.9)
      }
  }
})
