import { reloadClock } from './pose.js'
import { drawTiming, lowerMs } from './draw-timing.js'
import { practiceSummary, targetDisplay } from './practice-hud.js'
import { snapshotSession } from './native-reader.js'
import { allyInLine, drawAlly } from './ally-block.js'
import { actionHint, drawHint } from './context-hint.js'
import { gunHUD, gunMenu } from './gun-game.js'
import { infectionHUD } from './infection-hud.js'
import { infectionLobby, infectionMenu } from './infection-lobby.js'
import { flagUI } from './flag-ui.js'
import { version as currentVersion, protocol, localPort, previousPreview } from './build.js'
import { fallDirection, roundEnd } from './round-end.js'
import { walkBit } from './gait.js'
import { emotes, isEmote } from './emotes.js'
import { emoteWheel } from './emote-wheel.js'
import { danceMenu } from './dance-menu.js'
import { interpolateBody, viewPosition } from './jump.js'
import { teamSignals, canMark } from './team-signals.js'
import { teamCamera } from './team-camera.js'
import { squadView, occupied, alive, side, tag } from './team-view.js'
import { remoteMotion } from './remote-motion.js'
import { gearHints, vitals } from './vitals.js'
import { training, huntReport, huntHint, teamDrill } from './training.js'
import { challengeSummary, saveResult } from './challenge.js'
import { gearName, isLeverOrBelt, primaryChoices, primaryId } from './gear-names.js'
import { bindings, keyboardCode, mouseCode, wheelCode, label } from './bindings.js'
import { bindMenu } from './bind-menu.js'
import { makeScene } from './scene.js'
import { gameAssets, loadoutKey, preparePlay } from './game-start.js'
import { ammoHud } from './ammo-hud.js'
import { scopeView, magnification } from './focus.js'
import { preferences } from './preferences.js'
import { crouchBit, eyeHeight } from './stance.js'
import { dt, validMap } from './arena.js'
import {
  cycleTicks,
  spasCycleTicks,
  leverCycleTicks,
  equipped,
  snapshotTicks,
  inputLimit,
  roomDefaults,
  finishFraction,
  isSniper,
  stepPlayer,
  swingTicks,
} from './duel.js'
import { matchSound } from './match-sound.js'
import { arenaTour } from './arena-tour.js'
import { viewsFor, overview } from './views.js'
import { playHub } from './play-hub.js'
import { maps } from './maps.js'
import { shotBloom, shotPulse } from './balance.js'
import { pickSummary, roundUI, setReport } from './rounds.js'
import { roundPicker } from './round-picker.js'
import { cosmetics, cosmeticsKey, readCosmetics, applyCosmetics } from './cosmetics.js'
import { finaleSeconds } from './finale.js'
import { matchCast, finaleUI } from './finale-ui.js'
import { installPlayerNames } from './player-names.js'
import { matchScores } from './scoreboard.js'
import { eliminationFeed } from './elimination-feed.js'
import { bladeInput } from './blade-input.js'
import { bladeCue } from './blade-catalog.js'
import { characterPreview } from './watch.js'
import { challengeReplay } from './replay.js'
import { touchControls } from './touch.js'
import { utilityRecoveryMs, atUtilityLimit } from './utility.js'
const $ = (id) => document.getElementById(id)
const query = new URLSearchParams(location.search)
const online = location.pathname.startsWith('/friends/')
const launch = online && query.has('host-room')
const quickStart =
  launch &&
  ![
    'training',
    'practice',
    'challenge',
    'emotes',
    'watch',
    'customize',
    'look',
    'loadout',
    'tour',
    'crosshair',
    'mouse',
    'keybinds',
  ].some((mode) => query.has(mode))
if (launch) {
  // Consume this launch request before opening a socket. Reloads must join
  // the reserved seat, and leaving must return to the ordinary lobby.
  const url = new URL(location.href)
  url.searchParams.delete('host-room')
  history.replaceState(history.state, '', url)
}
const baseline = query.has('blockout')
const { pilot, preview, favorite } = await gameAssets(query)
// An explicit map link or arena click wins over a remembered bot drill.
let selectedArena = validMap(query.get('map')) ? query.get('map') : null
let mapId = selectedArena ?? 'spillway'
let views = viewsFor(mapId)
const version = preview ? currentVersion : pilot ? '0.2.0' : '0.1.0'
$('world').dataset.build = version
const mac = /Mac/.test(navigator.platform)
const launcherExtension = mac ? '.command' : /Win/.test(navigator.platform) ? '.cmd' : '.sh'
// One tab with no server behind it, made by build-solo.js. Bots take the other seats.
const solo = 'solo' in document.documentElement.dataset
const local = !online && !solo && ['localhost', '127.0.0.1'].includes(location.hostname)
if (online) {
  $('invite').prepend($('copy'))
  $('review')?.remove()
  $('hear-steps')?.remove()
  const share = document.createElement('button')
  share.id = 'share-lobby'
  share.type = 'button'
  share.setAttribute('aria-live', 'polite')
  share.textContent = 'Copy lobby link'
  share.onclick = async () => {
    const address = location.origin + location.pathname
    try {
      await navigator.clipboard.writeText(address)
      share.textContent = 'Lobby link copied ✓'
      setTimeout(() => (share.textContent = 'Copy lobby link'), 2000)
    } catch {
      window.prompt('Copy this lobby link so friends can create their own rooms.', address)
    }
  }
  $('menu').querySelector('footer').append(share)
}
const world = $('world'),
  menu = $('menu'),
  panel = $('panel'),
  freeCursor = $('free-cursor'),
  ctx = $('aim').getContext('2d')
// A local practice link can opt this tab out of capture. Room invitations
// never contain a player's cursor preference.
const cursorKey = 'breakline.freeCursor'
if (query.has('free')) {
  const url = new URL(location.href)
  url.searchParams.delete('free')
  history.replaceState({ freeCursor: true }, '', url)
}
freeCursor.checked = history.state?.freeCursor === true
try {
  if (!freeCursor.checked) freeCursor.checked = localStorage.getItem(cursorKey) === 'true'
} catch {
  // The checkbox still works for the current tab.
}
freeCursor.onchange = () => {
  cursorOrigin()
  history.replaceState(history.state?.seat ? { seat: history.state.seat } : null, '', location.href)
  try {
    localStorage.setItem(cursorKey, String(freeCursor.checked))
  } catch {
    // Storage is optional.
  }
  display()
}
let scene
try {
  scene = makeScene(world, pilot, preview, mapId, (kind, pos, material = kind) => {
    if (!replay.active) sound.impact?.(material, pos)
  })
} catch (e) {
  $('sub').textContent =
    'WebGL 2 is unavailable. Try a desktop browser with graphics acceleration enabled.'
  throw e
}
const drawVitals = vitals()
const sound = matchSound()
const scope = scopeView()
const controls = bindings()
const hint = controls.hint
const openBindings = bindMenu(controls, refreshHints)
const prefs = preferences({
  canvas: world,
  runningSpread: () => state?.config?.bloom,
  getPose: () => ({
    ...scene.pose(),
    ...scene.view?.status(),
    equipped: gearName(world.dataset.look),
  }),
  version,
  close: () => display(),
})
let socket,
  room = location.hash.slice(1),
  me = 0,
  state,
  connected = false,
  dead = false,
  retry,
  retrySeatUntil = 0,
  seatToken = history.state?.seat?.id === room ? history.state.seat.token : null
try {
  if (room && !seatToken) seatToken = sessionStorage.getItem(room)
} catch {
  // Storage can be blocked. The current tab can still join a room.
}
let startPractice = false,
  practiceStart = null,
  challengeRequested = false,
  huntRequested = null
const grenadeRule = $('grenades')
grenadeRule.checked = query.has('grenades') && !room
const utilities =
  Array.isArray(favorite?.utilities) &&
  favorite.utilities.length === 2 &&
  favorite.utilities.every((k) => ['smoke', 'flash', 'molotov'].includes(k))
    ? [...favorite.utilities]
    : ['smoke', 'flash']
// Keep the weapon underneath the utility selected. A throw is a single
// input edge and never becomes a held trigger when that weapon returns.
let grenade = null
const utilityAllowed = () =>
  state ? (state.phase === 'countdown' ? state.config : state.next).grenades : grenadeRule.checked
grenadeRule.onchange = () => {
  if (state && me === 0) send({ type: 'settings', values: { grenades: grenadeRule.checked } })
  else display()
}
function syncUtilities() {
  if (
    state &&
    !state.infection &&
    utilityAllowed() &&
    connected &&
    ['countdown', 'warmup', 'ready', 'match'].includes(state.phase)
  )
    send({ type: 'utilities', picks: utilities, epoch: state.epoch })
}
// A Gun Game stage only borrows the first-person model. Return the player's
// actual primary when the same lobby changes back to normal rules.
let regularGun
function saveLoadout() {
  const { style, suppressed } = scene.view.status()
  try {
    localStorage.setItem(loadoutKey, JSON.stringify({ style, suppressed, utilities }))
  } catch {
    /* Optional. */
  }
}

let readyAt = null,
  clickToLook = false
let dragMode = false,
  active = false,
  camera = null,
  pose,
  previousStep,
  yaw = 0,
  pitch = 0,
  prior = null,
  received = 0
const remote = remoteMotion()
const squad = squadView()
let teamSize = 1
for (const b of $('team-size').children)
  b.onclick = () => {
    const size = Number(b.dataset.size)
    if (state) send({ type: 'teamSize', teamSize: size, epoch: state.epoch })
    else teamSize = size
    display()
  }
const arrows = new Set()
const held = new Set()
// A direction can be held across the server acknowledgement for practice or a round.
const startingKeys = new Set()
const mouseButtons = new Map()
let cursorX, cursorY
let turning = 0
let secondaryAt = -Infinity
let viewRecoil = 0,
  viewRecoilYaw = 0,
  rivalKickAt = -500
let keys = 0,
  pressed = 0,
  crouchToggled = false,
  shownCrouch,
  shownLow,
  emotePressed = null,
  swingPressed = false,
  quickStrike = null,
  breachedAt = -1000,
  bladeHitAt = -1000,
  throwBlade = false,
  placeInsert = false,
  down = false,
  tap = false,
  reloadPressed = false,
  pending = [],
  seq = 0,
  kickAt = -500,
  hitAt = -500,
  practiceHitUntil = 0,
  hurtAt = -500,
  point = null
let lastFrame = performance.now(),
  budget = 0,
  dirty = true,
  action,
  warning = ''
const send = (m) => {
  if (socket?.readyState === 1) socket.send(JSON.stringify(m))
}
const signals = teamSignals((...args) => sound.play(...args))
const playerNames = installPlayerNames(send)
const scores = matchScores(world)
const eliminations = eliminationFeed($('eliminations'))
const flags = flagUI(send, display, sound)
const outbreak = infectionLobby(query, send, display)
const infection = infectionHUD()
const canMove = (s) =>
  s.phase === 'live' || (s.mode === 'infected' ? s.phase === 'countdown' : s.phase === 'warmup')
const respawns = (s) => s?.mode === 'flag' || s?.mode === 'infected' || !!s?.gun
const rounds = roundUI(roomDefaults.goal, (goal) => {
  if (state && connected && !me) send({ type: 'settings', values: { goal } })
  else display()
})
let gunPicked = query.has('gun')
let gunSize = Math.min(8, Math.max(2, Number.parseInt(query.get('players')) || 2)) / 2
let fillBots = solo,
  lobbyDifficulty = 'normal',
  lobbyRegen = roomDefaults.regen
let classicLobby =
  query.has('classic') ||
  query.has('practice') ||
  query.has('blockout') ||
  query.get('layout') === 'classic'
