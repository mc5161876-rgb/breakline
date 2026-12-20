import { cosmetics } from './cosmetics.js'
import { activeId } from './profile-settings.js'
import { roleRequest } from './role-preview.js'
import { paintable, paintFor, roleFor } from './wardrobe.js'

// Slots stay on this device, separately from the one equipped appearance
// in profile settings, room messages and replays. A guest has their own set.
const empty = () => [null, null, null]
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const storageKey = () => {
  const id = activeId()
  return 'breakline.kits.' + (id ? 'user.' + id : 'guest')
}
function read(key) {
  try {
    const raw = localStorage.getItem(key)
    const slots = raw?.length <= 4096 && JSON.parse(raw)
    if (Array.isArray(slots) && slots.length === 3)
      return slots.map((slot) =>
        slot?.wardrobe && typeof slot.wardrobe === 'object' && !Array.isArray(slot.wardrobe)
          ? cosmetics(slot)
          : null,
      )
  } catch {
    // The equipped look still works if storage is disabled or the data is invalid.
  }
  return empty()
}

function card(id) {
  return `<div class="locker-kit" role="group" aria-label="Kit ${id}" data-kit="${id}">
    <div class="kit-slot">
      <canvas width="208" height="176" aria-hidden="true"></canvas>
      <small hidden></small>
      <b>0${id}</b>
    </div>
    <div class="kit-details">
      <strong></strong>
      <span></span>
      <span></span>
      <span></span>
    </div>
    <div class="kit-buttons">
      <button data-use></button>
      <button data-save></button>
      <button data-clear aria-label="Clear kit ${id}">Clear</button>
    </div>
  </div>`
}

export function localKits(panel, titleFor, sync, redraw) {
  panel.innerHTML = `<p role="status"></p>${[1, 2, 3].map(card).join('')}`
  const shelf = [...panel.querySelectorAll('.locker-kit')]
  const hint = panel.querySelector('p')
  const portraits = shelf.map((tile) =>
    roleRequest((state) => {
      const placeholder = tile.querySelector('small')
      placeholder.hidden = state === 'ready'
      placeholder.textContent = state === 'error' ? 'Unavailable' : 'Loading…'
      redraw()
    }),
  )
  const session = new Map()
  let saved, slots, key, draft, seat
  for (const [i, tile] of shelf.entries()) {
    const save = tile.querySelector('[data-save]')
    const use = tile.querySelector('[data-use]')
    save.onclick = () => {
      slots[i] = cosmetics(draft)
      sync()
      use.focus()
    }
    use.onclick = () => {
      Object.assign(draft, cosmetics(slots[i]))
      sync(true)
    }
    tile.querySelector('[data-clear]').onclick = () => {
      slots[i] = null
      sync()
      save.focus()
    }
  }

  return {
    open(appearance, currentSeat) {
      key = storageKey()
      draft = appearance
      seat = currentSeat
      saved = session.get(key) ?? read(key)
      this.revert()
    },
    revert() {
      // Entries are immutable snapshots. Loading one always clones its wardrobe.
      slots = saved.slice()
    },
    get changed() {
      return !same(slots, saved)
    },
    save() {
      if (!this.changed || key !== storageKey()) return
      // Preserve edits to other slots made by a second tab.
      const latest = session.get(key) ?? read(key)
      const next = slots.map((v, i) => (same(v, saved[i]) ? latest[i] : v))
      try {
        if (next.some(Boolean)) localStorage.setItem(key, JSON.stringify(next))
        else localStorage.removeItem(key)
        session.delete(key)
      } catch {
        session.set(key, next)
        return false
      }
      return true
    },
    update() {
      hint.textContent = session.has(key)
        ? 'Storage unavailable. Your kits last until you close this tab.'
        : 'Save your outfit, gun finishes and both blades on this device. Equip confirms changes.'
      for (const [i, tile] of shelf.entries()) {
        const kit = slots[i],
          id = i + 1
        const active = !!kit && same(kit, draft)
        const photo = tile.querySelector('canvas')
        const cached = photo.kit === kit && photo.seat === seat
        const onStage =
          kit?.wardrobe.role === draft.wardrobe.role && kit?.wardrobe.sex === draft.wardrobe.sex
        // The active preview gates this render. Don't start a second load
        // for it, or hide a completed snapshot after a network interruption.
        portraits[i].load(cached || onStage ? null : kit?.wardrobe)
        const use = tile.querySelector('[data-use]')
        const save = tile.querySelector('[data-save]')
        const clear = tile.querySelector('[data-clear]')
        const title = tile.querySelector('strong')
        tile.toggleAttribute('data-empty', !kit)
        tile.toggleAttribute('data-selected', active)
        clear.hidden = use.hidden = !kit
        save.disabled = active
        save.textContent = kit ? 'Replace' : 'Save current kit'
        save.setAttribute(
          'aria-label',
          kit ? 'Replace kit ' + id : 'Save current kit to slot ' + id,
        )
        if (!kit) {
          title.textContent = 'Empty slot'
          tile.removeAttribute('title')
          use.removeAttribute('aria-pressed')
          continue
        }
        use.textContent = active ? '✓ Selected' : 'Use kit'
        use.setAttribute('aria-pressed', String(active))
        use.setAttribute('aria-label', 'Use kit ' + id)
        const w = kit.wardrobe
        const [clothes, finish, blades] = tile.querySelectorAll('span')
        title.textContent = titleFor(w)
        const clothing = w.markings
          ? [w.sex, w.markings === 'None' ? 'No paint' : w.markings + ' paint', w.skin]
          : w.role
            ? [roleFor(w)?.guest ? 'Guest' : w.sex, w.skin, w.suit]
            : [w.rig, w.head, w.vest]
        clothes.textContent = clothing
          .filter((id) => id !== 'Standard' && id !== 'Default')
          .join(' · ')
        const paints = new Set(paintable.map((id) => paintFor(w, id)))
        finish.textContent =
          paints.size > 1 ? paints.size + ' gun finishes' : paints.values().next().value + ' finish'
        blades.textContent = kit.blade + ' + ' + kit.ring
        tile.title = w.suit + ' uniform · ' + w.gloves + ' gloves'
      }
    },
    portraits(view) {
      for (const [i, kit] of slots.entries()) {
        if (!kit || !portraits[i].ready) continue
        const thumbnail = shelf[i].querySelector('canvas')
        if (thumbnail.kit === kit && thumbnail.seat === seat) continue
        view.fittingRoom({
          area: thumbnail,
          portrait: true,
          thumbnail,
          wardrobe: kit.wardrobe,
          relaxed: kit.wardrobe.role ? 1 : 0,
          style: 'Delta',
          seat,
          angle: 0.63,
          tilt: 0,
          zoom: 1,
          time: 0,
        })
        thumbnail.kit = kit
        thumbnail.seat = seat
      }
    },
  }
}
