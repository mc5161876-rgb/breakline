import { movementSounds, acousticSpace } from './match-sound.js'
import { walkBit } from './gait.js'
import { shotPulse } from './balance.js'
import { dt, eye, spawn } from './arena.js'
import { curvedMs } from './inspect.js'
import { maps } from './maps.js'
import { gearName } from './gear-names.js'
import { characters, looks } from './loadout.js'
import {
  cycleTicks,
  spasCycleTicks,
  duelDefaults,
  finishFraction,
  isSniper,
  reloadTicks,
  shotTicks,
  burstSize,
  stepPlayer,
} from './duel.js'

// Scripted inputs, measured in game ticks. Cache only the movement so changing
// character or primary keeps the same frame, even in the middle of a jump.
const config = { ...duelDefaults, speed: 5.6 }
const run = 82
const jump = run + 70
const shoot = run + 138
const reload = shoot + cycleTicks + 12
const length = reload + reloadTicks(config, 'Ridge') + 14
const actions = [
  { label: 'Walk', start: 0, pose: 26 },
  { label: 'Run', start: run, pose: run + 14 },
  { label: 'Jump', start: jump, pose: jump + 15 },
  { label: 'Shoot', start: shoot, pose: shoot },
  { label: 'Reload', start: reload, pose: reload + Math.round(reloadTicks(config) * 0.46) },
]
const povJump = 179
const inspect = { label: 'Inspect', start: 240, pose: 240 + 48 }
const povLength = inspect.start + Math.ceil(curvedMs / (1000 * dt)) + 10
const povActions = [
  { label: 'Walk', start: 0, pose: 48 },
  { label: 'Run', start: 102, pose: 135 },
  { label: 'Jump', start: povJump, pose: povJump + 15 },
  inspect,
]

function movement(map, pov) {
  const p = { ...spawn(0, map), yaw: pov ? -0.3 : Math.PI, pitch: pov ? -0.06 : 0, bloom: 0 }
  // Leave room for the forward stride and front camera on shorter maps.
  if (!pov) p.z = Math.min(p.z - 1.45, maps[map].depth / 2 - 4.8)
  const frames = []
  const left = 4,
    right = 8
  // In first person, trace a triangle back to spawn. Let the landing settle
  // before the inspection, then loop without cutting to a different view.
  const path = pov
    ? [
        [102, walkBit | left | 1],
        [167, right],
        [213, left | 2],
        [inspect.start, 0],
      ]
    : [
        [36, walkBit | 1],
        [72, walkBit | 2],
        [run, 0],
        [run + 21, right | 1],
        [run + 42, left | 2],
        [run + 61, left],
        [run + 103, right],
        [run + 126, left],
        [shoot, 0],
      ]
  for (const [until, keys] of path) {
    while (frames.length < until) {
      stepPlayer(p, keys | (frames.length === (pov ? povJump : jump) ? 16 : 0), config, pov)
      frames.push({ ...p })
    }
  }
  return frames
}

function pose(frames, tick, seat, style) {
  const frame = Math.floor(tick)
  const p = { ...frames[Math.min(frame, frames.length - 1)], seat, hp: 100 }
  const next = frames[frame + 1]
  if (next) {
    for (const k of ['x', 'y', 'z', 'vy', 'vx', 'vz', 'gait', 'pace', 'flowX', 'flowZ'])
      p[k] += (next[k] - p[k]) * (tick - frame)
  }
  if (!style) return p
  p.appearance = { style }
  p.cycleProgress = p.reloadProgress = 1
  if (tick >= shoot && tick < reload) {
    const since = tick - shoot
    const gap = shotTicks(config, style)
    const limit = style === 'Surge' ? burstSize : isSniper(style) || style === 'Spas' ? 1 : Infinity
    const last = Math.min(limit - 1, Math.floor(since / gap)) * gap
    p.kick = shotPulse(style, (since - last) * dt * 1000)
    if (style === 'Spas') p.cycleProgress = Math.min(1, since / spasCycleTicks)
    if (isSniper(style)) p.cycleProgress = Math.min(1, since / cycleTicks)
  }
  if (tick >= reload) {
    const total = reloadTicks(config, style)
    p.reloadProgress = Math.min(1, (tick - reload) / total)
    p.reloadTail = finishFraction(config, total)
  }
  return p
}

