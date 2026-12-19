import * as T from './three.js'
import { dt } from './arena.js'
import { snapshotTicks } from './duel.js'

const charcoal = 0x1a2028,
  black = 0x080b10,
  slate = 0x404750,
  steel = 0x969b9e,
  orange = 0xff4615,
  amber = 0xffba4b

// Bake the rigid pieces into one draw per object. The bright paint gets a
// little self-illumination so the lenses and flare read on the night maps.
function model(name) {
  const points = [],
    normals = [],
    shades = [],
    indices = []
  const color = new T.Color()
  function add(geometry, hex, x, y, z) {
    const { position, normal } = geometry.attributes
    const start = points.length / 3
    normals.push(...normal.array)
    color.setHex(hex)
    for (let i = 0; i < position.count; i++) {
      points.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z)
      shades.push(color.r, color.g, color.b)
    }
    for (let i = 0; i < (geometry.index?.count ?? position.count); i++)
      indices.push(start + (geometry.index ? geometry.index.getX(i) : i))
  }
  return {
    add,
    mesh() {
      const geometry = new T.BufferGeometry()
      for (const [key, data] of [
        ['position', points],
        ['normal', normals],
        ['color', shades],
      ])
        geometry.setAttribute(key, new T.Float32BufferAttribute(data, 3))
      geometry.setIndex(indices)
      const material = new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.48,
        metalness: 0.34,
      })
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.87,1.,diffuseColor.r);`,
        )
      }
      const item = new T.Mesh(geometry, material)
      item.name = name
      item.scale.setScalar(0.001)
      return item
    },
  }
}

function respirator() {
  const { add, mesh } = model('Filter hood')
  const shell = (w, h, d, segments = 20) => new T.SphereGeometry(1, segments, 14).scale(w, h, d)
  // Millimetres relative to the centerline of the helmet. Both avatars
  // share a torso pivot but differ slightly in cap width and head offset.
  add(shell(132, 151, 159), charcoal, 0, 1652, -101)
  add(shell(134, 104, 162), slate, 0, 1712, -102)
  add(new T.CylinderGeometry(131, 138, 21, 24).scale(1, 1, 1.23), black, 0, 1700, -103)
  add(new T.CylinderGeometry(135, 135, 7, 24).scale(1, 1, 1.24), orange, 0, 1707, -103)
  for (let j = -2; j <= 2; j++) {
    const x = 16 * j
    add(new T.BoxGeometry(8, 6, 12), j === 0 ? orange : black, x, 1743, -256 + 2 * Math.abs(j))
  }
  add(shell(89, 82, 75), black, 0, 1587, -200)
  add(shell(47, 65, 67, 12), slate, 0, 1577, -218)
  for (let j = -2; j <= 2; j++)
    add(
      new T.BoxGeometry(43 - 4 * Math.abs(j), 5, 12),
      black,
      0,
      1571 + 10 * j,
      -281 + Math.abs(j) * 3,
    )
  for (const s of [-1, 1]) {
    // Vented cartridges angled away from the nose and a recessed lens
    // built from concentric bezels, a red annulus and a hot inner glint.
    function disk(x, y, z, r, h, tint, yaw) {
      add(
        new T.CylinderGeometry(r, r, h, 18).rotateX(-Math.PI / 2).rotateY(-s * yaw),
        tint,
        x * s,
        y,
        z,
      )
    }
    disk(98, 1577, -208, 46, 58, charcoal, 0.64)
    disk(110, 1577, -224, 48, 23, slate, 0.64)
    disk(117, 1577, -233, 45, 7, orange, 0.64)
    disk(121, 1577, -239, 46, 8, black, 0.64)
    disk(124, 1577, -243, 36, 4, slate, 0.64)
    for (let j = -2; j <= 2; j++)
      add(
        new T.BoxGeometry(57 - 6 * Math.abs(j), 6, 4).rotateY(-s * 0.64),
        black,
        126 * s,
        1577 + 11 * j,
        -246,
      )
    disk(56, 1651, -232, 49, 44, black, 0.36)
    disk(64, 1651, -252, 46, 9, slate, 0.36)
    disk(66, 1651, -257, 40, 6, black, 0.36)
    disk(67, 1651, -261, 35, 5, 0x892019, 0.36)
    disk(68, 1651, -264, 31, 4, 0x320f0e, 0.36)
    disk(69, 1651, -266, 21, 4, orange, 0.36)
    disk(69, 1651, -268, 14, 3, amber, 0.36)
    for (const u of [-1, 1])
      for (const v of [-1, 1]) disk(66 + u * 28, 1651 + v * 30, -258 + u * 10, 3, 5, steel, 0.36)
    add(
      new T.BoxGeometry(118, 12, 44).rotateZ(0.18 * s).rotateY(-s * 0.35),
      charcoal,
      s * 62,
      1698,
      -238,
    )
    disk(130, 1650, -73, 48, 24, black, Math.PI / 2)
    disk(144, 1650, -73, 36, 6, slate, Math.PI / 2)
    disk(148, 1650, -73, 24, 6, black, Math.PI / 2)
    add(new T.BoxGeometry(6, 12, 36), orange, s * 152, 1650, -73)
  }
  const item = mesh()
  item.castShadow = item.receiveShadow = true
  return item
}

const finishes = new WeakMap()
function uniform(original) {
  if (finishes.has(original)) return finishes.get(original)
  const material = original.clone()
  material.customProgramCacheKey = () => 'infected-outfit'
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 rest;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nrest=position;',
      )
    shader.fragmentShader =
      'varying vec3 rest;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      // Dark wet canvas with diagonal distress bands at waist and shoulders.
      float value = clamp(dot(diffuseColor.rgb,vec3(1.,1.5,.5)),.05,1.);
      float seam = rest.y - .36*abs(rest.x-.02);
      float hazard = abs(seam-1.245);
      if(rest.y<1.05) hazard = abs(seam-0.721);
      float edge = fwidth(seam)+.0001;
      float tape = 1.-smoothstep(.024,.024+edge,hazard);
      float notch = 1.-smoothstep(.003,.003+edge,hazard);
      vec3 cloth = vec3(.005,.008,.012)+vec3(.076,.095,.119)*value;
      diffuseColor.rgb=mix(cloth,vec3(.74,.053,.018)*(.21+.79*value),tape-notch);
      totalEmissiveRadiance += vec3(.074,.006,.001)*(tape-notch);
    `,
      )
  }
  finishes.set(original, material)
  return material
}