const hub = playHub({
  send,
  refresh: display,
  online,
  local,
  solo,
  classic: () => {
    classicLobby = true
    gunPicked = false
    display()
  },
  choose(change) {
    if (change.map) {
      selectedArena = change.map
      setMap(selectedArena)
      const url = new URL(location.href)
      url.searchParams.set('map', mapId)
      for (const k of ['gun', 'infected', 'players']) url.searchParams.delete(k)
      history.replaceState(history.state, '', url)
    }
    if (change.mode) {
      gunPicked = change.mode === 'gun'
      outbreak.select(change.mode === 'infected')
      flags.select(change.mode === 'flag')
    }
    if (change.teamSize) {
      if (outbreak.selected) $('infected-count').value = String(change.teamSize * 2)
      else if (gunPicked) gunSize = change.teamSize
      else teamSize = change.teamSize
    }
    if (change.fillBots !== undefined) fillBots = change.fillBots
    if (change.difficulty) lobbyDifficulty = change.difficulty
  },
  settings(values) {
    if (state) send({ type: 'settings', values })
    else {
      $('round-goal').value = String(values.goal)
      grenadeRule.checked = values.grenades
      lobbyRegen = values.regen
    }
  },
})
$('return-hub').onclick = () => {
  classicLobby = false
  display()
}
$('next-arena').onclick = () => {
  classicLobby = false
  display()
  hub.maps()
}
const trainer = training({
  world,
  scene,
  prefs,
  ctx,
  sound,
  controls,
  freeCursor,
  showHome() {
    dirty = true
    display()
  },
  launchBots(map, hunt, difficulty, series, size) {
    if (room || state || socket || picking) return
    setMap(map)
    huntRequested = { hunt, difficulty, series, ...(teamDrill(hunt) && { teamSize: size }) }
    connect(true)
  },
})
$('training').onclick = () => {
  if (!room && !state && !socket && !picking) trainer.open(selectedArena)
}
// A flag duel, like a team game, needs independent fall animations while
// the clock and any surviving players continue moving.
const independentLives = (s) => s?.teamSize > 1 || respawns(s)
const eliminated = (s) => independentLives(s) && !s.players[me].hp
const text = (id, v) => {
  if ($(id).textContent !== String(v)) $(id).textContent = v
}
const melee = bladeInput((now) => {
  if (!scene.view?.knife || !scene.view.swing(now)) return false
  swingPressed = true
  sound.play('swing', { style: world.dataset.look, reverse: scene.view.swingReverse })
  return true
})
// A start can still be in flight when the player moves, fires or exits.
const emoteSent = () => state?.players[me]?.emote || pending.some((cmd) => isEmote(cmd.emote))
const low = (p) => p?.crouch >= 0.5
const heldCrouch = () => controls.slots('holdCrouch').find((code) => held.has(code))
const crouchInput = () => (crouchToggled ? 'toggle' : keys & crouchBit ? heldCrouch() : null)
function releaseControls(keepStance = false) {
  wheel.close()
  touch.reset()
  // A deliberate pause keeps cover. Keyup still releases a physical hold
  // in the menu, and a window blur forgets all physical inputs.
  for (const code of held)
    if (!keepStance || controls.action(code) !== 'holdCrouch') held.delete(code)
  for (const [button, code] of mouseButtons) if (!held.has(code)) mouseButtons.delete(button)
  cursorOrigin()
  secondaryAt = -Infinity
  keys = keepStance && heldCrouch() ? crouchBit : 0
  pressed = 0
  arrows.clear()
}
const clear = (keepStance = false) => {
  melee.cancel()
  endQuickStrike()
  releaseControls(keepStance)
  sound.cancelInspect()
  scope.close(true)
  down = tap = swingPressed = reloadPressed = throwBlade = placeInsert = false
  emotePressed = null
  // Movement ticks stop in the menu. Release held gear and any emote
  // before another tab takes focus, even if the start is still in flight.
  const crouch = !!crouchInput()
  const sent = pending.length ? !!(pending.at(-1).k & crouchBit) : !!state?.players[me]?.crouchHeld
  if (
    connected &&
    state &&
    ((grenade && !grenade.until) ||
      emoteSent() ||
      (keepStance && canMove(state) && state.players[me].hp && crouch !== sent))
  )
    send({
      type: 'move',
      emote: 'stop',
      epoch: state.epoch,
      life: state.players[me].life,
      seq: ++seq,
      k: crouch ? crouchBit : 0,
      yaw,
      pitch,
      knife: !!scene.view?.knife,
      karambit: !!scene.view?.karambit,
      sidearm: !!scene.view?.sidearm,
    })
  cancelUtility()
}
function returnToMenu() {
  unlock()
  display()
}
const touch = touchControls({
  world,
  input: (id, start) => {
    const code = 'Touch:' + id
    if (start) press(code, id)
    else release(code, id)
  },
  look,
  exit: returnToMenu,
  change: () => {
    if (!touch.enabled && hint('crouch') === '—') crouchToggled = false
    if (active || camera) unlock()
    if (scene.view) showLook(false)
    display()
  },
})
const follow = teamCamera(world, scene.view, controls, cycleCamera)
function cycleCamera(step) {
  if (!active || !connected || !state || !squad.cycle(state, me, step)) return
  follow.update(state, me, squad.watching, touch.enabled)
}
let outfit = readCosmetics()
// Keep shortcut order local. The wire and replay format always use physical blade types.
const bladeOrderKey = 'breakline.firstBlade'
let ringFirst = outfit.blade === 'Knife' && outfit.ring !== 'Karambit'
try {
  const first = localStorage.getItem(bladeOrderKey)
  if (first === outfit.blade || first === outfit.ring) ringFirst = first === outfit.ring
} catch {}
function orderedBlades({ blade, ring }) {
  return ringFirst ? { blade: ring, ring: blade } : { blade, ring }
}
if (scene.view) applyCosmetics(scene.view, outfit)
const dances = danceMenu({
  recovering: () => !!(state?.players[me]?.emote || state?.players[me]?.emoteRecovery),
  controls,
  view: scene.view,
  shortcut: () => hint('emote'),
  costume: () => outfit.wardrobe,
  close(resume, use) {
    if (watch.active) return watch.resumeLocker()
    dirty = true
    showLook(false)
    display()
    if (resume && connected && ['warmup', 'live'].includes(state?.phase)) {
      enter()
      // Opening the chooser already sent a stop. A fast selection can
      // precede its acknowledgement, so a fresh selection is never a toggle.
      if (active && use && state.players[me].hp) beginEmote()
    } else $('open-emotes').focus({ preventScroll: true })
  },
})
const wheel = emoteWheel({ dances, hint, play: beginEmote, library: openEmotes })
function beginEmote(id = dances.selected.id) {
  if (
    !active ||
    !connected ||
    !state.players[me].hp ||
    pose.emoteRecovery ||
    (keys | pressed) & ~walkBit ||
    down ||
    tap ||
    swingPressed ||
    reloadPressed
  )
    return
  // Never stand someone out of cover to start a dance.
  if (crouchInput() || pose.crouch) return
  // An accepted cut still owns the hand until recovery. Check both
  // clocks so an in-flight command or delayed snapshot cannot hide it.
  if (state.players[me].swing || !scene.view.beginEmote(performance.now())) return
  melee.cancel()
  scope.close(true)
  sound.cancelInspect()
  emotePressed = id
}
function openEmotes(id) {
  if (
    !scene.view ||
    camera ||
    picking ||
    watch.active ||
    replay.active ||
    trainer.active ||
    document.querySelector('dialog[open]') ||
    (state && (!state.players[me].hp || !['warmup', 'live'].includes(state.phase)))
  )
    return
  const resume = active
  unlock(true)
  display()
  dances.open(resume, id)
}
$('open-emotes').onclick = () => openEmotes()
let previewButton = 'watch'
let saveNotice = ''
let saveTimer
const watch = characterPreview({
  scene,
  sound,
  hint,
  close: closeWatch,
  editEmotes: (wardrobe) => dances.open(false, undefined, wardrobe),
  ringFirst: () => ringFirst,
  equip(value, kitsSaved, firstCurved, selected) {
    ringFirst = firstCurved
    outfit = cosmetics(value)
    clearTimeout(saveTimer)
    saveNotice = kitsSaved ? '' : 'Couldn’t save kits. They’ll last in this tab.'
    try {
      localStorage.setItem(cosmeticsKey, JSON.stringify(outfit))
      localStorage.setItem(bladeOrderKey, ringFirst ? outfit.ring : outfit.blade)
    } catch {
      saveNotice = 'Couldn’t save. Changes last in this tab only.'
    }
    if (saveNotice)
      saveTimer = setTimeout(() => {
        saveNotice = ''
        if (!menu.hidden && $('local').hasAttribute('data-notice')) display()
      }, 5500)
    applyCosmetics(scene.view, outfit)
    if (selected && scene.view.knife) scene.view.setKnife(true, -1000, ringFirst)
    if (connected) send({ type: 'cosmetics', ...outfit })
    showLook(false)
    dirty = true
  },
})
const replay = challengeReplay({ scene, world, close: closeReplay })
function closeReplay() {
  replay.hide()
  dirty = true
  display()
  $('open-replay').focus({ preventScroll: true })
}
$('open-replay').onclick = () => {
  if (
    !connected ||
    state?.phase !== 'match' ||
    state.ready[me] ||
    readyAt !== null ||
    (state.challenge && !finishedFrame) ||
    !replay.available ||
    picking
  )
    return
  replay.open(me)
  display()
}
function closeWatch(primary) {
  watch.hide()
  // Use the same readiness gate, silencer rules and persistence as Loadout.
  if (primary) choosePrimary(primary)
  dirty = true
  display()
  $(previewButton).focus({ preventScroll: true })
}
function canPreview(button) {
  if (!canChoose() || picking) return false
  if (!state || state.phase === 'warmup') return true
  // After our vote the last teammate can start the countdown at any time.
  // Don't open a draft that could be discarded before Equip.
  return (
    button === 'customize' &&
    state.phase === 'ready' &&
    !state.challenge &&
    !state.hunt &&
    !state.botMatch &&
    readyAt === null &&
    !state.ready[me]
  )
}
for (const button of ['watch', 'customize']) {
  $(button).onclick = () => {
    if (!canPreview(button) || document.querySelector('dialog[open]')) return
    unlock()
    previewButton = button
    watch.open(mapId, scene.view.status().style, button === 'customize')
    display()
  }
}
function setMap(id) {
  if (id !== mapId) {
    scene.setMap(id)
    mapId = id
    views = viewsFor(id)
    dirty = true
    camera = null
  }
  world.dataset.map = id
  const name = maps[id].name
  document.title = 'Breakline · ' + name
  world.setAttribute('aria-label', name + ' game')
  text('map-name', name)
  text('map-number', 'Map  /  ' + String(1 + Object.keys(maps).indexOf(id)).padStart(2, '0'))
  for (const b of $('maps').children) b.setAttribute('aria-pressed', b.dataset.map === id)
  filterArenas()
  bookmarks()
}

function canPracticeTour() {
  return (
    connected &&
    state?.phase === 'warmup' &&
    state.teamSize === 1 &&
    state.practice?.owner === 0 &&
    me === 0 &&
    occupied(state) === 1 &&
    !state.reserved?.some(Boolean)
  )
}
const tour = arenaTour(scene, (start) => {
  dirty = true
  if ($('open-tour').hidden || menu.hidden) return
  if (
    start &&
    start.map === mapId &&
    !startPractice &&
    (canPracticeTour() || (!state && !socket && !room && !dead))
  ) {
    // Wait for the reset epoch even if we're already practicing at this stop.
    practiceStart = { start, epoch: state?.epoch }
    startPractice = true
    if (!state) return connect(true)
    send({ type: 'practice', mode: state.practice.mode, epoch: state.epoch, start })
    return
  }
  $('open-tour').focus({ preventScroll: true })
})
function openTour(start) {
  if (menu.hidden || startPractice || !(menu.hasAttribute('data-home') || canPracticeTour())) return
  tour.open(
    maps[mapId],
    $('maps').querySelector('[aria-pressed="true"]').dataset.suggest,
    start ?? state?.practice?.stop,
    !!state?.practice,
  )
}
$('open-tour').onclick = () => openTour()

// Browsing suggestions never changes a room, team size or selected arena.
function filterArenas() {
  const size = $('arena-filter').value
  let outside = false
  for (const b of $('maps').children) {
    b.hidden = !!size && b.dataset.suggest !== size
    if (b.dataset.map === mapId) outside = b.hidden
  }
  $('arena-reset').hidden = !size
  text('arena-summary', outside ? 'Selected · ' + maps[mapId].name : 'Any team size works')
  $('arena-guide').toggleAttribute('data-filtered', !!size)
}
$('arena-filter').onchange = filterArenas
$('arena-reset').onclick = () => {
  $('arena-filter').value = ''
  filterArenas()
  $('arena-filter').focus()
}
for (const b of $('maps').children)
  b.onclick = () => {
    if (state) send({ type: 'map', map: b.dataset.map, epoch: state.epoch })
    else {
      selectedArena = b.dataset.map
      setMap(selectedArena)
      const url = new URL(location.href)
      url.searchParams.set('map', mapId)
      history.replaceState(history.state, '', url)
      display()
    }
  }
let finishedFrame = null,
  postMatchStyle = null
