import { emoteList, emotes } from './emotes.js'
import { label } from './bindings.js'

const full = Math.PI * 2
const slots = 8
const indexes = new Map(emoteList.map(({ id }, i) => [id, i]))
const starters = [
  'Star Jump',
  'Double Biceps',
  'Knee Slide',
  'Diagonal Dab',
  'Kick to Balance',
  'High Hand Windmill',
  'Boxer Bounce',
  'Griddy',
]

export function wheelPages(selected, favorites, pins = []) {
  // Keep starred directions stable when changing the tap shortcut. Never
  // leave a new player with an empty wheel, even with just one favorite.
  const quick = [
    ...new Set([
      ...favorites,
      selected,
      ...starters.map((name) => emoteList.find((d) => d.name === name).id),
    ]),
  ]
  const free = quick.filter((id) => !pins.includes(id))
  const ids = Array.from({ length: slots }, (_, i) => pins[i] || free.shift())
  const pages = [{ name: 'Quick picks', ids }]
  const overflow = favorites.filter((id) => !ids.includes(id))
  for (let i = 0; i < overflow.length; i += slots)
    pages.push({ name: 'Favorites', ids: overflow.slice(i, i + slots) })
  for (let i = 0; i < emoteList.length; i += slots)
    pages.push({ name: 'All emotes', ids: emoteList.slice(i, i + slots).map((d) => d.id) })
  return pages
}
export function sector(x, y, dead) {
  if (Math.hypot(x, y) < dead) return -1
  return (Math.round((Math.atan2(x, -y) * slots) / full) + slots) % slots
}

const ringMarkup = `
    <div class="ew-ring">
      <svg viewBox="-100 -100 200 200" aria-hidden="true"></svg>
      <div class="ew-hub" aria-live="polite"><small></small><strong></strong><span></span></div>
    </div>
`
function makeRing(ring) {
  const svg = ring.querySelector('svg')
  return Array.from({ length: slots }, (_, i) => {
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('transform', 'rotate(' + i * 45 + ')')
    path.setAttribute(
      'd',
      'M -36.65 -90.9 A 98 98 0 0 1 36.65 -90.9 L 15.55 -40.1 A 43 43 0 0 0 -15.55 -40.1 Z',
    )
    svg.append(path)
    const button = document.createElement('button')
    button.dataset.slot = i
    button.innerHTML = '<i></i><span></span><b></b>'
    const a = (i * full) / slots
    button.style.left = 50 + Math.sin(a) * 35.2 + '%'
    button.style.top = 50 - Math.cos(a) * 35.2 + '%'
    const number = button.querySelector('span')
    number.style.setProperty('--nx', 50 + Math.sin(a - 0.17) * 46 + '%')
    number.style.setProperty('--ny', 50 - Math.cos(a - 0.17) * 48 + '%')
    ring.append(button)
    return { path, button }
  })
}

function setMoveIcon(button, id, i) {
  const n = indexes.get(id)
  button.setAttribute('aria-label', i + 1 + '. ' + emotes[id].name)
  button.querySelector('i').style.backgroundPosition =
    ((n % 12) * 100) / 11 + '% ' + (Math.floor(n / 12) * 100) / 11 + '%'
}

