import { playerName } from './player-names.js'

const fields = [
  ['kills', 'K', 'Kills'],
  ['assists', 'A', 'Assists'],
  ['deaths', 'D', 'Deaths'],
  ['headshots', 'HS', 'Headshot kills'],
  ['damage', 'DMG', 'Damage'],
]
const teams = ['Alpha', 'Bravo']
const supported = (s) =>
  Array.isArray(s?.scoreboard) &&
  s.scoreboard.length === s.players.length &&
  s.mode === 'elimination' &&
  ['live', 'paused', 'match'].includes(s.phase)

function table(team) {
  const seat = teams[team][0]
  return `<section>
    <header>
      <h3>${teams[team]}</h3>
      <small></small>
      <strong></strong>
    </header>
    <table aria-label="${teams[team]} player scores">
      <thead><tr><th scope="col">Player</th>
        ${fields.map(([, short, label]) => `<th scope="col" title="${label}" aria-label="${label}">${short}</th>`).join('')}
      </tr></thead>
      <tbody>${Array.from(
        { length: 4 },
        (_, i) => `
        <tr data-seat="${i * 2 + team}">
          <th scope="row"><div class="score-player">
            <span class="score-name"></span>
            <span class="score-tags"><b>${seat}${i + 1}</b><b hidden>You</b><b hidden>Out</b></span>
          </div></th>
          ${fields.map(() => '<td></td>').join('')}
        </tr>`,
      ).join('')}</tbody>
    </table>
  </section>`
}

// Share the same tables between a non-interactive peek (keep focus and
// movement in the game) and a native dialog for touch and keyboard menus.
export function matchScores(world) {
  const button = document.getElementById('open-scores')
  const hint = document.getElementById('scores-hint')
  const dialog = document.createElement('dialog')
  dialog.id = 'scores-dialog'
  dialog.setAttribute('aria-labelledby', 'scores-title')
  const peek = document.createElement('div')
  peek.id = 'scores-peek'
  peek.hidden = true
  const panel = document.createElement('section')
  panel.id = 'match-scores'
  panel.innerHTML = `
    <header class="scores-head">
      <div><small></small><h2 id="scores-title">Scoreboard</h2></div>
      <div class="score-round"><strong></strong><small><time></time><span></span></small></div>
      <span>Release Tab</span>
      <button type="button" aria-label="Back to menu">← Back</button>
    </header>
    <div class="score-cards">${table(0)}${table(1)}</div>
    <footer>
      <div><b>K</b> Kills <b>A</b> <span title="Deal at least 20 damage before a teammate finishes the elimination">Assists</span> <b>D</b> Deaths <b>HS</b> Headshot kills</div>
      <div><b>DMG</b> Damage<span> updates after each round</span></div>
    </footer>`
  document.body.append(dialog, peek)
  const find = (selector) => panel.querySelector(selector)
  const clock = find('time')
  const cards = [...panel.querySelectorAll('.score-cards section')]
  const rows = [...panel.querySelectorAll('tbody tr')]
  const measure = document.createElement('canvas').getContext('2d')
  measure.font = '700 100px Barlow, sans-serif'
  const write = (el, value) => {
    if (el.textContent !== String(value)) el.textContent = value
  }
  let state,
    me,
    canPeek = false

  function time(s) {
    const seconds = Math.max(0, s.left ?? 0)
    write(
      clock,
      s.phase === 'live'
        ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + '  ·  '
        : '',
    )
  }

  function render() {
    const s = state
    const final = s.phase === 'match'
    const mode = s.botMatch ? 'Bot match' : 'Elimination'
    write(find('.scores-head small'), s.teamSize + 'v' + s.teamSize + '  /  ' + mode)
    write(find('h2'), final ? 'Final scores' : 'Scoreboard')
    write(find('.score-round strong'), 'Round ' + s.round)
    write(find('.score-round span'), 'First to ' + s.config.goal)
    time(s)
    panel.toggleAttribute('data-final', final)
    for (const [team, card] of cards.entries()) {
      const alive = s.players.filter((p, i) => i % 2 === team && p.hp).length
      const result = s.winner < 0 ? 'Draw' : s.winner === team ? 'Won' : 'Lost'
      write(
        card.querySelector('small'),
        final ? result : s.phase === 'paused' ? 'Paused' : alive + ' in play',
      )
      write(card.querySelector('strong'), s.scores[team])
      card.toggleAttribute('data-own', team === me % 2)
    }
    for (const row of rows) {
      const i = Number(row.dataset.seat)
      const stats = s.scoreboard[i]
      row.hidden = !stats
      if (!stats) {
        write(row.querySelector('.score-name'), '')
        continue
      }
      const out = !s.players[i].hp
      row.toggleAttribute('data-out', out)
      row.toggleAttribute('data-you', i === me)
      const label = row.querySelector('.score-name')
      const name = playerName(s, i)
      if (label.textContent !== name) {
        label.textContent = name
        // Keep duplicate suffixes with their name at any orientation. A
        // long name may wrap instead of shrinking below the readable floor.
        label.style.setProperty('--fit', 9800 / measure.measureText(name).width + 'cqi')
      }
      const [, self, status] = row.querySelectorAll('b')
      self.hidden = i !== me
      status.hidden = !out && s.online[i]
      write(status, s.online[i] ? 'Out' : 'Offline')
      for (const [j, [key]] of fields.entries()) write(row.cells[j + 1], stats[key])
    }
  }

  function release() {
    if (peek.hidden) return false
    peek.hidden = true
    return true
  }
  function close() {
    release()
    if (dialog.open) dialog.close()
    canPeek = false
    hint.hidden = button.hidden = true
    state = null
  }
  button.onclick = () => {
    if (button.hidden || !state) return
    render()
    dialog.append(panel)
    dialog.showModal()
  }
  find('button').onclick = () => dialog.close()
  addEventListener('keyup', (e) => {
    if (e.key === 'Tab') release()
  })
  addEventListener('blur', release)
  document.addEventListener('visibilitychange', release)

  return {
    release,
    update(s, seat, playing, menu) {
      if (!supported(s)) return close()
      if (state?.phase !== s.phase) close()
      state = s
      me = seat
      canPeek = playing && state.phase === 'live'
      hint.hidden = !canPeek
      button.hidden = !menu
      if (!canPeek) release()
      if (button.hidden && dialog.open) dialog.close()
    },
    refresh(s, seat) {
      // Only the public totals and presence changes can affect these rows.
      // A health change short of elimination must not update the board.
      if (!state) return
      if (state.phase !== s.phase || !supported(s)) return close()
      const previous = state
      state = s
      me = seat
      if (peek.hidden && !dialog.open) return
      if (previous.left !== s.left) time(s)
      if (
        s.scoreboard.some(
          (stats, i) =>
            s.names?.[i] !== previous.names?.[i] ||
            s.online[i] !== previous.online[i] ||
            !!s.players[i].hp !== !!previous.players[i].hp ||
            fields.some(([key]) => stats[key] !== previous.scoreboard[i][key]),
        )
      )
        render()
    },
    keydown(e) {
      if (e.key === 'Escape' && release()) {
        e.preventDefault()
        return true
      }
      if (!canPeek || e.key !== 'Tab' || (e.target !== world && e.target !== document.body))
        return false
      e.preventDefault()
      if (!e.repeat && peek.hidden) {
        render()
        peek.append(panel)
        peek.hidden = false
      }
      return true
    },
  }
}
