import { flagCameras, flagReadout, respawnText, flagChanges } from './flag-replay.js'
import { replayLens, replayZoom } from './replay-focus.js'
import { dressView, restoreView } from './seat-gear.js'
import { eyeHeight } from './stance.js'
import { dt } from './arena.js'
import { interpolateBody } from './jump.js'
import { shotPulse } from './balance.js'
import {
  cycleTicks,
  spasCycleTicks,
  leverCycleTicks,
  equipped,
  finishFraction,
  swingTicks,
} from './duel.js'
import { maps } from './maps.js'
import { replaySound } from './replay-sound.js'
import { recordStroke, activeStroke } from './replay-melee.js'
import {
  finalCameras,
  pointOfView,
  recordFalls,
  recordThrows,
  replayReadout,
  damageTicks,
  damageStep,
} from './final-play.js'

const tickMs = dt * 1000
const historyTicks = Math.round(4 / dt)
const time = (ticks) => (ticks * dt).toFixed(2)

// Equipment and health stay on their snapshots. A confirmed pulse can
// start between snapshots, even when seeking backwards through the clip.
function pose(a, b, tick, seat, config) {
  const p = { ...equipped(a.players[seat]), seat, appearance: a.appearance[seat] }
  // Respawns are cuts. Never carry a scope, stun, swing or shot through
  // the map between the fallen body and the next starting position.
  if (p.life !== b.players[seat].life) b = a
  const next = b.players[seat]
  const since = tick - a.tick
  const t = b === a ? 0 : since / (b.tick - a.tick)
  interpolateBody(p, p, next, t)
  const progress = (left, total) => (left ? Math.min(0.999, 1 - (left - since) / total) : 1)
  p.reloadProgress = progress(p.reload, p.reloadTotal)
  p.reloadTail = finishFraction(config, p.reloadTotal)
  const style = p.appearance?.style
  const cycle = style === 'Spas' ? spasCycleTicks : style === 'Lever' ? leverCycleTicks : cycleTicks
  p.cycleProgress = progress(p.cycle, cycle)
  p.stroke = activeStroke(a, b, tick, seat)
  p.swingReverse = p.stroke?.reverse
  p.swingProgress = p.stroke
    ? Math.min(1, (tick - p.stroke.start) / swingTicks)
    : progress(p.swing, swingTicks)
  const between = b.shots[seat] > a.tick && b.shots[seat] <= tick
  if (between) {
    p.shot = next.shot
    p.lastStyle = next.lastStyle
    p.lastSuppressed = next.lastSuppressed
    p.impact = next.impact
  }
  const ageMs = (tick - (between ? b : a).shots[seat]) * tickMs
  p.shotAge = ageMs / tickMs
  if (between && p.lastStyle === 'Lever') p.cycleProgress = Math.min(1, p.shotAge / leverCycleTicks)
  p.kick = shotPulse(p.lastStyle, ageMs)
  const cut = p.stroke
  const contact = a.cuts[seat]
  p.hitMarker = (p.impact?.hit && ageMs < 170) || (cut && (tick - contact) * tickMs < 170)
  return p
}

function reticle(canvas, hit, out) {
  const g = canvas.getContext('2d')
  g.clearRect(0, 0, 48, 48)
  if (out) return
  g.save()
  g.translate(24, 24)
  g.beginPath()
  for (let i = 0; i < 4; i++) {
    g.moveTo(3, 0)
    g.lineTo(9, 0)
    if (hit) {
      g.moveTo(8, 8)
      g.lineTo(14, 14)
    }
    g.rotate(Math.PI / 2)
  }
  g.strokeStyle = '#061217c9'
  g.lineWidth = 4
  g.stroke()
  g.strokeStyle = '#fffef2'
  g.lineWidth = 2
  g.stroke()
  g.restore()
}

function clipType(withSound = false, odd = false, compatibility = false) {
  if (!HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder?.isTypeSupported) return
  const types = withSound
    ? [
        'video/mp4;codecs=avc1.42E028,mp4a.40.2',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/mp4',
        'video/webm',
      ]
    : [
        'video/mp4;codecs=avc1.42E028',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ]
  // Chrome's AVC encoder crops odd dimensions to even. VP9 and VP8
  // preserve the entire drawing buffer when either edge is odd.
  const supported = (type) => MediaRecorder.isTypeSupported(type)
  if (odd) {
    const exact = types.find((type) => type.startsWith('video/webm') && supported(type))
    if (exact) return exact
  }
  // High profile, level 4.2 permits a full 1080p60 stream.
  if (!compatibility)
    types.unshift('video/mp4;codecs=avc1.64002A' + (withSound ? ',mp4a.40.2' : ''))
  return types.find(supported)
}

