import { assetUrl } from './asset-url.js'
import { playerName } from './player-names.js'
import { maps as arenas } from './maps.js'

const $ = (id) => document.getElementById(id)
const ids = Object.keys(arenas)
const maps = ids.map((id) => arenas[id].name)
const loc = [
  'Waterworks',
  'Market',
  'Rail yard',
  'Gondolas',
  'Harbor',
  'Tower',
  'Treetops',
  'Bank',
  'Cabins',
  'Hospital',
  'Mansion',
  'Village',
  'Yacht',
  'Cargo deck',
  'Offshore',
]
const modes = [
  ['Elimination', 'One life per round. Last team standing wins.', 'cross', 'squad', 'Tactical'],
  ['Gun Game', 'Each kill changes your gun. Finish with a knife.', 'bolt', 'gun', 'Free for all'],
  ['Capture the Flag', 'Take the tower flag back to your base.', 'flag', 5, 'Objective'],
  ['Infected', 'Stay alive or turn the remaining survivors.', 'bio', 10, 'Survival'],
]
const paths = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  right: 'm9 5 7 7-7 7',
  left: 'm15 5-7 7 7 7',
  down: 'm5 9 7 7 7-7',
  tick: 'M4 12l5 5L20 6',
  x: 'M5 5l14 14M19 5 5 19',
  plus: 'M12 4v16M4 12h16',
  cross: 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 12h.1',
  flag: 'M5 22V3c6-4 8 4 15 0v11c-7 4-9-4-15 0',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-8z',
  bio: 'M9 2a5 5 0 1 0 6 0M3 12a5 5 0 1 1 6 9m6 0a5 5 0 1 1 6-9M12 11v2m-3 1L7 15m8-1 2 1',
  people:
    'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a3 3 0 0 1 0 6m1 4q4 1 4 6',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  pin: 'M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  crown: 'M3 6l5 4 4-7 4 7 5-4-2 11H5zM6 21h12',
  tune: 'M3 6h4m4 0h10M3 18h11m4 0h3M7 3v6h4V3zM14 15v6h4v-6z',
  undo: 'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  play: 'M6 3v18l14-9z',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
}
const ic = (k) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>'
const btn = (act, label, cl = '', on, aria = '') =>
  '<button type="button" data-act="' +
  act +
  '" class="' +
  cl +
  '" ' +
  (on == null ? '' : 'aria-pressed="' + on + '" ') +
  (aria ? 'aria-label="' + aria + '"' : '') +
  '>' +
  label +
  '</button>'
const img = (k, c = 'wall') =>
  '<img class="' +
  c +
  '" src="' +
  assetUrl('./lobby-' + (ids[k] ?? k) + (k === 'squad' ? '.webp' : '.jpg')) +
  '" alt="">'
const micro = (t) => '<span class="micro">' + t + '</span>',
  label = (t, h) => '<div>' + micro(t) + '<h3>' + h + '</h3></div>'

const levels = ['easy', 'normal', 'hard']
const regens = [0, 5, 10, 20, 30]
const types = ['elimination', 'gun', 'flag', 'infected']
const choice = (act, icon, name, sub, on) =>
  btn(
    act,
    ic(icon) +
      '<div><h3>' +
      name +
      '</h3><small>' +
      sub +
      '</small></div>' +
      ic(on ? 'tick' : 'right'),
    'choice',
    on,
  )
const chips = (label, values, cur, act) =>
  '<div class="field">' +
  micro(label) +
  '<div class="group">' +
  values.map((t, i) => btn(act + ':' + i, t, 'chip', i === cur)).join('') +
  '</div></div>'
const options = (rows) => '<div class="choices">' + rows.join('') + '</div>'
const hint = (t) => '<p class="hint">' + t + '</p>'
const done = () => btn('close', 'Done' + ic('tick'), 'btn primary')
const action = (act, text) => btn(act, text + ic('arrow'), 'btn primary')

