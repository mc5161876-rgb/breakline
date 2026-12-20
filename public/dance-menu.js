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

export function danceMenu({ view, costume, close, shortcut }) {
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
  const rows = emoteList.map((d, i) => {
    const row = document.createElement('button')
    row.type = 'button'
    row.dataset.emote = d.id
    row.innerHTML = '<span></span><strong></strong><small></small>'
    row.firstElementChild.textContent = two(i + 1)
    row.children[1].textContent = d.name
    row.setAttribute('aria-label', d.name + (d.at != null ? ', source ' + stamp(d.at) : ''))
    row.onclick = () => pick(d)
    list.append(row)
    return row
  })
  function filter() {
    const term = query.value.trim().toLowerCase()
    shown = emoteList.filter((d, i) => {
      const row = rows[i]
      row.hidden = ![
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
      return !row.hidden
    })
    find('total').textContent = shown.length + ' / ' + emoteList.length
    find('empty').hidden = !!shown.length
    if (shown.length && !shown.includes(current)) pick(shown[0], true)
  }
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
    find('equip').textContent = activeMatch
      ? 'Use now'
      : d === selected
        ? 'Keep equipped'
        : 'Equip emote'
    find('equip-key').textContent = shortcut()
    for (const [i, row] of rows.entries()) {
      const item = emoteList[i]
      row.setAttribute('aria-pressed', String(item === d))
      row.lastElementChild.textContent =
        item === selected ? '✓ Equipped' : item.at != null ? stamp(item.at) : 'Original'
    }
    if (scroll) rows[emoteList.indexOf(current)].scrollIntoView({ block: 'nearest' })
  }
  function step(by) {
    if (!shown.length) return
    pick(shown[(shown.indexOf(current) + by + shown.length) % shown.length], true)
  }
  function dismiss() {
    if (!modal.open) return false
    drag = null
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
  find('equip').onclick = () => leave(true)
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
    if (e.target === query && e.key === 'Enter' && shown.length) {
      e.preventDefault()
      rows[emoteList.indexOf(current)].focus()
      return
    }
    if (e.target.matches('input')) return
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      step(['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1)
      if (shown.length) rows[emoteList.indexOf(current)].focus({ preventScroll: true })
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
      rows[emoteList.indexOf(current)].scrollIntoView({ block: 'nearest' })
  }).observe(list)
  return {
    dismiss,
    get active() {
      return modal.open
    },
    get selected() {
      return selected
    },
    open(active) {
      if (!view || modal.open) return
      activeMatch = active
      query.value = ''
      angle = 0
      rate = 1
      find('speed').textContent = '1×'
      find('speed').setAttribute('aria-pressed', 'false')
      modal.showModal()
      clothing.show(costume())
      paired = false
      current = selected
      filter()
      pick(selected, true)
      rows[emoteList.indexOf(current)].focus({ preventScroll: true })
      measure()
    },
    render(dt) {
      if (!modal.open || document.hidden || !clothing.ready || (!dirty && !playing)) return
      if (playing) tick = (tick + dt * 60 * rate) % current.ticks
      dirty = false
      seek.value = tick
      find('time').textContent =
        (tick / 60).toFixed(1) + ' / ' + (current.ticks / 60).toFixed(1) + ' s'
      const wardrobe = costume()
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
