import { Drill } from './drills.js'
import { rangeArt } from './range-art.js'
import { leverCycleTicks, spasCycleTicks } from './duel.js'
import { direction, eye, dt as step } from './arena.js'
import { keyboardCode, mouseCode } from './bindings.js'
import { maps } from './maps.js'
import { shotPulse } from './balance.js'

const el = (id) => document.getElementById(id)
const modes = {
  flick: [
    'Flick',
    'Tap once per sphere. Chain hits without missing.',
    '<circle cx="19" cy="31" r="8"/><circle cx="52" cy="14" r="8"/><circle cx="79" cy="34" r="8"/>',
  ],
  micro: [
    'Precision',
    'Pick off small targets with short, precise movements.',
    '<circle cx="49" cy="25" r="4"/><path d="M49 5v9m0 22v9M29 25h9m22 0h9"/><circle cx="49" cy="25" r="16" fill="none"/>',
  ],
  track: [
    'Tracking',
    'Hold fire and follow the moving sphere. Every moment counts.',
    '<path d="M8 35Q27 4 52 23T89 11" fill="none" stroke-dasharray="4 4"/><circle cx="62" cy="28" r="10"/>',
  ],
  switch: [
    'Switching',
    'Hold fire. Land three hits on a moving sphere, then switch.',
    '<circle cx="22" cy="16" r="9"/><circle cx="76" cy="33" r="9"/><path d="M39 21l17 6m-3-8 4 8-8 4" fill="none"/>',
  ],
  sweep: [
    'Map sweep',
    'Find four stationary bots. They won’t shoot back.',
    '<path d="M9 42V22l8-7 8 7v20zm63 0V22l8-7 8 7v20z" opacity=".45"/><path d="M37 42V17L49 6l12 11v25z"/><circle cx="49" cy="27" r="6" fill="#11252f"/>',
  ],
  hunt: [
    'Bot hunt',
    'Eliminate four roaming bots in one life.',
    '<g fill="none" stroke-width="3"><circle cx="49" cy="25" r="18"/><path d="M49 1v13m0 22v13M25 25h13m22 0h13"/></g><circle cx="49" cy="25" r="5"/>',
  ],
  team: [
    'Team match',
    'Play elimination from 1v1 to 4v4. Bots fill every other seat.',
    '<path d="M8 8l18 10 18-10v8L26 26 8 16zm0 16 18 10 18-10v8L26 42 8 32z"/><path d="M54 42l18-10 18 10v-8L72 24 54 34zm0-16 18-10 18 10v-8L72 8 54 18z" fill="#a4d7f3" stroke="#d2edff"/>',
  ],
  flag: [
    'Capture the flag',
    'Take Flare’s tower flag back to pad A. Respawn in 3s.',
    '<path d="M29 46V4" fill="none" stroke-width="4"/><path d="M31 7c17-12 23 12 46 0l-8 11 8 9c-21 12-30-12-46 0Z"/><path d="M14 44h31" stroke-width="4"/>',
  ],
}
export const teamDrill = (m) => m === 'team' || m === 'flag'
const bots = (m) => m === 'hunt' || m === 'sweep' || teamDrill(m)
const levels = ['easy', 'normal', 'hard']
const title = (s) => s[0].toUpperCase() + s.slice(1)
const clamp = (v, low, high) => Math.min(high, Math.max(low, v))
const stat = (name, value) => '<div><small>' + name + '</small><b>' + value + '</b></div>'
function read(key) {
  try {
    return localStorage.getItem('breakline.training.' + key)
  } catch {
    return null
  }
}
function save(key, value) {
  try {
    localStorage.setItem('breakline.training.' + key, String(value))
  } catch {
    /* optional */
  }
}

