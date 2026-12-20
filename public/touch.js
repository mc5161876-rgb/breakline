// Virtual inputs go through the same actions and hold/release logic as the keyboard.
// Do not treat a narrow desktop window or a touchscreen laptop with a mouse as a phone.
export function touchControls({ world, input, look, exit, change }) {
  const coarse = matchMedia('(pointer: coarse)')
  const root = document.getElementById('touch-controls')
  const find = (id) => document.getElementById('touch-' + id)
  const stick = find('stick')
  const tip = find('tip')
  const target = find('target')
  const strike = find('melee')
  const held = new Map()
  const axes = new Set()
  let enabled = false
  let menuTap

  // A tiny dead zone lets a thumb rest at centre. The dotted ring separates
  // walking and running. tan(22.5°) divides the plane into eight equal sectors.
  function move(x = 0, y = 0) {
    const distance = Math.hypot(x, y)
    const walking = distance >= 0.15 && distance < 0.58
    const next = new Set()
    if (distance >= 0.15) {
      if (Math.abs(x) > Math.abs(y) * 0.4142) next.add(x < 0 ? 'left' : 'right')
      if (Math.abs(y) > Math.abs(x) * 0.4142) next.add(y < 0 ? 'forward' : 'back')
      if (walking) next.add('walk')
    }
    for (const id of axes)
      if (!next.has(id)) {
        input(id, false)
        axes.delete(id)
      }
    for (const id of next)
      if (!axes.has(id)) {
        input(id, true)
        axes.add(id)
      }
    const scale = 86 / Math.max(1, distance)
    stick.lastElementChild.style.transform = 'translate(' + x * scale + '%, ' + y * scale + '%)'
    const gait = !next.size ? 'Move' : walking ? 'Walk' : 'Run'
    if (stick.dataset.gait !== gait) stick.dataset.gait = gait
  }

  function drag(e) {
    const pointer = held.get(e.pointerId)
    if (!pointer) return
    if (pointer.key === 'move') {
      move((e.clientX - pointer.x) / pointer.radius, (e.clientY - pointer.y) / pointer.radius)
    } else if (pointer.key === 'look' || pointer.key === 'fire') {
      const dx = e.clientX - pointer.x
      const dy = e.clientY - pointer.y
      pointer.x = e.clientX
      pointer.y = e.clientY
      if (!dx && !dy) return
      // A separate look finger takes priority over dragging the main button.
      if (pointer.key === 'fire' && occupied('look')) return
      tip.hidden = true
      const scale = Math.max(2.4, Math.min(4, 1800 / innerWidth))
      look(dx * scale, dy * scale)
    }
  }

  function occupied(key) {
    for (const p of held.values()) if (p.key === key) return true
    return false
  }

  function begin(e) {
    menuTap = null
    if (root.hidden || e.pointerType !== 'touch') return
    const button = e.target.closest('[data-pad]')
    if (!button && e.target !== world) return
    e.preventDefault() // Suppress compatibility mouse clicks on the game canvas.
    const key = button?.dataset.pad ?? 'look'
    if (occupied(key) || button?.disabled || (root.hasAttribute('data-view') && key !== 'menu'))
      return
    const surface = button || world
    surface.setPointerCapture(e.pointerId)
    const pointer = { key, surface, x: e.clientX, y: e.clientY }
    held.set(e.pointerId, pointer)
    if (key === 'look') return
    button.setAttribute('data-down', '')
    if (key === 'move') {
      const r = stick.getBoundingClientRect()
      pointer.radius = r.width / 2
      pointer.x = r.x + pointer.radius
      pointer.y = r.y + pointer.radius
      drag(e)
    } else if (key !== 'menu') input(key, true)
  }

  function finish(e) {
    const pointer = held.get(e.pointerId)
    if (!pointer) return
    held.delete(e.pointerId)
    const { key, surface } = pointer
    surface.removeAttribute('data-down')
    if (key === 'move') move()
    else if (key === 'menu') {
      if (e.type === 'pointerup') {
        menuTap = { x: e.clientX, y: e.clientY, until: performance.now() + 450 }
        exit()
      }
    } else if (key !== 'look') input(key, false)
  }

  // A browser can retarget the compatibility click to the newly exposed
  // Loadout button after Menu's pointerup. Consume only this release.
  // A fresh pointerdown clears the guard, even at the same coordinates.
  function menuClick(e) {
    const tap = menuTap
    menuTap = null
    if (
      !tap ||
      !e.detail ||
      performance.now() > tap.until ||
      Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 5 ||
      !e.target.closest?.('#menu')
    )
      return
    e.preventDefault()
    e.stopImmediatePropagation()
  }

  function reset() {
    for (const pointerId of held.keys()) finish({ pointerId })
  }

  function device() {
    // Mobile WebKit can dispatch TouchEvents while reporting zero touch points.
    const hasTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window
    const available = coarse.matches && hasTouch
    if (enabled === available) return false
    enabled = available
    document.documentElement.toggleAttribute('data-touch', enabled)
    const listen = enabled ? 'addEventListener' : 'removeEventListener'
    window[listen]('pointerdown', begin)
    window[listen]('click', menuClick, true)
    window[listen]('pointermove', drag)
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      window[listen](event, finish)
    window[listen]('resize', reset)
    document[listen]('visibilitychange', reset)
    reset()
    return true
  }
  device()
  coarse.addEventListener('change', () => {
    if (device()) change()
  })
  for (const button of document.querySelectorAll('button[data-pad]')) {
    // Native keyboard, assistive activation and an attached mouse still work.
    button.onclick = (e) => {
      if (root.hidden || e.sourceCapabilities?.firesTouchEvents) return
      // Older touch browsers can follow pointerup with a MouseEvent lacking
      // pointerType. A keyboard or assistive click has a zero click count.
      if (e.pointerType === 'touch' || (e.detail > 0 && e.pointerType !== 'mouse')) return
      const key = button.dataset.pad
      if (key === 'menu') return exit()
      input(key, true)
      input(key, false)
    }
  }

  function show(visible, view, practice) {
    if (!enabled || !visible) {
      if (root.hidden) return
      reset()
      root.hidden = target.hidden = strike.hidden = true
      return
    }
    root.hidden = false
    root.toggleAttribute('data-view', view)
    target.hidden = !practice || view
    if (!target.hidden) {
      const status = practice.respawn ? 'Respawning' : 'Dummy ' + practice.target.hp + ' HP'
      target.textContent = status + (practice.mode === 'moving' ? '   /   Stop' : '   /   Move')
    }
  }

  function gear(name, knife, zoom, next, grenade, infected = false, emote, { crouch, low } = {}) {
    const stance = find('crouch')
    stance.setAttribute('aria-pressed', String(!!crouch))
    stance.lastElementChild.textContent = crouch ? 'Stand' : 'Crouch'
    // The button reflects the requested stance. Only mark the player
    // crouched on the stick while low, never in midair or on a ladder.
    stick.toggleAttribute('data-low', !!low)
    const dance = find('emote')
    dance.hidden = !name || !!grenade || !emote
    if (!dance.hidden) {
      dance.disabled = crouch && !emote.active
      dance.textContent = dance.disabled ? 'Stand to dance' : emote.active ? 'Stop' : 'Emotes'
      dance.setAttribute(
        'aria-label',
        dance.disabled
          ? 'Stand to dance'
          : emote.active
            ? 'Stop ' + emote.name
            : 'Open emote wheel',
      )
      dance.setAttribute('aria-pressed', String(emote.active))
    }
    const swap = find('swap')
    swap.hidden = infected || !name || !!grenade?.until
    if (name) {
      swap.lastElementChild.textContent = name
      swap.setAttribute('aria-label', name + ' · Switch gear')
      swap.dataset.pad = next
    }
    const extra = find('extra')
    extra.hidden = !!grenade?.until
    extra.dataset.pad = grenade ? 'swap' : knife ? 'inspect' : 'reload'
    extra.textContent = grenade ? 'Cancel' : knife ? 'Inspect' : 'Reload'
    const fire = find('fire')
    fire.disabled = !!grenade?.full
    fire.lastElementChild.textContent = grenade
      ? grenade.until
        ? 'Thrown'
        : grenade.full
          ? '2 active'
          : 'Throw'
      : knife
        ? 'Swing'
        : 'Fire'
    find('zoom').hidden = !zoom || !!grenade
  }

  function inventory(pack, zoom, reloading, selected) {
    if (!enabled || root.hidden) return
    const scope = find('zoom')
    if (scope.disabled !== reloading) scope.disabled = reloading
    if (!scope.hidden && scope.getAttribute('aria-pressed') !== String(zoom))
      scope.setAttribute('aria-pressed', String(zoom))
    for (let i = 0; i < 2; i++) {
      const button = find('u' + (i + 1))
      if (button.hidden !== !pack[i]) button.hidden = !pack[i]
      if (pack[i] && button.textContent !== pack[i]) button.textContent = pack[i]
      if (button.getAttribute('aria-pressed') !== String(i === selected))
        button.setAttribute('aria-pressed', String(i === selected))
    }
  }

  return {
    get enabled() {
      return enabled
    },
    show,
    gear,
    inventory,
    breach(label) {
      if (!enabled || root.hidden) return
      if (strike.hidden !== !label) strike.hidden = !label
      if (label && strike.lastElementChild.textContent !== label) {
        strike.lastElementChild.textContent = label
        strike.setAttribute('aria-label', label + ' with knife')
      }
    },
    reset,
  }
}
