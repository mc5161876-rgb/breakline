import { aerialStart, aerialView, projectStop } from './arena-aerial.js'
import { armorSpots } from './maps.js'
import { eye } from './arena.js'
import { arenaNotes } from './arena-notes.js'
import { buildPlan } from './arena-plan.js'
import { overview, viewsFor, fov } from './views.js'

const two = (n) => String(n).padStart(2, '0')
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
const letters = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD'])

// Touring uses the current world and never opens a room. Only an explicit
// practice selection passes a numbered stop and look direction to the lobby.
export function arenaTour(scene, onReturn) {
  const get = (tag) => document.getElementById('tour-' + tag)
  const dialog = document.getElementById('arena-tour')
  const pan = get('pan')
  const reset = get('reset')
  const controls = get('stops')
  const toggle = get('aerial')
  const pins = get('pins')
  const zoom = get('zoom')
  const practice = get('practice')
  let orbit
  const keys = new Set()
  const fingers = new Map()
  let map, marker, views, index, pose, drawPlan, changed, last, nextFrame
  let swiped = false
  // Pair marker and stop highlights without displacing a pin under the cursor.
  function preview(n = 0) {
    if (!orbit) return
    get('count').textContent = n ? two(n) + ' · ' + views[n].name : 'Aerial view'
    for (let i = 1; i < views.length; i++) {
      controls.children[i].toggleAttribute('data-preview', i === n)
      pins.children[i - 1].toggleAttribute('data-preview', i === n)
    }
  }
  function offer(b, n) {
    b.onpointerenter = () => {
      if (!fingers.size) preview(n)
    }
    b.onpointerleave = () => {
      if (!fingers.size) preview()
    }
    b.onfocus = () => preview(n)
    b.onblur = () => preview()
  }
  function neutral() {
    fingers.clear()
    swiped = false
    keys.clear()
    pan.removeAttribute('data-moving')
  }
  function resetView() {
    neutral()
    // Pins only become interactive once the matching camera has projected
    // them. With reduced motion the new frame may arrive after the tap.
    pins.hidden = true
    if (orbit) orbit = aerialStart(map.id)
    pose = { ...views[index] }
    changed = true
    reset.hidden = true
  }
  function mode(above) {
    orbit = above ? aerialStart(map.id) : null
    zoom.hidden = !above
    toggle.setAttribute('aria-pressed', String(above))
    toggle.textContent = above ? 'Back to view' : 'Aerial'
    get('drag').textContent = above ? 'Drag to orbit' : 'Drag to look'
    dialog.toggleAttribute('data-aerial', above)
  }
  function jump(n) {
    preview()
    mode(false)
    index = (n + views.length) % views.length
    const v = views[index]
    practice.hidden = !index
    if (index) practice.title = 'Start fresh solo practice at ' + v.name
    get('name').textContent = v.name
    get('note').textContent = arenaNotes[map.id][index]
    get('count').textContent =
      index === 0
        ? 'Choose a view to practice'
        : 'View ' + two(index) + ' / ' + two(views.length - 1)
    const dy = Math.round((v.y - eye) * 10) / 10
    get('level').textContent = index
      ? dy === 0
        ? 'Ground level'
        : (dy > 0 ? '+' : '') + dy + ' m'
      : map.width + ' × ' + map.depth + ' m'
    for (const [i, button] of Array.from(controls.children).entries()) {
      if (index === i) button.setAttribute('aria-current', 'step')
      else button.removeAttribute('aria-current')
    }
    resetView()
    drawPlan = buildPlan(get('plan'), map, index ? v : null)
  }
  function open(m, size, start = 0, restarting = false) {
    if (dialog.open) return
    dialog.returnValue = ''
    practice.querySelector('b').textContent = restarting ? 'Restart here' : 'Practice here'
    map = m
    toggle.hidden = !!m.interior
    marker = { armorSpot: armorSpots[m.id] }
    views = [{ name: m.name, ...overview(m.id) }, ...viewsFor(m.id)]
    get('map').textContent = m.name
    get('size').textContent = size + 'v' + size + ' suggested'
    controls.replaceChildren(
      ...views.map(({ name }, i) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.title = i ? name : 'Overview'
        b.setAttribute('aria-label', i ? i + ' · ' + name : b.title)
        b.textContent = i ? String(i) : 'All'
        offer(b, i)
        b.onclick = () => jump(i)
        return b
      }),
    )
    pins.replaceChildren(
      ...views.slice(1).map(({ name }, n) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = String(n + 1)
        b.title = name
        // Mirror the numbered controls below, which already have key bindings.
        b.tabIndex = -1
        b.setAttribute('aria-label', 'Go to ' + name)
        offer(b, n + 1)
        b.onclick = (e) => {
          if (swiped && e.detail) return
          jump(n + 1)
          controls.children[n + 1].focus({ preventScroll: true })
        }
        return b
      }),
    )
    jump(Number.isInteger(start) && start >= 0 && start < views.length ? start : 0)
    last = nextFrame = 0
    dialog.showModal()
  }
  function survey() {
    if (toggle.hidden) return
    if (orbit) return jump(index)
    mode(true)
    practice.hidden = true
    get('count').textContent = 'Aerial view'
    get('name').textContent = map.name
    get('note').textContent = 'Pick a number to look around or practice there.'
    get('level').textContent = map.width + ' × ' + map.depth + ' m'
    for (const b of controls.children) b.removeAttribute('aria-current')
    resetView()
    drawPlan = buildPlan(get('plan'), map, null)
  }
  toggle.onclick = survey
  function magnify(factor) {
    if (!orbit) return
    orbit.zoom = clamp(orbit.zoom * factor, 0.82, 2.18)
    changed = true
    reset.hidden = false
  }
  get('in').onclick = () => magnify(1.22)
  get('out').onclick = () => magnify(1 / 1.22)
  dialog.addEventListener(
    'wheel',
    (e) => {
      if (!orbit || e.ctrlKey || e.metaKey || !e.deltaY) return
      e.preventDefault()
      magnify(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 15 : 1), -144, 144) * 0.0016))
    },
    { passive: false },
  )
  function placePins() {
    const pad = innerWidth < 670 ? 17 : 19
    const occupied = Array.from(
      dialog.querySelectorAll('header,figure,footer section,#tour-help,footer nav'),
      (el) => el.getBoundingClientRect(),
    )
    for (let i = 0; i < pins.children.length; i++) {
      const b = pins.children[i],
        p = projectStop(pose, views[i + 1], innerWidth, innerHeight)
      // A roof stop can be directly over a lower one. Keep both tappable
      // and draw a short leader back to the actual landing when displaced.
      if (!p || p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight) {
        b.hidden = true
        continue
      }
      let placed = false
      const sx = p.x - innerWidth / 2,
        sy = p.y - innerHeight / 2
      const outward = Math.atan2(sy, sx)
      for (const d of [0, 38, 48, 60, 74, 88]) {
        for (let j = 0; j < (d ? 16 : 1); j++) {
          const a = outward + ((j % 2 ? -1 : 1) * Math.ceil(j * 0.5) * Math.PI) / 8
          const x = p.x + Math.cos(a) * d,
            y = p.y + Math.sin(a) * d
          if (
            x < pad ||
            x > innerWidth - pad ||
            y < pad ||
            y > innerHeight - pad ||
            occupied.some(
              (r) => x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad,
            )
          )
            continue
          occupied.push({ left: x - pad, right: x + pad, top: y - pad, bottom: y + pad })
          b.style.left = x + 'px'
          b.style.top = y + 'px'
          b.style.setProperty('--lead', Math.max(0, d - 15) + 'px')
          b.style.setProperty('--turn', Math.PI + a + 'rad')
          placed = true
          break
        }
        if (placed) break
      }
      b.hidden = !placed
    }
    pins.hidden = false
  }
  function turn(dx, dy) {
    if (orbit) {
      orbit.yaw -= dx
      orbit.pitch = clamp(orbit.pitch - dy, -1.45, -0.62)
    } else {
      pose.yaw -= dx
      pose.pitch = clamp(pose.pitch - dy, -1.49, 1.49)
    }
    changed = true
    reset.hidden = false
  }
  // A pinch can begin on a pin. Treat it as navigation only after a
  // simple tap, so lifting after a drag never jumps to a different level.
  function pinchSpan() {
    const [a, b] = fingers.values()
    return Math.max(14, Math.hypot(b.x - a.x, b.y - a.y))
  }
  dialog.onpointerdown = (e) => {
    const pin = pins.contains(e.target)
    if (e.button !== 0 || (e.target !== pan && !pin) || fingers.size >= (orbit ? 2 : 1)) return
    if (!fingers.size) swiped = false
    else swiped = true
    e.target.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, pin })
    if (!pin || swiped) pan.setAttribute('data-moving', '')
    if (swiped) preview()
  }
  dialog.onpointermove = (e) => {
    const drag = fingers.get(e.pointerId)
    if (!drag) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (drag.pin && !swiped && Math.hypot(dx, dy) < 7) return
    const span = fingers.size === 2 && pinchSpan()
    drag.x = e.clientX
    drag.y = e.clientY
    if (!dx && !dy) return
    if (!swiped) {
      swiped = true
      preview()
      pan.setAttribute('data-moving', '')
    }
    if (span) return magnify(pinchSpan() / span)
    const speed = 2.36 / Math.min(innerWidth, innerHeight)
    const scale = e.pointerType === 'touch' ? -speed : speed
    turn(dx * scale, dy * scale)
  }
  dialog.onlostpointercapture = (e) => {
    fingers.delete(e.pointerId)
    if (!fingers.size) pan.removeAttribute('data-moving')
  }
  pan.ondblclick = resetView
  practice.onclick = () => {
    if (index && !orbit) dialog.close('practice')
  }
  get('exit').onclick = () => dialog.close()
  get('prev').onclick = () => jump(index - 1)
  get('next').onclick = () => jump(index + 1)
  reset.onclick = () => {
    get('next').focus({ preventScroll: true })
    resetView()
  }
  dialog.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (letters.has(e.code)) keys.add(e.code)
    else if (e.key === 'ArrowLeft') jump(index - 1)
    else if (e.key === 'ArrowRight') jump(index + 1)
    else if (e.key === 'Home') jump(0)
    else if (e.key === 'End') jump(views.length - 1)
    else if (e.code === 'KeyR') resetView()
    else if (e.code === 'KeyO' && !e.repeat) survey()
    else if (orbit && (e.key === '+' || e.key === '=')) magnify(1.22)
    else if (orbit && e.key === '-') magnify(1 / 1.22)
    else if (/^[0-9]$/.test(e.key) && +e.key < views.length) jump(+e.key)
    else return
    e.preventDefault()
  }
  dialog.onkeyup = (e) => keys.delete(e.code)
  window.addEventListener('blur', neutral)
  window.addEventListener('resize', () => {
    changed = true
  })
  dialog.onclose = () => {
    if (dialog.open) return
    neutral()
    drawPlan = null
    mode(false)
    pins.replaceChildren()
    onReturn(
      dialog.returnValue === 'practice' && index
        ? {
            map: map.id,
            stop: index,
            ...(reset.hidden ? {} : { yaw: pose.yaw, pitch: pose.pitch }),
          }
        : null,
    )
  }
  return {
    open,
    close: () => dialog.close(),
    get active() {
      return dialog.open
    },
    render(now, reduced) {
      if (document.hidden) return
      const step = Math.min(0.05, (now - last) / 1000) * 1.75
      last = now
      if (keys.size)
        turn(
          (keys.has('KeyD') - keys.has('KeyA')) * step,
          (keys.has('KeyS') - keys.has('KeyW')) * step,
        )
      if (!changed && (reduced || now < nextFrame)) return
      nextFrame = now + 1000 / 30 - 1
      if (orbit) {
        pose = aerialView(map, orbit, innerWidth / innerHeight)
        if (changed) placePins()
      } else {
        const portrait = Math.min(1, innerWidth / innerHeight)
        // The rig establishes distance from beyond the flare boom. Preserve
        // the lateral span on a portrait display without moving through it.
        const fit = index
          ? Math.max(0.69, Math.sqrt(portrait))
          : map.id === 'oilrig'
            ? Math.min(1, portrait / 1.45)
            : Math.sqrt(portrait)
        pose.fov = Math.min(
          105,
          (2 * Math.atan(Math.tan(((views[index].fov ?? fov) * Math.PI) / 360) / fit) * 180) /
            Math.PI,
        )
      }
      if (changed) drawPlan(pose)
      scene.render(pose, null, now, 0, null, true, marker)
      changed = false
    },
  }
}
