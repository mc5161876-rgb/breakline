// Only static markup is inserted as HTML. Account data is always text.
const badges = [
  ['Fox', 'M3 3l6 4h6l6-4-2 12-7 6-7-6zm3 6 2 5 3 1-2-5zm12 0-3 1-2 5 3-1z'],
  ['Summit', 'M1 19 9 5l3 5 3-5 8 14zm5-3h7l-4-6zm8-3 2 3h2l-3-6z'],
  ['Bolt', 'M11 2h9l-7 8h6L6 23l4-10H4z'],
  ['Rook', 'M4 3h4v4h2V3h4v4h2V3h4v7l-3 2v5H7v-5l-3-2zm1 16h14v3H5z'],
  [
    'Orbit',
    'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zm0 4a5 5 0 1 0 0 10 5 5 0 1 0 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4z',
  ],
  ['Wings', 'M1 4l11 5 11-5-3 6-8 4-8-4zm4 9 7 4 7-4-2 5-5 3-5-3z'],
]
function icon(i) {
  const shape = badges[i]?.[1] ?? 'M12 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8zM4 21a8 8 0 1 1 16 0z'
  return `<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="${shape}"/></svg>`
}

export function mountProfile(api) {
  if (document.getElementById('profile-panel')) return
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = new URL('./profile.css', import.meta.url).href
  document.head.append(style)
  const open = document.createElement('button')
  open.id = 'profile-open'
  open.type = 'button'
  open.setAttribute('aria-haspopup', 'dialog')
  document.querySelector('#menu nav').append(open)
  const panel = document.createElement('dialog')
  panel.id = 'profile-panel'
  panel.setAttribute('aria-labelledby', 'profile-title')
  panel.innerHTML = `
    <header>
      <div><small>Breakline</small><h2 id="profile-title">Player profile</h2></div>
      <button type="button" data-close aria-label="Close profile">×</button>
    </header>
    <div data-tabs>
      <button type="button" data-login>Sign in</button>
      <button type="button" data-signup>Create profile</button>
    </div>
    <p data-profile-hint></p>
    <form method="dialog">
      <fieldset data-fields>
        <div data-identity>
          <label>Display name
            <input name="nickname" required autocomplete="nickname" minlength="2" maxlength="20" pattern="[a-zA-Z0-9 _\\-]{2,20}" title="Use 2–20 letters, numbers, spaces, underscores or hyphens." />
          </label>
          <fieldset data-badges><legend>Avatar</legend>
            <div>${badges.map(([name], i) => `<label title="${name}"><input type="radio" name="avatar" value="${i}" aria-label="${name}" ${i === 0 ? 'checked' : ''} />${icon(i)}</label>`).join('')}</div>
          </fieldset>
        </div>
        <div data-credentials>
          <label>Username<input name="username" placeholder="3–20 letters, digits or _" minlength="3" maxlength="20" autocapitalize="none" spellcheck="false" pattern="[a-zA-Z0-9_]{3,20}" title="Use 3–20 letters, digits or underscores." required autocomplete="username" /></label>
          <label>Password<input name="password" maxlength="72" required type="password" /></label>
        </div>
        <button type="submit" data-submit></button>
      </fieldset>
    </form>
    <div data-status role="status"></div>
    <button type="button" data-retry>Retry</button>
    <button type="button" data-secondary></button>
  `
  document.body.append(panel)
  const el = (key) => panel.querySelector('[data-' + key + ']')
  const form = panel.querySelector('form')
  const { nickname, username, password, avatar } = form.elements
  let state,
    signup = false,
    pending = false,
    error = ''
  function render() {
    const { user, busy, available, status } = state
    const waiting = busy || pending
    const editing = !!user || signup
    el('tabs').hidden = !!user || !available
    for (const tab of ['signup', 'login']) {
      el(tab).setAttribute('aria-pressed', String(signup === (tab === 'signup')))
      el(tab).disabled = waiting
    }
    form.hidden = !available
    el('fields').disabled = waiting || !available
    el('identity').hidden = nickname.disabled = !editing
    el('credentials').hidden = username.disabled = password.disabled = !!user
    nickname.required = !!user
    nickname.placeholder = signup ? 'Defaults to your username' : ''
    password.autocomplete = signup ? 'new-password' : 'current-password'
    password.minLength = signup ? 10 : 1
    password.placeholder = signup ? 'At least 10 characters' : ''
    el('profile-hint').textContent = user
      ? '@' + user.username + ' · Signing out restores your guest settings.'
      : !available
        ? 'Guest play is still available. Your settings stay in this browser.'
        : signup
          ? 'Start with your guest settings. Save your login somewhere safe. There’s no password recovery.'
          : 'Sign in to load your saved settings. You can always play as a guest.'
    el('submit').textContent = waiting
      ? 'Please wait…'
      : user
        ? 'Save profile'
        : signup
          ? 'Create profile'
          : 'Sign in'
    el('secondary').textContent = user ? 'Sign out' : 'Continue as guest'
    el('secondary').disabled = !!user && waiting
    el('status').textContent =
      error || status || (!available ? 'Profiles are unavailable right now.' : '')
    el('retry').hidden = available && !/retry/i.test(status || '')
    el('retry').disabled = waiting
  }
  function reset() {
    signup = false
    error = ''
    form.reset()
    nickname.value = state.user?.name ?? ''
    avatar.value = String(state.user?.avatar ?? 0)
    render()
  }
  api.subscribe((next) => {
    const changed = next.user?.username !== state?.user?.username
    state = next
    open.innerHTML = icon(state.user?.avatar) + '<span></span>'
    open.lastChild.textContent = state.user?.name || 'Guest · Sign in'
    open.title = 'Player profile · ' + open.lastChild.textContent
    open.setAttribute('aria-label', open.title)
    if (changed) reset()
    else render()
  })
  open.onclick = () => {
    reset()
    panel.showModal()
  }
  panel.addEventListener('keydown', (event) => event.stopPropagation())
  panel.onclose = () => form.reset()
  el('close').onclick = () => panel.close()
  for (const tab of ['signup', 'login']) {
    el(tab).onclick = () => {
      signup = tab === 'signup'
      error = password.value = ''
      render()
    }
  }
  async function run(action) {
    if (pending || state.busy) return
    pending = true
    error = ''
    render()
    try {
      await action()
      password.value = ''
    } catch (e) {
      error = e?.message || 'Something went wrong. Please try again.'
    } finally {
      pending = false
      render()
    }
  }
  el('secondary').onclick = () => (state.user ? run(() => api.logout()) : panel.close())
  el('retry').onclick = () => run(() => api.retry())
  form.onsubmit = (event) => {
    event.preventDefault()
    const name = nickname.value.trim() || (signup ? username.value.trim() : '')
    if ((state.user || signup) && name.length < 2) {
      error = 'Enter a display name with at least two characters.'
      render()
      nickname.focus()
      return
    }
    const badge = Number(avatar.value)
    const handle = username.value.trim().toLowerCase()
    const secret = password.value
    run(() =>
      state.user
        ? api.update(name, badge)
        : signup
          ? api.signup(handle, secret, name, badge)
          : api.login(handle, secret),
    )
  }
}