// Only the arena, lens, replay sight, public title and local game mix are recorded.
// It never requests access to a display, microphone, or camera.
function recordClip(
  world,
  sight,
  lens,
  map,
  identity,
  speed,
  audioTrack,
  complete,
  compatibility,
  objective,
) {
  const canvas = document.createElement('canvas')
  // Use the drawing buffer's actual pixels, including device density.
  // Fit either orientation without enlarging a smaller source.
  const scale = Math.min(
    1,
    1920 / Math.max(world.width, world.height),
    1080 / Math.min(world.width, world.height),
  )
  const fit = (px) =>
    scale === 1 ? px : Math.min(px, Math.max(2, 2 * Math.round((px * scale) / 2)))
  const w = (canvas.width = fit(world.width))
  const h = (canvas.height = fit(world.height))
  const mimeType = clipType(!!audioTrack, w % 2 || h % 2, compatibility)
  if (!mimeType) throw Error('No compatible clip encoder')
  const g = canvas.getContext('2d', { alpha: false })
  const label =
    identity.title.toUpperCase() +
    '   /   ' +
    maps[map].name.toUpperCase() +
    '   /   ' +
    speed +
    '×'
  const size = Math.max(10, Math.min(w / 26, h / 38, 24))
  function draw() {
    g.drawImage(world, 0, 0, w, h)
    if (!lens.hidden) g.drawImage(lens, 0, 0, w, h)
    const d = (48 * w) / innerWidth
    g.drawImage(sight, (w - d) / 2, (h - d) / 2, d, d)
    g.font = '700 ' + size + 'px Barlow, sans-serif'
    g.fillStyle = '#071720db'
    g.fillRect(size, size, g.measureText(label).width + size * 1.6, size * 2)
    g.fillStyle = '#d3fb52'
    g.fillRect(size, size, size * 0.2, size * 2)
    g.fillStyle = '#faf8ed'
    g.fillText(label, size * 1.9, size * 2.34)
    if (!objective.hidden) {
      const text = objective.textContent.toUpperCase()
      g.fillStyle = '#071720db'
      g.fillRect(size, size * 3.12, g.measureText(text).width + size * 1.6, size * 1.92)
      g.fillStyle = '#ffcf52'
      g.fillText(text, size * 1.9, size * 4.4)
    }
  }
  draw()
  const stream = canvas.captureStream(compatibility ? 30 : 60)
  const release = () => stream.getTracks().forEach((track) => track.stop())
  const chunks = []
  let recorder, timer, heldFrame
  try {
    if (audioTrack) stream.addTrack(audioTrack)
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: compatibility
        ? 8_000_000
        : Math.max(8_000_000, Math.round((16_000_000 * w * h) / (1920 * 1080))),
      // A replay lasts under 8.5 s even at half speed. Keep it in one
      // MP4 fragment where possible. Apple playback can insert an extra
      // frame at each fragment boundary, drifting away from the audio.
      ...(!compatibility && mimeType.startsWith('video/mp4')
        ? { videoKeyFrameIntervalDuration: 10_000 }
        : {}),
      ...(audioTrack ? { audioBitsPerSecond: 192000 } : {}),
    })
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    recorder.onerror = () => {
      cancel()
      complete(false)
    }
    recorder.onstop = () => {
      release()
      if (!chunks.length) return complete(false)
      const file = new Blob(chunks, { type: recorder.mimeType })
      const a = document.createElement('a')
      a.download =
        'Breakline-' +
        identity.file +
        '-' +
        map +
        '-replay.' +
        (file.type.startsWith('video/mp4') ? 'mp4' : 'webm')
      a.href = URL.createObjectURL(file)
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      complete(true)
    }
    recorder.start()
  } catch (e) {
    release()
    throw e
  }
  function cancel() {
    clearTimeout(timer)
    cancelAnimationFrame(heldFrame)
    recorder.onstop = recorder.ondataavailable = recorder.onerror = null
    if (recorder.state !== 'inactive') recorder.stop()
    release()
  }
  return {
    draw,
    cancel,
    // Leave room for the final contact and its decay. The canvas
    // stream emits changes only, so keep presenting the held picture.
    finish() {
      function hold() {
        draw()
        heldFrame = requestAnimationFrame(hold)
      }
      heldFrame = requestAnimationFrame(hold)
      timer = setTimeout(() => {
        cancelAnimationFrame(heldFrame)
        if (recorder.state === 'recording') recorder.stop()
      }, 420)
    },
  }
}

