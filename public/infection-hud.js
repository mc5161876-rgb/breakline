const el = (id) => document.getElementById(id)
const text = (node, value) => {
  if (node.textContent !== String(value)) node.textContent = value
}
const clock = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')

// Rank tied scores equally. Keep seat numbers consistent with the world markers.
function standings(board, s, me) {
  const signature = [s.epoch, me, ...s.players.map((p) => p.points)].join('/')
  if (board.dataset.result === signature) return
  board.dataset.result = signature
  board.replaceChildren()
  const order = s.players.map((p, i) => ({ seat: i, points: p.points }))
  order.sort((a, b) => b.points - a.points)
  let rank
  for (const [index, { seat, points }] of order.entries()) {
    if (!index || order[index - 1].points !== points) rank = index + 1
    const row = document.createElement('li')
    row.toggleAttribute('data-you', seat === me)
    row.innerHTML = '<b></b><span></span><strong></strong>'
    row.firstElementChild.textContent = '#' + rank
    row.children[1].textContent = 'P' + (seat + 1) + (seat === me ? ' · You' : '')
    row.lastElementChild.textContent = points + ' pts'
    board.append(row)
  }
}

// The ping is a sampled position supplied by the server. Turning changes
// the bearing, but the marker never follows a moving survivor in real time.
function bearing(arrow, point, view, player) {
  const dx = point.x - view.x,
    dz = point.z - view.z,
    dy = point.y - player.y
  arrow.hidden = Math.hypot(dx, dz) < 0.4
  arrow.style.transform = 'rotate(' + (view.yaw + Math.atan2(dx, -dz)) + 'rad)'
  const level = dy > 1.5 ? ' above' : dy < -1.5 ? ' below' : ''
  return 'Last ping · ' + Math.round(Math.hypot(dx, dz, dy)) + ' m' + level
}

export function infectionHUD() {
  const hud = el('hud')
  const strip = el('round-progress')
  const board = document.createElement('ol')
  board.id = 'infection-board'
  board.hidden = true
  board.setAttribute('aria-label', 'Infected standings by points')
  el('round-log').after(board)
  const status = document.createElement('div')
  status.id = 'infection-status'
  status.hidden = true
  status.innerHTML = '<b aria-hidden="true">↑</b><span></span>'
  const arrow = status.firstElementChild
  const call = document.createElement('div')
  call.id = 'infection-call'
  call.setAttribute('role', 'status')
  call.hidden = true
  hud.append(status, call)
  let last, until

  function announce(label) {
    text(call, label)
    if (!call.hidden) for (const animation of call.getAnimations()) animation.currentTime = 0
    call.hidden = false
    until = performance.now() + 2300
  }

  function update(s, me) {
    if (s?.mode !== 'infected') {
      if (last) {
        board.hidden = call.hidden = status.hidden = true
        delete hud.dataset.infection
        last = null
      }
      return
    }
    board.hidden = s.phase !== 'match'
    if (!board.hidden) standings(board, s, me)

    const player = s.players[me]
    const live = s.phase === 'live'
    const countdown = s.phase === 'countdown'
    const total = s.players.length
    const infected = s.players.filter((p) => p.infected).length
    const left = total - infected
    const role = player.infected ? 'Infected' : left === 1 ? 'Last survivor' : 'Survivor'
    hud.dataset.infection = !live ? 'neutral' : player.infected ? 'infected' : 'survivor'
    text(el('mine-label'), 'Survivors')
    text(el('mine'), left)
    text(el('other-label'), 'Infected')
    text(el('theirs'), infected)
    text(
      el('round'),
      countdown ? 'Outbreak' : live ? 'Time left' : board.hidden ? 'Lobby' : 'Match',
    )
    text(el('time'), live || countdown ? clock(s.left) : board.hidden ? 'Warmup' : 'Final')
    strip.hidden = !(live || countdown)
    strip.removeAttribute('data-point')
    if (live) text(strip, role + '  /  ' + player.points + ' pts')
    if (countdown) text(strip, 'Spread out · Anyone can turn')

    if (!live || s.epoch !== last?.epoch) call.hidden = true
    if (live && last?.epoch === s.epoch) {
      if (last.phase === 'countdown')
        announce(s.infection.zero === me ? 'Patient zero · Hunt survivors' : 'Survivor · Hold out')
      else if (left < last.left) {
        const who = !last.infected && player.infected ? 'You turned' : 'Infection'
        announce(who + ' · +' + (last.left - left) * 30 + 's')
      }
    }
    if (!live) status.hidden = true
    last = { phase: s.phase, epoch: s.epoch, left, infected: player.infected }
  }

  function frame(s, me, view, now) {
    if (s.mode !== 'infected' || s.phase !== 'live') return
    if (!call.hidden && now >= until) call.hidden = true
    const player = s.players[me]
    const ping = s.infection.radar
    status.hidden = !!player.hp && !ping
    if (status.hidden) return
    if (!player.hp || !player.infected) arrow.hidden = true
    const message = !player.hp
      ? 'Respawn in ' + Math.max(1, Math.ceil(player.respawnTicks / 60)) + 's'
      : player.infected
        ? bearing(arrow, ping, view, player)
        : 'Radar ping · Move now'
    text(status.lastElementChild, message)
  }
  return { update, frame }
}
