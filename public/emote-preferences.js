import { label, names, supported } from './bindings.js'
import { emotes, isEmote } from './emotes.js'

export const emotePreferencesKey = 'breakline.emote-preferences.v1'
const keyboard = (code) => supported(code) && !/^(Mouse|Wheel)/.test(code)

export function emotePreferences(controls) {
  const favorites = new Set()
  const keys = new Map()
  const wheel = Array(8).fill(null)
  function owner(code) {
    for (const [id, value] of keys) if (value === code) return id
  }
  let saved = true
  try {
    const data = JSON.parse(localStorage.getItem(emotePreferencesKey))
    if (Array.isArray(data?.wheel))
      for (const [i, id] of data.wheel.slice(0, wheel.length).entries())
        if (isEmote(id) && !wheel.includes(id)) wheel[i] = id
    if (Array.isArray(data?.favorites))
      for (const id of data.favorites) if (isEmote(id)) favorites.add(id)
    for (const [id, code] of Object.entries(data?.keys ?? {}))
      if (isEmote(id) && keyboard(code) && !owner(code)) keys.set(id, code)
  } catch {
    // A missing or unreadable preference file must not affect gameplay bindings.
  }
  function save() {
    try {
      localStorage.setItem(
        emotePreferencesKey,
        JSON.stringify({ favorites: [...favorites], keys: Object.fromEntries(keys), wheel }),
      )
      saved = true
    } catch {
      saved = false
    }
  }
  function conflict(id, code) {
    if (!keyboard(code)) return 'Use a letter, number or punctuation key.'
    const action = controls.action(code)
    const other = owner(code)
    const taken = action ? names[action] : other && other !== id && emotes[other].name
    if (taken) return label(code) + ' is assigned to ' + taken + '.'
  }
  return {
    get saved() {
      return saved
    },
    get wheel() {
      return wheel.slice()
    },
    setSlot(slot, id) {
      if (!Number.isInteger(slot) || slot < 0 || slot >= wheel.length) return false
      if (id !== null) {
        if (!isEmote(id)) return false
        const previous = wheel.indexOf(id)
        // Moving a pin to another pinned slot swaps the two moves.
        if (previous >= 0) wheel[previous] = wheel[slot]
      }
      wheel[slot] = id
      save()
      return true
    },
    get favorites() {
      return [...favorites]
    },
    isFavorite: (id) => favorites.has(id),
    toggleFavorite(id) {
      if (!isEmote(id)) return false
      if (!favorites.delete(id)) favorites.add(id)
      save()
      return favorites.has(id)
    },
    conflict,
    bind(id, code) {
      if (!isEmote(id) || (code !== null && conflict(id, code))) return false
      if (code === null) keys.delete(id)
      else keys.set(id, code)
      save()
      return true
    },
    // A later settings change always wins. Undoing it revives the shortcut.
    assigned: (id) => keys.get(id),
    keyFor(id) {
      const code = keys.get(id)
      if (code && !controls.action(code)) return code
    },
    emoteFor: (code) => (controls.action(code) ? undefined : owner(code)),
  }
}
