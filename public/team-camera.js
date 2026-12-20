import { dt } from './arena.js'
import { recordThrows, replayReadout } from './final-play.js'
import { playerName } from './player-names.js'
import { replayLens } from './replay-focus.js'
import { activeStroke, recordStroke } from './replay-melee.js'
import { dressView, restoreView } from './seat-gear.js'
import { surviving, tag } from './team-view.js'
import { scopeView } from './focus.js'

const tickMs = dt * 1000
const setText = (el, value) => {
  if (el.textContent !== value) el.textContent = value
}

// Only own the foreground between elimination and the round boundary.
// Switching seats has no input on the wire and never saves a loadout.
export function teamCamera(world, view, controls, cycle) {
  const root = document.getElementById('spectating')
  root.setAttribute('role', 'group')
  root.setAttribute('aria-label', 'Spectator')
  root.innerHTML = `
    <button id="follow-prev" type="button" aria-label="Previous teammate" hidden>‹</button>
    <div>
       <strong id="follow-name" role="status">Eliminated</strong>
       <span id="follow-gear" hidden></span>
       <small id="follow-switch" hidden></small>
    </div>
    <button id="follow-next" type="button" aria-label="Next teammate" hidden>›</button>`
  const name = root.querySelector('strong'),
    gear = root.querySelector('span'),
    help = root.querySelector('small')
  const prev = root.querySelector('#follow-prev'),
    next = root.querySelector('#follow-next')
  const canvas = document.createElement('canvas')
  canvas.id = 'follow-lens'
  canvas.hidden = true
  canvas.setAttribute('aria-hidden', 'true')
  world.after(canvas)
  const lens = replayLens(canvas, world)
  const zoom = scopeView()
  const bind = (button, direction) => {
    button.onmousedown = (e) => {
      e.preventDefault()
      e.stopPropagation()
    }
    button.onclick = (e) => {
      e.preventDefault()
      cycle(direction)
    }
  }
  bind(next, 1)
  bind(prev, -1)
  let snapshot, saved, observed, previousStroke, previousItem

  function release() {
    if (saved) {
      view.cancelGesture()
      restoreView(view, saved)
      saved = null
    }
    if (canvas.width) {
      canvas.hidden = true
      canvas.width = canvas.height = 0
    }
    snapshot = observed = previousStroke = previousItem = lastState = lastSeat = undefined
  }

  function observe(s, me, first) {
    if (!surviving(s, me).length) {
      if (snapshot) release()
      return
    }
    if (first || s.epoch !== snapshot?.epoch) release()
    const tick = s.roundTick
    snapshot = {
      epoch: s.epoch,
      tick,
      players: s.players,
      throws: recordThrows(s, snapshot, tick),
      strokes: s.players.map((player, i) =>
        recordStroke(player, tick, snapshot?.strokes[i], s.appearance[i]),
      ),
    }
  }
  function update(s, me, seat, touch) {
    const seats = surviving(s, me)
    const ready = seats.includes(seat)
    const canSwitch = ready && seats.length > 1
    if (!ready) {
      setText(name, 'Eliminated')
      gear.hidden = help.hidden = prev.hidden = next.hidden = true
      root.removeAttribute('data-seat')
      return
    }
    const p = s.players[seat]
    const player = playerName(s, seat)
    const heading = tag(seat) + (player === 'Player ' + (seat + 1) ? '' : ' · ' + player)
    if (root.dataset.seat !== String(seat)) root.dataset.seat = seat
    gear.hidden = false
    setText(name, heading)
    setText(
      gear,
      replayReadout('', { ...p, appearance: s.appearance[seat] }, snapshot?.throws?.[seat]) +
        (p.crouch >= 0.5 ? ' · Crouched' : ''),
    )
    prev.hidden = next.hidden = !canSwitch
    const key = controls.hint('fire')
    help.hidden = touch || !canSwitch || key === '—'
    if (!help.hidden) setText(help, key + ' for next')
  }
  function frame(s, seat, pose, now, received, elapsed, reduced) {
    if (!snapshot || seat == null || !view || s.phase !== 'live' || !pose.hp || pose.seat !== seat)
      return false
    if (!saved) saved = view.status()
    const changing = observed !== seat
    if (changing) {
      view.cancelGesture()
      view.seekUtility?.()
      view.setSeat(seat)
      previousStroke = previousItem = undefined
      observed = seat
    }
    const tick = snapshot.tick + (now - received) / tickMs
    const stroke = activeStroke(snapshot, snapshot, tick, seat)
    const item = snapshot.throws?.[seat]
    if (s !== lastState || seat !== lastSeat) {
      dressView(view, pose)
      lastState = s
      lastSeat = seat
    }
    if (previousStroke !== stroke) {
      if (pose.knife && stroke)
        view.seekSwing(
          received + (stroke.start - snapshot.tick) * tickMs,
          stroke.reverse,
          received + (stroke.previous - snapshot.tick) * tickMs,
        )
      else if (pose.knife) view.cancelGesture()
      previousStroke = stroke
    }
    if (previousItem !== item) {
      view.seekUtility?.(
        item?.kind,
        item ? received + (item.since - snapshot.tick) * tickMs : undefined,
        item?.release == null ? Infinity : received + (item.release - snapshot.tick) * tickMs,
      )
      previousItem = item
    }
    pose.lower = 0
    // Arrive at the selected player's current focus. Within one view,
    // ease the lift and release on the same clock as a local scope.
    if (zoom.active !== !!pose.scoped) zoom.toggle()
    zoom.step(changing || reduced || pose.knife || pose.sidearm || pose.emote ? 1 : elapsed)
    pose.zoom = zoom.zoom
    lens(pose.zoom)
    return true
  }
  let lastState, lastSeat
  return {
    observe,
    release,
    frame,
    update,
    get own() {
      return saved
    },
  }
}
