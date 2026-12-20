// This value is deliberately independent of profile data, authentication,
// invitations, URLs and synced preferences. Only the match-name form sets it.
const storageKey = 'breakline.matchName.v1'
const invalid = /[^A-Za-z0-9 _-]/
const reserved = /^(?:godbot|(?:player|sentry|alpha|bravo)[0-9]+)$/i
export function cleanPlayerName(raw) {
  if (typeof raw !== 'string' || raw.length > 16 || invalid.test(raw)) return null
  const name = raw.trim().replace(/ +/g, ' ')
  if (!/[A-Za-z0-9]/.test(name) || reserved.test(name.replace(/[ _-]/g, ''))) return null
  return name
}

export function playerName(s, i) {
  if (s?.challenge && i === 1) return 'God Bot'
  if (s?.hunt && i % 2 === 1) return 'Sentry ' + (i + 1) / 2
  const names = Array.isArray(s?.names) ? s.names : []
  const name = cleanPlayerName(names[i])
  if (!name) return 'Player ' + (i + 1)
  const duplicate = names.some(
    (n, j) => i !== j && cleanPlayerName(n)?.toLowerCase() === name.toLowerCase(),
  )
  return duplicate ? name + ' · ' + (i + 1) : name
}

export function canSetName(phase) {
  return ['warmup', 'ready', 'paused', 'match'].includes(phase)
}

export function installPlayerNames(send) {
  let chosen = null
  let persistent = true
  try {
    chosen = cleanPlayerName(localStorage.getItem(storageKey))
  } catch {
    persistent = false
  }
  const css = document.createElement('link')
  css.rel = 'stylesheet'
  css.href = new URL('./player-names.css', import.meta.url).href
  document.head.append(css)

  // Only literal markup is inserted. Even locally stored names go through
  // validation, then textContent and input.value.
  const open = document.createElement('button')
  open.type = 'button'
  open.id = 'match-name'
  open.setAttribute('aria-haspopup', 'dialog')
  open.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d="M3 16.5 16.5 3a2.1 2.1 0 0 1 3 0L21 4.5a2.1 2.1 0 0 1 0 3L7.5 21H3zM14 5.5l4.5 4.5M12 21h10"/>
    </svg>
    <span></span><b>Name</b>`
  document.querySelector('#menu .tools').prepend(open)
  const dialog = document.createElement('dialog')
  dialog.id = 'match-name-dialog'
  dialog.setAttribute('aria-labelledby', 'match-name-title')
  dialog.innerHTML = `
    <form method="dialog" autocomplete="off">
      <header>
        <h2 id="match-name-title">Match name</h2>
        <button type="button" aria-label="Close match name" data-close>×</button>
      </header>
      <p>Other players can see this name in match highlights. <span data-retention></span></p>
      <label for="match-name-input">Public display name</label>
      <input id="match-name-input" type="text" placeholder="Guest" maxlength="16" autocomplete="off"
        autocapitalize="none" autocorrect="off" spellcheck="false" aria-describedby="match-name-hint match-name-issue" />
      <small id="match-name-hint">Up to 16 characters. Use A–Z, numbers, spaces, hyphens or underscores.</small>
      <div id="match-name-issue" role="alert"></div>
      <footer>
        <button type="button" data-guest>Use guest</button>
        <button type="submit">Save name</button>
      </footer>
    </form>`
  document.body.append(dialog)
  const input = dialog.querySelector('input')
  const guest = dialog.querySelector('[data-guest]')
  const issue = dialog.querySelector('[role=alert]')
  let seat, epoch, pending
  function label() {
    dialog.querySelector('[data-retention]').textContent = persistent
      ? 'This browser remembers it until you choose Use guest.'
      : 'Storage is blocked. Your choice applies to this tab only.'
    open.querySelector('span').textContent = chosen || 'Match name'
    open.title = chosen ? 'Edit match name · ' + chosen : 'Choose a match name'
    open.setAttribute('aria-label', open.title)
  }
  function push() {
    if (seat === undefined) return
    pending = chosen
    send({ type: 'playerName', name: chosen ?? '' })
  }
  function save(name) {
    chosen = name
    try {
      if (chosen) localStorage.setItem(storageKey, chosen)
      else localStorage.removeItem(storageKey)
    } catch {
      persistent = false
    }
    push()
    label()
    dialog.close()
  }
  open.onclick = () => {
    input.value = chosen ?? ''
    guest.disabled = !chosen
    issue.textContent = ''
    input.removeAttribute('aria-invalid')
    dialog.showModal()
    input.select()
  }
  dialog.querySelector('[data-close]').onclick = () => dialog.close()
  guest.onclick = () => save(null)
  dialog.querySelector('form').onsubmit = (event) => {
    event.preventDefault()
    if (!input.value.trim()) return save(null)
    const name = cleanPlayerName(input.value)
    if (name) return save(name)
    if (invalid.test(input.value)) issue.textContent = 'Remove special characters to continue.'
    else if (!/[A-Za-z0-9]/.test(input.value)) issue.textContent = 'Include a letter or number.'
    else issue.textContent = 'Player and bot labels are reserved.'
    input.setAttribute('aria-invalid', 'true')
    input.focus()
  }
  label()
  return {
    update(s, i) {
      const editable = canSetName(s.phase)
      open.toggleAttribute('hidden', !editable)
      if (!editable && dialog.open) dialog.close()
      if (epoch !== s.epoch || seat !== i) pending = undefined
      seat = i
      epoch = s.epoch
      if (!editable || !Array.isArray(s.names)) return
      // Sync before the solo ready vote. Do not send a default identity
      // or repeat the same edit on each snapshot awaiting acknowledgement.
      if (s.names[i] === chosen) pending = undefined
      else if (pending !== chosen) push()
    },
  }
}
