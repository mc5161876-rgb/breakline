import { gearName } from './gear-names.js'
import { playerName } from './player-names.js'

// One weapon per stage. Keep only the existing player guns in the race.
export const ladder = [
  'Ember',
  'Delta',
  'Surge',
  'Swift',
  'Belt',
  'Lever',
  'Ridge',
  'Quarry',
  'Spas',
  'Cove',
  'Knife',
]
const label = (level) => gearName(ladder[level] ?? 'Finished')
const rules = 'Free for all. Every kill changes your weapon. Win with a knife kill.'
export function gunMenu(s, me, map, warning) {
  const type = 'Gun Game  /  ' + map + '  /  Player ' + (me + 1)
  const ready = s.phase === 'ready' || s.phase === 'match'
  const final = s.phase === 'match'
  const active = s.phase === 'live' || s.phase === 'countdown'
  const total = s.players.length
  const here = s.online.filter(Boolean).length
  const votes = s.ready.filter(Boolean).length
  const voted = s.ready[me]
  const winner =
    s.winner < 0 ? 'Draw' : s.winner === me ? 'You won' : playerName(s, s.winner) + ' won'
  return {
    type,
    title: final
      ? winner
      : active
        ? label(s.gun.levels[me])
        : s.phase === 'paused'
          ? 'Player offline'
          : 'Gun Game',
    sub: ready
      ? votes + ' of ' + total + (final ? ' voted for rematch' : ' ready')
      : active
        ? rules
        : here + ' of ' + total + ' connected',
    localText: warning || (active ? 'The match keeps running.' : rules),
    button: active
      ? 'Resume'
      : !ready || voted || here !== total
        ? 'Waiting for players'
        : final
          ? 'Rematch'
          : 'Ready up',
    disabled: !active && (!ready || voted || here !== total),
  }
}

export function gunHUD(s, me, text) {
  const log = document.getElementById('round-log')
  const levels = s.gun.levels
  const mine = levels[me]
  const rank = 1 + levels.filter((n) => n > mine).length
  const next = ladder[mine + 1]
  const progress = document.getElementById('round-progress')
  text('mine-label', 'Stage')
  text('mine', Math.min(mine + 1, ladder.length) + '/' + ladder.length)
  text('other-label', 'Rank')
  text('theirs', '#' + rank)
  text('round', 'Gun Game')
  text('time', s.phase === 'countdown' ? s.left : label(mine))
  progress.hidden = false
  progress.toggleAttribute('data-point', !next)
  text('round-progress', next ? 'Next  /  ' + gearName(next) : 'Final stage  /  Knife kill to win')
  if (s.phase === 'match' || s.phase === 'live') {
    log.hidden = false
    log.replaceChildren()
    delete log.dataset.results
    const order = levels.map((level, i) => ({ level, i })).sort((a, b) => b.level - a.level)
    for (const { level, i } of order) {
      const row = document.createElement('strong')
      row.textContent = (i === me ? 'You' : playerName(s, i)) + ' · ' + label(level)
      log.append(row)
    }
  }
}
