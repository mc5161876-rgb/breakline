import { isSniper, handgunCapacity, spasCapacity, sniperCapacity } from './duel.js'
export function ammoHud($, text, world, touch, hint) {
  return function drawAmmo(p, progress, cycle, hidden, capacityDefault) {
    $('ammo').hidden = hidden
    if ($('ammo').hidden) return
    const loading = progress < 1
    const sniper = isSniper(world.dataset.look)
    const shotgun = !p.sidearm && world.dataset.look === 'Spas'
    const capacity = p.sidearm
      ? handgunCapacity
      : shotgun
        ? spasCapacity
        : sniper
          ? sniperCapacity
          : capacityDefault
    const cycling = cycle < 1
    $('ammo').dataset.cycling = String(cycling)
    text('ammo-count', p.ammo + ' / ' + capacity)
    text(
      'reload-status',
      loading
        ? shotgun
          ? 'Loading shell'
          : 'Reloading'
        : cycling
          ? shotgun
            ? 'Pumping'
            : 'Cycling'
          : p.ammo <= 3 && p.ammo < capacity
            ? touch.enabled
              ? 'Reload'
              : hint('reload') + ' Reload'
            : 'Ammo',
    )
    $('ammo').dataset.reloading = String(loading)
    $('ammo-track').style.setProperty(
      '--fill',
      loading ? progress : cycling ? cycle : p.ammo / capacity,
    )
  }
}
