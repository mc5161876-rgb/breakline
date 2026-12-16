import {
  defaults,
  mouseDefaults,
  ranges,
  presets,
  isColor,
  storageKey,
  movementModes,
} from './aim.js'
import { drawCrosshair, previewExtent } from './crosshair.js'
import { duelDefaults } from './duel.js'

const parts = {
  lines: ['Lines', 'color', ['length', 'width', 'gap', 'rotation', 'opacity']],
  dot: ['Center dot', 'dotColor', ['dotSize', 'dotOpacity']],
  ring: ['Ring', 'ringColor', ['radius', 'ringWidth', 'ringOpacity']],
  outline: ['Outline', 'outlineColor', ['outlineWidth', 'outlineOpacity']],
}
const directions = ['top', 'right', 'bottom', 'left']
const palette = {
  Lime: '#d3fb52',
  Cyan: '#66efff',
  White: '#faf8ed',
  Amber: '#ffcb59',
  Rose: '#ff798b',
  Ink: '#081011',
}

function slider(key) {
  const [label, min, max, step = 1, unit = 'px'] = ranges[key]
  const bounds = 'min="' + min + '" max="' + max + '" step="' + step + '"'
  return `<div class="bl-slider">
    <label for="bl-${key}">${label}</label>
    <input id="bl-${key}" type="range" name="${key}" ${bounds}>
    <div class="bl-value"><input type="number" aria-label="${label} value" data-number="${key}" ${bounds}><span>${unit}</span></div>
  </div>`
}

function colorRow(key, title) {
  return `<div class="bl-colors">
    <div class="bl-color">
      <input type="color" name="${key}" aria-label="${title} color" title="Choose a custom color">
      <input type="text" data-hex="${key}" aria-label="${title} hex color" spellcheck="false" maxlength="7">
    </div>
    <div class="bl-palette">${Object.entries(palette)
      .map(
        ([name, color]) =>
          `<button type="button" data-swatch="${color}" style="--swatch:${color}" aria-label="${name}" title="${name}"></button>`,
      )
      .join('')}</div>
  </div>`
}

function layer([key, [name, color, fields]]) {
  const arms = `<div class="bl-shape">
    <div class="bl-arms" role="group" aria-label="Visible arms">
      ${directions.map((key, i) => `<button type="button" data-arm="${key}" aria-label="${key} arm" title="Toggle ${key} arm">${['↑', '→', '↓', '←'][i]}</button>`).join('')}
    </div>
    <label><input type="checkbox" name="rounded">Round ends</label>
  </div>`
  const dot = '<label class="bl-round"><input type="checkbox" name="dotRound">Round dot</label>'
  return `<div class="bl-layer" data-layer="${key}">
    <div class="bl-heading">
      <input type="checkbox" aria-label="Show ${name.toLowerCase()}" name="${key}">
      <button type="button" aria-controls="bl-${key}-body" data-part="${key}">
        ${name}<span class="bl-summary"></span><i aria-hidden="true"></i>
      </button>
    </div>
    <fieldset id="bl-${key}-body" aria-label="${name}">
      ${colorRow(color, name)}
      ${key === 'lines' ? arms : key === 'dot' ? dot : ''}
      ${fields.map(slider).join('')}
    </fieldset>
  </div>`
}

