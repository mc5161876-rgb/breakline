import { blades } from './blade-catalog.js'
import { playerName } from './player-names.js'

const marks = {
  head: '<circle cx="12" cy="12" r="7"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5M12 12h.1" />',
  shot: '<path d="M8 8h9q3 0 6 4-3 4-6 4H8ZM12 8v8M2 10h3m-4 4h4" />',
  blade: '<path d="m4 21 6-6m-4-3 7 7m-2-4 6-5 4-7-8 3-5 6Z"/>',
  fire: '<path d="M12 22c-8 0-10-8-6-14l3 4q4-6 1-11 9 4 7 12l3-3q2 12-8 12Z"/>',
}
const detail = { head: 'Headshot', shot: 'Shot', blade: 'Blade', fire: 'Molotov' }

function entry(s, me, seat, hit) {
  const owner = hit.owner
  const ownFire = owner === seat
  const kind =
    hit.zone === 'fire' || hit.zone === 'head'
      ? hit.zone
      : blades.some((b) => b.id === hit.weapon)
        ? 'blade'
        : 'shot'
  const row = document.createElement('div')
  const name = (i) => (i === me ? 'You' : playerName(s, i))
  const tag = (i) => (i % 2 ? 'B' : 'A') + (1 + Math.floor(i / 2))
  function person(i) {
    const label = document.createElement('span')
    label.dataset.side = me % 2 === i % 2 ? 'ally' : 'rival'
    if (i === me) label.dataset.you = ''
    label.innerHTML = '<b></b><span></span>'
    label.firstChild.textContent = tag(i)
    label.lastChild.textContent = name(i)
    return label
  }
  const icon = document.createElement('span')
  icon.className = 'finish-mark'
  icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${marks[kind]}</svg>`
  row.setAttribute('role', 'img')
  row.setAttribute(
    'aria-label',
    ownFire
      ? `${name(seat)} (${tag(seat)}) eliminated by own Molotov`
      : `${name(owner)} (${tag(owner)}) eliminated ${name(seat)} (${tag(seat)}). ${detail[kind]}.`,
  )
  if (owner === me || seat === me) row.dataset.local = ''
  row.append(person(owner), icon)
  if (ownFire) row.append('Own fire')
  else {
    icon.classList.add('directed')
    row.append(person(seat))
  }
  return row
}

// Compare adjacent authoritative snapshots. An already-dead player on
// reconnect, a hit marker, or the current spectator target never earns credit.
export function eliminationFeed(log) {
  let shown = 0
  return function update(s, previous, me) {
    if (
      !previous ||
      s.mode !== 'elimination' ||
      s.hunt ||
      s.challenge ||
      s.practice ||
      !(s.teamSize >= 2 && s.teamSize <= 4) ||
      s.scoreboard?.length !== s.players.length ||
      s.epoch !== previous.epoch ||
      s.round !== previous.round ||
      s.teamSize !== previous.teamSize ||
      (s.phase !== 'live' && s.phase !== 'result')
    ) {
      shown = 0
      if (log.firstChild) log.replaceChildren()
      return
    }
    if (previous.phase !== 'live' && previous.phase !== 'countdown') return
    for (let i = 0; i < s.players.length; i++) {
      const { hp, fatal } = s.players[i]
      if (hp !== 0 || !previous.players[i]?.hp || !fatal || shown & (1 << i)) continue
      const id = fatal.owner
      if (
        !Number.isInteger(id) ||
        !s.players[id] ||
        !['head', 'body', 'legs', 'fire'].includes(fatal.zone)
      )
        continue
      if (i % 2 === id % 2 && !(id === i && fatal.zone === 'fire')) continue
      shown |= 1 << i
      const row = entry(s, me, i, fatal)
      // Preserve your own line through simultaneous trades. Keep the latest
      // two other eliminations below it until they expire.
      const top = log.firstChild
      if (top?.hasAttribute('data-local') && !row.hasAttribute('data-local')) top.after(row)
      else log.prepend(row)
      if (log.childElementCount > 3) log.lastChild.remove()
      setTimeout(() => row.remove(), 2950)
    }
  }
}
