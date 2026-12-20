import { flagHome } from './flag-home.js'

const el = (id) => document.getElementById(id)
const title = (node, value) => {
  if (node.textContent !== value) node.textContent = value
}

// Score and defeat already have room cues. Report only public changes of
// possession within the same live round, never reconnects or clock ticks.
export function flagEvent(previous, next, me) {
  if (
    !next?.flag ||
    !previous?.flag ||
    previous.epoch !== next.epoch ||
    previous.phase !== 'live' ||
    next.phase !== 'live'
  )
    return
  const a = previous.flag,
    b = next.flag
  if (b.carrier !== null) {
    if (a.carrier === b.carrier) return
    if (b.carrier === me) return 'flagTaken'
    return b.carrier % 2 === me % 2 ? 'flagEscort' : 'flagIntercept'
  }
  if (a.carrier !== null) return b.returnTicks ? 'flagDrop' : 'flagReset'
  if (a.returnTicks && !b.returnTicks) return 'flagReset'
}

const messages = {
  flagTaken: 'You have the flag. Return to your base.',
  flagEscort: 'Your team has the flag. Escort your carrier.',
  flagIntercept: 'The enemy has the flag. Stop their carrier.',
  flagDrop: 'Flag dropped.',
  flagReset: 'The flag returned to the tower.',
}

export function flagUI(send, refresh, sound) {
  const button = el('flag-mode')
  const status = el('flag-status')
  const arrow = status.firstElementChild
  const message = status.lastElementChild
  // Keep metre-by-metre changes out of the live region.
  const announce = document.createElement('span')
  announce.setAttribute('role', 'status')
  announce.className = 'flag-update'
  status.after(announce)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let pulse
  function observe(previous, next, me) {
    const event = flagEvent(previous, next, me)
    if (!event) return
    sound.play(event)
    title(announce, messages[event])
    pulse?.cancel()
    if (!reduced.matches)
      pulse = status.animate(
        [{ boxShadow: '0 0 0 2px #ffffffea' }, { boxShadow: '0 0 0 6px #ffffff00' }],
        { duration: 480, easing: 'ease-out' },
      )
  }
  let selected = false
  let room = null
  button.onclick = () => {
    if (button.hidden) return
    if (room) {
      send({ type: 'mode', mode: selected ? 'elimination' : 'flag', epoch: room.epoch })
    } else {
      selected = !selected
      refresh()
    }
  }
  function update(state, mapId, me, canChoose, challenge) {
    room = state
    const flare = mapId === 'flare' && !challenge && !state?.practice
    if (!flare) selected = false
    else if (state) selected = state.mode === 'flag'
    button.hidden = !(canChoose && flare)
    el('arena-heading').toggleAttribute('data-flag-choice', !button.hidden)
    button.setAttribute('aria-pressed', String(selected))
    title(button.lastElementChild, selected ? 'On' : 'Off')
    status.hidden = !selected || !state || state.phase !== 'live'
    if (!selected) return
    el('practice').hidden = true
    if (!state) el('challenge').hidden = true
    const home = me % 2 ? 'B' : 'A'
    if (!state || ['warmup', 'ready', 'match'].includes(state.phase)) {
      const size =
        state?.teamSize ?? el('team-size').querySelector('[aria-pressed="true"]')?.dataset.size ?? 1
      title(
        el('match-kind'),
        'Flare  /  ' +
          size +
          'v' +
          size +
          '  /  Capture the flag' +
          (state && el('round-choice').hidden ? '  /  First to ' + state.config.goal : ''),
      )
      if (state?.phase === 'ready') {
        title(
          el('local'),
          'Take the flag from the tower to pad ' + home + '. Respawn in 3 seconds.',
        )
        el('local').hidden = false
      }
      if (state?.phase === 'warmup' && !state?.reserved?.some(Boolean))
        title(
          el('local'),
          'Return the tower flag to pad ' + home + '. Captures score. Respawn in 3 seconds.',
        )
    }
  }

  function frame(state, me, view) {
    const f = state?.flag
    if (!f || state.phase !== 'live') {
      status.hidden = true
      return
    }
    status.hidden = false
    const player = state.players[me]
    const mine = f.carrier === me
    const home = flagHome(me)
    const pad = me % 2 ? 'B' : 'A'
    let target = null,
      label
    if (!player.hp) {
      label = 'Respawn in ' + Math.max(1, Math.ceil(player.respawnTicks / 60)) + ' s'
    } else if (mine) {
      label = 'You have the flag · Return to ' + pad
      target = home
    } else if (Number.isInteger(f.carrier) && f.carrier >= 0) {
      const friendly = f.carrier % 2 === me % 2
      label = friendly
        ? 'Escort your carrier to ' + pad
        : 'Enemy has the flag · Stop them at ' + (pad === 'A' ? 'B' : 'A')
      // Indicate the pad, never an opponent's hidden position.
      target = friendly ? home : flagHome(f.carrier)
    } else {
      label = f.returnTicks
        ? 'Flag dropped · ' + Math.ceil(f.returnTicks / 60) + ' s'
        : 'Take the tower flag'
      target = f
    }
    arrow.hidden = !target
    if (target) {
      const dx = target.x - view.x,
        dz = target.z - view.z
      const distance = Math.hypot(dx, dz)
      const rise = target.y - player.y
      arrow.style.transform = 'rotate(' + (view.yaw + Math.atan2(dx, -dz)) + 'rad)'
      if (distance < 2 && rise > 1.5) {
        label = 'Flag above · Use a ramp or ladder'
        arrow.hidden = true
      } else {
        label += ' · ' + Math.round(Math.hypot(distance, rise)) + ' m'
      }
    }
    title(message, label)
  }
  return {
    update,
    frame,
    observe,
    select: (value) => {
      selected = value
    },
    mode: (id) => (id === 'flare' && selected ? 'flag' : 'elimination'),
  }
}
