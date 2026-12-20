import { coverHeight } from './structures.js'
import { vaultFrame } from './vault-panels.js'

// The teller hall, records archive and safe-deposit gallery have different
// footprints. Four entries at each end let a squad split up before contact.
export function vault() {
  const width = 30,
    depth = 44,
    height = 6.4
  const boxes = []
  const box = (x, z, w, d, h, material, y = 0) => boxes.push({ x, z, w, d, h, material, y })
  const wall = (left, near, right, far, material = 'wall') =>
    box((left + right) / 2, (near + far) / 2, right - left, far - near, height, material)
  wall(-15.6, -22.6, 15.6, -22, 'north')
  wall(-15.6, 22, 15.6, 22.6, 'south')
  wall(-15.6, -22, -15, 22)
  wall(15, -22, 15.6, 22)
  box(0, 0, width, depth, 0.12, 'ceiling', height)

  // Security vestibules hide the entire spawn row from opening shots.
  wall(-15, 10.75, -12.1, 11.5)
  wall(-9.3, 10.75, -7.55, 11.5)
  wall(-4.65, 10.75, 3.95, 11.5, 'lobby')
  wall(7.45, 10.75, 9.8, 11.5)
  wall(13.25, 10.75, 15, 11.5)
  wall(-15, -11.5, -13, -10.75)
  wall(-10, -11.5, -7.8, -10.75)
  wall(-3.9, -11.5, 4.85, -10.75, 'lobby')
  wall(7.75, -11.5, 11.05, -10.75)
  wall(13.9, -11.5, 15, -10.75)

  // The wheel faces the public hall. Behind it a dogleg service route
  // turns past two rows of private boxes, with exits around either hinge.
  wall(7.7, -10.75, 8.5, -7.6)
  wall(7.7, -4.4, 8.55, 4.2, 'safe')
  wall(7.7, 7.35, 8.5, 10.75)
  wall(11.45, -5.5, 15, -4.8, 'deposit')
  wall(8.55, 1.15, 11.75, 1.85, 'deposit')
  box(13.72, 6.85, 2, 2.4, 2.3, 'deposit')

  // Multiple breaks in the archive wall open onto the court.
  wall(-8.5, -10.75, -7.8, -5.9)
  boxes.at(-1).panel = 0
  wall(-8.5, -3.1, -7.8, -0.9)
  wall(-8.5, 2, -7.8, 6.7)
  boxes.at(-1).panel = 1
  wall(-8.5, 9.85, -7.8, 10.75)
  box(-13.25, -4.9, 3.5, 1.35, 2.45, 'archive')
  box(-10.15, -0.75, 2.45, 1.6, 2.65, 'archive')
  box(-13.55, 4.5, 2.9, 1.3, 2.25, 'archive')

  // Separate lines of low desks and full-height columns surround the armor.
  box(-3.4, -3.85, 1.3, 1.3, height, 'pillar')
  box(-3.4, 3.85, 1.3, 1.3, height, 'pillar')
  box(3.15, -3.85, 1.3, 1.3, height, 'pillar')
  box(3.15, 3.85, 1.3, 1.3, height, 'pillar')
  box(-1.38, -3.85, 2.74, 1.14, coverHeight, 'desk')
  box(1.4, 3.85, 2.2, 1.14, coverHeight, 'desk')
  box(-9.3, 17.8, 2.1, 3.15, 2.38, 'archive')
  box(10, -17.5, 2.3, 2.65, 2.48, 'deposit')
  box(-10.6, -15.25, 2, 2.15, 1.1, 'pale')
  box(10, 15.05, 2.05, 1.95, 1.08, 'pale')
  box(-1.25, 7.45, 2.25, 1.75, 1.08, 'pale')
  box(1.35, -7.7, 2.25, 1.75, 1.06, 'pale')
  box(-10.4, 5.6, 1.75, 1.8, 1.08, 'pale')
  box(10, -2, 1.8, 1.85, 1.06, 'pale')
  return {
    id: 'vault',
    name: 'Vault',
    interior: true,
    width,
    depth,
    boxes,
    sightBoxes: boxes.flatMap((b) => b.panel == null ? [b] : vaultFrame(b)),
    deck: { inner: width / 2, outer: width / 2, flat: 2, end: 3, top: 0 },
    spawnX: 1.15,
    spawnZ: 19.25,
    dummyZ: 13.8,
  }
}
