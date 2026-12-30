import { blades } from './blade-catalog.js'
import { cosmetics } from './cosmetics.js'
import { gearName, primaryChoices } from './gear-names.js'
import { finishSample } from './gun-finish.js'
import { localKits } from './locker-kits.js'
import { rolePreview } from './role-preview.js'
import { gloveStyles } from './glove-embroidery.js'
import {
  animatedFinishes,
  characterPoses,
  markings,
  outfitName,
  outfits,
  paintable,
  paintFor,
  rigIndex,
  roles,
  roleFor,
  roleName,
  sanitizeWardrobe,
  sexes,
  tones,
  wardrobeOptions,
  withFinish,
  withRole,
} from './wardrobe.js'

const tabs = ['Crew', 'Gear', 'Guns', 'Blades', 'Kits']
const crew = [...outfits, { name: 'Auto', kit: { ...outfits.at(-1).kit, rig: 'Auto' } }]
const sectionFor = (role) => (role?.guest ? 'Guests' : (role?.group ?? 'Originals'))
const sections = [...new Set(roles.map(sectionFor)), 'Originals']
const included = (filter, section) =>
  !filter || section === filter || (filter === 'Everyday' && section === 'Guests')
const fields = {
  rig: 'Body',
  head: 'Headgear',
  vest: 'Carrier',
  suit: 'Outfit color',
  gloves: 'Gloves',
}
const paintNames = {
  Standard: 'Factory finish',
  Regatta: 'Sailing fleet',
  Strata: 'Contour lines',
  Koi: 'Garden pond',
  Disco: 'Neon sunset',
  Gilded: 'Brass compass',
  Polar: 'Northern lights',
  Circuit: 'Circuit board',
  Eclipse: 'Solar corona',
  Pitlane: 'Racing stripes',
  Orchid: 'Orchid garden',
  Viper: 'Diamond scales',
  'Void Bloom': 'Starfield and crystal shards',
  Sunvault: 'Solar dial and ratchet',
  'Sunvault II': 'Solar dial and air valve',
  Riptide: 'Waves and sea spray',
  'Death Knell': 'Ghost trails and iron chains',
}
const titleFor = (look) =>
  outfitName(look) ??
  (look.rig === 'Auto' && ['head', 'vest', 'suit', 'gloves'].every((k) => look[k] === 'Standard')
    ? 'Auto'
    : 'Custom')
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const swatch = (value) => '#' + value.toString(16).padStart(6, '0')