export function playHub({ send, refresh, choose, settings, classic, online, local, solo }) {
  const game = $('play-hub'),
    dlg = $('play-panel'),
    sheet = $('play-sheet'),
    menu = $('menu')
  const narrow = matchMedia('(max-width:820px)')
  let s = {},
    room,
    me,
    slot,
    screen = '',
    arena = false,
    cursor = 0,
    editing = false,
    signature = '',
    error = '',
    focusBack = '',
    autoInvite = false,
    draft
  const createLabel = solo ? 'Set up match' : 'Create lobby'
  const host = () => !room || me === 0
  const team = () => s.mode === 0 || s.mode === 2
  const size = () => (team() ? s.cap / 2 + 'v' + s.cap / 2 : s.cap + ' players')
  const titles = () => (team() ? 'Team size' : 'Players')
  const mode = () => modes[s.mode][0]
  const seatName = (i) =>
    team() ? (i % 2 ? 'B' : 'A') + (Math.floor(i / 2) + 1) : String(i + 1).padStart(2, '0')
  const patch = (fields) => send({ type: 'lobby', epoch: room.epoch, ...fields })
  const humans = () =>
    room ? room.online.filter((v, i) => (v && !room.bots?.[i]) || room.reserved?.[i]).length : 1
  const bots = () => room?.bots?.filter(Boolean).length ?? 0
  // Keep native controls, their listeners and saved state when moving between screens.
  const port = (id) => '<span data-port="' + id + '"></span>'
  const mounts = new Map()
  function restore() {
    for (const [node, mark] of mounts) mark.replaceWith(node)
    mounts.clear()
  }
  function mount() {
    for (const p of game.querySelectorAll('[data-port]')) {
      const node = $(p.dataset.port)
      if (!node) continue
      const mark = document.createComment(node.id)
      node.replaceWith(mark)
      mounts.set(node, mark)
      p.replaceWith(node)
    }
  }
  function mini(i) {
    const id = ids[i]
    return btn(
      'preview:' + i,
      '<img class="wall" alt="" src="' +
        assetUrl('./arena-' + id + '.png') +
        '">' +
        maps[i] +
        (cursor === i ? ic('tick') : ''),
      'mini',
      cursor === i,
    )
  }
  function nav() {
    return (
      '<header class="top"><div class="logo"><i class="mark"></i><span>BREAKLINE</span></div>' +
      btn('home', 'Play', 'active', true) +
      port('customize') +
      port('open-emotes') +
      port('training') +
      port('challenge') +
      (solo
        ? ''
        : btn(
            'party',
            ic('people') + 'Party <b>' + humans() + '/' + s.cap + '</b>' + ic('plus'),
            'party',
          )) +
      '</header>'
    )
  }
  function config() {
    const pick = (act, lab, val, extra = '') =>
      host() ? btn(act, extra + label(lab, val) + ic('down')) : label(lab, val)
    const start =
      room && room.phase === 'warmup'
        ? '<div class="waiting">' +
          micro('Waiting for players') +
          '<h3>' +
          room.online.filter(Boolean).length +
          ' of ' +
          s.cap +
          ' connected</h3></div>'
        : port('action')
    return (
      '<div class="config">' +
      pick('maps', 'Arena', maps[s.map], img(s.map, 'previewMap')) +
      pick('size', titles(), size()) +
      (host()
        ? btn(
            'rules',
            '<span class="ruleIcon">' +
              ic('tune') +
              '</span>' +
              label('Match settings', 'Customize') +
              ic('down'),
          )
        : label('Host rules', team() ? 'First to ' + room.next.goal : mode())) +
      start +
      '</div>'
    )
  }
  function home() {
    return (
      '<section class="gallery"><div class="row spread"><h1>Choose a mode</h1>' +
      (room
        ? btn('back', ic('left') + 'Back to lobby', 'btn')
        : solo
          ? ''
          : btn('party', ic('people') + 'Add friends', 'btn')) +
      '</div><div class="posters">' +
      modes
        .map(([name, d, icon, pic, type], i) =>
          btn(
            'mode:' + i,
            img(pic) +
              ic(icon) +
              (s.mode === i ? '<span class="badge">' + ic('tick') + 'Selected</span>' : '') +
              '<div>' +
              micro(type) +
              '<h2>' +
              name +
              '</h2><small>' +
              d +
              '</small></div>',
            'poster',
            s.mode === i,
          ),
        )
        .join('') +
      '</div>' +
      (room ? '' : config()) +
      '</section>'
    )
  }
  function atlas() {
    const disallowed = s.mode === 2 && cursor !== 5
    const best = Number(
      document.querySelector('#maps [data-map="' + ids[cursor] + '"]').dataset.suggest,
    )
    const desc = disallowed
      ? 'This arena needs Elimination. Capture the Flag is available on Flare.'
      : s.mode === 2
        ? 'Capture the Flag · Tower to base'
        : team()
          ? 'Best for ' + best + 'v' + best + ' · Supports 1v1 through 4v4'
          : 'Supports 2–8 players'
    const first = Math.floor(cursor / 5) * 5
    let start = narrow.matches ? Math.min(12, Math.max(0, cursor - 1)) : first
    return (
      img(cursor) +
      '<div class="veil"></div>' +
      nav() +
      '<div class="backbar">' +
      btn('back', ic('left') + (room ? 'Back to lobby' : 'Back to modes'), 'textline') +
      micro(mode() + ' &nbsp; / &nbsp; ' + size()) +
      '</div>' +
      '<section class="arenaView"><div><span class="location micro">' +
      ic('pin') +
      ' Arena ' +
      String(cursor + 1).padStart(2, '0') +
      ' / 15 &nbsp; · &nbsp; ' +
      loc[cursor] +
      '</span><h1>' +
      maps[cursor] +
      '</h1><p>' +
      desc +
      '</p></div><div class="buttons">' +
      btn('all', ic('grid') + 'All arenas', 'btn') +
      action('choose', disallowed ? 'Use Elimination' : 'Select arena') +
      '</div></section>' +
      '<section class="strip">' +
      btn('prev', ic('left'), 'nudge', null, 'Previous arena') +
      [0, 1, 2, 3, 4].map((i) => mini((start + i) % 15)).join('') +
      btn('next', ic('right'), 'nudge', null, 'Next arena') +
      '</section>'
    )
  }
  function seat(i) {
    const x = room.online[i],
      ai = room.bots?.[i],
      held = room.reserved?.[i]
    const state = held
      ? 'Reconnecting'
      : !x
        ? solo
          ? 'Open'
          : 'Invite'
        : room.ready[i] && !ai
          ? 'Ready'
          : ai
            ? room.lobbyDifficulty
            : i === 0
              ? 'Host'
              : 'Guest'
    // Player labels are inserted as text nodes after the shell is mounted.
    return btn(
      'slot:' + i,
      '<span class="num">' +
        seatName(i) +
        '</span><b data-seat="' +
        i +
        '"></b><span class="end"><span class="tag">' +
        state +
        '</span>' +
        ic(x || held ? 'down' : 'plus') +
        '</span>',
      'seat' + (x || held ? '' : ' empty'),
    )
  }
  function lobby() {
    const group = (n) =>
      '<div class="side"><h3>' +
      ic('people') +
      ' &nbsp; ' +
      (n ? 'Bravo' : 'Alpha') +
      '</h3>' +
      room.online.map((_, i) => (i % 2 === n ? seat(i) : '')).join('') +
      '</div>'
    const slots = team()
      ? '<div class="teams">' + group(0) + group(1) + '</div>'
      : '<div class="slotgrid">' + room.online.map((_, i) => seat(i)).join('') + '</div>'
    return (
      img(s.map) +
      '<div class="veil"></div>' +
      nav() +
      '<section class="lobby"><div class="head"><div><div class="kicker micro ac">' +
      (solo ? 'Bot match' : 'Private lobby') +
      ' &nbsp; / &nbsp; ' +
      room.online.filter(Boolean).length +
      ' of ' +
      s.cap +
      ' seats filled</div><h1>' +
      mode() +
      '</h1></div><div class="tools">' +
      (host() ? btn('edit', ic('left') + 'Change mode', 'btn') : '') +
      (solo ? '' : btn('party', ic('people') + 'Invite friends', 'btn')) +
      '</div></div>' +
      slots +
      config() +
      (local
        ? hint(
            'Local game · This link works only on this computer. Use Play Online for friends on other networks.',
          )
        : '') +
      '</section>'
    )
  }
  function render() {
    restore()
    game.dataset.view = arena ? 'arena' : room && !editing ? 'room' : 'home'
    game.innerHTML =
      (arena ? atlas() : room && !editing ? lobby() : nav() + home()) +
      '<div class="hub-tools">' +
      (room ? port('leave') : port('practice')) +
      port('open-loadout') +
      (room && room.phase === 'warmup' ? port('action') : '') +
      (!room ? port('open-tour') : '') +
      port('match-name') +
      port('profile-open') +
      btn('options', ic('tune') + 'Settings') +
      '</div><div role="status" id="hub-notice"></div>'
    mount()
    if (!room) $('action').firstElementChild.textContent = createLabel
    for (const b of game.querySelectorAll('[data-seat]')) {
      const i = +b.dataset.seat
      b.textContent = room.bots?.[i]
        ? 'Bot ' + (i + 1)
        : i === me
          ? 'You'
          : room.online[i] || room.reserved?.[i]
            ? playerName(room, i)
            : 'Open slot'
    }
    $('hub-notice').textContent = error || s.notice
  }
  function invite() {
    return (
      '<p class="muted">' +
      (local
        ? 'This link works only on this computer. For remote friends use Play Online.'
        : online
          ? 'Share this private link with friends.'
          : 'Friends on this Wi-Fi can join with your private link.') +
      '</p><input id="hub-link" aria-label="Room invitation" readonly>' +
      btn('copy', 'Copy link', 'btn primary') +
      '<p class="hint" role="status" id="hub-copy-state"></p>'
    )
  }
  function panel(k, keep = false) {
    screen = k
    let t = '',
      h = ''
    const capOptions = team() ? [2, 4, 6, 8] : [2, 3, 4, 5, 6, 7, 8]
    if (k === 'size') {
      t = titles()
      h =
        chips(
          'Capacity',
          capOptions.map((n) => (team() ? n / 2 + 'v' + n / 2 : n)),
          capOptions.indexOf(s.cap),
          'cap',
        ) +
        hint('Your party has ' + humans() + ' of ' + s.cap + ' seats.') +
        done()
    }
    if (k === 'rules') {
      t = 'Match settings'
      if (!keep) draft = { ...s }
      h =
        (team()
          ? '<label class="winpick">First to<select aria-label="Round wins">' +
            Array.from(
              { length: 15 },
              (_, i) =>
                '<option value="' +
                (i + 1) +
                '" ' +
                (i + 1 === draft.goal ? 'selected' : '') +
                '>' +
                (i + 1) +
                ' wins</option>',
            ).join('') +
            '</select></label>' +
            chips('Grenades', ['Off', 'On'], +draft.grenades, 'grenades')
          : '') +
        (s.mode === 3
          ? ''
          : chips(
              'Health regeneration · HP per second',
              regens,
              regens.indexOf(draft.regen),
              'regen',
            )) +
        chips('Add bots automatically', ['Off', 'Fill open slots'], +draft.fill, 'fill') +
        hint(
          draft.fill
            ? 'Friends can take a bot’s seat when they join.'
            : 'Open seats stay empty. Choose an empty seat to add just one bot.',
        ) +
        (draft.fill || bots()
          ? chips('Bot difficulty', levels, levels.indexOf(draft.level), 'level')
          : '') +
        (room && team() ? btn('tool:dev', 'Advanced room rules' + ic('right'), 'btn') : '') +
        action('apply', 'Apply settings')
    }
    if (k === 'all') {
      t = 'All arenas'
      h =
        '<div class="tiles">' +
        maps.map((_, i) => mini(i)).join('') +
        '</div>' +
        hint('Pick a thumbnail to preview the full arena.')
    }
    if (k === 'party') {
      t = 'Play with friends'
      h = room
        ? invite() + done()
        : hint(
            'Create a private lobby for ' +
              mode() +
              ' on ' +
              maps[s.map] +
              '. Share its link with friends to fill the open seats.',
          ) +
          btn('size', titles() + ' · ' + size() + ic('down'), 'btn') +
          action('create', createLabel)
    }
    if (k === 'slot') {
      t =
        seatName(slot) +
        ' · ' +
        (room.bots?.[slot]
          ? 'Bot'
          : slot === me
            ? 'You'
            : room.reserved?.[slot]
              ? 'Reserved'
              : room.online[slot]
                ? 'Player'
                : 'Open slot')
      const list = []
      if (!solo && !room.reserved?.[slot] && (!room.online[slot] || room.bots?.[slot]))
        list.push(choice('party', 'people', 'Invite a friend', 'Share the private room link.'))
      if (host() && !room.reserved?.[slot] && slot !== 0) {
        if (!room.online[slot])
          list.push(choice('manual', 'plus', 'Add one bot', 'Fill just this seat.'))
        if (room.online[slot] && s.cap > 2)
          list.push(
            choice('move', 'arrow', 'Move player', 'Swap with a player or move to an open seat.'),
          )
        if (room.bots?.[slot])
          list.push(choice('remove', 'x', 'Remove bot', 'Leave this seat open.'))
      }
      if (slot === me)
        list.push(
          choice('tool:match-name', 'people', 'Match name', 'Choose how you appear to friends.'),
        )
      h = list.length
        ? options(list)
        : hint(
            room.reserved?.[slot]
              ? 'This seat is reserved while a player reconnects.'
              : 'The host can move guests between seats.',
          )
    }
    if (k === 'move') {
      t = 'Move player'
      h =
        options(
          room.online.flatMap((p, i) =>
            i === slot || i === 0 || room.reserved?.[i]
              ? []
              : [
                  choice(
                    'swap:' + i,
                    'arrow',
                    seatName(i) + ' · ' + (p ? (room.bots?.[i] ? 'Bot' : 'Player') : 'Open slot'),
                    p ? 'Swap positions' : 'Move here',
                  ),
                ],
          ),
        ) + hint('The host stays in the first seat.')
    }
    if (k === 'options') {
      t = 'Settings'
      h =
        options(
          ['keybinds', 'mouse', 'settings', 'watch', 'open-tour']
            .filter((id) => !$(id).hidden)
            .map((id) =>
              choice(
                'tool:' + id,
                'right',
                {
                  keybinds: 'Keybinds',
                  mouse: 'Sensitivity',
                  settings: 'Crosshair',
                  watch: 'Weapon preview',
                  'open-tour': 'Arena tour',
                }[id],
                '',
              ),
            ),
        ) +
        '<label>Sound volume <input id="hub-volume" type="range" min="0" max="100"></label>' +
        btn('audio', $('mute').getAttribute('aria-pressed') === 'true' ? 'Unmute' : 'Mute', 'btn') +
        btn('cursor', 'Free cursor · ' + ($('free-cursor').checked ? 'On' : 'Off'), 'btn') +
        btn('classic', 'More controls' + ic('right'), 'btn')
    }
    const y = keep ? dlg.scrollTop : 0
    dlg.className = k === 'all' ? 'wide' : ''
    sheet.innerHTML =
      '<div class="row spread"><h2 id="play-panel-title">' +
      t +
      '</h2>' +
      btn('close', ic('x'), 'close', null, 'Close') +
      '</div>' +
      h
    if ($('hub-link')) {
      $('hub-link').value = $('link').value
      $('hub-link').onclick = (e) => e.target.select()
    }
    if ($('hub-volume')) {
      const vol = $('volume'),
        control = $('hub-volume')
      control.min = vol.min
      control.max = vol.max
      control.step = vol.step
      control.value = vol.value
      control.oninput = () => {
        vol.value = control.value
        vol.dispatchEvent(new Event('input'))
      }
    }
    const goal = sheet.querySelector('.winpick select')
    if (goal) goal.onchange = () => (draft.goal = Number(goal.value))
    if (!dlg.open) dlg.showModal()
    dlg.scrollTop = y
  }
  function close() {
    if (dlg.open) dlg.close()
    screen = ''
  }
  function apply(change) {
    if (room) patch(change)
    else choose(change)
  }
  function go(act) {
    const [k, param] = act.split(':'),
      n = +param
    error = ''
    if (['size', 'rules', 'party', 'all', 'move', 'slot', 'options'].includes(k)) {
      if (k === 'slot') slot = n
      panel(k)
      return
    }
    if (k === 'copy') {
      const a = $('hub-link'),
        msg = $('hub-copy-state')
      const fallback = () => {
        a.focus()
        a.select()
        msg.textContent = document.execCommand?.('copy')
          ? 'Link copied ✓'
          : 'Link selected · Copy to share'
      }
      if (navigator.clipboard)
        navigator.clipboard
          .writeText(a.value)
          .then(() => (msg.textContent = 'Link copied ✓'), fallback)
      else fallback()
      return
    }
    if (k === 'audio' || k === 'cursor') {
      $(k === 'audio' ? 'mute' : 'free-cursor').click()
      panel('options', true)
      return
    }
    if (['grenades', 'fill', 'level', 'regen'].includes(k)) {
      draft[k] = k === 'level' ? levels[n] : k === 'regen' ? regens[n] : !!n
      panel('rules', true)
      return
    }
    close()
    if (k === 'classic') {
      classic()
      return
    }
    if (k === 'tool') {
      $(param).click()
      return
    }
    if (k === 'create') {
      autoInvite = true
      $('action').click()
      return
    }
    if (k === 'apply') {
      const { goal, regen, grenades, fill, level } = draft
      settings({ goal, regen, grenades })
      if (fill !== s.fill || level !== s.level)
        apply({ ...(fill !== s.fill ? { fillBots: fill } : {}), difficulty: level })
    }
    if (k === 'cap') {
      const cap = (team() ? [2, 4, 6, 8] : [2, 3, 4, 5, 6, 7, 8])[n]
      if (cap < humans()) error = 'That size is too small for this party.'
      else apply({ teamSize: cap / 2 })
    }
    if (k === 'remove') patch({ removeBot: slot })
    if (k === 'manual') patch({ bot: slot })
    if (k === 'swap') patch({ swap: [slot, n] })
    if (k === 'edit') editing = true
    if (k === 'home' || k === 'back') {
      editing = false
      arena = false
    }
    if (k === 'mode') {
      editing = false
      const mode = types[n]
      const map = mode === 'flag' ? 'flare' : ids[s.map]
      const teamSize = n === 0 || n === 2 ? Math.ceil(s.cap / 2) : s.cap / 2
      if (mode !== types[s.mode]) apply({ mode, map, teamSize })
    }
    if (k === 'maps') {
      arena = true
      cursor = s.map
    }
    if (k === 'preview') cursor = n
    if (k === 'next' || k === 'prev') cursor = (cursor + (k === 'prev' ? 14 : 1)) % 15
    if (k === 'choose') {
      arena = false
      if (cursor !== s.map)
        apply({
          map: ids[cursor],
          ...(s.mode === 2 && ids[cursor] !== 'flare' ? { mode: 'elimination' } : {}),
        })
    }
    signature = ''
    refresh()
    if (['maps', 'edit', 'home', 'choose', 'back'].includes(k)) game.scrollTop = 0
  }
  function run(a) {
    if (!dlg.open) focusBack = a
    go(a)
    if (game.hidden) return
    const parent = dlg.open ? sheet : game
    const find = (key) => parent.querySelector('[data-act="' + key + '"]')
    const target =
      find(a) ||
      find(focusBack) ||
      (dlg.open ? find('close') : arena ? find('choose') : find('party'))
    target?.focus({ preventScroll: true })
  }
  for (const target of [game, dlg])
    target.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]')
      if (b) run(b.dataset.act)
      else if (e.target === dlg) run('close')
    })
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault()
    run('close')
  })
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        game.hidden ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.querySelector('dialog[open]')
      )
        return
      if (arena && ['ArrowLeft', 'ArrowRight', 'Escape'].includes(e.key)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        run(e.key === 'Escape' ? 'back' : e.key === 'ArrowLeft' ? 'prev' : 'next')
      }
    },
    true,
  )
  narrow.addEventListener('change', () => {
    if (arena && !game.hidden) render()
  })
  function update(visible, state, seat, data) {
    if (!visible) {
      if (!game.hidden) {
        close()
        restore()
        game.hidden = true
        menu.classList.remove('with-hub')
        signature = ''
        editing = arena = false
      }
      return
    }
    room = state
    me = seat
    s = { ...data, map: ids.indexOf(data.map), mode: types.indexOf(data.mode) }
    const key = JSON.stringify([
      s,
      me,
      room?.phase,
      room?.online,
      room?.reserved,
      room?.ready,
      room?.bots,
      room?.names,
      room?.epoch,
      $('customize').hidden,
      $('action').disabled,
    ])
    game.hidden = false
    menu.classList.add('with-hub')
    if (signature !== key) {
      if (
        room &&
        signature &&
        screen &&
        screen !== 'party' &&
        screen !== 'options' &&
        screen !== 'all'
      )
        close()
      signature = key
      render()
    }
    if (!room) $('action').firstElementChild.textContent = createLabel
    if (room && autoInvite) {
      autoInvite = false
      panel('party')
    }
  }
  return {
    update,
    invite() {
      panel('party')
    },
    get browsing() {
      return arena
    },
    notify(reason) {
      error = reason
      if ($('hub-notice')) $('hub-notice').textContent = reason
    },
    maps() {
      arena = true
      cursor = s.map
      signature = ''
      refresh()
    },
  }
}
