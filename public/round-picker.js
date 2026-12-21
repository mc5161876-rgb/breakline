import { dt } from './arena.js'
import { assetUrl } from './asset-url.js'
import { gearName, primaryChoices, isLeverOrBelt } from './gear-names.js'
import { finishSheet, paintFor } from './wardrobe.js'
import { damageFor, quietRange, smgRange } from './balance.js'
import {
  leverCapacity,
  leverRoundTicks,
  reloadTicks,
  beltCapacity,
  burstSize,
  duelDefaults,
  isSniper,
  sniperCapacity,
  spasCapacity,
  spasPellets,
} from './duel.js'

const hitReference = 'Body hits assume 100 HP and no armor.'
const acceptsSilencer = (name) => name !== 'Spas' && !isLeverOrBelt(name)
const seconds = (ticks) => Math.round(ticks * dt * 100) / 100
const reloadNotes = {
  Lever: `Reload · ${seconds(reloadTicks(duelDefaults, 'Lever'))} s first round · ${seconds(leverRoundTicks)} s each after`,
  Belt: `Reload · ${seconds(reloadTicks(duelDefaults, 'Belt'))} s partial · ${seconds(reloadTicks(duelDefaults, 'Belt', true))} s empty`,
}
const fixedCapacity = { Lever: leverCapacity, Belt: beltCapacity }
const categories = {
  Belt: 'Support',
  Spas: 'Shotgun',
  Swift: 'SMG',
  Surge: burstSize + '-shot burst',
}

// A room can change damage. Compare the actual endpoints of both curves
// before rounding to whole hits, including when only the far count changes.
function bodyStats(name, damage, suppressed) {
  const base = name === 'Swift' ? smgRange : quietRange
  const near = suppressed ? Math.min(base.near, quietRange.near) : base.near
  const far = suppressed ? Math.max(base.far, quietRange.far) : base.far
  const close = damageFor(name, damage, near, suppressed)
  const distant = damageFor(name, damage, far, suppressed)
  const min = Math.ceil(100 / close)
  const max = Math.ceil(100 / distant)
  return {
    hits: min === max ? String(min) : min + '–' + max,
    varies: min !== max,
    range:
      close === distant ? '' : `Damage falls from ${close} at ${near} m to ${distant} at ${far} m.`,
  }
}

function card(name) {
  const key = name.toLowerCase()
  const category = categories[name] ?? (isSniper(name) ? 'Sniper' : 'Rifle')
  return `
    <button type="button" data-pick="${name}" aria-describedby="pick-hit-reference">
      <span class="pick-type">
        <kbd data-key="${key}"></kbd>
        <span class="pick-labels">
          <span>${category}</span>
          <span class="pick-finish" hidden></span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L19 7"/></svg>
      </span>
      <span class="pick-art">
        <img loading="lazy" src="${assetUrl('./pick-' + key + '.png')}" alt="" fetchpriority="low" draggable="false" />
        ${!acceptsSilencer(name) ? '' : `<img loading="lazy" src="${assetUrl('./pick-' + key + '-quiet.png')}" alt="" fetchpriority="low" draggable="false" />`}
      </span>
      <strong>${gearName(name)}</strong>
      <span class="pick-stats"><span></span><span title="${hitReference}"></span></span>
    </button>`
}

