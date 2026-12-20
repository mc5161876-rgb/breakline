import { flagEvent } from './flag-ui.js'
import { dt } from './arena.js'
import { equipped } from './duel.js'
import {
  acousticSpace,
  activations,
  glassSounds,
  timberBreach,
  previousGear,
  movementSounds,
  spatial,
  playImpact,
  handlingSounds,
} from './match-sound.js'
import { swingStyle } from './blade-pass.js'
import { createSound } from './sound.js'

const sampleRate = 48000
const tail = 0.4

// Bake each perspective once, including the final contact under the held last
// frame. Playback, half speed and export can then share a sample clock and
// the same takes of the recorded footsteps. Never capture the live mixer.
async function mixReplay(frames, start, map, listenerSeat) {
  const duration = (frames.at(-1).tick - start) * dt + tail
  const offline = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate)
  const mix = createSound(offline)
  mix.setVolume(1)
  mix.setAmbience(acousticSpace(map, frames[0].players[listenerSeat]))
  if (!(await mix.unlock())) return null
  let at = 0,
    prevAt = 0,
    gait
  const handling = handlingSounds(mix.play)
  const movement = movementSounds((name, options) => {
    // Snapshots straddle a footfall. Interpolate the shared unwrapped
    // phase exactly as the replay pose does, down to the audio sample.
    let when = at
    if (options.foot !== undefined && gait.to > gait.from && gait.from > 0) {
      const t = (options.foot * Math.PI - gait.from) / (gait.to - gait.from)
      if (t >= 0 && t <= 1) when = prevAt + t * (at - prevAt)
    }
    if (when >= 0) mix.play(name, options, when)
  })
  for (let j = 1; j < frames.length; j++) {
    const frame = frames[j],
      last = frames[j - 1]
    at = (frame.tick - start) * dt
    prevAt = (last.tick - start) * dt
    const listener = frame.players[listenerSeat]
    const space = acousticSpace(map, listener)
    if (frame.flag) {
      const cue = flagEvent(last, frame, listenerSeat)
      if (cue) mix.play(cue, {}, at)
      if (frame.phase === 'match' && last.phase === 'live' && frame.flag.carrier != null)
        mix.play(
          frame.flag.carrier % 2 === listenerSeat % 2 ? 'flagWon' : 'flagLost',
          { gain: 0.95 },
          at,
        )
    }
    glassSounds(mix.play, map, listener, frame.boards, last.boards, at)
    for (const field of activations(frame.effects, last.effects))
      mix.play(field.kind, { ...spatial(listener, field), space }, at)
    for (const [i, raw] of frame.players.entries()) {
      const local = i === listenerSeat
      const p = equipped(raw),
        previous = previousGear(p, last.players[i])
      const appearance = frame.appearance[i]
      const location = {
        space,
        ...(appearance?.wardrobe ? { wardrobe: appearance.wardrobe } : {}),
        style: p.sidearm ? 'Cove' : (appearance?.style ?? 'Delta'),
        ...(local ? {} : spatial(listener, p)),
      }
      gait = { from: previous.gait, to: p.gait }
      movement(i, p, previous, location, map, at * 1000)
      if (p.shot > previous.shot) {
        const shotAt = ((frame.shots?.[i] ?? frame.tick) - start) * dt
        if (shotAt >= 0) {
          mix.play(
            'shot',
            {
              ...location,
              style: p.lastStyle ?? location.style,
              suppressed: p.lastSuppressed ?? appearance?.suppressed,
            },
            shotAt,
          )
          const impact = frame.surfaces?.[i]
          if (impact) playImpact(mix.play, map, listener, impact.material, impact.point, shotAt)
          if (local && p.impact?.hit) mix.play(p.impact.headshot ? 'headshot' : 'hit', {}, shotAt)
        }
      }
      handling(i, p, previous, location, at)
      if (local && (p.hp < previous.hp || p.armor < previous.armor)) mix.play('hurt', {}, at)
      if (local && p.armor > previous.armor) mix.play('armor', {}, at)
      const stroke = frame.strokes[i]
      // Restore any trailing whoosh cut by the rolling replay window.
      if (j === 1 && last.strokes[i]) {
        const initial = last.strokes[i]
        const when = (initial.start - start) * dt
        if (when > -0.7)
          mix.play(
            'swing',
            {
              ...location,
              style: initial.style ?? swingStyle(previous, last.appearance[i]),
              reverse: local ? initial.reverse : undefined,
              offset: Math.max(0, -when),
            },
            Math.max(0, when),
          )
      }
      if (stroke && stroke.start !== last.strokes[i]?.start) {
        const when = (stroke.start - start) * dt
        mix.play(
          'swing',
          {
            ...location,
            style: swingStyle(p, appearance),
            reverse: local ? stroke.reverse : undefined,
            offset: Math.max(0, -when),
          },
          Math.max(0, when),
        )
      } else if (p.toss && !previous.toss) {
        mix.play(
          'swing',
          { ...location, style: swingStyle(p, appearance), rate: 1.32, offset: 0.205 },
          at,
        )
      }
      if (timberBreach(map, p, previous)) mix.play('breach', location, at)
      if (local && p.bladeHits > (previous.bladeHits ?? 0)) mix.play('hit', {}, at)
    }
  }
  return offline.startRendering()
}

