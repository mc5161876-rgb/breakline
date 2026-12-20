import { sections } from './arena-sections.js'
import { perimeter } from './perimeter.js'
import { renderStructures } from './land-structures.js'
import { ridgelineScenery } from './land-ridgeline.js'
import { vaultScenery } from './land-vault.js'
import { hollowScenery } from './land-hollow.js'
import { blackoutScenery } from './land-blackout.js'
import { exchangers } from './land-exchangers.js'
import { cableWorks } from './land-cable.js'
import { flareScenery } from './land-flare.js'
import { canopyScenery } from './land-canopy.js'
import { summitScenery } from './land-summit.js'
import { breakwaterScenery } from './land-breakwater.js'
import { noelScenery } from './land-noel.js'
import { solsticeScenery } from './land-solstice.js'
import { oilrigScenery } from './land-oilrig.js'
import { freighterScenery } from './land-freighter.js'
import { decking } from './decking.js'
import { trackBed } from './track-bed.js'
import { life } from './life.js'
import { lightVolume } from './bounce.js'
import * as T from './three.js'
import { kit } from './land-kit.js'
import { horizon } from './horizon.js'
import { canvas, texture } from './land-surface.js'
import { marketScenery } from './land-mercato.js'
import { worksScenery } from './land-works.js'

function ground(scene, k, map, market, alpine) {
  const { box, add, local } = k
  const {
    width,
    depth,
    boxes,
    deck: { flat, end, inner, outer, top },
  } = map
  const type = market ? 'paving' : 'slab'
  const floor =
    map.id === 'flare'
      ? 0xe5b979
      : map.id === 'canopy'
        ? 0xcbbea1
        : market
          ? 0xe7c799
          : alpine
            ? 0xa3acb0
            : 0xb8b7ae
  const edge = map.id === 'canopy' ? 0xf1dea0 : market ? 0xa64727 : 0xf8bc42
  box(0, -0.08, 0, width, 0.16, depth, floor, type)
  const shape = new T.Shape()
  shape.moveTo(-end, 0)
  shape.lineTo(-flat, top)
  shape.lineTo(flat, top)
  shape.lineTo(map.deck.single ? flat : end, 0)
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, { depth: outer - inner, bevelEnabled: false })
  const gradient = Math.atan2(top, end - flat)
  for (const s of [-1, 1]) {
    add(
      geo,
      map.deck.single ? s * inner : s === 1 ? inner : -outer,
      0,
      0,
      1,
      1,
      1,
      market ? 0xd8b381 : 0x85949c,
      type,
      ((map.deck.single ? s : 1) * Math.PI) / 2,
    )
    for (const offset of [0.14, 0.31]) {
      const w = offset === 0.14 ? 0.12 : 0.04
      const x = s * (inner + offset)
      box(x, top + 0.006, 0, w, 0.009, flat * 2, edge)
      for (const t of map.deck.single ? [s] : [-1, 1]) {
        box(
          x,
          top / 2 + 0.006,
          (t * (flat + end)) / 2,
          w,
          0.009,
          Math.hypot(end - flat, top),
          edge,
          'grain',
          0,
          t * gradient,
        )
        if (offset === 0.14)
          for (let j = 0; j < 7; j++) {
            box(
              s * (inner + 0.4 + (j * (outer - inner - 0.5)) / 7),
              0.006,
              t * (end + 0.26),
              0.27,
              0.009,
              0.18,
              edge,
              'grain',
              0.35 * s * t,
            )
          }
      }
    }
    if (market) {
      // Tiled risers across the ramp and a tiled string course on the alley wall.
      const steps = 32
      for (let j = 0; j < steps; j++) {
        const f = (j + 0.5) / steps
        const z = s * (end - f * (end - flat)),
          y = f * top
        box(
          (s * (inner + outer)) / 2,
          y + 0.006,
          z,
          outer - inner,
          0.009,
          0.029,
          0x9d693d,
          'grain',
          0,
          s * gradient,
        )
        for (const x of [inner, outer]) {
          box(s * x, y / 2, z, 0.01, y - 0.05, 0.026, 0xb17440)
        }
      }
      for (const x of [inner + 0.16, outer - 0.16])
        box(
          s * x,
          top / 2 + 0.008,
          (s * (end + flat)) / 2,
          0.165,
          0.011,
          Math.hypot(end - flat, top),
          0xc77345,
          'cast',
          0,
          s * gradient,
        )
      box(s * outer, top - 0.13, 0, 0.04, 0.23, flat * 2, 0xc78756)
      box((s * (inner + outer)) / 2, top - 0.13, -s * flat, outer - inner, 0.23, 0.04, 0xc78756)
      continue
    }
    for (let i = -flat + 0.45; i < flat; i += 1.25)
      box(s * (inner - 0.012), top / 2, i, 0.035, top, 0.055, market ? 0xac8059 : 0x627580)
    local(s * inner, 0, 0, (-s * Math.PI) / 2, () => {
      box(0, top - 0.12, 0.018, flat * 2, 0.14, 0.045, market ? 0xf1d99e : 0x65757d)
    })
  }
  // Soft contact under solids, including the seam along each deck.
  function shade(w, d, x, y, z, rects) {
    const px = 32,
      c = canvas(Math.round(w * px), Math.round(d * px))
    c.scale(px, px)
    c.translate(w / 2 - x, d / 2 - z)
    for (const b of rects)
      for (let i = 1; i <= 12; i++) {
        const margin = 0.003 * i * i
        c.fillStyle = 'rgba(29,21,15,.029)'
        c.fillRect(
          b.x - b.w / 2 - margin,
          b.z - b.d / 2 - margin,
          b.w + 2 * margin,
          b.d + 2 * margin,
        )
      }
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: texture(c),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    )
    mesh.material.map.wrapS = mesh.material.map.wrapT = T.ClampToEdgeWrapping
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, y + 0.001, z)
    scene.add(mesh)
  }
  const rects = boxes.filter((b) => !b.y)
  for (const s of [-1, 1]) {
    rects.push({
      x: (s * (inner + outer)) / 2,
      z: market ? (s * (end - flat)) / 2 : 0,
      w: outer - inner,
      d: market ? end + flat - 0.25 : end * 2 - 0.3,
    })
    shade(
      outer - inner,
      flat * 2,
      (s * (inner + outer)) / 2,
      top,
      0,
      boxes.filter((b) => b.y && s * b.x > 0),
    )
  }
  const bridge = boxes.find((b) => b.material === 'bridge')
  if (bridge)
    shade(
      bridge.w,
      bridge.d,
      0,
      top,
      0,
      boxes.filter((b) => b.y === top && Math.abs(b.x) < inner),
    )
  shade(width, depth, 0, 0, 0, rects)
}