let hood
const costumes = new WeakMap()
export function dressInfected(body, on) {
  let costume = costumes.get(body)
  if (!costume) {
    if (!on) return
    const flint = body.getObjectByName('Flint')
    const suit = flint ?? body.getObjectByName('Harbor')
    const torso = body.getObjectByName('Torso')
    if (!suit || !torso) return
    const mask = (hood ??= respirator()).clone()
    mask.position.set(flint ? 0.015 : 0.03, -torso.position.y, 0)
    torso.add(mask)
    costume = { suit, mask, original: suit.material }
    costumes.set(body, costume)
  }
  costume.mask.visible = on
  costume.suit.material = on ? uniform(costume.original) : costume.original
}

function flare() {
  const { add, mesh } = model('Insertion flare')
  for (const [y, r, h, c] of [
    [27, 85, 54, black],
    [58, 61, 12, steel],
    [125, 31, 124, orange],
    [187, 35, 13, black],
    [218, 25, 52, amber],
    [248, 28, 8, slate],
  ])
    add(new T.CylinderGeometry(r, r, h, 16), c, 0, y, 0)
  for (let j = 0; j < 3; j++)
    add(new T.CylinderGeometry(32, 32, 8, 16), charcoal, 0, 82 + j * 36, 0)
  const body = mesh()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const halo = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  halo.addColorStop(0, '#ffe4a0')
  halo.addColorStop(0.14, '#ff762ccc')
  halo.addColorStop(0.49, '#ff330b42')
  halo.addColorStop(1, '#ff240000')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, 128, 128)
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(canvas),
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  glow.position.y = 223
  body.add(glow)
  return body
}

function knife() {
  const { add, mesh } = model('Thrown blade')
  add(new T.CylinderGeometry(0, 25, 185, 6).scale(0.33, 1, 1), steel, 0, 93, 0)
  add(new T.BoxGeometry(22, 12, 84), slate, 0, -4, 0)
  add(new T.CylinderGeometry(15, 15, 135, 8), black, 0, -72, 0)
  for (let i = 0; i < 5; i++) add(new T.CylinderGeometry(16, 16, 8, 8), orange, 0, -29 - i * 22, 0)
  return mesh()
}

export function infectedFX(scene) {
  const signals = [],
    blades = []
  let lamp, blade
  function borrow(pool, slot, create) {
    if (!pool[slot]) {
      pool[slot] = create().clone()
      scene.add(pool[slot])
    }
    const item = pool[slot]
    item.visible = true
    return item
  }
  const direction = new T.Vector3()
  return (match, now) => {
    for (const signal of signals) if (signal) signal.visible = false
    for (const item of blades) item.visible = false
    if (!match?.infection || match.phase !== 'live') return
    for (const [i, p] of match.players.entries()) {
      if (!p.insert) continue
      const item = borrow(signals, i, () => (lamp ??= flare()))
      item.position.copy(p.insert)
      item.children[0].scale.setScalar(660 + 105 * Math.sin(now * 0.008 + i))
    }
    for (const [i, k] of match.infection.knives.entries()) {
      const item = borrow(blades, i, () => (blade ??= knife()))
      const clock = item.userData
      if (clock.snapshot !== k) {
        clock.snapshot = k
        clock.at = now
      }
      // Interpolate back from the authoritative point, never extrapolate
      // ahead through a wall while a packet is in flight.
      const lag = Math.min(Math.max(0, k.age-1), Math.max(0, snapshotTicks - (now - clock.at) / (dt * 1000)))
      direction.fromArray(k.velocity)
      item.position.copy(k).addScaledVector(direction, -lag * dt)
      direction.add(item.position)
      item.lookAt(direction)
      item.rotateX((k.age - lag) * 0.62)
    }
  }
}