let picking = false
const picker = roundPicker({
  choose: choosePrimary,
  utility: (index, kind) => {
    utilities[index] = kind
    syncUtilities()
    picker.update(pickerModel())
    saveLoadout()
  },
  toggle: toggleSilencer,
  confirm: () => closePicker(true),
  hint: (key) => {
    const index = primaryChoices.findIndex((name) => name.toLowerCase() === key)
    return index === -1 ? hint(key) : String(index + 1)
  },
})
function pickerModel() {
  return {
    ...scene.view.status(),
    ...orderedBlades(outfit),
    wardrobe: outfit.wardrobe,
    round: state?.round,
    roundSummary: pickSummary(state, me),
    seconds: state?.phase === 'countdown' ? state.left : null,
    grenades: utilityAllowed(),
    utilities,
    duration: state?.config.pickSeconds,
    capacity: state?.config.capacity,
    damage: state?.config.damage,
    mapName: maps[mapId].name,
  }
}
function canChoose() {
  return (
    scene.view &&
    !dead &&
    !watch.active &&
    !replay.active &&
    (!state
      ? !room && !socket
      : connected && ['warmup', 'ready', 'match', 'countdown'].includes(state.phase))
  )
}
function openPicker() {
  if (
    outbreak.selected ||
    state?.gun ||
    !canChoose() ||
    picking ||
    document.querySelector('dialog[open]')
  )
    return
  // Show the new weapon in the loadout preview instead of keeping the
  // low camera and hidden hands from the previous match.
  if (state?.phase === 'match') {
    clearTimeout(revealResults)
    ending = null
  }
  picking = true
  if (active && state.phase === 'warmup') clear(true)
  if (state?.phase === 'warmup') syncUtilities()
  if (active) {
    dragMode = true
    clickToLook = false
    scope.close(true)
    melee.cancel()
    down = tap = swingPressed = reloadPressed = throwBlade = placeInsert = false
    if (document.pointerLockElement) document.exitPointerLock()
  }
  display()
  picker.show(pickerModel())
}
function closePicker(confirmed = false) {
  if (!picking) return
  picking = false
  picker.hide()
  if (active) {
    world.focus({ preventScroll: true })
    clickToLook = !touch.enabled && !freeCursor.checked && !confirmed
    if (confirmed && !freeCursor.checked) captureMouse()
  } else if (!camera) $('open-loadout').focus({ preventScroll: true })
  display()
}
function choosePrimary(name) {
  if (!canChoose() || !primaryChoices.includes(name)) return
  equipSlot(0)
  scene.view.select(name)
  if (state?.gun || state?.infection) {
    regularGun = scene.view.status()
    saveLoadout()
    scene.view.select(state.appearance[me].style, false)
  }
  showLook()
}
function toggleSilencer() {
  if (!scene.view) return
  const { style, suppressed } = scene.view.status()
  if (style === 'Spas' || isLeverOrBelt(style) || state?.infection || state?.gun) return
  scene.view.select(style, !suppressed)
  showLook()
}
$('open-loadout').onclick = openPicker
function unlock(keepVote = false) {
  if (dances.active) {
    dances.dismiss()
    dirty = true
  }
  replay.hide()
  picking = false
  picker.hide()
  if (watch.active) {
    watch.hide()
    dirty = true
  }
  startPractice = false
  practiceStart = null
  if (!keepVote) readyAt = null
  clickToLook = false
  active = false
  dragMode = false
  camera = null
  clear(connected && !!state)
  startingKeys.clear()
  if (document.activeElement === world) world.blur()
  if (document.pointerLockElement) document.exitPointerLock()
}
let ending = null
let dummyFall = null
let revealResults
function finishRecap() {
  clearTimeout(revealResults)
  if (ending) ending.show = false
  curtain.hide()
  display()
}
const curtain = finaleUI(scene, sound, finishRecap)
function display() {
  if (trainer.active) return
  const s = state,
    phase = s?.phase,
    waiting = phase === 'warmup'
  const headshot = s?.mode !== 'flag' && s?.players.some((p) => p.fatal?.zone === 'head')
  const showing =
    !!ending?.show && (active || phase === 'match') && connected && !watch.active && !replay.active
  if (!showing) curtain.hide()
  const inLobby = phase === 'ready' || phase === 'match'
  const voted = inLobby && s.ready[me]
  const playing =
    showing || (!!s && (active || camera) && connected && !inLobby && phase !== 'paused')
  menu.hidden = playing || watch.active || replay.active || picking
  scores.update(connected && !showing ? s : null, me, active && playing && !picking, !menu.hidden)
  $('maps').hidden = !((!state && !socket && !room && !dead) || (connected && waiting && me === 0))
  const canDance =
    scene.view && (!s || (s.players[me].hp && ['warmup', 'live'].includes(phase))) && !dead
  $('kit-actions').hidden = !canChoose() && !canDance
  $('open-loadout').hidden = !!s?.infection || outbreak.selected || !!s?.gun || !canChoose()
  $('open-emotes').hidden = !canDance
  $('watch').hidden = !canPreview('watch')
  $('customize').hidden = !canPreview('customize')
  const onStart = !s && !socket && !room && !dead
  const teams = s?.teamSize > 1
  const team = me % 2
  const out = eliminated(s)
  const spectating = out && !respawns(s) && phase === 'live'
  if (s && !s.infection) teamSize = s.teamSize ?? 1
  const sizeName = teamSize + 'v' + teamSize
  const hostAlone = waiting && me === 0 && occupied(s) === 1 && !s.reserved?.some(Boolean)
  const changeMode = onStart || (hostAlone && connected && !s.practice)
  outbreak.update(s, changeMode, teamSize)
  const infected = outbreak.selected
  const chooseGoal = changeMode && !infected
  rounds.update(s, me, chooseGoal)
  $('team-size').hidden = !chooseGoal
  if (!$('team-size').hidden)
    for (const b of $('team-size').children)
      b.setAttribute('aria-pressed', Number(b.dataset.size) === teamSize)
  if (teams && !hostAlone) $('maps').hidden = true
  $('training').hidden = !onStart
  $('training-tab').hidden = !(hostAlone && connected && !s.practice)
  if (!$('training-tab').hidden) $('training-tab').href = '?training&map=' + mapId
  $('challenge').hidden = !onStart
  const hasReplay = connected && replay.available && phase === 'match' && !voted
  $('record').hidden = phase !== 'match' || (!s?.challenge && !hasReplay)
  $('open-replay').hidden = !hasReplay || (s?.challenge && !finishedFrame)
  $('save-result').hidden = !s?.challenge
  if (!s?.challenge && hasReplay) $('record').firstElementChild.textContent = 'Final play'
  $('utility-rule').hidden = $('kit-actions').hidden || phase === 'countdown' || !!s?.challenge
  $('open-tour').hidden = !onStart && !canPracticeTour()
  if (tour.active && $('open-tour').hidden) tour.close()
  $('arena-guide').hidden = $('maps').hidden
  $('arena-label').hidden = !chooseGoal || $('maps').hidden
  $('arena-heading').hidden = $('maps').hidden && $('utility-rule').hidden
  menu.toggleAttribute('data-home', onStart)
  menu.toggleAttribute('data-bot', !!s?.challenge)
  menu.toggleAttribute('data-practice', !!s?.practice)
  grenadeRule.disabled = !!s && me !== 0
  if (s) grenadeRule.checked = !!s.next.grenades
  text('utility-status', grenadeRule.checked ? '2 per player' : 'Off')
  $('haze').hidden = !playing || picking || watch.active
  if (picking) picker.update(pickerModel())
  menu.toggleAttribute('data-waiting', connected && voted)
  $('aim').hidden = $('hud').hidden = !playing || picking || watch.active
  $('hud').toggleAttribute('data-final', showing)
  $('recap').hidden = !showing
  // A player can be eliminated before their teammates win or draw.
  const lost = teams && !respawns(s) ? s.winner === 1 - team : ending?.report.down
  $('hud').toggleAttribute('data-lost', !!showing && lost)
  if (showing) {
    const { title, detail, down } = ending.report
    text('outcome', title)
    text('finisher', detail)
    $('aim').hidden = down
  }
  $('touch-mark').hidden = !(
    playing &&
    touch.enabled &&
    !camera &&
    canMark(s, me) &&
    !s.players[me].emote
  )
  $('spectating').hidden = !spectating || !playing
  $('hud').toggleAttribute('data-out', !!out)
  if (out) {
    $('aim').hidden = true
    if (spectating) follow.update(s, me, squad.watching, touch.enabled)
  }
  touch.show(
    !$('hud').hidden && !showing && (!out || spectating),
    !!camera || spectating,
    s?.players[me]?.emote ? null : s?.practice,
  )
  menu.classList.toggle('room', !!s || !!room)
  $('extras').hidden = !s || !connected || !!s.challenge
  $('leave').hidden = !s || !connected
  const shareReturnLink = online && phase === 'paused' && !!s?.online?.[me]
  $('invite').hidden =
    !connected || (!waiting && !shareReturnLink) || !!s?.practice || !!s?.challenge
  menu.toggleAttribute('data-inviting', online && !$('invite').hidden)
  $('action').disabled = false
  let title = 'Breakline',
    type = (online ? 'Online ' : 'Private ') + sizeName,
    sub = solo
      ? 'Choose an arena and play against bots, or practice.'
      : 'Choose an arena and invite a friend, or practice solo.',
    button = 'Create room'
  const canPractice =
    !infected &&
    !dead &&
    !teams &&
    (s?.mode ?? flags.mode(mapId)) !== 'flag' &&
    ((!socket && !room) || (waiting && connected))
  $('practice').hidden = !canPractice
  $('practice').lastElementChild.textContent = s?.practice
    ? 'End practice'
    : onStart
      ? 'Free practice'
      : 'Practice solo'
  const practiceKey = $('practice').querySelector('kbd')
  let localText =
    (practiceKey.hidden
      ? 'Choose ' + $('practice').lastElementChild.textContent + ' to start.'
      : 'Press ' + practiceKey.textContent + ' to practice solo.') +
    (freeCursor.checked ? ' Slide the cursor to look around.' : ' Use the mouse to look around.')
  action = () => connect(true)
  text('look-keys', freeCursor.checked ? 'Free cursor' : 'Mouse')
  if (dead) {
    localText = ''
    title = warning
    type = 'Invitation closed'
    sub =
      warning === 'Room full'
        ? 'All seats are taken or reserved for reconnecting players.'
        : 'The room is no longer available. Create a fresh invitation.'
    action = home
    button = 'Back to start'
    if (warning === 'Seat expired') {
      sub = 'Your reservation ended. Rejoin if a spot is open.'
      button = 'Rejoin room'
      action = () => {
        warning = ''
        dead = false
        connect(false)
      }
    }
    if (warning === 'Room not confirmed') {
      type = 'Connection lost'
      sub = 'No invitation arrived. Check your connection and try again.'
      button = 'Try again'
      action = () => {
        dead = false
        warning = ''
        connect(true)
      }
    }
    if (warning === 'Seat busy') {
      title = 'Seat in use'
      sub =
        'This player is still connected in another tab. Return there, or close it and reload here.'
    }
    if (warning === 'Older server') {
      sub =
        'This window is connected to the previous build. Open the current local game to start a new room.'
      if (previousPreview(location)) {
        button = 'Open updated game'
        action = () => location.assign('http://127.0.0.1:' + localPort + '/')
      }
    }
  } else if (!connected && (socket || room)) {
    localText = ''
    title = state || retrySeatUntil ? 'Reconnecting' : 'Connecting'
    type = 'Private room'
    sub = retrySeatUntil
      ? 'Waiting for your previous connection to close. Your seat is reserved.'
      : online && state
        ? 'Trying to reconnect automatically. If the room has closed, open the lobby to start a new match.'
        : 'Waiting for the game server…'
    button = 'Back to start'
    action = home
  } else if (s) {
    type =
      maps[mapId].name +
      '   /   Player 0' +
      (me + 1) +
      (scene.view ? '  ' + scene.view.status().character : '') +
      (chooseGoal ? '' : '   /   First to ' + s.config.goal)
    title = 'In progress'
    sub = 'The round keeps running while this menu is open.'
    button = 'Resume'
    action = enter
    localText = warning || ''
    if (waiting) {
      title = 'Room open'
      sub = local
        ? 'Only this ' +
          (mac ? 'Mac' : 'computer') +
          ' can open this link. For friends, use Play Online' +
          launcherExtension +
          ' or Play on Wi-Fi' +
          launcherExtension +
          '.'
        : online
          ? 'Send this private link to one friend on any network.'
          : 'Send the link to one friend on the same trusted Wi-Fi. Keep this window open.'
      button = 'Explore map'
      localText =
        warning ||
        (local
          ? 'Open the link in another browser window to try both seats here.'
          : online
            ? 'Keep this tab open. When your friend joins, both choose Ready up.'
            : 'Explore the map while you wait. You can both ready up when your friend joins.')
    }
    if (s.practice) {
      title = 'Practice'
      type = maps[mapId].name + '   /   ' + (views[s.practice.stop - 1]?.name ?? 'Solo')
      sub = touch.enabled
        ? 'Drag inside the ring to walk. Push farther to run. Swipe to look.'
        : hint('target') +
          (s.practice.mode === 'moving' ? ' stops the dummy.' : ' starts the dummy moving.') +
          ' Hold ' +
          hint('walk') +
          ' to walk. ' +
          (hint('crouch') !== '—'
            ? hint('crouch') + ' toggles crouch.'
            : hint('holdCrouch') !== '—'
              ? 'Hold ' + hint('holdCrouch') + ' to crouch.'
              : '')
      button = 'Resume practice'
      localText = warning || practiceSummary(s.practice.lastHit)
    }
    if (phase === 'paused') {
      title = 'Friend offline'
      sub = online
        ? 'Send them the room link again. They have 60 seconds to reopen it in the same browser and keep the score.'
        : 'Their seat is reserved for 60 seconds. They can rejoin in the original tab. Your score is saved.'
      button = teams ? 'Waiting for players' : 'Waiting for friend'
      $('action').disabled = true
    }
    if (teams) {
      const count = occupied(s)
      const total = s.players.length
      const votes = s.ready.filter(Boolean).length
      if (spectating) {
        title = 'Eliminated'
        sub = 'Your team is still playing. Follow a surviving teammate until the round ends.'
        button = 'Watch team'
      }
      type =
        sizeName +
        '  /  ' +
        tag(me) +
        '  /  ' +
        maps[mapId].name +
        (chooseGoal ? '' : '  /  First to ' + s.config.goal)
      if (waiting) {
        title = 'Room open'
        sub =
          count +
          ' of ' +
          total +
          ' connected. ' +
          (local
            ? 'This invite works on this computer only.'
            : 'Share this link with the other players.')
        localText = warning || 'Players alternate between Alpha and Bravo as they join.'
      }
      if (phase === 'ready' || phase === 'match') {
        const final = phase === 'match'
        const full = count === total
        const score = s.scores[team] + ' – ' + s.scores[1 - team]
        title = final
          ? s.winner === team
            ? 'Team victory'
            : 'Team defeat'
          : voted
            ? 'You’re ready'
            : total + ' connected'
        sub =
          (final ? 'Final score  ' + score : 'First to ' + s.config.goal) +
          '  ·  ' +
          votes +
          ' of ' +
          total +
          (final ? ' voted for rematch' : ' ready')
        button = !full
          ? 'Player offline'
          : voted
            ? 'Waiting for team'
            : final
              ? 'Rematch'
              : 'Ready up'
        $('action').disabled = voted || !full
        localText =
          warning ||
          (full
            ? 'You’re ' + tag(me) + '. Teammates have numbered markers.'
            : 'Disconnected seats are reserved for 60 seconds.')
      }
    } else if (phase === 'ready') {
      title = voted ? 'You’re ready' : 'Two connected'
      sub = voted
        ? 'Waiting for your friend to choose Ready up. Movement starts after the countdown.'
        : s.ready[1 - me]
          ? 'Your friend is ready. Choose Ready up to start the countdown.'
          : 'Both players must choose Ready up to start the countdown.'
      button = voted ? 'Waiting for friend' : 'Ready up'
      $('action').disabled = voted
      localText = warning || ''
    }
    if (!teams && phase === 'match') {
      title = s.winner === team ? 'You won' : 'Rival won'
      sub =
        (headshot ? 'Headshot · ' : '') +
        'Final score  ' +
        s.scores[team] +
        ' – ' +
        s.scores[1 - team] +
        '. ' +
        (!s.online[1 - me]
          ? 'Your friend disconnected. Their seat is reserved for 60 seconds.'
          : voted
            ? 'Waiting for your friend to choose Rematch.'
            : s.ready[1 - me]
              ? 'Your friend wants a rematch.'
              : 'Both players must agree to a rematch.')
      button = !s.online[1 - me] ? 'Friend offline' : voted ? 'Waiting for rematch' : 'Rematch'
      $('action').disabled = voted || !s.online[1 - me]
    }
  }
  if (!s && preview && query.has('look') && !room && !socket) {
    sub =
      'Explore the arena or invite a friend to see both characters. Select Explore map after creating your room.'
    localText =
      hint('loadout') +
      ' loadout · ' +
      hint('knife') +
      ' knife · ' +
      hint('swap') +
      ' swap · ' +
      hint('reload') +
      ' reload'
    type = 'Visual preview  /  ' + gearName(scene.view.status().style)
  }
  if (s?.challenge && connected) {
    type = maps[mapId].name + '   /   God Bot'
    $('invite').hidden = true
    $('leave').textContent = 'Main menu'
    localText = ''
    if (phase === 'ready') {
      title = 'God Bot'
      sub = 'One life. 45 seconds. No grenades. Break sight between Tempest volleys.'
      button = 'Start challenge'
    } else if (phase === 'match') {
      const report = challengeSummary(s)
      title = report.title
      sub = report.line
      button = 'Try again'
      $('record').firstElementChild.textContent = report.record
    } else if (phase === 'countdown') {
      title = 'Get ready'
      sub = 'The challenge starts in ' + s.left + ' seconds.'
    } else {
      title = 'God Bot'
      sub =
        'The clock keeps running while the menu is open. Stripes show where cover blocks your shots.'
    }
  }
  if (s?.botMatch && connected) {
    const { difficulty } = s.botMatch
    const matchTitle = s.flag ? 'Capture the flag' : 'Team match'
    type = maps[mapId].name + '  /  ' + sizeName + '  /  ' + difficulty
    $('extras').hidden = $('invite').hidden = $('arena-heading').hidden = true
    $('leave').textContent = 'Change drill'
    $('action').disabled = !!voted
    localText = ''
    if (inLobby) {
      const final = phase === 'match'
      title = final ? (s.winner === team ? 'Victory' : 'Defeat') : matchTitle
      sub = final
        ? 'Final score  ' + s.scores[team] + ' – ' + s.scores[1 - team]
        : 'First to ' + s.config.goal + '  ·  ' + s.config.seconds + ' seconds per round'
      button = voted ? 'Starting…' : final ? 'Rematch' : 'Start match'
      localText = s.flag
        ? 'Take the tower flag to pad A. Respawn in 3 seconds.'
        : teams
          ? 'You’re Alpha 1. Numbered markers show your teammates.'
          : 'One life each. Eliminate the bot to win the round.'
    } else if (!spectating) {
      title = phase === 'countdown' ? 'Get ready' : matchTitle
      sub = 'First to ' + s.config.goal + '. The clock keeps running in the menu.'
      button = 'Resume'
    }
  }
  if (s?.hunt && connected) {
    const report = setReport(s, huntReport(s))
    type = maps[mapId].name + '   /   ' + report.name
    $('extras').hidden = $('invite').hidden = $('arena-heading').hidden = true
    $('leave').textContent = 'Change drill'
    $('action').disabled = !!voted
    localText = ''
    if (inLobby) {
      title = phase === 'match' ? report.title : report.name
      sub = phase === 'match' ? report.summary : report.tip
      button = voted ? 'Starting…' : phase === 'match' ? 'Try again' : 'Start drill'
      if (phase === 'match') localText = report.detail
    } else {
      title = report.name
      sub = 'The timer keeps running. ' + report.tip
      button = 'Resume'
    }
  }
  if (infected && onStart) {
    title = 'Infected'
    type = (online ? 'Online' : 'Private') + '  /  ' + 2 * outbreak.size + ' players'
    localText = ''
    button = 'Create infected room'
  } else if (s?.gun && connected) {
    const menuState = gunMenu(s, me, maps[mapId].name, warning)
    ;({ type, title, sub, button, localText = '' } = menuState)
    $('action').disabled = !!menuState.disabled
    $('practice').hidden = $('utility-rule').hidden = true
  } else if (s?.infection && connected) {
    const menuState = infectionMenu(s, me, maps[mapId].name, local, warning)
    ;({ type, title, sub, button, localText = '' } = menuState)
    $('action').disabled = !!menuState.disabled
  }
  $('sub').hidden = onStart
  const notice =
    onStart || (connected && (waiting || phase === 'ready') && !voted)
      ? !baseline && !query.has('classic') && !preview
        ? 'Using original models. Locker unavailable.'
        : saveNotice
      : ''
  $('local').hidden = !notice && (!localText || (onStart && !!preview))
  $('local').toggleAttribute('data-notice', !!notice)
  text('match-kind', type)
  text('title', title)
  text('sub', sub)
  text('local', notice || localText)
  $('action').firstElementChild.textContent = button
  $('action').lastElementChild.hidden = $('action').disabled
  const updateFlags = () => {
    flags.update(s, mapId, me, changeMode, infected || !!s?.challenge || challengeRequested)
    infection.update(s, me)
    const multiplayer = connected && s && !s.challenge && !s.hunt && !s.botMatch && !s.practice
    const pregame = onStart || (multiplayer && ['warmup', 'ready'].includes(phase))
    $('return-hub').hidden = !classicLobby || !pregame || !preview
    $('next-arena').hidden = !multiplayer || phase !== 'match' || me !== 0 || voted
    const useHub =
      preview &&
      !classicLobby &&
      !menu.hidden &&
      (pregame || (multiplayer && phase === 'match' && hub.browsing))
    hub.update(useHub, s, me, {
      map: mapId,
      mode: s?.mode ?? (infected ? 'infected' : gunPicked ? 'gun' : flags.mode(mapId)),
      cap: s?.online.length ?? 2 * (infected ? outbreak.size : gunPicked ? gunSize : teamSize),
      goal: s?.next.goal ?? rounds.goal,
      regen: s?.next.regen ?? lobbyRegen,
      grenades: grenadeRule.checked,
      fill: s?.fillBots ?? fillBots,
      level: s?.lobbyDifficulty ?? lobbyDifficulty,
      notice: saveNotice,
    })

    if (s?.gun) gunHUD(s, me, text)
  }
  if (!playing) return updateFlags()
  const practice = s.practice && !camera ? s.practice : null
  text('mine-label', practice ? 'Hits' : teams ? side(team) + ' · ' + alive(s, team) : 'You')
  text(
    'other-label',
    practice
      ? 'Downs'
      : teams
        ? side(1 - team) + ' · ' + alive(s, 1 - team)
        : s.challenge
          ? 'God Bot'
          : s.botMatch
            ? 'Bot'
            : 'Rival',
  )
  text('mine', practice ? practice.hits : s.scores[team])
  text('theirs', practice ? practice.downs : s.scores[1 - team])
  text('round', teams ? tag(me) : waiting ? 'Solo' : s.challenge ? 'One life' : 'Round ' + s.round)
  text(
    'time',
    waiting
      ? practice
        ? 'PRACTICE'
        : 'WARMUP'
      : phase === 'live'
        ? Math.floor(s.left / 60) + ':' + String(s.left % 60).padStart(2, '0')
        : 'FT ' + s.config.goal,
  )
  text('hp', s.players[me].hp)
  text(
    'input-help',
    clickToLook
      ? 'Click to enable mouse look  ·  ' + moveKeys() + ' to move'
      : active && freeCursor.checked
        ? 'Free cursor  ·  ' + moveKeys() + ' move  ·  ' + lookKeys() + ' turn  ·  Esc menu'
        : practice && dragMode
          ? moveKeys() + ' move  ·  Right-drag or ' + lookKeys() + ' to turn'
          : '',
  )
  $('bar').style.setProperty('--life', s.players[me].hp + '%')
  text(
    'notice',
    camera
      ? 'View ' + (views.indexOf(camera) + 1) + '  /  ' + camera.name
      : practice
        ? (practice.respawn ? 'Respawning' : 'Dummy  ' + practice.target.hp + ' HP') +
          '   /   ' +
          hint('target') +
          ' ' +
          (practice.mode === 'moving' ? 'Stop' : 'Move')
        : !out &&
            !touch.enabled &&
            dragMode &&
            !freeCursor.checked &&
            !clickToLook &&
            ['warmup', 'live'].includes(phase)
          ? !grenade && isSniper(world.dataset.look)
            ? controls.hints('zoom') + ' to toggle zoom'
            : 'Hold right mouse to look  /  Esc for menu'
          : waiting
            ? 'Waiting for rival'
            : phase === 'countdown'
              ? 'Starts in ' + s.left
              : phase === 'result'
                ? (s.winner === -1 ? 'Draw' : s.winner === team ? 'Round won' : 'Round lost') +
                  (headshot ? '   /   Headshot' : '') +
                  '   /   ' +
                  s.left
                : '',
  )
  if (s.hunt) {
    text('mine-label', 'Cleared')
    text('mine', s.hunt.kills + '/' + s.hunt.total)
    text('other-label', 'Headshots')
    text('theirs', s.hunt.headshots)
    text('round', s.hunt.mode === 'hunt' ? 'Bot hunt' : 'Map sweep')
    if (phase === 'live') text('notice', '')
  }
  updateFlags()
}
// Only guard real online duels. Explicit Leave room, the lobby and solo
// sessions never prompt. Browsers decide whether to show the confirmation.
let guardingMatch = false
let graphicsLost = false
const graphicsNotice = document.createElement('section')
graphicsNotice.id = 'graphics-recovery'
graphicsNotice.hidden = true
graphicsNotice.setAttribute('role', 'alert')
graphicsNotice.innerHTML =
  '<strong>Restoring graphics</strong><p>Keep this tab open while the game reconnects.</p><button hidden type="button">Reload game</button>'
