import { mountProfile } from './profile-ui.js'
import { activeId, activate, restoreGuest, snapshot, validateSettings } from './profile-settings.js'

const config = document.querySelector('#profile-module').dataset
const baseline = 'breakline.profile.synced'
const message = 'Could not reach your profile. Retry when you’re online.'
const identity = (username) => username.toLowerCase() + '@players.breakline.invalid'
const prefs = () => JSON.stringify(snapshot())
const account = activeId()
let db,
  listener,
  saving,
  ready = false
let state = {
  user: account ? { name: 'Profile', username: 'offline', avatar: 0 } : null,
  available: true,
  status: '',
  busy: !!account,
}
function display(changes) {
  state = { ...state, ...changes }
  listener(state)
}
async function connect() {
  if (db) return db
  if (!window.supabase)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = new URL('./supabase.js', import.meta.url)
      script.onload = resolve
      script.onerror = () => reject(Error(message))
      document.head.append(script)
    })
  db = window.supabase.createClient(config.url, config.key, {
    auth: { detectSessionInUrl: false, storageKey: 'breakline.auth' },
    global: {
      fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(12000) }),
    },
  })
  return db
}
function check(result) {
  if (result.error) throw Error(message)
  return result.data
}
function table() {
  return db.from('player_profiles')
}
function guest() {
  ready = false
  restoreGuest()
  localStorage.removeItem(baseline)
  location.reload()
}
async function open(username, password, name, avatar) {
  if (activeId() || account) throw Error('Sign out first.')
  const settings = snapshot()
  const { auth } = await connect()
  const credentials = { email: identity(username), password }
  const { data, error } = name
    ? await auth.signUp(credentials)
    : await auth.signInWithPassword(credentials)
  if (error || !data.session) {
    if (error?.status === 429) throw Error('Too many attempts. Wait a few minutes and try again.')
    if (error?.code === 'invalid_credentials') throw Error('Check your username and password.')
    if (error?.code === 'user_already_exists')
      throw Error('Username taken. Try another or sign in.')
    if (error?.code === 'weak_password') throw Error('Choose a stronger password.')
    throw Error(message)
  }
  const id = data.user.id
  try {
    let row = check(await table().select().eq('id', id).maybeSingle())
    if (!row)
      row = check(
        await table()
          .insert({
            id,
            display_name: name || username,
            avatar: avatar ?? 0,
            settings,
          })
          .select()
          .single(),
      )
    if (activeId() || !validateSettings(row.settings)) throw Error('Could not load these settings.')
    activate(id, row.settings)
    localStorage.setItem(baseline, prefs())
    location.reload()
  } catch (err) {
    await auth.signOut({ scope: 'local' })
    throw err
  }
}
async function write(changes) {
  if (!account || activeId() !== account) throw Error('Sign in again.')
  check(await table().update(changes).eq('id', account).select('id').single())
}
async function flush() {
  if (!ready || account !== activeId()) return
  if (saving) return saving
  const value = prefs()
  if (value === localStorage.getItem(baseline)) return
  saving = write({ settings: JSON.parse(value) })
    .then(() => {
      if (account !== activeId()) return
      localStorage.setItem(baseline, value)
      display({ status: 'Settings saved.' })
    })
    .finally(() => {
      saving = null
    })
  return saving
}
async function resume() {
  if (!account) return
  const { auth } = await connect()
  const { data, error } = await auth.getSession()
  if (error) throw Error(message)
  if (!data.session || data.session.user.id !== account) return guest()
  const row = check(await table().select().eq('id', account).single())
  if (!validateSettings(row.settings)) throw Error('Could not load saved settings. Retry.')
  if (activeId() !== account) return
  const local = prefs()
  const previous = localStorage.getItem(baseline)
  // Preserve unsent changes on this device. Otherwise use the latest cloud copy.
  const values = JSON.parse(local)
  const changed = Object.keys({ ...row.settings, ...values }).some(
    (k) => row.settings[k] !== values[k],
  )
  if (local === previous && changed) {
    activate(account, row.settings)
    localStorage.setItem(baseline, prefs())
    location.reload()
    return
  }
  ready = true
  display({
    user: {
      name: row.display_name,
      avatar: row.avatar,
      username: data.session.user.email.split('@')[0],
    },
    status: 'Settings synced.',
  })
  await flush()
}
async function retry() {
  display({ busy: true, status: '' })
  try {
    if (account) await resume()
    else await connect()
  } catch {
    display({ status: message })
  } finally {
    display({ busy: false })
  }
}
function autosave() {
  if (ready && !state.busy) flush().catch(() => display({ status: message }))
}
mountProfile({
  subscribe(fn) {
    listener = fn
    fn(state)
  },
  signup: open,
  login: open,
  retry,
  async update(name, avatar) {
    if (!ready) throw Error(message)
    await write({ display_name: name, avatar })
    display({
      user: { ...state.user, name, avatar },
      status: 'Profile saved.',
    })
  },
  async logout() {
    try {
      await flush()
    } catch {
      if (!confirm('Your latest changes have not synced. Sign out and discard them?')) return
    }
    ready = false
    try {
      await db?.auth.signOut({ scope: 'local' })
    } finally {
      localStorage.removeItem('breakline.auth')
      guest()
    }
  },
})
window.addEventListener('storage', (e) => {
  if ((!e.key || e.key === 'breakline.profile.active') && activeId() !== account) location.reload()
})
if (account) {
  retry()
  // Avoid a request loop when offline. Retry is explicit or on network recovery.
  setInterval(() => {
    if (!state.status.includes('Retry')) autosave()
  }, 1500)
  document.addEventListener('visibilitychange', autosave)
  window.addEventListener('online', retry)
}
