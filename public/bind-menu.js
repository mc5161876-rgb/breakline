import { groups, names, label, supported, keyboardCode, mouseCode, wheelCode } from './bindings.js'

export function bindMenu(controls, changed) {
  const panel = document.getElementById('bind-panel')
  const capture = document.getElementById('bind-capture')
  const find = (selector) => panel.querySelector(selector)
  const get = (selector) => capture.querySelector(selector)
  const rows = find('.bind-list')
  const status = find('[data-bind-save]')
  const undo = find('[data-undo]')
  const accept = get('[data-accept]')
  const prompt = get('[data-prompt]')
  let editing, conflict
  let current = 'Actions'
  const tabs = Object.keys(groups).map((group) => {
    const button = document.createElement('button')
    button.textContent = group
    find('.bind-tabs').append(button)
    button.onclick = () => {
      current = group
      render()
      rows.scrollTop = 0
    }
    return button
  })

  function render() {
    for (const button of tabs) button.setAttribute('aria-pressed', button.textContent === current)
    rows.replaceChildren()
    for (const [id, name] of groups[current]) {
      const row = document.createElement('div')
      const title = document.createElement('span')
      title.textContent = name
      row.append(title)
      controls.slots(id).forEach((code, slot) => {
        const button = document.createElement('button')
        button.dataset.bind = id
        button.dataset.bindSlot = slot
        button.textContent = label(code)
        button.setAttribute(
          'aria-label',
          name + ', ' + (slot ? 'alternate' : 'primary') + ', ' + (code ? label(code) : 'unbound'),
        )
        button.onclick = () => listen(id, slot, code)
        row.append(button)
      })
      rows.append(row)
    }
    undo.disabled = !controls.canUndo
  }

  function refresh(saved, message) {
    render()
    changed()
    status.textContent = message + (saved ? ' · Saved locally' : ' · This tab only')
  }
  function listen(id, slot, code) {
    editing = { id, slot, code }
    conflict = null
    get('h2').textContent = names[id]
    get('[data-channel]').textContent = slot ? 'Alternate binding' : 'Primary binding'
    get('[data-clear]').disabled = !code
    accept.hidden = true
    prompt.textContent = 'Press a key, click a mouse button or scroll the wheel.'
    capture.showModal()
    get('h2').focus()
  }
  function finish(code) {
    const { id, slot } = editing
    capture.close()
    if (editing.code !== code)
      refresh(
        controls.assign(id, slot, code),
        names[id] + (code ? ' · ' + label(code) : ' cleared'),
      )
    find('[data-bind="' + id + '"][data-bind-slot="' + slot + '"]').focus({ preventScroll: true })
  }
  function choose(code) {
    if (!supported(code)) {
      prompt.textContent = 'That key is reserved or unavailable. Try another key or mouse button.'
      return
    }
    const owner = controls.owner(code)
    if (!owner || owner.id === editing.id) return finish(code)
    conflict = code
    const was = editing.code
    const remaining = controls.slots(owner.id)[1 - owner.slot]
    prompt.textContent =
      label(code) +
      ' is assigned to ' +
      names[owner.id] +
      '. ' +
      (was
        ? 'Swap it with ' + label(was) + '?'
        : remaining
          ? 'Move it here and keep ' + label(remaining) + ' there?'
          : 'Moving it here will leave that action unbound.')
    accept.textContent = was ? 'Swap' : 'Move here'
    accept.hidden = false
    accept.focus()
  }
  capture.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Enter' && e.target.closest('button')) return
    e.preventDefault()
    e.stopPropagation()
    if (e.repeat) return
    const code = keyboardCode(e)
    if (code === 'Backspace' || code === 'Delete') return finish(null)
    conflict = null
    accept.hidden = true
    choose(code)
  })
  capture.addEventListener('mousedown', (e) => {
    if (e.button === 0 && e.target.closest('button')) return
    e.preventDefault()
    e.stopPropagation()
    choose(mouseCode(e))
  })
  capture.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.deltaY && !e.ctrlKey && !conflict) choose(wheelCode(e))
    },
    { passive: false },
  )
  capture.oncontextmenu = (e) => e.preventDefault()
  capture.onauxclick = (e) => e.preventDefault()
  get('[data-cancel]').onclick = () => capture.close()
  get('[data-clear]').onclick = () => finish(null)
  accept.onclick = () => finish(conflict)

  undo.onclick = () => refresh(controls.undo(), 'Change undone')
  find('[data-defaults]').onclick = () => refresh(controls.reset(), 'Defaults restored')
  function close() {
    panel.close()
    // Restore keyboard input before the next frame, including a quick Esc, Enter.
    if (panel.contains(document.activeElement)) document.activeElement.blur()
  }
  for (const button of panel.querySelectorAll('[data-close]')) button.onclick = close
  panel.addEventListener('cancel', (event) => {
    event.preventDefault()
    close()
  })
  return () => {
    render()
    status.textContent = 'Changes save in this browser'
    panel.showModal()
    tabs.find((button) => button.textContent === current).focus({ preventScroll: true })
  }
}