document.body.append(graphicsNotice)
let reloadHint
const reloadGame = graphicsNotice.querySelector('button')
reloadGame.onclick = () => {
  protectMatch(null)
  location.reload()
}
world.addEventListener('webglcontextlost', (event) => {
  event.preventDefault()
  graphicsLost = true
  clearTimeout(retry)
  unlock()
  graphicsNotice.hidden = false
  reloadGame.hidden = true
  clearTimeout(reloadHint)
  reloadHint = setTimeout(() => {
    reloadGame.hidden = false
  }, 4500)
  // A lost renderer must not leave a player defenseless. During a duel the
  // normal dropped-seat path pauses play, preserving both scores.
  if (
    !dead &&
    state &&
    !state.challenge &&
    room &&
    connected &&
    ['countdown', 'live', 'result'].includes(state.phase)
  )
    socket.close()
})
world.addEventListener('webglcontextrestored', () => {
  clearTimeout(reloadHint)
  graphicsLost = false
  graphicsNotice.hidden = true
  dirty = true
  budget = 0
  if (!dead && !connected && socket?.readyState === WebSocket.CLOSED) connect(!room)
  else display()
})
function confirmExit(e) {
  if (dead) return
  e.preventDefault()
  e.returnValue = true
}
function protectMatch(s) {
  const needed =
    online &&
    !dead &&
    !!s &&
    !s.challenge &&
    !s.hunt &&
    !s.botMatch &&
    !s.practice &&
    ['countdown', 'live', 'result', 'paused'].includes(s.phase)
  if (guardingMatch === needed) return
  guardingMatch = needed
  if (needed) addEventListener('beforeunload', confirmExit)
  else removeEventListener('beforeunload', confirmExit)
}
function forgetSeat() {
  if (!room) return
  try {
    sessionStorage.removeItem(room)
  } catch {}
  const entry = { ...history.state }
  delete entry.seat
  history.replaceState(entry, '', location.href)
  seatToken = null
}
function home() {
  forgetSeat()
  dead = true
  protectMatch(null)
  clearTimeout(retry)
  send({ type: 'leave' })
  socket?.close()
  if (state?.hunt || state?.botMatch)
    return location.replace(
      location.pathname +
        '?map=' +
        mapId +
        '&training=' +
        (state.hunt?.mode ?? (state.mode === 'flag' ? 'flag' : 'team')) +
        (freeCursor.checked ? '&free' : ''),
    )
  if (state?.challenge || state?.practice)
    return location.replace(
      location.pathname + '?map=' + mapId + (freeCursor.checked ? '&free' : ''),
    )
  location.replace(location.pathname)
  if (!location.hash) location.reload()
}
const receiveSnapshots = snapshotSession()
function connect(create = false) {
  if (!startPractice) picker.prepare()
  clearTimeout(retry)
  const endpoint = new URL('./play', location.href)
  endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  socket = new WebSocket(endpoint.href)
  const snapshot = receiveSnapshots(socket, receive)
  display()
  let requestedRoom = false
  socket.onopen = () => {
    requestedRoom = quickStart && create
    send(
      create
        ? {
            type: 'create',
            snapshot,
            teamSize:
              challengeRequested || startPractice
                ? 1
                : gunPicked && !huntRequested
                  ? gunSize
                  : outbreak.selected
                    ? outbreak.size
                    : teamSize,
            map: mapId,
            mode:
              challengeRequested || startPractice || huntRequested
                ? undefined
                : gunPicked
                  ? 'gun'
                  : outbreak.selected
                    ? 'infected'
                    : flags.mode(mapId),
            challenge: challengeRequested,
            goal: huntRequested || challengeRequested || startPractice ? undefined : rounds.goal,
            ...(!huntRequested &&
            !challengeRequested &&
            !startPractice &&
            (fillBots || lobbyDifficulty !== 'normal')
              ? { fillBots, difficulty: lobbyDifficulty }
              : {}),
            ...huntRequested,
            resumeHost: quickStart && !challengeRequested && !huntRequested,
          }
        : { type: 'join', id: room, token: seatToken, snapshot },
    )
  }
  let firstSnapshot = true
  function receive(m) {
    if (m.type === 'mark') return signals.receive(m, state, me)
    if (m.type === 'lobbyError') return hub.notify(m.reason)
    if (m.type === 'welcome') {
      const newRoom = !connected && create
      room = m.id
      me = m.i
      connected = true
      if (
        newRoom &&
        !outbreak.selected &&
        !challengeRequested &&
        !huntRequested &&
        grenadeRule.checked
      )
        send({ type: 'settings', values: { grenades: true } })
      if (
        newRoom &&
        !challengeRequested &&
        !huntRequested &&
        !startPractice &&
        lobbyRegen !== roomDefaults.regen
      )
        send({ type: 'settings', values: { regen: lobbyRegen } })
      pending = []
      if (scene.view) {
        scene.view.setSeat(me)
        send({ type: 'cosmetics', ...outfit })
        showLook()
      }
      retrySeatUntil = 0
      seatToken = m.token
      const entry = { ...history.state }
      delete entry.seat
      try {
        sessionStorage.setItem(room, seatToken)
      } catch {
        // Restore a blocked-storage tab after reload without exposing its
        // private reconnect token in an invitation or URL.
        entry.seat = { id: room, token: seatToken }
      }
      history.replaceState(entry, '', location.pathname + '#' + room)
      $('link').value = location.href
    }
    if (m.type === 'error') {
      if (m.reason === 'Seat busy' && (seatToken || online)) {
        // Give a previous transport one full heartbeat window to disappear.
        retrySeatUntil ||= performance.now() + 13000
        if (performance.now() < retrySeatUntil) return
      }
      if (m.reason === 'Seat expired') forgetSeat()
      warning = m.reason
      dead = true
      state = null
      unlock()
      display()
    }
    if (m.type === 'state') {
      update(m, firstSnapshot)
      firstSnapshot = false
    }
  }
  socket.onclose = () => {
    squad.release()
    follow.release()
    signals.clear()
    connected = false
    replay.reset()
    unlock()
    // A create may have succeeded even if its response was lost. Without a
    // room ID we can only create another room, so let the host choose to retry.
    if (requestedRoom && !room && !dead && !retrySeatUntil) {
      dead = true
      warning = 'Room not confirmed'
    }
    display()
    if (!dead && !graphicsLost)
      retry = setTimeout(() => connect(!room), retrySeatUntil ? 500 : 1200)
  }
}
function update(m, firstSnapshot) {
  if (
    (firstSnapshot && m.protocol !== protocol) ||
    !validMap(m.map) ||
    (challengeRequested && !m.challenge) ||
    (huntRequested &&
      (teamDrill(huntRequested.hunt)
        ? !m.botMatch || (m.mode === 'flag') !== (huntRequested.hunt === 'flag')
        : !m.hunt))
  ) {
    dead = true
    warning = 'Older server'
    state = null
    unlock()
    socket.close()
    display()
    return
  }
  if (mapId !== m.map) setMap(m.map)
  const p = m.players[me],
    old = state,
    arrived = performance.now()
  // A departing opponent can change the epoch to clear rematch votes.
  // Let an open export keep the original kit and timeline until it finishes.
  if (replay.active && old?.phase === 'match' && m.phase === 'match' && !firstSnapshot) {
    state = m
    return
  }
  const watching = squad.watching
  if (active && !firstSnapshot && !document.hidden) flags.observe(old, m, me)
  follow.observe(m, me, firstSnapshot)
  const newLife = respawns(m) && old?.epoch === m.epoch && old.players[me].life !== p.life
  if (firstSnapshot || m.epoch !== old?.epoch || newLife || !canMark(m, me)) signals.clear()
  if (m.epoch !== old?.epoch || newLife || (!p.hp && old?.players[me].hp)) {
    // Never carry cover into a new spawn. A reconnected seat can still be
    // crouched, but only latch it if the player has a way to stand.
    crouchToggled = !!(
      firstSnapshot &&
      p.hp &&
      p.crouchHeld &&
      (touch.enabled || hint('crouch') !== '—')
    )
    keys &= ~crouchBit
    pressed &= ~crouchBit
    for (const code of controls.slots('holdCrouch')) held.delete(code)
  }
  // Hand the screen back to the match before deciding whether to show a
  // kill, a team spectator or the next picker. Never save the hovered move
  // or request pointer lock without a fresh user gesture.
  if (
    dances.active &&
    !watch.active &&
    (!p.hp || newLife || !['warmup', 'live'].includes(m.phase))
  ) {
    if (dances.dismiss()) {
      dragMode = active = true
      clickToLook = !touch.enabled && !freeCursor.checked
      world.focus({ preventScroll: true })
    }
    dirty = true
  }
  if (!p.hp || newLife || old?.phase !== m.phase || old?.epoch !== m.epoch) {
    wheel.close()
    emotePressed = null
  }
  if (independentLives(m)) squad.observe(m, me, arrived, firstSnapshot, yaw, pitch)
  if (squad.watching != null && m.phase === 'live')
    follow.update(m, me, squad.watching, touch.enabled)
  replay.observe(m)
  eliminations(m, firstSnapshot ? null : old, me)
  sound.update(m, firstSnapshot ? null : old, me, independentLives(m) ? squad.watching : null)
  if (m.practice?.target.hp === 0) {
    if (!dummyFall || firstSnapshot)
      dummyFall = {
        ...fallDirection(m.practice.target, p, m.practice.downs),
        head: !!p.impact?.headshot && p.shotAge < snapshotTicks,
        start: arrived - (60 - m.practice.respawn) * 1000 * dt,
      }
  } else dummyFall = null
  const finalPhase = m.phase === 'result' || m.phase === 'match'
  if (!finalPhase || firstSnapshot || m.epoch !== old?.epoch) {
    clearTimeout(revealResults)
    ending = null
  } else if (
    !ending &&
    old.phase === 'live' &&
    active &&
    (!m.challenge || m.players.some((player) => !player.hp))
  ) {
    ending = roundEnd(m, me, arrived, yaw, pitch)
    if (m.hunt) {
      const report = setReport(m, huntReport(m))
      ending.report.title = report.title
      ending.report.detail = report.summary
    } else if (!respawns(m) && !m.challenge && m.players.every((p) => p.hp)) {
      const won = m.winner === me % 2
      const stage = m.phase === 'match' ? 'Match' : 'Round'
      ending.report.title = m.winner < 0 ? 'Draw' : stage + (won ? ' won' : ' lost')
      ending.report.detail =
        m.winner < 0 ? 'Time up · Equal health' : 'Time up · Most health remaining'
    } else if (m.teamSize > 1 && !respawns(m)) {
      ending.report.title = m.winner < 0 ? 'Draw' : side(m.winner) + ' wins'
      ending.report.detail = m.scores[me % 2] + ' – ' + m.scores[1 - (me % 2)] + '  ·  ' + tag(me)
    }
    ending.show = true
    pending = []
    previousStep = null
    if (m.phase === 'match') {
      if (scene.drawFinale) ending.cast = matchCast(m, old, me)
      revealResults = setTimeout(finishRecap, ending.cast ? 1000 * finaleSeconds : 2150)
    }
  } else if (ending && !m.hunt && !m.online.every(Boolean)) {
    ending.show = false
    clearTimeout(revealResults)
  }
  if (
    grenade &&
    (m.epoch !== old?.epoch ||
      !['warmup', 'live'].includes(m.phase) ||
      !m.config.grenades ||
      (!grenade.until && p.utilities[grenade.slot] !== grenade.kind))
  )
    cancelUtility()
  if (m.epoch !== old?.epoch || newLife) {
    scope.close(true)
    viewRecoil = viewRecoilYaw = 0
    rivalKickAt = -500
    kickAt = hurtAt = hitAt = breachedAt = bladeHitAt = -1000
    practiceHitUntil = 0
    melee.cancel(true)
    endQuickStrike()
    scene.view?.cancelGesture()
    // A refreshed solo browser can return to a seat with hours of acknowledged input.
    seq = p.seq
    pending = []
    if (newLife) {
      // The room, pointer lock and held directions survive a respawn. Clear
      // the previous life's queued inputs, scope and weapon actions only.
      clearTrigger()
      cancelUtility()
      sound.cancelInspect()
      pressed = 0
      keys &= ~16
      turning = budget = 0
      point = camera = null
    }
    if (scene.view) equipSlot(0)
    yaw = p.yaw
    pitch = p.pitch
    prior = null
    previousStep = null
    // A practice reset can happen while exploring. Keep the current cursor
    // and held directions, including any pressed before the room opened.
    // A friend filling the room needn't throw away the host's unfinished
    // Locker draft. A departure, reconnect or mode change still closes it.
    const keepLocker =
      watch.active &&
      previewButton === 'customize' &&
      !firstSnapshot &&
      old?.phase === 'warmup' &&
      m.phase === 'ready' &&
      !m.ready[me] &&
      !m.infection &&
      !m.hunt &&
      !m.challenge
    if (
      !newLife &&
      !keepLocker &&
      m.phase !== 'countdown' &&
      !(startPractice && m.phase === 'warmup')
    )
      unlock()
    warning = ''
  } else {
    // A confirmed pulse may already be one simulation tick old by the
    // time it appears in a snapshot. Never restart it on later snapshots.
    const rival = m.players[me ^ 1]
    if (!independentLives(m) && !m.practice && rival.shot > old.players[me ^ 1].shot)
      rivalKickAt = arrived - (rival.shotAge ?? 0) * dt * 1000
    prior = old.practice?.target ?? old.players[me ^ 1]
    if (m.practice?.hits > old.practice?.hits) practiceHitUntil = arrived + 1350
    if (p.hp < old.players[me].hp || p.armor < old.players[me].armor) hurtAt = performance.now()
    if (p.bladeHits > (old.players[me].bladeHits ?? 0)) hitAt = bladeHitAt = arrived
    if (p.breaches > (old.players[me].breaches ?? 0)) breachedAt = arrived
    if (p.shot > old.players[me].shot && p.impact) {
      kickAt = arrived - (p.shotAge ?? 0) * dt * 1000
      point = p.impact.point
      if (p.impact.hit) hitAt = kickAt
    }
  }
  if (
    (m.phase === 'match' &&
      (old?.phase !== 'match' || (old.online.every(Boolean) && !m.online.every(Boolean)))) ||
    (m.phase === 'paused' && old?.phase !== 'paused')
  )
    unlock()
  if (panel.open) {
    if (old?.phase !== m.phase) panel.close()
    else if (me && Object.keys(m.next).some((key) => m.next[key] !== old.next[key]))
      fillRules(m.next)
  }
  received = performance.now()
  if (!independentLives(m)) remote.observe(m, me, arrived, firstSnapshot)
  if (!p.hp && independentLives(m)) {
    if (firstSnapshot || old?.players[me].hp || newLife) {
      // An eliminated player watches a teammate. No held or buffered
      // controls from this life should reach the next round.
      if (!respawns(m)) {
        releaseControls()
        quickStrike = null
      }
      clearTrigger()
      cancelUtility()
      sound.cancelInspect()
      scene.view?.cancelGesture()
    }
    pending = []
    previousStep = null
    scope.close(true)
  }
  state = m
  playerNames.update(m, me)
  scores.refresh(m, me)
  if (scene.view && m.gun) {
    if (!old?.gun && !old?.infection) regularGun = scene.view.status()
    if (
      !old?.gun ||
      firstSnapshot ||
      newLife ||
      old.epoch !== m.epoch ||
      old.gun.levels[me] !== m.gun.levels[me]
    ) {
      clearTrigger()
      cancelUtility()
      sound.cancelInspect()
      scope.close(true)
      scene.view.select(m.appearance[me].style, false)
      equipSlot(p.knife ? 2 : p.sidearm ? 1 : 0, p.knife && ringFirst)
      showLook(false)
    }
  } else if (scene.view && m.infection) {
    if (!old?.gun && !old?.infection) regularGun = scene.view.status()
    const changed = old?.epoch !== m.epoch || old?.players[me]?.infected !== p.infected
    if (changed || newLife || firstSnapshot) {
      cancelUtility()
      clearTrigger()
      scene.view.select(m.appearance[me].style, false)
      equipSlot(p.infected ? 2 : 0, false)
      showLook(false)
    } else if (
      p.throwKnife !== old.players[me].throwKnife ||
      !!p.insert !== !!old.players[me].insert ||
      p.insertUsed !== old.players[me].insertUsed
    ) {
      showLook(false)
    }
  } else if (scene.view && (old?.infection || old?.gun)) {
    const gear = regularGun ?? m.appearance[me] ?? favorite
    regularGun = null
    scene.view.select(primaryId(gear?.style) || 'Delta', !!gear?.suppressed)
    showLook()
  }
  protectMatch(m)
  if (grenade && !grenade.until) {
    const full = atUtilityLimit(m.effects, me)
    if (full !== grenade.full) {
      grenade.full = full
      utilityChanged()
    }
  }
  if (huntRequested && (m.hunt || m.botMatch) && !old) {
    huntRequested = null
    if (m.phase === 'ready') enter()
  }
  if (challengeRequested && m.challenge && m.phase === 'ready' && !old) {
    challengeRequested = false
    enter()
  }
  if (m.epoch !== old?.epoch || m.next.grenades !== old?.next.grenades) syncUtilities()
  // Opening an editor while waiting for a vote does not cancel Ready.
  // If it stays open through the countdown, enter once the player closes it.
  if (readyAt !== null && (m.phase === 'countdown' || m.phase === 'live')) enter()
  if (m.phase === 'countdown' && old?.epoch !== m.epoch && active) {
    if (picking) picker.update(pickerModel())
    else if (!m.infection) openPicker()
  }
  if (m.phase !== 'match') {
    finishedFrame = null
    if (postMatchStyle) {
      scene.view.select(postMatchStyle.style, postMatchStyle.suppressed)
      postMatchStyle = null
      showLook(false)
    }
  }
  if (m.challenge && !old && m.phase === 'match' && scene.view) {
    postMatchStyle = scene.view.status()
    scene.view.select(m.challenge.style, m.appearance[me]?.suppressed)
    showLook(false)
  }
  if (m.phase === 'live' && old?.phase !== 'live') {
    if (active && old?.phase === 'countdown' && !m.infection) rounds.announce(m, me)
    // At the deadline the room owns the final choice, even if a click arrived late.
    const accepted = m.appearance[me] ?? { style: 'Delta', suppressed: false }
    if (scene.view && !m.infection && !m.gun) {
      scene.view.select(accepted.style, accepted.suppressed)
      showLook(false)
    }
    closePicker()
  }
  if (equipped(p).reload || !['live', 'warmup'].includes(m.phase)) scope.close()
  if (startPractice && m.phase === 'warmup' && !old) {
    send({ type: 'practice', mode: 'still', epoch: m.epoch, start: practiceStart?.start })
  }
  if (startPractice && m.practice && (!practiceStart || practiceStart.epoch !== m.epoch)) {
    startPractice = false
    practiceStart = null
    camera = null
    down = tap = swingPressed = reloadPressed = throwBlade = placeInsert = false
    enter()
  }
  if (
    scene.view &&
    (old?.phase !== m.phase ||
      m.config.knifeBoost !== old?.config.knifeBoost ||
      old?.players[me]?.emote !== p.emote)
  )
    showLook(false)
  seq = Math.max(seq, p.seq)
  pending = pending.filter((cmd) => cmd.seq > p.seq)
  pose = { ...p }
  for (const cmd of pending) {
    pose.yaw = cmd.yaw
    pose.pitch = cmd.pitch
    stepPlayer(pose, cmd.k, m.config, cmd.knife, m.boards, cmd)
  }
  if (
    // Reconnecting to a completed challenge can return the exact same snapshot.
    firstSnapshot ||
    old?.practice?.mode !== m.practice?.mode ||
    old?.practice?.target.hp !== m.practice?.target.hp ||
    old?.online.join() !== m.online.join() ||
    old?.phase !== m.phase ||
    old?.left !== m.left ||
    old?.players[me].hp !== p.hp ||
    (m.infection &&
      m.players.some(
        (v, i) => v.infected !== old?.players[i]?.infected || v.points !== old?.players[i]?.points,
      )) ||
    (m.gun && m.gun.levels.some((v, i) => v !== old?.gun?.levels[i])) ||
    old?.mode !== m.mode ||
    newLife ||
    old?.scores[0] !== m.scores[0] ||
    old?.scores[1] !== m.scores[1] ||
    (m.teamSize > 1 &&
      (watching !== squad.watching ||
        (watching != null && low(old.players[watching]) !== low(m.players[watching])) ||
        m.players.some((v, i) => !!v.hp !== !!old?.players[i]?.hp))) ||
    old?.ready.join() !== m.ready.join() ||
    (['ready', 'warmup'].includes(m.phase) &&
      (old?.names?.join() !== m.names?.join() ||
        old?.bots?.join() !== m.bots?.join() ||
        old?.fillBots !== m.fillBots ||
        old?.lobbyDifficulty !== m.lobbyDifficulty ||
        old?.next.regen !== m.next.regen)) ||
    m.next.grenades !== old?.next.grenades ||
    m.config.goal !== old?.config.goal ||
    old?.epoch !== m.epoch
  )
    display()
}
function enter() {
  if (!connected || !state || active || document.querySelector('dialog[open]')) return
  warning = ''
  // Keep the menu and cursor available until the server confirms both votes.
  if (state.phase === 'ready' || state.phase === 'match') {
    readyAt = performance.now()
    $('customize').hidden = true
    send({ type: 'ready', epoch: state.epoch })
    return
  }
  // A tab change or another input can renew the browser's activation long
  // after the vote. Only capture automatically for a fresh Ready click.
  clickToLook =
    !touch.enabled &&
    !freeCursor.checked &&
    readyAt !== null &&
    (performance.now() - readyAt > 1000 ||
      !document.hasFocus() ||
      !navigator.userActivation?.isActive)
  readyAt = null
  dragMode = active = true
  display()
  world.focus({ preventScroll: true })
  for (const code of startingKeys) press(code)
  startingKeys.clear()
  if (state.phase === 'countdown' && !state.infection && !state.gun) openPicker()
  else if (!freeCursor.checked && !clickToLook) captureMouse()
}
async function captureMouse() {
  if (touch.enabled) return
  try {
    // Prefer direct mouse movement. Fall back to ordinary capture if the
    // browser cannot supply it. The keyboard works throughout both attempts.
    try {
      await world.requestPointerLock({ unadjustedMovement: true })
    } catch (err) {
      if (err.name === 'NotSupportedError' && active) await world.requestPointerLock()
    }
  } catch {
    // Right-drag and keyboard controls are already active.
  }
}
document.addEventListener('pointerlockchange', () => {
  cursorOrigin()
  if (trainer.active) return trainer.lockChange()
  if (document.pointerLockElement === world) {
    if (!active || picking || freeCursor.checked || clickToLook) return document.exitPointerLock()
    dragMode = false
  } else if (active && !dragMode) {
    // Some browsers release capture on Escape before forwarding the key.
    if (scores.release()) dragMode = clickToLook = true
    else unlock()
  }
  display()
})
function toggleScope() {
  if (
    !active ||
    grenade ||
    !scene.view ||
    scene.view.knife ||
    scene.view.sidearm ||
    !isSniper(scene.view.status().style) ||
    !['warmup', 'live'].includes(state.phase) ||
    pose.reload ||
    reloadPressed
  )
    return
  sound.cancelInspect()
  scene.view.cancelGesture()
  scope.toggle()
}
$('action').onclick = () => action()
$('leave').onclick = home
function practice() {
  if ($('practice').hidden || (state?.mode ?? flags.mode(mapId)) === 'flag') return
  startPractice = !state?.practice
  if (!state) return connect(true)
  send({ type: 'practice', mode: startPractice ? 'still' : 'off', epoch: state.epoch })
}
$('practice').onclick = practice
$('challenge').onclick = () => {
  if (socket || room || state || picking) return
  challengeRequested = true
  connect(true)
}
$('save-result').onclick = () => {
  if (state?.challenge && state.phase === 'match') saveResult(state, finishedFrame ?? world)
}
let copyReset
$('copy').onclick = async () => {
  const link = $('link')
  clearTimeout(copyReset)
  let copied = false
  try {
    await navigator.clipboard.writeText(link.value)
    copied = true
  } catch {
    // A trusted Wi-Fi room can run in a browser without Clipboard API access.
    link.focus()
    link.select()
    link.setSelectionRange(0, link.value.length)
    try {
      copied = !!document.execCommand?.('copy')
    } catch {
      // Leave the text selected for the native copy menu.
    }
  }
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘C' : 'Ctrl+C'
  const success = online ? 'Link copied ✓' : 'Copied ✓'
  text('copy', copied ? success : touch.enabled ? 'Link selected' : 'Press ' + shortcut)
  if (!copied && touch.enabled) {
    $('local').hidden = false
    text('local', 'Touch and hold the selected link, then choose Copy.')
  }
  copyReset = setTimeout(
    () => {
      text('copy', 'Copy link')
      if (!copied && touch.enabled && !$('invite').hidden) display()
    },
    copied ? 1800 : 5500,
  )
}
$('link').onclick = () => $('link').select()
function show(kind) {
  if (kind === 'bindings') openBindings()
  else prefs.open(kind)
  unlock(true)
  display()
}
$('keybinds').onclick = () => show('bindings')
$('keybinds').disabled = false
$('mouse').onclick = () => show('mouse')
$('mouse').disabled = false
$('settings').onclick = () => show('settings')
$('settings').disabled = false
$('note').onclick = () => show('feedback')
function fillRules(rules) {
  const fields = $('config').elements
  for (const [k, v] of Object.entries(rules)) {
    const input = fields[k]
    if (input.type === 'checkbox') input.checked = v
    else input.value = k === 'goal' ? Math.max(v, Number(input.min)) : v
  }
}
$('restore-room').onclick = () => {
  if (me) return
  fillRules(roomDefaults)
  text('hint', 'Default rules selected. Choose Apply rules to save.')
}
function roomSettings() {
  if (!state || state.challenge || state.botMatch || state.hunt || state.infection || !connected)
    return
  unlock(true)
  display()
  const minimum = state.phase === 'match' ? 1 : 1 + Math.max(...state.scores)
  $('config').elements.goal.min = minimum
  text(
    'hint',
    me
      ? 'Only Player 01 can change room rules.'
      : (['warmup', 'ready'].includes(state.phase)
          ? 'Changes apply to everyone right away.'
          : state.phase === 'match'
            ? 'Changes apply to the rematch.'
            : 'Changes apply to everyone next round.') +
          (minimum > 1 ? ' Set wins to ' + minimum + ' or more.' : ''),
  )
  $('fields').disabled = !!me
  $('fields').querySelector('button[type=submit]').hidden = !!me
  $('restore-room').hidden = !!me
  fillRules(state.next)
  $('bookmarks').hidden = state.phase !== 'warmup'
  panel.showModal()
}
$('dev').onclick = roomSettings
$('done').onclick = () => panel.close()
$('config').onsubmit = (e) => {
  e.preventDefault()
  if (me || !state || !connected) return
  const values = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, Number(v)]))
  values.grenades = $('config').elements.grenades.checked
  send({ type: 'settings', values })
  panel.close()
  warning = ['warmup', 'ready'].includes(state.phase)
    ? 'Room rules updated.'
    : state.phase === 'match'
      ? 'Rules saved for the rematch.'
      : 'Rules saved for the next round.'
  display()
}
function bookmarks() {
  $('angles').replaceChildren()
  views.forEach((v, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = i + 1 + '  ' + v.name
    b.onclick = () => {
      panel.close()
      if (state.phase === 'warmup') {
        camera = v
        display()
      }
    }
    $('angles').append(b)
  })
}
setMap(mapId)
function slot() {
  return scene.view.knife ? 2 : scene.view.sidearm ? 1 : 0
}
function clearTrigger() {
  melee.cancel()
  down = tap = swingPressed = reloadPressed = throwBlade = placeInsert = false
  for (const code of controls.slots('fire')) held.delete(code)
  held.delete('Touch:fire')
  scope.close(true)
  kickAt = -500
}
function utilityChanged() {
  if (grenade) world.dataset.utility = grenade.kind
  else delete world.dataset.utility
  world.toggleAttribute('data-throwing', !!grenade?.until)
  if (scene.view && state) showLook(false)
  else if (touch.enabled) touch.gear(null, false, false, null, grenade)
}
function cancelUtility() {
  if (!grenade) return
  grenade = null
  scene.view?.holdUtility(null)
  utilityChanged()
}
function equipUtility(index) {
  const kind = state.players[me].utilities[index]
  if (
    !kind ||
    grenade?.until ||
    grenade?.slot === index ||
    !['warmup', 'live'].includes(state.phase)
  )
    return
  clearTrigger()
  sound.cancelInspect()
  grenade = { slot: index, kind, until: 0, seq: 0, full: atUtilityLimit(state.effects, me) }
  scene.view?.holdUtility(kind)
  sound.play('equip')
  utilityChanged()
}
function endQuickStrike() {
  if (!quickStrike) return
  const { back } = quickStrike
  quickStrike = null
  if (scene.view?.knife) equipSlot(back)
}
function drawSound(repeat = false) {
  const style = world.dataset.look
  if (reduceMotion.matches || !Object.hasOwn(drawTiming, style)) return sound.play('equip')
  // Scroll reversals can replace a choice partway through lowering. Seek
  // past the elapsed cloth rustle so both metal contacts stay on frame.
  const remaining = repeat ? 0 : Math.max(0, scene.view.raiseAt - performance.now())
  sound.play('draw', {
    style,
    wardrobe: outfit.wardrobe,
    offset: Math.max(0, lowerMs - remaining) / 1000,
  })
}
function equipSlot(next, curved = scene.view.karambit) {
  quickStrike = null
  if (grenade?.until) return
  cancelUtility()
  const prev = slot()
  if (prev === next && (next !== 2 || scene.view.karambit === curved)) return
  clearTrigger()
  if (next === 2) scene.view.setKnife(true, performance.now(), curved)
  else if (next === 1) scene.view.setSidearm(true)
  else if (prev === 2) scene.view.setKnife(false, performance.now(), curved)
  else scene.view.setSidearm(false)
  showLook(false)
  if (active || camera) {
    if (next === 2) sound.play('knife', { style: world.dataset.look })
    else drawSound()
  }
}
function showLook(sync = true) {
  const { style, suppressed, character, knife, karambit, sidearm, blade, ring } =
    follow.own ?? scene.view.status()
  world.dataset.character = character
  if (sync && !state?.infection && !state?.gun) {
    if (connected) send({ type: 'appearance', style, suppressed })
    saveLoadout()
  }
  text('current-pick', gearName(style) + (suppressed ? ' · Silenced' : ''))
  if (picking) picker.update(pickerModel())
  world.dataset.look = knife ? (karambit ? ring : blade) : sidearm ? 'Cove' : style
  world.dataset.primary = style
  world.dataset.end = String(+(suppressed && !knife))
  const dancing = isEmote(state?.players[me]?.emote)
  const currentEmote = dancing ? emotes[state.players[me].emote] : dances.selected
  const canEmote = state?.phase === 'warmup' || state?.phase === 'live'
  shownCrouch = crouchInput()
  shownLow = low(pose)
  // The extra rows below the clock would cover the dancer on short screens.
  $('input-help').hidden = dancing
  $('notice').hidden = dancing && !state?.hunt
  if (touch.enabled)
    touch.gear(
      gearName(world.dataset.look),
      knife,
      !sidearm && !knife && isSniper(style),
      knife
        ? karambit !== ringFirst
          ? 'primary'
          : 'karambit'
        : sidearm
          ? state?.infection
            ? 'primary'
            : 'knife'
          : 'handgun',
      grenade,
      !!state?.players[me]?.infected,
      canEmote && { name: currentEmote.name, active: dancing },
      { crouch: !!shownCrouch, low: shownLow },
    )
  const heading = knife
    ? world.dataset.look + '   /   +' + state.config.knifeBoost + '% run speed'
    : style === 'Spas' || isLeverOrBelt(style)
      ? sidearm
        ? gearName('Cove') + '  /  Handgun'
        : gearName(style) + '  /  ' + (style === 'Lever' ? 'Single press' : style === 'Belt' ? 'Full auto' : 'Pump action')
      : gearName(world.dataset.look) +
        '  /  ' +
        (sidearm
          ? 'Handgun'
          : isSniper(style)
            ? 'Bolt action'
            : style === 'Surge'
              ? '3-shot burst'
              : style === 'Swift'
                ? 'SMG'
                : 'Auto') +
        '  ·  ' +
        hint('suppressor') +
        ' Silencer ' +
        (suppressed ? 'on' : 'off')
  // Both direct draws are available from a firearm. Keep their positions
  // stable when drawing either blade, including custom key assignments.
  const tools = [hint('primary') + ' Primary', hint('handgun') + ' Glock']
  if (!state?.infection) {
    const order = orderedBlades({ blade, ring })
    tools.push(hint('knife') + ' ' + order.blade, hint('karambit') + ' ' + order.ring)
  }
  const emoteKeys = shownLow ? ['Crouched'] : []
  if (shownCrouch) {
    const stand =
      shownCrouch === 'toggle' ? hint('crouch') + ' Stand' : 'Release ' + label(shownCrouch)
    emoteKeys.push(stand + (canEmote && !grenade ? ' to emote' : ''))
  } else if (canEmote && hint('emote') !== '—') {
    emoteKeys.push(hint('emote') + ' ' + currentEmote.name)
    emoteKeys.push('Hold ' + hint('emote') + ' Wheel')
    if (hint('emoteMenu') !== '—') emoteKeys.push(hint('emoteMenu') + ' Library')
  }
  const stanceKey = shownCrouch
    ? ''
    : hint('crouch') !== '—'
      ? hint('crouch') + ' Crouch'
      : hint('holdCrouch') !== '—'
        ? hint('holdCrouch') + ' Hold to crouch'
        : hint('bindings') !== '—'
          ? hint('bindings') + ' Bind crouch'
          : ''
  const emoteHint = [stanceKey, ...emoteKeys]
    .filter(Boolean)
    .map((key) => '  ·  ' + key)
    .join('')
  if (dancing) {
    text('look', currentEmote.name + '\n' + hint('emote') + ' Stop  ·  Look to steer')
  } else if (state?.players[me]?.infected) {
    const p = state.players[me]
    const blade = p.throwKnife ? hint('utility1') + ' Throw knife' : 'Knife thrown'
    const insert = p.insert
      ? 'Beacon placed'
      : p.insertUsed
        ? 'Beacon lost'
        : hint('utility2') + ' Set respawn'
    text(
      'look',
      'Infected  /  +' +
        state.config.knifeBoost +
        '% speed\n' +
        hint('fire') +
        ' Strike  ·  ' +
        blade +
        '\n' +
        insert +
        emoteHint,
    )
  } else if (state?.gun) {
    const action = knife ? hint('fire') + ' Finish' : hint('reload') + ' Reload'
    const zoom =
      !sidearm && !knife && isSniper(style) ? '  ·  ' + controls.hints('zoom') + ' Zoom' : ''
    text(
      'look',
      gearName(world.dataset.look) + '  /  ' + action + zoom + '\nGun Game  ·  One kill per weapon',
    )
  } else if (state?.infection && !grenade) {
    text(
      'look',
      gearName(world.dataset.look) +
        '  /  ' +
        hint('reload') +
        ' Reload\n' +
        hint('primary') +
        ' Primary  ·  ' +
        hint('handgun') +
        ' Glock\n' +
        hint('utility1') +
        ' Smoke  ·  ' +
        hint('utility2') +
        ' Flash' +
        emoteHint,
    )
  } else if (grenade) {
    const name = grenade.kind[0].toUpperCase() + grenade.kind.slice(1)
    const prompt = grenade.until
      ? 'Thrown'
      : (grenade.full ? '2 active · Wait' : hint('fire') + ' Throw') +
        '   ·   ' +
        hint('swap') +
        ' Cancel'
    gearHints(
      $('look'),
      name + '   /   Grenade\n' + prompt,
      tools,
      stanceKey ? [stanceKey] : emoteKeys,
    )
  } else {
    const actions = knife
      ? [hint('swap') + ' ' + gearName(style), hint('fire') + ' Swing']
      : [hint('reload') + (!sidearm && style === 'Lever' ? ' Load rounds' : style === 'Spas' && !sidearm ? ' Load shells' : ' Reload')]
    if (!knife && !sidearm && isSniper(style)) actions.push(controls.hints('zoom') + ' 3× zoom')
    actions.push(hint('inspect') + ' Inspect')
    if (canChoose()) actions.push(hint('loadout') + ' Loadout')
    if (stanceKey) actions.push(stanceKey)
    if (canMark(state, me) && hint('mark') !== '—') actions.push(hint('mark') + ' Mark')
    gearHints($('look'), heading, [...tools, ...emoteKeys], actions)
  }
  $('look').hidden = false
  if (active && dragMode) display()
}
function moveKeys() {
  const codes = ['forward', 'left', 'back', 'right'].map(hint)
  return codes.join(codes.every((k) => k.length === 1) ? '' : ' ')
}
function lookKeys() {
  return ['lookLeft', 'lookUp', 'lookDown', 'lookRight'].map(hint).join(' ')
}
function refreshHints() {
  // Unbinding the last toggle must never strand the player in a crouch.
  if (!touch.enabled && hint('crouch') === '—') crouchToggled = false
  if (keys & crouchBit) releaseControls(true)
  text('move-keys', moveKeys())
  text('feedback-key', hint('feedback'))
  text('note', 'Feedback  ' + hint('feedback'))
  for (const key of document.querySelectorAll('[data-hint]'))
    key.textContent = hint(key.dataset.hint)
  for (const [item, id] of [
    ['practice', 'practice'],
    ['mouse', 'sensitivity'],
    ['keybinds', 'bindings'],
    ['settings', 'crosshair'],
  ]) {
    const button = $(item)
    const codes = controls.slots(id).filter((c) => c && !/^(Mouse|Wheel)/.test(c))
    button.querySelector('kbd').textContent = label(codes[0])
    button.querySelector('kbd').hidden = !codes.length
    if (codes.length)
      button.setAttribute(
        'aria-keyshortcuts',
        codes.map((c) => (/^(Key|Digit)/.test(c) ? label(c) : c)).join(' '),
      )
    else button.removeAttribute('aria-keyshortcuts')
  }
  if (scene.view) showLook(false)
  display()
}
refreshHints()
function primary(repeat = false) {
  sound.cancelInspect()
  if (!active || !['warmup', 'live'].includes(state.phase)) return
  if (grenade) {
    if (grenade.until || grenade.full) return
    const now = performance.now()
    grenade.until = now + utilityRecoveryMs
    grenade.yaw = yaw
    grenade.pitch = pitch
    scene.view?.throwUtility(grenade.kind, now)
    utilityChanged()
    return
  }
  if (scene.view?.knife) {
    melee.press(performance.now(), repeat)
    return
  }
  scene.view?.cancelGesture()
  down = tap = true
}