export function challengeReplay({ scene, world, close }) {
  const root = document.createElement('section')
  root.id = 'replay-view'
  root.hidden = true
  root.setAttribute('aria-label', 'God Bot replay')
  root.innerHTML = `
    <header>
      <div class="replay-title">
        <div class="eyebrow">Replay <span>/</span> <span id="replay-map"></span> <b id="replay-objective" hidden></b></div>
        <div id="replay-perspective" role="group" aria-label="Replay point of view">
          <button id="replay-bot" aria-pressed="true">God Bot POV</button>
          <button id="replay-you" aria-pressed="false">Your POV</button>
        </div>
        <div id="replay-who" hidden></div>
      </div>
      <button id="replay-close" aria-keyshortcuts="Escape">Back <kbd>Esc</kbd></button>
    </header>
    <canvas id="replay-lens" aria-hidden="true" width="0" height="0" hidden></canvas>
    <canvas id="replay-sight" aria-hidden="true" width="48" height="48"></canvas>
    <footer>
      <div id="replay-status" role="status"></div>
      <div class="replay-controls">
        <button id="replay-play" aria-keyshortcuts="Space">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M5 3h5v18H5zM14 3h5v18h-5z"/>
            <path d="M6 3l15 9-15 9z"/>
            <path d="M4 4v6h6M4 10a8 8 0 1 1 .5 5" stroke="currentColor" fill="none" stroke-width="2.5"/>
          </svg>
        </button>
        <div class="replay-track">
          <div class="replay-caption">
            <span id="replay-state"></span>
            <span id="replay-clock"></span>
          </div>
          <input type="range" min="0" step="any" aria-label="Replay position" id="replay-seek" aria-keyshortcuts="ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight"/>
          <div id="replay-marks" aria-hidden="true"></div>
        </div>
        <button id="replay-speed" title="Toggle half speed" aria-label="Half speed"></button>
        <button id="replay-save" hidden>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M10 1v12M5 8l5 5 5-5M2 13v4h16v-4"/>
          </svg>
          <span>Save silent clip</span>
        </button>
      </div>
    </footer>`
  document.body.append(root)
  const get = (id) => root.querySelector('#replay-' + id)
  const play = get('play'),
    seek = get('seek'),
    speed = get('speed'),
    save = get('save')
  const lens = get('lens'),
    focus = replayLens(lens, world)
  const sight = get('sight'),
    status = get('status'),
    clock = get('clock'),
    caption = get('state')
  const buttons = [get('you'), get('bot')]
  const identity = (seat) => pointOfView(round, seat, saved.seat)
  const who = get('who'),
    objective = get('objective'),
    marks = get('marks')
  const frames = []
  const view = scene.view
  let round, saved, start, length, position, rate, playing, recording, recordStart
  let sound, audioCodec, preparing, pov
  let epoch = 0,
    dirty = false

  function controls() {
    const done = position >= length
    const action = playing ? 'Pause' : done ? 'Play again' : 'Play'
    play.setAttribute('aria-label', action)
    play.title = action + ' (Space)'
    caption.textContent = recording
      ? 'Saving clip'
      : done
        ? 'Play again'
        : playing
          ? rate === 0.5
            ? 'Slow motion'
            : 'Playing'
          : 'Paused'
    speed.textContent = rate + '×'
    speed.setAttribute('aria-pressed', rate === 0.5)
    play.disabled = seek.disabled = speed.disabled = !!recording
    buttons.forEach((button, id) => {
      button.disabled = !!recording
      const camera = round.cameras[id]
      button.setAttribute('aria-pressed', camera === pov)
      button.textContent = identity(camera).short
    })
    save.disabled = preparing
    save.querySelector('span').textContent = recording
      ? 'Cancel'
      : preparing || (audioCodec && sound.canRecord())
        ? 'Save clip'
        : 'Save silent clip'
  }

  function foreground(player) {
    dressView(view, player)
    if (player.knife) {
      const cut = player.stroke
      if (cut) view.seekSwing(cut.start * tickMs, cut.reverse, cut.previous * tickMs)
      else view.cancelGesture()
    }
  }
  function draw(delta) {
    const tick = start + position
    let index = frames.length - 1
    while (index > 0 && frames[index].tick > tick) index--
    const a = frames[index],
      b = frames[index + 1] ?? a
    const previous = frames[index - 1] ?? a
    const players = a.players.map((_, i) => {
      const p = pose(a, b, tick, i, round.config)
      // Keep the target upright at the final contact. Earlier casualties
      // keep falling on the simulation clock, including on backward seeks.
      const death = a.falls[i]
      if (death && i !== pov) {
        if (!round.flag && index === frames.length - 1 && previous.players[i].hp)
          p.hp = previous.players[i].hp
        else p.death = { ...death, time: Math.max(0, tick - death.at) * dt }
      }
      return p
    })
    const player = players[pov]
    const other = round.teamSize > 1 ? players.filter((p) => p.seat !== pov) : players[1 - pov]
    const t = (tick - a.tick) / (b.tick - a.tick || 1)
    const before = previous.players[pov]
    const lag = (key) =>
      ((player.life === before.life ? before[key] : 0) ?? 0) * (1 - t) + (player[key] ?? 0) * t
    const out = round.flag && !player.hp
    const camera = {
      ...player,
      y: player.y + eyeHeight(player),
      lower: out ? 1 : 0,
      zoom: out ? 1 : replayZoom(frames, index, tick, pov),
      yaw: player.yaw + lag('recoilYaw'),
      pitch: Math.min(1.5, player.pitch + lag('recoil')),
    }
    foreground(player)
    const item = a.throws?.[pov]
    if (!round.challenge) {
      const readout = out
        ? [round.labels[pov].caption, respawnText(player, tick - a.tick)]
            .filter(Boolean)
            .join(' · ')
        : replayReadout(round.labels[pov].caption, player, item)
      if (round.flag) {
        const note = flagReadout(a.flag, players, pov, position >= length)
        if (objective.textContent !== note) objective.textContent = note
      }
      if (who.textContent !== readout) who.textContent = readout
    }
    view.seekUtility?.(
      item?.kind,
      item && item.since * tickMs,
      item?.release == null ? Infinity : item.release * tickMs,
    )
    scene.render(
      camera,
      other,
      tick * tickMs,
      player.kick,
      player.impact?.point,
      false,
      {
        epoch,
        challenge: round.challenge,
        mode: round.flag ? 'flag' : 'elimination',
        flag: a.flag,
        effects: a.effects,
        map: round.map,
        armorSpot: a.armorSpot,
        boards: a.boards,
        players,
      },
      delta,
    )
    focus(camera.zoom)
    reticle(sight, player.hitMarker, out)
    seek.value = position
    const elapsed = time(position)
    clock.textContent = elapsed + ' / ' + time(length) + ' s'
    seek.setAttribute(
      'aria-valuetext',
      elapsed +
        ' of ' +
        time(length) +
        ' seconds' +
        (round.flag ? ' · ' + objective.textContent : ''),
    )
    dirty = false
    recording?.draw()
  }

  function move(target, resume = false) {
    // A separate epoch clears transient effects on seeks and on return to live play.
    epoch--
    sound.stop()
    playing = resume
    position = Math.max(0, Math.min(length, target))
    draw(0)
    if (playing && !preparing) sound.play(position * dt, rate)
    controls()
  }

  function render(elapsed) {
    sound.sync()
    if (!playing || preparing) {
      if (dirty) draw(0)
      return
    }
    // The output clock keeps the scene and sound together through slow
    // frames and speed changes. A silent recording uses wall time instead.
    const seconds = sound.position()
    const next =
      seconds !== undefined
        ? seconds / dt
        : recording
          ? ((performance.now() - recordStart) * rate) / tickMs
          : position + (elapsed * rate) / dt
    const before = position
    position = Math.min(length, Math.max(position, next))
    // A 144 Hz clock can sum to 19.999999999999996 at tick 20. Keep
    // exact boundaries on that frame without rounding fractional poses.
    const nearest = Math.round(position)
    if (Math.abs(position - nearest) < 1e-8) position = nearest
    draw((position - before) * dt)
    if (position >= length) {
      playing = false
      sound.finish()
      recording?.finish()
      controls()
    }
  }

  function toggle() {
    if (recording) return
    if (position >= length) return move(0, true)
    playing = !playing
    if (playing && !preparing) sound.play(position * dt, rate)
    else sound.stop()
    controls()
  }

  function finish(message) {
    sound.stop()
    sound.release()
    recording = null
    playing = false
    status.textContent = message
    controls()
  }
  function cancel() {
    if (!recording) return
    recording.cancel()
    finish('Clip canceled')
  }
  function saveClip(withSound, compatibility = false) {
    move(0)
    status.textContent = ''
    const track = withSound ? sound.track() : null
    function complete(ok) {
      if (!ok && (!compatibility || track)) {
        // A supported format can still exceed the hardware's capabilities.
        // Retry at 30 fps before falling back to a silent clip.
        sound.release()
        recording = null
        return saveClip(!compatibility && !!track, true)
      }
      finish(
        ok
          ? track
            ? 'Clip ready · Check downloads'
            : 'Silent clip ready · Check downloads'
          : 'Clip unavailable in this browser',
      )
    }
    try {
      recording = recordClip(
        world,
        sight,
        lens,
        round.map,
        identity(pov),
        rate,
        track,
        complete,
        compatibility,
        objective,
      )
      recordStart = performance.now()
      sound.play(0, rate)
      playing = true
      controls()
    } catch {
      complete(false)
    }
  }
  save.onclick = () => (recording ? cancel() : saveClip(!!audioCodec))
  function changeView(seat) {
    if (!saved || recording || pov === seat) return
    const seconds = playing ? sound.position() : undefined
    const at = seconds === undefined ? position : Math.min(length, Math.max(position, seconds / dt))
    pov = seat
    status.textContent = ''
    sound.listen(pov)
    view.cancelGesture()
    view.setSeat(pov)
    move(at, playing && at < length)
  }
  buttons.forEach((button, id) => (button.onclick = () => changeView(round.cameras[id])))
  play.onclick = toggle
  speed.onclick = () => {
    rate = rate === 1 ? 0.5 : 1
    if (playing) sound.speed(rate)
    controls()
  }
  seek.oninput = () => move(seek.valueAsNumber)
  get('close').onclick = close
  addEventListener('resize', () => {
    if (root.hidden) return
    cancel()
    dirty = true
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !root.hidden) {
      cancel()
      sound.stop()
      playing = false
      controls()
    }
  })

  function keydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (!e.repeat) close()
    } else if (e.code === 'Space' && (!e.target.closest?.('button') || e.target === play)) {
      e.preventDefault()
      if (!e.repeat) toggle()
    } else if (!recording && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      const step = e.key === 'ArrowLeft' ? -1 : 1
      move(e.shiftKey ? damageStep(round.marks, position, step, length) : position + step)
    }
  }

  function open(seat) {
    if (saved || !length) return
    saved = { ...view.status(), seat }
    pov = round.cameras[1]
    root.setAttribute(
      'aria-label',
      round.challenge ? 'God Bot replay' : round.flag ? 'Flag finish' : 'Final play',
    )
    sound ??= replaySound(frames.slice(), start, round.map, round.cameras)
    sound.listen(pov)
    view.cancelGesture()
    view.setSeat(pov)
    get('map').textContent = maps[round.map].name
    who.hidden = round.challenge
    objective.hidden = !round.flag
    round.labels = Object.fromEntries(round.cameras.map((id) => [id, identity(id)]))
    const turnovers = round.flag ? flagChanges(frames, start) : []
    round.marks = [...new Set([...damageTicks(frames, start, round.cameras), ...turnovers])].sort(
      (a, b) => a - b,
    )
    marks.replaceChildren()
    for (const at of round.marks) {
      const dot = document.createElement('i')
      if (turnovers.includes(at)) dot.className = 'possession'
      dot.style.left = (100 * at) / length + '%'
      marks.append(dot)
    }
    const hint = '← / → step a frame'
    seek.title = round.marks.length
      ? hint + ' · Shift + ← / → jump between hits' + (turnovers.length ? ' and flag changes' : '')
      : hint
    seek.setAttribute('aria-description', seek.title)
    audioCodec = clipType(true)
    save.hidden = !clipType()
    status.textContent = ''
    seek.max = length
    root.hidden = false
    rate = 0.5
    const session = saved
    preparing = true
    sound.open().then(() => {
      if (saved !== session) return
      preparing = false
      if (playing) sound.play(position * dt, rate)
      controls()
    })
    move(0, !matchMedia('(prefers-reduced-motion: reduce)').matches)
    play.focus({ preventScroll: true })
  }
  function hide() {
    if (!saved) return
    cancel()
    sound.close()
    playing = false
    root.hidden = true
    lens.hidden = true
    lens.width = lens.height = 0
    restoreView(view, saved)
    saved = null
  }
  function reset() {
    hide()
    sound = null
    frames.length = 0
    round = null
    length = 0
  }
  function observe(state) {
    const tick = state.challenge?.ticks ?? state.roundTick
    const flag =
      state.mode === 'flag' && !!state.flag && Array.isArray(state.flagBoard) && !state.practice
    const supported =
      !!state.challenge ||
      flag ||
      (state.mode === 'elimination' &&
        !state.hunt &&
        !state.practice &&
        Array.isArray(state.scoreboard))
    if (
      !view ||
      !supported ||
      !Number.isInteger(tick) ||
      (state.phase !== 'live' && state.phase !== 'match')
    ) {
      if (round) reset()
      return
    }
    const { epoch, map, config, players, appearance, boards, armorSpot, teamSize, effects } = state
    // A disconnect can clear rematch votes and increment the epoch during an
    // export. The final positions and previous appearances stay frozen.
    if (length && state.phase === 'match' && round.map === map && round.round === state.round)
      return
    if (
      round &&
      (round.epoch !== epoch ||
        round.map !== map ||
        round.flag !== flag ||
        round.round !== state.round ||
        round.teamSize !== teamSize)
    )
      reset()
    if (length || (!round && state.phase === 'match')) return
    round ??= {
      epoch,
      map,
      config,
      teamSize,
      flag,
      round: state.round,
      challenge: !!state.challenge,
    }
    const prev = frames.at(-1)
    if (!prev || tick > prev.tick) {
      const prior = (seat) => (prev?.players[seat].life === players[seat].life ? prev : null)
      const events = players.map((p, i) => {
        if (!prev || !(p.shot > (prior(i)?.players[i].shot ?? 0))) return null
        const at = tick - (p.shotAge ?? 0)
        return prior(i) ? at : Math.max(prev.tick + 1, at)
      })
      const shots = events.map((at, i) => at ?? prior(i)?.shots[i] ?? -Infinity)
      // Capture the material while this arena is loaded. Both replay seats
      // hear the same point, with their own pan, cover and distance.
      const surfaces = players.map((p, i) => (events[i] === null ? null : scene.surface(p)))
      const strokes = players.map((p, i) =>
        recordStroke(p, tick, prior(i)?.strokes[i], appearance[i]),
      )
      const cuts = players.map((p, i) =>
        prev && p.bladeHits > (prior(i)?.players[i].bladeHits ?? 0)
          ? tick
          : (prior(i)?.cuts[i] ?? -Infinity),
      )
      const falls = recordFalls(state, prev, tick)
      const throws = recordThrows(state, prev, tick)
      const fields = state.phase === 'match' && !effects?.length ? prev?.effects : effects
      frames.push({
        tick,
        phase: state.phase,
        flag: flag ? { ...state.flag } : undefined,
        players,
        appearance,
        boards,
        armorSpot,
        shots,
        surfaces,
        strokes,
        cuts,
        falls,
        throws,
        effects: fields,
      })
      // Keep the snapshot just before the cut for a fractional opening frame.
      while (frames.length > 1 && frames[1].tick < tick - historyTicks) frames.shift()
    }
    if (state.phase === 'match') {
      start = Math.max(frames[0].tick, tick - historyTicks)
      length = tick - start
      if (!length) return
      round.cameras = flag
        ? flagCameras(frames, map, state.winner)
        : finalCameras(state, frames.at(-2).players)
      if (!round.cameras) return reset()
      round.names = state.names?.slice()
      if (state.challenge) sound = replaySound(frames.slice(), start, round.map, round.cameras)
    }
  }
  return {
    get active() {
      return !root.hidden
    },
    get available() {
      return length > 0
    },
    observe,
    open,
    hide,
    reset,
    render,
    keydown,
  }
}