// Keep the standard images underneath until the matching print is available.
// A slow or missing sheet must never delay the pick clock or leave an empty
// card. Each sheet contains two primaries per row, normal then silenced.
function finishCards(cards) {
  const sheets = new Map()
  function draw(button, index) {
    const art = button.querySelector('.pick-art')
    const { finish, quiet } = button.dataset
    const sheet = sheets.get(finish)
    if (!sheet?.naturalWidth) {
      art.removeAttribute('data-painted')
      return
    }
    const w = sheet.naturalWidth / 4
    const h = sheet.naturalHeight / Math.ceil(cards.length / 2)
    let canvas = art.querySelector('canvas')
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.setAttribute('aria-hidden', 'true')
      art.append(canvas)
    }
    const column = 2 * (index % 2) + Number(quiet !== undefined)
    const context = canvas.getContext('2d')
    context.clearRect(0, 0, w, h)
    context.drawImage(sheet, column * w, Math.floor(index / 2) * h, w, h, 0, 0, w, h)
    art.setAttribute('data-painted', '')
  }
  return (wardrobe, style, suppressed) => {
    for (const [index, button] of cards.entries()) {
      const name = button.dataset.pick
      const finish = paintFor(wardrobe, name)
      const quiet = acceptsSilencer(name) && name === style && suppressed
      if (
        finish === (button.dataset.finish ?? 'Standard') &&
        quiet === button.hasAttribute('data-quiet') &&
        (finish === 'Standard' || sheets.has(finish))
      )
        continue
      const label = button.querySelector('.pick-finish')
      label.hidden = finish === 'Standard'
      label.textContent = label.hidden ? '' : finish
      button.toggleAttribute('data-quiet', quiet)
      if (label.hidden) delete button.dataset.finish
      else {
        button.dataset.finish = finish
        if (!sheets.has(finish)) {
          const image = new Image()
          sheets.set(finish, image)
          image.onload = () => {
            for (const [i, card] of cards.entries())
              if (card.dataset.finish === finish) draw(card, i)
          }
          image.onerror = () => sheets.delete(finish)
          image.src = assetUrl('./' + finishSheet(finish))
        }
      }
      draw(button, index)
    }
  }
}

const utilityIcons = {
  smoke: 'M6 16a4 4 0 0 1-1-7.9A5.7 5.7 0 0 1 16 7a4.5 4.5 0 1 1 1 9H6ZM6 20h6m3 0h3',
  flash: 'm13 2-1 6 6-4-2 6 6 1-6 3 3 6-7-4-4 6 1-7-7-1 6-4-3-6 6 4Z',
  molotov:
    'M12 22a8 8 0 0 1-7-12c0 2 1 3 2 3C6 8 12 6 11 2c5 2 6 7 5 10 2-1 2-3 2-4a8 8 0 0 1-6 14ZM12 22c-4-2-1-5 1-8 0 3 4 5-1 8Z',
}

function utilitySlot(index) {
  const buttons = Object.entries(utilityIcons).map(
    ([kind, path]) => `
    <button type="button" data-utility="${kind}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>
      ${kind[0].toUpperCase() + kind.slice(1)}
    </button>`,
  )
  return `
    <div role="group" aria-labelledby="pick-utility-${index}" data-utility-slot="${index}">
      <b id="pick-utility-${index}">Utility ${index + 1}</b>
      ${buttons.join('')}
    </div>`
}

