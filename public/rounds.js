// Decisions are made from the running round's rules. A pending host change
// belongs to the next countdown, not the point being played.
export function roundMatch(s) {
  return (
    !!s &&
    !s.gun &&
    s.mode !== 'infected' &&
    !s.challenge &&
    !s.practice &&
    (!s.hunt || s.hunt.series > 1)
  )
}

export function pointLabel(s, seat) {
  if (s.mode === 'infected') return 'Infected'
  const goal = s.config.goal
  if (s.phase === 'match') return s.hunt ? 'Set complete' : 'Match complete'
  if (goal === 1) return 'First to 1'
  const team = seat % 2
  const mine = s.scores[team] === goal - 1
  const theirs = s.scores[1 - team] === goal - 1
  if (mine && theirs) return 'Deciding round'
  if (mine) return s.hunt ? 'Set point' : 'Match point'
  if (theirs) return s.hunt ? 'Bots on set point' : 'Rival match point'
  return 'First to ' + goal
}

export function marks(s, me) {
  if (s.mode === 'infected') return []
  return Array.from(s.history || '', (w) => (w === 'D' ? 'D' : Number(w) === me % 2 ? 'W' : 'L'))
}
const line = (s, me) => s.scores[me % 2] + ' – ' + s.scores[1 - (me % 2)]
export function pickSummary(s, me) {
  if (!roundMatch(s) || s.phase !== 'countdown') return ''
  return (s.round > 1 ? line(s, me) + '   /   ' : '') + pointLabel(s, me)
}

export function setReport(s, report) {
  const h = s.hunt
  if (!(h.series > 1)) return report
  const set = h.summary
  const end = s.phase === 'match'
  const accuracy = set.shots ? Math.round((100 * set.hits) / set.shots) : 0
  return {
    ...report,
    name: report.name + '  /  Best of ' + h.series,
    title: end ? (s.winner === 0 ? 'Set won' : 'Set lost') : report.title,
    summary: end
      ? 'You ' + line(s, 0) + ' Bots   ·   ' + set.kills + ' / ' + set.total + ' cleared'
      : report.summary,
    detail: end
      ? set.headshots +
        ' headshots  ·  ' +
        accuracy +
        '% accuracy  ·  ' +
        set.elapsed.toFixed(1) +
        's'
      : report.detail,
  }
}

const el = (id) => document.getElementById(id)
function label(id, value) {
  const node = el(id)
  if (node.textContent !== value) node.textContent = value
}
const meaning = { W: 'Win', L: 'Loss', D: 'Draw' }
function timeline(s, me) {
  const node = el('round-log')
  const items = marks(s, me)
  node.hidden = !items.length
  const signature = [s.round, s.phase, ...items].join(':')
  if (node.dataset.results === signature) return
  node.dataset.results = signature
  node.replaceChildren()
  if (!items.length) return
  const first = s.round - items.length + Number(s.phase === 'match' || s.phase === 'result')
  const header = document.createElement('strong')
  header.textContent =
    items.length === 1 ? 'Round ' + first : 'Rounds ' + first + '–' + (first + items.length - 1)
  node.append(header)
  for (const [i, v] of items.entries()) {
    const mark = document.createElement('span')
    mark.dataset.result = v
    mark.title = 'Round ' + (i + first) + ' · ' + meaning[v]
    mark.setAttribute('aria-label', mark.title)
    mark.textContent = v
    node.append(mark)
  }
}

export function roundUI(initial, change) {
  const select = el('round-goal')
  for (let i = 1; i <= 15; i++) select.add(new Option(i === 1 ? '1 win' : i + ' wins', String(i)))
  select.value = String(initial)
  select.onchange = () => {
    const goal = Number(select.value)
    change(goal)
    select.blur()
  }
  function update(s, me, canChoose) {
    el('round-choice').hidden = !canChoose || !!s?.gun || s?.mode === 'infected'
    if (canChoose) {
      if (s) select.value = String(s.next.goal)
      label('round-target', 'First to ' + select.value)
    }
    const series = roundMatch(s) && s.phase !== 'warmup'
    const showLog = series && ['ready', 'paused', 'match', 'live', 'result'].includes(s.phase)
    if (showLog) timeline(s, me)
    else el('round-log').hidden = true
    const strip = el('round-progress')
    strip.hidden = !series
    el('round-next').hidden = !series || s.phase !== 'result'
    if (!series) {
      el('round-call').hidden = true
      return
    }
    if (s.phase !== 'live') el('round-call').hidden = true
    const point = pointLabel(s, me)
    const final = s.phase === 'result' || s.phase === 'match'
    const left = s.hunt
      ? 'R' + s.round + '   ·   You ' + line(s, me) + ' Bots'
      : s.teamSize > 1
        ? 'Round ' + s.round
        : ''
    const recent = !s.hunt ? marks(s, me).slice(-6).join(' ') : ''
    const status =
      final && s.phase === 'result'
        ? s.winner < 0
          ? 'Draw'
          : s.winner === me % 2
            ? 'Round won'
            : 'Round lost'
        : point
    label('round-progress', [left, status, recent].filter(Boolean).join('   /   '))
    strip.toggleAttribute(
      'data-point',
      !final && s.config.goal > 1 && Math.max(...s.scores) === s.config.goal - 1,
    )
    if (s.phase === 'result') label('round-next', 'Up next   /   Round ' + (s.round + 1))
  }
  function announce(s, me) {
    if (!roundMatch(s)) return
    const node = el('round-call')
    const label =
      s.mode === 'flag' ? 'Capture the flag' : s.hunt ? 'Clear four bots' : 'Elimination'
    node.textContent =
      'Round ' +
      s.round +
      '   /   ' +
      (s.config.goal > 1 && Math.max(...s.scores) === s.config.goal - 1 ? pointLabel(s, me) : label)
    node.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => {
      node.hidden = true
    }, 1650)
  }
  let timer
  return {
    update,
    announce,
    get goal() {
      return Number(select.value)
    },
  }
}
