import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { dt } from '../public/arena.js'
import { spasCycleTicks, spasShellTicks } from '../public/duel.js'
import { synthesize, voiceFor } from '../public/sound-voices.js'
import { weaponHandling } from '../public/match-sound.js'

const location = { style: 'Spas', space: 'flare', pan: 0.42, gain: 0.6 }

test('SPAS pump and consecutive shells follow timer edges once, even across snapshot gaps', () => {
  const calls = []
  const play = (cue, options, at) => {
    const { offset, reloadTotal, empty, shell, ...rest } = options
    if (cue === 'reload') {
      assert.equal(reloadTotal, spasShellTicks)
      assert.equal(empty, false)
      assert.equal(shell, calls.length + 4)
    }
    assert.deepEqual(rest, location)
    calls.push([cue, Math.round((at - offset) / dt)])
  }
  let prev = { cycle: 0, reload: 0, shot: 0, ammo: 6 }
  // One pump followed by three shell timers. Drop every other snapshot,
  // skip a timer wrap and apply a duplicate snapshot at each step.
  for (let tick = 0; tick <= spasCycleTicks + 3 * spasShellTicks; tick += 2) {
    const load = tick - spasCycleTicks
    if (load > 14 && load < spasShellTicks + 12) continue
    const p = {
      cycle: Math.max(0, -load),
      reload: load >= 0 && load < 3 * spasShellTicks ? spasShellTicks - (load % spasShellTicks) : 0,
      shot: 1,
      ammo: 5 + Math.max(0, Math.floor(load / spasShellTicks)),
    }
    weaponHandling(play, p, prev, location, tick * dt)
    weaponHandling(play, p, p, location, tick * dt)
    prev = p
  }
  assert.deepEqual(calls, [
    ['cycle', 9],
    ['reload', spasCycleTicks],
    ['reload', spasCycleTicks + spasShellTicks],
    ['reload', spasCycleTicks + 2 * spasShellTicks],
  ])
})

test('no magazine-ready click on a cancelled insert or rack after death or switching away', () => {
  const prev = { reload: 24, cycle: 0 }
  const shot = { reload: 0, cycle: spasCycleTicks, shot: 2 }
  weaponHandling(assert.fail, shot, prev, location)
  for (const state of [{ knife: true }, { sidearm: true }, { hp: 0 }])
    weaponHandling(assert.fail, { ...shot, cycle: spasCycleTicks - 10, ...state }, shot, location)
})

test('SPAS has six distinct full-volume takes with recorded detail and a dry fallback', async () => {
  assert.equal(voiceFor('Spas'), 'Spas')
  // Load the packaged PCM bank without opening an audio device.
  const { window, fetch } = globalThis
  let props
  try {
    globalThis.window = globalThis
    globalThis.fetch = async () =>
      new Response(readFileSync(new URL('../public/footsteps.wav', import.meta.url)))
    props = await import('../public/footsteps.js?spas')
    assert(await props.footstepsReady)
  } finally {
    if (window === undefined) delete globalThis.window
    else globalThis.window = window
    globalThis.fetch = fetch
  }
  for (const rate of [44100, 48000, 96000]) {
    assert.deepEqual(synthesize(rate, 'Spas'), synthesize(rate, 'Spas', true))
    for (const [cue, min, max] of [
      ['shot', 0.066, 0.092],
      ['cycle', 0.017, 0.026],
      ['reload', 0.01, 0.015],
    ]) {
      const first = new Set()
      for (let take = 0; take < 6; take++) {
        const dry = synthesize(rate, 'Spas', false, take, cue)
        const wet = dry.slice()
        props.mixSpasDetail(wet, rate, cue, take)
        assert.notDeepEqual(wet, dry)
        first.add(dry[100])
        for (const clip of [dry, wet]) {
          assert(clip[0] === 0 && clip.at(-1) === 0)
          let sum = 0, peak = 0
          for (const x of clip) {
            sum += x * x
            peak = Math.max(peak, Math.abs(x))
          }
          const level = Math.sqrt(sum / rate)
          assert(peak < 1 && level > min && level < max, cue + ' at ' + rate)
        }
      }
      assert.equal(first.size, 6)
    }
  }
})