export const menuHTML = `
  <section data-settings>
    <div class="bl-grid">
      <div class="bl-left">
        <div class="bl-preview" data-view="Map">
          <canvas class="bl-scene" aria-hidden="true"></canvas>
          <canvas class="bl-mark" aria-label="Crosshair preview"></canvas>
          <button type="button" data-moving title="Compare standing still with running">Preview run</button>
          <button type="button" data-zoom aria-label="Magnify preview" title="Toggle preview magnification">1×</button>
          <p data-invisible hidden>Crosshair hidden</p>
        </div>
        <div class="bl-backs" role="group" aria-label="Preview background">
          ${['Map', 'Light', 'Dark'].map((label) => `<button type="button" data-bg="${label}">${label}</button>`).join('')}
        </div>
        <div class="bl-movement">
          <div role="group" aria-label="Movement" aria-describedby="bl-motion-help">
            <h3>Movement</h3>
            ${Object.entries(movementModes)
              .map(
                ([key, [name, hint]]) =>
                  `<button type="button" data-movement="${key}" title="${hint}">${name}</button>`,
              )
              .join('')}
          </div>
          <p id="bl-motion-help"></p>
        </div>
        <h3>Presets</h3>
        <div class="bl-presets">
          ${Object.keys(presets)
            .map(
              (name) =>
                `<button type="button" data-preset="${name}"><canvas width="40" height="30" aria-hidden="true"></canvas>${name}</button>`,
            )
            .join('')}
        </div>
        ${slider('sensitivity')}
      </div>
      <div class="bl-layers">${Object.entries(parts).map(layer).join('')}</div>
    </div>
    <div class="bl-controls" hidden>
      <div data-base-speed></div>
      <p>Sets your overall speed. Lower it for slower turns.</p>
      ${slider('verticalScale')}
      <p>Use 1.00× for equal speeds or 0.80× for 20% slower vertical movement.</p>
      <label class="bl-invert"><input type="checkbox" name="invertY">Invert vertical look</label>
      <p data-invert-help></p>
      <div class="bl-speeds" role="group" aria-label="Combined speed">
        <span>Horizontal <strong data-horizontal></strong></span>
        <span>Vertical <strong data-vertical></strong></span>
      </div>
    </div>
    <footer>
      <p data-save role="status"></p>
      <button type="button" data-revert>Undo changes</button>
      <button type="button" data-reset>Reset profile</button>
      <button type="button" class="bl-primary" data-exit>Done</button>
    </footer>
  </section>`

export const profileHTML = `<div class="bl-slots" role="group" aria-label="Crosshair profile">
  Profile ${[1, 2, 3].map((i) => `<button type="button" aria-label="Profile ${i}" data-slot="${i - 1}">${i}</button>`).join('')}
</div>`

