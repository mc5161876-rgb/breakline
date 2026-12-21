import { movementSounds, acousticSpace } from './match-sound.js'
import { walkBit } from './gait.js'
import { shotPulse } from './balance.js'
import { dt, eye, spawn } from './arena.js'
import { curvedMs } from './inspect.js'
import { inspectMs } from './gestures.js'
import { bladeCue, blades } from './blade-catalog.js'
import { cosmetics } from './cosmetics.js'
import { rigIndex, roleFor, roleName, sexes } from './wardrobe.js'
import { wardrobeEditor } from './wardrobe-ui.js'
import { rolePreview } from './role-preview.js'
import { maps } from './maps.js'
import { gearName, primaryId } from './gear-names.js'
import { characters, looks } from './loadout.js'
import {
  cycleTicks,
  spasCycleTicks,
  spasCapacity,
  leverCapacity,
  leverCycleTicks,
  leverRoundTicks,
  beltCapacity,
  tempestCapacity,
  duelDefaults,
  finishFraction,
  isSniper,
  reloadTicks,
  shotTicks,
  burstSize,
  stepPlayer,
  strikeTick,
  swingTicks,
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
const swingStart = inspect.start + Math.ceil(curvedMs / (dt * 1000)) + 10
const swing = { label: 'Swing', start: swingStart, pose: swingStart + strikeTick }
const strokes = Array.from({ length: 4 }, (_, i) => swingStart + i * swingTicks)
const swingEnd = swingStart + strokes.length * swingTicks
const gunStart = inspect.start + Math.ceil(inspectMs / (1000 * dt)) + 10
const gunShoot = { label: 'Shoot', start: gunStart, pose: gunStart }
const gunReload = { label: 'Reload', start: gunStart + (reload - shoot) }
const povActions = [
  { label: 'Walk', start: 0, pose: 48 },
  { label: 'Run', start: 102, pose: 135 },
  { label: 'Jump', start: povJump, pose: povJump + 15 },
  inspect,
]

function movement(map, pov, blade) {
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
      stepPlayer(p, keys | (frames.length === (pov ? povJump : jump) ? 16 : 0), config, blade)
      frames.push({ ...p })
    }
  }
  return frames
}

// One tap for burst and pump/bolt weapons, a few deliberate handgun
// shots and one short automatic burst. Leave time for recoil to settle.
function shotLimit(style) {
  if (isSniper(style) || style === 'Spas' || style === 'Lever') return 1
  if (style === 'Surge') return burstSize
  if (style === 'Deagle') return 3
  return style === 'Cove' ? 3 : 6
}

// The burst belongs to the selected model, including Tempest's two
// rails. Use a single clock for the muzzle, counter, kick and audio.
const botGuns = ['Deagle', 'Tempest']
const guns = [...looks, ...botGuns]
const rounds = new Map(
  [...guns, 'Cove'].map((id) => {
    let next = 0
    return [
      id,
      Array.from({ length: shotLimit(id) }, (_, i) => {
        const first = next
        next += shotTicks(config, id, i)
        return first
      }),
    ]
  }),
)
// Keep seeking, sound and the repeat boundary on the same clock. The
// Lever's first round takes longer, and an empty SPAS ends with a pump.
function reloadSequence(style, pov, empty) {
  const capacity = {
    Lever: leverCapacity,
    Spas: spasCapacity,
    Belt: beltCapacity,
    Tempest: tempestCapacity,
  }[style]
  const inserts = style === 'Lever' || (pov && style === 'Spas')
  const count = inserts ? (empty ? capacity : 3) : 1
  const start = empty
    ? 0
    : inserts
      ? capacity - count
      : capacity
        ? capacity - rounds.get(style).length
        : 2
  let length = 0
  const stages = Array.from({ length: count }, (_, i) => {
    const finish = empty && i === count - 1
    const total = style === 'Lever' && i ? leverRoundTicks : reloadTicks(config, style, finish)
    const stage = {
      onset: length,
      total,
      ammo: start + i,
      empty: style === 'Lever' ? start + i === 0 : finish,
    }
    length += total
    return stage
  })
  return { stages, length, start, capacity: capacity ?? 1 }
}
function reloadId(name) {
  if (!name) return
  const label = name.trim().toLowerCase()
  return (
    primaryId(name.trim()) ??
    [...guns, 'Cove'].find(
      (id) => id.toLowerCase() === label || gearName(id).toLowerCase() === label,
    )
  )
}