// Track depth while leaving some horizontal travel on wider screens.
// Frame the whole rig between the controls, including the apex of the jump.
function camera(p, yaw, top, bottom) {
  const distance = 2.59
  const pitch = -0.18
  const height = Math.max(
    (2.48 * innerHeight) / Math.max(1, bottom - top),
    (2.22 * innerHeight) / innerWidth,
  )
  const room = Math.max(0, (height * innerWidth) / innerHeight - 2.22)
  const s = Math.sin(yaw),
    c = Math.cos(yaw)
  const pan = (p.x + maps[p.map].spawnX) * c * Math.min(0.54, 0.18 * room)
  return {
    x: p.x + s * distance - c * pan,
    y:
      0.94 -
      distance * Math.tan(pitch) +
      0.63 * p.y +
      ((top + bottom - innerHeight) * height) / (2 * innerHeight),
    z: p.z + 0.39 - 0.15 * Math.min(room, 1) + c * distance + s * pan,
    yaw,
    pitch,
    fov: (360 / Math.PI) * Math.atan(height / (2 * distance)),
  }
}

export function characterPreview({ scene, sound, close }) {
  const query = new URLSearchParams(location.search)
  let direct = query.has('watch') && query.has('inspect')
  const root = document.createElement('section')
  root.id = 'watch-view'
  root.hidden = true
  root.setAttribute('aria-label', 'Character preview')
  root.innerHTML = `
    <header>
      <div class="watch-heading">
        <div class="eyebrow">Scripted preview · Local</div>
        <div role="group" aria-label="Character" class="watch-cast">
          ${characters.map((name) => `<button data-character="${name}">${name}</button>`).join('')}
        </div>
      </div>
      <div class="watch-settings">
        <label><small>Primary</small>
          <select id="watch-primary" aria-label="Primary">${looks.map((name) => `<option value="${name}">${gearName(name)}</option>`).join('')}</select>
        </label>
        <button id="watch-repeat" aria-label="Replay inspection" title="Replay inspection" hidden>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.25">
            <path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7"/>
          </svg>
          <span>Replay</span>
        </button>
        <label><small>Camera</small>
          <select id="watch-camera" aria-label="Camera">
            <option value="-0.68">Angle</option>
            <option value="0">Front</option>
            <option value="${-Math.PI / 2}">Side</option>
            <option value="pov">Karambit POV</option>
          </select>
        </label>
      </div>
      <button id="watch-close" aria-keyshortcuts="Escape">Back <kbd>Esc</kbd></button>
    </header>
    <footer>
      <div class="watch-caption"><small></small><button id="watch-audio" type="button" aria-pressed="false">Enable sound</button><span></span></div>
      <div class="watch-player">
        <button id="watch-play"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
           <path d="M5 3h5v18H5zM14 3h5v18h-5z"/><path d="M6 3l15 9-15 9z"/>
        </svg></button>
        <div class="watch-track">
          <div class="watch-actions" role="group" aria-label="Seek to action"></div>
          <input type="range" min="0" max="${length - 1}" value="0" aria-label="Animation frame" id="watch-seek">
        </div>
        <button id="watch-speed" aria-label="Slow motion" title="Toggle half speed"></button>
      </div>
    </footer>`
  document.body.append(root)
  const find = (selector) => root.querySelector(selector)
  const play = find('#watch-play')
  const audio = find('#watch-audio')
  const seek = find('#watch-seek')
  const speed = find('#watch-speed')
  const primary = find('#watch-primary')
  const view = find('#watch-camera')
  const repeat = find('#watch-repeat')
  const track = find('.watch-actions')
  const clock = find('.watch-caption span')
  const cast = [...root.querySelectorAll('[data-character]')]
  const header = find('header'),
    footer = find('footer')
  let map, frames, seat, tick, paused, slow, current, top, bottom
  let pov, timeline, duration, bodyTick, origin
  let dirty = true
  let borrowed = false
  // Animate and score the preview from one playhead, including scrubs and
  // speed changes. Never queue a contact that happened while the tab was away.
  let muted = false,
    lastAudioTick,
    previous,
    audioLabel
  const cue = (name, options) =>
    sound.play(name, { ...options, preview: true, rate: slow ? 0.5 : 1 })
  const steps = movementSounds(cue)
  function silence() {
    if (lastAudioTick !== undefined) sound.stopPreview()
    lastAudioTick = previous = undefined
    steps.reset()
  }
  function labelSound() {
    const on = !muted && sound.audible()
    const disabled = Number(document.querySelector('#volume').value) === 0
    const label = disabled ? 'Menu muted' : on ? 'Sound on' : muted ? 'Sound off' : 'Enable sound'
    if (audioLabel !== label) {
      audioLabel = audio.textContent = label
      audio.setAttribute('aria-pressed', String(on))
      audio.title = disabled
        ? 'Unmute in the main menu'
        : on
          ? 'Mute the preview'
          : 'Enable preview sound'
      audio.disabled = disabled
    }
    return on
  }
  audio.onclick = async () => {
    if (audioLabel === 'Sound on') {
      muted = true
      silence()
    } else {
      muted = false
      await sound.unlock()
    }
    labelSound()
  }
  function score(p) {
    if (!labelSound() || paused || document.hidden || !document.hasFocus()) {
      silence()
      return
    }
    if (tick < lastAudioTick) silence()
    const before = lastAudioTick ?? tick - 0.0001
    const cross = (t) => before < t && tick >= t
    const location = { space: acousticSpace(map, p), gain: pov ? 1 : 0.83, style: primary.value }
    previous ??=
      tick < 1
        ? { ...p, x: p.x - p.vx * dt, z: p.z - p.vz * dt, gait: 0 }
        : frames[Math.floor(tick) - 1]
          ? { ...frames[Math.floor(tick) - 1], hp: 100 }
          : p
    steps(0, p, previous, location, map, tick * dt * 1000)
    if (pov) {
      const offset = (tick - inspect.start) * dt
      if (
        (cross(inspect.start) || lastAudioTick === undefined) &&
        offset >= 0 &&
        offset < curvedMs * 0.001
      )
        cue('inspectSpin', { ...location, offset })
    } else {
      const style = primary.value,
        gap = shotTicks(config, style)
      const limit = style === 'Surge' ? burstSize : isSniper(style) || style === 'Spas' ? 1 : Infinity
      const n = Math.floor((tick - shoot) / gap)
      if (n >= 0 && n < limit && tick < reload && cross(shoot + n * gap))
        cue('shot', { ...location, gain: 0.46 })
      if (isSniper(style) && cross(shoot + cycleTicks * 0.34)) cue('cycle', location)
      if (style === 'Spas') {
        if (cross(shoot + 9)) cue('cycle', location)
        if (cross(reload + 9)) cue('reload', location)
      } else {
        if (cross(reload)) cue('reload', location)
        if (cross(reload + reloadTicks(config, style))) cue('ready', location)
      }
    }
    lastAudioTick = tick
    previous = p
  }
  addEventListener('blur', silence)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence()
  })

  function layout() {
    if (root.hidden) return
    top = innerWidth >= 940 ? 0.04 * innerHeight : header.getBoundingClientRect().bottom + 4
    bottom = footer.getBoundingClientRect().top - 4
    dirty = true
  }
  const resize = new ResizeObserver(layout)
  resize.observe(root)
  resize.observe(header)
  resize.observe(footer)

  function select(i) {
    seat = i
    cast.forEach((button, j) => button.setAttribute('aria-pressed', i === j))
    dirty = true
  }
  function pause(value) {
    if (value) silence()
    paused = value
    const label = paused ? 'Play' : 'Pause'
    play.setAttribute('aria-label', label)
    play.title = label
  }
  function rate(value) {
    silence()
    slow = value
    speed.setAttribute('aria-pressed', slow)
    speed.textContent = slow ? '0.5×' : '1×'
  }
  function chapter(action) {
    silence()
    const preview = action.start === reload && primary.value === 'Spas'
      ? reload + Math.round(reloadTicks(config, primary.value) * 0.46)
      : action.pose
    tick = paused ? preview : action.start
    dirty = true
  }
  function cameraMode(firstPerson) {
    silence()
    if (!firstPerson) restoreHands()
    pov = firstPerson
    root.toggleAttribute('data-pov', pov)
    primary.parentElement.hidden = pov
    repeat.hidden = !pov
    timeline = pov ? povActions : actions
    duration = pov ? povLength : length
    seek.max = duration - 1
    frames = movement(map, pov)
    current = null
    track.replaceChildren(
      ...timeline.map((action, i) => {
        const button = document.createElement('button')
        button.textContent = button.dataset.action = action.label
        button.style.flex = (timeline[i + 1]?.start ?? duration) - action.start
        button.onclick = () => chapter(action)
        return button
      }),
    )
    if (pov) {
      bodyTick = tick
      chapter(inspect)
    } else {
      tick = bodyTick
    }
    layout()
  }
  function restoreHands() {
    if (!borrowed) return
    // Resolve the pending model swap and reset shoulder and landing motion
    // before the live clock resumes. This draw updates the rig off screen.
    scene.view.draw(performance.now(), 0, 0, 1, 0, 0, 1)
    borrowed = false
  }
  function renderPov(p, ms) {
    const rig = scene.view
    const saved = rig.status()
    const curved = rig.karambit
    // Borrow the actual first-person rig just for this draw. Room events and
    // menu actions between frames must always see the player's own equipment.
    // Anchor the gesture to the playhead, including when scrubbing backwards.
    try {
      rig.setSeat(p.seat)
      rig.setKnife(true, -1000, true)
      rig.inspect(origin + inspect.start * dt * 1000)
      scene.render({ ...p, y: p.y + eye }, null, origin + ms, 0, null)
    } finally {
      rig.setSeat(characters.indexOf(saved.character))
      rig.setKnife(saved.knife, -1000, curved)
      if (saved.sidearm) rig.setSidearm(true, -1000)
      borrowed = true
    }
  }
  cast.forEach((button, i) => (button.onclick = () => select(i)))
  find('#watch-close').onclick = close
  play.onclick = () => pause(!paused)
  speed.onclick = () => rate(!slow)
  repeat.onclick = () => {
    pause(false)
    chapter(inspect)
  }
  primary.onchange = () => {
    silence()
    dirty = true
  }
  view.onchange = () => {
    const firstPerson = view.value === 'pov'
    if (firstPerson !== pov) cameraMode(firstPerson)
    dirty = true
  }
  seek.oninput = () => {
    tick = seek.valueAsNumber
    pause(true)
    dirty = true
  }

  return {
    get active() {
      return !root.hidden
    },
    open(id, style) {
      map = id
      // Start past any in-flight equipment transition from the live room.
      origin = performance.now() + 500
      find('.watch-caption small').textContent = maps[map].name
      primary.value = looks.includes(style) ? style : 'Delta'
      view.selectedIndex = 0
      if (direct) view.value = 'pov'
      select(0)
      rate(false)
      pause(matchMedia('(prefers-reduced-motion: reduce)').matches)
      tick = bodyTick = paused ? actions[0].pose : 0
      root.hidden = false
      cameraMode(direct)
      direct = false
      play.focus({ preventScroll: true })
    },
    hide() {
      silence()
      restoreHands()
      root.hidden = true
    },
    render(elapsed) {
      if (root.hidden || (paused && !dirty)) return
      if (!paused && !dirty) tick = (tick + (elapsed / dt) * (slow ? 0.5 : 1)) % duration
      dirty = false
      const action = timeline.findLast((a) => tick >= a.start)
      if (action !== current) {
        current = action
        Array.from(track.children).forEach((button, i) =>
          button.setAttribute('aria-current', timeline[i] === action),
        )
      }
      seek.value = Math.floor(tick)
      seek.setAttribute('aria-valuetext', action.label + ', frame ' + seek.value)
      clock.textContent = (tick * dt).toFixed(2) + ' / ' + (duration * dt).toFixed(2) + ' s'
      const p = pose(frames, tick, seat, pov ? undefined : primary.value)
      score(p)
      if (pov) return renderPov(p, tick * dt * 1000)
      p.preview = paused
      scene.render(camera(p, +view.value, top, bottom), p, tick * dt * 1000, 0, null, true)
    },
  }
}
