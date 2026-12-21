import { spatial, movementSounds } from './contacts.js'
export { spatial, movementSounds } from './contacts.js'
import { roundEndSound } from './death-sound.js'
import { swingStyle } from './blade-pass.js'
import { createSound } from './sound.js'
import { cycleTicks, equipped, spasCycleTicks, spasShellTicks, spasCapacity } from './duel.js'
import { maps } from './maps.js'
import { eyeHeight } from './stance.js'
import { dt, trace, validMap } from './arena.js'
import { ease } from './gait.js'

const bridges = new Map(
  Object.values(maps).map((m) => [m.id, m.boxes.find((b) => b.material === 'bridge')]),
)
export function acousticSpace(map, listener) {
  if (map === 'solstice' && listener.y < -1.18) return 'machinery'
  const bridge = bridges.get(map)
  if (
    bridge &&
    listener.y < bridge.y &&
    Math.abs(listener.x - bridge.x) < bridge.w / 2 &&
    Math.abs(listener.z - bridge.z) < bridge.d / 2
  )
    return map === 'flare' ? 'gallery' : map === 'summit' ? 'underpass' : 'arcade'
  return map
}

const impactRange = { stone: 15, steel: 16, wood: 14, glass: 21, tile: 15, gravel: 12, snow: 9 }
// A surface contact comes from the object itself. Trace to that exact
// point rather than hearing it at the player who created the event.
export function playImpact(play, map, listener, material, point, at = 0) {
  if (!listener || !Object.hasOwn(impactRange, material) || !point) return
  const ear = { ...listener, y: (listener.y ?? 0) + eyeHeight(listener) }
  const location = spatial(ear, point)
  const d = location.distance
  const reach = impactRange[material]
  if (!(d < reach)) return
  // Allow for the trim sitting slightly behind a nominal collision face.
  const blocked =
    d > 0.32 &&
    validMap(map) &&
    trace({ ...listener, map }, null, [
      (point.x - ear.x) / d,
      (point.y - ear.y) / d,
      (point.z - ear.z) / d,
    ]).distance <
      d - 0.29
  const falloff = 1 - ease(0.22, 1, d / (reach * (blocked ? 0.71 : 1)))
  if (falloff <= 0) return
  play(
    material === 'glass' ? 'shatter' : 'impact-' + material,
    {
      space: acousticSpace(map, listener),
      pan: location.pan,
      distance: d,
      gain: location.gain * (blocked ? 0.3 : 0.87) * falloff,
      cutoff: blocked ? 1850 : Infinity,
    },
    at,
  )
}

// The same change drives local, remote and replay audio. One sound per
// pane, even when a shotgun or both players break it on the same tick.
export function glassSounds(play, map, listener, boards, previous, at = 0) {
  const panels = maps[map]?.panels
  if (!panels || !boards || !previous || boards === previous || at < 0) return
  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i]
    if (!panel.glass || !previous[i * 6] || boards[i * 6] !== 0) continue
    playImpact(
      play,
      map,
      listener,
      'glass',
      { x: panel.x, y: panel.y + panel.h / 2, z: panel.z },
      at,
    )
  }
}

// A new life restarts counters inside the same room epoch. Keep any real
// first shot, hit or reload in the first report after the respawn.
export function previousGear(p, old) {
  return p.life === old.life
    ? equipped(old, p.sidearm)
    : { ...p, shot: 0, cycle: 0, swing: 0, reload: 0, bladeHits: 0, breaches: 0 }
}

export function timberBreach(map, player, previous) {
  return (
    player.breaches > (previous.breaches ?? 0) && !maps[map]?.boards?.[player.lastBreach]?.glass
  )
}

// Active fields remain stationary and ordered. Match each once, so a
// second activation in the same spot is audible even with identical slots.
export function activations(current, previous) {
  if (!current?.length) return []
  const old = previous?.filter((e) => e.active) ?? []
  return current.filter((e) => {
    if (!e.active) return false
    const index = old.findIndex(
      (p) =>
        p.kind === e.kind &&
        p.owner === e.owner &&
        p.x === e.x &&
        p.y === e.y &&
        p.z === e.z &&
        p.age <= e.age,
    )
    if (index < 0) return true
    old.splice(index, 1)
    return false
  })
}