export function training({
  world,
  scene,
  prefs,
  ctx,
  sound,
  controls,
  freeCursor,
  showHome,
  launchBots,
}) {
  const panel = el('training-panel')
  const board = el('range-hud')
  const result = el('range-report')
  const arena = el('training-map')
  const fireKeys = new Set()
  const arrows = new Set()
  let mode = read('mode'),
    level = read('level')
  if (!Object.hasOwn(modes, mode)) mode = 'flick'
  if (!levels.includes(level)) level = 'normal'
  // Retain each tab independently on this device. The older synced mode
  // still seeds a fresh install, but cannot erase the last local team drill.
  const tabFor = (id) => (bots(id) ? 'botDrill' : 'aimDrill')
  const recent = { aimDrill: 'flick', botDrill: 'hunt' }
  recent[tabFor(mode)] = mode
  for (const key of Object.keys(recent)) {
    const saved = read(key)
    if (Object.hasOwn(modes, saved) && tabFor(saved) === key) recent[key] = saved
  }
  const last = read('lastTab')
  if (Object.hasOwn(recent, last)) mode = recent[last]
  for (const [id, map] of Object.entries(maps)) arena.add(new Option(map.name, id))
  const recordKey = () => mode + '.' + level
  let teamSize = Number(read('teamSize'))
  if (![1, 2, 3, 4].includes(teamSize)) teamSize = 2
  const seriesKey = () =>
    mode === 'flag'
      ? 'flagSeries'
      : mode === 'team'
        ? 'teamSeries'
        : bots(mode)
          ? 'botSeries'
          : 'aimSeries'
  const lengths = {}
  for (const key of ['aimSeries', 'botSeries', 'teamSeries', 'flagSeries']) {
    const n = Number(read(key))
    lengths[key] = [3, 5].includes(n) ? n : 1
  }
  // Capture runs on Flare. Keep the selected arena for all other drills.
  let freeArena
  function choose(next) {
    if (next === 'flag' && !arena.disabled) {
      freeArena = arena.value
      arena.value = 'flare'
      arena.disabled = true
    } else if (next !== 'flag' && arena.disabled) {
      arena.disabled = false
      arena.value = freeArena
    }
    mode = next
    recent[tabFor(next)] = next
    const bot = bots(mode)
    el('train-aim').setAttribute('aria-pressed', !bot)
    el('train-bots').setAttribute('aria-pressed', bot)
    el('training-options').dataset.bots = bot
    for (const btn of el('training-options').children) {
      const id = btn.dataset.drill
      btn.hidden = bots(id) !== bot
      btn.setAttribute('aria-pressed', id === mode)
    }
    panel.toggleAttribute('data-team', teamDrill(mode))
    el('train-size').hidden = !teamDrill(mode)
    for (const btn of el('train-size').querySelectorAll('button'))
      btn.setAttribute('aria-pressed', Number(btn.dataset.team) === teamSize)
    el('train-location').hidden = !bot
    el('train-level').hidden = mode === 'sweep'
    for (const btn of el('train-level').querySelectorAll('button'))
      btn.setAttribute('aria-pressed', btn.dataset.level === level)
    const series = lengths[seriesKey()]
    el('series-label').textContent = bot ? 'Best of' : 'Rounds'
    for (const btn of el('train-series').querySelectorAll('button'))
      btn.setAttribute('aria-pressed', Number(btn.dataset.series) === series)
    const best = Number(read(recordKey()))
    el('train-meta').textContent = teamDrill(mode)
      ? (teamSize === 1
          ? 'Solo'
          : 'You + ' + (teamSize - 1) + (teamSize === 2 ? ' ally' : ' allies')) +
        ' vs ' +
        teamSize +
        (teamSize === 1 ? ' bot' : ' bots') +
        '  /  75s'
      : bot
        ? series === 1
          ? '2 min  /  4 bots'
          : 'First to ' + Math.ceil(series / 2) + ' wins  /  2 min per round'
        : (series > 1 ? series + ' × ' : '') +
          '30 sec  /  ' +
          (best > 0 ? 'Best round ' + best : 'Unlimited ammo')
    el('train-go').textContent = teamDrill(mode)
      ? 'Start match   →'
      : 'Start ' + modes[mode][0].toLowerCase() + '   →'
  }
  for (const [id, [name, tip, icon]] of Object.entries(modes)) {
    const button = document.createElement('button')
    button.dataset.drill = id
    button.innerHTML =
      (icon ? '<svg viewBox="0 0 98 50" aria-hidden="true">' + icon + '</svg>' : '') +
      '<b>' +
      name +
      '</b><span>' +
      tip +
      '</span>'
    button.onclick = () => choose(id)
    el('training-options').append(button)
  }
  for (const btn of el('train-level').querySelectorAll('button'))
    btn.onclick = () => {
      level = btn.dataset.level
      choose(mode)
    }
  for (const btn of el('train-series').querySelectorAll('button'))
    btn.onclick = () => {
      lengths[seriesKey()] = Number(btn.dataset.series)
      choose(mode)
    }
  for (const btn of el('train-size').querySelectorAll('button'))
    btn.onclick = () => {
      teamSize = Number(btn.dataset.team)
      choose(mode)
    }
  el('train-aim').onclick = () => choose(recent.aimDrill)
  el('train-bots').onclick = () => choose(recent.botDrill)
  el('train-close').onclick = () => panel.close()
  function open(map, preset) {
    const requestedFlag = preset === 'flag' || (!preset && mode === 'flag')
    const location = (requestedFlag && map === 'flare' ? read('arena') : map) ?? read('arena')
    arena.disabled = false
    arena.value = Object.hasOwn(maps, location) ? location : 'spillway'
    choose(Object.hasOwn(modes, preset) ? preset : mode)
    panel.showModal()
    el('training-options').querySelector('[aria-pressed=true]').focus({ preventScroll: true })
  }
  el('train-go').onclick = () => {
    panel.close()
    save('mode', mode)
    save('lastTab', tabFor(mode))
    save(tabFor(mode), mode)
    if (bots(mode) && mode !== 'flag') save('arena', arena.value)
    save('level', level)
    save(seriesKey(), lengths[seriesKey()])
    if (teamDrill(mode)) save('teamSize', teamSize)
    if (bots(mode)) launchBots(arena.value, mode, level, lengths[seriesKey()], teamSize)
    else begin()
  }

  let art, run, countdown, paused, locked, pose, lastShot, hitAt, cooldown
  let rounds, initialBest
  const roundLabel = () => 'Round ' + (rounds.length + 1) + ' of ' + lengths.aimSeries
  const ongoing = () => run && !paused && !run.done
  const displayRange = (visible) => {
    board.hidden = el('aim').hidden = !visible
    el('menu').hidden = !!run
    world.classList.toggle('range-live', visible)
  }
  function exit() {
    result.close()
    run = null
    arrows.clear()
    fireKeys.clear()
    displayRange(false)
    art?.dispose()
    art = null
    showHome()
  }
  function capture() {
    if (freeCursor.checked || !world.requestPointerLock) return
    try {
      world
        .requestPointerLock({ unadjustedMovement: true })
        ?.catch((e) => {
          if (ongoing() && e.name === 'NotSupportedError') return world.requestPointerLock()
        })
        .catch(() => {})
    } catch {
      /* Relative mouse look remains available. */
    }
  }
  function resume() {
    result.close()
    arrows.clear()
    fireKeys.clear()
    paused = false
    locked = false
    displayRange(true)
    el('range-callout').textContent = ''
    world.focus({ preventScroll: true })
    capture()
  }
  function begin() {
    art ??= rangeArt()
    rounds = []
    initialBest = Number(read(recordKey())) || 0
    startRound()
    resume()
  }
  function startRound() {
    // Keep pointer lock and the scene across rounds. Reset the simulation,
    // pose and held inputs so a shot cannot carry into the next round.
    arrows.clear()
    fireKeys.clear()
    finger = null
    run = new Drill(mode, level, innerWidth / innerHeight)
    pose = {
      x: 0,
      y: eye,
      z: 0,
      yaw: 0,
      pitch: 0,
      seat: 0,
      reloadProgress: 1,
      cycleProgress: 1,
      swingProgress: 1,
      zoom: 1,
      appearance: scene.view?.status(),
    }
    scene.view?.cancelGesture()
    lastShot = hitAt = -1000
    cooldown = 0
    const last = rounds.at(-1)
    countdown = last ? 4 : 2
    el('range-label').textContent =
      modes[mode][0] +
      '  /  ' +
      title(level) +
      (lengths.aimSeries > 1 ? '  /  ' + roundLabel() : '')
    el('range-hint').textContent = modes[mode][1]
    el('range-intermission').hidden = !last
    if (last)
      el('range-intermission').textContent =
        'Round ' + rounds.length + ' complete  ·  ' + last.score + ' pts  ·  ' + last.accuracy + '%'
  }
  function report() {
    if (!run || result.open) return
    paused = true
    locked = false
    arrows.clear()
    fireKeys.clear()
    if (document.pointerLockElement === world) document.exitPointerLock()
    displayRange(false)
    const multi = lengths.aimSeries > 1
    const rows = [...rounds, run]
    const sum = (key) => rows.reduce((total, r) => total + r[key], 0)
    const high = (key) => Math.max(...rows.map((r) => r[key]))
    // Weight by actual attempts, or by elapsed samples in Tracking.
    const hits = sum('hits'),
      shots = sum('shots')
    const accuracy = shots ? Math.round((100 * hits) / shots) : 0
    const best = Number(read(recordKey())) || 0
    const record = run.done && high('score') > initialBest
    const track = mode === 'track'
    const progress = multi
      ? run.done
        ? rows.length + ' rounds'
        : roundLabel() + ' · Paused'
      : run.done
        ? '30 sec'
        : 'Paused'
    el('range-summary').textContent = modes[mode][0] + '  /  ' + title(level) + '  /  ' + progress
    el('range-total').textContent = sum('score') + ' pts'
    el('range-record').textContent = record
      ? 'New best round ' + high('score')
      : best
        ? 'Best round ' + best
        : ''
    el('range-stats').innerHTML =
      stat(track ? 'On target' : 'Accuracy', accuracy + '%') +
      stat(track ? 'Contact' : 'Cleared', track ? (hits / 60).toFixed(1) + 's' : sum('kills')) +
      stat(
        track ? 'Best hold' : 'Best streak',
        track ? (high('bestCombo') / 60).toFixed(1) + 's' : high('bestCombo'),
      )
    const table = el('range-history')
    table.hidden = !multi
    if (multi)
      table.tBodies[0].innerHTML = rows
        .map(
          (row, i) =>
            '<tr><th scope="row">' +
            (i + 1) +
            (row === run && !run.done ? ' · Paused' : '') +
            '</th><td>' +
            row.score +
            '</td><td>' +
            row.accuracy +
            '%</td></tr>',
        )
        .join('')
    el('range-again').textContent = run.done ? 'Play again' : 'Resume'
    result.showModal()
    el('range-again').focus({ preventScroll: true })
  }
  el('range-again').onclick = () => (run.done ? begin() : resume())
  el('range-back').onclick = () => {
    exit()
    el('training').click()
  }
  el('range-end').onclick = exit
  result.oncancel = (e) => {
    e.preventDefault()
    exit()
  }
  function lockChange() {
    if (!ongoing()) return
    if (document.pointerLockElement === world) locked = true
    else if (locked) report()
  }
  function shoot(now) {
    const style = pose.appearance?.style ?? 'Delta'
    lastShot = now
    const hit = run.fire(direction(pose))
    sound.play('shot', {
      style,
      wardrobe: pose.appearance?.wardrobe,
      suppressed: pose.appearance?.suppressed,
      local: true,
    })
    if ((style === 'Spas' || style === 'Lever') && mode !== 'switch')
      sound.play('cycle', { style }, sound.now() + 0.15)
    if (hit) {
      sound.play('hit')
      hitAt = now
    }
  }
  function trigger(code, pressed) {
    if (!pressed) {
      fireKeys.delete(code)
      return
    }
    if (!ongoing() || fireKeys.has(code)) return
    fireKeys.add(code)
    if (countdown <= 0 && mode !== 'track' && (mode !== 'switch' || cooldown <= 0)) {
      shoot(performance.now())
      cooldown = 0.1
    }
  }
  function move(dx, dy) {
    if (!ongoing()) return
    const p = prefs.look(pose.yaw, pose.pitch, dx, dy)
    pose.pitch = clamp(p.pitch, -0.32, 0.66)
    pose.yaw = clamp(p.yaw, -0.83, 0.83)
  }
  // Consume only the range's own controls. Browser shortcuts, menus and
  // ordinary multiplayer bindings retain their default behavior.
  for (const name of ['keydown', 'keyup', 'mousedown', 'mouseup']) {
    addEventListener(
      name,
      (e) => {
        if (!ongoing() || e.metaKey || e.altKey) return
        if (e.target.closest?.('#range-pause')) return
        e.stopImmediatePropagation()
        const button = name.startsWith('mouse')
        const code = button ? mouseCode(e) : keyboardCode(e)
        if (code === 'Escape' && name === 'keydown') {
          e.preventDefault()
          return report()
        }
        if (e.ctrlKey && !button) return
        e.preventDefault()
        const action = controls.action(code)
        if (!e.repeat && action === 'fire') trigger(code, name.endsWith('down'))
        if (['lookUp', 'lookDown', 'lookLeft', 'lookRight'].includes(action))
          name.endsWith('down') ? arrows.add(action) : arrows.delete(action)
      },
      true,
    )
  }
  addEventListener('mousemove', (e) => {
    if (ongoing() && !e.sourceCapabilities?.firesTouchEvents) move(e.movementX, e.movementY)
  })
  let finger
  world.addEventListener('pointerdown', (e) => {
    if (!ongoing() || e.pointerType !== 'touch') return
    e.preventDefault()
    world.setPointerCapture(e.pointerId)
    finger = e
    trigger('touch', true)
  })
  world.addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger?.pointerId) return
    move((e.clientX - finger.clientX) * 2, (e.clientY - finger.clientY) * 2)
    finger = e
  })
  for (const type of ['pointerup', 'pointercancel'])
    world.addEventListener(type, (e) => {
      if (e.pointerId === finger?.pointerId) {
        finger = null
        trigger('touch', false)
      }
    })
  el('range-pause').onclick = report
  addEventListener('blur', () => {
    if (ongoing()) report()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ongoing()) report()
  })
  addEventListener('resize', () => {
    if (innerHeight && innerWidth) run?.resize(innerWidth / innerHeight)
  })
  const text = (id, v) => {
    const n = el(id)
    if (n.textContent !== String(v)) n.textContent = v
  }
  function frame(now, dt) {
    if (!ongoing()) return
    if (arrows.size)
      move(
        720 * dt * (Number(arrows.has('lookRight')) - Number(arrows.has('lookLeft'))),
        540 * dt * (Number(arrows.has('lookDown')) - Number(arrows.has('lookUp'))),
      )
    const firing = fireKeys.size > 0
    if (countdown > 0) {
      countdown -= dt
      el('range-intermission').hidden = countdown <= 2
      text('range-callout', countdown > 0 ? Math.ceil(countdown) : '')
      if (countdown <= 0) sound.play('start')
    } else {
      cooldown -= dt
      if (firing && mode === 'switch' && cooldown <= 0) {
        shoot(now)
        cooldown = Math.max(-dt, cooldown) + 0.1
      }
      const contact = run.step(dt, direction(pose), firing)
      if (mode === 'track') {
        if (contact) hitAt = now
        if (firing && cooldown <= 0) {
          if (contact) sound.play('hit')
          lastShot = now
          cooldown = 0.16
        }
      }
    }
    art.update(run.targets, run.elapsed, run.bursts)
    // Tracking and switching use the same sustained beam or cadence for every loadout.
    const style = pose.appearance?.style
    pose.shot = lastShot >= 0 ? 1 : 0
    pose.lastStyle = style
    pose.shotAge = (now - lastShot) / (1000 * step)
    if ((style === 'Spas' || style === 'Lever') && mode !== 'track' && mode !== 'switch')
      pose.cycleProgress = Math.min(
        1,
        pose.shotAge / (style === 'Spas' ? spasCycleTicks : leverCycleTicks),
      )
    const kick = shotPulse(style, now - lastShot)
    scene.render(pose, null, now, kick * 0.6, null, false, { rangeScene: art.scene }, dt)
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    prefs.draw(ctx, innerWidth, innerHeight, 0, 1)
    if (now - hitAt < 95) {
      ctx.save()
      ctx.translate(innerWidth / 2, innerHeight / 2)
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2)
        ctx.moveTo(7, 7)
        ctx.lineTo(12, 12)
      }
      ctx.stroke()
      ctx.restore()
    }
    text('range-score', run.score)
    text('range-accuracy', run.accuracy + '%')
    text('range-clock', '0:' + String(Math.ceil(30 - run.elapsed)).padStart(2, '0'))
    text(
      'range-chain',
      mode === 'track' ? (run.combo / 60).toFixed(1) + 's hold' : run.combo + ' streak',
    )
    board.style.setProperty('--left', 100 - (run.elapsed * 100) / 30 + '%')
    if (run.done) {
      if (run.score > (Number(read(recordKey())) || 0)) save(recordKey(), run.score)
      if (rounds.length + 1 < lengths.aimSeries) {
        rounds.push(run)
        startRound()
      } else report()
    }
  }
  return {
    open,
    frame,
    lockChange,
    get active() {
      return !!run
    },
  }
}

