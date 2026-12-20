// One source for the editor, the HUD and input dispatch. Slots store physical codes.
export const groups = {
  Actions: [
    ['fire', 'Fire / swing / throw', 'Mouse0', 'KeyJ'],
    ['zoom', 'Sniper zoom', 'Mouse2', 'KeyZ'],
    ['inspect', 'Inspect', 'KeyI'],
    ['emote', 'Emote wheel (hold) / play or stop (tap)', 'KeyG'],
    ['emoteMenu', 'Choose emote / assign keys', 'KeyN'],
    ['reload', 'Reload', 'KeyR'],
    ['melee', 'Quick melee', 'KeyV'],
    ['mark', 'Mark for team', 'KeyH', 'Mouse1'],
    ['swap', 'Quick swap', 'KeyQ'],
    ['suppressor', 'Toggle silencer', 'KeyX'],
  ],
  Movement: [
    ['forward', 'Move forward', 'KeyW'],
    ['back', 'Move backward', 'KeyS'],
    ['left', 'Strafe left', 'KeyA'],
    ['right', 'Strafe right', 'KeyD'],
    ['jump', 'Jump', 'Space'],
    ['walk', 'Hold to walk', 'ShiftLeft', 'ShiftRight'],
    ['crouch', 'Toggle crouch', 'KeyE'],
    ['holdCrouch', 'Hold to crouch', null],
    ['lookUp', 'Look up', 'ArrowUp'],
    ['lookDown', 'Look down', 'ArrowDown'],
    ['lookLeft', 'Look left', 'ArrowLeft'],
    ['lookRight', 'Look right', 'ArrowRight'],
  ],
  Gear: [
    ['primary', 'Primary', 'Digit1'],
    ['handgun', 'Glock handgun', 'Digit2'],
    ['knife', 'Knife', 'Digit3'],
    ['utility1', 'Equip grenade 1', 'Digit4'],
    ['utility2', 'Equip grenade 2', 'Digit5'],
    ['nextSlot', 'Next weapon', 'WheelDown'],
    ['prevSlot', 'Previous weapon', 'WheelUp'],
    ['loadout', 'Choose primary', 'KeyB'],
    ['karambit', 'Second blade', 'Digit6'],
  ],
  Shortcuts: [
    ['practice', 'Solo practice', 'KeyP'],
    ['target', 'Move / stop dummy', 'KeyT'],
    ['feedback', 'Feedback', 'KeyF'],
    ['sensitivity', 'Sensitivity', 'KeyM'],
    ['crosshair', 'Crosshair', 'KeyC'],
    ['bindings', 'Keybinds', 'KeyK'],
  ],
}
const rows = Object.values(groups).flat()
export const names = Object.fromEntries(rows.map(([id, label]) => [id, label]))
const labels = {
  Mouse0: 'Left click',
  Mouse2: 'Right click',
  Mouse1: 'Middle click',
  Mouse3: 'Mouse 4',
  Mouse4: 'Mouse 5',
  WheelUp: 'Wheel up',
  WheelDown: 'Wheel down',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ShiftLeft: 'Left Shift',
  ShiftRight: 'Right Shift',
  BracketLeft: '[',
  BracketRight: ']',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Space: 'Space',
  Home: 'Home',
  End: 'End',
  PageUp: 'Page up',
  PageDown: 'Page down',
}
export const storageKey = 'breakline.bindings.v1'

export function supported(code) {
  return (
    typeof code === 'string' &&
    (Object.hasOwn(labels, code) || /^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code))
  )
}
export function label(code) {
  if (!code) return '—'
  return labels[code] ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ')
}
// A remote keyboard may send a typed character without a physical code.
export function keyboardCode(e) {
  if (e.code && e.code !== 'Unidentified') return e.code
  if (e.key === ' ') return 'Space'
  if (/^[a-z]$/i.test(e.key)) return 'Key' + e.key.toUpperCase()
  if (/^[0-9]$/.test(e.key)) return 'Digit' + e.key
  return Object.keys(labels).find((code) => labels[code] === e.key) ?? e.key
}
export const mouseCode = (e) => 'Mouse' + (e.button === 0 && e.ctrlKey ? 2 : e.button)
export const wheelCode = (e) => (e.deltaY < 0 ? 'WheelUp' : 'WheelDown')

// Actions added after the first synced loadout. Shared with profile
// validation so upgrading a cloud save and a local save give the same bindings.
export const addedActions = ['melee', 'emote', 'emoteMenu', 'crouch', 'holdCrouch', 'mark']
const defaults = () => Object.fromEntries(rows.map(([id, , a, b]) => [id, [a, b ?? null]]))
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey))
    const result = defaults()
    // Upgrade existing controls without taking a user's custom wheel or movement key.
    if (Array.isArray(data?.ember) && !data.primary) {
      if (data.knife?.[0] === 'Digit5') {
        const taken = Object.keys(result).some((id) => data[id]?.includes?.('Digit3'))
        if (!taken) data.knife = ['Digit3', data.knife[1] ?? null]
      }
      const taken = new Set(Object.keys(result).flatMap((id) => data[id] ?? []))
      for (const [id, pair] of Object.entries(result)) {
        if (!data[id]) data[id] = pair.map((code) => (taken.has(code) ? null : code))
      }
    }
    if (Array.isArray(data?.primary)) {
      const used = new Set(Object.values(data).flat())
      for (const id of ['walk', ...addedActions])
        if (!Object.hasOwn(data, id))
          data[id] = result[id].map((key) => (used.has(key) ? null : key))
    }
    const seen = new Set()
    for (const id of Object.keys(result)) {
      const pair = data?.[id]
      if (!Array.isArray(pair) || pair.length !== 2) return defaults()
      for (const code of pair) {
        if (code === null) continue
        if (!supported(code) || seen.has(code)) return defaults()
        seen.add(code)
      }
      result[id] = pair
    }
    return result
  } catch {
    return defaults()
  }
}

export function bindings() {
  let current = load()
  const owners = new Map()
  const history = []
  function index() {
    owners.clear()
    for (const [id, pair] of Object.entries(current))
      pair.forEach((code, slot) => {
        if (code) owners.set(code, { id, slot })
      })
  }
  index()
  function save(next, undo = false) {
    if (!undo) {
      history.push(current)
      if (history.length > 30) history.shift()
    }
    current = next
    index()
    try {
      localStorage.setItem(storageKey, JSON.stringify(current))
      return true
    } catch {
      return false
    }
  }
  return {
    owner: (code) => owners.get(code),
    action: (code) => owners.get(code)?.id,
    slots: (id) => current[id],
    hint: (id) => label(current[id].find(Boolean)),
    hints: (id) => current[id].filter(Boolean).map(label).join(' / ') || '—',
    get canUndo() {
      return history.length > 0
    },
    undo: () => history.length && save(history.pop(), true),
    reset: () => save(defaults()),
    // Only called after the player accepts any conflicting assignment.
    assign(id, slot, code) {
      if (code !== null && !supported(code)) throw Error('Unsupported input')
      const next = structuredClone(current)
      const other = owners.get(code)
      if (other) next[other.id][other.slot] = current[id][slot]
      next[id][slot] = code
      return save(next)
    },
  }
}