// The small contact sheet is rendered from the actual models by
// test/character-portraits.js. The larger, interactive model is always live.
function portrait(index) {
  const rows = Math.ceil((outfits.length + blades.length + characterPoses.length) / 5)
  const x = (index % 5) * 25,
    y = (Math.floor(index / 5) * 100) / (rows - 1)
  return `<i class="locker-photo" style="background-size:500% ${rows * 100}%;background-position:${x}% ${y}%" aria-hidden="true"></i>`
}
function roleCard(role) {
  const { id, description } = role
  const start = outfits.length + blades.length + characterPoses.findIndex((p) => p.role === id)
  const faces = role.versions.map((_, i) => portrait(start + i))
  return option(
    'role',
    id,
    `<i class="locker-role" aria-hidden="true">${faces.join('')}</i>`,
    description,
    role.name,
  )
}
function roleGroup(name) {
  const guests = name === 'Guests'
  const cards = group(
    name,
    roles.filter((r) => sectionFor(r) === name).map(roleCard),
    guests ? 'locker-cards locker-guests' : 'locker-cards',
    guests ? 'Single version' : name === 'Action' ? 'Edit colors in Gear' : '',
  )
  return `<div class="locker-collection">${cards}</div>`
}
function complexions() {
  return group(
    'Skin tone',
    Object.entries(tones).map(([id, color]) =>
      option(
        'skin',
        id,
        `<i aria-hidden="true" style="background-color:${color === null ? 'transparent' : swatch(color)}"></i>`,
      ),
    ),
    'locker-skin',
  )
}
function facePaint() {
  const shapes = {
    Ember: `<path fill="#c94c2c" d="M1 6 25 2 24 6 4 11Z"/>
      <path stroke="#fff4ce" stroke-width="2" d="m8 2 1.8 8M14 1l1.8 8M20 1l1.8 7"/>`,
    River: `<path stroke="#279f9f" stroke-width="5" d="M2 5q12 10 23-2"/>
      <path stroke="#c3f3fe" stroke-width="1.5" d="M2 1Q12 9 23 1"/>`,
    Dusk: `<path stroke="#222327" stroke-width="9" d="M1 6h25"/>
      <path fill="#edba63" d="m2 6 3-3 3 3-3 3Zm7 0 4-5 4 5-4 5Zm9 0 3-3 3 3-3 3Z"/>`,
    None: `<path stroke="currentColor" stroke-width="1.5" d="M9 2l8 8m0-8-8 8"/>`,
  }
  return group(
    'Face paint',
    markings.map((id) =>
      option(
        'markings',
        id,
        `<svg viewBox="0 0 27 12" width="27" height="12" fill="none" aria-hidden="true">${shapes[id]}</svg>`,
      ),
    ),
    'locker-marks',
  )
}
function finishes(label, ids) {
  return group(
    label,
    ids.map((id) =>
      option(
        'paint',
        id,
        id === 'Standard'
          ? '<i aria-hidden="true" class="locker-stock"></i>'
          : '<canvas width="256" height="144" aria-hidden="true"></canvas>',
        paintNames[id],
      ),
    ),
    'locker-cards',
  )
}
function group(label, choices, kind = '', hint = '') {
  return `<div class="locker-group">
    <div class="locker-label">${label}${hint ? `<small>${hint}</small>` : ''}</div>
    <div class="locker-choices ${kind}" role="group" aria-label="${label}">${choices.join('')}</div>
  </div>`
}
function option(field, id, icon = '', title = id, caption = id) {
  return `<button data-field="${field}" data-option="${id}" title="${title}">${icon}<span>${caption}</span></button>`
}
const gearSections = {
  Character: 'M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM3 21v-2c0-3 4-5 9-5s9 2 9 5v2Z',
  Outfit: 'm8 3-6 3-1 6 4 1 1-3v11h12V10l1 3 4-1-1-6-6-3a4 4 0 0 1-8 0Z',
  Gloves:
    'M6 20v-2l-4-6q-1-3 2-2l3 3V5a1.7 1.7 0 0 1 3.4 0v5-7a1.7 1.7 0 0 1 3.4 0v7-5a1.7 1.7 0 0 1 3.4 0v6-3a1.7 1.7 0 0 1 3.4 0v5l-2 5v3H6Zm0-3h12',
}
function gearMenu() {
  return `<div class="locker-sections" role="group" aria-label="Gear sections">
    ${Object.entries(gearSections)
      .map(
        ([name, path]) => `<button data-gear="${name}" aria-controls="gear-${name}">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>
      ${name}</button>`,
      )
      .join('')}
  </div>`
}
function gearChoices(field) {
  const outfit = field === 'suit'
  const gloves = field === 'gloves'
  return group(
    fields[field],
    wardrobeOptions[field].map((id, i) => {
      if (outfit)
        return option(field, id, '<canvas width="240" height="192" aria-hidden="true"></canvas>')
      if (gloves) {
        const x = (i % 3) * 50,
          y = (Math.floor(i / 3) * 100) / 3
        return option(
          field,
          id,
          `<i class="locker-glove" aria-hidden="true" style="background-position:${x}% ${y}%"></i>`,
          gloveStyles[id] ? id + ' · ' + gloveStyles[id].name : id,
        )
      }
      return option(field, id)
    }),
    outfit || gloves ? 'locker-cards' : '',
    field === 'rig'
      ? 'Auto follows your seat'
      : gloves
        ? '<span id="locker-stitch"></span><button id="locker-try">Try on</button>'
        : outfit
          ? '<span id="locker-dye"></span>'
          : '',
  )
}
function bladesFor(curved) {
  const slot = curved ? 'ring' : 'blade'
  return group(
    curved ? 'Karambit slot' : 'Knife slot',
    blades
      .filter((b) => b.curved === curved)
      .map((blade) =>
        option(slot, blade.id, portrait(outfits.length + blades.indexOf(blade)), blade.kind),
      ),
    'locker-cards',
    `<span class="locker-cycle">Tap <svg viewBox="0 0 24 24" width="18" height="18" fill="none"
        stroke="currentColor" stroke-width="2" role="img" aria-label="switch weapon">
        <path d="M3 7h17l-4-4M21 17H4l4 4"/></svg></span>
      <kbd data-blade-key="${curved ? 'karambit' : 'knife'}"></kbd><span data-equipped="${slot}"></span>`,
  )
}