// Use the same timer edges for live and replay. One SPAS reload timer
// wraps per shell, so a zero -> positive transition alone misses inserts.
// Align the clip to elapsed time if the snapshot arrives past the edge.
export function weaponHandling(play, p, prev, location, at = 0) {
  const tube = location.style === 'Spas' || location.style === 'Lever'
  if (p.knife || p.hp === 0 || (tube && p.sidearm)) return
  if (p.reload && (!prev.reload || (tube && p.ammo > prev.ammo))) {
    const total = p.reloadTotal || (tube ? spasShellTicks : undefined)
    const elapsed = total ? Math.max(0, total - p.reload) : 0
    const empty =
      location.style === 'Spas'
        ? p.reloadStartAmmo === 0 && p.ammo === spasCapacity - 1
        : p.ammo === 0
    return play(
      'reload',
      {
        ...location,
        reloadTotal: total,
        empty,
        ...(tube ? { shell: p.ammo } : {}),
        offset: elapsed * dt,
      },
      at,
    )
  }
  if (location.style === 'Lever') {
    if (prev.cycle > 24 && p.cycle > 0 && p.cycle <= 24) play('cycle', location, at)
  } else if (location.style === 'Spas') {
    const start = Math.round(0.15 / dt)
    const elapsed = spasCycleTicks - p.cycle
    if (
      !p.reload &&
      p.cycle > 0 &&
      elapsed >= start &&
      (!prev.cycle || p.shot !== prev.shot || spasCycleTicks - prev.cycle < start)
    )
      play('cycle', { ...location, offset: (elapsed - start) * dt }, at)
  } else if (prev.cycle > cycleTicks * 0.66 && p.cycle > 0 && p.cycle <= cycleTicks * 0.66)
    play('cycle', location, at)
}

// One independent voice per seat. Resuming a holstered timer seeks to the
// current playhead. Cancellations use replay time in the offline mixer.
export function handlingSounds(play) {
  const active = new Map()
  function update(seat, p, prev, location, at = 0) {
    const last = active.get(seat)
    if (
      last &&
      (!p.reload ||
        p.knife ||
        p.hp === 0 ||
        p.life !== last.life ||
        location.style !== last.style ||
        ((location.style === 'Spas' || location.style === 'Lever') && p.ammo !== last.ammo))
    ) {
      last.stop?.(at)
      active.delete(seat)
    }
    const restart = p.reload && !active.has(seat) && prev.reload
    const stop = weaponHandling(play, p, restart ? { ...prev, reload: 0 } : prev, location, at)
    if (p.reload && !p.knife && p.hp !== 0 && !active.has(seat)) {
      active.set(seat, {
        style: location.style,
        ammo: p.ammo,
        life: p.life,
        stop: typeof stop === 'function' ? stop : undefined,
      })
    }
  }
  update.reset = () => {
    for (const voice of active.values()) voice.stop?.()
    active.clear()
  }
  return update
}