// The client owns input, the countdown, and when the selection becomes final.
export function roundPicker({ choose, toggle, confirm, hint, utility }) {
  const root = document.createElement('section')
  root.id = 'round-picker'
  root.hidden = true
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'pick-title')
  root.innerHTML = `
    <div class="pick-body">
      <header>
        <div>
          <div class="eyebrow"></div>
          <h2 id="pick-title" tabindex="-1">Choose your primary</h2>
        </div>
        <div class="pick-score" hidden></div>
        <div class="pick-clock" role="timer" aria-atomic="true">
          Auto-select in <strong></strong>
          <span aria-hidden="true"></span>
        </div>
      </header>
      <div class="pick-grid" role="group" aria-label="Primary">
        ${primaryChoices.map(card).join('')}
      </div>
      <div class="pick-utilities" hidden>
        ${utilitySlot(0)}
        ${utilitySlot(1)}
      </div>
      <footer>
        <button id="pick-silencer" type="button" aria-describedby="pick-comparison">
          <kbd data-key="suppressor"></kbd>
          <span class="pick-switch-label">Silencer<small>Quieter, less damage</small></span>
          <span class="pick-switch" aria-hidden="true"></span>
          <span class="pick-state" aria-hidden="true"></span>
        </button>
        <span class="pick-hit-details" role="status" aria-atomic="true">
          <strong id="pick-comparison"></strong>
          <span id="pick-hit-reference">${hitReference}</span>
          <span id="pick-range-reference" hidden></span>
        </span>
        <button id="pick-confirm" type="button" aria-keyshortcuts="Enter">
          <span></span> <kbd>Enter</kbd>
        </button>
      </footer>
      <div class="pick-play">
        <b>In play</b>
        <span><kbd data-key="primary"></kbd> Primary</span>
        <span><kbd data-key="handgun"></kbd> ${gearName('Cove')}</span>
        <span><kbd data-key="knife"></kbd> <span data-blade-slot="blade"></span></span>
        <span><kbd data-key="karambit"></kbd> <span data-blade-slot="ring"></span></span>
        <span hidden><kbd data-key="utility1"></kbd> Utility 1</span>
        <span hidden><kbd data-key="utility2"></kbd> Utility 2</span>
        <span><kbd data-cycle></kbd> Cycle</span>
        <span><kbd data-crouch></kbd> <span data-stance></span></span>
      </div>
    </div>`
  document.body.append(root)
  const find = (selector) => root.querySelector(selector)
  const clock = find('.pick-clock')
  const range = find('#pick-range-reference')
  const silencer = find('#pick-silencer')
  const use = find('#pick-confirm')
  const cards = [...root.querySelectorAll('[data-pick]')]
  const updateFinishes = finishCards(cards)
  const slots = [...root.querySelectorAll('[data-utility-slot]')]
  for (const button of cards) button.onclick = () => choose(button.dataset.pick)
  for (const [index, slot] of slots.entries()) {
    for (const button of slot.querySelectorAll('button'))
      button.onclick = () => {
        if (slot.dataset.selected !== button.dataset.utility) utility(index, button.dataset.utility)
      }
  }
  silencer.onclick = () => toggle()
  use.onclick = () => confirm()

  // A running clock can update every frame. Only change the DOM on new ticks or choices.
  let last = {}
  function update({
    style,
    wardrobe,
    blade = 'Knife',
    ring = 'Karambit',
    suppressed = false,
    seconds,
    duration = 5,
    grenades = false,
    utilities = ['smoke', 'flash'],
    round,
    roundSummary,
    capacity = duelDefaults.capacity,
    damage,
    mapName,
  }) {
    const tick = seconds == null ? null : Math.ceil(seconds)
    const mode = tick == null ? 'Loadout' : 'Round ' + round
    if (last.tick !== tick || last.duration !== duration) {
      clock.hidden = tick == null
      if (!clock.hidden) {
        clock.querySelector('strong').textContent = tick + 's'
        clock.style.setProperty('--left', tick / duration)
        clock.style.setProperty('--segment', 100 / duration + '%')
      }
    }
    if (roundSummary !== last.roundSummary) {
      const status = find('.pick-score')
      status.hidden = !roundSummary
      status.textContent = roundSummary || ''
    }
    if (last.mapName !== mapName || last.mode !== mode) {
      find('.eyebrow').textContent = [mode, mapName].filter(Boolean).join('  /  ')
    }
    if (last.style !== style) {
      for (const button of cards) button.setAttribute('aria-pressed', button.dataset.pick === style)
      use.querySelector('span').textContent = 'Use ' + gearName(style)
    }
    if (last.suppressed !== suppressed || last.style !== style) {
      root.toggleAttribute('data-quiet', suppressed && acceptsSilencer(style))
      silencer.setAttribute('aria-pressed', !!suppressed)
      find('.pick-state').textContent = suppressed ? 'On' : 'Off'
    }
    if (last.wardrobe !== wardrobe || last.suppressed !== suppressed || last.style !== style)
      updateFinishes(wardrobe, style, suppressed)
    if (last.blade !== blade) find('[data-blade-slot=blade]').textContent = blade
    if (last.ring !== ring) find('[data-blade-slot=ring]').textContent = ring
    if (last.grenades !== grenades) {
      find('.pick-utilities').hidden = !grenades
      for (const key of root.querySelectorAll('[data-key]')) {
        if (key.dataset.key.startsWith('utility')) key.parentElement.hidden = !grenades
        if (!key.parentElement.hidden) {
          const label = hint(key.dataset.key)
          key.textContent = label === '—' ? 'Unbound' : label
        }
      }
      const cycle = find('[data-cycle]')
      const keys = [hint('nextSlot'), hint('prevSlot')].filter((key) => key && key !== '—')
      cycle.parentElement.hidden = !keys.length
      cycle.textContent =
        keys.length === 2 && keys.every((key) => key.startsWith('Wheel ')) ? 'Wheel' : keys[0]
      const toggle = hint('crouch')
      const held = hint('holdCrouch')
      const crouch = find('[data-crouch]')
      const tap = toggle && toggle !== '—'
      crouch.parentElement.hidden = !tap && (!held || held === '—')
      crouch.textContent = tap ? toggle : held
      find('[data-stance]').textContent = tap ? 'Toggle crouch' : 'Hold to crouch'
    }
    if (grenades) {
      for (const [index, slot] of slots.entries()) {
        if (slot.dataset.selected === utilities[index]) continue
        slot.dataset.selected = utilities[index]
        for (const button of slot.querySelectorAll('button'))
          button.setAttribute('aria-pressed', button.dataset.utility === utilities[index])
      }
    }
    if (
      last.capacity !== capacity ||
      last.damage !== damage ||
      last.suppressed !== suppressed ||
      last.style !== style
    ) {
      silencer.hidden = !acceptsSilencer(style)
      find('#pick-hit-reference').textContent =
        style === 'Spas'
          ? 'Best inside 5 m. Load one shell at a time. Fire to interrupt.'
          : hitReference
      for (const button of cards) {
        const name = button.dataset.pick
        const [count, body] = button.querySelector('.pick-stats').children
        if (name === 'Spas') {
          count.textContent = spasCapacity + ' shells'
          body.textContent = spasPellets + ' pellets'
          button.title = body.title = 'Pump action · Best at close range'
          button.removeAttribute('aria-describedby')
          if (style === name) {
            find('#pick-comparison').textContent = 'SPAS-12 · Pump action · Close range'
            range.textContent = ''
            range.hidden = true
          }
          continue
        }
        const info = bodyStats(name, damage, suppressed)
        count.textContent =
          (isSniper(name) ? sniperCapacity : (fixedCapacity[name] ?? capacity)) + ' rounds'
        const label = info.hits === '1' ? ' body hit' : ' body hits'
        body.textContent = info.hits + (info.varies ? ' hits' : label)
        button.title = body.title = [hitReference, info.range, reloadNotes[name]]
          .filter(Boolean)
          .join(' ')
        if (style === 'Spas') button.removeAttribute('aria-describedby')
        else
          button.setAttribute(
            'aria-describedby',
            'pick-hit-reference' + (name === style && info.range ? ' pick-range-reference' : ''),
          )
        if (name !== style) continue
        range.textContent = info.range
        range.hidden = !info.range
        if (reloadNotes[name]) {
          find('#pick-comparison').textContent = gearName(name) + ' · ' + reloadNotes[name]
          continue
        }
        const other = bodyStats(name, damage, !suppressed)
        const difference =
          other.hits === info.hits
            ? ' either way'
            : ' · ' + other.hits + (suppressed ? ' without silencer' : ' with silencer')
        find('#pick-comparison').textContent =
          gearName(name) + ' · ' + info.hits + label + difference
      }
    }
    last = {
      style,
      suppressed,
      wardrobe,
      blade,
      ring,
      tick,
      duration,
      mode,
      capacity,
      damage,
      mapName,
      grenades,
      roundSummary,
    }
  }

  // Start the artwork when joining a room, before a live pick clock.
  // The hidden loadout no longer competes with the initial arena download.
  function prepare() {
    for (const image of root.querySelectorAll('img[loading="lazy"]')) image.loading = 'eager'
  }
  return {
    prepare,
    show(model) {
      prepare()
      update(model)
      if (!root.hidden) return
      root.hidden = false
      root.scrollTop = 0
      find('#pick-title').focus({ preventScroll: true })
    },
    selectShortcut(name) {
      choose(name)
      // Enter acts on the focused card. A prior mouse choice must not reclaim it.
      cards.find((card) => card.dataset.pick === name)?.focus({ preventScroll: true })
    },
    hide() {
      root.hidden = true
      last = {}
    },
    update,
  }
}
