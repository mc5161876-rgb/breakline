import * as T from './three.js'

// Each stone or bevel has two physical locations in the blade's own
// coordinates. The light catches the first on the way in, the second as
// the wrist opens. A separate inspection beat follows the same engraving.
// prettier-ignore
const stones = {
  Knife:      [0xe2f6ff, .97,  .129,-1.61,  .07,-3.11,   861, .89],
  Machete:    [0xffbe68, 1.12, .248,-2.26, -.32,-5.23,  3610, 1.43],
  Sabre:      [0xffdf80, 1.26, .06,-2.38,   .59,-7.15,  1780, 1.76],
  Crescent:   [0xff9f59, 1.22, .04,-3.94, -1.77,-3.62,  1030, 1.24],
  Butterfly:  [0xbf91ff, .94,  .12,-.88,    .07,-2.86,  1230, .76],
  Karambit:   [0x79e6ff, .91, -.05,1.73,    .76,2.78,   2740, .83],
  Talon:      [0xff9847, .98, -.2,1.64,     1.30,2.76,  3140, .87],
  Orbit:      [0x66ffcc, 1.07, 0,1.56,      1.015,2.955, 2110, 1.06],
  Switchclaw: [0xff87aa, 1.08, 0,1.35,      .73,2.64,   1890, .83],
  Shear:      [0xffc477, 1.03, 0,1.436,     .22,4.53,   1090, 1.12],
  Undertow:   [0x81deff, .95, -.32,1.61,    .01,3.67,   2880, 1.21],
}

const smooth = T.MathUtils.smoothstep
function flare(t, at, radius) {
  return 1 - smooth(Math.abs(t - at), 0, radius)
}

// Sharp four-point reflection with a softer surrounding bloom. Its centre
// follows the actual steel, even during a free rotation, a held input or
// a replay seek. No independent clock and no screen-sized flashes.
export function reflections(group) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const geometry = new T.BufferGeometry()
  const material = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexColors: true,
    toneMapped: false,
    side: T.DoubleSide,
  })
  material.forceSinglePass = true
  const light = new T.Mesh(geometry, material)
  light.name = 'Edge glint'
  light.visible = light.frustumCulled = false
  group.add(light)
  const count = 3,
    spokes = 16,
    stride = (spokes + 1) * 2
  const positions = new T.BufferAttribute(new Float32Array(3 * count * stride), 3)
  const colors = new T.BufferAttribute(new Float32Array(4 * count * stride), 4)
  const indices = []
  for (let j = 0; j < count * 2; j++) {
    const start = j * (spokes + 1)
    for (let k = 0; k < spokes; k++)
      indices.push(start, start + 1 + k, start + 1 + ((k + 1) % spokes))
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', positions.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('color', colors.setUsage(T.DynamicDrawUsage))
  const inverse = new T.Quaternion(),
    tint = new T.Color(),
    point = new T.Vector3(),
    centre = new T.Vector3()
  const white = new T.Color(0xffffff)
  function star(item, i, y, z, size, rotation, stretch) {
    let k = i * stride
    centre.set(0, y, z).multiply(item.scale).applyQuaternion(item.quaternion).add(item.position)
    const gap = 0.106 + (Math.abs(z) < 1.62 ? 0.12 : 0)
    for (let pass = 0; pass < 2; pass++) {
      for (let j = -1; j < spokes; j++) {
        const angle = rotation + (Math.PI * j) / 8
        const radius = j < 0 ? 0 : pass ? (j % 4 === 0 ? 1 : j % 2 === 0 ? 0.27 : 0.089) : 0.46
        point
          .set(size * radius * Math.cos(angle) * stretch, size * radius * Math.sin(angle), gap)
          .applyQuaternion(inverse)
          .add(centre)
        positions.setXYZ(k, point.x, point.y, point.z)
        const color = j < 0 && pass ? white : tint
        const strength = j < 0 ? (pass ? 1.7 : 0.48) : pass && j % 2 ? 0.58 : 0
        colors.setXYZW(k++, color.r, color.g, color.b, strength)
      }
    }
  }
  const finishes = new WeakMap()
  function polished(item, name, t, ms, when) {
    // Roll a moving highlight over the engraved contours. The mirrored
    // pair has a shared enamel and a separate matched inspection pass.
    if (name === 'Shear' || name === 'Undertow') return
    if (!finishes.has(item)) {
      const mesh = item.getObjectByName(name + ' edge')
      finishes.set(item, mesh?.material.userData.sweep)
    }
    const shine = finishes.get(item)
    if (!shine) return
    const first = t > 0.121 && t < 0.71
    // The Sabre highlight is driven by the fingertip in gestures.js.
    if (name === 'Sabre') return
    const wave = first ? smooth(t, 0.121, 0.71) : smooth(ms, when - 151, when + 402)
    const strength = reduced?.matches ? 0 : Math.sin(Math.PI * wave) ** 2
    const position = name === 'Crescent' ? 0.98 - 0.96 * wave : 0.02 + 0.96 * wave
    shine.set(position, strength * (name === 'Switchclaw' ? 1.14 : 0.89))
  }
  function pose(item, t, ms) {
    const name = item.name === 'Shear hook' ? 'Shear' : item.name
    const [color, scale, y, z, h, k, when, aspect] = stones[name]
    polished(item, name, t, ms, when)
    const inlay = flare(ms, when, 149),
      tip = flare(ms, when + 245, 119)
    const back = name === 'Undertow' ? 0.72 : 0.65
    const first = Math.max(inlay, flare(t, 0.265, 0.129))
    const second = Math.max(tip, flare(t, back, 0.108))
    // Track the balisong's actual hinge while it is partially open.
    const wing = name === 'Butterfly' ? item.getObjectByName('Butterfly edge') : null
    const hook = wing?.rotation.x ?? 0
    const tipY = wing
      ? wing.position.y +
        (h - wing.position.y) * Math.cos(hook) -
        (k - wing.position.z) * Math.sin(hook)
      : h
    const tipZ = wing
      ? wing.position.z +
        (h - wing.position.y) * Math.sin(hook) +
        (k - wing.position.z) * Math.cos(hook)
      : k
    light.visible = !!(first || second) && !reduced?.matches
    if (!light.visible) return
    tint.setHex(color)
    inverse.copy(group.quaternion).invert()
    const angle = 0.44 + first * 0.54 - second * 0.37
    star(item, 0, y, z, 0.323 * scale * first, angle, aspect)
    star(item, 1, tipY, tipZ, 0.449 * scale * second, -angle, aspect)
    star(
      item,
      2,
      tipY + (y - tipY) * 0.22,
      tipZ + (z - tipZ) * 0.21,
      0.169 * second * scale,
      0.21 + angle,
      0.86,
    )
    positions.needsUpdate = colors.needsUpdate = true
  }
  return {
    pose,
    clear() {
      light.visible = false
    },
  }
}