const keyBits = {
  forward: 1,
  back: 2,
  left: 4,
  right: 8,
  jump: 16,
  walk: walkBit,
  holdCrouch: crouchBit,
}
const direction = (id) => (keyBits[id] && id !== 'jump') || id?.startsWith('look')
const menus = { crosshair: 'settings', sensitivity: 'mouse', bindings: 'bindings' }

function press(code, id = controls.action(code)) {
  const shortcut = !id && active && dances.emoteFor(code)
  if (shortcut) id = 'emote'
  if (!id) return
  if (id === 'emoteMenu') return openEmotes()
  if (id === 'loadout') return openPicker()
  if (id === 'practice' && !$('practice').hidden) return practice()
  if (menus[id]) return show(menus[id])
  if (!state || !connected) return
  if (id === 'feedback') return show('feedback')
  if (!active && !camera) return
  if (id === 'mark') {
    if (active && !camera && canMark(state, me) && !state.players[me].emote)
      send({ type: 'mark', epoch: state.epoch, life: state.players[me].life })
    return
  }
  if (eliminated(state)) {
    if (!respawns(state)) {
      if (id === 'fire' || id === 'nextSlot') cycleCamera(1)
      if (id === 'zoom' || id === 'prevSlot') cycleCamera(-1)
      return
    }
    // Track held movement, never a buffered shot, throw, jump or look delta.
    if (active && keyBits[id] && id !== 'jump' && id !== 'holdCrouch') {
      held.add(code)
      keys |= keyBits[id]
    }
    return
  }
  if (id === 'emote') {
    if (
      !active ||
      !scene.view ||
      grenade ||
      quickStrike ||
      !state.players[me].hp ||
      !['warmup', 'live'].includes(state.phase)
    )
      return
    if (isEmote(emotePressed) || emoteSent()) emotePressed = 'stop'
    else {
      if ((keys | pressed) & ~walkBit || down || tap || swingPressed || reloadPressed) return
      if (pose.emoteRecovery || crouchInput() || pose.crouch) return
      if (shortcut || code.startsWith('Wheel')) beginEmote(shortcut || dances.selected.id)
      else wheel.open(code)
    }
    return
  }
  if (
    active &&
    !id.startsWith('look') &&
    id !== 'walk' &&
    id !== 'target' &&
    (isEmote(emotePressed) || emoteSent())
  )
    emotePressed = 'stop'
  // The simulation owns the recovery clock. Keep held movement and gun
  // input flowing, but don't start a local swing, zoom or gear animation.
  if (
    active &&
    (emotePressed === 'stop' || pose.emoteRecovery) &&
    !keyBits[id] &&
    !id.startsWith('look') &&
    id !== 'crouch' &&
    !(id === 'fire' && !scene.view?.knife)
  )
    return
  if (id === 'crouch') {
    if (active && state.players[me].hp && (canMove(state) || state.phase === 'countdown'))
      crouchToggled = !crouchToggled
    return
  }
  if (
    active &&
    id === 'melee' &&
    scene.view &&
    !grenade &&
    !quickStrike &&
    ['warmup', 'live'].includes(state.phase)
  ) {
    if (scene.view.knife) return primary()
    if (state.infection || state.gun) return
    // A quick strike uses the same selected blade, wind-up and interrupt
    // rules as ordinary play, then restores the gun that was in hand.
    const back = slot()
    equipSlot(2, ringFirst)
    quickStrike = { back, ticks: 0 }
    return
  }
  if (quickStrike && ['fire', 'reload', 'inspect', 'zoom', 'utility1', 'utility2'].includes(id))
    return
  if (active && (keyBits[id] || id.startsWith('look') || id === 'fire')) {
    held.add(code)
    if (id === 'fire') return primary(true)
    if (id.startsWith('look')) {
      if (!arrows.size) turning = 0
      arrows.add(id)
      turn(0.004)
      return
    }
    keys |= keyBits[id]
    // Keep taps shorter than one simulation frame, including a wheel notch.
    if (canMove(state)) pressed |= keyBits[id]
    return
  }
  if (
    state.gun &&
    [
      'knife',
      'karambit',
      'primary',
      'handgun',
      'swap',
      'prevSlot',
      'nextSlot',
      'suppressor',
      'utility1',
      'utility2',
    ].includes(id)
  )
    return
  if (state.infection) {
    const p = state.players[me]
    if (state.phase !== 'live') return
    if (p.infected) {
      if (id === 'utility1' && p.throwKnife) throwBlade = true
      if (id === 'utility2' && !p.insert && !p.insertUsed) placeInsert = true
      if (id !== 'inspect') return
    } else {
      if (['knife', 'karambit', 'suppressor'].includes(id)) return
      if (!grenade && ['swap', 'prevSlot', 'nextSlot'].includes(id) && scene.view)
        return equipSlot(scene.view.sidearm ? 0 : 1)
      if (grenade && (id === 'prevSlot' || id === 'nextSlot')) return cancelUtility()
    }
  }
  if (active && (id === 'utility1' || id === 'utility2'))
    return equipUtility(id === 'utility1' ? 0 : 1)
  if (grenade) {
    if (id === 'swap' && !grenade.until) return cancelUtility()
    if (['reload', 'inspect', 'suppressor'].includes(id)) return
    if (!scene.view && ['knife', 'karambit', 'primary', 'handgun'].includes(id))
      return cancelUtility()
  }
  if (active && id === 'zoom') return toggleScope()
  if (active && state.practice && id === 'target') {
    const mode = state.practice.mode === 'moving' ? 'still' : 'moving'
    send({ type: 'practice', epoch: state.epoch, mode })
    return
  }
  if (id === 'reload' && !scene.view?.knife && active && ['warmup', 'live'].includes(state.phase)) {
    // Send with the next input so a quick swap and reload are processed in order.
    scope.close()
    sound.cancelInspect()
    reloadPressed = true
    return
  }
  if (!scene.view) return
  const { knife } = scene.view.status()
  if (id === 'knife' || id === 'karambit') {
    equipSlot(2, id === 'knife' ? ringFirst : !ringFirst)
  } else if (id === 'primary' || id === 'handgun') {
    const next = id === 'primary' ? 0 : 1
    if (!grenade && slot() === next) {
      if (
        !quickStrike &&
        !scope.active &&
        (!active || !equipped(state.players[me], scene.view.sidearm).reload) &&
        scene.view.redraw(performance.now())
      )
        drawSound(true)
    } else equipSlot(next)
  } else if (id === 'prevSlot' || id === 'nextSlot') {
    equipSlot((slot() + (id === 'nextSlot' ? 1 : 2)) % 3)
  } else if (id === 'swap') {
    equipSlot(knife ? 0 : 2)
  } else if (id === 'inspect') {
    scope.close()
    if (scene.view.inspect(performance.now()))
      sound.play(
        knife
          ? bladeCue(world.dataset.look)
          : scene.view.sidearm
            ? 'inspectHandgun'
            : world.dataset.look === 'Tempest'
              ? 'inspectTempest'
              : 'inspectGun',
        knife ? undefined : { style: world.dataset.look, wardrobe: outfit.wardrobe },
      )
  } else if (!knife && id === 'suppressor') {
    toggleSilencer()
  } else if (!knife && id === 'reload' && camera) {
    sound.cancelInspect()
    scene.view.reload(performance.now())
  }
}