// One output per open replay. Keeping the baked buffer outside the output
// lets a reopened clip sound identical without keeping a device active.
export function replaySound(frames, start, map, cameras = [0, 1]) {
  const slider = document.getElementById('volume')
  const volume = () => Math.min(1, Math.max(0, Number(slider?.value ?? 70) / 100))
  const mixes = []
  let buffers, context, master, source, envelope, capture, base, rate, offset, level
  let seat = cameras[1]
  function prepare(listener) {
    if (!volume() || !window.AudioContext || !window.OfflineAudioContext) return
    mixes[listener] ??= mixReplay(frames, start, map, listener).catch(() => null)
    return mixes[listener]
  }
  prepare(seat)
  function disconnect() {
    source?.disconnect()
    envelope?.disconnect()
    source = envelope = null
  }
  function stop() {
    if (!source) return
    source.onended = null
    source.stop()
    disconnect()
  }
  function release() {
    if (!capture) return
    master.disconnect(capture)
    capture.stream.getTracks().forEach((t) => t.stop())
    capture = null
  }
  function close() {
    stop()
    release()
    master?.disconnect()
    context?.close().catch(() => {})
    context = master = buffers = null
  }
  async function open() {
    // Finish both perspectives together. Changing seats never waits for
    // a new graph, or races a pending mix on a quick switch back.
    const first = prepare(cameras[1])
    if (!first) return
    // Only bake the two featured players, even in an eight-player room.
    // Use the real seat IDs for panning and local-only hit markers.
    const mix = Promise.all([prepare(cameras[0]), first]).then((tracks) => {
      const bySeat = []
      cameras.forEach((id, i) => (bySeat[id] = tracks[i]))
      return bySeat
    })
    let timer
    try {
      const ctx = (context = new AudioContext({ latencyHint: 'interactive' }))
      master = ctx.createGain()
      master.gain.value = level = volume()
      master.connect(ctx.destination)
      // Do not strand the replay if an audio device stays suspended or
      // the local contact bank is slow. The next open can reuse the mix.
      const [rendered] = await Promise.race([
        Promise.all([mix, ctx.state === 'running' ? null : ctx.resume()]),
        new Promise((resolve) => {
          timer = setTimeout(() => resolve([null]), 800)
        }),
      ])
      if (ctx === context) buffers = rendered
    } catch {
      // A browser can allow the canvas recorder and deny Web Audio.
    } finally {
      clearTimeout(timer)
    }
  }
  function sync() {
    if (master && level !== volume()) {
      level = volume()
      master.gain.setTargetAtTime(level, context.currentTime, 0.006)
    }
  }
  function enabled() {
    return !!(buffers?.[seat] && context?.state === 'running' && volume())
  }
  function listen(id) {
    stop()
    seat = id
  }
  function play(seconds, speed) {
    stop()
    sync()
    if (!enabled()) return
    try {
      source = context.createBufferSource()
      source.buffer = buffers[seat]
      source.playbackRate.value = rate = speed
      envelope = context.createGain()
      source.connect(envelope).connect(master)
      base = context.currentTime
      offset = seconds
      source.start(base, offset)
      source.onended = disconnect
    } catch {
      disconnect()
    }
  }
  function position() {
    if (source && context.state === 'running') return offset + (context.currentTime - base) * rate
  }
  function speed(value) {
    if (source) {
      offset = position() ?? offset
      base = context.currentTime
      source.playbackRate.value = rate = value
    }
  }
  function finish() {
    if (!source) return
    const end = context.currentTime + tail
    envelope.gain.setValueAtTime(1, end - 0.055)
    envelope.gain.linearRampToValueAtTime(0, end - 0.008)
    source.stop(end)
  }
  function canRecord() {
    return enabled() && !!context.createMediaStreamDestination
  }
  function track() {
    if (!canRecord()) return
    let track
    try {
      const node = context.createMediaStreamDestination()
      track = node.stream.getAudioTracks()[0]
      if (!track) return
      master.connect(node)
      capture = node
      return track
    } catch {
      // Keep the video-only save path available on unsupported browsers.
      track?.stop()
    }
  }
  return {
    open,
    close,
    listen,
    play,
    stop,
    speed,
    position,
    finish,
    sync,
    canRecord,
    track,
    release,
  }
}