function pose(frames, tick, seat, style, firstPerson, sequence) {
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
  const since = tick - (firstPerson ? gunStart : shoot)
  const loading = tick - (firstPerson ? gunReload.start : reload)
  if (since >= 0 && loading < 0) {
    const events = rounds.get(style)
    p.shot = events.findLastIndex((t) => t <= since) + 1
    const last = events[p.shot - 1]
    if (style === 'Tempest') p.ammo = tempestCapacity - p.shot
    p.lastStyle = style
    p.shotAge = since - last
    p.kick = shotPulse(style, p.shotAge * dt * 1000)
    if (style === 'Lever') p.cycleProgress = Math.min(1, p.shotAge / leverCycleTicks)
    if (style === 'Spas') p.cycleProgress = Math.min(1, since / spasCycleTicks)
    if (isSniper(style)) p.cycleProgress = Math.min(1, since / cycleTicks)
  }
  if (loading >= 0) {
    const stage = sequence.stages.findLast((step) => step.onset <= loading)
    p.reloadStage = stage
    p.reloadStartAmmo = sequence.start
    p.reloadTotal = stage.total
    p.reloadProgress = Math.min(1, (loading - stage.onset) / stage.total)
    p.reloadTail = finishFraction(config, stage.total)
    p.ammo = p.reloadProgress === 1 ? sequence.capacity : stage.ammo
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

export function characterPreview({ scene, sound, close, equip, hint, ringFirst, editEmotes }) {
  const query = new URLSearchParams(location.search)
  const gunLink = !query.has('inspect') && !query.has('swing') && reloadId(query.get('reload'))
  const emptyReload = !!gunLink && query.has('empty')
  let direct = query.has('watch') && (query.has('inspect') || query.has('swing') || !!gunLink)
  const root = document.createElement('section')
  root.id = 'watch-view'
  root.hidden = true
  root.setAttribute('aria-label', 'Character preview')
  root.innerHTML = `
    <header>
      <div class="watch-heading">
        <div class="eyebrow">Scripted preview · Local</div>
        <strong class="watch-guest" hidden></strong>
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
            <option value="blade">Knife POV</option>
            <option value="gun">Primary POV</option>
            <option value="sidearm">Glock POV</option>
            <optgroup label="Compare guns">
              ${guns.map((id) => `<option value="preview-${id}">${gearName(id)}${botGuns.includes(id) ? ' · Bot' : ''}</option>`).join('')}
            </optgroup>
            <optgroup label="Compare blades">
              ${blades.map(({ id, name }) => `<option value="${id}">${name}</option>`).join('')}
            </optgroup>
          </select>
        </label>
        <button id="watch-use" type="button" hidden>Use in Locker</button>
      </div>
      <button id="watch-close" aria-keyshortcuts="Escape"><span>Back</span><kbd>Esc</kbd></button>
    </header>
    <div id="watch-turn" hidden role="slider" tabindex="0" aria-label="Turn character"
      aria-valuemin="0" aria-valuemax="359" aria-valuenow="0" title="Drag or use arrow keys to turn · Home to reset">
      <span aria-hidden="true">↔ Drag to turn</span>
    </div>
    <footer>
      <div class="watch-caption">
        <small></small>
        <b id="watch-stroke" hidden></b>
        <div id="watch-angles" role="group" aria-label="Swing view" hidden>
          <button id="watch-hand" type="button" aria-pressed="true" title="Swing in first person">In hand</button>
          <button id="watch-angle" type="button" aria-controls="watch-turn" aria-pressed="false" title="See the swing from outside">Angle</button>
        </div>
        <label class="watch-tempo" hidden>Speed
          <input id="watch-tempo" type="range" min=".25" max="1" step=".25" value="1">
        </label>
        <button id="watch-audio" type="button" aria-pressed="false">Enable sound</button>
        <span></span>
      </div>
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
  const tempo = find('#watch-tempo')
  const stroke = find('#watch-stroke')
  const angles = find('#watch-angles')
  const hand = find('#watch-hand')
  const angle = find('#watch-angle')
  const turn = find('#watch-turn')
  const primary = find('#watch-primary')
  const view = find('#watch-camera')
  const repeat = find('#watch-repeat')
  const use = find('#watch-use')
  const track = find('.watch-actions')
  const venue = find('.watch-caption small')
  const clock = find('.watch-caption span')
  const cast = [...root.querySelectorAll('[data-character]')]
  const header = find('header'),
    footer = find('footer')
  let map, frames, seat, tick, paused, playbackRate, current, top, bottom
  let pov, timeline, duration, sequence, bodyTick, origin, inspectLength
  let draft, editor, customizing, focusAction
  const otherGun = () => (view.value.startsWith('preview-') ? view.value.slice(8) : null)
  const firearm = () => view.value === 'gun' || view.value === 'sidearm' || !!otherGun()
  const previewGun = () => otherGun() ?? (view.value === 'sidearm' ? 'Cove' : primary.value)
  // A comparison belongs to this preview only. Keep both the equipped
  // kit and any unsaved Locker draft intact, even when opening a link.
  const trial = () => blades.find((blade) => blade.id === view.value)
  function showTrial() {
    const choice = trial()
    use.hidden = !choice || choice.id === draft[choice.curved ? 'ring' : 'blade']
    root.toggleAttribute('data-trial', !use.hidden)
    if (!use.hidden) {
      const slot = choice.curved ? 'Karambit' : 'Knife'
      use.setAttribute('aria-label', 'Use in Locker · ' + choice.name + ' · ' + slot + ' slot')
    }
    find('#watch-close span').textContent = customizing && use.hidden ? 'Locker' : 'Back'
  }
  const previewBlade = () => trial()?.id ?? (view.value === 'pov' ? draft.ring : draft.blade)
  const wardrobe = () => {
    const look = { ...draft.wardrobe, rig: characters[seat] }
    if (look.role) look.sex = sexes[seat]
    return look
  }
  function cameraLabels() {
    const role = roleFor(draft.wardrobe)
    const guest = find('.watch-guest')
    find('.watch-cast').hidden = !!role?.guest
    guest.hidden = !role?.guest
    guest.textContent = role?.guest ? role.name : ''
    cast.forEach((button, i) => (button.textContent = role ? sexes[i] : characters[i]))
    const suffix = turn.hidden ? ' POV' : ''
    find('[value="pov"]').textContent = draft.ring + suffix
    find('[value="blade"]').textContent = draft.blade + suffix
    find('[value="gun"]').textContent = gearName(primary.value) + ' POV'
    for (const id of looks) find('[value="preview-' + id + '"]').hidden = id === primary.value
  }
  let dirty = true
  const restingAngle = -30
  let degrees = restingAngle,
    drag,
    lastX,
    area
  function rotate(value) {
    degrees = ((value % 360) + 360) % 360
    turn.setAttribute('aria-valuenow', Math.round(degrees) % 360)
    if (paused) dirty = true
  }
  function swingView(requested) {
    const outside = current === swing && requested
    const changed = outside !== root.hasAttribute('data-angle')
    angles.hidden = current !== swing
    turn.hidden = !outside
    root.toggleAttribute('data-swing', !angles.hidden)
    root.toggleAttribute('data-angle', outside)
    if (changed) cameraLabels()
    venue.textContent = outside ? 'Studio' : maps[map].name
    hand.setAttribute('aria-pressed', !outside)
    angle.setAttribute('aria-pressed', outside)
    if (outside) {
      rotate(degrees)
      area = turn.getBoundingClientRect()
    } else drag = null
    if (paused) dirty = true
  }
  hand.onclick = () => swingView(false)
  angle.onclick = (event) => {
    swingView(true)
    if (!event.detail) turn.focus({ preventScroll: true })
  }
  turn.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') rotate(degrees - 15)
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') rotate(degrees + 15)
    else if (e.key === 'Home') rotate(restingAngle)
    else if (e.key === 'End') rotate(180)
    else return
    e.preventDefault()
  }
  turn.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    drag = e.pointerId
    lastX = e.clientX
    turn.setPointerCapture(drag)
  }
  turn.onpointermove = (e) => {
    if (drag !== e.pointerId) return
    rotate(degrees + ((e.clientX - lastX) * 300) / Math.min(area.width, 800))
    lastX = e.clientX
  }
  turn.onlostpointercapture = () => {
    drag = null
  }

  const request = rolePreview(root, () => {
    silence()
    dirty = true
  })
  let borrowed = false
  // Animate and score the preview from one playhead, including scrubs and
  // speed changes. Never queue a contact that happened while the tab was away.
  let muted = false,
    lastAudioTick,
    previous,
    audioLabel
  const cue = (name, options) => sound.play(name, { ...options, preview: true, rate: playbackRate })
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
  function score(p, strokeAt, reverse) {
    if (!labelSound() || paused || document.hidden || !document.hasFocus()) {
      silence()
      return
    }
    if (tick < lastAudioTick) silence()
    const before = lastAudioTick ?? tick - 0.0001
    const cross = (t) => before < t && tick >= t
    const style = previewGun()
    const location = { wardrobe: draft.wardrobe, space: acousticSpace(map, p), gain: pov ? 1 : 0.83, style }
    previous ??=
      tick < 1
        ? { ...p, x: p.x - p.vx * dt, z: p.z - p.vz * dt, gait: 0 }
        : frames[Math.floor(tick) - 1]
          ? { ...frames[Math.floor(tick) - 1], hp: 100 }
          : p
    steps(0, p, previous, location, map, tick * dt * 1000)
    if (strokeAt !== undefined) {
      // Resuming after a seek or rate change starts at the current sample.
      // A late render only scores the last stroke it actually displayed.
      const offset = (tick - strokeAt) * dt
      if ((cross(strokeAt) || lastAudioTick === undefined) && tick < strokeAt + swingTicks)
        cue('swing', {
          ...location,
          style: previewBlade(),
          reverse,
          offset,
        })
    } else if (pov && (!firearm() || tick < gunStart)) {
      const offset = (tick - inspect.start) * dt
      if (
        (cross(inspect.start) || lastAudioTick === undefined) &&
        offset >= 0 &&
        offset < inspectLength * 0.001
      )
        cue(
          firearm()
            ? view.value === 'sidearm'
              ? 'inspectHandgun'
              : 'inspectGun'
            : bladeCue(previewBlade()),
          { ...location, offset },
        )
    } else {
      const first = pov ? gunStart : shoot
      const loading = pov ? gunReload.start : reload
      const last = rounds.get(style).findLast((t) => t <= tick - first)
      if (last != null && cross(first + last))
        cue('shot', { ...location, gain: 0.46, suppressed: p.lastSuppressed })
      if (isSniper(style) && cross(first + cycleTicks * 0.34)) cue('cycle', location)
      if ((style === 'Spas' || style === 'Lever') && cross(first + 9)) cue('cycle', location)
      const stage = p.reloadStage
      if (
        stage &&
        p.reloadProgress < 1 &&
        (cross(loading + stage.onset) || lastAudioTick === undefined)
      )
        cue('reload', {
          ...location,
          empty: stage.empty,
          reloadTotal: stage.total,
          shell: stage.ammo,
          offset: (tick - loading - stage.onset) * dt,
        })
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
    if (!turn.hidden) area = turn.getBoundingClientRect()
    dirty = true
  }
  const resize = new ResizeObserver(layout)
  resize.observe(root)
  resize.observe(header)
  resize.observe(footer)

  function select(i) {
    const role = roleFor(draft.wardrobe)
    seat = role?.guest ? 0 : i
    if (!root.hidden && !editor?.active) request.show(wardrobe())
    find('.watch-heading .eyebrow').textContent = role
      ? (role.guest ? 'Guest' : roleName(role, sexes[seat])) + ' · Preview'
      : 'Scripted preview · Local'
    cast.forEach((button, j) => button.setAttribute('aria-pressed', seat === j))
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
    playbackRate = value
    tempo.value = value
    tempo.setAttribute('aria-valuetext', value + '×')
    speed.setAttribute('aria-pressed', value !== 1)
    speed.title = value === 1 ? 'Play at half speed' : 'Return to normal speed'
    speed.textContent = value + '×'
    dirty = true
  }
  function chapter(action) {
    silence()
    if (focusAction && action !== focusAction) focusAction = null
    const loading = action === gunReload || action.start === reload
    const heldAt = view.value === 'sidearm' ? 0.55 : 0.46
    const preview = loading
      ? action.start + Math.round(reloadTicks(config, previewGun()) * heldAt)
      : action.pose
    tick = paused ? preview : action.start
    dirty = true
  }
  function cameraMode(firstPerson, opening = inspect) {
    silence()
    showTrial()
    focusAction = null
    request.show(wardrobe())
    if (!firstPerson) restoreHands()
    if (firstPerson && !pov) bodyTick = tick
    pov = firstPerson
    root.toggleAttribute('data-pov', pov)
    root.toggleAttribute('data-firearm', pov && firearm())
    primary.parentElement.hidden = pov
    repeat.hidden = !pov
    const melee = pov && !firearm()
    tempo.parentElement.hidden = !melee
    timeline = melee ? [...povActions, swing] : pov ? [...povActions, gunShoot, gunReload] : actions
    inspectLength = firearm() ? inspectMs : curvedMs
    sequence = reloadSequence(previewGun(), pov, pov && emptyReload)
    duration = melee
      ? swingEnd + Math.ceil(0.6 * swingTicks) // let the last follow-through settle before looping
      : pov
        ? gunReload.start + sequence.length + 14
        : Math.max(length, reload + sequence.length + 14)
    seek.max = duration - 1
    frames = movement(map, pov, pov && !firearm())
    current = null
    degrees = restingAngle
    swingView(false)
    track.replaceChildren(
      ...timeline.map((action, i) => {
        const button = document.createElement('button')
        button.textContent = button.dataset.action = action.label
        button.style.flex = (timeline[i + 1]?.start ?? duration) - action.start
        if (action === swing) button.title = 'Four alternating swings'
        button.onclick = () => chapter(action)
        return button
      }),
    )
    if (pov) {
      chapter(opening)
    } else {
      tick = Math.min(bodyTick, duration - 1)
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
    const gun = previewGun()
    const swap = firearm() && view.value !== 'sidearm' && saved.style !== gun
    // Borrow the actual first-person rig just for this draw. Room events and
    // menu actions between frames must always see the player's own equipment.
    // Anchor the gesture to the playhead, including when scrubbing backwards.
    try {
      rig.setWardrobe(wardrobe())
      // The preview borrows a bot seat only while drawing its model.
      // The selected character is pinned by wardrobe() for either seat.
      rig.setSeat(botGuns.includes(gun) ? 1 : p.seat)
      const sample = trial()
      rig.setBlades(
        sample && !sample.curved ? sample.id : draft.blade,
        sample?.curved ? sample.id : draft.ring,
        -1000,
      )
      if (swap) rig.select(gun, saved.suppressed)
      rig.setKnife(!firearm(), -1000, sample?.curved ?? view.value === 'pov')
      rig.setSidearm(view.value === 'sidearm', -1000)
      // setKnife resets gesture state on each borrowed frame. Reconstruct
      // the short combo in order so reverse cuts and follow-through use
      // the same timing as play, even after seeking directly to cut four.
      let strokeAt
      if (current === swing) {
        for (const at of strokes) {
          if (at > tick) break
          rig.swing(origin + at * dt * 1000)
          strokeAt = at
        }
      } else if (current === inspect) rig.inspect(origin + inspect.start * dt * 1000)
      if (firearm()) p.lastSuppressed = rig.status().suppressed
      score(p, strokeAt, rig.swingReverse)
      scene.render({ ...p, y: p.y + eye }, null, origin + ms, p.kick ?? 0, null)
    } finally {
      rig.setWardrobe(saved.wardrobe)
      rig.setSeat(saved.seat)
      rig.setBlades(saved.blade, saved.ring, -1000)
      if (swap) rig.select(saved.style, saved.suppressed)
      rig.setKnife(saved.knife, -1000, curved)
      rig.setSidearm(saved.sidearm, -1000)
      borrowed = true
    }
  }
  function preview(camera, style) {
    editor.hide()
    origin = performance.now() + 500
    select(rigIndex(draft.wardrobe, scene.view.status().seat))
    if (looks.includes(style)) primary.value = style
    cameraLabels()
    view.selectedIndex = 0
    if (camera) view.value = camera
    pause(matchMedia('(prefers-reduced-motion: reduce)').matches)
    tick = bodyTick = paused ? actions[0].pose : 0
    cameraMode(!!camera)
    play.focus({ preventScroll: true })
  }
  function openEditor() {
    customizing = true
    editor ??= wardrobeEditor(root, { scene, preview, close, equip, hint, ringFirst, editEmotes })
    editor.open(draft, scene.view.status())
  }
  function leavePreview() {
    current = null
    swingView(false)
    request.show(null)
    silence()
    restoreHands()
  }
  function back() {
    if (!customizing || editor.active) return close()
    leavePreview()
    editor.resume()
  }
  use.onclick = () => {
    const choice = trial()
    if (use.hidden || !choice) return
    leavePreview()
    // Comparing is read-only. Only this button stages a change and only
    // the normal Locker confirmation can save it.
    if (customizing) editor.resume()
    else openEditor()
    editor.stageBlade(choice)
  }
  cast.forEach((button, i) => (button.onclick = () => select(i)))
  find('#watch-close').onclick = back
  play.onclick = () => pause(!paused)
  speed.onclick = () => rate(playbackRate === 1 ? 0.5 : 1)
  tempo.oninput = () => rate(tempo.valueAsNumber)
  repeat.onclick = () => {
    pause(false)
    chapter(current === swing || current === gunShoot || current === gunReload ? current : inspect)
  }
  primary.onchange = () => {
    silence()
    cameraLabels()
    if (!pov) {
      bodyTick = tick
      cameraMode(false)
    }
    dirty = true
  }
  view.onchange = () => {
    const firstPerson = Number.isNaN(Number(view.value))
    // Both melee slots use the same timeline. Hold the exact frame and
    // speed for side-by-side pose checks, including a paused backhand.
    if (firstPerson && pov && !firearm() && timeline.includes(swing)) {
      silence()
      showTrial()
    } else if (
      firstPerson &&
      pov &&
      firearm() &&
      timeline.includes(gunReload) &&
      current === gunReload
    ) {
      const loop = focusAction === gunReload
      cameraMode(true, gunReload)
      if (loop) focusAction = gunReload
    } else if (firstPerson || firstPerson !== pov) cameraMode(firstPerson)
    dirty = true
  }
  seek.oninput = () => {
    tick = seek.valueAsNumber
    if (
      focusAction &&
      (tick < focusAction.start || (focusAction === inspect && tick >= swingStart))
    )
      focusAction = null
    pause(true)
    dirty = true
  }

  return {
    get active() {
      return !root.hidden
    },
    back,
    resumeLocker() {
      editor.resume()
    },
    open(id, style, customize = false) {
      map = id
      customizing = customize
      const saved = scene.view.status()
      draft = cosmetics(saved)
      // Start past any in-flight equipment transition from the live room.
      origin = performance.now() + 500
      venue.textContent = maps[map].name
      primary.value = looks.includes(style) ? style : 'Delta'
      cameraLabels()
      view.selectedIndex = 0
      if (direct && !customize) {
        const name = (query.get('swing') ?? query.get('inspect') ?? '').toLowerCase()
        view.value = gunLink
          ? gunLink === 'Cove'
            ? 'sidearm'
            : gunLink === primary.value
              ? 'gun'
              : 'preview-' + gunLink
          : (blades.find((blade) => blade.id.toLowerCase() === name)?.id ?? 'pov')
      }
      select(rigIndex(draft.wardrobe, saved.seat))
      rate(1)
      pause(matchMedia('(prefers-reduced-motion: reduce)').matches)
      tick = bodyTick = paused ? actions[0].pose : 0
      root.hidden = false
      if (customize) return openEditor()
      const opening = direct && gunLink ? gunReload : direct && query.has('swing') ? swing : inspect
      cameraMode(direct, opening)
      // A named weapon link is a study of one action. Loop only that
      // section until the viewer chooses another chapter or camera.
      if (direct && (trial() || gunLink)) focusAction = opening
      direct = false
      play.focus({ preventScroll: true })
    },
    hide() {
      leavePreview()
      editor?.hide()
      root.hidden = true
    },
    render(elapsed) {
      if (editor?.active) return editor.render()
      if (root.hidden || !request.ready || (paused && !dirty)) return
      if (!paused && !dirty) {
        // Keep the outside view on Swing until the viewer leaves the
        // chapter. The same playhead continues when returning in hand.
        const start = turn.hidden ? (focusAction?.start ?? 0) : swingStart
        const end = focusAction === inspect ? swingStart : duration
        tick = start + ((tick - start + (elapsed / dt) * playbackRate) % (end - start))
      }
      dirty = false
      const action = timeline.findLast((a) => tick >= a.start)
      if (action !== current) {
        current = action
        repeat.title =
          action === swing
            ? 'Replay swings'
            : action === gunShoot
              ? 'Replay firing'
              : action === gunReload
                ? 'Replay reload'
                : 'Replay inspection'
        repeat.setAttribute('aria-label', repeat.title)
        stroke.hidden = action !== swing
        swingView(false)
        Array.from(track.children).forEach((button, i) =>
          button.setAttribute('aria-current', timeline[i] === action),
        )
      }
      seek.value = Math.floor(tick)
      let label = action.label
      const index = strokes.findLastIndex((at) => at <= tick)
      if (action === swing) {
        label = 'Swing ' + (index + 1) + ' of ' + strokes.length
        if (stroke.textContent !== label) stroke.textContent = label
      }
      seek.setAttribute('aria-valuetext', label + ', frame ' + seek.value)
      clock.textContent = (tick * dt).toFixed(2) + ' / ' + (duration * dt).toFixed(2) + ' s'
      const p = pose(
        frames,
        tick,
        seat,
        pov && !firearm() ? undefined : previewGun(),
        pov,
        sequence,
      )
      if (!turn.hidden) {
        // Match the alternating hands and the final hold even when the
        // first frame we see is a seek directly into the last stroke.
        const reverse = index % 2 === 1
        const progress = Math.min(1, (tick - strokes[index]) / swingTicks)
        score(p, strokes[index], reverse)
        return scene.view.fittingRoom({
          area,
          seat,
          wardrobe: wardrobe(),
          time: tick * dt * 1000,
          angle: (degrees * Math.PI) / 180,
          tilt: 0,
          swing: {
            id: previewBlade(),
            curved: trial()?.curved ?? view.value === 'pov',
            reverse,
            progress,
          },
        })
      }
      if (pov) return renderPov(p, tick * dt * 1000)
      score(p)
      p.preview = paused
      p.appearance.wardrobe = wardrobe()
      scene.render(camera(p, +view.value, top, bottom), p, tick * dt * 1000, 0, null, true)
    },
  }
}