function release(code, id = controls.action(code)) {
  wheel.release(code)
  if (!held.delete(code)) return
  // Releasing one binding must not stop an alternate that is still held.
  if (held.has('Touch:' + id) || controls.slots(id).some((other) => held.has(other))) return
  if (id === 'fire') {
    down = false
    melee.release()
  }
  arrows.delete(id)
  keys &= ~keyBits[id]
}

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
  if (wheel.active) {
    e.preventDefault()
    const code = keyboardCode(e)
    if (!e.repeat) wheel.key(code, controls.action(code))
    return
  }
  if (scores.keydown(e)) return
  if (replay.active) return replay.keydown(e)
  if (ending?.show && state.phase === 'match') {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault()
      finishRecap()
    }
    return
  }
  if (watch.active) {
    if (e.key === 'Escape') watch.back()
    return
  }
  if (
    !active &&
    e.target.matches?.('select, input:not([type=checkbox]), textarea, [contenteditable]')
  )
    return
  const code = keyboardCode(e)
  const id = controls.action(code)
  if (picking) {
    const focused = e.target.closest?.('#round-picker button')
    if (
      code === 'Tab' ||
      (focused &&
        (code === 'Space' ||
          (code === 'Enter' && !focused.matches('[data-pick][aria-pressed=true]'))))
    )
      return
    e.preventDefault()
    if (e.repeat) return
    const card = /^(Digit|Numpad)[1-9]$/.test(code) && primaryChoices[Number(code.at(-1)) - 1]
    if (card) picker.selectShortcut(card)
    else if (id === 'suppressor') toggleSilencer()
    else if (code === 'Escape') closePicker()
    else if (code === 'Enter' || id === 'loadout') closePicker(true)
    else if (active && direction(id)) press(code)
    return
  }
  if ((startPractice || readyAt !== null) && !active && direction(id)) {
    e.preventDefault()
    startingKeys.add(code)
    return
  }
  if (e.repeat) {
    if (active && id) {
      e.preventDefault()
      // Focus changes can clear held keys. Recover directions only, never actions.
      if (direction(id) && !held.has(code)) press(code)
    }
    return
  }
  if (code === 'Escape' && (active || camera || startPractice)) {
    returnToMenu()
    return
  }
  if (
    code === 'Enter' &&
    !active &&
    !camera &&
    (e.target === document.body || e.target === world || e.target === freeCursor) &&
    !$('action').disabled
  ) {
    e.preventDefault()
    if (menu.hasAttribute('data-inviting') && !$('play-hub').hidden) hub.invite()
    else if (menu.hasAttribute('data-inviting')) $('copy').click()
    else action()
    return
  }
  if (state && connected && e.shiftKey && (code === 'KeyG' || (!active && code === 'KeyD'))) {
    roomSettings()
    return
  }
  if (!id && !(active && dances.emoteFor(code))) return
  // Space activates a focused button when navigating the menu with a keyboard.
  if (!active && !camera && code === 'Space' && e.target.closest?.('button, a, input')) return
  if (active || camera || menus[id] || id === 'practice') e.preventDefault()
  press(code)
})
addEventListener('keyup', (e) => {
  const code = keyboardCode(e)
  startingKeys.delete(code)
  release(code)
})
function turn(step) {
  step /= scope.zoom
  yaw += step * (Number(arrows.has('lookLeft')) - Number(arrows.has('lookRight')))
  const vertical = Number(arrows.has('lookUp')) - Number(arrows.has('lookDown'))
  pitch = Math.min(1.5, Math.max(-1.5, pitch + step * vertical * 0.62))
}
addEventListener('blur', () => {
  startingKeys.clear()
  clear()
})
function look(dx, dy) {
  if (wheel.active) return
  if (eliminated(state)) return
  if (picking || !active || !['warmup', 'live', 'countdown'].includes(state.phase)) return
  const next = prefs.look(yaw, pitch, dx / scope.zoom, dy / scope.zoom)
  yaw = next.yaw
  pitch = next.pitch
}
function cursorOrigin(e) {
  cursorX = e?.clientX
  cursorY = e?.clientY
}
document.addEventListener('mouseleave', () => cursorOrigin())
addEventListener('mousemove', (e) => {
  if (touch.enabled && e.sourceCapabilities?.firesTouchEvents) return
  if (wheel.active) return wheel.move(e)
  // The first movement may arrive before the pointerlockchange callback.
  const locked = document.pointerLockElement === world
  const cursor = freeCursor.checked || e.buttons & 2
  let dx = e.movementX,
    dy = e.movementY
  // WebKit can deliver both movement deltas as zero while the cursor
  // travels. Prefer the native pair whenever either axis reports motion.
  if (!locked && cursor && !touch.enabled && active && !picking) {
    if (!dx && !dy && cursorX !== undefined) {
      dx = e.clientX - cursorX
      dy = e.clientY - cursorY
    }
    cursorOrigin(e)
  } else cursorOrigin()
  if (locked || cursor || scope.active) look(dx, dy)
})
// Mouse capture sends button events to the canvas. Pair the release to the
// original press even when Control is released before a Mac trackpad click.
addEventListener('mousedown', (e) => {
  if (wheel.active) {
    e.preventDefault()
    return wheel.down(e)
  }
  if (touch.enabled && (e.sourceCapabilities?.firesTouchEvents || e.target.closest('[data-pad]')))
    return
  if (picking) {
    if (e.button !== 0 && controls.action(mouseCode(e)) === 'suppressor') {
      e.preventDefault()
      toggleSilencer()
    }
    return
  }
  if (!active && !camera) return
  e.preventDefault()
  if (e.button === 2 && !freeCursor.checked && !touch.enabled && !document.pointerLockElement)
    cursorOrigin(e)
  if (clickToLook && e.button === 0 && !e.ctrlKey) {
    clickToLook = false
    display()
    captureMouse()
    return
  }
  const code = mouseCode(e)
  mouseButtons.set(e.button, code)
  press(code)
})
addEventListener('mouseup', (e) => {
  if (e.button === 2 && !freeCursor.checked) cursorOrigin()
  const code = mouseButtons.get(e.button)
  if (!code) return
  mouseButtons.delete(e.button)
  if (code === 'Mouse2') secondaryAt = performance.now()
  release(code)
})
// Capture can end on mouse-down, or Escape can open Menu before release.
// Consume both release events for an in-game press without taking over
// ordinary browser navigation that starts in the menu.
const gameSides = new Set()
for (const type of ['mousedown', 'mouseup', 'auxclick']) {
  addEventListener(
    type,
    (e) => {
      if (e.button < 3) return
      const playing = active || camera || document.querySelector('dialog[open]')
      if (type === 'mousedown') {
        if (playing) gameSides.add(e.button)
        else gameSides.delete(e.button)
      } else {
        if (playing || gameSides.has(e.button)) e.preventDefault()
        if (type === 'auxclick') gameSides.delete(e.button)
      }
    },
    true,
  )
}
world.onauxclick = (e) => e.preventDefault()
world.oncontextmenu = (e) => {
  e.preventDefault()
  if (touch.enabled && (e.pointerType === 'touch' || e.sourceCapabilities?.firesTouchEvents)) return
  if (wheel.active) return
  // Some trackpads send only contextmenu. Never trigger the paired event twice.
  if (
    picking ||
    (!active && !camera) ||
    mouseButtons.has(2) ||
    mouseButtons.get(0) === 'Mouse2' ||
    performance.now() - secondaryAt <= 350
  )
    return
  press('Mouse2')
  release('Mouse2')
}
// Ignore trackpad inertia while preserving individual mouse wheel notches.
let wheelAt = -Infinity,
  wheelDir,
  wheelFine = false