export function wheelEditor(prefs, changed) {
  const editor = document.createElement('dialog')
  editor.id = 'wheel-editor'
  editor.setAttribute('aria-labelledby', 'wheel-heading')
  editor.innerHTML = `${ringMarkup}
    <section>
      <small id="wheel-heading">Emote wheel</small>
      <h2></h2>
      <p>Choose a slot or press 1–8. Pinned moves stay in place when you change favorites.</p>
      <div role="status"></div>
      <button id="wheel-pin"></button>
      <button id="wheel-unpin">Unpin slot</button>
      <button id="wheel-back">Back to emotes</button>
    </section>`
  document.body.append(editor)
  const find = (selector) => editor.querySelector(selector)
  const choices = makeRing(find('.ew-ring'))
  const apply = find('#wheel-pin'),
    unpin = find('#wheel-unpin')
  let move, slot
  function select(i) {
    slot = i
    const pins = prefs.wheel
    const ids = wheelPages(move.equipped, prefs.favorites, pins)[0].ids
    const current = emotes[ids[i]].name
    const same = pins[i] === move.id
    const swap = pins[i] && pins.includes(move.id)
    for (const [index, { button, path }] of choices.entries()) {
      const id = ids[index]
      setMoveIcon(button, id, index)
      button.querySelector('span').textContent = index + 1
      button.querySelector('b').textContent = pins[index] ? 'Pinned' : ''
      button.setAttribute('aria-pressed', String(i === index))
      path.classList.toggle('picked', i === index)
    }
    find('.ew-hub small').textContent = 'Slot ' + (i + 1)
    find('.ew-hub strong').textContent = current
    find('.ew-hub span').textContent = pins[i] ? 'Pinned' : 'Automatic'
    find('[role=status]').textContent = same
      ? 'Already pinned here'
      : (swap ? 'Swap with ' : 'In this slot · ') + current
    apply.textContent = same
      ? 'Pinned to slot ' + (i + 1)
      : (swap ? 'Swap with slot ' : 'Pin to slot ') + (i + 1)
    apply.disabled = same
    unpin.hidden = !pins[i]
    unpin.textContent = 'Unpin slot ' + (i + 1)
  }
  function save(id) {
    prefs.setSlot(slot, id)
    changed()
    editor.close()
  }
  for (const [i, { button, path }] of choices.entries()) {
    button.onclick = path.onclick = () => {
      select(i)
      button.focus({ preventScroll: true })
    }
  }
  apply.onclick = () => save(move.id)
  unpin.onclick = () => save(null)
  find('#wheel-back').onclick = () => editor.close()
  editor.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (/^[1-8]$/.test(e.key)) {
      e.preventDefault()
      select(Number(e.key) - 1)
      if (!apply.disabled) apply.focus()
      else choices[slot].button.focus()
    }
  }
  return {
    close: () => editor.close(),
    open(id, equipped) {
      move = { id, equipped }
      find('h2').textContent = emotes[id].name
      let target = prefs.wheel.indexOf(id)
      if (target < 0) target = wheelPages(equipped, prefs.favorites, prefs.wheel)[0].ids.indexOf(id)
      if (target < 0) target = prefs.wheel.indexOf(null)
      select(Math.max(0, target))
      editor.showModal()
      choices[slot].button.focus()
    },
  }
}