export function huntReport(state) {
  const h = state.hunt
  const hitRate = h.shots ? Math.round((100 * h.hits) / h.shots) : 0
  return {
    name: h.mode === 'hunt' ? 'Bot hunt · ' + title(h.difficulty) : 'Map sweep',
    tip: modes[h.mode][1],
    title: state.winner === 0 ? 'Map cleared' : state.players[0].hp ? 'Time up' : 'Eliminated',
    summary: h.kills + ' / ' + h.total + ' cleared  ·  ' + h.elapsed.toFixed(1) + 's',
    detail: h.headshots + ' headshots  ·  ' + hitRate + '% accuracy  ·  ' + h.shots + ' shots',
  }
}

// Training gives a bearing, never a silhouette through walls. Help players
// find every stationary target and the last moving guard on large maps.
export function huntHint(s, view) {
  const h = s.hunt
  if (h.mode !== 'sweep' && h.kills < h.total - 1) return ''
  let nearest = Infinity,
    angle
  for (const p of s.players) {
    if (!(p.seat % 2) || !p.hp) continue
    const dx = p.x - view.x,
      dz = p.z - view.z
    const d = Math.hypot(dx, dz)
    if (d >= nearest) continue
    nearest = d
    angle = Math.atan2(dx, -dz) + view.yaw
  }
  if (!Number.isFinite(nearest)) return ''
  const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
    ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
  ]
  return (
    arrow +
    '  ' +
    (h.kills === h.total - 1 ? 'Last bot' : 'Nearest bot') +
    '  ·  ' +
    Math.round(nearest) +
    ' m'
  )
}