function nightLights(scene, id) {
  if (id !== 'hollow' && id !== 'blackout' && id !== 'noel') return
  const manor = id === 'hollow'
  const fixtures =
    id === 'noel'
      ? [
          [2.7, 2.7, 1.4, 0xffb953, 54, 9],
          [5.6, 3.5, -1.95, 0xff8f45, 49, 9],
          [-8.73, 6.58, 0.24, 0xffb761, 22, 10],
          [0, 2.45, 12.18, 0xff9955, 42, 9],
          [0, 2.45, -12.18, 0xff9955, 42, 9],
        ]
      : manor
        ? [
            [0, 1.35, 5.9, 0xff7134, 42, 9],
            [0, 5.45, -4.73, 0xffb45e, 19, 9],
            [0, 4.3, 0, 0x8ca4e8, 14, 10],
            [10.8, 4, 0, 0x7badff, 48, 11],
            [-10.8, 4, 0, 0x7badff, 48, 11],
          ]
        : [
            [0, 4.1, 0, 0x95edec, 46, 14],
            [-13, 3.75, -0.85, 0x94f7ed, 47, 11],
            [15.55, 3.24, 0, 0xff2716, 37, 10],
            [0, 3.12, 12.62, 0xff331a, 34, 10],
            [0, 3.12, -12.62, 0xff331a, 34, 10],
          ]
  const lights = fixtures.map(([x, y, z, color, power, range]) => {
    const light = new T.PointLight(color, power, range)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  })
  return {
    update(t) {
      // Lamps fade independently. Even at the low point, exit routes and
      // silhouettes stay lit. Reduced motion supplies a fixed clock.
      const power = (i, amount) => {
        lights[i].intensity = fixtures[i][4] * amount
      }
      if (id === 'noel') {
        power(0, 0.9 + 0.1 * Math.cos(t * 1.9))
        power(1, 0.93 + 0.07 * Math.sin(t * 1.37))
      } else if (manor) {
        power(
          0,
          1 + 0.105 * Math.sin(t * 4.2) + 0.071 * Math.sin(t * 7.1) + 0.04 * Math.sin(t * 10.22),
        )
        power(1, 0.87 + 0.1 * Math.sin(t * 3.2) + 0.08 * Math.sin(t * 5.59))
        power(2, 0.76 + 0.24 * Math.cos(t * 1.4))
      } else {
        const dip = (phase) => Math.max(0, Math.cos(phase)) ** 16
        power(0, 1 - 0.72 * dip(t * 0.91 + 2.1))
        power(1, 1 - 0.67 * dip(t * 1.13 + 0.6))
        power(2, 0.81 + 0.18 * Math.sin(2.43 * t))
        power(3, 0.84 + 0.16 * Math.sin(2.1 * t))
        power(4, 0.84 + 0.16 * Math.sin(2.1 * t))
      }
    },
    clear() {
      for (const lamp of lights) {
        lamp.removeFromParent()
        lamp.dispose()
      }
    },
  }
}