export function crosshairMenu(panel, world, state, runningSpread) {
  const find = (s) => panel.querySelector(s)
  const all = (s) => panel.querySelectorAll(s)
  const settings = find('[data-settings]')
  const frame = find('.bl-preview'),
    preview = find('.bl-mark'),
    scene = find('.bl-scene')
  const current = () => state.slots[state.selected]
  const mouseKeys = Object.keys(mouseDefaults)
  const control = find('#bl-sensitivity').closest('.bl-slider')
  const valueOf = (key) => (mouseKeys.includes(key) ? state : current())[key]
  const formatted = (key) => (mouseKeys.includes(key) ? valueOf(key).toFixed(2) : valueOf(key))
  const firstPart = () => ['lines', 'dot', 'ring'].find((k) => current()[k]) || 'lines'
  let mouse = false,
    expanded = 'lines',
    zoom = false,
    moving = false,
    initial,
    saved
  const pressed = (button, on) => button.setAttribute('aria-pressed', String(on))

  for (const button of all('[data-preset]')) {
    const small = button.querySelector('canvas')
    drawCrosshair(small.getContext('2d'), small.width, small.height, presets[button.dataset.preset])
  }

  // Keep a still copy of the actual map behind the controls. No page UI,
  // screenshots on disk or extra WebGL scene are needed for this preview.
  function snapshot() {
    if (world.width && world.height) {
      scene.width = Math.min(1024, world.width)
      scene.height = Math.round((scene.width * world.height) / world.width)
      scene.getContext('2d').drawImage(world, 0, 0, scene.width, scene.height)
    }
  }
  function redraw() {
    if (!panel.open || settings.hidden || mouse) return
    const a = current()
    const w = preview.clientWidth,
      h = preview.clientHeight
    if (!w || !h) return
    preview.width = w
    preview.height = h
    const spread = runningSpread?.() ?? duelDefaults.bloom
    const angle = moving ? spread : 0
    // Fit both states at one scale so toggling the preview never changes the line thickness.
    const extent = previewExtent(a, spread, h)
    const fit = Math.floor((Math.min(w, h) * 5) / extent) / 10
    const scale = Math.min(zoom ? 3 : 1, fit)
    const toggle = find('[data-moving]')
    toggle.textContent = moving ? 'Stop preview' : 'Preview run'
    pressed(toggle, moving)
    find('[data-zoom]').textContent = scale + '×'
    pressed(find('[data-zoom]'), zoom)
    const ctx = preview.getContext('2d')
    ctx.translate(Math.floor(w / 2), Math.floor(h / 2))
    ctx.scale(scale, scale)
    ctx.translate(-Math.floor(w / 2), -Math.floor(h / 2))
    drawCrosshair(ctx, w, h, a, angle)
    find('[data-invisible]').hidden = !!(
      (a.dot && a.dotOpacity) ||
      (a.lines && a.opacity && directions.some((d) => a[d])) ||
      (a.ring && a.ringOpacity)
    )
  }
  new ResizeObserver(redraw).observe(preview)

  function refresh() {
    const aim = current()
    for (const input of all('[data-settings] input[name]')) {
      const key = input.name
      const value = valueOf(key)
      if (input.type === 'checkbox') input.checked = value
      else input.value = value
      if (input.type === 'range') {
        const field = find('[data-number="' + key + '"]')
        if (document.activeElement !== field) field.value = formatted(key)
        if (mouseKeys.includes(key)) input.setAttribute('aria-valuetext', formatted(key) + '×')
        input.style.setProperty(
          '--fill',
          (100 * (value - input.min)) / (input.max - input.min) + '%',
        )
      }
      if (input.type === 'color') {
        const field = find('[data-hex="' + key + '"]')
        if (document.activeElement !== field) field.value = value.toUpperCase()
      }
    }
    find('[data-save]').textContent =
      saved === undefined
        ? 'Changes save on this device'
        : saved
          ? 'Saved on this device'
          : 'Storage unavailable · This tab only'
    if (mouse) {
      find('[data-horizontal]').textContent = formatted('sensitivity') + '×'
      // Two hundredth-precision controls can produce four significant decimals.
      const vertical = state.sensitivity * state.verticalScale
      find('[data-vertical]').textContent =
        vertical.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) +
        '×'
      find('[data-invert-help]').textContent = state.invertY
        ? 'Move the mouse up to look down.'
        : 'Move the mouse up to look up.'
      find('[data-revert]').disabled = mouseKeys.every((key) => state[key] === initial[key])
      return
    }
    for (const b of all('[data-slot]')) pressed(b, +b.dataset.slot === state.selected)
    for (const b of all('[data-movement]')) pressed(b, b.dataset.movement === aim.movement)
    find('#bl-motion-help').textContent = movementModes[aim.movement][1]
    for (const b of all('[data-preset]')) {
      const p = presets[b.dataset.preset]
      pressed(
        b,
        Object.keys(p).every((k) => k === 'movement' || aim[k] === p[k]),
      )
    }
    for (const b of all('[data-arm]')) pressed(b, aim[b.dataset.arm])
    for (const b of all('[data-bg]')) pressed(b, b.dataset.bg === frame.dataset.view)
    for (const b of all('[data-part]')) {
      const key = b.dataset.part,
        open = key === expanded
      b.setAttribute('aria-expanded', String(open))
      const fieldset = find('#bl-' + key + '-body')
      fieldset.hidden = !open
      const color = aim[parts[key][1]]
      for (const swatch of fieldset.querySelectorAll('[data-swatch]'))
        pressed(swatch, swatch.dataset.swatch === color)
      const summary = b.querySelector('.bl-summary')
      summary.textContent = aim[key] ? color.toUpperCase() : 'Off'
      summary.style.setProperty('--chip', aim[key] ? color : 'transparent')
    }
    const before = initial.slots[state.selected]
    find('[data-revert]').disabled =
      state.sensitivity === initial.sensitivity &&
      Object.keys(aim).every((k) => aim[k] === before[k])
    redraw()
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
      saved = true
    } catch {
      saved = false
    }
    refresh()
  }
  function edit(key, value) {
    if (mouseKeys.includes(key)) state[key] = value
    else {
      const aim = current()
      aim[key] = value
      if (key in parts) {
        if (value) expanded = key
      } else if (directions.includes(key)) {
        aim.lines = directions.some((d) => aim[d])
      } else {
        // Editing a hidden layer switches it on, giving immediate feedback.
        aim[expanded] = true
      }
      if (aim.lines && !directions.some((d) => aim[d])) for (const d of directions) aim[d] = true
    }
    save()
  }

  settings.oninput = ({ target: t }) => {
    if (t.type === 'number') {
      if (t.value !== '' && t.validity.valid) edit(t.dataset.number, t.valueAsNumber)
    } else if (t.dataset.hex) {
      const value = t.value.startsWith('#') ? t.value : '#' + t.value
      t.setAttribute('aria-invalid', String(!isColor(value)))
      if (isColor(value)) edit(t.dataset.hex, value.toLowerCase())
    } else if (t.name) {
      edit(
        t.name,
        t.type === 'checkbox' ? t.checked : t.type === 'range' ? t.valueAsNumber : t.value,
      )
    }
  }
  settings.addEventListener('focusout', ({ target: t }) => {
    if (t.dataset.number || t.dataset.hex) {
      // Always restore the last valid value after a partial or invalid entry.
      t.removeAttribute('aria-invalid')
      const key = t.dataset.number || t.dataset.hex
      t.value = t.dataset.hex ? valueOf(key).toUpperCase() : formatted(key)
    }
  })
  for (const field of all('[data-number],[data-hex]')) {
    field.onfocus = () => field.select()
    field.onkeydown = (e) => {
      if (e.key === 'Enter') field.blur()
    }
  }
  for (const b of all('[data-slot]'))
    b.onclick = () => {
      state.selected = +b.dataset.slot
      expanded = firstPart()
      save()
    }
  for (const b of all('[data-part]'))
    b.onclick = () => {
      expanded = expanded === b.dataset.part ? '' : b.dataset.part
      refresh()
    }
  for (const b of all('[data-swatch]')) b.onclick = () => edit(parts[expanded][1], b.dataset.swatch)
  for (const b of all('[data-arm]'))
    b.onclick = () => edit(b.dataset.arm, !current()[b.dataset.arm])
  for (const b of all('[data-bg]'))
    b.onclick = () => {
      frame.dataset.view = b.dataset.bg
      refresh()
    }
  for (const b of all('[data-movement]'))
    b.onclick = () => {
      current().movement = b.dataset.movement
      save()
    }
  find('[data-moving]').onclick = () => {
    moving = !moving
    redraw()
  }
  find('[data-zoom]').onclick = () => {
    zoom = !zoom
    redraw()
  }
  function replace(design) {
    state.slots[state.selected] = { ...design }
    expanded = firstPart()
    save()
  }
  for (const b of all('[data-preset]'))
    b.onclick = () => replace({ ...presets[b.dataset.preset], movement: current().movement })
  function restoreMouse(source) {
    for (const key of mouseKeys) state[key] = source[key]
    save()
  }
  find('[data-reset]').onclick = () => (mouse ? restoreMouse(mouseDefaults) : replace(defaults))
  find('[data-revert]').onclick = () => {
    if (mouse) return restoreMouse(initial)
    state.sensitivity = initial.sensitivity
    replace(initial.slots[state.selected])
  }
  return (mouseOnly) => {
    mouse = mouseOnly
    moving = false
    initial = structuredClone(state)
    // Keep the existing quick slider in Crosshair and use the same input here.
    find(mouse ? '[data-base-speed]' : '.bl-left').append(control)
    find('.bl-grid').hidden = mouse
    find('.bl-controls').hidden = !mouse
    find('[data-reset]').textContent = mouse ? 'Reset mouse' : 'Reset profile'
    expanded = firstPart()
    if (!mouse) snapshot()
    refresh()
    panel.scrollTop = 0
  }
}