export function matchSound(sound = createSound()) {
  const hud = document.getElementById('hud')
  let activeMap
  function refreshAmbience() {
    const audible = hud && !hud.hidden && !document.hidden && document.hasFocus()
    sound.setAmbience(audible ? activeMap : null)
  }
  if (hud) {
    // Closing a menu or losing the connection can change the view between snapshots.
    new MutationObserver(refreshAmbience).observe(hud, {
      attributes: true,
      attributeFilter: ['hidden'],
    })
    document.addEventListener('visibilitychange', refreshAmbience)
    addEventListener('focus', refreshAmbience)
    addEventListener('blur', () => sound.setAmbience(null))
  }
  const slider = document.querySelector('#volume')
  const button = document.querySelector('#mute')
  const output = document.querySelector('#level')
  let lastVolume = 70
  const key = 'breakline.sound'
  function volume(save) {
    const value = Number(slider.value)
    if (value) lastVolume = value
    sound.setVolume(value / 100)
    button.setAttribute('aria-pressed', String(!value))
    button.setAttribute('aria-label', value ? 'Mute sound effects' : 'Unmute sound effects')
    output.value = value ? value + '%' : 'Muted'
    if (save) {
      try {
        localStorage.setItem(key, JSON.stringify([value, lastVolume]))
      } catch {
        /* Tab-only volume when storage is blocked. */
      }
    }
  }
  try {
    const [level, last] = JSON.parse(localStorage.getItem(key) || '[]')
    if (Number.isFinite(level)) slider.value = level
    if (last > 0 && last <= 100) lastVolume = last
  } catch {
    /* Use the default. */
  }
  volume(false)
  slider.oninput = () => volume(true)
  slider.onchange = () => sound.play('equip')
  button.onclick = () => {
    slider.value = Number(slider.value) ? 0 : lastVolume
    volume(true)
    sound.play('equip')
  }
  for (const event of ['pointerdown', 'keydown']) {
    addEventListener(event, () => sound.unlock(), { capture: true })
  }

  const movement = movementSounds(sound.play)
  const handling = handlingSounds(sound.play)
  // The renderer knows which visible surface carried the contact. Reuse
  // that exact material and world coordinate instead of repeating its raycast.
  let listener, space, arena
  function impact(material, point) {
    if (!document.hidden) playImpact(sound.play, arena, listener, material, point)
  }
  // Compare server snapshots so repeated frames and rejected inputs stay silent.
  function update(m, old, me, watching) {
    arena = m.map
    // Follow the camera after a fall. Only the owner gets damage, hit
    // markers and input-driven blade cues, even while watching a teammate.
    const ear = !m.players[me].hp && watching != null && m.online[watching] ? watching : me
    listener = m.players[ear]
    space = acousticSpace(m.map, listener)
    const infected = m.mode === 'infected'
    const playingMap =
      m.phase === 'live' || m.phase === 'warmup' || (infected && m.phase === 'countdown')
        ? space
        : null
    const selected = m.appearance?.[ear],
      prior = old?.appearance?.[ear]
    if (
      playingMap &&
      (playingMap !== activeMap ||
        selected?.style !== prior?.style ||
        selected?.suppressed !== prior?.suppressed)
    )
      sound.prepare(playingMap, selected)
    if (activeMap !== playingMap) {
      activeMap = playingMap
      refreshAmbience()
    }
    if (!old || m.epoch !== old.epoch || document.hidden) {
      movement.reset()
      handling.reset()
      return
    }
    glassSounds(sound.play, m.map, listener, m.boards, old.boards)
    if (infected && m.phase === 'live' && m.infection.radar && !old.infection?.radar)
      sound.play('start', { rate: 1.65, gain: 0.35 })
    for (const field of activations(m.effects, old.effects))
      sound.play(field.kind, { ...spatial(listener, field), space })
    for (const [i, raw] of m.players.entries()) {
      const p = equipped(raw)
      if (!m.online[i]) continue
      const prev = previousGear(p, old.players[i])
      const local = i === me
      const appearance = m.appearance?.[i]
      const location = {
        space,
        ...(appearance?.wardrobe ? { wardrobe: appearance.wardrobe } : {}),
        style: p.sidearm ? 'Cove' : appearance?.style,
        ...(i === ear ? {} : spatial(listener, p)),
      }
      movement(i, p, prev, location, m.map)
      if (p.shot !== prev.shot) {
        sound.play('shot', {
          ...location,
          style: p.lastStyle ?? location.style,
          suppressed: p.lastSuppressed ?? appearance?.suppressed,
        })
        if (local && p.impact?.hit) sound.play(p.impact.headshot ? 'headshot' : 'hit')
      }
      if (timberBreach(m.map, p, prev)) sound.play('breach', location)
      if (local && p.bladeHits > (prev.bladeHits ?? 0)) sound.play('hit')
      handling(i, p, prev, location)
      if (local && (p.hp < prev.hp || p.armor < prev.armor)) sound.play('hurt')
      if (local && p.armor > prev.armor) sound.play('armor')
      const thrown = infected && p.toss && !prev.toss
      if (thrown)
        sound.play('swing', {
          ...location,
          rate: 1.32,
          offset: 0.205,
          style: swingStyle(p, appearance),
        })
      else if (!local && p.swing > prev.swing)
        sound.play('swing', { ...location, style: swingStyle(p, appearance) })
      if (infected && local) {
        if (p.insert && !prev.insert) sound.play('equip', { gain: 0.78 })
        if (p.infected && !prev.infected && !p.hp) sound.play('knife', { rate: 0.72 })
      }
    }
    if (m.practice) {
      const target = m.practice.target
      movement(2, target, old.practice?.target, { space, ...spatial(listener, target) }, m.map)
    }
    if (
      m.phase !== old.phase ||
      ((m.teamSize > 1 || m.mode === 'flag' || m.mode === 'infected') &&
        m.players.some((p, i) => !p.hp && old.players[i].hp))
    ) {
      if (m.phase === 'live' && old.phase !== 'live') sound.play('start')
      roundEndSound(sound, m, old, me, space, listener)
    }
  }
  return {
    update,
    impact,
    play: sound.play,
    now: sound.now,
    cancelInspect: sound.cancelInspect,
    stopPreview: sound.stopPreview,
    audible: sound.audible,
    unlock: sound.unlock,
  }
}