export function buildLandscape(scene, map, pilot, sun, hemi, keep) {
  const alpine = map.id === 'highline' || map.id === 'summit',
    market = map.id === 'mercato'
  const clock = horizon(scene, map, sun, hemi)
  const k = kit(
    scene,
    keep,
    map.id === 'oilrig',
    ['spillway', 'oilrig', 'highline', 'ridgeline', 'summit', 'canopy'].includes(map.id),
  )
  const standard =
    !map.terrain &&
    !map.interior &&
    !['flare', 'noel', 'solstice', 'freighter', 'oilrig'].includes(map.id)
  if (standard) ground(scene, k, map, market, alpine)
  const base = map.structures ? { ...map, boxes: map.boxes.filter((b) => !b.detail) } : map
  if (map.id === 'noel') noelScenery(k, base, scene)
  else if (map.id === 'solstice') solsticeScenery(k, base, scene, clock)
  else if (map.id === 'oilrig') oilrigScenery(k, base, scene, clock)
  else if (map.id === 'freighter') freighterScenery(k, base, scene)
  else if (market) marketScenery(k, base)
  else if (map.id === 'summit') summitScenery(k, base)
  else if (map.id === 'breakwater') breakwaterScenery(k, base)
  else if (map.id === 'flare') flareScenery(k, base, scene, clock)
  else if (map.id === 'canopy') canopyScenery(k, base)
  else if (map.id === 'ridgeline') ridgelineScenery(k, base)
  else if (map.id === 'vault') vaultScenery(k, base)
  else if (map.id === 'hollow') hollowScenery(k, base, scene)
  else if (map.id === 'blackout') blackoutScenery(k, base, scene)
  else worksScenery(k, base, pilot, scene)
  perimeter(k, map)
  const fans = map.id === 'flare' && exchangers(k, map)
  const trolleys = map.cables && cableWorks(k, map.cables)
  renderStructures(k, map)
  k.finish()
  if (standard) decking(scene, map, keep)
  trackBed(scene, map, keep)
  const freeVolume = lightVolume(scene, map)
  sections(scene, map)
  // The terrain group owns only renderable geometry. Mount local lamps on
  // its parent so they can be removed before a delayed resource release.
  const lamps = nightLights(scene.parent, map.id)
  const living = life(scene, map)
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  // The caller owns the shared centre model and both scene lights.
  const owned = scene.children.filter((m) => m !== pilot)
  // Detach immediately. A map swap can release the previous materials just
  // after the next render so Three can reuse identical shader programs.
  function dispose(defer = false) {
    lamps?.clear()
    for (const mesh of owned) mesh.removeFromParent()
    if (pilot?.parent === scene) scene.remove(pilot)
    if (defer) return release
    release()
  }
  function release() {
    freeVolume()
    trolleys?.dispose()
    // Window pairs and lamp clusters can share geometry and materials.
    const resources = new Set()
    for (const { geometry, material } of owned) {
      resources.add(geometry)
      if (material.map && !material.map.userData.sharedSurface) resources.add(material.map)
      resources.add(material)
    }
    for (const resource of resources) resource.dispose()
  }
  dispose.update = (now, pov, others) => {
    trolleys?.update(pov, others)
    clock.value = reduced?.matches ? 0 : now * 0.001
    if (fans) fans(clock.value)
    living(clock.value)
    lamps?.update(clock.value)
  }
  return dispose
}
