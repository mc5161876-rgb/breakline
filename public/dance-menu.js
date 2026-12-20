import { keyboardCode, label } from './bindings.js'
import { emotePreferences } from './emote-preferences.js'
import { wheelEditor } from './emote-wheel.js'
import { outfits, rigIndex } from './wardrobe.js'
import { emotes, emoteList, griddy, isEmote } from './emotes.js'
import { rolePreview } from './role-preview.js'

const storeKey = 'breakline.emote.v1'
const stamp = (time) => Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0')
const two = (n) => String(n).padStart(String(emoteList.length).length, '0')

// Pair only simultaneous roles. Call-and-response cuts have their own
// timelines. The equipped role always remains on the left of the viewer.
const pairs = new Map()
for (const [i, d] of emoteList.entries()) {
  if (d.role !== 'partner') continue
  const lead = emoteList[i - 1]
  if (lead.role === 'partner' || !(d.at < lead.end)) continue
  pairs.set(lead, d)
  pairs.set(d, lead)
}

export function danceMenu({ view, costume, close, shortcut, controls, recovering }) {
  const prefs = emotePreferences(controls)
  const modal = document.getElementById('dance-room')
  const find = (id) => modal.querySelector('#dance-' + id)
  const stage = find('stage'),
    list = find('list'),
    seek = find('seek'),
    query = find('search')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const placeholder = query.placeholder
  query.title = placeholder
  let selected = griddy,
    current,
    tick,
    angle,
    playing,
    rate,
    activeMatch
  let dirty = true,
    drag,
    shown = [],
    area,
    paired = false
  const pair = find('pair')
  // Paused previews also need a new frame when a saved role downloads.
  const clothing = rolePreview(stage, () => {
    dirty = true
  })
  try {
    const id = localStorage.getItem(storeKey)
    if (isEmote(id)) selected = emotes[id]
  } catch {
    /* Session-only when storage is disabled. */
  }
  const equip = find('equip')
  const star = find('star')
  let lockerDraft
  const editWheel = find('wheel')
  const editor = wheelEditor(prefs, actions)
  editWheel.onclick = () => editor.open(current.id, selected.id)
  const bind = find('bind')
  const clear = find('clear')
  const status = find('status')
  const filters = ['all', 'favorites', 'keys']
  let mode = 'all'
  let listening = false
  const rows = emoteList.map((d) => {
    const group = document.createElement('div')
    const row = document.createElement('button')
    row.type = 'button'
    row.dataset.emote = d.id
    row.innerHTML = '<strong></strong><small></small>'
    row.firstElementChild.textContent = d.name
    row.onclick = () => pick(d)
    const toggle = document.createElement('label')
    toggle.innerHTML = '<input type="checkbox"><span aria-hidden="true"></span>'
    const check = toggle.firstElementChild
    check.setAttribute('aria-label', 'Favorite ' + d.name)
    check.onchange = () => favorite(d.id)
    group.append(toggle, row)
    list.append(group)
    return { group, row, check }
  })
  function favorite(id) {
    const added = prefs.toggleFavorite(id)
    if (modal.open) filter()
    return added
  }
  function prompt(message = 'Press a key') {
    const free = ['Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyY', 'KeyU', 'KeyO', 'KeyL']
      .filter((code) => !controls.action(code) && !prefs.emoteFor(code))
      .slice(0, 3)
    const hint = free.length ? ' · Try ' + free.map(label).join(', ') : ''
    return message + hint + ' · Esc to cancel'
  }
  function actions() {
    const id = current.id
    const slot = prefs.wheel.indexOf(id)
    editWheel.textContent = slot < 0 ? 'Edit wheel' : 'Wheel · ' + (slot + 1)
    editWheel.setAttribute(
      'aria-label',
      slot < 0 ? 'Edit wheel' : 'Edit wheel, pinned to slot ' + (slot + 1),
    )
    const code = prefs.assigned(id)
    const blocked = code && prefs.conflict(id, code)
    star.setAttribute('aria-pressed', String(prefs.isFavorite(id)))
    star.textContent = prefs.isFavorite(id) ? '★ Favorited' : '☆ Favorite'
    bind.textContent = listening
      ? 'Cancel'
      : code
        ? 'Key · ' + label(code) + (blocked ? ' !' : '')
        : 'Bind key'
    bind.setAttribute('aria-pressed', String(listening))
    clear.hidden = !code
    status.textContent = listening ? prompt() : blocked || (!prefs.saved ? 'This tab only' : '')
    const key = shortcut()
    find('hint').textContent = key === '—' ? '' : 'Tap ' + key + ' for equipped · Hold for wheel'
  }
  function filter() {
    const term = query.value.trim().toLowerCase()
    let bound = 0
    shown = emoteList.filter((d, i) => {
      const { group, row, check } = rows[i]
      const code = prefs.assigned(d.id)
      if (code) bound++
      check.checked = prefs.isFavorite(d.id)
      group.hidden =
        (mode === 'favorites' && !check.checked) ||
        (mode === 'keys' && !code) ||
        ![
          two(i + 1),
          d.name,
          d.at != null ? stamp(d.at) : '',
          ...(d.also ?? []).map(stamp),
          d.role === 'partner' ? 'partner' : '',
          pairs.has(d) ? 'pair' : '',
          d.group ? 'group' : 'solo',
        ]
          .join(' ')
          .toLowerCase()
          .includes(term)
      if (!group.hidden) {
        const source = d.at != null ? stamp(d.at) : 'Original'
        const key = code ? label(code) + (prefs.keyFor(d.id) ? '' : ' !') : ''
        row.setAttribute(
          'aria-label',
          [d.name, source, d === selected && 'Equipped', key && 'Key ' + key]
            .filter(Boolean)
            .join(', '),
        )
        row.lastElementChild.textContent = key
          ? (d === selected ? '✓ ' : '') + key
          : d === selected
            ? '✓ Equipped'
            : source
        row.lastElementChild.toggleAttribute('data-key', !!key)
      }
      return !group.hidden
    })
    for (const name of filters) find(name).setAttribute('aria-pressed', String(mode === name))
    find('favorites').textContent = 'Favorites ' + prefs.favorites.length
    find('keys').textContent = 'Keys ' + bound
    find('total').textContent = shown.length + ' / ' + emoteList.length
    find('empty').hidden = !!shown.length
    find('empty').textContent = term
      ? 'No moves found'
      : mode === 'favorites'
        ? 'Select the star on a move to add it to your favorites.'
        : 'Select a move and choose Bind key to play it with one press.'
    if (shown.length && !shown.includes(current)) pick(shown[0], true)
    else actions()
  }
  for (const name of filters)
    find(name).onclick = () => {
      mode = name
      filter()
      if (shown.length) rows[emoteList.indexOf(current)].row.scrollIntoView({ block: 'nearest' })
    }
  star.onclick = () => favorite(current.id)
  bind.onclick = () => {
    listening = !listening
    bind.focus()
    actions()
  }
  bind.onblur = () => {
    listening = false
    actions()
  }
  function assign(code) {
    const error = code !== null && prefs.conflict(current.id, code)
    if (error) {
      status.textContent = prompt(error)
      return
    }
    listening = false
    prefs.bind(current.id, code)
    filter()
    bind.focus()
  }
  clear.onclick = () => assign(null)
  function playback(value) {
    playing = value
    find('pause').textContent = playing ? 'Pause' : 'Play'
    dirty = true
  }
  function pairState(on) {
    const partner = pairs.get(current)
    paired = !!partner && on
    pair.hidden = !partner
    pair.textContent = paired ? 'Solo view' : 'Pair view'
    pair.title = paired ? 'Show only ' + current.name : 'Preview with ' + (partner?.name ?? '')
    pair.setAttribute('aria-pressed', String(paired))
    dirty = true
  }
  pair.onclick = () => pairState(!paired)
  function pick(d, scroll = false) {
    current = d
    pairState(paired)
    tick = reduce.matches ? Math.floor(d.ticks * 0.4) : 0
    playback(!reduce.matches)
    seek.max = d.ticks - 1
    find('title').textContent = d.name
    const source = d.at != null ? 'Film ' + stamp(d.at) : 'Original'
    find('meta').textContent = [
      source,
      (d.ticks / 60).toFixed(1) + ' s',
      d.role === 'partner' ? 'Partner' : d.group ? 'Group' : 'Solo',
    ].join('   /   ')
    equip.disabled = false
    equip.textContent = activeMatch ? 'Use now' : d === selected ? 'Keep equipped' : 'Equip emote'
    availability()
    find('equip-key').textContent = shortcut()
    actions()
    for (const [i, { row }] of rows.entries())
      row.setAttribute('aria-pressed', String(emoteList[i] === d))
    if (scroll) rows[emoteList.indexOf(current)].row.scrollIntoView({ block: 'nearest' })
  }
  function step(by) {
    if (!shown.length) return
    pick(shown[(shown.indexOf(current) + by + shown.length) % shown.length], true)
  }
  function dismiss() {
    if (!modal.open) return false
    drag = null
    listening = false
    editor.close()
    lockerDraft = null
    clothing.show(null)
    modal.close()
    return activeMatch
  }
  function leave(use) {
    if (!modal.open) return
    if (use) {
      selected = current
      try {
        localStorage.setItem(storeKey, selected.id)
      } catch {}
    }
    close(dismiss(), use)
  }
  find('back').onclick = () => leave(false)
  modal.oncancel = (e) => {
    e.preventDefault()
    leave(false)
  }
  // Opening the library sends a stop. Don't discard a quick selection
  // while the server is still putting the player's weapon back in hand.
  function availability() {
    if (!activeMatch) return
    const blocked = !!recovering?.()
    if (equip.disabled === blocked) return
    equip.disabled = blocked
    equip.textContent = blocked ? 'Recovering…' : 'Use now'
  }
  equip.onclick = () => leave(true)
  find('pause').onclick = () => playback(!playing)
  find('speed').onclick = (e) => {
    rate = rate === 1 ? 0.5 : 1
    e.currentTarget.textContent = rate + '×'
    e.currentTarget.setAttribute('aria-pressed', String(rate < 1))
  }
  find('prev').onclick = () => step(-1)
  find('next').onclick = () => step(1)
  find('angle').onclick = () => {
    angle = angle === 0 ? -Math.PI / 2 : 0
    dirty = true
  }
  stage.onpointerdown = (e) => {
    if (e.target !== stage) return
    stage.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, angle }
  }
  stage.onpointermove = (e) => {
    if (!drag) return
    angle = drag.angle + (e.clientX - drag.x) * 0.011
    dirty = true
  }
  stage.onlostpointercapture = () => (drag = null)
  seek.oninput = () => {
    tick = Number(seek.value)
    playback(false)
  }
  query.oninput = filter
  modal.onkeydown = (e) => {
    if (listening) {
      if (e.key === 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      const code = keyboardCode(e)
      if (code === 'Escape' || code === 'Enter') {
        listening = false
        actions()
      } else assign(code === 'Delete' || code === 'Backspace' ? null : code)
      return
    }
    if (e.target === query && e.key === 'Enter' && shown.length) {
      e.preventDefault()
      rows[emoteList.indexOf(current)].row.focus()
      return
    }
    if (e.target.matches('input')) return
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      step(['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1)
      if (shown.length) rows[emoteList.indexOf(current)].row.focus({ preventScroll: true })
    }
  }
  const measure = () => {
    area = stage.getBoundingClientRect()
    query.placeholder =
      query.clientWidth < 128 ? 'Search' : query.clientWidth < 212 ? 'Move or time' : placeholder
    dirty = true
  }
  new ResizeObserver(measure).observe(stage)
  new ResizeObserver(() => {
    if (modal.open && shown.includes(current))
      rows[emoteList.indexOf(current)].row.scrollIntoView({ block: 'nearest' })
  }).observe(list)
  return {
    dismiss,
    get active() {
      return modal.open
    },
    get selected() {
      return selected
    },
    get wheel() {
      return prefs.wheel
    },
    get favorites() {
      return prefs.favorites
    },
    isFavorite: prefs.isFavorite,
    toggleFavorite: favorite,
    keyFor: prefs.keyFor,
    emoteFor: prefs.emoteFor,
    open(active, id, draft) {
      if (!view || modal.open) return
      activeMatch = active
      query.value = ''
      angle = 0
      rate = 1
      find('speed').textContent = '1×'
      find('speed').setAttribute('aria-pressed', 'false')
      modal.showModal()
      lockerDraft = draft
      find('back').textContent = draft ? '← Locker' : '← Back'
      clothing.show(lockerDraft || costume())
      paired = false
      mode = 'all'
      current = isEmote(id) ? emotes[id] : selected
      filter()
      pick(current, true)
      rows[emoteList.indexOf(current)].row.focus({ preventScroll: true })
      measure()
    },
    render(dt) {
      if (!modal.open || document.hidden) return
      availability()
      if (!clothing.ready || (!dirty && !playing)) return
      if (playing) tick = (tick + dt * 60 * rate) % current.ticks
      dirty = false
      seek.value = tick
      find('time').textContent =
        (tick / 60).toFixed(1) + ' / ' + (current.ticks / 60).toFixed(1) + ' s'
      const wardrobe = lockerDraft || costume()
      const other = paired && pairs.get(current)
      const companion = other
        ? {
            id: other.id,
            angle,
            tick: Math.min(other.ticks - 1, Math.max(0, tick + (current.at - other.at) * 60)),
            wardrobe: outfits[rigIndex(wardrobe) ? 8 : 7].kit,
          }
        : null
      view.fittingRoom({
        area,
        wardrobe,
        routine: current,
        tick,
        angle,
        companion,
        tilt: -0.58,
        zoom: 1.08,
        time: (tick * 1000) / 60,
      })
    },
  }
}