export function emoteWheel({ dances, play, library, hint }) {
  const root = document.createElement('section')
  root.id = 'emote-wheel'
  root.hidden = true
  root.setAttribute('aria-label', 'Emote wheel')
  root.innerHTML = `
    <header>
      <button data-by="-1" aria-label="Previous page">‹</button>
      <div><b></b><span></span></div>
      <button data-by="1" aria-label="Next page">›</button>
    </header>
    ${ringMarkup}
    <footer><button data-action="library"></button><span>Scroll to browse</span><button data-action="cancel">Cancel</button></footer>`
  document.body.append(root)
  const find = (s) => root.querySelector(s)
  const ring = find('.ew-ring')
  const choices = makeRing(ring)
  let trigger, pages, page, index, x, y, timer, lastScroll, edited
  const selected = () => pages[page].ids[index]
  function highlight(i) {
    index = i
    const id = selected()
    const key = id && dances.keyFor(id)
    for (const [n, { path, button }] of choices.entries()) {
      const on = !!id && n === i
      path.classList.toggle('picked', on)
      button.setAttribute('aria-pressed', String(on))
    }
    find('small').textContent = id
      ? dances.isFavorite(id)
        ? '★ Favorite'
        : key
          ? 'Key ' + label(key)
          : 'Slot ' + (index + 1)
      : 'Emotes'
    find('strong').textContent = id
      ? emotes[id].name
      : trigger === 'Touch:emote'
        ? 'Tap a move'
        : 'Aim to pick'
    find('.ew-hub span').textContent = id
      ? edited
        ? 'Release to close'
        : 'Release ' + label(trigger)
      : trigger === 'Touch:emote'
        ? ''
        : 'Center cancels'
  }
  function show() {
    clearTimeout(timer)
    root.hidden = false
    const { name, ids } = pages[page]
    find('header b').textContent = name
    find('header span').textContent = page + 1 + ' / ' + pages.length
    choices.forEach(({ button, path }, i) => {
      const id = ids[i]
      button.hidden = !id
      path.classList.toggle('empty', !id)
      if (!id) return
      const key = dances.keyFor(id)
      setMoveIcon(button, id, i)
      button.querySelector('span').textContent =
        trigger === 'Touch:emote' ? emotes[id].name : String(i + 1)
      button.querySelector('b').textContent = [
        dances.isFavorite(id) ? '★' : '',
        key ? label(key) : '',
      ]
        .filter(Boolean)
        .join(' ')
    })
    highlight(index)
  }
  function close() {
    trigger = null
    clearTimeout(timer)
    root.hidden = true
  }
  function choose(id) {
    close()
    if (id) play(id)
  }
  function browse(by) {
    page = (page + by + pages.length) % pages.length
    edited = false
    show()
  }
  function star() {
    if (!selected()) return
    dances.toggleFavorite(selected())
    edited = true
    show()
  }
  function point(e) {
    if (document.pointerLockElement) {
      x += e.movementX
      y += e.movementY
      const scale = Math.max(1, Math.hypot(x, y) / 90)
      x /= scale
      y /= scale
      if (root.hidden && Math.hypot(x, y) < 14) return
      if (root.hidden) show()
    } else {
      if (root.hidden) show()
      const rect = ring.getBoundingClientRect()
      x = e.clientX - rect.left - rect.width / 2
      y = e.clientY - rect.top - rect.height / 2
    }
    let i = sector(x, y, document.pointerLockElement ? 14 : ring.offsetWidth * 0.21)
    if (!document.pointerLockElement && e.target.closest?.('header,footer')) i = -1
    if (i !== index) {
      edited = false
      highlight(i)
    }
  }
  root.oncontextmenu = (e) => e.preventDefault()
  // The touch which opened the wheel can synthesize a click over a new
  // wedge. Accept taps that began on this overlay and keyboard activation.
  let tapped = false
  root.onpointerdown = () => {
    tapped = true
  }
  root.onclick = (e) => {
    if (trigger === 'Touch:emote' && e.detail && !tapped) return
    tapped = false
    const target = e.target.closest('button')
    if (target?.dataset.by) return browse(Number(target.dataset.by))
    if (target?.dataset.action === 'library') {
      const id = selected()
      close()
      library(id)
    } else if (target?.dataset.slot) choose(pages[page].ids[Number(target.dataset.slot)])
    else if (e.target.closest('.ew-ring')) {
      point(e)
      choose(selected())
    } else close()
  }
  return {
    get active() {
      return !!trigger
    },
    open(code) {
      tapped = false
      trigger = code
      pages = wheelPages(dances.selected.id, dances.favorites, dances.wheel)
      page = x = y = 0
      index = -1
      lastScroll = -Infinity
      edited = false
      const mobile = code === 'Touch:emote'
      root.toggleAttribute('data-pad-wheel', mobile)
      find('[data-action=library]').textContent = mobile
        ? 'Library'
        : hint('emoteMenu') + ' Library'
      find('footer span').textContent = mobile
        ? 'Tap to play'
        : 'Scroll pages   ·   F favorite   ·   1–8 play'
      if (mobile) show()
      else timer = setTimeout(show, 165)
    },
    close,
    release(code) {
      if (!trigger || trigger !== code || code === 'Touch:emote') return
      choose(root.hidden ? dances.selected.id : !edited && selected())
    },
    move: point,
    down(e) {
      if (document.pointerLockElement) {
        if (e.button === 2) star()
        else if (e.button === 0) choose(selected())
        else close()
      }
    },
    scroll(e) {
      if (e.timeStamp - lastScroll > 125) browse(Math.sign(e.deltaY))
      lastScroll = e.timeStamp
    },
    key(code, action) {
      if (code === trigger) return
      if (action === 'emoteMenu') {
        const id = selected()
        close()
        library(id)
      } else if (code === 'KeyF') star()
      else if (code === 'PageDown' || code === 'PageUp') browse(code === 'PageDown' ? 1 : -1)
      else if (/^Arrow/.test(code)) {
        if (root.hidden) show()
        const count = pages[page].ids.length
        const by = ['ArrowLeft', 'ArrowUp'].includes(code) ? -1 : 1
        edited = false
        highlight(index < 0 ? 0 : (index + by + count) % count)
      } else if (/^(Digit|Numpad)[1-8]$/.test(code))
        choose(pages[page].ids[Number(code.at(-1)) - 1])
      else if (code === 'Enter') choose(selected())
      else close()
    },
  }
}