addEventListener(
  'wheel',
  (e) => {
    if ((!active && !picking) || !e.deltaY || e.ctrlKey) return
    if (wheel.active) {
      e.preventDefault()
      return wheel.scroll(e)
    }
    const code = wheelCode(e)
    const action = controls.action(code)
    if (!action) return
    if (picking && action !== 'suppressor') return
    e.preventDefault()
    if (['nextSlot', 'prevSlot', 'suppressor', 'emote', 'crouch'].includes(action)) {
      const gap = e.timeStamp - wheelAt
      if (gap > 120 || code !== wheelDir) wheelFine = e.deltaMode === 0 && Math.abs(e.deltaY) < 40
      const drift = code === wheelDir && (gap < 28 || (wheelFine && gap < 120))
      wheelDir = code
      wheelAt = e.timeStamp
      if (drift) return
    }
    if (picking) return toggleSilencer()
    press(code)
    release(code)
  },
  { passive: false },
)
function resize() {
  $('aim').width = innerWidth
  $('aim').height = innerHeight
  dirty = true
}
addEventListener('resize', resize)
resize()
// Interpolate between server snapshots, keeping the lock until the server refills.
const handReload = reloadClock()
function reloadProgress(p, now) {
  if (!p.reload || !['warmup', 'live'].includes(state.phase)) return 1
  const elapsed = Math.max(0, now - received) / (1000 * dt)
  return Math.min(0.999, 1 - (p.reload - elapsed) / p.reloadTotal)
}
function cycleProgress(p, now) {
  if (!p.cycle || !['warmup', 'live'].includes(state.phase)) return 1
  const elapsed = Math.max(0, now - received) / (1000 * dt)
  const style = p.appearance?.style ?? state.appearance[me]?.style
  const duration = style === 'Spas' ? spasCycleTicks : style === 'Lever' ? leverCycleTicks : cycleTicks
  return Math.min(0.999, 1 - (p.cycle - elapsed) / duration)
}
const drawAmmo = ammoHud($, text, world, touch, hint)
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
reduceMotion.addEventListener('change', () => {
  dirty = true
})
let lobbyTime = 0,
  lastPan = -Infinity
