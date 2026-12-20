// Same cut shield on the pickup and the local player's status panel.
export const shield = 'M12 1 22 4V11Q22 18 12 23Q2 18 2 11V4Z'
export const chevron = 'M6 8 12 11 18 8V12L12 16 6 12Z'

// Keep each shortcut with its label as the HUD narrows. Use text nodes so
// readers, copying and the plain-text fallback retain the same line breaks.
export function gearHints(panel, heading, slots, actions = []) {
  const rows = [slots, actions].filter((row) => row.length)
  const text = [heading, ...rows.map((row) => row.join('   '))].join('\n')
  if (panel.textContent === text) return
  const parts = [heading]
  for (const row of rows) {
    for (const [i, label] of row.entries()) {
      const pair = document.createElement('span')
      pair.textContent = label
      parts.push(i ? '   ' : '\n', pair)
    }
  }
  panel.replaceChildren(...parts)
}

export function vitals() {
  const health = document.getElementById('health')
  const label = document.getElementById('life-state')
  const damage = document.getElementById('damage')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const armor = document.createElement('div')
  armor.id = 'armor'
  armor.hidden = true
  armor.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="${shield}"/>
      <path fill="#10252f" d="${chevron}"/>
    </svg>
    <b></b>
    <div><small>Armor</small><div class="armor-track"></div></div>`
  health.append(armor)
  const points = armor.querySelector('b')
  let lastPoints, lastMax, lastOpacity

  return (player, config, msSinceHit = Infinity) => {
    const hp = player?.hp ?? 100
    const value = player?.armor ?? 0
    const max = (config?.damage ?? 34) * 2
    if (value !== lastPoints || max !== lastMax) {
      armor.hidden = value <= 0
      points.textContent = value
      armor.style.setProperty('--capacity', Math.min(1, value / max))
      lastPoints = value
      lastMax = max
    }

    const recovering = hp > 0 && hp < 100 && config?.regen > 0 && player.regenWait === 0
    const status = recovering ? 'Recovering' : hp > 0 && hp <= 33 ? 'Critical' : 'Health'
    if (label.textContent !== status) {
      label.textContent = status
      health.dataset.status = status
    }

    // Hold the crest for a frame even at low FPS. Only opacity changes during decay.
    const wound = (100 - hp) / 100
    const resting = wound * (0.09 + 0.15 * wound)
    const impact = Math.max(0, 1 - Math.max(0, msSinceHit - 45) / 435)
    const peak = reduced.matches ? 0.48 : 1
    const opacity = Math.round(1000 * (resting + (peak - resting) * impact ** 2)) / 1000
    if (opacity !== lastOpacity) damage.style.opacity = lastOpacity = opacity
  }
}
