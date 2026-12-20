const el = (id) => document.getElementById(id)

// The host picks a total, since the teams change after every infection.
// Track this separately so switching modes restores the original duel size.
export function infectionLobby(query, send, refresh) {
  const button = el('infected-mode')
  const count = el('infected-count')
  const players = Number(query.get('players'))
  if (Number.isInteger(players) && players >= 2 && players <= 8) count.value = String(players)
  let selected = query.has('infected')
  let room,
    normalSize = 1

  button.onclick = () => {
    if (button.hidden) return
    if (room) {
      send({
        type: 'mode',
        epoch: room.epoch,
        mode: selected ? 'elimination' : 'infected',
        teamSize: selected ? normalSize : Number(count.value) / 2,
      })
    } else {
      selected = !selected
      refresh()
    }
  }
  count.onchange = () => {
    if (room) send({ type: 'teamSize', teamSize: Number(count.value) / 2, epoch: room.epoch })
    else refresh()
  }
  return {
    select: (value) => {
      selected = value
    },
    get size() {
      return Number(count.value) / 2
    },
    get selected() {
      return selected
    },
    update(state, changeable, size) {
      room = state
      if (state) selected = state.mode === 'infected'
      if (!selected) normalSize = size
      else if (state) count.value = String(state.players.length)
      button.hidden = !changeable
      button.setAttribute('aria-pressed', String(selected))
      button.lastElementChild.textContent = selected ? 'On' : 'Off'
      el('infected-options').hidden = !selected || !changeable
      el('menu').toggleAttribute('data-infected', selected)
      el('dev').hidden = selected
    },
  }
}

export function infectionMenu(s, me, map, local, warning) {
  const total = s.players.length
  const here = s.online.filter(Boolean).length
  const type = 'Infected  /  ' + map + '  /  Player ' + (me + 1)
  const rules = 'One player turns at random. Stay alive until time runs out.'
  if (s.phase === 'warmup') {
    return {
      type,
      title: 'Room open',
      sub:
        here +
        ' of ' +
        total +
        ' connected. ' +
        (local
          ? 'This invite works on this computer only.'
          : 'Share the invite with the remaining players.'),
      localText: warning || rules,
      button: 'Waiting for players',
      disabled: true,
    }
  }
  if (s.phase === 'match' || s.phase === 'ready') {
    const final = s.phase === 'match'
    const votes = s.ready.filter(Boolean).length
    const voted = s.ready[me]
    return {
      type,
      title: final
        ? s.winner === 1
          ? 'Infected win'
          : 'Survivors win'
        : voted
          ? 'You’re ready'
          : total + ' connected',
      sub: votes + ' of ' + total + (final ? ' voted for rematch' : ' ready · 10 seconds to hide'),
      localText:
        warning ||
        (here !== total
          ? 'Waiting for a player to reconnect.'
          : final
            ? 'A rematch draws a new loadout and selects patient zero again.'
            : rules),
      button:
        here !== total
          ? 'Player offline'
          : voted
            ? 'Waiting for players'
            : final
              ? 'Rematch'
              : 'Ready up',
      disabled: voted || here !== total,
    }
  }
  if (s.phase === 'paused')
    return {
      type,
      title: 'Player offline',
      sub: 'Their seat is reserved for 60 seconds. The outbreak restarts when everyone is ready again.',
      button: 'Waiting for players',
      disabled: true,
    }
  const infected = s.players[me].infected
  return {
    type,
    title: s.phase === 'countdown' ? 'Find cover' : infected ? 'Infected' : 'Survivor',
    sub: infected ? 'Hunt every survivor. You respawn in three seconds.' : rules,
    localText: 'The timer keeps running while this menu is open.',
    button: 'Resume',
  }
}