const arrow = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 12a8 8 0 1 1 3 6M4 5v7h7"/>
  </svg>`

export function wardrobeEditor(
  root,
  { scene, preview, close, equip, hint, ringFirst, editEmotes },
) {
  const editor = document.createElement('div')
  editor.id = 'locker'
  editor.hidden = true
  editor.innerHTML = `
    <div class="locker-stage">
      <div class="locker-title">
        <div class="eyebrow">Breakline · Locker</div>
        <div role="status"><strong></strong><span></span></div>
      </div>
      <div id="locker-model" role="group" aria-label="3D preview. Drag or use arrow keys to turn. Plus and minus to zoom. Home to reset." tabindex="0"></div>
      <button id="locker-stance" title="Change pose in this preview only">Hide gun</button>
      <div class="locker-controls">
        <button id="locker-left" title="Turn left" aria-label="Turn left">${arrow}</button>
        <button id="locker-right" title="Turn right" aria-label="Turn right">${arrow}</button>
        <button id="locker-zoom">Zoom</button>
        <button id="locker-preview"></button>
      </div>
    </div>
    <div class="locker-panel">
      <div class="locker-tabs" role="group" aria-label="Locker categories">
        ${tabs.map((tab) => `<button data-tab="${tab}" aria-controls="locker-${tab}">${tab}</button>`).join('')}
        <button id="locker-emotes" aria-haspopup="dialog">Emotes</button>
      </div>
      <div class="locker-shelf" id="locker-Crew">
        <div class="locker-roster">
          <div role="group" aria-label="Character version">
            ${sexes.map((id) => option('sex', id)).join('')}
          </div>
          <span hidden>Guest character</span>
          <select id="locker-collection" aria-label="Character collection">
            <option value="">All groups</option>
            ${sections.map((name) => `<option>${name}</option>`).join('')}
          </select>
        </div>
        ${sections.slice(0, -1).map(roleGroup).join('')}
        ${group(
          'Originals',
          crew.map(({ name }, i) =>
            option(
              'crew',
              name,
              name === 'Auto'
                ? `<i class="locker-auto" aria-hidden="true">${portrait(i - 2)}${portrait(i - 1)}</i>`
                : portrait(i),
              name === 'Auto' ? 'Base outfit by seat' : name,
            ),
          ),
          'locker-cards',
          'Custom headgear and carriers',
        )}
      </div>
      <div class="locker-shelf" id="locker-Gear">
        ${gearMenu()}
        <div id="gear-Character">
          <div id="locker-standard">
            ${['rig', 'head', 'vest'].map(gearChoices).join('')}
          </div>
          <div id="locker-avatar" hidden>
            ${group(
              'Body',
              sexes.map((id) => option('sex', id)),
              'locker-sex',
            )}
            ${facePaint()}
            ${complexions()}
          </div>
        </div>
        <div id="gear-Outfit">${gearChoices('suit')}</div>
        <div id="gear-Gloves">${gearChoices('gloves')}</div>
      </div>
      <div class="locker-shelf" id="locker-Guns">
        <div class="locker-weapon">
          <div class="locker-label">
            <label for="locker-gun">Weapon</label>
            <span role="status" id="locker-primary-state"></span>
          </div>
          <div>
            <select id="locker-gun" aria-describedby="locker-primary-state">${paintable.map((id) => `<option value="${id}">${gearName(id)}</option>`).join('')}</select>
            <button id="locker-primary" aria-describedby="locker-primary-state"></button>
          </div>
        </div>
        ${finishes('Animated · Custom sounds', animatedFinishes)}
        ${finishes(
          'Classic finishes',
          wardrobeOptions.paint.filter((id) => !animatedFinishes.includes(id)),
        )}
        <button id="locker-copy"></button>
        <p>Finishes preserve weapon stats. Choose Set primary, then Save &amp; equip to switch guns.</p>
      </div>
      <div class="locker-shelf" id="locker-Blades">
        ${bladesFor(false)}${bladesFor(true)}
        <p>Pick one blade to draw it first. Pick both to keep the straight blade first. <span class="locker-cycle">Tap your weapon in play to cycle through both blades. </span>Try four alternating swings in hand. All blades share the same reach, damage and speed.</p>
      </div>
      <div class="locker-shelf" id="locker-Kits"></div>
      <div class="locker-actions">
        <button id="locker-back">Cancel</button>
        <button id="locker-revert" title="Undo all changes">Revert</button>
        <button id="locker-equip">Equip</button>
      </div>
    </div>`
  root.append(editor)
  const get = (selector) => editor.querySelector(selector)
  const all = (selector) => [...editor.querySelectorAll(selector)]
  const options = all('[data-field]')
  const categories = all('[data-tab]')
  const gun = get('#locker-gun')
  const setPrimary = get('#locker-primary')
  const primaryState = get('#locker-primary-state')
  const copy = get('#locker-copy')
  const stage = get('#locker-model')
  const zoomButton = get('#locker-zoom')
  const stance = get('#locker-stance')
  const previewButton = get('#locker-preview')
  const tryOn = get('#locker-try')
  const stitch = get('#locker-stitch')
  let previewFrom = previewButton
  const reset = get('#locker-revert')
  const confirm = get('#locker-equip')
  const roster = get('#locker-Crew')
  const collection = get('#locker-collection')
  const castControls = all('#locker-Crew [data-field=sex]')
  const castGroups = all('#locker-Crew > :not(.locker-roster)')
  const guestTag = get('.locker-roster > span')
  const gear = get('#locker-Gear')
  const gearButtons = all('[data-gear]')
  const portraits = all('#gear-Outfit canvas')
  let gearSection,
    portraitKey,
    pending = []
  function showGear(name) {
    gearSection = name
    for (const button of gearButtons) {
      const selected = button.dataset.gear === name
      button.setAttribute('aria-pressed', String(selected))
      get('#gear-' + button.dataset.gear).hidden = !selected
    }
    gear.scrollTop = 0
    if (tab === 'Gear') {
      autoStance()
      showSelection()
    }
    dirty = true
  }
  for (const button of gearButtons) button.onclick = () => showGear(button.dataset.gear)

  // Use the loaded actor, including custom skin and gear. Keep the nine
  // previews while trying colors and spread readbacks over separate frames.
  function queueOutfits() {
    const look = draft.wardrobe
    const { role, sex, rig, skin, markings, head, vest, gloves } = look
    const key = [role, sex, rig, seat, skin, markings, head, vest, gloves].join('/')
    if (key !== portraitKey) {
      portraitKey = key
      pending = [...portraits]
      for (const canvas of pending) canvas.style.visibility = 'hidden'
    }
  }
  function outfitPreview() {
    const thumbnail = pending.shift()
    if (!thumbnail) return
    scene.view.fittingRoom({
      area: thumbnail,
      thumbnail,
      portrait: 'outfit',
      seat,
      style: 'Delta',
      wardrobe: { ...draft.wardrobe, suit: thumbnail.parentElement.dataset.option },
      angle: 0.34,
      tilt: 0,
      zoom: 1,
      relaxed: 1,
      time: 0,
    })
    thumbnail.style.visibility = ''
  }
  function versions() {
    const role = roleFor(draft.wardrobe)
    const fixed =
      collection.value === 'Guests' || (!!role?.guest && included(collection.value, 'Guests'))
    get('.locker-roster > div').hidden = fixed
    guestTag.hidden = !fixed
    guestTag.textContent = collection.value === 'Guests' ? 'Guest characters' : 'Guest character'
    get('#locker-avatar .locker-group').hidden = !!role?.guest
  }
  collection.onchange = () => {
    for (const [i, shelf] of castGroups.entries())
      shelf.hidden = !included(collection.value, sections[i])
    for (const button of castControls) button.disabled = collection.value === 'Originals'
    versions()
    roster.scrollTop = 0
  }
  function kitUpdate(applied) {
    const section = sectionFor(roleFor(draft.wardrobe))
    if (applied) selectedSlot = null
    if (applied && !included(collection.value, section)) {
      collection.value = section
      collection.onchange()
    }
    sync()
  }
  const kits = localKits(get('#locker-Kits'), titleFor, kitUpdate, () => {
    dirty = true
  })
  const request = rolePreview(get('.locker-stage'), (ready) => {
    confirm.disabled = previewButton.disabled = tryOn.disabled = !ready
    dirty = true
  })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const idle = 1000 / 28
  let saved, draft, seat, tab, slot, pose, area, drag, previous
  // The primary is a separate loadout choice. Kit slots only save cosmetics.
  let originalPrimary, primary, selectedSlot
  function firstCurved() {
    // Editing both slots together retains the original two-slot layout.
    if (draft.blade !== saved.blade && draft.ring !== saved.ring) return false
    if (selectedSlot) return selectedSlot === 'ring'
    if (draft.blade !== saved.blade || draft.ring !== saved.ring)
      return draft.blade === 'Knife' && draft.ring !== 'Karambit'
    return ringFirst()
  }
  let dirty = true,
    samples = false,
    drawnAt = 0
  let relaxed = 0,
    restAt = 0,
    restFrom = 0,
    restTo = 0
  function rest(hidden) {
    restFrom = relaxed
    restTo = Number(hidden)
    restAt = performance.now()
    stance.textContent = hidden ? 'Show gun' : 'Hide gun'
    dirty = true
  }
  // Clear the chest for comparing outfits. A deliberate pose choice
  // takes precedence for the rest of this visit to the Locker.
  let manualStance = false
  function autoStance() {
    const hide = tab === 'Gear' && gearSection === 'Outfit'
    if (!manualStance && hide !== !!restTo) rest(hide)
  }
  stance.onclick = () => {
    manualStance = true
    rest(!restTo)
  }
  const prop = () => tab === 'Guns' || tab === 'Blades'
  const held = () => (tab === 'Guns' ? gun.value : tab === 'Blades' ? draft[slot] : undefined)
  function fit() {
    pose = { angle: prop() ? 0.12 : 0.63, tilt: prop() && held() !== 'Shear' ? -0.19 : 0, zoom: 1 }
    zoomButton.textContent = 'Zoom'
    dirty = true
  }
  function turn(angle, tilt = 0) {
    pose.angle += angle
    pose.tilt = clamp(pose.tilt + tilt, prop() ? -1.24 : -0.7, prop() ? 1.24 : 0.7)
    dirty = true
  }
  function zoom(z) {
    pose.zoom = clamp(z, 1, prop() ? 2.2 : 3.2)
    zoomButton.textContent = pose.zoom > 1 ? 'Fit' : 'Zoom'
    dirty = true
  }
  function layout() {
    area = stage.getBoundingClientRect()
    showSelection()
    dirty = true
  }
  function showSelection() {
    if (editor.hidden || tab === 'Kits' || (tab === 'Gear' && gearSection === 'Character')) return
    const shelf = get('#locker-' + tab)
    const choices = tab === 'Gear' ? get('#gear-' + gearSection) : shelf
    const choice = choices.querySelector(
      tab === 'Blades'
        ? '[data-showing]'
        : '.locker-cards [aria-pressed=true]:not([data-option=Auto])',
    )
    if (!choice?.offsetWidth) return
    const box = choice.getBoundingClientRect()
    const viewport = shelf.getBoundingClientRect()
    const header =
      tab === 'Gear'
        ? gearSection === 'Gloves'
          ? get('#gear-Gloves .locker-label')
          : get('.locker-sections')
        : shelf.querySelector('.locker-roster, .locker-weapon')
    const top = header?.getBoundingClientRect().bottom ?? viewport.top
    let start = box.top
    if (tab === 'Blades' || choice.matches(':nth-child(-n+3)')) {
      const label = choice.closest('.locker-group').getBoundingClientRect().top
      if (box.bottom - label + 12 <= viewport.bottom - top) start = label
    }
    if (box.bottom + 8 > viewport.bottom) shelf.scrollTop += box.bottom + 8 - viewport.bottom
    else if (start - 8 < top) shelf.scrollTop += start - 8 - top
  }
  new ResizeObserver(layout).observe(stage)
  get('#locker-left').onclick = () => turn(-Math.PI / 4)
  get('#locker-right').onclick = () => turn(Math.PI / 4)
  zoomButton.onclick = () => zoom(pose.zoom > 1 ? 1 : prop() ? 1.55 : 2.42)
  stage.onkeydown = (e) => {
    const move = {
      ArrowLeft: () => turn(-0.2),
      ArrowRight: () => turn(0.2),
      ArrowUp: () => turn(0, 0.12),
      ArrowDown: () => turn(0, -0.12),
      '+': () => zoom(pose.zoom + 0.18),
      '=': () => zoom(pose.zoom + 0.18),
      '-': () => zoom(pose.zoom - 0.18),
      Home: fit,
    }
    if (Object.hasOwn(move, e.key)) {
      move[e.key]()
      e.preventDefault()
    }
  }
  stage.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    drag = e.pointerId
    previous = e
    stage.setPointerCapture(drag)
  }
  stage.onpointermove = (e) => {
    if (e.pointerId !== drag) return
    turn(
      ((e.clientX - previous.clientX) * 5) / area.width,
      ((e.clientY - previous.clientY) * 1.8) / area.height,
    )
    previous = e
  }
  stage.onlostpointercapture = () => {
    drag = previous = null
  }
  stage.onwheel = (e) => {
    if (e.ctrlKey || e.metaKey) return
    zoom(pose.zoom * Math.exp(-e.deltaY * 0.0021))
    e.preventDefault()
  }

  function sync() {
    const look = draft.wardrobe
    const role = roleFor(look)
    queueOutfits()
    request.show(look)
    if (role && !role.guest) roster.dataset.sex = look.sex
    versions()
    get('[data-option="Claus"] span').textContent = roleName(
      roleFor({ role: 'Claus' }),
      roster.dataset.sex,
    )
    get('#locker-standard').hidden = !!role
    get('#locker-avatar').hidden = !role
    get('.locker-marks').closest('.locker-group').hidden = !look.markings
    get('#locker-Crew .locker-label small').textContent = look.markings
      ? 'Face paint in Gear'
      : 'Edit colors in Gear'
    const name = titleFor(look)
    const base = wardrobeOptions.rig[1 + rigIndex(look, seat)]
    const blade = blades.find((b) => b.id === draft[slot])
    get('#locker-dye').textContent = look.suit
    stitch.textContent = gloveStyles[look.gloves]?.name ?? ''
    tryOn.setAttribute('aria-label', 'Try on ' + look.gloves + ' gloves with ' + blade.name)
    tryOn.title = 'View gloves in hand · ' + blade.name
    let title = name,
      description = [
        look.rig === 'Auto' ? base + ' by seat' : name !== base ? base : 'Original',
        look.head === 'Standard' ? '' : look.head,
        look.vest === 'Standard' ? '' : look.vest,
      ]
        .filter(Boolean)
        .join(' · ')
    if (role) description = role.guest ? 'Guest character' : look.sex + ' · ' + role.description
    if (tab === 'Guns') {
      title = paintFor(look, gun.value)
      description = gearName(gun.value) + ' · ' + paintNames[title]
      const staged = primary !== originalPrimary
      const sidearm = gun.value === 'Cove'
      const label = (staged ? 'Next primary · ' : 'Primary · ') + gearName(primary)
      if (primaryState.textContent !== label) primaryState.textContent = label
      setPrimary.disabled = sidearm || (!staged && gun.value === primary)
      setPrimary.textContent = sidearm
        ? 'Sidearm'
        : gun.value !== primary
          ? 'Set primary'
          : staged
            ? 'Undo switch'
            : '✓ Primary'
      for (const option of gun.options)
        option.textContent = gearName(option.value) + ' · ' + paintFor(look, option.value)
      copy.disabled = paintable.every((id) => paintFor(look, id) === title)
      copy.textContent = copy.disabled ? title + ' on all guns' : 'Apply ' + title + ' to all guns'
    } else if (tab === 'Blades') {
      title = blade.name
      description = blade.description
      for (const key of all('[data-blade-key]')) {
        const curved = key.nextElementSibling.dataset.equipped === 'ring'
        key.dataset.bladeKey = curved === firstCurved() ? 'knife' : 'karambit'
        const label = hint(key.dataset.bladeKey)
        key.textContent = label === '—' ? 'Unbound' : label
        const item = key.nextElementSibling
        item.textContent = draft[item.dataset.equipped]
      }
    }
    get('.locker-title strong').textContent = title
    editor.toggleAttribute('data-guest', !!role?.guest && !prop())
    get('.locker-title span').textContent = description
    previewButton.textContent =
      tab === 'Blades' ? 'Inspect & swing' : prop() ? 'Inspect in hand' : 'Watch movement'
    const changed =
      kits.changed ||
      primary !== originalPrimary ||
      firstCurved() !== ringFirst() ||
      JSON.stringify(saved) !== JSON.stringify(draft)
    reset.disabled = !changed
    confirm.textContent = changed ? 'Save & equip' : 'Equip'
    confirm.toggleAttribute('data-pending', changed)
    if (tab === 'Kits') kits.update()
    for (const choice of options) {
      const { field, option } = choice.dataset
      let value = look[field]
      if (field === 'crew') value = name
      else if (field === 'sex') value = roster.dataset.sex
      else if (field === 'blade' || field === 'ring') value = draft[field]
      else if (field === 'paint') value = paintFor(look, gun.value)
      choice.setAttribute('aria-pressed', String(value === option))
      const showing = field === slot && value === option
      choice.toggleAttribute('data-showing', showing)
      if (showing) choice.setAttribute('aria-description', 'Shown in the preview')
      else choice.removeAttribute('aria-description')
    }
    showSelection()
    dirty = true
  }
  function setTab(next) {
    if (!samples && next === 'Guns') {
      for (const canvas of all('#locker-Guns canvas'))
        finishSample(canvas, canvas.parentElement.dataset.option)
      samples = true
    }
    const refit = tab !== next && (prop() || next === 'Guns' || next === 'Blades')
    tab = next
    autoStance()
    editor.toggleAttribute('data-prop', prop())
    stance.hidden = prop()
    if (refit) fit()
    for (const button of categories) {
      const current = tab === button.dataset.tab
      button.setAttribute('aria-pressed', String(current))
      get('#locker-' + button.dataset.tab).hidden = !current
    }
    sync()
  }
  for (const button of categories) button.onclick = () => setTab(button.dataset.tab)
  for (const choice of options)
    choice.onclick = () => {
      const { field, option } = choice.dataset
      const look = draft.wardrobe
      if (field === 'crew') {
        const preset = crew.find((o) => o.name === option).kit
        draft.wardrobe = sanitizeWardrobe({ ...look, ...preset, role: undefined })
      } else if (field === 'role') {
        draft.wardrobe = withRole(look, option, roster.dataset.sex)
      } else if (field === 'sex') {
        const shown = tab === 'Crew' && collection.value
        const next =
          !shown || roleFor(look)?.group === shown
            ? (look.role ?? roles[0].id)
            : roles.find((r) => r.group === shown)?.id
        draft.wardrobe = withRole(look, next, option)
      } else if (field === 'blade' || field === 'ring') {
        selectedSlot = slot = field
        draft[slot] = option
        fit()
      } else if (field === 'paint') draft.wardrobe = withFinish(draft.wardrobe, gun.value, option)
      else draft.wardrobe[field] = option
      sync()
    }
  gun.onchange = sync
  setPrimary.onclick = () => {
    primary = gun.value === primary ? originalPrimary : gun.value
    sync()
  }
  copy.onclick = () => {
    draft.wardrobe = withFinish(draft.wardrobe, 'all', paintFor(draft.wardrobe, gun.value))
    sync()
  }
  reset.onclick = () => {
    selectedSlot = null
    Object.assign(draft, cosmetics(saved))
    primary = originalPrimary
    collection.value = ''
    collection.onchange()
    kits.revert()
    sync()
    categories[tabs.indexOf(tab)].focus()
  }
  get('#locker-emotes').onclick = () => {
    previewFrom = get('#locker-emotes')
    editEmotes(draft.wardrobe)
  }
  get('#locker-back').onclick = () => close()
  confirm.onclick = () => {
    const kitsSaved = kits.save() !== false
    equip(cosmetics(draft), kitsSaved, firstCurved(), !!selectedSlot)
    close(primary === originalPrimary ? undefined : primary)
  }
  tryOn.onclick = () => {
    previewFrom = tryOn
    preview(slot === 'blade' ? 'blade' : 'pov', primary)
  }
  previewButton.onclick = () => {
    previewFrom = previewButton
    const camera =
      tab === 'Guns'
        ? gun.value === 'Cove'
          ? 'sidearm'
          : 'gun'
        : tab === 'Blades'
          ? slot === 'blade'
            ? 'blade'
            : 'pov'
          : null
    preview(camera, tab === 'Guns' ? gun.value : primary)
  }
  function resume() {
    editor.hidden = false
    root.setAttribute('data-locker', '')
    root.setAttribute('aria-label', 'Locker')
    layout()
  }
  return {
    get active() {
      return !editor.hidden
    },
    stageBlade(choice) {
      selectedSlot = slot = choice.curved ? 'ring' : 'blade'
      draft[slot] = choice.id
      setTab('Blades')
      fit()
      get('#locker-Blades [data-showing]').focus({ preventScroll: true })
    },
    open(value, current) {
      selectedSlot = null
      draft = value
      saved = cosmetics(value)
      seat = current.seat
      kits.open(draft, seat)
      originalPrimary = primaryChoices.includes(current.style) ? current.style : 'Delta'
      gun.value = primary = originalPrimary
      slot = current.karambit ? 'ring' : 'blade'
      relaxed = 0
      rest(false)
      roster.dataset.sex ??= sexes[0]
      request.show(null)
      collection.value = ''
      collection.onchange()
      manualStance = false
      showGear('Outfit')
      setTab('Crew')
      fit()
      for (const shelf of all('.locker-shelf')) shelf.scrollTop = 0
      resume()
      categories[0].focus({ preventScroll: true })
    },
    hide() {
      editor.hidden = true
      root.removeAttribute('data-locker')
      root.setAttribute('aria-label', 'Character preview')
    },
    resume() {
      resume()
      previewFrom.focus({ preventScroll: true })
    },
    render() {
      const now = performance.now()
      if (
        !request.ready ||
        document.hidden ||
        (!dirty && (reduced.matches || now - drawnAt < idle))
      )
        return
      if (tab === 'Kits') kits.portraits(scene.view)
      const comparing = tab === 'Gear' && gearSection === 'Outfit'
      if (comparing) outfitPreview()
      const duration = Math.abs(restTo - restFrom) * 590
      const progress = reduced.matches || !duration ? 1 : clamp((now - restAt) / duration, 0, 1)
      relaxed = restFrom + (restTo - restFrom) * progress
      scene.view.fittingRoom({
        area,
        seat,
        wardrobe: draft.wardrobe,
        style: tab === 'Guns' && gun.value !== 'Cove' ? gun.value : primary,
        itemId: held(),
        relaxed,
        gun: tab === 'Guns',
        ...pose,
        time: reduced.matches ? 0 : now,
      })
      drawnAt = now
      dirty = comparing && pending.length > 0
    },
  }
}
