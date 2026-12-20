import { prepareRole } from './role-models.js'
import { outfitName } from './wardrobe.js'

// The mesh depends on the character and version. Changing a dye during a
// download must neither restart the request nor replace a newer selection.
export function roleRequest(notify) {
  let key = '',
    generation = 0,
    state = 'ready'
  function update(next) {
    state = next
    notify(next)
  }
  return {
    get ready() {
      return state === 'ready'
    },
    load(kit, retry = false) {
      const id = kit?.role ? kit.role + '/' + kit.sex : ''
      if (!retry && key === id) return
      key = id
      const ticket = ++generation
      if (!id) return update('ready')
      update('loading')
      const resolve = (ok) => {
        if (ticket === generation) update(ok ? 'ready' : 'error')
      }
      prepareRole(kit).then(resolve, () => resolve(false))
    },
  }
}

export function rolePreview(host, redraw) {
  const message = document.createElement('div')
  message.className = 'role-progress'
  message.hidden = true
  message.innerHTML = '<span role="status"></span><button type="button">Retry</button>'
  const caption = message.querySelector('span')
  const retry = message.querySelector('button')
  host.append(message)
  let active
  const request = roleRequest((state) => {
    const ready = state === 'ready'
    message.hidden = ready
    retry.hidden = state !== 'error'
    if (!ready) {
      const name = outfitName(active)
      caption.textContent =
        state === 'error' ? 'Could not load ' + name + '.' : 'Loading ' + name + '…'
    }
    host.setAttribute('aria-busy', String(state === 'loading'))
    host.toggleAttribute('data-awaiting', !ready)
    redraw(ready)
  })
  retry.onclick = () => request.load(active, true)
  return {
    show(wardrobe) {
      active = wardrobe
      request.load(wardrobe)
    },
    get ready() {
      return request.ready
    },
  }
}
