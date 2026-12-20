// Only game preferences cross the account boundary. Room tokens, authentication,
// and other applications' storage are never part of this allowlist.
import { defaults, isColor, loadAim, movementModes, ranges, storageKey as aimKey } from './aim.js'
import { bindings, names, supported, storageKey as bindKey } from './bindings.js'
import { cosmeticsKey, cosmetics } from './cosmetics.js'
import { primaryChoices } from './gear-names.js'

const active = 'breakline.profile.active'
const backup = 'breakline.profile.guest'
const legacyAim = 'breakline.aim.v1'
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)
const record = (v) =>
  v !== null && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v))
const shape = (v, keys) =>
  record(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k))
const within = (key, value) => {
  const [, min, max, step = 1] = ranges[key]
  return (
    Number.isFinite(value) &&
    value >= min &&
    value <= max &&
    Math.abs(value / step - Math.round(value / step)) < 1e-8
  )
}
function design(v) {
  return (
    shape(v, Object.keys(defaults)) &&
    Object.entries(v).every(([key, value]) => {
      if (key === 'movement')
        return typeof value === 'string' && Object.hasOwn(movementModes, value)
      if (Object.hasOwn(ranges, key)) return within(key, value)
      return typeof defaults[key] === 'boolean' ? typeof value === 'boolean' : isColor(value)
    })
  )
}
function aim(v) {
  return (
    shape(v, ['selected', 'sensitivity', 'verticalScale', 'invertY', 'slots']) &&
    [0, 1, 2].includes(v.selected) &&
    within('sensitivity', v.sensitivity) &&
    within('verticalScale', v.verticalScale) &&
    typeof v.invertY === 'boolean' &&
    Array.isArray(v.slots) &&
    v.slots.length === 3 &&
    v.slots.every(design)
  )
}
function controls(v) {
  // Older cloud saves and guest backups can predate these actions.
  // The bindings reader fills missing actions without taking an occupied key.
  if (!record(v)) return false
  const actions = Object.keys(names).filter(
    (id) =>
      !['melee', 'emote', 'emoteMenu', 'crouch', 'holdCrouch'].includes(id) || Object.hasOwn(v, id),
  )
  if (!shape(v, actions)) return false
  const seen = new Set()
  for (const pair of Object.values(v)) {
    if (!Array.isArray(pair) || pair.length !== 2) return false
    for (const code of pair) {
      if (code === null) continue
      if (!supported(code) || seen.has(code)) return false
      seen.add(code)
    }
  }
  return true
}
const modes = ['flick', 'micro', 'track', 'switch', 'sweep', 'hunt']
const levels = ['easy', 'normal', 'hard']
const series = (v) => ['1', '3', '5'].includes(v)
const json = (check) => (raw) => check(JSON.parse(raw))
const checks = {
  [aimKey]: json(aim),
  [cosmeticsKey]: json((v) => {
    if (!shape(v, ['wardrobe', 'blade', 'ring'])) return false
    const clean = cosmetics(v)
    const fields = Object.keys(clean.wardrobe)
    return (
      v.blade === clean.blade &&
      v.ring === clean.ring &&
      shape(v.wardrobe, fields) &&
      fields.every((key) => v.wardrobe[key] === clean.wardrobe[key])
    )
  }),
  [bindKey]: json(controls),
  'breakline.freeCursor': (v) => v === 'true' || v === 'false',
  'breakline.sound': json(
    (v) =>
      Array.isArray(v) &&
      v.length === 2 &&
      v.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) &&
      v[1] > 0,
  ),
  'breakline.loadout': json(
    (v) =>
      (shape(v, ['style', 'suppressed']) ||
        (shape(v, ['style', 'suppressed', 'utilities']) &&
          Array.isArray(v.utilities) &&
          v.utilities.length === 2 &&
          v.utilities.every((k) => ['smoke', 'flash', 'molotov'].includes(k)))) &&
      primaryChoices.includes(v.style) &&
      typeof v.suppressed === 'boolean',
  ),
  'breakline.training.level': (v) => levels.includes(v),
  'breakline.training.mode': (v) => modes.includes(v),
  'breakline.training.aimSeries': series,
  'breakline.training.botSeries': series,
}
for (const mode of modes.slice(0, 4))
  for (const level of levels)
    checks['breakline.training.' + mode + '.' + level] = (v) => /^\d{1,7}$/.test(v)
const keys = Object.keys(checks)
function valid(key, value) {
  try {
    return (
      Object.hasOwn(checks, key) &&
      typeof value === 'string' &&
      value.length <= 4096 &&
      checks[key](value)
    )
  } catch {
    return false
  }
}
export function validateSettings(settings) {
  return (
    record(settings) &&
    Object.keys(settings).length <= keys.length &&
    Object.entries(settings).every(([k, v]) => valid(k, v)) &&
    Object.values(settings).reduce((n, v) => n + v.length, 0) <= 12288 &&
    JSON.stringify(settings).length <= 24576
  )
}
export function snapshot() {
  const result = {}
  for (const key of keys) {
    const raw = localStorage.getItem(key)
    if (valid(key, raw)) result[key] = raw
    // Upgrade older local preferences through the game's own readers. Never
    // forward a legacy payload directly or accept it from a remote account.
    else if (key === aimKey && localStorage.getItem(legacyAim) !== null)
      result[key] = JSON.stringify(loadAim())
    else if (key === bindKey && raw !== null) {
      const local = bindings()
      result[key] = JSON.stringify(
        Object.fromEntries(Object.keys(names).map((id) => [id, local.slots(id)])),
      )
    }
  }
  if (!validateSettings(result)) throw Error('Saved settings are too large to sync.')
  return result
}
export function activeId() {
  try {
    const id = localStorage.getItem(active)
    return validId(id) ? id : null
  } catch {
    return null
  }
}
function replace(settings, id, guest) {
  const edits = [...keys, legacyAim].map((k) => [
    k,
    Object.hasOwn(settings, k) ? settings[k] : null,
  ])
  edits.push([backup, guest])
  const changes = edits
    .map(([k, v]) => [k, v, localStorage.getItem(k)])
    .filter(([, v, old]) => v !== old)
  // Free space before writing. Undo completed edits on quota errors.
  changes.sort(
    (a, b) =>
      (a[1]?.length ?? 0) - (a[2]?.length ?? 0) - ((b[1]?.length ?? 0) - (b[2]?.length ?? 0)),
  )
  // Other tabs can react to the account marker only after preferences are in place.
  const current = localStorage.getItem(active)
  if (current !== id) changes.push([active, id, current])
  const write = (k, v) => (v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v))
  const done = []
  try {
    for (const [key, value, old] of changes) {
      write(key, value)
      done.push([key, old])
    }
  } catch (err) {
    for (const [key, old] of done.reverse()) write(key, old)
    throw err
  }
  return true
}
function savedGuest() {
  const guest = JSON.parse(localStorage.getItem(backup))
  if (!validateSettings(guest)) throw Error('Guest settings could not be read.')
  return guest
}
export function activate(id, settings) {
  if (!validId(id) || !validateSettings(settings)) throw Error('Invalid profile settings.')
  const guest = localStorage.getItem(active) === null ? snapshot() : savedGuest()
  return replace(settings, id, JSON.stringify(guest))
}
export function restoreGuest() {
  if (localStorage.getItem(active) === null) return true
  return replace(savedGuest(), null, null)
}
