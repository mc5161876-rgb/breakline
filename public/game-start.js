import { loadCenter } from './scene.js'
import { primaryId, primaryChoices } from './gear-names.js'
import { spawn, eye } from './arena.js'
import { maps } from './maps.js'

export const loadoutKey = 'breakline.loadout'
export async function gameAssets(query) {
  let favorite
  try {
    favorite = JSON.parse(localStorage.getItem(loadoutKey))
  } catch {
    /* optional preference */
  }
  if (query.has('blockout')) return { favorite }
  const center = loadCenter().catch((err) => {
    console.warn('Cover unavailable, using blockout.', err)
    return null
  })
  const equipment = query.has('classic')
    ? null
    : import('./loadout.js')
        .then(async (api) => ({
          ...api,
          assets: await api.loadKit(),
          name:
            primaryId(query.get('look')) ||
            (primaryChoices.includes(favorite?.style) ? favorite.style : 'Delta'),
          suppressed:
            query.has('end') || query.has('look')
              ? query.get('end') === '1'
              : favorite?.suppressed === true,
        }))
        .catch((err) => {
          console.warn('Visual preview unavailable', err)
          return null
        })
  const [pilot, kit] = await Promise.all([center, equipment])
  return { favorite, pilot, preview: pilot && kit }
}

// Draw the selected weapon and a practice target behind the loading screen.
// No input, match clock, audio, or socket runs here. The first menu frame
// clears the target before the canvas becomes visible.
export function preparePlay(scene, map, style) {
  const [p, rival] = [0, 1].map((seat) => ({
    ...spawn(seat, map),
    hp: 100,
    shot: 0,
    lastStyle: style,
    appearance: { style, suppressed: false },
    walk: false,
    reloadProgress: 1,
    reloadTail: 0,
    cycleProgress: 1,
    swingProgress: 1,
  }))
  rival.x = p.x
  rival.z = maps[map].dummyZ
  rival.knife = true
  scene.render({ ...p, y: p.y + eye }, rival, performance.now(), 0, null, false, {
    map,
    practice: { target: rival },
    effects: [],
  })
}