function frame(now) {
  requestAnimationFrame(frame)
  if (graphicsLost) return
  const delta = Math.max(0, (now - lastFrame) * 0.001)
  const elapsed = Math.min(0.1, delta)
  // Keep the fractional movement tick through slow frames, but never
  // send a burst larger than the room can consume or bank time at home.
  budget = state ? Math.min(budget + delta, inputLimit * dt) : 0
  lastFrame = now
  if (trainer.active) {
    budget = 0
    trainer.frame(now, elapsed)
    return
  }
  if (dances.active) {
    budget = 0
    dances.render(elapsed)
    return
  }
  if (replay.active) {
    budget = 0
    replay.render(elapsed)
    return
  }
  if (watch.active) {
    budget = 0
    watch.render(elapsed)
    return
  }
  if (tour.active) {
    budget = 0
    tour.render(now, reduceMotion.matches)
    return
  }
  if (!state) {
    if (document.hidden) return
    const pan =
      !reduceMotion.matches &&
      menu.hasAttribute('data-home') &&
      !picking &&
      !document.querySelector('dialog[open]')
    if (dirty || (pan && now - lastPan >= 1000 / 24 - 1)) {
      if (dirty || !pan) lobbyTime = 0
      else lobbyTime += Math.min(0.1, (now - lastPan) * 0.001)
      scene.render(overview(mapId, lobbyTime), null, now, 0, null, true)
      dirty = false
      lastPan = now
    }
    return
  }
  if (ending?.cast && ending.show && state.phase === 'match' && connected) {
    const seconds = (now - ending.start) * 0.001
    if (seconds >= finaleSeconds) finishRecap()
    else if (curtain.draw(ending.cast, seconds, reduceMotion.matches)) {
      budget = 0
      return
    }
  }
  scope.step(elapsed)
  if (grenade?.seq && now >= grenade.until && state.players[me].seq >= grenade.seq) {
    grenade = null
    utilityChanged()
  }
  while (budget >= dt) {
    budget -= dt
    if (!active || !connected || !state.players[me].hp || !canMove(state)) continue
    if (arrows.size) {
      // Short taps make fine corrections. A held arrow accelerates into a turn.
      turning = Math.min(1, turning + dt / 0.36)
      turn(dt * (0.16 + 1.65 * turning * turning))
    }
    if (quickStrike) {
      if (++quickStrike.ticks === 8) primary()
      if (quickStrike.ticks >= swingTicks + 8) endQuickStrike()
    }
    const knife = state.infection ? state.players[me].infected : !grenade && !!scene.view?.knife
    if (
      knife &&
      !grenade &&
      !swingPressed &&
      !state.players[me].toss &&
      (state.phase === 'warmup' || state.phase === 'live')
    )
      melee.step(now)
    const cmd = {
      type: 'move',
      epoch: state.epoch,
      life: state.players[me].life,
      seq: ++seq,
      yaw,
      pitch,
      k: keys | pressed | (crouchToggled ? crouchBit : 0),
      knife,
      sidearm: !grenade && !!scene.view?.sidearm,
      scoped: scope.active && scope.zoom === magnification,
      fire: !grenade && !knife && (down || tap),
    }
    if (grenade && !grenade.until) cmd.utilitySlot = grenade.slot
    else if (grenade && !grenade.seq) {
      cmd.throwSlot = grenade.slot
      cmd.yaw = grenade.yaw
      cmd.pitch = grenade.pitch
      grenade.seq = cmd.seq
    }
    if (throwBlade) cmd.throwKnife = true
    if (placeInsert) cmd.insert = true
    if (knife && scene.view?.karambit) cmd.karambit = true
    if (swingPressed) cmd.swing = true
    if (reloadPressed) cmd.reload = true
    if (emotePressed) cmd.emote = emotePressed
    send(cmd)
    emotePressed = null
    tap = swingPressed = reloadPressed = throwBlade = placeInsert = false
    pressed = 0
    keys &= ~16
    pending.push(cmd)
    if (pending.length > 24) pending.shift()
    pose.yaw = cmd.yaw
    previousStep = { x: pose.x, y: pose.y, z: pose.z, crouch: pose.crouch }
    pose.pitch = cmd.pitch
    stepPlayer(pose, cmd.k, state.config, cmd.knife, state.boards, cmd)
  }
  if (scene.view && active && (shownCrouch !== crouchInput() || shownLow !== low(pose)))
    showLook(false)
  let rival = null
  if (!independentLives(state) && (state.online[1 - me] || (state.practice && !camera))) {
    rival = state.practice
      ? { ...state.practice.target, knife: true }
      : {
          ...equipped(state.players[1 - me]),
          kick: shotPulse(state.players[1 - me].lastStyle, now - rivalKickAt),
          seat: 1 - me,
          appearance: state.appearance?.[1 - me],
        }
    if (dummyFall && state.practice)
      rival.death = { ...dummyFall, time: Math.max(0, (now - dummyFall.start) / 1000) }
    rival.cycleProgress = cycleProgress(rival, now)
    const sinceFrame = Math.max(0, now - received) / (1000 * dt)
    rival.swingProgress = rival.swing ? Math.min(1, 1 - (rival.swing - sinceFrame) / swingTicks) : 1
    rival.reloadProgress = reloadProgress(rival, now)
    rival.reloadTail = finishFraction(state.config, rival.reloadTotal)
    if (!state.practice && !state.challenge) remote.apply(rival, now)
    else if (prior && rival.hp > 0 && prior.hp > 0 && prior.seat === rival.seat) {
      const t = Math.max(0, Math.min(1, (now - received) / (snapshotTicks * dt * 1000)))
      interpolateBody(rival, prior, rival, t)
    }
  }
  const kick = grenade ? 0 : shotPulse(pose.lastStyle, now - kickAt)
  const selected = equipped(pose, !!scene.view?.sidearm)
  const progress = reloadProgress(selected, now)
  const reloadTail = finishFraction(state.config, selected.reloadTotal)
  const cycle = cycleProgress(selected, now)
  viewRecoil += (pose.recoil - viewRecoil) * (1 - Math.exp(-elapsed * 55))
  viewRecoilYaw += ((pose.recoilYaw ?? 0) - viewRecoilYaw) * (1 - Math.exp(-elapsed * 55))
  // Use the same predicted clock for the footwork and the path. A move or
  // shot returns to first person without waiting for a network round trip.
  const dancing = active && !camera && isEmote(pose.emote) && emotePressed !== 'stop'
  $('emote-recovery').hidden = !active || !pose.emoteRecovery
  if (dancing) $('ammo').hidden = true
  else
    drawAmmo(
      selected,
      progress,
      cycle,
      !!camera || !!scene.view?.knife || !!grenade,
      state.config.capacity,
    )
  const position = viewPosition(active ? previousStep : null, pose, budget / dt)
  const view = camera || {
    ...pose,
    seat: me,
    appearance: state.appearance?.[me],
    emote: dancing ? pose.emote : undefined,
    emoteTick: dancing ? Math.max(0, pose.emoteTick - 1 + budget / dt) : undefined,
    x: position.x,
    y: position.y + eyeHeight(position),
    z: position.z,
    zoom: scope.zoom,
    yaw: yaw + (grenade ? 0 : viewRecoilYaw),
    pitch: Math.min(1.5, pitch + (grenade ? 0 : viewRecoil)),
    reloadStartAmmo: selected.reloadStartAmmo,
    reloadTotal: selected.reloadTotal,
    reloadProgress: handReload(selected, progress, now, selected.reloadTotal * dt * 1000),
    reloadTail,
    cycleProgress: cycle,
  }
  if (independentLives(state)) {
    rival = squad.frame(
      state,
      me,
      view,
      now,
      received,
      reloadProgress,
      cycleProgress,
      reduceMotion.matches,
    )
  } else if (ending && !camera) {
    view.scopeZoom = scope.zoom
    ending.render(view, rival, now, reduceMotion.matches)
  }
  const watching =
    connected &&
    !camera &&
    squad.watching != null &&
    follow.frame(state, squad.watching, view, now, received, elapsed, reduceMotion.matches)
  const pulse = watching ? view.kick : kick
  const veil = scene.render(
    view,
    rival,
    now,
    pulse,
    pulse ? (watching ? view.impact?.point : point) : null,
    false,
    state,
    elapsed,
  )
  if (state.challenge && state.phase === 'match' && !finishedFrame) {
    finishedFrame = document.createElement('canvas')
    finishedFrame.width = world.width
    finishedFrame.height = world.height
    finishedFrame.getContext('2d').drawImage(world, 0, 0)
    $('open-replay').hidden = !connected || !replay.available
    if (postMatchStyle) {
      scene.view.select(postMatchStyle.style, postMatchStyle.suppressed)
      postMatchStyle = null
      showLook(false)
    }
  }
  const haze = $('haze')
  haze.style.opacity = Math.max(veil.smoke, veil.flash).toFixed(3)
  haze.style.background = veil.flash > veil.smoke ? '#f8f4dd' : '#9ba7ae'
  const pack = pose.utilities
  const selectedSlot = grenade && !grenade.until ? grenade.slot : null
  if (touch.enabled)
    touch.inventory(
      pose.infected
        ? [pose.throwKnife && 'Throw', !pose.insertUsed && !pose.insert && 'Beacon']
        : pack,
      scope.active,
      !!pose.reload || reloadPressed,
      selectedSlot,
    )
  $('utilities').hidden = !!camera || !pack.length
  if (pack.length)
    text(
      'utilities',
      pack
        .map(
          (kind, i) =>
            hint(i ? 'utility2' : 'utility1') +
            ' ' +
            (kind ?? 'Used') +
            (i === selectedSlot ? ' ✓' : ''),
        )
        .join('    ·    '),
    )
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  const bloom =
    camera || grenade
      ? 0
      : scene.view?.knife
        ? pose.bloom
        : shotBloom(world.dataset.look, scope.active && scope.zoom === magnification, pose.bloom)
  $('aim').dataset.bloom = String(bloom)
  if (!ending && !dancing) prefs.draw(ctx, innerWidth, innerHeight, bloom, scope.zoom)
  let prompt
  if (!ending && !dancing && !camera && pose.hp && active && !grenade && !scope.active) {
    prompt =
      now - breachedAt < 640
        ? maps[state.map].boards?.[state.players[me].lastBreach]?.glass
          ? 'Glass shattered'
          : 'Boards cleared'
        : actionHint(
            pose,
            state.boards,
            hint,
            touch.enabled,
            scene.view?.knife,
            !!state.gun || (state.infection && !pose.infected),
          )
  }
  if (active && !ending && !dancing && !camera && pose.hp)
    signals.draw(
      ctx,
      state,
      me,
      view,
      reduceMotion.matches,
      touch.enabled,
      typeof prompt === 'string',
    )
  if (
    !ending &&
    !dancing &&
    !camera &&
    active &&
    !grenade &&
    pose.hp &&
    state.phase === 'live' &&
    Array.isArray(rival)
  ) {
    const blocked = now - kickAt < 425 && pose.impact?.blockedBy != null
    if (blocked || allyInLine(view, rival, state)) drawAlly(ctx, blocked, innerHeight)
  }
  if (typeof prompt === 'string') drawHint(ctx, prompt)
  if (touch.enabled) touch.breach(quickStrike ? null : prompt?.melee)
  if (
    !ending &&
    hitAt !== bladeHitAt &&
    now - hitAt < 650 &&
    pose.impact?.entry &&
    pose.impact.hit
  ) {
    ctx.save()
    ctx.font = '700 16px Barlow, sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#07151b'
    ctx.fillStyle = '#ffe5aa'
    const label = maps[state.map].boards?.[pose.impact.board]?.glass
      ? 'THROUGH GLASS'
      : 'THROUGH WOOD'
    ctx.strokeText(label, innerWidth / 2, innerHeight / 2 + 52)
    ctx.fillText(label, innerWidth / 2, innerHeight / 2 + 52)
    ctx.restore()
  }
  if (now - hitAt < 170) {
    ctx.save()
    ctx.translate(innerWidth / 2, innerHeight / 2)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      ctx.beginPath()
      ctx.moveTo(9, 9)
      ctx.lineTo(15, 15)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (state.practice && !camera) targetDisplay(text, state.practice, pose, now < practiceHitUntil)
  // Once we cut to another player the fall and damage pulse are over.
  if (watching) drawVitals(view, state.config)
  else drawVitals(pose, state.config, now - hurtAt)
  flags.frame(state, me, view)
  infection.frame(state, me, view, now)
  if (state.hunt && state.phase === 'live') text('notice', huntHint(state, view))
}
// Pasting a different invitation on the same origin changes only the
// fragment. Start a fresh room connection instead of keeping the old seat.
addEventListener('hashchange', () => {
  if (location.hash.slice(1) !== room) location.reload()
})
if (
  preview &&
  !room &&
  !quickStart &&
  !['tour', 'watch', 'customize', 'emotes', 'training', 'loadout'].some((k) => query.has(k))
) {
  preparePlay(scene, mapId, preview.name)
  dirty = true
}
if (room) connect()
else if (quickStart) connect(true)
else {
  display()
  if (query.has('training')) trainer.open(selectedArena, query.get('training'))
  else if (query.has('challenge')) $('challenge').focus()
  else if (query.has('emotes') && scene.view) openEmotes()
  else if (query.has('customize') && scene.view) $('customize').click()
  else if (query.has('watch') && scene.view) $('watch').click()
  else if (query.has('loadout')) openPicker()
  else if (query.has('tour') && !['crosshair', 'mouse', 'keybinds'].some((k) => query.has(k))) {
    const url = new URL(location.href)
    url.searchParams.delete('tour')
    history.replaceState(history.state, '', url)
    openTour(Number(query.get('tour')))
  } else if (query.has('practice')) {
    $('practice').focus()
    history.replaceState(history.state, '', location.pathname)
  }
}
requestAnimationFrame(frame)
// A direct link for local review. Keep editor state out of room invitations.
if ((query.has('crosshair') || query.has('mouse') || query.has('keybinds')) && !room) {
  const url = new URL(location.href)
  url.searchParams.delete('crosshair')
  url.searchParams.delete('mouse')
  url.searchParams.delete('keybinds')
  history.replaceState(null, '', url)
  requestAnimationFrame(() =>
    show(query.has('keybinds') ? 'bindings' : query.has('mouse') ? 'mouse' : 'settings'),
  )
}
